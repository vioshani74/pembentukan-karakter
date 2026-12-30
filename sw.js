const SCOPE = new URL(self.registration.scope);
const CACHE_PREFIX = 'hab-karakter-kp2027-' + SCOPE.pathname + '-';
const CACHE_NAME = CACHE_PREFIX + 'v3';
const APP_PAGE = new URL('index.html', SCOPE).href;
const ASSETS = ['index.html', 'manifest.json', 'icon-192.png', 'icon-512.png']
  .map(path => new URL(path, SCOPE).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== SCOPE.origin) return;

  if (event.request.mode === 'navigate' &&
    (url.pathname === SCOPE.pathname || url.pathname === new URL(APP_PAGE).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request);
        if (response.ok && !url.search) {
          await cache.put(APP_PAGE, response.clone()).catch(() => {});
        }
        return response;
      } catch (error) {
        return await cache.match(APP_PAGE) ||
          new Response('Hab Karakter belum tersedia luar talian.', { status: 503 });
      }
    })());
  } else if (ASSETS.includes(url.href)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(event.request) || fetch(event.request);
    })());
  }
});
