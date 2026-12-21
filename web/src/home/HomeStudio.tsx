import { useMemo } from 'react';
import { useBrands } from '../brands/BrandProvider';
import { Scene } from '../studio/Scene';
import { BRAINS, buildSeats } from '../studio/useStudio';
import { useI18n } from '../i18n/I18nProvider';
import type { WorkItem } from '../team/useWork';
import type { ScopedRequest } from '../requests/useBrandsRequests';

/** The studio on top of Home, with a title: the team working, live, only on this brand's open requests (read-only for clients).
 *  Kept short (2026-11-30): on phones it fits the width instead of scrolling, so what needs the client shows on the first screen;
 *  «Just launched» lives further down Home. */
export function HomeStudio({ requests }: { requests: ScopedRequest[] }) {
  const { current } = useBrands();
  const { t } = useI18n();
  const items = useMemo(() => requests.filter((r) => r.status === 'in_production' || r.status === 'to_approve') as WorkItem[], [requests]);
  // A Brain also works on a request it does not lead, when its step there is «doing» (IN2: the studio and «In production»
  // must say the same thing).
  const seats = useMemo(() => {
    const out = buildSeats(items, [], []);
    for (const b of BRAINS) {
      if (out[b].state !== 'free') continue;
      const r = items.find((i) => i.status === 'in_production' && i.work?.steps?.some((st) => st.brain === b && st.state === 'doing'));
      if (r) out[b] = { ...out[b], state: 'working', now: { title: r.title, brandId: r.brandId } };
    }
    return out;
  }, [items]);
  return (
    <section className="home-studio col g8" aria-labelledby="h-studio">
      <h2 className="h3" id="h-studio">{t('home.studioTitle')}</h2>
      <Scene seats={seats} items={items} toSignCount={0} brandView city={current?.city} brandName={current?.name} />
    </section>
  );
}
