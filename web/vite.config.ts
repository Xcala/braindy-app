import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Release id for error reports: the CI commit when there is one, else the build time.
process.env.VITE_RELEASE ??= process.env.GITHUB_SHA?.slice(0, 7) ?? new Date().toISOString().slice(0, 16);

/**
 * Emits /sw.js (template in pwa/sw.js) with this build's app shell: the page, the manifest, the icons,
 * every script and stylesheet, and the Latin woff2 fonts. Other font subsets load on demand.
 */
function serviceWorker(): Plugin {
  return {
    name: 'braindy-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f) || /-latin-\d+-normal-[^.]+\.woff2$/.test(f));
      const shell = ['/index.html', '/site.webmanifest', '/icon-192.png', '/icon-512.png', '/favicon.svg', ...files.map((f) => `/${f}`)];
      const version = createHash('sha256').update(files.sort().join('|')).digest('hex').slice(0, 12);
      const source = readFileSync(new URL('./pwa/sw.js', import.meta.url), 'utf8')
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(shell));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

/**
 * Demo build (vite build --mode demo, 2026-12-01): the whole app on the made-up brand «Aurora Café», for anyone to explore
 * without signing in. Firebase is swapped for in-memory copies (src/demo) and the media in demo/media is served at
 * /demo-media/. Nothing reaches the real project or the API.
 */
function demoMedia(): Plugin {
  const dir = new URL('./demo/media/', import.meta.url);
  const type = (f: string) => ({ jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', html: 'text/html; charset=utf-8' } as Record<string, string>)[f.split('.').pop()!] ?? 'application/octet-stream';
  return {
    name: 'braindy-demo-media',
    configureServer(server) {
      server.middlewares.use('/demo-media', (req, res) => {
        const f = decodeURIComponent((req.url ?? '').split('?')[0]!.replace(/^\//, ''));
        try { res.setHeader('Content-Type', type(f)); res.end(readFileSync(new URL(f, dir))); } catch { res.statusCode = 404; res.end(); }
      });
    },
    generateBundle() {
      for (const f of readdirSync(dir)) this.emitFile({ type: 'asset', fileName: `demo-media/${f}`, source: readFileSync(new URL(f, dir)) });
    },
  };
}

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  const swap = (m: string) => fileURLToPath(new URL(`./src/demo/${m}.ts`, import.meta.url));
  return {
    plugins: [react(), tailwindcss(), serviceWorker(), ...(demo ? [demoMedia()] : [])],
    server: { port: demo ? 5177 : 5173 },
    define: demo ? { 'import.meta.env.VITE_DEMO': JSON.stringify('1') } : {},
    resolve: demo ? { alias: [
      { find: /^firebase\/firestore$/, replacement: swap('firestore') },
      { find: /^firebase\/auth$/, replacement: swap('auth') },
      { find: /^firebase\/app$/, replacement: swap('app') },
      { find: /^firebase\/app-check$/, replacement: swap('appCheck') },
    ] } : {},
    build: demo ? { outDir: 'dist-demo' } : {},
  };
});
