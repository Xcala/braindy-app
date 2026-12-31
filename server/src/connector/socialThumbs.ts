// Braindy keeps its own copy of each social post's thumbnail (Nicolas 2026-12-30): the links the networks give through
// Metricool stop opening after about five days, so older posts in Results were left without a picture.
import { randomUUID } from 'node:crypto';
import { getStorage } from 'firebase-admin/storage';
import sharp from 'sharp';

const bucket = () => getStorage().bucket(process.env.FILES_BUCKET ?? 'braindy-app-files');
/** Only the networks' own image servers: the server never opens any other address it is sent. */
const HOSTS = /(^|\.)(cdninstagram\.com|fbcdn\.net|licdn\.com|ytimg\.com|ggpht\.com|googleusercontent\.com|tiktokcdn(-[a-z]+)?\.com|pinimg\.com|twimg\.com|metricool\.com|metricool-download\.s3\.eu-west-1\.amazonaws\.com)$/i;
const MAX_BYTES = 15 * 1024 * 1024;
const WORKERS = 8;
/** Copying stops here so the sync always answers in time; what is left keeps its link and is copied on the next sync. */
const BUDGET_MS = 45_000;

export const isOwnThumb = (url: unknown) => typeof url === 'string' && url.startsWith('https://firebasestorage.googleapis.com/') && url.includes('%2Fsocial-thumbs%2F');

export function canCopy(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  try { const u = new URL(url); return u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname); } catch { return false; }
}

async function copy(path: string, url: string) {
  const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!r.ok || !/^image\//.test(r.headers.get('content-type') ?? '') || Number(r.headers.get('content-length') ?? 0) > MAX_BYTES) { await r.body?.cancel(); return ''; }
  const raw = Buffer.from(await r.arrayBuffer());
  if (raw.length > MAX_BYTES) return '';
  const small = await sharp(raw).rotate().resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  const token = randomUUID();
  await bucket().file(path).save(small, { contentType: 'image/webp', resumable: false,
    metadata: { cacheControl: 'public, max-age=31536000', metadata: { firebaseStorageDownloadTokens: token } } });
  return `https://firebasestorage.googleapis.com/v0/b/${bucket().name}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
}

/** Changes each post's image for Braindy's copy, in place. A picture that cannot be copied keeps the link it had. */
export async function keepThumbs(brandId: string, network: string, posts: Array<Record<string, unknown>>) {
  const queue = posts.filter((p) => canCopy(p.image));
  const until = Date.now() + BUDGET_MS;
  let copied = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    for (let p = queue.shift(); p && Date.now() < until; p = queue.shift()) {
      const url = await copy(`brands/${brandId}/social-thumbs/${network}/${String(p.id).replace(/[^\w-]/g, '_')}.webp`, p.image as string).catch(() => '');
      if (url) { p.image = url; copied++; }
    }
  }));
  return copied;
}
