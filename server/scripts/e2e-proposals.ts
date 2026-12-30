// End-to-end of proposals for clients already in Braindy, through the real routes, on LOCAL EMULATORS ONLY
// (npm run test:proposals): winning one never creates a second brand nor touches its plan, team or data, and only the
// people of that brand who see payments find it in their account.
import { Hono } from 'hono';
import type { AuthEnv } from '../src/auth.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('emulators only');
process.env.GOOGLE_CLOUD_PROJECT = 'demo-braindy';
const { adminAuth, db } = await import('../src/firebase.js');
const { requireUser } = await import('../src/auth.js');
const { adminProposals, publicProposals } = await import('../src/proposals.js');
const { clientProposals } = await import('../src/proposalClient.js');
const app = new Hono<AuthEnv>();
app.route('/public', publicProposals);
app.use('/v1/*', requireUser);
app.route('/v1', clientProposals);
app.route('/v1/admin', adminProposals);

async function user(email: string) {
  const u = await adminAuth.createUser({ email, password: 'local-e2e-only', emailVerified: true });
  const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'local-e2e-only', returnSecureToken: true }) });
  return { uid: u.uid, token: ((await r.json()) as { idToken: string }).idToken };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = async (token: string | null, method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> => {
  const res = await app.request(path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => null) };
};
const check = (label: string, ok: boolean, extra: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} - ${label}`, ok ? '' : JSON.stringify(extra)); if (!ok) process.exitCode = 1; };
const brandCount = async () => (await db.collection('brands').get()).size;

const admin = await user('admin@e2e.local'), owner = await user('owner@e2e.local'), member = await user('member@e2e.local'), other = await user('other@e2e.local');
await db.doc(`users/${admin.uid}`).set({ role: 'admin' });
await db.doc('brands/colegio').set({ name: 'Colegio', status: 'active', logoUrl: 'x' });
await db.doc('brands/otra').set({ name: 'Otra', status: 'active' });
await db.doc('brands/colegio/billing/plan').set({ path: 'continuity', monthly: 100, stripeSubscriptionId: 'sub_keep' });
await db.doc(`brands/colegio/members/${owner.uid}`).set({ role: 'client_owner' });
await db.doc(`brands/colegio/members/${member.uid}`).set({ role: 'client_member' });
await db.doc(`brands/otra/members/${other.uid}`).set({ role: 'client_owner' });
const levels = { currency: 'usd', items: [{ price: 590 }, { price: 1190 }, { price: 2390 }] };
const p = db.doc('proposals/p1');
await p.set({ title: 'Marca 2027', status: 'draft', lang: 'es', audience: 'current', brandId: 'colegio', prospect: { company: 'Gimnasio Colegio' }, notes: 'SECRET', levels });
const list = (t: string, b = 'colegio') => call(t, 'GET', `/v1/brands/${b}/proposals`);

let r = await list(owner.token);
check('a draft is not in the client account', r.status === 200 && r.json.proposals.length === 0, r);
r = await call(admin.token, 'POST', '/v1/admin/proposals/p1/sends', { channel: 'link' });
const key = String(r.json.url).split('/').pop()!;
r = await list(owner.token);
check('once sent, the owner sees it with its link', r.json.proposals.length === 1 && r.json.proposals[0].url.endsWith(`/${key}`), r);
check('no internal notes leave the server', !JSON.stringify(r.json).includes('SECRET'));
check('a member without payments does not see it', (await list(member.token)).status === 403);
check('another brand does not see it', (await list(other.token)).status === 403 && (await list(other.token, 'otra')).json.proposals.length === 0);

const before = await brandCount();
r = await call(null, 'POST', `/public/p/${key}/accept`, { name: 'Ana', email: 'stranger@e2e.local', accepted: true, option: 'level2' });
check('the signature is accepted, with no payment link', r.status === 200 && r.json.payUrl === null, r);
check('no second brand', (await brandCount()) === before);
const won = await p.get(), brand = await db.doc('brands/colegio').get(), plan = await db.doc('brands/colegio/billing/plan').get();
check('won and tied to the client', won.get('status') === 'won' && won.get('convertedBrandId') === 'colegio');
check('the brand keeps its data', brand.get('name') === 'Colegio' && brand.get('logoUrl') === 'x');
check('its plan and subscription stay', plan.get('monthly') === 100 && plan.get('stripeSubscriptionId') === 'sub_keep');
check('the signer gets no access to it', (await db.collection('invites').get()).empty && (await db.collection('brands/colegio/members').get()).size === 2);
r = await list(owner.token);
check('it stays in the account as accepted', r.json.proposals[0]?.status === 'won', r);

await db.doc('proposals/p2').set({ title: 'Sin elegir', status: 'sent', audience: 'current', prospect: { company: 'Colegio' } });
r = await call(admin.token, 'POST', '/v1/admin/proposals/p2/convert');
check('a current client not chosen asks for it', r.status === 409 && r.json.error === 'choose_brand' && (await brandCount()) === before, r);
await db.doc('proposals/p3').set({ title: 'Nueva', status: 'sent', audience: 'new', brandId: 'colegio', prospect: { company: 'Marca Nueva' } });
r = await call(admin.token, 'POST', '/v1/admin/proposals/p3/convert');
check('a new client still creates its brand', r.json.brandId === 'marca-nueva' && (await brandCount()) === before + 1, r);
process.exit();
