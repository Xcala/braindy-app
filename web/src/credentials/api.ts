import { api } from '../lib/api';
import type { PublicBrand } from '../share/api';

const API_URL = import.meta.env.VITE_API_URL ?? '';

export type CredLink = { token: string; count: number; expiresAt: number };
export type CredItem = { platform: string; link: string; username: string; password: string; signIn: 'password' | 'google' | 'facebook' | 'microsoft'; notes: string; group: string };

/** The «pedir claves» link of a brand: NickMark and the brand's owners. */
export const credLinkApi = {
  get: (brandId: string) => api<CredLink | null>(`/v1/brands/${encodeURIComponent(brandId)}/credential-link`),
  create: (brandId: string) => api<CredLink>(`/v1/brands/${encodeURIComponent(brandId)}/credential-link`, { method: 'POST', body: '{}' }),
  off: (brandId: string, token: string) => api(`/v1/brands/${encodeURIComponent(brandId)}/credential-link/${token}`, { method: 'DELETE' }),
};
export const credUrl = (token: string) => `${location.origin}/k/${token}`;

export async function publicCall<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(`${API_URL}/public${path}`, { ...init, headers: { 'Content-Type': 'application/json' } });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(String(r.status)), { status: r.status, body });
  return body as T;
}

const call = publicCall;
/** No login: what the client sees and sends. Write-only: nothing sent ever comes back. */
export const publicCredApi = {
  get: (token: string) => call<{ brand: PublicBrand }>(`/k/${encodeURIComponent(token)}`),
  send: (token: string, sender: string, items: CredItem[]) =>
    call<{ ok: true; saved: number }>(`/k/${encodeURIComponent(token)}/items`, { method: 'POST', body: JSON.stringify({ sender, items }) }),
};
