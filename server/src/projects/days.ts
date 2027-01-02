// Business days in Colombia, for the contract's answer times. Holidays are worked out, not listed: fixed ones, the ones the
// Emiliani law moves to Monday, and those that follow Easter. Pure (unit tested).
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const at = (s: string) => new Date(`${s}T12:00:00Z`);
const plus = (s: string, n: number) => ymd(new Date(at(s).getTime() + n * 864e5));
const toMonday = (s: string) => plus(s, (8 - (at(s).getUTCDay() || 7)) % 7);

export function easter(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30;
  const i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433);
  const month = Math.floor((h + l - 7 * m + 90) / 25), day = (h + l - 7 * m + 33 * month + 19) % 32;
  return `${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
const cache = new Map<number, Set<string>>();
export function holidays(y: number) {
  const hit = cache.get(y); if (hit) return hit;
  const e = easter(y);
  const set = new Set([
    ...['01-01', '05-01', '07-20', '08-07', '12-08', '12-25'].map((d) => `${y}-${d}`),
    ...['01-06', '03-19', '06-29', '08-15', '10-12', '11-01', '11-11'].map((d) => toMonday(`${y}-${d}`)),
    plus(e, -3), plus(e, -2), plus(e, 43), plus(e, 64), plus(e, 71),
  ]);
  cache.set(y, set); return set;
}
export const isBusinessDay = (s: string) => { const w = at(s).getUTCDay(); return w > 0 && w < 6 && !holidays(Number(s.slice(0, 4))).has(s); };
/** The date n business days after s (n = 0: s itself, or the next business day). */
export function addBusinessDays(s: string, n: number) {
  let d = s;
  while (!isBusinessDay(d)) d = plus(d, 1);
  for (let i = 0; i < n; i++) do d = plus(d, 1); while (!isBusinessDay(d));
  return d;
}
/** Business days after `from`, up to and including `to`. */
export function businessDaysBetween(from: string, to: string) {
  let n = 0;
  for (let d = plus(from, 1), k = 0; d <= to && k < 800; d = plus(d, 1), k++) if (isBusinessDay(d)) n++;
  return n;
}
