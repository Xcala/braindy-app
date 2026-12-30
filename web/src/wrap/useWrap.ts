import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { BrainId } from '../requests/taxonomy';

/** Same shape as server/src/wrap/compute.ts WrapData. */
export interface WrapData {
  year: number;
  brandId: string;
  brandName: string;
  welcome: boolean;
  requests: number;
  months: number[];
  categories: Array<{ id: string; n: number }>;
  pieces: { delivered: number; firstTry: number | null } | null;
  brain: { id: BrainId; requests: number } | null;
  word: { text: string; n: number } | null;
  hour: { h: number; m: number; weekday: number } | null;
  style: { key: 'fast' | 'detail' | 'planner' | 'variety'; value: number } | null;
  results: { reach: number; sessions: number } | null;
  piece: { requestId: string; versionId: string; title: string; comments: number; versions: number } | null;
}
/** Added by NickMark: the year's volume (the app only knows part of it) and the wins worth showing. */
export interface WrapVolume { total: number; videos: number; social: number; designs: number; photos: number; since: string; who: string; times: number }
export interface WrapWin { n: string; label: string }
/** A milestone piece of the year (the site, the new logo, the video that worked best), with a short-lived picture link. */
export interface WrapHit { kind: 'web' | 'logo' | 'video' | 'design' | 'app' | 'photo'; title: string; url: string }
export interface Wrap { data: WrapData; note: string; released: boolean; volume?: WrapVolume | null; wins?: WrapWin[]; hits?: WrapHit[]; /** The brand's symbol for the wrap, already fitted to the circle. */ logoUrl?: string | null; /** The general video (brand braindy only). */ videoUrl?: string | null; posterUrl?: string | null }
export type WrapState = { state: 'loading' } | { state: 'none' } | { state: 'ok'; wrap: Wrap };

const cache = new Map<string, Wrap | null>();

/** The brand's Braindy Wrap; «none» until NickMark publishes it (admins always get it) or when the brand had no requests. */
export function useWrap(brandId: string | null | undefined): WrapState {
  const [s, setS] = useState<WrapState>(() => {
    const c = brandId ? cache.get(brandId) : undefined;
    return c === undefined ? { state: 'loading' } : c ? { state: 'ok', wrap: c } : { state: 'none' };
  });
  useEffect(() => {
    if (!brandId) { setS({ state: 'none' }); return; }
    const c = cache.get(brandId);
    if (c !== undefined) { setS(c ? { state: 'ok', wrap: c } : { state: 'none' }); return; }
    let on = true;
    setS({ state: 'loading' });
    api<Wrap>(`/v1/brands/${brandId}/wrap`)
      .then((w) => { const v = w.data.requests > 0 || w.volume?.total ? w : null; cache.set(brandId, v); if (on) setS(v ? { state: 'ok', wrap: w } : { state: 'none' }); })
      .catch(() => { cache.set(brandId, null); if (on) setS({ state: 'none' }); });
    return () => { on = false; };
  }, [brandId]);
  return s;
}

/** Forget a brand's cached wrap (after NickMark edits or recomputes it). */
export const forgetWrap = (brandId?: string) => { if (brandId) cache.delete(brandId); else cache.clear(); };

/** Wrap season: offered on Home until the end of the year. */
export const wrapSeason = () => new Date() < new Date(2027, 0, 1);
