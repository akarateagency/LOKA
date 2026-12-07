// Post-traitement de l'export web Expo pour en faire une PWA installable.
// Lancé après `expo export --platform web` (voir le script "build:web" du
// package.json). Idempotent : réexécutable sans dupliquer les injections.
import { promises as fs } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const webSrc = path.join(root, 'web');

async function copyDir(src, destDir) {
  await fs.mkdir(destDir, { recursive: true });
  for (const entry of await fs.readdir(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(destDir, entry.name);
    if (entry.isDirectory()) await copyDir(s, d);
    else await fs.copyFile(s, d);
  }
}

async function main() {
  // 1. manifest.json + sw.js à la racine de dist, icônes sous dist/pwa/
  await fs.copyFile(path.join(webSrc, 'manifest.json'), path.join(dist, 'manifest.json'));
  await fs.copyFile(path.join(webSrc, 'sw.js'), path.join(dist, 'sw.js'));
  await copyDir(path.join(webSrc, 'pwa'), path.join(dist, 'pwa'));

  // 2. Injection dans index.html (une seule fois)
  const indexPath = path.join(dist, 'index.html');
  let html = await fs.readFile(indexPath, 'utf8');

  if (!html.includes('rel="manifest"')) {
    const head = `
    <meta name="theme-color" content="#F34D18" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Loka" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/pwa/icon-192.png" />
  </head>`;
    html = html.replace('</head>', head);
  }

  if (!html.includes('serviceWorker.register')) {
    const sw = `
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', function () {
          navigator.serviceWorker.register('/sw.js').catch(function () {});
        });
      }
    </script>
  </body>`;
    html = html.replace('</body>', sw);
  }

  await fs.writeFile(indexPath, html);
  console.log('[postbuild-pwa] manifest, service worker et icônes injectés dans dist/');
}

main().catch((e) => {
  console.error('[postbuild-pwa] échec:', e);
  process.exit(1);
});
