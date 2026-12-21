// Braindy Wrap 2026: el logosímbolo de cada marca (sin textos) a 1024 px con fondo transparente → simbolos/<id>-src.png.
// Luego simbolos.py lo centra para que quepa entero en el círculo de la portada (simbolos/<id>.png).
import { createRequire } from 'node:module';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { MARCAS } from './marcas.mjs';
const { chromium } = createRequire(import.meta.url)('C:/Users/Mark/braindy-app/.claude/worktrees/happy-lederberg-859763/video/tutoriales/node_modules/playwright-core');
const logos = Object.fromEntries(JSON.parse(readFileSync('logos.json', 'utf8')).map((b) => [b.id, b.logoUrl]));
// Where the brand's main logo carries text, the symbol alone (Nicolas, 2026-12-04).
const SOLO = {
  'grupo-alternativas': 'logos-cand/grupo-alternativas__icon-b28718f8.png',
  'casa-en-el-aire': 'logos-cand/casa-en-el-aire__variation-5-0f5a6464.png',
  'ms-dyer': 'logos-cand/msdyer-symbol.png',
};
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
for (const id of Object.keys(MARCAS)) {
  const src = SOLO[id] && existsSync(SOLO[id]) ? pathToFileURL(resolve(SOLO[id])).href : logos[id];
  writeFileSync('simbolos/_p.html', `<body style="margin:0;background:transparent"><img src="${src}" style="width:1024px;height:1024px;object-fit:contain"></body>`);
  await p.goto(pathToFileURL(resolve('simbolos/_p.html')).href); await p.waitForTimeout(1200);
  await p.screenshot({ path: `simbolos/${id}-src.png`, omitBackground: true }); console.log('ok', id);
}
await b.close();
