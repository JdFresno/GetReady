// GetReady iPhone PWA v4.1 — caché offline de la propia app.
// Caché renovada con el indicador de trabajo (busy) para que la
// PWA instalada recoja index/styles/app nuevos; el logo del
// indicador (icons/icon-192.png) ya viajaba en la caché.
const CACHE = 'getready-iphone-v4.1-indicador-trabajo';
const ASSETS = ['./','./index.html','./styles.css','./mobility.js','./data.js','./poses.js','./guides.js','./app.js',
  './manifest.webmanifest','./icons/apple-touch-icon.png','./icons/icon-192.png',
  './icons/icon-512.png','./icons/icon-maskable-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request, {ignoreSearch:true}).then(hit => {
    const net = fetch(event.request).then(res => {
      if (res && res.ok && new URL(event.request.url).origin === self.location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(event.request, copy));
      }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
