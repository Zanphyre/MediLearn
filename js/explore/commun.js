// Outils partagés par les pages « Explorer » (sémiologie, anatomie 3D, carte).
import * as store from '../store.js';
import { inline } from '../markdown.js';

export { inline };
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// Scores : store.explore = { id: { best, last, attempts, lastDate } } (même forme que store.schemas)
export function saveScore(id, score) {
  store.update((d) => {
    d.explore = d.explore || {};
    const p = d.explore[id] || { best: 0, attempts: 0 };
    d.explore[id] = { best: Math.max(p.best, score), last: score, attempts: p.attempts + 1, lastDate: store.today() };
  });
}
export const getScore = (id) => store.get().explore?.[id];
export const answered = () => store.logActivity(1);
export const bilan = (ok, n) => { const s = Math.round((ok / n) * 100); return `<div class="result-banner ${s >= 80 ? 'good' : s >= 50 ? 'mid' : 'bad'}">${ok} / ${n} (${s} %)</div>`; };

const cache = new Map();
export function json(url) {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.json(); }).catch((e) => { cache.delete(url); throw e; }));
  return cache.get(url);
}
export function css() {
  if (document.querySelector('link[href="css/explore.css"]')) return Promise.resolve();
  return new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/explore.css'; l.onload = l.onerror = ok; document.head.appendChild(l); });
}
