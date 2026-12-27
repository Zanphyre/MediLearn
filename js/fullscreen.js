// Plein écran des figures (schémas, animations), et petits comportements communs aux figures.
//
// Tout bouton portant data-fullscreen agrandit la figure (.figure) qui le contient. Sur un
// téléphone tenu droit, la figure est tournée d'un quart de tour (voir .fs dans style.css) :
// l'API plein écran du navigateur n'existe pas sur iPhone, on utilise donc un simple calque.
// Le bouton Retour du téléphone et la touche Échap ferment la vue.

let current = null;

function setLabel(fig, open) {
  const b = fig.querySelector('[data-fullscreen]');
  if (!b) return;
  b.textContent = open ? '✕' : '⛶';
  const label = open ? 'Fermer le plein écran' : 'Agrandir';
  b.setAttribute('aria-label', label); b.title = label;
}

function close() {
  if (!current) return;
  const fig = current; current = null;
  fig.classList.remove('fs');
  document.documentElement.classList.remove('fs-open');
  setLabel(fig, false);
  if (fig.isConnected) fig.scrollIntoView({ block: 'nearest' });
}

export function openFullscreen(fig) {
  if (current) return;
  current = fig;
  fig.classList.add('fs');
  document.documentElement.classList.add('fs-open');
  setLabel(fig, true);
  history.pushState({ fullscreen: true }, '');
}

/** Ferme en retirant l'entrée d'historique ajoutée à l'ouverture. */
export function closeFullscreen() { if (current) history.back(); }

window.addEventListener('popstate', close);
window.addEventListener('hashchange', close);

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fullscreen]');
  if (b) { if (current) closeFullscreen(); else openFullscreen(b.closest('.figure')); return; }
  // Élément choisi dans un schéma interactif : on le met en évidence.
  const el = e.target.closest('.figure.schema [data-info]');
  if (el) {
    el.closest('svg').querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
    el.classList.add('sel');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  document.querySelector('.lightbox')?.remove();
  closeFullscreen();
});
