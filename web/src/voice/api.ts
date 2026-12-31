import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

export interface VoiceSettings { name: string; business: string; greetingEn: string; greetingEs: string; context: string; website: string; publicPhone: string }
export interface VoiceUsage { month: string; calls: number; minutes: number; included: number; extra: number; /** NickMark only: what ElevenLabs spent. */ credits?: number }
export interface VoiceInfo {
  agent: { settings: VoiceSettings | null; active: boolean; phone: string | null; forwardUrl?: string } | null;
  usage: VoiceUsage[]; canEdit: boolean; connected?: boolean;
}
export interface Call {
  id: string; startedAt: number | null; durationSec?: number | null; from?: string | null; channel?: string; title?: string | null; summary?: string | null;
  successful?: string | null; source?: string; transcript?: Array<{ role: string; text: string; at: number | null }>;
}
export interface VoiceNumber { id: string; number: string; mine: boolean; taken: boolean }

const base = (brandId: string) => `/v1/brands/${brandId}`;
export const saveVoice = (brandId: string, body: object) => api(`${base(brandId)}/voice`, { method: 'PUT', body: JSON.stringify(body) });
export const voiceNumbers = (brandId: string) => api<{ numbers: VoiceNumber[] }>(`${base(brandId)}/voice/numbers`);
export const setNumber = (brandId: string, numberId: string) => api(`${base(brandId)}/voice/number`, { method: 'PUT', body: JSON.stringify({ numberId }) });
export const getCall = (brandId: string, id: string) => api<Call>(`${base(brandId)}/calls/${encodeURIComponent(id)}`);
export const listCalls = (brandId: string) => api<{ calls: Call[] }>(`${base(brandId)}/calls?limit=200`);
/** The server's reason («not_connected», «taken»…), or ''. */
export const reason = (e: unknown) => String((e as { body?: { error?: string } })?.body?.error ?? '');

/** The brand's voice agent. `info` is null while loading or when it could not be read (`failed`). */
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
  // Never one brand's agent under another's name while the new one loads.
  const mine = state.brandId === brandId;
  return { info: mine ? state.info : null, failed: mine && state.failed, loading: !mine, reload };
}

/** +16692740638 → (669) 274-0638; anything else as it came. */
export const phoneLabel = (p?: string | null) => {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(p ?? '');
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : p ?? '';
};
export const lengthLabel = (sec?: number | null) => (sec == null ? '' : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`);
