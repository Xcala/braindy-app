// Braindy Wrap 2026 general: el año de Braindy en ~35 s. Portada, ráfaga con las piezas de las 20 marcas (las mismas
// de «Lo que hicimos juntos»), los números del año y la firma. 1080×1920 con música → salida/braindy-general.mp4
//   node general.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MARCAS } from './marcas.mjs';

const PW = process.env.PW_CORE ?? 'C:/Users/Mark/braindy-app/.claude/worktrees/happy-lederberg-859763/video/tutoriales/node_modules/playwright-core';
const { chromium } = createRequire(import.meta.url)(PW);
const ff = (a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a], { stdio: 'inherit' });
const names = Object.fromEntries(JSON.parse(readFileSync('logos.json', 'utf8')).map((b) => [b.id, b.name]));
names.ipark = 'Muvify'; names['community-workforce-institut'] = 'CWI';
const b64 = (f, t) => `data:${t};base64,${readFileSync(f).toString('base64')}`;
const N = { brands: 20, requests: '924', pieces: '15.000+' };

// The burst: one piece per brand per round, so brands interleave.
const lists = Object.entries(MARCAS).map(([id, m]) => (m.hits ?? []).map((h) => ({ id, ...h })));
const burst = [];
for (let r = 0; r < 4; r++) for (const l of lists) if (l[r]) burst.push(l[r]);
const pieces = burst.map((h) => ({ img: b64(join('hitos', h.file), 'image/jpeg'), name: names[h.id] ?? h.id,
  sym: existsSync(`simbolos/${h.id}.png`) ? b64(`simbolos/${h.id}.png`, 'image/png') : '' }));
const syms = Object.keys(MARCAS).filter((id) => existsSync(`simbolos/${id}.png`)).map((id) => b64(`simbolos/${id}.png`, 'image/png'));
const logo = b64('../../web/public/brand/braindy-logo-light.svg', 'image/svg+xml');

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@300;500;700;900&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}html,body{width:405px;height:720px;overflow:hidden;background:#05070D;color:#fff;font-family:'Red Hat Display',system-ui}
.bg{position:absolute;inset:0;background:radial-gradient(70% 55% at 0% 0%,rgba(245,179,1,.55),transparent 70%),radial-gradient(80% 60% at 100% 100%,rgba(42,127,255,.6),transparent 72%),radial-gradient(55% 45% at 100% 8%,rgba(6,182,212,.45),transparent 70%),#05070D}
.scene{position:absolute;inset:0;padding:56px 28px;display:flex;flex-direction:column;justify-content:center;gap:14px;opacity:0;transition:opacity .45s}
.scene.on{opacity:1}
.top{position:absolute;top:22px;left:24px;height:20px}
.k{font:700 12px/1 'Red Hat Display';letter-spacing:.14em;text-transform:uppercase;opacity:.85}
.big{font:900 64px/0.95 'Red Hat Display';letter-spacing:-.03em}
.grad{background:linear-gradient(90deg,#F5B301,#06B6D4 45%,#8B5CF6);-webkit-background-clip:text;color:transparent}
.t{font:500 17px/1.35 'Red Hat Display';opacity:.9}
.syms{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:18px}
.syms img{width:100%;aspect-ratio:1;border-radius:50%;background:#fff;opacity:0;transform:scale(.6);transition:all .35s cubic-bezier(.2,.8,.2,1)}
.syms img.in{opacity:1;transform:none}
#burst{padding:0}
.card{position:absolute;left:22px;right:22px;top:80px;bottom:80px;border-radius:22px;overflow:hidden;background:#111;box-shadow:0 24px 60px rgba(0,0,0,.5)}
.card img.bgi{position:absolute;inset:-20px;width:calc(100% + 40px);height:calc(100% + 40px);object-fit:cover;filter:blur(18px) brightness(.55)}
.card img.p{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;animation:z 1s ease-out both}
@keyframes z{from{transform:scale(1.08)}to{transform:none}}
.chip{position:absolute;left:12px;bottom:12px;display:flex;align-items:center;gap:8px;background:rgba(5,7,13,.78);backdrop-filter:blur(6px);padding:6px 12px 6px 6px;border-radius:999px;font:800 14px/1 'Red Hat Display'}
.chip img{width:28px;height:28px;border-radius:50%;background:#fff}
.count{position:absolute;top:28px;right:26px;font:700 12px/1 'Red Hat Display';opacity:.8}
.row{display:flex;align-items:baseline;gap:12px}.row b{font:900 54px/1 'Red Hat Display';letter-spacing:-.03em}.row span{font:600 18px/1.2 'Red Hat Display'}
.sign{font:300 22px/1.3 'Red Hat Display'}.sign b{font-weight:900}
</style></head><body><div class="bg"></div><img class="top" src="${logo}">
<div class="scene" id="s1"><span class="k">Braindy Wrap 2026</span><span class="big">Un año,<br><span class="grad">${N.brands} marcas.</span></span><span class="t">Todo lo que hicimos juntos, en un minuto.</span><div class="syms">${syms.map((s) => `<img src="${s}">`).join('')}</div></div>
<div class="scene" id="burst"><span class="count" id="cnt"></span><div class="card" id="card"></div></div>
<div class="scene" id="s3"><span class="k">El año en números</span>
<div class="row"><b class="grad">${N.brands}</b><span>marcas</span></div><div class="row"><b class="grad">${N.requests}</b><span>pedidos</span></div><div class="row"><b class="grad">${N.pieces}</b><span>piezas creadas</span></div></div>
<div class="scene" id="s4"><span class="big">Gracias<br><span class="grad">por este año.</span></span><span class="sign">Lo hace <b>NicoMarca</b>.<br>Sus Brains lo aceleran.</span><span class="t">En 2027, más.</span></div>
<script>
const P=${JSON.stringify(pieces)};const W=(ms)=>new Promise(r=>setTimeout(r,ms));const on=(id)=>{document.querySelectorAll('.scene').forEach(s=>s.classList.toggle('on',s.id===id))};
(async()=>{await document.fonts.ready;await W(300);window.__t0=performance.now();
on('s1');const im=[...document.querySelectorAll('.syms img')];for(const i of im){await W(110);i.classList.add('in')}await W(2200);
on('burst');const card=document.getElementById('card'),cnt=document.getElementById('cnt');
for(let i=0;i<P.length;i++){const p=P[i];const k=i/(P.length-1);const d=Math.round(520-(520-170)*Math.min(1,k*1.6));
card.innerHTML='<img class="bgi" src="'+p.img+'"><img class="p" src="'+p.img+'"><div class="chip">'+(p.sym?'<img src="'+p.sym+'">':'')+p.name+'</div>';cnt.textContent=(i+1)+' / '+P.length;await W(d)}
on('s3');await W(4200);on('s4');await W(4200);window.__done=true})();
</script></body></html>`;

mkdirSync('tmp/general', { recursive: true }); mkdirSync('salida', { recursive: true });
writeFileSync('tmp/general/index.html', html);
const dir = resolve('tmp/general/f'); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 8 / 3 });
const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p); const frames = [];
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const f = join(dir, `f${String(frames.length).padStart(6, '0')}.jpg`); writeFileSync(f, Buffer.from(data, 'base64')); frames.push({ f, t: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
await p.goto(pathToFileURL(resolve('tmp/general/index.html')).href);
await p.waitForFunction(() => window.__t0, null, { timeout: 30000 }); const t0 = Date.now() / 1000;
await p.waitForFunction(() => window.__done, null, { timeout: 120000, polling: 200 }); const tEnd = Date.now() / 1000;
await cdp.send('Page.stopScreencast'); await browser.close();
const fr = frames.filter((q) => q.t >= t0 - 0.05);
writeFileSync(join(dir, 'l.txt'), fr.map((q, i) => `file '${q.f.replace(/\\/g, '/')}'\nduration ${Math.max(0.001, (fr[i + 1]?.t ?? tEnd) - q.t).toFixed(3)}`).join('\n') + `\nfile '${fr.at(-1).f.replace(/\\/g, '/')}'\n`);
const d = tEnd - t0, out = resolve('salida', 'braindy-general.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', join(dir, 'l.txt'), '-i', 'musica/jazz.mp3',
  '-filter_complex', `[0:v]fps=30,scale=1080:1920:flags=lanczos,format=yuv420p[v];[1:a]atrim=0:${d.toFixed(2)},afade=t=in:d=0.4,afade=t=out:st=${(d - 2.5).toFixed(2)}:d=2.5,volume=0.85[a]`,
  '-map', '[v]', '-map', '[a]', '-t', d.toFixed(3), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out]);
ff(['-i', fr[Math.min(fr.length - 1, 60)].f, '-vf', 'scale=1080:1920', '-q:v', '3', resolve('salida', 'braindy-general.jpg')]);
rmSync(dir, { recursive: true, force: true });
console.log('ok general', d.toFixed(1) + ' s', P_count());
function P_count() { return `${pieces.length} piezas`; }
