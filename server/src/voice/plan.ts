// The voice agent plan of a brand: price, minutes and whether it is paid. Fields voice* in brands/{id}/billing/plan.
import { db } from '../firebase.js';

/** Plan set by Nicolas on 2026-12-31: US$35 a month. 40 minutes, because ElevenLabs Creator really gives about 120 for three brands. Same as web AgentPricing. */
export const VOICE_PLAN = { minutes: 40, price: { usd: 35, cop: 139900 }, extra: { usd: 0.5, cop: 2000 } } as const;
export type Cur = keyof typeof VOICE_PLAN.price;

export const planRef = (brandId: string) => db.doc(`brands/${brandId}/billing/plan`);
export const planOf = async (brandId: string) => ((await planRef(brandId).get()).data() ?? {}) as Record<string, any>;
export const suspended = async (brandId: string) => (await planRef(brandId).get()).get('voicePaused') === true;

/** The terms the brand accepted when it started paying; the current ones if it has not. */
export function termsOf(p: Record<string, any>) {
  const cur: Cur = (p.voiceCur ?? p.hostingCur) === 'cop' ? 'cop' : 'usd';
  return { cur, price: Number(p.voicePrice ?? VOICE_PLAN.price[cur]), included: Number(p.voiceIncluded ?? VOICE_PLAN.minutes), extra: Number(p.voiceExtra ?? VOICE_PLAN.extra[cur]) };
}
export type VoiceStatus = 'none' | 'active' | 'past_due' | 'canceled' | 'suspended';
export const statusOf = (p: Record<string, any>): VoiceStatus =>
  p.voicePaused ? 'suspended' : p.voiceFailedAt && p.voiceStatus !== 'canceled' ? 'past_due' : p.voiceStatus ?? 'none';
