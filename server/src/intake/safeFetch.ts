// Reads a public web page that a stranger typed (the intake link has no login), so it must never reach anything private:
// only http/https on the usual ports, every address is checked at connection time (also after each redirect, so a name
// that resolves to an internal address is refused), and time and size are capped.
import { lookup as dnsLookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';

const blocked = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) blocked.addSubnet(net, bits, 'ipv4');
// IPv6: only global unicast (2000::/3) is public; inside it, the ranges that wrap or document other addresses are out.
const globalV6 = new BlockList(); globalV6.addSubnet('2000::', 3, 'ipv6');
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]] as const) blocked.addSubnet(net, bits, 'ipv6');

export function isPublicAddress(ip: string) {
  const v = isIP(ip);
  if (v === 4) return !blocked.check(ip, 'ipv4');
  return v === 6 && globalV6.check(ip, 'ipv6') && !blocked.check(ip, 'ipv6');
}

const publicLookup: LookupFunction = (host, opts, cb) => {
  dnsLookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err, '', 0);
    const bad = !list.length || list.some((a) => !isPublicAddress(a.address));
    if (bad) return cb(Object.assign(new Error('blocked_address'), { code: 'EBLOCKED' }), '', 0);
    if (opts.all) return (cb as unknown as (e: null, l: typeof list) => void)(null, list);
    cb(null, list[0]!.address, list[0]!.family);
  });
};

/** What a person types («midominio.com», «www.x.co/es») as a clean URL, or null. */
export function cleanUrl(input: unknown): URL | null {
  const raw = String(input ?? '').trim().slice(0, 500);
  if (!raw || /\s/.test(raw)) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = u.hostname.toLowerCase();
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || (u.port && !['80', '443'].includes(u.port))) return null;
    if (isIP(host.replace(/^\[|\]$/g, '')) || !/^([a-z0-9-]+\.)+[a-z0-9-]{2,}$/.test(host) || /\.(local|internal|localhost|test|invalid|home|lan)$/.test(host)) return null;
    return u;
  } catch { return null; }
}

export type Page = { url: string; status: number; headers: http.IncomingHttpHeaders; body: Buffer };
const AGENT = 'Mozilla/5.0 (compatible; BraindyBot/1.0; +https://braindy.co)';

function once(u: URL, maxBytes: number, ms: number): Promise<Page> {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'http:' ? http : https;
    const req = mod.get(u, { lookup: publicLookup, signal: AbortSignal.timeout(ms), headers: { 'User-Agent': AGENT, Accept: '*/*', 'Accept-Encoding': 'identity', 'Accept-Language': 'es,en;q=0.8' } }, (res) => {
      const chunks: Buffer[] = []; let size = 0;
      const done = () => resolve({ url: u.href, status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) });
      res.on('data', (c: Buffer) => { size += c.length; if (size > maxBytes) { chunks.push(c.subarray(0, c.length - (size - maxBytes))); done(); res.destroy(); } else chunks.push(c); });
      res.on('end', done); res.on('error', reject);
    });
    req.on('error', reject);
  });
}

/** GET with up to 5 redirects, each one checked again. Throws when it cannot be read. */
export async function safeGet(input: string, { maxBytes = 3 * 1024 ** 2, ms = 12_000 } = {}): Promise<Page> {
  let u = cleanUrl(input);
  for (let n = 0; n < 6; n++) {
    if (!u) throw new Error('blocked_url');
    const p = await once(u, maxBytes, ms);
    const to = p.status >= 300 && p.status < 400 ? p.headers.location : undefined;
    if (!to) return p;
    u = cleanUrl(new URL(to, u).href);
  }
  throw new Error('too_many_redirects');
}
