// Proposal chat (admin): a full assistant for building one proposal. Nico talks (or dictates, or gives files) and
// Claude researches the client (web, search, files, past proposals, cases) and fills the presentation live.
// Only the plain conversation is stored (proposals/{id}/chat, read by the admin; only the server writes it).
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { aiConfigured, type Block, type Tool } from '../ai.js';
import { claudeTurnStream } from '../aiStream.js';
import type { AuthEnv } from '../auth.js';
import { fileBlocks, runTool, TOOLS } from './tools.js';

const META = { brandId: '', kind: 'proposal_chat' };
const ROUNDS = 8;
import { METHOD } from './method.js';

const WEB_SEARCH = { type: 'web_search_20260209', name: 'web_search', max_uses: 5 } as unknown as Tool;
const STEP: Record<string, string> = {
  actualizar_propuesta: 'Actualizando la presentación', leer_web: 'Leyendo la web', web_search: 'Buscando en internet', archivos: 'Mirando los archivos',
  leer_archivo: 'Leyendo el archivo', casos: 'Buscando casos', propuestas: 'Mirando propuestas anteriores', leer_propuesta: 'Leyendo otra propuesta',
};

function system(p: FirebaseFirestore.DocumentData, today: string) {
  const now = {
    title: p.title, audience: p.audience ?? 'new', scope: p.scope ?? 'company', product: p.product ?? (p.levels ? 'bos' : 'build'), offer: p.options?.offer, currency: p.currency, lang: p.lang, prospect: p.prospect, validUntil: p.validUntil, sector: p.sector, fromA: p.fromA, toB: p.toB, view: p.view ?? 'auto',
    caseIds: p.caseIds, blocks: p.blocks, levels: p.levels, custom: p.custom, notes: p.notes,
  };
  return `You are Nico's proposal partner inside Braindy. Nicolas (NickMark / NicoMarca) runs Braindy, a branding studio with 4 AI «Brains»; he is the author, the Brains help. You build this one sales proposal with him, like a sharp strategist and account manager. Today is ${today}.
Talk to Nico in Spanish (he is Colombian): short, warm, direct, short paragraphs or bullets, never walls of text.

What you can do (use the tools, don't just talk):
- actualizar_propuesta changes anything in the presentation: client, texts, cases, levels (names, prices, credits, what each includes, recommended), the free block, the slide order and which slides show, how the link opens. The preview on his screen updates live.
- leer_web, web_search: research the client (their site, social, news, competitors) before writing the diagnosis. Say what you found in one or two lines. If their site does not open, search for the brand with web_search and keep going; ask Nico for screenshots only when nothing turns up.
- archivos / leer_archivo: read the material he gives you (briefs, PDFs, screenshots). Files he attaches to a message come with it.
- casos: pick success cases that fit (sector first). propuestas / leer_propuesta: reuse what worked in past proposals.

How to work:
- If the proposal is empty, find out who the client is first (company, contact, what they do, a link). With a link or a name, research them yourself instead of asking many questions.
- Ask at most one question at a time, only when you truly need him. When you can decide well yourself, do it and tell him what you did; he will correct you.
- Client-facing texts: polished, in the client's language (lang), Braindy voice: concrete, no hype, no invented figures, no promises of results. Never name other clients except the success cases chosen.
- «sigue», «dale», «continúa» mean: keep going with the next useful step without asking.
- After changes, say in one short line what changed and suggest the next useful step. When it's complete, tell him it's ready to review and to send from «Enviar y seguimiento».

${METHOD}

Proposal right now (JSON): ${JSON.stringify(now)}`;
}

type Live = { text: (d: string) => void; reset: () => void; step: (s: string) => void };

async function turn(id: string, said: string, fileIds: string[], live: Live) {
  const ref = db.doc(`proposals/${id}`);
  const snap = await ref.get();
  if (!snap.exists) return { status: 404, error: 'not_found' };
  const chat = ref.collection('chat');
  const names = fileIds.length ? (await Promise.all(fileIds.map((f) => ref.collection('files').doc(f).get()))).filter((d) => d.exists).map((d) => String(d.get('title'))) : [];
  await chat.add({ role: 'user', text: said, ...(names.length ? { files: names } : {}), at: FieldValue.serverTimestamp() });
  const past = (await chat.orderBy('at', 'asc').limitToLast(40).get()).docs.map((d) => ({ role: d.get('role') as string, text: String(d.get('text') ?? ''), files: (d.get('files') ?? []) as string[] }));
  past.pop(); // the message just saved goes last, with its files as content
  // Turns that failed leave user messages in a row: join them so the history always alternates.
  const messages: Array<{ role: string; content: unknown }> = [];
  for (const m of past.filter((x) => x.text)) {
    const text = m.files.length ? `${m.text}\n[Adjuntó: ${m.files.join(', ')}]` : m.text;
    const last = messages[messages.length - 1];
    if (last && last.role === m.role && typeof last.content === 'string') last.content = `${last.content}\n\n${text}`;
    else messages.push({ role: m.role, content: text });
  }
  while (messages.length && messages[0].role !== 'user') messages.shift();
  // The new message goes last; if the one before is also Nico's (a failed turn), it joins this one.
  if (messages.length && messages[messages.length - 1].role === 'user') { const prev = messages.pop()!; said = `${prev.content}\n\n${said}`; }
  const attached = (await Promise.all(fileIds.slice(0, 5).map((f) => fileBlocks(id, f)))).flat();
  messages.push({ role: 'user', content: [...attached, { type: 'text', text: said }] });

  const today = new Date().toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' });
  const changed = new Set<string>();
  let tools: Tool[] = [...TOOLS, WEB_SEARCH];
  let reply = '';
  // The system prompt is fixed for the whole turn: thinking blocks are bound to the exact prefix they were written
  // after, so rebuilding it with the updated proposal between tool rounds makes the API reject them. The tool results
  // already tell the model what changed.
  const sys = system(snap.data()!, today);
  for (let round = 0; round < ROUNDS; round++) {
    let out: { content: Block[]; stop: string };
    try {
      out = await claudeTurnStream(sys, messages, tools, live.text, { maxTokens: 4000, meta: META, noTools: round === ROUNDS - 1, dropMismatch: true });
    } catch (e) {
      // If Claude's web search is not available for this model, go on without it.
      if (tools.length > TOOLS.length && /ai_http_400/.test((e as Error).message) && /web_search|tool/i.test((e as Error).message)) { tools = TOOLS; round--; continue; }
      throw e;
    }
    const text = out.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
    if (text) reply = text;
    for (const b of out.content) if (b.type === 'server_tool_use' && b.name) live.step(STEP[b.name] ?? b.name);
    if (out.stop === 'pause_turn') { messages.push({ role: 'assistant', content: out.content }); continue; }
    const uses = out.content.filter((b) => b.type === 'tool_use');
    if (out.stop !== 'tool_use' || !uses.length) break;
    live.reset();
    messages.push({ role: 'assistant', content: out.content });
    const results = [];
    for (const u of uses) {
      live.step(STEP[u.name ?? ''] ?? String(u.name));
      const r = await runTool(id, String(u.name), (u.input ?? {}) as Record<string, unknown>).catch((e) => ({ content: `Falló: ${(e as Error).message}`, changed: [] as string[] }));
      r.changed?.forEach((c) => changed.add(c));
      results.push({ type: 'tool_result', tool_use_id: u.id, content: r.content });
    }
    messages.push({ role: 'user', content: results });
  }
  if (!reply) reply = changed.size ? `Listo: cambié ${changed.size} cosas. Escribe «sigue» y continúo con lo que falta.` : 'Me quedé a mitad del trabajo. Escribe «sigue» y continúo donde iba.';
  await chat.add({ role: 'assistant', text: reply, changed: [...changed], at: FieldValue.serverTimestamp() });
  return { status: 200, reply, changed: [...changed] };
}

export const adminProposalChat = new Hono<AuthEnv>();

adminProposalChat.post('/proposals/:id/chat/stream', async (c) => {
  const user = await db.doc(`users/${c.get('user').uid}`).get();
  if (user.get('role') !== 'admin') return c.json({ error: 'forbidden' }, 403);
  if (!aiConfigured()) return c.json({ error: 'ai_not_configured' }, 503);
  const b = await c.req.json<{ text?: string; files?: unknown }>();
  const said = String(b.text ?? '').trim().slice(0, 8000);
  const files = Array.isArray(b.files) ? b.files.filter((f): f is string => typeof f === 'string').slice(0, 5) : [];
  if (!said && !files.length) return c.json({ error: 'empty' }, 400);
  const id = c.req.param('id');
  return streamSSE(c, async (s) => {
    const send = (event: string, data: unknown) => { void s.writeSSE({ event, data: JSON.stringify(data) }); };
    try {
      const r = await turn(id, said || 'Te pasé estos archivos.', files, { text: (d) => send('delta', d), reset: () => send('reset', ''), step: (x) => send('step', x) });
      await s.writeSSE({ event: 'done', data: JSON.stringify(r) });
    } catch (e) {
      // Leave an answer in the chat too, so a failed turn never looks like silence when he comes back.
      await db.collection(`proposals/${id}/chat`).add({ role: 'assistant', text: 'No pude terminar esta vez. Toca «Reintentar» o escribe «sigue».', failed: true, at: FieldValue.serverTimestamp() }).catch(() => undefined);
      await s.writeSSE({ event: 'done', data: JSON.stringify({ status: 500, error: (e as Error).message.slice(0, 120) }) });
    }
  });
});
