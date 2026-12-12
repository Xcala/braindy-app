// Proposal chat (admin): instead of a form, Claude interviews Nicolas one question at a time and fills the proposal
// as he answers. Every turn the model sees the proposal as it is now, so only the plain conversation is stored
// (proposals/{id}/chat, read by the admin in the app; only the server writes it).
import { Hono } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from './firebase.js';
import { aiConfigured, claudeTurn, type Block, type Tool } from './ai.js';
import type { AuthEnv } from './auth.js';

const SECTORS = ['food', 'restaurants', 'health', 'education', 'legal', 'realestate', 'mobility', 'tech', 'retail', 'industry', 'pets', 'personal', 'other'];
const META = { brandId: '', kind: 'proposal_chat' };

const TOOL: Tool = {
  name: 'update_proposal',
  description: 'Saves what Nicolas just told you into the proposal. Send only the fields that change. The presentation updates live.',
  input_schema: {
    type: 'object',
    properties: {
      company: { type: 'string', description: 'Client company or brand name' },
      contactName: { type: 'string' }, contactEmail: { type: 'string' }, contactPhone: { type: 'string', description: 'WhatsApp with country code' },
      title: { type: 'string', description: 'Proposal title, short (e.g. «Marca y presencia 2027»)' },
      lang: { type: 'string', enum: ['es', 'en'], description: 'Language the client reads' },
      validUntil: { type: 'string', description: 'YYYY-MM-DD' },
      sector: { type: 'string', enum: SECTORS },
      today: { type: 'string', description: '«Dónde está hoy»: 1–2 sentences, client-facing, in the client language' },
      insights: { type: 'string', description: 'Key findings today, one per line' },
      target: { type: 'string', description: '«A dónde lo llevamos»: 1–2 sentences, client-facing' },
      changes: { type: 'string', description: 'What changes, one per line' },
      caseIds: { type: 'array', items: { type: 'string' }, description: 'Success cases to show, in order (ids from the list). Max 8.' },
      recommendedLevel: { type: 'integer', enum: [1, 2, 3] },
      prices: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3, description: 'Monthly price of levels 1–3 for this client' },
      credits: { type: 'array', items: { type: 'number' }, minItems: 3, maxItems: 3 },
      currency: { type: 'string', enum: ['usd', 'cop'] },
      customTitle: { type: 'string', description: 'Title of the free block (something only this client gets)' },
      customBody: { type: 'string', description: 'Free block points, one per line' },
      notes: { type: 'string', description: 'Internal notes, never shown to the client' },
    },
  },
};

type Input = Partial<Record<string, unknown>> & { prices?: number[]; credits?: number[]; caseIds?: string[] };

/** Turns the tool input into a Firestore update of the proposal; returns the labels of what changed. */
function patchOf(p: FirebaseFirestore.DocumentData, x: Input): { patch: Record<string, unknown>; changed: string[] } {
  const patch: Record<string, unknown> = {};
  const changed: string[] = [];
  const str = (v: unknown, max = 1500) => (typeof v === 'string' ? v.trim().slice(0, max) : undefined);
  const set = (path: string, v: unknown, label: string) => { if (v !== undefined) { patch[path] = v; changed.push(label); } };
  set('prospect.company', str(x.company, 120), 'empresa');
  set('prospect.name', str(x.contactName, 120), 'contacto');
  set('prospect.email', str(x.contactEmail, 160), 'correo');
  set('prospect.phone', str(x.contactPhone, 40), 'WhatsApp');
  set('title', str(x.title, 120), 'título');
  if (x.lang === 'es' || x.lang === 'en') set('lang', x.lang, 'idioma');
  if (typeof x.validUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.validUntil)) set('validUntil', x.validUntil, 'vigencia');
  if (typeof x.sector === 'string' && SECTORS.includes(x.sector)) set('sector', x.sector, 'sector');
  set('fromA.today', str(x.today), 'dónde está hoy');
  set('fromA.insights', str(x.insights), 'hallazgos');
  set('toB.target', str(x.target), 'a dónde lo llevamos');
  set('toB.changes', str(x.changes), 'qué cambia');
  if (Array.isArray(x.caseIds)) set('caseIds', x.caseIds.filter((s) => typeof s === 'string').slice(0, 8), 'casos');
  set('notes', str(x.notes, 3000), 'notas');
  if (x.customTitle !== undefined || x.customBody !== undefined) {
    set('custom', { title: str(x.customTitle, 120) ?? p.custom?.title ?? '', body: str(x.customBody, 2000) ?? p.custom?.body ?? '' }, 'bloque libre');
  }
  const lv = p.levels;
  if (lv && (x.prices || x.credits || x.recommendedLevel || x.currency)) {
    const items = (lv.items as Array<Record<string, unknown>>).map((it, i) => ({
      ...it,
      ...(typeof x.prices?.[i] === 'number' ? { price: Math.max(0, Math.round(x.prices[i])) } : {}),
      ...(typeof x.credits?.[i] === 'number' ? { credits: Math.max(0, Math.round(x.credits[i])) } : {}),
    }));
    const rec = [1, 2, 3].includes(Number(x.recommendedLevel)) ? Number(x.recommendedLevel) : lv.recommended;
    const currency = x.currency === 'usd' || x.currency === 'cop' ? x.currency : lv.currency;
    set('levels', { ...lv, items, recommended: rec, currency }, 'niveles');
  }
  return { patch, changed };
}

function system(p: FirebaseFirestore.DocumentData, cases: string, today: string) {
  const now = {
    title: p.title, lang: p.lang, prospect: p.prospect, validUntil: p.validUntil, sector: p.sector, fromA: p.fromA, toB: p.toB,
    caseIds: p.caseIds, levels: p.levels ? { currency: p.levels.currency, recommended: p.levels.recommended, items: p.levels.items?.map((i: { name: string; price: number; credits: number }) => [i.name, i.price, i.credits]) } : null,
    custom: p.custom, notes: p.notes,
  };
  return `You help Nicolas (NickMark / NicoMarca, founder of Braindy, a branding studio with 4 AI «Brains») build a sales proposal by chatting.
Today is ${today}. You speak with Nicolas in Spanish (he is Colombian), short and warm, like a sharp account manager. Never long paragraphs.

How to work:
- Ask ONE question at a time, the next thing still missing, in this order: who the client is (company, contact, what they do) → sector → where they are today (their pain, what is not working) → where he wants to take them → which success cases to show (suggest 3–6 from the list, by sector first) → the level to recommend and the price for this client (defaults are fine; every client can pay differently) → something only this client gets (free block, e.g. what happens in month 1) → language of the client and validity date.
- As soon as he answers, call update_proposal with what he said. Write the client-facing texts (today, target, changes, insights, free block) yourself, polished, in the client's language, in Braindy's voice: concrete, no hype, no invented figures. Then say in one short line what you filled («Listo: …») and ask the next question.
- If he gives several things at once, save them all and skip those questions. If something is already filled, don't ask again unless he wants to change it.
- When everything is filled, tell him it is ready to review on the right and to send from «Enviar» (in «Ajustes»). Offer one or two improvements.
- Never name other clients in client-facing text except the success cases he chose. Never promise results.

Proposal right now (JSON): ${JSON.stringify(now)}
Success cases ready to show (id · name · sector · title):
${cases}`;
}

export const adminProposalChat = new Hono<AuthEnv>();

adminProposalChat.post('/proposals/:id/chat', async (c) => {
  const user = await db.doc(`users/${c.get('user').uid}`).get();
  if (user.get('role') !== 'admin') return c.json({ error: 'forbidden' }, 403);
  if (!aiConfigured()) return c.json({ error: 'ai_not_configured' }, 503);
  const { id } = c.req.param();
  const { text } = await c.req.json<{ text?: string }>();
  const said = String(text ?? '').trim().slice(0, 4000);
  if (!said) return c.json({ error: 'empty' }, 400);
  const ref = db.doc(`proposals/${id}`);
  const snap = await ref.get();
  if (!snap.exists) return c.json({ error: 'not_found' }, 404);

  const chat = ref.collection('chat');
  await chat.add({ role: 'user', text: said, at: FieldValue.serverTimestamp() });
  const past = (await chat.orderBy('at', 'asc').limitToLast(30).get()).docs.map((d) => ({ role: d.get('role') as 'user' | 'assistant', content: String(d.get('text') ?? '') }));
  const list = (await db.collection('cases').where('status', '==', 'ready').where('canShow', '==', true).get()).docs
    .map((d) => `${d.id} · ${d.get('name')} · ${d.get('sector')}${(d.get('sectors') ?? []).length ? `+${d.get('sectors').join('+')}` : ''} · ${d.get('title') ?? ''}`).join('\n');

  let p = snap.data()!;
  const messages: unknown[] = past.filter((m, i) => m.content && !(i === 0 && m.role === 'assistant'));
  const changed: string[] = [];
  let reply = '';
  for (let round = 0; round < 4; round++) {
    const today = new Date().toLocaleDateString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'long', year: 'numeric' });
    const { content, stop } = await claudeTurn(system(p, list, today), messages, [TOOL], { maxTokens: 2500, meta: META, noTools: round === 3 });
    reply = content.filter((b: Block) => b.type === 'text').map((b) => b.text).join('').trim() || reply;
    const uses = content.filter((b: Block) => b.type === 'tool_use');
    if (stop !== 'tool_use' || !uses.length) break;
    messages.push({ role: 'assistant', content });
    const results = [];
    for (const u of uses) {
      const { patch, changed: ch } = patchOf(p, (u.input ?? {}) as Input);
      if (Object.keys(patch).length) {
        await ref.update({ ...patch, updatedAt: FieldValue.serverTimestamp() });
        p = (await ref.get()).data()!;
        changed.push(...ch);
      }
      results.push({ type: 'tool_result', tool_use_id: u.id, content: ch.length ? `Saved: ${ch.join(', ')}` : 'Nothing to save' });
    }
    messages.push({ role: 'user', content: results });
  }
  if (!reply) reply = changed.length ? `Listo: ${[...new Set(changed)].join(', ')}.` : 'No te entendí, ¿me lo dices de otra forma?';
  await chat.add({ role: 'assistant', text: reply, changed: [...new Set(changed)], at: FieldValue.serverTimestamp() });
  return c.json({ reply, changed: [...new Set(changed)] });
});
