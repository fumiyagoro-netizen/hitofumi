// Service Worker for ひとふみ PWA v9
// Strategy: Network-first for HTML/data (always fresh), Cache-first for hashed assets (1 copy per font file)
// iOS Safari PWA stability fix: avoid stale HTML that causes hydration mismatches
// 例外は、起動のときのトップだけ。前のトップを、前の部品と一式で出す（「起動」の説明を見る）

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
    }).then(() => {
      // 入れ替わったら、次の起動で出すトップを用意する。ここで待つと、その間の通信が全部止まるので、自分あての知らせにして別に動かす
      self.registration.active?.postMessage({ type: 'KEEP_TOP' });
    }).catch(() => {})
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

  // たまった控えの片づけ（起動のじゃまをしないように、少し待ってから始める）
  event.waitUntil(tidyLater());

  // 部品（/_next/static/ と書体）: 控えが先
  if (isPart(url.pathname)) {
    event.respondWith(partFirst(event));
    return;
  }

  // トップ: 起動のときだけ、前のトップを先に出す（ほかのサイトに埋め込まれたときは出さない）
  if (request.mode === 'navigate' && request.destination === 'document' && url.pathname === '/' && !url.search) {
    event.respondWith(topPage(event));
    return;
  }

  // Everything else (HTML, JSON data, _next/data): Network-first
  // This ensures iOS Safari PWA always gets fresh content
  event.respondWith(networkFirst(event));
});

// 返事を待たせずに、控えを書く
function putLater(event, key, response) {
  const done = caches.open(CACHE_VERSION).then((cache) => cache.put(key, response)).catch(() => {});
  try {
    event.waitUntil(done);
  } catch (error) {
    // 返事が先に済んでいたら、待ってもらえない。書くのは続ける
  }
}

// Network-First: try network, fall back to cache
// 控えを開くのは、通信のあと。控えが多いと開くだけで何秒もかかり、その間ページが白いままになる
async function networkFirst(event) {
  const { request } = event;

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      // Update cache in background
      const copy = networkResponse.clone();
      putLater(event, request, copy);
    }
    return networkResponse;
  } catch (error) {
    // Network failed — try cache
    const cache = await caches.open(CACHE_VERSION);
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

// --- 起動 ---
// ホーム画面から開くと、トップが届くまで白いままになる。公開のすぐあとは、CSS（圧縮して300KB）まで届かないと何も出ない。
// だから、前に開いたときのトップを、使う部品と一式で残しておき、起動ではそれを先に出す。新しいトップは裏で取り、次の起動から使う。
// ページだけ前の物にすると、部品が合わずに動かなくなる。残すのは、部品が全部そろってから。出すのも、全部あるときだけ。
// サイトの中から移ってきたとき（referrer がある）は、いつも通信が先。
const TOP = '/__sw/top';
const TOP_KEEP_FOR = 30 * 24 * 60 * 60 * 1000;

async function topPage(event) {
  const { request } = event;
  const fresh = fetch(request).then((response) => {
    if (!response.ok) throw response;
    return response;
  });
  // 通信が先に着いても、控えを少し待つ（新しいトップは、新しい CSS が届くまで白い。部品も同じ控えから出すので、待っても損はない）。
  // 控えが多くて開くのに何秒もかかる端末では、待たずに通信を使う
  const kept = request.referrer ? Promise.resolve(undefined) : findTop().catch(() => undefined);
  const top = await Promise.race([kept, fresh.then(() => wait(PATIENCE), () => kept)]);

  if (top) {
    // 次の起動のために、裏で新しくする。Chrome は、先に返事をすると、もとの通信を取り消すので、取り直す
    const next = fresh.catch((failed) => (failed instanceof Response ? failed : fetch('/')));
    event.waitUntil(next.then(keepTop).catch(() => {}));
    return top;
  }

  try {
    const response = await fresh;
    const copy = response.clone();
    // 画面が自分で部品を取っている間は、同じ物を二重に取らない
    event.waitUntil(wait(3000).then(() => keepTop(copy)).catch(() => {}));
    return response;
  } catch (failed) {
    if (failed instanceof Response) return failed;
    const cache = await caches.open(CACHE_VERSION);
    return (await cache.match('/')) || offlinePage(cache);
  }
}

async function findTop() {
  const cache = await caches.open(CACHE_VERSION);
  const top = await cache.match(TOP);
  if (!top || !(Date.now() - Number(top.headers.get('x-kept-at')) < TOP_KEEP_FOR)) return undefined;
  const parts = top.headers.get('x-parts').split(' ');
  const found = await Promise.all(parts.map(async (part) => (await cache.keys(part)).length > 0));
  return found.every(Boolean) ? top : undefined;
}

async function keepTop(response) {
  if (!response.ok || response.redirected) return;
  const cache = await caches.open(CACHE_VERSION);
  await cache.put('/', response.clone());
  const html = await response.text();
  const parts = await keepParts(cache, html);
  // data-kept: 前のトップだと画面に知らせる（日が変わっていたら、今日の一文を選び直す）。
  // data-returning: 今日の一文を、決まるまで出さない（globals.css）
  await cache.put(TOP, new Response(html.replace('<html ', '<html data-kept="" data-returning="" '), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'x-kept-at': String(Date.now()), 'x-parts': parts.join(' ') },
  }));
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
    await keepParts(cache, await response.clone().text());
    await cache.put(path, response);
  }
}

// ページが使う部品を、全部残す。1つでも取れなければ失敗にする
async function keepParts(cache, html) {
  const parts = new Set(html.match(/\/_next\/static\/[^"'\\ )]+/g) || []);
  return Promise.all([...parts].map(async (part) => {
    const key = partKey(new URL(part, self.location.origin));
    if (!(await cache.match(key))) {
      const file = await fetch(part);
      if (!file.ok) throw new Error(part);
      await cache.put(key, file);
    }
    return key;
  }));
}

// --- 部品（/_next/static/ と書体） ---
// 公開のたびに、部品の番地に付く印（?dpl=…）が変わる。書体を印ごと控えると、中身の同じ部品が公開のたびに千個ずつ積もり、
// iPhone では、控えが3万個になると、開くだけで4秒かかった（2027-01-02）。だから書体は、印を外した番地で1つだけ控える。
// JS と CSS は、印ごと控える。名前が同じなら中身も同じ、とは言えない（本番の turbopack-….js には、公開のときに Vercel が
// 印の入った数行を書き足す）。古い物を使い続けないように、公開ごとに取り直す。数は1回の公開で20個ほど。

function isPart(pathname) {
  return pathname.startsWith('/_next/static/') || isFont(pathname);
}

function isFont(pathname) {
  return /\.(woff|woff2|ttf|otf|eot)$/i.test(pathname);
}

function partKey(url) {
  return isFont(url.pathname) ? url.pathname : url.pathname + url.search;
}

async function findPart(key) {
  return (await caches.open(CACHE_VERSION)).match(key);
}

// 印の違う、同じ名前の部品。通信できず、ほかに出せる物がないときだけ使う（Chrome では、探すのに全部の控えをなめる）
async function findOtherMark(pathname) {
  return (await caches.open(CACHE_VERSION)).match(pathname, { ignoreSearch: true });
}

// 控えを探すのに手間どったら、待たずに通信もする（ブラウザの控えにあれば、すぐ返ってくる）
const PATIENCE = 300;

async function partFirst(event) {
  const { request } = event;
  const url = new URL(request.url);
  const key = partKey(url);
  const kept = findPart(key).catch(() => undefined);
  const soon = await Promise.race([kept, wait(PATIENCE)]);
  if (soon) return soon;

  const fetched = fetch(request).then((response) => {
    if (!response.ok) throw response;
    const copy = response.clone();
    putLater(event, key, copy);
    return response;
  });
  try {
    return await Promise.any([fetched, kept.then((response) => response || Promise.reject(response))]);
  } catch (error) {
    const answer = await fetched.catch((reason) => reason);
    if (answer instanceof Response) return answer;
    const other = await findOtherMark(url.pathname).catch(() => undefined);
    if (other) return other;
    return new Response('Offline', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain' },
    });
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// --- 片づけ ---
// iPhone では、控えを開く時間が個数に比例し（1,700個で0.2秒）、起動がそのぶん遅くなる。だから、使わない物は残さない。
// 消すのは、同じ書体の重なりと、古い移動データと、控えたどのページも使っていない版の JS・CSS だけ。
// ページと、ページが使う部品は消さない（控えた作品が開けなくなる）。
// 途中で止められても、次に開いたときに続きから進む。済んだら、1日は動かない。
const TIDIED = '/__sw/tidied-2';
const TIDY_EVERY = 24 * 60 * 60 * 1000;
let tidying = null;

function tidyLater() {
  if (!tidying) tidying = wait(3000).then(tidy).catch(() => {});
  return tidying;
}

// トップを開いたことがあるのに、起動用の控えがまだないとき（この仕組みが入った直後）に作る
async function firstTop() {
  const cache = await caches.open(CACHE_VERSION);
  if (!(await cache.match('/')) || (await cache.match(TOP))) return;
  await keepTop(await fetch('/'));
}

async function tidy() {
  const cache = await caches.open(CACHE_VERSION);
  const last = await cache.match(TIDIED);
  if (last && Date.now() - Number(await last.text()) < TIDY_EVERY) return;

  // iPhone では、全部の控えを並べるだけで何秒も止まるので、CSS にある名前から1つずつ片づける。
  // Chrome は逆で、名前から探すほうがずっと重い。時間がかかるようなら、ここはやめて下でまとめてやる
  let asked = 0;
  let spent = 0;
  try {
    const top = (await cache.match('/')) || (await fetch('/'));
    for (const css of new Set((await top.text()).match(/\/_next\/static\/[^"'\\ )]+\.css[^"'\\ )]*/g) || [])) {
      const text = await (await fetch(css)).text();
      for (const name of new Set(text.match(/media\/[^"')?]+\.woff2/g) || [])) {
        const pathname = `/_next/static/${name}`;
        const start = Date.now();
        const copies = await cache.keys(pathname, { ignoreSearch: true });
        spent += Date.now() - start;
        asked += 1;
        await keepOne(cache, pathname, copies);
        if (spent > 300 + asked * 15) throw new Error('slow');
      }
    }
  } catch (error) {
    // つながっていないときも、下の片づけはできる
  }

  // 残りの書体と、移動データ
  const requests = await cache.keys();
  const copies = new Map();
  for (const request of requests) {
    const { pathname } = new URL(request.url);
    if (!isFont(pathname)) continue;
    if (!copies.has(pathname)) copies.set(pathname, []);
    copies.get(pathname).push(request);
  }
  for (const [pathname, list] of copies) await keepOne(cache, pathname, list);

  // 中の移動のためのデータ（_rsc）は開くたびに増えるので、新しいものだけにする
  const moves = requests.filter((request) => new URL(request.url).searchParams.has('_rsc'));
  await Promise.all(moves.slice(0, -MAX_RSC).map((request) => cache.delete(request)));

  await dropOldParts(cache, requests);
  await cache.put(TIDIED, new Response(String(Date.now())));
}

// 前の版の JS と CSS を消す。版は、部品の番地の印（?dpl=…）で見分ける
async function dropOldParts(cache, requests) {
  const marked = requests.filter((request) => {
    const { pathname, searchParams } = new URL(request.url);
    return isPart(pathname) && !isFont(pathname) && searchParams.has('dpl');
  });
  const markOf = (request) => new URL(request.url).searchParams.get('dpl');
  // 取ってきたばかりの部品は、使うページがまだ控えに入っていないことがある
  const used = new Set(marked.slice(-60).map(markOf));
  for (const request of requests) {
    const { pathname, searchParams } = new URL(request.url);
    if (isPart(pathname) || searchParams.has('_rsc')) continue;
    const response = await cache.match(request);
    if (!response || !(response.headers.get('content-type') || '').includes('html')) continue;
    for (const [, mark] of (await response.text()).matchAll(/[?&]dpl=([\w-]+)/g)) used.add(mark);
  }
  await Promise.all(marked.filter((request) => !used.has(markOf(request))).map((request) => cache.delete(request)));
}

// 印ごと控えた書体を、印のない1つにまとめる。1つ残してから、ほかを消す
async function keepOne(cache, pathname, requests) {
  const copies = requests.filter((request) => new URL(request.url).search);
  if (!copies.length) return;
  if (!(await cache.match(pathname))) {
    const response = await cache.match(copies[copies.length - 1]);
    if (!response) return;
    await cache.put(pathname, response);
  }
  await Promise.all(copies.map((request) => cache.delete(request)));
}

// Handle messages from clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'KEEP_TOP') {
    event.waitUntil(firstTop().catch(() => {}));
  }
  if (event.data && event.data.type === 'KEEP_PAGE' && /^\/work\/[A-Za-z0-9_-]+\/read$/.test(event.data.path)) {
    // 残せなくても、読むのには困らない
    event.waitUntil(keepPage(event.data.path).catch(() => {}));
  }
});
