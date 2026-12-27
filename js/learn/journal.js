// Journal des réponses : une entrée par réponse, jamais modifiée ensuite.
// Il sert à mesurer la rétention réelle et la justesse de la confiance.
// Format d'une entrée : "module:item|secondes|note 0-3|confiance|rappel prévu %|type"
//   confiance : s = sûr, h = hésitant, d = au hasard, vide = non demandée
//   type : c = révision d'une carte due, n = première rencontre, r = reprise le même jour, q = QCM, k = cas clinique
import * as store from '../store.js';

const MAX = 8000;

export const CONFIDENCE = [
  { key: 's', label: 'Sûr', emoji: '💪' },
  { key: 'h', label: 'Hésitant', emoji: '🤔' },
  { key: 'd', label: 'Au hasard', emoji: '🎲' },
];

export const askConfidence = () => store.get().settings.confidence !== false;

/** Jour local « AAAA-MM-JJ » d'un instant en secondes. */
export function dayOf(sec) {
  const d = new Date(sec * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Ajoute une réponse au journal et à l'activité du jour. Renvoie l'identifiant de l'entrée. */
export function record({ id, grade, conf = '', pred = '', kind }) {
  const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  store.update((d) => {
    d.log = d.log || {};
    d.log[key] = [id, Math.floor(Date.now() / 1000), grade, conf || '', pred === '' || pred == null ? '' : Math.round(pred * 100), kind].join('|');
    const keys = Object.keys(d.log);
    // Les identifiants commencent par la date en base 36 : l'ordre alphabétique est chronologique.
    if (keys.length > MAX) keys.sort().slice(0, keys.length - MAX).forEach((k) => delete d.log[k]);
  });
  store.logActivity(1);
  return key;
}

/** Annule la dernière réponse (juste après une erreur de bouton). */
export function unrecord(key) {
  store.update((d) => {
    if (!d.log?.[key]) return;
    delete d.log[key];
    const t = store.today();
    d.activity[t] = Math.max(0, (d.activity[t] || 0) - 1);
  });
}

/** Toutes les réponses, de la plus ancienne à la plus récente. */
export function entries() {
  return Object.values(store.get().log || {}).map((v) => {
    const [id, t, g, conf, pred, kind] = String(v).split('|');
    return { id, t: +t, grade: +g, ok: +g > 0, conf, pred: pred === '' ? null : +pred / 100, kind };
  }).sort((a, b) => a.t - b.t);
}

/** Dernière réponse connue pour chaque question ou carte. */
export function lastAnswers() {
  const m = new Map();
  for (const e of entries()) m.set(e.id, e);
  return m;
}

/** Erreurs faites en étant sûr de soi, tant que la notion n'a pas été réussie depuis. */
export function confidentErrors() {
  const open = new Map();
  for (const e of entries()) {
    if (!e.ok && e.conf === 's') open.set(e.id, e);
    else if (e.ok && e.kind !== 'r') open.delete(e.id);
  }
  return [...open.values()].reverse();
}

export function confidenceButtons(intro = 'À quel point es-tu sûr de ta réponse ?') {
  return `<div class="conf"><p class="conf-q">${intro}</p><div class="conf-row">${CONFIDENCE.map((c) => `<button class="btn" data-conf="${c.key}">${c.emoji} ${c.label}</button>`).join('')}</div></div>`;
}
