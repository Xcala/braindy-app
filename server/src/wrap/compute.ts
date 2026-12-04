// «Braindy Wrap 2026» (2026-12-03, Nicolas: W1 renamed «Braindy Wrap» on 12-03, W2–W5 yes, the whole year): one brand's year in numbers,
// computed server-side from what the app already keeps and stored in brands/{id}/wrap/{year} (clients read it through
// the API only). Nothing about money, delays, cancellations or comparisons with other brands. Cards without data are left out.
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { wordOfYear, styleOf, type Style } from './words.js';

export const WRAP_YEAR = 2026;
type BrainId = 'researcher' | 'marketer' | 'creator' | 'builder';
const BRAINS: BrainId[] = ['researcher', 'marketer', 'creator', 'builder'];
const TZ = 'America/Bogota';

export interface WrapData {
  year: number;
  brandId: string;
  brandName: string;
  /** Fewer than 3 requests this year: the short «welcome» wrap. */
  welcome: boolean;
  requests: number;
  months: number[];
  categories: Array<{ id: string; n: number }>;
  pieces: { delivered: number; firstTry: number | null } | null;
  brain: { id: BrainId; requests: number } | null;
  word: { text: string; n: number } | null;
  hour: { h: number; m: number; weekday: number } | null;
  style: Style | null;
  results: { reach: number; sessions: number } | null;
  piece: { requestId: string; versionId: string; title: string; comments: number; versions: number } | null;
}

const ts = (v: unknown): Date | null => (v instanceof Timestamp ? v.toDate() : null);
const local = (d: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: 'numeric', weekday: 'short', month: 'numeric', hourCycle: 'h23' })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return { h: +p.hour!, m: +p.minute!, month: +p.month! - 1, weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday!) };
};

/** Runs `fn` over `items` a few at a time (Firestore reads per request). */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += n) out.push(...(await Promise.all(items.slice(i, i + n).map(fn))));
  return out;
}

let adminCache: { at: number; ids: Set<string> } | null = null;
export async function adminUids() {
  if (adminCache && Date.now() - adminCache.at < 10 * 60_000) return adminCache.ids;
  const s = await db.collection('users').where('role', '==', 'admin').select().get();
  adminCache = { at: Date.now(), ids: new Set(s.docs.map((d) => d.id)) };
  return adminCache.ids;
}

export async function computeWrap(brandId: string, year = WRAP_YEAR): Promise<WrapData> {
  const start = new Date(Date.UTC(year, 0, 1, 5)); // 1 Jan, 00:00 in Bogotá
  const end = new Date(Date.UTC(year + 1, 0, 1, 5));
  const [brand, reqSnap, admins] = await Promise.all([
    db.doc(`brands/${brandId}`).get(),
    db.collection(`brands/${brandId}/requests`).where('createdAt', '>=', Timestamp.fromDate(start)).where('createdAt', '<', Timestamp.fromDate(end)).get(),
    adminUids(),
  ]);
  // A WhatsApp message that never became work («Gracias», a price) is chat, not a request.
  const chat = (d: FirebaseFirestore.QueryDocumentSnapshot) => d.get('source') === 'whatsapp' && (d.get('category') ?? 'other') === 'other' && !Number(d.get('versionCount') ?? 0);
  const reqs = reqSnap.docs.filter((d) => !d.get('cancelled') && d.get('status') !== 'cancelled' && !chat(d));
  // Too little to tell a year: the short «welcome» wrap. No requests at all: no wrap (the routes don't offer it).
  const welcome = reqs.length < 3;

  const months = Array(12).fill(0) as number[];
  const cats = new Map<string, number>();
  const brainIn = new Map<BrainId, number>(BRAINS.map((b) => [b, 0]));
  const clientTimes: Date[] = [];
  for (const r of reqs) {
    const at = ts(r.get('createdAt'))!;
    months[local(at).month]! += 1;
    const cat = String(r.get('category') ?? '');
    if (cat) cats.set(cat, (cats.get(cat) ?? 0) + 1);
    const inIt = new Set<BrainId>([r.get('leadBrain'), ...((r.get('helperBrains') as BrainId[]) ?? []),
      ...(((r.get('work.steps') as Array<{ brain: BrainId; state: string }>) ?? []).filter((s) => s.state === 'done').map((s) => s.brain))]);
    for (const b of inIt) if (BRAINS.includes(b)) brainIn.set(b, brainIn.get(b)! + 1);
    if (!admins.has(String(r.get('createdBy') ?? ''))) clientTimes.push(at);
  }

  // Versions and comments, per request.
  const per = await pool(reqs, 8, async (r) => {
    const [v, c] = await Promise.all([r.ref.collection('versions').get(), r.ref.collection('comments').get()]);
    return { r, versions: v.docs, comments: c.docs };
  });
  let delivered = 0, decided = 0, firstTry = 0;
  const clientTexts: string[] = [];
  const approveDays: number[] = [];
  const leadDays: number[] = [];
  let pinned = 0, clientComments = 0;
  let best: WrapData['piece'] = null; let bestScore = 0;
  for (const { r, versions, comments } of per) {
    const shown = versions.filter((v) => v.get('published') !== false);
    // The year before the app came in as one request per week of work; its pieces are the files of that week.
    delivered += r.get('source') === 'history' ? Number(r.get('history.files') ?? shown.length) : shown.length;
    const sorted = [...shown].sort((a, b) => Number(a.get('n') ?? 0) - Number(b.get('n') ?? 0));
    const approved = sorted.find((v) => v.get('approval.state') === 'approved');
    if (approved && !admins.has(String(approved.get('approval.by') ?? ''))) {
      decided += 1;
      if (!sorted.some((v) => v.get('approval.state') === 'changes_requested')) firstTry += 1;
      const from = ts(approved.get('publishedAt')) ?? ts(approved.get('createdAt'));
      const to = ts(approved.get('approval.at'));
      if (from && to && to > from) approveDays.push((to.getTime() - from.getTime()) / 864e5);
    }
    const due = String(r.get('dueDate') ?? '');
    const made = ts(r.get('createdAt'));
    if (/^\d{4}-\d{2}-\d{2}/.test(due) && made) leadDays.push((new Date(due).getTime() - made.getTime()) / 864e5);
    const fromClient = comments.filter((c) => !admins.has(String(c.get('author') ?? '')) && c.get('kind') !== 'rating');
    clientComments += fromClient.length;
    pinned += fromClient.filter((c) => c.get('annotation')).length;
    for (const c of fromClient) clientTexts.push(String(c.get('text') ?? ''));
    // The piece of the year: an approved image (not a WhatsApp file drop), the one most talked about.
    const last = approved;
    const score = comments.length + 2 * shown.length;
    if (last && score > bestScore && r.get('source') !== 'whatsapp' && !/^archivos enviados/i.test(String(r.get('title') ?? '')) && (last.get('files') ?? []).some((f: { contentType?: string }) => /^image\//.test(f.contentType ?? ''))) {
      bestScore = score;
      best = { requestId: r.id, versionId: last.id, title: String(r.get('title') ?? ''), comments: comments.length, versions: shown.length };
    }
  }

  // Hour and weekday the brand itself asks (median), only with enough requests of its own.
  let hour: WrapData['hour'] = null;
  if (clientTimes.length >= 5) {
    const mins = clientTimes.map((d) => { const l = local(d); return l.h * 60 + l.m; }).sort((a, b) => a - b);
    const med = mins[Math.floor(mins.length / 2)]!;
    const wd = Array(7).fill(0) as number[];
    for (const d of clientTimes) wd[local(d).weekday]! += 1;
    hour = { h: Math.floor(med / 60), m: Math.round((med % 60) / 5) * 5 % 60, weekday: wd.indexOf(Math.max(...wd)) };
  }

  const topBrain = [...brainIn.entries()].sort((a, b) => b[1] - a[1])[0]!;
  return {
    year, brandId, brandName: String(brand.get('name') ?? ''), welcome,
    requests: reqs.length,
    months,
    categories: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id, n]) => ({ id, n })),
    pieces: delivered ? { delivered, firstTry: decided >= 3 && firstTry / decided >= 0.5 ? Math.round((firstTry / decided) * 10) : null } : null,
    brain: topBrain[1] >= 2 ? { id: topBrain[0], requests: topBrain[1] } : null,
    word: wordOfYear(clientTexts, String(brand.get('name') ?? '')),
    hour,
    style: styleOf({ approveDays, leadDays, pinned, clientComments, requests: reqs.length, categories: cats.size }),
    results: await resultsOf(brandId, brand.get('sectionsOff') as string[] | undefined, start),
    piece: best,
  };
}

/** Social reach and site sessions this year: only where Results is switched on and the number is worth showing (W2). */
async function resultsOf(brandId: string, off: string[] | undefined, start: Date): Promise<WrapData['results']> {
  if (off?.includes('results')) return null;
  const from = start.toISOString().slice(0, 10);
  const [social, ga] = await Promise.all([db.collection(`brands/${brandId}/socialStats`).get(), db.doc(`brands/${brandId}/webStats/ga4`).get()]);
  const sum = (rows: unknown, k: string) => ((rows as Array<Record<string, unknown>>) ?? []).filter((x) => String(x.d) >= from).reduce((n, x) => n + Number(x[k] ?? 0), 0);
  const reach = social.docs.reduce((n, d) => n + sum(d.get('daily'), 'reach'), 0);
  const sessions = sum(ga.get('daily'), 'sessions');
  const r = { reach: reach >= 1000 ? Math.round(reach) : 0, sessions: sessions >= 300 ? Math.round(sessions) : 0 };
  return r.reach || r.sessions ? r : null;
}

/** Computes and stores; keeps what NickMark set (note, released). */
export async function refreshWrap(brandId: string, year = WRAP_YEAR) {
  const data = await computeWrap(brandId, year);
  await db.doc(`brands/${brandId}/wrap/${year}`).set({ data, computedAt: FieldValue.serverTimestamp() }, { merge: true });
  return data;
}
