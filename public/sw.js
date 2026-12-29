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
      return offlinePage(cache);
    }

    return new Response('Offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

// つながっていなくて、前に開いたこともないページ: そのことを伝え、いま読める作品を並べる
async function offlinePage(cache) {
  const works = [];
  try {
    const seen = new Set();
    for (const request of (await cache.keys()).reverse()) {
      const { pathname, search } = new URL(request.url);
      if (search || seen.has(pathname) || !/^\/work\/[^/]+\/read$/.test(pathname)) continue;
      seen.add(pathname);
      const html = await (await cache.match(request)).text();
      const title = /<title>(『[^』]+』)[^<]*? — ([^｜<]+)｜/.exec(html);
      if (title) works.push(`<li><a href="${pathname}">${title[1]}<small>${title[2]}</small></a></li>`);
      if (works.length >= 20) break;
    }
  } catch (error) {
    // 並べられなくても、つながっていないことは伝える
  }
  // ホーム画面から開いたひとふみには「戻る」がないので、最初のページへ帰れるようにする
  const home = (await cache.match('/').catch(() => null)) ? '<a class="home" href="/">最初のページへ</a>' : '';
  const list = works.length
    ? `<h2>いま読める作品</h2><ul>${works.join('')}</ul>`
    : '';
  const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>つながっていません | ひとふみ</title><style>
:root{color-scheme:light dark;--g:#fff;--i:#111;--m:#6b6b68;--l:#e4e4e0}
@media(prefers-color-scheme:dark){:root{--g:#0f0f0e;--i:#f1f1ed;--m:#9d9d98;--l:#2a2a28}}
body{margin:0;background:var(--g);color:var(--i);font-family:"Hiragino Sans","Noto Sans JP",sans-serif;line-height:1.9}
main{max-width:560px;margin:0 auto;padding:72px 20px 48px}
h1{font-size:24px;line-height:1.5;margin:0 0 12px}h2{font-size:15px;margin:48px 0 0}p{margin:0;font-size:15px;color:var(--m)}
button{margin-top:28px;min-height:48px;padding:0 24px;border:0;border-radius:999px;background:var(--i);color:var(--g);font:700 15px/1 inherit;font-family:inherit}
ul{list-style:none;margin:12px 0 0;padding:0}li{border-top:1px solid var(--l)}a{display:block;padding:14px 0;color:inherit;text-decoration:none;font-size:16px;font-weight:700}.home{display:inline-block;margin:0 0 0 20px;padding:4px 0;font-size:14px;border-bottom:1px solid var(--l)}small{margin-left:8px;font-size:12px;font-weight:400;color:var(--m)}
</style></head><body><main><h1>インターネットに<br>つながっていません</h1><p>つながったら、もう一度ひらいてください。</p><button type="button" onclick="location.reload()">もう一度ひらく</button>${home}${list}</main></body></html>`;
  return new Response(html, { status: 503, statusText: 'Service Unavailable', headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

// 読んでいる作品のページを、つながっていないときも開けるように残す（読書画面から知らせが来る）。
// サイトの中のリンクで開いたときは、ページそのもの（HTML）を読み込まないので、ここで取っておく
const KEEP_FOR = 7 * 24 * 60 * 60 * 1000;
const MAX_RSC = 150;

async function keepPage(path) {
  const cache = await caches.open(CACHE_VERSION);
  const kept = await cache.match(path);
  if (!kept || !(Date.now() - Date.parse(kept.headers.get('date')) < KEEP_FOR)) {
    const response = await fetch(path);
    if (!response.ok || response.redirected) return;
    // ページが使う部品を先に残す（部品が足りないと、本文が出ないことがある）
    const html = await response.clone().text();
    const parts = new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) || []);
    await Promise.all([...parts].map(async (part) => {
      if (await cache.match(part)) return;
      const file = await fetch(part);
      if (!file.ok) throw new Error(part);
      await cache.put(part, file);
    }));
    await cache.put(path, response);
  }
  // 中の移動のためのデータ（_rsc）は開くたびに増えるので、新しいものだけにする
  const moves = (await cache.keys()).filter((request) => new URL(request.url).searchParams.has('_rsc'));
  await Promise.all(moves.slice(0, -MAX_RSC).map((request) => cache.delete(request)));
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
  if (event.data && event.data.type === 'KEEP_PAGE' && /^\/work\/[A-Za-z0-9_-]+\/read$/.test(event.data.path)) {
    // 残せなくても、読むのには困らない
    event.waitUntil(keepPage(event.data.path).catch(() => {}));
  }
});
