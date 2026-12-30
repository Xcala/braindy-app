import { useEffect, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc, type Timestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../auth/AuthProvider';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import '../calendar/calendar.css';

type Step = { id: string; label: string; state: 'waiting' | 'running' | 'done' | 'failed'; summary?: string };
type Req = { state?: 'queued' | 'running' | 'done' | 'failed'; doneAt?: Timestamp; summary?: string; steps?: Step[] };

/** «Update everything» (admin only, 2026-12-04): leaves one request on the brand (syncRequests/all); the worker on NickMark's PC refreshes
 *  the website, social media, ads and sales portals one step at a time and writes each step's state, which this shows. */
export function RefreshAll({ brandId }: { brandId: string }) {
  const { t, lang } = useI18n();
  const { user, profile } = useAuth();
  const [s, setS] = useState<Req>({});
  const [err, setErr] = useState(false);
  useEffect(() => onSnapshot(doc(db, 'brands', brandId, 'syncRequests', 'all'), (d) => setS((d.data() as Req) ?? {}), () => setS({})), [brandId]);
  if (profile?.role !== 'admin') return null;
  const busy = s.state === 'queued' || s.state === 'running';
  const ask = async () => {
    if (!user || busy) return;
    setErr(false);
    try { await setDoc(doc(db, 'brands', brandId, 'syncRequests', 'all'), { at: serverTimestamp(), by: user.uid, state: 'queued' }); } catch { setErr(true); }
  };
  const when = s.doneAt?.toDate().toLocaleString(lang === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const steps = s.steps ?? [];
  const failed = steps.some((x) => x.state === 'failed');
  return (
    <div className="all-sync col g8 print:hidden">
      <div className="row g8 wrap items-center">
        <button type="button" className="btn btn-primary" style={{ height: '3rem' }} onClick={() => void ask()} disabled={busy} aria-busy={busy} title={t('all.hint')}>
          <svg className={busy ? 'cal-spin' : ''} viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5" /></svg>
          {t(busy ? 'all.busy' : 'all.btn')}
        </button>
        <span className={`t-xs ${err || failed ? 'cal-sync-bad' : 't-mute'}`} aria-live="polite">
          {err ? t('all.err') : s.state === 'queued' ? t('all.queued') : busy ? t('all.running') : when ? t('all.doneAt', { when }) : ''}
        </span>
      </div>
      {steps.length > 0 && (
        <ul className="all-steps col g4" aria-label={t('all.btn')}>
          {steps.map((x) => (
            <li key={x.id} className={`all-step is-${x.state} t-xs`}>
              <span className="all-dot" aria-hidden="true" />
              <span><strong>{x.label}</strong> · {t(`all.st.${x.state}` as StringKey)}{x.summary ? ` — ${x.summary}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
