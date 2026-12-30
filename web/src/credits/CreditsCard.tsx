import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { fmt, nearOut, setCredits, spentShare, useCredits, type Credits } from './useCredits';
import { Spark } from './CreditsPill';
import { TopUp } from './TopUp';
import { track } from '../consent/track';
import './credits.css';

const PLANS = ['inicio', 'pro', 'equipo'] as const;

/**
 * Carta blanca credits the way Higgsfield and Magnific show them (Nicolas 2026-12-04): the balance big, one bar for the
 * month, what each kind of request costs, this month's movements and «Top up». NickMark also changes the plan or gives
 * credits here. Shown on top of Mi plan for brands with a credit plan.
 */
export function CreditsCard({ brandId }: { brandId: string }) {
  const { t, lang } = useI18n();
  const { credits, admin, set } = useCredits(brandId);
  const [params] = useSearchParams();
  const [err, setErr] = useState('');
  const { hash } = useLocation();
  const box = useRef<HTMLElement>(null);
  // The top-bar pill links to /plan#credits: bring the card into view once it has loaded.
  useEffect(() => { if (hash === '#credits' && credits) box.current?.scrollIntoView({ block: 'start' }); }, [hash, credits]);
  // Back from Stripe: one purchase per return (the flag in the URL is removed only by navigation, so guard by session).
  useEffect(() => {
    if (params.get('credits') !== 'ok' || sessionStorage.getItem('braindy.paidSeen') === window.location.search) return;
    sessionStorage.setItem('braindy.paidSeen', window.location.search);
    track('purchase', { currency: 'USD', item_name: 'credits' });
  }, [params]);
  if (!credits) return admin && credits === null ? <AdminStart brandId={brandId} onSet={set} /> : null;
  const c = credits;
  const total = c.limit + c.extra;
  const pct = Math.round(spentShare(c) * 100);
  const date = new Date(`${c.resets}T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'long' });
  const low = c.left < c.costs.design;
  const month = c.planLeft ?? c.left;
  const until = c.bankUntil ? new Date(`${c.bankUntil}T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { month: 'short', year: 'numeric' }).replace(/\./g, '') : '';
  const red = nearOut(c);
  const paid = params.get('credits') === 'ok';


  // Compact (Nicolas 2026-12-04, Plan UX CR2): balance, bar, the three costs in one line and «Top up»; movements open
  // on demand. NickMark's controls sit apart, under the card (CR5).
  return (
    <div className="col g12">
      <section ref={box} id="credits" className={`cr${red ? ' is-low' : ''}`} aria-labelledby="cr-h">
        <div className="cr-top">
          <p id="cr-h" className="cr-label"><Spark /> {t('cr.title')}{c.plan && <span className="cr-plan">{t(`cr.plan.${c.plan}` as 'cr.plan.inicio')}</span>}</p>
          <p className="cr-num"><b>{fmt(month, lang)}</b> <span>{t('cr.of', { total: fmt(total, lang) })}</span></p>
        </div>
        <div className="cr-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={total - month} aria-label={t('cr.spent', { n: fmt(total - month, lang) })}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="cr-sub">
          {t('cr.spent', { n: fmt(total - month, lang) })} · {!low ? t('cr.resets', { date }) : c.left >= c.costs.site ? t('cr.lowSite', { date }) : t('cr.out', { date })}
          {c.extra > 0 && <> · {t('cr.extra', { n: fmt(c.extra, lang) })}</>}
          {(c.bank ?? 0) > 0 && <><br /><b className="cr-bank">↻ {t('tu.bank', { n: fmt(c.bank ?? 0, lang), date: until })}</b></>}
        </p>
        {paid && <p className="cr-ok" role="status">{t('cr.paid')}</p>}
        <p className="cr-note" aria-label={t('cr.costs')}>
          {t('cr.c.site')} <b>{fmt(c.costs.site, lang)}</b> · {t('cr.c.design')} <b>{fmt(c.costs.design, lang)}</b> · {t('cr.c.video')} <b>{fmt(c.costs.video, lang)}</b> · {t('cr.c.campaign')}
          <br />{t('cr.free')}
        </p>
        <div className="cr-foot">
          {c.moves.length > 0 ? (
            <details className="cr-moves">
              <summary>{t('cr.moves', { n: String(c.moves.length) })}</summary>
              <ul>{c.moves.map((m) => (
                <li key={m.id}><span className="cr-mt">{m.title || '—'}</span><span className="cr-md">{m.at ? new Date(m.at).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'short' }) : ''}</span><b>−{fmt(m.cost, lang)}</b></li>
              ))}</ul>
            </details>
          ) : <span />}
          <TopUp brandId={brandId} c={c} onError={() => setErr(t('cr.buyErr'))} />
        </div>
        {err && <p className="cr-err" role="alert">{err}</p>}
      </section>
      {admin && <AdminRow brandId={brandId} c={c} onSet={set} />}
    </div>
  );
}

function AdminRow({ brandId, c, onSet }: { brandId: string; c: Credits; onSet: (c: Credits | null) => void }) {
  const { t } = useI18n();
  const [gift, setGift] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(body: { plan?: string | null; refill?: number }) {
    setBusy(true);
    try { onSet(await setCredits(brandId, body)); setGift(''); } finally { setBusy(false); }
  }
  return (
    <div className="cr-admin cr-admin-own">
      <span className="label" style={{ width: '100%', margin: 0 }}>{t('cr.a.only')}</span>
      <label>{t('cr.a.plan')}
        <select value={c.plan ?? ''} disabled={busy} onChange={(e) => void run({ plan: e.target.value || null })}>
          {PLANS.map((p) => <option key={p} value={p}>{t(`cr.plan.${p}` as 'cr.plan.inicio')}</option>)}
          <option value="">{t('cr.a.none')}</option>
        </select>
      </label>
      <label>{t('cr.a.gift')}
        <span className="cr-gift">
          <input inputMode="numeric" value={gift} onChange={(e) => setGift(e.target.value.replace(/\D/g, ''))} placeholder="1000" />
          <button type="button" disabled={busy || !Number(gift)} onClick={() => void run({ refill: Number(gift) })}>{t('cr.a.give')}</button>
        </span>
      </label>
    </div>
  );
}

/** A brand without a credit plan: NickMark can give it one here. */
function AdminStart({ brandId, onSet }: { brandId: string; onSet: (c: Credits | null) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  return (
    <section className="cr is-empty">
      <p className="cr-label"><Spark /> {t('cr.title')}</p>
      <p className="cr-sub">{t('cr.a.noPlan')}</p>
      <div className="cr-admin">
        {PLANS.map((p) => <button key={p} type="button" disabled={busy} onClick={async () => { setBusy(true); try { onSet(await setCredits(brandId, { plan: p })); } finally { setBusy(false); } }}>{t(`cr.plan.${p}` as 'cr.plan.inicio')}</button>)}
      </div>
    </section>
  );
}
