import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useI18n } from '../../i18n/I18nProvider';
import { Icon } from '../../components/Icon';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useBrands } from '../../brands/BrandProvider';
import { useProposal } from '../../proposals/useProposals';
import { SendPanel } from '../../proposals/SendPanel';
import { Tracking } from '../../proposals/Tracking';
import { BrandPick } from '../../proposals/BrandPick';
import { linkBrand } from '../../proposals/linkBrand';
import { convertToBrand } from '../../proposals/api';
import { STATUS_CHIP } from '../../proposals/types';
import { duplicateProposal } from '../../proposals/duplicate';
import { ProposalChat } from '../../proposals/chat/ProposalChat';
import { ProposalStage } from '../../proposals/ProposalStage';
import { SettingsGroups, type GroupKey } from '../../proposals/editor/SettingsGroups';
import { ago, type Need } from '../../proposals/editor/readiness';
import { RowMenu, type MenuItem } from '../../cuentas/admin/RowMenu';
import '../../cuentas/cuentas.css';
import '../../proposals/editor/editor.css';

export function ProposalDetail() {
  const { id = '' } = useParams();
  const p = useProposal(id);
  const { t, lang } = useI18n();
  const { brands, select } = useBrands();
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState<'lost' | 'won' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const [tab, setTab] = useState<'chat' | 'settings' | 'send'>('chat');
  const [open, setOpen] = useState<GroupKey[]>(['price']);
  const L = (es: string, en: string) => (p?.lang === 'en' ? en : es);

  if (p === undefined) return <p className="t-mute">{t('common.loading')}…</p>;
  if (p === null) return <p className="t-mute">{t('proposals.notFound')}</p>;

  async function markLost() {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'proposals', id), { status: 'lost', lostReason: reason, lastActivity: { type: 'lost', at: serverTimestamp() } });
      setDialog(null);
    } finally { setBusy(false); }
  }
  // A client that is already in the app is updated, never created again.
  const update = p.audience === 'current' || (p.audience === 'returning' && !!p.brandId);
  const linked = brands.find((b) => b.id === p.brandId);
  async function convert() {
    setBusy(true); setFailed(false);
    try {
      const { brandId } = await convertToBrand(id);
      select(brandId);
      setDialog(null);
      if (update) navigate('/plan'); // what changes for them: the plan and its charges
    } catch { setFailed(true); } finally { setBusy(false); }
  }

  const sent = p.status === 'sent';
  const edited = ago((p as { updatedAt?: { seconds?: number } }).updatedAt?.seconds ?? (p.lastActivity as { at?: { seconds?: number } } | undefined)?.at?.seconds, lang);
  const fix = (n: Need) => {
    const group: GroupKey = n.key === 'price' ? 'price' : n.key === 'cases' ? 'content' : 'client';
    setTab('settings'); setOpen((o) => (o.includes(group) ? o : [...o, group]));
    const field = ({ contact: 'proposals.f.contact', phone: 'proposals.f.phone', company: 'proposals.f.company' } as const)[n.key as 'contact'] as 'proposals.f.contact' | undefined;
    setTimeout(() => {
      const el = field ? document.getElementById(`f-${t(field).replace(/\W+/g, '-')}`) : null;
      (el ?? document.getElementById(`pg-${group}`))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 60);
  };
  const menu: MenuItem[] = [
    { key: 'dup', label: L('Duplicar', 'Duplicate'), onClick: async () => navigate(`/admin/proposals/${await duplicateProposal(p)}`) },
  ];

  return (
    <div className="col" style={{ gap: '1.25rem' }}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link to="/admin/proposals">{t('proposals.title')}</Link><Icon name="chevronRight" size={14} /><span className="cur">{p.prospect?.company || p.title}</span>
      </nav>
      <div className="peditor-head">
        <div className="row g12 wrap" style={{ minWidth: 0 }}>
          <h1>{p.prospect?.company || p.title}</h1>
          <span className={`chip ${STATUS_CHIP[p.status]}`}>{t(`proposals.status.${p.status}`)}</span>
          <span className="t-sm t-mute">{p.lang === 'en' ? 'EN' : 'ES'}{edited ? ` · ${L('editada', 'edited')} ${edited}` : ''}</span>
        </div>
        <div className="row g8 wrap flex-none">
          {p.convertedBrandId ? (
            <Link className="btn btn-secondary btn-sm" to="/brand" onClick={() => select(p.convertedBrandId!)}>{t('proposals.openClient')}</Link>
          ) : sent ? (
            <>
              <button className="btn btn-secondary btn-sm" onClick={() => setDialog('lost')}>{t('proposals.markLost')}</button>
              <button className="btn btn-primary btn-sm" onClick={() => setDialog('won')}><Icon name="check" />{t(update ? 'proposals.wonUpdate' : 'proposals.wonCreate')}</button>
            </>
          ) : p.status === 'won' ? (
            <button className="btn btn-primary btn-sm" onClick={() => setDialog('won')}><Icon name="check" />{t(update ? 'proposals.updateClient' : 'proposals.createClient')}</button>
          ) : null}
          <RowMenu label={L('Más acciones', 'More actions')} items={menu} />
        </div>
      </div>
      {p.acceptance && <p className="t-sm" style={{ color: 'var(--success)', margin: 0 }}>{t('proposals.acceptedBy', { name: p.acceptance.name })}{p.acceptance.role ? ` · ${p.acceptance.role}` : ''}</p>}
      {p.status === 'lost' && p.lostReason && <p className="t-sm t-mute" style={{ margin: 0 }}>{t('proposals.reason')}: {p.lostReason}</p>}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(20rem,26rem)_minmax(0,1fr)]">
        <div className="col g16 min-w-0 lg:order-1 order-2">
          <div className="lang psteps" role="tablist" aria-label={L('Pasos', 'Steps')}>
            {(['chat', 'settings', 'send'] as const).map((k, i) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
                <span className="n">{i + 1}</span>{{ chat: L('Armar', 'Build'), settings: L('Ajustar', 'Adjust'), send: L('Enviar', 'Send') }[k]}
              </button>
            ))}
          </div>
          {tab === 'chat' && <ProposalChat p={p} onFix={fix} />}
          {tab === 'settings' && <SettingsGroups p={p} open={open} onToggle={(g, on) => setOpen((o) => (on ? [...o, g] : o.filter((x) => x !== g)))} />}
          {tab === 'send' && (
            <div className="col g24">
              <SendPanel key={`${p.id}-${p.prospect?.phone ?? ''}-${p.prospect?.name ?? ''}`} p={p} onFix={fix} />
              <Tracking id={p.id} p={p} />
            </div>
          )}
        </div>
        <div className="min-w-0 lg:order-2 order-1 lg:sticky" style={{ top: '5rem' }}>
          <ProposalStage id={p.id} lang={p.lang ?? 'es'} stamp={(p as { updatedAt?: { seconds?: number } }).updatedAt?.seconds ?? null} />
        </div>
      </div>

      {dialog === 'lost' && (
        <ConfirmDialog title={t('proposals.markLostTitle')} confirmLabel={t('proposals.markLost')} danger busy={busy} onConfirm={markLost} onCancel={() => setDialog(null)}>
          <div className="field" style={{ marginTop: '0.5rem' }}>
            <label htmlFor="reason">{t('proposals.reason')}</label>
            <input id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('proposals.reasonPh')} />
          </div>
        </ConfirmDialog>
      )}
      {dialog === 'won' && (
        <ConfirmDialog title={update ? t('proposals.updateTitle', { name: linked?.name ?? p.prospect?.company ?? p.title }) : t('proposals.wonTitle', { name: p.prospect?.company || p.prospect?.name || p.title })}
          confirmLabel={t(update ? 'proposals.updateClient' : 'proposals.createClient')} busy={busy || (update && !linked)} onConfirm={convert} onCancel={() => setDialog(null)}>
          <div className="col g16">
            <span>{t(update ? 'proposals.updateBody' : 'proposals.wonBody')}</span>
            {update && <BrandPick value={p.brandId} audience={p.audience!} lang={lang} suggest={p.prospect?.company} onPick={(b) => void linkBrand(p, b)} />}
            {failed && <span role="alert" className="t-sm" style={{ color: 'var(--danger)' }}>{t('proposals.convertError')}</span>}
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}
