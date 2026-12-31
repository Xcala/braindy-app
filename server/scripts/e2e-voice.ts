// End-to-end of the voice agent settings and call history, through the real routes, on LOCAL EMULATORS ONLY
// (npm run test:voice) with a stand-in for ElevenLabs: a brand sees only its own agent and calls, only NickMark changes
// them, a new brand's agent never keeps the first restaurant's words, and a number is never taken from another brand.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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
      const a = body.conversation_config.agent, to = agents[id].conversation_config.agent;
      to.first_message = a.first_message; Object.assign(to.prompt, a.prompt);
    }
    return send(agents[id]);
  });
});
await new Promise<void>((r) => eleven.listen(0, '127.0.0.1', r));
Object.assign(process.env, { ELEVENLABS_BASE_URL: `http://127.0.0.1:${(eleven.address() as AddressInfo).port}`, ELEVENLABS_API_KEY: 'k', VOICE_TEMPLATE_AGENT: TPL });

const { adminAuth, db } = await import('../src/firebase.js');
const { requireUser } = await import('../src/auth.js');
const { voiceCalls } = await import('../src/voice/history.js');
const { voiceSettings } = await import('../src/voice/settings.js');
const app = new Hono<AuthEnv>();
app.use('/v1/*', requireUser);
app.route('/v1', voiceCalls);
app.route('/v1', voiceSettings);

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
check('no agent yet', r.status === 200 && r.json.agent === null && r.json.canEdit === false && !('connected' in r.json), r);
check('the client cannot create or change it', (await call(owner!.token, 'PUT', 'casa/voice', form)).status === 403 && (await call(owner!.token, 'GET', 'casa/voice/numbers')).status === 403);
r = await call(admin!.token, 'PUT', 'casa/voice', { ...form, context: '' });
check('missing fields are named', r.status === 400 && r.json.missing[0] === 'context', r);

refusePatch = true;
r = await call(admin!.token, 'PUT', 'casa/voice', form);
check('if ElevenLabs refuses, nothing is stored and the copy is removed', r.status === 502 && Object.keys(agents).length === 2 && (await db.collection('voiceAgents').get()).size === 1, r);
refusePatch = false;
r = await call(admin!.token, 'PUT', 'casa/voice', form);
const id = Object.keys(agents).find((k) => k.startsWith('agent_new'))!;
const p = agents[id].conversation_config.agent.prompt;
check('created with its own words and no knowledge of the first one', r.status === 200 && p.prompt.includes('Lucía') && !p.prompt.includes('Puerta') && p.knowledge_base.length === 0 && p.tool_ids.length === 2, p);
check('the template stays as it was', agents[TPL].conversation_config.agent.prompt.prompt === 'Puerta del Sol');
check('the brand knows it has one', (await db.doc('brands/casa').get()).get('voiceAgent').agentId === id);
r = await call(admin!.token, 'PUT', 'casa/voice', { ...form, name: 'Elena' });
check('changing it does not create another', r.status === 200 && Object.keys(agents).length === 3 && agents[id].conversation_config.agent.prompt.prompt.includes('Elena'), r);

r = await call(admin!.token, 'GET', 'casa/voice/numbers');
check('another brand’s number shows as taken', r.json.numbers[1].taken === true && r.json.numbers[0].taken === false, r);
check('and cannot be taken', (await call(admin!.token, 'PUT', 'casa/voice/number', { numberId: 'n2' })).status === 409);
r = await call(admin!.token, 'PUT', 'casa/voice/number', { numberId: 'n1' });
check('a free number is assigned', r.status === 200 && phones[0].assigned_agent.agent_id === id, r);
check('with a number, the destination cannot be emptied', (await call(admin!.token, 'PUT', 'casa/voice', { ...form, forwardUrl: '' })).json.error === 'no_destination');
check('without a destination, no number', (await call(admin!.token, 'PUT', 'otra/voice/number', { numberId: 'n2' })).json.error === 'no_destination');

const calls = db.collection('brands/casa/calls');
await calls.doc('conv_1').set({ source: 'elevenlabs', startedAt: Timestamp.now(), durationSec: 164, cost: 2553, from: '+14085550199', title: 'Reserva', transcript: [{ role: 'user', text: 'Hola', at: 1 }] });
await calls.doc('dapta_1').set({ source: 'dapta', startedAt: Timestamp.now(), durationSec: 600 });
r = await call(owner!.token, 'GET', 'casa/voice');
check('the client sees name, number and minutes, not our cost nor addresses', r.json.agent.settings.name === 'Elena' && r.json.agent.phone === '+14085550101' && r.json.usage[0].minutes === 3 && r.json.usage[0].calls === 1 && r.json.usage[0].included === 200 && !/credits|forwardUrl/.test(JSON.stringify(r.json)), r);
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
process.exit();
