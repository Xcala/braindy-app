// First cases for Admin › Propuestas › Casos. Facts only from what Braindy already shows (proposal copy, credentials)
// or from Drive. Figures were reported by the clients. Unknown sectors go as «other» and every unchecked case is a draft.
const G = 'G:/Mi unidad';
const OLD_SITE = `${G}/Braindy/02 Web aplicaciones e IA/Recursos del sitio web anterior`;
const cover = (n: string) => `${OLD_SITE}/Portadas Clientes/${n}.jpg`;
const logo = (n: string) => `${OLD_SITE}/Logos Clientes/${n}`;

export interface SeedCase {
  id: string; name: string; sector: string; sectors?: string[]; year?: string;
  title?: string; titleEn?: string; summary?: string; summaryEn?: string;
  metrics?: Array<{ value: string; label: string; labelEn: string }>;
  images?: string[]; logo?: string; ready?: boolean; sourceUrl?: string;
}

const drive = (id: string) => `https://drive.google.com/drive/folders/${id}`;

export const CASES: SeedCase[] = [
  // ---------- legal ----------
  { id: 'namen-vargas', name: 'Namén Vargas Abogados', sector: 'legal', year: '2026', ready: true,
    title: 'Una firma de abogados que se ve como lo que cobra', titleEn: 'A law firm that looks like what it charges',
    summary: 'Logo con cuatro versiones y cuatro colores, tarjetas, membrete, sobre, carpeta, plantilla de presentación, firma de correo, tarjeta digital con QR, plantillas de documentos jurídicos y propuesta de sitio web.',
    summaryEn: 'Logo in four versions and four colors, business cards, letterhead, envelope, folder, presentation template, email signature, QR digital card, legal document templates and a website proposal.',
    images: [`${G}/Marcas Personales/Namen Vargas/Final/namén vargas abogados (1).png`, `${G}/Marcas Personales/Namen Vargas/Final/namén vargas abogados (4).png`, `${G}/Marcas Personales/Namen Vargas/Final/namén vargas abogados (7).png`],
    sourceUrl: drive('1bESiv7pqZrgaPSIZ7ybBc3daLaxF-yv1') },
  { id: 'ariza-granadillo', name: 'Ariza Granadillo Abogados', sector: 'legal', year: '2026', ready: true,
    title: '«Más que hacerlo legal, es hacer lo correcto»', titleEn: '“More than making it legal, doing what is right”',
    summary: 'Marca completa para una firma de derecho público (contratación estatal, infraestructura y electoral): logotipo, tarjetas con QR, membrete, carpeta corporativa con troquel, plantilla de presentación y guía de marca.',
    summaryEn: 'Full brand for a public-law firm (state contracting, infrastructure and electoral law): logo, QR business cards, letterhead, die-cut folder, presentation template and brand guide.',
    images: [`${G}/Marcas Personales/Julio Ariza/Marca_Ariza_Granadillo/02_Tarjeta_de_presentacion/Vista_previa/Tarjeta_anverso.jpg`, `${G}/Marcas Personales/Julio Ariza/Marca_Ariza_Granadillo/02_Tarjeta_de_presentacion/Vista_previa/Tarjeta_reverso.jpg`],
    logo: `${G}/Marcas Personales/Julio Ariza/Marca_Ariza_Granadillo/01_Logotipos/PNG/logotipo-horizontal-vino-1000px.png`,
    sourceUrl: drive('1WulFOWj35nmg7QH8mtJPE7ksoZJMZzY2') },
  { id: 'olea-legal', name: 'Olea Legal', sector: 'legal', year: '2017–2024', ready: true,
    title: 'Siete años con la misma firma: de logo a sitio bilingüe', titleEn: 'Seven years with the same firm: from logo to bilingual site',
    summary: 'Logo (2017), nueva marca horizontal y vertical, sitio web, brochure y eBook (2023) y la traducción del sitio (2024). «Estrategias legales hechas a la medida de su empresa».',
    summaryEn: 'Logo (2017), new horizontal and vertical brand, website, brochure and eBook (2023) and the site translation (2024).',
    images: [cover('Olea-Legal')], logo: logo('611816322ba0ad808354e39e_logo-olea.png'), sourceUrl: drive('0BzmCgTYSFjQ3dWNxRExSYVFyS2c') },
  { id: 'tobar-romero', name: 'Tobar & Romero Abogados', sector: 'legal', year: '2019–2020',
    summary: 'Sitio web en Webflow con animaciones, íconos y logos de sus clientes. Por confirmar: ¿también la marca?',
    sourceUrl: drive('1yZAir-Q2ocHlGgRnRVpBy6B9NV6J3-Kf') },
  { id: 'notaria-38', name: 'Notaría 38', sector: 'legal', year: '2019–2025',
    summary: 'Manual de marca con papelería y carpetas (2019), sitio web y notaría digital (2021), capacitación (2023) y sitio nuevo (2025). Por confirmar la autoría del manual.',
    images: [cover('Notaría-38')], sourceUrl: drive('1NT2DWQOUIJs4uipotjqmA_d60j-wIXNl') },

  // ---------- with figures already shown in proposals ----------
  { id: 'quimiolab', name: 'Quimiolab', sector: 'health', year: '2018–2026', ready: true,
    title: 'Socio de marca desde 2018', titleEn: 'Brand partner since 2018',
    summary: 'Diagnóstico médico. Marca, sitio, redes, campañas y agente, año tras año.', summaryEn: 'Medical diagnostics. Brand, website, social, campaigns and an agent, year after year.',
    metrics: [{ value: '+1.150 %', label: 'en ventas', labelEn: 'in sales' }], images: [cover('Quimiolab')], logo: logo('61181fce3c763635ec8f4600_quimiolab-logo-azul.png') },
  { id: 'caobos', name: 'Gimnasio Los Caobos', sector: 'education', year: '2014–2026', ready: true,
    title: 'Doce años construyendo la marca de un colegio', titleEn: 'Twelve years building a school\'s brand',
    summary: 'Colegio en Colombia: marca, sitio, admisiones y comunicación.', summaryEn: 'School in Colombia: brand, website, admissions and communication.',
    metrics: [{ value: '+613 %', label: 'en admisiones', labelEn: 'in admissions' }], images: [cover('Caobos')], logo: logo('61181b63c176f774aee61bb3_Logo-Caobos-2020.png') },
  { id: 'experian', name: 'Experian BePartners', sector: 'tech', ready: true,
    title: 'Una plataforma que recibe miles de visitas al día', titleEn: 'A platform with thousands of visits a day',
    metrics: [{ value: '55k', label: 'visitas diarias', labelEn: 'daily visits' }, { value: '11k', label: 'leads al día', labelEn: 'leads a day' }],
    images: [cover('Experian')], logo: logo('61181b1e70df927603f1f5e9_1200px-Experian_logo.svg.png') },
  { id: 'del-vecchio', name: 'Del Vecchio', sector: 'food', ready: true,
    title: 'El rebrand que la llevó al lujo; luego la compró Alquería', titleEn: 'The rebrand that took it to luxury; then Alquería bought it',
    metrics: [{ value: '+24 %', label: 'en ventas', labelEn: 'in sales' }], images: [cover('Del-Vecchio')] },
  { id: 'milohas', name: 'Milohas', sector: 'food', sectors: ['restaurants'], year: '2026', ready: true,
    title: 'Campañas en DoorDash que se pagan solas', titleEn: 'DoorDash campaigns that pay for themselves',
    summary: 'Marca, contenido y campañas de una marca de comida en Estados Unidos.', summaryEn: 'Brand, content and campaigns for a food brand in the US.',
    metrics: [{ value: '6–8x', label: 'retorno en anuncios patrocinados', labelEn: 'return on sponsored ads' }, { value: '4,6x', label: 'retorno en 2x1', labelEn: 'return on BOGO' }] },
  { id: 'muvify', name: 'Muvify (iPark)', sector: 'mobility', year: '2026', ready: true,
    title: 'Un brief, una semana, una feria llena', titleEn: 'One brief, one week, a packed trade show',
    summary: 'Investigación, rebrand, manual, señalética, merch, landing, videos, plataformas y agentes de IA para el Congreso de Municipios 2026.',
    summaryEn: 'Research, rebrand, brand book, signage, merch, landing page, videos, platforms and AI agents for the 2026 Congress of Municipalities.' },
];

/** Older work from the previous braindy website: name and cover only, as drafts for Nicolas to complete. */
const OLD_WORK: Array<[string, string, string]> = [
  ['Alianta', 'Alianta', 'other'], ['Arkitud', 'Arkitud', 'realestate'], ['Bakcs', 'Backs', 'other'], ['Coeducadores', 'Coeducadores', 'education'],
  ['Delato', 'Delato', 'other'], ['Honest', 'Honest', 'food'], ['ITSense', 'ITSense', 'tech'], ['Isabel-de-Mora', 'Isabel de Mora', 'personal'],
  ['Karol-Franco', 'Karol Franco', 'personal'], ['Lacorp', 'Lacorp', 'other'], ['Maeléctricos', 'Maeléctricos', 'industry'], ['Matisse', 'Matisse', 'other'],
  ['Ofimío', 'Ofimío', 'tech'], ['Ontop', 'Ontop', 'other'], ['PLS', 'PLS', 'other'], ['Pan-El-Country', 'Pan El Country', 'food'],
  ['Revista-Level', 'Revista Level', 'other'], ['Rocío-Suárez', 'Rocío Suárez', 'personal'], ['Ruedata', 'Ruedata', 'tech'], ['Software-Shop', 'Software Shop', 'tech'],
  ['Tag-Models', 'Tag Models', 'retail'], ['Termoacústicos', 'Termoacústicos', 'industry'], ['Verdy', 'Verdy', 'food'], ['Verona', 'Verona', 'other'], ['Xtam', 'Xtam', 'other'],
];
export const OLD: SeedCase[] = OLD_WORK.map(([file, name, sector]) => ({
  id: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-'), name, sector, images: [cover(file)],
}));
