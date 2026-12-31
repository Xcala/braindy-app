import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { useBrands } from '../brands/BrandProvider';
import { Button } from '../components/Button';
import { PageHeader } from '../components/PageHeader';
import { CricketEmpty } from '../components/CricketEmpty';
import { useI18n } from '../i18n/I18nProvider';
import { LinkGrid } from '../links/LinkGrid';
import { useBrandLinks } from '../links/useBrandLinks';
import { AgentPricing } from '../links/AgentPricing';
import { useVoice } from '../voice/api';
import { VoiceCard } from '../voice/VoiceCard';
import { VoiceForm } from '../voice/VoiceForm';
import { VoicePlanCard } from '../voice/VoicePlanCard';

/** Agents (2026-12-08): the AI agents NickMark designs for the brand, one card each, like Sites and apps. A voice agent opens its own
 *  page (calls, settings); the others open their link. The voice plan is the brand's: its agents share the minutes. */
export function MyAgents() {
  const { current } = useBrands();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isAdmin = useAuth().profile?.role === 'admin';
  const [adding, setAdding] = useState(false);
  const [creating, setCreating] = useState(false);
  const { links, loading } = useBrandLinks(current?.id, 'agents');
  const voice = useVoice(current?.id);
  if (!current) return <p className="t-mute">{t('brand.none')}</p>;
  const info = voice.info;
  const agents = info?.agents ?? [];
  const suspended = info?.plan.status === 'suspended';
  return (
    <div className="col g32">
      <PageHeader title={t('sub.agents')} sub={t('agents.tagline')}
        actions={isAdmin && <>
          <Button onClick={() => setAdding(true)}>+ {t('links.add')}</Button>
          <Button variant="primary" onClick={() => setCreating(true)} disabled={!info?.connected || suspended}>+ {t('voice.create')}</Button>
        </>} />
      {params.get('plan') === 'ok' && info && info.plan.status !== 'active' && <p role="status" className="card card-tight t-sm" style={{ margin: 0 }}>{t('voice.plan.confirming')}</p>}
      {isAdmin && info && !info.connected && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('voice.err.not_connected')}</p>}
      {creating && info && (
        <section className="card col g16">
          <div className="col g4"><h2 className="h3" style={{ margin: 0 }}>{t('voice.newTitle')}</h2><span className="t-sm t-mute">{t('voice.newSub')}</span></div>
          <VoiceForm brandId={current.id} connected={!!info.connected} onSaved={(id) => navigate(`/agents/${encodeURIComponent(id)}`)} onCancel={() => setCreating(false)} />
        </section>
      )}
      {voice.failed && (isAdmin || current.hasVoice) && <p role="alert" className="t-sm t-mute">{t('voice.err.load')}</p>}
      <LinkGrid brandId={current.id} section="agents" links={links} adding={adding} onAdding={setAdding} before={agents.map((a) => <VoiceCard key={a.id} agent={a} />)} />
      {info && (agents.length > 0 || suspended) && <VoicePlanCard key={current.id} brandId={current.id} info={info} onChange={voice.reload} />}
      {!loading && !voice.loading && links.length === 0 && agents.length === 0 && !current.hasVoice && !creating && <CricketEmpty tab="agents" />}
      <AgentPricing />
    </div>
  );
}
