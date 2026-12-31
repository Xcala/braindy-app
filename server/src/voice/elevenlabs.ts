// The few ElevenLabs calls Braindy makes to set up a brand's voice agent. The key lives in Secret Manager
// (ELEVENLABS_API_KEY) and never reaches the browser or the logs.
import { buildPrompt, type VoiceKind, type VoiceSettings } from './prompt.js';

const KEY = () => process.env.ELEVENLABS_API_KEY?.trim();
const BASE = process.env.ELEVENLABS_BASE_URL ?? 'https://api.elevenlabs.io';
/** The agent new ones are copied from: voice, tools, languages and call analysis. */
export const TEMPLATE = () => process.env.VOICE_TEMPLATE_AGENT ?? 'agent_2001m7w3sd18ffa9zhcahsp7kje2';

export const connected = () => Boolean(KEY());

export class VoiceError extends Error {
  constructor(public code: string, public status?: number) { super(code); }
}

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  const key = KEY();
  if (!key) throw new VoiceError('not_connected');
  const res = await fetch(`${BASE}${path}`, {
    method, headers: { 'xi-api-key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20_000),
  }).catch(() => { throw new VoiceError('unreachable'); });
  if (!res.ok) {
    console.warn('elevenlabs', method, path.split('?')[0].replace(/[A-Za-z0-9_-]{20,}/g, ':id'), res.status);
    throw new VoiceError(res.status === 401 || res.status === 403 ? 'key_rejected' : 'provider', res.status);
  }
  return res;
}
const json = async <T>(method: string, path: string, body?: unknown) => (await call(method, path, body)).json() as Promise<T>;

type AgentDoc = { conversation_config?: { tts?: { voice_id?: string }; agent?: { prompt?: { prompt?: string; tool_ids?: string[] } } } };
const shape = (a: AgentDoc) => ({ voice: a.conversation_config?.tts?.voice_id ?? '', tools: [...(a.conversation_config?.agent?.prompt?.tool_ids ?? [])].sort().join() });

/** Sends the settings to the live agent, then reads it back: the text must be there and the voice and tools untouched. */
export async function applySettings(agentId: string, s: VoiceSettings, extra: { title?: string; knowledge?: unknown[]; kind?: VoiceKind; /** Replaces its tools (a general agent has none). */ tools?: string[] } = {}) {
  const path = `/v1/convai/agents/${encodeURIComponent(agentId)}`;
  const before = shape(await json<AgentDoc>('GET', path));
  const prompt = buildPrompt(s, extra.kind);
  const tools = extra.tools ? [...extra.tools].sort().join() : before.tools;
  await call('PATCH', path, {
    ...(extra.title ? { name: extra.title } : {}),
    version_description: 'Editado desde Braindy',
    conversation_config: {
      agent: { first_message: s.greetingEn, prompt: { prompt, ...(extra.knowledge ? { knowledge_base: extra.knowledge } : {}), ...(extra.tools ? { tool_ids: extra.tools } : {}) } },
      language_presets: { es: { overrides: { agent: { first_message: s.greetingEs, language: 'es' } } } },
    },
  });
  const live = await json<AgentDoc>('GET', path);
  const after = shape(live);
  if (live.conversation_config?.agent?.prompt?.prompt !== prompt || after.voice !== before.voice || after.tools !== tools) throw new VoiceError('not_applied');
}

export async function createAgent(title: string): Promise<string> {
  return (await json<{ agent_id: string }>('POST', `/v1/convai/agents/${encodeURIComponent(TEMPLATE())}/duplicate`, { name: title })).agent_id;
}

export const dropAgent = (agentId: string) => call('DELETE', `/v1/convai/agents/${encodeURIComponent(agentId)}`);

/** A page the agent can search (the site's llms-full.txt, a menu page). */
export async function addKnowledge(url: string, name: string) {
  const d = await json<{ id: string; name?: string }>('POST', '/v1/convai/knowledge-base/url', { url, name });
  return [{ type: 'url', id: d.id, name: d.name ?? name, usage_mode: 'auto' }];
}

export type VoiceNumber = { id: string; number: string; label: string; agentId: string | null };
export async function numbers(): Promise<VoiceNumber[]> {
  const list = await json<Array<{ phone_number_id: string; phone_number: string; label?: string; assigned_agent?: { agent_id?: string } | null }>>('GET', '/v1/convai/phone-numbers');
  return list.map((n) => ({ id: n.phone_number_id, number: n.phone_number, label: n.label ?? '', agentId: n.assigned_agent?.agent_id ?? null }));
}
/** Assigns the number (null = nobody answers it) and checks that it took. */
export async function assignNumber(id: string, agentId: string | null) {
  await call('PATCH', `/v1/convai/phone-numbers/${encodeURIComponent(id)}`, { agent_id: agentId });
  if ((await numbers()).find((n) => n.id === id)?.agentId !== agentId) throw new VoiceError('not_applied');
}
/** Whether anyone can talk to it on the web without a phone. */
export const setPublic = (agentId: string, open: boolean) =>
  call('PATCH', `/v1/convai/agents/${encodeURIComponent(agentId)}`, { platform_settings: { auth: { enable_auth: !open } } });

export const recording = (conversationId: string) => call('GET', `/v1/convai/conversations/${encodeURIComponent(conversationId)}/audio`);
