import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { draftApi, type BrandDraft, type DraftHas } from './api';
import './intake.css';

/** Mi marca · admin: the draft made from the client's site and files. Each part is ticked or not, then approved. */
export function DraftReview({ brandId }: { brandId: string }) {
  const { t } = useI18n();
  const [d, setD] = useState<BrandDraft | null>(null);
  const [has, setHas] = useState<DraftHas | null>(null);
  const [on, setOn] = useState({ logos: false, typography: false, voice: false, colors: false });
  const [off, setOff] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => draftApi.get(brandId).then((r) => {
    setD(r.draft); setHas(r.has ?? null); setOff([]);
    // What Mi marca already has starts unticked: approving replaces it.
    if (r.draft && r.has) setOn({ logos: !r.has.logos && !!(r.draft.logos.primary || r.draft.logos.icon), colors: !r.has.colors && r.draft.colors.length > 0, typography: !r.has.typography && r.draft.typography.length > 0, voice: !r.has.voice && !!r.draft.voice });
  }, () => setD(null)), [brandId]);
  useEffect(() => { setMsg(''); void load(); }, [load]);
  if (!d) return msg ? <p className="card t-sm" role="status" style={{ margin: 0 }}>{msg}</p> : null;

  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); setMsg(''); try { await fn(); await load(); setMsg(ok); } catch { setMsg(t('ob.a.error')); } finally { setBusy(false); } };
  const part = (k: keyof typeof on, show: boolean, body: ReactNode) => show && (
    <div className="in-part">
      <label className="row g8 w7"><input type="checkbox" checked={on[k]} onChange={(e) => setOn({ ...on, [k]: e.target.checked })} />{t(`in.d.${k}`)}{has?.[k] && <span className="t-xs t-mute">{t('in.d.replaces')}</span>}</label>
      {body}
    </div>
  );
  const colors = d.colors.filter((c) => !off.includes(c));
  const any = on.logos || on.typography || on.voice || (on.colors && colors.length > 0);
  return (
    <section className="card col g16 in-draft" aria-labelledby="in-draft">
      <div className="col g4"><h2 id="in-draft" className="h3" style={{ margin: 0 }}>{t('in.d.title')}</h2>
        <p className="t-sm t-mute" style={{ margin: 0 }}>{t('in.d.lead', { from: d.sources.map((s) => t(`in.d.from.${s as 'site' | 'logo' | 'manual'}`)).join(', ') })}</p></div>
      {part('logos', !!(d.logos.primary || d.logos.icon), <div className="row g12 wrap">{[d.logos.primary, d.logos.icon].map((u) => u && <img key={u} src={u} alt="" className="in-logo" />)}</div>)}
      {part('colors', d.colors.length > 0, (
        <div className="col g6"><div className="row g8 wrap">{d.colors.map((c) => (
          <button key={c} type="button" className={`in-color${off.includes(c) ? ' is-off' : ''}`} aria-pressed={!off.includes(c)} onClick={() => setOff((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}><i style={{ background: c }} />{c}</button>
        ))}</div><span className="t-xs t-mute">{t('in.d.colorsHint')}</span></div>))}
      {part('typography', d.typography.length > 0, <p style={{ margin: 0 }}>{d.typography.map((f) => `${f.fontFamily} (${f.role})`).join(' · ')}</p>)}
      {part('voice', !!d.voice, (
        <div className="col g4"><span>{d.voice?.essence?.title}</span><span className="t-sm t-mute">{d.voice?.essence?.description}</span>
          {!!d.voice?.howItSounds?.is?.length && <span className="t-sm">{t('in.d.sounds', { list: d.voice.howItSounds.is.join(', ') })}</span>}</div>))}
      <div className="row g8 wrap">
        <button className="btn btn-primary" disabled={busy || !any} onClick={() => run(() => draftApi.approve(brandId, { logos: on.logos, colors: on.colors ? colors : [], typography: on.typography ? d.typography.map((f) => f.fontFamily) : [], voice: on.voice }), t('in.d.ok'))}>{t('in.d.approve')}</button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => draftApi.dismiss(brandId), t('in.d.dismissed'))}>{t('in.d.dismiss')}</button>
      </div>
      {msg && <p className="t-sm" role="status" style={{ margin: 0 }}>{msg}</p>}
    </section>
  );
}
