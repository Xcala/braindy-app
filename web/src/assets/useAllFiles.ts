import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { FileItem } from './fileKinds';

/** One-tap filters of «Todo» and the «Lo esencial» shortcuts (server/src/allFiles.ts MATCH). */
export type Only = '' | 'image' | 'video' | 'logo' | 'doc' | 'approved' | 'team' | 'manual' | 'fonts' | 'product';
/** One row: what you look for most (logo, brand book, fonts, product photos) sits right after the file types. */
export const CHIPS: Only[] = ['', 'image', 'video', 'doc', 'logo', 'manual', 'fonts', 'product', 'approved', 'team'];

type Res = { total: number; files: FileItem[]; folders: Array<{ path: string; files: number }>; essentials: Record<string, number> };
const PAGE = 60;

/** Every file of the brand, newest first, filtered by `only` and a top folder; `more()` shows the next 60. */
export function useAllFiles(brandId: string, only: Only, folder: string, version: number) {
  const [res, setRes] = useState<Res | null>(null);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState(false);
  useEffect(() => { setPages(1); setRes(null); }, [brandId, only, folder]);
  useEffect(() => {
    let live = true;
    setError(false);
    const q = new URLSearchParams({ only, folder, limit: String(PAGE * pages) });
    api<Res>(`/v1/brands/${encodeURIComponent(brandId)}/files/all?${q}`)
      .then((r) => live && setRes(r)).catch(() => live && setError(true));
    return () => { live = false; };
  }, [brandId, only, folder, pages, version]);
  return { res, error, more: () => setPages((p) => p + 1) };
}
