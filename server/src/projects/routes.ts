// Admin · «Proyectos» in Today: only what needs someone. What waits for NickMark, what waits for the client, and the next delivery.
import { Hono } from 'hono';
import { db } from '../firebase.js';
import { brandAccess } from '../access.js';
import { now } from '../contracts/store.js';
import { todayBogota } from '../invoicing/money.js';
import type { AuthEnv } from '../auth.js';
import { stateOf } from './advance.js';
import { setupProject } from './setup.js';

export type Mine = { kind: 'setup' | 'billing' | 'billingFix' | 'identity' | 'inviteSite' | 'inviteDomain' | 'late' | 'silence'; n?: number; title?: string; requestId?: string };
export const adminProjects = new Hono<AuthEnv>();
adminProjects.use('/projects', async (c, next) => ((await db.doc(`users/${c.get('user').uid}`).get()).get('role') === 'admin' ? next() : c.json({ error: 'forbidden' }, 403)));
adminProjects.use('/brands/:brandId/project/*', async (c, next) => ((await brandAccess(c.get('user').uid, c.req.param('brandId')!)).admin ? next() : c.json({ error: 'forbidden' }, 403)));

adminProjects.get('/projects', async (c) => {
  const today = todayBogota();
  const brands = await db.collection('brands').where('status', '==', 'active').get();
  const out = await Promise.all(brands.docs.map(async (b) => {
    const [p, intake, draft] = await Promise.all([stateOf(b, today).catch(() => null), db.doc(`brands/${b.id}/context/intake`).get(), db.doc(`identityDrafts/${b.id}`).get()]);
    const mine: Mine[] = [];
    if (p) {
      if (p.setup.failed) mine.push({ kind: 'setup' });
      else if (p.setup.agreementId) { if ((await db.doc(`brands/${b.id}/billingAgreements/${String(p.setup.agreementId)}`).get()).get('status') === 'draft') mine.push({ kind: 'billing' }); }
      else if (!p.setup.billingSeen) mine.push({ kind: 'billingFix' });
      for (const d of p.deliveries.filter((x) => x.status === 'in_production' && x.dueDate && x.dueDate < today)) mine.push({ kind: 'late', title: d.title, requestId: d.id });
      // The contract counts a delivery as approved after this long in silence; it stays NickMark's call to do it.
      for (const o of p.owed.filter((x) => x.kind === 'approve' && x.late > p.silentDays)) mine.push({ kind: 'silence', title: o.title, requestId: o.requestId });
    }
    if (draft.get('status') === 'ready') mine.push({ kind: 'identity' });
    if (intake.get('invited.site') && !intake.get('accepted.site')) mine.push({ kind: 'inviteSite', title: intake.get('site.domain') ?? '' });
    if (intake.get('invited.domain') && !intake.get('accepted.domain')) mine.push({ kind: 'inviteDomain', title: intake.get('site.domain') ?? '' });
    if (!p && !mine.length) return null;
    const open = p?.deliveries.find((d) => d.status === 'in_production' || d.status === 'to_approve');
    return {
      brandId: b.id, mine, owed: (p?.owed ?? []).filter((o) => o.late > 0 || o.kind === 'approve'), started: !!p, done: p?.done ?? 0, total: p?.total ?? 0,
      next: open ? { title: open.title, dueDate: open.dueDate, requestId: open.id } : null, delayDays: p?.schedule.delay?.days ?? 0, remindersOff: !!p?.schedule.remindersOff,
    };
  }));
  const list = out.filter((x) => !!x);
  return c.json({ projects: list.sort((a, b) => b.mine.length - a.mine.length || b.owed.length - a.owed.length) });
});

/** Runs the start of the project again (after a failure). What exists stays as it is. */
adminProjects.post('/brands/:brandId/project/setup', async (c) => {
  const b = c.req.param('brandId');
  const id = (await db.doc(`brands/${b}/context/schedule`).get()).get('contractId') as string | undefined;
  if (!id) return c.json({ error: 'not_found' }, 404);
  return c.json(await setupProject(b, id, c.get('user').uid));
});
/** «Ya la acepté»: the invitation to their site or domain is in. */
adminProjects.post('/brands/:brandId/project/accepted', async (c) => {
  const { what } = await c.req.json<{ what?: string }>().catch(() => ({} as { what?: string }));
  if (what !== 'site' && what !== 'domain') return c.json({ error: 'invalid' }, 400);
  await db.doc(`brands/${c.req.param('brandId')}/context/intake`).set({ accepted: { [what]: true, [`${what}At`]: now() } }, { merge: true });
  return c.json({ ok: true });
});
/** The billing of a contract that could not be drafted was handled by hand. */
adminProjects.post('/brands/:brandId/project/billing-seen', async (c) => {
  const b = c.req.param('brandId');
  const id = (await db.doc(`brands/${b}/context/schedule`).get()).get('contractId') as string | undefined;
  if (!id) return c.json({ error: 'not_found' }, 404);
  await db.doc(`brands/${b}/contracts/${id}`).update({ 'setup.billingSeen': true });
  return c.json({ ok: true });
});
adminProjects.post('/brands/:brandId/project/reminders', async (c) => {
  const { on } = await c.req.json<{ on?: boolean }>().catch(() => ({} as { on?: boolean }));
  const ref = db.doc(`brands/${c.req.param('brandId')}/context/schedule`);
  if (!(await ref.get()).exists) return c.json({ error: 'not_found' }, 404);
  await ref.update({ remindersOff: on === false });
  return c.json({ ok: true });
});
