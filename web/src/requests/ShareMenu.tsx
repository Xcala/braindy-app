import { useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import { useToast } from '../components/Toaster';
import { Icon } from '../components/Icon';
import { Popover } from './Popover';

/** «Share» in the viewer (2026-12-16): an open link to this version that anyone can see without logging in (video,
 *  deck, PDF, web page…), copied or sent through the phone's share sheet or a network; plus «Publish on my networks»
 *  when the brand publishes through Braindy. The link stays open until someone turns it off. */
export function ShareMenu({ brandId, requestId, versionId, title, canPublish }: { brandId: string; requestId: string; versionId: string; title: string; canPublish: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [link, setLink] = useState<{ token: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function get() {
    if (link) return link;
    setBusy(true);
    try {
      const l = await api<{ token: string; url: string }>(`/v1/brands/${brandId}/requests/${requestId}/versions/${versionId}/public-link`, { method: 'POST', body: '{}' });
      setLink(l); return l;
    } catch { toast({ text: t('sh.err'), tone: 'bad' }); return null; } finally { setBusy(false); }
  }
  async function copy() {
    const l = await get(); if (!l) return;
    try { await navigator.clipboard.writeText(l.url); toast({ text: t('sh.copied'), tone: 'ok' }); } catch { window.prompt(t('sh.copyHere'), l.url); }
  }
  async function send() {
    const l = await get(); if (!l) return;
    if (navigator.share) { try { await navigator.share({ title, url: l.url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
    await copy();
  }
  async function to(net: 'wa' | 'li' | 'fb' | 'x') {
    const w = window.open('', '_blank', 'noopener');
    const l = await get(); if (!l) { w?.close(); return; }
    const u = encodeURIComponent(l.url), tx = encodeURIComponent(title);
    const href = { wa: `https://wa.me/?text=${tx}%20${u}`, li: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, fb: `https://www.facebook.com/sharer/sharer.php?u=${u}`, x: `https://x.com/intent/post?text=${tx}&url=${u}` }[net];
    if (w) w.location.href = href; else window.open(href, '_blank', 'noopener');
  }
  async function close() {
    if (!link) return;
    try { await api(`/v1/brands/${brandId}/public-links/${link.token}`, { method: 'DELETE' }); setLink(null); toast({ text: t('sh.closed'), tone: 'ok' }); }
    catch { toast({ text: t('sh.err'), tone: 'bad' }); }
  }
  const row = (icon: 'link' | 'external' | 'spark' | 'unlink', label: string, hint: string, on: () => void) => (
    <button role="menuitem" className="vw-dl-row" disabled={busy} onClick={on}>
      <span className="vw-dl-ic"><Icon name={icon} size={18} /></span>
      <span className="vw-dl-tx"><b>{label}</b><small>{hint}</small></span>
    </button>
  );
  return (
    <Popover align="right" className="btn btn-ghost btn-sm" label={<><Icon name="external" /><span className="vw-lbl">{t('sh.share')}</span><Icon name="chevronDown" size={14} /></>}>
      {(done) => (
        <div className="vw-dl" role="menu">
          {row('link', t('sh.copy'), t('sh.copyHint'), () => { done(); void copy(); })}
          {row('external', t('sh.send'), t('sh.sendHint'), () => { done(); void send(); })}
          <div className="row g8 wrap" style={{ padding: '0.25rem 0.5rem' }}>
            {(['wa', 'li', 'fb', 'x'] as const).map((n) => (
              <button key={n} type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { done(); void to(n); }}>{t(`sh.${n}`)}</button>
            ))}
          </div>
          {canPublish && row('spark', t('sh.publish'), t('sh.publishHint'), () => { done(); document.getElementById('publicar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); })}
          {link && row('unlink', t('sh.close'), t('sh.closeHint'), () => { done(); void close(); })}
        </div>
      )}
    </Popover>
  );
}
