// Etere / WebRadio: tiene in cache l'app per aprirla anche offline.
// Gli stream e l'archivio radio passano sempre dalla rete.
// IMPORTANTE: sullo stesso dominio (andreaglightburn.github.io) ci sono altre app con le loro cache:
// questo service worker cancella SOLO le proprie cache (prefisso webradio- e la vecchia etere-v1.1).
const PREFIX = 'webradio-';
const CACHE = PREFIX + '1.3.1';
const LEGACY = ['etere-v1.1'];
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(n => n !== CACHE && (n.startsWith(PREFIX) || LEGACY.includes(n)))
    .map(n => caches.delete(n)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // solo i file dentro lo scope di questa app
  if (!u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // rete prima, cache se offline: così gli aggiornamenti arrivano subito
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
