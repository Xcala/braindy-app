import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useBrands } from '../brands/BrandProvider';
import { BrandMark } from '../brands/BrandMark';
import { useI18n } from '../i18n/I18nProvider';
import { dayLabel } from '../lib/dates';
import { projectsApi, type Mine, type Project } from './api';
import './intake.css';

/** Today · Projects: per client, what waits for NickMark, what waits for the client, and the next delivery. */
export function ProjectsCard() {
  const { t } = useI18n();
  const [list, setList] = useState<Project[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = () => projectsApi.list().then((r) => { setList(r.projects); setFailed(false); }, () => setFailed(true));
  useEffect(() => { void load(); }, []);
  if (failed) return <p className="card t-sm t-mute" style={{ margin: 0 }}>{t('in.p.error')}</p>;
  if (!list?.length) return null;
  return (
    <section className="card col g8" aria-labelledby="in-projects">
      <h2 id="in-projects" className="h3" style={{ margin: 0 }}>{t('in.p.title')}</h2>
      {list.map((p) => <Row key={p.brandId} p={p} reload={load} />)}
    </section>
  );
}

function Row({ p, reload }: { p: Project; reload: () => void }) {
  const { t, lang } = useI18n();
  const { brands, select } = useBrands();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const b = brands.find((x) => x.id === p.brandId);
  const late = Math.max(0, ...p.owed.map((o) => o.late));
  const act = (fn: () => Promise<unknown>) => { setBusy(true); setErr(false); fn().then(reload, () => setErr(true)).finally(() => setBusy(false)); };
  const go = (to: string, label: string) => <Link to={to} onClick={() => select(p.brandId)} className="btn btn-secondary btn-sm">{label}</Link>;
  const does = (label: string, fn: () => Promise<unknown>) => <button className="btn btn-secondary btn-sm" disabled={busy} onClick={() => act(fn)}>{label}</button>;
  const action = (m: Mine) => {
    switch (m.kind) {
      case 'setup': return does(t('in.p.retry'), () => projectsApi.setup(p.brandId));
      case 'billing': return go('/plan?tab=payments', t('in.p.review'));
      case 'billingFix': return <>{go('/plan?tab=payments', t('in.p.create'))}{does(t('in.p.doneBtn'), () => projectsApi.billingSeen(p.brandId))}</>;
      case 'identity': return go('/brand', t('in.p.review'));
      case 'inviteSite': return does(t('in.p.accepted'), () => projectsApi.accepted(p.brandId, 'site'));
      case 'inviteDomain': return does(t('in.p.accepted'), () => projectsApi.accepted(p.brandId, 'domain'));
      default: return go(`/requests/${m.requestId}`, t('in.p.open'));
    }
  };
  return (
    <div className="in-proj">
      <div className="row between g12 wrap">
        <span className="row g8 w7">{b && <span className="sel" style={{ border: 0, height: "auto", padding: 0, background: "none" }}><BrandMark brand={b} /></span>}{b?.name ?? p.brandId}</span>
        {p.started && <span className="t-sm t-mute">{t('in.p.progress', { done: p.done, total: p.total })}{p.next?.dueDate ? ` · ${t('in.p.next', { title: p.next.title, day: dayLabel(p.next.dueDate, lang) })}` : ''}</span>}
      </div>
      {p.mine.map((m, i) => <div key={i} className="row between g8 wrap in-line"><span className="t-sm">{t(`in.p.m.${m.kind}`, { title: m.title ?? '' })}</span><span className="row g6 wrap">{action(m)}</span></div>)}
      {p.owed.length > 0 && <p className="t-sm in-line" style={{ margin: 0 }}><b>{t('in.p.client')}</b> {p.owed.map((o) => t(`in.p.o.${o.kind}`, { title: o.title })).join(', ')}.{' '}
        <span style={late ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>{late ? t(late === 1 ? 'in.p.lateBy1' : 'in.p.lateBy', { n: late }) : t('in.p.until', { day: dayLabel(p.owed.map((o) => o.deadline).sort()[0]!, lang) })}</span></p>}
      {p.started && (p.delayDays > 0 || p.owed.length > 0 || p.remindersOff) && (
        <div className="row between g8 wrap t-xs t-mute"><span>{p.delayDays > 0 ? t(p.delayDays === 1 ? 'in.p.moved1' : 'in.p.moved', { n: p.delayDays }) : ''}</span>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(() => projectsApi.reminders(p.brandId, p.remindersOff))}>{t(p.remindersOff ? 'in.p.remOn' : 'in.p.remOff')}</button></div>
      )}
      {err && <p className="t-sm" role="alert" style={{ margin: 0, color: 'var(--danger)' }}>{t('ob.a.error')}</p>}
    </div>
  );
}
