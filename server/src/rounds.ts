// Rounds of changes (Nicolas 2026-12-06): every piece includes the first version and 3 rounds of changes. From the 4th
// round on, each one costs 25 % of the piece's price, at least 200 credits. Our own errors are free: NickMark gives the
// round back (waive). Shown to the client as «Tu cuenta Braindy», the voice of the account: fixed rules, no haggling.
// Each paid round is a doc in brands/{id}/creditCharges = { month, credits, bank?, requestId, title, round, at, waived? }
// and creditsOf (autopilot.ts) counts it with the month's requests. Brands without a credit limit only count rounds.
import { FieldValue } from 'firebase-admin/firestore';
import type { DocumentReference, DocumentSnapshot } from 'firebase-admin/firestore';
import { Hono } from 'hono';
import { db } from './firebase.js';
import { brandAccess } from './access.js';
import { costOf, creditsOf } from './autopilot.js';
import { addLot, drawFromLots } from './creditBank.js';
import { ROUNDS_INCLUDED } from './catalog.js';
import { adminUids, pushTo } from './push/send.js';
import type { AuthEnv } from './auth.js';

export const ROUND_SHARE = 0.25;
export const ROUND_MIN = 200;

/** What one extra round costs for this request. */
export const roundPrice = (req: DocumentSnapshot) => Math.max(ROUND_MIN, Math.round((costOf(req) * ROUND_SHARE) / 10) * 10);

/** Rounds already asked for on this request (stored; older requests count their change requests once). */
export const roundsOf = (req: DocumentSnapshot) => Math.max(0, Math.floor(Number(req.get('rounds')) || 0));

export const charges = (brandId: string) => db.collection(`brands/${brandId}/creditCharges`);

/** A change request was made: count the round and, past the included ones, charge it. Returns false when it must wait
 *  for NickMark (no credits left): then the work is not queued. Never throws. */
export async function chargeRound(brandId: string, reqRef: DocumentReference): Promise<boolean> {
  try {
    const req = await reqRef.get();
    const round = roundsOf(req) + 1;
    await reqRef.update({ rounds: round });
    if (round <= ROUNDS_INCLUDED) return true;
    const credits = await creditsOf(brandId);
    if (!credits) return true;
    const cost = roundPrice(req);
    const need = Math.max(0, cost - credits.planLeft);
    if (credits.left < cost || !(await drawFromLots(brandId, need))) {
      await reqRef.update({ autopilotHold: { why: 'sin_creditos', cost, left: credits.left, at: FieldValue.serverTimestamp() } });
      await alertAdmin(brandId, req, cost, credits.left);
      return false;
    }
    await charges(brandId).add({
      month: credits.month, credits: cost, ...(need ? { bank: need } : {}), requestId: req.id,
      title: String(req.get('title') ?? ''), round, at: FieldValue.serverTimestamp(),
    });
    return true;
  } catch (e) {
    console.error('chargeRound', brandId, reqRef.id, e);
    return true;
  }
}

async function alertAdmin(brandId: string, req: DocumentSnapshot, cost: number, left: number) {
  const name = String((await db.doc(`brands/${brandId}`).get()).get('name') ?? brandId);
  await pushTo(await adminUids(), {
    kind: 'requests', tag: `round-${req.id}`, url: `/requests/${req.id}?brand=${encodeURIComponent(brandId)}`,
    title: { es: `${name}: ronda extra sin créditos`, en: `${name}: extra round without credits` },
    body: { es: `«${String(req.get('title') ?? '')}» pidió otra ronda (${cost}) y quedan ${left}.`, en: `«${String(req.get('title') ?? '')}» asked for another round (${cost}) with ${left} left.` },
  }).catch(() => undefined);
}

export const rounds = new Hono<AuthEnv>();

/** The round counter of a request, for the review screen: used, included, and what the next one costs. */
rounds.get('/brands/:brandId/requests/:requestId/rounds', async (c) => {
  const { brandId, requestId } = c.req.param();
  const a = await brandAccess(c.get('user').uid, brandId);
  if (!a.member && !a.admin) return c.json({ error: 'forbidden' }, 403);
  const req = await db.doc(`brands/${brandId}/requests/${requestId}`).get();
  if (!req.exists) return c.json({ error: 'not_found' }, 404);
  const credits = await creditsOf(brandId);
  const paid = (await charges(brandId).where('requestId', '==', requestId).get()).docs
    .filter((d) => !d.get('waived')).map((d) => ({ id: d.id, round: Number(d.get('round')) || 0, credits: Number(d.get('credits')) || 0 }));
  return c.json({ used: roundsOf(req), included: ROUNDS_INCLUDED, next: roundPrice(req), metered: !!credits, left: credits?.left ?? null, paid });
});

/** NickMark: «this one was our mistake», the round's credits go back. Bought credits come back as a new lot. */
rounds.post('/brands/:brandId/credit-charges/:chargeId/waive', async (c) => {
  const { brandId, chargeId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await brandAccess(uid, brandId)).admin) return c.json({ error: 'forbidden' }, 403);
  const ref = charges(brandId).doc(chargeId);
  const snap = await ref.get();
  if (!snap.exists) return c.json({ error: 'not_found' }, 404);
  if (snap.get('waived')) return c.json({ ok: true });
  await ref.update({ waived: true, waivedBy: uid, waivedAt: FieldValue.serverTimestamp() });
  const bank = Number(snap.get('bank')) || 0;
  if (bank) await addLot(brandId, `waive-${chargeId}`, bank, Date.now());
  await db.collection('audit').doc().set({ type: 'round_waived', brandId, chargeId, by: uid, at: FieldValue.serverTimestamp() });
  return c.json({ ok: true });
});
