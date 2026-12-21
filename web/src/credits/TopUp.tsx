import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n/I18nProvider';
import { money } from '../billing/useBilling';
import { buyCredits, fmt, type Credits } from './useCredits';
import { track } from '../consent/track';

/** «Top up» opens the «Buy credits» window (12-05, like Magnific). */
export function TopUp({ brandId, c, small, onError }: { brandId: string; c: Credits; small?: boolean; onError?: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div className={`cr-topup${small ? ' is-small' : ''}`}>
      <button type="button" className="btn btn-primary btn-sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>{t('cr.topUp')}</button>
      {open && <TopUpDialog brandId={brandId} c={c} onClose={() => setOpen(false)} onError={onError} />}
    </div>
  );
}

/** One list of refills, how many of the chosen one, the total, and one button to Stripe. Nothing is charged before it. */
function TopUpDialog({ brandId, c, onClose, onError }: { brandId: string; c: Credits; onClose: () => void; onError?: () => void }) {
  const { t, lang } = useI18n();
  const packs = c.packs?.length ? c.packs : [c.pack];
  const first = packs.findIndex((p) => p.price === c.pack.price);
  const [pick, setPick] = useState(first >= 0 ? first : 0);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input:checked')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [onClose]);

  const p = packs[pick];
  const base = packs[0].price / packs[0].credits;
  const save = (x: (typeof packs)[number]) => Math.round((1 - x.price / x.credits / base) * 100);
  const fits = (n: number) => {
    const d = Math.floor(n / c.costs.design), v = Math.floor(n / c.costs.video), s = Math.floor(n / c.costs.site);
    if (v < 1) return d === 1 ? t('tu.fitsD1S', { s }) : t('tu.fitsDS', { d, s });
    return v === 1 ? t('tu.fitsDV1', { d }) : t('tu.fitsDV', { d, v });
  };
  const pay = () => { setBusy(true); track('begin_checkout', { currency: 'USD', value: p.price * qty, item_name: 'credits' }); buyCredits(brandId, p.price, qty).catch(() => { setBusy(false); onError?.(); onClose(); }); };
  const step = (d: number) => (e: React.MouseEvent) => { e.preventDefault(); setQty((q) => Math.min(10, Math.max(1, q + d))); };

  // Rendered on <body>: inside the dark credits card it inherited white text.
  return createPortal(
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className="modal tu w-full max-w-[34rem]" role="dialog" aria-modal="true" aria-labelledby="tu-h">
        <div className="row between g12">
          <h2 className="h2" id="tu-h" style={{ margin: 0 }}>{t('tu.title')}</h2>
          <button type="button" className="modal-x" onClick={onClose} aria-label={t('lb.close')}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <p className="tu-note"><span className="tu-ico" aria-hidden="true">↻</span><span><b>{t('tu.today0')}</b> {t('tu.note')}</span></p>
        <fieldset className="tu-list">
          <legend className="sr-only">{t('cr.packs')}</legend>
          {packs.map((x, i) => (
            <label key={x.price} className={`tu-opt${i === pick ? ' is-on' : ''}`}>
              <input type="radio" name="tu-pack" checked={i === pick} onChange={() => { setPick(i); setQty(1); }} />
              <span className="col g4" style={{ minWidth: 0, flex: 1 }}>
                <span><b className="tu-n">{fmt(x.credits, lang)}</b> {t('cr.creditsWord')}</span>
                <span className="t-sm t-mute">{t('tu.perPack', { price: money(x.price, x.currency, lang) })}{save(x) > 0 && <> · <b className="tu-save">{t('tu.save', { p: save(x) })}</b></>}</span>
                <span className="t-xs t-mute">{fits(x.credits)}</span>
              </span>
              {i === pick && (
                <span className="tu-step" role="group" aria-label={t('tu.qty')}>
                  <button type="button" onClick={step(-1)} disabled={qty <= 1} aria-label={t('tu.less')}>−</button>
                  <span aria-live="polite">{qty}</span>
                  <button type="button" onClick={step(1)} disabled={qty >= 10} aria-label={t('tu.more')}>+</button>
                </span>
              )}
            </label>
          ))}
        </fieldset>
        <div className="tu-sum">
          <div className="row between t-sm"><span>{qty > 1 ? `${qty} × ` : ''}{fmt(p.credits, lang)} {t('cr.creditsWord')}</span><span>{money(p.price * qty, p.currency, lang)}</span></div>
          <div className="row between tu-total"><b>{t('tu.today')}</b><b>{money(p.price * qty, p.currency, lang)}</b></div>
        </div>
        <p className="t-xs t-mute" style={{ margin: 0 }}>{t('tu.card')}</p>
        <button type="button" className="btn btn-primary tu-pay" disabled={busy} onClick={pay}>{busy ? t('tu.opening') : t('tu.pay')}</button>
      </div>
    </div>,
    document.body,
  );
}
