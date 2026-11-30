import { useMemo, useState } from 'react';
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
import { CHIPS, ESSENTIALS, useAllFiles, type Only } from './useAllFiles';
import './library.css';

/** Search results get the same one-tap filters here (the list itself comes filtered from the server). */
const key = (f: FileItem) => normalizeSearch(`${f.title} ${f.folder ?? ''}`);
const LOCAL: Record<Exclude<Only, ''>, (f: FileItem) => boolean> = {
  image: (f) => kindOf(f) === 'image', video: (f) => kindOf(f) === 'video', doc: (f) => kindOf(f) === 'pdf' || /\.(docx?|pptx?|xlsx?|txt|md|html?)$/i.test(f.title),
  approved: (f) => (f.folder ?? '').split('/')[0] === APPROVED, team: (f) => (f.folder ?? '').split('/')[0] === UPLOADS,
  logo: (f) => kindOf(f) !== 'video' && /\b(logo|logos|logotipo|isotipo|imagotipo|isologo)/.test(key(f)), manual: (f) => /(manual|brand ?book|guia de marca|lineamientos)/.test(key(f)),
  fonts: (f) => /\.(ttf|otf|woff2?)$/i.test(f.title) || /(fuente|tipografi|font)/.test(key(f)), product: (f) => kindOf(f) === 'image' && /(producto|product|empaque|packshot|bodegon)/.test(key(f)),
};
const ESS_ICON: Record<string, string> = { logo: 'spark', manual: 'file', fonts: 'pencil', product: 'grid' };

/** Files › «Todo»: every file of the brand in one grid, newest first, by month; folders are a filter, not a place to enter. */
export function AllFiles({ brandId, onFolder, version = 0 }: { brandId: string; onFolder: (path: string) => void; version?: number }) {
  const { t, lang } = useI18n();
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<Only>('');
  const [folder, setFolder] = useState('');
  const [preview, setPreview] = useState<FileItem | null>(null);
  const { res, error, more } = useAllFiles(brandId, only, folder, version);
  const hits = useSearchAll(brandId, q.trim(), true, version);
  const searching = hits !== null;
  const files = useMemo(() => (searching
    ? hits.filter((f) => (!only || LOCAL[only](f)) && (!folder || (f.folder ?? '') === folder || (f.folder ?? '').startsWith(`${folder}/`)))
    : res?.files ?? []), [searching, hits, res, only, folder]);
  const total = searching ? files.length : res?.total ?? 0;
  const thumbs = useThumbs(brandId, files.filter((f) => kindOf(f) === 'image' && previewKind(f.contentType)).map((f) => f.id));
  const locale = lang === 'es' ? 'es-CO' : 'en-US';
  // Newest first, one heading per month (search results keep their relevance order, in one group).
  const groups = useMemo(() => {
    if (searching) return [{ label: '', files }];
    const out: Array<{ label: string; files: FileItem[] }> = [];
    for (const f of files) {
      const label = f.mtimeMs ? new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(f.mtimeMs) : t('lib.undated');
      if (out.at(-1)?.label === label) out.at(-1)!.files.push(f); else out.push({ label, files: [f] });
    }
    return out;
  }, [files, searching, locale, t]);
  const folderName = (p: string) => { const top = p.split('/')[0]; return top === UPLOADS ? t('files.uploadsName') : top === APPROVED ? t('files.approvedName') : p.slice(p.lastIndexOf('/') + 1); };
  const open = (f: FileItem) => (previewKind(f.contentType) ? setPreview(f) : download(brandId, f.id));
  const pick = (o: Only) => setOnly((cur) => (cur === o ? '' : o));

  return (
    <section className="card lib col g20" aria-label={t('lib.viewAll')}>
      <label className="lib-search">
        <Icon name="search" size={20} />
        <input id="lib-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('lib.search')} aria-label={t('files.search')} />
      </label>

      {!q && (
        <div className="col g8">
          <p className="label">{t('lib.essentials')}</p>
          <div className="lib-ess">
            {ESSENTIALS.map((e) => (
              <button key={e} type="button" className={`lib-e lib-e-${e}${only === e ? ' is-on' : ''}`} aria-pressed={only === e} onClick={() => pick(e)}>
                <span className="lib-e-ico"><Icon name={ESS_ICON[e] as 'file'} size={18} /></span>
                <span className="col" style={{ minWidth: 0 }}><b>{t(`lib.e.${e}` as StringKey)}</b><small>{t('lib.count', { n: String(res?.essentials?.[e] ?? '–') })}</small></span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="lib-chips" role="group" aria-label={t('files.filter')}>
        {CHIPS.map((c) => (
          <button key={c || 'all'} type="button" className={`lib-chip${only === c ? ' is-on' : ''}`} aria-pressed={only === c} onClick={() => setOnly(c)}>{t(`lib.f.${c || 'all'}` as StringKey)}</button>
        ))}
        <span className="fx-select is-sm lib-folder">
          <select id="lib-folder" value={folder} onChange={(e) => setFolder(e.target.value)} aria-label={t('lib.folder')}>
            <option value="">{t('lib.anyFolder')}</option>
            {(res?.folders ?? []).map((f) => <option key={f.path} value={f.path}>{folderName(f.path)} · {f.files}</option>)}
          </select>
          <Icon name="chevronDown" size={14} />
        </span>
      </div>

      <p className="t-sm t-mute" role="status">{res || searching ? t('lib.count', { n: total.toLocaleString(locale) }) : ''}</p>

      {error ? (
        <div className="empty"><p className="t-mute">{t('files.actionError')}</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onFolder('')}>{t('lib.viewFolders')}</button></div>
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
                  <div key={f.id} className="lib-card">
                    <button type="button" className="lib-open" onClick={() => open(f)} title={f.title}>
                      <span className={`lib-th thumb ${thumbs[f.id] ? '' : thumbClass[kind]}`}>
                        {thumbs[f.id] ? <img src={thumbs[f.id]} alt="" loading="lazy" /> : <Icon name={kind === 'video' ? 'external' : kind === 'image' ? 'grid' : 'file'} size={28} className="ico" />}
                        {kind === 'video' && thumbs[f.id] && <span className="lib-play">▶</span>}
                        <span className="lib-ext">{extLabel(f)}</span>
                      </span>
                      <span className="lib-name">{f.title}</span>
                    </button>
                    {f.folder ? <button type="button" className="lib-tag" onClick={() => onFolder(f.folder!)} title={t('lib.openFolder')}><Icon name="folder" size={12} />{folderName(f.folder)}</button> : null}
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
