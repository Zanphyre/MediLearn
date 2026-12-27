// Répétition espacée : algorithme FSRS (Free Spaced Repetition Scheduler, version 4.5),
// le successeur de SM-2 utilisé par Anki. Pour chaque carte, FSRS suit :
//   - la stabilité S : nombre de jours après lesquels la probabilité de s'en souvenir tombe à 90 % ;
//   - la difficulté D (1 à 10) ;
// et planifie la révision quand la probabilité de rappel atteint la rétention visée (90 % par défaut).
// Notes : 0 = À revoir, 1 = Difficile, 2 = Bien, 3 = Facile (= notes FSRS 1 à 4).
import { today, dayOf } from './store.js';

export const GRADES = [
  { key: 'again', label: 'À revoir', shortcut: '1' },
  { key: 'hard', label: 'Difficile', shortcut: '2' },
  { key: 'good', label: 'Bien', shortcut: '3' },
  { key: 'easy', label: 'Facile', shortcut: '4' },
];

// Paramètres par défaut de FSRS-4.5 (optimisés sur des millions de révisions Anki).
const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81; // garantit R(S, S) = 0,9
let retention = 0.9;

/** Nombre de révisions récentes gardées dans chaque carte (h), pour fusionner deux appareils. */
export const HISTORY_MAX = 20;

export function setRetention(r) { retention = Math.min(0.97, Math.max(0.7, r || 0.9)); }

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function daysBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}

/** Probabilité de se souvenir après t jours, pour une stabilité S. */
export function retrievability(t, S) { return Math.pow(1 + (FACTOR * t) / S, DECAY); }

const initS = (g) => W[g - 1];
const initD = (g) => clamp(W[4] - (g - 3) * W[5], 1, 10);

function nextD(D, g) {
  const d = D - W[6] * (g - 3);
  return clamp(W[7] * initD(4) + (1 - W[7]) * d, 1, 10); // retour progressif vers la moyenne
}

function recallS(D, S, R, g) {
  const hard = g === 2 ? W[15] : 1;
  const easy = g === 4 ? W[16] : 1;
  return S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp(W[10] * (1 - R)) - 1) * hard * easy);
}

function forgetS(D, S, R) {
  return Math.min(S, W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp(W[14] * (1 - R)));
}

function interval(S) {
  const i = (S / FACTOR) * (Math.pow(retention, 1 / DECAY) - 1);
  return clamp(Math.round(i), 1, 365);
}

/** Convertit une carte planifiée avec l'ancien algorithme (SM-2) en état FSRS, sans perdre la progression. */
export function migrate(state) {
  if (!state || state.stability) return state;
  const S = Math.max(0.5, state.interval || 0.5);
  const D = clamp(5 + (2.5 - (state.ease || 2.5)) * (4 / 1.2), 1, 10);
  return { stability: S, difficulty: D, reps: state.reps || 0, lapses: state.lapses || 0, last: state.last || today(), due: state.due || today(), interval: state.interval || 0 };
}

/** Calcule le nouvel état d'une carte après une réponse (note 0 à 3), donnée à l'instant `at` (ms). */
export function schedule(prev, grade, at = Date.now()) {
  const g = grade + 1;
  const t0 = dayOf(new Date(at));
  const s = migrate(prev);
  let S; let D; let lapses = s?.lapses || 0;
  if (!s || !s.stability) {
    S = initS(g); D = initD(g);
  } else if (s.last === t0 && (g > 1 || !s.interval)) {
    // Carte déjà vue aujourd'hui (reprise après « À revoir ») : on la réapprend sans modifier
    // l'estimation de la mémoire, sinon chaque reprise du jour la fausserait.
    S = s.stability; D = s.difficulty;
  } else {
    const elapsed = Math.max(0, daysBetween(s.last, t0));
    const R = retrievability(elapsed, s.stability);
    D = nextD(s.difficulty, g);
    if (g === 1) { S = forgetS(s.difficulty, s.stability, R); lapses += 1; } else S = recallS(s.difficulty, s.stability, R, g);
  }
  // « À revoir » : la carte revient dans la session et le lendemain.
  const iv = g === 1 ? 0 : interval(S);
  return {
    stability: +S.toFixed(3), difficulty: +D.toFixed(3),
    reps: g === 1 ? (s?.reps || 0) : (s?.reps || 0) + 1, lapses,
    interval: iv, last: t0, due: addDays(t0, Math.max(iv, g === 1 ? 1 : iv)),
    h: [...(prev?.h || []), [at, grade]].slice(-HISTORY_MAX), // [instant, note] : ne pas retirer, la synchro s'en sert
  };
}

export function previewLabel(state, grade) {
  const n = schedule(state, grade).interval;
  if (n === 0) return '< 10 min';
  if (n === 1) return '1 jour';
  if (n < 30) return `${n} jours`;
  if (n < 365) return `${Math.round(n / 30)} mois`;
  return '1 an';
}

/** Probabilité estimée de se souvenir de la carte aujourd'hui (0 à 1). */
export function recallToday(state) {
  const s = migrate(state);
  if (!s || !s.stability) return null;
  return retrievability(Math.max(0, daysBetween(s.last, today())), s.stability);
}

export function isDue(state) { return !!state && state.due <= today(); }
export function isMature(state) { return !!state && (state.stability ? state.stability >= 21 : state.interval >= 21); }
export function isLearned(state) { return !!state && state.reps > 0; }
