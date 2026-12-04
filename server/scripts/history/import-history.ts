// The year before the app (2026-12-03, Nicolas: «añádelo como si fueran pedidos… todo en un solo producto»).
// Turns a brand's dated files (already in Files, imported from Drive) into delivered, approved requests, one per week
// and piece of work, so the year reads as one history. Files are not copied: each version points at the same object.
// Idempotent (ids hist-<week>-<slug>); dry run by default, prints the list; --write applies. Nobody is alerted:
// the requests are old and already approved, so push skips them (src/push/events.ts).
//   npx tsx scripts/history/import-history.ts <brandId> [--until 2026-11-01] [--since 2026-01-01] [--write]
import { Timestamp } from 'firebase-admin/firestore';
import { db } from '../../src/firebase.js';

const brandId = process.argv[2]!;
const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1]! : d; };
const write = process.argv.includes('--write');
const since = Date.parse(`${arg('--since', '2026-01-01')}T05:00:00Z`);
const until = Date.parse(`${arg('--until', '2026-11-01')}T05:00:00Z`);
if (!brandId) throw new Error('brandId?');

/** Folder → what kind of work it was. Unknown folders count as graphic pieces; skipped ones are not work. */
const SKIP = /^(Uploads|Entregas aprobadas|Interno Braindy|Documentos|Facturas|Contratos|Papelera)/i;
const KIND: Array<[RegExp, { category: string; subcategory: string; lead: string; helpers: string[] }]> = [
  [/men[uú] del d[ií]a/i, { category: 'social', subcategory: 'video', lead: 'creator', helpers: ['marketer'] }],
  [/redes|posts|social|doordash|uber|f[uú]tbol|nacional/i, { category: 'social', subcategory: 'organic', lead: 'creator', helpers: ['marketer'] }],
  [/fotos? y videos|fotograf|video/i, { category: 'multimedia', subcategory: 'photo', lead: 'creator', helpers: ['marketer'] }],
  [/ ia\b|ia$|inteligencia/i, { category: 'multimedia', subcategory: 'photo', lead: 'creator', helpers: ['builder'] }],
  [/sitio|web|landing/i, { category: 'web', subcategory: 'site', lead: 'builder', helpers: ['creator'] }],
  [/marca|logo|identidad|branding/i, { category: 'branding', subcategory: 'identity', lead: 'creator', helpers: ['researcher'] }],
  [/carta|men[uú]|impreso|poster|banner|flyer/i, { category: 'graphic', subcategory: 'pieces', lead: 'creator', helpers: ['marketer'] }],
];
const kindOf = (folder: string) => KIND.find(([re]) => re.test(folder))?.[1] ?? { category: 'graphic', subcategory: 'pieces', lead: 'creator', helpers: ['marketer'] };

const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const bog = (t: number) => new Date(t - 5 * 3600e3);
const monday = (t: number) => { const d = bog(t); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const weekLabel = (w: string) => { const a = new Date(`${w}T12:00:00Z`); const b = new Date(a.getTime() + 4 * 864e5);
  return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${MES[a.getUTCMonth()]}` : `${a.getUTCDate()} ${MES[a.getUTCMonth()]}–${b.getUTCDate()} ${MES[b.getUTCMonth()]}`; };
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const leaf = (f: string) => f.split('/').filter(Boolean).pop() ?? f;

type Asset = { id: string; source: string; title: string; folder: string; storagePath: string; contentType: string; size: number; t: number };
const assets: Asset[] = (await db.collection(`brands/${brandId}/assets`).get()).docs.map((d) => {
  const x = d.data();
  return { id: d.id, source: String(x.source ?? ''), title: String(x.title ?? x.name ?? 'archivo'), folder: String(x.folder ?? ''), storagePath: String(x.storagePath ?? ''), contentType: String(x.contentType ?? ''), size: Number(x.size ?? 0), t: Number(x.mtimeMs) || 0 };
}).filter((a) => a.t >= since && a.t < until && a.storagePath.startsWith(`brands/${brandId}/`) && !SKIP.test(a.folder) && a.source !== 'approved');

// A week's work, per folder.
const groups = new Map<string, Asset[]>();
for (const a of assets) { const k = `${monday(a.t)}|${a.folder}`; groups.set(k, [...(groups.get(k) ?? []), a]); }

const admin = (await db.collection('users').where('role', '==', 'admin').limit(1).get()).docs[0]?.id ?? 'admin';
const brand = String((await db.doc(`brands/${brandId}`).get()).get('name') ?? brandId);
const ops: Array<{ path: string; data: Record<string, unknown> }> = [];
const lines: string[] = [];
const byMonth = Array(12).fill(0) as number[];
for (const [k, files] of [...groups].sort()) {
  const [week, folder] = k.split('|') as [string, string];
  files.sort((a, b) => a.t - b.t);
  const kind = kindOf(folder);
  const what = leaf(folder) || 'Piezas';
  const title = /men[uú] del d[ií]a/i.test(folder) ? `Menú del día · semana ${weekLabel(week)}` : `${what} · ${weekLabel(week)}`;
  const id = `hist-${week}-${slug(folder) || 'raiz'}`;
  const first = Timestamp.fromMillis(files[0]!.t), last = Timestamp.fromMillis(files[files.length - 1]!.t);
  const shown = files.slice(0, 60);
  const base = `brands/${brandId}/requests/${id}`;
  ops.push({ path: base, data: {
    title, category: kind.category, subcategory: kind.subcategory, formatType: '',
    cards: { product: { text: `${files.length} ${files.length === 1 ? 'pieza' : 'piezas'} de «${folder}». Del año de trabajo antes de Braindy App.`, links: [], files: [] }, application: { text: '', links: [] }, scene: { text: '', links: [] } },
    dueDate: last.toDate().toISOString().slice(0, 10), format: '', language: 'Español',
    status: 'approved', stage: 'approved', leadBrain: kind.lead, helperBrains: kind.helpers, approvalLevel: 'self',
    plan: { scope: [], firstDelivery: null, note: '', approved: true },
    versionCount: 1, latestVersion: 'v1', createdBy: admin, createdAt: first, updatedAt: last, approvedAt: last,
    source: 'history', history: { folder, files: files.length, importedAt: Timestamp.now() },
  } });
  ops.push({ path: `${base}/versions/v1`, data: {
    n: 1, files: shown.map((f) => ({ name: f.title, contentType: f.contentType, size: f.size, storagePath: f.storagePath })),
    notes: files.length > shown.length ? `Y ${files.length - shown.length} más en Archivos › ${folder}.` : '', reason: '', brain: kind.lead,
    published: true, publishedAt: last, createdAt: first, approval: { state: 'approved', by: null, at: last }, history: true,
  } });
  byMonth[bog(files[0]!.t).getUTCMonth()]! += 1;
  lines.push(`${week} · ${kind.category.padEnd(10)} · ${String(files.length).padStart(3)} · ${title}`);
}

console.log(`${brand}: ${groups.size} pedidos del historial (${assets.length} archivos) · por mes [${byMonth.join(' ')}]`);
lines.forEach((l) => console.log('  ' + l));
if (write) {
  for (let i = 0; i < ops.length; i += 400) { const b = db.batch(); ops.slice(i, i + 400).forEach((o) => b.set(db.doc(o.path), o.data, { merge: true })); await b.commit(); }
  console.log(`Escritos ${ops.length} documentos.`);
} else console.log('Simulación: no se escribió nada (usa --write).');
process.exit(0);
