import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useI18n } from '../../i18n/I18nProvider';
import { useProposals } from '../../proposals/useProposals';
import { ActivityLine } from '../../proposals/ActivityLine';
import { ProposalsTabs } from '../../proposals/ProposalsTabs';
import { defaultLevels } from '../../proposals/blocks/levels';
import { BUILD_BLOCKS, DEFAULT_BLOCKS } from '../../proposals/blocks/blocks';
import '../../proposals/cases/cases.css';
import { STATUS_CHIP, type Proposal, type ProposalAudience, type ProposalProduct, type ProposalScope, type ProposalStatus } from '../../proposals/types';
import type { Brand } from '../../brands/BrandProvider';
import { NewProposalDialog, audienceLabel, productLabel, scopeLabel } from '../../proposals/NewProposalDialog';
import { deleteProposal } from '../../proposals/api';
import { RowMenu } from '../../cuentas/admin/RowMenu';
import { useConfirm } from '../../components/useConfirm';
import '../../cuentas/cuentas.css';

const STATUSES: ProposalStatus[] = ['draft', 'sent', 'won', 'lost'];
const COLS = 'minmax(0,1fr) 200px 120px 260px 150px';

export function AdminProposals() {
  const { t, lang } = useI18n();
  const { list, loading } = useProposals();
  const [filter, setFilter] = useState<ProposalStatus | null>(null);
  const [archived, setArchived] = useState(false);
  const [asking, setAsking] = useState(false);
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();
  const [dialog, ask] = useConfirm();
  const s = (es: string, en: string) => (lang === 'es' ? es : en);

  async function create(audience: ProposalAudience, scope: ProposalScope, product: ProposalProduct, brand: Brand | null) {
    // BOS = the three Nico levels; Build (and Build + BOS) = the phases offer, with a BOS plan when both.
    const kind = product === 'bos'
      ? { recommended: 'continuity', levels: defaultLevels(lang), blocks: DEFAULT_BLOCKS }
      : { recommended: product === 'both' ? 'transform' : 'launch', blocks: BUILD_BLOCKS, currency: lang === 'es' ? 'cop' : 'usd',
          options: { offer: { kind: audience === 'new' ? 'build' : 'rebuild', phases: { strategy: null, image: null, web: null }, bos: product === 'both' ? 'intermediate' : null, bosMonthly: null, bosMonths: 6 } } };
    const ref = await addDoc(collection(db, 'proposals'), {
      title: t('proposals.newTitle'), status: 'draft', lang, prospect: brand ? { company: brand.name } : {}, ...(brand ? { brandId: brand.id } : {}), audience, scope, product, ...kind, view: 'auto', caseIds: ['del-vecchio', 'cemex'],
      createdAt: serverTimestamp(), lastActivity: { type: 'created', at: serverTimestamp() },
    });
    navigate(`/admin/proposals/${ref.id}`);
  }

  const archive = (p: Proposal, on: boolean) => updateDoc(doc(db, 'proposals', p.id), { archived: on }).then(() =>
    setMsg(on ? s(`«${p.title}» archivada.`, `«${p.title}» archived.`) : s(`«${p.title}» restaurada.`, `«${p.title}» restored.`)));
  async function remove(p: Proposal) {
    if (!(await ask({ title: s(`¿Borrar «${p.title}» para siempre?`, `Delete «${p.title}» forever?`), danger: true, confirmLabel: s('Borrar', 'Delete'),
      body: s('Se borran su chat, sus envíos y sus archivos. No se puede deshacer; si solo quieres sacarla de la lista, archívala.', 'Its chat, sends and files go too. This cannot be undone; to just take it off the list, archive it.') }))) return;
    await deleteProposal(p.id).then(() => setMsg(s(`«${p.title}» borrada.`, `«${p.title}» deleted.`)))
      .catch(() => setMsg(p.acceptance ? s('Una propuesta firmada no se borra: archívala.', 'A signed proposal is not deleted: archive it.') : s('No se pudo borrar.', 'Could not delete.')));
  }
  const live = list.filter((p) => !!p.archived === archived);
  const shown = filter ? live.filter((p) => p.status === filter) : live;
  return (
    <section className="col g24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="col g8"><p className="label">{t('proposals.kicker')}</p><h1 className="h1"><span className="w9">{t('proposals.title')}.</span></h1></div>
        <div className="row g8">
          <button className="btn btn-secondary" onClick={() => setArchived((a) => !a)} aria-pressed={archived}>
            {archived ? s('← Volver a las activas', '← Back to active') : s(`Archivadas (${list.filter((p) => p.archived).length})`, `Archived (${list.filter((p) => p.archived).length})`)}
          </button>
          <button className="btn btn-primary" onClick={() => setAsking(true)}>+ {t('proposals.new')}</button>
        </div>
      </div>
      <ProposalsTabs />
      {msg && <p className="t-sm" role="status" style={{ margin: 0 }}>{msg}</p>}
      {dialog}
      {asking && <NewProposalDialog lang={lang} onClose={() => setAsking(false)} onCreate={create} />}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STATUSES.map((s) => (
          <button key={s} onClick={() => setFilter((f) => (f === s ? null : s))} className="card card-tight col text-left"
            style={{ gap: '0.375rem', cursor: 'pointer', ...(filter === s ? { borderColor: 'var(--azul)', boxShadow: '0 0 0 1px var(--azul)' } : {}) }}
            aria-pressed={filter === s}>
            <span className={`chip ${STATUS_CHIP[s]}`} style={{ alignSelf: 'flex-start' }}>{t(`proposals.status.${s}`)}</span>
            <span className="d-lg w9" style={{ fontSize: '2.5rem' }}>{live.filter((p) => p.status === s).length}</span>
            <span className="t-sm t-mute">{t(`proposals.statusHint.${s}`)}</span>
          </button>
        ))}
      </div>
      <div className="table overflow-x-auto">
        <div className="trow head label min-w-[51.25rem]" style={{ gridTemplateColumns: COLS }}>
          <span>{t('proposals.col.proposal')}</span><span>{t('proposals.col.prospect')}</span><span>{t('proposals.col.status')}</span><span>{t('proposals.col.activity')}</span><span />
        </div>
        {loading && <div className="trow"><span className="t-mute">{t('common.loading')}…</span></div>}
        {!loading && !shown.length && <div className="trow"><span className="t-mute">{t('proposals.empty')}</span></div>}
        {shown.map((p) => (
          <div key={p.id} className="trow min-w-[51.25rem]" style={{ gridTemplateColumns: COLS, color: p.status === 'lost' ? 'var(--graphite)' : undefined, cursor: 'pointer' }}
            onClick={(e) => { if (!(e.target as HTMLElement).closest('a,button,[role=menu]')) navigate(`/admin/proposals/${p.id}`); }}>
            <span className="col" style={{ minWidth: 0 }}>
              <Link to={`/admin/proposals/${p.id}`} className="w7 truncate" style={{ color: 'inherit', textDecoration: 'none' }}>{p.title}</Link>
              <span className="t-xs t-mute truncate">{productLabel(p.product ?? (p.levels ? 'bos' : 'build'))} · {audienceLabel(p.audience, lang)} · {scopeLabel(p.scope, lang)}</span>
            </span>
            <span className="truncate">{p.prospect?.company || p.prospect?.name || <span className="t-mute">—</span>}</span>
            <span><span className={`chip ${STATUS_CHIP[p.status]}`}>{t(`proposals.status.${p.status}`)}</span></span>
            <ActivityLine activity={p.lastActivity} />
            {p.status === 'won' && !p.convertedBrandId
              ? <Link className="btn btn-primary btn-sm" to={`/admin/proposals/${p.id}`}>{t(p.audience === 'current' || (p.audience === 'returning' && p.brandId) ? 'proposals.updateClient' : 'proposals.createClient')}</Link>
              : <span className="row g8" style={{ justifyContent: 'flex-end' }}>
                <RowMenu label={s(`Acciones de ${p.title}`, `Actions for ${p.title}`)} items={[
                  { key: 'arch', label: p.archived ? s('Restaurar', 'Restore') : s('Archivar', 'Archive'), onClick: () => void archive(p, !p.archived) },
                  { key: 'del', label: s('Borrar…', 'Delete…'), danger: true, onClick: () => void remove(p) },
                ]} />
              </span>}
          </div>
        ))}
      </div>
    </section>
  );
}
