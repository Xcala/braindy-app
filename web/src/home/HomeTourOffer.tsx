import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import { tourVisto } from '../tour/engine.js';
import { requestTour } from '../tour/useTour';
import { guideClosed, hideOffer, offerHidden } from '../tour/guide';

/**
 * Home's tour is offered, not imposed (2026-12-01, Nicolas: «A»): a quiet card on top until the person sees the tour or
 * says «Not now». Either way the tour stays in «?» Guía.
 */
export function HomeTourOffer() {
  const { user, profile } = useAuth();
  const { t } = useI18n();
  const [gone, setGone] = useState(() => !user || offerHidden() || tourVisto(`home-${user.uid}`));
  if (gone || profile?.role === 'admin') return null;

  return (
    <section className="card row between g16 wrap" style={{ background: 'var(--hielo)', border: 0 }} aria-labelledby="h-tour-offer">
      <span className="col" style={{ minWidth: 0 }}>
        <span className="w7" id="h-tour-offer">{t('gd.offerTitle')}</span>
        <span className="t-sm t-mute">{t('gd.offerSub')}</span>
      </span>
      <span className="row g8">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { hideOffer(); setGone(true); guideClosed(); }}>{t('gd.offerLater')}</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => { setGone(true); requestTour(); }}>{t('gd.offerGo')}</button>
      </span>
    </section>
  );
}
