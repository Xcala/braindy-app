// End-to-end of «the signature starts the project», LOCAL EMULATORS ONLY (npm run test:projects): setup after a signature,
// activating the cuentas, an approved delivery, the client's delay day by day, the brand draft and the single link.
import { Hono } from 'hono';
import { Timestamp } from 'firebase-admin/firestore';
import type { AuthEnv } from '../src/auth.js';
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_STORAGE_EMULATOR_HOST) throw new Error('emulators only');
process.env.GOOGLE_CLOUD_PROJECT = 'demo-braindy';
const { adminAuth, db } = await import('../src/firebase.js');
const { requireUser } = await import('../src/auth.js');
const { setupProject } = await import('../src/projects/setup.js');
const { deliveryDone, projectsDaily, stateOf } = await import('../src/projects/advance.js');
const { adminProjects } = await import('../src/projects/routes.js');
const { adminDraft, buildDraft } = await import('../src/intake/draft.js');
const { publicIntake } = await import('../src/intake/routes.js');
const { bucket } = await import('../src/contracts/store.js');
const { PRESETS, DEFAULT_CHECKLIST } = await import('../src/contracts/schedule.js');
const { planOf } = await import('../src/invoicing/money.js');
const sharp = (await import('sharp')).default;
const app = new Hono<AuthEnv>();
app.route('/public', publicIntake); app.use('/v1/*', requireUser); app.route('/v1/admin', adminProjects); app.route('/v1/admin', adminDraft);
const check = (l: string, ok: boolean, x: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} · ${l}`, ok ? '' : JSON.stringify(x)); if (!ok) process.exitCode = 1; };
async function user(email: string) {
  const u = await adminAuth.createUser({ email, password: 'local-e2e-only', emailVerified: true });
  const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'local-e2e-only', returnSecureToken: true }) });
  return { uid: u.uid, token: ((await r.json()) as { idToken: string }).idToken };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const call = async (t: string, m: string, p: string, body?: unknown): Promise<{ status: number; json: any }> => {
  const r = await app.request(p, { method: m, headers: { ...(t ? { Authorization: `Bearer ${t}` } : {}), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => null) };
};
const get = async (p: string) => (await db.doc(p).get()).data() as Record<string, any> | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
const admin = await user('admin@p.local'), rep = await user('rep@p.local');
await db.doc(`users/${admin.uid}`).set({ role: 'admin' });
await db.doc('brands/p').set({ name: 'Marca Prueba', status: 'active', onboarding: { contractId: 'c1', step: 'kickoff' } });
await db.doc(`brands/p/members/${rep.uid}`).set({ role: 'client_owner' });
const schedule = PRESETS.brand3m('2027-02-01');
const terms = { objeto: 'estrategia e identidad', 'valor.monto': '12000000', 'valor.moneda': 'COP', 'pago.cuota': '4.000.000', 'pago.frecuencia': 'mensualmente', 'plazo.meses': '3', 'plazo.inicio': '2027-02-01', 'cliente.aprobadores': 'Rep', 'cliente.slaInfo': '5', 'cliente.slaAprobacion': '3', 'silencio.dias': '5' };
await db.doc('brands/p/contracts/c1').set({ status: 'signed', terms, schedule, checklist: DEFAULT_CHECKLIST, client: { razonSocial: 'Prueba SAS', nit: '900000000-1', correo: 'rep@p.local' }, createdBy: admin.uid, signedAt: Timestamp.fromDate(new Date('2027-01-29T15:00:00Z')) });
await db.doc('brands/p/context/schedule').set({ ...schedule, contractId: 'c1' });
await db.doc('brands/p/context/kickoff').set({ start: '2027-02-01', items: DEFAULT_CHECKLIST, contractId: 'c1' });

// ---- the signature starts the project
const s = await setupProject('p', 'c1', rep.uid);
check('setup: plan, draft invoices, three deliveries', s.plan === 'created' && s.billing === 'draft' && s.requests === 3, s);
const ag = (await get(`brands/p/billingAgreements/${s.agreementId}`))!;
check('invoices are a DRAFT: no cuenta exists and no number is taken', ag.status === 'draft' && (await db.collection('brands/p/billingDocs').get()).empty && (await db.collection('issuers/nicolas/numbers').get()).empty);
const rows = planOf(ag as never, '2027-01-29');
check('3 cuentas of 4.000.000, first on Feb 1', rows.length === 3 && rows.every((r) => r.amount === 4_000_000) && rows[0]!.scheduledDate === '2027-02-01' && rows[0]!.number === 'MP-03-01', rows);
check('billing profile filled from the signature', (await get('brands/p/billing/profile'))?.taxId === '900000000-1');
const again = await setupProject('p', 'c1', rep.uid);
check('running it again repeats nothing', again.plan === 'kept' && again.billing === 'kept' && again.requests === 0 && (await db.collection('brands/p/requests').get()).size === 3, again);
const items = (await get('brands/p/context/kickoff'))!.items as Array<{ id: string; done: boolean }>;
check('checklist ticks what the signature already gave', items.filter((i) => i.done).map((i) => i.id).join() === 'k1,k2', items);
const reqs = (await db.collection('brands/p/requests').orderBy('dueDate').get()).docs;
check('deliveries never start the worker', reqs.every((r) => !r.get('work') && !r.get('plan') && r.get('stage') === 'work'));

// ---- an approved delivery
await reqs[0]!.ref.update({ status: 'approved' });
check('approved delivery moves the schedule once', (await deliveryDone('p', reqs[0]!.id)) === true && (await deliveryDone('p', reqs[0]!.id)) === false);
const sch = (await get('brands/p/context/schedule'))!;
check('delivery and what led to it are done', sch.groups[0].rows.filter((r: { status: string }) => r.status === 'done').length === 3, sch.groups[0].rows);
check('plan stage in progress, billing stage at 50 %', (await get('brands/p/billing/contracted'))!.packs[0].status === 'in_progress' && (await get(`brands/p/billingAgreements/${s.agreementId}`))!.stageProgress[0] === 50);

// ---- the client's delay
const dues = async () => (await db.collection('brands/p/requests').where('status', '==', 'in_production').orderBy('dueDate').get()).docs.map((d) => d.get('dueDate') as string);
const d0 = await dues();
await projectsDaily('2027-02-05');
check('inside their time nothing moves', JSON.stringify(await dues()) === JSON.stringify(d0));
check('the week starts its activities', (await get('brands/p/context/schedule'))!.groups[0].rows.some((r: { status: string }) => r.status === 'done') );
await projectsDaily('2027-02-06');
check('weekends do not count', !(await get('brands/p/context/schedule'))!.delay?.lastDay);
await projectsDaily('2027-02-08'); await projectsDaily('2027-02-08');
const d1 = await dues();
check('a day late moves each pending delivery one business day, once', d1[0] === '2027-03-15' && d0[0] === '2027-03-12' && (await get('brands/p/context/schedule'))!.delay.days === 1, { d0, d1 });
const wk = (await get('brands/p/context/schedule'))!.weeks;
for (const d of ['09', '10', '11', '12']) await projectsDaily(`2027-02-${d}`);
const s5 = (await get('brands/p/context/schedule'))!;
check('five days late move the bars a week; what is done stays', s5.delay.days === 5 && s5.weeks === wk + 1 && s5.groups[0].rows.find((r: { id: string }) => r.id === 'marcam2').to === 6 && s5.groups[0].rows.find((r: { id: string }) => r.id === 'marcam1').to === 3, s5);
check('one reminder every three business days', s5.delay.remindedOn === '2027-02-10', s5.delay);
await db.doc('brands/p/accesses/a1').set({ platform: 'Instagram', group: 'Redes sociales', status: 'active', sharedWithBraindy: true });
await db.doc('brands/p/accesses/a2').set({ platform: 'Meta Business', group: 'Redes sociales', status: 'active', sharedWithBraindy: true });

// ---- the single link
await db.doc('brands/p').update({ logoUrl: 'x' });
const token = 'tokentokentokentokentoken1234';
await db.doc(`credentialLinks/${token}`).set({ brandId: 'p', active: true, count: 0, expiresAt: Timestamp.fromMillis(Date.now() + 864e5) });
check('progress says only what is done', JSON.stringify((await call('', 'GET', `/public/k/${token}/progress`)).json) === '{"site":false,"brand":false,"keys":false}');
check('a private address is refused', (await call('', 'POST', `/public/k/${token}/site`, { url: 'http://169.254.169.254/' })).status === 400);
check('unknown link', (await call('', 'POST', `/public/k/${'x'.repeat(28)}/site`, { url: 'braindy.co' })).status === 404);
check('a program is not a brand file', (await call('', 'POST', `/public/k/${token}/files`, { fileName: 'virus.exe', size: 10 })).status === 400);
await call('', 'POST', `/public/k/${token}/invited`, { what: 'site', sender: 'Ana' }); await call('', 'POST', `/public/k/${token}/invited`, { what: 'domain', sender: 'Ana' });
const png = await sharp({ create: { width: 80, height: 80, channels: 4, background: '#F26B1D' } }).png().toBuffer();
await bucket().file('brands/p/received/f1/logo.png').save(png, { contentType: 'image/png', resumable: false });
await db.doc('brands/p/assets/f1').set({ title: 'logo.png', storagePath: 'brands/p/received/f1/logo.png', size: png.length, status: 'uploading', linkToken: token, folder: 'Recibidos/Ana/Marca', intakeKind: 'logo', createdAt: Timestamp.now() });
check('file arrives', (await call('', 'POST', `/public/k/${token}/files/f1/complete`)).status === 200 && (await get('brands/p/context/intake'))!.brandFiles === 1);
await call('', 'POST', `/public/k/${token}/draft`);
const k2 = (await get('brands/p/context/kickoff'))!.items as Array<{ id: string; done: boolean }>;
check('everything handed over is ticked', k2.filter((i) => !i.done).map((i) => i.id).join() === 'k4,k8', k2);

// ---- the brand draft waits for approval
check('client cannot see or approve the draft', (await call(rep.token, 'GET', '/v1/admin/brands/p/identity-draft/current')).status === 403 && (await call(rep.token, 'POST', '/v1/admin/brands/p/identity-draft/approve', { logos: true })).status === 403);
const dr = await call(admin.token, 'GET', '/v1/admin/brands/p/identity-draft/current');
check('draft has the logo and its color; Mi marca is untouched', dr.json.draft?.colors[0] === '#F26B1D' && !!dr.json.draft.logos.primary && !(await get('brands/p/context/identity')), dr.json);
const list = await call(admin.token, 'GET', '/v1/admin/projects');
const row = list.json.projects?.find((x: { brandId: string }) => x.brandId === 'p');
check('Today lists what waits for NickMark', ['billing', 'identity', 'inviteSite', 'inviteDomain'].every((k) => row?.mine.some((m: { kind: string }) => m.kind === k)) && row.done === 1 && row.total === 3, list.json);
check('client cannot read the list', (await call(rep.token, 'GET', '/v1/admin/projects')).status === 403);
check('a color that is not in the draft is ignored', (await call(admin.token, 'POST', '/v1/admin/brands/p/identity-draft/approve', { colors: ['#000000'] })).status === 400);
const ap = await call(admin.token, 'POST', '/v1/admin/brands/p/identity-draft/approve', { logos: true, colors: dr.json.draft.colors });
check('approved parts reach Mi marca', ap.status === 200 && (await get('brands/p/context/identity'))!.colors[0].hex === '#F26B1D' && (await get('identityDrafts/p'))!.status === 'approved', ap);

// ---- a delivery waiting for approval, and old brands
await reqs[1]!.ref.update({ status: 'to_approve', latestVersion: 'v1' }); await reqs[1]!.ref.collection('versions').doc('v1').set({ publishedAt: Timestamp.fromDate(new Date('2027-03-01T15:00:00Z')) });
const st = await stateOf(await db.doc('brands/p').get(), '2027-03-05');
check('approval is late after three business days', st!.owed.find((o) => o.kind === 'approve')?.late === 1, st!.owed);
await db.doc('brands/old').set({ name: 'Antigua', status: 'active' }); await db.doc('brands/old/context/schedule').set({ ...schedule, contractId: 'z' }); await db.doc('brands/old/contracts/z').set({ status: 'signed', terms });
check('a contract from before gets no reminders and no shifts', (await stateOf(await db.doc('brands/old').get(), '2027-06-01')) === null);
await db.doc('brands/q').set({ name: 'Marca Prueba', status: 'active' });
await db.doc('brands/q/contracts/c2').set({ status: 'signed', terms: { ...terms, 'pago.cuota': '50 % y 50 %' }, schedule, client: {}, createdBy: admin.uid });
const odd = await setupProject('q', 'c2', rep.uid);
check('a payment it cannot read is never guessed', odd.billing === 'installments' && odd.agreementId === null && (await db.collection('brands/q/billingAgreements').get()).empty, odd);
await db.doc('brands/r').set({ name: 'Marca Prueba' }); await db.doc('brands/r/contracts/c3').set({ status: 'signed', terms, schedule, client: {}, createdBy: admin.uid });
const third = await setupProject('r', 'c3', rep.uid);
check('another brand with the same initials gets its own numbers', (await get(`brands/r/billingAgreements/${third.agreementId}`))!.numberingPrefix === 'MP-03B');
check('no draft without anything to read', (await buildDraft('q')) === null);
process.exit();
