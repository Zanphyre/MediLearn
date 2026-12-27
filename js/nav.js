// Menu de l'app : barre latérale sur ordinateur, barre d'onglets + panneau « Menu » sur téléphone.
//
// Ajouter une page = ajouter une ligne ici et une route dans app.js (même id).
// Une entrée dont la route n'existe pas encore reste simplement masquée.

const ICONS = {
  home: '<path d="M3 11 12 4l9 7M5.5 9.5V20h13V9.5M10 20v-5.5h4V20"/>',
  seance: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5z"/>',
  parcours: '<path d="M12 6.5C10 5 7 4.5 3.5 4.5v13.500c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.500C17 4.5 14 5 12 6.500zM12 6.500V20"/>',
  comprendre: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.500a2.5 2.5 0 1 1 3.6 2.200c-.8.4-1.1.9-1.1 1.800M12 16.800v.1"/>',
  animations: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  anatomie: '<path d="m12 3 8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.5 8-4.500M12 12v9"/>',
  semiologie: '<path d="M6 3H4.500v5a4.5 4.5 0 0 0 9 0V3H12M9 12.500V15a5 5 0 0 0 10 0v-2"/><circle cx="19" cy="11" r="2"/>',
  carte: '<circle cx="5.5" cy="6.5" r="2.5"/><circle cx="18.5" cy="8" r="2.5"/><circle cx="10" cy="18" r="2.5"/><path d="m8 6.8 8 .9M6.3 8.900l2.9 6.700M16.9 10l-5.3 6"/>',
  revision: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3"/>',
  qcm: '<path d="m3.5 6.5 1.7 1.700L8.5 5M3.5 16.500l1.7 1.700L8.5 15M12 7h8.500M12 17h8.5"/>',
  cas: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.500V3h6v1.500M12 9.500v6M9 12.500h6"/>',
  schemas: '<path d="m4 20 1-4.500L16.5 4l3.5 3.500L8.5 19zM14 6.500l3.5 3.5"/>',
  glossaire: '<path d="M4 18 8 6l4 12M5.4 14h5.200M15 18V10.500M15 14.200a2.8 2.8 0 1 1 0 .1"/>',
  stats: '<path d="M4 20h16M7 16v-5M12 16V5M17 16V9"/>',
  methode: '<path d="M9 18h6M10 21h4M8.5 15C6.8 13.8 6 12 6 10a6 6 0 0 1 12 0c0 2-.8 3.8-2.5 5z"/>',
  reglages: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};

const GROUPS = [
  [null, [['home', '/', 'Tableau de bord'], ['seance', '/seance', 'Séance du jour']]],
  ['Apprendre', [
    ['parcours', '/parcours', 'Leçons'],
    ['comprendre', '/comprendre', 'Comprendre'],
    ['animations', '/animations', 'Animations'],
    ['anatomie', '/anatomie', 'Anatomie 3D'],
    ['semiologie', '/semiologie', 'Sémiologie'],
    ['carte', '/carte', 'Carte des concepts'],
  ]],
  ["S'entraîner", [
    ['revision', '/revision', 'Flashcards'],
    ['qcm', '/qcm', 'QCM'],
    ['cas', '/cas', 'Cas cliniques'],
    ['schemas', '/schemas', 'Schémas à compléter'],
  ]],
  ['Repères', [
    ['glossaire', '/glossaire', 'Glossaire'],
    ['stats', '/stats', 'Statistiques'],
    ['methode', '/methode', 'La méthode'],
    ['reglages', '/reglages', 'Réglages'],
  ]],
];

// Onglets du téléphone (le reste est dans « Menu »).
const TABS = [['home', '/', 'Accueil'], ['parcours', '/parcours', 'Leçons'], ['revision', '/revision', 'Réviser'], ['qcm', '/qcm', 'QCM']];

const icon = (id) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[id] || ICONS.menu}</svg>`;
const link = ([id, path, label]) => `<a href="#${path}" data-nav="${id}">${icon(id)}<span>${label}</span></a>`;

const sidebar = document.getElementById('sidebar');
const tabbar = document.getElementById('tabbar');
const backdrop = document.getElementById('backdrop');

export function setMenu(open, { focus = true } = {}) {
  const was = sidebar.classList.contains('open');
  if (was === open) return;
  sidebar.classList.toggle('open', open);
  backdrop.classList.toggle('open', open);
  const btn = document.getElementById('menuToggle');
  btn.setAttribute('aria-expanded', open);
  if (focus) (open ? sidebar.querySelector('.nav a') : btn).focus({ preventScroll: true });
}

/** Dessine le menu. hasRoute(chemin) indique si la page existe. */
export function renderNav(hasRoute) {
  document.getElementById('nav').innerHTML = GROUPS.map(([title, items]) => {
    const shown = items.filter(([, path]) => hasRoute(path));
    if (!shown.length) return '';
    return `<div class="nav-group">${title ? `<div class="nav-title">${title}</div>` : ''}${shown.map(link).join('')}</div>`;
  }).join('');
  tabbar.innerHTML = TABS.map(link).join('')
    + `<button type="button" id="menuToggle" aria-expanded="false" aria-controls="sidebar">${icon('menu')}<span>Menu</span></button>`;
  document.getElementById('menuToggle').addEventListener('click', () => setMenu(!sidebar.classList.contains('open')));
  backdrop.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
}

export function setActive(id) {
  document.querySelectorAll('#nav a, #tabbar a').forEach((a) => {
    const on = a.dataset.nav === id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  document.getElementById('menuToggle').classList.toggle('active', !TABS.some(([t]) => t === id));
}
