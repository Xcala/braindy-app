import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { formatBytes, signedUrl } from '../assets/fileApi';
import type { AttachedFile } from './types';
import { api } from '../lib/api';
import { useAuth } from '../auth/AuthProvider';
import { useCanApprove } from './useCanApprove';

/** Files the client attached to a request (previous deck, photos, PDFs…). Each opens through a short-lived link. */
/** With `requestId`, whoever opened it (or wrote the note: `owner`), approvers and NickMark can take a file off (12-20). */
export function AttachedFiles({ brandId, files, requestId, commentId, owner }: { brandId: string; files?: AttachedFile[]; requestId?: string; commentId?: string; owner?: string }) {
  const { t } = useI18n();
  const { user, profile } = useAuth();
  const approver = useCanApprove(brandId);
  const [failed, setFailed] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const canRemove = !!requestId && (profile?.role === 'admin' || approver || (!!user && user.uid === owner));
  const remove = async (f: AttachedFile) => {
    if (!window.confirm(t('att.removeAsk', { name: f.name }))) return;
    setBusy(f.assetId); setFailed(null);
    try {
      await api(`/v1/brands/${encodeURIComponent(brandId)}/requests/${encodeURIComponent(requestId!)}/attachments/remove`, { method: 'POST', body: JSON.stringify({ assetId: f.assetId, commentId }) });
      setGone((g) => [...g, f.assetId]);
    } catch { setFailed(f.assetId); } finally { setBusy(null); }
  };
  files = files?.filter((f) => !gone.includes(f.assetId));
  if (!files?.length) return null;
  const open = async (f: AttachedFile) => {
    setFailed(null);
    try { window.open(await signedUrl(brandId, f.assetId, true), '_blank', 'noopener,noreferrer'); } catch { setFailed(f.assetId); }
  };
  return (
    <div className="col g4">
      <span className="label">{t('req.attached', { n: files.length })}</span>
      {files.map((f) => (
        <div key={f.assetId} className="row g8">
          <button type="button" className="row g8 t-sm text-left grow" onClick={() => open(f)}
            style={{ background: 'none', border: 0, padding: '0.25rem 0', cursor: 'pointer', color: 'var(--azul)', minWidth: 0 }}>
            <Icon name="file" size={16} />
            <span className="grow truncate">{f.name}</span>
            <span className="t-xs t-mute">{failed === f.assetId ? t('files.actionError') : formatBytes(f.size)}</span>
          </button>
          {canRemove && <button type="button" className="btn btn-ghost btn-sm btn-icon" disabled={busy === f.assetId} aria-label={t('att.remove', { name: f.name })} title={t('att.remove', { name: f.name })} onClick={() => void remove(f)}><Icon name="trash" size={16} /></button>}
        </div>
      ))}
    </div>
  );
}
