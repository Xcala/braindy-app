import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Brand } from '../brands/BrandProvider';
import type { Proposal } from './types';

/** Ties the proposal to a brand of the app. The company the client reads is only filled when it is empty. */
export const linkBrand = (p: Proposal, b: Brand | null) => updateDoc(doc(db, 'proposals', p.id), {
  brandId: b?.id ?? null,
  ...(b && !p.prospect?.company?.trim() ? { 'prospect.company': b.name } : {}),
});
