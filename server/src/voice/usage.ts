// Minutes a brand's voice agent used in a month, against what its plan includes. Months follow the restaurants' clock.
import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';

/** «Voice agent» plan approved by Nicolas (2026-12-16): US$199 a month, 200 minutes included. Same as web AgentPricing. */
export const INCLUDED_MIN = 200;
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

export type Call = { source?: string; durationSec?: number | null; cost?: number | null };
/** Only calls answered by our agent count (the Dapta history was paid to Dapta). */
export function addUp(calls: Call[], included: number) {
  const mine = calls.filter((c) => c.source === 'elevenlabs');
  const minutes = Math.ceil(mine.reduce((n, c) => n + (c.durationSec ?? 0), 0) / 60);
  return { calls: mine.length, minutes, included, extra: Math.max(0, minutes - included), credits: mine.reduce((n, c) => n + (c.cost ?? 0), 0) };
}

/** This month and the one before (the one to charge), newest first. `month` is YYYY-MM. */
export async function recentUsage(brandId: string, included = INCLUDED_MIN, at = new Date()) {
  const now = monthStart(at);
  const before = monthStart(new Date(now.getTime() - 86_400_000));
  const snap = await db.collection(`brands/${brandId}/calls`).where('startedAt', '>=', Timestamp.fromDate(before))
    .select('source', 'durationSec', 'cost', 'startedAt').get();
  const all = snap.docs.map((d) => ({ ...(d.data() as Call), ms: (d.get('startedAt') as Timestamp).toMillis() }));
  // The start is 7:00 or 8:00 UTC of day 1, so its ISO month is the local one.
  return [now, before].map((from, i) => ({
    month: from.toISOString().slice(0, 7),
    ...addUp(all.filter((c) => (i === 0 ? c.ms >= now.getTime() : c.ms < now.getTime())), included),
  }));
}
