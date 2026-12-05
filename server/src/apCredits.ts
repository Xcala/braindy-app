// Carta blanca credits seen in the app (Nicolas 2026-12-04, «como Magnific y Higgsfield»): the balance, what each kind
// of request costs, this month's movements, a top-up through Stripe, and for NickMark the plan and a gift refill.
// The counting lives in autopilot.ts (creditsOf / costOf); this file only reads it and adds refills.
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { brandAccess } from './access.js';
import { AUTOPILOT_PLANS, COST, creditsOf } from './autopilot.js';
import { monthOf } from './usage.js';
import { stripe, toMinor } from './stripe.js';
import type { AuthEnv } from './auth.js';

/** One refill (prices of «Planes Braindy: dos puertas»): 3,000 credits for USD 49, added to the month it is bought. */
export const AP_PACK = { credits: 3_000, usd: 49 };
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
    .sort((a, b) => b.at - a.at).slice(0, 12);
  return { ...c, resets: nextMonth(c.month), costs: COST, pack: { credits: AP_PACK.credits, price: AP_PACK.usd, currency: 'usd' }, moves };
}

/** Webhook: a paid refill adds its credits to the month it was bought for. */
export async function addApPack(o: Record<string, any>) {
  const brandId = String(o.metadata?.brandId ?? ''), month = String(o.metadata?.month ?? monthOf());
  const credits = Number(o.metadata?.credits) || AP_PACK.credits;
  if (!brandId) return;
  await Promise.all([
    db.doc(`brands/${brandId}`).set({ autopilot: { extra: { [month]: FieldValue.increment(credits) } } }, { merge: true }),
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

/** «Top up»: Stripe Checkout for one refill (a one-time payment); comes back to the page it was bought from. */
apCredits.post('/brands/:brandId/credits/pack', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  const a = await brandAccess(uid, brandId);
  if (!a.member && !a.admin) return c.json({ error: 'forbidden' }, 403);
  const cr = await creditsOf(brandId);
  if (!cr) return c.json({ error: 'no_credits' }, 400);
  const { back } = await c.req.json<{ back?: string }>().catch(() => ({ back: '' }));
  const ret = `${PUBLIC_BASE}${typeof back === 'string' && back.startsWith('/') && !back.startsWith('//') ? back : '/plan'}`;
  const sep = ret.includes('?') ? '&' : '?';
  const customer = (await db.doc(`brands/${brandId}/billing/plan`).get()).get('stripeCustomerId') as string | undefined;
  const meta = { brandId, kind: 'ap_pack', month: cr.month, credits: String(AP_PACK.credits), by: uid };
  const s = await stripe<{ url: string }>('POST', 'checkout/sessions', {
    mode: 'payment', ...(customer ? { customer } : {}),
    line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: toMinor(AP_PACK.usd), product_data: { name: `Braindy · ${AP_PACK.credits.toLocaleString('es-CO')} créditos` } } }],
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
