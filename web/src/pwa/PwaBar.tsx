import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { applyUpdate, usePwa } from './pwa';
import './pwa.css';

/** No connection: a quiet pill. A new version: a strip at the very top, above the header (like a store's promo bar),
 * so it covers nothing; «Actualizar» or ✕ (2026-11-30, Nicolas: the pill sat on the brand switcher and could not be closed). */
export function PwaBar() {
  const { t } = useI18n();
  const { offline, update } = usePwa();
  const [closed, setClosed] = useState(false);
  const [loading, setLoading] = useState(false);
  const strip = update && !offline && !closed;
  useEffect(() => {
    document.body.classList.toggle('has-topnote', strip);
    return () => document.body.classList.remove('has-topnote');
  }, [strip]);
  if (offline) return <div className="pwa-bar" role="status" aria-live="polite"><span className="pwa-pill is-off"><i aria-hidden="true" />{t('pwa.offline')}</span></div>;
  if (!strip) return null;
  return (
    <div className="pwa-note" role="status" aria-live="polite">
      <span className="pwa-note-text">{t('pwa.update')}</span>
      <button type="button" className="pwa-note-go" disabled={loading} onClick={() => { setLoading(true); applyUpdate(); }}>{t(loading ? 'pwa.updating' : 'pwa.reload')}</button>
      <button type="button" className="pwa-note-x" aria-label={t('pwa.later')} title={t('pwa.later')} onClick={() => setClosed(true)}>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  );
}

/** iPhone and iPad have no install button: the two taps that add Braindy to the home screen. */
export function IosSteps() {
  const { t } = useI18n();
  const share = <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></svg>;
  return (
    <ol className="pwa-steps">
      <li><span className="pwa-n">1</span><span>{t('pwa.ios1')} <b className="pwa-ico">{share}</b></span></li>
      <li><span className="pwa-n">2</span><span>{t('pwa.ios2')}</span></li>
    </ol>
  );
}
