import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Post-processes Expo's `dist/` web export into a fully offline-capable PWA:
 * 1. Copies `public/` (manifest.json + icons) into `dist/`.
 * 2. Updates `dist/index.html` with relative paths and iOS/Android/macOS PWA meta tags.
 * 3. Generates `dist/sw.js` with a versioned, content-hashed precache list of all `dist/` assets.
 */

const rootDir = process.cwd();
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  console.error('ERROR: dist/index.html not found. Run `npx expo export --platform web` first.');
  process.exit(1);
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function walkFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, baseDir));
    } else {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      results.push(rel);
    }
  }
  return results;
}

// 1. Ensure manifest & icons exist in dist/
copyDir(publicDir, distDir);

// 2. Patch dist/index.html for relative hosting (root OR subpath like GitHub Pages) & PWA meta tags
let html = fs.readFileSync(indexPath, 'utf8');

// Make Expo's absolute asset URLs relative so subpath deployments work seamlessly
html = html
  .replace(/href="\/favicon\.ico"/g, 'href="./favicon.ico"')
  .replace(/src="\/_expo\//g, 'src="./_expo/')
  .replace(/href="\/_expo\//g, 'href="./_expo/');

// Improve viewport for iPhone notch / safe-area insets
html = html.replace(
  /<meta name="viewport"[^>]*>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, shrink-to-fit=no" />'
);

const pwaTags = [
  '    <meta name="theme-color" content="#2563EB" />',
  '    <meta name="description" content="Classic Sudoku (Easy to Expert) and Math/Killer Sudoku with sum cages. Works offline." />',
  '    <meta name="apple-mobile-web-app-capable" content="yes" />',
  '    <meta name="apple-mobile-web-app-status-bar-style" content="default" />',
  '    <meta name="apple-mobile-web-app-title" content="Sudoku" />',
  '    <meta name="mobile-web-app-capable" content="yes" />',
  '    <link rel="manifest" href="./manifest.json" />',
  '    <link rel="apple-touch-icon" sizes="180x180" href="./icons/apple-touch-icon.png" />',
].join('\n');

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${pwaTags}\n  </head>`);
}

fs.writeFileSync(indexPath, html, 'utf8');

// 3. Build deterministic precache list & content hash for dist/sw.js
const allFiles = walkFiles(distDir)
  .filter((f) => f !== 'sw.js' && f !== 'metadata.json' && !f.endsWith('.map') && !f.endsWith('.icns'))
  .sort();

const hash = crypto.createHash('sha256');
for (const rel of allFiles) {
  hash.update(rel);
  hash.update(fs.readFileSync(path.join(distDir, rel)));
}
const version = hash.digest('hex').slice(0, 10);
const cacheName = `sudoku-pwa-${version}`;
const precacheUrls = ['./', ...allFiles.map((f) => `./${f}`)];

const swSource = `// Auto-generated offline-first service worker for Sudoku & Math Sudoku
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests: serve cached index.html offline, refresh online
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Static assets: cache-first, fallback to network and update cache
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
`;

fs.writeFileSync(path.join(distDir, 'sw.js'), swSource, 'utf8');

console.log(`PWA ready in dist/ (cache: ${cacheName}, precached ${precacheUrls.length} URLs)`);
