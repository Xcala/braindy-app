// Bought credits that do not reset (Nicolas 2026-12-05, «como Magnific»): each paid refill is a lot in
// brands/{id}/creditLots/{stripeSessionId} = { credits, left, boughtAt, expiresAt } that lasts 3 years. They are used
// only after the month's plan credits run out, the lot that expires first going first. Gifts from NickMark stay
// monthly (autopilot.extra.{YYYY-MM}). Server only: clients see the balance through GET /credits.
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from './firebase.js';

export const LOT_YEARS = 3;
const lots = (brandId: string) => db.collection(`brands/${brandId}/creditLots`);
type Lot = { id: string; left: number; expiresAt: number };

async function liveLots(brandId: string): Promise<Lot[]> {
  const now = Date.now();
  return (await lots(brandId).get()).docs
    .map((d) => ({ id: d.id, left: Number(d.get('left')) || 0, expiresAt: (d.get('expiresAt') as Timestamp | undefined)?.toMillis() ?? 0 }))
    .filter((l) => l.left > 0 && l.expiresAt > now)
    .sort((a, b) => a.expiresAt - b.expiresAt);
}

/** The extra balance: how many credits are left in live lots, and when the first of them expires. */
export async function bankOf(brandId: string) {
  const l = await liveLots(brandId);
  return { bank: l.reduce((t, x) => t + x.left, 0), bankUntil: l[0] ? new Date(l[0].expiresAt).toISOString().slice(0, 10) : null };
}

/** A paid refill becomes a lot. The Stripe session id is the lot id, so a repeated webhook adds nothing twice. */
export async function addLot(brandId: string, id: string, credits: number, paidAtMs: number) {
  const ref = lots(brandId).doc(id);
  return db.runTransaction(async (tx) => {
    if ((await tx.get(ref)).exists) return false;
    const exp = new Date(paidAtMs); exp.setUTCFullYear(exp.getUTCFullYear() + LOT_YEARS);
    tx.set(ref, { credits, left: credits, boughtAt: Timestamp.fromMillis(paidAtMs), expiresAt: Timestamp.fromDate(exp), createdAt: FieldValue.serverTimestamp() });
    return true;
  });
}

/** Takes `need` credits from the lots, first to expire first. All or nothing: false when they do not add up. */
export async function drawFromLots(brandId: string, need: number) {
  if (need <= 0) return true;
  return db.runTransaction(async (tx) => {
    const now = Date.now();
    const snap = await tx.get(lots(brandId));
    const live = snap.docs
      .map((d) => ({ ref: d.ref, left: Number(d.get('left')) || 0, exp: (d.get('expiresAt') as Timestamp | undefined)?.toMillis() ?? 0 }))
      .filter((l) => l.left > 0 && l.exp > now).sort((a, b) => a.exp - b.exp);
    if (live.reduce((t, l) => t + l.left, 0) < need) return false;
    let rest = need;
    for (const l of live) {
      if (!rest) break;
      const take = Math.min(l.left, rest);
      tx.update(l.ref, { left: l.left - take, updatedAt: FieldValue.serverTimestamp() });
      rest -= take;
    }
    return true;
  });
}
