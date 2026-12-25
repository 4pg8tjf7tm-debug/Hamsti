// Deja el juego disponible sin conexión. Los archivos con nombre único se guardan; la página se pide siempre primero a la red,
// para que las actualizaciones lleguen solas. No toca la partida: esa vive en otro almacén.
const CACHE = 'hamster-app-v3';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './logo.webp', './manifest.webmanifest', './icon-180.png'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('hamster-app-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/__copia/')) return;
  const put = (r) => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(e.request.mode === 'navigate' ? './' : e.request, k)); } return r; };
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).then(put).catch(() => caches.match('./'))); return; }
  if (u.pathname.includes('/assets/')) { e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then(put))); return; }
  e.respondWith(fetch(e.request).then(put).catch(() => caches.match(e.request)));
});
