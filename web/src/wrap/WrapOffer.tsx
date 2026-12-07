import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useWrap, wrapSeason } from './useWrap';
import './wrap.css';

/** Home's card for the Braindy Wrap: offered, never opened on arrival (same rule as the guides). Until 31 Dec.
 *  NickMark (12-04) also gets it: «el de todos» (his year with every brand), the general video (burst of pieces and every
 *  figure, kept on brand «braindy») and, with a brand picked, that brand's wrap. Inside a brand that has its wrap, the card is
 *  that brand's (Plan UX IN5, 2026-12-06) and «el de todos» stays one button away. */
export function WrapOffer() {
  const { profile } = useAuth();
  const { current } = useBrands();
  const { t } = useI18n();
  const admin = profile?.role === 'admin';
  const w = useWrap(wrapSeason() ? current?.id : null);
  const all = useWrap(admin && wrapSeason() ? 'braindy' : null);
  const film = all.state === 'ok' ? all.wrap : null;
  const [play, setPlay] = useState(false);
  const brand = w.state === 'ok';
  if (!wrapSeason() || (!admin && !brand)) return null;
  const mine = brand || !admin;
  return (
    <section className="card row between g16 wrap wr-offer" aria-labelledby="h-wrap-offer">
      <span className="col" style={{ minWidth: 0 }}>
        <span className="w7" id="h-wrap-offer" style={{ fontSize: '1.0625rem' }}>{t(mine ? 'wr.offerTitle' : 'wr.offerAllTitle')}</span>
        <span className="t-sm t-mute">{t(mine ? 'wr.offerSub' : 'wr.offerAllSub')}</span>
      </span>
      <span className="row g8 wrap">
        {admin && brand && <Link to="/wrap?me=1&from=home" className="btn btn-ghost btn-sm">{t('wr.offerAllBtn')}</Link>}
        {admin && film?.videoUrl && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPlay(true)}>{t('wr.offerVideo')}</button>}
        <Link to={mine ? '/wrap' : '/wrap?me=1&from=home'} className="btn btn-primary btn-sm">{t('wr.offerGo')}</Link>
      </span>
      {play && film?.videoUrl && (
        <div className="wr-film" role="dialog" aria-modal="true" aria-label={t('wr.offerVideo')} onClick={() => setPlay(false)}
          onKeyDown={(e) => { if (e.key === 'Escape') setPlay(false); }}>
          <video src={film.videoUrl} poster={film.posterUrl ?? undefined} controls autoPlay playsInline onClick={(e) => e.stopPropagation()} />
          <button type="button" className="wr-film-x" aria-label={t('wr.close')} autoFocus onClick={() => setPlay(false)}>×</button>
        </div>
      )}
    </section>
  );
}
