import type { Dropped } from './dropFiles';
import { useState } from 'react';
import { upload } from './fileApi';

/** Uploads a batch of files with one shared progress bar. `folder` is where they land (NickMark only; else Uploads). */
/** The sub-folder a file had inside an uploaded folder («Fotos/Diciembre/a.jpg» → «Fotos/Diciembre»); empty for single files. */
export const relDir = (f: File) => (f.webkitRelativePath || '').split('/').slice(0, -1).join('/');

/** Where a batch is (12-17, Nicolas: «dice solo 100, no muestra el progreso real»): file i of n and the bytes sent of all of them. */
export type UploadStep = { i: number; n: number; sent: number; total: number };

export function useUploader(brandId: string) {
  const [progress, setProgress] = useState<number | null>(null);
  const [step, setStep] = useState<UploadStep | null>(null);
  const [state, setState] = useState<'idle' | 'done' | 'error'>('idle');
  const [count, setCount] = useState(0);
  async function run(list: FileList | Array<File | Dropped> | null, folder?: string) {
    const files: Dropped[] = list ? [...list].map((x) => (x instanceof File ? { file: x, dir: relDir(x) } : x)) : [];
    if (!files.length) return false;
    setState('idle');
    // Progress by bytes, so one big video does not jump from 0 to 100 while ten small photos crawl.
    const total = files.reduce((s, f) => s + f.file.size, 0) || 1;
    let before = 0;
    setProgress(0); setStep({ i: 0, n: files.length, sent: 0, total });
    try {
      for (const [i, f] of files.entries()) {
        await upload(brandId, f.file, (p) => {
          const sent = before + p * f.file.size;
          setProgress(Math.min(0.99, sent / total)); setStep({ i, n: files.length, sent, total });
        }, folder, f.dir || undefined);
        before += f.file.size;
      }
      setCount(files.length);
      setState('done');
      return true;
    } catch {
      setState('error');
      return false;
    } finally {
      setProgress(null); setStep(null);
    }
  }
  return { progress, step, state, count, run };
}
