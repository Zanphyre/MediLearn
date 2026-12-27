// QCM et cas cliniques, avec niveau de confiance avant la correction.
import * as store from '../store.js';
import { render, inline } from '../markdown.js';
import { getAllModules, getModule } from '../content.js';
import { app, esc, shuffle, enhance } from '../ui.js';
import { askConfidence, confidenceButtons, record, lastAnswers } from './journal.js';

const letter = (i) => String.fromCharCode(65 + i);
const banner = (score) => (score >= 80 ? 'good' : score >= 50 ? 'mid' : 'bad');
const validate = () => (askConfidence() ? confidenceButtons('Valider ma réponse, en étant…') : '<div class="actions"><button class="btn primary" data-conf="">Valider</button></div>');

/** Texte adapté à la confiance annoncée. */
function verdict(ok, conf) {
  if (ok) return conf === 'd' ? "✅ Juste, mais au hasard : lis bien l'explication" : '✅ Juste';
  return conf === 's' ? '❌ Tu étais sûr, et pourtant : prends le temps de comprendre pourquoi' : '❌ Pas tout à fait';
}

/** Affiche une question dans `box` et appelle done(ok, conf) après la réponse. */
function askQuestion(box, q, { id, kind, done }) {
  const holder = box.querySelector('.answer-zone');
  holder.innerHTML = `<div class="hint">Une ou plusieurs réponses justes</div>
    ${q.options.map((o, oi) => `<label class="option"><input type="checkbox" value="${oi}"> <span>${letter(oi)}. ${inline(o)}</span></label>`).join('')}
    <div class="validate">${validate()}<p class="need" role="status"></p></div><div class="fb"></div>`;
  holder.querySelectorAll('[data-conf]').forEach((btn) => btn.addEventListener('click', () => {
    const chosen = [...holder.querySelectorAll('input:checked')].map((x) => +x.value);
    if (!chosen.length) { holder.querySelector('.need').textContent = "Coche d'abord au moins une réponse."; return; }
    const conf = btn.dataset.conf;
    const ok = chosen.length === q.answer.length && chosen.every((c) => q.answer.includes(c));
    holder.querySelectorAll('.option').forEach((opt, oi) => {
      opt.querySelector('input').disabled = true;
      const isAns = q.answer.includes(oi); const picked = chosen.includes(oi);
      if (isAns && picked) opt.classList.add('correct');
      else if (picked) opt.classList.add('wrong');
      else if (isAns) opt.classList.add('missed');
    });
    holder.querySelector('.validate').remove();
    holder.querySelector('.fb').innerHTML = `<div class="explanation"><strong>${verdict(ok, conf)}</strong><br>Réponse : ${q.answer.map(letter).join(', ')}<br>${inline(q.explication || '')}</div>`;
    record({ id, grade: ok ? 2 : 0, conf, kind });
    done(ok, conf);
  }));
}

/** Choisit n questions : d'abord les ratées, puis les jamais vues, puis les plus anciennes. */
export function pickQuestions(mods, n) {
  const last = lastAnswers();
  const all = shuffle(mods.flatMap((m) => m.qcm.map((q) => ({ ...q, moduleId: m.id, moduleTitle: m.title }))));
  const get = (q) => last.get(`${q.moduleId}:${q.id}`);
  const failed = all.filter((q) => get(q) && !get(q).ok);
  const unseen = all.filter((q) => !get(q));
  const known = all.filter((q) => get(q)?.ok).sort((a, b) => get(a).t - get(b).t);
  // Les questions ratées occupent au plus la moitié de la série.
  const first = failed.slice(0, Math.ceil(n / 2));
  return [...first, ...unseen, ...known, ...failed.slice(first.length)].slice(0, n);
}

export async function viewQcmRoute(moduleId) {
  const mods = await getAllModules();
  if (moduleId === 'melange') {
    app.innerHTML = `<h1>QCM : mélange de tous les modules</h1>
      <p class="subtitle">Tes questions ratées reviennent en premier, puis celles que tu n'as jamais vues.</p><div id="tab"></div>`;
    return runQcm(document.getElementById('tab'), pickQuestions(mods, 15), null, { again: () => viewQcmRoute('melange') });
  }
  if (moduleId) { location.hash = `#/module/${moduleId}/qcm`; return undefined; }
  const d = store.get();
  app.innerHTML = `
    <h1>QCM</h1>
    <p class="subtitle">Format inspiré des EDN : une ou plusieurs réponses justes par question. Se tester est plus efficace que relire (effet de test).</p>
    <div class="actions"><a class="btn primary" href="#/qcm/melange">🔀 15 questions mélangées (tous modules)</a></div>
    <div class="grid wide">${mods.map((m) => `
      <a class="card module-card" href="#/module/${m.id}/qcm"><h3>${m.emoji} ${esc(m.title)}</h3>
      <p>${m.qcm.length} questions${d.qcm[m.id] ? ` · meilleur score ${d.qcm[m.id].best} %` : ''}</p></a>`).join('')}</div>`;
  return undefined;
}

/** Série de QCM. Avec `finish`, l'appelant affiche lui-même la suite. */
export function runQcm(el, questions, moduleId, { finish, again } = {}) {
  const qs = shuffle(questions);
  const answered = new Map();
  el.innerHTML = qs.map((q, qi) => `<div class="question" data-qi="${qi}">
      ${q.moduleTitle ? `<div class="hint">${esc(q.moduleTitle)}</div>` : ''}
      <div class="q">${qi + 1}. ${inline(q.q)}</div>
      <div class="answer-zone"></div>
    </div>`).join('') + '<div class="qcm-result"></div>';
  const end = () => {
    const good = [...answered.values()].filter(Boolean).length;
    const score = Math.round((good / qs.length) * 100);
    if (moduleId) store.update((d) => { const p = d.qcm[moduleId] || { best: 0, attempts: 0 }; d.qcm[moduleId] = { best: Math.max(p.best, score), last: score, attempts: p.attempts + 1 }; });
    const res = el.querySelector('.qcm-result');
    res.innerHTML = `<div class="result-banner ${banner(score)}">Score : ${score} % (${good}/${qs.length})${score < 80 ? '. Relis les explications, puis refais le QCM dans quelques jours.' : '. Bravo !'}</div>
      ${finish ? '' : '<div class="actions"><button class="btn" id="again">🔁 Recommencer</button></div>'}`;
    res.querySelector('#again')?.addEventListener('click', () => (again ? again() : runQcm(el, questions, moduleId)));
    if (finish) finish({ good, total: qs.length, score }); else res.scrollIntoView({ behavior: 'smooth' });
  };
  qs.forEach((q, qi) => askQuestion(el.querySelector(`[data-qi="${qi}"]`), q, {
    id: `${q.moduleId}:${q.id}`, kind: 'q',
    done: (ok) => { answered.set(qi, ok); if (answered.size === qs.length) end(); },
  }));
}

/* ---------------- Cas cliniques (dossiers progressifs) ---------------- */
export async function viewCasRoute(moduleId, caseId) {
  if (moduleId && caseId) {
    const mod = await getModule(moduleId);
    const cas = mod.cases.find((c) => c.id === caseId);
    if (!cas) { app.innerHTML = '<h1>Cas introuvable</h1><p><a href="#/cas">Tous les cas cliniques</a></p>'; return; }
    app.innerHTML = `<div class="breadcrumb"><a href="#/cas">Cas cliniques</a> › ${esc(cas.titre)}</div><div id="case"></div>`;
    runCase(document.getElementById('case'), mod, cas);
    return;
  }
  const mods = await getAllModules();
  app.innerHTML = `<h1>Cas cliniques</h1>
    <p class="subtitle">Des « dossiers progressifs » simplifiés, comme aux EDN : une histoire de patient qui se dévoile étape par étape. Ils relient l'anatomie, la physiologie et les médicaments.</p><div id="tab"></div>`;
  renderCaseList(document.getElementById('tab'), mods);
}

export function renderCaseList(el, mods) {
  const d = store.get();
  const items = mods.flatMap((m) => m.cases.map((c) => ({ m, c })));
  if (!items.length) { el.innerHTML = '<p class="empty-state">Pas encore de cas pour ce module.</p>'; return; }
  el.innerHTML = `<div class="grid wide">${items.map(({ m, c }) => { const st = d.cases[`${m.id}:${c.id}`]; return `
    <a class="card module-card" href="#/cas/${m.id}/${c.id}"><div class="emoji">🩺</div><h3>${esc(c.titre)}</h3>
    <p>${m.emoji} ${esc(m.title)} · ${c.etapes.length} étapes</p>
    <div class="meta">${st ? `meilleur score : ${st.best} %` : 'pas encore fait'}</div></a>`; }).join('')}</div>`;
}

export function runCase(el, mod, cas, { finish } = {}) {
  let step = 0; let good = 0;
  const show = () => {
    const done = step >= cas.etapes.length;
    el.innerHTML = `
      <h1>🩺 ${esc(cas.titre)}</h1>
      <p class="subtitle">${mod.emoji} ${esc(mod.title)} · ${done ? 'terminé' : `étape ${step + 1} / ${cas.etapes.length}`}</p>
      <div class="case-context lesson">${render(cas.contexte)}</div>
      ${cas.etapes.slice(0, step).map((p) => `<div class="question">${p.contexte ? `<div class="lesson">${render(p.contexte)}</div>` : ''}<div class="q">${inline(p.q)}</div><div class="explanation">${p.answer.map((a) => `✔︎ ${inline(p.options[a])}`).join('<br>')}<br><br>${inline(p.explication)}</div></div>`).join('')}
      <div id="step"></div>`;
    const box = el.querySelector('#step');
    if (done) {
      const score = Math.round((good / cas.etapes.length) * 100);
      store.update((d) => { const k = `${mod.id}:${cas.id}`; const p = d.cases[k] || { best: 0, attempts: 0 }; d.cases[k] = { best: Math.max(p.best, score), last: score, attempts: p.attempts + 1 }; });
      box.innerHTML = `<div class="result-banner ${banner(score)}">Cas terminé : ${good}/${cas.etapes.length} étapes réussies (${score} %).</div>
        ${cas.conclusion ? `<div class="callout retenir"><span class="callout-title">À retenir</span>${render(cas.conclusion)}</div>` : ''}
        ${finish ? '' : `<div class="actions"><a class="btn" href="#/cas">Autres cas</a><a class="btn" href="#/module/${mod.id}">Revoir la leçon</a></div>`}`;
      enhance(el);
      finish?.({ good, total: cas.etapes.length, score });
      return;
    }
    const e = cas.etapes[step];
    box.className = 'question';
    box.innerHTML = `${e.contexte ? `<div class="lesson">${render(e.contexte)}</div>` : ''}<div class="q">${inline(e.q)}</div><div class="answer-zone"></div>`;
    enhance(el);
    askQuestion(box, e, {
      id: `${mod.id}:${cas.id}.${step + 1}`, kind: 'k',
      done: (ok) => {
        if (ok) good++;
        box.insertAdjacentHTML('beforeend', `<div class="actions"><button class="btn primary" id="next">${step + 1 < cas.etapes.length ? 'Étape suivante →' : 'Voir le bilan'}</button></div>`);
        box.querySelector('#next').addEventListener('click', () => { step++; show(); el.querySelector('#step').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      },
    });
  };
  show();
}
