import { useState } from 'react';
import './kind.css';
import type { ProposalAudience, ProposalProduct, ProposalScope } from './types';

type Lang = 'en' | 'es';
const S = (lang: Lang) => (es: string, en: string) => (lang === 'es' ? es : en);

export const audienceLabel = (a: ProposalAudience | undefined, lang: Lang) => {
  const s = S(lang);
  return a === 'current' ? s('Cliente actual', 'Current client') : a === 'returning' ? s('Retomar', 'Win back') : s('Cliente nuevo', 'New client');
};
export const productLabel = (x: ProposalProduct | undefined) => (x === 'build' ? 'Build' : x === 'both' ? 'Build + BOS' : 'BOS');
export const scopeLabel = (x: ProposalScope | undefined, lang: Lang) => (x === 'group' ? S(lang)('Grupo empresarial', 'Business group') : S(lang)('Empresa', 'Company'));

/** Two choices that change how the proposal is told (the chat reads them): who it is for, and one company or a group. */
export function ProposalKindFields({ audience, scope, lang, onAudience, onScope }: {
  audience: ProposalAudience; scope: ProposalScope; lang: Lang; onAudience: (a: ProposalAudience) => void; onScope: (x: ProposalScope) => void;
}) {
  const s = S(lang);
  const aud: Array<[ProposalAudience, string]> = [
    ['new', s('Aún no trabaja contigo', 'Not working with you yet')],
    ['current', s('Ya es cliente: le propones más', 'Already a client: you propose more')],
    ['returning', s('Trabajó contigo y quieres retomarlo', 'Worked with you, you want them back')],
  ];
  const sc: Array<[ProposalScope, string]> = [
    ['company', s('Una sola empresa o marca', 'One company or brand')],
    ['group', s('Varias marcas o empresas del mismo grupo', 'Several brands or companies of one group')],
  ];
  const Opt = ({ on, title, hint, pick }: { on: boolean; title: string; hint: string; pick: () => void }) => (
    <button type="button" onClick={pick} role="radio" aria-checked={on} className={`pkind-row${on ? ' is-on' : ''}`}>
      <span className="pkind-dot" aria-hidden /><span className="col" style={{ gap: 2, minWidth: 0 }}><b>{title}</b><span className="t-sm t-mute">{hint}</span></span>
    </button>
  );
  return (
    <div className="col g16">
      <div className="col g8"><p className="label">{s('¿Para quién es?', 'Who is it for?')}</p>
        <div className="pkind-list" role="radiogroup" aria-label={s('¿Para quién es?', 'Who is it for?')}>{aud.map(([k, h]) => <Opt key={k} on={audience === k} title={audienceLabel(k, lang)} hint={h} pick={() => onAudience(k)} />)}</div></div>
      <div className="col g8"><p className="label">{s('¿Empresa o grupo?', 'Company or group?')}</p>
        <div className="pkind-list" role="radiogroup" aria-label={s('¿Empresa o grupo?', 'Company or group?')}>{sc.map(([k, h]) => <Opt key={k} on={scope === k} title={scopeLabel(k, lang)} hint={h} pick={() => onScope(k)} />)}</div></div>
    </div>
  );
}

export function NewProposalDialog({ lang, onCreate, onClose }: { lang: Lang; onCreate: (a: ProposalAudience, x: ProposalScope, k: ProposalProduct) => Promise<void>; onClose: () => void }) {
  const s = S(lang);
  const [product, setProduct] = useState<ProposalProduct>('bos');
  const products: Array<[ProposalProduct, string]> = [
    ['build', s('Build / ReBuild: un proyecto en fases Neuro (estrategia, imagen, web)', 'Build / ReBuild: a project in Neuro phases (strategy, image, web)')],
    ['bos', s('BOS: NickMark opera la marca cada mes, en tres niveles', 'BOS: NickMark runs the brand every month, in three levels')],
    ['both', s('Build primero y luego BOS mensual', 'Build first, then monthly BOS')],
  ];
  const [audience, setAudience] = useState<ProposalAudience>('new');
  const [scope, setScope] = useState<ProposalScope>('company');
  const [busy, setBusy] = useState(false);
  return (
    <div role="dialog" aria-modal="true" aria-label={s('Nueva propuesta', 'New proposal')} onKeyDown={(e) => e.key === 'Escape' && onClose()}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(10,20,40,.45)', display: 'grid', placeItems: 'center', padding: '1rem' }} onClick={onClose}>
      <div className="card col g24" style={{ width: 'min(44rem, 100%)', maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h2 className="h2" style={{ margin: 0 }}><span className="w9">{s('Nueva propuesta', 'New proposal')}</span></h2>
        <div className="col g8"><p className="label">{s('¿Qué le propones?', 'What do you propose?')}</p>
          <div className="grid gap-3 sm:grid-cols-3">{products.map(([k, h]) => (
            <button key={k} type="button" onClick={() => setProduct(k)} aria-pressed={product === k} className="card card-tight col text-left"
              style={{ gap: '0.25rem', cursor: 'pointer', ...(product === k ? { borderColor: 'var(--azul)', boxShadow: '0 0 0 1px var(--azul)' } : {}) }}>
              <b>{productLabel(k)}</b><span className="t-sm t-mute">{h}</span>
            </button>))}</div></div>
        <ProposalKindFields audience={audience} scope={scope} lang={lang} onAudience={setAudience} onScope={setScope} />
        <div className="row g12" style={{ justifyContent: 'flex-end' }}>
          <button className="btn btn-secondary" onClick={onClose}>{s('Cancelar', 'Cancel')}</button>
          <button className="btn btn-primary" disabled={busy} autoFocus onClick={async () => { setBusy(true); try { await onCreate(audience, scope, product); } finally { setBusy(false); } }}>
            {s('Crear', 'Create')}
          </button>
        </div>
      </div>
    </div>
  );
}
