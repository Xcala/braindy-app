import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { credLinkApi, credUrl, type CredLink } from './api';

/** «Pedir claves al cliente»: makes (or reuses) the brand's write-only link and shares it. */
export function CredLinkDialog({ brandId, brandName, onClose }: { brandId: string; brandName: string; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [link, setLink] = useState<CredLink | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    credLinkApi.get(brandId).then((l) => l ?? credLinkApi.create(brandId)).then(setLink, () => setError(true)).finally(() => setBusy(false));
  }, [brandId]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [onClose]);

  const url = link ? credUrl(link.token) : '';
  const fresh = async () => { setBusy(true); try { setLink(await credLinkApi.create(brandId)); } catch { setError(true); } finally { setBusy(false); } };
  const off = async () => { if (!link) return; setBusy(true); try { await credLinkApi.off(brandId, link.token); onClose(); } catch { setError(true); setBusy(false); } };
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { (document.getElementById('kf-url') as HTMLInputElement | null)?.select(); }
  };
  const wa = `https://wa.me/?text=${encodeURIComponent(t('kf.waText', { brand: brandName, url }))}`;
  const until = link ? new Date(link.expiresAt).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'long' }) : '';

  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal w-full max-w-[32.5rem] col g16" role="dialog" aria-modal="true" aria-labelledby="kf-dlg">
        <h2 className="h2" id="kf-dlg" style={{ margin: 0 }}>{t('kf.askTitle')}</h2>
        <p className="t-mute" style={{ margin: 0 }}>{t('kf.askLead')}</p>
        {error ? <p className="t-sm" role="alert" style={{ color: 'var(--danger)' }}>{t('kf.error')}</p>
          : !link ? <div className="skel" style={{ height: '3rem' }} /> : (
            <>
              <input id="kf-url" className="input" readOnly value={url} onFocus={(e) => e.target.select()} aria-label={t('kf.askTitle')} />
              <div className="row g8 wrap">
                <button className="btn btn-primary" onClick={copy} disabled={busy}>{copied ? t('kf.copied') : t('kf.copy')}</button>
                <a className="btn btn-secondary" href={wa} target="_blank" rel="noreferrer">{t('kf.wa')}</a>
              </div>
              <p className="t-xs t-mute" style={{ margin: 0 }}>{t('kf.received', { n: String(link.count) })} · {t('kf.until', { date: until })}</p>
            </>
          )}
        <div className="row between g8 wrap">
          <div className="row g8">
            <button className="btn btn-ghost btn-sm" onClick={fresh} disabled={busy}>{t('kf.new')}</button>
            {link && <button className="btn btn-ghost btn-sm" onClick={off} disabled={busy}>{t('kf.offBtn')}</button>}
          </div>
          <button className="btn btn-secondary" onClick={onClose}>{t('kf.close')}</button>
        </div>
      </div>
    </div>
  );
}
