// Measurement (Nicolas 2026-12-05, «instala la medición»): Google Tag Manager with Consent Mode v2. Everything starts
// denied; GA4 and ads cookies only turn on after «Aceptar» in the cookie notice. Never in the demo build.
// GTM ids are public (no keys in the bundle). GA4 itself is configured inside the container.
const GTM_ID = 'GTM-PVP6BT97';
const KEY = 'braindy.consent';
export type Choice = 'all' | 'necessary';

type DL = { dataLayer: unknown[] };
const w = () => window as unknown as DL;
export const trackingOn = import.meta.env.PROD && import.meta.env.VITE_DEMO !== '1' && import.meta.env.MODE !== 'demo';

// gtag() must push the arguments object itself: that is how GTM reads consent commands.
function gtag(..._a: unknown[]) { /* eslint-disable-next-line prefer-rest-params */ w().dataLayer.push(arguments); }

const granted = (on: boolean) => {
  const v = on ? 'granted' : 'denied';
  return { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v };
};

export function readChoice(): Choice | null {
  try { const v = localStorage.getItem(KEY); return v === 'all' || v === 'necessary' ? v : null; } catch { return null; }
}

/** The visitor's answer to the cookie notice: saved, and consent updated right away. */
export function setChoice(c: Choice) {
  try { localStorage.setItem(KEY, c); } catch { /* private mode */ }
  if (!trackingOn) return;
  gtag('consent', 'update', granted(c === 'all'));
  w().dataLayer.push({ event: 'consent_update', consent: c });
}

/** A conversion for GA4 (and later the ad platforms), through the dataLayer. */
export function track(event: string, params: Record<string, unknown> = {}) {
  if (!trackingOn) return;
  w().dataLayer.push({ event, ...params });
}

/** Consent defaults first, then the GTM container; plus WhatsApp clicks anywhere in the app. */
export function installTracking() {
  if (!trackingOn || typeof window === 'undefined') return;
  w().dataLayer = w().dataLayer || [];
  gtag('consent', 'default', { ...granted(false), wait_for_update: 500 });
  gtag('set', 'ads_data_redaction', true);
  if (readChoice() === 'all') gtag('consent', 'update', granted(true));
  w().dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const s = document.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
  document.head.appendChild(s);
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (a && /(^|\/\/)(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//.test(a.href)) track('whatsapp_click', { link_url: a.href });
  }, { capture: true });
}
