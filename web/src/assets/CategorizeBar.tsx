import { useState } from 'react';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { Icon } from '../components/Icon';
import type { FileItem } from './fileKinds';

export const CATS = ['product', 'manual', 'logo', 'fonts'] as const;

/** Sort files by hand (12-17): with some files picked, tap a category to put them in it; tap it again (all already in it) to take them out. */
export function CategorizeBar({ brandId, picked, onClear, onDone }: { brandId: string; picked: FileItem[]; onClear: () => void; onDone: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const all = (k: string) => picked.length > 0 && picked.every((f) => f.cats?.includes(k));
  async function put(k: string) {
    if (!picked.length || busy) return;
    const on = !all(k);
    setBusy(true); setMsg('');
    try {
      await api(`/v1/brands/${encodeURIComponent(brandId)}/files/categorize`, { method: 'POST', body: JSON.stringify({ ids: picked.map((f) => f.id), cat: k, on }) });
      setMsg(t(on ? 'cat.added' : 'cat.removed', { n: picked.length, cat: t(`lib.f.${k}` as StringKey) }));
      onDone();
    } catch { setMsg(t('files.actionError')); } finally { setBusy(false); }
  }
  return (
    <div className="lib-catbar" role="toolbar" aria-label={t('cat.title')}>
      <span className="t-sm w7">{picked.length ? t('files.selected', { n: picked.length }) : t('cat.pick')}</span>
      {picked.length > 0 && <span className="t-sm t-mute">{t('cat.markAs')}</span>}
      {picked.length > 0 && CATS.map((k) => (
        <button key={k} type="button" className={`lib-chip${all(k) ? ' is-on' : ''}`} aria-pressed={all(k)} disabled={busy} onClick={() => void put(k)}>
          {all(k) && <Icon name="check" size={14} />}{t(`lib.f.${k}` as StringKey)}
        </button>
      ))}
      <button type="button" className="btn btn-secondary btn-sm" onClick={onClear}>{t('cat.done')}</button>
      {msg && <span className="t-sm" role="status">{msg}</span>}
    </div>
  );
}
