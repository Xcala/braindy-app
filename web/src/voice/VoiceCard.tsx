import { Link } from 'react-router';
import { Icon } from '../components/Icon';
import { useI18n } from '../i18n/I18nProvider';
import { phoneLabel, type VoiceAgent } from './api';
import '../links/linkCard.css';

/** Whether it can be talked to now: by phone, or only from its link. */
export function VoiceChip({ agent }: { agent: VoiceAgent }) {
  const { t } = useI18n();
  const on = agent.active && (!!agent.phone || agent.kind === 'general');
  return <span className={`chip ${on ? 'c-approved' : 'c-draft'}`}>{t(!on ? 'voice.off' : agent.phone ? 'voice.on' : 'voice.ready')}</span>;
}

/** One voice agent among the brand's agents, like a site in Sites and apps. It opens its own page. */
export function VoiceCard({ agent }: { agent: VoiceAgent }) {
  const { t } = useI18n();
  const name = agent.name ?? t('voice.agent');
  const to = `/agents/${encodeURIComponent(agent.id)}`;
  return (
    <div className="deck lcard">
      <Link to={to} tabIndex={-1} aria-hidden="true" className="cover lc-shot" style={{ color: 'var(--azul)' }}><Icon name="mic" size={40} /></Link>
      <div className="body">
        <div className="row between g8" style={{ alignItems: 'flex-start' }}>
          <span className="col" style={{ minWidth: 0 }}>
            <span className="h3">{name}</span>
            <span className="t-xs t-mute">{t('voice.tag')}</span>
          </span>
          <VoiceChip agent={agent} />
        </div>
        {agent.purpose && <span className="t-sm">{agent.purpose}</span>}
        <span className="t-sm t-mute">{agent.phone ? t('voice.answers', { phone: phoneLabel(agent.phone) }) : t(agent.kind === 'general' ? 'voice.byLink' : 'voice.noPhone')}</span>
        <span className="t-sm t-mute">{t('voice.thisMonth', { calls: t(agent.calls === 1 ? 'voice.call1' : 'voice.calls', { n: agent.calls }), min: t('voice.min', { n: agent.minutes }) })}</span>
        <div className="row g8 lc-actions"><Link to={to} className="btn btn-primary btn-sm grow" aria-label={`${t('voice.open')} ${name}`}>{t('voice.open')}</Link></div>
      </div>
    </div>
  );
}
