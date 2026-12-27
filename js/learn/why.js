// « Comprendre » : questions « pourquoi ? » (interrogation élaborative) et explications à la Feynman.
import * as store from '../store.js';
import * as srs from '../srs.js';
import { render, inline, extractTerms } from '../markdown.js';
import { getAllModules, getModule } from '../content.js';
import { app, esc, shuffle, cardKey, enhance } from '../ui.js';
import { runCards, summaryHtml, toItem, startedModules, interleave } from './review.js';
import { answerField, bindAnswerField, compare, norm } from './recall.js';

const frDate = (s) => s.split('-').reverse().join('/');
const stateOf = (mod, w) => store.get().cards[cardKey(mod.id, w.id)];

/* ---------------- Accueil de la rubrique ---------------- */
export async function viewComprendre(moduleId, id) {
  if (moduleId === 'pourquoi') return viewWhySession();
  if (moduleId && id) return viewFeynman(moduleId, id);
  const mods = (await getAllModules()).filter((m) => m.why.length || m.feynman.length);
  const fey = store.get().feynman || {};
  app.innerHTML = `
    <h1>💡 Comprendre</h1>
    <p class="subtitle">Retenir ne suffit pas : ces exercices t'obligent à relier les faits entre eux et à les formuler toi-même.</p>
    <div class="actions"><a class="btn primary" href="#/comprendre/pourquoi">💡 Série de questions « pourquoi ? »</a></div>
    <h2>Expliquer avec tes mots (méthode Feynman)</h2>
    <p class="subtitle">Choisis un sujet et explique-le comme à quelqu'un qui n'y connaît rien. Les endroits où tu bloques montrent ce qu'il faut revoir.</p>
    ${mods.map((m) => `<h3>${m.emoji} ${esc(m.title)}</h3>
      <div class="grid wide">${m.feynman.map((f) => feynmanCard(m, f, fey)).join('')}</div>`).join('')}`;
  return undefined;
}

const feynmanCard = (m, f, fey) => { const s = fey[cardKey(m.id, f.id)]; return `
  <a class="card module-card" href="#/comprendre/${m.id}/${f.id}"><h3>🗣️ ${esc(f.sujet)}</h3><p>${inline(f.consigne)}</p>
  <div class="meta">${s ? `expliqué le ${frDate(s.date)} · ${s.score} % des idées clés` : 'pas encore expliqué'}</div></a>`; };

/** Onglet « Comprendre » d'un module. */
export function renderComprendreTab(el, mod) {
  const fey = store.get().feynman || {};
  el.innerHTML = `
    ${mod.why.length ? `<h2>Pourquoi ?</h2><p class="subtitle">${mod.why.length} questions. Une fois commencées, elles reviennent dans tes révisions.</p>
      <div class="actions"><button class="btn primary" id="startWhy">💡 Répondre aux questions</button></div><div id="whyBox"></div>` : ''}
    ${mod.feynman.length ? `<h2>Expliquer avec tes mots</h2><div class="grid wide">${mod.feynman.map((f) => feynmanCard(mod, f, fey)).join('')}</div>` : ''}`;
  el.querySelector('#startWhy')?.addEventListener('click', (e) => {
    e.target.closest('.actions').remove();
    // D'abord les questions jamais vues ou à revoir ; à défaut, toutes.
    const todo = mod.why.filter((w) => !stateOf(mod, w) || srs.isDue(stateOf(mod, w)));
    startWhys(el.querySelector('#whyBox'), (todo.length ? todo : mod.why).map((w) => toItem(mod, w, true)));
  });
}

function startWhys(box, items) {
  runCards(box, items, { finish: (s) => {
    box.innerHTML = `<div class="card"><h2 style="margin-top:0">✅ Série terminée</h2>${summaryHtml(s)}<p>Ces questions reviendront dans tes révisions, au bon moment.</p>
      <div class="actions"><a class="btn primary" href="#/comprendre">Expliquer un sujet</a><a class="btn" href="#/">Tableau de bord</a></div></div>`;
  } });
}

/** Questions à poser maintenant : à revoir d'abord, puis nouvelles, dans les modules donnés. */
export function whyQueue(mods, n) {
  const all = mods.flatMap((m) => m.why.map((w) => toItem(m, w, true)));
  const st = (c) => store.get().cards[cardKey(c.moduleId, c.id)];
  return [...shuffle(all.filter((c) => srs.isDue(st(c)))), ...shuffle(all.filter((c) => !st(c)))].slice(0, n);
}

async function viewWhySession() {
  const mods = await getAllModules();
  const started = startedModules(mods);
  const items = interleave(whyQueue(started.length ? started : mods.slice(0, 1), 6));
  app.innerHTML = `<div class="breadcrumb"><a href="#/comprendre">Comprendre</a> › Pourquoi ?</div><h1>💡 Pourquoi ?</h1><div id="box"></div>`;
  const box = document.getElementById('box');
  if (!items.length) { box.innerHTML = '<div class="card empty-state"><p>Tu as répondu à toutes les questions des modules commencés. Elles reviendront au bon moment.</p><p><a href="#/parcours">Commencer un autre module</a></p></div>'; return; }
  startWhys(box, items);
}

/** Dans une leçon : ajoute chaque question « pourquoi ? » à la fin de la section dont elle parle. */
export function mountLessonWhys(article, mod) {
  for (const w of mod.why) {
    const box = document.createElement('details');
    box.className = 'why-box';
    box.innerHTML = `<summary>💡 ${inline(w.q)}</summary><div class="why-body"></div>`;
    const head = [...article.querySelectorAll('h2')].find((h) => h.id === w.section);
    let next = head?.nextElementSibling;
    while (next && next.tagName !== 'H2') next = next.nextElementSibling;
    if (next) article.insertBefore(box, next); else article.appendChild(box);
    let stop = null;
    box.addEventListener('toggle', () => {
      if (!box.open) return;
      if (stop) return;
      const body = box.querySelector('.why-body');
      stop = runCards(body, [toItem(mod, w, true)], {
        inline: true,
        finish: () => { const st = stateOf(mod, w); body.innerHTML = `<p>✓ C'est noté. Cette question reviendra dans tes révisions le ${frDate(st.due)}.</p>`; },
      });
    });
  }
}

/* ---------------- Feynman ---------------- */
async function viewFeynman(moduleId, id) {
  const mod = await getModule(moduleId);
  const f = mod.feynman.find((x) => x.id === id);
  if (!f) { app.innerHTML = '<h1>Sujet introuvable</h1><p><a href="#/comprendre">Tous les sujets</a></p>'; return; }
  const key = cardKey(mod.id, f.id);
  const old = store.get().feynman?.[key];
  let text = '';
  app.innerHTML = `
    <div class="breadcrumb"><a href="#/comprendre">Comprendre</a> › ${esc(f.sujet)}</div>
    <h1>🗣️ ${esc(f.sujet)}</h1>
    <p class="subtitle">${mod.emoji} ${esc(mod.title)}</p>
    <div class="callout note"><span class="callout-title">Ta mission</span>${inline(f.consigne)}<br>Fais des phrases simples, sans regarder la leçon. Une comparaison avec la vie de tous les jours est la bienvenue.</div>
    ${old ? `<details class="card"><summary>Revoir ma version du ${frDate(old.date)} (essaie d'abord sans)</summary><p class="pre">${esc(old.text)}</p></details>` : ''}
    <div id="field">${answerField('', { rows: 9, placeholder: "Imagine que tu l'expliques à un ami…" })}</div>
    <div class="actions"><button class="btn primary" id="check">Comparer</button><a class="btn" href="#/module/${mod.id}">Relire la leçon</a></div>
    <div id="result"></div>`;
  const stopMic = bindAnswerField(app, (v) => { text = v; });
  const terms = [...new Map(extractTerms(mod.lesson + (mod.physio || '')).map((t) => [norm(t.term), t])).values()];
  document.getElementById('check').addEventListener('click', () => {
    stopMic();
    const res = document.getElementById('result');
    if (text.trim().split(/\s+/).length < 8) { res.innerHTML = '<p class="need">Écris au moins une ou deux phrases avant de comparer : même incomplètes, elles comptent.</p>'; return; }
    const points = compare(text, f).points;
    const used = terms.filter((t) => ` ${norm(text)} `.includes(` ${norm(t.term)} `)).slice(0, 6);
    res.innerHTML = `
      <div class="question"><div class="q">1. Les idées clés</div>
        <p class="hint">L'app coche celles qu'elle repère d'après les mots. Corrige si elle se trompe.</p>
        ${points.map((p, i) => `<label class="option"><input type="checkbox" data-p="${i}" ${p.ok ? 'checked' : ''}> <span>${inline(p.t)}</span></label>`).join('')}
        <p id="score"></p></div>
      ${used.length ? `<div class="question"><div class="q">2. Les mots savants que tu as employés</div><p class="hint">Quelqu'un qui débute les comprendrait-il ? Vérifie que tu saurais dire chacun autrement.</p>
        ${used.map((t) => `<details class="term-check"><summary>${esc(t.term)}</summary>${esc(t.def)}</details>`).join('')}</div>` : ''}
      <div class="question"><div class="q">${used.length ? 3 : 2}. Un exemple d'explication</div><div class="lesson">${render(f.a)}</div></div>
      <div class="callout retenir"><span class="callout-title">Dernière étape, la plus utile</span>Remonte et complète ton texte là où il manque quelque chose, puis enregistre-le.</div>
      <div class="actions"><button class="btn primary" id="save">💾 Enregistrer ma version</button></div><p id="saved" role="status"></p>`;
    const score = () => Math.round((res.querySelectorAll('[data-p]:checked').length / points.length) * 100);
    const draw = () => { res.querySelector('#score').innerHTML = `<strong>${score()} %</strong> des idées clés`; };
    res.querySelectorAll('[data-p]').forEach((c) => c.addEventListener('change', draw)); draw();
    let counted = false;
    res.querySelector('#save').addEventListener('click', () => {
      store.update((d) => {
        d.feynman = d.feynman || {};
        d.feynman[key] = { text: text.trim(), date: store.today(), updatedAt: new Date().toISOString(), score: score(), attempts: (d.feynman[key]?.attempts || 0) + (counted ? 0 : 1) };
      });
      if (!counted) store.logActivity(1);
      counted = true;
      res.querySelector('#saved').innerHTML = '✓ Enregistré. <a href="#/comprendre">Choisir un autre sujet</a>';
    });
    enhance(res);
    res.scrollIntoView({ behavior: 'smooth' });
  });
}
