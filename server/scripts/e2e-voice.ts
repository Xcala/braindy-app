// End-to-end of the voice agent settings and call history, through the real routes, on LOCAL EMULATORS ONLY
// (npm run test:voice) with a stand-in for ElevenLabs: a brand sees only its own agent and calls, only NickMark changes
// them, a new brand's agent never keeps the first restaurant's words, and a number is never taken from another brand.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createHmac } from 'node:crypto';
import { Hono } from 'hono';
import { Timestamp } from 'firebase-admin/firestore';
import type { AuthEnv } from '../src/auth.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('emulators only');
process.env.GOOGLE_CLOUD_PROJECT = 'demo-braindy';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const make = (prompt: string): Any => ({ conversation_config: { tts: { voice_id: 'v' }, agent: { first_message: 'x', prompt: { prompt, tool_ids: ['t1', 't2'], knowledge_base: [{ id: 'pds' }] } } } });
const TPL = 'agent_template_0001';
const agents: Record<string, Any> = { [TPL]: make('Puerta del Sol'), agent_other_0001: make('Otra') };
const phones: Any[] = [{ phone_number_id: 'n1', phone_number: '+14085550101', assigned_agent: null }, { phone_number_id: 'n2', phone_number: '+14085550102', assigned_agent: { agent_id: 'agent_other_0001' } }];
let refusePatch = false;
const eleven = createServer((req, res) => {
  let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
    const body = raw ? JSON.parse(raw) : {}, path = req.url!, id = path.split('/')[4]!;
    const send = (v: unknown, s = 200) => { res.statusCode = s; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(v)); };
    if (req.headers['xi-api-key'] !== 'k') return send({}, 401);
    if (path.endsWith('/duplicate')) { const n = `agent_new_000${Object.keys(agents).length}`; agents[n] = structuredClone(agents[id]); return send({ agent_id: n }); }
    if (path.endsWith('/audio')) { res.setHeader('Content-Type', 'audio/mpeg'); return res.end('sound'); }
    if (path.includes('/phone-numbers')) { if (req.method === 'PATCH') phones.find((p) => p.phone_number_id === id).assigned_agent = { agent_id: body.agent_id }; return send(phones); }
    if (req.method === 'DELETE') { delete agents[id]; return send({}); }
    if (req.method === 'PATCH') {
      if (refusePatch) return send({}, 422);
      if (body.platform_settings) { agents[id].locked = body.platform_settings.auth.enable_auth; return send(agents[id]); }
      const a = body.conversation_config.agent, to = agents[id].conversation_config.agent;
      to.first_message = a.first_message; Object.assign(to.prompt, a.prompt);
    }
    return send(agents[id]);
  });
});
await new Promise<void>((r) => eleven.listen(0, '127.0.0.1', r));
Object.assign(process.env, { ELEVENLABS_BASE_URL: `http://127.0.0.1:${(eleven.address() as AddressInfo).port}`, ELEVENLABS_API_KEY: 'k', VOICE_TEMPLATE_AGENT: TPL });

// Stand-in for Stripe: remembers what was asked, and an idempotency key repeated does nothing twice.
const asked: Array<{ path: string; p: URLSearchParams; key?: string }> = [];
const invoices: Record<string, Any> = {}, done = new Map<string, Any>();
const bank = createServer((req, res) => {
  let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
    const path = req.url!.replace('/v1/', ''), p = new URLSearchParams(raw), key = req.headers['idempotency-key'] as string | undefined;
    const send = (v: Any) => { if (key) done.set(key, v); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(v)); };
    if (key && done.has(key)) return send(done.get(key));
    if (req.method === 'POST') asked.push({ path, p, key });
    const inv = invoices[path.split('/')[1]!];
    if (path === 'customers') return send({ id: 'cus_casa' });
    if (path === 'checkout/sessions' || path === 'billing_portal/sessions') return send({ url: `https://stripe.test/${path}` });
    if (path.startsWith('subscriptions/')) return send({ default_payment_method: 'pm_plan' });
    if (path === 'invoices') { const n = `in_${Object.keys(invoices).length + 1}`; invoices[n] = { id: n, status: 'draft', total: 0 }; return send(invoices[n]); }
    if (path === 'invoiceitems') { invoices[p.get('invoice')!].total += Number(p.get('amount')); return send({}); }
    if (path.endsWith('/finalize')) inv.status = 'open';
    if (path.endsWith('/pay')) inv.status = 'paid';
    return send(inv ?? {});
  });
});
await new Promise<void>((r) => bank.listen(0, '127.0.0.1', r));
Object.assign(process.env, { STRIPE_API_BASE: `http://127.0.0.1:${(bank.address() as AddressInfo).port}`, STRIPE_SECRET_KEY: 'sk_test_local', STRIPE_WEBHOOK_SECRET: 'whsec_local' });

const { adminAuth, db } = await import('../src/firebase.js');
const { requireUser } = await import('../src/auth.js');
const { voiceCalls } = await import('../src/voice/history.js');
const { voiceSettings } = await import('../src/voice/settings.js');
const { voiceBilling, voiceDaily, chargeExtra } = await import('../src/voice/billing.js');
const { stripeWebhook } = await import('../src/billing.js');
const { agentConfig } = await import('../src/voice/config.js');
const app = new Hono<AuthEnv>();
app.route('/webhooks', stripeWebhook);
app.use('/v1/*', requireUser);
app.route('/v1', voiceCalls);
app.route('/v1', voiceSettings);
app.route('/v1', voiceBilling);

async function user(email: string) {
  const u = await adminAuth.createUser({ email, password: 'local-e2e-only', emailVerified: true });
  const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'local-e2e-only', returnSecureToken: true }) });
  return { uid: u.uid, token: ((await r.json()) as { idToken: string }).idToken };
}
const call = async (token: string, method: string, path: string, body?: unknown): Promise<{ status: number; json: Any }> => {
  const res = await app.request(`/v1/brands/${path}`, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  try { return { status: res.status, json: JSON.parse(text) }; } catch { return { status: res.status, json: text }; }
};
const check = (label: string, ok: boolean, extra: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}`, ok ? '' : JSON.stringify(extra)); if (!ok) process.exitCode = 1; };

const [admin, owner, closed, other] = await Promise.all(['admin', 'owner', 'closed', 'other'].map((n) => user(`${n}@voice.local`)));
await db.doc(`users/${admin!.uid}`).set({ role: 'admin' });
await db.doc('brands/casa').set({ name: 'Casa', status: 'active' });
await db.doc('brands/otra').set({ name: 'Otra', status: 'active' });
await db.doc(`brands/casa/members/${owner!.uid}`).set({ role: 'client_owner' });
await db.doc(`brands/casa/members/${closed!.uid}`).set({ role: 'client_member', sections: ['files'] });
await db.doc(`brands/otra/members/${other!.uid}`).set({ role: 'client_owner' });
await db.doc('voiceAgents/agent_other_0001').set({ brandId: 'otra', active: true });
const form = { name: 'Lucía', business: 'Casa en el Aire', greetingEn: 'Hello', greetingEs: 'Hola', context: '- Open daily', forwardUrl: 'https://casa.example.com/api/form' };

let r = await call(owner!.token, 'GET', 'casa/voice');
check('no agent yet', r.status === 200 && r.json.agents.length === 0 && r.json.canEdit === false && !('connected' in r.json), r);
check('the client cannot create or change it', (await call(owner!.token, 'POST', 'casa/voice', form)).status === 403 && (await call(owner!.token, 'PUT', 'casa/voice/agent_other_0001', form)).status === 403);
r = await call(admin!.token, 'POST', 'casa/voice', { ...form, context: '' });
check('missing fields are named', r.status === 400 && r.json.missing[0] === 'context', r);

refusePatch = true;
r = await call(admin!.token, 'POST', 'casa/voice', form);
check('if ElevenLabs refuses, nothing is stored and the copy is removed', r.status === 502 && Object.keys(agents).length === 2 && (await db.collection('voiceAgents').get()).size === 1, r);
refusePatch = false;
r = await call(admin!.token, 'POST', 'casa/voice', form);
const id = Object.keys(agents).find((k) => k.startsWith('agent_new'))!;
const p = agents[id].conversation_config.agent.prompt;
check('created with its own words and no knowledge of the first one', r.status === 200 && p.prompt.includes('Lucía') && !p.prompt.includes('Puerta') && p.knowledge_base.length === 0 && p.tool_ids.length === 2, p);
check('the template stays as it was', agents[TPL].conversation_config.agent.prompt.prompt === 'Puerta del Sol');
check('the brand knows it has one', (await db.doc('brands/casa').get()).get('voiceAgent').agentId === id);
r = await call(admin!.token, 'PUT', `casa/voice/${id}`, { ...form, name: 'Elena' });
check('changing it does not create another', r.status === 200 && Object.keys(agents).length === 3 && agents[id].conversation_config.agent.prompt.prompt.includes('Elena'), r);

r = await call(admin!.token, 'GET', `casa/voice/${id}/numbers`);
check('another brand’s number shows as taken', r.json.numbers[1].taken === true && r.json.numbers[0].taken === false, r);
check('and cannot be taken', (await call(admin!.token, 'PUT', `casa/voice/${id}/number`, { numberId: 'n2' })).status === 409);
r = await call(admin!.token, 'PUT', `casa/voice/${id}/number`, { numberId: 'n1' });
check('a free number is assigned', r.status === 200 && phones[0].assigned_agent.agent_id === id, r);
check('with a number, the destination cannot be emptied', (await call(admin!.token, 'PUT', `casa/voice/${id}`, { ...form, forwardUrl: '' })).json.error === 'no_destination');
check('without a destination, no number', (await call(admin!.token, 'PUT', 'otra/voice/agent_other_0001/number', { numberId: 'n2' })).json.error === 'no_destination');

const calls = db.collection('brands/casa/calls');
await calls.doc('conv_1').set({ agentId: id, source: 'elevenlabs', startedAt: Timestamp.now(), durationSec: 164, cost: 2553, from: '+14085550199', title: 'Reserva', transcript: [{ role: 'user', text: 'Hola', at: 1 }] });
await calls.doc('dapta_1').set({ source: 'dapta', startedAt: Timestamp.now(), durationSec: 600 });
r = await call(owner!.token, 'GET', 'casa/voice');
check('the client sees name, number and minutes, not our cost nor addresses', r.json.agents[0].name === 'Elena' && r.json.agents[0].minutes === 3 && r.json.agents[0].phone === '+14085550101' && r.json.usage[0].minutes === 3 && r.json.usage[0].calls === 1 && r.json.usage[0].included === 40 && !/credits|forwardUrl|settings/.test(JSON.stringify(r.json)), r);
check('NickMark sees the cost', (await call(admin!.token, 'GET', 'casa/voice')).json.usage[0].credits === 2553);
r = await call(owner!.token, 'GET', 'casa/calls');
check('the client lists its calls without cost or transcript', r.json.calls.length === 2 && !/cost|transcript/.test(JSON.stringify(r.json)), r);
check('one call brings its transcript', (await call(owner!.token, 'GET', 'casa/calls/conv_1')).json.transcript.length === 1);
r = await call(owner!.token, 'GET', 'casa/calls/conv_1/audio');
check('and its recording', r.status === 200 && r.json === 'sound', r);
check('a recording that is not in the brand gives nothing', (await call(other!.token, 'GET', 'otra/calls/conv_1/audio')).status === 404);
for (const path of ['casa/voice', 'casa/calls', 'casa/calls/conv_1', 'casa/calls/conv_1/audio']) {
  check(`${path}: another brand and a member without Apps stay out`, (await call(other!.token, 'GET', path)).status === 403 && (await call(closed!.token, 'GET', path)).status === 403);
}

// ---------- a second agent, and paying ----------
r = await call(admin!.token, 'POST', 'casa/voice', { ...form, kind: 'general', name: 'Mateo' });
check('a general agent needs to know its job', r.status === 400 && r.json.missing[0] === 'purpose', r);
r = await call(admin!.token, 'POST', 'casa/voice', { ...form, kind: 'general', name: 'Mateo', purpose: 'Onboarding' });
const second = r.json.id as string, g = agents[second].conversation_config.agent.prompt;
check('a second agent for onboarding, without the reservation tools', r.status === 200 && second !== id && g.tool_ids.length === 0 && g.prompt.includes('Onboarding'), g);
r = await call(owner!.token, 'GET', 'casa/voice');
check('the brand sees both, each with its own minutes', r.json.agents.length === 2 && r.json.agents[0].minutes === 3 && r.json.agents[1].minutes === 0 && r.json.plan.status === 'none' && r.json.plan.price === 35, r);
check('each one has its own calls; the old ones stay with the phone', (await call(owner!.token, 'GET', `casa/calls?agent=${id}`)).json.calls.length === 2 && (await call(owner!.token, 'GET', `casa/calls?agent=${second}`)).json.calls.length === 0);
check('another brand’s agent cannot be changed nor deleted from here', (await call(admin!.token, 'PUT', 'casa/voice/agent_other_0001', form)).status === 404 && (await call(admin!.token, 'DELETE', 'casa/voice/agent_other_0001')).status === 404);

const event = async (type: string, object: Any) => {
  const raw = JSON.stringify({ id: `evt_${Math.random()}`, type, data: { object } }), t = Math.floor(Date.now() / 1000);
  const v1 = createHmac('sha256', 'whsec_local').update(`${t}.${raw}`).digest('hex');
  return (await app.request('/webhooks/stripe', { method: 'POST', headers: { 'stripe-signature': `t=${t},v1=${v1}` }, body: raw })).status;
};
const plan = async () => ((await db.doc('brands/casa/billing/plan').get()).data() ?? {}) as Any;
const DAY = 864e5, NOW = new Date('2027-02-03T18:00:00Z');
check('nobody is charged without having accepted the plan', (await chargeExtra('casa', NOW)) === 'no_plan' && (await voiceDaily(NOW)).suspended === 0);
await db.doc('brands/casa/billing/plan').set({ status: 'active', hostingStatus: 'active', hostingSubscriptionId: 'sub_host', stripeCustomerId: 'cus_casa' });
check('a member without billing cannot start it', (await call(closed!.token, 'POST', 'casa/billing/voice', {})).status === 403 && (await call(other!.token, 'POST', 'casa/billing/voice', {})).status === 403);
r = await call(owner!.token, 'POST', 'casa/billing/voice', { lang: 'es' });
const co = asked.find((x) => x.path === 'checkout/sessions')!.p;
check('the owner pays US$35 a month and reads the extra minute price', r.status === 200 && co.get('line_items[0][price_data][unit_amount]') === '3500' && co.get('customer') === 'cus_casa' && /40 minutos.*US\$0\.50/.test(co.get('custom_text[submit][message]')!), [...co]);
const meta = { brandId: 'casa', kind: 'voice', cur: 'usd', price: '35', included: '40', extra: '0.5' };
await event('checkout.session.completed', { metadata: meta, payment_status: 'paid', subscription: 'sub_voice', customer: 'cus_casa' });
let pl = await plan();
check('paid: the voice plan is on; design and hosting untouched', pl.voiceStatus === 'active' && pl.voiceSubscriptionId === 'sub_voice' && pl.hostingSubscriptionId === 'sub_host' && pl.status === 'active' && !pl.stripeSubscriptionId, pl);
check('it is not sold twice', (await call(owner!.token, 'POST', 'casa/billing/voice', {})).status === 409);

const on = (iso: string) => Timestamp.fromDate(new Date(iso));
await db.doc('brands/casa/billing/plan').update({ voiceActivatedAt: on('2027-01-10T18:00:00Z') });
await calls.doc('before').set({ agentId: id, source: 'elevenlabs', startedAt: on('2027-01-05T18:00:00Z'), durationSec: 6000 });
await calls.doc('jan1').set({ agentId: id, source: 'elevenlabs', startedAt: on('2027-01-15T18:00:00Z'), durationSec: 2400 });
await calls.doc('jan2').set({ agentId: second, source: 'elevenlabs', startedAt: on('2027-02-01T05:00:00Z'), durationSec: 600 });
await calls.doc('feb').set({ agentId: id, source: 'elevenlabs', startedAt: on('2027-02-01T20:00:00Z'), durationSec: 6000 });
check('the month is not closed on its first day', (await chargeExtra('casa', new Date('2027-02-01T20:00:00Z'))) === 'early');
const both = await Promise.all([chargeExtra('casa', NOW), chargeExtra('casa', NOW)]);
const items = asked.filter((x) => x.path === 'invoiceitems');
check('10 extra minutes = US$5, once, even if it runs twice at a time', items.length === 1 && items[0]!.p.get('amount') === '500' && Object.keys(invoices).length === 1, { both, items: items.length });
const inv = asked.find((x) => x.path === 'invoices')!.p;
check('on the plan’s card, apart from anything else pending', inv.get('default_payment_method') === 'pm_plan' && inv.get('pending_invoice_items_behavior') === 'exclude' && invoices.in_1.status === 'paid', [...inv]);
check('and not again the next day', (await chargeExtra('casa', new Date(NOW.getTime() + DAY))) === 'done' && asked.filter((x) => x.path === 'invoices').length === 1);
const xmeta = { brandId: 'casa', kind: 'voice_extra', month: '2027-01' };
await event('invoice.paid', { id: 'in_1', customer: 'cus_casa', metadata: xmeta, amount_paid: 500, currency: 'usd' });
check('the charge stays recorded', (await db.doc('brands/casa/voiceCharges/2027-01').get()).get('status') === 'paid' && (await db.doc('brands/casa/invoices/in_1').get()).get('amount') === 5);

const sub = (n: string) => ({ id: n, customer: 'cus_casa', subscription: 'sub_voice', subscription_details: { metadata: meta }, amount_due: 3500, currency: 'usd' });
await event('invoice.payment_failed', { ...sub('in_old'), subscription: 'sub_abandoned' });
check('a first payment that never went through is not a debt', !(await plan()).voiceFailedAt);
await event('invoice.payment_failed', sub('in_a'));
await event('invoice.payment_failed', { id: 'in_b', customer: 'cus_casa', metadata: { ...xmeta, month: '2027-02' }, amount_due: 500, currency: 'usd' });
pl = await plan();
check('a failed charge starts the clock and nothing else', !!pl.voiceFailedAt && pl.voiceFailed.length === 2 && pl.status === 'active' && pl.hostingStatus === 'active' && phones[0].assigned_agent.agent_id === id, pl);
const start = pl.voiceFailedAt.toMillis();
await voiceDaily(new Date(start + 7 * DAY)); await voiceDaily(new Date(start + 8 * DAY));
const kinds = async () => (await db.collection('brands/casa/notices').get()).docs.map((d) => d.get('kind') as string);
check('day 7: one warning, still answering', (await kinds()).filter((k) => k === 'voice_pause_soon').length === 1 && phones[0].assigned_agent.agent_id === id, await kinds());
refusePatch = true; await voiceDaily(new Date(start + 15 * DAY)); refusePatch = false;
check('day 15: locked even if ElevenLabs refuses, and left to retry, with its notice', (await kinds()).includes('voice_paused') && (await plan()).voicePaused === true && (await plan()).voiceSuspendPending === true);
await voiceDaily(new Date(start + 16 * DAY));
check('the phone, the link and the tools stop', phones[0].assigned_agent.agent_id === null && agents[id].locked === true && agents[second].locked === true && (await agentConfig(id)) === null && !(await plan()).voiceSuspendPending);
r = await call(owner!.token, 'GET', 'casa/voice');
check('its people only see how to pay', r.status === 200 && r.json.agents.length === 0 && r.json.plan.status === 'suspended' && r.json.plan.canPay && (await call(owner!.token, 'GET', 'casa/calls')).status === 403 && (await call(owner!.token, 'GET', 'casa/calls/conv_1/audio')).status === 403, r);
check('NickMark still sees everything, but gives no number', (await call(admin!.token, 'GET', 'casa/calls')).status === 200 && (await call(admin!.token, 'PUT', `casa/voice/${id}/number`, { numberId: 'n1' })).json.error === 'suspended');
r = await call(owner!.token, 'POST', 'casa/billing/voice', {});
check('paying what is owed opens Stripe’s portal', /billing_portal/.test(r.json.url), r);
await event('invoice.paid', sub('in_a'));
check('paying one of two debts is not enough', (await plan()).voicePaused === true);
await event('invoice.paid', { id: 'in_b', customer: 'cus_casa', metadata: { ...xmeta, month: '2027-02' }, amount_paid: 500, currency: 'usd' });
pl = await plan();
check('all paid: it answers on its number again and people get in', pl.voicePaused === false && !pl.voiceFailedAt && phones[0].assigned_agent.agent_id === id && agents[id].locked === false && !!(await agentConfig(id)) && (await call(owner!.token, 'GET', 'casa/calls')).status === 200, pl);
await event('customer.subscription.deleted', { id: 'sub_older', customer: 'cus_casa', metadata: meta });
check('an older subscription ending changes nothing', (await plan()).voiceStatus === 'active');
await event('customer.subscription.deleted', { id: 'sub_voice', customer: 'cus_casa', metadata: meta });
check('the plan ending starts the clock too', (await plan()).voiceStatus === 'canceled' && !!(await plan()).voiceFailedAt);
check('only NickMark suspends by hand', (await call(owner!.token, 'POST', 'casa/voice-plan/suspend')).status === 403 && (await call(admin!.token, 'POST', 'casa/voice-plan/suspend')).status === 200 && phones[0].assigned_agent.agent_id === null);
await event('checkout.session.completed', { metadata: meta, payment_status: 'paid', subscription: 'sub_voice2', customer: 'cus_casa' });
check('starting again brings it back', (await plan()).voiceSubscriptionId === 'sub_voice2' && phones[0].assigned_agent.agent_id === id && !(await plan()).voiceFailedAt);
check('an agent is deleted and the other one stays', (await call(admin!.token, 'DELETE', `casa/voice/${second}`)).status === 200 && !agents[second] && (await db.doc('brands/casa').get()).get('voiceAgent').agentId === id);
process.exit();
