import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, type Timestamp } from 'firebase/firestore';
import { Link } from 'react-router';
import { db } from '../lib/firebase';
import { api } from '../lib/api';
import { useI18n } from '../i18n/I18nProvider';
import { useBrands } from '../brands/BrandProvider';
import type { BrandRequest, Version } from './types';
import { decide } from './api';
import './publish.css';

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
  const [day, setDay] = useState<'now' | 0 | 1 | 2 | 'other'>(1);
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
  const mode = day === 'now' ? 'now' : 'later';
  const when = useMemo(() => {
    const d = day === 'other' && custom ? new Date(`${custom}T00:00`) : new Date(Date.now() + (typeof day === 'number' ? day : 0) * 864e5);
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
      await api(`/v1/brands/${brandId}/requests/${r.id}/publish`, { method: 'POST', body: JSON.stringify({ when: mode === 'now' ? null : when.toISOString(), networks: picked, kind: story && picked.some((n) => n === 'instagram' || n === 'facebook') ? 'story' : 'feed', caption }) });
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
  const loc = lang === 'es' ? 'es-CO' : 'en-US';
  const hourLabel = (h: number) => new Date(2026, 0, 1, h).toLocaleTimeString(loc, { hour: 'numeric' });
  const dayLabel = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(loc, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(' de ', ' ');
  const storyNets = picked.filter((n) => n === 'instagram' || n === 'facebook');
  const where = picked.map((n) => NET[n] ?? n).join(', ');
  const today = new Date().toISOString().slice(0, 10);
  const late = mode === 'later' && when.getTime() < Date.now();
  // PB1–PB3 (2026-12-16, the button ran off the phone and day/hour were asked twice): three titled questions, the
  // «other day / other hour» pickers sit invisibly on their own chip, and a summary line above a short button.
  return (
    <div id="publicar" className="card card-tight col g12 pb-card">
      {head}
      {pending && <p className="t-xs t-mute" style={{ margin: 0 }}>{t('pub.approveToo')}</p>}
      {job?.state === 'failed' && <p className="t-sm" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{job.summary || t('pub.err')}</p>}
      <div className="col g8" role="group" aria-label={t('pub.whenLabel')}>
        <b className="pb-q">{t('pub.whenLabel')}</b>
        <div className="row g8 wrap">
          {(['now', 0, 1] as const).map((d) => <button key={d} type="button" className={chip(day === d)} aria-pressed={day === d} onClick={() => setDay(d)}>{d === 'now' ? t('pub.dNow') : t(`pub.d${d}` as 'pub.d0')}</button>)}
          <label className={`${chip(day === 'other')} pb-pick`}>
            {day === 'other' && custom ? dayLabel(custom) : t('pub.otherDay')}
            <input type="date" aria-label={t('pub.otherDay')} value={custom} min={today} onChange={(e) => { setCustom(e.target.value); if (e.target.value) setDay('other'); }} />
          </label>
        </div>
        {mode === 'later' && (
          <div className="row g8 wrap" role="group" aria-label={t('pub.hour')}>
            {HOURS.map((h) => <button key={h} type="button" className={chip(hour === h)} aria-pressed={hour === h} onClick={() => setHour(h)}>{hourLabel(h)}</button>)}
            <label className={`${chip(!HOURS.includes(hour))} pb-pick`}>
              {HOURS.includes(hour) ? t('pub.hOther') : hourLabel(hour)}
              <select aria-label={t('pub.otherHour')} value={hour} onChange={(e) => setHour(Number(e.target.value))}>
                {Array.from({ length: 18 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>
      <div className="col g8" role="group" aria-label={t('pub.where')}>
        <b className="pb-q">{t('pub.where')}</b>
        <div className="row g8 wrap">
          {nets.map((n) => { const on = picked.includes(n); return <button key={n} type="button" className={chip(on)} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== n) : [...picked, n])}>{on && <span aria-hidden="true">✓ </span>}{NET[n] ?? n}</button>; })}
        </div>
        {storyNets.length > 0 && (
          <label className="pb-switch t-sm">
            <input type="checkbox" role="switch" checked={story} onChange={(e) => setStory(e.target.checked)} /><span aria-hidden="true" />
            {t('pub.storyOn', { where: storyNets.map((n) => NET[n]).join(lang === 'es' ? ' y ' : ' and ') })}
          </label>
        )}
      </div>
      <div className="col g8">
        <b className="pb-q">{t('pub.caption')} <span className="t-mute" style={{ fontWeight: 500 }}>· {t('pub.optional')}</span></b>
        <textarea className="input" rows={2} maxLength={2200} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t('pub.captionHint')} aria-label={t('pub.caption')} />
      </div>
      {err && <p className="t-sm" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{err}</p>}
      <div className="pb-go">
        <p className="t-sm" style={{ margin: 0 }} aria-live="polite">
          {!picked.length ? t('pub.pickNet') : mode === 'now' ? t('pub.goesNow', { where }) : t('pub.goesOut', { when: fmt(when), where })}
        </p>
        <button type="button" className="btn btn-primary pb-btn" disabled={busy || !picked.length || late} onClick={send}>
          {pending ? t(mode === 'now' ? 'pub.okNowShort' : 'pub.okShort') : t(mode === 'now' ? 'pub.goNow' : 'pub.goShort')}
        </button>
      </div>
    </div>
  );
}
