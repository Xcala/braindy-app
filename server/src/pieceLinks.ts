// Public link to one piece (Nicolas 2026-12-16: «an approved deck, and people download it to send it on; give me a
// link that stays open»). Any person of the brand makes it from the viewer's Share button; it opens without login at
// /v/{token} and shows that version's files (video, deck, PDF, images, web page, doc) with a download. It stays open
// until someone of the brand or NickMark turns it off. Tokens live in a backend-only collection.
import { randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { brandAccess } from './access.js';
import { bucket } from './requests.js';
import type { AuthEnv } from './auth.js';

const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';
const now = () => FieldValue.serverTimestamp();
const urlOf = (token: string) => `${PUBLIC_BASE}/v/${token}`;
export const pieceLinks = new Hono<AuthEnv>();

/** The open link for this version, if any (read-only: opening the Share sheet must never make one). */
pieceLinks.get('/brands/:brandId/requests/:requestId/versions/:versionId/public-link', async (c) => {
  const { brandId, requestId, versionId } = c.req.param();
  const a = await brandAccess(c.get('user').uid, brandId);
  if (!a.member && !a.admin) return c.json({ error: 'forbidden' }, 403);
  const open = await db.collection('pieceLinks').where('brandId', '==', brandId).where('requestId', '==', requestId)
    .where('versionId', '==', versionId).where('active', '==', true).limit(1).get();
  const d = open.docs[0];
  return c.json(d ? { token: d.id, url: urlOf(d.id), views: Number(d.get('views') ?? 0) } : { token: null });
});

/** The open link for this version, made if there is none. */
pieceLinks.post('/brands/:brandId/requests/:requestId/versions/:versionId/public-link', async (c) => {
  const { brandId, requestId, versionId } = c.req.param();
  const uid = c.get('user').uid;
  const a = await brandAccess(uid, brandId);
  if (!a.member && !a.admin) return c.json({ error: 'forbidden' }, 403);
  const ver = await db.doc(`brands/${brandId}/requests/${requestId}/versions/${versionId}`).get();
  if (!ver.exists || (ver.get('published') !== true && !a.admin)) return c.json({ error: 'not_found' }, 404);
  const open = await db.collection('pieceLinks').where('brandId', '==', brandId).where('requestId', '==', requestId)
    .where('versionId', '==', versionId).where('active', '==', true).limit(1).get();
  if (!open.empty) return c.json({ token: open.docs[0]!.id, url: urlOf(open.docs[0]!.id) });
  const token = randomBytes(18).toString('base64url');
  await db.doc(`pieceLinks/${token}`).set({ brandId, requestId, versionId, active: true, views: 0, by: uid, createdAt: now() });
  await db.collection('audit').doc().set({ type: 'piece_link_created', brandId, requestId, versionId, by: uid, at: now() });
  return c.json({ token, url: urlOf(token) });
});

/** Closes the link: whoever made it, the brand's owners or NickMark. */
pieceLinks.delete('/brands/:brandId/public-links/:token', async (c) => {
  const { brandId, token } = c.req.param();
  const uid = c.get('user').uid;
  const ref = db.doc(`pieceLinks/${token}`);
  const l = await ref.get();
  if (!l.exists || l.get('brandId') !== brandId) return c.json({ error: 'not_found' }, 404);
  const a = await brandAccess(uid, brandId);
  if (!a.admin && !(a.member && (a.role === 'client_owner' || l.get('by') === uid))) return c.json({ error: 'forbidden' }, 403);
  await ref.update({ active: false, closedBy: uid, closedAt: now() });
  return c.json({ ok: true });
});

export const publicPiece = new Hono();
publicPiece.get('/v/:token', async (c) => {
  const token = c.req.param('token');
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return c.json({ error: 'not_found' }, 404);
  const l = await db.doc(`pieceLinks/${token}`).get();
  if (!l.exists || l.get('active') !== true) return c.json({ error: 'not_found' }, 404);
  const { brandId, requestId, versionId } = l.data() as Record<string, string>;
  const [brand, req, ver] = await Promise.all([
    db.doc(`brands/${brandId}`).get(), db.doc(`brands/${brandId}/requests/${requestId}`).get(),
    db.doc(`brands/${brandId}/requests/${requestId}/versions/${versionId}`).get(),
  ]);
  if (!brand.exists || !ver.exists) return c.json({ error: 'not_found' }, 404);
  const sign = (path: string, download?: string) => bucket().file(path).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 6 * 3600e3,
    ...(download ? { responseDisposition: `attachment; filename="${download.replace(/["\\\r\n]/g, '')}"` } : {}) }).then((r) => r[0]);
  const files = await Promise.all(((ver.get('files') as Array<{ name: string; contentType: string; size?: number; storagePath?: string; url?: string }>) ?? []).map(async (f) => ({
    name: f.name, contentType: f.contentType, size: f.size ?? null,
    url: f.url ?? (f.storagePath ? await sign(f.storagePath) : null),
    download: f.url ?? (f.storagePath ? await sign(f.storagePath, f.name) : null),
  })));
  void l.ref.update({ views: FieldValue.increment(1), lastViewAt: now() }).catch(() => null);
  c.header('Cache-Control', 'no-store');
  return c.json({ brand: { name: brand.get('name'), logoUrl: brand.get('logoUrl') ?? null }, title: req.get('title') ?? '', files });
});
