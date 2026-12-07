// Stockage de la progression.
// Toute la persistance passe par ce module : pour ajouter une synchro (ex. Supabase),
// il suffit de brancher un "adapter" qui implémente load() / save(data).

const KEY = 'medilearn:v1';

const DEFAULT = () => ({
  version: 1,
  cards: {},        // "module:carte" -> { ease, interval, reps, lapses, due, last }
  lessons: {},      // moduleId -> { readAt }
  qcm: {},          // moduleId -> { best, last, attempts }
  cases: {},        // caseId -> { best, last, attempts }
  schemas: {},      // fichier.svg -> { best, last, attempts, lastDate }
  animations: {},   // id -> { seen, best, last, lastDate }
  activity: {},     // "AAAA-MM-JJ" -> nombre de révisions/réponses
  newToday: { date: null, count: 0 },
  settings: { newPerDay: 15, retention: 0.9 },
  updatedAt: null,
});

export const localAdapter = {
  load() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  },
  save(data) { localStorage.setItem(KEY, JSON.stringify(data)); },
};

let adapter = localAdapter;
let data = merge(DEFAULT(), adapter.load() || {});
const listeners = new Set();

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

export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function get() { return data; }

export function update(fn) {
  fn(data);
  data.updatedAt = new Date().toISOString();
  adapter.save(data);
  listeners.forEach((l) => l(data));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function setAdapter(a) { adapter = a; data = merge(DEFAULT(), a.load() || {}); }

export function logActivity(n = 1) {
  update((d) => { const t = today(); d.activity[t] = (d.activity[t] || 0) + n; });
}

export function exportJSON() { return JSON.stringify(data, null, 2); }

export function importJSON(text) {
  const parsed = JSON.parse(text);
  if (!parsed || parsed.version !== 1) throw new Error('Fichier non reconnu');
  data = merge(DEFAULT(), parsed);
  adapter.save(data);
  listeners.forEach((l) => l(data));
}

export function reset() {
  data = DEFAULT();
  adapter.save(data);
  listeners.forEach((l) => l(data));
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
