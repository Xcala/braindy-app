// Slides added with «Método NicoMarca» (2026-12-11): the audit with scores, the 6-month goals, the price anchor (what other
// brands invested with Nicolas, right before the price), who NickMark is, and the capabilities at the end.
// Audit and goals are written by the proposal chat after researching the client; they hide while empty.
type Lang = 'en' | 'es';
const S = (lang: Lang) => (es: string, en: string) => (lang === 'es' ? es : en);

export interface Audit { headline?: string; scores?: Array<{ area: string; score: number; note?: string }>; facts?: Array<{ label: string; value: string; source?: string }> }
export interface Goals { horizon?: string; items?: Array<{ label: string; now: string; target: string }> }

export function AuditSection({ audit, lang, name }: { audit?: Audit; lang: Lang; name: string }) {
  const s = S(lang);
  const scores = audit?.scores ?? [];
  const facts = audit?.facts ?? [];
  if (!scores.length && !facts.length) return null;
  const avg = scores.length ? Math.round((scores.reduce((a, x) => a + x.score, 0) / scores.length) * 10) / 10 : null;
  return (
    <section className="col g32 px-5 py-16 sm:px-14" data-section="0" data-block="audit">
      <div className="row between g16 wrap" style={{ alignItems: 'flex-end' }}>
        <div className="col g12" style={{ maxWidth: '48rem' }}>
          <span className="sec-num">{s('Diagnóstico', 'Audit')}{name ? ` · ${name}` : ''}</span>
          <h2 className="d-lg"><span className="w9">{audit?.headline || s('Lo que muestran los datos.', 'What the data shows.')}</span></h2>
        </div>
        {avg !== null && <div className="col" style={{ alignItems: 'flex-end' }}><b className="day-num" style={{ fontSize: '3rem' }}>{avg.toLocaleString(lang === 'es' ? 'es-CO' : 'en-US')}</b><span className="t-xs t-mute">{s('promedio sobre 10', 'average out of 10')}</span></div>}
      </div>
      {scores.length > 0 && (
        <div className="mt-scores">
          {scores.map((x) => (
            <div key={x.area} className="card col g8">
              <div className="row between g12"><b>{x.area}</b><b className="day-num" style={{ fontSize: '1.5rem' }}>{x.score}<span className="t-xs t-mute">/10</span></b></div>
              <span className="mt-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(10, x.score)) * 10}%` }} /></span>
              {x.note && <span className="t-sm t-mute">{x.note}</span>}
            </div>
          ))}
        </div>
      )}
      {facts.length > 0 && (
        <div className="mt-facts">
          {facts.map((f) => (
            <div key={f.label + f.value} className="col g4"><b className="day-num" style={{ fontSize: '1.75rem' }}>{f.value}</b><span className="t-sm">{f.label}</span>{f.source && <span className="t-xs t-mute">{s('Fuente', 'Source')}: {f.source}</span>}</div>
          ))}
        </div>
      )}
    </section>
  );
}

export interface Shot { url: string; caption?: string }

/** «Así se ve hoy»: real images of the client's brand (site, packaging, social), so they see themselves before the change. */
export function ShotsSection({ shots, lang, name }: { shots?: Shot[]; lang: Lang; name: string }) {
  const s = S(lang);
  const list = (shots ?? []).filter((x) => x.url).slice(0, 8);
  if (!list.length) return null;
  return (
    <section className="col g32 px-5 py-16 sm:px-14" data-section="0" data-block="shots">
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">{s('Así se ve hoy', 'How it looks today')}{name ? ` · ${name}` : ''}</span>
        <h2 className="d-lg"><span className="w9">{s('Tu marca, tal como la ve tu cliente.', 'Your brand, as your customer sees it.')}</span></h2>
      </div>
      <div className={`mt-shots n${Math.min(list.length, 4)}`}>
        {list.map((x) => (
          <figure key={x.url} className="col g8">
            <img src={x.url} alt={x.caption ?? ''} loading="lazy" />
            {x.caption && <figcaption className="t-sm t-mute">{x.caption}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}

export function GoalsSection({ goals, lang }: { goals?: Goals; lang: Lang }) {
  const s = S(lang);
  const items = goals?.items ?? [];
  if (!items.length) return null;
  return (
    <section className="day-sky col g32 px-5 py-16 sm:px-14" data-section="0" data-block="goals">
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">{s('Metas', 'Goals')}</span>
        <h2 className="d-lg"><span className="w3">{s('A dónde llegamos en', 'Where we get in')}</span> <span className="w9">{goals?.horizon || s('6 meses.', '6 months.')}</span></h2>
      </div>
      <div className="mt-goals">
        {items.map((g) => (
          <div key={g.label} className="card col g8">
            <span className="t-sm t-mute">{g.label}</span>
            <div className="row g12" style={{ alignItems: 'baseline', flexWrap: 'wrap' }}><span className="h3 t-mute" style={{ margin: 0 }}>{g.now}</span><span aria-hidden="true">→</span><b className="day-num" style={{ fontSize: '2rem' }}>{g.target}</b></div>
          </div>
        ))}
      </div>
      <p className="t-xs t-mute" style={{ margin: 0 }}>{s('Metas de trabajo, no promesas: las medimos juntos cada mes.', 'Working goals, not promises: we measure them together every month.')}</p>
    </section>
  );
}

/** The anchor: what other brands invested with Nicolas. Official figures (Nicolas, 2026-12-11): the larger ones are the real ones. */
export function AnchorSection({ lang }: { lang: Lang }) {
  const s = S(lang);
  const rows = [
    { brand: 'DataCrédito Experian Empresas', amount: '+$900M COP', what: s('+55 mil visitas al día', '+55K visits a day') },
    { brand: 'Cemex ConcretoPro', amount: '$325M COP', what: s('+1.800 suscriptores', '+1,800 subscribers') },
    { brand: 'Del Vecchio', amount: '+$250M COP', what: s('+24 % en ventas; luego la compró Alquería', '+24% in sales; then Alquería bought it') },
  ];
  return (
    <section className="col g32 px-5 py-16 sm:px-14" data-section="0" data-block="anchor">
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">{s('Contexto', 'Context')}</span>
        <h2 className="d-lg"><span className="w3">{s('Lo que han invertido', 'What other brands')}</span> <span className="w9">{s('otras marcas.', 'have invested.')}</span></h2>
      </div>
      <div className="mt-anchor">
        {rows.map((r) => (
          <div key={r.brand} className="card col g8"><b className="day-num" style={{ fontSize: '2.25rem' }}>{r.amount}</b><b>{r.brand}</b><span className="t-sm t-mute">{r.what}</span></div>
        ))}
      </div>
      <p className="t-lg" style={{ maxWidth: '48rem', margin: 0 }}>{s('Hoy, con Nicolás y sus Brains, llegas a ese nivel con una inversión mensual mucho menor.', 'Today, with Nicolas and his Brains, you reach that level for a far smaller monthly investment.')}</p>
    </section>
  );
}

export function NickMarkSection({ lang }: { lang: Lang }) {
  const s = S(lang);
  const facts = [
    [s('Un reality en Silicon Valley', 'A reality show in Silicon Valley'), s('«Una APP en mi Cabeza», Canal Trece.', '«Una APP en mi Cabeza», Canal Trece.')],
    [s('Vive en San Francisco', 'Lives in San Francisco'), s('Rodeado de la innovación que llega primero a tu marca.', 'Surrounded by the innovation that reaches your brand first.')],
    [s('Cofundador de Revista Level', 'Co-founder of Revista Level'), s('Desde San Francisco cubre la inteligencia artificial.', 'Covers artificial intelligence from San Francisco.')],
    [s('Oro en Londres, 2024', 'Gold in London, 2024'), s('World Brand Design Society: único estudio colombiano con Gold ese año.', 'World Brand Design Society: the only Colombian studio with Gold that year.')],
    [s('Certificaciones', 'Certifications'), 'Claude Power User · NLP® Coach · Javeriana'],
    [s('Desde 2014', 'Since 2014'), s('250+ marcas · 12+ premios · Featured in Forbes.', '250+ brands · 12+ awards · Featured in Forbes.')],
  ];
  return (
    <section className="col g32 px-5 py-16 sm:px-14" data-section="0" data-block="nickmark">
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">NickMark</span>
        <h2 className="d-lg"><span className="w3">{s('Hola, soy Nicolás.', "Hi, I'm Nicolas.")}</span> <span className="w9">{s('Me puedes llamar NickMark.', 'You can call me NickMark.')}</span></h2>
      </div>
      <div className="mt-nick">
        {facts.map(([t, d]) => <div key={t} className="card col g8"><b className="h3" style={{ margin: 0 }}>{t}</b><span className="t-sm t-mute">{d}</span></div>)}
      </div>
    </section>
  );
}

export function CapabilitiesSection({ lang }: { lang: Lang }) {
  const s = S(lang);
  const groups = [
    [s('Investiga', 'Research'), s('Investigación de mercado · Analítica · Diagnóstico de marca', 'Market research · Analytics · Brand audit')],
    [s('Comunica', 'Communicate'), s('Marketing · Redes y contenido · Pauta · Métricas', 'Marketing · Social and content · Paid ads · Metrics')],
    [s('Crea', 'Create'), s('Naming · Identidad · Diseño · Video y motion', 'Naming · Identity · Design · Video and motion')],
    [s('Construye', 'Build'), s('Sitios web · Apps · Automatizaciones · Agentes de IA', 'Websites · Apps · Automations · AI agents')],
  ];
  return (
    <section className="col g32 px-5 py-16 sm:px-14" data-section="0" data-block="capabilities">
      <div className="col g12" style={{ maxWidth: '48rem' }}>
        <span className="sec-num">{s('Capacidades', 'Capabilities')}</span>
        <h2 className="d-lg"><span className="w3">{s('Y cuando lo necesites,', 'And whenever you need it,')}</span> <span className="w9">{s('todo lo demás.', 'everything else.')}</span></h2>
      </div>
      <div className="mt-nick">
        {groups.map(([t, d]) => <div key={t} className="card col g8"><b className="h3" style={{ margin: 0 }}>{t}</b><span className="t-sm t-mute">{d}</span></div>)}
      </div>
    </section>
  );
}
