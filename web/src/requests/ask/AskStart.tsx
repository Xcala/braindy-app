import { useMemo, useState } from 'react';
import { useI18n } from '../../i18n/I18nProvider';
import { Icon } from '../../components/Icon';
import { dateLabel } from '../../lib/dates';
import { useSocialPosts } from '../../calendar/useSocialPosts';
import { INTENTS, ideasFor, intentForCategory, type Answers } from './intents';
import type { BrandRequest } from '../types';
import { BrainKnows } from '../../brain/BrainLearned';
import { fmt, useCredits, type Credits } from '../../credits/useCredits';
import { CatalogView } from '../../catalog/CatalogView';

export type Seed = { intent: string; answers: Answers; text: string; category?: string; sub?: string; formatType?: string; links?: string[];
  /** Picked from the catalog: its id (the server prices it) and the price shown while writing. */
  catalogId?: string; catalogCredits?: number };

/**
 * First step of "New request": no blank box. Five intents to tap, up to three ideas made from the brand's own
 * calendar and season, and the last delivered pieces to ask for again. "Write it directly" skips all of it.
 */
export function AskStart({ brandId, list, onPick }: { brandId: string; list: BrandRequest[]; onPick: (s: Seed) => void }) {
  const { t, lang } = useI18n();
  const [from, to, now] = useMemo(() => { const n = new Date(); return [new Date(+n - 60 * 864e5), new Date(+n + 14 * 864e5), n]; }, []);
  const { posts } = useSocialPosts(brandId, from, to);
  const { credits } = useCredits(brandId);
  const [showCat, setShowCat] = useState(false);
  const ideas = ideasFor({ now, lang, postedRecently: posts.filter((p) => p.date < now).length, scheduledSoon: posts.filter((p) => p.date >= now).length });
  const delivered = list.filter((r) => (r.status === 'approved' || r.status === 'published') && !r.archived)
    .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0))
    .filter((r, i, all) => all.findIndex((x) => x.title === r.title) === i).slice(0, 3);
  const repeat = (r: BrandRequest) => onPick({
    intent: intentForCategory(r.category), answers: {}, category: r.category, sub: r.subcategory, formatType: r.formatType,
    text: t('as.repeatText', { title: r.title }), links: [`${window.location.origin}/requests/${r.id}`],
  });

  // What each intent costs on carta blanca credits (Plan UX CR1): shown while choosing, not only when sending.
  const costLabel = (id: string, c: Credits) => {
    const n = (v: number) => fmt(v, lang);
    if (id === 'social') return `${n(c.costs.design)} · ${t('cr.reelCost', { n: n(c.costs.video) })}`;
    if (id === 'piece') return n(c.costs.design);
    if (id === 'web') return t('cr.webCost', { n: n(c.costs.site) });
    if (id === 'campaign') return t('cr.perPiece', { n: n(c.costs.design) });
    return '';
  };

  if (showCat) return (
    <CatalogView credits={credits} onBack={() => setShowCat(false)}
      onPick={(it) => onPick({ intent: '', answers: {}, text: '', category: it.category, formatType: it.name[lang], catalogId: it.id, catalogCredits: it.credits })} />
  );

  return (
    <div className="col g24">
      <BrainKnows brandId={brandId} />
      <div className="col g12" data-tour="ask-what">
        <div className="row between g8" style={{ alignItems: 'center' }}>
          <p className="label" style={{ margin: 0 }}>{t('as.intentsLabel')}</p>
          {credits && <span className="chip chip-plain">✦ {t('cr.avail2', { n: fmt(credits.left, lang) })}</span>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {INTENTS.map((i) => (
            <button key={i.id} type="button" className="ask-intent" onClick={() => onPick({ intent: i.id, answers: {}, text: '' })}>
              <span className="ask-intent-ico"><Icon name={i.icon} /></span>
              <span className="col min-w-0 grow"><span className="w7">{i.label[lang]}</span><span className="t-xs t-mute">{i.sub[lang]}</span></span>
              {credits && costLabel(i.id, credits) && <span className="t-xs t-mute" style={{ whiteSpace: 'nowrap', alignSelf: 'flex-start' }}>✦ {costLabel(i.id, credits)}</span>}
            </button>
          ))}
        </div>
        <button type="button" className="ask-idea" onClick={() => setShowCat(true)}>
          <Icon name="grid" size={16} />
          <span className="col grow min-w-0"><span className="t-sm w7">{t('cat.open')}</span><span className="t-xs t-mute">{t('cat.openSub')}</span></span>
          <Icon name="chevronRight" size={16} />
        </button>
      </div>

      <div className="col g12">
        <p className="label" style={{ margin: 0 }}>{t('as.ideasLabel')}</p>
        {ideas.map((d) => (
          <button key={d.id} type="button" className="ask-idea" onClick={() => onPick({ intent: d.intent, answers: d.answers, text: d.text[lang] })}>
            <Icon name="spark" size={16} />
            <span className="col grow min-w-0"><span className="t-sm w7">{d.title[lang]}</span><span className="t-xs t-mute">{d.sub[lang]}</span></span>
            <Icon name="chevronRight" size={16} />
          </button>
        ))}
      </div>

      {delivered.length > 0 && (
        <div className="col g8">
          <p className="label" style={{ margin: 0 }}>{t('as.repeatLabel')}</p>
          {delivered.map((r) => (
            <button key={r.id} type="button" className="ask-idea" onClick={() => repeat(r)}>
              <Icon name="repeat" size={16} />
              <span className="col grow min-w-0"><span className="t-sm w7 truncate">{r.title}</span><span className="t-xs t-mute">{t('rr.deliveredOn', { day: dateLabel((r.approvedAt ?? r.updatedAt)?.toDate(), lang) })}</span></span>
              <span className="t-xs w7" style={{ color: 'var(--azul)' }}>{t('as.repeat')}</span>
            </button>
          ))}
        </div>
      )}

      <button type="button" className="btn btn-ghost btn-sm self-start" onClick={() => onPick({ intent: '', answers: {}, text: '' })}>{t('as.direct')}</button>
    </div>
  );
}
