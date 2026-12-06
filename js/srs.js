// Répétition espacée, variante simplifiée de l'algorithme SM-2 (celui d'Anki).
// Notes : 0 = À revoir, 1 = Difficile, 2 = Bien, 3 = Facile.
import { today } from './store.js';

export const GRADES = [
  { key: 'again', label: 'À revoir', shortcut: '1' },
  { key: 'hard', label: 'Difficile', shortcut: '2' },
  { key: 'good', label: 'Bien', shortcut: '3' },
  { key: 'easy', label: 'Facile', shortcut: '4' },
];

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function schedule(state, grade) {
  const s = { ease: 2.5, interval: 0, reps: 0, lapses: 0, ...(state || {}) };
  if (grade === 0) {
    s.lapses += s.reps > 0 ? 1 : 0;
    s.reps = 0;
    s.interval = 0; // revue dans la même session
    s.ease = Math.max(1.3, s.ease - 0.2);
  } else if (s.reps === 0) {
    s.interval = grade === 3 ? 4 : 1;
    s.reps = 1;
    if (grade === 1) s.ease = Math.max(1.3, s.ease - 0.15);
  } else if (s.reps === 1) {
    s.interval = [0, 2, 3, 6][grade];
    s.reps = 2;
    if (grade === 1) s.ease = Math.max(1.3, s.ease - 0.15);
    if (grade === 3) s.ease += 0.15;
  } else {
    const base = Math.max(1, s.interval);
    if (grade === 1) { s.interval = Math.ceil(base * 1.2); s.ease = Math.max(1.3, s.ease - 0.15); }
    if (grade === 2) s.interval = Math.ceil(base * s.ease);
    if (grade === 3) { s.interval = Math.ceil(base * s.ease * 1.3); s.ease += 0.15; }
    s.reps += 1;
  }
  s.interval = Math.min(s.interval, 365);
  s.last = today();
  s.due = addDays(today(), s.interval);
  return s;
}

export function previewLabel(state, grade) {
  const n = schedule(state, grade).interval;
  if (n === 0) return '< 10 min';
  if (n === 1) return '1 jour';
  if (n < 30) return `${n} jours`;
  if (n < 365) return `${Math.round(n / 30)} mois`;
  return '1 an';
}

export function isDue(state) { return state && state.due <= today(); }
export function isMature(state) { return state && state.interval >= 21; }
export function isLearned(state) { return state && state.reps > 0; }
