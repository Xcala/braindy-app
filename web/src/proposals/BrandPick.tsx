import { useId, useState } from 'react';
import './kind.css';
import { BrandMark } from '../brands/BrandMark';
import { useBrands, type Brand } from '../brands/BrandProvider';
import type { ProposalAudience } from './types';

const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** «Which client?»: the brands already in Braindy, searchable. The proposal is tied to that brand, so it shows in its
 *  Account and «won» updates it instead of creating a second one (Nicolas, 2026-12-22). */
export function BrandPick({ value, audience, lang, suggest, onPick }: {
  value?: string | null; audience: ProposalAudience; lang: 'es' | 'en'; suggest?: string; onPick: (b: Brand | null) => void;
}) {
  const s = (es: string, en: string) => (lang === 'es' ? es : en);
  const { brands } = useBrands();
  const id = useId();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const chosen = brands.find((b) => b.id === value);
  const pool = brands.filter((b) => b.id !== 'braindy' && (audience === 'returning' || b.status === 'active'));
  const parent = (b: Brand) => (b.kind === 'group' ? s('Grupo', 'Group') : brands.find((g) => g.id === b.groupId)?.name ?? '');
  const words = norm(q).split(/\s+/).filter(Boolean);
  // With nothing typed, the brand that looks like the company already written comes first.
  const near = (b: Brand) => !!suggest && (norm(suggest).includes(norm(b.name)) || norm(b.name).includes(norm(suggest)));
  const hits = (words.length ? pool.filter((b) => { const x = norm(`${b.name} ${b.previousNames.join(' ')} ${parent(b)}`); return words.every((w) => x.includes(w)); })
    : [...pool].sort((a, b) => Number(near(b)) - Number(near(a)))).slice(0, 40);
  const pick = (b: Brand) => { onPick(b); setQ(''); setActive(0); };

  return (
    <div className="col g8">
      <label className="label" htmlFor={id}>{s('¿Cuál cliente?', 'Which client?')}</label>
      {chosen ? (
        <div className="pbrand-on">
          <BrandMark brand={chosen} />
          <span className="col grow" style={{ gap: 2, minWidth: 0 }}><b className="truncate">{chosen.name}</b>
            <span className="t-sm t-mute">{s('Al enviarla, le aparece en Cuenta › Mi plan', 'Once sent, it shows in their Account › My plan')}</span></span>
          <button id={id} type="button" className="btn btn-secondary btn-sm" onClick={() => onPick(null)}>{s('Cambiar', 'Change')}</button>
        </div>
      ) : (
        <>
          <input id={id} className="input" type="search" autoComplete="off" value={q} placeholder={s('Busca por nombre…', 'Search by name…')}
            role="combobox" aria-expanded="true" aria-controls={`${id}-l`} aria-autocomplete="list" aria-activedescendant={hits[active] ? `${id}-${hits[active]!.id}` : undefined}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              else if (e.key === 'Enter' && hits[active]) { e.preventDefault(); pick(hits[active]!); }
            }} />
          <ul id={`${id}-l`} role="listbox" aria-label={s('Clientes en Braindy', 'Clients in Braindy')} className="pbrand-list">
            {hits.map((b, i) => (
              <li key={b.id} id={`${id}-${b.id}`} role="option" aria-selected={i === active} className={i === active ? 'is-on' : ''} onMouseEnter={() => setActive(i)} onClick={() => pick(b)}>
                <BrandMark brand={b} />
                <span className="grow truncate">{b.name}</span>
                <span className="t-xs t-mute flex-none">{b.status === 'archived' ? s('Archivado', 'Archived') : parent(b)}</span>
              </li>
            ))}
            {!hits.length && <li className="t-sm t-mute" aria-disabled="true">{s('No hay un cliente con ese nombre.', 'No client with that name.')}</li>}
          </ul>
        </>
      )}
    </div>
  );
}
