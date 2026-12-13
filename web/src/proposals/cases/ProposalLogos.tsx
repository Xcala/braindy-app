import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useL } from '../../plan/HostingParts';
import type { Proposal } from '../types';
import { useCases } from './useCases';
import './cases.css';

/** The logos the client sees at the close of the 3D proposal, in a moving strip (Nicolas, Dec 2026): picked per
 *  proposal from the case bank, so a client in Colombia, the US or Mexico sees brands near them. None picked = the
 *  page's default logos (Coca-Cola, Cemex, Experian…). */
export function ProposalLogos({ p }: { p: Proposal }) {
  const L = useL();
  const { list, loading } = useCases();
  const ids = p.logoIds ?? [];
  const withLogo = list.filter((c) => c.logoUrl && c.canShow);
  const save = (next: string[]) => updateDoc(doc(db, 'proposals', p.id), { logoIds: next });
  const toggle = (id: string) => void save(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

  return (
    <section className="card col g16" aria-labelledby="plogos-h">
      <div className="row between g8 wrap">
        <div className="col g4">
          <h2 className="h3" id="plogos-h">{L(['Logos del cierre', 'Logos at the close'])}</h2>
          <p className="t-sm t-mute" style={{ margin: 0 }}>{L(['Pasan en una cinta al final de la experiencia 3D. Elige marcas cercanas a este cliente (su país, su sector). Si no eliges ninguno, salen los de siempre.', 'They run in a strip at the end of the 3D experience. Pick brands close to this client (their country, their sector). None picked = the usual ones.'])}</p>
        </div>
        {ids.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => void save([])}>{L(['Quitar todos', 'Clear all'])} ({ids.length})</button>}
      </div>
      {loading ? <p className="t-sm t-mute">{L(['Cargando logos…', 'Loading logos…'])}</p> : withLogo.length ? (
        <div className="plogos" role="group" aria-label={L(['Logos disponibles', 'Available logos'])}>
          {withLogo.map((c) => {
            const on = ids.includes(c.id);
            return (
              <button key={c.id} type="button" className={`plogos__item${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggle(c.id)} title={c.name}>
                <img src={c.logoUrl!} alt={c.name} loading="lazy" />
                {on && <span className="plogos__n">{ids.indexOf(c.id) + 1}</span>}
              </button>
            );
          })}
        </div>
      ) : <p className="t-sm t-mute" style={{ margin: 0 }}>{L(['Ningún caso tiene logo todavía. Súbelos en «Banco de casos».', 'No case has a logo yet. Upload them in «Case bank».'])}</p>}
    </section>
  );
}
