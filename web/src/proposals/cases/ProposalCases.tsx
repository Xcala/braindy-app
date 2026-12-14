import { useState } from 'react';
import { Link } from 'react-router';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useI18n } from '../../i18n/I18nProvider';
import { useL } from '../../plan/HostingParts';
import { Icon } from '../../components/Icon';
import { Reorder } from '../blocks/Reorder';
import type { Proposal } from '../types';
import { useCases } from './useCases';
import { SECTOR_KEYS, sectorName, suggestCases, type SectorKey, type SuccessCase } from './types';
import { CaseState } from './CasesPage';
import './cases.css';

/** The client's sector and the cases this proposal shows, in order. Picking a sector fills the list; then add, remove or drag. */
export function ProposalCases({ p }: { p: Proposal }) {
  const L = useL();
  const { lang } = useI18n();
  const { list, loading } = useCases();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const ids = p.caseIds ?? [];
  const byId = new Map(list.map((c) => [c.id, c]));
  const chosen = ids.map((id) => byId.get(id)).filter((c): c is SuccessCase => !!c);
  const save = (patch: Record<string, unknown>) => updateDoc(doc(db, 'proposals', p.id), patch);

  const setSector = (s: string) => {
    const sector = (s || null) as SectorKey | null;
    // Only refill when the list is empty or still exactly the old suggestion: never undo Nicolas's own picks.
    const untouched = !ids.length || ids.join() === suggestCases(list, p.sector).join();
    return save({ sector, ...(untouched ? { caseIds: suggestCases(list, sector ?? undefined) } : {}) });
  };
  // Logo-only entries (brands for the logo strip, no case story) never show up as cases.
  const others = list.filter((c) => !ids.includes(c.id) && !c.logoOnly);
  // Search by brand, title or sector (Nicolas, 2026-12-14: the list is long).
  const found = others.filter((c) => !q.trim() || norm(`${c.name} ${c.title ?? ''} ${sectorName(c.sector, 'es')} ${sectorName(c.sector, 'en')}`).includes(norm(q.trim())));
  const sameSector = (c: SuccessCase) => !!p.sector && (c.sector === p.sector || !!c.sectors?.includes(p.sector));

  return (
    <section className="card col g16" aria-labelledby="pcases-h">
      <div className="row between g8 wrap"><div className="col g4"><h2 className="h3" id="pcases-h">{L(['Casos que verá', 'Cases they will see'])}</h2>
        <p className="t-sm t-mute" style={{ margin: 0 }}>{L(['Primero los de su sector; arrastra para ordenar.', 'Their sector first; drag to reorder.'])}</p></div>
        <Link className="btn btn-ghost btn-sm" to="/admin/proposals/cases">{L(['Banco de casos', 'Case bank'])} <Icon name="chevronRight" size={14} /></Link></div>

      <div className="field" style={{ maxWidth: '22rem' }}>
        <label htmlFor="psector">{L(['Sector del cliente', 'Client\'s sector'])}</label>
        <select id="psector" className="input" value={p.sector ?? ''} onChange={(e) => void setSector(e.target.value)}>
          <option value="">{L(['Elige el sector', 'Pick the sector'])}</option>
          {SECTOR_KEYS.map((s) => <option key={s} value={s}>{sectorName(s, lang)}</option>)}
        </select>
      </div>

      {loading ? <p className="t-sm t-mute">{L(['Cargando casos…', 'Loading cases…'])}</p> : chosen.length ? (
        <Reorder items={chosen} keyOf={(c) => c.id} label={L(['Casos en esta propuesta', 'Cases in this proposal'])}
          onChange={(next) => void save({ caseIds: next.map((c) => c.id) })}
          render={(c) => (
            <>
              {c.images?.[0]?.url || c.logoUrl ? <img src={c.images?.[0]?.url || c.logoUrl!} alt="" style={{ width: '2.25rem', height: '2.25rem', flex: 'none' }} /> : <span className="h3 w9" style={{ width: '2.25rem', flex: 'none', textAlign: 'center', color: 'var(--graphite)' }}>{c.name[0]}</span>}
              <span className="col" style={{ minWidth: 0, gap: 2, flex: 1 }}>
                <span className="w7 truncate">{c.name}</span>
                <span className="t-xs t-mute truncate">{sectorName(c.sector, lang)}{sameSector(c) ? '' : L([' · parecido', ' · similar'])}</span>
                {!(c.canShow && c.status === 'ready') && <span className="t-xs" style={{ color: '#9A6B00' }}>{L(['No sale en el enlace hasta que esté listo y se pueda mostrar', 'Not in the link until it is ready and can be shown'])}</span>}
              </span>
              <button type="button" className="btn btn-icon btn-ghost btn-sm" aria-label={L([`Quitar ${c.name}`, `Remove ${c.name}`])} title={L(['Quitar', 'Remove'])} onClick={() => void save({ caseIds: ids.filter((x) => x !== c.id) })}><Icon name="x" size={16} /></button>
            </>
          )} />
      ) : (
        <p className="t-sm t-mute" style={{ margin: 0 }}>{list.length ? L(['Sin casos todavía. Elige el sector o agrega uno.', 'No cases yet. Pick the sector or add one.']) : L(['El banco de casos está vacío. Crea casos en «Banco de casos».', 'The case bank is empty. Create cases in «Case bank».'])}</p>
      )}

      {others.length > 0 && (adding ? (
        <div className="col g8">
          <label className="label" htmlFor="pcases-q" style={{ margin: 0 }}>{L(['Agregar caso', 'Add a case'])}</label>
          <input id="pcases-q" type="search" className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={L(['Buscar por marca o sector…', 'Search by brand or sector…'])} />
          <div className="col g8" style={{ maxHeight: '18rem', overflowY: 'auto' }}>
            {!found.length && <p className="t-sm t-mute" style={{ margin: 0 }}>{L([`Ningún caso con «${q}».`, `No case matches «${q}».`])}</p>}
            {[...found].sort((a, b) => Number(sameSector(b)) - Number(sameSector(a))).map((c) => (
              <button key={c.id} type="button" className="pick-row" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => void save({ caseIds: [...ids, c.id] })}>
                <span className="w7">{c.name}</span><span className="t-sm t-mute">{sectorName(c.sector, lang)}</span><span style={{ marginLeft: 'auto' }}><CaseState c={c} /></span>
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { setAdding(false); setQ(''); }}>{L(['Listo', 'Done'])}</button>
        </div>
      ) : <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setAdding(true)}>+ {L(['Agregar caso', 'Add a case'])}</button>)}
    </section>
  );
}
