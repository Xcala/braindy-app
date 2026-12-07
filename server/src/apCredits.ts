// Carta blanca credits seen in the app (Nicolas 2026-12-04, «como Magnific y Higgsfield»): the balance, what each kind
// of request costs, this month's movements, a top-up through Stripe, and for NickMark the plan and a gift refill.
// The counting lives in autopilot.ts (creditsOf / costOf); this file only reads it and adds refills.
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { brandAccess } from './access.js';
import { AUTOPILOT_PLANS, COST, creditsOf } from './autopilot.js';
import { monthOf } from './usage.js';
import { addLot } from './creditBank.js';
import { stripe, toMinor } from './stripe.js';
import type { AuthEnv } from './auth.js';

/** Refills: bought credits last 3 years (creditBank.ts). 3,000 for USD 49 is the one in «Planes Braindy: dos puertas»; Nicolas
 *  (12-05) wants options from USD 5: small ones cost a little more per credit, big ones a little less. */
export const AP_PACKS = [
  { credits: 250, usd: 5 }, { credits: 800, usd: 15 }, { credits: 3_000, usd: 49 }, { credits: 6_500, usd: 99 }, { credits: 14_000, usd: 199 },
];
export const AP_PACK = AP_PACKS[2]!;
const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';

const nextMonth = (month: string) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1)).toISOString().slice(0, 10);
};

async function view(brandId: string) {
  const c = await creditsOf(brandId);
  if (!c) return null;
  const snap = await db.collection(`brands/${brandId}/requests`).where('apMonth', '==', c.month).select('title', 'apCredits', 'createdAt').get();
  const moves = snap.docs
    .map((d) => ({ id: d.id, title: String(d.get('title') ?? ''), cost: Number(d.get('apCredits')) || 0, at: d.get('createdAt')?.toMillis?.() ?? 0 }))
    // Paid rounds of changes (rounds.ts) show as their own lines.
    .concat((await db.collection(`brands/${brandId}/creditCharges`).where('month', '==', c.month).get()).docs.filter((d) => !d.get('waived'))
      .map((d) => ({ id: d.id, title: `${String(d.get('title') ?? '')} · ronda ${Number(d.get('round')) || ''}`, cost: Number(d.get('credits')) || 0, at: d.get('at')?.toMillis?.() ?? 0 })))
    .sort((a, b) => b.at - a.at).slice(0, 12);
  return { ...c, resets: nextMonth(c.month), costs: COST, pack: { credits: AP_PACK.credits, price: AP_PACK.usd, currency: 'usd' },
    packs: AP_PACKS.map((p) => ({ credits: p.credits, price: p.usd, currency: 'usd' })), moves };
}

/** Webhook: a paid refill becomes a lot that lasts 3 years (12-05, like Magnific), used after the month runs out. */
export async function addApPack(o: Record<string, any>) {
  const brandId = String(o.metadata?.brandId ?? ''), month = String(o.metadata?.month ?? monthOf());
  const credits = Number(o.metadata?.credits) || AP_PACK.credits;
  if (!brandId) return;
  await Promise.all([
    addLot(brandId, String(o.id), credits, (o.created ?? Date.now() / 1000) * 1000),
    db.doc(`brands/${brandId}/invoices/${o.id}`).set({
      concept: `${credits} créditos Braindy · carta blanca (${month})`, amount: (o.amount_total ?? 0) / 100, currency: o.currency,
      status: 'paid', date: new Date((o.created ?? Date.now() / 1000) * 1000), source: 'stripe',
    }, { merge: true }),
    db.collection('audit').doc().set({ type: 'ap_pack', brandId, month, credits, at: FieldValue.serverTimestamp() }),
  ]);
}

export const apCredits = new Hono<AuthEnv>();

apCredits.get('/brands/:brandId/credits', async (c) => {
  const { brandId } = c.req.param();
  const a = await brandAccess(c.get('user').uid, brandId);
  if (!a.member && !a.admin) return c.json({ error: 'forbidden' }, 403);
  return c.json({ credits: await view(brandId), admin: a.admin });
});

/** «Top up»: Stripe Checkout for one refill (or several of the same) (a one-time payment); comes back to the page it was bought from. */
apCredits.post('/brands/:brandId/credits/pack', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  const a = await brandAccess(uid, brandId);
  if (!a.member && !a.admin) return c.json({ error: 'forbidden' }, 403);
  const cr = await creditsOf(brandId);
  if (!cr) return c.json({ error: 'no_credits' }, 400);
  const { back, usd, qty: q } = await c.req.json<{ back?: string; usd?: number; qty?: number }>().catch(() => ({ back: '', usd: undefined, qty: 1 }));
  // How many of the same pack (12-05, like Magnific): 1 to 10.
  const qty = Math.min(10, Math.max(1, Math.floor(Number(q) || 1)));
  const pack = AP_PACKS.find((p) => p.usd === Number(usd)) ?? AP_PACK;
  const ret = `${PUBLIC_BASE}${typeof back === 'string' && back.startsWith('/') && !back.startsWith('//') ? back : '/plan'}`;
  const sep = ret.includes('?') ? '&' : '?';
  const customer = (await db.doc(`brands/${brandId}/billing/plan`).get()).get('stripeCustomerId') as string | undefined;
  const meta = { brandId, kind: 'ap_pack', month: cr.month, credits: String(pack.credits * qty), by: uid };
  const s = await stripe<{ url: string }>('POST', 'checkout/sessions', {
    mode: 'payment', ...(customer ? { customer } : {}),
    line_items: [{ quantity: qty, price_data: { currency: 'usd', unit_amount: toMinor(pack.usd), product_data: { name: `Braindy · ${pack.credits.toLocaleString('es-CO')} créditos` } } }],
    metadata: meta, payment_intent_data: { metadata: meta },
    success_url: `${ret}${sep}credits=ok`, cancel_url: `${ret}${sep}credits=canceled`,
  });
  return c.json({ url: s.url });
});

/** NickMark only: change the plan (inicio, pro, equipo, or none = no limit) or give credits for this month. */
apCredits.post('/brands/:brandId/credits/admin', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await brandAccess(uid, brandId)).admin) return c.json({ error: 'forbidden' }, 403);
  const b = await c.req.json<{ plan?: unknown; refill?: unknown }>().catch(() => ({} as { plan?: unknown; refill?: unknown }));
  const ref = db.doc(`brands/${brandId}`);
  const patch: Record<string, unknown> = {};
  if (b.plan !== undefined) {
    if (b.plan !== null && !(typeof b.plan === 'string' && b.plan in AUTOPILOT_PLANS)) return c.json({ error: 'bad_plan' }, 400);
    patch.plan = b.plan; patch.credits = FieldValue.delete();
  }
  const refill = Number(b.refill);
  if (b.refill !== undefined) {
    if (!Number.isInteger(refill) || refill < 1 || refill > 100_000) return c.json({ error: 'bad_refill' }, 400);
    patch.extra = { [monthOf()]: FieldValue.increment(refill) };
  }
  if (!Object.keys(patch).length) return c.json({ error: 'nothing' }, 400);
  await ref.set({ autopilot: patch }, { merge: true });
  await db.collection('audit').add({ type: 'ap_credits_set', brandId, plan: b.plan ?? null, refill: b.refill ?? null, by: uid, at: FieldValue.serverTimestamp() });
  return c.json({ credits: await view(brandId) });
});
