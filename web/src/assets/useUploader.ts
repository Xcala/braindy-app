import type { Dropped } from './dropFiles';
import { useState } from 'react';
import { upload } from './fileApi';

/** Uploads a batch of files with one shared progress bar. `folder` is where they land (NickMark only; else Uploads). */
/** The sub-folder a file had inside an uploaded folder («Fotos/Diciembre/a.jpg» → «Fotos/Diciembre»); empty for single files. */
export const relDir = (f: File) => (f.webkitRelativePath || '').split('/').slice(0, -1).join('/');

export function useUploader(brandId: string) {
  const [progress, setProgress] = useState<number | null>(null);
  const [state, setState] = useState<'idle' | 'done' | 'error'>('idle');
  async function run(list: FileList | Array<File | Dropped> | null, folder?: string) {
    const files: Dropped[] = list ? [...list].map((x) => (x instanceof File ? { file: x, dir: relDir(x) } : x)) : [];
    if (!files.length) return false;
    setState('idle');
    try {
      for (const [i, f] of files.entries()) await upload(brandId, f.file, (p) => setProgress((i + p) / files.length), folder, f.dir || undefined);
      setState('done');
      return true;
    } catch {
      setState('error');
      return false;
    } finally {
      setProgress(null);
    }
  }
  return { progress, state, run };
}
