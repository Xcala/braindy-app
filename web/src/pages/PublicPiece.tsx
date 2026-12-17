import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useI18n } from '../i18n/I18nProvider';
import { LangToggle } from '../i18n/LangToggle';
import { BrandMark } from '../brands/BrandMark';
import { Icon } from '../components/Icon';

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

  const view = (f: F) => {
    if (!f.url) return null;
    if (f.contentType.startsWith('image/')) return <img src={f.url} alt={f.name} className="w-full rounded-2xl" style={{ background: '#fff' }} />;
    if (f.contentType.startsWith('video/')) return <video src={f.url} controls playsInline className="w-full rounded-2xl" style={{ background: '#000', maxHeight: '80vh' }} />;
    if (f.contentType.startsWith('audio/')) return <audio src={f.url} controls className="w-full" />;
    if (f.contentType === 'application/pdf') return <iframe src={f.url} title={f.name} className="w-full rounded-2xl" style={{ height: '80vh', border: 0, background: '#fff' }} />;
    if (f.contentType === 'text/html') return <iframe src={f.url} title={f.name} sandbox="allow-scripts allow-popups" className="w-full rounded-2xl" style={{ height: '80vh', border: 0, background: '#fff' }} />;
    return null;
  };
  return shell(
    <>
      <h1 className="h1" style={{ margin: 0 }}>{data.title}</h1>
      {data.files.map((f, i) => (
        <section key={i} className="col g8">
          {view(f)}
          <div className="card card-tight row between g12">
            <span className="row g8 min-w-0"><Icon name="file" size={16} /><span className="w7 truncate">{f.name}</span></span>
            <span className="row g8">
              {f.url && !view(f) && <a className="btn btn-secondary btn-sm" href={f.url} target="_blank" rel="noreferrer">{t('pv.open')}</a>}
              {f.download && <a className="btn btn-primary btn-sm" href={f.download}><Icon name="download" size={16} />{t('pv.download')}</a>}
            </span>
          </div>
        </section>
      ))}
      <p className="t-xs t-mute row g8"><img src="/brand/braindy-logo.svg" alt="" style={{ height: '1rem' }} />{t('pv.by')}</p>
    </>
  );
}
