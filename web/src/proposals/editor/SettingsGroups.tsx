import type { ReactNode } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useI18n } from '../../i18n/I18nProvider';
import type { Proposal } from '../types';
import { ProposalForm } from '../ProposalForm';
import { OfferForm } from '../offer/OfferForm';
import { ProposalFiles } from '../ProposalFiles';
import { ProposalCases } from '../cases/ProposalCases';
import { ProposalLogos } from '../cases/ProposalLogos';
import { BlocksForm } from '../blocks/BlocksForm';
import { LevelsForm } from '../blocks/LevelsForm';
import { defaultLevels } from '../blocks/levels';
import { audienceLabel } from '../NewProposalDialog';
import { projectTotal, type Offer } from '../offer/catalog';
import { shortMoney } from './readiness';

export type GroupKey = 'client' | 'content' | 'price';

/** Ajustes in three foldable groups, each with its summary in one line (Nicolas, 2026-12-13): Cliente, Contenido, Precio. */
export function SettingsGroups({ p, open, onToggle }: { p: Proposal; open: GroupKey[]; onToggle: (g: GroupKey, on: boolean) => void }) {
  const { lang } = useI18n();
  const L = (es: string, en: string) => (lang === 'es' ? es : en);
  const offer = (p.options as Record<string, unknown> | undefined)?.offer as Offer | undefined;
  const cur = p.levels?.currency ?? p.currency ?? 'cop';
  const plang = p.lang ?? 'es';

  const client = [p.prospect?.company || L('Sin empresa', 'No company'), audienceLabel(p.audience, lang), p.prospect?.name || L('sin contacto', 'no contact')].join(' · ');
  const blocksOn = (p.blocks ?? []).filter((b) => b.on).length;
  const content = [L(`${p.caseIds?.length ?? 0} casos`, `${p.caseIds?.length ?? 0} cases`), L(`${p.logoIds?.length ?? 0} logos`, `${p.logoIds?.length ?? 0} logos`), blocksOn ? L(`${blocksOn} bloques`, `${blocksOn} blocks`) : ''].filter(Boolean).join(' · ');
  const price = p.levels
    ? L('3 niveles · ', '3 levels · ') + p.levels.items.map((x) => shortMoney(x.price, cur, plang)).filter(Boolean).join(' / ')
    : offer
      ? [projectTotal(offer) ? `${offer.kind === 'rebuild' ? 'ReBuild' : 'Build'} ${shortMoney(projectTotal(offer), cur, plang)}` : '', offer.bos ? `BOS ${shortMoney(offer.bosMonthly, cur, plang)}${L('/mes', '/mo')}` : ''].filter(Boolean).join(' + ') || L('Sin precio', 'No price')
      : L('Precios de la versión anterior', 'Legacy prices');

  return (
    <div className="col g12">
      <Group k="client" title={L('Cliente', 'Client')} sum={client} open={open} onToggle={onToggle}><ProposalForm key={p.id} p={p} /></Group>
      <Group k="content" title={L('Contenido', 'Content')} sum={content} open={open} onToggle={onToggle}>
        <ProposalCases p={p} />
        <ProposalLogos p={p} />
        {(p.levels || offer) ? <BlocksForm p={p} /> : null}
        <ProposalFiles id={p.id} />
      </Group>
      <Group k="price" title={L('Precio', 'Price')} sum={price} open={open} onToggle={onToggle}>
        {p.levels ? <LevelsForm p={p} /> : <OfferForm key={`o-${p.id}`} p={p} />}
        {!p.levels && !offer && (
          <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}
            onClick={() => updateDoc(doc(db, 'proposals', p.id), { levels: defaultLevels(plang) })}>{L('Usar los tres niveles', 'Use the three levels instead')}</button>
        )}
      </Group>
    </div>
  );
}

function Group({ k, title, sum, open, onToggle, children }: { k: GroupKey; title: string; sum: string; open: GroupKey[]; onToggle: (g: GroupKey, on: boolean) => void; children: ReactNode }) {
  return (
    <details className="pgroup" id={`pg-${k}`} open={open.includes(k)} onToggle={(e) => { const on = (e.currentTarget as HTMLDetailsElement).open; if (on !== open.includes(k)) onToggle(k, on); }}>
      <summary><span className="col g4" style={{ minWidth: 0 }}><b>{title}</b><span className="t-sm t-mute truncate">{sum}</span></span></summary>
      <div className="col g16 pgroup-body">{children}</div>
    </details>
  );
}
