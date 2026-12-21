import { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useBrands } from '../brands/BrandProvider';
import { PageHeader } from '../components/PageHeader';
import { CricketEmpty } from '../components/CricketEmpty';
import { useI18n } from '../i18n/I18nProvider';
import { LinkGrid } from '../links/LinkGrid';
import { useBrandLinks } from '../links/useBrandLinks';
import { AgentPricing } from '../links/AgentPricing';

/** Agents (2026-12-08): the AI agents NickMark designs for the brand (WhatsApp, calls, web chat, team helpers). Each card opens the agent. */
export function MyAgents() {
  const { current } = useBrands();
  const { t } = useI18n();
  const isAdmin = useAuth().profile?.role === 'admin';
  const [adding, setAdding] = useState(false);
  const { links, loading } = useBrandLinks(current?.id, 'agents');
  if (!current) return <p className="t-mute">{t('brand.none')}</p>;
  return (
    <div className="col g32">
      <PageHeader title={t('sub.agents')} sub={t('agents.tagline')}
        actions={isAdmin && <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>+ {t('links.add')}</button>} />
      <LinkGrid brandId={current.id} section="agents" links={links} adding={adding} onAdding={setAdding} />
      {!loading && links.length === 0 && <CricketEmpty tab="agents" />}
      <AgentPricing />
    </div>
  );
}
