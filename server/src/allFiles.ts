// Files › «Todo»: every file of the brand in one list, newest first, without opening folders (UX 2026-11-29).
// Reuses the in-memory rows of the file search; clients only get the folders NickMark shares with them.
import { Hono } from 'hono';
import { brandAccess, fileFilter } from './access.js';
import { rowsOf, type FileRow } from './search.js';
import type { AuthEnv } from './auth.js';

const INTERNAL = 'Interno Braindy';
const ext = (r: FileRow) => (r.title.split('.').pop() ?? '').toLowerCase();
const isImage = (r: FileRow) => r.contentType.startsWith('image/');

/** One-tap filters and the «Lo esencial» shortcuts, matched on the name and folder (accents already stripped in r.key). */
export const MATCH: Record<string, (r: FileRow) => boolean> = {
  image: (r) => isImage(r) && !/^(ai|psd|eps|svg)$/.test(ext(r)),
  video: (r) => r.contentType.startsWith('video/'),
  doc: (r) => r.contentType === 'application/pdf' || /^(docx?|pptx?|xlsx?|key|pages|txt|md|html?)$/.test(ext(r)),
  approved: (r) => r.folder.split('/')[0] === 'Entregas aprobadas',
  team: (r) => r.folder.split('/')[0] === 'Uploads',
  logo: (r) => !r.contentType.startsWith('video/') && /\b(logo|logos|logotipo|isotipo|imagotipo|isologo)/.test(r.key),
  manual: (r) => /(manual|brand ?book|guia de marca|lineamientos|brand guide)/.test(r.key),
  fonts: (r) => /^(ttf|otf|woff2?)$/.test(ext(r)) || /(fuente|tipografi|font)/.test(r.key),
  product: (r) => isImage(r) && /(producto|product|empaque|packshot|bodegon)/.test(r.key),
};
export const ESSENTIALS = ['logo', 'manual', 'fonts', 'product'] as const;

const when = (r: FileRow) => r.mtimeMs ?? r.addedMs ?? 0;

export const allFiles = new Hono<AuthEnv>();

/** ?only=image|video|doc|logo|approved|team|manual|fonts|product, ?folder=<top folder>, ?offset=&limit= (max 600). */
allFiles.get('/brands/:brandId/files/all', async (c) => {
  const { brandId } = c.req.param();
  const access = await brandAccess(c.get('user').uid, brandId);
  if (!access.member || !access.sections.includes('files')) return c.json({ total: 0, files: [], folders: [], essentials: {} });
  const visible = access.admin ? () => true : await fileFilter(brandId);
  const folder = String(c.req.query('folder') ?? '');
  const only = String(c.req.query('only') ?? '');
  const rows = (await rowsOf(brandId)).filter((r) => visible(r.snap));
  // Internal work files stay out of «Todo» unless that folder is picked on purpose.
  const base = rows.filter((r) => (folder ? r.folder === folder || r.folder.startsWith(`${folder}/`) : r.folder.split('/')[0] !== INTERNAL));
  const match = MATCH[only];
  const list = (match ? base.filter(match) : base).sort((a, b) => when(b) - when(a) || a.title.localeCompare(b.title));
  const offset = Math.max(0, Number(c.req.query('offset')) || 0);
  const limit = Math.min(600, Math.max(1, Number(c.req.query('limit')) || 60));
  const tops = new Map<string, number>();
  for (const r of rows) { const t = r.folder.split('/')[0] ?? ''; if (t) tops.set(t, (tops.get(t) ?? 0) + 1); }
  const essentials = Object.fromEntries(ESSENTIALS.map((k) => [k, base.filter(MATCH[k]!).length]));
  return c.json({
    total: list.length,
    files: list.slice(offset, offset + limit).map((r) => ({ id: r.id, title: r.title, folder: r.folder, contentType: r.contentType, size: r.size, mtimeMs: when(r) || undefined })),
    folders: [...tops.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([path, files]) => ({ path, files })),
    essentials,
  });
});
