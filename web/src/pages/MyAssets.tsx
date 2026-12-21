import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { PageHeader } from '../components/PageHeader';
import { useBrands } from '../brands/BrandProvider';
import { FileExplorer } from '../assets/FileExplorer';
import { UploadButton } from '../assets/UploadButton';
import { useBrandVersions } from '../brands/versions/useBrandVersions';
import { VersionBar } from '../brands/versions/VersionBar';
import { useVersionView } from '../brands/versions/versionView';
import { useI18n } from '../i18n/I18nProvider';
import { ShareLinks } from '../share/ShareLinks';
import { AllFiles } from '../assets/AllFiles';
import { Icon } from '../components/Icon';
import '../accesses/apps.css';

/** My brand › Library: every file of the brand in one view, newest first, with filters (2026-11-29: no browsing by folders).
 * NickMark keeps the folder tools (share with the client, rename, trash) behind «Administrar carpetas». */
export function MyAssets() {
  const { current } = useBrands();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const isAdmin = useAuth().profile?.role === 'admin';
  const versions = useBrandVersions(current?.id).list;
  const [ver, setVer] = useVersionView(current?.id, versions.map((v) => v.id));
  const [bump, setBump] = useState(0);
  const [manage, setManage] = useState(false);
  const [more, setMore] = useState(false);
  if (!current) return <p className="t-mute">{t('brand.none')}</p>;

  return (
    <div className="col g32">
      <PageHeader title={t('sub.library')} sub={t('assets.tagline')}
        actions={<>
          <UploadButton brandId={current.id} onDone={() => setBump((n) => n + 1)} />
          <button type="button" className="btn btn-secondary btn-icon" aria-expanded={more} aria-label={t('files.more')} title={t('files.more')} onClick={() => setMore((m) => !m)}><Icon name="more" /></button>
        </>} />
      {/* One button on the page (Upload); the rest (receive files, showcase, folder tools) sit under «⋯». */}
      {(more || manage) && (
        <div className="row g8 wrap">
          <ShareLinks brandId={current.id} />
          {isAdmin && <button type="button" className="btn btn-secondary" onClick={() => setManage((m) => !m)}>{t(manage ? 'lib.backToAll' : 'lib.manageFolders')}</button>}
        </div>
      )}
      <VersionBar brand={current} versions={versions} viewing={ver} onView={setVer} work />
      {manage
          ? <FileExplorer brandId={current.id} brandName={current.name} hideApproved />
          : <AllFiles brandId={current.id} version={bump} startFolder={params.get('folder') ?? ''} startOnly={params.get('only') ?? ''} openId={params.get('file') ?? undefined} onUploaded={() => setBump((n) => n + 1)} />}
    </div>
  );
}
