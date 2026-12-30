/* =====================================================================
 *  MonMa — sw.js (service worker)
 *  Keeps the app shell available offline. Data requests to Apps Script
 *  are never cached (they go straight to the network).
 *  ► When you upload a new version of any file, bump VERSION below.
 * ===================================================================== */
const VERSION = 'monma-v1.5.0';
const SHELL = [
  './', './index.html', './styles.css', './app.js', './analytics.js', './capture.js', './config.js', './demo.js', './manifest.webmanifest',
  './chart.umd.min.js', './plus-jakarta-sans.woff2',
  './monma-blue-192.png', './monma-blue-512.png', './monma-blue-maskable-512.png', './monma-blue-apple.png', './monma-blue-32.png', './shortcut-blue-voice.png', './shortcut-blue-receipt.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(req, fallbackUrl) {
  return fetch(req)
    .then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(fallbackUrl || req, copy)); }
      return res;
    })
    .catch(() => caches.match(fallbackUrl || req, { ignoreSearch: true }));
}

function staleWhileRevalidate(req) {
  return caches.match(req).then((cached) => {
    const net = fetch(req)
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return res; })
      .catch(() => cached);
    return cached || net;
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // API calls (POST) → network only
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;         // other sites → untouched
  if (req.mode === 'navigate') { e.respondWith(networkFirst(req, './index.html')); return; }
  if (url.pathname.endsWith('/config.js')) { e.respondWith(networkFirst(req)); return; }
  e.respondWith(staleWhileRevalidate(req));
});
