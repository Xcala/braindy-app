// «Publish it / schedule it» (2026-12-16, Puerta del Sol wanted the approved reel out at a set hour). After approving a
// piece, whoever can approve picks now or a day and hour, the networks and (optionally) the caption. This route checks
// access, signs links to the approved files (7 days; Metricool copies them when the post is created) and leaves the job
// in brands/{id}/publishRequests/{requestId}; the worker on NickMark's PC schedules it in Metricool, which publishes.
import { Hono } from 'hono';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { brandAccess } from './access.js';
import { bucket, canApprove } from './requests.js';
import type { AuthEnv } from './auth.js';

const NETWORKS = ['instagram', 'facebook', 'tiktok', 'linkedin', 'youtube', 'pinterest', 'threads', 'twitter', 'gmb'];
const now = () => FieldValue.serverTimestamp();
export const socialPublish = new Hono<AuthEnv>();

async function allowed(uid: string, brandId: string) {
  const a = await brandAccess(uid, brandId);
  return a.member && (a.admin || (await canApprove(uid, brandId)));
}

socialPublish.post('/brands/:brandId/requests/:requestId/publish', async (c) => {
  const { brandId, requestId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await allowed(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const b = await c.req.json<{ when?: string | null; networks?: string[]; kind?: string; caption?: string }>().catch(() => null);
  if (!b) return c.json({ error: 'bad_request' }, 400);
  const brand = await db.doc(`brands/${brandId}`).get();
  if (!/^\d+$/.test(String(brand.get('metricoolBrand') ?? ''))) return c.json({ error: 'not_connected' }, 400);
  const r = await db.doc(`brands/${brandId}/requests/${requestId}`).get();
  if (!r.exists) return c.json({ error: 'not_found' }, 404);
  if (!['approved', 'published'].includes(String(r.get('status')))) return c.json({ error: 'not_approved' }, 400);
  const when = b.when ? new Date(b.when) : null;
  if (when && (Number.isNaN(when.getTime()) || when.getTime() < Date.now() - 60_000 || when.getTime() > Date.now() + 180 * 864e5)) return c.json({ error: 'bad_date' }, 400);
  const networks = [...new Set((b.networks ?? []).filter((n) => NETWORKS.includes(n)))];
  if (!networks.length) return c.json({ error: 'no_networks' }, 400);
  const versionId = String(r.get('latestVersion') ?? '');
  const v = versionId ? await db.doc(`brands/${brandId}/requests/${requestId}/versions/${versionId}`).get() : null;
  const files = ((v?.get('files') as Array<{ name?: string; contentType?: string; storagePath?: string }> | undefined) ?? [])
    .filter((f) => f.storagePath?.startsWith(`brands/${brandId}/`) && /^(image|video)\//.test(f.contentType ?? '')).slice(0, 10);
  if (!files.length) return c.json({ error: 'no_media' }, 400);
  const expires = Date.now() + 7 * 864e5 - 60_000;
  const media = await Promise.all(files.map(async (f) => ({
    name: String(f.name ?? ''), contentType: String(f.contentType),
    url: (await bucket().file(f.storagePath!).getSignedUrl({ version: 'v4', action: 'read', expires }))[0],
  })));
  const ref = db.doc(`brands/${brandId}/publishRequests/${requestId}`);
  const prev = await ref.get();
  if (['queued', 'running'].includes(String(prev.get('state')))) return c.json({ error: 'busy' }, 409);
  await ref.set({
    state: 'queued', when: when ? Timestamp.fromDate(when) : null, networks, kind: b.kind === 'story' ? 'story' : 'feed',
    caption: String(b.caption ?? '').trim().slice(0, 2200), versionId, media, title: String(r.get('title') ?? ''),
    by: uid, at: now(),
  });
  await db.collection('audit').doc().set({ type: 'publish_requested', brandId, requestId, by: uid, at: now(), when: b.when ?? 'now', networks });
  return c.json({ ok: true });
});

/** Takes back a publication that has not reached Metricool yet. */
socialPublish.delete('/brands/:brandId/requests/:requestId/publish', async (c) => {
  const { brandId, requestId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await allowed(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const ref = db.doc(`brands/${brandId}/publishRequests/${requestId}`);
  const state = String((await ref.get()).get('state') ?? '');
  if (!['queued', 'failed'].includes(state)) return c.json({ error: 'too_late' }, 409);
  await ref.delete();
  return c.json({ ok: true });
});
