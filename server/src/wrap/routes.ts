// Braindy Wrap routes. Clients read their brand's year only once NickMark released it (he reviews each brand first).
// Stored in brands/{id}/wrap/{year}: { data, computedAt, note, noteDraft, released }. The note's draft is written by AI on the server.
import { Hono, type MiddlewareHandler } from 'hono';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { brandAccess } from '../access.js';
import { logError } from '../guard.js';
import { aiConfigured, claude } from '../ai.js';
import type { AuthEnv } from '../auth.js';
import { refreshWrap, WRAP_YEAR, type WrapData } from './compute.js';
import { bucket } from '../requests.js';

const STALE = 20 * 3600_000;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const doc = (brandId: string) => db.doc(`brands/${brandId}/wrap/${WRAP_YEAR}`);

/** The stored wrap, recomputed when older than 20 h so it always counts the whole year so far (W5). */
async function current(brandId: string) {
  const snap = await doc(brandId).get();
  const at = (snap.get('computedAt') as Timestamp | undefined)?.toMillis() ?? 0;
  const data = snap.get('data') && Date.now() - at < STALE ? (snap.get('data') as WrapData) : await refreshWrap(brandId);
  return { data, note: String(snap.get('note') ?? ''), released: snap.get('released') === true, volume: (snap.get('volume') as Volume | undefined) ?? null,
    wins: (snap.get('wins') as Win[] | undefined) ?? [], hits: await signHits(brandId, (snap.get('hits') as Hit[] | undefined) ?? []),
    logoUrl: await signOne(brandId, snap.get('logo')),
    /** «El de todos» (brand braindy): the general video and its cover. */ videoUrl: await signOne(brandId, snap.get('video')), posterUrl: await signOne(brandId, snap.get('poster')) };
}

/** The year's milestones as pieces (the site, the new logo, the video that worked best…): a small picture each, stored
 *  under brands/{id}/wrap/{year}/ and served with a short-lived link. */
type Hit = { kind: string; title: string; path: string };
const HIT_KINDS = new Set(['web', 'logo', 'video', 'design', 'app', 'photo']);
/** A signed link to one of the wrap's own pictures (only under brands/{id}/wrap/{year}/). */
async function signOne(brandId: string, path: unknown) {
  if (typeof path !== 'string' || !path.startsWith(`brands/${brandId}/wrap/${WRAP_YEAR}/`) || path.includes('..')) return null;
  try { return (await bucket().file(path).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 3600_000 }))[0]; } catch { return null; }
}
async function signHits(brandId: string, hits: Hit[]) {
  const prefix = `brands/${brandId}/wrap/${WRAP_YEAR}/`;
  const ok = hits.filter((h) => HIT_KINDS.has(h.kind) && typeof h.path === 'string' && h.path.startsWith(prefix) && !h.path.includes('..')).slice(0, 4);
  return (await Promise.all(ok.map(async (h) => {
    try {
      const [url] = await bucket().file(h.path).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + 3600_000 });
      return { kind: h.kind, title: String(h.title ?? '').slice(0, 80), url };
    } catch { return null; }
  }))).filter((h) => h !== null);
}

/** What NickMark adds by hand: the volume of the year (the app only knows part of it) and the wins worth showing. */
type Volume = { total: number; videos: number; social: number; designs: number; photos: number; since: string; who: string; times: number };
type Win = { n: string; label: string };
const int = (v: unknown) => Math.max(0, Math.min(1_000_000, Math.round(Number(v) || 0)));
const txt = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n);
function cleanVolume(v: unknown): Volume | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  const out = { total: int(o.total), videos: int(o.videos), social: int(o.social), designs: int(o.designs), photos: int(o.photos),
    since: /^\d{4}-\d{2}$/.test(String(o.since)) ? String(o.since) : '', who: txt(o.who, 60), times: Math.max(0, Math.min(100, Number(o.times) || 0)) };
  return out.total ? out : null;
}
const cleanWins = (v: unknown): Win[] => (Array.isArray(v) ? v : []).map((w) => ({ n: txt((w as Win)?.n, 16), label: txt((w as Win)?.label, 90) })).filter((w) => w.n && w.label).slice(0, 4);

export const wrap = new Hono<AuthEnv>();

/** GET /v1/brands/:brandId/wrap → the brand's year, or 404 until it is released. */
wrap.get('/brands/:brandId/wrap', async (c) => {
  const { brandId } = c.req.param();
  if (!ID_RE.test(brandId)) return c.json({ error: 'not_found' }, 404);
  const a = await brandAccess(c.get('user').uid, brandId);
  if (!a.member) return c.json({ error: 'forbidden' }, 403);
  const released = (await doc(brandId).get()).get('released') === true;
  if (!released && !a.admin) return c.json({ error: 'not_ready' }, 404);
  try {
    const w = await current(brandId);
    if (!a.admin && w.data.requests === 0 && !w.volume) return c.json({ error: 'not_ready' }, 404);
    return c.json(w);
  }
  catch (e) { logError(e, { route: 'wrap', brandId }); return c.json({ error: 'failed' }, 500); }
});

export const adminWrap = new Hono<AuthEnv>();
const requireAdmin: MiddlewareHandler<AuthEnv> = async (c, next) => {
  if ((await db.doc(`users/${c.get('user').uid}`).get()).get('role') !== 'admin') return c.json({ error: 'forbidden' }, 403);
  await next();
};
adminWrap.use('/wrap/*', requireAdmin);
adminWrap.use('/wrap', requireAdmin);

const activeBrands = async () => (await db.collection('brands').select('name', 'kind', 'status').get()).docs
  .filter((b) => b.get('kind') !== 'group' && b.get('status') !== 'archived' && b.id !== 'braindy');

/** GET /v1/admin/wrap → every active brand with its wrap state, for the review page. */
adminWrap.get('/wrap', async (c) => {
  const brands = await activeBrands();
  const rows = await Promise.all(brands.map(async (b) => {
    const s = await doc(b.id).get();
    const d = s.get('data') as WrapData | undefined;
    return { brandId: b.id, name: String(b.get('name') ?? b.id), computed: !!d, requests: d?.requests ?? 0, welcome: d?.welcome ?? false,
      released: s.get('released') === true, note: String(s.get('note') ?? ''), noteDraft: String(s.get('noteDraft') ?? ''),
      volume: s.get('volume') ?? null, wins: s.get('wins') ?? [] };
  }));
  return c.json({ year: WRAP_YEAR, brands: rows.sort((a, b) => b.requests - a.requests) });
});

/** POST /v1/admin/wrap/compute { brandId? } → recomputes one brand, or every active brand one after the other. */
adminWrap.post('/wrap/compute', async (c) => {
  const body = await c.req.json<{ brandId?: string }>().catch(() => ({} as { brandId?: string }));
  const ids = body.brandId && ID_RE.test(body.brandId) ? [body.brandId] : (await activeBrands()).map((b) => b.id);
  const out: Array<{ brandId: string; ok: boolean; requests?: number }> = [];
  for (const id of ids) {
    try { out.push({ brandId: id, ok: true, requests: (await refreshWrap(id)).requests }); }
    catch (e) { logError(e, { route: 'wrap-compute', brandId: id }); out.push({ brandId: id, ok: false }); }
  }
  return c.json({ done: out });
});

/** PATCH /v1/admin/wrap/:brandId { note?, released? } */
adminWrap.patch('/wrap/:brandId', async (c) => {
  const { brandId } = c.req.param();
  if (!ID_RE.test(brandId)) return c.json({ error: 'bad_brand' }, 400);
  const b = await c.req.json<{ note?: unknown; released?: unknown; volume?: unknown; wins?: unknown }>().catch(() => ({} as Record<string, unknown>));
  const patch: Record<string, unknown> = { updatedAt: FieldValue.serverTimestamp() };
  if (typeof b.note === 'string') patch.note = b.note.trim().slice(0, 280);
  if (typeof b.released === 'boolean') patch.released = b.released;
  if ('volume' in b) patch.volume = cleanVolume(b.volume);
  if ('wins' in b) patch.wins = cleanWins(b.wins);
  await doc(brandId).set(patch, { merge: true });
  return c.json({ ok: true });
});

/** POST /v1/admin/wrap/:brandId/draft → a one-line closing note in NickMark's voice, for him to edit (W3). */
adminWrap.post('/wrap/:brandId/draft', async (c) => {
  const { brandId } = c.req.param();
  if (!ID_RE.test(brandId)) return c.json({ error: 'bad_brand' }, 400);
  if (!aiConfigured()) return c.json({ error: 'ai_off' }, 503);
  const { data } = await current(brandId);
  const lang = String((await db.doc(`brands/${brandId}`).get()).get('language') ?? 'es') === 'en' ? 'English' : 'Spanish';
  const facts = JSON.stringify({ brand: data.brandName, requests: data.requests, topCategories: data.categories.map((x) => x.id), piece: data.piece?.title ?? null, word: data.word?.text ?? null });
  try {
    const text = (await claude(
      `You are NickMark (Nicolas), the brand designer who runs Braindy. Write ONE warm closing line (max 160 characters) to a client for their year-in-review. ${lang}. First person, specific to the facts, looking ahead to 2027. No emojis, no hashtags, no quotes, no clichés like "journey". Never mention money, delays or AI.`,
      facts, 200, { brandId, kind: 'wrap_note' })).trim().replace(/^["«]|["»]$/g, '').slice(0, 280);
    await doc(brandId).set({ noteDraft: text }, { merge: true });
    return c.json({ draft: text });
  } catch (e) { logError(e, { route: 'wrap-draft', brandId }); return c.json({ error: 'failed' }, 500); }
});

/** GET /v1/admin/wrap/me → NickMark's own year across every brand, from the stored wraps. */
adminWrap.get('/wrap/me', async (c) => {
  const brands = await activeBrands();
  const all = (await Promise.all(brands.map(async (b) => (await doc(b.id).get()).get('data') as WrapData | undefined))).filter((d): d is WrapData => !!d);
  const months = Array(12).fill(0) as number[];
  const cats = new Map<string, number>(); const brains = new Map<string, number>();
  let requests = 0, delivered = 0, served = 0;
  let top: WrapData['piece'] & { brandName?: string } | null = null;
  for (const d of all) {
    if (d.requests) served += 1;
    requests += d.requests; delivered += d.pieces?.delivered ?? 0;
    d.months.forEach((n, i) => { months[i]! += n; });
    for (const x of d.categories) cats.set(x.id, (cats.get(x.id) ?? 0) + x.n);
    if (d.brain) brains.set(d.brain.id, (brains.get(d.brain.id) ?? 0) + d.brain.requests);
    if (d.piece && (!top || d.piece.comments + 2 * d.piece.versions > top.comments + 2 * top.versions)) top = { ...d.piece, brandName: d.brandName };
  }
  const brain = [...brains.entries()].sort((a, b) => b[1] - a[1])[0];
  return c.json({ year: WRAP_YEAR, brands: served, requests, delivered, months,
    categories: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => ({ id, n })),
    brain: brain ? { id: brain[0], requests: brain[1] } : null, piece: top });
});
