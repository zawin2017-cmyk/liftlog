// Liftlog service worker.
// Cache first: the app opens instantly, also without signal in the gym.
// Every request is refreshed in the background; when index.html changed,
// the page gets a message and offers a reload ("Nieuwe versie").
// The cache name follows the visible version in the About text (Liftlog X.Y).
const C = 'liftlog-6.0';
const CORE = [
  './', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png',
  './fonts/barlow-500.woff2', './fonts/barlow-600.woff2',
  './fonts/barlow-condensed-700.woff2', './fonts/barlow-condensed-800.woff2'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(() => self.clients.matchAll({ type: 'window' }))
    .then(cs => cs.forEach(c => c.postMessage({ type: 'liftlog-activated', cache: C }))));
});

const isPage = req => req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);
const stamp = res => res && (res.headers.get('etag') || res.headers.get('last-modified') || res.headers.get('content-length'));
let pending = null; // stamp of a newer index.html that is cached but not yet shown
const notify = () => self.clients.matchAll({ type: 'window' })
  .then(cs => cs.forEach(c => c.postMessage({ type: 'liftlog-update' })));

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'liftlog-check' && pending && e.source) e.source.postMessage({ type: 'liftlog-update' });
});

async function refresh(req, cached) {
  const res = await fetch(req, { cache: 'no-cache' });
  if (!res.ok || new URL(req.url).origin !== location.origin) return res;
  const cache = await caches.open(C);
  // page and start_url share one cache entry, so a reload under either URL sees the new version
  const key = isPage(req) ? './index.html' : req;
  const old = isPage(req) ? await cache.match('./index.html') : cached;
  await cache.put(key, res.clone());
  // compare the page itself, not headers: GitHub Pages may label ./ and ./index.html differently
  const changed = isPage(req) && old && (await old.clone().text()) !== (await res.clone().text());
  if (changed) {
    pending = stamp(res) || 'x';
    // the page that is loading right now is not a client yet: tell it a little later too
    await notify();
    await new Promise(r => setTimeout(r, 2500));
    await notify();
  }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cached = isPage(req)
      ? await caches.match('./index.html')
      : await caches.match(req, { ignoreSearch: true });
    const net = refresh(req, cached);
    if (cached && isPage(req) && pending && (stamp(cached) || 'x') === pending) pending = null;
    if (cached) {
      e.waitUntil(net.catch(() => {}));
      return cached;
    }
    return net;
  })());
});
