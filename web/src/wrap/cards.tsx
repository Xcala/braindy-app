import { useEffect, useState, type ReactNode } from 'react';
import type { StringKey } from '../i18n/strings';
import type { Lang } from '../i18n/I18nProvider';
import { findCategory } from '../requests/taxonomy';
import { versionFileUrl } from '../requests/api';
import { brainName } from '../components/BrainStack';
import type { WrapData } from './useWrap';

/** The Brains' colors are the wrap's palette; ink on yellow and cyan, white on the rest. */
export const C = { researcher: '#F5B301', marketer: '#8B5CF6', creator: '#06B6D4', builder: '#2A7FFF', ink: '#0B1220', rose: '#FF5C8A', lime: '#B8F35A' };
const FG: Record<string, string> = { [C.researcher]: '#1B1300', [C.creator]: '#00262C' };
export interface Card { id: string; bg: string; fg: string; body: ReactNode }
type T = (k: StringKey, v?: Record<string, string | number>) => string;
type Ctx = { t: T; lang: Lang; note: string; logoUrl: string | null; onShare: () => void; onNext: () => void; onAgain: () => void; /** NickMark's own year: brands served. */ me?: { brands: number } };

const nf = (lang: Lang, n: number) => new Intl.NumberFormat(lang === 'es' ? 'es-CO' : 'en-US', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
const card = (id: string, bg: string, body: ReactNode): Card => ({ id, bg, fg: FG[bg] ?? '#FFFFFF', body });
const Shape = ({ kind, s }: { kind: 'ring' | 'dot' | 'dash'; s: React.CSSProperties }) => <span aria-hidden="true" className={`wr-shape is-${kind}`} style={s} />;

function PieceImage({ brandId, requestId, versionId, title }: { brandId: string; requestId: string; versionId: string; title: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let on = true; versionFileUrl(brandId, requestId, versionId, 0).then((u) => { if (on) setUrl(u); }).catch(() => {}); return () => { on = false; }; }, [brandId, requestId, versionId]);
  return <div className="wr-piece">{url && <img src={url} alt="" />}<span>{title}</span></div>;
}

export function buildCards(d: WrapData, x: Ctx): Card[] {
  const { t, lang } = x;
  const cards: Card[] = [];
  const sign = <span className="wr-sign">{t('wr.sign1')} <b>{lang === 'es' ? 'NicoMarca' : 'NickMark'}</b>.<br />{t('wr.sign2')}</span>;

  cards.push(card('cover', C.builder, <>
    <Shape kind="ring" s={{ width: 260, height: 260, right: -90, top: 60 }} />
    <Shape kind="dot" s={{ width: 90, height: 90, left: -20, bottom: 130, background: C.researcher }} />
    {x.logoUrl ? <img className="wr-logo" src={x.logoUrl} alt="" /> : <span className="wr-k">{d.brandName}</span>}
    <span className="wr-big">{x.me ? t('wr.meCover') : d.welcome ? t('wr.welcomeCover') : <>{t('wr.cover').split(' ')[0]}<br />{d.year}</>}</span>
    <span className="wr-t">{d.welcome ? t('wr.welcomeSub') : t('wr.coverSub')}</span>
    {sign}
  </>));

  if (x.me) cards.push(card('brands', C.rose, <>
    <span className="wr-k">{t('wr.meK')}</span>
    <span className="wr-huge">{x.me.brands}</span>
    <span className="wr-mid">{t('wr.meBrands')}</span>
  </>));

  const perWeek = d.requests / 48;
  if (!x.me) cards.push(card('asked', C.researcher, <>
    <Shape kind="dot" s={{ width: 220, height: 220, right: -70, bottom: -40, background: '#fff', opacity: 0.35 }} />
    <span className="wr-k">{t('wr.askedK')}</span>
    <span className="wr-huge">{d.requests}</span>
    <span className="wr-mid">{t(d.requests === 1 ? 'wr.thing' : 'wr.things')}</span>
    <span className="wr-t">{t(perWeek > 1.2 ? 'wr.pace.many' : perWeek >= 0.7 ? 'wr.pace.week' : d.requests > 12 ? 'wr.pace.month' : 'wr.pace.few')}</span>
  </>));

  const max = Math.max(...d.months);
  if (!d.welcome && max >= 2) {
    const top = d.months.indexOf(max);
    cards.push(card('month', C.marketer, <>
      <span className="wr-k">{t('wr.monthK')}</span>
      <span className="wr-mid">{t('wr.monthNames').split(',')[top]}.<br /><span className="wr-light">{t('wr.monthN', { n: max })}</span></span>
      <div className="wr-months" aria-hidden="true">{d.months.map((n, i) => <i key={i} className={i === top ? 'is-top' : ''} style={{ height: `${Math.max(6, (n / max) * 100)}%` }} />)}</div>
      <div className="wr-mlab" aria-hidden="true">{t('wr.months').split(',').map((m, i) => <span key={i}>{m}</span>)}</div>
    </>));
  }

  if (d.categories.length >= 2) cards.push(card('cats', C.creator, <>
    <Shape kind="dash" s={{ width: 180, height: 180, left: -60, top: 80 }} />
    <span className="wr-k">{t('wr.catK')}</span>
    <ol className="wr-rank">{d.categories.map((c, i) => <li key={c.id}><span>{i + 1}</span><span>{findCategory(c.id)?.label[lang] ?? c.id}</span><em>{c.n}</em></li>)}</ol>
    <span className="wr-t">{t('wr.catSub')}</span>
  </>));

  if (d.pieces && d.pieces.delivered >= 2) cards.push(card('pieces', C.ink, <>
    <Shape kind="dot" s={{ width: 140, height: 140, right: -30, top: 90, background: C.lime }} />
    <span className="wr-k">{t('wr.piecesK')}</span>
    <span className="wr-huge">{d.pieces.delivered}</span>
    {d.pieces.firstTry !== null ? <span className="wr-t">{t('wr.firstTry', { n: d.pieces.firstTry })}</span> : null}
    {d.pieces.firstTry !== null && d.pieces.firstTry < 10 ? <span className="wr-s">{t('wr.piecesSub')}</span> : null}
  </>));

  if (d.brain) cards.push(card('brain', C[d.brain.id], <>
    <span className="wr-k">{t('wr.brainK')}</span>
    <img className="wr-brain" src={`/brand/brains/${d.brain.id}.png`} alt="" />
    <span className="wr-mid">{brainName(d.brain.id)}</span>
    <span className="wr-t">{t('wr.brainSub', { n: d.brain.requests, what: t(`wr.what.${d.brain.id}` as StringKey) })}</span>
  </>));

  if (d.word) cards.push(card('word', C.rose, <>
    <Shape kind="ring" s={{ width: 300, height: 300, right: -140, bottom: -120 }} />
    <span className="wr-k">{t('wr.wordK')}</span>
    <span className="wr-mid">«{d.word.text}»</span>
    <span className="wr-t">{t('wr.wordSub', { n: d.word.n })}</span>
  </>));

  if (d.hour) {
    const h12 = `${d.hour.h % 12 || 12}:${String(d.hour.m).padStart(2, '0')}`;
    cards.push(card('hour', C.researcher, <>
      <span className="wr-k">{t('wr.hourK')}</span>
      <span className="wr-huge">{h12}</span>
      <span className="wr-mid wr-light">{d.hour.h < 12 ? (lang === 'es' ? 'a. m.' : 'a.m.') : (lang === 'es' ? 'p. m.' : 'p.m.')}</span>
      <span className="wr-t">{t('wr.hourSub', { day: t('wr.days').split(',')[d.hour.weekday] ?? '' })}</span>
    </>));
  }

  if (d.style) {
    const k = d.style.key;
    const sub = k === 'fast' && d.style.value < 1 ? t('wr.style.fastNow') : t(`wr.style.${k}Sub` as StringKey, { v: String(d.style.value).replace('.', lang === 'es' ? ',' : '.') });
    cards.push(card('style', C.builder, <>
      <Shape kind="dot" s={{ width: 120, height: 120, left: -30, top: 110, background: C.rose }} />
      <span className="wr-k">{t('wr.styleK')}</span>
      <span className="wr-mid">{t(`wr.style.${k}` as StringKey)}</span>
      <span className="wr-t">{sub}</span>
    </>));
  }

  if (d.results) {
    const main = d.results.reach ? d.results.reach : d.results.sessions;
    cards.push(card('results', C.marketer, <>
      <span className="wr-k">{t('wr.resultsK')}</span>
      <span className="wr-huge">{nf(lang, main)}</span>
      <span className="wr-t">{t(d.results.reach ? 'wr.reach' : 'wr.sessions')}</span>
      {d.results.reach && d.results.sessions ? <span className="wr-s">{t('wr.sessionsAlso', { n: nf(lang, d.results.sessions) })}</span> : null}
    </>));
  }

  if (d.piece) cards.push(card('piece', C.ink, <>
    <span className="wr-k">{t('wr.pieceK')}</span>
    <PieceImage brandId={d.brandId} requestId={d.piece.requestId} versionId={d.piece.versionId} title={d.piece.title} />
    <span className="wr-t">{t('wr.pieceSub', { c: d.piece.comments, v: d.piece.versions })}</span>
  </>));

  cards.push(card('end', C.builder, <>
    <Shape kind="ring" s={{ width: 240, height: 240, left: -90, top: 70 }} />
    <span className="wr-k">{t('wr.endK')}</span>
    {x.note ? <><span className="wr-t wr-quote">«{x.note}»</span><span className="wr-sign">— <b>{lang === 'es' ? 'NicoMarca' : 'NickMark'}</b></span></> : sign}
    <div className="wr-actions">
      <button type="button" className="wr-btn" onClick={x.onShare}>{t('wr.share')}</button>
      <button type="button" className="wr-btn is-ghost" onClick={x.onNext}>{t('wr.next2027')}</button>
      <button type="button" className="wr-btn is-link" onClick={x.onAgain}>{t('wr.again')}</button>
    </div>
  </>));
  return cards;
}
