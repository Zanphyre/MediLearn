// Service worker : l'app et le contenu restent disponibles hors ligne.
// Stratégie « réseau d'abord » : on récupère toujours la dernière version du contenu,
// et on retombe sur le cache sans connexion ou si le réseau est trop lent.
const IMAGES = 'medilearn-images'; // images Wikimedia, conservées d'une version à l'autre
const CACHE = 'medilearn-v5';
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/store.js', 'js/sync.js', 'js/sync-config.js', 'js/sync-merge.js', 'js/sync-ui.js', 'js/srs.js', 'js/markdown.js', 'js/content.js', 'js/nav.js', 'js/fullscreen.js',
  'js/anim/engine.js', 'js/anim/registry.js',
  'js/anim/defs/asthme.js', 'js/anim/defs/conduction-ecg.js', 'js/anim/defs/cycle-cardiaque.js', 'js/anim/defs/echanges-gazeux.js', 'js/anim/defs/glycemie.js', 'js/anim/defs/hemostase.js', 'js/anim/defs/nephron.js', 'js/anim/defs/peristaltisme.js', 'js/anim/defs/pharmacocinetique.js', 'js/anim/defs/pompe-na-k.js', 'js/anim/defs/potentiel-action.js', 'js/anim/defs/propagation.js', 'js/anim/defs/sarcomere.js', 'js/anim/defs/synapse.js', 'js/anim/defs/thermoregulation.js', 'js/anim/defs/ventilation.js',
  'content/index.json', 'content/methode.md', 'manifest.webmanifest', 'icons/icon.svg', 'content/schemas.json', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];

const fresh = (url) => new Request(url, { cache: 'no-cache' });

// Leçons, exercices et schémas : téléchargés dès l'installation, pour réviser hors ligne
// même sans avoir ouvert chaque page. Un fichier absent n'empêche pas l'installation.
async function precacheContent(cache) {
  const json = async (url) => (await cache.match(url)).json();
  const { modules } = await json('content/index.json');
  const { schemas } = await json('content/schemas.json');
  const files = [
    ...modules.flatMap((m) => ['lecon.md', 'exercices.json', 'physiopathologie.md', 'physiopathologie.json'].map((f) => `content/modules/${m.id}/${f}`)),
    ...schemas.map((s) => `assets/schemas/${s.file}`),
  ];
  await Promise.allSettled(files.map((f) => cache.add(fresh(f))));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(CORE.map(fresh)).then(() => precacheContent(c).catch(() => {})))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== IMAGES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Réseau d'abord ; si le réseau échoue ou met plus de 3 secondes, version en cache.
async function networkFirst(e) {
  const cache = await caches.open(CACHE);
  const network = fetch(e.request, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await cache.put(e.request, res.clone());
    return res;
  });
  e.waitUntil(network.catch(() => {}));
  const cached = await cache.match(e.request);
  if (!cached) return network;
  const timeout = new Promise((resolve) => { setTimeout(resolve, 3000, cached); });
  return Promise.race([network.then((res) => (res.status >= 500 ? cached : res), () => cached), timeout]);
}

// Images : cache d'abord, rafraîchi en arrière-plan. Leur réponse est « opaque » (on ne peut pas
// savoir si c'est une erreur) : le rafraîchissement remplace une éventuelle image abîmée.
async function images(e) {
  const cache = await caches.open(IMAGES);
  const network = fetch(e.request).then(async (res) => {
    if (res.ok || res.type === 'opaque') await cache.put(e.request, res.clone());
    return res;
  });
  e.waitUntil(network.catch(() => {}));
  return (await cache.match(e.request)) || network;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin) e.respondWith(networkFirst(e));
  else if (/(^|\.)wikimedia\.org$/.test(url.hostname)) e.respondWith(images(e));
  // Tout le reste (dont l'API de synchronisation) va directement au réseau, sans cache.
});
