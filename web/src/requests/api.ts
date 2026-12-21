import { api, apiResponse } from '../lib/api';
import { track } from '../consent/track';
import type { Notice } from '../review/api';

export const createRequest = (brandId: string, body: Record<string, unknown>) =>
  api<{ requestId: string }>(`/v1/brands/${brandId}/requests`, { method: 'POST', body: JSON.stringify(body) })
    .then((r) => { track('request_created', { category: String(body.category ?? '') }); return r; });

/** Gives the request the title the person chooses (instead of the automatic one). */
export const renameRequest = (brandId: string, requestId: string, title: string) =>
  api<{ ok: boolean; title: string }>(`/v1/brands/${brandId}/requests/${requestId}`, { method: 'PATCH', body: JSON.stringify({ title }) });

export const decide = (brandId: string, requestId: string, versionId: string, state: 'approved' | 'changes_requested', note = '') =>
  api(`/v1/brands/${brandId}/requests/${requestId}/versions/${versionId}/decision`, { method: 'POST', body: JSON.stringify({ state, note }) });

/** Already done outside the app (approved by voice, finished together): leaves the pending lists; undo puts it back. */
export const markDone = (brandId: string, requestId: string, undo = false) =>
  api(`/v1/brands/${brandId}/requests/${requestId}/done`, { method: 'POST', body: JSON.stringify({ undo }) });

export const approveBatch = (brandId: string, items: Array<{ requestId: string; versionId: string }>) =>
  api<{ approved: number; total: number }>(`/v1/brands/${brandId}/approvals/batch`, { method: 'POST', body: JSON.stringify({ items }) });

export const versionFileUrl = (brandId: string, requestId: string, versionId: string, index: number, download = false) =>
  api<{ url: string }>(`/v1/brands/${brandId}/requests/${requestId}/versions/${versionId}/files/${index}${download ? '?download=1' : ''}`).then((r) => r.url);

/** The text of a short text file of a version (post copy, hashtags), read by the server. */
export const versionFileText = (brandId: string, requestId: string, versionId: string, index: number) =>
  api<{ text: string }>(`/v1/brands/${brandId}/requests/${requestId}/versions/${versionId}/files/${index}?text=1`).then((r) => r.text);

/** Every file of a version in one .zip, built on the server and saved by the browser. */
export async function downloadVersionZip(brandId: string, requestId: string, versionId: string, name: string) {
  const res = await apiResponse(`/v1/brands/${brandId}/requests/${requestId}/versions/${versionId}/zip`);
  if (!res.ok) throw Object.assign(new Error(`API ${res.status}`), { status: res.status });
  const href = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href, download: `${name}.zip` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

// ---------- admin ----------
export const savePlan = (brandId: string, requestId: string, plan: { scope: string[]; firstDelivery: string; note: string; approve: boolean }) =>
  api(`/v1/admin/brands/${brandId}/requests/${requestId}/plan`, { method: 'POST', body: JSON.stringify(plan) });

export async function uploadVersion(brandId: string, requestId: string, files: File[], meta: { notes: string; reason: string; brain: string }, onProgress: (p: number) => void) {
  const start = await api<{ versionId: string; uploads: Array<{ url: string; contentType: string }> }>(
    `/v1/admin/brands/${brandId}/requests/${requestId}/versions`,
    { method: 'POST', body: JSON.stringify({ ...meta, files: files.map((f) => ({ name: f.name, contentType: f.type || 'application/octet-stream', size: f.size })) }) },
  );
  for (const [i, f] of files.entries()) {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', start.uploads[i].url);
      xhr.setRequestHeader('Content-Type', start.uploads[i].contentType);
      xhr.upload.onprogress = (e) => e.lengthComputable && onProgress((i + e.loaded / e.total) / files.length);
      xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload ${xhr.status}`)));
      xhr.onerror = () => reject(new Error('Upload failed'));
      xhr.send(f);
    });
  }
  const r = await api<{ notice?: Notice }>(`/v1/admin/brands/${brandId}/requests/${requestId}/versions/${start.versionId}/publish`, { method: 'POST', body: '{}' });
  return r.notice ?? null;
}

export const markPublished = (brandId: string, requestId: string) =>
  api(`/v1/admin/brands/${brandId}/requests/${requestId}/published`, { method: 'POST', body: '{}' });
