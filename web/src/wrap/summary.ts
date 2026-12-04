// The year in one picture (2026-12-03, Nicolas: «una imagen con el resumen de todo, como lo hace Spotify»).
// One shape feeds both the summary card on screen and the image to share, so they always say the same.
import type { WrapData, WrapVolume, WrapWin } from './useWrap';
type BrainId = NonNullable<WrapData['brain']>['id'];

export interface Summary {
  brand: string;
  pieces: number;
  requests: number;
  top: string[];
  month: string | null;
  brain: BrainId | null;
  word: string | null;
  win: WrapWin | null;
}

export function summarize(d: WrapData, o: { volume?: WrapVolume | null; wins?: WrapWin[]; catLabel: (id: string) => string; monthNames: string[] }): Summary {
  const max = Math.max(0, ...d.months);
  return {
    brand: d.brandName,
    pieces: o.volume?.total || d.pieces?.delivered || 0,
    requests: d.requests,
    top: d.categories.slice(0, 5).map((c) => o.catLabel(c.id)),
    month: max >= 2 ? o.monthNames[d.months.indexOf(max)] ?? null : null,
    brain: d.brain?.id ?? null,
    word: d.word?.text ?? null,
    win: o.wins?.[0] ?? null,
  };
}
