import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

export type SavedCard = { id: string; brand: string; last4: string; expMonth: number; expYear: number; name: string | null; isDefault: boolean };
type List = { publishableKey: string | null; cards: SavedCard[] };

const p = (b: string) => `/v1/brands/${encodeURIComponent(b)}/cards`;
export const cardsApi = {
  list: (b: string) => api<List>(p(b)),
  setup: (b: string) => api<{ clientSecret?: string; url?: string }>(`${p(b)}/setup`, { method: 'POST', body: '{}' }),
  added: (b: string) => api(`${p(b)}/added`, { method: 'POST', body: '{}' }),
  makeDefault: (b: string, id: string) => api(`${p(b)}/${id}/default`, { method: 'POST', body: '{}' }),
  remove: (b: string, id: string) => api(`${p(b)}/${id}`, { method: 'DELETE' }),
};

/** The brand's saved cards (only brand, last 4 and expiry ever reach the app). */
export function useCards(brandId?: string) {
  const [data, setData] = useState<List | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const reload = useCallback(() => {
    if (!brandId) return;
    setFailed(false);
    cardsApi.list(brandId).then(setData).catch(() => { setFailed(true); setData({ publishableKey: null, cards: [] }); });
  }, [brandId]);
  useEffect(() => { setData(undefined); reload(); }, [reload]);
  return { data, failed, reload };
}
