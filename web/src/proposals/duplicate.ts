import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Proposal } from './types';

/** A new draft with the same content, offer, cases and blocks; no sends, tracking, signature or client. */
export async function duplicateProposal(p: Proposal) {
  const { id: _id, status: _s, acceptance: _a, convertedBrandId: _c, lastActivity: _l, createdAt: _t, lostReason: _r, ...rest } = p;
  const copy = JSON.parse(JSON.stringify(rest)) as Record<string, unknown>;
  // Its own link and preview: a copy that kept them would take over the original's.
  for (const k of ['sentAt', 'wonAt', 'lostAt', 'notes', 'linkSlug', 'previewToken']) delete copy[k];
  const ref = await addDoc(collection(db, 'proposals'), {
    ...copy, title: `${p.title} (copia)`, status: 'draft', createdAt: serverTimestamp(), lastActivity: { type: 'created', at: serverTimestamp() },
  });
  return ref.id;
}
