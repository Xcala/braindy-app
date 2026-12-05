import { Link } from 'react-router';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { fmt, useCredits } from './useCredits';
import './credits.css';

/** The balance in the top bar, like Higgsfield's: only for brands with carta blanca credits; it opens them in Mi plan. */
export function CreditsPill() {
  const { current } = useBrands();
  const { t, lang } = useI18n();
  const { credits } = useCredits(current?.id);
  if (!current || !credits) return null;
  const low = credits.left < credits.costs.design;
  const short = credits.left >= 10_000 ? `${fmt(Math.floor(credits.left / 100) / 10, lang)}k` : fmt(credits.left, lang);
  return (
    <Link to="/plan#credits" className={`cr-pill${low ? ' is-low' : ''}`} title={t('cr.left', { n: fmt(credits.left, lang) })} aria-label={t('cr.left', { n: fmt(credits.left, lang) })}>
      <Spark /><b>{short}</b>
    </Link>
  );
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
