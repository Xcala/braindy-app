// Minutes a brand's voice agents used in a month. Months follow the restaurants' clock. All its agents share the minutes.
import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';

const ZONE = 'America/Los_Angeles';

/** First instant of the month `at` falls in, on the restaurants' clock. */
export function monthStart(at: Date, zone = ZONE): Date {
  const part = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(d).map((p) => [p.type, Number(p.value)])) as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', number>;
  const p = part(at);
  const guess = Date.UTC(p.year, p.month - 1, 1);
  const g = part(new Date(guess));
  return new Date(guess + (guess - Date.UTC(g.year, g.month - 1, g.day, g.hour, g.minute, g.second)));
}
/** The start is 7:00 or 8:00 UTC of day 1, so its ISO month is the local one. */
export const monthKey = (start: Date) => start.toISOString().slice(0, 7);

export type Call = { source?: string; durationSec?: number | null; cost?: number | null; agentId?: string; ms?: number };
/** Only calls answered by our agents count (the Dapta history was paid to Dapta). */
export function addUp(calls: Call[], included: number) {
  const mine = calls.filter((c) => c.source === 'elevenlabs');
  const minutes = Math.ceil(mine.reduce((n, c) => n + (c.durationSec ?? 0), 0) / 60);
  return { calls: mine.length, minutes, included, extra: Math.max(0, minutes - included), credits: mine.reduce((n, c) => n + (c.cost ?? 0), 0) };
}

export async function callsSince(brandId: string, from: Date): Promise<Call[]> {
  const snap = await db.collection(`brands/${brandId}/calls`).where('startedAt', '>=', Timestamp.fromDate(from))
    .select('source', 'durationSec', 'cost', 'startedAt', 'agentId').get();
  return snap.docs.map((d) => ({ ...(d.data() as Call), ms: (d.get('startedAt') as Timestamp).toMillis() }));
}

/** This month and the one before, newest first; `month` is YYYY-MM. Also the month's calls, to split them by agent. */
export async function recentUsage(brandId: string, included: number, at = new Date()) {
  const now = monthStart(at);
  const before = monthStart(new Date(now.getTime() - 86_400_000));
  const all = await callsSince(brandId, before);
  const current = all.filter((c) => c.ms! >= now.getTime());
  return {
    current,
    months: [{ month: monthKey(now), ...addUp(current, included) }, { month: monthKey(before), ...addUp(all.filter((c) => c.ms! < now.getTime()), included) }],
  };
}
