// « Ma mémoire » : rétention réellement mesurée, justesse de la confiance, charge à venir.
import * as store from '../store.js';
import * as srs from '../srs.js';
import { inline } from '../markdown.js';
import { getAllModules } from '../content.js';
import { app, esc, cardKey } from '../ui.js';
import { entries, confidentErrors, CONFIDENCE } from './journal.js';

const DAYS = 30;
const ENOUGH = 20; // réponses à partir desquelles un pourcentage veut dire quelque chose
const pct = (x) => `${Math.round(x * 100)} %`;
const rate = (l) => l.filter((e) => e.ok).length / l.length;

function hbar(label, value, n, target) {
  return `<div class="hbar"><span class="hbar-label">${label}</span>
    <span class="hbar-track"><span class="hbar-fill" style="width:${n ? Math.round(value * 100) : 0}%"></span>${target ? `<span class="hbar-target" style="left:${target * 100}%"></span>` : ''}</span>
    <span class="hbar-val">${n ? pct(value) : '–'} <small>${n} rép.</small></span></div>`;
}

function calibrationText(by) {
  const s = by.s; const d = by.d;
  if (s.length < 10) return 'Encore quelques réponses avec ton niveau de confiance et tu sauras si tu te juges bien.';
  const r = rate(s);
  if (r < 0.8) return `Quand tu te dis sûr, tu te trompes ${Math.round((1 - r) * 100)} fois sur 100. Avant de répondre « sûr », essaie de justifier ta réponse.`;
  if (d.length >= 10 && rate(d) > 0.7) return 'Tu en sais plus que tu ne le crois : beaucoup de réponses données « au hasard » sont justes.';
  return "Ton jugement est fiable : quand tu te dis sûr, tu l'es à raison.";
}

export async function viewStats() {
  const mods = await getAllModules();
  const { settings, cards } = store.get();
  const target = settings.retention || 0.9;
  const since = Date.now() / 1000 - DAYS * 86400;
  const recent = entries().filter((e) => e.t >= since);
  const reviews = recent.filter((e) => e.kind === 'c');
  const predicted = reviews.filter((e) => e.pred != null);
  const real = reviews.length ? rate(reviews) : null;
  const expect = predicted.length ? predicted.reduce((n, e) => n + e.pred, 0) / predicted.length : null;
  const withConf = recent.filter((e) => e.conf && e.kind !== 'r');
  const by = Object.fromEntries(CONFIDENCE.map((c) => [c.key, withConf.filter((e) => e.conf === c.key)]));

  // Retrouver l'énoncé d'une entrée du journal à partir de son identifiant.
  const items = new Map();
  for (const m of mods) {
    for (const x of [...m.flashcards, ...m.qcm, ...m.why]) items.set(cardKey(m.id, x.id), { q: x.q, mod: m });
    for (const c of m.cases) c.etapes.forEach((e, i) => items.set(`${m.id}:${c.id}.${i + 1}`, { q: e.q, mod: m }));
  }
  const errors = confidentErrors().filter((e) => items.has(e.id)).slice(0, 8);
  const hard = Object.entries(cards).filter(([k, c]) => (c.lapses || 0) >= 3 && items.has(k)).sort((a, b) => b[1].lapses - a[1].lapses).slice(0, 8);

  // Révisions prévues sur 14 jours (le retard compte pour aujourd'hui).
  const t0 = store.today();
  const states = Object.entries(cards).filter(([k]) => items.has(k)).map(([, c]) => c);
  const load = Array.from({ length: 14 }, (_, i) => { const day = srs.addDays(t0, i); return { day, n: states.filter((c) => (i ? c.due === day : c.due <= day)).length }; });
  const max = Math.max(1, ...load.map((x) => x.n));
  const peak = load.findIndex((x) => x.n === max);
  const name = (d, i) => { const [y, m, j] = d.split('-').map(Number); return i === 0 ? "aujourd'hui" : new Date(y, m - 1, j).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }); };

  const few = reviews.length < ENOUGH;
  const gap = real == null || expect == null ? 0 : real - expect;
  const verdict = few ? `Encore ${ENOUGH - reviews.length} révisions et ce chiffre sera parlant. Seules comptent les cartes revues après au moins un jour.`
    : real < target - 0.05 ? 'Tu oublies plus que prévu. Baisse le nombre de nouvelles cartes par jour, ou vise 95 % dans les réglages pour revoir plus souvent.'
      : real > target + 0.05 ? 'Tu retiens mieux que visé. Tu peux ajouter des nouvelles cartes, ou viser 85 % pour réviser moins souvent.'
        : 'Tu retiens ce qui était prévu : le rythme est bon.';
  const list = (rows) => `<ul class="plain">${rows.join('')}</ul>`;
  const row = (id, extra) => { const x = items.get(id); return `<li>${inline(x.q)} <a href="#/module/${x.mod.id}">${x.mod.emoji} leçon</a>${extra}</li>`; };

  app.innerHTML = `
    <h1>📈 Ma mémoire</h1>
    <p class="subtitle">Ce que tu as vraiment retenu ces ${DAYS} derniers jours, mesuré sur tes réponses.</p>
    <div class="grid">
      <div class="card stat"><div class="value">${real == null ? '–' : pct(real)}</div><div class="label">rétention réelle (${reviews.length} révisions)</div></div>
      <div class="card stat"><div class="value">${expect == null ? '–' : pct(expect)}</div><div class="label">prévue par l'algorithme${!few && Math.abs(gap) >= 0.03 ? ` · écart ${gap > 0 ? '+' : '−'}${Math.round(Math.abs(gap) * 100)} points` : ''}</div></div>
      <div class="card stat"><div class="value">${pct(target)}</div><div class="label">objectif (<a href="#/reglages">réglages</a>)</div></div>
      <div class="card stat"><div class="value">${states.filter(srs.isMature).length}</div><div class="label">cartes solides (retenues 3 semaines ou plus)</div></div>
    </div>
    <p class="card" style="margin-top:16px">${verdict}</p>

    <h2>Ta confiance est-elle juste ?</h2>
    <div class="card"><p>Part de réponses justes selon la confiance annoncée, cartes et QCM réunis.</p>
      ${CONFIDENCE.map((c) => hbar(`${c.emoji} ${c.label}`, by[c.key].length ? rate(by[c.key]) : 0, by[c.key].length)).join('')}
      <p>${calibrationText(by)}</p></div>

    ${errors.length ? `<h2>Tu en étais sûr, mais…</h2><div class="card"><p>À relire en priorité. Une ligne disparaît quand tu réussis la question.</p>${list(errors.map((e) => row(e.id, '')))}</div>` : ''}

    <h2>Rétention par module</h2>
    <div class="card">${mods.map((m) => { const l = reviews.filter((e) => e.id.startsWith(`${m.id}:`)); return { m, l }; }).filter((x) => x.l.length)
      .map(({ m, l }) => hbar(`${m.emoji} ${esc(m.title)}`, rate(l), l.length, target)).join('') || '<p>Rien à afficher avant tes premières révisions.</p>'}
      ${reviews.length ? `<p class="legend"><span class="legend-target"></span> objectif : ${pct(target)}</p>` : ''}</div>

    <h2>Révisions prévues</h2>
    <div class="card"><div class="load" role="img" aria-label="Révisions prévues sur 14 jours, au plus ${max} par jour">
      ${load.map((x, i) => `<div class="load-col" tabindex="0" data-tip="${name(x.day, i)} : ${x.n}"><span class="load-n">${i === 0 || (i === peak && x.n) ? x.n : ''}</span><span class="load-bar" style="height:${Math.round((x.n / max) * 100)}px"></span></div>`).join('')}</div>
      <div class="load-axis"><span>aujourd'hui</span><span>${name(load[13].day, 13)}</span></div>
      <details><summary>Voir les chiffres</summary><ul class="plain">${load.map((x, i) => `<li>${name(x.day, i)} : ${x.n}</li>`).join('')}</ul></details></div>

    ${hard.length ? `<h2>Cartes difficiles</h2><div class="card"><p>Oubliées au moins trois fois. Mieux vaut relire la leçon et chercher une image ou une phrase qui t'aide que les répéter.</p>${list(hard.map(([k, c]) => row(k, ` · ${c.lapses} oublis`)))}</div>` : ''}`;
}
