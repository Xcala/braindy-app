import type { ComponentType } from 'react';
import type { createBrowserRouter } from 'react-router';

type Router = ReturnType<typeof createBrowserRouter>;
// One mark per page: the shell loading well must not clear the mark of the page inside it, or it would reload forever.
const retryKey = (name: string) => `braindy.pageRetry.${name}`;
let router: Router | null = null;

/** The router, so a page that fails to load can be opened again at the address the person was going to. */
export const watchTarget = (r: Router) => { router = r; };

/**
 * A route whose page is fetched when it is opened. After a deploy, an open tab may ask for a file that no longer exists:
 * the app then loads again, once, at the address the person was going to. Offline, or if it fails twice, the error screen shows.
 */
export function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => {
    try {
      const Component = (await load())[name];
      try { sessionStorage.removeItem(retryKey(name)); } catch { /* storage unavailable */ }
      return { Component };
    } catch (err) {
      if (!navigator.onLine || !firstFailure(name)) throw err;
      const to = router?.state.navigation.location ?? window.location;
      const url = to.pathname + to.search + to.hash;
      if (url === window.location.pathname + window.location.search + window.location.hash) window.location.reload();
      else window.location.assign(url);
      return new Promise<never>(() => undefined); // the page is leaving
    }
  };
}

/** True once per 5 minutes and page: a second failure after the reload is a real problem, not an old tab. */
function firstFailure(name: string) {
  try {
    const last = Number(sessionStorage.getItem(retryKey(name)) ?? 0);
    if (Date.now() - last < 300_000) return false;
    sessionStorage.setItem(retryKey(name), String(Date.now()));
    return true;
  } catch { return false; }
}
