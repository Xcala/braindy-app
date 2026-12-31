import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import type { CityPlace } from './cities';

export interface Brand {
  id: string;
  name: string;
  kind: 'brand' | 'group';
  groupId: string | null;
  status: 'active' | 'archived';
  logoUrl: string | null;
  /** Old apps this brand was migrated from: brands, orbit, brief, brandbook. */
  sources: string[];
  /** Onboarding steps 1 to 6 (wave F). Absent for brands that were already running. */
  onboarding: Onboarding | null;
  /** Where the client is (an id from cities.ts); their home studio shows its time on the second wall clock. */
  city: string | CityPlace | null;
  /** Drive folders the client sees in My files; absent or mode 'all' means every folder. */
  fileAccess: { mode: 'all' | 'selected'; folders: string[] } | null;
  /** Sections NickMark switched off for the whole brand (e.g. Requests after the contract ends). */
  sectionsOff: string[];
  /** Results is opt-in per brand (NickMark switches it on where there is data to show, e.g. Metricool). */
  resultsOn: boolean;
  /** Names the brand had before a rebrand (iPark → Muvify); its earlier Mi marca lives in brands/{id}/versions. */
  previousNames: string[];
  /** Main photo of the brand (e.g. the restaurant): the company card in a group shows it. */
  coverUrl: string | null;
  /** Networks connected in Metricool (instagram, facebook, tiktok…): «Publish / schedule» shows them. Empty = not connected. */
  socialNetworks: string[];
  /** The brand is linked to its Metricool account: the social calendar shows in the menu even before the first post. */
  socialLinked: boolean;
  /** The brand has a voice agent (Agents shows it, with its calls). */
  hasVoice: boolean;
}

/** contract = step 1 (rules of the game), kickoff = step 2, brief → firstDelivery = step 3 (strategy and training). */
export type OnboardingStep = 'contract' | 'kickoff' | 'brief' | 'brain' | 'session' | 'firstDelivery' | 'live';
export interface Onboarding { step: OnboardingStep; contractId?: string | null; kickoffAt?: Date | null; sessionAt?: Date | null; signedAt?: Date | null; liveAt?: Date | null }

interface BrandState {
  brands: Brand[];
  current: Brand | null;
  select: (id: string) => void;
  loading: boolean;
}

const STORAGE_KEY = 'braindy.brand';
const BrandContext = createContext<BrandState | null>(null);

const toBrand = (id: string, d: Record<string, unknown>): Brand => ({
  id,
  name: String(d.name ?? id),
  kind: d.kind === 'group' ? 'group' : 'brand',
  groupId: (d.groupId as string) ?? null,
  status: d.status === 'archived' ? 'archived' : 'active',
  logoUrl: (d.logoUrl as string) ?? null,
  sources: sourcesOf(d.legacyIds as Record<string, unknown[]> | undefined),
  onboarding: toOnboarding(d.onboarding as Record<string, { toDate?: () => Date }> | undefined),
  city: (d.city as Brand['city']) ?? null,
  fileAccess: (d.fileAccess as Brand['fileAccess']) ?? null,
  sectionsOff: Array.isArray(d.sectionsOff) ? (d.sectionsOff as string[]) : [],
  resultsOn: d.resultsOn === true,
  previousNames: Array.isArray(d.previousNames) ? (d.previousNames as string[]) : [],
  coverUrl: typeof d.coverUrl === 'string' && d.coverUrl ? d.coverUrl : null,
  socialNetworks: d.metricoolBrand && Array.isArray(d.metricoolNetworks) ? (d.metricoolNetworks as string[]) : [],
  socialLinked: !!d.metricoolBrand,
  hasVoice: !!(d.voiceAgent as { agentId?: string } | undefined)?.agentId,
});

const toOnboarding = (o?: Record<string, unknown>): Onboarding | null => o?.step ? {
  step: o.step as OnboardingStep,
  contractId: (o.contractId as string) ?? null,
  kickoffAt: (o.kickoffAt as { toDate?: () => Date })?.toDate?.() ?? null,
  sessionAt: (o.sessionAt as { toDate?: () => Date })?.toDate?.() ?? null,
  signedAt: (o.signedAt as { toDate?: () => Date })?.toDate?.() ?? null,
  liveAt: (o.liveAt as { toDate?: () => Date })?.toDate?.() ?? null,
} : null;

const sourcesOf = (l?: Record<string, unknown[]>) => [
  (l?.brands?.length ?? 0) > 0 && 'brands',
  (l?.orbit?.length ?? 0) > 0 && 'orbit',
  (l?.briefEmails?.length ?? 0) > 0 && 'brief',
  (l?.brandingProjects?.length ?? 0) > 0 && 'brandbook',
].filter((x): x is string => !!x);

/** Admin sees every brand; clients see the brands listed in their profile (rules enforce the same). */
export function BrandProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  // A shared link (?brand=) opens in that brand when the person can see it; the parameter then leaves the address.
  const [selected, setSelected] = useState<string | null>(() => {
    const fromLink = new URLSearchParams(location.search).get('brand');
    if (fromLink) {
      try { localStorage.setItem(STORAGE_KEY, fromLink); } catch { /* storage unavailable */ }
      const q = new URLSearchParams(location.search); q.delete('brand');
      history.replaceState(history.state, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
      return fromLink;
    }
    try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
  });

  const isAdmin = profile?.role === 'admin';
  const brandIds = (profile?.brandIds ?? []).join(',');

  useEffect(() => {
    if (!profile) return;
    if (isAdmin) {
      return onSnapshot(collection(db, 'brands'), (snap) => {
        setBrands(snap.docs.filter((d) => !d.get('deleted')).map((d) => toBrand(d.id, d.data())).sort((a, b) => a.name.localeCompare(b.name)));
        setLoading(false);
      });
    }
    // Direct brands plus, for groups, every brand below them (group members see the whole group).
    const found = new Map<string, Brand>();
    const unsubs = new Map<string, () => void>();
    const publish = () => setBrands([...found.values()].sort((a, b) => a.name.localeCompare(b.name)));
    const watch = (id: string) => {
      if (unsubs.has(id)) return;
      unsubs.set(id, onSnapshot(doc(db, 'brands', id), (snap) => {
        if (snap.exists() && !snap.get('deleted')) {
          const data = snap.data();
          found.set(id, toBrand(id, data));
          if (data.kind === 'group') ((data.descendants as string[]) ?? []).forEach(watch);
        } else {
          found.delete(id);
        }
        publish();
        setLoading(false);
      }, () => setLoading(false)));
    };
    const ids = brandIds ? brandIds.split(',') : [];
    if (!ids.length) setLoading(false);
    ids.forEach(watch);
    return () => unsubs.forEach((u) => u());
  }, [profile, isAdmin, brandIds]);

  const current = useMemo(() => {
    const visible = isAdmin ? brands : brands;
    return visible.find((b) => b.id === selected)
      ?? visible.find((b) => b.status === 'active' && b.id !== 'braindy')
      ?? visible[0] ?? null;
  }, [brands, selected, isAdmin]);

  const select = (id: string) => {
    setSelected(id);
    try { localStorage.setItem(STORAGE_KEY, id); } catch { /* storage unavailable */ }
  };

  return <BrandContext.Provider value={{ brands, current, select, loading }}>{children}</BrandContext.Provider>;
}

/** Same as useBrands, but null outside the app shell (the sign-in page shows the studio without brands). */
export function useBrandsMaybe(): BrandState | null {
  return useContext(BrandContext);
}

export function useBrands(): BrandState {
  const ctx = useContext(BrandContext);
  if (!ctx) throw new Error('useBrands must be used inside BrandProvider');
  return ctx;
}

/** Orders brands as a tree: each group followed by its children (indented by depth). */
export function asTree(brands: Brand[]): Array<{ brand: Brand; depth: number }> {
  const byParent = new Map<string | null, Brand[]>();
  const ids = new Set(brands.map((b) => b.id));
  for (const b of brands) {
    const parent = b.groupId && ids.has(b.groupId) ? b.groupId : null;
    byParent.set(parent, [...(byParent.get(parent) ?? []), b]);
  }
  const out: Array<{ brand: Brand; depth: number }> = [];
  const visit = (parent: string | null, depth: number) => {
    for (const b of byParent.get(parent) ?? []) {
      out.push({ brand: b, depth });
      visit(b.id, depth + 1);
    }
  };
  visit(null, 0);
  return out;
}
