// The image to share: the year's summary, Spotify-style (same content as the summary card). 1080 × 1920, drawn in the
// browser from the numbers already computed (W4: only the nice ones).
import { C } from './parts';
import { brainName } from '../components/BrainStack';
import type { Summary } from './summary';

type Labels = { k: string; pieces: string; top: string; nums: string; asked: string; month: string; brain: string; word: string; sign: string };
const F = '"Red Hat Display", system-ui, sans-serif';
const W = 1080, H = 1920;

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src;
});

/** Splits text into at most two lines that fit the width (the second shrinks if it must). */
function wrap2(g: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(' '); let a = '';
  for (let i = 0; i < words.length; i++) {
    const t = a ? `${a} ${words[i]}` : words[i]!;
    if (g.measureText(t).width > max && a) return [a, words.slice(i).join(' ')];
    a = t;
  }
  return [a];
}

/** Writes text shrinking the font until it fits the width. */
function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, weight: number, size: number) {
  let s = size; g.font = `${weight} ${s}px ${F}`;
  while (g.measureText(text).width > max && s > 24) { s -= 2; g.font = `${weight} ${s}px ${F}`; }
  g.fillText(text, x, y);
}

export async function shareImage(s: Summary, l: Labels, logoUrl: string | null, num: (n: number) => string): Promise<Blob | null> {
  await document.fonts?.load(`900 100px ${F}`).catch(() => null);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); if (!g) return null;
  // Braindy's mesh on night: the Brains' colors glowing from the corners, then the brand's grain.
  g.fillStyle = '#05070D'; g.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  };
  glow(0, 0, 1000, 'rgba(245,179,1,.55)'); glow(W, H, 1200, 'rgba(42,127,255,.7)'); glow(W, 200, 700, 'rgba(6,182,212,.5)'); glow(0, H, 800, 'rgba(139,92,246,.55)');
  const grain = await loadImg('/brand/texture.png');
  if (grain) { g.globalAlpha = 0.3; g.globalCompositeOperation = 'soft-light'; g.fillStyle = g.createPattern(grain, 'repeat') ?? '#0000'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }

  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const logo = logoUrl ? await loadImg(logoUrl) : null;
  // The logo in a white circle, as on the cover (most brand marks are dark, and SVGs may have no intrinsic size).
  if (logo) {
    const D = 150, pad = 18, r = (logo.width || 1) / (logo.height || 1), box = D - 2 * pad;
    const w = r >= 1 ? box : box * r, h = r >= 1 ? box / r : box;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(90 + D / 2, 90 + D / 2, D / 2, 0, Math.PI * 2); g.fill();
    g.drawImage(logo, 90 + (D - w) / 2, 90 + (D - h) / 2, w, h); g.fillStyle = '#fff';
  }
  else fit(g, s.brand.toUpperCase(), 90, 170, 900, 900, 56);
  g.font = `700 36px ${F}`; g.fillText(l.k.toUpperCase(), 90, 290);

  // The hero: pieces, in the Brains' gradient.
  let y = 560;
  if (s.pieces > 0) {
    const n = `${num(s.pieces)}+`;
    g.font = `900 260px ${F}`;
    const gr = g.createLinearGradient(90, 0, 90 + g.measureText(n).width, 0);
    gr.addColorStop(0, C.researcher); gr.addColorStop(0.45, C.creator); gr.addColorStop(1, C.marketer);
    g.fillStyle = gr; g.fillText(n, 82, y);
    g.fillStyle = '#fff'; g.font = `500 56px ${F}`; g.fillText(l.pieces, 90, y + 80);
    y += 230;
  }

  // Two columns, like Spotify's top lists.
  const colY = y; let topEnd = colY;
  if (s.top.length) {
    g.font = `700 34px ${F}`; g.globalAlpha = 0.8; g.fillText(l.top, 90, colY); g.globalAlpha = 1;
    let yy = colY + 95;
    s.top.forEach((c, i) => {
      g.font = `900 52px ${F}`; g.fillText(String(i + 1), 90, yy);
      g.font = `700 44px ${F}`;
      const ls = wrap2(g, c, 370);
      ls.forEach((t, k) => fit(g, t, 150, yy + k * 50, 370, 700, 44));
      yy += 60 + ls.length * 50;
    });
    topEnd = yy;
  }
  const rows: Array<[string, string]> = s.requests ? [[l.asked, num(s.requests)]] : [];
  if (s.month) rows.push([l.month, s.month]);
  if (s.brain) rows.push([l.brain, brainName(s.brain)]);
  if (s.word) rows.push([l.word, `«${s.word}»`]);
  const x2 = s.top.length ? 580 : 90;
  g.font = `700 34px ${F}`; g.globalAlpha = 0.8; g.fillText(l.nums, x2, colY); g.globalAlpha = 1;
  rows.forEach(([a, b], i) => {
    const yy = colY + 80 + i * 135;
    g.font = `500 30px ${F}`; g.globalAlpha = 0.8; g.fillText(a, x2, yy); g.globalAlpha = 1;
    fit(g, b, x2, yy + 62, W - x2 - 90, 900, 60);
  });

  // The year's main win, then the signature with Braindy's logo.
  const wy = Math.max(topEnd, colY + rows.length * 135 + 80) + 40;
  if (s.win && wy < 1650) {
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.roundRect(90, wy, 900, 150, 32); g.fill();
    g.fillStyle = '#fff'; g.font = `900 72px ${F}`; g.fillText(s.win.n, 130, wy + 100);
    const w = g.measureText(s.win.n).width;
    fit(g, s.win.label, 130 + w + 28, wy + 92, 900 - w - 100, 500, 36);
  }
  const bl = await loadImg('/brand/braindy-logo-light.svg');
  if (bl) g.drawImage(bl, 90, 1760, 260, 60);
  g.fillStyle = '#fff'; g.font = `300 38px ${F}`; g.textAlign = 'right'; g.fillText(l.sign, 990, 1806); g.textAlign = 'left';
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}

/** Shares the image where the phone can (stories, WhatsApp); otherwise saves it. */
export async function shareOrSave(blob: Blob, name: string): Promise<'shared' | 'saved'> {
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'shared'; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'saved';
}
