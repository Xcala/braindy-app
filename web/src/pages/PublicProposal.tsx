import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { publicApi } from '../proposals/api';
import { PUBLIC_COPY } from '../proposals/public/copy';
import { usePublicTracking } from '../proposals/public/usePublicTracking';
import { ProposalDeck, type Full } from '../proposals/public/ProposalDeck';

/** The page a prospect opens from a tracked link. No login; every open and reading time is recorded. */
export function PublicProposal() {
  const { token = '' } = useParams();
  const [data, setData] = useState<Full | null>(null);
  const [failed, setFailed] = useState(false);

  // One load per token: each load counts as an open, so never fetch twice (React dev re-runs effects).
  const loaded = useRef<string | null>(null);
  useEffect(() => {
    if (loaded.current === token) return;
    loaded.current = token;
    publicApi.load(token).then(setData).catch(() => setFailed(true));
  }, [token]);
  usePublicTracking(token, data?.sessionId);

  if (failed) return <div className="flex min-h-full items-center justify-center p-6"><p className="t-lg t-mute">{PUBLIC_COPY[navigator.language.startsWith('es') ? 'es' : 'en'].notFound}</p></div>;
  if (!data) return <div className="flex min-h-full items-center justify-center" aria-busy="true"><img src="/brand/braindy-logo.svg" alt="Braindy" className="h-8 opacity-60" /></div>;
  return <ProposalDeck data={data} token={token} />;
}
