// Guides at the right moment (Plan UX «Guías en el momento justo», 2026-12-01, Nicolas: «A, sí»).
// Nothing pops up on arrival; each guide waits for its moment, and a closed one is never lost: it lives in «?» Guía.

/** A guide was closed before its end: Guía says where to find it again. */
export const GUIDE_CLOSED = 'braindy:guide-closed';
export const guideClosed = () => window.dispatchEvent(new Event(GUIDE_CLOSED));

/** Opens the chat and replays its 3 steps. */
export const CHAT_TOUR = 'braindy:chat-tour';

const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

/** Novedades: the newest date; a dot shows on «?» until the person opens it. */
export const NEWS_LATEST = '2026-12-01';
const NEWS_SEEN = 'bd-news-seen';
export const newsUnseen = () => (get(NEWS_SEEN) ?? '') < NEWS_LATEST;
export const markNewsSeen = () => set(NEWS_SEEN, NEWS_LATEST);

/** Home's offer card («Show you Braindy in 1 minute?»): «Not now» hides it; the tour stays in Guía. */
const OFFER_LATER = 'bd-home-offer-later';
export const offerHidden = () => get(OFFER_LATER) === '1';
export const hideOffer = () => set(OFFER_LATER, '1');

/** The alerts invitation waits for the person's first approval or request: then it has a reason to ask. */
const ALERTS_READY = 'bd-alerts-ready';
export const ALERTS_READY_EVENT = 'braindy:alerts-ready';
export const alertsReady = () => get(ALERTS_READY) === '1';
const MOMENTS = [/\/requests$/, /\/versions\/[^/]+\/decision$/, /\/approvals\/batch$/];
/** Called after a successful API call: an approval or a new request opens the moment for alerts. */
export function noteMoment(path: string, method: string) {
  if (method.toUpperCase() !== 'POST' || alertsReady()) return;
  const p = path.split('?')[0]!;
  if (!MOMENTS.some((r) => r.test(p))) return;
  set(ALERTS_READY, '1');
  window.dispatchEvent(new Event(ALERTS_READY_EVENT));
}
