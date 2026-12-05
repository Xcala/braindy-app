import { useState } from 'react';
import { Link } from 'react-router';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { buyCredits, fmt, useCredits } from './useCredits';
import { money } from '../billing/useBilling';
import './credits.css';

/** Under the name in the top bar (Plan UX CR4): «3.600 créditos», red when a design no longer fits; else `fallback`. */
export function CreditsSub({ fallback }: { fallback: React.ReactNode }) {
  const { current } = useBrands();
  const { t, lang } = useI18n();
  const { credits } = useCredits(current?.id);
  if (!current || !credits) return <>{fallback}</>;
  return <span className={`cr-sub-num${credits.left < credits.costs.design ? ' is-low' : ''}`}>✦ {t('cr.leftSub', { n: fmt(credits.left, lang) })}</span>;
}

/** The credits mark: a four-point spark in the four Brain colors. */
export function Spark({ small }: { small?: boolean }) {
  const s = small ? 12 : 16;
  return (
    <svg className="cr-spark" viewBox="0 0 24 24" width={s} height={s} aria-hidden="true">
      <defs><linearGradient id="crg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F5B301" /><stop offset=".35" stopColor="#8B5CF6" /><stop offset=".7" stopColor="#06B6D4" /><stop offset="1" stopColor="#2A7FFF" /></linearGradient></defs>
      <path fill="url(#crg)" d="M12 1.5c.6 5.6 4.9 9.9 10.5 10.5-5.6.6-9.9 4.9-10.5 10.5C11.4 16.9 7.1 12.6 1.5 12 7.1 11.4 11.4 7.1 12 1.5Z" />
    </svg>
  );
}

/** «Uses 200 credits» beside the button that files a request, for brands with credits. */
export function CostLine({ cost, left }: { cost: number; left: number }) {
  const { t, lang } = useI18n();
  return (
    <span className={`cr-cost${left < cost ? ' is-out' : ''}`}>
      <Spark small />{left < cost ? t('cr.costOut', { n: fmt(cost, lang) }) : t('cr.cost', { n: fmt(cost, lang) })}
    </span>
  );
}

/**
 * The balance as a ring around the account photo, the way Magnific and Higgsfield show it (Nicolas 2026-12-04): full
 * at the start of the month, it empties as requests spend credits; red when a design no longer fits. Brand space only.
 */
export function CreditsRing({ children }: { children: React.ReactNode }) {
  const { current } = useBrands();
  const { t, lang } = useI18n();
  const { credits } = useCredits(current?.id);
  if (!current || !credits) return <>{children}</>;
  const total = credits.limit + credits.extra;
  const share = total > 0 ? Math.max(0, Math.min(1, credits.left / total)) : 0;
  const low = credits.left < credits.costs.design;
  const r = 22, len = 2 * Math.PI * r;
  return (
    <span className={`cr-ring${low ? ' is-low' : ''}`} title={t('cr.left', { n: fmt(credits.left, lang) })}>
      {children}
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <defs><linearGradient id="crr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#F5B301" /><stop offset=".35" stopColor="#8B5CF6" /><stop offset=".7" stopColor="#06B6D4" /><stop offset="1" stopColor="#2A7FFF" /></linearGradient></defs>
        <circle cx="24" cy="24" r={r} className="cr-ring-track" />
        <circle cx="24" cy="24" r={r} className="cr-ring-fill" strokeDasharray={`${len * share} ${len}`} transform="rotate(-90 24 24)" />
      </svg>
      <span className="sr-only">{t('cr.left', { n: fmt(credits.left, lang) })}</span>
    </span>
  );
}

/** The credits block of the account menu, like Higgsfield and Magnific: what's left, a bar, spent / available, top up. */
export function CreditsMini() {
  const { current } = useBrands();
  const { t, lang } = useI18n();
  const { credits } = useCredits(current?.id);
  const [busy, setBusy] = useState(false);
  if (!current || !credits) return null;
  const total = credits.limit + credits.extra;
  const pct = total > 0 ? Math.round((credits.left / total) * 100) : 0;
  const buy = () => { setBusy(true); buyCredits(current.id).catch(() => setBusy(false)); };
  return (
    <div className={`cr-mini${credits.left < credits.costs.design ? ' is-low' : ''}`}>
      <Link to="/plan#credits" className="cr-mini-row">
        <Spark /><b>{t('cr.title')}</b>
        <span className="cr-mini-go">{t('cr.leftShort', { n: fmt(credits.left, lang) })} ›</span>
      </Link>
      <span className="cr-bar"><span style={{ width: `${pct}%` }} /></span>
      <span className="cr-mini-sub"><span>{t('cr.spent', { n: fmt(credits.used, lang) })}</span><span>{t('cr.avail', { n: fmt(total, lang) })}</span></span>
      {credits.left < credits.costs.design && <p className="cr-mini-low">{t('cr.outMenu', { date: new Date(`${credits.resets}T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'long' }) })}</p>}
      <span className="cr-mini-buy"><span>{t('cr.needMore')}</span><button type="button" className="btn btn-primary btn-sm" onClick={buy} disabled={busy}>{t('cr.buyShort', { price: money(credits.pack.price, credits.pack.currency, lang) })}</button></span>
    </div>
  );
}
