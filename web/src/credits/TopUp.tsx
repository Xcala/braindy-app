import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { money } from '../billing/useBilling';
import { buyCredits, fmt, type Credits } from './useCredits';

/** «Top up» opens the refills on offer, from USD 5 (Nicolas 2026-12-05); each one goes straight to Stripe. */
export function TopUp({ brandId, c, small, onError }: { brandId: string; c: Credits; small?: boolean; onError?: () => void }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // The list closes with Escape or a tap outside, and the button never moves (12-05: it jumped right when opened).
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  const packs = c.packs?.length ? c.packs : [c.pack];
  const buy = (usd: number) => { setBusy(usd); buyCredits(brandId, usd).catch(() => { setBusy(null); onError?.(); }); };
  return (
    <div ref={box} className={`cr-topup${small ? ' is-small' : ''}`}>
      <button type="button" className="btn btn-primary btn-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t('cr.topUp')} {open ? '▴' : '▾'}
      </button>
      {open && (
        <ul className="cr-packs" aria-label={t('cr.packs')}>
          {packs.map((p) => (
            <li key={p.price}>
              <button type="button" onClick={() => buy(p.price)} disabled={busy !== null}>
                <span><b>{fmt(p.credits, lang)}</b> {t('cr.creditsWord')}</span>
                <span className="cr-pk-price">{busy === p.price ? '…' : money(p.price, p.currency, lang)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
