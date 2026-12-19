// Builds docs/index.html (GitHub Pages) from src/Index.html (Apps Script),
// so both versions of the app always run the same code.
// Run with: npm run build:pages
import { readFileSync, writeFileSync } from 'node:fs';

const src = readFileSync('src/Index.html', 'utf8');

const pwa = `<meta name="theme-color" content="#1f2b29">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Kantinepot">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<script src="config.js"></script>
<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))</script>`;

if (!src.includes('<!--PWA-->')) throw new Error('Marker <!--PWA--> not found in src/Index.html');

const out = src
  .replace('<meta name="viewport" content="width=device-width,initial-scale=1">',
           '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">')
  .replace('<!--PWA-->', pwa);

writeFileSync('docs/index.html',
  '<!-- Generated from src/Index.html by scripts/build-pages.mjs. Edit src/Index.html, not this file. -->\n' + out);
console.log('docs/index.html written');
