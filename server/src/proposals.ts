// Proposals: admin actions (send, convert, files) and the public, login-free side (view, track, accept).
// Prospects never touch Firestore: every public read and every tracking event goes through here.
import { randomBytes, randomUUID } from 'node:crypto';
import { Hono, type MiddlewareHandler } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { adminAuth, db } from './firebase.js';
import { addMember } from './members.js';
import { createCheckout, planFromProposal } from './billing.js';
import { stripeConfigured } from './stripe.js';
import type { AuthEnv } from './auth.js';
import { publicCases, publicLogos } from './cases.js';
import { alertAccepted, linkedBrandId } from './proposalClient.js';

const BUCKET = process.env.FILES_BUCKET ?? 'braindy-app-files';
const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';
const URL_TTL_MS = 15 * 60 * 1000;
const bucket = () => getStorage().bucket(BUCKET);
const token = () => randomBytes(9).toString('base64url');
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Fields of a proposal that the public page may show. Internal notes never leave the server. */
const PUBLIC_FIELDS = ['title', 'prospect', 'lang', 'validUntil', 'preparedOn', 'fromA', 'toB', 'options', 'recommended', 'status', 'currency', 'acceptance', 'sector', 'blocks', 'levels', 'custom', 'view', 'audit', 'goals', 'shots', 'logo'] as const;

// ---------- admin ----------
export const adminProposals = new Hono<AuthEnv>();

const requireAdmin: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const u = await db.doc(`users/${c.get('user').uid}`).get();
  if (u.get('role') !== 'admin') return c.json({ error: 'forbidden' }, 403);
  await next();
};
adminProposals.use('*', requireAdmin);

/** Creates a send with its own tracked link. WhatsApp returns a wa.me link with the message ready. */
adminProposals.post('/proposals/:id/sends', async (c) => {
  const { id } = c.req.param();
  const body = await c.req.json<{ channel?: string; to?: string; message?: string }>();
  const channel = ['link', 'whatsapp', 'email'].includes(String(body.channel)) ? String(body.channel) : 'link';
  if (channel === 'email') return c.json({ error: 'email_not_configured' }, 501);
  const ref = db.doc(`proposals/${id}`);
  const p = await ref.get();
  if (!p.exists) return c.json({ error: 'not_found' }, 404);

  const t = token();
  const sendRef = ref.collection('sends').doc();
  const to = String(body.to ?? '').slice(0, 120);
  const now = FieldValue.serverTimestamp();
  await db.batch()
    .set(sendRef, { channel, to, token: t, createdAt: now, createdBy: c.get('user').uid, opens: 0, seconds: 0, maxSection: 0, firstOpenAt: null, lastOpenAt: null })
    .set(db.doc(`proposalLinks/${t}`), { proposalId: id, sendId: sendRef.id, createdAt: now })
    .update(ref, {
      ...(p.get('status') === 'draft' ? { status: 'sent', sentAt: now } : {}),
      lastActivity: { type: 'sent', channel, to, at: now },
    })
    .commit();

  // Every link opens the 3D experience on braindy.co, in the proposal's language (Nicolas, 2026-12-13: no more slides),
  // at the brand's own name: braindy.co/es/p/natural-freshly (guessable is fine, his call). The name points to the
  // latest send, so its opens are counted there.
  const slug = await nameLink(ref, p, sendRef.id);
  const url = slug ? experienceUrl(slug, p, false) : experienceUrl(t, p);
  const text = `${String(body.message ?? '').trim()}\n\n${url}`.trim();
  const whatsapp = channel === 'whatsapp' ? `https://wa.me/${to.replace(/\D/g, '')}?text=${encodeURIComponent(text)}` : null;
  return c.json({ sendId: sendRef.id, url, whatsapp });
});

/** Won. New client: a new brand that remembers the proposal it came from. Current client (the proposal is tied to a brand):
 *  that brand, never a second one. Idempotent. */
export async function convertProposal(id: string): Promise<string | null> {
  const ref = db.doc(`proposals/${id}`);
  const p = await ref.get();
  if (!p.exists) return null;
  if (p.get('convertedBrandId')) return p.get('convertedBrandId') as string;
  const linked = linkedBrandId(p);
  if (linked) {
    const brand = await db.doc(`brands/${linked}`).get();
    if (!brand.exists) throw new Error('brand_not_found');
    const at = FieldValue.serverTimestamp();
    const batch = db.batch().update(ref, { status: 'won', convertedBrandId: linked, wonAt: at, lastActivity: { type: 'converted', at } });
    // A client we won back opens again.
    if (brand.get('status') === 'archived') batch.update(brand.ref, { status: 'active' });
    await batch.commit();
    return linked;
  }
  // «Current client» without saying which one: never guess with a new brand.
  if (p.get('audience') === 'current') throw new Error('choose_brand');
  const name = String(p.get('prospect.company') || p.get('prospect.name') || p.get('title') || 'New brand').trim();
  let brandId = slug(name) || `brand-${id.slice(0, 6)}`;
  for (let i = 2; (await db.doc(`brands/${brandId}`).get()).exists; i++) brandId = `${slug(name)}-${i}`;
  const now = FieldValue.serverTimestamp();
  await db.batch()
    .set(db.doc(`brands/${brandId}`), {
      name, slug: brandId, kind: 'brand', groupId: null, ancestors: [], status: 'active', logoUrl: null,
      legacyIds: { brands: [], orbit: [], brandingProjects: [], briefEmails: [] }, fromProposal: id, createdAt: now,
    })
    .update(ref, { status: 'won', convertedBrandId: brandId, wonAt: now, lastActivity: { type: 'converted', at: now } })
    .commit();
  return brandId;
}

adminProposals.post('/proposals/:id/convert', async (c) => {
  try {
    const brandId = await convertProposal(c.req.param('id'));
    return brandId ? c.json({ brandId }) : c.json({ error: 'not_found' }, 404);
  } catch (e) {
    const m = (e as Error).message;
    if (m === 'choose_brand' || m === 'brand_not_found') return c.json({ error: m }, 409);
    throw e;
  }
});

/** Deletes a proposal with its chat, sends, files and stored files. A signed (accepted) proposal is kept: archive it instead. */
adminProposals.delete('/proposals/:id', async (c) => {
  const ref = db.doc(`proposals/${c.req.param('id')}`);
  const p = await ref.get();
  if (!p.exists) return c.json({ error: 'not_found' }, 404);
  if (p.get('acceptance')) return c.json({ error: 'signed' }, 409);
  await bucket().deleteFiles({ prefix: `proposals/${ref.id}/` }).catch(() => undefined);
  await db.recursiveDelete(ref);
  return c.json({ ok: true });
});

/** Signed upload URL for a proposal file (PDF, deck, page). */
adminProposals.post('/proposals/:id/uploads', async (c) => {
  const { id } = c.req.param();
  const b = await c.req.json<{ fileName?: string; contentType?: string; size?: number; internal?: boolean }>();
  const fileName = String(b.fileName ?? '').replace(/[\\/\r\n]/g, '_').slice(0, 200);
  if (!fileName || !(Number(b.size) > 0) || Number(b.size) > 500 * 1024 ** 2) return c.json({ error: 'invalid' }, 400);
  const fileId = randomUUID();
  const storagePath = `proposals/${id}/${fileId}/${fileName}`;
  const contentType = String(b.contentType || 'application/octet-stream').slice(0, 120);
  await db.doc(`proposals/${id}/files/${fileId}`).set({
    title: fileName, storagePath, contentType, size: Number(b.size), status: 'uploading', internal: b.internal === true, createdAt: FieldValue.serverTimestamp(),
  });
  const [url] = await bucket().file(storagePath).getSignedUrl({ version: 'v4', action: 'write', expires: Date.now() + URL_TTL_MS, contentType });
  return c.json({ fileId, url, contentType });
});

adminProposals.post('/proposals/:id/uploads/:fileId/complete', async (c) => {
  const { id, fileId } = c.req.param();
  const ref = db.doc(`proposals/${id}/files/${fileId}`);
  const f = await ref.get();
  if (!f.exists) return c.json({ error: 'not_found' }, 404);
  const [exists] = await bucket().file(f.get('storagePath')).exists();
  if (!exists) return c.json({ error: 'upload_missing' }, 409);
  await ref.update({ status: 'ready' });
  return c.json({ ok: true });
});

adminProposals.get('/proposals/:id/files/:fileId/url', async (c) => {
  const { id, fileId } = c.req.param();
  const f = await db.doc(`proposals/${id}/files/${fileId}`).get();
  if (!f.exists) return c.json({ error: 'not_found' }, 404);
  const [url] = await bucket().file(f.get('storagePath')).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + URL_TTL_MS });
  return c.json({ url });
});

/** The brand's name as a readable piece of the link (Nicolas, 2026-12-13): braindy.co/es/p/natural-freshly/<token>.
 *  The page reads only the last segment, so the token still guards the proposal and old links keep working. */
const slugOf = (name: unknown) => String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
const brandSlug = (p: FirebaseFirestore.DocumentSnapshot) => {
  const pr = (p.get('prospect') ?? {}) as { company?: string; name?: string };
  return slugOf(pr.company || pr.name);
};
const experienceUrl = (t: string, p: FirebaseFirestore.DocumentSnapshot, withName = true) => {
  const slug = withName ? brandSlug(p) : '';
  return `https://braindy.co${p.get('lang') === 'es' ? '/es' : ''}/p/${slug ? `${slug}/` : ''}${t}`;
};

/** The proposal's link by name (its own, kept once given; another proposal's name gets -2, -3…), pointed at this send. */
async function nameLink(ref: FirebaseFirestore.DocumentReference, p: FirebaseFirestore.DocumentSnapshot, sendId: string) {
  let slug = p.get('linkSlug') as string | undefined;
  if (!slug) {
    const base = brandSlug(p);
    if (base.length < 2) return null;
    for (let n = 1; n < 50 && !slug; n++) {
      const s = n === 1 ? base : `${base}-${n}`;
      const d = await db.doc(`proposalLinks/${s}`).get();
      if (!d.exists || d.get('proposalId') === ref.id) slug = s;
    }
    if (!slug) return null;
    await ref.update({ linkSlug: slug });
  }
  await db.doc(`proposalLinks/${slug}`).set({ proposalId: ref.id, sendId, byName: true, updatedAt: FieldValue.serverTimestamp() });
  return slug;
}

/** The admin's live preview: one private link per proposal that shows the 3D experience even as a draft, never counts
 *  as an open and cannot be accepted or paid. */
adminProposals.post('/proposals/:id/preview', async (c) => {
  const id = c.req.param('id');
  const ref = db.doc(`proposals/${id}`);
  const p = await ref.get();
  if (!p.exists) return c.json({ error: 'not_found' }, 404);
  let t = p.get('previewToken') as string | undefined;
  if (!t || !(await db.doc(`proposalLinks/${t}`).get()).exists) {
    t = token();
    await db.batch()
      .set(db.doc(`proposalLinks/${t}`), { proposalId: id, preview: true, createdAt: FieldValue.serverTimestamp() })
      .update(ref, { previewToken: t })
      .commit();
  }
  return c.json({ token: t, url: experienceUrl(t, p) });
});

// ---------- public (no login) ----------
export const publicProposals = new Hono();

async function resolve(t: string) {
  if (!/^[A-Za-z0-9_-]{2,48}$/.test(t)) return null;
  const link = await db.doc(`proposalLinks/${t}`).get();
  if (!link.exists) return null;
  const proposalRef = db.doc(`proposals/${link.get('proposalId')}`);
  const preview = link.get('preview') === true;
  const sendRef = proposalRef.collection('sends').doc(preview ? '_preview' : link.get('sendId'));
  return { proposalRef, sendRef, preview };
}

/** The public page. Each call is one open: recorded on the send and on the proposal. */
publicProposals.get('/p/:token', async (c) => {
  const r = await resolve(c.req.param('token'));
  if (!r) return c.json({ error: 'not_found' }, 404);
  const p = await r.proposalRef.get();
  if (!p.exists || (p.get('status') === 'draft' && !r.preview)) return c.json({ error: 'not_found' }, 404);

  const sessionId = randomUUID();
  if (r.preview) {
    // Nicolas's preview: nothing is recorded.
    const data = Object.fromEntries(PUBLIC_FIELDS.map((k) => [k, p.get(k) ?? null]));
    const [cases, logos] = await Promise.all([publicCases(p.get('caseIds')).catch(() => []), publicLogos(p.get('logoIds')).catch(() => [])]);
    return c.json({ ...data, files: [], cases, logos, sessionId, sentOn: null, preview: true });
  }
  const now = FieldValue.serverTimestamp();
  const send = await r.sendRef.get();
  const ua = c.req.header('user-agent') ?? '';
  const device = /mobile|android|iphone/i.test(ua) ? 'mobile' : /ipad|tablet/i.test(ua) ? 'tablet' : 'desktop';
  await db.batch()
    .set(r.sendRef.collection('events').doc(sessionId), { type: 'open', at: now, seconds: 0, maxSection: 0, device })
    .update(r.sendRef, { opens: FieldValue.increment(1), lastOpenAt: now, ...(send.get('firstOpenAt') ? {} : { firstOpenAt: now }) })
    .update(r.proposalRef, { lastActivity: { type: (send.get('opens') ?? 0) > 0 ? 'reopened' : 'opened', at: now, channel: send.get('channel'), to: send.get('to') } })
    .commit();

  // Files given to the chat as material (internal) are never shown to the client.
  const files = (await r.proposalRef.collection('files').where('status', '==', 'ready').get())
    .docs.filter((d) => d.get('internal') !== true).map((d) => ({ id: d.id, title: d.get('title'), contentType: d.get('contentType'), size: d.get('size') }));
  const data = Object.fromEntries(PUBLIC_FIELDS.map((k) => [k, p.get(k) ?? null]));
  const cases = await publicCases(p.get('caseIds')).catch(() => []);
  const logos = await publicLogos(p.get('logoIds')).catch(() => []);
  // The day this link was sent: the page counts the proposal's 10 days of validity from it.
  const sentTs = send.get('createdAt') ?? p.get('sentAt');
  const sentOn = sentTs?.toDate ? sentTs.toDate().toISOString() : null;
  return c.json({ ...data, files, cases, logos, sessionId, sentOn });
});

/** Reading time: the page reports every ~15 s while visible, plus the furthest section reached. */
publicProposals.post('/p/:token/ping', async (c) => {
  const r = await resolve(c.req.param('token'));
  if (!r) return c.json({ error: 'not_found' }, 404);
  if (r.preview) return c.json({ ok: true });
  const b = await c.req.json<{ sessionId?: string; seconds?: number; section?: number }>().catch(() => ({} as Record<string, never>));
  const seconds = Math.max(0, Math.min(30, Math.round(Number(b.seconds) || 0)));
  const section = Math.max(0, Math.min(20, Math.round(Number(b.section) || 0)));
  if (!b.sessionId || !/^[0-9a-f-]{36}$/.test(b.sessionId)) return c.json({ error: 'invalid' }, 400);
  const ev = r.sendRef.collection('events').doc(b.sessionId);
  const snap = await ev.get();
  if (!snap.exists) return c.json({ error: 'invalid' }, 400);
  await db.batch()
    .update(ev, { seconds: FieldValue.increment(seconds), maxSection: Math.max(section, snap.get('maxSection') ?? 0) })
    .update(r.sendRef, { seconds: FieldValue.increment(seconds), maxSection: Math.max(section, (await r.sendRef.get()).get('maxSection') ?? 0) })
    .commit();
  return c.json({ ok: true });
});

/** Accept and sign (typed signature): won → client created → signer invited as owner → plan → secure payment. */
publicProposals.post('/p/:token/accept', async (c) => {
  const t = c.req.param('token');
  const r = await resolve(t);
  if (!r) return c.json({ error: 'not_found' }, 404);
  if (r.preview) return c.json({ error: 'preview' }, 403);
  const b = await c.req.json<{ name?: string; role?: string; email?: string; accepted?: boolean; option?: string }>();
  const name = String(b.name ?? '').trim().slice(0, 120);
  const email = String(b.email ?? '').trim().toLowerCase().slice(0, 200);
  if (!name || b.accepted !== true || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return c.json({ error: 'invalid' }, 400);
  const option = String(b.option ?? '').slice(0, 40);
  const now = FieldValue.serverTimestamp();
  await db.batch()
    .update(r.proposalRef, {
      status: 'won', wonAt: now,
      acceptance: { name, role: String(b.role ?? '').slice(0, 160), email, option, sendId: r.sendRef.id, at: now },
      lastActivity: { type: 'accepted', at: now, name },
    })
    .set(r.sendRef.collection('events').doc(), { type: 'accepted', at: now, name })
    .commit();

  // The signature is already saved: a proposal for a current client with no brand chosen waits for NickMark to choose it.
  const before = await r.proposalRef.get();
  const brandId = await convertProposal(r.proposalRef.id).catch((e) => { console.warn('proposal not converted', String((e as Error).message)); return null; });
  if (!brandId) return c.json({ ok: true, payUrl: null });
  // A brand that already works with us keeps its team, plan and subscription as they are: this link is public, so a
  // signature on it never gives access to an existing brand nor overwrites what it pays. NickMark updates it.
  if (linkedBrandId(before)) {
    await alertAccepted(brandId, r.proposalRef.id, name);
    return c.json({ ok: true, payUrl: null });
  }
  // The signer becomes the owner of the new brand (now if they have an account, else on first sign-in).
  const existing = await adminAuth.getUserByEmail(email).catch(() => null);
  if (existing) await addMember(brandId, existing.uid, email, existing.displayName ?? name, 'client_owner', true, 'proposal');
  else await db.doc(`invites/${brandId}__${email}`).set({ email, brandId, role: 'client_owner', canApprove: true, invitedBy: 'proposal', at: now });

  const p = (await r.proposalRef.get()).data() ?? {};
  const lv = /^level[1-3]$/.test(option) ? p.levels?.items?.[Number(option.slice(5)) - 1] as { price?: number } | undefined : undefined;
  const o = (lv ? { monthly: lv.price } : p.options?.[option] ?? {}) as { amount?: number; monthly?: number };
  await planFromProposal(brandId, lv ? 'continuity' : option, { project: o.amount, monthly: o.monthly, currency: lv ? p.levels?.currency ?? 'usd' : p.currency }, email);
  let payUrl: string | null = null;
  if (stripeConfigured() && (o.amount || o.monthly)) {
    payUrl = await createCheckout(brandId, o.amount ? 'project' : 'monthly', {
      success: `${PUBLIC_BASE}/p/${t}?paid=1`, cancel: `${PUBLIC_BASE}/p/${t}?paid=0`,
    }).catch((e) => { console.warn('proposal checkout failed', String(e)); return null; });
  }
  return c.json({ ok: true, payUrl });
});

/** New payment link after a failed or abandoned payment (the signature stays). */
publicProposals.post('/p/:token/pay', async (c) => {
  const t = c.req.param('token');
  const r = await resolve(t);
  if (!r) return c.json({ error: 'not_found' }, 404);
  if (r.preview) return c.json({ error: 'preview' }, 403);
  const p = (await r.proposalRef.get()).data() ?? {};
  if (!p.acceptance || !p.convertedBrandId || (p.brandId && (p.audience ?? 'new') !== 'new') || !stripeConfigured()) return c.json({ payUrl: null });
  const opt = String(p.acceptance.option ?? '');
  const o = (/^level[1-3]$/.test(opt) ? {} : p.options?.[opt] ?? {}) as { amount?: number };
  const payUrl = await createCheckout(p.convertedBrandId, o.amount ? 'project' : 'monthly', {
    success: `${PUBLIC_BASE}/p/${t}?paid=1`, cancel: `${PUBLIC_BASE}/p/${t}?paid=0`,
  }).catch(() => null);
  return c.json({ payUrl });
});

publicProposals.get('/p/:token/files/:fileId', async (c) => {
  const r = await resolve(c.req.param('token'));
  if (!r) return c.json({ error: 'not_found' }, 404);
  const f = await r.proposalRef.collection('files').doc(c.req.param('fileId')).get();
  if (!f.exists || f.get('status') !== 'ready' || f.get('internal') === true) return c.json({ error: 'not_found' }, 404);
  const [url] = await bucket().file(f.get('storagePath')).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + URL_TTL_MS });
  return c.json({ url });
});
