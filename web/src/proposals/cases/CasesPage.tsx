import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useI18n } from '../../i18n/I18nProvider';
import { useL } from '../../plan/HostingParts';
import { ProposalsTabs } from '../ProposalsTabs';
import { useCases } from './useCases';
import { SECTOR_KEYS, caseText, sectorName, type SectorKey, type SuccessCase } from './types';
import './cases.css';

/** Admin › Propuestas › Casos: every piece of work Nicolas can show, by sector, ready to drop into a proposal. */
export function CasesPage() {
  const L = useL();
  const { lang } = useI18n();
  const { list, loading } = useCases();
  const [sector, setSector] = useState<SectorKey | null>(null);
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  const count = (s: SectorKey) => list.filter((c) => c.sector === s || c.sectors?.includes(s)).length;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return list.filter((c) => (!sector || c.sector === sector || c.sectors?.includes(sector)) && (!t || `${c.name} ${c.title ?? ''} ${c.summary ?? ''}`.toLowerCase().includes(t))).sort((a, b) => Number(b.status === 'ready') - Number(a.status === 'ready'));
  }, [list, sector, q]);

  async function create() {
    const ref = await addDoc(collection(db, 'cases'), {
      name: L(['Nuevo caso', 'New case']), sector: sector ?? 'other', canShow: false, status: 'draft', metrics: [], images: [],
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    navigate(`/admin/proposals/cases/${ref.id}`);
  }

  return (
    <section className="col g24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="col g8"><p className="label">{L(['Admin · para tus propuestas', 'Admin · for your proposals'])}</p>
          <h1 className="h1"><span className="w9">{L(['Casos de éxito.', 'Success cases.'])}</span></h1></div>
        <button className="btn btn-primary" onClick={create}>+ {L(['Nuevo caso', 'New case'])}</button>
      </div>
      <ProposalsTabs />
      <p className="t-sm t-mute" style={{ margin: 0, maxWidth: '44rem' }}>
        {L(['Cada propuesta trae los casos del sector del cliente. Solo salen los que están «Listos» y con «Se puede mostrar».', 'Each proposal pulls the cases of the client\'s sector. Only cases marked «Ready» and «Can be shown» go out.'])}
      </p>
      <div className="row g12 wrap" style={{ alignItems: 'center' }}>
        <div className="sector-chips" role="group" aria-label={L(['Sector', 'Sector'])}>
          <button type="button" aria-pressed={!sector} onClick={() => setSector(null)}>{L(['Todos', 'All'])}<span>{list.length}</span></button>
          {SECTOR_KEYS.filter((s) => count(s) > 0 || s === sector).map((s) => (
            <button key={s} type="button" aria-pressed={sector === s} onClick={() => setSector(sector === s ? null : s)}>{sectorName(s, lang)}<span>{count(s)}</span></button>
          ))}
        </div>
        <input className="input" style={{ maxWidth: '16rem' }} type="search" placeholder={L(['Buscar caso', 'Search cases'])} value={q} onChange={(e) => setQ(e.target.value)} aria-label={L(['Buscar caso', 'Search cases'])} />
      </div>
      {loading && <p className="t-mute">{L(['Cargando…', 'Loading…'])}</p>}
      {!loading && !shown.length && (
        <div className="card col g12" style={{ alignItems: 'flex-start' }}>
          <p className="w7" style={{ margin: 0 }}>{sector ? L([`Aún no hay casos de ${sectorName(sector, 'es').toLowerCase()}.`, `No ${sectorName(sector, 'en').toLowerCase()} cases yet.`]) : L(['Aún no hay casos.', 'No cases yet.'])}</p>
          <p className="t-sm t-mute" style={{ margin: 0 }}>{L(['Crea el primero. Mientras tanto, la propuesta usa casos de sectores parecidos.', 'Create the first one. Meanwhile, proposals use cases from similar sectors.'])}</p>
          <button className="btn btn-secondary btn-sm" onClick={create}>+ {L(['Crear caso', 'Create case'])}</button>
        </div>
      )}
      <div className="case-grid">{shown.map((c) => <CaseCard key={c.id} c={c} lang={lang} />)}</div>
    </section>
  );
}

export function CaseState({ c }: { c: Pick<SuccessCase, 'canShow' | 'status'> }) {
  const L = useL();
  if (c.status !== 'ready') return <span className="case-state wait">● {L(['Borrador · por revisar', 'Draft · to review'])}</span>;
  if (!c.canShow) return <span className="case-state off">● {L(['Listo · oculto', 'Ready · hidden'])}</span>;
  return <span className="case-state ok">✓ {L(['Se puede mostrar', 'Can be shown'])}</span>;
}

function CaseCard({ c, lang }: { c: SuccessCase; lang: 'es' | 'en' }) {
  const img = c.images?.[0]?.url;
  const { title } = caseText(c, lang);
  return (
    <Link to={`/admin/proposals/cases/${c.id}`} className="case-card">
      <div className="ph" style={img ? { backgroundImage: `url("${img}")` } : undefined}>
        {!img && c.logoUrl && <img className="logo" src={c.logoUrl} alt="" />}
        {!img && !c.logoUrl && <span className="h2 w9" style={{ color: 'var(--graphite)' }}>{c.name.slice(0, 1)}</span>}
      </div>
      <span className="w7">{c.name} <span className="t-sm t-mute w4">· {sectorName(c.sector, lang)}{c.year ? ` · ${c.year}` : ''}</span></span>
      {title && <span className="t-sm" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{title}</span>}
      <CaseState c={c} />
    </Link>
  );
}
