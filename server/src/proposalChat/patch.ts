// What the chat may change in a proposal, as one Firestore update. Every field is optional: only what changes is sent.
export const SECTORS = ['food', 'restaurants', 'health', 'education', 'legal', 'realestate', 'mobility', 'tech', 'retail', 'industry', 'pets', 'personal', 'other'];
export const BLOCK_KEYS = ['cover', 'cases', 'credentials', 'reel', 'diagnosis', 'team', 'how', 'offer', 'levels', 'custom', 'start', 'app', 'talk', 'audit', 'goals', 'anchor', 'nickmark', 'capabilities', 'shots', 'appfilm'];

export type Input = Partial<Record<string, unknown>> & {
  prices?: number[]; credits?: number[]; caseIds?: string[]; logoIds?: string[]; levelNames?: string[]; levelBullets?: string[][];
  blocks?: Array<{ key: string; on: boolean }>;
};

export const UPDATE_SCHEMA = {
  type: 'object',
  properties: {
    company: { type: 'string', description: 'Client company or brand name' },
    contactName: { type: 'string' }, contactEmail: { type: 'string' }, contactPhone: { type: 'string', description: 'WhatsApp with country code' },
    title: { type: 'string', description: 'Proposal title, short (e.g. «Marca y presencia 2027»)' },
    audience: { type: 'string', enum: ['new', 'current', 'returning'], description: 'new client, current client (more work) or one to win back' },
    scope: { type: 'string', enum: ['company', 'group'], description: 'one company or a business group with several brands' },
    lang: { type: 'string', enum: ['es', 'en'], description: 'Language the client reads' },
    validUntil: { type: 'string', description: 'YYYY-MM-DD' },
    sector: { type: 'string', enum: SECTORS },
    today: { type: 'string', description: '«Lo que vemos · hoy»: 1–2 sentences, client-facing, in the client language' },
    insights: { type: 'string', description: 'Key findings today, one per line' },
    points: { type: 'array', items: { type: 'string' }, description: 'Hero of the 3D proposal: 3–4 bullets of at most 8 words each, what they have and what fails today; **bold** the key words' },
    target: { type: 'string', description: '«A dónde lo llevamos»: 1–2 sentences, client-facing' },
    changes: { type: 'string', description: 'What changes, one per line' },
    caseIds: { type: 'array', items: { type: 'string' }, description: 'Success cases to show, in order (ids from «casos»). Max 8.' },
    logoIds: { type: 'array', items: { type: 'string' }, description: 'Case ids whose logos run in the strip at the close of the 3D proposal: brands close to this client (same country or sector). Max 40.' },
    recommendedLevel: { type: 'integer', enum: [1, 2, 3] },
    prices: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3, description: 'Monthly price of levels 1–3 for this client' },
    credits: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
    currency: { type: 'string', enum: ['usd', 'cop'] },
    levelNames: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 },
    levelBullets: { type: 'array', items: { type: 'array', items: { type: 'string' } }, minItems: 3, maxItems: 3, description: 'What each level includes, 3–6 short points each' },
    levelNote: { type: 'string', description: 'Small print under the levels (e.g. taxes, minimum term)' },
    customTitle: { type: 'string', description: 'Title of the free block (something only this client gets)' },
    customBody: { type: 'string', description: 'Free block points, one per line' },
    blocks: { type: 'array', description: 'The whole slide order, each on or off. Keys: ' + BLOCK_KEYS.join(', ') + '. cover stays first, talk last.',
      items: { type: 'object', properties: { key: { type: 'string', enum: BLOCK_KEYS }, on: { type: 'boolean' } }, required: ['key', 'on'] } },
    auditHeadline: { type: 'string', description: 'Audit slide headline, contrast style (e.g. «La misión es clara. El sitio web, invisible.»)' },
    auditScores: { type: 'array', maxItems: 16, description: 'The 0–10 audit of the whole brand (Brand OS), one per area, grouped by layer: strategy (positioning, portfolio, authority), image (logo, visual system, packaging, product photos), web (site, own online store, marketplaces), comms (SEO and AI visibility, content and social, reputation), ops (service and conversion)',
      items: { type: 'object', properties: { area: { type: 'string' }, score: { type: 'number' }, note: { type: 'string', description: 'One clear sentence' }, layer: { type: 'string', enum: ['strategy', 'image', 'web', 'comms', 'ops'] } }, required: ['area', 'score'] } },
    auditFacts: { type: 'array', maxItems: 6, description: 'Hard data found while researching (visits a month, % paid traffic, followers…), each with its source',
      items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'string' }, source: { type: 'string' } }, required: ['label', 'value'] } },
    goals: { type: 'array', maxItems: 6, description: '6-month goals with numbers: from now to target (only with real data behind)',
      items: { type: 'object', properties: { label: { type: 'string' }, now: { type: 'string' }, target: { type: 'string' } }, required: ['label', 'now', 'target'] } },
    shots: { type: 'array', maxItems: 8, description: '«Así se ve hoy» images, to reorder, re-caption or remove them (only urls already in the proposal; new images come from braindy_proposal_image)',
      items: { type: 'object', properties: { url: { type: 'string' }, caption: { type: 'string' } }, required: ['url'] } },
    goalsHorizon: { type: 'string', description: 'Default «6 meses» / «6 months»' },
    offerKind: { type: 'string', enum: ['build', 'rebuild'], description: 'Build/BOS proposals only (no levels): new brand or renewal' },
    phases: { type: 'array', description: 'Build/BOS proposals only: the Neuro phases sold, each with this client price (null = included, no own price)',
      items: { type: 'object', properties: { key: { type: 'string', enum: ['strategy', 'image', 'web'] }, price: { type: ['number', 'null'] } }, required: ['key'] } },
    bos: { type: ['string', 'null'], enum: ['starter', 'intermediate', 'fullstack', null], description: 'Build/BOS proposals only: the BOS plan after the project, or null' },
    bosMonthly: { type: 'number' },
    bosPrices: { type: 'object', description: 'Always three options: the monthly price of each BOS level (section 4 of the method, the client size row), the chosen bos is the recommended one',
      properties: { starter: { type: 'number' }, intermediate: { type: 'number' }, fullstack: { type: 'number' } } },
    bosCredits: { type: 'object', description: 'Credits a month in the app per level (default 10000/20000/30000)', properties: { starter: { type: 'number' }, intermediate: { type: 'number' }, fullstack: { type: 'number' } } },
    bosSpots: { type: 'object', description: 'New spots this month per level (default 10/6/3)', properties: { starter: { type: 'number' }, intermediate: { type: 'number' }, fullstack: { type: 'number' } } },
    bosMonths: { type: 'number', description: 'Default 6' },
    offerNote: { type: 'string', description: 'One line under the total (e.g. 10% off paying upfront)' },
    view: { type: 'string', enum: ['auto', 'page', 'slides', 'experience'], description: 'How the client link opens' },
    notes: { type: 'string', description: 'Internal notes, never shown to the client' },
  },
};

const str = (v: unknown, max = 1500) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);

export function patchOf(p: FirebaseFirestore.DocumentData, x: Input): { patch: Record<string, unknown>; changed: string[] } {
  const patch: Record<string, unknown> = {};
  const changed: string[] = [];
  const set = (path: string, v: unknown, label: string) => { if (v !== undefined) { patch[path] = v; changed.push(label); } };
  set('prospect.company', str(x.company, 120), 'empresa');
  set('prospect.name', str(x.contactName, 120), 'contacto');
  set('prospect.email', str(x.contactEmail, 160), 'correo');
  set('prospect.phone', str(x.contactPhone, 40), 'WhatsApp');
  set('title', str(x.title, 120), 'título');
  if (x.audience === 'new' || x.audience === 'current' || x.audience === 'returning') set('audience', x.audience, 'tipo de cliente');
  if (x.scope === 'company' || x.scope === 'group') set('scope', x.scope, 'empresa o grupo');
  if (x.lang === 'es' || x.lang === 'en') set('lang', x.lang, 'idioma');
  if (typeof x.validUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.validUntil)) set('validUntil', x.validUntil, 'vigencia');
  if (typeof x.sector === 'string' && SECTORS.includes(x.sector)) set('sector', x.sector, 'sector');
  set('fromA.today', str(x.today), 'lo que vemos');
  if (Array.isArray(x.points)) set('fromA.points', x.points.filter((s) => typeof s === 'string').map((s) => s.slice(0, 90)).slice(0, 4), 'puntos del inicio');
  set('fromA.insights', str(x.insights), 'hallazgos');
  set('toB.target', str(x.target), 'a dónde lo llevamos');
  set('toB.changes', str(x.changes), 'qué cambia');
  if (Array.isArray(x.caseIds)) set('caseIds', x.caseIds.filter((s) => typeof s === 'string').slice(0, 8), 'casos');
  if (Array.isArray(x.logoIds)) set('logoIds', x.logoIds.filter((s) => typeof s === 'string').slice(0, 40), 'logos');
  set('notes', str(x.notes, 3000), 'notas');
  if (x.view === 'auto' || x.view === 'page' || x.view === 'slides') set('view', x.view, 'cómo se abre');
  if (x.customTitle !== undefined || x.customBody !== undefined) {
    set('custom', { title: str(x.customTitle, 120) ?? p.custom?.title ?? '', body: str(x.customBody, 2000) ?? p.custom?.body ?? '' }, 'bloque libre');
  }
  const rows = (v: unknown, keys: string[], max: number) => Array.isArray(v)
    ? v.filter((r) => r && typeof r === 'object').slice(0, max).map((r) => Object.fromEntries(keys.map((k) => [k, (r as Record<string, unknown>)[k]])
      .filter(([, val]) => val !== undefined).map(([k, val]) => [k, typeof val === 'number' ? val : str(val, 300)]))) : undefined;
  if (x.auditHeadline !== undefined || x.auditScores !== undefined || x.auditFacts !== undefined) {
    const scores = (rows(x.auditScores, ['area', 'score', 'note', 'layer'], 16) ?? p.audit?.scores ?? [])
      .map((r: Record<string, unknown>) => ({ ...r, score: Math.max(0, Math.min(10, Number(r.score) || 0)) }));
    set('audit', { headline: str(x.auditHeadline, 160) ?? p.audit?.headline ?? '', scores, facts: rows(x.auditFacts, ['label', 'value', 'source'], 6) ?? p.audit?.facts ?? [] }, 'diagnóstico');
  }
  if (x.goals !== undefined || x.goalsHorizon !== undefined) {
    set('goals', { horizon: str(x.goalsHorizon, 40) ?? p.goals?.horizon ?? '', items: rows(x.goals, ['label', 'now', 'target'], 6) ?? p.goals?.items ?? [] }, 'metas');
  }
  if (Array.isArray(x.shots)) {
    const have = new Map(((p.shots ?? []) as Array<{ url: string; path?: string; caption?: string }>).map((s) => [s.url, s]));
    const next = (x.shots as Array<{ url?: string; caption?: unknown }>).filter((s) => s && have.has(String(s.url))).slice(0, 8)
      .map((s) => ({ ...have.get(String(s.url))!, caption: s.caption === undefined ? have.get(String(s.url))!.caption ?? '' : str(s.caption, 160) ?? '' }));
    set('shots', next, 'imágenes');
  }
  if (Array.isArray(x.blocks)) {
    const seen = new Set<string>();
    const list = x.blocks.filter((b) => b && BLOCK_KEYS.includes(b.key) && !seen.has(b.key) && seen.add(b.key)).map((b) => ({ key: b.key, on: b.on !== false }));
    const sorted = [...list.filter((b) => b.key === 'cover'), ...list.filter((b) => b.key !== 'cover' && b.key !== 'talk'), ...list.filter((b) => b.key === 'talk')];
    if (sorted.length) set('blocks', sorted, 'láminas');
  }
  const off = p.options?.offer;
  // A number per BOS level (credits, spots): the new values, else the saved ones.
  const lvl = (k: 'bosCredits' | 'bosSpots') => {
    const v = x[k];
    if (v && typeof v === 'object') return { [k]: Object.fromEntries(['starter', 'intermediate', 'fullstack'].map((l) => [l, Number((v as Record<string, unknown>)[l])]).filter(([, n]) => Number.isFinite(n) && (n as number) > 0).map(([l, n]) => [l, Math.round(n as number)])) };
    return off?.[k] ? { [k]: off[k] } : {};
  };
  if (off && !p.levels && (x.offerKind || x.phases || x.bos !== undefined || x.bosMonthly !== undefined || x.bosPrices !== undefined || x.bosCredits !== undefined || x.bosSpots !== undefined || x.bosMonths !== undefined || x.offerNote !== undefined)) {
    const keys = ['strategy', 'image', 'web'];
    const phases = Array.isArray(x.phases)
      ? Object.fromEntries((x.phases as Array<{ key?: string; price?: unknown }>).filter((ph) => keys.includes(String(ph?.key)))
        .map((ph) => [ph.key, typeof ph.price === 'number' ? Math.max(0, Math.round(ph.price)) : null]))
      : off.phases ?? {};
    const bos = x.bos === undefined ? off.bos ?? null : ['starter', 'intermediate', 'fullstack'].includes(String(x.bos)) ? x.bos : null;
    // Keep every field the chat does not touch (Caobos' own box, months per level, extras…): it used to drop them (2026-12-14).
    const next = {
      ...off,
      kind: x.offerKind === 'build' || x.offerKind === 'rebuild' ? x.offerKind : off.kind ?? 'build', phases, bos,
      bosMonthly: typeof x.bosMonthly === 'number' ? Math.round(x.bosMonthly) : off.bosMonthly ?? null,
      bosMonths: typeof x.bosMonths === 'number' ? Math.round(x.bosMonths) : off.bosMonths ?? 6,
      ...(x.bosPrices && typeof x.bosPrices === 'object' ? { bosPrices: Object.fromEntries(['starter', 'intermediate', 'fullstack']
        .map((k) => [k, Number((x.bosPrices as Record<string, unknown>)[k])]).filter(([, v]) => Number.isFinite(v) && (v as number) > 0).map(([k, v]) => [k, Math.round(v as number)])) }
        : off.bosPrices ? { bosPrices: off.bosPrices } : {}),
      ...lvl('bosCredits'), ...lvl('bosSpots'),
      ...(x.offerNote !== undefined ? { note: str(x.offerNote, 300) ?? '' } : off.note !== undefined ? { note: off.note } : {}),
    };
    const project = keys.some((k) => k in phases);
    const path = project && bos ? 'transform' : project ? 'launch' : 'continuity';
    const total = keys.reduce((a, k) => a + (Number((phases as Record<string, unknown>)[k]) || 0), 0);
    set('options.offer', next, 'propuesta (fases y BOS)');
    patch.recommended = path;
    patch[`options.${path}.amount`] = total || null;
    patch[`options.${path}.monthly`] = bos ? next.bosMonthly ?? null : null;
  }
  const lv = p.levels;
  if (lv && (x.prices || x.credits || x.recommendedLevel || x.currency || x.levelNames || x.levelBullets || x.levelNote !== undefined)) {
    const items = (lv.items as Array<Record<string, unknown>>).map((it, i) => ({
      ...it,
      ...(typeof x.prices?.[i] === 'number' ? { price: Math.max(0, Math.round(x.prices[i])) } : {}),
      ...(typeof x.credits?.[i] === 'number' ? { credits: Math.max(0, Math.round(x.credits[i])) } : {}),
      ...(typeof x.levelNames?.[i] === 'string' && x.levelNames[i].trim() ? { name: x.levelNames[i].trim().slice(0, 60) } : {}),
      ...(Array.isArray(x.levelBullets?.[i]) ? { bullets: x.levelBullets[i].filter((b) => typeof b === 'string' && b.trim()).map((b) => b.trim().slice(0, 160)).slice(0, 8) } : {}),
    }));
    const rec = [1, 2, 3].includes(Number(x.recommendedLevel)) ? Number(x.recommendedLevel) : lv.recommended;
    const currency = x.currency === 'usd' || x.currency === 'cop' ? x.currency : lv.currency;
    const note = x.levelNote !== undefined ? str(x.levelNote, 400) : lv.note;
    set('levels', { ...lv, items, recommended: rec, currency, ...(note !== undefined ? { note } : {}) }, 'niveles');
  }
  // The proposal's own currency (the offer's prices read it): a Spanish proposal in dollars used to stay in COP (2026-12-15).
  if ((x.currency === 'usd' || x.currency === 'cop') && x.currency !== p.currency) set('currency', x.currency, 'moneda');
  return { patch, changed };
}
