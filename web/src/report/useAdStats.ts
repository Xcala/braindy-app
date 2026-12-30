import { useEffect, useState } from 'react';
import { collection, onSnapshot, type Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

export type AdKey = 'spend' | 'impressions' | 'reach' | 'clicks' | 'results' | 'convValue';
export type AdDay = { d: string } & Partial<Record<AdKey, number | null>>;
export type Campaign = { id: string; name: string; objective: string; status: string; resultLabel: string } & Partial<Record<AdKey, number | null>>;
/** How the campaign reads against its three projected scenarios and public industry references (set by Nicolas; a general read, never a promise). */
export type Outlook = { metric: 'cpr' | 'cpc' | 'ctr'; label?: string; since?: string; acid: number; mid: number; best: number; note?: string; refs?: { name: string; low: number; high: number; source?: string }[]; sources?: { title: string; url: string }[] };
export type AdStats = { platform: string; currency: string; daily: AdDay[]; campaigns: Partial<Record<string, Campaign[]>>; outlook?: Outlook | null; updatedAt: Date | null };
/** cost = net (after the portal credit); grossCost and credit when the portal shows them. */
export type Promo = { name: string; kind?: string; dates?: string; orders?: number | null; sales?: number | null; cost?: number | null; grossCost?: number | null; credit?: number | null };
export type SalesMonth = { month: string; period?: string; note?: string; readAt?: string; insights?: string[]; costNotes?: string[]; promos?: Promo[] }
  & Partial<Record<'sales' | 'orders' | 'customers' | 'newCustomers' | 'adSales' | 'adOrders' | 'adSpend' | 'credits', number | null>>;
export type SalesStats = { source: string; currency: string; note: string; months: SalesMonth[]; updatedAt: Date | null };

const at = (x: { updatedAt?: Timestamp }) => x.updatedAt?.toDate() ?? null;
const ran = (d: AdDay) => (d.spend ?? 0) > 0 || (d.impressions ?? 0) > 0;

/** «clover» and «cloverhistrico» (the doc ids are spelled so; same for ecwid…) are one portal for the reader: the history docs fold into the live one, month by month (the live month wins). */
function mergeHistory(list: SalesStats[]): SalesStats[] {
  const hist = (s: string) => (/histr?ico$/.test(s) ? s.replace(/histr?ico$/, '') : null);
  const base = list.filter((x) => hist(x.source) === null).map((x) => ({ ...x }));
  for (const h of list.filter((x) => hist(x.source) !== null)) {
    const into = base.find((x) => x.source === hist(h.source));
    if (!into) { base.push({ ...h, source: hist(h.source)! }); continue; }
    const have = new Set(into.months.map((m) => m.month));
    into.months = [...h.months.filter((m) => !have.has(m.month)), ...into.months].sort((a, b) => a.month.localeCompare(b.month));
    if (h.updatedAt && (!into.updatedAt || h.updatedAt > into.updatedAt)) into.updatedAt = h.updatedAt;
  }
  return base;
}

/** The brand's ad platforms (Metricool) and sales portals (DoorDash…), mirrored by the server. Rules only let them through where Results is on. */
export function useAdStats(brandId: string | undefined, enabled: boolean) {
  const [ads, setAds] = useState<AdStats[]>([]);
  const [sales, setSales] = useState<SalesStats[]>([]);
  useEffect(() => {
    if (!brandId || !enabled) { setAds([]); setSales([]); return; }
    const a = onSnapshot(collection(db, 'brands', brandId, 'adStats'), (s) => setAds(s.docs.map((d) => {
      const x = d.data();
      return { platform: d.id, currency: x.currency || 'USD', daily: (x.daily ?? []) as AdDay[], campaigns: x.campaigns ?? {}, outlook: (x.outlook ?? null) as Outlook | null, updatedAt: at(x) };
    }).filter((x) => x.daily.some(ran))), () => setAds([]));
    const b = onSnapshot(collection(db, 'brands', brandId, 'salesStats'), (s) => setSales(mergeHistory(s.docs.map((d) => {
      const x = d.data();
      return { source: d.id, currency: x.currency || 'USD', note: x.note ?? '', months: (x.months ?? []) as SalesMonth[], updatedAt: at(x) };
    }).filter((x) => x.months.length))), () => setSales([]));
    return () => { a(); b(); };
  }, [brandId, enabled]);
  return { ads, sales };
}

/** How a sales portal is written (doordash → DoorDash). */
export const sourceName = (s: string) => ({ doordash: 'DoorDash', ubereats: 'Uber Eats', rappi: 'Rappi' } as Record<string, string>)[s] ?? s.charAt(0).toUpperCase() + s.slice(1);
