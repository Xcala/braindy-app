import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { PageHeader } from '../components/PageHeader';
import { useBrands } from '../brands/BrandProvider';
import { FileExplorer } from '../assets/FileExplorer';
import { UploadButton } from '../assets/UploadButton';
import { useOpenFolder } from '../assets/openFolder';
import { canAddTo, UPLOADS } from '../assets/folderRules';
import { useBrandVersions } from '../brands/versions/useBrandVersions';
import { VersionBar } from '../brands/versions/VersionBar';
import { useVersionView } from '../brands/versions/versionView';
import { useI18n } from '../i18n/I18nProvider';
import { ShareLinks } from '../share/ShareLinks';
import { DeliveriesGallery } from '../assets/DeliveriesGallery';
import { AllFiles } from '../assets/AllFiles';

const VIEW_KEY = 'braindy.files.view';
const savedView = () => { try { return localStorage.getItem(VIEW_KEY) === 'folders' ? 'folders' : 'all'; } catch { return 'all'; } };
import '../accesses/apps.css';

/** My brand › Library (photos, videos, documents, what the client uploads) or › Deliveries (what NickMark delivered and the client approved). */
export function MyAssets({ deliveries = false }: { deliveries?: boolean }) {
  const { current } = useBrands();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const isAdmin = useAuth().profile?.role === 'admin';
  const versions = useBrandVersions(current?.id).list;
  const [ver, setVer] = useVersionView(current?.id, versions.map((v) => v.id));
  // Upload lands in the open folder when it may; otherwise in Uploads, which then opens so the files are in view.
  const [openPath, setOpenPath] = useOpenFolder(current?.id ?? '');
  // «Todo» (every file, newest first) is the default; «Por carpetas» is the classic explorer. A link to a folder or file opens the explorer.
  const [view, setViewState] = useState<'all' | 'folders'>(() => (params.get('folder') || params.get('file') ? 'folders' : savedView()));
  const [bump, setBump] = useState(0);
  const [start, setStart] = useState(params.get('folder') ?? '');
  const setView = (v: 'all' | 'folders') => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode */ } };
  const here = !!current && canAddTo(current, isAdmin)(openPath);
  if (!current) return <p className="t-mute">{t('brand.none')}</p>;

  return (
    <div className="col g32">
      <PageHeader title={t(deliveries ? 'sub.deliveries' : 'sub.library')} sub={t(deliveries ? 'assets.deliveriesTagline' : 'assets.tagline')}
        actions={!deliveries && <>{isAdmin && <ShareLinks brandId={current.id} />}<UploadButton brandId={current.id} folder={here ? openPath : undefined} label={here ? t('files.uploadHere') : undefined}
          onDone={() => { setBump((n) => n + 1); if (!here) setOpenPath(UPLOADS); }} /></>} />
      <VersionBar brand={current} versions={versions} viewing={ver} onView={setVer} work />
      {!deliveries && (
        <div className="seg lib-views" role="group" aria-label={t('lib.views')}>
          <button type="button" className={view === 'all' ? 'is-on' : ''} aria-pressed={view === 'all'} onClick={() => setView('all')}>{t('lib.viewAll')}</button>
          <button type="button" className={view === 'folders' ? 'is-on' : ''} aria-pressed={view === 'folders'} onClick={() => { setStart(openPath); setView('folders'); }}>{t('lib.viewFolders')}</button>
        </div>
      )}
      {deliveries
        ? <DeliveriesGallery brandId={current.id} brandName={current.name} startPath={params.get('folder') ?? undefined} />
        : view === 'all'
          ? <AllFiles brandId={current.id} version={bump} onFolder={(p) => { setStart(p); setOpenPath(p); setView('folders'); }} />
          : <FileExplorer brandId={current.id} brandName={current.name} startPath={start} hideApproved openId={params.get('file') ?? undefined} />}
    </div>
  );
}
