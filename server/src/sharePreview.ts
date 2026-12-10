// Link previews (WhatsApp, Slack, iMessage…) that show the piece being shared, not the generic Braindy card
// (Nicolas, 2026-12-09, option A: the picture and the name of the piece are visible to whoever gets the link; what is
// inside stays behind sign-in). Firebase Hosting sends /assets and /requests/* here: people get the app's own
// index.html untouched; link-preview bots get the same page with its Open Graph tags filled for that folder,
// file or request. The picture is a 1200×630 JPG made from the piece, served through an unguessable key.
import { createHash } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { getStorage } from 'firebase-admin/storage';
import sharp from 'sharp';
import { db } from './firebase.js';

const BUCKET = process.env.FILES_BUCKET ?? 'braindy-app-files';
const HOSTS = new Set(['app.braindy.co', 'braindy-app.web.app', 'braindy-app.firebaseapp.com', 'braindy-app-staging.web.app']);
const BOT = /bot|crawler|spider|preview|whatsapp|facebookexternalhit|facebot|slack|telegram|discord|linkedin|twitter|skype|embedly|pinterest|vkshare|redditbot|google-inspectiontool|iframely/i;
const IMG = /^image\/(jpeg|png|webp|gif|avif|tiff)$/i;
const PDF = /^application\/pdf$/i;
/** Pieces that can become a preview picture: images, and PDFs (their first page). */
const PICTURABLE = (ct: string) => IMG.test(ct) || PDF.test(ct);

type Preview = { title: string; description: string; image: string | null };
type Asset = { brandId: string; id: string; title: string; contentType: string; storagePath: string };

const shell = new Map<string, { html: string; at: number }>();
/** The app's index.html as Hosting serves it (static file, so no loop), kept one minute. */
async function indexHtml(host: string) {
  const hit = shell.get(host);
  if (hit && Date.now() - hit.at < 60_000) return hit.html;
  const res = await fetch(`https://${host}/index.html`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`index ${res.status}`);
  const html = await res.text();
  shell.set(host, { html, at: Date.now() });
  return html;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Rewrites the title, description, og:* and twitter:* tags of the shell. */
function fill(html: string, p: Preview, url: string) {
  const t = esc(cut(p.title, 90)), d = esc(cut(p.description, 200));
  let out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`)
    .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*"/g, `$1${d}"`)
    .replace(/(<meta (?:property|name)="(?:og:title|twitter:title)" content=")[^"]*"/g, `$1${t}"`)
    .replace(/(<meta property="og:url" content=")[^"]*"/, `$1${esc(url)}"`);
  if (p.image) {
    out = out
      .replace(/(<meta (?:property|name)="(?:og:image|twitter:image)" content=")[^"]*"/g, `$1${esc(p.image)}"`)
      .replace(/(<meta property="og:image:alt" content=")[^"]*"/, `$1${t}"`);
  }
  return out;
}

const brandName = async (brandId: string) => String((await db.doc(`brands/${brandId}`).get()).get('name') ?? '');

/** Key for an asset's preview picture: stable, unguessable without the ids, recorded so the picture route can check it. */
async function pictureUrl(host: string, brandId: string, storagePath: string) {
  const key = createHash('sha256').update(`og:${brandId}:${storagePath}`).digest('hex').slice(0, 32);
  await db.doc(`ogPictures/${key}`).set({ brandId, storagePath }, { merge: true });
  return `https://${host}/og-img/${key}.jpg`;
}

const toAsset = (brandId: string, d: FirebaseFirestore.DocumentSnapshot): Asset => ({
  brandId, id: d.id, title: String(d.get('title') ?? ''), contentType: String(d.get('contentType') ?? ''), storagePath: String(d.get('storagePath') ?? ''),
});

/** The brand a folder belongs to: the link's ?brand=, or the only brand that has that folder. */
async function folderAssets(folder: string, brand: string | null) {
  if (brand) {
    const s = await db.collection(`brands/${brand}/assets`).where('folder', '==', folder).limit(40).get();
    return { brandId: brand, assets: s.docs.map((d) => toAsset(brand, d)) };
  }
  // Only bots get here (a few per shared link), so asking each brand is fine and needs no collection-group index.
  const brands = await db.collection('brands').select().get();
  const hits = (await Promise.all(brands.docs.map(async (b) => ({ id: b.id, s: await db.collection(`brands/${b.id}/assets`).where('folder', '==', folder).limit(40).get() }))))
    .filter((h) => !h.s.empty);
  if (hits.length !== 1) return null;
  const { id: brandId, s } = hits[0]!;
  return { brandId, assets: s.docs.map((d) => toAsset(brandId, d)) };
}

async function assetsPreview(host: string, q: URLSearchParams): Promise<Preview | null> {
  const folder = q.get('folder'), fileId = q.get('file'), brand = q.get('brand');
  if (!folder) return null;
  const found = await folderAssets(folder, brand);
  if (!found || !found.assets.length) return null;
  const name = await brandName(found.brandId);
  const file = fileId ? found.assets.find((a) => a.id === fileId) : undefined;
  const pic = file && PICTURABLE(file.contentType) ? file : found.assets.find((a) => IMG.test(a.contentType)) ?? found.assets.find((a) => PICTURABLE(a.contentType));
  const image = pic?.storagePath.startsWith(`brands/${found.brandId}/`) ? await pictureUrl(host, found.brandId, pic.storagePath) : null;
  const label = folder.split('/').pop()!;
  const n = found.assets.length;
  return file
    ? { title: file.title || label, description: `${label} · ${name}`, image }
    : { title: label, description: `${n >= 40 ? '40+' : n} ${n === 1 ? 'archivo' : 'archivos'} · ${name}`, image };
}

async function requestPreview(host: string, id: string, brand: string | null): Promise<Preview | null> {
  let ref: FirebaseFirestore.DocumentSnapshot | null = null;
  if (brand) ref = await db.doc(`brands/${brand}/requests/${id}`).get();
  else {
    const brands = await db.collection('brands').select().get();
    const hits = await Promise.all(brands.docs.map((b) => db.doc(`brands/${b.id}/requests/${id}`).get()));
    ref = hits.find((h) => h.exists) ?? null;
  }
  if (!ref?.exists) return null;
  const brandId = ref.ref.parent.parent!.id;
  const name = await brandName(brandId);
  const latest = ref.get('latestVersion') as string | undefined;
  const ver = latest ? await ref.ref.collection('versions').doc(latest).get() : null;
  const files = ((ver?.get('files') as Array<{ contentType?: string; storagePath?: string }> | undefined) ?? [])
    .filter((f) => f.storagePath?.startsWith(`brands/${brandId}/`) && PICTURABLE(f.contentType ?? ''));
  const image = files[0] ? await pictureUrl(host, brandId, files[0].storagePath!) : null;
  const n = ver?.get('n') as number | undefined;
  return { title: String(ref.get('title') ?? 'Pedido'), description: `Pedido de ${name}${n ? ` · versión ${n}` : ''}`, image };
}

/** The first page of a PDF as a PNG, about 1400 px wide. Drawn on pdf.js's own Node canvas (its @napi-rs/canvas copy). */
async function pdfFirstPage(buf: Buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(4, 1400 / base.width) });
    type Factory = { create(w: number, h: number): { canvas: { toBuffer(type: string): Buffer } } };
    const { canvas } = (doc as unknown as { canvasFactory: Factory }).canvasFactory.create(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas: canvas as never, viewport }).promise;
    return canvas.toBuffer('image/png');
  } finally { await doc.destroy(); }
}

/** 1200×630 JPG: the whole piece (nothing cut), over a blurred fill of itself. */
async function card(src: Buffer) {
  const img = sharp(src, { limitInputPixels: 2e8 }).rotate();
  const [bg, fg] = await Promise.all([
    img.clone().resize(1200, 630, { fit: 'cover' }).blur(40).modulate({ brightness: 0.8 }).toBuffer(),
    img.clone().resize(1140, 590, { fit: 'inside' }).toBuffer(),
  ]);
  return sharp(bg).composite([{ input: fg, gravity: 'centre' }]).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
}

export const sharePreview = new Hono();

async function page(c: Context, make: (host: string) => Promise<Preview | null>) {
  const host = (c.req.header('x-forwarded-host') ?? c.req.header('host') ?? '').split(',')[0]!.trim();
  const safeHost = HOSTS.has(host) ? host : 'app.braindy.co';
  const html = await indexHtml(safeHost);
  const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' };
  if (!BOT.test(c.req.header('user-agent') ?? '')) return c.body(html, 200, headers);
  const p = await make(safeHost).catch((e) => { console.error('share preview', e); return null; });
  return c.body(p ? fill(html, p, `https://${safeHost}${new URL(c.req.url).pathname}${new URL(c.req.url).search}`) : html, 200, headers);
}

sharePreview.get('/assets', (c) => page(c, (host) => assetsPreview(host, new URL(c.req.url).searchParams)));
sharePreview.get('/requests/:id', (c) => page(c, (host) => requestPreview(host, c.req.param('id'), new URL(c.req.url).searchParams.get('brand'))));

/** The preview picture: the piece cut to 1200×630, JPG. Only for keys a preview handed out. */
sharePreview.get('/og-img/:file', async (c) => {
  const key = c.req.param('file').replace(/\.jpg$/, '');
  if (!/^[a-f0-9]{32}$/.test(key)) return c.notFound();
  const doc = await db.doc(`ogPictures/${key}`).get();
  const path = doc.get('storagePath') as string | undefined;
  if (!doc.exists || !path?.startsWith(`brands/${doc.get('brandId')}/`)) return c.notFound();
  const [buf] = await getStorage().bucket(BUCKET).file(path).download();
  const src = path.toLowerCase().endsWith('.pdf') || buf.subarray(0, 5).toString() === '%PDF-' ? await pdfFirstPage(buf) : buf;
  const jpg = await card(src);
  return c.body(new Uint8Array(jpg), 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' });
});
