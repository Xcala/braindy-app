import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, type Timestamp } from 'firebase/firestore';
import { Link } from 'react-router';
import { db } from '../lib/firebase';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import { useBrands } from '../brands/BrandProvider';
import type { BrandRequest, Version } from './types';
import { decide } from './api';

type Job = { state: 'queued' | 'running' | 'scheduled' | 'failed'; when: Timestamp | null; networks: string[]; summary?: string };
const NET: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', linkedin: 'LinkedIn', youtube: 'YouTube', pinterest: 'Pinterest', threads: 'Threads', twitter: 'X', gmb: 'Google' };
const HOURS = [9, 12, 18, 20];
/** A photo or a video, by its type or, when the upload did not record one (connector uploads), by its name. */
export const isMedia = (f: { contentType?: string; name?: string }) =>
  /^(image|video)\//.test(f.contentType ?? '') || /\.(jpe?g|png|webp|gif|heic|avif|mp4|mov|m4v|webm)$/i.test(f.name ?? '');

/** After approving a photo or video: publish it now or pick a day and hour, without leaving the request. Metricool
 *  publishes it (the worker schedules it there); the calendar shows it next. Only brands connected to Metricool. */
export function PublishCard({ brandId, r, v }: { brandId: string; r: BrandRequest; v?: Version }) {
  const { t, lang } = useI18n();
  const nets = useBrands().brands.find((b) => b.id === brandId)?.socialNetworks ?? [];
  const [job, setJob] = useState<Job | null | undefined>(undefined);
  const [mode, setMode] = useState<'now' | 'later'>('later');
  const [day, setDay] = useState(1);
  const [custom, setCustom] = useState('');
  const [hour, setHour] = useState(18);
  const [picked, setPicked] = useState<string[]>([]);
  const [story, setStory] = useState(false);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => onSnapshot(doc(db, 'brands', brandId, 'publishRequests', r.id), (s) => setJob(s.exists() ? (s.data() as Job) : null), () => setJob(null)), [brandId, r.id]);
  useEffect(() => { setPicked(nets.filter((n) => ['instagram', 'facebook', 'tiktok'].includes(n))); }, [nets.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const media = (v?.files ?? []).some(isMedia);
  const when = useMemo(() => {
    const d = custom ? new Date(`${custom}T00:00`) : new Date(Date.now() + day * 864e5);
    d.setHours(hour, 0, 0, 0);
    return d;
  }, [day, custom, hour]);
  const fmt = (d: Date) => d.toLocaleString(lang === 'es' ? 'es-CO' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  // Delivered and waiting (12-16, Nicolas: «the delivered pieces have no schedule button»): approve and schedule in one tap.
  const pending = r.status === 'to_approve' && !!v && v.id === r.latestVersion;
  if (!nets.length || !media || !(pending || ['approved', 'published'].includes(r.status)) || job === undefined) return null;

  async function send() {
    setBusy(true); setErr('');
    try {
      if (pending && v) await decide(brandId, r.id, v.id, 'approved');
      await api(`/v1/brands/${brandId}/requests/${r.id}/publish`, { method: 'POST', body: JSON.stringify({ when: mode === 'now' ? null : when.toISOString(), networks: picked, kind: story ? 'story' : 'feed', caption }) });
    } catch { setErr(t('pub.err')); } finally { setBusy(false); }
  }
  async function undo() { setBusy(true); try { await api(`/v1/brands/${brandId}/requests/${r.id}/publish`, { method: 'DELETE' }); } catch { /* already in Metricool */ } finally { setBusy(false); } }

  const head = <p className="scan-head" style={{ margin: 0 }}>{t('pub.title')}</p>;
  if (job && job.state !== 'failed') {
    const where = job.networks.map((n) => NET[n] ?? n).join(', ');
    return (
      <div id="publicar" className="card card-tight col g8" role="status">
        {head}
        <p className="t-sm" style={{ margin: 0 }}>
          {job.state === 'scheduled' ? (job.when ? t('pub.scheduled', { when: fmt(job.when.toDate()), where }) : t('pub.sent', { where })) : t('pub.working', { where })}
        </p>
        <div className="row g12 wrap">
          <Link to="/calendar" className="t-sm">{t('pub.seeCal')}</Link>
          {job.state === 'queued' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={undo}>{t('pub.undo')}</button>}
        </div>
      </div>
    );
  }
  const chip = (on: boolean) => `btn btn-sm ${on ? 'btn-primary' : 'btn-secondary'}`;
  return (
    <div id="publicar" className="card card-tight col g12">
      {head}
      {pending && <p className="t-xs t-mute" style={{ margin: 0 }}>{t('pub.approveToo')}</p>}
      {job?.state === 'failed' && <p className="t-sm" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{job.summary || t('pub.err')}</p>}
      <div className="row g8 wrap" role="group" aria-label={t('pub.whenLabel')}>
        <button type="button" className={chip(mode === 'now')} aria-pressed={mode === 'now'} onClick={() => setMode('now')}>{t('pub.now')}</button>
        <button type="button" className={chip(mode === 'later')} aria-pressed={mode === 'later'} onClick={() => setMode('later')}>{t('pub.later')}</button>
      </div>
      {mode === 'later' && (
        <div className="col g8">
          <div className="row g8 wrap" role="group" aria-label={t('pub.day')}>
            {[0, 1, 2].map((n) => <button key={n} type="button" className={chip(!custom && day === n)} aria-pressed={!custom && day === n} onClick={() => { setCustom(''); setDay(n); }}>{t(`pub.d${n}` as 'pub.d0')}</button>)}
            <input type="date" className="input" style={{ width: 'auto' }} aria-label={t('pub.otherDay')} value={custom} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setCustom(e.target.value)} />
          </div>
          <div className="row g8 wrap" role="group" aria-label={t('pub.hour')}>
            {HOURS.map((h) => <button key={h} type="button" className={chip(hour === h)} aria-pressed={hour === h} onClick={() => setHour(h)}>{fmt(new Date(2026, 0, 1, h)).split(', ').pop()}</button>)}
            <select className="input" style={{ width: 'auto' }} aria-label={t('pub.otherHour')} value={hour} onChange={(e) => setHour(Number(e.target.value))}>
              {Array.from({ length: 18 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{fmt(new Date(2026, 0, 1, h)).split(', ').pop()}</option>)}
            </select>
          </div>
        </div>
      )}
      <div className="row g8 wrap" role="group" aria-label={t('pub.where')}>
        {nets.map((n) => { const on = picked.includes(n); return <button key={n} type="button" className={chip(on)} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== n) : [...picked, n])}>{NET[n] ?? n}</button>; })}
        <label className="row g4 t-sm"><input type="checkbox" checked={story} onChange={(e) => setStory(e.target.checked)} />{t('pub.story')}</label>
      </div>
      <textarea className="input" rows={2} maxLength={2200} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('pub.captionPh')} aria-label={t('pub.caption')} />
      {err && <p className="t-sm" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{err}</p>}
      <button type="button" className="btn btn-primary self-start" disabled={busy || !picked.length || (mode === 'later' && when.getTime() < Date.now())} onClick={send}>
        {t(pending ? (mode === 'now' ? 'pub.okNow' : 'pub.okLater') : (mode === 'now' ? 'pub.goNow' : 'pub.goLater'), { when: fmt(when) })}
      </button>
    </div>
  );
}
