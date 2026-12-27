// Service worker : l'app et le contenu restent disponibles hors ligne.
// Stratégie « réseau d'abord » : on récupère toujours la dernière version du contenu,
// et on retombe sur le cache sans connexion.
const CACHE = 'medilearn-v5';
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/store.js', 'js/sync.js', 'js/sync-config.js', 'js/sync-merge.js', 'js/sync-ui.js', 'js/srs.js', 'js/markdown.js', 'js/content.js',
  'js/anim/engine.js', 'js/anim/registry.js',
  'js/anim/defs/asthme.js', 'js/anim/defs/conduction-ecg.js', 'js/anim/defs/cycle-cardiaque.js', 'js/anim/defs/echanges-gazeux.js', 'js/anim/defs/glycemie.js', 'js/anim/defs/hemostase.js', 'js/anim/defs/nephron.js', 'js/anim/defs/peristaltisme.js', 'js/anim/defs/pharmacocinetique.js', 'js/anim/defs/pompe-na-k.js', 'js/anim/defs/potentiel-action.js', 'js/anim/defs/propagation.js', 'js/anim/defs/sarcomere.js', 'js/anim/defs/synapse.js', 'js/anim/defs/thermoregulation.js', 'js/anim/defs/ventilation.js',
  // Pages « Explorer ». Les modèles 3D (assets/3d) et les vrais sons (assets/sons) sont mis en cache à la première ouverture.
  'css/explore.css', 'js/explore/commun.js', 'js/explore/anatomie.js', 'js/explore/viewer3d.js', 'js/vendor/meshopt_decoder.js', 'js/explore/semiologie.js', 'js/explore/sons.js', 'js/explore/dessins.js', 'js/explore/carte.js',
  'content/explore/anatomie.json', 'content/explore/semiologie.json', 'content/explore/concepts.json',
  'content/index.json', 'content/methode.md', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Même origine : on revalide auprès du serveur (sinon le cache HTTP du navigateur
  // peut servir une ancienne version de l'app pendant 10 minutes après une mise à jour).
  const sameOrigin = new URL(e.request.url).origin === self.location.origin;
  e.respondWith(
    fetch(e.request, sameOrigin ? { cache: 'no-cache' } : undefined).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request)),
  );
});
