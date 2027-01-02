import { HolidayHello } from '../../season/HolidayHello';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { collectionGroup, getDocs, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useBrands } from '../../brands/BrandProvider';
import { BrandMark } from '../../brands/BrandMark';
import { useI18n } from '../../i18n/I18nProvider';
import { useOpenWork, type WorkItem } from '../../team/useWork';
import { GranolaInbox } from '../../team/GranolaInbox';
import { AiAlert } from '../../costs/AiAlert';
import { ProjectsCard } from '../../intake/ProjectsCard';
import { SharedQueue } from './SharedQueue';
import { ReleaseCard, ReleaseLine, useRelease } from './ReleaseCard';
import { BrandGroups, Capped, TodayRow, daysSince } from './TodayParts';
import { dayLabel, daysFrom } from '../../lib/dates';
import '../../wrap/wrap.css';

type Pay = { brandId: string; kind: 'transfer' | 'past_due' };
type Key = 'late' | 'toReview' | 'dueSoon' | 'waitingClient' | 'billing';

/**
 * Admin · Today: what needs NickMark across every brand, most urgent first (audit HY1–HY4, 30 nov).
 * A count strip on top that jumps to each group; groups with nothing fold into one green line; long lists group by brand.
 */
export function AdminToday() {
  const { t, lang } = useI18n();
  const { brands } = useBrands();
  const { items, loading } = useOpenWork();
  const release = useRelease();
  const [pays, setPays] = useState<Pay[]>([]);
  useEffect(() => {
    Promise.all([
      getDocs(query(collectionGroup(db, 'transfers'), where('status', '==', 'review'))),
      getDocs(collectionGroup(db, 'billing')),
    ]).then(([tr, bi]) => setPays([
      ...tr.docs.map((d) => ({ brandId: d.ref.parent.parent!.id, kind: 'transfer' as const })),
      ...bi.docs.filter((d) => d.id === 'plan' && d.get('status') === 'past_due').map((d) => ({ brandId: d.ref.parent.parent!.id, kind: 'past_due' as const })),
    ])).catch(() => setPays([]));
  }, []);
  const byId = useMemo(() => new Map(brands.map((b) => [b.id, b])), [brands]);

  const prod = items.filter((i) => i.status === 'in_production');
  const byDue = (a: WorkItem, b: WorkItem) => String(a.dueDate).localeCompare(String(b.dueDate));
  const late = prod.filter((i) => i.dueDate && (daysFrom(i.dueDate) ?? 0) < 0).sort(byDue);
  const soon = prod.filter((i) => i.dueDate && (daysFrom(i.dueDate) ?? 99) >= 0 && (daysFrom(i.dueDate) ?? 99) <= 3).sort(byDue);
  const review = items.filter((i) => i.stage === 'plan' || (i.approvalLevel === 'nicolas' && i.stage === 'work' && (i.versionCount ?? 0) > 0));
  const waiting = items.filter((i) => i.status === 'to_approve' && daysSince(i.updatedAt?.toMillis()) >= 3);
  const lateNote = (i: WorkItem) => {
    const n = -(daysFrom(i.dueDate) ?? 0);
    return `${dayLabel(i.dueDate, lang)} · ${n === 1 ? t('today.dayLate1') : t('today.daysLate', { n })}`;
  };
  const more = (n: number) => t('today.seeAll', { n });

  // Light cards (UX #11): colour only on the late count and the short late note, never on whole blocks.
  const blocks: Array<{ key: Key; n: number; body: React.ReactNode; danger?: boolean }> = [
    { key: 'late', n: late.length, danger: true, body: <Capped more={more} rows={late.map((i) => <TodayRow key={`${i.brandId}/${i.id}`} i={i} note={lateNote(i)} danger />)} /> },
    { key: 'toReview', n: review.length, body: <BrandGroups items={review} kind="review" /> },
    { key: 'dueSoon', n: soon.length, body: <Capped more={more} rows={soon.map((i) => <TodayRow key={`${i.brandId}/${i.id}`} i={i} note={t('home.dueDay', { day: dayLabel(i.dueDate, lang) })} />)} /> },
    { key: 'waitingClient', n: waiting.length, body: <BrandGroups items={waiting} kind="waiting" /> },
    { key: 'billing', n: pays.length, body: <Capped more={more} rows={pays.map((p) => (
      <Link key={`${p.brandId}-${p.kind}`} to="/admin/billing" className="trow today-row" style={{ textDecoration: 'none', color: 'var(--ink)' }}>
        {byId.get(p.brandId) ? <BrandMark brand={byId.get(p.brandId)!} /> : <span />}
        <span className="col g4" style={{ minWidth: 0 }}><span className="w7 truncate">{byId.get(p.brandId)?.name ?? p.brandId}</span>
          <span className="t-xs t-mute">{p.kind === 'transfer' ? t('bill.a.toConfirm') : t('bill.a.overdue')}</span></span>
      </Link>
    ))} /> },
  ];
  const full = blocks.filter((b) => b.n > 0);
  const empty = blocks.filter((b) => b.n === 0);

  return (
    <div className="col g24">
      <div className="col g8">
        <HolidayHello />
        <p className="label">{new Date().toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="h1"><span className="w9">{t('today.title')}</span></h1>
        {!loading && full.length > 0 && (
          <nav className="row g8 wrap" aria-label={t('today.title')}>
            {full.map((b) => (
              <a key={b.key} href={`#today-${b.key}`} className="chip chip-plain today-count" style={b.danger ? { background: 'var(--danger-bg)', color: 'var(--danger)' } : undefined}>
                {t(`today.n.${b.key}`, { n: b.n })}
              </a>
            ))}
          </nav>
        )}
      </div>
      <AiAlert />
      <SharedQueue />
      <ProjectsCard />
      {new Date() < new Date(2027, 0, 1) && (
        <Link to="/admin/wrap" className="card row between g16 wr-offer" style={{ textDecoration: 'none' }}>
          <span className="col"><span className="w7">{t('wra.title')}</span><span className="t-sm t-mute">{t('wra.lede')}</span></span>
          <span className="btn btn-primary btn-sm">{t('wra.see')}</span>
        </Link>
      )}
      {release.needsYou && <ReleaseCard r={release} />}
      {loading ? <div className="skel" style={{ height: '15rem' }} /> : (
        <>
          {full.length > 0 && (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
              {full.map((b) => (
                <section key={b.key} id={`today-${b.key}`} className="card col g8" aria-label={t(`today.${b.key}`)} style={{ scrollMarginTop: '5rem' }}>
                  <div className="row between"><h2 className="h3">{t(`today.${b.key}`)}</h2>
                    <span className="chip chip-plain" style={b.danger ? { background: 'var(--danger-bg)', color: 'var(--danger)' } : { background: 'var(--col)', color: 'var(--ink)' }}>{b.n}</span></div>
                  {b.body}
                </section>
              ))}
            </div>
          )}
          {empty.length > 0 && (
            <p className="t-sm" style={{ margin: 0, color: 'var(--success)' }}>
              <b>✓ {t('today.allClear')}:</b> {empty.map((b) => t(`today.zero.${b.key}`)).join(' · ')}
            </p>
          )}
        </>
      )}
      <GranolaInbox />
      {!release.needsYou && <ReleaseLine r={release} />}
    </div>
  );
}
