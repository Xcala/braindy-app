import { useState } from 'react';
import { Button } from '../components/Button';
import { useConfirm } from '../components/useConfirm';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { moneyLabel, payVoice, switchPlan, type VoiceInfo, type VoiceUsage } from './api';

const CHIP = { active: 'c-active', none: 'c-draft', canceled: 'c-draft', past_due: 'c-lost', suspended: 'c-lost' } as const;

/** The voice plan of the brand: this month's minutes (shared by its agents), whether it is paid, and the one action that matters now. */
export function VoicePlanCard({ brandId, info, onChange }: { brandId: string; info: VoiceInfo; onChange: () => void }) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dialog, ask] = useConfirm();
  const { plan, usage, canEdit } = info;
  const k = (s: string, v?: Record<string, string | number>) => t(`voice.plan.${s}` as StringKey, v);
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setFailed(false);
    try { await f(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const pay = () => run(async () => { window.location.assign((await payVoice(brandId, lang)).url); });
  const flip = async (action: 'suspend' | 'resume') => {
    if (action === 'suspend' && !(await ask({ title: k('suspendAsk'), body: k('suspendBody'), confirmLabel: k('suspend'), danger: true }))) return;
    await run(async () => { await switchPlan(brandId, action); onChange(); });
  };
  return (
    <section className="card col g16" aria-label={k('title')}>
      {dialog}
      <div className="row between g12 wrap">
        <div className="col g4">
          <h2 className="h3" style={{ margin: 0 }}>{k('title')}</h2>
          <span className="t-sm t-mute">{k('terms', { price: moneyLabel(plan.price, plan.cur), n: plan.included, extra: moneyLabel(plan.extra, plan.cur) })}</span>
        </div>
        <span className={`chip ${CHIP[plan.status]}`}>{k(`s.${plan.status}`)}</span>
      </div>
      <Usage usage={usage} />
      <p className="t-sm t-mute" style={{ margin: 0 }}>{k(`n.${plan.status}`)}</p>
      {failed && <p role="alert" className="t-sm" style={{ margin: 0, color: 'var(--danger)' }}>{k('failed')}</p>}
      <div className="row g12 wrap" style={plan.status === 'active' && !canEdit ? { display: 'none' } : undefined}>
        {plan.status !== 'active' && plan.canPay && <Button variant="primary" onClick={pay} disabled={busy}>{k(plan.status === 'none' || plan.status === 'canceled' ? 'start' : 'pay')}</Button>}
        {canEdit && <Button variant="ghost" size="sm" onClick={() => flip(plan.status === 'suspended' ? 'resume' : 'suspend')} disabled={busy}>{k(plan.status === 'suspended' ? 'resume' : 'suspend')}</Button>}
      </div>
    </section>
  );
}

function Usage({ usage }: { usage: VoiceUsage[] }) {
  const { t, lang } = useI18n();
  const [now, before] = usage;
  if (!now) return null;
  const locale = lang === 'es' ? 'es-CO' : 'en-US';
  const name = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  const line = (u: VoiceUsage) => [t(u.calls === 1 ? 'voice.call1' : 'voice.calls', { n: u.calls }), u.extra ? t('voice.extra', { n: u.extra }) : '', u.credits != null ? t('voice.credits', { n: u.credits.toLocaleString(locale) }) : ''].filter(Boolean).join(' · ');
  return (
    <div className="col g8">
      <div className="row between g12 wrap">
        <b>{t('voice.minutes', { used: now.minutes, included: now.included })}</b>
        <span className="t-sm t-mute">{name(now.month)} · {line(now)}</span>
      </div>
      <div className="bar" role="img" aria-label={t('voice.minutes', { used: now.minutes, included: now.included })}>
        <i style={{ width: `${Math.min(100, (now.minutes / Math.max(1, now.included)) * 100)}%` }} />
      </div>
      {before && before.calls > 0 && <span className="t-xs t-mute">{name(before.month)}: {t('voice.min', { n: before.minutes })} · {line(before)}</span>}
    </div>
  );
}
