// The project moves by itself: an approved delivery ticks the schedule, each business day the client is late moves the
// pending dates by one (clause 7 of the contract), and the client gets one reminder that gathers everything they owe.
// Only for contracts signed in Braindy that started through setup.ts, so nobody from before gets new reminders.
import type { Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { logError } from '../guard.js';
import { now } from '../contracts/store.js';
import { weekDate, type ChecklistItem, type Schedule } from '../contracts/schedule.js';
import { todayBogota } from '../invoicing/money.js';
import { agreementsCol } from '../invoicing/store.js';
import { brandPeople, pushTo } from '../push/send.js';
import { syncKickoff } from '../intake/kickoff.js';
import { addBusinessDays, businessDaysBetween, isBusinessDay } from './days.js';

export type Delay = { days?: number; lastDay?: string; remindedOn?: string };
type LiveSchedule = Schedule & { contractId?: string; delay?: Delay; remindersOff?: boolean };
type Delivery = { contractId: string; rowId: string; groupId: string };
const scheduleRef = (b: string) => db.doc(`brands/${b}/context/schedule`);
const REMIND_EVERY = 3;

/** Ticks a delivery on the schedule once its request is approved, with the activities that led to it. Safe to call again. */
export async function deliveryDone(brandId: string, requestId: string) {
  const r = await db.doc(`brands/${brandId}/requests/${requestId}`).get();
  const d = r.get('delivery') as Delivery | undefined;
  if (!d || r.get('cancelled') || !['approved', 'published'].includes(String(r.get('status')))) return false;
  const moved = await db.runTransaction(async (tx) => {
    const ref = scheduleRef(brandId);
    const s = (await tx.get(ref)).data() as LiveSchedule | undefined;
    const g = s?.contractId === d.contractId ? s.groups.find((x) => x.id === d.groupId) : undefined;
    const row = g?.rows.find((x) => x.id === d.rowId);
    if (!s || !g || !row || row.status === 'done') return null;
    row.status = 'done';
    for (const x of g.rows) if (!x.milestone && x.to <= row.to) x.status = 'done';
    tx.update(ref, { groups: s.groups, updatedAt: now() });
    const ms = g.rows.filter((x) => x.milestone);
    return { stage: g.title, pct: Math.round((ms.filter((x) => x.status === 'done').length / ms.length) * 100) };
  });
  if (!moved) return false;
  // The same stage in Mi plan and in the billing project.
  const planRef = db.doc(`brands/${brandId}/billing/contracted`), aRef = agreementsCol(brandId).doc(`contrato-${d.contractId}`);
  await db.runTransaction(async (tx) => {
    const [plan, a] = await Promise.all([tx.get(planRef), tx.get(aRef)]);
    const packs = ((plan.get('packs') ?? []) as Array<{ name: string; status: string }>);
    const p = packs.find((x) => x.name === moved.stage.slice(0, 120));
    if (p) { p.status = moved.pct === 100 ? 'delivered' : 'in_progress'; tx.update(planRef, { packs, updatedAt: now() }); }
    const stages = ((a.get('packs') ?? []) as Array<{ name: string }>);
    const i = stages.findIndex((x) => x.name === moved.stage.slice(0, 80));
    if (i >= 0) tx.update(aRef, { stageProgress: stages.map((_, k) => (k === i ? moved.pct : ((a.get('stageProgress') ?? [])[k] ?? 0))), updatedAt: now() });
  });
  return true;
}

export type Owed = { kind: 'info' | 'approve'; title: string; deadline: string; late: number; requestId?: string };
export type ProjectState = {
  brandId: string; name: string; contractId: string; schedule: LiveSchedule; setup: Record<string, unknown>; silentDays: number;
  owed: Owed[]; deliveries: Array<{ id: string; title: string; dueDate: string; status: string }>; done: number; total: number;
};
const dayOf = (t: unknown) => { const d = (t as Timestamp | undefined)?.toDate?.(); return d ? todayBogota(d) : ''; };

/** Where a project stands today, and what the client owes with its deadline. Null when the brand has no project started here. */
export async function stateOf(brand: FirebaseFirestore.DocumentSnapshot, today = todayBogota()): Promise<ProjectState | null> {
  const b = brand.id;
  const schedule = (await scheduleRef(b).get()).data() as LiveSchedule | undefined;
  if (!schedule?.contractId) return null;
  const [contract, kickoff, reqs] = await Promise.all([
    db.doc(`brands/${b}/contracts/${schedule.contractId}`).get(), db.doc(`brands/${b}/context/kickoff`).get(),
    db.collection(`brands/${b}/requests`).where('delivery.contractId', '==', schedule.contractId).get(),
  ]);
  const setup = contract.get('setup') as Record<string, unknown> | undefined;
  if (!setup) return null;
  const num = (k: string, dflt: number) => Number(String((contract.get('terms') ?? {})[k] ?? '').replace(/\D/g, '')) || dflt;
  const signed = dayOf(contract.get('signedAt')) || today;
  const infoBy = addBusinessDays(signed, num('cliente.slaInfo', 5));
  const owed: Owed[] = [];
  const push = (o: Omit<Owed, 'late'>) => owed.push({ ...o, late: today > o.deadline ? businessDaysBetween(o.deadline, today) : 0 });
  for (const it of ((kickoff.get('items') ?? []) as ChecklistItem[]).filter((x) => !x.done)) {
    const week = weekDate(String(kickoff.get('start') || schedule.start), it.week, 4);
    push({ kind: 'info', title: it.title, deadline: week > infoBy ? week : infoBy });
  }
  const live = reqs.docs.filter((r) => !r.get('archived') && !r.get('cancelled'));
  for (const r of live.filter((x) => x.get('status') === 'to_approve')) {
    const v = r.get('latestVersion') ? await r.ref.collection('versions').doc(String(r.get('latestVersion'))).get() : null;
    const since = dayOf(v?.get('publishedAt')) || dayOf(v?.get('createdAt')) || dayOf(r.get('updatedAt')) || today;
    push({ kind: 'approve', title: String(r.get('title') ?? ''), deadline: addBusinessDays(since, num('cliente.slaAprobacion', 3)), requestId: r.id });
  }
  const ms = schedule.groups.flatMap((g) => g.rows.filter((r) => r.milestone));
  return {
    brandId: b, name: String(brand.get('name') ?? b), contractId: schedule.contractId, schedule, setup, owed, silentDays: Math.max(0, num('silencio.dias', 5) - num('cliente.slaAprobacion', 3)),
    deliveries: live.map((r) => ({ id: r.id, title: String(r.get('title') ?? ''), dueDate: String(r.get('dueDate') ?? ''), status: String(r.get('status') ?? '') })).sort((x, y) => x.dueDate.localeCompare(y.dueDate)),
    done: ms.filter((r) => r.status === 'done').length, total: ms.length,
  };
}

/** One business day of the client's delay: the pending deliveries move a day; every five days the bars move a week. */
export async function shiftOneDay(brandId: string, contractId: string, today: string) {
  const open = await db.collection(`brands/${brandId}/requests`).where('delivery.contractId', '==', contractId).get();
  return db.runTransaction(async (tx) => {
    const s = (await tx.get(scheduleRef(brandId))).data() as LiveSchedule | undefined;
    if (!s || s.contractId !== contractId || s.delay?.lastDay === today) return false;
    const fresh = open.empty ? [] : await tx.getAll(...open.docs.map((d) => d.ref));
    const days = (s.delay?.days ?? 0) + 1;
    const patch: Record<string, unknown> = { 'delay.days': days, 'delay.lastDay': today, updatedAt: now() };
    if (days % 5 === 0 && s.weeks < 52) {
      for (const g of s.groups) for (const r of g.rows) if (r.status !== 'done') { r.to = Math.min(51, r.to + 1); if (r.status === 'pending' || r.milestone) r.from = Math.min(r.to, r.from + 1); }
      patch.groups = s.groups; patch.weeks = s.weeks + 1;
    }
    tx.update(scheduleRef(brandId), patch);
    for (const r of fresh) {
      const due = String(r.get('dueDate') ?? '');
      if (r.get('status') === 'in_production' && !r.get('archived') && /^\d{4}-\d{2}-\d{2}$/.test(due)) tx.update(r.ref, { dueDate: addBusinessDays(due, 1), updatedAt: now() });
    }
    return true;
  });
}

/** Activities of the current week show as «doing». */
async function startRows(brandId: string, s: LiveSchedule, today: string) {
  const week = Math.floor((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${s.start}T12:00:00Z`)) / (7 * 864e5));
  let n = 0;
  for (const g of s.groups) for (const r of g.rows) if (!r.milestone && r.status === 'pending' && r.from <= week) { r.status = 'doing'; n++; }
  if (n) await scheduleRef(brandId).update({ groups: s.groups, updatedAt: now() });
}

async function remind(p: ProjectState, today: string) {
  const late = p.owed.filter((o) => o.late > 0);
  const soon = p.owed.filter((o) => !o.late && o.deadline <= addBusinessDays(today, 1));
  const last = p.schedule.delay?.remindedOn;
  if (p.schedule.remindersOff || !(late.length + soon.length) || (last && businessDaysBetween(last, today) < REMIND_EVERY)) return 0;
  const list = [...late, ...soon];
  const first = list[0]!;
  const rest = list.length - 1;
  const people = await brandPeople(p.brandId);
  await scheduleRef(p.brandId).update({ 'delay.remindedOn': today });
  const only = list.length === 1 && first.requestId;
  return (await pushTo(people.uids, {
    kind: 'due', brandId: p.brandId, tag: `owed-${p.brandId}`, url: only ? `/requests/${first.requestId}?brand=${encodeURIComponent(p.brandId)}` : `/onboarding?brand=${encodeURIComponent(p.brandId)}`,
    title: { es: `Nos falta algo tuyo · ${p.name}`, en: `We need something from you · ${p.name}` },
    body: {
      es: `${first.kind === 'approve' ? 'Aprobar' : 'Enviar'}: «${first.title}»${rest ? ` y ${rest} más` : ''}. ${late.length ? 'Cada día hábil de espera corre las fechas de entrega.' : 'Con eso cumplimos las fechas.'}`,
      en: `${first.kind === 'approve' ? 'Approve' : 'Send'}: "${first.title}"${rest ? ` and ${rest} more` : ''}. ${late.length ? 'Each business day of waiting moves the delivery dates.' : 'With that we keep the dates.'}`,
    },
  })).sent;
}

export async function projectsDaily(today = todayBogota()) {
  if (!isBusinessDay(today)) return { projects: 0 };
  const brands = await db.collection('brands').where('status', '==', 'active').get();
  let projects = 0, shifted = 0, reminded = 0;
  for (const b of brands.docs) {
    try {
      let p = await stateOf(b, today);
      if (!p || (p.total > 0 && p.done === p.total)) continue;
      projects++;
      if (await syncKickoff(b.id)) p = (await stateOf(b, today))!;
      await startRows(b.id, p.schedule, today);
      if (p.owed.some((o) => o.late > 0) && (await shiftOneDay(b.id, p.contractId, today))) shifted++;
      if (await remind(p, today)) reminded++;
    } catch (e) { logError(e, { where: 'projects-daily', brandId: b.id }); }
  }
  return { projects, shifted, reminded };
}
