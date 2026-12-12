import { NavLink } from 'react-router';
import { useL } from '../plan/HostingParts';

/** Propuestas · Casos de éxito: the two halves of selling, side by side under Admin › Propuestas. */
export function ProposalsTabs() {
  const L = useL();
  const tab = ({ isActive }: { isActive: boolean }) => (isActive ? 'is-on' : '');
  return (
    <nav className="lang" aria-label={L(['Propuestas y casos', 'Proposals and cases'])} style={{ alignSelf: 'flex-start' }}>
      <NavLink end to="/admin/proposals" className={tab} style={pill}>{L(['Propuestas', 'Proposals'])}</NavLink>
      <NavLink to="/admin/proposals/cases" className={tab} style={pill}>{L(['Casos de éxito', 'Success cases'])}</NavLink>
    </nav>
  );
}
const pill = { display: 'inline-flex', alignItems: 'center', padding: '0 1rem', height: '2.25rem', borderRadius: 999, font: '700 0.8125rem/1rem var(--f-text)', textDecoration: 'none' } as const;
