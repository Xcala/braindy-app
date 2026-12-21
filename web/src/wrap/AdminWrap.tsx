import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import { useToast } from '../components/Toaster';
import { forgetWrap, type WrapVolume, type WrapWin } from './useWrap';
import { WrapExtraForm } from './WrapExtraForm';

type Row = { brandId: string; name: string; computed: boolean; requests: number; welcome: boolean; released: boolean; note: string; noteDraft: string; volume: WrapVolume | null; wins: WrapWin[] };

/** NickMark reviews each brand's Braindy Wrap, writes the closing line (W3) and publishes it. Clients see it only once published. */
export function AdminWrap() {
  const { t } = useI18n();
  const toast = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api<{ brands: Row[] }>('/v1/admin/wrap').then((r) => setRows(r.brands)).catch(() => setRows([])), []);
  useEffect(() => { void load(); }, [load]);

  const computeAll = async () => { setBusy(true); try { await api('/v1/admin/wrap/compute', { method: 'POST', body: '{}' }); forgetWrap(); await load(); } finally { setBusy(false); } };
  const patch = async (brandId: string, body: Partial<Pick<Row, 'note' | 'released' | 'volume' | 'wins'>>) => {
    await api(`/v1/admin/wrap/${brandId}`, { method: 'PATCH', body: JSON.stringify(body) });
    forgetWrap(brandId);
    setRows((rs) => rs?.map((r) => (r.brandId === brandId ? { ...r, ...body } : r)) ?? rs);
  };
  const publishAll = async () => { for (const r of rows ?? []) if (r.computed && (r.requests > 0 || r.volume) && r.note && !r.released) await patch(r.brandId, { released: true }); toast({ text: t('wra.published'), ms: 2500 }); };

  return (
    <div className="col g24">
      <div className="col g8">
        <h1 className="h1"><span className="w9">{t('wra.title')}</span></h1>
        <p className="t-mute" style={{ maxWidth: '62ch' }}>{t('wra.lede')}</p>
        <div className="row g8 wrap">
          <Link to="/wrap?me=1" className="btn btn-primary btn-sm">{t('wra.mine')}</Link>
          <button type="button" className="btn btn-secondary btn-sm" onClick={computeAll} disabled={busy}>{busy ? t('wra.computing') : t('wra.computeAll')}</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={publishAll}>{t('wra.publishAll')}</button>
        </div>
      </div>
      {!rows ? <div className="skel" style={{ height: '15rem' }} /> : (
        <div className="col g12">{rows.map((r) => <BrandRow key={r.brandId} r={r} onPatch={patch} />)}</div>
      )}
    </div>
  );
}

function BrandRow({ r, onPatch }: { r: Row; onPatch: (id: string, b: Partial<Pick<Row, 'note' | 'released' | 'volume' | 'wins'>>) => Promise<void> }) {
  const { t } = useI18n();
  const toast = useToast();
  const [note, setNote] = useState(r.note || r.noteDraft);
  const [drafting, setDrafting] = useState(false);
  const offered = r.computed && (r.requests > 0 || !!r.volume);
  const draft = async () => {
    setDrafting(true);
    try { const d = await api<{ draft: string }>(`/v1/admin/wrap/${r.brandId}/draft`, { method: 'POST', body: '{}' }); setNote(d.draft); } catch { /* keep the text */ } finally { setDrafting(false); }
  };
  return (
    <section className="card col g8" aria-label={r.name}>
      <div className="row between g8 wrap">
        <span className="col" style={{ minWidth: 0 }}>
          <span className="w7">{r.name}</span>
          <span className="t-sm t-mute">{!r.computed ? t('wra.notComputed') : r.requests === 0 ? t('wra.empty') : `${t('wra.requests', { n: r.requests })}${r.welcome ? ` · ${t('wra.welcome')}` : ''}`}</span>
        </span>
        {offered && (
          <span className="row g8">
            <Link to={`/wrap?brand=${r.brandId}`} className="btn btn-ghost btn-sm">{t('wra.see')}</Link>
            {r.released
              ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPatch(r.brandId, { released: false })}>{t('wra.unpublish')}</button>
              : <button type="button" className="btn btn-primary btn-sm" onClick={() => onPatch(r.brandId, { released: true, note: note.trim() })}>{t('wra.publish')}</button>}
            {r.released && <span className="chip c-approved">{t('wra.published')}</span>}
          </span>
        )}
      </div>
      {offered && (
        <div className="row g8 wrap" style={{ alignItems: 'flex-end' }}>
          <label className="col g4 grow" style={{ minWidth: '16rem' }}>
            <span className="label">{t('wra.note')}</span>
            <textarea className="input" rows={2} maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button type="button" className="btn btn-ghost btn-sm" onClick={draft} disabled={drafting}>{drafting ? '…' : t('wra.draft')}</button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={async () => { await onPatch(r.brandId, { note: note.trim() }); toast({ text: t('wra.saved'), ms: 2000 }); }}>{t('wra.save')}</button>
        </div>
      )}
      {offered && <WrapExtraForm volume={r.volume} wins={r.wins ?? []} onSave={async (b) => { await onPatch(r.brandId, b); toast({ text: t('wra.saved'), ms: 2000 }); }} />}
    </section>
  );
}
