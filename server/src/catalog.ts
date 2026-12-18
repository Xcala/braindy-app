// Everything Braindy makes, with its price in credits (Nicolas 2026-12-06, «Braindy App: catálogo y créditos»).
// 1,000 credits ≈ USD 16 (the refill price). Builds stay 12–25 % cheaper than these pieces bought one by one.
// Every piece includes the first version and 3 rounds of changes. The server is the only source of these prices:
// the app imports this same file (web/src/catalog/useCatalog.ts) to show them, and a request only carries the item id:
// costOf in autopilot.ts charges it. Plain data only: no server imports here.

type L = { es: string; en: string };
const l = (es: string, en: string): L => ({ es, en });

export type CatalogItem = { id: string; group: string; credits: number; category: string; name: L; desc: L; siteAdjust?: true };

// What clients ask for most comes first (Nicolas 2026-12-16; counted over every request: pieces and social first,
// websites and apps last).
export const CATALOG_GROUPS: Array<{ id: string; name: L }> = [
  { id: 'social', name: l('Redes', 'Social') },
  { id: 'video', name: l('Video', 'Video') },
  { id: 'docs', name: l('Documentos', 'Documents') },
  { id: 'brand', name: l('Marca', 'Brand') },
  { id: 'web', name: l('Sitio web', 'Website') },
  { id: 'app', name: l('Web app', 'Web app') },
  { id: 'agents', name: l('Agentes de IA', 'AI agents') },
];

const i = (id: string, group: string, credits: number, category: string, name: L, desc: L = l('', ''), extra: Partial<CatalogItem> = {}): CatalogItem =>
  ({ id, group, credits, category, name, desc, ...extra });

export const CATALOG: CatalogItem[] = [
  i('style-guide', 'brand', 55_000, 'branding', l('Guía de estilo', 'Style guide'), l('Para quien ya tiene marca: tu estilo cargado en la app', 'For brands that already exist: your style loaded in the app')),
  i('logo', 'brand', 50_000, 'branding', l('Logo', 'Logo'), l('3 caminos gráficos, luego propuestas una a la vez (hasta 3) y 3 ajustes', '3 graphic routes, then proposals one at a time (up to 3) and 3 adjustments')),
  i('logo-route', 'brand', 8_000, 'branding', l('Camino gráfico adicional', 'Extra graphic route')),
  i('logo-proposal', 'brand', 10_000, 'branding', l('Propuesta de logo adicional', 'Extra logo proposal'), l('Desde la cuarta', 'From the fourth one')),
  i('logo-adjust', 'brand', 3_000, 'branding', l('Ajuste de logo adicional', 'Extra logo adjustment'), l('Desde el cuarto', 'From the fourth one')),
  i('brand-kit', 'brand', 20_000, 'branding', l('Kit de marca', 'Brand kit'), l('Colores, letras y aplicaciones', 'Colours, type and applications')),
  i('brand-manual', 'brand', 30_000, 'branding', l('Manual de marca', 'Brand manual')),
  i('template', 'brand', 1_500, 'graphic', l('Plantilla lista', 'Ready template'), l('Cada una', 'Each')),
  i('landing', 'web', 30_000, 'web', l('Landing de 1 página', 'One-page landing'), l('Hasta 6 secciones', 'Up to 6 sections')),
  i('site-5', 'web', 70_000, 'web', l('Sitio de 3 a 5 páginas', 'Site of 3 to 5 pages')),
  i('site-10', 'web', 120_000, 'web', l('Sitio de 6 a 10 páginas + blog', 'Site of 6 to 10 pages + blog')),
  i('page', 'web', 10_000, 'web', l('Página adicional', 'Extra page')),
  i('language', 'web', 20_000, 'web', l('Segundo idioma', 'Second language')),
  i('section', 'web', 1_500, 'web', l('Sección nueva', 'New section')),
  i('site-adjust', 'web', 50, 'web', l('Ajuste del sitio', 'Site adjustment'), l('Lo hace un agente', 'Done by an agent'), { siteAdjust: true }),
  i('pwa-start', 'app', 90_000, 'ai', l('Web app Inicial', 'Web app Starter'), l('Instalable en el celular, hasta 5 pantallas, inicio de sesión y panel simple', 'Installable on phones, up to 5 screens, sign-in and a simple admin')),
  i('pwa-full', 'app', 160_000, 'ai', l('Web app Completa', 'Web app Complete'), l('6 a 12 pantallas, varios tipos de usuario y 1 integración', '6 to 12 screens, several user types and 1 integration')),
  i('app-screen', 'app', 8_000, 'ai', l('Pantalla adicional', 'Extra screen')),
  i('app-integration', 'app', 15_000, 'ai', l('Integración', 'Integration'), l('Pagos, WhatsApp, calendario o CRM', 'Payments, WhatsApp, calendar or CRM')),
  i('automation', 'app', 10_000, 'ai', l('Automatización', 'Automation')),
  i('app-change', 'app', 1_500, 'ai', l('Cambio grande en tu app', 'Big change in your app'), l('Una pantalla o función nueva', 'A new screen or feature')),
  i('app-adjust', 'app', 50, 'ai', l('Cambio pequeño en tu app', 'Small change in your app'), l('Lo hace un agente', 'Done by an agent')),
  // AI agents (Nicolas 2026-12-06, «Planes Braindy: dos puertas»): setup USD 990 ≈ 62,000 credits, then running it
  // USD 290 a month ≈ 18,000 (each extra agent USD 150 ≈ 9,400). The catalog charges the setup; the month goes on the plan.
  i('agent-whatsapp', 'agents', 62_000, 'ai', l('Agente de ventas por WhatsApp', 'WhatsApp sales agent'), l('Responde al instante, califica quién está listo para comprar y agenda. Luego ✦ 18.000 al mes', 'Answers right away, qualifies who is ready to buy and books. Then ✦ 18,000 a month')),
  i('agent-support', 'agents', 62_000, 'ai', l('Agente de atención', 'Customer care agent'), l('Preguntas frecuentes con tu voz, pedidos y su estado, reclamos con aviso. Luego ✦ 18.000 al mes', 'FAQs in your voice, orders and their status, complaints with an alert. Then ✦ 18,000 a month')),
  i('agent-booking', 'agents', 62_000, 'ai', l('Agente de agendamiento', 'Booking agent'), l('Citas en tu calendario, recordatorios, cambios y cancelaciones. Luego ✦ 18.000 al mes', 'Appointments in your calendar, reminders, changes and cancellations. Then ✦ 18,000 a month')),
  i('agent-email', 'agents', 62_000, 'ai', l('Agente de email marketing', 'Email marketing agent'), l('Escribe y envía tus correos y boletines con tu marca, y te dice qué funcionó. Luego ✦ 18.000 al mes', 'Writes and sends your emails and newsletters on brand, and tells you what worked. Then ✦ 18,000 a month')),
  i('agent-calls', 'agents', 62_000, 'ai', l('Agente de llamadas', 'Phone call agent'), l('Contesta y hace llamadas con voz natural: confirma citas, toma pedidos, hace seguimiento. Luego ✦ 18.000 al mes', 'Answers and makes calls in a natural voice: confirms appointments, takes orders, follows up. Then ✦ 18,000 a month')),
  i('agent-custom', 'agents', 62_000, 'ai', l('Agente a la medida', 'Custom agent'), l('Dinos qué tarea quieres quitarte de encima y lo armamos. Luego ✦ 18.000 al mes', 'Tell us which task you want off your plate and we build it. Then ✦ 18,000 a month')),
  i('agent-extra', 'agents', 9_400, 'ai', l('Agente adicional', 'Extra agent'), l('Si ya tienes uno: cada agente más, al mes', 'If you already have one: each extra agent, a month')),
  i('post', 'social', 200, 'social', l('Post', 'Post')),
  i('story', 'social', 150, 'social', l('Historia', 'Story')),
  i('carousel', 'social', 400, 'social', l('Carrusel', 'Carousel')),
  i('ad', 'social', 250, 'marketing', l('Pieza de pauta', 'Ad piece')),
  i('social-setup', 'social', 25_000, 'social', l('Montaje de redes', 'Social media setup'), l('Perfiles, portadas y primeras publicaciones', 'Profiles, covers and first posts')),
  i('reel', 'video', 1_000, 'multimedia', l('Reel', 'Reel')),
  i('video', 'video', 1_000, 'multimedia', l('Video corto', 'Short video')),
  i('video-voice', 'video', 1_500, 'multimedia', l('Video con voz o avatar', 'Video with voice or avatar')),
  i('presentation', 'docs', 600, 'graphic', l('Presentación', 'Presentation')),
  i('letterhead', 'docs', 200, 'graphic', l('Membrete', 'Letterhead')),
  i('invoice', 'docs', 200, 'graphic', l('Factura', 'Invoice')),
  i('business-card', 'docs', 200, 'graphic', l('Tarjeta de presentación', 'Business card')),
  i('signature', 'docs', 200, 'graphic', l('Firma de correo', 'Email signature')),
];

const BY_ID = new Map(CATALOG.map((x) => [x.id, x]));
export const catalogItem = (id: unknown) => (typeof id === 'string' ? BY_ID.get(id) : undefined);

/** Rounds of changes every piece includes after the first version (Nicolas 2026-12-06). */
export const ROUNDS_INCLUDED = 3;
