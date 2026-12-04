import { Link } from 'react-router';
import { useBrands } from '../brands/BrandProvider';
import { useI18n } from '../i18n/I18nProvider';
import { useWrap, wrapSeason } from './useWrap';
import './wrap.css';

/** Home's card for the Braindy Wrap (clients and NickMark, 12-04): offered, never opened on arrival (same rule as the guides). Until 31 Dec. */
export function WrapOffer() {
  const { current } = useBrands();
  const { t } = useI18n();
  const w = useWrap(wrapSeason() ? current?.id : null);
  if (w.state !== 'ok') return null;
  return (
    <section className="card row between g16 wrap wr-offer" aria-labelledby="h-wrap-offer">
      <span className="col" style={{ minWidth: 0 }}>
        <span className="w7" id="h-wrap-offer" style={{ fontSize: '1.0625rem' }}>{t('wr.offerTitle')}</span>
        <span className="t-sm t-mute">{t('wr.offerSub')}</span>
      </span>
      <Link to="/wrap" className="btn btn-primary btn-sm">{t('wr.offerGo')}</Link>
    </section>
  );
}
