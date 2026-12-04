import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useWrap, wrapSeason } from './useWrap';
import './wrap.css';

/** Home's card for the Braindy Wrap: offered, never opened on arrival (same rule as the guides). Until 31 Dec.
 *  NickMark (12-04) also gets it: «el de todos» (his year with every brand) and, with a brand picked, that brand's. */
export function WrapOffer() {
  const { profile } = useAuth();
  const { current } = useBrands();
  const { t } = useI18n();
  const admin = profile?.role === 'admin';
  const w = useWrap(wrapSeason() ? current?.id : null);
  const brand = w.state === 'ok';
  if (!wrapSeason() || (!admin && !brand)) return null;
  return (
    <section className="card row between g16 wrap wr-offer" aria-labelledby="h-wrap-offer">
      <span className="col" style={{ minWidth: 0 }}>
        <span className="w7" id="h-wrap-offer" style={{ fontSize: '1.0625rem' }}>{t(admin ? 'wr.offerAllTitle' : 'wr.offerTitle')}</span>
        <span className="t-sm t-mute">{t(admin ? 'wr.offerAllSub' : 'wr.offerSub')}</span>
      </span>
      <span className="row g8 wrap">
        {admin && brand && current && <Link to="/wrap" className="btn btn-ghost btn-sm">{current.name}</Link>}
        <Link to={admin ? '/wrap?me=1&from=home' : '/wrap'} className="btn btn-primary btn-sm">{t('wr.offerGo')}</Link>
      </span>
    </section>
  );
}
