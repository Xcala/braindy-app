// «Pedir claves al cliente» (2026-12-21): NickMark or a brand owner makes a link; the client opens it without logging in,
// picks the platforms (social, website, apps) and types user and password. Each one lands in Apps de terceros as an access
// shared with Braindy, password sealed with KMS exactly like accesses.ts. The link is WRITE-ONLY: it never shows what was
// sent nor what the brand already has, so a forwarded link can add entries but never read one. Expires in 14 days.
// Tokens live in the backend-only collection credentialLinks. Values are never logged.
import { randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { brandAccess } from './access.js';
import { seal } from './vault.js';
import { looksLikeSecret } from './lib/secrets.js';
import { adminUids, pushTo } from './push/send.js';
import { syncKickoff } from './intake/kickoff.js';
import type { AuthEnv } from './auth.js';

const TTL_DAYS = 14;
const MAX_ITEMS = 30;
const now = () => FieldValue.serverTimestamp();
const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const signIn = (v: unknown) => (v === 'google' || v === 'microsoft' || v === 'facebook' ? v : 'password');

async function canManage(uid: string, brandId: string) {
  const a = await brandAccess(uid, brandId);
  return a.admin || a.sections.includes('accesses');
}

/** The link, if it still works (also used by intake/routes.ts: same link, more steps). */
export async function activeCredentialLink(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const link = await db.doc(`credentialLinks/${token}`).get();
  if (!link.exists || link.get('active') !== true) return null;
  if (((link.get('expiresAt') as Timestamp | undefined)?.toMillis() ?? 0) < Date.now()) return null;
  const brand = await db.doc(`brands/${link.get('brandId')}`).get();
  return brand.exists ? { link, brand, brandId: brand.id } : null;
}

const active = activeCredentialLink;
export const credentialLinks = new Hono<AuthEnv>();

/** The brand's active link, if any (one at a time keeps it simple). */
credentialLinks.get('/brands/:brandId/credential-link', async (c) => {
  const { brandId } = c.req.param();
  if (!(await canManage(c.get('user').uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const s = await db.collection('credentialLinks').where('brandId', '==', brandId).where('active', '==', true).get();
  const live = s.docs.filter((d) => (d.get('expiresAt') as Timestamp).toMillis() > Date.now())
    .sort((a, b) => (b.get('expiresAt') as Timestamp).toMillis() - (a.get('expiresAt') as Timestamp).toMillis())[0];
  return c.json(live ? { token: live.id, count: live.get('count') ?? 0, expiresAt: (live.get('expiresAt') as Timestamp).toMillis() } : null);
});

/** A new link; any earlier one of the brand is turned off. */
credentialLinks.post('/brands/:brandId/credential-link', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await canManage(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const old = await db.collection('credentialLinks').where('brandId', '==', brandId).where('active', '==', true).get();
  const token = randomBytes(24).toString('base64url');
  const expiresAt = Timestamp.fromMillis(Date.now() + TTL_DAYS * 86400_000);
  const batch = db.batch();
  old.docs.forEach((d) => batch.update(d.ref, { active: false, offBy: uid, offAt: now() }));
  batch.set(db.doc(`credentialLinks/${token}`), { brandId, active: true, count: 0, createdBy: uid, createdAt: now(), expiresAt });
  batch.set(db.collection('audit').doc(), { type: 'credential_link_created', brandId, by: uid, at: now() });
  await batch.commit();
  return c.json({ token, count: 0, expiresAt: expiresAt.toMillis() });
});

credentialLinks.delete('/brands/:brandId/credential-link/:token', async (c) => {
  const { brandId, token } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await canManage(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const ref = db.doc(`credentialLinks/${token}`);
  const link = await ref.get();
  if (!link.exists || link.get('brandId') !== brandId) return c.json({ error: 'not_found' }, 404);
  await ref.update({ active: false, offBy: uid, offAt: now() });
  await db.collection('audit').doc().set({ type: 'credential_link_off', brandId, by: uid, at: now() });
  return c.json({ ok: true });
});

// ---------- public: no login ----------
export const publicCredentials = new Hono();

publicCredentials.get('/k/:token', async (c) => {
  const l = await active(c.req.param('token'));
  if (!l) return c.json({ error: 'not_found' }, 404);
  c.header('Cache-Control', 'no-store');
  return c.json({ brand: { name: String(l.brand.get('name') ?? ''), logoUrl: (l.brand.get('logoUrl') as string | undefined) ?? null } });
});

type Item = { platform?: unknown; link?: unknown; username?: unknown; password?: unknown; signIn?: unknown; notes?: unknown; group?: unknown };

/** Saves what the client typed. All or nothing on validation; each item becomes its own access. */
publicCredentials.post('/k/:token/items', async (c) => {
  const token = c.req.param('token');
  const l = await active(token);
  if (!l) return c.json({ error: 'not_found' }, 404);
  const b = await c.req.json<{ sender?: unknown; items?: Item[] }>().catch(() => ({} as { sender?: unknown; items?: Item[] }));
  const sender = str(b.sender, 60);
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, MAX_ITEMS).map((i) => ({
    platform: str(i.platform, 80), link: str(i.link, 500), username: str(i.username, 200), password: String(i.password ?? '').slice(0, 500),
    signIn: signIn(i.signIn), notes: str(i.notes, 1000), group: str(i.group, 40),
  })).filter((i) => i.platform && (i.username || i.password || i.signIn !== 'password'));
  if (!sender) return c.json({ error: 'sender_required' }, 400);
  if (!items.length) return c.json({ error: 'empty' }, 400);
  const bad = items.findIndex((i) => looksLikeSecret(i.notes));
  if (bad >= 0) return c.json({ error: 'secret_in_notes', platform: items[bad]!.platform }, 400);

  const byName = `${sender} (formulario)`;
  const by = `link:${token.slice(0, 8)}`;
  for (const i of items) {
    const ref = db.collection(`brands/${l.brandId}/accesses`).doc();
    const password = i.signIn === 'password' ? i.password : '';
    if (password) {
      const s = await seal(password, `brands/${l.brandId}/accesses/${ref.id}`).catch(() => null);
      if (!s) return c.json({ error: 'vault_unavailable' }, 503);
      await db.doc(`accessSecrets/${l.brandId}__${ref.id}`).set({ ...s, brandId: l.brandId, accessId: ref.id, updatedAt: now() });
    }
    await ref.set({
      platform: i.platform, username: i.username, link: i.link, notes: i.notes, hasSecret: !!password, sharedWithBraindy: true,
      subscription: null, signIn: i.signIn, group: i.group, payer: 'client', status: 'active', source: 'client_form',
      createdBy: by, updatedBy: by, updatedByName: byName, createdAt: now(), updatedAt: now(),
    });
    await db.collection(`brands/${l.brandId}/accessLog`).doc().set({ accessId: ref.id, platform: i.platform, action: 'added', by, byName, at: now() });
  }
  await l.link.ref.update({ count: FieldValue.increment(items.length), lastAt: now() });
  await syncKickoff(l.brandId).catch(() => 0);
  const brandName = String(l.brand.get('name') ?? '');
  await pushTo(await adminUids(), {
    kind: 'requests', tag: `creds-${l.brandId}`, url: `/plan?tab=apps&brand=${encodeURIComponent(l.brandId)}`,
    title: { es: `${brandName}: llegaron claves`, en: `${brandName}: access details arrived` },
    body: { es: `${sender} compartió ${items.length} acceso(s): ${items.map((i) => i.platform).join(', ')}`, en: `${sender} shared ${items.length} access(es): ${items.map((i) => i.platform).join(', ')}` },
  }, { ignorePrefs: true });
  return c.json({ ok: true, saved: items.length });
});
