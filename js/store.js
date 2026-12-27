// Stockage de la progression.
// Toute la persistance passe par ce module. La synchronisation entre appareils (sync.js) s'y
// abonne : toute donnée écrite avec update() est synchronisée, y compris une nouvelle section.
// Les règles de fusion sont dans sync-merge.js.

const KEY = 'medilearn:v1';

const DEFAULT = () => ({
  version: 1,
  cards: {},        // "module:carte" -> état FSRS (voir srs.js)
  lessons: {},      // moduleId -> { readAt }
  qcm: {},          // moduleId -> { best, last, attempts }
  cases: {},        // caseId -> { best, last, attempts }
  schemas: {},      // fichier.svg -> { best, last, attempts, lastDate }
  animations: {},   // id -> { seen, best, last, lastDate }
  explore: {},      // id -> { best, last, attempts, lastDate }
  log: {},          // id unique -> "module:carte|secondes|note|confiance|rappel prévu|type"
  feynman: {},      // "module:carte" -> { text, date, updatedAt, score, attempts }
  seances: {},      // "AAAA-MM-JJ" -> { step, startedAt, doneAt, updatedAt }
  activity: {},     // "AAAA-MM-JJ" -> nombre de révisions/réponses
  newToday: { date: null, count: 0 },
  settings: { newPerDay: 15, retention: 0.9 },
  updatedAt: null,
});

let raw = null; // dernière version lue ou écrite par cet onglet
let data = load();
const listeners = new Set();

function load() {
  raw = localStorage.getItem(KEY);
  let saved = null;
  try { saved = JSON.parse(raw); } catch { /* sauvegarde illisible : on repart des valeurs par défaut */ }
  return merge(DEFAULT(), saved || {});
}

function save() {
  const text = JSON.stringify(data);
  localStorage.setItem(KEY, text);
  raw = text;
}

function notify(reason) { listeners.forEach((l) => l(data, reason)); }

function merge(base, saved) {
  for (const k of Object.keys(saved)) {
    if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && saved[k] && typeof saved[k] === 'object') {
      base[k] = { ...base[k], ...saved[k] };
    } else {
      base[k] = saved[k];
    }
  }
  return base;
}

export function today() { return dayOf(new Date()); }

/** Date locale au format AAAA-MM-JJ. */
export function dayOf(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function get() { return data; }

export function defaults() { return DEFAULT(); }

/** Si un autre onglet a enregistré entre-temps, repart de sa version au lieu de l'écraser. */
export function reloadIfStale() {
  if (localStorage.getItem(KEY) === raw) return;
  const fresh = load();
  for (const k of Object.keys(data)) delete data[k];
  Object.assign(data, fresh);
}

export function update(fn) {
  reloadIfStale();
  fn(data);
  data.updatedAt = new Date().toISOString();
  save();
  notify('update');
}

/** Applique des changements venus d'un autre appareil. */
export function applyRemote(fn) {
  reloadIfStale();
  fn(data);
  save();
  notify('remote');
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function logActivity(n = 1) {
  update((d) => { const t = today(); d.activity[t] = (d.activity[t] || 0) + n; });
}

export function exportJSON() { return JSON.stringify(data, null, 2); }

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.version !== 1) throw new Error('Fichier non reconnu');
  data = merge(DEFAULT(), parsed);
  data.updatedAt = new Date().toISOString();
  save();
  notify('replace');
}

export function reset() {
  data = DEFAULT();
  data.updatedAt = new Date().toISOString();
  save();
  notify('replace');
}

export function streak() {
  let n = 0;
  const d = new Date();
  // La série reste valable si on n'a pas encore travaillé aujourd'hui.
  const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  if (!data.activity[key(d)]) d.setDate(d.getDate() - 1);
  while (data.activity[key(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
