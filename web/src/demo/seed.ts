// Demo build only: the made-up brand «Aurora Café» (Bogotá), the same one the «Brand OS» promo video uses. Every name,
// number and image is invented; nothing here comes from a real client. Images are served from /demo-media/.
/* eslint-disable */
export const DEMO_BRAND = 'aurora-cafe';
export const DEMO_USER = { uid: 'demo-laura', email: 'laura@auroracafe.demo', displayName: 'Laura', photoURL: null as string | null };

type D = Record<string, unknown>;
/** path → data. Dates are { $ts: ms } (the fake Firestore turns them into Timestamps), relative to the visit. */
export function SEED(): Record<string, D> {
const B = DEMO_BRAND, M = '/demo-media/', SITE = '/demo-media/sitio.html';
const now = Date.now(), day = 864e5;
const ts = (d: number, h = 10) => ({ $ts: now + d * day + (h - 12) * 36e5 });
const ymd = (d: number) => new Date(now + d * day).toISOString().slice(0, 10);
const docs: Record<string, D> = {};
const put = (p: string, d: D) => { docs[p] = d; };
const bp = (p: string) => `brands/${B}/${p}`;

// Recording the Wrap videos (video/wrap): a brand's real year can be fed in before the app loads.
const FEED = (globalThis as { __wrapFeed?: { data: { brandName: string }; logoUrl?: string } }).__wrapFeed;
put(`brands/${B}`, { name: FEED?.data.brandName ?? 'Aurora Café', slug: B, kind: 'brand', groupId: null, ancestors: [], status: 'active', logoUrl: FEED?.logoUrl ?? M + 'logo.png', legacyIds: {}, createdAt: ts(-120), resultsOn: true, metricoolBrand: 'demo', voiceAgent: { agentId: 'demo' }, metricoolNetworks: ['instagram', 'facebook', 'tiktok', 'linkedin'],
  onboarding: { step: 'live', contractId: 'c1', liveAt: ts(-60), signedAt: ts(-75), kickoffAt: ts(-70) } });
put(bp('context/identity'), { logos: { primary: M + 'logo_final.png', secondary: M + 'logo_negativo.png', icon: M + 'logo_icono.png', variations: [] },
  colors: [{ hex: '#C2410C', name: 'Terracota' }, { hex: '#3B2416', name: 'Espresso' }, { hex: '#FFF4E6', name: 'Crema' }, { hex: '#7C9A6B', name: 'Salvia' }, { hex: '#F2C14E', name: 'Miel' }],
  typography: [{ fontFamily: 'Red Hat Display', type: 'google', role: 'Titulares' }], concept: [], documents: [] });

// ── archivos ──
const files: Array<[string, string, string, string, number]> = [ // id, título, carpeta, archivo, días
  ['a1', 'Logo final.png', 'Entregas aprobadas/Logo', 'logo_final.png', -40], ['a2', 'Logo final negativo.png', 'Entregas aprobadas/Logo', 'logo_negativo.png', -40],
  ['a3', 'Logo final ícono.png', 'Entregas aprobadas/Logo', 'logo_icono.png', -40], ['a4', 'Paleta de color.png', 'Marca', 'paleta.png', -38],
  ['a5', 'Logo final (fondo crema).png', 'Marca', 'logo_final.png', -38], ['a6', 'Cold brew de panela.png', 'Entregas aprobadas/Lanzamiento cold brew', 'lanz_v2.jpg', -3],
  ['a7', 'Desayunos.jpg', 'Redes', 'post1.jpg', -12], ['a8', 'Latte de avena.jpg', 'Redes', 'post2.jpg', -10], ['a9', 'Pan de bono.jpg', 'Redes', 'post3.jpg', -8],
  ['a10', 'Origen Huila.jpg', 'Redes', 'post4.jpg', -6], ['a11', 'Brunch.jpg', 'Redes', 'post5.jpg', -4], ['a12', 'Horario.jpg', 'Redes', 'post6.jpg', -2],
  ['a13', 'Pauta historia.jpg', 'Pauta', 'ad_vert.jpg', -5], ['a14', 'Pauta feed.jpg', 'Pauta', 'ad_feed.jpg', -5],
];
for (const [id, title, folder, f, d] of files) {
  const img = f.endsWith('.png') ? 'image/png' : 'image/jpeg';
  put(bp(`assets/${id}`), { title, folder, contentType: img, size: 240000 + id.length * 9000, storagePath: `brands/${B}/files/${f}`, source: folder.startsWith('Entregas') ? 'approved' : 'upload',
    type: 'file', mtimeMs: now + d * day, uploadedAt: ts(d), ext: f.split('.').pop(), ai: { summary: title.replace(/\.\w+$/, ''), tags: title.toLowerCase().includes('logo') ? ['logo', 'logo final', 'aprobado'] : ['redes'], text: '' },
    ...(id === 'a6' ? { requestId: 'r1', versionId: 'v2' } : {}) });
}
put(bp('assets/a15'), { title: 'Contrato firmado.pdf', folder: 'Contratos', contentType: 'application/pdf', size: 412000, storagePath: `brands/${B}/files/contrato.pdf`, source: 'upload', type: 'file', mtimeMs: now - 75 * day, uploadedAt: ts(-75), ext: 'pdf' });
put(bp('assets/a16'), { title: 'Factura octubre.pdf', folder: 'Facturas', contentType: 'application/pdf', size: 96000, storagePath: `brands/${B}/files/factura.pdf`, source: 'upload', type: 'file', mtimeMs: now - 26 * day, uploadedAt: ts(-26), ext: 'pdf' });
const cnt = (f: string) => files.filter((x) => x[2] === f).length;
put(bp('context/fileIndex'), { folders: [
  { path: 'Entregas aprobadas', files: 0, bytes: 0 }, { path: 'Entregas aprobadas/Logo', files: 3, bytes: 900000 }, { path: 'Entregas aprobadas/Lanzamiento cold brew', files: 1, bytes: 300000 },
  { path: 'Marca', files: cnt('Marca'), bytes: 600000 }, { path: 'Redes', files: cnt('Redes'), bytes: 1800000 }, { path: 'Pauta', files: 2, bytes: 700000 },
  { path: 'Contratos', files: 1, bytes: 412000 }, { path: 'Facturas', files: 1, bytes: 96000 }] });

// ── pedidos ──
const steps = (cur: number) => (['researcher', 'marketer', 'creator', 'builder'] as const).map((brain, i) => ({ brain, task: ['Revisa referencias de la marca', 'Escribe el mensaje', 'Diseña la pieza', 'Prepara los formatos'][i], state: i < cur ? 'done' : i === cur ? 'doing' : 'todo', at: now - (4 - i) * 36e5 }));
const req = (id: string, title: string, status: string, stage: string, d: number, extra: Record<string, unknown> = {}) => put(bp(`requests/${id}`), {
  title, category: 'social', subcategory: 'organic', formatType: 'Post estático', cards: { product: { text: title, links: [], files: [] } }, dueDate: ymd(d + 5), status, stage, leadBrain: 'creator', helperBrains: ['marketer'],
  approvalLevel: 'self', plan: { scope: ['1 pieza para Instagram', 'Versión historia'], firstDelivery: ymd(d + 2), note: '', approved: true }, versionCount: 0, latestVersion: null, createdBy: DEMO_USER.uid, createdAt: ts(d), updatedAt: ts(d + 1), ...extra });
req('r1', 'Lanzamiento cold brew de panela', 'to_approve', 'clientApproval', -4, { versionCount: 2, latestVersion: 'v2' });
put(bp('requests/r1/versions/v1'), { n: 1, files: [{ name: 'cold-brew-v1.png', contentType: 'image/jpeg', size: 300000, url: M + 'lanz_v1.jpg' }], notes: 'Primera propuesta', reason: 'Fondo claro y foto pequeña.', brain: 'creator', published: true,
  approval: { state: 'changes_requested', by: DEMO_USER.uid, at: ts(-3), note: 'Que se vea el vaso.' }, createdAt: ts(-3, 9), publishedAt: ts(-3, 9) });
put(bp('requests/r1/versions/v2'), { n: 2, files: [{ name: 'cold-brew-v2.png', contentType: 'image/jpeg', size: 300000, url: M + 'lanz_v2.jpg' }], notes: 'Foto a sangre, estilo lujo', reason: 'Pediste algo más premium: el vaso es el centro, negro y dorado.', brain: 'creator', published: true,
  approval: { state: 'pending' }, createdAt: ts(-1, 9), publishedAt: ts(-1, 9) });
put(bp('requests/r1/comments/c1'), { author: DEMO_USER.uid, text: 'Me gusta, pero que se vea el vaso.', versionId: 'v1', kind: 'changes_requested', createdAt: ts(-3) });
req('r2', 'Carrusel menú de brunch', 'in_production', 'work', -1, { work: { state: 'working', current: 'creator', steps: steps(2) } });
req('r3', 'Historia horario de diciembre', 'in_production', 'plan', 0, { work: { state: 'working', current: 'researcher', steps: steps(0) } });
req('r4', 'Logo y paleta', 'approved', 'approved', -45, { category: 'branding', subcategory: 'identity', formatType: 'Logo', versionCount: 1, latestVersion: 'v1', approvedAt: ts(-40) });
put(bp('requests/r4/versions/v1'), { n: 1, files: [{ name: 'logo.png', contentType: 'image/png', size: 200000, url: M + 'logo_final.png' }], notes: 'Logo final', reason: '', brain: 'creator', published: true, approval: { state: 'approved', by: DEMO_USER.uid, at: ts(-40) }, createdAt: ts(-41), publishedAt: ts(-41) });
req('r5', 'Post pan de bono', 'approved', 'approved', -9, { versionCount: 1, latestVersion: 'v1', approvedAt: ts(-8) });
put(bp('requests/r5/versions/v1'), { n: 1, files: [{ name: 'pan.jpg', contentType: 'image/jpeg', size: 200000, url: M + 'post3.jpg' }], notes: '', reason: '', brain: 'creator', published: true, approval: { state: 'approved', by: DEMO_USER.uid, at: ts(-8) }, createdAt: ts(-9), publishedAt: ts(-9) });

// ── sitio ──
put(bp('links/web'), { section: 'apps', kind: 'web', title: 'auroracafe.demo', url: SITE, description: 'Sitio web de Aurora Café', status: 'live', ogImage: M + 'post1.jpg', embeddable: true, createdAt: ts(-50) });
const chg: Array<[string, string, string]> = [['Nuevo menú de brunch', 'delivered', 'Menú'], ['Botón de domicilios arriba', 'delivered', 'Inicio'], ['Fotos de la sede Chapinero', 'in_progress', 'Sedes'], ['Horario de diciembre', 'client', 'Inicio']];
chg.forEach(([title, status, group], i) => put(bp(`siteChanges/s${i}`), { key: `s${i}`, group, title, request: title, source: 'client', delivered: status === 'delivered' ? title : '', status, siteUrl: SITE, link: SITE, order: i, updatedAt: ts(-i - 1) }));

// ── redes y pauta ──
const posts: Array<[number, string, string, string]> = [[-12, 'post1.jpg', 'Despierta con calma', 'published'], [-10, 'post2.jpg', 'Latte de avena', 'published'], [-8, 'post3.jpg', 'Pan de bono a las 7', 'published'],
  [-6, 'post4.jpg', 'Café de Huila', 'published'], [-4, 'post5.jpg', 'Brunch de fin de semana', 'published'], [-2, 'post6.jpg', 'Abrimos 6:30 a. m.', 'published'],
  [1, 'lanz_v2.jpg', 'Nuevo: cold brew de panela', 'scheduled'], [3, 'post2.jpg', 'Latte de avena', 'scheduled'], [5, 'post5.jpg', 'Brunch', 'scheduled'], [8, 'post1.jpg', 'Desayunos', 'scheduled']];
// calendario lleno para el video: 1–2 piezas casi todos los días (solo emuladores)
const IMG = ['post1.jpg', 'post2.jpg', 'post3.jpg', 'post4.jpg', 'post5.jpg', 'post6.jpg', 'lanz_v2.jpg', 'bf.jpg', 'poster.jpg'];
const TIT = ['Despierta con calma', 'Latte de avena', 'Pan de bono a las 7', 'Café de Huila', 'Brunch de fin de semana', 'Abrimos 6:30 a. m.', 'Cold brew de panela', 'Black Friday 2 × 1', 'Noche de jazz', 'Reel: así tostamos', 'Carrusel: métodos', 'Historia: barista del mes'];
const NETS = [['instagram'], ['instagram', 'facebook'], ['tiktok'], ['instagram', 'tiktok'], ['linkedin'], ['facebook']];
const cal: Array<[number, string, string, string, number, string[]]> = posts.map(([d, img, t, st], i) => [d, img, t, st, 9 + (i % 4), i % 2 ? ['instagram', 'facebook'] : ['instagram']]);
for (let d = -28; d <= 30; d++) { if (posts.some((p) => p[0] === d)) continue; const k = (d + 40) % 7; if (k === 3) continue;
  const n = k % 3 === 0 ? 2 : 1; for (let j = 0; j < n; j++) { const q = Math.abs(d * 3 + j * 5);
    cal.push([d, IMG[q % IMG.length], TIT[q % TIT.length], d < 0 ? 'published' : 'scheduled', j ? 18 : 8 + (q % 5), NETS[q % NETS.length]]); } }
cal.forEach(([d, img, t, st, h, nets], i) => put(bp(`socialPosts/p${i}`), { date: { $ts: +new Date(new Date().setHours(0, 0, 0, 0) + d * 864e5 + h * 36e5) }, text: t, title: t, type: /Reel/.test(t) ? 'reel' : /Carrusel/.test(t) ? 'carousel' : /Historia/.test(t) ? 'story' : 'post', status: st,
  networks: nets.map((network) => ({ network, status: st, url: st === 'published' ? `https://instagram.com/p/aurora${i}` : '' })), media: [{ url: M + img, kind: 'image' }], thumb: M + img }));
put(bp('adCampaigns/k1'), { platform: 'meta', name: 'Lanzamiento cold brew', objective: 'Ventas', state: 'live', color: '#C2410C', currency: 'COP', start: ts(-5), end: ts(16), budget: { amount: 60000, period: 'daily' },
  ads: [{ id: 'ad1', name: 'Historia · primer cold brew', state: 'live', creatives: [{ format: 'vertical', kind: 'image', path: `brands/${B}/pauta/ad_vert.jpg` }], text: { primary: 'Tu primer cold brew de panela va por nosotros.', headline: 'Reclámalo hoy', description: '', cta: 'Pedir ahora', link: SITE } },
    { id: 'ad2', name: 'Feed · 2 × 1', state: 'live', creatives: [{ format: 'feed', kind: 'image', path: `brands/${B}/pauta/ad_feed.jpg` }], text: { primary: 'Trae a alguien: 2 × 1 toda la semana.', headline: '2 × 1 en cold brew', description: '', cta: 'Ver menú', link: SITE } }] });
put(bp('adCampaigns/k2'), { platform: 'google', name: 'Búsqueda · café en Chapinero', objective: 'Visitas', state: 'live', color: '#2A7FFF', currency: 'COP', start: ts(-20), end: null, budget: { amount: 25000, period: 'daily' },
  ads: [{ id: 'g1', name: 'Anuncio de búsqueda', state: 'live', creatives: [], text: { primary: '', headline: 'Aurora Café · Chapinero', description: 'Café de origen y brunch. Abrimos 6:30 a. m.', cta: '', link: SITE, headlines: ['Aurora Café · Chapinero', 'Brunch sábados y domingos', 'Cold brew de panela'], descriptions: ['Café de origen y brunch. Abrimos 6:30 a. m.'] } }] });
put(bp('adCampaigns/k1/stats/totals'), { totals: { spend: 300000, impressions: 48200, reach: 31500, clicks: 1240, results: 186, resultLabel: 'Pedidos' }, ads: { ad1: { spend: 180000, impressions: 30100, reach: 21000, clicks: 820, results: 121 }, ad2: { spend: 120000, impressions: 18100, reach: 12400, clicks: 420, results: 65 } } });
put(bp('adCampaigns/k2/stats/totals'), { totals: { spend: 410000, impressions: 12800, reach: 9100, clicks: 960, results: 140, resultLabel: 'Visitas' }, ads: {} });

// ── resultados ──
const daily = Array.from({ length: 90 }, (_, i) => { const k = i / 89; const w = Math.sin(i * 0.7) * 0.12 + 1;
  return { d: ymd(i - 89), followers: Math.round(2400 + 1450 * k * k), views: Math.round((900 + 2600 * k) * w), reach: Math.round((700 + 2100 * k) * w), interactions: Math.round((40 + 160 * k) * w), posts: i % 3 ? 0 : 1, gained: Math.round(8 + 30 * k), lost: 3, likes: Math.round((30 + 120 * k) * w), comments: Math.round(4 + 12 * k), shares: Math.round(2 + 8 * k), saves: Math.round(3 + 10 * k) }; });
put(bp('socialStats/instagram'), { handle: '@auroracafe', daily, updatedAt: ts(0),
  posts: posts.filter((p) => p[3] === 'published').map(([d, img, t], i) => ({ id: `ig${i}`, date: ymd(d), type: 'post', text: t, image: M + img, url: `https://instagram.com/p/aurora${i}`, views: 3200 + i * 900, reach: 2600 + i * 700, likes: 180 + i * 45, comments: 12 + i * 3, saves: 20 + i * 6, shares: 8 + i * 2, interactions: 220 + i * 56, engagement: 6.4 + i * 0.3, clicks: 30 + i * 5, watchTime: 0, follows: 6 + i })),
  audience: { countries: [{ name: 'Colombia', n: 3420 }, { name: 'Estados Unidos', n: 180 }, { name: 'España', n: 90 }], cities: [{ name: 'Bogotá', n: 2950 }, { name: 'Medellín', n: 240 }], ageGender: [{ age: '18-24', gender: 'F', v: 18 }, { age: '25-34', gender: 'F', v: 31 }, { age: '25-34', gender: 'M', v: 22 }, { age: '35-44', gender: 'F', v: 15 }, { age: '35-44', gender: 'M', v: 9 }] } });
put(bp('webStats/ga4'), { daily: daily.map((x, i) => ({ d: x.d, users: Math.round(x.reach / 6), newUsers: Math.round(x.reach / 8), sessions: Math.round(x.reach / 5), engaged: Math.round(x.reach / 7), views: Math.round(x.reach / 3), engTime: 52, keyEvents: (i % 5) + 2 })), updatedAt: ts(0) });

// ── claves (solo metadatos; nunca un secreto) ──
const acc: Array<[string, string, string, string, string, number]> = [['Instagram', 'auroracafe', 'password', 'Redes', 'braindy', 0], ['Meta Business', 'Aurora Café', 'facebook', 'Pauta', 'client', 1],
  ['Google Ads', 'ads@auroracafe.demo', 'google', 'Pauta', 'client', 2], ['Dominio auroracafe.demo', 'admin', 'password', 'Sitio', 'braindy', 3], ['Hosting del sitio', 'Braindy', 'none', 'Sitio', 'braindy', 4],
  ['Rappi Aliados', 'pedidos@auroracafe.demo', 'password', 'Ventas', 'client', 5], ['Google Analytics', 'Aurora Café', 'google', 'Sitio', 'client', 6]];
acc.forEach(([platform, username, signIn, group, payer, order]) => put(bp(`accesses/x${order}`), { platform, username, link: '', notes: '', hasSecret: signIn === 'password', signIn, group, order, purpose: '', payer, status: 'active',
  ...(order === 3 ? { renews: ymd(120), subscription: { plan: 'Anual', price: 22, currency: 'USD', period: 'year' } } : {}), updatedByName: 'Nick', updatedAt: ts(-order - 2) }));

// ── plan, contrato y pagos ──
put(bp('billing/contracted'), { title: 'Brand OS · Aurora Café', summary: 'Marca, redes, pauta y sitio, en un solo lugar.', currency: 'cop', start: ymd(-75), end: ymd(290), status: 'active', total: { amount: 0, label: '' }, payment: [], notIncluded: [],
  packs: [{ label: 'Fase 1', name: 'Identidad', subtitle: 'Logo, paleta y voz', price: 0, period: 'once', months: 1, includes: ['Logo y variaciones', 'Paleta y tipografía'], excludes: [], status: 'delivered' },
    { label: 'Mensual', name: 'Redes y pauta', subtitle: '12 piezas al mes + pauta', price: 0, period: 'month', months: 12, includes: ['12 piezas al mes', 'Pauta en Meta y Google', 'Informe mensual'], excludes: [], status: 'in_progress' }] });
put(bp('billing/plan'), { monthly: 1200, project: 0, currency: 'usd', addons: [], status: 'active', nextChargeAt: ts(9), hosting: 'pro', hostingStatus: 'active', hostingCur: 'usd', hostingBill: 'm', hostingNextChargeAt: ts(9),
  invoiceDetails: { company: 'Aurora Café SAS', taxId: '900.000.000-0', email: 'hola@auroracafe.demo', whatsapp: '' } });
[[-56, 'Mensualidad septiembre'], [-26, 'Mensualidad octubre'], [-26, 'Hosting Pro · octubre'], [-75, 'Fase 1 · Identidad']].forEach(([d, concept], i) =>
  put(bp(`invoices/i${i}`), { concept, amount: i === 2 ? 15 : i === 3 ? 900 : 199, currency: 'usd', status: 'paid', date: ts(d as number) }));
put(bp('contracts/c1'), { status: 'signed', signer: { email: 'hola@auroracafe.demo', name: 'Laura (Aurora Café)' }, templateVersion: 'demo', terms: {}, scope: 'Brand OS: marca, redes, pauta y sitio.',
  schedule: { start: ymd(-75), weeks: 12, meeting: { weekday: 2, time: '09:00', minutes: 30 }, groups: [] }, checklist: [],
  signatures: { client: { name: 'Laura (Aurora Café)', signedAt: new Date(now - 75 * day).toISOString() }, contractor: { name: 'NickMark', signedAt: new Date(now - 75 * day).toISOString() } },
  pdf: { fileName: 'contrato-aurora-cafe.pdf', sha256: 'demo', size: 412000, storagePath: `brands/${B}/files/contrato.pdf` } });

// ── cerebro ──
[['approved', 'work', 'Aprobaste «Post pan de bono»', -8], ['identity', 'identity', 'Paleta y logo guardados', -40], ['meeting', 'talks', 'Reunión de arranque', -70], ['request', 'work', 'Nuevo pedido: carrusel de brunch', -1]].forEach(([kind, area, text, d], i) =>
  put(bp(`brainEvents/e${i}`), { kind, area, text, parts: [], count: 1, at: ts(d as number) }));


// ── reuniones ──
put(bp('meetings/m1'), { date: ymd(-7), title: 'Revisión de diciembre', notes: '## Temas\n- Lanzamiento del cold brew de panela\n- Pauta en Meta y Google\n- Horario de diciembre', attendees: [DEMO_USER.email], source: 'granola' });
put(bp('meetings/m2'), { date: ymd(-21), title: 'Plan de temporada', notes: '## Temas\n- Brunch de fin de semana\n- Nueva sede en Medellín', attendees: [DEMO_USER.email], source: 'granola' });

// ── la visitante: dueña de la marca ──
put(`users/${DEMO_USER.uid}`, { email: DEMO_USER.email, name: 'Laura', role: 'client', brandIds: [B] });
put(bp(`members/${DEMO_USER.uid}`), { role: 'client_owner', canApprove: true, name: 'Laura', email: DEMO_USER.email, addedAt: ts(-75) });
return docs;
}
