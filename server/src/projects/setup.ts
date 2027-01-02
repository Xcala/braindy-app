// The signature starts the project (2027-01-01): the client's billing data, Mi plan, the cuentas de cobro as a DRAFT and one
// request per delivery come out of the signed contract. Each step is skipped when it is already there, so running it again
// (a retry, the button in admin) never repeats or overwrites anything. No money moves: the cuentas wait for NickMark to
// activate them once; from then on they go out by themselves on their day.
import { db } from '../firebase.js';
import { logError } from '../guard.js';
import { contractRef, now } from '../contracts/store.js';
import type { Schedule } from '../contracts/schedule.js';
import type { ClientData, Terms } from '../contracts/terms.js';
import { agreementsCol, audit, issuerRef, pickAgreement, pickProfile, profileRef } from '../invoicing/store.js';
import { setPlan } from '../brandPlan.js';
import { adminUids, pushTo } from '../push/send.js';
import { syncKickoff } from '../intake/kickoff.js';
import { ROUTING } from '../requests.js';
import { agreementOf, deliveriesOf, initials, moneyOf, planOfContract } from './plan.js';

/** A numbering prefix no other project of this issuer uses: «BM-06», or «BM-06B» when that one is taken. */
async function freePrefix(issuerId: string, base: string) {
  const used = new Set((await db.collectionGroup('billingAgreements').select('numberingPrefix').get()).docs.map((d) => String(d.get('numberingPrefix') ?? '')));
  for (const s of ['', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    const p = `${base}${s}`;
    if (!used.has(p) && !(await issuerRef(issuerId).collection('numbers').doc(`${p}-01`).get()).exists) return p;
  }
  throw new Error('no_prefix');
}

export type Setup = { plan: 'created' | 'kept'; agreementId: string | null; billing: 'draft' | 'kept' | 'amount' | 'installments' | 'start' | 'currency'; requests: number };

export async function setupProject(brandId: string, contractId: string, by: string): Promise<Setup> {
  const c = await contractRef(brandId, contractId).get();
  if (c.get('status') !== 'signed' || c.get('source') === 'external') throw new Error('not_signed');
  const terms = (c.get('terms') ?? {}) as Terms;
  const schedule = (c.get('schedule') ?? null) as Schedule | null;
  const client = (c.get('client') ?? {}) as Partial<ClientData>;
  const brand = await db.doc(`brands/${brandId}`).get();

  const profile = await profileRef(brandId).get();
  if (!profile.get('legalName') && client.razonSocial) {
    await profileRef(brandId).set({ ...pickProfile({ legalName: client.razonSocial, taxId: client.nit, address: client.direccion, accountingEmail: client.correo }), updatedAt: now() }, { merge: true });
  }

  let plan: Setup['plan'] = 'kept';
  if (!(await db.doc(`brands/${brandId}/billing/contracted`).get()).exists) { await setPlan(brandId, planOfContract(terms, schedule), by); plan = 'created'; }

  const aRef = agreementsCol(brandId).doc(`contrato-${contractId}`);
  let billing: Setup['billing'] = 'kept';
  if (!(await aRef.get()).exists) {
    const m = moneyOf(terms, schedule);
    if ('problem' in m) billing = m.problem;
    else {
      const prefix = await freePrefix(m.issuerId, `${initials(String(brand.get('name') ?? brandId))}-${String(m.installments).padStart(2, '0')}`);
      await aRef.create({
        ...pickAgreement(agreementOf(terms, schedule, m, prefix)), issuerId: m.issuerId, currency: m.currency, roundingRule: 'remainder_last', templateId: 'braindy',
        status: 'draft', contractId, createdAt: now(), createdBy: by,
      });
      billing = 'draft';
    }
  }

  // One request per delivery, already in the calendar. No Brain runs and no credits are spent: the work starts when NickMark starts it.
  let requests = 0;
  const owner = String(c.get('createdBy') ?? by);
  for (const d of deliveriesOf(schedule)) {
    const route = ROUTING[d.category] ?? ROUTING.other!;
    const card = { text: '', links: [] as string[] };
    const ok = await db.doc(`brands/${brandId}/requests/entrega-${contractId}-${d.rowId}`).create({
      producer: 'claude', title: d.title.slice(0, 160), category: d.category, subcategory: '', formatType: d.stage.slice(0, 160),
      cards: { product: { ...card, text: [d.note, `Entrega del contrato, etapa «${d.stage}».`].filter(Boolean).join('\n'), files: [] }, application: card, scene: card },
      dueDate: d.dueDate, format: '', language: 'Español', status: 'in_production', stage: 'work', leadBrain: route.lead, helperBrains: route.helpers, approvalLevel: 'nicolas',
      plan: null, versionCount: 0, source: 'contract', delivery: { contractId, rowId: d.rowId, groupId: d.groupId }, createdBy: owner, createdAt: now(), updatedAt: now(),
    }).then(() => true, (e: { code?: number }) => { if (e.code === 6) return false; throw e; });
    if (ok) requests++;
  }
  await syncKickoff(brandId).catch(() => 0);
  const out: Setup = { plan, billing, agreementId: billing === 'draft' || billing === 'kept' ? aRef.id : null, requests };
  await c.ref.update({ setup: { ...out, at: now() } });
  await audit('project_setup', brandId, by, { contractId, ...out });
  return out;
}

/** Right after the signature. Never throws: the contract is already signed whatever happens here; NickMark is told either way. */
export async function startProject(brandId: string, contractId: string, by: string) {
  const name = String((await db.doc(`brands/${brandId}`).get()).get('name') ?? '');
  let s: Setup | null = null;
  try { s = await setupProject(brandId, contractId, by); } catch (e) {
    logError(e, { where: 'project-setup', brandId });
    await contractRef(brandId, contractId).update({ setup: { failed: true, at: now() } }).catch(() => undefined);
  }
  const draft = s?.billing === 'draft';
  await pushTo(await adminUids(), {
    kind: 'decisions', tag: `signed-${contractId}`, url: draft ? `/plan?tab=payments&brand=${encodeURIComponent(brandId)}` : '/admin/today',
    title: { es: `${name} firmó el contrato`, en: `${name} signed the contract` },
    body: !s ? { es: 'Algo no se creó solo. Ábrelo en Hoy.', en: 'Something was not created. Open it in Today.' }
      : draft ? { es: `Plan y ${s.requests} entregas listas. Revisa y activa las cuentas de cobro.`, en: `Plan and ${s.requests} deliveries ready. Review and activate the invoices.` }
        : { es: `Plan y ${s.requests} entregas listas. El cobro necesita tu revisión.`, en: `Plan and ${s.requests} deliveries ready. Billing needs your review.` },
  }).catch(() => undefined);
}
