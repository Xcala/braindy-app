// Braindy Wrap 2026: pantallazos de páginas web para los hitos de una marca (hitos/<marca>/<n>.jpg, 1200×900).
//   node capturar.mjs <marca> <n>=<url> [<n>=<url> …]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const PW = process.env.PW_CORE ?? 'C:/Users/Mark/braindy-app/.claude/worktrees/happy-lederberg-859763/video/tutoriales/node_modules/playwright-core';
const { chromium } = createRequire(import.meta.url)(PW);
const [marca, ...pairs] = process.argv.slice(2);
const dir = resolve('hitos', marca); mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1080 }, deviceScaleFactor: 1 });
for (const pair of pairs) {
  const [n, url] = [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)];
  const p = await ctx.newPage();
  try {
    await p.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await p.waitForTimeout(2500);
    // Cookie banners and chat bubbles out of the picture.
    await p.addStyleTag({ content: '[class*=cookie i],[id*=cookie i],[class*=consent i],[id*=hubspot],[class*=whatsapp i]{display:none!important}' }).catch(() => {});
    const png = resolve(dir, `${n}.png`);
    await p.screenshot({ path: png });
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', png, '-vf', 'scale=1200:900', '-q:v', '4', resolve(dir, `${n}.jpg`)]);
    console.log('ok', n, url);
  } catch (e) { console.log('FALLÓ', n, String(e).split('\n')[0]); }
  await p.close();
}
await browser.close();
