import { useRef } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { useUploader } from './useUploader';
import { formatBytes } from './fileApi';

/** Upload button with its progress. Without `folder` files go to Uploads; else into that folder (server/src/files.ts decides who may). */
export function UploadButton({ brandId, folder, label, secondary, onDone }: { brandId: string; folder?: string; label?: string; secondary?: boolean; onDone?: () => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const dir = useRef<HTMLInputElement>(null);
  const up = useUploader(brandId);
  const onFiles = async (list: FileList | null) => {
    if (await up.run(list, folder)) onDone?.();
    if (input.current) input.current.value = '';
    if (dir.current) dir.current.value = '';
  };

  return (
    <div className="row g12 wrap">
      <UploadStatus up={up} />
      <input ref={input} type="file" multiple className="sr" onChange={(e) => onFiles(e.target.files)} aria-label={label ?? t('files.upload')} />
      <button className={`btn ${secondary ? 'btn-secondary btn-sm' : 'btn-primary'}`} onClick={() => input.current?.click()} disabled={up.progress !== null}>
        <Icon name="upload" size={secondary ? 14 : 18} />{label ?? t('files.upload')}
      </button>
      {/* A whole folder (12-17): its sub-folders come along. */}
      <input ref={dir} type="file" multiple className="sr" {...{ webkitdirectory: '', directory: '' }} onChange={(e) => onFiles(e.target.files)} aria-label={t('files.uploadFolder')} />
      <button className={`btn btn-secondary${secondary ? ' btn-sm' : ''}`} onClick={() => dir.current?.click()} disabled={up.progress !== null}>
        <Icon name="folder" size={secondary ? 14 : 18} />{t('files.uploadFolder')}
      </button>
    </div>
  );
}

export function UploadStatus({ up }: { up: ReturnType<typeof useUploader> }) {
  const { t } = useI18n();
  return (
    <>
      {up.state === 'error' && <span role="alert" className="t-sm" style={{ color: 'var(--danger)' }}>{t('files.uploadError')}</span>}
      {up.state === 'done' && <span role="status" className="t-sm" style={{ color: 'var(--success)' }}>{up.count > 1 ? t('files.uploadedN', { n: up.count }) : t('files.uploaded')}</span>}
      {up.progress !== null && up.step && (
        <span className="row g8 t-sm t-mute" aria-live="polite">
          <span role="progressbar" aria-valuenow={Math.round(up.progress * 100)} aria-valuemin={0} aria-valuemax={100} className="block h-2 w-40 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
            <span className="block h-full" style={{ width: `${Math.max(2, Math.round(up.progress * 100))}%`, background: 'var(--azul)', transition: 'width .2s' }} />
          </span>
          <span>{up.step.n > 1 ? t('files.uploadingN', { i: up.step.i + 1, n: up.step.n }) + ' · ' : ''}{Math.round(up.progress * 100)}% · {formatBytes(up.step.sent)} / {formatBytes(up.step.total)}</span>
        </span>
      )}
    </>
  );
}
