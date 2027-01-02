import { api } from '../lib/api';
import { publicCall as call } from '../credentials/api';

export type Site = { url: string; domain: string; reachable: boolean; platform: string; registrar: string };
export type Progress = { site: boolean; brand: boolean; keys: boolean };
const k = (token: string, rest: string) => `/k/${encodeURIComponent(token)}/${rest}`;
const post = (body: unknown = {}): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

/** The client's side of the single link. Write-only: nothing the brand has ever comes back. */
export const intakeApi = {
  progress: (token: string) => call<Progress>(k(token, 'progress')),
  site: (token: string, url: string) => call<{ site: Site }>(k(token, 'site'), post({ url })),
  noSite: (token: string) => call(k(token, 'site'), post({ none: true })),
  invited: (token: string, what: 'site' | 'domain', sender: string) => call(k(token, 'invited'), post({ what, sender })),
  /** Asks for the draft without making the client wait for it. */
  draft: (token: string) => { call(k(token, 'draft'), { ...post(), keepalive: true }).catch(() => undefined); },
  async upload(token: string, f: File, kind: 'logo' | 'manual', sender: string, onProgress: (p: number) => void) {
    const s = await call<{ assetId: string; url: string; contentType: string }>(k(token, 'files'), post({ fileName: f.name, contentType: f.type || 'application/octet-stream', size: f.size, kind, sender }));
    await new Promise<void>((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('PUT', s.url); x.setRequestHeader('Content-Type', s.contentType);
      x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
      x.onload = () => (x.status < 300 ? resolve() : reject(new Error(String(x.status)))); x.onerror = () => reject(new Error('upload'));
      x.send(f);
    });
    await call(k(token, `files/${s.assetId}/complete`), post());
  },
};

export type BrandDraft = {
  logos: { primary?: string; icon?: string }; colors: string[]; typography: Array<{ fontFamily: string; role: string; type: string }>; sources: string[];
  voice: { essence?: { title?: string; description?: string }; howItSounds?: { is?: string[]; isNot?: string[] }; tonePrinciples?: Array<{ title?: string }> } | null;
};
export type DraftHas = { logos: boolean; colors: boolean; typography: boolean; voice: boolean };
export type Mine = { kind: 'setup' | 'billing' | 'billingFix' | 'identity' | 'inviteSite' | 'inviteDomain' | 'late' | 'silence'; title?: string; requestId?: string };
export type Project = {
  brandId: string; mine: Mine[]; owed: Array<{ kind: 'info' | 'approve'; title: string; deadline: string; late: number; requestId?: string }>; started: boolean;
  done: number; total: number; next: { title: string; dueDate: string; requestId: string } | null; delayDays: number; remindersOff: boolean;
};
const a = (b: string) => `/v1/admin/brands/${encodeURIComponent(b)}`;
export const projectsApi = {
  list: () => api<{ projects: Project[] }>('/v1/admin/projects'),
  setup: (b: string) => api(`${a(b)}/project/setup`, post()),
  accepted: (b: string, what: 'site' | 'domain') => api(`${a(b)}/project/accepted`, post({ what })),
  billingSeen: (b: string) => api(`${a(b)}/project/billing-seen`, post()),
  reminders: (b: string, on: boolean) => api(`${a(b)}/project/reminders`, post({ on })),
};
export const draftApi = {
  get: (b: string) => api<{ draft: BrandDraft | null; has?: DraftHas }>(`${a(b)}/identity-draft/current`),
  build: (b: string, url?: string) => api<{ ok: boolean }>(`${a(b)}/identity-draft/build`, post({ url })),
  approve: (b: string, keep: { logos: boolean; colors: string[]; typography: string[]; voice: boolean }) => api<{ done: string[] }>(`${a(b)}/identity-draft/approve`, post(keep)),
  dismiss: (b: string) => api(`${a(b)}/identity-draft/dismiss`, post()),
};
