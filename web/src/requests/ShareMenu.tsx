import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import { useToast } from '../components/Toaster';
import { Icon, WhatsAppIcon } from '../components/Icon';
import './share.css';

type Link = { token: string; url: string; views?: number };
const NETS = [
  { id: 'wa', bg: '#25D366', mark: null },
  { id: 'li', bg: '#0A66C2', mark: 'in' },
  { id: 'fb', bg: '#1877F2', mark: 'f' },
  { id: 'x', bg: '#0B1220', mark: 'X' },
] as const;
const isPhone = () => window.matchMedia('(max-width: 639px)').matches;

/** «Share» in the viewer. 2026-12-16: an open link to this version that anyone sees without logging in.
 *  2026-12-17 (CO1, the menu was cut off on phones and said «send» twice): on phones a sheet from the bottom, on
 *  computers a panel under the button. The link shows with its state (opening the panel never makes one), the
 *  networks are one row of round marks plus «More» (the phone's own share sheet), «Publish» sits apart, and
 *  «Turn the link off» is there whenever it is open. */
export function ShareMenu({ brandId, requestId, versionId, versionLabel, title, canPublish }: { brandId: string; requestId: string; versionId: string; versionLabel: string; title: string; canPublish: boolean }) {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [link, setLink] = useState<Link | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const base = `/v1/brands/${brandId}/requests/${requestId}/versions/${versionId}/public-link`;

  useEffect(() => { setLink(undefined); }, [versionId]);
  useEffect(() => {
    if (!open || link !== undefined) return;
    api<Link | { token: null }>(base).then((l) => setLink(l.token ? (l as Link) : null)).catch(() => setLink(null));
  }, [open, link, base]);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !sheet && !box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', off);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', off); };
  }, [open, sheet]);

  async function get() {
    if (link) return link;
    setBusy(true);
    try { const l = await api<Link>(base, { method: 'POST', body: '{}' }); setLink(l); return l; }
    catch { toast({ text: t('sh.err'), tone: 'bad' }); return null; } finally { setBusy(false); }
  }
  async function copy() {
    const l = await get(); if (!l) return;
    try { await navigator.clipboard.writeText(l.url); toast({ text: t('sh.copied'), tone: 'ok' }); } catch { window.prompt(t('sh.copyHere'), l.url); }
  }
  async function more() {
    const l = await get(); if (!l) return;
    try { await navigator.share({ title, url: l.url }); setOpen(false); } catch (e) { if ((e as Error).name !== 'AbortError') await copy(); }
  }
  async function to(net: typeof NETS[number]['id']) {
    const w = window.open('', '_blank', 'noopener');
    const l = await get(); if (!l) { w?.close(); return; }
    const u = encodeURIComponent(l.url), tx = encodeURIComponent(title);
    const href = { wa: `https://wa.me/?text=${tx}%20${u}`, li: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, fb: `https://www.facebook.com/sharer/sharer.php?u=${u}`, x: `https://x.com/intent/post?text=${tx}&url=${u}` }[net];
    if (w) w.location.href = href; else window.open(href, '_blank', 'noopener');
  }
  async function close() {
    if (!link) return;
    setBusy(true);
    try { await api(`/v1/brands/${brandId}/public-links/${link.token}`, { method: 'DELETE' }); setLink(null); toast({ text: t('sh.closed'), tone: 'ok' }); }
    catch { toast({ text: t('sh.err'), tone: 'bad' }); } finally { setBusy(false); }
  }
  function toggle() { setSheet(isPhone() || (box.current?.closest('.vw-bar')?.clientWidth ?? 999) < 400); setOpen((o) => !o); }

  const body = (
    <div className="sh-body">
      <b className="sh-title">{t('sh.title', { v: versionLabel })}</b>
      <div className="sh-link" aria-live="polite">
        {link === undefined ? <span className="sh-link-tx"><small>{t('sh.loading')}</small></span>
          : link ? <>
            <span className="sh-link-tx"><span className="sh-url">{link.url.replace(/^https?:\/\//, '')}</span><small className="is-open">{link.views ? t('sh.openViews', { n: link.views }) : t('sh.open')}</small></span>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void copy()}><Icon name="copy" size={16} />{t('sh.copyBtn')}</button>
          </> : <>
            <span className="sh-link-tx"><b>{t('sh.none')}</b><small>{t('sh.noneHint')}</small></span>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void copy()}><Icon name="link" size={16} />{t('sh.make')}</button>
          </>}
      </div>
      <div className="sh-nets">
        {NETS.map((n) => (
          <button key={n.id} type="button" className="sh-net" disabled={busy} onClick={() => void to(n.id)}>
            <span className="sh-net-ic" style={{ background: n.bg }}>{n.mark ?? <WhatsAppIcon size={20} />}</span>{t(`sh.${n.id}`)}
          </button>
        ))}
        {typeof navigator.share === 'function' && (
          <button type="button" className="sh-net" disabled={busy} onClick={() => void more()}><span className="sh-net-ic is-more"><Icon name="more" size={20} /></span>{t('sh.more')}</button>
        )}
      </div>
      {canPublish && (
        <button type="button" className="vw-dl-row sh-pub" onClick={() => { setOpen(false); const el = document.getElementById('publicar'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('is-flash'); window.setTimeout(() => el.classList.remove('is-flash'), 1600); } else toast({ text: t('sh.noPublish'), tone: 'bad' }); }}>
          <span className="vw-dl-ic"><Icon name="spark" size={18} /></span>
          <span className="vw-dl-tx"><b>{t('sh.publish')}</b><small>{t('sh.publishHint')}</small></span>
          <Icon name="chevronRight" size={16} />
        </button>
      )}
      {link && <button type="button" className="sh-close" disabled={busy} onClick={() => void close()}><Icon name="unlink" size={16} />{t('sh.close')}</button>}
    </div>
  );

  return (
    <div ref={box} style={{ position: 'relative' }}>
      <button type="button" className={`btn btn-ghost btn-sm${open ? ' is-on' : ''}`} aria-expanded={open} aria-label={t('sh.share')} title={t('sh.share')} onClick={toggle}>
        <Icon name="share" /><span className="vw-lbl">{t('sh.share')}</span>
      </button>
      {open && !sheet && <div className="card sh-pop" role="dialog" aria-label={t('sh.share')}>{body}</div>}
      {open && sheet && createPortal(
        <div className="sh-back" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sh-sheet" role="dialog" aria-modal="true" aria-label={t('sh.share')}>
            <span className="sh-grip" aria-hidden="true" />
            {body}
          </div>
        </div>, document.body)}
    </div>
  );
}
