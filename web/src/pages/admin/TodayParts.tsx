import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useBrands } from '../../brands/BrandProvider';
import { BrandMark } from '../../brands/BrandMark';
import { useI18n } from '../../i18n/I18nProvider';
import type { WorkItem } from '../../team/useWork';

export const daysSince = (ms?: number) => (ms ? Math.floor((Date.now() - ms) / 864e5) : 0);
const ink = { textDecoration: 'none', color: 'var(--ink)' } as const;

/** HY3: the title gets the whole width (up to two lines); brand and note share the second line. */
export function TodayRow({ i, note, danger }: { i: WorkItem; note: string; danger?: boolean }) {
  const { brands, select } = useBrands();
  const b = brands.find((x) => x.id === i.brandId);
  return (
    <Link to={`/requests/${i.id}`} onClick={() => select(i.brandId)} className="trow today-row" style={ink}>
      {b ? <BrandMark brand={b} /> : <span />}
      <span className="col g4" style={{ minWidth: 0 }}>
        <span className="w7 today-title">{i.title}</span>
        <span className="row t-xs t-mute" style={{ gap: '0.25rem', minWidth: 0 }}>
          <span className="truncate" style={{ minWidth: '3rem' }}>{b?.name ?? i.brandId}</span>·
          <span className="whitespace-nowrap" style={danger ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>{note}</span>
        </span>
      </span>
    </Link>
  );
}

/** Shows the first `max` rows and a «See all N» that opens the rest in place. */
export function Capped({ rows, max = 5, more }: { rows: ReactNode[]; max?: number; more: (n: number) => string }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  return (
    <div className="col">
      {all ? rows : rows.slice(0, max)}
      {rows.length > max && (
        <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', marginTop: '0.25rem' }} onClick={() => setAll(!all)}>
          {all ? t('today.seeLess') : more(rows.length)}
        </button>
      )}
    </div>
  );
}

/**
 * HY2: one row per brand instead of one per request. Oldest first; tapping a brand opens its Requests already filtered
 * (or the request itself when there is only one).
 */
export function BrandGroups({ items, kind }: { items: WorkItem[]; kind: 'review' | 'waiting' }) {
  const { t } = useI18n();
  const { brands, select } = useBrands();
  const groups = [...items.reduce((m, i) => m.set(i.brandId, [...(m.get(i.brandId) ?? []), i]), new Map<string, WorkItem[]>())]
    .map(([brandId, list]) => ({ brandId, list, b: brands.find((x) => x.id === brandId), oldest: Math.max(...list.map((i) => daysSince(i.updatedAt?.toMillis()))) }))
    .sort((a, b) => b.oldest - a.oldest || b.list.length - a.list.length);

  const line = (list: WorkItem[], oldest: number) => {
    if (kind === 'waiting') return [list.length === 1 ? t('today.req1') : t('today.reqs', { n: list.length }), t('today.ago', { n: oldest })].join(' · ');
    const plans = list.filter((i) => i.stage === 'plan').length;
    const revs = list.length - plans;
    return [
      plans ? (plans === 1 ? t('today.plan1') : t('today.plans', { n: plans })) : '',
      revs ? (revs === 1 ? t('today.review1') : t('today.reviews', { n: revs })) : '',
      oldest >= 2 ? t('today.oldest', { n: oldest }) : '',
    ].filter(Boolean).join(' · ');
  };
  const to = (list: WorkItem[]) => (list.length === 1 ? `/requests/${list[0].id}` : kind === 'waiting' ? '/requests?tab=to_approve&sort=old' : '/requests?tab=active');

  const rows = groups.map(({ brandId, list, b, oldest }) => (
    <Link key={brandId} to={to(list)} onClick={() => select(brandId)} className="trow today-row" style={ink}>
      {b ? <BrandMark brand={b} /> : <span />}
      <span className="col g4" style={{ minWidth: 0 }}>
        <span className="w7 truncate">{b?.name ?? brandId}</span>
        <span className="t-xs t-mute">{line(list, oldest)}</span>
      </span>
      <span aria-hidden="true" className="t-mute today-chev">›</span>
    </Link>
  ));
  return <Capped rows={rows} max={4} more={(n) => t('today.seeBrands', { n })} />;
}
