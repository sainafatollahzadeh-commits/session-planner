// Service worker: اپ را برای استفادهٔ آفلاین نگه می‌دارد.
// اول از حافظه می‌دهد تا بدون اینترنت هم فوری باز شود، و در پس‌زمینه نسخهٔ تازه را می‌گیرد.
const CACHE = 'session-planner-v11';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter(k => k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if (old.length) {                       // this was an update, not a first install
      const list = await self.clients.matchAll({ type: 'window' });
      list.forEach(c => c.postMessage({ type: 'updated' }));
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  // Only our own files. Requests to the account server pass straight through.
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)));
        }
        return res;
      });
      if (hit) {
        e.waitUntil(net.catch(() => {}));   // refresh in the background for next time
        return hit;
      }
      return net.catch(() => caches.match('index.html'));
    })
  );
});
