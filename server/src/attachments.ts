// Remove a photo or file attached to a request by mistake (12-20, a client: «se me fueron unas fotos y no me deja eliminarlas»).
// Who: NickMark, whoever opened the request, anyone who approves, or the author of the note it came with.
// The file leaves the request and goes to the trash (30 days to restore), so a wrong photo stops showing anywhere.
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { brandAccess } from './access.js';
import { canApprove } from './requests.js';
import { trashAsset } from './fileOps.js';
import { forgetSearch } from './search.js';
import type { AuthEnv } from './auth.js';

type Att = { assetId?: string };
export const attachments = new Hono<AuthEnv>();

attachments.post('/brands/:brandId/requests/:requestId/attachments/remove', async (c) => {
  const { brandId, requestId } = c.req.param();
  const uid = c.get('user').uid;
  const b = await c.req.json<{ assetId?: unknown; commentId?: unknown }>().catch(() => ({} as Record<string, never>));
  const assetId = String(b.assetId ?? ''), commentId = b.commentId ? String(b.commentId) : '';
  if (!assetId || assetId.includes('/') || commentId.includes('/')) return c.json({ error: 'invalid' }, 400);
  const access = await brandAccess(uid, brandId);
  if (!access.member && !access.admin) return c.json({ error: 'forbidden' }, 403);
  const ref = db.doc(`brands/${brandId}/requests/${requestId}`);
  const r = await ref.get();
  if (!r.exists) return c.json({ error: 'not_found' }, 404);
  const target = commentId ? ref.collection('comments').doc(commentId) : ref;
  const snap = commentId ? await target.get() : r;
  if (!snap.exists) return c.json({ error: 'not_found' }, 404);
  const mayEdit = access.admin || r.get('createdBy') === uid || (commentId && snap.get('author') === uid) || (await canApprove(uid, brandId));
  if (!mayEdit) return c.json({ error: 'forbidden' }, 403);
  const field = commentId ? 'files' : 'cards.product.files';
  const list = (snap.get(field) as Att[] | undefined) ?? [];
  if (!list.some((f) => f.assetId === assetId)) return c.json({ error: 'not_found' }, 404);
  await target.update({ [field]: list.filter((f) => f.assetId !== assetId), ...(commentId ? {} : { updatedAt: FieldValue.serverTimestamp() }) });
  await trashAsset(brandId, assetId, uid).catch(() => false);
  forgetSearch(brandId);
  await db.collection('audit').doc().set({ type: 'attachment_removed', brandId, requestId, commentId: commentId || null, assetId, by: uid, at: FieldValue.serverTimestamp() });
  return c.json({ ok: true });
});
