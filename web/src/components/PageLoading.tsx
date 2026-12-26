import { useEffect, useState } from 'react';
import { useNavigation } from 'react-router';
import './pageLoading.css';

/** The first screen while its code arrives: the same quiet logo shown while the session is checked. */
export function PageLoading() {
  return (
    <div className="flex min-h-full items-center justify-center" aria-busy="true">
      <img src="/brand/braindy-logo.svg" alt="Braindy" className="h-8 w-auto opacity-60" />
    </div>
  );
}

/** A thin line at the top when a page takes a moment to arrive, so a tap on a slow phone never feels ignored. */
export function PageProgress() {
  const busy = useNavigation().state !== 'idle';
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!busy) { setShow(false); return; }
    const id = setTimeout(() => setShow(true), 180);
    return () => clearTimeout(id);
  }, [busy]);
  return show ? <div className="page-progress" aria-hidden="true" /> : null;
}
