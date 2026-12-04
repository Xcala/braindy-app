import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useBrands } from '../brands/BrandProvider';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useToast } from '../components/Toaster';
import { api } from '../lib/api';
import { buildCards } from './cards';
import { shareImage, shareOrSave } from './share';
import { summarize } from './summary';
import { SummaryCard } from './SummaryCard';
import { findCategory } from '../requests/taxonomy';
import { useWrap, type Wrap, type WrapData } from './useWrap';
import './wrap.css';

const DUR = 6000;

/**
 * Braindy Wrap 2026 (2026-12-03): the brand's year as full-screen story cards. Tap right / left (or the arrows), hold to
 * pause, Esc to close. Opened only when the person asks (Home card or «?» Guía), never on arrival.
 * ?brand=<id> lets NickMark preview any brand; ?me=1 is his own year.
 */
export function WrapPage() {
  const [q] = useSearchParams();
  const { current, brands } = useBrands();
  const { profile } = useAuth();
  const admin = profile?.role === 'admin';
  const brandId = (admin && q.get('brand')) || current?.id;
  const me = admin && q.get('me') === '1';
  const brandState = useWrap(me ? null : brandId);
  // «El de todos»: NickMark's year adds the global figures, pieces and note kept on brand «braindy» (scripts/wrap/braindy.ts).
  const all = useWrap(me ? 'braindy' : null);
  const extra = all.state === 'ok' ? all.wrap : null;
  const [mine, setMine] = useState<Wrap | null>(null);
  useEffect(() => {
    if (!me) return;
    api<{ brands: number; requests: number; delivered: number; months: number[]; categories: WrapData['categories']; brain: WrapData['brain'] }>('/v1/admin/wrap/me')
      .then((m) => setMine({ note: '', released: true, data: { year: 2026, brandId: '', brandName: 'NicoMarca', welcome: false, requests: m.requests, months: m.months, categories: m.categories,
        pieces: { delivered: m.delivered, firstTry: null }, brain: m.brain, word: null, hour: null, style: null, results: null, piece: null, brands: m.brands } as WrapData & { brands: number } }))
      .catch(() => setMine(null));
  }, [me]);
  const wrap = me ? (mine && { ...mine, note: extra?.note ?? mine.note, volume: extra?.volume, wins: extra?.wins, hits: extra?.hits }) : brandState.state === 'ok' ? brandState.wrap : null;
  const loading = me ? !mine : brandState.state === 'loading';
  // The wrap's own symbol (no text, sized to sit whole inside the circle) when NickMark set one; the brand's logo otherwise.
  const logoUrl = wrap?.logoUrl ?? brands.find((b) => b.id === brandId)?.logoUrl ?? null;

  const { t, lang } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const close = useCallback(() => navigate(admin && (q.get('brand') || me) && q.get('from') !== 'home' ? '/admin/wrap' : '/home'), [navigate, admin, q, me]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [p, setP] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const num = useCallback((n: number) => new Intl.NumberFormat(lang === 'es' ? 'es-CO' : 'en-US', { notation: n >= 10000 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n), [lang]);
  const summary = useMemo(() => (wrap ? summarize(wrap.data, { volume: wrap.volume, wins: wrap.wins, catLabel: (id) => findCategory(id)?.label[lang] ?? id, monthNames: t('wr.monthNames').split(',') }) : null), [wrap, lang, t]);
  const sumL = useMemo(() => ({ k: t('wr.sumK'), pieces: t('wr.sumPieces'), top: t('wr.sumTop'), nums: t('wr.sumNums'), asked: t('wr.sumAsked'), month: t('wr.sumMonth'), brain: t('wr.shareBrain'), word: t('wr.shareWord'), save: t('wr.sumSave'), next: t('wr.next2027'), again: t('wr.again'),
    sign: `${t('wr.sign1')} ${lang === 'es' ? 'NicoMarca' : 'NickMark'}` }), [t, lang]);
  const share = useCallback(async () => {
    if (!wrap || !summary) return;
    const blob = await shareImage(summary, sumL, me ? null : logoUrl, num);
    if (blob && (await shareOrSave(blob, `braindy-wrap-2026-${wrap.data.brandName.replace(/\W+/g, '-').toLowerCase()}.png`)) === 'saved') toast({ text: t('wr.shared'), ms: 3000 });
  }, [wrap, summary, sumL, me, logoUrl, num, toast, t]);

  const cards = useMemo(() => (wrap ? buildCards(wrap.data, { t, lang, note: wrap.note, logoUrl: me ? null : logoUrl, onShare: () => { void share(); }, onNext: () => navigate('/wishlist'), onAgain: () => setI(0),
    me: me ? { brands: (wrap.data as WrapData & { brands?: number }).brands ?? 0 } : undefined, volume: wrap.volume, wins: wrap.wins, hits: wrap.hits,
    summary: summary ? <SummaryCard s={summary} l={sumL} num={num} logoUrl={me ? null : logoUrl} onSave={() => { void share(); }} onNext={() => navigate('/wishlist')} onAgain={() => setI(0)} /> : undefined }) : []), [wrap, t, lang, logoUrl, share, navigate, me, summary, sumL, num]);
  const n = cards.length;
  const go = useCallback((d: number) => { setP(0); setI((x) => Math.max(0, Math.min(n - 1, x + d))); }, [n]);

  // Progress: the last card stays put (its buttons need time).
  useEffect(() => {
    if (!n || paused || i === n - 1) return;
    let raf = 0; const t0 = performance.now() - p * DUR;
    const tick = (now: number) => { const v = (now - t0) / DUR; if (v >= 1) { go(1); return; } setP(v); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, paused, n]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Escape') close(); else if (e.key === ' ') { e.preventDefault(); setPaused((v) => !v); } };
    window.addEventListener('keydown', k); box.current?.focus();
    return () => window.removeEventListener('keydown', k);
  }, [go, close]);

  const c = cards[i];
  return (
    <div className="wr-overlay" role="dialog" aria-modal="true" aria-label={t('wr.name')}>
      <div ref={box} tabIndex={-1} className="wr-story" style={{ color: c?.fg ?? '#fff' }}
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerCancel={() => setPaused(false)}>
        {c && <div key={`bg-${c.id}`} className="wr-bg" aria-hidden="true" style={{ background: c.bg }} />}
        <div className="wr-bars" aria-hidden="true">{cards.map((x, k) => <i key={x.id}><b style={{ width: k < i ? '100%' : k === i ? `${(i === n - 1 ? 1 : p) * 100}%` : 0 }} /></i>)}</div>
        <div className="wr-top">
          <span className="wr-tag wr-brandtag" aria-label={t('wr.name')}><i className="wr-blogo" aria-hidden="true" /><span aria-hidden="true">Wrap 2026</span></span>
          {wrap && !wrap.released && <span className="wr-tag is-soft">{t('wr.preview')}</span>}
          <span className="grow" />
          <button type="button" className="wr-ic" onClick={() => setPaused((v) => !v)} aria-label={paused ? t('wr.play') : t('wr.pause')}>{paused ? '▶' : '❚❚'}</button>
          <button type="button" className="wr-ic" onClick={close} aria-label={t('wr.close')}>✕</button>
        </div>
        {loading ? <p className="wr-wait">{t('wr.loading')}</p> : !c ? <p className="wr-wait">{t('wr.none')}</p> : (
          <div key={c.id} className="wr-card" aria-live="polite">{c.body}</div>
        )}
        {n > 0 && <>
          <button type="button" className="wr-tap is-l" onClick={() => go(-1)} aria-label={t('wr.prev')} disabled={i === 0} />
          {i < n - 1 && <button type="button" className="wr-tap is-r" onClick={() => go(1)} aria-label={t('wr.next')} />}
        </>}
      </div>
    </div>
  );
}
