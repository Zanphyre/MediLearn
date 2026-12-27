// Séance guidée du jour : réviser, lire un passage, apprendre ses cartes, expliquer pourquoi, appliquer.
import * as store from '../store.js';
import * as srs from '../srs.js';
import { render, slug } from '../markdown.js';
import { getAllModules } from '../content.js';
import { app, esc, shuffle, cardKey, enhance, runCleanup } from '../ui.js';
import { runCards, summaryHtml, toItem, startedModules, dueItems, newCardsLeft, interleave } from './review.js';
import { runQcm, runCase, pickQuestions } from './quiz.js';
import { whyQueue } from './why.js';
import { entries, dayOf } from './journal.js';

// Contenu selon la durée choisie. Les durées par élément sont des ordres de grandeur, en minutes.
const SIZES = { 10: { reviews: 15, fresh: 3, app: 'qcm', qcm: 3 }, 20: { reviews: 35, fresh: 6, app: 'cas', qcm: 5 }, 30: { reviews: 60, fresh: 10, app: 'cas', qcm: 6 } };
const COST = { review: 0.25, fresh: 0.5, read: 2.5, why: 1.5, qcm: 0.7, cas: 4 };
const MIN_SECTION = 700; // caractères : les passages plus courts sont lus avec le suivant

const minutes = () => (SIZES[store.get().settings.sessionMinutes] ? store.get().settings.sessionMinutes : 20);
const current = () => store.get().seances?.[store.today()] || null;
function save(patch) {
  store.update((d) => {
    d.seances = d.seances || {};
    d.seances[store.today()] = { ...(d.seances[store.today()] || {}), ...patch, updatedAt: new Date().toISOString() };
  });
}

/* ---------------- Lecture par passages ---------------- */
/** Découpe une leçon en passages (une ou plusieurs sections « ## »). */
export function passages(md) {
  const parts = md.split(/^(?=## )/m).filter((p) => p.trim());
  const out = []; let buf = { ids: [], titles: [], md: '' };
  parts.forEach((p, i) => {
    const title = p.match(/^## (.*)/)?.[1];
    if (title) { buf.ids.push(slug(title)); buf.titles.push(title.trim()); }
    buf.md += p;
    if (buf.md.length >= MIN_SECTION || i === parts.length - 1) { if (buf.ids.length) out.push(buf); buf = { ids: [], titles: [], md: '' }; }
  });
  return out;
}

/** Prochain passage à lire : toutes les leçons d'abord, puis la physiopathologie. */
function nextPassage(mods) {
  const { lessons } = store.get();
  for (const physio of [false, true]) {
    for (const m of mods) {
      const md = physio ? m.physio : m.lesson;
      const base = physio ? `${m.id}:physio` : m.id;
      if (!md || lessons[base]) continue;
      const key = physio ? `${m.id}:physio-sections` : `${m.id}:sections`;
      const seen = new Set(lessons[key]?.seen || []);
      const all = passages(md);
      const p = all.find((x) => x.ids.some((id) => !seen.has(id)));
      if (p) return { mod: m, physio, base, key, p, n: all.indexOf(p) + 1, total: all.length };
    }
  }
  return null;
}

function markRead(r) {
  store.update((d) => {
    const seen = [...new Set([...(d.lessons[r.key]?.seen || []), ...r.p.ids])];
    d.lessons[r.key] = { readAt: new Date().toISOString(), seen };
    if (r.n === r.total) d.lessons[r.base] = { readAt: new Date().toISOString() };
  });
  store.logActivity(1);
}

/* ---------------- Étapes ---------------- */
// Chaque étape prépare son contenu au moment où on y arrive ; elle est sautée si elle est vide.
const stateOf = (c) => store.get().cards[cardKey(c.moduleId, c.id)];

function freshCards(mods, n) {
  const max = Math.min(n, newCardsLeft());
  const focus = current()?.focus; // module du passage lu aujourd'hui
  const pool = [...mods.filter((m) => m.id === focus?.mod), ...startedModules(mods).filter((m) => m.id !== focus?.mod)];
  const fresh = pool.flatMap((m) => {
    const cards = m.flashcards.map((c) => toItem(m, c)).filter((c) => !stateOf(c));
    // Après une leçon : cartes de la leçon d'abord ; après la physiopathologie : l'inverse.
    return focus?.physio && m.id === focus.mod ? [...cards.filter((c) => c.physio), ...cards.filter((c) => !c.physio)] : cards;
  });
  return fresh.slice(0, max);
}

function dueNow(mods, n) {
  // Retard important : on commence par les cartes les plus faciles à sauver.
  const due = dueItems(mods).map((c) => [srs.recallToday(stateOf(c)) || 0, c]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  return interleave(due.slice(0, n));
}

function whyNow(mods) {
  const focus = current()?.focus;
  const m = mods.find((x) => x.id === focus?.mod);
  const linked = (m?.why || []).filter((w) => focus.ids.includes(w.section)).map((w) => toItem(m, w, true)).filter((w) => !stateOf(w));
  if (linked.length) return linked.slice(0, 2);
  return whyQueue(startedModules(mods), 1);
}

function pickCase(mods) {
  const done = store.get().cases;
  const all = startedModules(mods).filter((m) => store.get().lessons[m.id]).flatMap((m) => m.cases.map((c) => ({ mod: m, cas: c, st: done[`${m.id}:${c.id}`] })));
  const unseen = all.filter((x) => !x.st); if (unseen.length) return unseen[0];
  return shuffle(all.filter((x) => x.st.last < 80))[0] || null;
}

const STEPS = [
  {
    id: 'revoir', emoji: '🔁', title: 'Réviser',
    size: (mods, s) => { const n = Math.min(s.reviews, dueItems(mods).length); return n && { text: `${n} carte${n > 1 ? 's' : ''} à revoir`, min: n * COST.review }; },
    run: (box, mods, s, next) => {
      const items = dueNow(mods, s.reviews);
      if (!items.length) return next();
      return runCards(box, items, { finish: (r) => pause(box, summaryHtml(r), next) });
    },
  },
  {
    id: 'lire', emoji: '📘', title: 'Découvrir',
    size: (mods) => { const r = nextPassage(mods); return r && { text: `${r.mod.emoji} ${r.p.titles.at(-1)}`, min: COST.read }; },
    run: (box, mods, s, next) => {
      const r = nextPassage(mods);
      if (!r) return next();
      box.innerHTML = `<p class="subtitle">${r.mod.emoji} ${esc(r.mod.title)}${r.physio ? ' · physiopathologie' : ''} · passage ${r.n} sur ${r.total}</p>
        <article class="lesson">${render(r.p.md)}</article>
        <div class="actions"><button class="btn primary" id="read">J'ai lu, je me teste →</button></div>`;
      enhance(box);
      box.querySelector('#read').addEventListener('click', () => {
        markRead(r);
        save({ focus: { mod: r.mod.id, physio: r.physio, ids: r.p.ids } });
        next();
      });
      return undefined;
    },
  },
  {
    id: 'apprendre', emoji: '✨', title: 'Apprendre',
    size: (mods, s) => { const n = Math.min(s.fresh, newCardsLeft()); return n && { text: `jusqu'à ${n} nouvelles cartes`, min: n * COST.fresh }; },
    run: (box, mods, s, next) => {
      const items = freshCards(mods, s.fresh);
      if (!items.length) return next();
      return runCards(box, items, { finish: (r) => pause(box, summaryHtml(r), next) });
    },
  },
  {
    id: 'comprendre', emoji: '💡', title: 'Comprendre',
    size: () => ({ text: 'un « pourquoi ? » à expliquer', min: COST.why }),
    run: (box, mods, s, next) => {
      const items = whyNow(mods);
      if (!items.length) return next();
      return runCards(box, items, { finish: next });
    },
  },
  {
    id: 'appliquer', emoji: '🩺', title: 'Appliquer',
    size: (mods, s) => {
      const c = s.app === 'cas' && pickCase(mods);
      return c ? { text: `un cas clinique : ${c.cas.titre}`, min: COST.cas } : { text: `${s.qcm} questions de QCM`, min: s.qcm * COST.qcm };
    },
    run: (box, mods, s, next) => {
      const after = () => { box.insertAdjacentHTML('beforeend', '<div class="actions"><button class="btn primary" id="go">Terminer la séance →</button></div>'); box.querySelector('#go').addEventListener('click', next); };
      const c = s.app === 'cas' && pickCase(mods);
      if (c) return runCase(box, c.mod, c.cas, { finish: after });
      const qs = pickQuestions(startedModules(mods), s.qcm);
      if (!qs.length) return next();
      return runQcm(box, qs, null, { finish: after });
    },
  },
];

function pause(box, html, next) {
  box.innerHTML = `<div class="card">${html || '<p>C\'est fait.</p>'}<div class="actions"><button class="btn primary" id="go">Continuer →</button></div></div>`;
  window.scrollTo(0, 0);
  box.querySelector('#go').addEventListener('click', next);
  box.querySelector('#go').focus({ preventScroll: true });
}

/* ---------------- Vues ---------------- */
export async function viewSeance() {
  const mods = await getAllModules();
  const s = current();
  if (s?.doneAt) return showEnd(mods);
  const size = minutes(); const conf = SIZES[size];
  const done = new Set(s?.done || []);
  const plan = STEPS.map((x) => ({ x, info: x.size(mods, conf) }));
  const total = plan.reduce((n, { x, info }) => n + (info && !done.has(x.id) ? info.min : 0), 0);
  app.innerHTML = `
    <h1>▶️ Ma séance du jour</h1>
    <p class="subtitle">Tout est prêt, dans le bon ordre. Tu peux t'arrêter à tout moment : la séance reprend où tu en étais, jusqu'à ce soir.</p>
    ${done.size ? '' : `<div class="select-row" role="group" aria-label="Durée">${Object.keys(SIZES).map((m) => `<button class="chip ${+m === size ? 'on' : ''}" data-min="${m}">${m} min</button>`).join('')}</div>`}
    <ol class="plan">${plan.map(({ x, info }) => `<li class="${done.has(x.id) ? 'done' : info ? '' : 'skip'}"><span class="plan-emoji" aria-hidden="true">${done.has(x.id) ? '✓' : x.emoji}</span>
      <span><strong>${x.title}</strong><br><span class="plan-text">${done.has(x.id) ? 'fait' : info ? esc(info.text) : "rien aujourd'hui"}</span></span></li>`).join('')}</ol>
    <div class="actions"><button class="btn primary" id="start">${done.size ? 'Reprendre' : 'Commencer'} (environ ${Math.max(1, Math.round(total))} min)</button></div>`;
  app.querySelectorAll('[data-min]').forEach((b) => b.addEventListener('click', () => { store.update((d) => { d.settings.sessionMinutes = +b.dataset.min; }); viewSeance(); }));
  app.querySelector('#start').addEventListener('click', () => { if (!s) save({ startedAt: new Date().toISOString(), done: [] }); play(mods, conf); });
  return undefined;
}

function play(mods, conf) {
  runCleanup();
  const done = current()?.done || [];
  const i = STEPS.findIndex((x) => !done.includes(x.id));
  if (i < 0) { save({ doneAt: new Date().toISOString() }); showEnd(mods); return; }
  const step = STEPS[i];
  app.innerHTML = `
    <div class="steps" aria-label="Étape ${i + 1} sur ${STEPS.length}">${STEPS.map((x, k) => `<span class="${k < i ? 'done' : k === i ? 'on' : ''}">${x.emoji}<span class="steps-name"> ${x.title}</span></span>`).join('')}</div>
    <h1>${step.emoji} ${step.title}</h1><div id="stepBox"></div>`;
  window.scrollTo(0, 0);
  let left = false;
  const next = () => {
    if (left) return; left = true;
    save({ step: i + 1, done: [...new Set([...(current()?.done || []), step.id])] });
    play(mods, conf);
  };
  step.run(document.getElementById('stepBox'), mods, conf, next);
}

function showEnd(mods) {
  const t = store.today();
  const today = entries().filter((e) => e.kind !== 'r' && dayOf(e.t) === t);
  const ok = today.filter((e) => e.ok).length;
  const tomorrow = srs.addDays(t, 1);
  const cards = store.get().cards;
  const due = mods.flatMap((m) => [...m.flashcards, ...m.why].map((c) => cards[cardKey(m.id, c.id)])).filter((c) => c && c.due <= tomorrow).length;
  app.innerHTML = `
    <h1>🎉 Séance terminée</h1>
    <p class="subtitle">Le plus important est de revenir demain, même dix minutes.</p>
    <div class="grid">
      <div class="card stat"><div class="value">${today.length}</div><div class="label">réponses aujourd'hui</div></div>
      <div class="card stat"><div class="value">${today.length ? `${Math.round((ok / today.length) * 100)} %` : '–'}</div><div class="label">justes du premier coup</div></div>
      <div class="card stat"><div class="value">${store.streak()} 🔥</div><div class="label">jours d'affilée</div></div>
      <div class="card stat"><div class="value">${due}</div><div class="label">cartes prévues demain</div></div>
    </div>
    <div class="actions"><a class="btn primary" href="#/">Tableau de bord</a><a class="btn" href="#/stats">📈 Ma mémoire</a><button class="btn" id="more">🔁 Faire une autre séance</button></div>`;
  window.scrollTo(0, 0);
  app.querySelector('#more').addEventListener('click', () => { save({ doneAt: null, done: [], step: 0, focus: null }); viewSeance(); });
}
