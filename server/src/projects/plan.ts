// What a signed contract becomes, worked out without touching the database (unit tested): what the client bought, how it is
// charged and one request per delivery of the schedule.
import { weekDate, type Schedule, type Tone } from '../contracts/schedule.js';
import { addMonths } from '../invoicing/money.js';
import type { Terms } from '../contracts/terms.js';

const digits = (v: unknown) => Number(String(v ?? '').replace(/[^\d]/g, '')) || 0;
const plain = (v: unknown) => /^[\d.\s$]+$/.test(String(v ?? '').trim());
const isDay = (v: unknown): v is string => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? ''));
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const startOf = (terms: Partial<Terms>, schedule: Schedule | null) => (isDay(terms['plazo.inicio']) ? terms['plazo.inicio'] : schedule?.start ?? '');

/** «BM» for Blacky Meals, «QUI» for Quimiolab. */
export function initials(name: string) {
  const w = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter((x) => x && !['DE', 'LA', 'EL', 'LOS', 'LAS', 'DEL', 'Y', 'THE', 'OF', 'SAS'].includes(x));
  return (w.length > 1 ? w.map((x) => x[0]).join('') : w[0] ?? 'BR').slice(0, 3) || 'BR';
}

export type Money = { totalAmount: number; installments: number; startMonth: string; issueDay: number; issuerId: 'nicolas' | 'nicolas-us'; currency: 'COP' | 'USD'; months: number };
/** How the contract is charged, or why it cannot be told from it. Never guesses an amount: anything that does not add up waits for NickMark. */
export function moneyOf(terms: Partial<Terms>, schedule: Schedule | null): Money | { problem: 'amount' | 'installments' | 'start' | 'currency' } {
  const total = digits(terms['valor.monto']);
  const months = digits(terms['plazo.meses']);
  const start = startOf(terms, schedule);
  const cur = String(terms['valor.moneda'] ?? '').trim().toUpperCase();
  if (cur !== 'COP' && cur !== 'USD') return { problem: 'currency' };
  if (!plain(terms['valor.monto']) || !total) return { problem: 'amount' };
  if (!isDay(start)) return { problem: 'start' };
  const each = digits(terms['pago.cuota']);
  if (!plain(terms['pago.cuota']) || !each) return { problem: 'installments' };
  // The quotas have to be the whole contract (the last one may carry the rounding of a few pesos).
  const n = Math.round(total / each);
  if (n < 1 || n > 60 || Math.abs(total - each * n) > n || (/mensual/i.test(String(terms['pago.frecuencia'])) && months && n !== months)) return { problem: 'installments' };
  if (n > 1 && !/mensual/i.test(String(terms['pago.frecuencia']))) return { problem: 'installments' };
  return {
    totalAmount: cur === 'USD' ? total * 100 : total, installments: n, startMonth: start.slice(0, 7), issueDay: Math.min(28, Number(start.slice(8, 10))),
    issuerId: cur === 'USD' ? 'nicolas-us' : 'nicolas', currency: cur, months: months || n,
  };
}

export function agreementOf(terms: Partial<Terms>, schedule: Schedule | null, m: Money, prefix: string) {
  return {
    title: upper(String(terms.objeto ?? '').trim()).slice(0, 140) || 'Proyecto', concept: `Servicios de ${String(terms.objeto ?? '').trim() || 'estrategia y diseño'}, según contrato firmado en Braindy.`,
    packs: (schedule?.groups ?? []).slice(0, 8).map((g) => ({ name: g.title.slice(0, 80), description: g.rows.filter((r) => r.milestone).map((r) => r.title).join(', ').slice(0, 500) })).filter((p) => p.name),
    servicePeriod: { from: m.startMonth, to: addMonths(m.startMonth, Math.max(0, m.months - 1)) }, executionPlace: 'Bogotá', projectClose: '',
    totalAmount: m.totalAmount, installments: m.installments, startMonth: m.startMonth, issueDay: m.issueDay, numberingPrefix: prefix, distributionNote: '', autoSend: true, sourceSamplePath: null,
  };
}

/** Mi plan from the contract: the stages as packs, with their deliveries. Prices only as the total, as the contract says it. */
export function planOfContract(terms: Partial<Terms>, schedule: Schedule | null) {
  const total = plain(terms['valor.monto']) ? digits(terms['valor.monto']) : 0;
  const start = startOf(terms, schedule);
  const end = schedule ? weekDate(schedule.start, schedule.weeks - 1, 4) : undefined;
  const title = upper(String(terms.objeto ?? '').trim()).slice(0, 120) || 'Proyecto';
  const each = plain(terms['pago.cuota']) ? digits(terms['pago.cuota']) : 0;
  const cur = String(terms['valor.moneda'] ?? 'COP').toUpperCase();
  return {
    title, currency: cur === 'USD' ? 'usd' as const : 'cop' as const, ...(isDay(start) ? { start } : {}), ...(end ? { end } : {}), status: 'active' as const,
    packs: (schedule?.groups ?? []).slice(0, 8).map((g) => ({ name: g.title.slice(0, 120), period: 'once' as const, includes: g.rows.filter((r) => r.milestone).map((r) => r.title).slice(0, 20), excludes: [], status: 'pending' as const })).filter((p) => p.name),
    ...(total ? { total: { amount: total, label: 'Valor del contrato' } } : {}),
    payment: each ? [`${upper(String(terms['pago.frecuencia'] || 'por cuota'))}: $${each.toLocaleString('es-CO')} ${cur}`] : [], notIncluded: [],
  };
}

const CATEGORY: Record<Tone, string> = { strategy: 'marketing', brand: 'branding', web: 'web', content: 'social', agents: 'ai', ads: 'marketing', knowledge: 'ai' };
export type Delivery = { rowId: string; groupId: string; title: string; note: string; stage: string; dueDate: string; category: string };
/** One request per delivery (milestone), due the Friday of its week. */
export function deliveriesOf(s: Schedule | null): Delivery[] {
  return (s?.groups ?? []).flatMap((g) => g.rows.filter((r) => r.milestone && r.status !== 'done').map((r) => {
    const tone = r.tone ?? g.rows.find((x) => x.tone)?.tone;
    return { rowId: r.id, groupId: g.id, title: r.title, note: r.note, stage: g.title, dueDate: weekDate(s!.start, r.to, 4), category: tone ? CATEGORY[tone] : 'other' };
  }));
}
