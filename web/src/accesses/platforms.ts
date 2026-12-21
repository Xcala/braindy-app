/** Apps Nicolas uses all the time: picking one fills its link (2026-12-08). Any other name is typed by hand, with its own link. */
export const PLATFORM_URLS: Record<string, string> = {
  Instagram: 'https://www.instagram.com/',
  Facebook: 'https://www.facebook.com/',
  'Meta Business': 'https://business.facebook.com/',
  LinkedIn: 'https://www.linkedin.com/',
  TikTok: 'https://www.tiktok.com/',
  YouTube: 'https://studio.youtube.com/',
  X: 'https://x.com/',
  Google: 'https://myaccount.google.com/',
  Gmail: 'https://mail.google.com/',
  'Google Analytics': 'https://analytics.google.com/',
  'Google Business': 'https://business.google.com/',
  Webflow: 'https://webflow.com/dashboard',
  WordPress: 'https://wordpress.com/log-in',
  Shopify: 'https://admin.shopify.com/',
  Metricool: 'https://app.metricool.com/',
  GoDaddy: 'https://sso.godaddy.com/',
  Canva: 'https://www.canva.com/',
  Figma: 'https://www.figma.com/',
};
export const PLATFORMS = Object.keys(PLATFORM_URLS);

/** The default link of a known platform (case and spaces ignored), or '' when it is not one of them. */
export function platformUrl(name: string) {
  const k = name.trim().toLowerCase();
  const hit = PLATFORMS.find((p) => p.toLowerCase() === k);
  return hit ? PLATFORM_URLS[hit]! : '';
}
