import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { LangToggle } from '../i18n/LangToggle';
import { BrandMark } from '../brands/BrandMark';
import { Icon } from '../components/Icon';
import { PublicFile, showsInline } from '../requests/PublicFile';

const API_URL = import.meta.env.VITE_API_URL ?? '';
type F = { name: string; contentType: string; size: number | null; url: string | null; download: string | null };
type Data = { brand: { name: string; logoUrl: string | null }; title: string; files: F[] };

/** A piece shared by its brand with an open link (/v/{token}): no login, see it and download it. */
export function PublicPiece() {
  const { token = '' } = useParams();
  const { t } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    fetch(`${API_URL}/public/v/${encodeURIComponent(token)}`).then((r) => (r.ok ? r.json() : Promise.reject(r))).then(setData, () => setGone(true));
  }, [token]);
  useEffect(() => { if (data) document.title = `${data.title} · ${data.brand.name}`; }, [data]);

  const shell = (body: React.ReactNode) => (
    <div className="min-h-full" style={{ background: 'var(--niebla)' }}>
      <header className="row between g12" style={{ padding: '1rem 1.25rem' }}>
        {data ? <span className="row g8"><BrandMark brand={data.brand} /><span className="w7">{data.brand.name}</span></span> : <span />}
        <LangToggle />
      </header>
      <main className="mx-auto col g20 w-full max-w-[60rem] px-4 pb-16">{body}</main>
    </div>
  );
  if (gone) return shell(<div className="card col g8"><h1 className="h2">{t('pv.gone')}</h1><p className="t-mute">{t('pv.goneHint')}</p></div>);
  if (!data) return shell(<p className="t-mute" aria-busy="true">{t('common.loading')}…</p>);

  return shell(
    <>
      <h1 className="h1" style={{ margin: 0 }}>{data.title}</h1>
      {data.files.map((f, i) => (
        <section key={i} className="col g8">
          <PublicFile {...f} />
          <div className="card card-tight row between g12">
            <span className="row g8 min-w-0"><Icon name="file" size={16} /><span className="w7 truncate">{f.name}</span></span>
            <span className="row g8">
              {f.url && !showsInline(f.contentType) && <a className="btn btn-secondary btn-sm" href={f.url} target="_blank" rel="noreferrer">{t('pv.open')}</a>}
              {f.download && <a className="btn btn-primary btn-sm" href={f.download}><Icon name="download" size={16} />{t('pv.download')}</a>}
            </span>
          </div>
        </section>
      ))}
      <p className="t-xs t-mute row g8"><img src="/brand/braindy-logo.svg" alt="" style={{ height: '1rem' }} />{t('pv.by')}</p>
    </>
  );
}
