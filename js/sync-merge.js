// Fusion de la progression entre appareils (fonctions pures, testées dans tests/).
//
// La progression est découpée en éléments « section/clé » (ex. "cards/cardio:c1").
// Pour chaque élément on compare trois versions : la base (dernière version commune avec le
// serveur), la version locale et la version distante. Si un seul côté a changé, il gagne ;
// si les deux ont changé, on combine selon le type de donnée. Une section inconnue
// (ajoutée plus tard) est synchronisée automatiquement avec les règles génériques.
import { schedule, HISTORY_MAX } from './srs.js';

const LOCAL_ONLY = new Set(['version', 'updatedAt']);
const WHOLE = new Set(['newToday']);             // objets synchronisés d'un bloc
export const WRITE_ONCE = new Set(['log']);      // entrées jamais modifiées après écriture

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const canon = (x) => (Array.isArray(x) ? x.map(canon)
  : isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
/** Égalité de contenu, sans tenir compte de l'ordre des champs (Postgres ne le conserve pas). */
export const same = (a, b) => a === b || JSON.stringify(canon(a ?? null)) === JSON.stringify(canon(b ?? null));

export const sectionOf = (key) => key.split('/', 1)[0];

/** Progression -> Map("section/clé" -> valeur). */
export function flatten(data) {
  const out = new Map();
  for (const [section, value] of Object.entries(data)) {
    if (LOCAL_ONLY.has(section) || value === undefined) continue;
    if (isObj(value) && !WHOLE.has(section)) {
      for (const [k, v] of Object.entries(value)) if (v != null) out.set(`${section}/${k}`, v);
    } else if (value !== null) out.set(section, value);
  }
  return out;
}

/** Écrit (ou efface, si value est null) un élément dans la progression. */
export function assign(data, key, value) {
  const i = key.indexOf('/');
  if (i < 0) { if (value == null) delete data[key]; else data[key] = value; return; }
  const section = key.slice(0, i); const k = key.slice(i + 1);
  if (section === '__proto__' || k === '__proto__') return;
  if (value == null) { if (isObj(data[section])) delete data[section][k]; return; }
  if (!isObj(data[section])) data[section] = {};
  data[section][k] = value;
}

/* ---------------- Cartes : on rejoue les révisions des deux appareils ---------------- */
const eventId = (e) => `${e[0]}:${e[1]}`;
const byTime = (a, b) => a[0] - b[0] || a[1] - b[1];

/** L'historique h couvre-t-il toute la vie de la carte ? (faux pour les cartes d'avant la synchro) */
function complete(card) {
  const h = card.h || [];
  if (!h.length || h.length >= HISTORY_MAX) return false;
  // On le vérifie en rejouant l'historique depuis zéro : il doit redonner les mêmes compteurs.
  const replay = h.reduce((state, [at, grade]) => schedule(state, grade, at), null);
  return replay.reps === card.reps && replay.lapses === card.lapses;
}

function latestCard(a, b) {
  if (a.last !== b.last) return (a.last || '') > (b.last || '') ? a : b;
  const n = (c) => (c.reps || 0) + (c.lapses || 0);
  return n(b) > n(a) ? b : a;
}

function mergeCard(base, local, remote) {
  const start = base || (complete(local) && complete(remote) ? null : undefined);
  if (start === undefined) return latestCard(local, remote);
  const known = new Set((base?.h || []).map(eventId));
  const events = new Map();
  for (const e of [...(local.h || []), ...(remote.h || [])]) if (!known.has(eventId(e))) events.set(eventId(e), e);
  if (!events.size) return latestCard(local, remote);
  let state = start;
  for (const [at, grade] of [...events.values()].sort(byTime)) state = schedule(state, grade, at);
  return { ...latestCard(local, remote), ...state };
}

/* ---------------- Autres données ---------------- */
const add = (b, l, r) => Math.max(0, (l || 0) + (r || 0) - (b || 0));

function mergeNewToday(base, local, remote) {
  if (local.date !== remote.date) return (local.date || '') > (remote.date || '') ? local : remote;
  return { ...local, count: add(base?.date === local.date ? base.count : 0, local.count, remote.count) };
}

function mergeList(base, local, remote) {
  const id = (x) => JSON.stringify(canon(x));
  const b = new Set((base || []).map(id)); const l = new Set(local.map(id)); const r = new Set(remote.map(id));
  const seen = new Set();
  return [...local, ...remote].filter((x) => {
    const k = id(x);
    if (seen.has(k) || (b.has(k) && !(l.has(k) && r.has(k)))) return false; // doublon, ou retiré d'un côté
    seen.add(k); return true;
  });
}

function mergeObject(base, local, remote, localNewer) {
  if (local.updatedAt && remote.updatedAt) {
    return new Date(local.updatedAt) > new Date(remote.updatedAt) ? local : remote;
  }
  if (local.lastDate && remote.lastDate && local.lastDate !== remote.lastDate) localNewer = local.lastDate > remote.lastDate;
  const out = {};
  for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    const b = base?.[k]; const l = local[k]; const r = remote[k];
    let v;
    if (k === 'attempts') v = add(b, l, r);
    else if (k === 'best') v = Math.max(l ?? 0, r ?? 0);
    else if (same(l, r) || same(r, b)) v = l;
    else if (same(l, b)) v = r;
    else if (Array.isArray(l) && Array.isArray(r)) v = mergeList(b, l, r);
    else v = localNewer ? l ?? r : r ?? l;
    if (v !== undefined) out[k] = v;
  }
  return out;
}

/**
 * Fusionne un élément. null = absent ou effacé.
 * localNewer : la modification locale est plus récente ; erase : remise à zéro ou import sur cet appareil, qui remplace tout.
 */
export function mergeEntry(key, base, local, remote, { localNewer = false, erase = false } = {}) {
  base = base ?? null; local = local ?? null; remote = remote ?? null;
  const section = sectionOf(key);
  if (WRITE_ONCE.has(section)) return base !== null ? (local !== null && remote !== null ? local : null) : local ?? remote;
  if (erase) return local;
  if (same(local, base)) return remote;
  if (same(remote, base)) return local;
  // Sans version commune, deux valeurs identiques sont la même donnée (ex. transférée par export/import).
  if (base === null && same(local, remote)) return local;
  // Effacé d'un côté, modifié de l'autre : la modification est gardée.
  if (local === null) return remote;
  if (remote === null) return local;
  if (section === 'cards') return mergeCard(base, local, remote);
  if (section === 'activity') return add(base, local, remote);
  if (key === 'newToday') return mergeNewToday(base, local, remote);
  // Première connexion : les réglages du compte l'emportent sur ceux de l'appareil.
  if (section === 'settings') return base !== null && localNewer ? local : remote;
  if (isObj(local) && isObj(remote)) return mergeObject(base, local, remote, localNewer);
  if (Array.isArray(local) && Array.isArray(remote)) return mergeList(base, local, remote);
  return localNewer ? local : remote;
}
