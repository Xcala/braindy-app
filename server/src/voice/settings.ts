// Braindy › Agents: a brand's voice agent (name, greeting, context, number) and its minutes. The brand reads it; only
// NickMark changes it. Every change goes to ElevenLabs first and is stored only once the agent has it.
import { Hono, type Context } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { brandAccess } from '../access.js';
import type { AuthEnv } from '../auth.js';
import { forgetAgent, type VoiceAgent } from './config.js';
import { VoiceError, addKnowledge, applySettings, assignNumber, connected, createAgent, dropAgent, numbers } from './elevenlabs.js';
import { readSettings } from './prompt.js';
import { INCLUDED_MIN, recentUsage } from './usage.js';

export const voiceSettings = new Hono<AuthEnv>();

async function agentOf(brandId: string) {
  const d = (await db.collection('voiceAgents').where('brandId', '==', brandId).limit(1).get()).docs[0];
  return d ? { id: d.id, ...(d.data() as VoiceAgent) } : null;
}
const isAdmin = async (c: Context<AuthEnv>) => (await brandAccess(c.get('user').uid, c.req.param('brandId')!)).admin;
const failed = (c: Context<AuthEnv>, e: unknown) => {
  if (e instanceof VoiceError) return c.json({ error: e.code }, e.code === 'not_connected' ? 503 : 502);
  throw e;
};
/** An https address, '' when empty, null when it is not valid. */
export const httpsUrl = (v: unknown): string | null => {
  const s = String(v ?? '').trim();
  if (!s) return '';
  try { const u = new URL(s); return u.protocol === 'https:' && u.hostname.includes('.') && !u.username ? u.href : null; } catch { return null; }
};
const audit = (type: string, brandId: string, by: string, more: object = {}) =>
  db.collection('audit').doc().set({ type, brandId, by, ...more, at: FieldValue.serverTimestamp() });

voiceSettings.get('/brands/:brandId/voice', async (c) => {
  const brandId = c.req.param('brandId');
  const who = await brandAccess(c.get('user').uid, brandId);
  if (!who.member || !who.sections.includes('apps')) return c.json({ error: 'forbidden' }, 403);
  const a = await agentOf(brandId);
  const usage = a ? await recentUsage(brandId, a.includedMin ?? INCLUDED_MIN) : [];
  return c.json({
    agent: a && { settings: a.settings ?? null, active: a.active !== false, phone: a.phone?.number ?? null, ...(who.admin ? { forwardUrl: a.forwardUrl ?? '' } : {}) },
    usage: who.admin ? usage : usage.map(({ credits: _c, ...u }) => u),
    canEdit: who.admin, ...(who.admin ? { connected: connected() } : {}),
  });
});

/** Creates the brand's agent (first time) or changes it. */
voiceSettings.put('/brands/:brandId/voice', async (c) => {
  const brandId = c.req.param('brandId');
  if (!(await isAdmin(c))) return c.json({ error: 'forbidden' }, 403);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const { settings, missing } = readSettings(b);
  if (missing.length) return c.json({ error: 'missing', missing }, 400);
  const forwardUrl = httpsUrl(b.forwardUrl), knowledgeUrl = httpsUrl(b.knowledgeUrl);
  if (forwardUrl === null || knowledgeUrl === null) return c.json({ error: 'bad_url' }, 400);
  const brand = await db.doc(`brands/${brandId}`).get();
  if (!brand.exists) return c.json({ error: 'not_found' }, 404);

  const now = await agentOf(brandId);
  if (now && !forwardUrl && now.phone) return c.json({ error: 'no_destination' }, 409);
  let id = now?.id;
  try {
    const title = `${settings.business} · ${settings.name}`;
    const knowledge = knowledgeUrl ? await addKnowledge(knowledgeUrl, `${settings.business} · web`) : now ? undefined : [];
    if (id) await applySettings(id, settings, { title, knowledge });
    else {
      id = await createAgent(title);
      // The copy still says it is the first restaurant: if it cannot be changed, it does not stay.
      try { await applySettings(id, settings, { title, knowledge }); } catch (e) { await dropAgent(id).catch(() => undefined); throw e; }
    }
  } catch (e) { return failed(c, e); }

  await db.doc(`voiceAgents/${id}`).set({ brandId, provider: 'elevenlabs', settings, forwardUrl, ...(now ? {} : { active: true, phone: null }), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await brand.ref.set({ voiceAgent: { agentId: id, active: now ? now.active !== false : true } }, { merge: true });
  forgetAgent(id);
  await audit(now ? 'voice_agent_changed' : 'voice_agent_created', brandId, c.get('user').uid);
  return c.json({ ok: true });
});

/** The numbers in the account: free ones and this brand's. Another brand's is listed as taken, without saying whose. */
voiceSettings.get('/brands/:brandId/voice/numbers', async (c) => {
  if (!(await isAdmin(c))) return c.json({ error: 'forbidden' }, 403);
  const a = await agentOf(c.req.param('brandId'));
  try {
    return c.json({ numbers: (await numbers()).map((n) => ({ id: n.id, number: n.number, mine: !!a && n.agentId === a.id, taken: !!n.agentId && n.agentId !== a?.id })) });
  } catch (e) { return failed(c, e); }
});

voiceSettings.put('/brands/:brandId/voice/number', async (c) => {
  const brandId = c.req.param('brandId');
  if (!(await isAdmin(c))) return c.json({ error: 'forbidden' }, 403);
  const { numberId } = await c.req.json<{ numberId?: string }>().catch(() => ({ numberId: undefined }));
  const a = await agentOf(brandId);
  if (!a) return c.json({ error: 'not_found' }, 404);
  // Without a destination the guest would hear «received» and nobody at the restaurant would know.
  if (!a.forwardUrl) return c.json({ error: 'no_destination' }, 409);
  try {
    const n = (await numbers()).find((x) => x.id === numberId);
    if (!n) return c.json({ error: 'not_found' }, 404);
    if (n.agentId && n.agentId !== a.id) return c.json({ error: 'taken' }, 409);
    if (!n.agentId) await assignNumber(n.id, a.id);
    await db.doc(`voiceAgents/${a.id}`).set({ phone: { id: n.id, number: n.number }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    forgetAgent(a.id);
    await audit('voice_number', brandId, c.get('user').uid, { last4: n.number.slice(-4) });
    return c.json({ ok: true, phone: n.number });
  } catch (e) { return failed(c, e); }
});
