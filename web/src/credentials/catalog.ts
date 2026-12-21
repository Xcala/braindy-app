/** The platforms a client usually has, in the four groups the form shows. Each link fills itself. */
export type CredGroup = 'social' | 'web' | 'google' | 'apps';
export type CredPlatform = { name: string; url: string; group: CredGroup };

const P = (group: CredGroup, list: Array<[string, string]>): CredPlatform[] => list.map(([name, url]) => ({ name, url, group }));

export const CATALOG: CredPlatform[] = [
  ...P('social', [
    ['Instagram', 'https://www.instagram.com/'], ['Facebook', 'https://www.facebook.com/'], ['TikTok', 'https://www.tiktok.com/'],
    ['LinkedIn', 'https://www.linkedin.com/'], ['YouTube', 'https://studio.youtube.com/'], ['X (Twitter)', 'https://x.com/'],
    ['Pinterest', 'https://www.pinterest.com/'], ['Meta Business', 'https://business.facebook.com/'],
  ]),
  ...P('web', [
    ['Dominio (GoDaddy)', 'https://sso.godaddy.com/'], ['Hosting', ''], ['WordPress', 'https://wordpress.com/log-in'],
    ['Webflow', 'https://webflow.com/dashboard'], ['Wix', 'https://www.wix.com/'], ['Shopify', 'https://admin.shopify.com/'],
    ['Cloudflare', 'https://dash.cloudflare.com/'],
  ]),
  ...P('google', [
    ['Gmail / Google', 'https://myaccount.google.com/'], ['Google Business', 'https://business.google.com/'],
    ['Google Analytics', 'https://analytics.google.com/'], ['Google Ads', 'https://ads.google.com/'],
  ]),
  ...P('apps', [
    ['Canva', 'https://www.canva.com/'], ['Mailchimp', 'https://login.mailchimp.com/'], ['Metricool', 'https://app.metricool.com/'],
    ['HubSpot', 'https://app.hubspot.com/'], ['Rappi / DoorDash', ''], ['Siigo / Alegra', ''],
  ]),
];

export const GROUPS: CredGroup[] = ['social', 'web', 'google', 'apps'];
/** Group name saved on the access, so Apps de terceros can group them. */
export const GROUP_LABEL: Record<CredGroup, string> = { social: 'Redes sociales', web: 'Página web', google: 'Google', apps: 'Apps' };

const DOMAIN = /^https?:\/\/(?:www\.)?([^/]+)/;
export const domainOf = (url: string) => url.match(DOMAIN)?.[1] ?? '';
