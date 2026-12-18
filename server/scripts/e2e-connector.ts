// End-to-end of the Claude connector for clients, on LOCAL EMULATORS ONLY (npm run test:connector).
// The Muvify acceptance (2026-12-14): a brand member cannot connect until NickMark switches the brand on; then the full
// OAuth flow works, they see only the client tools and only their brand, can ask for work and approve; a person of a
// brand that is off is refused; switching off cuts them at the next call. Throwaway users and data.
import { createHash, randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import type { AuthEnv } from '../src/auth.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('emulators only');
process.env.GOOGLE_CLOUD_PROJECT = 'demo-braindy';
const { adminAuth, db } = await import('../src/firebase.js');
const { requireUser } = await import('../src/auth.js');
const { oauth, connectorAuth } = await import('../src/connector/oauth.js');
const { mcp } = await import('../src/connector/http.js');
const { setClientConnector, adminClientConnector } = await import('../src/connector/clientAccess.js');
const app = new Hono<AuthEnv>();
app.route('/', oauth);
app.route('/', mcp);
app.use('/v1/*', requireUser);
app.route('/v1', connectorAuth);
app.route('/v1/admin', adminClientConnector);
const { adminRequests } = await import('../src/requests.js');
app.route('/v1/admin', adminRequests);

const check = (label: string, ok: boolean, extra: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} · ${label}`, ok ? '' : JSON.stringify(extra)); if (!ok) process.exitCode = 1; };
async function user(email: string) {
  const u = await adminAuth.createUser({ email, password: 'local-e2e-only', emailVerified: true });
  const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'local-e2e-only', returnSecureToken: true }) });
  return { uid: u.uid, token: ((await r.json()) as { idToken: string }).idToken };
}
const member = (brandId: string, uid: string, email: string, canApprove: boolean) => db.batch()
  .set(db.doc(`brands/${brandId}/members/${uid}`), { role: 'client_member', canApprove, email, name: email })
  .set(db.doc(`users/${uid}`), { email, role: 'client', brandIds: [brandId] }, { merge: true }).commit();

const admin = await user('nico@e2e.local');
const juan = await user('juan@e2e.local');
const outsider = await user('otro@e2e.local');
await db.doc(`users/${admin.uid}`).set({ role: 'admin' });
await db.doc('brands/ipark').set({ name: 'Muvify', kind: 'brand', status: 'active', ancestors: ['grupo-berrio'] });
await db.doc('brands/otra').set({ name: 'Otra marca', kind: 'brand', status: 'active' });
await member('ipark', juan.uid, 'juan@e2e.local', true);
await member('otra', outsider.uid, 'otro@e2e.local', true);
await db.doc('brands/otra/requests/secret1').set({ title: 'Pedido de otra marca', status: 'in_production', updatedAt: new Date(), createdAt: new Date() });

// One OAuth round as Claude does it; returns the access token or the HTTP status where it stopped.
async function connect(person: { token: string }, callback = 'https://claude.ai/api/mcp/auth_callback') {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const reg = await (await app.request('/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name: 'Claude', redirect_uris: [callback] }) })).json() as { client_id: string };
  const auth = await app.request(`/oauth/authorize?client_id=${reg.client_id}&redirect_uri=${encodeURIComponent(callback)}&response_type=code&code_challenge=${challenge}&code_challenge_method=S256&state=xyz`);
  const req = new URL(auth.headers.get('location')!).searchParams.get('req')!;
  const info = await (await app.request(`/v1/connector/requests/${req}`, { headers: { Authorization: `Bearer ${person.token}` } })).json() as { mode: string; brands: Array<{ name: string }> };
  const ok = await app.request(`/v1/connector/requests/${req}/approve`, { method: 'POST', headers: { Authorization: `Bearer ${person.token}`, 'Content-Type': 'application/json' }, body: '{}' });
  if (ok.status !== 200) return { info, status: ok.status };
  const code = new URL(((await ok.json()) as { redirect: string }).redirect).searchParams.get('code')!;
  const tok = await app.request('/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: reg.client_id, redirect_uri: callback, code_verifier: verifier }) });
  return { info, status: tok.status, access: tok.status === 200 ? ((await tok.json()) as { access_token: string }).access_token : null };
}
let id = 0;
async function rpc(access: string, method: string, params: unknown = {}) {
  const res = await app.request('/mcp', { method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  return { status: res.status, json: await res.json().catch(() => null) as any }; // eslint-disable-line @typescript-eslint/no-explicit-any
}
const tool = async (access: string, name: string, args: Record<string, unknown> = {}) => {
  const r = await rpc(access, 'tools/call', { name, arguments: args });
  return String(r.json?.result?.content?.[0]?.text ?? JSON.stringify(r.json));
};

// 1. Off: Juan is refused.
const before = await connect(juan);
check('brand off: the consent page says there is nothing to connect', before.info.mode === 'none', before.info);
check('brand off: approving is refused', before.status === 403, before);

// 2. NickMark switches Muvify on from «Gestionar»; a client cannot.
const flip = (who: { token: string }, on: boolean) => app.request('/v1/admin/brands/ipark/connector', { method: 'POST', headers: { Authorization: `Bearer ${who.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ on }) });
check('a client cannot switch the connector', (await flip(juan, true)).status === 403);
check('the admin switches Muvify on from Gestionar', (await flip(admin, true)).status === 200);
const state = await (await app.request('/v1/admin/brands/ipark/connector', { headers: { Authorization: `Bearer ${admin.token}` } })).json() as { on: boolean };
check('Gestionar shows it on', state.on === true, state);
const juanC = await connect(juan);
check('brand on: Juan sees Muvify on the consent page', juanC.info.mode === 'client' && juanC.info.brands.map((b) => b.name).join() === 'Muvify', juanC.info);
check('brand on: Juan gets a token', !!juanC.access, juanC);
const access = juanC.access!;

const list = await rpc(access, 'tools/list');
const names = (list.json?.result?.tools ?? []).map((t: { name: string }) => t.name).sort();
check('Juan sees only the client tools', names.join() === ['braindy_brand', 'braindy_credits', 'braindy_decide', 'braindy_files', 'braindy_my_brands', 'braindy_new_request', 'braindy_request', 'braindy_requests'].join(), names);
check('no admin tools for Juan (deliver, billing, find_brand)', !names.some((n: string) => /deliver|billing|find_brand|client_connector/.test(n)));

const mine = await tool(access, 'braindy_my_brands');
check('my brands: Muvify only, with approve', mine.includes('Muvify') && !mine.includes('Otra') && mine.includes('aprobar'), mine);
const other = await tool(access, 'braindy_requests', { brandId: 'otra' });
check('another brand is refused', other.includes('No tienes acceso'), other);
const otherReq = await tool(access, 'braindy_request', { brandId: 'ipark', requestId: 'secret1' });
check('a request of another brand is not found from Muvify', otherReq.includes('No encontré'), otherReq);

const made = await tool(access, 'braindy_new_request', { text: 'Post para LinkedIn anunciando Muvify ZER en Bogotá, formato 4:5, para el viernes.', title: 'Post Muvify ZER LinkedIn' });
check('Juan creates a request in Muvify', made.startsWith('Pedido creado en Muvify'), made);
const reqId = /id ([\w-]+)\)/.exec(made)?.[1] ?? '';
const saved = await db.doc(`brands/ipark/requests/${reqId}`).get();
check('the request is Juan\'s, from Claude', saved.get('createdBy') === juan.uid && saved.get('source') === 'claude', saved.data());

// A delivered version to approve.
await db.doc(`brands/ipark/requests/${reqId}/versions/v1`).set({ n: 1, files: [{ name: 'post.png', url: 'https://example.com/post.png' }], notes: 'v1', published: true, approval: { state: 'pending' }, createdAt: new Date() });
await db.doc(`brands/ipark/requests/${reqId}`).update({ status: 'to_approve', versionCount: 1 });
const seen = await tool(access, 'braindy_request', { requestId: reqId });
check('Juan sees the delivered file', seen.includes('post.png') && seen.includes('https://example.com/post.png'), seen);
const ok = await tool(access, 'braindy_decide', { requestId: reqId, decision: 'approve' });
check('Juan approves v1', ok.startsWith('Aprobado v1'), ok);
check('the request is approved', (await db.doc(`brands/ipark/requests/${reqId}`).get()).get('status') === 'approved');

// Without approval rights, deciding is refused.
await db.doc(`brands/ipark/members/${juan.uid}`).update({ canApprove: false });
const no = await tool(access, 'braindy_decide', { requestId: reqId, decision: 'changes', note: 'Más grande el logo' });
check('without approval rights deciding is refused', no.includes('no aprueba'), no);

// 3. The outsider's brand is off: refused.
const out = await connect(outsider);
check('a brand that is off cannot connect', out.status === 403 && out.info.mode === 'none', out);

// 4. Off again: Juan is cut at the next call.
await setClientConnector('ipark', false, admin.uid);
const cut = await rpc(access, 'tools/list');
check('brand off again: Juan is disconnected', cut.status === 401, cut);

// Same administrator, two OAuth apps. Deliberately use the same display name.
const gpt = (await connect(admin, 'https://chatgpt.com/connector_platform_oauth_redirect')).access!;
const claude = (await connect(admin)).access!;
await db.doc('brands/ipark').update({ autopilot: { on: true, workspaces: { default: 'demo' } } });
const legacy = db.doc('brands/ipark/requests/legacy');
await legacy.set({ title: 'Pedido previo', createdAt: new Date(), status: 'in_production' });
const created = await tool(gpt, 'braindy_create_request', { brandId: 'ipark', title: 'Nueva pieza', text: 'Post para LinkedIn de la marca, formato 4:5.' });
const requestId = /creada \(([\w-]+)\)/.exec(created)?.[1];
check('ChatGPT creates a request', !!requestId, created);
const ref = db.doc(`brands/ipark/requests/${requestId}`);
const initial = await ref.get();
check('kept off the Claude worker queue', initial.get('producer') === 'chatgpt' && initial.get('work.state') === 'chatgpt_pending', initial.data());
await ref.update({ held: { versionId: 'v1', note: 'Aumentar titular' }, versionCount: 1 });
const inbox = (access: string) => tool(access, 'braindy_requests', { brandId: 'ipark', all: true });
check('only the creator receives the note', (await inbox(gpt)).includes('Aumentar titular') && !(await inbox(claude)).includes('Aumentar titular'));
check('legacy stays with Claude', (await inbox(claude)).includes('Pedido previo') && !(await inbox(gpt)).includes('Pedido previo'));
check('Claude keeps its requests', (await inbox(claude)).includes(reqId) && !(await inbox(gpt)).includes(reqId));
const move = (token: string, expected: string, producer: string) => app.request(`/v1/admin/brands/ipark/requests/${requestId}/producer`, {
  method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ expected, producer }),
});
check('only admins can transfer', (await move(juan.token, 'chatgpt', 'claude')).status === 403);
check('invalid target refused', (await move(admin.token, 'chatgpt', 'unknown')).status === 400);
const args = { brandId: 'ipark', requestId };
const step = (access: string) => tool(access, 'braindy_work_step', { ...args, brain: 'creator', state: 'done' });
check('wrong connector cannot edit', (await step(claude)).includes('otro asistente'));
check('correct connector can edit', (await step(gpt)).includes('Listo'));
await ref.update({ productionLock: { until: new Date(Date.now() + 60_000) } });
check('transfer blocked during upload', (await move(admin.token, 'chatgpt', 'claude')).status === 409);
await ref.update({ productionLock: null });
check('admin hands off', (await move(admin.token, 'chatgpt', 'claude')).status === 200);
check('stale handoff refused', (await move(admin.token, 'chatgpt', 'claude')).status === 409);
check('note follows the request', (await inbox(claude)).includes('Aumentar titular') && !(await inbox(gpt)).includes('Aumentar titular'));
check('pending work moves to Claude', (await ref.get()).get('work.state') === 'queued');
const rejected = await tool(gpt, 'braindy_deliver_version', { ...args, notes: 'v2', files: [{ name: 'test.txt', base64: 'YQ==' }] });
check('former owner cannot deliver', rejected.includes('otro asistente') && (await ref.get()).get('versionCount') === 1, rejected);
await ref.update({ 'work.state': 'running' });
check('running jobs stay put', (await move(admin.token, 'claude', 'chatgpt')).status === 409);
await ref.update({ 'work.state': 'queued' });
check('transfer back', (await move(admin.token, 'claude', 'chatgpt')).status === 200 && (await ref.get()).get('work.state') === 'chatgpt_pending');

await ref.collection('versions').doc('v1').set({ published: true, approval: { state: 'changes_requested', note: 'Cambiar el fondo' } });
await ref.update({ held: null, latestVersion: 'v1' });
check('published edits follow the same owner', (await inbox(gpt)).includes('Cambiar el fondo') && !(await inbox(claude)).includes('Cambiar el fondo'));

// Shared production queue. Use real app intake and test worker-style transactional competition.
const { createRequest } = await import('../src/requests.js');
const { sharedQueue } = await import('../src/connector/queue.js');
const newJob = async () => {
  const j = await createRequest('ipark', juan.uid, { title: 'Editorial', category: 'graphic', cards: { product: { text: 'Una portada editorial' } } });
  if ('error' in j) throw new Error(j.error);
  return db.doc(`brands/ipark/requests/${j.requestId}`);
};
const job = await newJob();
const queue = () => tool(gpt, 'braindy_shared_queue', { action: 'list' });
const target = { action: 'claim' as const, brandId: 'ipark', requestId: job.id };
check('fresh queue stays with idle Claude', !(await queue()).includes(job.id));
await legacy.update({ 'work.state': 'running' });
const webQueue = (token: string, body: object) => app.request('/v1/admin/shared-queue', { method: 'POST',
  headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
check('client cannot open shared queue', (await webQueue(juan.token, { action: 'list' })).status === 403);
check('admin sees offer', (await (await webQueue(admin.token, { action: 'list' })).text()).includes(job.id));
const offered = await queue();
check('busy brand offers new app intake only', offered.includes(job.id) && offered.includes('brand_busy') && !offered.includes(requestId), offered);
const claim = JSON.parse(await tool(gpt, 'braindy_shared_queue', target));
check('one owner after claim', claim.claimed && (await job.get()).get('work.state') === 'chatgpt_pending' && !(await inbox(claude)).includes(job.id));
check('reserved work cannot be taken twice', (await queue()).includes('"reserved":true'));
await tool(gpt, 'braindy_shared_queue', { action: 'release', key: claim.key });
check('released work returns once', (await job.get()).get('work.state') === 'queued' && !(await queue()).includes(job.id));
await legacy.update({ 'work.state': 'done' });
const webJob = await newJob();
await webJob.update({ 'work.queuedAt': new Date(Date.now() - 17 * 60_000) });
const webResult = await (await webQueue(admin.token, { ...target, requestId: webJob.id })).json() as { claimed: boolean; key?: string };
check('web claims same slot without leaking key', webResult.claimed && !webResult.key && (await queue()).includes(webJob.id));
await db.doc('dispatch/chatgpt').update({ until: new Date(0) });
await queue();
check('expired untouched job returned', (await webJob.get()).get('work.state') === 'queued');
const aged = await newJob();
await aged.update({ 'work.queuedAt': new Date(Date.now() - 16 * 60_000) });
check('aged work eligible', (await queue()).includes(aged.id));
for (const patch of [{ cancelled: true }, { 'work.reason': 'changes' }, { automaticIntake: false }, { versionCount: 1 }, { category: 'web' }, { 'work.state': 'running' }]) {
  const before = (await aged.get()).data()!;
  await aged.update(patch);
  check('protected ' + JSON.stringify(patch), !(await queue()).includes(aged.id));
  await aged.set(before);
}
const race = await Promise.allSettled([
  sharedQueue(admin.uid, { ...target, requestId: aged.id }).then(x => 'claimed' in x && x.claimed),
  db.runTransaction(async tx => {
    if ((await tx.get(aged)).get('work.state') !== 'queued') return false;
    tx.update(aged, { 'work.state': 'running' });
    return true;
  }),
]);
check('only one assistant won the race', race.filter(v => v.status === 'fulfilled' && v.value).length === 1, race);
check('no queue tool in Claude', !JSON.stringify((await rpc(claude, 'tools/list')).json).includes('braindy_shared_queue'));

// 5. The admin still gets the full connector.
const nico = await connect(admin);
const all = await rpc(nico.access!, 'tools/list');
const adminNames = (all.json?.result?.tools ?? []).map((t: { name: string }) => t.name);
check('admin keeps the full connector and the switch', adminNames.includes('braindy_deliver_version') && adminNames.includes('braindy_client_connector'), adminNames.length);
process.exit(process.exitCode ?? 0);
