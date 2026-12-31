import { Link, useNavigate, useParams } from 'react-router';
import { useState } from 'react';
import { useBrands } from '../brands/BrandProvider';
import { Button } from '../components/Button';
import { Fold } from '../components/Fold';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toaster';
import { useConfirm } from '../components/useConfirm';
import { useI18n } from '../i18n/I18nProvider';
import type { StringKey } from '../i18n/strings';
import { deleteVoice, phoneLabel, talkUrl, useVoice } from '../voice/api';
import { CallHistory } from '../voice/CallHistory';
import { VoiceChip } from '../voice/VoiceCard';
import { VoiceForm, errorKey } from '../voice/VoiceForm';
import { VoiceNumberPick } from '../voice/VoiceNumberPick';

/** One voice agent: who it is and where it answers, every call it took, and (NickMark) its settings. */
export function VoiceAgentPage() {
  const { agentId = '' } = useParams();
  const { current } = useBrands();
  const { t } = useI18n();
  const navigate = useNavigate();
  const toast = useToast();
  const [dialog, ask] = useConfirm();
  const [error, setError] = useState<StringKey | null>(null);
  const { info, failed, loading, reload } = useVoice(current?.id);
  if (!current) return <p className="t-mute">{t('brand.none')}</p>;
  const back = <Link to="/agents" className="btn-text row g4" style={{ alignSelf: 'flex-start' }}><Icon name="chevronLeft" size={16} />{t('sub.agents')}</Link>;
  const agent = info?.agents.find((a) => a.id === agentId);
  if (!agent) return <div className="col g16">{back}<p className="t-mute" role={failed ? 'alert' : undefined}>{t(loading ? 'voice.loading' : failed ? 'voice.err.load' : 'voice.notFound')}</p></div>;
  const name = agent.name ?? t('voice.agent');
  const remove = async () => {
    if (!(await ask({ title: t('voice.deleteAsk', { name }), body: t('voice.deleteBody'), confirmLabel: t('voice.delete'), danger: true }))) return;
    try { await deleteVoice(current.id, agent.id); toast({ text: t('voice.deleted', { name }) }); navigate('/agents'); } catch (e) { setError(errorKey(e)); }
  };
  return (
    <div className="col g24">
      {dialog}
      {back}
      <header className="pagehead">
        <div className="col g8 pagehead-text">
          <div className="row g12 wrap"><h1 className="h1" style={{ margin: 0 }}><span className="w9">{name}.</span></h1><VoiceChip agent={agent} /></div>
          <p className="t-md t-mute" style={{ margin: 0 }}>{[t('voice.tag'), agent.phone ? t('voice.answers', { phone: phoneLabel(agent.phone) }) : t(agent.kind === 'general' ? 'voice.byLink' : 'voice.noPhone')].join(' · ')}</p>
          {agent.purpose && <p className="t-sm t-mute" style={{ margin: 0 }}>{agent.purpose}</p>}
        </div>
        {agent.active && <div className="pagehead-actions"><a className="btn btn-secondary" href={talkUrl(agent.id)} target="_blank" rel="noopener noreferrer"><Icon name="mic" size={18} />{t('voice.talk')}</a></div>}
      </header>
      <section className="card row g24 wrap" aria-label={t('voice.month')}>
        <span className="col g4"><span className="label">{t('voice.month')}</span><b className="h2">{t(agent.calls === 1 ? 'voice.call1' : 'voice.calls', { n: agent.calls })}</b></span>
        <span className="col g4"><span className="label">{t('voice.used')}</span><b className="h2">{t('voice.min', { n: agent.minutes })}</b></span>
      </section>
      <CallHistory brandId={current.id} agentId={agent.id} />
      {info!.canEdit && (
        <Fold title={t('voice.settings')} sub={t('voice.settingsSub')}>
          {!info!.connected && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.err.not_connected')}</p>}
          <VoiceForm brandId={current.id} connected={!!info!.connected} agent={agent} onSaved={reload} />
          {info!.connected && <VoiceNumberPick brandId={current.id} agentId={agent.id} current={agent.phone} onSaved={reload} />}
          {info!.connected && !agent.locked && <div><Button variant="danger" size="sm" onClick={remove}>{t('voice.delete')}</Button></div>}
          {error && <p role="alert" className="t-sm" style={{ margin: 0, color: 'var(--danger)' }}>{t(error)}</p>}
        </Fold>
      )}
    </div>
  );
}
