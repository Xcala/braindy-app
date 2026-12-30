import { api } from '../../lib/api';

/** Uploads one image of a case: signed upload, then the server makes it a permanent link and adds it to the case. */
export async function uploadCaseImage(caseId: string, file: File, onProgress: (p: number) => void) {
  const start = await api<{ path: string; url: string; contentType: string }>(`/v1/admin/cases/${caseId}/uploads`, {
    method: 'POST', body: JSON.stringify({ fileName: file.name, contentType: file.type || 'image/jpeg', size: file.size }),
  });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', start.url);
    xhr.setRequestHeader('Content-Type', start.contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload ${xhr.status}`)));
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.send(file);
  });
  return api<{ url: string }>(`/v1/admin/cases/${caseId}/uploads/complete`, { method: 'POST', body: JSON.stringify({ path: start.path, alt: file.name.replace(/\.[^.]+$/, '') }) });
}
