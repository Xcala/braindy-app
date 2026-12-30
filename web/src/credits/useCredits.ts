import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

export type Credits = {
  limit: number; extra: number; used: number; left: number; month: string; plan: string | null; resets: string;
  /** 12-05: bought credits that last 3 years (bank), used after the month (planLeft) runs out; left = both. */
  planLeft?: number; bank?: number; bankUntil?: string | null;
  costs: { site: number; design: number; video: number };
  pack: { credits: number; price: number; currency: string };
  /** Every refill on offer, from USD 5 (12-05); older API: only `pack`. */
  packs?: Array<{ credits: number; price: number; currency: string }>;
  moves: Array<{ id: string; title: string; cost: number; at: number }>;
};

// One read per brand shared by the top-bar pill, Mi plan and the cost line on requests (they mount together).
const cache = new Map<string, Promise<{ credits: Credits | null; admin: boolean }>>();
const load = (brandId: string, fresh = false) => {
  if (fresh || !cache.has(brandId)) {
    const p = api<{ credits: Credits | null; admin: boolean }>(`/v1/brands/${brandId}/credits`).catch(() => ({ credits: null, admin: false }));
    cache.set(brandId, p);
    setTimeout(() => { if (cache.get(brandId) === p) cache.delete(brandId); }, 60_000);
  }
  return cache.get(brandId)!;
};

/** Carta blanca credits of the brand this month. null = the brand has no credit limit; undefined = loading. */
export function useCredits(brandId?: string) {
  const [state, setState] = useState<{ credits: Credits | null | undefined; admin: boolean }>({ credits: undefined, admin: false });
  const reload = useCallback((fresh = true) => {
    if (!brandId) return;
    void load(brandId, fresh).then((r) => setState({ credits: r.credits, admin: r.admin }));
  }, [brandId]);
  useEffect(() => { setState({ credits: undefined, admin: false }); reload(false); }, [reload]);
  useEffect(() => {
    const on = () => { if (!document.hidden) reload(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [reload]);
  const set = (c: Credits | null) => setState((s) => ({ ...s, credits: c }));
  return { credits: state.credits, admin: state.admin, reload, set };
}

/** Opens Stripe Checkout for one refill; comes back to the page it was bought from. */
export async function buyCredits(brandId: string, usd?: number, qty = 1) {
  const back = window.location.pathname + window.location.search;
  const r = await api<{ url: string }>(`/v1/brands/${brandId}/credits/pack`, { method: 'POST', body: JSON.stringify({ back, usd, qty }) });
  window.location.assign(r.url);
}

/** NickMark: change the plan (null = no limit) or give credits this month. */
export async function setCredits(brandId: string, body: { plan?: string | null; refill?: number }) {
  cache.delete(brandId);
  return (await api<{ credits: Credits | null }>(`/v1/brands/${brandId}/credits/admin`, { method: 'POST', body: JSON.stringify(body) })).credits;
}

const SITE_TITLE = /^\s*(ajuste del sitio|site adjustment)\b/i;
const VIDEO = /\b(video|v[ií]deo|reel|reels|motion|animaci[oó]n|tiktok|short)\b/i;
/** Same rule as the server (autopilot.ts costOf): site adjustment, video, or anything else. */
export function costFor(c: Credits, o: { title?: string; category?: string; siteAdjust?: boolean; pieces?: number }) {
  const title = o.title ?? '';
  if (o.siteAdjust || o.category === 'web' && SITE_TITLE.test(title) || SITE_TITLE.test(title)) return c.costs.site;
  if (VIDEO.test(title)) return c.costs.video;
  // A campaign costs the sum of its pieces (Nicolas 2026-12-04): one design per channel.
  if (o.category === 'marketing') return c.costs.design * piecesOf(o.pieces);
  return c.costs.design;
}

export const fmt = (n: number, lang: 'en' | 'es') => n.toLocaleString(lang === 'es' ? 'es-CO' : 'en-US');

/** Pieces of a campaign: 1 to 12. */
export const piecesOf = (n?: number) => Math.max(1, Math.min(12, Math.floor(Number(n) || 1)));

/** How full the month is (Nicolas 2026-12-05): bars and the photo ring fill up as credits are spent, 0 → 1. */
export function spentShare(c: Credits) {
  const total = c.limit + c.extra;
  return total > 0 ? Math.max(0, Math.min(1, (total - (c.planLeft ?? c.left)) / total)) : 1;
}
/** Red once the month is nearly used up: 85 % spent, or a design no longer fits. */
export const nearOut = (c: Credits) => c.left < c.costs.design || (spentShare(c) >= 0.85 && (c.bank ?? 0) < c.costs.design);
