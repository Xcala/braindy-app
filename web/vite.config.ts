import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type Rollup } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Release id for error reports: the CI commit when there is one, else the build time.
process.env.VITE_RELEASE ??= process.env.GITHUB_SHA?.slice(0, 7) ?? new Date().toISOString().slice(0, 16);

/** Pages a client never opens from inside the app: they are fetched when visited, not saved ahead on every phone. */
const ON_DEMAND = /\/src\/(pages\/(admin\/|Public)|wrap\/AdminWrap|proposals\/cases\/)/;

/** Scripts and stylesheets of the shell and the client's pages, following each file's imports. */
function clientFiles(bundle: Rollup.OutputBundle): Set<string> {
  const seen = new Set<string>();
  const visit = (name: string) => {
    const c = bundle[name];
    if (!c || c.type !== 'chunk' || seen.has(name)) return;
    seen.add(name);
    c.viteMetadata?.importedCss.forEach((f) => seen.add(f));
    c.imports.forEach(visit);
    for (const d of c.dynamicImports) {
      const to = bundle[d];
      if (to?.type === 'chunk' && !ON_DEMAND.test((to.facadeModuleId ?? '').replace(/\\/g, '/'))) visit(d);
    }
  };
  for (const [name, c] of Object.entries(bundle)) if (c.type === 'chunk' && c.isEntry) visit(name);
  return seen;
}

/**
 * Emits /sw.js (template in pwa/sw.js) with this build's app shell: the page, the manifest, the icons,
 * the client's pages, the stylesheet, and the Latin woff2 fonts. Admin pages, public links and other font subsets
 * load on demand.
 */
function serviceWorker(): Plugin {
  return {
    name: 'braindy-sw',
    apply: 'build',
    generateBundle: {
      // After Vite drops the empty script of the styles group: one missing file in the list makes the whole install fail.
      order: 'post',
      handler(_, bundle) {
        const pages = clientFiles(bundle);
        const files = Object.keys(bundle).filter((f) => pages.has(f) || f.endsWith('.css') || /-latin-\d+-normal-[^.]+\.woff2$/.test(f));
        const shell = ['/index.html', '/site.webmanifest', '/icon-192.png', '/icon-512.png', '/favicon.svg', ...files.map((f) => `/${f}`)];
        const version = createHash('sha256').update(files.sort().join('|')).digest('hex').slice(0, 12);
        const source = readFileSync(new URL('./pwa/sw.js', import.meta.url), 'utf8')
          .replace('__VERSION__', version)
          .replace('__PRECACHE__', JSON.stringify(shell));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
      },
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
    // One stylesheet, always in the order of src/styles/order.ts: split by page, rules would win or lose depending on which page
    // opened first. `includeDependenciesRecursively: false` keeps the group to the stylesheets themselves.
    build: {
      cssCodeSplit: false,
      rolldownOptions: { output: { codeSplitting: { includeDependenciesRecursively: false, groups: [{ name: 'styles', test: /\.css$/, priority: 100 }] } } },
      ...(demo ? { outDir: 'dist-demo' } : {}),
    },
  };
});
