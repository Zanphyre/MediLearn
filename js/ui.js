// Petits outils partagés par les vues.
import * as store from './store.js';
import * as srs from './srs.js';
import { inline } from './markdown.js';
import { getSchema } from './content.js';
import { loadAnimation } from './anim/registry.js';
import { mount as mountAnimation } from './anim/engine.js';

export const app = document.getElementById('app');
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
export const cardKey = (moduleId, cardId) => `${moduleId}:${cardId}`;

/* ---------------- Nettoyage entre deux vues ---------------- */
const cleanups = new Set();
/** Enregistre une fonction appelée au prochain changement de page (écouteurs clavier, dictée…). */
export function onCleanup(fn) { cleanups.add(fn); return () => { cleanups.delete(fn); fn(); }; }
export function runCleanup() { const l = [...cleanups]; cleanups.clear(); l.forEach((f) => f()); }

/* ---------------- Helpers de progression ---------------- */
export function moduleStats(mod) {
  const d = store.get();
  const states = mod.flashcards.map((c) => d.cards[cardKey(mod.id, c.id)]);
  const learned = states.filter(srs.isLearned).length;
  // Les questions « pourquoi ? » déjà commencées reviennent dans les révisions, comme les cartes.
  const due = states.filter(srs.isDue).length + (mod.why || []).filter((w) => srs.isDue(d.cards[cardKey(mod.id, w.id)])).length;
  const mature = states.filter(srs.isMature).length;
  const read = !!d.lessons[mod.id];
  const qcm = d.qcm[mod.id];
  const total = mod.flashcards.length || 1;
  // Score global : 20 % leçon lue, 50 % cartes apprises, 30 % meilleur score QCM
  const pct = Math.round((read ? 20 : 0) + 50 * (learned / total) + 30 * ((qcm?.best || 0) / 100));
  return { learned, due, mature, read, qcm, pct, total: mod.flashcards.length };
}

export function progressBar(pct) { return `<div class="progress"><span style="width:${Math.min(100, pct)}%"></span></div>`; }

/* ---------------- Améliorations : termes, schémas, zoom ---------------- */
const tooltip = document.getElementById('tooltip');
export function enhance(root) {
  root.querySelectorAll('.term').forEach((t) => {
    t.tabIndex = 0;
    const show = () => {
      tooltip.textContent = t.dataset.def; tooltip.hidden = false;
      const r = t.getBoundingClientRect();
      tooltip.style.left = `${Math.min(r.left, window.innerWidth - 340)}px`;
      tooltip.style.top = `${r.bottom + 6}px`;
    };
    t.addEventListener('mouseenter', show); t.addEventListener('focus', show);
    t.addEventListener('click', show);
    t.addEventListener('mouseleave', () => { tooltip.hidden = true; });
    t.addEventListener('blur', () => { tooltip.hidden = true; });
  });
  root.querySelectorAll('.figure:not(.schema) img').forEach((img) => img.addEventListener('click', () => {
    const lb = document.createElement('div'); lb.className = 'lightbox';
    lb.innerHTML = `<img src="${img.src}" alt="${esc(img.alt)}">`;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
  }));
  root.querySelectorAll('.figure.anim-figure').forEach(async (fig) => {
    const box = fig.querySelector('.anim-mount');
    try { mountAnimation(box, await loadAnimation(fig.dataset.anim)); } catch (e) { console.warn(e); box.textContent = 'Animation indisponible.'; }
  });
  root.querySelectorAll('.figure.schema').forEach(async (fig) => {
    try {
      fig.querySelector('.schema-svg').innerHTML = await getSchema(fig.dataset.schema);
      const info = fig.querySelector('.schema-info');
      fig.querySelectorAll('[data-info]').forEach((elx) => elx.addEventListener('click', () => {
        info.classList.remove('empty');
        const title = elx.getAttribute('data-title');
        info.innerHTML = `${title ? `<strong>${esc(title)}</strong> — ` : ''}${inline(elx.getAttribute('data-info'))}`;
      }));
    } catch { fig.querySelector('.schema-svg').textContent = 'Schéma indisponible.'; }
  });
}
