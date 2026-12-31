// Demo build only: answers the calls the app makes to the Braindy server, from the in-memory demo brand. Reads come
// from the same data the screens show; actions (approve, ask for changes, new request, chat) change that copy so the
// visitor sees them happen. Nothing is sent anywhere. Unknown reads answer empty; unknown actions answer «ok».
import { demoStore, serverTimestamp } from './firestore';
import { DEMO_BRAND, DEMO_USER } from './seed';
import { demoReply } from './chat';
import { demoVoice } from './voice';

type Json = Record<string, unknown>;
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
/** A file in /demo-media/ for a storage path or a name (the seed stores brands/<id>/files/<name>). */
const media = (p: string) => `/demo-media/${String(p).split('/').pop()}`;
const asset = (id: string) => demoStore.get(`brands/${DEMO_BRAND}/assets/${id}`) as Json | undefined;
const R = (id: string) => `brands/${DEMO_BRAND}/requests/${id}`;
const demoLinks = new Set<string>();

export async function demoApi(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const body = (() => { try { return JSON.parse(String(init.body ?? '{}')) as Json; } catch { return {}; } })();
  const url = new URL(path, 'https://demo.invalid');
  const p = url.pathname.replace(/^\/v1/, '');
  let m: RegExpMatchArray | null;

  if (p === '/me') return ok({ uid: DEMO_USER.uid, email: DEMO_USER.email, name: 'Laura', role: 'client', brandIds: [DEMO_BRAND] });

  // Files
  if ((m = p.match(/^\/brands\/[^/]+\/assets\/([^/]+)\/url$/))) return ok({ url: media(String(asset(m[1]!)?.storagePath ?? '')) });
  if (/^\/brands\/[^/]+\/assets\/urls$/.test(p)) return ok({ urls: Object.fromEntries(((body.ids as string[]) ?? []).map((id) => [id, media(String(asset(id)?.storagePath ?? ''))])) });
  if (/^\/brands\/[^/]+\/files\/all$/.test(p)) return ok(allFiles(url.searchParams));
  if ((m = p.match(/^\/brands\/[^/]+\/requests\/([^/]+)\/versions\/([^/]+)\/files\/(\d+)$/))) {
    const v = demoStore.get(`${R(m[1]!)}/versions/${m[2]}`) as { files?: Array<{ url?: string; name?: string }> } | undefined;
    const f = v?.files?.[Number(m[3])];
    return url.searchParams.has('text') ? ok({ text: '' }) : ok({ url: f?.url ?? media(f?.name ?? '') });
  }
  if (/\/trash$/.test(p) && method === 'GET') return ok({ days: 30, files: [] });

  // Braindy Wrap 2026: the made-up brand's year, as in the plan.
  const feed = (globalThis as { __wrapFeed?: unknown }).__wrapFeed;
  if (/^\/brands\/[^/]+\/wrap$/.test(p) && feed) return ok(feed);
  if (/^\/brands\/[^/]+\/wrap$/.test(p)) return ok({ released: true,
    volume: { total: 750, videos: 90, social: 180, designs: 120, photos: 300, since: '2025-06', who: '', times: 5.3 },
    wins: [{ n: '×5', label: 'visitas a tu sitio desde que lo rehicimos' }, { n: '3,8★', label: 'en Google (antes 3,2) · 783 opiniones' }, { n: '425', label: 'reservas desde el sitio' }],
    note: 'Aurora Café, 2027 empieza con tu carta nueva. Ya la tengo en la cabeza.', data: { year: 2026, brandId: DEMO_BRAND, brandName: 'Aurora Café', welcome: false,
    requests: 47, months: [2, 3, 4, 3, 5, 4, 2, 5, 6, 9, 3, 1], categories: [{ id: 'social', n: 21 }, { id: 'graphic', n: 14 }, { id: 'web', n: 6 }, { id: 'multimedia', n: 4 }],
    pieces: { delivered: 128, firstTry: 7 }, brain: { id: 'creator', requests: 31 }, word: { text: 'más cálido', n: 12 }, hour: { h: 7, m: 40, weekday: 1 },
    style: { key: 'fast', value: 1.4 }, results: { reach: 86400, sessions: 5200 }, piece: { requestId: 'r1', versionId: 'v2', title: 'Lanzamiento cold brew de panela', comments: 14, versions: 3 } } });

  // Voice agent: the made-up brand's phone host, with two calls.
  if (/^\/brands\/[^/]+\/(voice|calls)(\/|$)/.test(p)) return ok(...demoVoice(p));

  // Requests
  if (/^\/brands\/[^/]+\/requests$/.test(p) && method === 'POST') return ok({ requestId: await newRequest(body) });
  // Credits (2026-12-06): the demo brand is on plan Pro, partly used, so prices, the ring and «te alcanza» show.
  if (/^\/brands\/[^/]+\/credits$/.test(p)) return ok({ admin: false, credits: { limit: 20000, extra: 0, used: 10600, planLeft: 9400, bank: 0, bankUntil: null, left: 9400,
    month: new Date().toISOString().slice(0, 7), plan: 'pro', resets: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toISOString().slice(0, 10),
    costs: { site: 50, design: 200, video: 1000 }, pack: { credits: 3000, price: 49, currency: 'usd' },
    packs: [{ credits: 3000, price: 49, currency: 'usd' }], moves: [] } });
  // «Help me write it» (2026-12-06): a fixed draft, the demo has no AI.
  if (/^\/brands\/[^/]+\/requests\/assist$/.test(p) && body.mode === 'chat') return ok({ title: '', text: `${String(body.text ?? '').trim().replace(/^./, (c) => c.toUpperCase()).replace(/[.?!]?$/, '.')} ¿Me ayudas con eso esta semana?` });
  if (/^\/brands\/[^/]+\/requests\/assist$/.test(p)) return ok({ title: 'Agente de WhatsApp para pedidos de Aurora', text: [
    'Quiero un agente que conteste el WhatsApp de Aurora Café.', 'Que tome pedidos para llevar y a domicilio, con el menú y los precios de [fecha de menú].',
    'Que diga horarios y dirección, y me avise cuando alguien tenga un reclamo.', 'Tono cálido, como hablamos en la barra.'].join('\n') });
  // Rounds of changes (2026-12-06): the demo brand has used the 3 included ones, so the next is paid.
  if (/^\/brands\/[^/]+\/requests\/[^/]+\/rounds$/.test(p)) return ok({ used: 3, included: 3, next: 200, metered: true, left: 9400, paid: [] });
  if ((m = p.match(/^\/brands\/[^/]+\/requests\/([^/]+)\/versions\/([^/]+)\/decision$/))) {
    await decide(m[1]!, m[2]!, String(body.state), String(body.note ?? ''));
    return ok({ ok: true });
  }
  if (/^\/brands\/[^/]+\/approvals\/batch$/.test(p)) {
    const items = (body.items as Array<{ requestId: string; versionId: string }>) ?? [];
    for (const it of items) await decide(it.requestId, it.versionId, 'approved', '');
    return ok({ approved: items.length, total: items.length });
  }
  if ((m = p.match(/^\/brands\/[^/]+\/requests\/([^/]+)$/)) && method === 'PATCH') {
    await demoStore.update(R(m[1]!), { title: String(body.title ?? '') });
    return ok({ ok: true, title: body.title });
  }
  if ((m = p.match(/^\/brands\/[^/]+\/requests\/([^/]+)\/cancel$/))) {
    await demoStore.update(R(m[1]!), { status: 'cancelled', updatedAt: serverTimestamp() });
    return ok({ ok: true });
  }

  // Assistant: ready-made replies, no AI.
  if (p === '/help/chat/stream') return new Response(null, { status: 404 });
  if (p === '/help/chat') {
    const msgs = body.messages as Array<{ text?: string; content?: string }> | undefined;
    const q = String(msgs?.at(-1)?.text ?? msgs?.at(-1)?.content ?? body.text ?? body.message ?? body.q ?? '');
    return ok({ text: demoReply(q), next: null, chatId: 'demo', cards: [], follow: [] });
  }

  if (/^\/(launches|brands\/[^/]+\/launches\/own)$/.test(p)) return ok({ launches: [], items: [] });
  if (/^\/brands\/[^/]+\/meetings$/.test(p)) return ok({ items: demoStore.list(`brands/${DEMO_BRAND}/meetings`) });
  // Share a piece: one demo link per version, kept for the visit only.
  if ((m = p.match(/\/versions\/([^/]+)\/public-link$/))) {
    const token = `demo-${m[1]}-link`;
    if (method === 'POST') demoLinks.add(token);
    return ok(demoLinks.has(token) ? { token, url: `${location.origin}/v/${token}`, views: 0 } : { token: null });
  }
  if ((m = p.match(/\/public-links\/([^/]+)$/)) && method === 'DELETE') { demoLinks.delete(m[1]!); return ok({ ok: true }); }
  if (method !== 'GET') return ok({ ok: true, demo: true });
  // Unknown reads: «not found», which every screen already handles (empty or hidden).
  return ok({}, 404);
}

type Row = Json & { id: string; folder?: string; contentType?: string; title?: string; mtimeMs?: number };
function allFiles(q: URLSearchParams) {
  const only = q.get('only') ?? '', folder = q.get('folder') ?? '';
  let files = demoStore.list(`brands/${DEMO_BRAND}/assets`) as Row[];
  const folders = [...new Set(files.map((f) => String(f.folder ?? '')))].filter(Boolean).map((path) => ({ path, files: files.filter((f) => f.folder === path).length }));
  if (folder) files = files.filter((f) => f.folder === folder || String(f.folder).startsWith(`${folder}/`));
  const type = (f: Row) => String(f.contentType);
  const by: Record<string, (f: Row) => boolean> = {
    image: (f) => type(f).startsWith('image/'), video: (f) => type(f).startsWith('video/'), doc: (f) => type(f) === 'application/pdf',
    logo: (f) => /logo/i.test(String(f.title)), approved: (f) => String(f.folder).startsWith('Entregas aprobadas'),
  };
  if (only) files = by[only] ? files.filter(by[only]) : [];
  files.sort((a, b) => (b.mtimeMs ?? 0) - (a.mtimeMs ?? 0));
  return { total: files.length, files, folders, essentials: {} };
}

async function decide(requestId: string, versionId: string, state: string, note: string) {
  await demoStore.update(`${R(requestId)}/versions/${versionId}`, { approval: { state, by: DEMO_USER.uid, at: serverTimestamp(), ...(note ? { note } : {}) } });
  if (note || state === 'changes_requested') {
    await demoStore.set(`${R(requestId)}/comments/demo${Date.now()}`, { author: DEMO_USER.uid, authorName: 'Laura', text: note || 'Pedí cambios.', versionId, kind: state, createdAt: serverTimestamp() }, false);
  }
  await demoStore.update(R(requestId), state === 'approved'
    ? { status: 'approved', stage: 'approved', approvedAt: serverTimestamp(), updatedAt: serverTimestamp() }
    : { status: 'in_production', stage: 'work', updatedAt: serverTimestamp() });
}

async function newRequest(b: Json) {
  const id = `demo${Date.now().toString(36)}`;
  const product = (b.cards as Json | undefined)?.product as Json | undefined;
  const text = String(product?.text ?? b.text ?? b.brief ?? '');
  const title = String(b.title || text.split(/[.\n]/)[0]?.slice(0, 70) || 'Pedido nuevo');
  const due = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
  await demoStore.set(R(id), {
    title, category: b.category ?? 'social', subcategory: b.subcategory ?? '', formatType: b.formatType ?? '', cards: b.cards ?? { product: { text, links: [], files: [] } },
    dueDate: b.dueDate ?? due, status: 'in_production', stage: 'plan', leadBrain: 'creator', helperBrains: ['marketer'], approvalLevel: 'self', source: 'app',
    plan: { scope: ['La pieza que pediste', 'Versión para historias'], firstDelivery: due, note: '', approved: true },
    work: { state: 'working', current: 'researcher', steps: [] }, versionCount: 0, latestVersion: null, createdBy: DEMO_USER.uid,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  }, false);
  return id;
}
