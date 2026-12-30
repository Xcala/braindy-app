// Braindy Wrap 2026: un video vertical (1080×1920, para WhatsApp) por marca, grabando el Wrap real de la app.
// Usa el demo local (web-demo, puerto 5179) con el año de cada marca inyectado (window.__wrapFeed), más música.
//   node grabar.mjs [marca1,marca2]   → salida/<marca>.mp4 (y salida/<marca>.jpg, la portada)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { MARCAS } from './marcas.mjs';

const PW = process.env.PW_CORE ?? 'C:/Users/Mark/braindy-app/.claude/worktrees/happy-lederberg-859763/video/tutoriales/node_modules/playwright-core';
const { chromium } = createRequire(import.meta.url)(PW);
const BASE = 'http://localhost:5179';
const ff = (a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const filas = JSON.parse(readFileSync('filas.json', 'utf8'));
const logos = Object.fromEntries(JSON.parse(readFileSync('logos.json', 'utf8')).map((b) => [b.id, b.logoUrl]));

const BRAIN = { web: 'builder', ai: 'builder', social: 'marketer', marketing: 'marketer', graphic: 'creator', branding: 'creator', multimedia: 'creator', other: 'creator' };
function feed(id) {
  const r = filas.find((x) => x.id === id), m = MARCAS[id];
  const months = r.a.map((v, i) => v + r.h[i]);
  const categories = Object.entries(r.c ?? {}).filter(([k]) => k !== 'other').sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n }));
  const by = {}; for (const c of categories) by[BRAIN[c.id] ?? 'creator'] = (by[BRAIN[c.id] ?? 'creator'] ?? 0) + c.n;
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
  const requests = r.hn + r.an;
  const hits = (m.hits ?? []).map((h) => ({ kind: h.kind, title: h.title, url: `data:image/jpeg;base64,${readFileSync(join('hitos', h.file)).toString('base64')}` }));
  const sym = join('simbolos', `${id}.png`);
  return { logoUrl: existsSync(sym) ? `data:image/png;base64,${readFileSync(sym).toString('base64')}` : logos[id], released: true, note: m.note, volume: m.volume, wins: m.wins, hits,
    data: { year: 2026, brandId: id, brandName: r.n, welcome: requests < 3, requests, months, categories, pieces: null,
      brain: top ? { id: top[0], requests: top[1] } : null, word: null, hour: null, style: null, results: null, piece: null } };
}

async function grabar(browser, id) {
  const m = MARCAS[id], out = resolve('salida', `${id}.mp4`), dir = resolve('tmp', id);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); mkdirSync('salida', { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 8 / 3, locale: m.lang === 'en' ? 'en-US' : 'es-CO', isMobile: true, hasTouch: true });
  const f = feed(id);
  await ctx.addInitScript(([fd, lang]) => {
    window.__wrapFeed = fd;
    try { localStorage.setItem('braindy.lang', JSON.stringify({ lang, browser: lang })); } catch { /* */ }
    const css = document.createElement('style'); css.textContent = '.demo-pill,.help-fab,.pwa-bar{display:none!important}';
    document.addEventListener('DOMContentLoaded', () => document.head.append(css));
  }, [f, m.lang]);
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = join(dir, `f${String(frames.length).padStart(6, '0')}.jpg`); writeFileSync(file, Buffer.from(data, 'base64')); frames.push({ f: file, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  await p.goto(BASE + '/wrap');
  await p.waitForSelector('.wr-card', { timeout: 30000 });
  const t0 = Date.now() / 1000;   // the first card's timer starts as it mounts
  await p.waitForSelector('.wr-sum', { timeout: 150000 });
  await wait(6000);
  const tEnd = Date.now() / 1000;
  await cdp.send('Page.stopScreencast');
  await ctx.close();
  const fr = frames.filter((q) => q.t >= t0 - 0.05);
  const list = fr.map((q, i) => `file '${q.f.replace(/\\/g, '/')}'\nduration ${Math.max(0.001, (fr[i + 1]?.t ?? tEnd) - q.t).toFixed(3)}`).join('\n') + `\nfile '${fr.at(-1).f.replace(/\\/g, '/')}'\n`;
  writeFileSync(join(dir, 'l.txt'), list);
  const d = tEnd - t0;
  // Music under the whole video, fading out at the end.
  ff(['-f', 'concat', '-safe', '0', '-i', join(dir, 'l.txt'), '-i', 'musica/jazz.mp3',
    '-filter_complex', `[0:v]fps=30,scale=1080:1920:flags=lanczos,format=yuv420p[v];[1:a]atrim=0:${d.toFixed(2)},afade=t=in:d=0.4,afade=t=out:st=${(d - 2.5).toFixed(2)}:d=2.5,volume=0.85[a]`,
    '-map', '[v]', '-map', '[a]', '-t', d.toFixed(3), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out]);
  ff(['-i', fr[Math.min(fr.length - 1, 45)].f, '-vf', 'scale=1080:1920', '-q:v', '3', resolve('salida', `${id}.jpg`)]);
  rmSync(dir, { recursive: true, force: true });
  console.log('ok', id, d.toFixed(1) + ' s', fr.length, 'cuadros');
}

const only = process.argv[2]?.split(',');
const ids = Object.keys(MARCAS).filter((id) => !only || only.includes(id));
const browser = await chromium.launch({ channel: 'chrome' });
for (const id of ids) { try { await grabar(browser, id); } catch (e) { console.log('FALLÓ', id, String(e).split('\n')[0]); } }
await browser.close();
