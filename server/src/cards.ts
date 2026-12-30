// Saved cards (Mi cuenta › Tarjetas). The card is typed into Stripe's own field (Stripe.js iframe), so the
// number and CVV go straight to Stripe and never touch Braindy. Stripe checks the CVV once on setup and keeps
// the card for later charges; nobody stores the CVV (PCI forbids it). We only ever see brand, last 4, expiry.
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { stripe, stripeConfigured } from './stripe.js';
import { customerFor, ownerOrAdmin, planRef } from './billing.js';
import type { AuthEnv } from './auth.js';

const PK = process.env.STRIPE_PUBLISHABLE_KEY?.trim() || null;
const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';

type Pm = { id: string; customer?: string | null; card?: { brand: string; last4: string; exp_month: number; exp_year: number; wallet?: unknown }; billing_details?: { name?: string | null } };
type Customer = { invoice_settings?: { default_payment_method?: string | null } };

export const cards = new Hono<AuthEnv>();

const guard = async (uid: string, brandId: string) => ownerOrAdmin(uid, brandId);
const audit = (type: string, brandId: string, uid: string) => db.collection('audit').doc().set({ type, brandId, uid, at: FieldValue.serverTimestamp() });

cards.get('/brands/:brandId/cards', async (c) => {
  const { brandId } = c.req.param();
  if (!(await guard(c.get('user').uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  if (!stripeConfigured()) return c.json({ publishableKey: null, cards: [] });
  const customer = (await planRef(brandId).get()).get('stripeCustomerId') as string | undefined;
  if (!customer) return c.json({ publishableKey: PK, cards: [] });
  const [list, cust] = await Promise.all([
    stripe<{ data: Pm[] }>('GET', `customers/${customer}/payment_methods`, { type: 'card', limit: 20 }),
    stripe<Customer>('GET', `customers/${customer}`),
  ]);
  const def = cust.invoice_settings?.default_payment_method ?? list.data[0]?.id;
  return c.json({
    publishableKey: PK,
    cards: list.data.filter((p) => p.card).map((p) => ({
      id: p.id, brand: p.card!.brand, last4: p.card!.last4, expMonth: p.card!.exp_month, expYear: p.card!.exp_year,
      name: p.billing_details?.name ?? null, isDefault: p.id === def,
    })),
  });
});

/** Starts adding a card: a SetupIntent for the in-app Stripe field, or (no publishable key yet) Stripe's hosted page. */
cards.post('/brands/:brandId/cards/setup', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await guard(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  if (!stripeConfigured()) return c.json({ error: 'stripe_not_configured' }, 503);
  const customer = await customerFor(brandId, ((await planRef(brandId).get()).data() ?? {}) as Parameters<typeof customerFor>[1]);
  if (PK) {
    const si = await stripe<{ client_secret: string }>('POST', 'setup_intents', {
      customer, usage: 'off_session', payment_method_types: ['card'], metadata: { brandId, kind: 'saved_card' },
    });
    return c.json({ clientSecret: si.client_secret });
  }
  const s = await stripe<{ url: string }>('POST', 'checkout/sessions', {
    mode: 'setup', customer, currency: 'usd', payment_method_types: ['card'], metadata: { brandId, kind: 'saved_card' },
    success_url: `${PUBLIC_BASE}/cards?added=1`, cancel_url: `${PUBLIC_BASE}/cards`,
  });
  return c.json({ url: s.url });
});

/** Only cards of this brand's own Stripe customer can be touched. */
async function ownCard(brandId: string, pmId: string) {
  const customer = (await planRef(brandId).get()).get('stripeCustomerId') as string | undefined;
  if (!customer || !/^pm_[A-Za-z0-9]+$/.test(pmId)) return null;
  const pm = await stripe<Pm>('GET', `payment_methods/${pmId}`);
  return pm.customer === customer ? customer : null;
}

cards.post('/brands/:brandId/cards/:pm/default', async (c) => {
  const { brandId, pm } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await guard(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const customer = await ownCard(brandId, pm);
  if (!customer) return c.json({ error: 'not_found' }, 404);
  await stripe('POST', `customers/${customer}`, { invoice_settings: { default_payment_method: pm } });
  // Running subscriptions (plan, hosting) charge the new default card too.
  const subs = await stripe<{ data: Array<{ id: string }> }>('GET', 'subscriptions', { customer, status: 'active', limit: 20 });
  await Promise.all(subs.data.map((s) => stripe('POST', `subscriptions/${s.id}`, { default_payment_method: pm })));
  await audit('card_default', brandId, uid);
  return c.json({ ok: true });
});

cards.delete('/brands/:brandId/cards/:pm', async (c) => {
  const { brandId, pm } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await guard(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  if (!(await ownCard(brandId, pm))) return c.json({ error: 'not_found' }, 404);
  await stripe('POST', `payment_methods/${pm}/detach`);
  await audit('card_removed', brandId, uid);
  return c.json({ ok: true });
});

/** After the in-app field confirms: the first card becomes the default, and it is logged (no card data). */
cards.post('/brands/:brandId/cards/added', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await guard(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  const customer = (await planRef(brandId).get()).get('stripeCustomerId') as string | undefined;
  if (customer) {
    const [list, cust] = await Promise.all([
      stripe<{ data: Pm[] }>('GET', `customers/${customer}/payment_methods`, { type: 'card', limit: 1 }),
      stripe<Customer>('GET', `customers/${customer}`),
    ]);
    const newest = list.data[0]?.id;
    if (newest && !cust.invoice_settings?.default_payment_method) await stripe('POST', `customers/${customer}`, { invoice_settings: { default_payment_method: newest } });
  }
  await audit('card_added', brandId, uid);
  return c.json({ ok: true });
});
