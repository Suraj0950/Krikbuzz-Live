/* Krikbuzz Live service worker: app shell, offline scorecard and wicket notifications. */
const CACHE = 'krikbuzz-v1';
const SHELL = ['/', '/manifest.json', '/icons/icon.svg'];
/** Public, read-only endpoints that make up the offline scorecard. Nothing user-specific is cached. */
const OFFLINE_API = /^\/api\/matches\/[^/]+(\/commentary)?$/;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, cacheKey) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(cacheKey);
    if (!cached) throw error;
    return cached;
  }
}

/** Marks cached answers so the page can say that the score is not live. */
async function offlineApi(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) {
      const headers = new Headers({ 'Content-Type': 'application/json', 'X-Krik-Cached-At': new Date().toISOString() });
      await cache.put(request.url, new Response(await response.clone().blob(), { headers }));
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request.url);
    if (!cached) throw error;
    return cached;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (OFFLINE_API.test(url.pathname) && !url.searchParams.has('before')) event.respondWith(offlineApi(request));
  else if (url.origin !== self.location.origin) return;
  else if (request.mode === 'navigate') event.respondWith(networkFirst(request, '/'));
  else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(request));
});

self.addEventListener('push', (event) => {
  const { title, body, tag, url } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(title, { body, tag, renotify: true, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url } }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((windows) => {
      const open = windows.find((client) => client.url.startsWith(target));
      return open ? open.focus() : self.clients.openWindow(target);
    }),
  );
});
