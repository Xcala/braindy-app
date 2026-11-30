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
import { DeliveriesGallery } from '../assets/DeliveriesGallery';
import { AllFiles } from '../assets/AllFiles';
import '../accesses/apps.css';

/** My brand › Library: every file of the brand in one view, newest first, with filters (2026-11-29: no browsing by folders).
 * NickMark keeps the folder tools (share with the client, rename, trash) behind «Administrar carpetas». › Deliveries: what was delivered and approved. */
export function MyAssets({ deliveries = false }: { deliveries?: boolean }) {
  const { current } = useBrands();
  const { t } = useI18n();
  const [params] = useSearchParams();
  const isAdmin = useAuth().profile?.role === 'admin';
  const versions = useBrandVersions(current?.id).list;
  const [ver, setVer] = useVersionView(current?.id, versions.map((v) => v.id));
  const [bump, setBump] = useState(0);
  const [manage, setManage] = useState(false);
  if (!current) return <p className="t-mute">{t('brand.none')}</p>;
  const toggle = isAdmin && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setManage((m) => !m)}>{t(manage ? 'lib.backToAll' : 'lib.manageFolders')}</button>;

  return (
    <div className="col g32">
      <PageHeader title={t(deliveries ? 'sub.deliveries' : 'sub.library')} sub={t(deliveries ? 'assets.deliveriesTagline' : 'assets.tagline')}
        actions={!deliveries && <>{isAdmin && <ShareLinks brandId={current.id} />}{toggle}<UploadButton brandId={current.id} onDone={() => setBump((n) => n + 1)} /></>} />
      <VersionBar brand={current} versions={versions} viewing={ver} onView={setVer} work />
      {deliveries
        ? <DeliveriesGallery brandId={current.id} brandName={current.name} startPath={params.get('folder') ?? undefined} />
        : manage
          ? <FileExplorer brandId={current.id} brandName={current.name} hideApproved />
          : <AllFiles brandId={current.id} version={bump} startFolder={params.get('folder') ?? ''} openId={params.get('file') ?? undefined} />}
    </div>
  );
}
