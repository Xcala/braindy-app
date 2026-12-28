import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Icon } from '../components/Icon';
import { formatBytes, upload } from '../assets/fileApi';
import type { AttachedFile } from './types';

type Pending = { key: string; name: string; progress: number; error?: boolean };

/** Files per send. More than this are not attached: the client is told to send them in a second send. */
export const MAX_FILES = 20;

/**
 * Drop zone for the ask box: any file type (previous deck, photos, PDFs, HTML, videos…), drag and drop or click.
 * Each file uploads right away to the brand's Uploads folder; the request keeps the reference.
 */
export function AskAttachments({ brandId, files, onChange, onBusy, onProgress }: {
  brandId: string; files: AttachedFile[]; onChange: (f: AttachedFile[]) => void; onBusy: (busy: boolean) => void;
  /** Overall upload percent while files are on their way (UX #34), null when nothing is uploading. */
  onProgress?: (pct: number | null) => void;
}) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [pending, setPending] = useState<Pending[]>([]);
  const [skipped, setSkipped] = useState(0);
  useEffect(() => {
    const live = pending.filter((p) => !p.error);
    onProgress?.(live.length ? Math.round((live.reduce((s, p) => s + p.progress, 0) / live.length) * 100) : null);
  }, [pending, onProgress]);

  async function add(list: FileList | File[] | null) {
    const all = [...(list ?? [])];
    const picked = all.slice(0, Math.max(0, MAX_FILES - files.length));
    setSkipped(all.length - picked.length);
    if (!picked.length) return;
    onBusy(true);
    const done: AttachedFile[] = [];
    for (const f of picked) {
      const key = `${f.name}-${f.size}-${Date.now()}`;
      setPending((p) => [...p, { key, name: f.name, progress: 0 }]);
      try {
        const assetId = await upload(brandId, f, (progress) => setPending((p) => p.map((x) => (x.key === key ? { ...x, progress } : x))));
        done.push({ assetId, name: f.name, size: f.size, contentType: f.type || 'application/octet-stream' });
        setPending((p) => p.filter((x) => x.key !== key));
      } catch {
        setPending((p) => p.map((x) => (x.key === key ? { ...x, error: true } : x)));
      }
    }
    onChange([...files, ...done]);
    onBusy(false);
    if (input.current) input.current.value = '';
  }

  return (
    <div className="col g8">
      <div role="button" tabIndex={0} aria-label={t('ask.attach')}
        onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
        className="row g12" style={{ border: `1.5px dashed ${over ? 'var(--azul)' : 'var(--line-strong)'}`, background: over ? '#EEF3FF' : 'var(--niebla, #F6F7FB)', borderRadius: '0.875rem', padding: '0.875rem 1rem', cursor: 'pointer' }}>
        <Icon name="upload" />
        <span className="col"><span className="t-sm w7">{t('ask.attach')}</span><span className="t-xs t-mute">{t('ask.attachHint')}</span></span>
      </div>
      <input ref={input} type="file" multiple className="sr" tabIndex={-1} onChange={(e) => add(e.target.files)} />
      {skipped > 0 && (
        <p role="alert" className="t-sm" style={{ margin: 0, padding: '0.625rem 0.875rem', borderRadius: '0.75rem', background: '#FFF4E5', color: '#7A4A00' }}>
          {skipped === 1 ? t('ask.limitSkipped1') : t('ask.limitSkipped', { n: skipped })}
        </p>
      )}
      {files.map((f) => (
        <div key={f.assetId} className="row g8 t-sm">
          <Icon name="file" size={16} />
          <span className="grow truncate">{f.name}</span>
          <span className="t-xs t-mute">{formatBytes(f.size)}</span>
          <button type="button" className="btn btn-ghost btn-sm" aria-label={`${t('ask.removeFile')} ${f.name}`} onClick={() => { setSkipped(0); onChange(files.filter((x) => x.assetId !== f.assetId)); }}>✕</button>
        </div>
      ))}
      {pending.map((p) => (
        <div key={p.key} className="row g8 t-sm" aria-live="polite">
          <span className="grow truncate">{p.name}</span>
          {p.error ? <span className="t-xs" style={{ color: 'var(--danger)' }}>{t('files.uploadError')}</span> : (
            <span className="block h-1.5 w-24 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
              <span className="block h-full" style={{ width: `${Math.round(p.progress * 100)}%`, background: 'var(--azul)' }} />
            </span>
          )}
          {!p.error && <span className="t-xs t-mute" style={{ fontVariantNumeric: 'tabular-nums', minWidth: '2.5rem', textAlign: 'right' }}>{Math.round(p.progress * 100)}%</span>}
        </div>
      ))}
    </div>
  );
}
