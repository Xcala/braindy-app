// Link previews for proposals (Nicolas, 2026-12-17): when a proposal link is shared (WhatsApp, LinkedIn, Slack, email),
// the card shows that proposal's own title, a description of it and a picture of the client, not a blank page.
// braindy.co sends /p/** and /es/p/** to a small function that asks here for the texts; it never counts as an open.
// The texts are the proposal's `og` field when set (written per client), otherwise taken from its title and diagnosis.
// The picture is a 1200×630 JPG: the client's first screenshot, darkened at the foot, with their logo on a white card
// and the Braindy logo, so it reads well at WhatsApp's thumbnail size.
import { Hono } from 'hono';
import sharp from 'sharp';
import { db } from './firebase.js';

export const proposalOg = new Hono();

const W = 1200, H = 630;
const clean = (s: unknown) => String(s ?? '').replace(/\*\*|\[\[[^\]]*\]\]/g, '').replace(/\s+/g, ' ').trim();
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : s);

async function proposalFor(token: string) {
  if (!/^[A-Za-z0-9_-]{2,48}$/.test(token)) return null;
  const link = await db.doc(`proposalLinks/${token}`).get();
  if (!link.exists) return null;
  const p = await db.doc(`proposals/${link.get('proposalId')}`).get();
  if (!p.exists) return null;
  // A draft only has the preview link; a send link to a draft shows nothing, as the page itself does.
  if (p.get('status') === 'draft' && link.get('preview') !== true) return null;
  return p;
}

/** The card's texts and picture, from the proposal's own `og` field or, failing that, its title and diagnosis. */
proposalOg.get('/p/:token/og', async (c) => {
  const token = c.req.param('token');
  const p = await proposalFor(token);
  if (!p) return c.json({ error: 'not_found' }, 404);
  const es = p.get('lang') !== 'en';
  const og = (p.get('og') ?? {}) as { title?: string; description?: string };
  const company = clean(p.get('prospect')?.company ?? p.get('company'));
  const title = clean(og.title) || [company, clean(p.get('title'))].filter(Boolean).join(': ') || (es ? 'Propuesta · Braindy' : 'Proposal · Braindy');
  const description = clean(og.description) || clean(p.get('audit')?.headline) || clean(p.get('fromA')?.today)
    || (es ? 'Una propuesta hecha a la medida de tu marca, por NicoMarca y sus Brains.' : 'A proposal made for your brand, by NickMark and his Brains.');
  const hasPicture = Boolean(p.get('shots')?.[0]?.url || p.get('logo')?.url);
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({ title: cut(title, 90), description: cut(description, 200), lang: es ? 'es' : 'en', company, image: hasPicture ? `/public/p/${token}/og.jpg` : null });
});

const fetchBuf = async (url: string) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`fetch ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
};

let braindyLogo: Buffer | null = null;
async function braindyMark() {
  if (!braindyLogo) braindyLogo = await sharp(await fetchBuf('https://braindy.co/brand/logo_horizontal_blanco.svg'), { density: 300 }).resize({ width: 200 }).png().toBuffer();
  return braindyLogo;
}

proposalOg.get('/p/:token/og.jpg', async (c) => {
  const p = await proposalFor(c.req.param('token'));
  if (!p) return c.json({ error: 'not_found' }, 404);
  const shot = p.get('shots')?.[0]?.url as string | undefined;
  const logo = p.get('logo')?.url as string | undefined;
  const layers: sharp.OverlayOptions[] = [];
  // Background: the first screenshot (cover), or the Braindy night blue when there is none.
  const bg = shot
    ? sharp(await fetchBuf(shot)).resize(W, H, { fit: 'cover', position: 'top' })
    : sharp({ create: { width: W, height: H, channels: 3, background: '#060D1E' } });
  layers.push({ input: Buffer.from(`<svg width="${W}" height="${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="#060D1E" stop-opacity="0"/><stop offset="1" stop-color="#060D1E" stop-opacity="0.92"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/></svg>`), top: 0, left: 0 });
  if (logo) {
    const l = await sharp(await fetchBuf(logo)).resize({ width: 300, height: 110, fit: 'inside' }).png().toBuffer();
    const m = await sharp(l).metadata();
    const cw = (m.width ?? 300) + 64, ch = (m.height ?? 110) + 48;
    const card = await sharp({ create: { width: cw, height: ch, channels: 4, background: '#FFFFFF' } })
      .composite([{ input: Buffer.from(`<svg width="${cw}" height="${ch}"><rect width="${cw}" height="${ch}" rx="22" fill="#fff"/></svg>`), blend: 'dest-in' }, { input: l, top: 24, left: 32 }])
      .png().toBuffer();
    layers.push({ input: card, left: 48, top: H - ch - 44 });
  }
  try { const b = await braindyMark(); const bm = await sharp(b).metadata(); layers.push({ input: b, left: W - (bm.width ?? 200) - 52, top: H - (bm.height ?? 50) - 58 }); } catch { /* the picture works without it */ }
  const jpg = await bg.composite(layers).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  c.header('Content-Type', 'image/jpeg');
  c.header('Cache-Control', 'public, max-age=86400');
  return c.body(new Uint8Array(jpg));
});
