import type { Proposal } from '../types';
import { readiness, type Need } from './readiness';

/** «Lista para enviar · 4 de 5» with what's done and a button per missing item (goes to its field). Compact in the chat. */
export function ReadyCard({ p, onFix, compact }: { p: Proposal; onFix: (n: Need) => void; compact?: boolean }) {
  const es = (p.lang ?? 'es') === 'es';
  const list = readiness(p);
  const missing = list.filter((n) => !n.ok);
  if (compact && !missing.length) return null;
  const label = (n: Need) => (es ? n.es : n.en);
  return (
    <div className={`pready${missing.length ? '' : ' is-ok'}`} role="status">
      <b className="t-sm" style={{ color: missing.length ? 'var(--warning)' : 'var(--success)' }}>
        {missing.length
          ? compact ? (es ? `Falta para enviar · ${missing.length}` : `Missing before sending · ${missing.length}`) : (es ? `Lista para enviar · ${list.length - missing.length} de ${list.length}` : `Ready to send · ${list.length - missing.length} of ${list.length}`)
          : (es ? 'Lista para enviar' : 'Ready to send')}
      </b>
      {!compact && <div className="pready-list">{list.filter((n) => n.ok).map((n) => <span key={n.key} className="ok">✓ {label(n)}</span>)}</div>}
      {!!missing.length && (
        <div className="pready-list">
          {missing.map((n) => <button key={n.key} type="button" className="btn btn-secondary btn-sm" onClick={() => onFix(n)}>{es ? 'Agregar' : 'Add'} · {label(n)}</button>)}
        </div>
      )}
    </div>
  );
}
