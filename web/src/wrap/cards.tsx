import { useEffect, useState, type ReactNode } from 'react';
import type { StringKey } from '../i18n/strings';
import type { Lang } from '../i18n/I18nProvider';
import { findCategory } from '../requests/taxonomy';
import { versionFileUrl } from '../requests/api';
import { brainName } from '../components/BrainStack';
import type { WrapData, WrapHit, WrapVolume, WrapWin } from './useWrap';
import { C, CatBars, Count, MESH, Meter, MonthBars, VolumeGrid, Wins, type Mood } from './parts';

export interface Card { id: string; bg: string; fg: string; body: ReactNode }
type T = (k: StringKey, v?: Record<string, string | number>) => string;
type Ctx = { t: T; lang: Lang; note: string; logoUrl: string | null; onShare: () => void; onNext: () => void; onAgain: () => void; /** NickMark's own year: brands served. */ me?: { brands: number }; volume?: WrapVolume | null; wins?: WrapWin[]; hits?: WrapHit[]; /** The year in one screen (Spotify-style), before the goodbye. */ summary?: ReactNode };

const nf = (lang: Lang, n: number) => new Intl.NumberFormat(lang === 'es' ? 'es-CO' : 'en-US', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
const card = (id: string, mood: Mood, body: ReactNode): Card => ({ id, bg: MESH[mood].bg, fg: MESH[mood].fg, body });
const BRAIN_MOOD: Record<string, Mood> = { researcher: 'gold', marketer: 'violet', creator: 'cyan', builder: 'blue' };
/** Soft glass shapes floating over the mesh. */
const Shape = ({ kind, s }: { kind: 'ring' | 'orb' | 'dash'; s: React.CSSProperties }) => <span aria-hidden="true" className={`wr-shape is-${kind}`} style={s} />;

function PieceImage({ brandId, requestId, versionId, title }: { brandId: string; requestId: string; versionId: string; title: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let on = true; versionFileUrl(brandId, requestId, versionId, 0).then((u) => { if (on) setUrl(u); }).catch(() => {}); return () => { on = false; }; }, [brandId, requestId, versionId]);
  return <div className="wr-piece">{url && <img src={url} alt="" />}<span>{title}</span></div>;
}

export function buildCards(d0: WrapData, x: Ctx): Card[] {
  const { t, lang } = x;
  // With NickMark's volume the year is told even when few requests went through the app (no «welcome» wrap).
  const d = x.volume?.total ? { ...d0, welcome: false } : d0;
  const cards: Card[] = [];
  const num = (n: number) => nf(lang, n);
  const sign = <span className="wr-sign">{t('wr.sign1')} <b>{lang === 'es' ? 'NicoMarca' : 'NickMark'}</b>.<br />{t('wr.sign2')}</span>;

  cards.push(card('cover', 'night', <>
    <Shape kind="ring" s={{ width: 260, height: 260, right: -90, top: 60 }} />
    <Shape kind="orb" s={{ width: 110, height: 110, left: -24, bottom: 120, background: C.researcher }} />
    {x.logoUrl ? <img className="wr-logo" src={x.logoUrl} alt="" /> : <span className="wr-k">{d.brandName}</span>}
    <span className="wr-big">{x.me ? t('wr.meCover') : d.welcome ? t('wr.welcomeCover') : <>{t('wr.cover').split(' ')[0]}<br /><span className="wr-grad">{d.year}</span></>}</span>
    <span className="wr-t">{d.welcome ? t('wr.welcomeSub') : t('wr.coverSub')}</span>
    {sign}
  </>));

  if (x.me) cards.push(card('brands', 'dusk', <>
    <span className="wr-k">{t('wr.meK')}</span>
    <span className="wr-huge"><Count to={x.me.brands} /></span>
    <span className="wr-mid">{t('wr.meBrands')}</span>
  </>));

  const perWeek = d.requests / 48;
  if (!x.me && d.requests > 0) cards.push(card('asked', 'gold', <>
    <Shape kind="orb" s={{ width: 220, height: 220, right: -70, bottom: -40, background: '#fff', opacity: 0.3 }} />
    <span className="wr-k">{t('wr.askedK')}</span>
    <span className="wr-huge"><Count to={d.requests} /></span>
    <span className="wr-mid">{t(d.requests === 1 ? 'wr.thing' : 'wr.things')}</span>
    <span className="wr-t">{t(perWeek > 1.2 ? 'wr.pace.many' : perWeek >= 0.7 ? 'wr.pace.week' : d.requests > 12 ? 'wr.pace.month' : 'wr.pace.few')}</span>
  </>));

  // The volume, as NickMark counted it (the app only knows part of the year).
  const v = x.volume;
  if (v && v.total > 0) {
    const [yy, mm] = v.since.split('-');
    const since = yy && mm ? t('wr.volSince', { month: t('wr.monthNames').split(',')[Number(mm) - 1]?.toLowerCase() ?? '', year: yy }) : '';
    cards.push(card('volume', 'night', <>
      <Shape kind="orb" s={{ width: 120, height: 120, right: -30, top: 70, background: C.marketer }} />
      <span className="wr-k">{t('wr.volK')}{since ? ` · ${since}` : ''}{v.who ? ` · ${v.who}` : ''}</span>
      <span className="wr-huge"><span className="wr-grad"><Count to={v.total} fmt={num} ms={2000} />+</span></span>
      <span className="wr-mid">{t('wr.volMid')}</span>
      <VolumeGrid rows={[
        { label: t('wr.vol.photos'), n: v.photos, color: C.researcher }, { label: t('wr.vol.social'), n: v.social, color: C.marketer },
        { label: t('wr.vol.designs'), n: v.designs, color: C.creator }, { label: t('wr.vol.videos'), n: v.videos, color: C.builder },
      ]} />
      {v.times > 1 ? <span className="wr-t">{t('wr.volTimes', { n: String(v.times).replace('.', lang === 'es' ? ',' : '.') })}</span> : null}
    </>));
  }

  const max = Math.max(...d.months);
  if (!d.welcome && max >= 2) {
    const top = d.months.indexOf(max);
    cards.push(card('month', 'violet', <>
      <span className="wr-k">{t('wr.monthK')}</span>
      <span className="wr-mid">{t('wr.monthNames').split(',')[top]}.<br /><span className="wr-light">{t('wr.monthN', { n: max })}</span></span>
      <MonthBars months={d.months} labels={t('wr.months').split(',')} top={top} />
    </>));
  }

  if (d.categories.length >= 2) cards.push(card('cats', 'cyan', <>
    <Shape kind="dash" s={{ width: 180, height: 180, right: -70, top: 70 }} />
    <span className="wr-k">{t('wr.catK')}</span>
    <CatBars rows={d.categories.map((c) => ({ label: findCategory(c.id)?.label[lang] ?? c.id, n: c.n }))} />
    <span className="wr-t">{t('wr.catSub')}</span>
  </>));

  if (d.pieces && d.pieces.delivered >= 2 && !(v && v.total > d.pieces.delivered)) cards.push(card('pieces', 'night', <>
    <Shape kind="orb" s={{ width: 150, height: 150, right: -36, top: 90, background: C.creator }} />
    <span className="wr-k">{t('wr.piecesK')}</span>
    <span className="wr-huge"><Count to={d.pieces.delivered} fmt={num} /></span>
    {d.pieces.firstTry !== null ? <><Meter n={d.pieces.firstTry} /><span className="wr-t">{t('wr.firstTry', { n: d.pieces.firstTry })}</span></> : null}
    {d.pieces.firstTry !== null && d.pieces.firstTry < 10 ? <span className="wr-s">{t('wr.piecesSub')}</span> : null}
  </>));

  if (d.brain) cards.push(card('brain', BRAIN_MOOD[d.brain.id] ?? 'blue', <>
    <span className="wr-k">{t('wr.brainK')}</span>
    <img className="wr-brain" src={`/brand/brains/${d.brain.id}.png`} alt="" />
    <span className="wr-mid">{brainName(d.brain.id)}</span>
    <span className="wr-t">{t('wr.brainSub', { n: d.brain.requests, what: t(`wr.what.${d.brain.id}` as StringKey) })}</span>
  </>));

  if (d.word) cards.push(card('word', 'dusk', <>
    <Shape kind="ring" s={{ width: 300, height: 300, right: -140, bottom: -120 }} />
    <span className="wr-k">{t('wr.wordK')}</span>
    <span className="wr-mid wr-word">«{d.word.text}»</span>
    <span className="wr-t">{t('wr.wordSub', { n: d.word.n })}</span>
  </>));

  if (d.hour) {
    const h12 = `${d.hour.h % 12 || 12}:${String(d.hour.m).padStart(2, '0')}`;
    cards.push(card('hour', 'gold', <>
      <span className="wr-k">{t('wr.hourK')}</span>
      <span className="wr-huge">{h12}</span>
      <span className="wr-mid wr-light">{d.hour.h < 12 ? (lang === 'es' ? 'a. m.' : 'a.m.') : (lang === 'es' ? 'p. m.' : 'p.m.')}</span>
      <span className="wr-t">{t('wr.hourSub', { day: t('wr.days').split(',')[d.hour.weekday] ?? '' })}</span>
    </>));
  }

  if (d.style) {
    const k = d.style.key;
    const sub = k === 'fast' && d.style.value < 1 ? t('wr.style.fastNow') : t(`wr.style.${k}Sub` as StringKey, { v: String(d.style.value).replace('.', lang === 'es' ? ',' : '.') });
    cards.push(card('style', 'blue', <>
      <Shape kind="orb" s={{ width: 130, height: 130, left: -34, top: 110, background: C.marketer }} />
      <span className="wr-k">{t('wr.styleK')}</span>
      <span className="wr-mid">{t(`wr.style.${k}` as StringKey)}</span>
      <span className="wr-t">{sub}</span>
    </>));
  }

  if (x.wins?.length) {
    const rows = [...x.wins];
    if (d.results?.reach && rows.length < 4) rows.push({ n: num(d.results.reach), label: t('wr.reach') });
    cards.push(card('results', 'violet', <>
      <span className="wr-k">{t('wr.resultsK')}</span>
      <Wins rows={rows} />
    </>));
  } else if (d.results) {
    const main = d.results.reach ? d.results.reach : d.results.sessions;
    cards.push(card('results', 'violet', <>
      <span className="wr-k">{t('wr.resultsK')}</span>
      <span className="wr-huge"><Count to={main} fmt={num} ms={1800} /></span>
      <span className="wr-t">{t(d.results.reach ? 'wr.reach' : 'wr.sessions')}</span>
      {d.results.reach && d.results.sessions ? <span className="wr-s">{t('wr.sessionsAlso', { n: num(d.results.sessions) })}</span> : null}
    </>));
  }

  // The milestones as pieces: a small picture of each (Nicolas, 2026-12-04: not only numbers).
  if (x.hits?.length) cards.push(card('hits', 'night', <>
    <span className="wr-k">{t('wr.hitsK')}</span>
    <ul className={`wr-hits n${Math.min(4, x.hits.length)}`}>
      {x.hits.slice(0, 4).map((h, i) => <li key={h.url} style={{ animationDelay: `${0.15 + i * 0.35}s` }}>
        <img src={h.url} alt="" loading="eager" />
        <span><i>{t(`wr.hit.${h.kind}` as StringKey)}</i>{h.title}</span>
      </li>)}
    </ul>
  </>));

  if (d.piece) cards.push(card('piece', 'night', <>
    <span className="wr-k">{t('wr.pieceK')}</span>
    <PieceImage brandId={d.brandId} requestId={d.piece.requestId} versionId={d.piece.versionId} title={d.piece.title} />
    <span className="wr-t">{t('wr.pieceSub', { c: d.piece.comments, v: d.piece.versions })}</span>
  </>));

  // The goodbye (NicoMarca's note); the summary of everything closes the story (Nicolas, 2026-12-03).
  cards.push(card('end', 'blue', <>
    <Shape kind="ring" s={{ width: 240, height: 240, left: -90, top: 70 }} />
    <span className="wr-k">{t('wr.endK')}</span>
    {x.note ? <><span className="wr-t wr-quote">«{x.note}»</span><span className="wr-sign">— <b>{lang === 'es' ? 'NicoMarca' : 'NickMark'}</b></span></> : sign}
    {!x.summary && <div className="wr-actions">
      <button type="button" className="wr-btn" onClick={x.onShare}>{t('wr.share')}</button>
      <button type="button" className="wr-btn is-ghost" onClick={x.onNext}>{t('wr.next2027')}</button>
      <button type="button" className="wr-btn is-link" onClick={x.onAgain}>{t('wr.again')}</button>
    </div>}
  </>));
  if (x.summary) cards.push(card('summary', 'night', x.summary));
  return cards;
}
