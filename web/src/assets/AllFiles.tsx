import { useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { Icon } from '../components/Icon';
import { normalizeSearch } from '../lib/text';
import { download, previewKind } from './fileApi';
import { extLabel, kindOf, thumbClass, type FileItem } from './fileKinds';
import { APPROVED, UPLOADS } from './folderRules';
import { Preview } from './Preview';
import { useThumbs } from './useThumbs';
import { useSearchAll } from './useSearchAll';
import { CHIPS, useAllFiles, type Only } from './useAllFiles';
import './library.css';
import './files.css';
import { droppedFiles } from './dropFiles';
import { UploadStatus } from './UploadButton';
import { useUploader } from './useUploader';
import { CategorizeBar } from './CategorizeBar';

/** Search results get the same one-tap filters here (the list itself comes filtered from the server). */
const key = (f: FileItem) => normalizeSearch(`${f.title} ${f.folder ?? ''}`);
const LOCAL: Record<Exclude<Only, ''>, (f: FileItem) => boolean> = {
  image: (f) => kindOf(f) === 'image', video: (f) => kindOf(f) === 'video', doc: (f) => kindOf(f) === 'pdf' || /\.(docx?|pptx?|xlsx?|txt|md|html?)$/i.test(f.title),
  approved: (f) => (f.folder ?? '').split('/')[0] === APPROVED, team: (f) => (f.folder ?? '').split('/')[0] === UPLOADS,
  logo: (f) => kindOf(f) !== 'video' && /\b(logo|logos|logotipo|isotipo|imagotipo|isologo)/.test(key(f)), manual: (f) => /(manual|brand ?book|guia de marca|lineamientos)/.test(key(f)),
  fonts: (f) => /\.(ttf|otf|woff2?)$/i.test(f.title) || /(fuente|tipografi|font)/.test(key(f)), product: (f) => kindOf(f) === 'image' && /(producto|product|empaque|packshot|bodegon)/.test(key(f)),
};

/** Files › «Todo»: every file of the brand in one grid, newest first, by month; folders are a filter, not a place to enter. */
/** startFolder / openId come from a link (search, chat, a delivery): filter to that folder and show that file. */
export function AllFiles({ brandId, version = 0, startFolder = '', startOnly = '', openId, onUploaded }: { brandId: string; version?: number; startFolder?: string; startOnly?: string; openId?: string; onUploaded?: () => void }) {
  const { t, lang } = useI18n();
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<Only>(() => (CHIPS.includes(startOnly as Only) ? (startOnly as Only) : ''));
  const [folder, setFolder] = useState(startFolder);
  const [retry, setRetry] = useState(0);
  const [preview, setPreview] = useState<FileItem | null>(null);
  // Sorting by hand: a select mode with tick boxes on the cards and the category bar.
  const [sorting, setSorting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const tick = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  // Drag and drop from the desktop (12-17): files or whole folders, into the folder in view (if they may add there) or Uploads.
  const [dragging, setDragging] = useState(false);
  const drop = useUploader(brandId);
  const dragProps = {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragging(true); } },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setDragging(false); void droppedFiles(e.dataTransfer).then((l) => drop.run(l, folder || undefined)).then((ok) => ok && onUploaded?.()); },
  };
  const { res, error, more } = useAllFiles(brandId, only, folder, version + retry);
  const hits = useSearchAll(brandId, q.trim(), true, version);
  const searching = hits !== null;
  const files = useMemo(() => (searching
    ? hits.filter((f) => (!only || LOCAL[only](f)) && (!folder || (f.folder ?? '') === folder || (f.folder ?? '').startsWith(`${folder}/`)))
      .sort((a, b) => (b.mtimeMs ?? 0) - (a.mtimeMs ?? 0))
    : res?.files ?? []), [searching, hits, res, only, folder]);
  // A link to one file opens it right away.
  useEffect(() => {
    if (!openId) return;
    getDoc(doc(db, 'brands', brandId, 'assets', openId)).then((d) => { if (d.exists()) { const f = { id: d.id, ...(d.data() as Omit<FileItem, 'id'>) }; if (previewKind(f.contentType)) setPreview(f); } }).catch(() => undefined);
  }, [brandId, openId]);
  const total = searching ? files.length : res?.total ?? 0;
  const thumbs = useThumbs(brandId, files.filter((f) => kindOf(f) === 'image' && previewKind(f.contentType)).map((f) => f.id));
  const locale = lang === 'es' ? 'es-CO' : 'en-US';
  // Newest first, one heading per month (search results too).
  const groups = useMemo(() => {
    const out: Array<{ label: string; files: FileItem[] }> = [];
    for (const f of files) {
      const label = f.mtimeMs ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(f.mtimeMs) : t('lib.undated');
      if (out.at(-1)?.label === label) out.at(-1)!.files.push(f); else out.push({ label, files: [f] });
    }
    return out;
  }, [files, locale, t]);
  const folderName = (p: string) => { const top = p.split('/')[0]; return top === UPLOADS ? t('files.uploadsName') : top === APPROVED ? t('files.approvedName') : p.slice(p.lastIndexOf('/') + 1); };
  const open = (f: FileItem) => (previewKind(f.contentType) ? setPreview(f) : download(brandId, f.id));

  return (
    <section className={`card lib col g20${dragging ? ' is-drop' : ''}`} aria-label={t('lib.viewAll')} style={{ position: 'relative' }} {...dragProps}>
      {dragging && <div className="fdrop" aria-hidden="true"><Icon name="upload" size={28} />{t('lib.dropHere')}</div>}
      {(drop.progress !== null || drop.state !== 'idle') && <div className="row g8"><UploadStatus up={drop} /></div>}
      <label className="lib-search">
        <Icon name="search" size={20} />
        <input id="lib-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('lib.search')} aria-label={t('files.search')} />
      </label>

      <div className="lib-chips" role="group" aria-label={t('files.filter')}>
        {CHIPS.map((c) => (
          <button key={c || 'all'} type="button" className={`lib-chip${only === c ? ' is-on' : ''}`} aria-pressed={only === c} onClick={() => setOnly(c)}>{t(`lib.f.${c || 'all'}` as StringKey)}</button>
        ))}
        <span className="fx-select is-sm lib-folder">
          <select id="lib-folder" value={folder} onChange={(e) => setFolder(e.target.value)} aria-label={t('lib.folder')}>
            <option value="">{t('lib.anyFolder')}</option>
            {folder && !(res?.folders ?? []).some((f) => f.path === folder) && <option value={folder}>{folderName(folder)}</option>}
            {(res?.folders ?? []).map((f) => <option key={f.path} value={f.path}>{folderName(f.path)} · {f.files}</option>)}
          </select>
          <Icon name="chevronDown" size={14} />
        </span>
      </div>

      <div className="row between g8 wrap">
        <p className="t-sm t-mute" role="status" style={{ margin: 0 }}>{res || searching ? t('lib.count', { n: total.toLocaleString(locale) }) : ''}</p>
        {!sorting && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSorting(true)}><Icon name="check" size={14} />{t('cat.start')}</button>}
      </div>
      {sorting && <CategorizeBar brandId={brandId} picked={files.filter((f) => picked.includes(f.id))} onClear={() => { setSorting(false); setPicked([]); }} onDone={() => setRetry((n) => n + 1)} />}

      {error ? (
        <div className="empty"><p className="t-mute">{t('files.actionError')}</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRetry((n) => n + 1)}>{t('lib.retry')}</button></div>
      )
        : !res && !searching ? <div className="lib-grid">{Array.from({ length: 12 }, (_, i) => <div key={i} className="skel lib-th" />)}</div>
        : files.length === 0 ? <div className="empty"><Icon name="folder" size={32} /><p className="t-mute">{t('lib.empty')}</p></div>
        : groups.map((g) => (
          <div key={g.label || 'hits'} className="col g10">
            {g.label && <p className="label lib-month">{g.label}</p>}
            <div className="lib-grid">
              {g.files.map((f) => {
                const kind = kindOf(f);
                return (
                  <div key={f.id} className={`lib-card${picked.includes(f.id) ? ' is-picked' : ''}`}>
                    {sorting && <label className="lib-pick"><input type="checkbox" checked={picked.includes(f.id)} onChange={() => tick(f.id)} aria-label={f.title} /></label>}
                    <button type="button" className="lib-open" onClick={() => (sorting ? tick(f.id) : open(f))} title={f.title}>
                      <span className={`lib-th thumb ${thumbs[f.id] ? '' : thumbClass[kind]}`}>
                        {thumbs[f.id] ? <img src={thumbs[f.id]} alt="" loading="lazy" /> : <Icon name={kind === 'video' ? 'external' : kind === 'image' ? 'grid' : 'file'} size={28} className="ico" />}
                        {kind === 'video' && thumbs[f.id] && <span className="lib-play">▶</span>}
                        <span className="lib-ext">{extLabel(f)}</span>
                      </span>
                      <span className="lib-name">{f.title}</span>
                    </button>
                    {f.folder ? <button type="button" className="lib-tag" onClick={() => { setFolder(f.folder!); window.scrollTo({ top: 0, behavior: 'smooth' }); }} title={t('lib.openFolder')}><Icon name="folder" size={12} />{folderName(f.folder)}</button> : null}
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      {!searching && res && res.files.length < res.total && (
        <button type="button" className="btn btn-secondary self-start" onClick={more}>{t('lib.more')}</button>
      )}
      {preview && <Preview brandId={brandId} file={preview} onClose={() => setPreview(null)} />}
    </section>
  );
}
