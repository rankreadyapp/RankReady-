// Offline support: uses the newest files when online and saved copies when not.
const CACHE = 'rankready-v1';
const SHELL = ['./', 'index.html', 'style.css', 'config.js', 'xlsx-reader.js', 'auth.js', 'app.js', 'manifest.webmanifest',
  'skyline.jpg', 'opensans.woff', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'decks.txt'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^rankready-v/.test(k) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = url.origin + url.pathname;
    const fresh = fetch(e.request.mode === 'navigate' ? e.request : new Request(e.request, { cache: 'no-cache' }))
      .then(async res => { if (res.ok) await cache.put(key, res.clone()); return res; });
    const saved = await cache.match(key);
    if (!saved) return fresh;
    const slow = new Promise(r => setTimeout(() => r(saved), 3000));
    e.waitUntil(fresh.catch(() => {}));
    return Promise.race([fresh.catch(() => saved), slow]);
  })());
});
