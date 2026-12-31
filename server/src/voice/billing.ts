// Charging the voice agent (Nicolas, 2026-12-31), with nothing by hand: the brand accepts the plan on Stripe with its card;
// once a month closes, the minutes over the plan are charged to that same card; if a charge fails, the same clock as
// website hosting runs (notice the day it fails and on day 7, suspended on day 15) and paying brings everything back.
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import type { AuthEnv } from '../auth.js';
import { brandAccess } from '../access.js';
import { logError } from '../guard.js';
import { notify } from '../notify.js';
import { stripe, stripeConfigured, toMinor } from '../stripe.js';
import { customerFor, ownerOrAdmin } from '../billing.js';
import { renewsAt } from '../hostingBrand.js';
import { forgetAgent, type VoiceAgent } from './config.js';
import { VoiceError, assignNumber, numbers, setPublic } from './elevenlabs.js';
import { planOf, planRef, statusOf, termsOf } from './plan.js';
import { addUp, callsSince, monthKey, monthStart } from './usage.js';

const PUBLIC_BASE = process.env.PUBLIC_BASE_URL ?? 'https://braindy-app-staging.web.app';
const DAY = 864e5;
export const NOTICE_DAY = 7, PAUSE_DAY = 15;
const now = () => FieldValue.serverTimestamp();
const audit = (type: string, brandId: string, more: object = {}) => db.collection('audit').doc().set({ type, brandId, ...more, at: now() });
const agentsOf = async (brandId: string) => (await db.collection('voiceAgents').where('brandId', '==', brandId).get()).docs.map((d) => ({ id: d.id, ...(d.data() as VoiceAgent) }));

export const voiceBilling = new Hono<AuthEnv>();

/** Start paying (Stripe Checkout, with the extra minutes explained next to the button), or fix a failed charge (Stripe portal). */
voiceBilling.post('/brands/:brandId/billing/voice', async (c) => {
  const { brandId } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await ownerOrAdmin(uid, brandId))) return c.json({ error: 'forbidden' }, 403);
  if (!stripeConfigured()) return c.json({ error: 'stripe_not_configured' }, 503);
  if (!(await agentsOf(brandId)).length) return c.json({ error: 'no_agent' }, 409);
  const { lang } = await c.req.json<{ lang?: string }>().catch(() => ({ lang: 'es' }));
  const p = await planOf(brandId);
  const back = `${PUBLIC_BASE}/agents`;
  try {
    // A failed charge is paid in Stripe's portal. A plan that ended starts again below.
    if (p.voiceSubscriptionId && p.voiceStatus !== 'canceled') {
      if (statusOf(p) === 'active') return c.json({ error: 'already' }, 409);
      const s = await stripe<{ url: string }>('POST', 'billing_portal/sessions', { customer: p.stripeCustomerId, return_url: back });
      return c.json({ url: s.url });
    }
    const { cur, price, included, extra } = termsOf({ hostingCur: p.hostingCur });
    const meta = { brandId, kind: 'voice', cur, price, included, extra };
    const money = (n: number) => (cur === 'cop' ? `$${n.toLocaleString('es-CO')}` : `US$${n.toFixed(2)}`);
    const session = await stripe<{ url: string }>('POST', 'checkout/sessions', {
      mode: 'subscription', customer: await customerFor(brandId, p), locale: lang === 'en' ? 'en' : 'es',
      success_url: `${back}?plan=ok`, cancel_url: back, metadata: meta, subscription_data: { metadata: meta },
      custom_text: { submit: { message: lang === 'en'
        ? `Includes ${included} minutes a month, shared by your agents. Each extra minute costs ${money(extra)} and is charged to this card when the month closes. If a charge fails and is not paid in ${PAUSE_DAY} days, the agent stops answering.`
        : `Incluye ${included} minutos al mes, compartidos entre tus agentes. Cada minuto extra cuesta ${money(extra)} y se cobra a esta tarjeta al cerrar el mes. Si un cobro falla y no se paga en ${PAUSE_DAY} días, el agente deja de contestar.` } },
      line_items: [{ quantity: 1, price_data: { currency: cur, unit_amount: toMinor(price), recurring: { interval: 'month' }, product_data: { name: lang === 'en' ? 'Braindy · Voice agent' : 'Braindy · Agente de voz' } } }],
    });
    return c.json({ url: session.url });
  } catch (e) { logError(e, { where: 'voice-checkout', brandId }); return c.json({ error: 'stripe' }, 502); }
});

/** NickMark: suspend or bring back by hand (a courtesy, a dispute). */
voiceBilling.post('/brands/:brandId/voice-plan/:action', async (c) => {
  const { brandId, action } = c.req.param();
  const uid = c.get('user').uid;
  if (!(await brandAccess(uid, brandId)).admin) return c.json({ error: 'forbidden' }, 403);
  if (action !== 'suspend' && action !== 'resume') return c.json({ error: 'not_found' }, 404);
  try {
    if (action === 'suspend') await suspend(brandId, uid); else { await resume(brandId, uid); await planRef(brandId).set({ voiceFailedAt: FieldValue.delete(), voiceFailed: FieldValue.delete(), voiceDunning: FieldValue.delete() }, { merge: true }); }
    return c.json({ ok: true });
  } catch (e) {
    if (e instanceof VoiceError) return c.json({ error: e.code }, 502);
    throw e;
  }
});

// ---------- suspend and bring back ----------
/** People and tools are locked at once; then the numbers stop answering and the web link closes. Nothing is deleted.
 *  What ElevenLabs refuses is tried again every day. */
export async function suspend(brandId: string, by: string) {
  await planRef(brandId).set({ voicePaused: true, voicePausedAt: now(), voiceSuspendPending: true, voiceResumePending: FieldValue.delete() }, { merge: true });
  for (const a of await agentsOf(brandId)) {
    await db.doc(`voiceAgents/${a.id}`).set({ active: false }, { merge: true });
    forgetAgent(a.id);
    if (a.phone?.id && (await numbers()).find((n) => n.id === a.phone!.id)?.agentId === a.id) await assignNumber(a.phone.id, null);
    await setPublic(a.id, false);
  }
  await planRef(brandId).set({ voiceSuspendPending: FieldValue.delete() }, { merge: true });
  await audit('voice_suspended', brandId, { by });
}

/** People get in at once; each agent gets its own number back. What ElevenLabs refuses is tried again every day. */
export async function resume(brandId: string, by: string) {
  await planRef(brandId).set({ voicePaused: false, voiceResumePending: true, voiceSuspendPending: FieldValue.delete() }, { merge: true });
  for (const a of await agentsOf(brandId)) {
    if (a.active !== false) continue;
    if (a.phone?.id) {
      const n = (await numbers()).find((x) => x.id === a.phone!.id);
      if (n && !n.agentId) await assignNumber(n.id, a.id);
      else if (n?.agentId !== a.id) { await db.doc(`voiceAgents/${a.id}`).set({ phone: null }, { merge: true }); logError(new Error('voice number no longer free'), { where: 'voice-resume', brandId }); }
    }
    await setPublic(a.id, true);
    await db.doc(`voiceAgents/${a.id}`).set({ active: true }, { merge: true });
    forgetAgent(a.id);
  }
  await planRef(brandId).set({ voiceResumePending: FieldValue.delete(), voiceResumedAt: now() }, { merge: true });
  await audit('voice_resumed', brandId, { by });
}

// ---------- Stripe webhook ----------
const kindOf = (o: Record<string, any>) => o.metadata?.kind ?? o.subscription_details?.metadata?.kind ?? o.parent?.subscription_details?.metadata?.kind;
const subOf = (o: Record<string, any>) => o.subscription ?? o.parent?.subscription_details?.subscription;
export function isVoiceEvent(o: Record<string, any>, plan: Record<string, any>) {
  const kind = kindOf(o);
  if (kind) return kind === 'voice' || kind === 'voice_extra';
  const sub = subOf(o);
  return !!sub && sub === plan.voiceSubscriptionId;
}

/** What is owed: one mark per unpaid invoice, so paying one does not forgive another. The clock starts with the first. */
async function owe(brandId: string, mark: string) {
  const first = !(await planOf(brandId)).voiceFailedAt;
  await planRef(brandId).set({ voiceFailed: FieldValue.arrayUnion(mark), ...(first ? { voiceFailedAt: now(), voiceDunning: 0 } : {}) }, { merge: true });
  if (first) await notify(brandId, 'voice_failed');
}
async function settle(brandId: string, mark: string | null) {
  const p = await planOf(brandId);
  const left = mark ? ((p.voiceFailed ?? []) as string[]).filter((x) => x !== mark) : [];
  if (left.length) { await planRef(brandId).set({ voiceFailed: left }, { merge: true }); return; }
  if (p.voiceFailedAt) await planRef(brandId).set({ voiceFailedAt: FieldValue.delete(), voiceFailed: FieldValue.delete(), voiceDunning: FieldValue.delete() }, { merge: true });
  if (p.voicePaused) {
    await resume(brandId, 'stripe').then(() => notify(brandId, 'voice_resumed'), (e) => logError(e, { where: 'voice-resume', brandId }));
  }
}

export async function onVoiceEvent(brandId: string, type: string, o: Record<string, any>) {
  const ref = planRef(brandId);
  if (type === 'checkout.session.completed' && o.payment_status === 'paid') {
    const m = o.metadata ?? {};
    await ref.set({
      voiceStatus: 'active', voiceSubscriptionId: o.subscription ?? null, voiceActivatedAt: now(), voiceCur: m.cur ?? o.currency ?? 'usd',
      voicePrice: Number(m.price), voiceIncluded: Number(m.included), voiceExtra: Number(m.extra), ...(o.customer ? { stripeCustomerId: o.customer } : {}),
    }, { merge: true });
    if (o.customer) await db.doc(`stripeCustomers/${o.customer}`).set({ brandId });
    await audit('voice_plan_paid', brandId);
    // Starting again brings everything back; what the old plan left unpaid, Stripe keeps collecting.
    await settle(brandId, null);
    return;
  }
  if (type === 'invoice.paid' || type === 'invoice.payment_failed') {
    const paid = type === 'invoice.paid';
    const extra = kindOf(o) === 'voice_extra';
    if (extra) await db.doc(`brands/${brandId}/voiceCharges/${o.metadata?.month}`).set({ status: paid ? 'paid' : 'failed', updatedAt: now() }, { merge: true });
    else if (renewsAt(o)) await ref.set({ voiceNextChargeAt: renewsAt(o) }, { merge: true });
    if (paid) await settle(brandId, o.id);
    // A first payment that never went through is not a debt: only the running plan's invoices and the extra minutes are.
    else if (extra || subOf(o) === (await planOf(brandId)).voiceSubscriptionId) await owe(brandId, o.id);
    return;
  }
  // An older subscription ending says nothing about the current one.
  if (type === 'customer.subscription.deleted' && o.id === (await planOf(brandId)).voiceSubscriptionId) {
    await ref.set({ voiceStatus: 'canceled' }, { merge: true });
    await owe(brandId, 'ended');
  }
}

// ---------- once a day ----------
/** Charges last month's minutes over the plan to the card of the plan. Each step can be repeated without charging twice. */
export async function chargeExtra(brandId: string, at = new Date()) {
  const p = await planOf(brandId);
  if (p.voiceStatus !== 'active' || !p.voiceSubscriptionId || !p.stripeCustomerId) return 'no_plan';
  const end = monthStart(at);
  // A day of margin: the last calls of the month arrive a little after they end.
  if (at.getTime() - end.getTime() < DAY) return 'early';
  const start = monthStart(new Date(end.getTime() - DAY));
  const since = Math.max(start.getTime(), p.voiceActivatedAt?.toMillis?.() ?? Infinity);
  if (since >= end.getTime()) return 'none';
  const month = monthKey(start);
  const ref = db.doc(`brands/${brandId}/voiceCharges/${month}`);
  let done = (await ref.get()).data();
  if (done?.status && done.status !== 'charging') return 'done';
  const { cur, included, extra } = termsOf(p);
  if (!done) {
    // Counted once and written down: a retry charges the same minutes. Only calls after the brand accepted the plan.
    const u = addUp((await callsSince(brandId, new Date(since))).filter((c) => c.ms! < end.getTime()), included);
    done = { month, minutes: u.minutes, included, extra: u.extra, cur, unit: extra, amount: Math.round(u.extra * extra * 100) / 100, status: u.extra ? 'charging' : 'none', at: now() };
    await ref.set(done);
  }
  if (!done.amount) return 'none';
  const key = (step: string) => `voice-extra-${brandId}-${month}-${step}`;
  let id = done.invoiceId as string | undefined;
  if (!id) {
    const sub = await stripe<{ default_payment_method?: string | null }>('GET', `subscriptions/${p.voiceSubscriptionId}`);
    id = (await stripe<{ id: string }>('POST', 'invoices', {
      customer: p.stripeCustomerId, currency: done.cur, collection_method: 'charge_automatically', auto_advance: false, pending_invoice_items_behavior: 'exclude',
      ...(sub.default_payment_method ? { default_payment_method: sub.default_payment_method } : {}), metadata: { brandId, kind: 'voice_extra', month },
    }, key('invoice'))).id;
    await ref.set({ invoiceId: id }, { merge: true });
  }
  let inv = await stripe<{ status: string; total: number }>('GET', `invoices/${id}`);
  if (inv.status === 'draft') {
    if (!inv.total) {
      await stripe('POST', 'invoiceitems', { customer: p.stripeCustomerId, invoice: id, currency: done.cur, amount: toMinor(done.amount), metadata: { brandId, kind: 'voice_extra', month },
        description: `Agente de voz · ${done.extra} minutos extra de ${month}` }, key('item'));
    }
    // From here Stripe charges and retries on its own; the webhook says how it went.
    inv = await stripe('POST', `invoices/${id}/finalize`, { auto_advance: true }, key('finalize'));
  }
  if (inv.status === 'open') await stripe('POST', `invoices/${id}/pay`, {}, key('pay')).catch(() => undefined);
  await db.runTransaction(async (t) => { if ((await t.get(ref)).get('status') === 'charging') t.set(ref, { status: 'invoiced' }, { merge: true }); });
  await audit('voice_extra_charged', brandId, { month, minutes: done.extra, amount: done.amount, cur: done.cur });
  return 'charged';
}

/** Extra minutes, the day 7 notice, the day 15 suspension and any return still pending. */
export async function voiceDaily(at = new Date()) {
  const brands = [...new Set((await db.collection('voiceAgents').get()).docs.map((d) => String(d.get('brandId') ?? '')).filter(Boolean))];
  const out = { charged: 0, warned: 0, suspended: 0, failed: 0 };
  for (const b of brands) {
    try {
      if ((await chargeExtra(b, at)) === 'charged') out.charged++;
    } catch (e) { out.failed++; logError(e, { where: 'voice-extra', brandId: b }); }
    try {
      const p = await planOf(b);
      if (p.voiceResumePending) await resume(b, 'cron');
      if (p.voiceSuspendPending) await suspend(b, 'cron');
      const failed = p.voiceFailedAt?.toMillis?.() as number | undefined;
      if (!failed || p.voicePaused) continue;
      const days = Math.floor((at.getTime() - failed) / DAY);
      if (days >= PAUSE_DAY) { await suspend(b, 'cron').finally(() => notify(b, 'voice_paused')); out.suspended++; }
      else if (days >= NOTICE_DAY && (p.voiceDunning ?? 0) < NOTICE_DAY) { await planRef(b).set({ voiceDunning: NOTICE_DAY }, { merge: true }); await notify(b, 'voice_pause_soon'); out.warned++; }
    } catch (e) { out.failed++; logError(e, { where: 'voice-dunning', brandId: b }); }
  }
  return out;
}
