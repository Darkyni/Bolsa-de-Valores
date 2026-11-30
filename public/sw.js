const DATA_CACHE = 'finance-data-v1';
const DATA_PREFIXES = [
  '/api/market-data/',
  '/api/economic-indicators',
  '/api/economic-history',
  '/api/funds',
  '/api/opportunities',
];

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('finance-data-') && key !== DATA_CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isPublicDataRequest(request, url) {
  return request.method === 'GET'
    && url.origin === self.location.origin
    && DATA_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))
    && !url.pathname.includes('/private/')
    && !url.searchParams.has('token');
}

async function updateCache(request, cache) {
  const response = await fetch(request);
  if (response.ok && response.status === 200) {
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (!isPublicDataRequest(request, url)) return;

  // Register background work synchronously while the fetch event is active.
  const refresh = caches.open(DATA_CACHE)
    .then((cache) => updateCache(request, cache))
    .catch(() => null);
  event.waitUntil(refresh);

  event.respondWith((async () => {
    const cache = await caches.open(DATA_CACHE);
    const cached = await cache.match(request);

    if (cached) {
      const headers = new Headers(cached.headers);
      headers.set('X-Finance-Cache', 'stale-while-revalidate');
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers,
      });
    }

    const fresh = await refresh;
    if (fresh) return fresh;
    return new Response(JSON.stringify({
      status: 'offline',
      message: 'Sem conexão com a fonte. O último dado válido ainda não está disponível neste dispositivo.',
      results: [],
      indicators: [],
    }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  })());
});
