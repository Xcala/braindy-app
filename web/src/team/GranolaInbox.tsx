import { useEffect, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import { useBrands } from '../brands/BrandProvider';

type Item = { id: string; title: string; date: string; attendees?: string[]; webUrl?: string | null };
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** NickMark only (HY4): one row on Today when Granola meetings have no brand; «Assign» opens a window with a brand search. */
export function GranolaInbox() {
  const { t } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => onSnapshot(query(collection(db, 'granolaInbox'), where('status', '==', 'unassigned')),
    (s) => setItems(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Item).sort((a, b) => b.date.localeCompare(a.date))), () => setItems([])), []);
  if (items.length === 0 && !open) return null;
  const first = items[0];

  return (
    <>
      {items.length > 0 && (
        <section className="card row between g12" aria-label={t('gra.title')} style={{ padding: '0.75rem 1rem' }}>
          <span className="col" style={{ minWidth: 0 }}>
            <b className="t-sm">{items.length === 1 ? t('gra.rowOne') : t('gra.rowN', { n: items.length })}</b>
            <span className="t-xs t-mute truncate">{first.title} · {first.date}</span>
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>{t('gra.open')}</button>
        </section>
      )}
      {open && <GranolaDialog items={items} onClose={() => setOpen(false)} />}
    </>
  );
}

function GranolaDialog({ items, onClose }: { items: Item[]; onClose: () => void }) {
  const { t } = useI18n();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus(); };
  }, [onClose]);

  async function sync() {
    setBusy(true); setMsg(t('gra.syncing'));
    try {
      const r = await api<{ filed: number; inbox: number; empty: number }>('/v1/admin/granola/sync?days=30', { method: 'POST', body: '{}' });
      setMsg(t('gra.synced', { filed: r.filed, inbox: r.inbox }));
    } catch (e) { setMsg(String(e).includes('503') ? t('gra.notConfigured') : t('brains.error')); } finally { setBusy(false); }
  }

  return (
    <div className="scrim fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className="modal w-full max-w-[34rem]" role="dialog" aria-modal="true" aria-labelledby="gra-h" style={{ maxHeight: '85vh', overflowY: 'auto' }}>
        <div className="row between g12" style={{ alignItems: 'flex-start' }}>
          <div className="col"><h2 className="h2" id="gra-h" style={{ margin: 0 }}>{t('gra.title')}</h2><span className="t-xs t-mute">{t('gra.sub')}</span></div>
          <button type="button" className="modal-x" onClick={onClose} aria-label={t('lb.close')}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        {items.length === 0 && <p className="t-sm t-mute">{t('gra.empty')}</p>}
        {items.map((i) => <Meeting key={i.id} i={i} />)}
        <div className="row between g8 wrap" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
          {msg ? <p className="t-xs" role="status" style={{ margin: 0 }}>{msg}</p> : <span />}
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={sync}>{t('gra.sync')}</button>
        </div>
      </div>
    </div>
  );
}

/** One meeting: type part of the brand name, tap it to file the meeting there. */
function Meeting({ i }: { i: Item }) {
  const { t } = useI18n();
  const { brands } = useBrands();
  const [q, setQ] = useState('');
  const hits = q.trim() ? brands.filter((b) => b.status === 'active' && norm(b.name).includes(norm(q.trim()))).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 6) : [];
  const assign = (brandId: string) => api(`/v1/admin/granola/inbox/${i.id}/assign`, { method: 'POST', body: JSON.stringify({ brandId }) });
  const ignore = () => api(`/v1/admin/granola/inbox/${i.id}/ignore`, { method: 'POST', body: '{}' });
  return (
    <div className="col g8" style={{ borderTop: '1px solid var(--line)', paddingTop: '0.75rem' }}>
      <div className="row between g8">
        <span className="t-sm" style={{ minWidth: 0 }}><b>{i.title}</b> <span className="t-mute">· {i.date}</span></span>
        {i.webUrl && <a className="t-xs" href={i.webUrl} target="_blank" rel="noreferrer">Granola</a>}
      </div>
      {i.attendees?.length ? <span className="t-xs t-mute truncate">{i.attendees.join(', ')}</span> : null}
      <div className="row g8">
        <input className="input" style={{ height: '2.25rem', flex: 1, minWidth: 0 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('gra.search')} aria-label={t('gra.brand')} />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void ignore()}>{t('gra.ignore')}</button>
      </div>
      {hits.length > 0 && (
        <div className="row g8 wrap">
          {hits.map((b) => <button key={b.id} type="button" className="btn btn-secondary btn-sm" onClick={() => void assign(b.id)}>{b.name}</button>)}
        </div>
      )}
    </div>
  );
}
