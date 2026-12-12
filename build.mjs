// Offline build: bundles React + the app with esbuild and compiles Tailwind v4 CSS.
// Output: dist/index.html (standalone page) and dist/fragment.html (for embedding).
import { build, transform } from '/opt/npm-tools/node_modules/esbuild/lib/main.js';
import { compile } from '/opt/npm-tools/node_modules/tailwindcss/dist/lib.mjs';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname);
const twDir = '/opt/npm-tools/node_modules/tailwindcss';
const srcDir = path.join(root, 'src');
const used = ['App', 'main', 'data', 'store', 'ui', 'nav', 'runner', 'activities', 'tutor', 'pages1', 'pages2', 'pages3'];

const js = await build({
  entryPoints: [path.join(srcDir, 'main.tsx')], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020',
  nodePaths: ['/opt/npm-tools/node_modules'], define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', loader: { '.tsx': 'tsx', '.ts': 'ts' },
});
const code = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const compiler = await compile(css, {
  base: root,
  loadStylesheet: async (id, base) => {
    const f = id.startsWith('tailwindcss/') ? path.join(twDir, id.slice('tailwindcss/'.length)) : path.resolve(base, id);
    return { content: fs.readFileSync(f, 'utf8'), base: path.dirname(f), path: f };
  },
});
const cand = new Set();
for (const n of used) for (const ext of ['.ts', '.tsx']) {
  const f = path.join(srcDir, n + ext);
  if (fs.existsSync(f)) for (const m of fs.readFileSync(f, 'utf8').matchAll(/[^\s"'`<>={},;\\]+/g)) cand.add(m[0]);
}
['sr-only', 'not-sr-only'].forEach((c) => cand.add(c));
const out = await transform(compiler.build([...cand]), { loader: 'css', minify: true });

const head = `<title>LingoWorld</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Sora:wght@600;700;800&display=swap">
<style>${out.code}</style>`;
const body = `<div id="root"></div>\n<script>${code}</script>`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/fragment.html'), `${head}\n${body}\n`);
// Standalone page = installable PWA (iOS "Add to Home Screen", Android "Install app").
const pwaHead = `<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#6C4DF6"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="LingoWorld"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}</style>`;
const sw = `<script>if('serviceWorker' in navigator && location.protocol.startsWith('http')){addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}</script>`;
fs.writeFileSync(path.join(root, 'dist/index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">${pwaHead}${head}</head><body>${body}${sw}</body></html>`);
for (const f of fs.readdirSync(path.join(root, 'pwa'))) fs.copyFileSync(path.join(root, 'pwa', f), path.join(root, 'dist', f));
console.log('js', (code.length / 1024).toFixed(0) + 'KB', 'css', (out.code.length / 1024).toFixed(0) + 'KB');
