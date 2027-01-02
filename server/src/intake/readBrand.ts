// What a website or a brand manual says about the brand, read in code (no AI): logo, colors, typefaces and its own words.
// It feeds a draft that NickMark approves; nothing here writes to Mi marca.
import { safeGet, type Page } from './safeFetch.js';

export type ReadColor = { hex: string; from: 'manual' | 'site' | 'logo' };
export type SiteReading = { logoUrl: string | null; iconUrl: string | null; colors: string[]; fonts: string[]; title: string; description: string; text: string };

const SYSTEM_FONTS = /^(inherit|initial|unset|var\(|-apple-system|blinkmacsystemfont|system-ui|ui-|segoe|helvetica|arial|roboto flex|sans-serif|serif|monospace|cursive|times|georgia|courier|verdana|tahoma|trebuchet|apple color|noto color|emoji|menlo|monaco|consolas|liberation|dashicons|font ?awesome|material (icons|symbols)|icomoon|swiper|webflow-icons|eicons|woocommerce|slick|star|gd sherpa)/i;
const attr = (tag: string, name: string) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag)?.slice(1).find((x) => x !== undefined) ?? '';
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)));
const abs = (href: string, base: string) => { try { const u = new URL(decode(href), base); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } };

export function hexOf(raw: string): string | null {
  const h = raw.replace('#', '').toUpperCase();
  const full = h.length === 3 || h.length === 4 ? [...h.slice(0, 3)].map((c) => c + c).join('') : h.slice(0, 6);
  return /^[0-9A-F]{6}$/.test(full) ? `#${full}` : null;
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** Grays, near black and near white are on every site: they never count as a brand color by themselves. */
export const isNeutral = (hex: string) => { const c = rgb(hex); return Math.max(...c) - Math.min(...c) < 24; };
/** Share and chat buttons (WhatsApp, Facebook, X, Instagram, LinkedIn) are not the brand. */
const BUTTONS = new Set(['#25D366', '#128C7E', '#1877F2', '#3B5998', '#1DA1F2', '#E1306C', '#0A66C2', '#0077B5', '#FF0000']);
const far = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) > 36; };
/** In order, dropping the ones that look the same. */
export const distinct = (list: string[], max: number) => list.reduce<string[]>((out, h) => (out.length < max && out.every((o) => far(o, h)) ? [...out, h] : out), []);

/** Most used first. Colors with a name that says «brand» or «primary» weigh more than one lost in a library. */
export function colorsOf(css: string, themeColor = ''): string[] {
  const score = new Map<string, number>();
  const add = (raw: string, n: number) => { const h = hexOf(raw); if (h && !isNeutral(h) && !BUTTONS.has(h)) score.set(h, (score.get(h) ?? 0) + n); };
  for (const m of css.matchAll(/(--[\w-]+)?\s*:\s*[^;{}]*?(#[0-9a-f]{3,8})\b/gi)) {
    // WordPress and libraries ship a fixed palette on every site: those names say nothing about this brand.
    if (/--wp--preset|--bs-|--swiper|--fa-|--toastify/i.test(m[1] ?? '')) continue;
    add(m[2]!, m[1] ? (/brand|primary|accent|main|principal|secondary/i.test(m[1]) ? 12 : 3) : 1);
  }
  if (themeColor) add(themeColor, 8);
  return distinct([...score].sort((a, b) => b[1] - a[1]).map(([h]) => h), 6);
}

export function fontsOf(html: string, css: string): string[] {
  const score = new Map<string, number>();
  const add = (raw: string, n: number) => {
    const f = raw.replace(/["'\\]/g, '').replace(/!important/i, '').replace(/\+/g, ' ').trim();
    if (f && f.length < 50 && /^[\w .-]+$/.test(f) && !SYSTEM_FONTS.test(f)) score.set(f, (score.get(f) ?? 0) + n);
  };
  for (const m of `${html}\n${css}`.matchAll(/fonts\.googleapis\.com\/css2?\?[^"')\s]+/g)) for (const f of decode(m[0]).matchAll(/family=([^&:]+)/g)) for (const one of decodeURIComponent(f[1]!).split('|')) add(one, 10);
  for (const m of css.matchAll(/font-family\s*:\s*([^;}]+)/gi)) add(m[1]!.split(',')[0]!, 1);
  // «Montserrat Bold» and «Montserrat» are one typeface.
  return [...score].sort((a, b) => b[1] - a[1]).map(([f]) => f).filter((f, i, all) => !all.slice(0, i).some((o) => f.toLowerCase().startsWith(o.toLowerCase()))).slice(0, 3);
}

/** The logo of a page: an image that calls itself logo, in the header if possible; else what the site declares. */
export function logoOf(html: string, base: string): { logo: string | null; icon: string | null } {
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].slice(0, 80).map((m) => ({ tag: m[0], at: m.index }));
  const firstSection = html.search(/<main\b|<section\b/i);
  const hit = imgs.filter((i) => /logo|brand/i.test(i.tag) && !/partner|client|payment|visa|footer/i.test(i.tag))
    .sort((a, b) => Number(b.at < firstSection) - Number(a.at < firstSection) || a.at - b.at)[0];
  const src = hit ? attr(hit.tag, 'src') || attr(hit.tag, 'data-src') : '';
  const json = /"logo"\s*:\s*(?:\{[^}]*?"url"\s*:\s*)?"(https?:[^"]+)"/i.exec(html)?.[1]?.replace(/\\\//g, '/');
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
  const icon = links.find((l) => /apple-touch-icon/i.test(attr(l, 'rel'))) ?? links.find((l) => /icon/i.test(attr(l, 'rel')) && /\.(svg|png)/i.test(l));
  return { logo: (src && !src.startsWith('data:') ? abs(src, base) : null) ?? (json ? abs(json, base) : null), icon: icon ? abs(attr(icon, 'href'), base) : null };
}

const meta = (html: string, name: string) => {
  const tag = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]).find((t) => attr(t, 'name').toLowerCase() === name || attr(t, 'property').toLowerCase() === name);
  return tag ? decode(attr(tag, 'content')).trim() : '';
};
export const textOf = (html: string) => decode(html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export async function readSite(page: Page): Promise<SiteReading> {
  const html = page.body.toString('utf8');
  const sheets = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).filter((l) => /stylesheet/i.test(attr(l, 'rel'))).map((l) => abs(attr(l, 'href'), page.url))
    .filter((u): u is string => !!u && !/fonts\.googleapis|font-?awesome|bootstrap|swiper|\/wp-includes\/|\/plugins\//i.test(u)).slice(0, 6);
  const linked = await Promise.all(sheets.map((u) => safeGet(u, { maxBytes: 1024 ** 2, ms: 8000 }).then((p) => (p.status < 400 ? p.body.toString('utf8') : ''), () => '')));
  const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  const styles = [...html.matchAll(/\bstyle\s*=\s*"([^"]*)"/gi)].map((m) => decode(m[1]!)).join(';\n');
  const css = [inline, styles, ...linked].join('\n');
  const { logo, icon } = logoOf(html, page.url);
  return {
    logoUrl: logo, iconUrl: icon, colors: colorsOf(css, meta(html, 'theme-color')), fonts: fontsOf(html, css),
    title: (decode(/<title[^>]*>([^<]*)/i.exec(html)?.[1] ?? '').trim() || meta(html, 'og:title')).slice(0, 200),
    description: (meta(html, 'description') || meta(html, 'og:description')).slice(0, 500), text: textOf(html).slice(0, 8000),
  };
}

/** A brand manual (PDF): the colors it writes (#HEX and RGB), the typefaces it embeds or names, and its text. */
export async function readManual(buf: Buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
  let text = '';
  try {
    for (let n = 1; n <= Math.min(doc.numPages, 60) && text.length < 60_000; n++) {
      const c = await (await doc.getPage(n)).getTextContent();
      text += `${c.items.map((i) => ('str' in i ? i.str : '')).join(' ')}\n`;
    }
  } finally { await doc.destroy(); }
  return { ...manualFacts(text), text: text.replace(/\s+/g, ' ').slice(0, 12_000) };
}
export function manualFacts(text: string) {
  const found: Array<[number, string]> = [];
  for (const m of text.matchAll(/#\s?([0-9a-f]{6})\b/gi)) found.push([m.index, `#${m[1]!.toUpperCase()}`]);
  for (const m of text.matchAll(/\bHEX\s*:?\s*([0-9a-f]{6})\b/gi)) found.push([m.index, `#${m[1]!.toUpperCase()}`]);
  for (const m of text.matchAll(/\bRGB\s*:?\s*(\d{1,3})\D{1,4}(\d{1,3})\D{1,4}(\d{1,3})\b/gi)) {
    const c = m.slice(1, 4).map(Number);
    if (c.every((v) => v <= 255)) found.push([m.index, `#${c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`]);
  }
  // A manual names its neutrals on purpose, so they stay.
  const colors = distinct(found.sort((a, b) => a[0] - b[0]).map(([, h]) => h), 12);
  const fonts = [...text.matchAll(/(?:[Tt]ipograf[ií]a|TIPOGRAF[IÍ]A|[Tt]ypeface|[Ff]uente|[Ff]ont)(?:\s+(?:principal|secundaria|primaria|primary|secondary|corporativa|family|es|is))*\s*:\s*([A-Z][\w-]+(?:\s[A-Z][\w-]+){0,2})/g)].map((m) => m[1]!.trim());
  return { colors, fonts: [...new Set(fonts)].slice(0, 4) };
}

/** Main colors of a logo image (not the white or transparent ground). */
export async function logoColors(buf: Buffer): Promise<string[]> {
  const sharp = (await import('sharp')).default;
  const { data } = await sharp(buf, { limitInputPixels: 50_000_000 }).resize(64, 64, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const count = new Map<string, { n: number; c: [number, number, number] }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 200) continue;
    const c: [number, number, number] = [data[i]!, data[i + 1]!, data[i + 2]!];
    const k = c.map((v) => v >> 4).join();
    const e = count.get(k); if (e) e.n++; else count.set(k, { n: 1, c });
  }
  const total = [...count.values()].reduce((n, e) => n + e.n, 0);
  const list = [...count.values()].filter((e) => e.n > total * 0.03).sort((a, b) => b.n - a.n).map((e) => `#${e.c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`);
  return distinct(list.filter((h) => !isNeutral(h)), 4);
}
