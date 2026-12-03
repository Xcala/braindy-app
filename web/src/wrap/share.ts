// The image to share (W4: only the nice numbers): 1080 × 1920, drawn in the browser from the numbers already computed.
import type { WrapData } from './useWrap';
import { C } from './parts';
import { brainName } from '../components/BrainStack';

type Labels = { title: string; asked: string; pieces: string; brain: string; word: string; sign: string };
const F = '"Red Hat Display", system-ui, sans-serif';

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((res) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src;
});

export async function shareImage(d: WrapData, l: Labels): Promise<Blob | null> {
  await document.fonts?.load(`900 100px ${F}`).catch(() => null);
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920;
  const g = cv.getContext('2d'); if (!g) return null;
  // Braindy's mesh: blue base with the Brains' colors glowing from the corners, then the brand's grain.
  g.fillStyle = C.builder; g.fillRect(0, 0, 1080, 1920);
  const glow = (x: number, y: number, r: number, color: string) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, color); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 1080, 1920);
  };
  glow(0, 0, 1100, C.creator); glow(1080, 1920, 1300, C.marketer); glow(1080, 120, 700, C.researcher);
  const grain = await loadImg('/brand/texture.png');
  if (grain) { g.globalAlpha = 0.35; g.globalCompositeOperation = 'soft-light'; g.fillStyle = g.createPattern(grain, 'repeat') ?? '#0000'; g.fillRect(0, 0, 1080, 1920); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  g.lineWidth = 70; g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(980, 360, 300, 0, Math.PI * 2); g.stroke();

  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.font = `700 40px ${F}`; g.fillText(d.brandName.toUpperCase().slice(0, 34), 90, 180);
  g.font = `900 130px ${F}`; g.fillText(l.title.split(' ').slice(0, 2).join(' '), 90, 370);
  g.font = `300 150px ${F}`; g.fillText(l.title.split(' ').slice(2).join(' '), 90, 530);

  const stats: Array<[string, string]> = [[String(d.requests), l.asked]];
  if (d.pieces?.delivered) stats.push([String(d.pieces.delivered), l.pieces]);
  let y = 760;
  for (const [n, lab] of stats) {
    g.font = `900 190px ${F}`; g.fillText(n, 90, y);
    const w = g.measureText(n).width;
    g.font = `500 52px ${F}`; g.fillText(lab, 90 + w + 30, y);
    y += 230;
  }
  if (d.brain) {
    const img = await loadImg(`/brand/brains/${d.brain.id}.png`);
    g.fillStyle = C[d.brain.id]; g.beginPath(); g.roundRect(90, y - 60, 900, 220, 40); g.fill();
    if (img) g.drawImage(img, 120, y - 40, 180, 180);
    g.fillStyle = d.brain.id === 'researcher' ? '#1B1300' : d.brain.id === 'creator' ? '#00262C' : '#fff';
    g.font = `700 36px ${F}`; g.fillText(l.brain, 330, y + 20);
    g.font = `900 80px ${F}`; g.fillText(brainName(d.brain.id), 330, y + 110);
    y += 290;
  }
  if (d.word) {
    g.fillStyle = '#fff'; g.font = `700 36px ${F}`; g.fillText(l.word, 90, y + 20);
    g.font = `900 92px ${F}`; g.fillText(`«${d.word.text}»`.slice(0, 22), 90, y + 125);
  }
  g.fillStyle = '#fff'; g.font = `300 44px ${F}`; g.fillText(l.sign, 90, 1830);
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
