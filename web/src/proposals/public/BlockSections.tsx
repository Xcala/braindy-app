import { caseText, sectorName, type CaseMetric, type Lang } from '../cases/types';
import { credits, levelMoney, type Levels } from '../blocks/levels';
import { DaySun } from './DaySections';

// Sections of the new proposal: the cases from the client's sector, the three Nico levels and the free block.
const S = (lang: Lang) => (es: string, en: string) => (lang === 'es' ? es : en);

export interface PublicCase {
  id: string; name: string; sector: string; year?: string;
  title?: string; titleEn?: string; summary?: string; summaryEn?: string;
  metrics: CaseMetric[]; images: Array<{ url: string; alt?: string }>; logoUrl?: string | null;
}

/** Proof from their world: cases of the client's sector first (chosen and ordered by Nicolas). */
export function CasesSection({ cases, lang, sector }: { cases: PublicCase[]; lang: Lang; sector?: string }) {
  const s = S(lang);
  if (!cases.length) return null;
  const inSector = sector ? sectorName(sector, lang).toLowerCase() : '';
  return (
    <section className="col g32 px-5 py-16 sm:px-14" data-section="0" data-block="cases">
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">{s('Casos', 'Cases')}</span>
        <h2 className="d-lg"><span className="w3">{s('Lo hemos hecho', 'We have done it')}</span> <span className="w9">{inSector ? s(`en ${inSector}.`, `in ${inSector}.`) : s('antes.', 'before.')}</span></h2>
        <p className="t-lg t-mute" style={{ margin: 0 }}>{s('Marcas reales, hechas por Nicolás con sus Brains.', 'Real brands, made by Nicolas with his Brains.')}</p>
      </div>
      <div className="pp-cases">
        {cases.map((c, i) => {
          const { title, summary } = caseText(c, lang);
          const img = c.images[0];
          return (
            <article key={c.id} className="pp-case" data-reveal style={{ ['--d' as string]: `${i * 80}ms` }}>
              <div className="pp-case-ph">
                {img ? <img src={img.url} alt={img.alt || c.name} loading="lazy" /> : c.logoUrl ? <img className="logo" src={c.logoUrl} alt={c.name} loading="lazy" /> : <span className="d-lg w9">{c.name[0]}</span>}
              </div>
              <div className="col g8" style={{ padding: '1.25rem' }}>
                <span className="label" style={{ margin: 0 }}>{c.name} · {sectorName(c.sector, lang)}{c.year ? ` · ${c.year}` : ''}</span>
                {title && <h3 className="h3 w9" style={{ margin: 0 }}>{title}</h3>}
                {summary && <p className="t-sm" style={{ margin: 0, color: 'var(--graphite)' }}>{summary}</p>}
                {c.metrics.length > 0 && (
                  <div className="pp-metrics">{c.metrics.map((m) => (
                    <span key={m.value + m.label}><b>{m.value}</b><span>{lang === 'en' ? m.labelEn || m.label : m.label}</span></span>
                  ))}</div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** The three levels at this client's price. One is recommended; each one can be accepted and signed. */
export function LevelsSection({ levels, lang, accepted, onPick }: { levels: Levels; lang: Lang; accepted: boolean; onPick: (n: 1 | 2 | 3) => void }) {
  const s = S(lang);
  return (
    <section id="options" className="col g32 px-5 py-16 sm:px-14" data-section="0" data-block="levels">
      <DaySun side="right" tone="sol" />
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">{s('Tu propuesta', 'Your proposal')}</span>
        <h2 className="d-lg"><span className="w3">{s('Tres niveles.', 'Three levels.')}</span> <span className="w9">{s('Nico siempre está.', 'Nico is always there.')}</span></h2>
        <p className="t-lg t-mute" style={{ margin: 0 }}>{s('Cada nivel suma al anterior. Los créditos se usan en lo que necesites del catálogo de Braindy App.', 'Each level adds to the one before. Credits go to whatever you need from the Braindy App catalog.')}</p>
      </div>
      <div className="pp-levels">
        {levels.items.map((it, i) => {
          const n = (i + 1) as 1 | 2 | 3;
          const rec = levels.recommended === n;
          return (
            <div key={n} className={`card col g16 pp-level${rec ? ' is-rec' : ''}`} data-reveal>
              <div className="row between g8"><span className="label" style={{ margin: 0 }}>{s('Nivel', 'Level')} {n}</span>{rec && <span className="chip c-sent">{s('Recomendado', 'Recommended')}</span>}</div>
              <h3 className="h2 w9" style={{ margin: 0 }}>{it.name}</h3>
              <div className="col" style={{ gap: 2 }}>
                <span className="d-lg w9" style={{ fontSize: 'clamp(2rem, 4vw, 2.75rem)' }}>{levelMoney(it.price, levels.currency, lang)}<span className="t-sm t-mute w4"> / {s('mes', 'month')}</span></span>
                {it.credits ? <span className="t-sm">{credits(it.credits, lang)} {s('créditos al mes', 'credits a month')}</span> : null}
              </div>
              <ul className="offer-sub t-sm" style={{ margin: 0 }}>{it.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
              {!accepted && <button type="button" className={`btn ${rec ? 'btn-primary' : 'btn-secondary'}`} style={{ marginTop: 'auto' }} onClick={() => onPick(n)}>{s('Elegir este nivel', 'Choose this level')}</button>}
            </div>
          );
        })}
      </div>
      {levels.note && <p className="t-sm" style={{ margin: 0 }}><b>{levels.note}</b></p>}
    </section>
  );
}

/** Something only this client gets: a title and a few points. */
export function CustomSection({ custom }: { custom?: { title?: string; body?: string } }) {
  if (!custom?.title && !custom?.body) return null;
  const lines = (custom.body ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
  return (
    <section className="day-sky col g24 px-5 py-16 sm:px-14" data-section="0" data-block="custom">
      {custom.title && <h2 className="d-lg" style={{ maxWidth: '48rem' }}><span className="w9">{custom.title}</span></h2>}
      {lines.length > 1 ? <ul className="pp-points">{lines.map((l) => <li key={l}>{l}</li>)}</ul> : lines[0] && <p className="t-lg" style={{ maxWidth: '48rem', margin: 0 }}>{lines[0]}</p>}
    </section>
  );
}
