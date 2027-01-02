// Where a client's site lives: the platform it is built with and the company that holds its domain and DNS, so the intake
// page shows only the steps for that case (most of them let the client invite NickMark without giving a password).
import { cleanUrl, safeGet, type Page } from './safeFetch.js';

export const PLATFORMS = ['wordpress', 'shopify', 'webflow', 'wix', 'squarespace', 'godaddy_builder', 'framer', 'firebase', 'unknown'] as const;
export type Platform = (typeof PLATFORMS)[number];
export const REGISTRARS = ['godaddy', 'namecheap', 'cloudflare', 'squarespace', 'hostinger', 'wix', 'shopify', 'google', 'other'] as const;
export type Registrar = (typeof REGISTRARS)[number];
export type SiteProbe = { url: string; domain: string; reachable: boolean; platform: Platform; registrar: Registrar; registrarName: string; dns: Registrar; expires: string | null };

const MARKS: Array<[Platform, RegExp]> = [
  ['shopify', /cdn\.shopify\.com|shopify\.theme|myshopify\.com|x-shopid/i],
  ['webflow', /data-wf-(site|page)=|website-files\.com|assets\.website-files/i],
  ['wix', /static\.wixstatic\.com|static\.parastorage\.com|x-wix-request-id/i],
  ['squarespace', /static1?\.squarespace\.com|squarespace-cdn\.com/i],
  ['framer', /framerusercontent\.com|data-framer-/i],
  // Before GoDaddy's builder: WordPress hosted at GoDaddy carries both marks.
  ['wordpress', /\/wp-(content|includes|json)\b|name=["']generator["'][^>]*wordpress/i],
  ['godaddy_builder', /img1\.wsimg\.com|websites\.godaddy\.com/i],
];

export function platformOf(page: Pick<Page, 'headers' | 'body'>): Platform {
  const text = `${Object.entries(page.headers).map(([k, v]) => `${k}: ${String(v)}`).join('\n')}\n${page.body.toString('utf8')}`;
  const hit = MARKS.find(([, re]) => re.test(text))?.[0];
  if (hit) return hit;
  return /\/__\/firebase\/|x-served-by: cache-.*\n(?:.*\n)*.*firebase/i.test(text) ? 'firebase' : 'unknown';
}

const COMPANIES: Array<[Registrar, RegExp]> = [
  ['godaddy', /godaddy|domaincontrol\.com|wild west/i], ['namecheap', /namecheap|registrar-servers\.com/i], ['cloudflare', /cloudflare/i],
  ['hostinger', /hostinger|dns-parking\.com/i], ['wix', /\bwix|wixdns/i], ['shopify', /shopify/i],
  ['squarespace', /squarespace/i], ['google', /google|googledomains/i],
];
export const companyOf = (name: string): Registrar => COMPANIES.find(([, re]) => re.test(name))?.[0] ?? 'other';

const SECOND = new Set(['com', 'net', 'org', 'edu', 'gov', 'co', 'gob', 'nom', 'mil']);
/** example.com.co from www.shop.example.com.co (enough for the domains clients use). */
export function rootDomain(host: string) {
  const p = host.toLowerCase().replace(/\.$/, '').split('.');
  const n = p.length > 2 && p.at(-1)!.length === 2 && SECOND.has(p.at(-2)!) ? 3 : 2;
  return p.slice(-n).join('.');
}

/** DNS over HTTPS, so it works the same on any machine. */
async function nameServers(domain: string) {
  try {
    const p = await safeGet(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=NS`, { maxBytes: 64 * 1024, ms: 6000 });
    const j = JSON.parse(p.body.toString('utf8')) as { Answer?: Array<{ type: number; data: string }> };
    return (j.Answer ?? []).filter((a) => a.type === 2).map((a) => a.data).join(' ');
  } catch { return ''; }
}

/** Registrar and expiry from RDAP (the public registry, no key). Empty when the registry has none (e.g. some .co). */
async function rdap(domain: string) {
  try {
    // .com and .net answer from their own registry; the shared directory (rdap.org) limits how often it is asked.
    const own = /\.(com|net)$/.exec(domain)?.[1];
    const p = await safeGet(own ? `https://rdap.verisign.com/${own}/v1/domain/${encodeURIComponent(domain)}` : `https://rdap.org/domain/${encodeURIComponent(domain)}`, { maxBytes: 512 * 1024, ms: 8000 });
    if (p.status !== 200) return { name: '', expires: null };
    const j = JSON.parse(p.body.toString('utf8')) as { entities?: Array<{ roles?: string[]; vcardArray?: [string, Array<[string, unknown, string, unknown]>] }>; events?: Array<{ eventAction?: string; eventDate?: string }> };
    const who = j.entities?.find((e) => e.roles?.includes('registrar'));
    const name = String(who?.vcardArray?.[1]?.find((v) => v[0] === 'fn')?.[3] ?? '').slice(0, 80);
    const exp = j.events?.find((e) => e.eventAction === 'expiration')?.eventDate?.slice(0, 10);
    return { name, expires: exp && /^\d{4}-\d{2}-\d{2}$/.test(exp) ? exp : null };
  } catch { return { name: '', expires: null }; }
}

/** Null when what was typed is not a web address. The page comes back too, so the brand draft reads it only once. */
export async function probeSite(input: unknown): Promise<{ site: SiteProbe; page: Page | null } | null> {
  const u = cleanUrl(input);
  if (!u) return null;
  const domain = rootDomain(u.hostname);
  const [page, ns, reg] = await Promise.all([
    safeGet(u.href).catch(() => (u.protocol === 'https:' ? safeGet(`http://${u.host}${u.pathname}`).catch(() => null) : null)),
    nameServers(domain), rdap(domain),
  ]);
  const dns = ns ? companyOf(ns) : 'other';
  const ok = !!page && page.status < 400;
  return {
    page: ok ? page : null,
    site: {
      url: page?.url.slice(0, 300) ?? u.href, domain, reachable: ok, platform: page ? platformOf(page) : 'unknown',
      registrar: reg.name ? companyOf(reg.name) : dns, registrarName: reg.name, dns, expires: reg.expires,
    },
  };
}
