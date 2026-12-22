// Proposals for brands that are already in Braindy (Nicolas, 2026-12-22): the proposal is tied to the brand it is for
// (`brandId`), so «won» updates that client instead of creating a second one, and once it is sent the client finds it in
// Account › Mi plan. Read live from the proposals themselves: nothing is copied into the brand, so it can never go stale.
import { Hono } from 'hono';
import type { DocumentSnapshot } from 'firebase-admin/firestore';
import { brandAccess } from './access.js';
import type { AuthEnv } from './auth.js';
import { db } from './firebase.js';
import { adminUids, pushTo } from './push/send.js';

/** The brand this proposal is for, when it is not for a new client. */
export const linkedBrandId = (p: DocumentSnapshot): string | null => {
  const id = p.get('brandId');
  return typeof id === 'string' && id && (p.get('audience') ?? 'new') !== 'new' ? id : null;
};

/** What a client may see in their account: sent and not archived, or accepted. Never drafts nor lost ones. */
export const shownToClient = (p: { status?: unknown; audience?: unknown; archived?: unknown }) =>
  (p.audience ?? 'new') !== 'new' && (p.status === 'won' || (p.status === 'sent' && p.archived !== true));

const page = (key: string, lang: unknown) => `https://braindy.co${lang === 'es' ? '/es' : ''}/p/${key}`;

export const clientProposals = new Hono<AuthEnv>();

clientProposals.get('/brands/:brandId/proposals', async (c) => {
  const { brandId } = c.req.param();
  const a = await brandAccess(c.get('user').uid, brandId);
  // A proposal carries prices: the same people who see the plan and the payments.
  if (!a.member || !a.sections.includes('billing')) return c.json({ error: 'forbidden' }, 403);
  const q = await db.collection('proposals').where('brandId', '==', brandId).get();
  const items = await Promise.all(q.docs.filter((d) => shownToClient(d.data())).map(async (d) => {
    // The client opens the link they were sent (it counts as an open); NickMark opens the preview, which never counts.
    let key = (a.admin ? d.get('previewToken') : null) ?? d.get('linkSlug');
    if (!key) key = (await d.ref.collection('sends').orderBy('createdAt', 'desc').limit(1).get()).docs[0]?.get('token');
    if (!key) return null;
    const at = d.get('wonAt') ?? d.get('sentAt') ?? d.get('createdAt');
    return { id: d.id, title: String(d.get('title') ?? ''), status: d.get('status') as string, url: page(String(key), d.get('lang')), at: at?.toMillis?.() ?? 0, validUntil: d.get('validUntil') ?? null };
  }));
  return c.json({ proposals: items.filter((x) => !!x).sort((x, y) => y.at - x.at) });
});

/** NickMark hears about it: a current client's plan and charges are his to update, nothing changes on its own. */
export async function alertAccepted(brandId: string, proposalId: string, name: string) {
  const brand = String((await db.doc(`brands/${brandId}`).get()).get('name') ?? brandId);
  await pushTo(await adminUids(), {
    kind: 'decisions', tag: `proposal-${proposalId}`, url: `/plan?brand=${brandId}`,
    title: { es: `${brand} aceptó tu propuesta`, en: `${brand} accepted your proposal` },
    body: { es: `Firmó ${name}. Revisa su plan y su cobro.`, en: `Signed by ${name}. Review their plan and charges.` },
  }).catch(() => undefined);
}
