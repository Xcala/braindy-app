import type { Timestamp } from 'firebase/firestore';

// Success cases: one record per piece of work Nicolas can show. Proposals pull them by the client's sector.
// Admin only. The public proposal page gets them through the backend, and only when «Se puede mostrar» is on.

export type Lang = 'es' | 'en';
export type SectorKey =
  | 'food' | 'restaurants' | 'health' | 'education' | 'legal' | 'realestate' | 'mobility'
  | 'tech' | 'retail' | 'industry' | 'pets' | 'personal' | 'other';

export const SECTOR_KEYS: SectorKey[] = ['food', 'restaurants', 'health', 'education', 'legal', 'realestate', 'mobility', 'tech', 'retail', 'industry', 'pets', 'personal', 'other'];

export const SECTORS: Record<SectorKey, [es: string, en: string]> = {
  food: ['Alimentos y bebidas', 'Food and drinks'],
  restaurants: ['Restaurantes y hotelería', 'Restaurants and hospitality'],
  health: ['Salud y bienestar', 'Health and wellness'],
  education: ['Educación', 'Education'],
  legal: ['Legal y servicios profesionales', 'Legal and professional services'],
  realestate: ['Construcción e inmobiliario', 'Construction and real estate'],
  mobility: ['Movilidad', 'Mobility'],
  tech: ['Tecnología', 'Technology'],
  retail: ['Moda, belleza y comercio', 'Fashion, beauty and retail'],
  industry: ['Industria', 'Industry'],
  pets: ['Mascotas', 'Pets'],
  personal: ['Marca personal', 'Personal brand'],
  other: ['Otros', 'Other'],
};

/** Sectors close enough to fill a proposal when the client's own sector has few cases. */
export const RELATED: Partial<Record<SectorKey, SectorKey[]>> = {
  legal: ['personal', 'tech', 'realestate'],
  food: ['restaurants', 'retail'],
  restaurants: ['food'],
  health: ['education', 'personal'],
  education: ['health'],
  realestate: ['industry', 'legal'],
  mobility: ['tech', 'realestate'],
  tech: ['mobility', 'legal'],
  retail: ['food', 'personal'],
  pets: ['food', 'retail'],
  personal: ['legal', 'health'],
};

export const sectorName = (k: string | undefined, lang: Lang) => (k && k in SECTORS ? SECTORS[k as SectorKey][lang === 'es' ? 0 : 1] : '');

export interface CaseMetric { value: string; label: string; labelEn?: string }
export interface CaseImage { url: string; path?: string; alt?: string }

export interface SuccessCase {
  id: string;
  name: string;
  sector: SectorKey;
  /** Other sectors where this case also fits. */
  sectors?: SectorKey[];
  year?: string;
  brandId?: string | null;
  title?: string;
  titleEn?: string;
  summary?: string;
  summaryEn?: string;
  /** What we made, as short bubbles (comma separated): «Investigación de marca, Nuevo logo, 65 empaques». */
  done?: string;
  doneEn?: string;
  metrics?: CaseMetric[];
  images?: CaseImage[];
  logoUrl?: string | null;
  /** Only a logo for the closing strip (Alquería, Bavaria…): never offered as a case. */
  logoOnly?: boolean;
  /** Where the original work lives (Drive folder), for Nicolas only. Never sent to the public page. */
  sourceUrl?: string;
  /** The client allows showing it. Off = it never leaves Admin. */
  canShow: boolean;
  status: 'draft' | 'ready';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/** The text of a case in the reader's language, falling back to the other one. */
export const caseText = (c: Pick<SuccessCase, 'title' | 'titleEn' | 'summary' | 'summaryEn'>, lang: Lang) => ({
  title: (lang === 'en' ? c.titleEn || c.title : c.title || c.titleEn) ?? '',
  summary: (lang === 'en' ? c.summaryEn || c.summary : c.summary || c.summaryEn) ?? '',
});

const fits = (c: SuccessCase, s: SectorKey) => c.sector === s || (c.sectors ?? []).includes(s);

/** Cases for a proposal: first the client's sector, then related sectors, then the strongest of the rest. */
export function suggestCases(all: SuccessCase[], sector: SectorKey | undefined, max = 4): string[] {
  const usable = all.filter((c) => c.canShow && c.status === 'ready');
  const score = (c: SuccessCase) => (c.metrics?.length ?? 0) + (c.images?.length ? 1 : 0);
  const pick: SuccessCase[] = [];
  const add = (list: SuccessCase[]) => { for (const c of list.sort((a, b) => score(b) - score(a))) if (pick.length < max && !pick.includes(c)) pick.push(c); };
  if (sector) {
    add(usable.filter((c) => fits(c, sector)));
    for (const r of RELATED[sector] ?? []) add(usable.filter((c) => fits(c, r)));
  }
  add(usable);
  return pick.map((c) => c.id);
}
