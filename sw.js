// Etere / WebRadio: tiene in cache l'app per aprirla anche offline.
// Gli stream e l'archivio radio passano sempre dalla rete.
// IMPORTANTE: sullo stesso dominio (andreaglightburn.github.io) ci sono altre app con le loro cache:
// questo service worker cancella SOLO le proprie cache (prefisso webradio- e la vecchia etere-v1.1).
const PREFIX = 'webradio-';
const CACHE = PREFIX + '1.7.1';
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
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin) return;   // archivio radio, stream, podcast: sempre rete, mai cache
  // solo i file dentro lo scope di questa app
  if (!u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  // audio e richieste parziali (Range) non passano dalla cache
  if (req.headers.has('range') || /\.(mp3|aac|ogg|opus|m3u8?|pls|ts|mp4|webm)$/i.test(u.pathname)) return;
  const nav = req.mode === 'navigate';
  const shell = nav && /\/(index\.html)?$/.test(u.pathname);   // la pagina dell'app, con o senza index.html
  // rete prima, cache se offline: così gli aggiornamenti arrivano subito
  e.respondWith(fetch(req).then(r => {
    // si conservano solo risposte complete e valide (niente errori 404/500, risposte parziali o opache)
    if (r.status === 200 && r.type === 'basic') {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(shell ? './index.html' : req, copy)).catch(() => {});
    }
    return r;
  }).catch(() => caches.match(shell ? './index.html' : req, { ignoreSearch: nav }).then(r => {
    if (r) return r;
    // la pagina di riserva solo per le navigazioni; per script, immagini, dati: errore vero, non HTML
    if (nav) return caches.match('./index.html').then(x => x || Response.error());
    return Response.error();
  })));
});
