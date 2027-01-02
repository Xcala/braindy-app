// Requests (phase 2): creation with routing to a lead Brain, the plan gate, versions with files,
// approval decisions (single and batch) and publishing. Status and stage are only ever set here.
import { deliveryDone } from './projects/advance.js';
import { randomUUID } from 'node:crypto';
import { Hono, type MiddlewareHandler } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { db } from './firebase.js';
import { recordBrainEvent } from './brains/brainEvents.js';
import { brandAccess } from './access.js';
import { notifyDelivery } from './review.js';
import { noticeToBrand } from './wa/notices.js';
import { proposePlan } from './brains/plan.js';
import { recordLearning } from './brains/learn.js';
import { sharedQueue } from './connector/queue.js';
import { busy, owner, type Producer } from './assignment.js';
import { queueWork } from './autopilot.js';
import type { AuthEnv } from './auth.js';
import { fileApproved } from './approvedFiles.js';
import { zipStream } from './zip.js';
import { quotaCheck } from './adjustQuota.js';
import { catalogItem } from './catalog.js';
import { chargeRound } from './rounds.js';

const BUCKET = process.env.FILES_BUCKET ?? 'braindy-app-files';
export const URL_TTL_MS = 15 * 60 * 1000;
const TEXT_MAX_BYTES = 200 * 1024;
export const bucket = () => getStorage().bucket(BUCKET);

type Brain = 'researcher' | 'marketer' | 'creator' | 'builder';
// Keep in sync with web/src/requests/taxonomy.ts (lead, helpers, "with Nicolas").
export const ROUTING: Record<string, { lead: Brain; helpers: Brain[]; withNicolas?: boolean; nicolasSubs?: string[] }> = {
  web: { lead: 'builder', helpers: ['creator'] },
  social: { lead: 'creator', helpers: ['marketer'], nicolasSubs: ['strategy'] },
  graphic: { lead: 'creator', helpers: ['marketer'] },
  branding: { lead: 'creator', helpers: ['researcher', 'marketer'], withNicolas: true },
  marketing: { lead: 'marketer', helpers: ['creator', 'researcher'], nicolasSubs: ['performance', 'strategy'] },
  ai: { lead: 'builder', helpers: ['researcher'] },
  multimedia: { lead: 'creator', helpers: ['builder'] },
  other: { lead: 'researcher', helpers: ['marketer'], withNicolas: true },
};

const str = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);

const GUESS: Array<[string, RegExp]> = [
  ['branding', /\b(logo|logotipo|marca nueva|naming|nombre de marca|identidad|rebrand|brand)\b/i],
  ['web', /\b(web|p[aá]gina|landing|sitio|home|seo|website|hero|dominio|subdominio|microsite|micrositio|url)\b|(?<![\w./-])(?!(www\.)?(instagram|tiktok|facebook|linkedin|youtube|youtu|twitter|x|drive|docs|canva|figma|wa|bit)\.)[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|co|net|org|io|app|edu|dev|store|shop|online|site)\b/i],
  ['ai', /\b(app|automatiza\w*|agente|chatbot|bot|dashboard|plataforma|ia|ai)\b/i],
  ['multimedia', /\b(video|reel|motion|animaci[oó]n|podcast|fotos?)\b/i],
  ['marketing', /\b(campa[nñ]a|ads|pauta|anuncios?|embudo|funnel|copy)\b/i],
  ['social', /\b(post|carrusel|carousel|historia|story|instagram|tiktok|linkedin|redes)\b/i],
  ['graphic', /\b(brochure|folleto|flyer|presentaci[oó]n|deck|banner|tarjetas?|empaque|etiqueta|impreso)\b/i],
];
/** Category for a free-text request; "other" (Nicolas reviews it) when nothing matches. */
export const guessCategory = (text: string) => GUESS.find(([, re]) => re.test(text))?.[0] ?? 'other';

const ES_WORDS = /\b(quiero|necesito|para|una?|el|la|los|las|que|con|crear|hacer|nuestr[oa]s?|por favor|también|página|sitio)\b|[ñáéíóú¿¡]/gi;
const EN_WORDS = /\b(i|we|want|need|the|and|for|with|create|make|our|please|website|page)\b/gi;
/** Language of a free-text request, when the client did not pick one: what they wrote, not the app's language. */
export function guessLanguage(text: string) {
  const es = text.match(ES_WORDS)?.length ?? 0;
  const en = text.match(EN_WORDS)?.length ?? 0;
  if (!es && !en) return '';
  return es >= en ? 'Español' : 'English';
}
const now = () => FieldValue.serverTimestamp();

async function isAdmin(uid: string) {
  return (await db.doc(`users/${uid}`).get()).get('role') === 'admin';
}
export async function canApprove(uid: string, brandId: string) {
  const a = await brandAccess(uid, brandId);
  if (a.admin) return true;
  if (!a.member) return false;
  if (a.role === 'client_owner') return true;
  const chain = [brandId, ...(((await db.doc(`brands/${brandId}`).get()).get('ancestors') as string[]) ?? [])];
  for (const id of chain) {
    const m = await db.doc(`brands/${id}/members/${uid}`).get();
    if (m.exists) return m.get('canApprove') === true || m.get('role') === 'client_owner';
  }
  return false;
}

// ---------- client + admin ----------
export const requests = new Hono<AuthEnv>();

/** "Ask for something": creates the request and routes it to a lead Brain. */
requests.post('/brands/:brandId/requests', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await brandAccess(uid, brandId)).member) return c.json({ error: 'forbidden' }, 403);
  const r = await createRequest(brandId, uid, await c.req.json<Record<string, unknown>>());
  return 'error' in r ? c.json(r, r.error === 'quota' ? 409 : 400) : c.json(r);
});

/** Creates a request and routes it to its lead Brain (also used by the Braindy connector). */
export async function createRequest(brandId: string, uid: string, b: Record<string, unknown>, producer?: Producer): Promise<{ requestId: string } | { error: string }> {
  // A group has no work of its own: each request goes to one company in it (siblings are never mixed).
  if ((await db.doc(`brands/${brandId}`).get()).get('kind') === 'group') return { error: 'group_brand' };
  type InFile = { assetId?: string; name?: string; size?: number; contentType?: string };
  const cards = (b.cards ?? {}) as Record<string, { text?: string; links?: string[]; files?: InFile[] }>;
  // "Ask" can be one free-text box: without a type, the category is read from the words.
  const category = str(b.category, 40) || guessCategory(str(cards.product?.text, 4000));
  const route = ROUTING[category];
  if (!route) return { error: 'invalid_category' };
  const subcategory = str(b.subcategory, 40);
  const withNicolas = !!route.withNicolas || (route.nicolasSubs ?? []).includes(subcategory);
  const card = (k: string) => ({ text: str(cards[k]?.text, 4000), links: (cards[k]?.links ?? []).map((l) => str(l, 500)).filter(Boolean).slice(0, 10) });

  // Files the client attached (previous deck, photos, PDFs…): uploaded to the brand's Uploads first, referenced here.
  const attachments = (list?: InFile[]) => (list ?? []).slice(0, 20)
    .map((x) => ({ assetId: str(x.assetId, 80), name: str(x.name, 200), size: Number(x.size) || 0, contentType: str(x.contentType, 120) }))
    .filter((x) => x.assetId.startsWith('upl-'));
  // «Adapt to every format» and «Ask for more like this» point at the approved piece they start from (same brand only).
  const fromIn = (b.from ?? {}) as { requestId?: unknown; versionId?: unknown };
  const fromReq = str(fromIn.requestId, 80), fromVer = str(fromIn.versionId, 80);
  const from = fromReq && fromVer && (await db.doc(`brands/${brandId}/requests/${fromReq}/versions/${fromVer}`).get()).exists ? { requestId: fromReq, versionId: fromVer } : null;
  // Site adjustments count toward the brand's monthly quota (hosting plan); when it is used up, the client waits for next month or buys more.
  const quota = await quotaCheck(brandId, uid, category);
  if (quota.full) return { error: 'quota' };
  const item = catalogItem(b.catalogId);
  const ref = db.collection(`brands/${brandId}/requests`).doc();
  await ref.set({
    producer: producer ?? 'claude',
    // Only new automatic intake without a specified assistant may be shared.
    ...(producer === undefined ? { automaticIntake: true } : {}),
    ...(quota.billable ? { billable: true } : {}),
    ...(from ? { from } : {}),
    // Picked from the catalog: the item id travels with the request and sets its price (costOf).
    ...(item ? { catalogId: item.id } : {}),
    // Site adjustments are found by this flag, so the person can give them any title.
    ...(b.siteAdjust === true || item?.siteAdjust ? { siteAdjust: true } : {}),
    // A campaign says how many pieces it has (one per channel): carta blanca credits charge per piece.
    ...(category === 'marketing' && Number(b.pieces) > 1 ? { pieces: Math.min(12, Math.floor(Number(b.pieces))) } : {}),
    title: str(b.title, 160) || str(b.formatType, 160),
    category, subcategory, formatType: str(b.formatType, 160),
    cards: { product: { ...card('product'), files: attachments(cards.product?.files) }, application: card('application'), scene: card('scene') },
    dueDate: str(b.dueDate, 20) || null, format: str(b.format, 160), language: str(b.language, 60) || guessLanguage(str(cards.product?.text, 4000)),
    status: 'in_production', stage: 'plan',
    leadBrain: route.lead, helperBrains: route.helpers, approvalLevel: withNicolas ? 'nicolas' : 'self',
    plan: null, versionCount: 0, source: str(b.source, 20) || 'app', createdBy: uid, createdAt: now(), updatedAt: now(),
  });
  await recordBrainEvent(brandId, { id: `req-${ref.id}`, kind: 'request', area: 'work', text: str(b.title, 160) || str(b.formatType, 160), requestId: ref.id });
  // The lead Brain proposes the plan right away (Nicolas approves it at the plan gate).
  await proposePlan(brandId, ref.id).catch(() => null);
  // Brands on free action skip the plan gate: the worker starts right away.
  await queueWork(brandId, ref.id, 'new', true);
  return { requestId: ref.id };
}

/** Approve or ask for changes on a version. Approving moves the request to Approved. */
export async function decide(brandId: string, requestId: string, versionId: string, uid: string, state: string, note: string) {
  const reqRef = db.doc(`brands/${brandId}/requests/${requestId}`);
  const verRef = reqRef.collection('versions').doc(versionId);
  const [req, ver] = await Promise.all([reqRef.get(), verRef.get()]);
  if (!req.exists || !ver.exists || ver.get('published') !== true) return 'not_found';
  if (state === 'changes_requested' && !note) return 'note_required';
  const batch = db.batch()
    .update(verRef, { approval: { state, by: uid, at: now(), note: note || null } })
    .update(reqRef, state === 'approved'
      ? { status: 'approved', stage: 'approved', approvedAt: now(), updatedAt: now() }
      : { status: 'in_production', stage: 'work', updatedAt: now() });
  if (note) batch.set(reqRef.collection('comments').doc(), { author: uid, text: note, versionId, kind: state, createdAt: now() });
  batch.set(db.collection('audit').doc(), { type: 'approval', brandId, requestId, versionId, state, by: uid, at: now() });
  await batch.commit();
  await recordLearning(brandId, requestId, versionId, state, note);
  if (state === 'approved') {
    // What was approved goes to Files right away; a failure here must not undo the approval.
    await fileApproved(brandId, requestId, versionId).catch((e) => console.error('fileApproved', brandId, requestId, e));
    await noticeToBrand(brandId, 'approved', requestId);
    // A delivery of the contract moves the schedule forward.
    await deliveryDone(brandId, requestId).catch((e) => console.error('deliveryDone', brandId, requestId, e));
  }
  // Past the 3 included rounds the round is charged (rounds.ts); without credits it waits for NickMark.
  else if (await chargeRound(brandId, reqRef)) await queueWork(brandId, requestId, 'changes');
  return 'ok';
}

requests.post('/brands/:brandId/requests/:requestId/versions/:versionId/decision', async (c) => {
  const { brandId, requestId, versionId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await canApprove(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const b = await c.req.json<{ state?: string; note?: string }>();
  const state = b.state === 'approved' ? 'approved' : b.state === 'changes_requested' ? 'changes_requested' : '';
  if (!state) return c.json({ error: 'invalid' }, 400);
  const r = await decide(brandId, requestId, versionId, uid, state, str(b.note, 4000));
  return r === 'ok' ? c.json({ ok: true }) : c.json({ error: r }, r === 'not_found' ? 404 : 400);
});

/** Rename a request: the person who asked, anyone who can approve, or NickMark. */
requests.patch('/brands/:brandId/requests/:requestId', async (c) => {
  const { brandId, requestId } = c.req.param();
  const uid = c.get('user').uid;
  const b = await c.req.json<{ title?: unknown }>().catch(() => ({} as { title?: unknown }));
  const title = str(b.title, 160).replace(/\s+/g, ' ').trim();
  if (!title) return c.json({ error: 'title_required' }, 400);
  const ref = db.doc(`brands/${brandId}/requests/${requestId}`);
  const snap = await ref.get();
  if (!snap.exists) return c.json({ error: 'not_found' }, 404);
  const access = await brandAccess(uid, brandId);
  if (!access.member) return c.json({ error: 'forbidden' }, 403);
  if (!access.admin && snap.get('createdBy') !== uid && !(await canApprove(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const before = String(snap.get('title') ?? '');
  if (before === title) return c.json({ ok: true, title });
  // Old site adjustments were recognised by their title prefix: keep them recognised after a rename.
  const keepSite = snap.get('category') === 'web' && /^(Ajuste del sitio|Site adjustment)/.test(before);
  await ref.update({ title, titleBy: uid, ...(keepSite ? { siteAdjust: true } : {}), updatedAt: now() });
  await db.collection('audit').doc().set({ type: 'request_renamed', brandId, requestId, before, after: title, by: uid, at: now() });
  return c.json({ ok: true, title });
});

/** Approve a month of posts at once. */
requests.post('/brands/:brandId/approvals/batch', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await canApprove(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const { items } = await c.req.json<{ items?: Array<{ requestId: string; versionId: string }> }>();
  const list = (items ?? []).slice(0, 60);
  const results = await Promise.all(list.map((i) => decide(brandId, str(i.requestId, 60), str(i.versionId, 60), uid, 'approved', '')));
  return c.json({ approved: results.filter((r) => r === 'ok').length, total: list.length });
});

/**
 * «Already done»: the piece was approved by voice or finished together outside the app. It leaves every pending list
 * (status approved + archived) without a formal approval on the version, and it can be undone.
 */
requests.post('/brands/:brandId/requests/:requestId/done', async (c) => {
  const { brandId, requestId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await canApprove(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const { undo } = await c.req.json<{ undo?: boolean }>().catch(() => ({ undo: false }));
  const ref = db.doc(`brands/${brandId}/requests/${requestId}`);
  const snap = await ref.get();
  if (!snap.exists) return c.json({ error: 'not_found' }, 404);
  const prev = snap.get('doneOutside') as { prevStatus?: string; prevStage?: string } | undefined;
  if (undo) {
    if (!prev) return c.json({ ok: true });
    await ref.update({ status: prev.prevStatus ?? 'to_approve', stage: prev.prevStage ?? 'clientApproval', archived: false, doneOutside: FieldValue.delete(), updatedAt: now() });
  } else {
    if (prev) return c.json({ ok: true });
    await ref.update({
      status: 'approved', stage: 'approved', archived: true, approvedAt: now(), updatedAt: now(),
      doneOutside: { by: uid, at: now(), prevStatus: snap.get('status') ?? null, prevStage: snap.get('stage') ?? null },
    });
  }
  await db.collection('audit').doc().set({ type: undo ? 'request_done_outside_undo' : 'request_done_outside', brandId, requestId, by: uid, at: now() });
  return c.json({ ok: true });
});

/** Signed URL for a file of a version (members of the brand only). */
requests.get('/brands/:brandId/requests/:requestId/versions/:versionId/files/:index', async (c) => {
  const { brandId, requestId, versionId, index } = c.req.param();
  if (!(await brandAccess(c.get('user').uid, brandId)).member) return c.json({ error: 'forbidden' }, 403);
  const ver = await db.doc(`brands/${brandId}/requests/${requestId}/versions/${versionId}`).get();
  const file = ((ver.get('files') as Array<{ storagePath?: string; url?: string }>) ?? [])[Number(index)];
  if (!file) return c.json({ error: 'not_found' }, 404);
  if (file.url) return c.json({ url: file.url });
  if (!file.storagePath?.startsWith(`brands/${brandId}/`)) return c.json({ error: 'not_found' }, 404);
  // A short text (the post copy, hashtags) is read here so the viewer can show it without a cross-site fetch.
  if (c.req.query('text') === '1') {
    const [buf] = await bucket().file(file.storagePath).download({ end: TEXT_MAX_BYTES - 1 });
    return c.json({ text: buf.toString('utf8') });
  }
  const disposition = c.req.query('download') === '1' ? 'attachment' : 'inline';
  const [url] = await bucket().file(file.storagePath).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + URL_TTL_MS, responseDisposition: disposition });
  return c.json({ url });
});

/** Every file of a version in one .zip, streamed from the bucket (members of the brand only). */
requests.get('/brands/:brandId/requests/:requestId/versions/:versionId/zip', async (c) => {
  const { brandId, requestId, versionId } = c.req.param();
  if (!(await brandAccess(c.get('user').uid, brandId)).member) return c.json({ error: 'forbidden' }, 403);
  const ver = await db.doc(`brands/${brandId}/requests/${requestId}/versions/${versionId}`).get();
  const files = ((ver.get('files') as Array<{ name?: string; storagePath?: string }>) ?? [])
    .filter((f) => f.storagePath?.startsWith(`brands/${brandId}/`));
  if (!files.length) return c.json({ error: 'not_found' }, 404);
  const used = new Map<string, number>();
  const entries = files.map((f, i) => {
    const name = f.name || `file-${i + 1}`;
    const n = used.get(name) ?? 0; used.set(name, n + 1);
    return { name: n ? name.replace(/(\.[^.]*)?$/, (ext) => ` (${n + 1})${ext}`) : name, open: () => bucket().file(f.storagePath!).createReadStream() };
  });
  return new Response(zipStream(entries), {
    headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="v${Number(ver.get('n') ?? 1)}.zip"` },
  });
});

// ---------- admin (Nicolas) ----------
export const adminRequests = new Hono<AuthEnv>();
const requireAdmin: MiddlewareHandler<AuthEnv> = async (c, next) => {
  if (!(await isAdmin(c.get('user').uid))) return c.json({ error: 'forbidden' }, 403);
  await next();
};
adminRequests.use('*', requireAdmin);

// The admin view uses the same atomic reservation as the assistant. Never expose the release key.
adminRequests.post('/shared-queue', async c => {
  const b = (await c.req.json().catch(() => null) ?? {}) as Record<string, unknown>;
  if (b.action !== 'list' && b.action !== 'claim') return c.json({ error: 'invalid' }, 400);
  if (b.action === 'claim' && (typeof b.brandId !== 'string' || typeof b.requestId !== 'string')) return c.json({ error: 'invalid' }, 400);
  try {
    const result = await sharedQueue(c.get('user').uid, {
      action: b.action, brandId: String(b.brandId ?? ''), requestId: String(b.requestId ?? ''),
    });
    if ('claimed' in result) return c.json({ claimed: true, brandId: result.brandId, requestId: result.requestId });
    return c.json(result);
  } catch {
    return c.json({ error: 'queue_changed' }, 409);
  }
});

// A handoff moves the pending round, never the approval gate, billed credits or versions.
adminRequests.post('/brands/:brandId/requests/:requestId/producer', async (c) => {
  const { brandId, requestId } = c.req.param();
  const { expected, producer } = (await c.req.json().catch(() => null) ?? {}) as Record<string, unknown>;
  if (brandId.includes('/') || requestId.includes('/') || (producer !== 'claude' && producer !== 'chatgpt') ||
      (expected !== 'claude' && expected !== 'chatgpt')) return c.json({ error: 'invalid' }, 400);
  const ref = db.doc(`brands/${brandId}/requests/${requestId}`);
  const by = c.get('user').uid;
  const result = await db.runTransaction(async tx => {
    const r = await tx.get(ref);
    if (!r.exists) return 'missing';
    if (owner(r) !== expected) return 'stale';
    if (expected === producer) return 'ok';
    if (busy(r)) return 'busy';
    const pending = ['queued', 'chatgpt_pending'].includes(r.get('work.state'));
    tx.update(ref, {
      producer, automaticIntake: false, overflow: FieldValue.delete(), updatedAt: now(),
      ...(pending ? { 'work.state': producer === 'chatgpt' ? 'chatgpt_pending' : 'queued' } : {}),
    });
    tx.set(db.collection('audit').doc(), { type: 'request_producer', brandId, requestId, before: expected, after: producer, by, at: now() });
    return 'ok';
  });
  if (result === 'missing') return c.json({ error: result }, 404);
  if (result !== 'ok') return c.json({ error: result }, 409);
  return c.json({ producer });
});

/** Plan: scope, first delivery date, note. Approving it lets the Brains start and the client see it. */
adminRequests.post('/brands/:brandId/requests/:requestId/plan', async (c) => {
  const { brandId, requestId } = c.req.param();
  const b = await c.req.json<{ scope?: string[]; firstDelivery?: string; note?: string; approve?: boolean }>();
  const plan = {
    scope: (b.scope ?? []).map((s) => str(s, 300)).filter(Boolean).slice(0, 12),
    firstDelivery: str(b.firstDelivery, 20) || null, note: str(b.note, 2000), approved: b.approve === true,
    approvedAt: b.approve === true ? now() : null,
  };
  await db.doc(`brands/${brandId}/requests/${requestId}`).update({
    plan, stage: b.approve === true ? 'work' : 'plan', updatedAt: now(),
  });
  return c.json({ ok: true });
});

/** New version: registers it with signed upload URLs for its files. Published after the upload. */
adminRequests.post('/brands/:brandId/requests/:requestId/versions', async (c) => {
  const { brandId, requestId } = c.req.param();
  const reqRef = db.doc(`brands/${brandId}/requests/${requestId}`);
  const b = await c.req.json<{ notes?: string; reason?: string; brain?: string; files?: Array<{ name: string; contentType: string; size: number }> }>();
  const files = (b.files ?? []).slice(0, 20).filter((f) => f.name && f.size > 0 && f.size <= 500 * 1024 ** 2);
  if (!files.length) return c.json({ error: 'no_files' }, 400);
  const n = await db.runTransaction(async (tx) => {
    const r = await tx.get(reqRef);
    if (!r.exists) throw new Error('not_found');
    const next = Number(r.get('versionCount') ?? 0) + 1;
    tx.update(reqRef, { versionCount: next });
    return next;
  });
  const verRef = reqRef.collection('versions').doc(`v${n}`);
  const stored = files.map((f) => ({
    name: str(f.name, 200).replace(/[\\/\r\n]/g, '_'), contentType: str(f.contentType, 120) || 'application/octet-stream', size: Number(f.size),
    storagePath: `brands/${brandId}/requests/${requestId}/v${n}/${randomUUID()}-${str(f.name, 200).replace(/[\\/\r\n]/g, '_')}`,
  }));
  await verRef.set({
    n, files: stored, notes: str(b.notes, 4000), reason: str(b.reason, 1000), brain: str(b.brain, 20) || null,
    published: false, approval: { state: 'pending' }, createdAt: now(), createdBy: c.get('user').uid,
  });
  const uploads = await Promise.all(stored.map(async (f) => {
    const [url] = await bucket().file(f.storagePath).getSignedUrl({ version: 'v4', action: 'write', expires: Date.now() + URL_TTL_MS, contentType: f.contentType });
    return { url, contentType: f.contentType };
  }));
  return c.json({ versionId: verRef.id, n, uploads });
});

/** Publishes a version to the client (Nicolas reviewed it): the request moves to "To approve". */
adminRequests.post('/brands/:brandId/requests/:requestId/versions/:versionId/publish', async (c) => {
  const { brandId, requestId, versionId } = c.req.param();
  const r = await publishVersion(brandId, requestId, versionId, c.get('user').uid);
  return 'error' in r ? c.json(r, r.error === 'not_found' ? 404 : 409) : c.json(r);
});

/** Publishes a reviewed version to the client: the request moves to "To approve" and the review link goes out. */
export async function publishVersion(brandId: string, requestId: string, versionId: string, uid: string) {
  const reqRef = db.doc(`brands/${brandId}/requests/${requestId}`);
  const verRef = reqRef.collection('versions').doc(versionId);
  const ver = await verRef.get();
  if (!ver.exists) return { error: 'not_found' as const };
  for (const f of (ver.get('files') as Array<{ storagePath: string }>) ?? []) {
    const [exists] = await bucket().file(f.storagePath).exists();
    if (!exists) return { error: 'upload_missing' as const, file: f.storagePath };
  }
  await db.batch()
    .update(verRef, { published: true, publishedAt: now(), reviewedBy: uid })
    .update(reqRef, { status: 'to_approve', stage: 'clientApproval', latestVersion: versionId, held: FieldValue.delete(), updatedAt: now() })
    .commit();
  // Review link to the brand's WhatsApp approver (sent by the API, or a wa.me link for Nicolas).
  const notice = await notifyDelivery(brandId, requestId, versionId, uid).catch(() => ({ status: 'error' as const }));
  return { ok: true as const, notice };
}

/** Marks an approved request as published (live). */
adminRequests.post('/brands/:brandId/requests/:requestId/published', async (c) => {
  const { brandId, requestId } = c.req.param();
  await db.doc(`brands/${brandId}/requests/${requestId}`).update({ status: 'published', stage: 'published', publishedAt: now(), updatedAt: now() });
  await noticeToBrand(brandId, 'published', requestId);
  return c.json({ ok: true });
});
