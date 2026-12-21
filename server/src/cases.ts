// Success cases: image uploads (admin) and the public view of the cases a proposal shows.
// Cases are written from the admin UI straight to Firestore (rules: admin only); prospects get them only here.
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { Hono, type MiddlewareHandler } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { db } from './firebase.js';
import type { AuthEnv } from './auth.js';

const BUCKET = process.env.FILES_BUCKET ?? 'braindy-app-files';
const bucket = () => getStorage().bucket(BUCKET);
const MAX = 30 * 1024 ** 2;

export const adminCases = new Hono<AuthEnv>();
const requireAdmin: MiddlewareHandler<AuthEnv> = async (c, next) => {
  const u = await db.doc(`users/${c.get('user').uid}`).get();
  if (u.get('role') !== 'admin') return c.json({ error: 'forbidden' }, 403);
  await next();
};
adminCases.use('*', requireAdmin);

/** Signed upload URL for one image of a case. */
adminCases.post('/cases/:id/uploads', async (c) => {
  const { id } = c.req.param();
  const b = await c.req.json<{ fileName?: string; contentType?: string; size?: number }>();
  const type = String(b.contentType || '');
  if (!/^image\/(png|jpe?g|webp|gif|svg\+xml|avif)$/.test(type) || !(Number(b.size) > 0) || Number(b.size) > MAX) return c.json({ error: 'invalid' }, 400);
  if (!(await db.doc(`cases/${id}`).get()).exists) return c.json({ error: 'not_found' }, 404);
  const ext = extname(String(b.fileName ?? '')).toLowerCase().replace(/[^.a-z0-9]/g, '') || '.jpg';
  const path = `cases/${id}/${randomUUID().slice(0, 12)}${ext}`;
  const [url] = await bucket().file(path).getSignedUrl({ version: 'v4', action: 'write', expires: Date.now() + 15 * 60 * 1000, contentType: type });
  return c.json({ path, url, contentType: type });
});

/** After the upload: a permanent link (download token) added to the case's images. */
adminCases.post('/cases/:id/uploads/complete', async (c) => {
  const { id } = c.req.param();
  const b = await c.req.json<{ path?: string; alt?: string }>();
  const path = String(b.path ?? '');
  if (!path.startsWith(`cases/${id}/`)) return c.json({ error: 'invalid' }, 400);
  const file = bucket().file(path);
  const [exists] = await file.exists();
  if (!exists) return c.json({ error: 'upload_missing' }, 409);
  const token = randomUUID();
  await file.setMetadata({ cacheControl: 'public, max-age=31536000', metadata: { firebaseStorageDownloadTokens: token } });
  const url = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  await db.doc(`cases/${id}`).update({ images: FieldValue.arrayUnion({ url, path, alt: String(b.alt ?? '').slice(0, 160) }), updatedAt: FieldValue.serverTimestamp() });
  return c.json({ url });
});

/** What the public page may show of a case. Drafts, hidden cases and the Drive link never leave the server. */
/** «a, b, c» → up to 6 short bubbles. */
const bubbles = (s: unknown) => (typeof s === 'string' ? s.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6).map((x) => x.slice(0, 40)) : []);

/** The logos picked for a proposal's close: name and logo of each case, in order (ready, showable, with a logo). */
export async function publicLogos(ids: unknown): Promise<Array<{ name: string; url: string }>> {
  const list = (Array.isArray(ids) ? ids : []).filter((x): x is string => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)).slice(0, 40);
  if (!list.length) return [];
  const snaps = await db.getAll(...list.map((id) => db.doc(`cases/${id}`)));
  return snaps.filter((s) => s.exists && s.get('canShow') === true && typeof s.get('logoUrl') === 'string')
    .map((s) => ({ name: String(s.get('name') ?? ''), url: String(s.get('logoUrl')) }));
}

export async function publicCases(ids: unknown): Promise<Array<Record<string, unknown>>> {
  const list = (Array.isArray(ids) ? ids : []).filter((x): x is string => typeof x === 'string' && /^[\w-]{1,64}$/.test(x)).slice(0, 12);
  if (!list.length) return [];
  const snaps = await db.getAll(...list.map((id) => db.doc(`cases/${id}`)));
  return snaps.filter((s) => s.exists && s.get('canShow') === true && s.get('status') === 'ready').map((s) => {
    const d = s.data() ?? {};
    return {
      id: s.id, name: d.name ?? '', sector: d.sector ?? 'other', year: d.year ?? '',
      title: d.title ?? '', titleEn: d.titleEn ?? '', summary: d.summary ?? '', summaryEn: d.summaryEn ?? '',
      metrics: Array.isArray(d.metrics) ? d.metrics.slice(0, 4) : [],
      images: Array.isArray(d.images) ? d.images.slice(0, 4).map((i: { url?: string; alt?: string }) => ({ url: i.url, alt: i.alt ?? '' })) : [],
      logoUrl: d.logoUrl ?? null,
      done: bubbles(d.done), doneEn: bubbles(d.doneEn),
    };
  });
}
