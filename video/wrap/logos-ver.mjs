// Contact sheet of every brand's logo as the wrap circle shows it (white circle, contain).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { MARCAS } from './marcas.mjs';
const { chromium } = createRequire(import.meta.url)('C:/Users/Mark/braindy-app/.claude/worktrees/happy-lederberg-859763/video/tutoriales/node_modules/playwright-core');
const logos = JSON.parse(readFileSync('logos.json', 'utf8'));
const src = process.argv[2] ? JSON.parse(readFileSync(process.argv[2], 'utf8')) : {};
const items = Object.keys(MARCAS).map((id) => ({ id, url: src[id] ?? logos.find((l) => l.id === id)?.logoUrl }));
const html = `<body style="margin:0;background:#05070D;display:grid;grid-template-columns:repeat(5,200px);gap:10px;padding:10px;font:12px sans-serif;color:#fff">${items.map((i) => `<div><div style="width:160px;height:160px;border-radius:50%;background:#fff;padding:0;box-sizing:border-box;overflow:hidden"><img src="${i.url}" style="width:100%;height:100%;object-fit:contain"></div>${i.id}</div>`).join('')}</body>`;
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 1060, height: 800 } });
(await import('node:fs')).writeFileSync('simbolos/_s.html', html); await p.goto((await import('node:url')).pathToFileURL((await import('node:path')).resolve('simbolos/_s.html')).href); await p.waitForTimeout(4000); await p.screenshot({ path: process.argv[3] ?? 'logos-sheet.png', fullPage: true }); await b.close();
