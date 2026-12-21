import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { collection, documentId, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useProposal } from '../../proposals/useProposals';
import { ProposalDeck, type Full } from '../../proposals/public/ProposalDeck';
import type { PublicCase } from '../../proposals/public/BlockSections';
import type { SuccessCase } from '../../proposals/cases/types';

/** The presentation exactly as the client will see it, live while Nicolas edits (shown inside the editor).
 *  Only cases that are ready and allowed to show appear, like on the public link. Nothing is sent or tracked. */
export function ProposalPreview() {
  const { id = '' } = useParams();
  const p = useProposal(id);
  const cases = usePublicCases(p?.caseIds ?? []);
  if (!p) return <div className="flex min-h-full items-center justify-center" aria-busy="true"><img src="/brand/braindy-logo.svg" alt="Braindy" className="h-8 opacity-60" /></div>;
  const data = { ...p, files: [], clientLogos: [], sessionId: '', cases } as unknown as Full;
  return <ProposalDeck data={data} preview />;
}

function usePublicCases(ids: string[]): PublicCase[] {
  const [all, setAll] = useState<SuccessCase[]>([]);
  const key = ids.slice(0, 12).join(',');
  useEffect(() => {
    const list = key ? key.split(',') : [];
    if (!list.length) { setAll([]); return; }
    return onSnapshot(query(collection(db, 'cases'), where(documentId(), 'in', list)),
      (s) => setAll(s.docs.map((d) => ({ id: d.id, ...d.data() }) as SuccessCase)), () => setAll([]));
  }, [key]);
  return ids.map((id) => all.find((c) => c.id === id)).filter((c): c is SuccessCase => !!c && c.canShow && c.status === 'ready')
    .map((c) => ({ id: c.id, name: c.name, sector: c.sector, year: c.year, title: c.title, titleEn: c.titleEn, summary: c.summary, summaryEn: c.summaryEn,
      metrics: c.metrics ?? [], images: (c.images ?? []).map((i) => ({ url: i.url, alt: i.alt ?? '' })), logoUrl: c.logoUrl ?? null })) as PublicCase[];
}
