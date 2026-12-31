// Braindy › Agents: a brand's voice agents (name, greeting, context, number), their minutes and the brand's plan. The brand
// reads them; only NickMark changes them. Every change goes to ElevenLabs first and is stored only once the agent has it.
import { Hono, type Context } from 'hono';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../firebase.js';
import { brandAccess } from '../access.js';
import type { AuthEnv } from '../auth.js';
import { forgetAgent, type VoiceAgent } from './config.js';
import { TEMPLATE, VoiceError, addKnowledge, applySettings, assignNumber, connected, createAgent, dropAgent, numbers } from './elevenlabs.js';
import { planOf, statusOf, suspended, termsOf } from './plan.js';
import { KINDS, readSettings, type VoiceKind } from './prompt.js';
import { addUp, recentUsage } from './usage.js';

export const voiceSettings = new Hono<AuthEnv>();
type Agent = VoiceAgent & { id: string };

async function agentsOf(brandId: string): Promise<Agent[]> {
  const q = await db.collection('voiceAgents').where('brandId', '==', brandId).get();
  return q.docs.sort((a, b) => a.createTime.toMillis() - b.createTime.toMillis()).map((d) => ({ id: d.id, ...(d.data() as VoiceAgent) }));
}
/** The agent only if it is this brand's. */
async function agentOf(brandId: string, id: string): Promise<Agent | null> {
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) return null;
  const d = await db.doc(`voiceAgents/${id}`).get();
  return d.get('brandId') === brandId ? { id: d.id, ...(d.data() as VoiceAgent) } : null;
}
const kindOf = (a: VoiceAgent): VoiceKind => a.kind ?? 'reservas';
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

/** All the brand's agents with this month's calls, the shared minutes and the plan. Suspended: the plan alone, to pay it. */
voiceSettings.get('/brands/:brandId/voice', async (c) => {
  const brandId = c.req.param('brandId');
  const who = await brandAccess(c.get('user').uid, brandId);
  if (!who.member || !who.sections.includes('apps')) return c.json({ error: 'forbidden' }, 403);
  const [agents, p] = await Promise.all([agentsOf(brandId), planOf(brandId)]);
  const status = statusOf(p), terms = termsOf(p);
  const plan = { status, ...terms, canPay: who.admin || who.sections.includes('billing') };
  const base = { plan, canEdit: who.admin, ...(who.admin ? { connected: connected() } : {}) };
  if (status === 'suspended' && !who.admin) return c.json({ ...base, agents: [], usage: [] });
  const usage = agents.length ? await recentUsage(brandId, terms.included) : { current: [], months: [] };
  return c.json({
    ...base,
    agents: agents.map((a) => {
      const u = addUp(usage.current.filter((x) => x.agentId === a.id), 0);
      return { id: a.id, kind: kindOf(a), name: a.settings?.name ?? null, purpose: a.settings?.purpose ?? '', active: a.active !== false, phone: a.phone?.number ?? null, calls: u.calls, minutes: u.minutes,
        ...(who.admin ? { settings: a.settings ?? null, forwardUrl: a.forwardUrl ?? '', locked: a.id === TEMPLATE() } : {}) };
    }),
    usage: who.admin ? usage.months : usage.months.map(({ credits: _c, ...u }) => u),
  });
});

async function save(c: Context<AuthEnv>, now: Agent | null) {
  const brandId = c.req.param('brandId')!;
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>);
  const kind: VoiceKind = now ? kindOf(now) : KINDS.includes(b.kind as VoiceKind) ? (b.kind as VoiceKind) : 'reservas';
  const { settings, missing } = readSettings(b, kind);
  if (missing.length) return c.json({ error: 'missing', missing }, 400);
  const forwardUrl = kind === 'general' ? '' : httpsUrl(b.forwardUrl), knowledgeUrl = httpsUrl(b.knowledgeUrl);
  if (forwardUrl === null || knowledgeUrl === null) return c.json({ error: 'bad_url' }, 400);
  const brand = await db.doc(`brands/${brandId}`).get();
  if (!brand.exists) return c.json({ error: 'not_found' }, 404);
  if (!now && (await suspended(brandId))) return c.json({ error: 'suspended' }, 409);
  if (now?.phone && kind === 'reservas' && !forwardUrl) return c.json({ error: 'no_destination' }, 409);
  let id = now?.id;
  try {
    const title = `${settings.business} · ${settings.name}`;
    const knowledge = knowledgeUrl ? await addKnowledge(knowledgeUrl, `${settings.business} · web`) : now ? undefined : [];
    if (id) await applySettings(id, settings, { title, knowledge, kind });
    else {
      id = await createAgent(title);
      // The copy still says it is the first restaurant: if it cannot be changed, it does not stay.
      try { await applySettings(id, settings, { title, knowledge, kind, ...(kind === 'general' ? { tools: [] } : {}) }); } catch (e) { await dropAgent(id).catch(() => undefined); throw e; }
    }
  } catch (e) { return failed(c, e); }
  await db.doc(`voiceAgents/${id}`).set({ brandId, provider: 'elevenlabs', kind, settings, forwardUrl, ...(now ? {} : { active: true, phone: null }), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  if (!now) await brand.ref.set({ voiceAgent: { agentId: brand.get('voiceAgent.agentId') ?? id, active: true } }, { merge: true });
  forgetAgent(id);
  await audit(now ? 'voice_agent_changed' : 'voice_agent_created', brandId, c.get('user').uid, { agentId: id });
  return c.json({ ok: true, id });
}

voiceSettings.post('/brands/:brandId/voice', async (c) => ((await isAdmin(c)) ? save(c, null) : c.json({ error: 'forbidden' }, 403)));
voiceSettings.put('/brands/:brandId/voice/:agentId', async (c) => {
  if (!(await isAdmin(c))) return c.json({ error: 'forbidden' }, 403);
  const a = await agentOf(c.req.param('brandId'), c.req.param('agentId'));
  return a ? save(c, a) : c.json({ error: 'not_found' }, 404);
});

/** Deletes the agent in ElevenLabs and frees its number. Its calls stay. The one new agents are copied from cannot go. */
voiceSettings.delete('/brands/:brandId/voice/:agentId', async (c) => {
  const { brandId, agentId } = c.req.param();
  if (!(await isAdmin(c))) return c.json({ error: 'forbidden' }, 403);
  const a = await agentOf(brandId, agentId);
  if (!a) return c.json({ error: 'not_found' }, 404);
  if (a.id === TEMPLATE()) return c.json({ error: 'template' }, 409);
  try {
    if (a.phone?.id && (await numbers()).find((n) => n.id === a.phone!.id)?.agentId === a.id) await assignNumber(a.phone.id, null);
    await dropAgent(a.id);
  } catch (e) { if (!(e instanceof VoiceError && e.status === 404)) return failed(c, e); }
  await db.doc(`voiceAgents/${a.id}`).delete();
  forgetAgent(a.id);
  const left = (await agentsOf(brandId))[0];
  await db.doc(`brands/${brandId}`).update({ voiceAgent: left ? { agentId: left.id, active: left.active !== false } : FieldValue.delete() });
  await audit('voice_agent_deleted', brandId, c.get('user').uid, { agentId: a.id });
  return c.json({ ok: true });
});

/** The numbers in the account: free ones and this agent's. The rest are listed as taken, without saying whose. */
voiceSettings.get('/brands/:brandId/voice/:agentId/numbers', async (c) => {
  if (!(await isAdmin(c))) return c.json({ error: 'forbidden' }, 403);
  const id = c.req.param('agentId');
  try {
    return c.json({ numbers: (await numbers()).map((n) => ({ id: n.id, number: n.number, mine: n.agentId === id, taken: !!n.agentId && n.agentId !== id })) });
  } catch (e) { return failed(c, e); }
});

voiceSettings.put('/brands/:brandId/voice/:agentId/number', async (c) => {
  const { brandId, agentId } = c.req.param();
  if (!(await isAdmin(c))) return c.json({ error: 'forbidden' }, 403);
  const { numberId } = await c.req.json<{ numberId?: string }>().catch(() => ({ numberId: undefined }));
  const a = await agentOf(brandId, agentId);
  if (!a) return c.json({ error: 'not_found' }, 404);
  if (await suspended(brandId)) return c.json({ error: 'suspended' }, 409);
  // Without a destination the guest would hear «received» and nobody at the restaurant would know.
  if (kindOf(a) === 'reservas' && !a.forwardUrl) return c.json({ error: 'no_destination' }, 409);
  try {
    const list = await numbers();
    const n = list.find((x) => x.id === numberId);
    if (!n) return c.json({ error: 'not_found' }, 404);
    if (n.agentId && n.agentId !== a.id) return c.json({ error: 'taken' }, 409);
    // The new one first, then the old one is let go: it never stays without a number half way.
    if (!n.agentId) await assignNumber(n.id, a.id);
    if (a.phone?.id && a.phone.id !== n.id && list.find((x) => x.id === a.phone!.id)?.agentId === a.id) await assignNumber(a.phone.id, null);
    await db.doc(`voiceAgents/${a.id}`).set({ phone: { id: n.id, number: n.number }, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    forgetAgent(a.id);
    await audit('voice_number', brandId, c.get('user').uid, { last4: n.number.slice(-4) });
    return c.json({ ok: true, phone: n.number });
  } catch (e) { return failed(c, e); }
});
