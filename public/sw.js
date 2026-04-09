// Service Worker for ひとふみ PWA v9
// Strategy: Network-first for HTML/data (always fresh), Cache-first for hashed assets
// iOS Safari PWA stability fix: avoid stale HTML that causes hydration mismatches

const CACHE_VERSION = 'hitofumi-v9';

// Install: activate immediately, no precache (let pages cache on visit)
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

// Activate: clean up old caches, claim clients
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_VERSION)
          .map((name) => caches.delete(name))
      );
    }).then(() => {
      return self.clients.claim();
    })
  );
});

// Fetch handler
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET, cross-origin, API routes
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Next.js build assets (_next/static/*): Cache-first (content-hashed, immutable)
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Static assets (fonts, images): Cache-first with background update
  if (isImmutableAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Everything else (HTML, JSON data, _next/data): Network-first
  // This ensures iOS Safari PWA always gets fresh content
  event.respondWith(networkFirst(request));
});

// Network-First: try network, fall back to cache
async function networkFirst(request) {
  const cache = await caches.open(CACHE_VERSION);

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      // Update cache in background
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    // Network failed — try cache
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }

    // Offline fallback for navigation
    if (request.mode === 'navigate') {
      const fallback = await cache.match('/');
      if (fallback) return fallback;
    }

    return new Response('Offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

// Cache-First: for immutable content-hashed assets only
async function cacheFirst(request) {
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_VERSION);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    return new Response('Offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

// Only truly immutable assets (hashed filenames, fonts)
function isImmutableAsset(pathname) {
  return /\.(woff|woff2|ttf|otf|eot)$/i.test(pathname);
}

// Handle messages from clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
