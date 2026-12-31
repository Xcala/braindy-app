import { useState } from 'react';
import { Button } from '../components/Button';
import { Fold } from '../components/Fold';
import { useI18n } from '../i18n/I18nProvider';
import type { VoiceInfo, VoiceUsage } from './api';
import { phoneLabel } from './api';
import { CallHistory } from './CallHistory';
import { VoiceForm } from './VoiceForm';
import { VoiceNumberPick } from './VoiceNumberPick';

/** The brand's voice agent: who answers and at what number, the month's minutes, its calls, and (NickMark) its settings. */
export function VoicePanel({ brandId, info, onChange }: { brandId: string; info: VoiceInfo; onChange: () => void }) {
  const { t } = useI18n();
  const [creating, setCreating] = useState(false);
  const { agent, usage, canEdit } = info;
  if (!agent) {
    if (!canEdit) return null;
    return (
      <section className="card col g16">
        <div className="row between g12 wrap">
          <div className="col g4"><h2 className="h3" style={{ margin: 0 }}>{t('voice.newTitle')}</h2><span className="t-sm t-mute">{t('voice.newSub')}</span></div>
          {!creating && <Button variant="primary" onClick={() => setCreating(true)} disabled={!info.connected}>{t('voice.create')}</Button>}
        </div>
        {!info.connected && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.err.not_connected')}</p>}
        {creating && <VoiceForm brandId={brandId} info={info} onSaved={() => { setCreating(false); onChange(); }} onCancel={() => setCreating(false)} />}
      </section>
    );
  }
  return (
    <div className="col g16">
      <section className="card col g24">
        <div className="row between g12 wrap">
          <div className="col g4">
            <h2 className="h2" style={{ margin: 0 }}>{agent.settings?.name ?? t('voice.agent')}</h2>
            <span className="t-sm t-mute">{agent.phone ? t('voice.answers', { phone: phoneLabel(agent.phone) }) : t('voice.noPhone')}</span>
          </div>
          <span className="chip" style={agent.active && agent.phone ? { background: 'var(--success-bg)', color: 'var(--success)' } : { background: 'var(--niebla)', color: 'var(--graphite)' }}>
            {t(agent.active && agent.phone ? 'voice.on' : 'voice.off')}</span>
        </div>
        <Usage usage={usage} />
      </section>
      <CallHistory brandId={brandId} />
      {canEdit && (
        <Fold title={t('voice.settings')} sub={t('voice.settingsSub')}>
          {!info.connected && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.err.not_connected')}</p>}
          <VoiceForm brandId={brandId} info={info} onSaved={onChange} />
          {info.connected && <VoiceNumberPick brandId={brandId} current={agent.phone} onSaved={onChange} />}
        </Fold>
      )}
    </div>
  );
}

function Usage({ usage }: { usage: VoiceUsage[] }) {
  const { t, lang } = useI18n();
  const [now, before] = usage;
  if (!now) return null;
  const name = (m: string) => new Date(`${m}-15T12:00:00Z`).toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { month: 'long', year: 'numeric' });
  const line = (u: VoiceUsage) => [t(u.calls === 1 ? 'voice.call1' : 'voice.calls', { n: u.calls }), u.extra ? t('voice.extra', { n: u.extra }) : '', u.credits != null ? t('voice.credits', { n: u.credits.toLocaleString(lang === 'es' ? 'es-CO' : 'en-US') }) : ''].filter(Boolean).join(' · ');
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
