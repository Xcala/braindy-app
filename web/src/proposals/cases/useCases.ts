import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { SuccessCase } from './types';

/** Every success case, newest first (admin only). */
export function useCases() {
  const [list, setList] = useState<SuccessCase[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => onSnapshot(query(collection(db, 'cases'), orderBy('createdAt', 'desc')), (s) => {
    setList(s.docs.map((d) => ({ id: d.id, ...d.data() }) as SuccessCase));
    setLoading(false);
  }, () => setLoading(false)), []);
  return { list, loading };
}

export function useCase(id: string) {
  const [c, setC] = useState<SuccessCase | null | undefined>(undefined);
  useEffect(() => onSnapshot(doc(db, 'cases', id), (s) => setC(s.exists() ? ({ id: s.id, ...s.data() } as SuccessCase) : null), () => setC(null)), [id]);
  return c;
}
