import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

/** `reservas`: phone host of a restaurant. `general`: any other job (onboarding, support); it only talks. */
export type VoiceKind = 'reservas' | 'general';
export interface VoiceSettings { name: string; business: string; purpose: string; greetingEn: string; greetingEs: string; context: string; website: string; publicPhone: string }
export interface VoiceUsage { month: string; calls: number; minutes: number; included: number; extra: number; /** NickMark only: what ElevenLabs spent. */ credits?: number }
export interface VoiceAgent {
  id: string; kind: VoiceKind; name: string | null; purpose: string; active: boolean; phone: string | null; /** This month. */ calls: number; minutes: number;
  /** NickMark only. `locked`: new agents are copied from it, so it cannot be deleted. */
  settings?: VoiceSettings | null; forwardUrl?: string; locked?: boolean;
}
export interface VoicePlan { status: 'none' | 'active' | 'past_due' | 'canceled' | 'suspended'; cur: 'usd' | 'cop'; price: number; included: number; extra: number; canPay: boolean }
export interface VoiceInfo { agents: VoiceAgent[]; plan: VoicePlan; /** The whole brand's, newest month first. */ usage: VoiceUsage[]; canEdit: boolean; connected?: boolean }
export interface Call {
  id: string; startedAt: number | null; durationSec?: number | null; from?: string | null; channel?: string; title?: string | null; summary?: string | null;
  successful?: string | null; source?: string; transcript?: Array<{ role: string; text: string; at: number | null }>;
}
export interface VoiceNumber { id: string; number: string; mine: boolean; taken: boolean }

const base = (brandId: string) => `/v1/brands/${brandId}`;
const one = (brandId: string, agentId: string) => `${base(brandId)}/voice/${encodeURIComponent(agentId)}`;
export const createVoice = (brandId: string, body: object) => api<{ id: string }>(`${base(brandId)}/voice`, { method: 'POST', body: JSON.stringify(body) });
export const saveVoice = (brandId: string, agentId: string, body: object) => api<{ id: string }>(one(brandId, agentId), { method: 'PUT', body: JSON.stringify(body) });
export const deleteVoice = (brandId: string, agentId: string) => api(one(brandId, agentId), { method: 'DELETE' });
export const voiceNumbers = (brandId: string, agentId: string) => api<{ numbers: VoiceNumber[] }>(`${one(brandId, agentId)}/numbers`);
export const setNumber = (brandId: string, agentId: string, numberId: string) => api(`${one(brandId, agentId)}/number`, { method: 'PUT', body: JSON.stringify({ numberId }) });
export const getCall = (brandId: string, id: string) => api<Call>(`${base(brandId)}/calls/${encodeURIComponent(id)}`);
export const listCalls = (brandId: string, agentId: string) => api<{ calls: Call[] }>(`${base(brandId)}/calls?limit=200&agent=${encodeURIComponent(agentId)}`);
/** Stripe's page: start the plan, or fix a failed charge. */
export const payVoice = (brandId: string, lang: string) => api<{ url: string }>(`${base(brandId)}/billing/voice`, { method: 'POST', body: JSON.stringify({ lang }) });
export const switchPlan = (brandId: string, action: 'suspend' | 'resume') => api(`${base(brandId)}/voice-plan/${action}`, { method: 'POST' });
/** ElevenLabs' page to talk to the agent without a phone. */
export const talkUrl = (agentId: string) => `https://elevenlabs.io/app/talk-to?agent_id=${encodeURIComponent(agentId)}`;
/** The server's reason («not_connected», «taken»…), or ''. */
export const reason = (e: unknown) => String((e as { body?: { error?: string } })?.body?.error ?? '');

/** The brand's voice agents. `info` is null while loading or when it could not be read (`failed`). */
export function useVoice(brandId: string | undefined) {
  const [state, setState] = useState<{ brandId?: string; info: VoiceInfo | null; failed: boolean }>({ info: null, failed: false });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!brandId) return;
    let live = true;
    api<VoiceInfo>(`${base(brandId)}/voice`).then((info) => live && setState({ brandId, info, failed: false }), () => live && setState({ brandId, info: null, failed: true }));
    return () => { live = false; };
  }, [brandId, n]);
  const reload = useCallback(() => setN((v) => v + 1), []);
  // Never one brand's agents under another's name while the new ones load.
  const mine = state.brandId === brandId;
  return { info: mine ? state.info : null, failed: mine && state.failed, loading: !mine, reload };
}

/** +16692740638 → (669) 274-0638; anything else as it came. */
export const phoneLabel = (p?: string | null) => {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(p ?? '');
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : p ?? '';
};
export const lengthLabel = (sec?: number | null) => (sec == null ? '' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`);
export const moneyLabel = (n: number, cur: 'usd' | 'cop') => (cur === 'cop' ? `$${n.toLocaleString('es-CO')}` : `US$${Number.isInteger(n) ? n : n.toFixed(2)}`);
