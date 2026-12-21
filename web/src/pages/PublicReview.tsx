import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { signInWithCustomToken } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { PublicFile, showsInline } from '../requests/PublicFile';
import { useI18n } from '../i18n/I18nProvider';
import { LangToggle } from '../i18n/LangToggle';
import { BrandMark } from '../brands/BrandMark';
import { publicReviewApi, type PublicReview as Data } from '../review/api';
import { VersionNotes } from '../requests/VersionNotes';
import { Scan } from '../components/Scan';
import { EditableTitle } from '../requests/EditableTitle';

const BRAIN: Record<string, string> = { researcher: 'Researcher', marketer: 'Marketer', creator: 'Creator', builder: 'Builder' };

/** Review by link (design 31): one delivery, one person, approve or ask for changes. No login. */
export function PublicReview() {
  const { token = '' } = useParams();
  const { t, lang } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [fail, setFail] = useState<'not_found' | 'expired' | null>(null);
  const [changes, setChanges] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'approved' | 'changes_requested' | null>(null);
  const [error, setError] = useState(false);
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [entering, setEntering] = useState<'no' | 'trying' | 'failed'>('no');
  const full = data ? `/requests/${data.requestId}?brand=${data.brandId}` : '';
  // Signed in already: the full request, with the app around it (12-16: «no navigation, very odd on the iPhone»).
  useEffect(() => { if (data && user) navigate(full, { replace: true }); }, [data, user]); // eslint-disable-line react-hooks/exhaustive-deps
  // Sent to their own WhatsApp: the link signs them in, so they do not log in every time.
  useEffect(() => {
    if (!data || user || loading || !data.canEnter || entering !== 'no') return;
    setEntering('trying');
    publicReviewApi.enter(token).then((ct) => signInWithCustomToken(auth, ct)).catch(() => setEntering('failed'));
  }, [data, user, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    publicReviewApi.load(token).then(setData).catch((e: { status?: number }) => setFail(e.status === 410 ? 'expired' : 'not_found'));
  }, [token]);

  async function decide(state: 'approved' | 'changes_requested') {
    setBusy(true); setError(false);
    try { await publicReviewApi.decide(token, state, note.trim()); setDone(state); }
    catch { setError(true); } finally { setBusy(false); }
  }

  const shell = (body: React.ReactNode) => (
    <div className="min-h-full" style={{ background: 'var(--niebla)' }}>
      <header className="row between g12" style={{ padding: '1rem 1.25rem' }}>
        <img src="/brand/braindy-logo.svg" alt="Braindy" style={{ height: '1.5rem' }} />
        <LangToggle />
      </header>
      <main className="mx-auto col g20 w-full max-w-[45rem] px-4 pb-16">{body}</main>
    </div>
  );

  if (fail) return shell(<div className="card col g8"><h1 className="h2">{t(fail === 'expired' ? 'rev.expired' : 'rev.notFound')}</h1><p className="t-mute">{t('rev.askNew')}</p></div>);
  if (!data || user || entering === 'trying') return shell(<p className="t-mute" aria-busy="true">{t(entering === 'trying' ? 'rev.entering' : 'common.loading')}…</p>);

  const until = new Date(data.expiresAt).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { month: 'long', day: 'numeric' });
  const decided = done ?? (data.used ? data.version.approval?.state : null);
  const brain = BRAIN[data.version.brain ?? data.request.leadBrain] ?? 'Braindy';

  return shell(
    <>
      <p className="t-xs t-mute" role="note">{t('rev.scope', { date: until })}</p>
      <div className="row g12"><span className="sel" style={{ border: 0, padding: 0, height: 'auto', background: 'none' }}><BrandMark brand={data.brand} /></span><span className="w7">{data.brand.name}</span></div>
      <div className="col g4">
        <EditableTitle brandId="" requestId={token} title={data.request.title} canEdit headingClass="h1"
          onSave={async (title) => { await publicReviewApi.rename(token, title); setData((d) => d && { ...d, request: { ...d.request, title } }); }} />
        <p className="t-mute">{t('home.version', { n: data.version.n })} · {data.request.approvalLevel === 'nicolas' ? t('req.madeByReviewed') : t('req.madeBy', { brain })}</p>
      </div>
      <div className="col g12">
        {data.version.files.map((f, i) => f.url && showsInline(f.contentType)
          ? <div key={i} className="col g4"><PublicFile {...f} /><span className="t-xs t-mute truncate">{f.name}</span></div>
          : <a key={i} className="card row between g12" href={f.url ?? '#'} target="_blank" rel="noreferrer"><span className="w7 truncate">{f.name}</span><span className="t-sm">{t('rev.openFile')}</span></a>)}
      </div>
      {data.version.notes && <VersionNotes text={data.version.notes} />}
      {data.version.reason && (
        <div className="card col g4"><p className="label">{t('req.whyItWorks')}</p><Scan text={data.version.reason} points tone="ink" /></div>
      )}
      {decided ? (
        <div className="card col g8" role="status">
          <h2 className="h3">{t(decided === 'approved' ? 'rev.doneApproved' : 'rev.doneChanges')}</h2>
          <p className="t-sm t-mute">{t('rev.doneBody')}</p>
        </div>
      ) : changes ? (
        <div className="card col g12">
          <label className="field"><span className="w7">{t('rev.whatToChange')}</span>
            <textarea className="input" rows={4} value={note} onChange={(e) => setNote(e.target.value)} style={{ height: 'auto', paddingTop: '0.625rem' }} autoFocus /></label>
          <div className="row g12 wrap">
            <button className="btn btn-primary" disabled={busy || !note.trim()} onClick={() => decide('changes_requested')}>{t('rev.sendChanges')}</button>
            <button className="btn btn-ghost" onClick={() => setChanges(false)}>{t('common.cancel')}</button>
          </div>
        </div>
      ) : (
        <div className="row g12 wrap">
          <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => decide('approved')}>{t('rev.approve')}</button>
          <button className="btn btn-secondary btn-lg" onClick={() => setChanges(true)}>{t('rev.requestChanges')}</button>
        </div>
      )}
      {error && <p className="t-sm" role="alert" style={{ color: 'var(--danger)' }}>{t('rev.decideError')}</p>}
      <Link to="/login" state={{ from: full }} className="btn btn-secondary btn-block">{t('rev.signIn')}</Link>
      <p className="t-xs t-mute">{t('rev.fullApp')}</p>
    </>
  );
}
