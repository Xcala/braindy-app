import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { useI18n } from '../../i18n/I18nProvider';

/** «Gestionar» · the brand's people can connect their own Claude to Braindy (server: connector/clientAccess.ts). */
export function BrandClaudeConnector({ brandId }: { brandId: string }) {
  const { t } = useI18n();
  const [on, setOn] = useState<boolean | null>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    api<{ on: boolean; url: string }>(`/v1/admin/brands/${brandId}/connector`)
      .then((r) => { if (live) { setOn(r.on); setUrl(r.url); } }).catch(() => live && setOn(false));
    return () => { live = false; };
  }, [brandId]);
  async function flip() {
    if (on === null) return;
    setBusy(true);
    try { const r = await api<{ on: boolean }>(`/v1/admin/brands/${brandId}/connector`, { method: 'POST', body: JSON.stringify({ on: !on }) }); setOn(r.on); }
    finally { setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* the url stays visible */ }
  }
  return (
    <div className="card col g12" style={{ padding: '1rem' }}>
      <div className="row between g12">
        <span className="w7">{t('brandsA.claudeHead')}</span>
        <button type="button" className={`switch ${on ? 'is-on' : ''}`} role="switch" aria-checked={!!on} aria-label={t('brandsA.claudeHead')}
          disabled={on === null || busy} onClick={flip} />
      </div>
      <p className="t-sm t-mute">{t(on ? 'brandsA.claudeOn' : 'brandsA.claudeOff')}</p>
      {on && url && (
        <div className="row g8 wrap">
          <code className="t-xs" style={{ overflowWrap: 'anywhere' }}>{url}</code>
          <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>{copied ? t('brandsA.claudeCopied') : t('brandsA.claudeCopy')}</button>
        </div>
      )}
    </div>
  );
}
