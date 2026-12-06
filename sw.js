// Service worker : l'app et le contenu restent disponibles hors ligne.
// Stratégie « réseau d'abord » : on récupère toujours la dernière version du contenu,
// et on retombe sur le cache sans connexion.
const CACHE = 'medilearn-v1';
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/store.js', 'js/srs.js', 'js/markdown.js', 'js/content.js',
  'content/index.json', 'content/methode.md', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request)),
  );
});
