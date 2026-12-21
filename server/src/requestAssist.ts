// «Ayúdame a escribirlo» in New request (Nicolas 2026-12-06): when someone does not know what to write, the AI drafts the
// title and the description of the request from the piece they picked and what the Brand Brain knows. If they already
// wrote something, it is improved, never replaced by something else. Backend only; the brand pays nothing for it.
import { Hono } from 'hono';
import { brandAccess } from './access.js';
import { aiConfigured, claudeChat } from './ai.js';
import { brandContext } from './brains/context.js';
import { catalogItem } from './catalog.js';
import type { AuthEnv } from './auth.js';

const MODEL = process.env.HELP_MODEL ?? 'claude-sonnet-5-5';
const clip = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+$/g, '').slice(0, n) : '');

const SYSTEM = (lang: 'es' | 'en') => `You help a client of Braindy (a brand studio: NickMark and his Brains) write a request.
Write in ${lang === 'es' ? 'Spanish (Colombia), tuteo' : 'English'}, plain and short, as the client would say it to NickMark on WhatsApp.
Use what you know of the brand; never invent facts, prices, dates or figures the client did not give: leave a clear gap like «[fecha]» instead.
If the client already wrote something, keep their meaning and details and only make it clearer and complete.
The description: 3 to 6 short lines: what it is, what it is for, where it will live, and what must be in it.
The title: at most 8 words, no quotes, no period.
Answer with one JSON object only: {"title": "...", "text": "..."}.`;

const CHAT = (lang: 'es' | 'en') => `You help a client of Braindy make their message to the Braindy assistant clearer before they send it.
Write in ${lang === 'es' ? 'Spanish (Colombia), tuteo' : 'English'}. Keep their meaning, details and intent; never add facts. Keep it short (at most 3 lines).
If they are asking for a piece of work, make it a clear request (what, for what, where, when if they said it).
Answer with one JSON object only: {"text": "..."}.`;

export const requestAssist = new Hono<AuthEnv>();

requestAssist.post('/brands/:brandId/requests/assist', async (c) => {
  const { brandId } = c.req.param();
  const a = await brandAccess(c.get('user').uid, brandId);
  if (!a.member && !a.admin) return c.json({ error: 'forbidden' }, 403);
  if (!aiConfigured()) return c.json({ error: 'ai_off' }, 503);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
  const lang = b.lang === 'en' ? 'en' : 'es';
  const item = catalogItem(b.catalogId);
  const piece = item ? `${item.name[lang]}${item.desc[lang] ? ` (${item.desc[lang]})` : ''}` : clip(b.piece, 200);
  const ctx = await brandContext(brandId).catch(() => ({ text: '', name: '' }));
  const user = [
    `Brand: ${ctx.name}`, ctx.text ? `What we know of the brand:\n${ctx.text.slice(0, 6000)}` : '',
    piece ? `What they picked: ${piece}` : '', clip(b.answers, 600) ? `Their answers so far: ${clip(b.answers, 600)}` : '',
    `Their title so far: ${clip(b.title, 160) || '(empty)'}`, `Their description so far: ${clip(b.text, 3000) || '(empty)'}`,
  ].filter(Boolean).join('\n\n');
  // The assistant's box (12-06): only the message, made clearer.
  const chat = b.mode === 'chat';
  try {
    const out = await claudeChat(chat ? CHAT(lang) : SYSTEM(lang), [{ role: 'user', content: user }], { model: MODEL, maxTokens: 700, meta: { brandId, kind: 'request_assist' } });
    const j = JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1)) as { title?: unknown; text?: unknown };
    return c.json({ title: clip(j.title, 160), text: clip(j.text, 3000) });
  } catch {
    return c.json({ error: 'ai_failed' }, 502);
  }
});
