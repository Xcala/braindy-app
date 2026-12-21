// What the brand already has (Nicolas 2026-12-06): «si ya tienen logo, sitio web, manual… no de primeras, ofrécele lo que
// le hace falta». Read from what the app already knows: the brand's logo, Mi marca (colors + type), its sites and apps in
// Mis apps, and pieces of the catalog it already approved. Owned items are not hidden: the catalog folds them below.
import { useMemo } from 'react';
import { useBrands } from '../brands/BrandProvider';
import { useBrandDoc } from '../brands/useBrandDoc';
import { useBrandLinks } from '../links/useBrandLinks';
import type { BrandRequest } from '../requests/types';

const LOGO = ['logo', 'logo-route', 'logo-proposal', 'logo-adjust'];
const SITE = ['landing', 'site-5', 'site-10'];
const APP = ['pwa-start', 'pwa-full'];

/** The ids of catalog items this brand already has. */
export function useOwned(brandId: string, list: BrandRequest[]): Set<string> {
  const { brands } = useBrands();
  const brand = brands.find((b) => b.id === brandId);
  const identity = useBrandDoc(brandId, 'context/identity').data;
  const { links } = useBrandLinks(brandId, 'apps');
  return useMemo(() => {
    const own = new Set<string>();
    const done = list.filter((r) => r.status === 'approved' || r.status === 'published')
      .map((r) => (r as { catalogId?: string }).catalogId).filter(Boolean) as string[];
    done.forEach((id) => own.add(id));
    if (brand?.logoUrl || done.includes('logo')) LOGO.forEach((id) => own.add(id));
    const colors = Array.isArray(identity?.colors) ? identity.colors.length : 0;
    const fonts = Array.isArray(identity?.typography) ? identity.typography.length : 0;
    if (colors && fonts) { own.add('brand-kit'); own.add('style-guide'); }
    if (brand?.sources?.includes('brandbook')) own.add('brand-manual');
    if (links.some((l) => l.kind === 'web')) SITE.forEach((id) => own.add(id));
    if (links.some((l) => l.kind === 'app')) APP.forEach((id) => own.add(id));
    return own;
  }, [brand, identity, links, list]);
}
