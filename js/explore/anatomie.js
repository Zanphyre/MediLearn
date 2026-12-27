// Page « Anatomie 3D » : liste des scènes, exploration et quiz.
import { loadModel, Viewer } from './viewer3d.js';
import { esc, inline, shuffle, json, css, saveScore, getScore, answered, bilan } from './commun.js';

const data = () => json('content/explore/anatomie.json');
const part = ([k, nom, couleur, info, mode]) => ({ k, nom, couleur, info, interne: mode === 1, fond: mode === 2 });

export async function vueListe(app) {
  await css(); const d = await data();
  app.innerHTML = `
    <h1>🧍 Anatomie en 3D</h1>
    <p class="subtitle">Fais tourner le corps, touche une structure pour savoir ce que c'est, puis teste-toi. Chaque modèle pèse moins de 350 Ko et reste disponible hors ligne après la première ouverture.</p>
    <div class="grid wide">${d.scenes.map((s) => { const sc = getScore(`3d:${s.id}`); const n = s.parts.filter((p) => p[4] !== 2).length; return `
      <a class="card module-card" href="#/anatomie/${s.id}"><div class="emoji">${s.emoji}</div><h3>${esc(s.titre)}</h3>
      <p>${n} structures à explorer</p><div class="meta">${sc ? `meilleur quiz : ${sc.best} %` : 'quiz pas encore fait'}</div></a>`; }).join('')}</div>
    <p class="disclaimer">${esc(d.credit)} Ces modèles servent à apprendre et n'ont pas de valeur diagnostique. <a href="assets/3d/LICENCE.md" target="_blank" rel="noopener">Licence et modifications</a></p>`;
}

export async function vueScene(app, id) {
  await css(); const d = await data(); const s = d.scenes.find((x) => x.id === id);
  if (!s) { app.innerHTML = '<h1>Scène introuvable</h1><p><a href="#/anatomie">Toutes les scènes</a></p>'; return null; }
  const parts = s.parts.map(part); const by = Object.fromEntries(parts.map((p) => [p.k, p])); const vrais = parts.filter((p) => !p.fond);
  app.innerHTML = `
    <div class="breadcrumb"><a href="#/anatomie">Anatomie 3D</a> › ${esc(s.titre)}</div>
    <h1>${s.emoji} ${esc(s.titre)}</h1>
    <p class="subtitle">${esc(s.intro)}</p>
    <div class="a3d">
      <div class="a3d-stage">
        <canvas class="a3d-canvas" tabindex="0" role="img" aria-label="Modèle 3D : ${esc(s.titre)}. Flèches pour tourner, + et - pour zoomer. La liste des structures suit."></canvas>
        <p class="a3d-load">Chargement du modèle (${s.ko} Ko)…</p>
        <div class="a3d-tools">
          <button class="chip" data-v="0">Face</button><button class="chip" data-v="3.1416">Dos</button><button class="chip" data-v="-1.5708">Côté droit</button><button class="chip" data-v="1.5708">Côté gauche</button>
        </div>
      </div>
      <div class="a3d-side">
        <div class="a3d-info" aria-live="polite"></div>
        <div class="select-row a3d-modes"><button class="chip on" data-m="explorer">🔎 Explorer</button><button class="chip" data-m="quiz">🎯 Me tester</button></div>
        <div class="a3d-list"></div>
      </div>
    </div>
    <div class="actions"><a class="btn" href="#/module/${s.module}">📘 Revoir la leçon</a><a class="btn" href="#/anatomie">Autres modèles</a></div>
    <p class="a3d-credit">${esc(d.credit)}</p>`;
  const $ = (q) => app.querySelector(q); const info = $('.a3d-info'); const list = $('.a3d-list');
  let v = null; let dead = false; let mode = 'explorer'; let sel = null; const caches = new Set(); let isole = false;

  const etat = (k) => {
    if (by[k]?.fond) return 'fantome';
    if (mode === 'quiz') return quiz?.etat(k) || 'plein';
    if (caches.has(k)) return 'cache';
    if (sel && (isole || by[sel].interne)) return k === sel ? 'plein' : 'fantome';
    return 'plein';
  };
  const maj = () => { v?.setStates(etat); v?.highlight(mode === 'quiz' ? quiz?.glow : (isole || by[sel]?.interne ? null : sel)); };

  function dessineListe() {
    if (mode !== 'explorer') { list.innerHTML = ''; return; }
    list.innerHTML = `<div class="a3d-items">${vrais.map((p) => `<button class="a3d-item ${p.k === sel ? 'on' : ''} ${caches.has(p.k) ? 'off' : ''}" data-k="${p.k}" aria-pressed="${p.k === sel}"><i style="background:${p.couleur}"></i>${esc(p.nom)}</button>`).join('')}</div>`;
  }
  function dessineInfo() {
    if (mode !== 'explorer') return;
    const p = by[sel];
    info.innerHTML = p ? `<strong class="a3d-nom"><i style="background:${p.couleur}"></i>${esc(p.nom)}</strong><p>${inline(p.info)}</p>
      <div class="select-row"><button class="chip ${isole ? 'on' : ''}" data-a="isole">👻 Voir à travers le reste</button><button class="chip" data-a="cache">${caches.has(p.k) ? '👁 Remettre' : '✂️ Enlever'}</button>${caches.size ? `<button class="chip" data-a="tout">Tout remettre (${caches.size})</button>` : ''}</div>`
      : `<p class="a3d-hint">Touche une structure sur le modèle ou dans la liste. Un doigt pour tourner, deux doigts pour zoomer.</p>${caches.size ? `<button class="chip" data-a="tout">Tout remettre (${caches.size})</button>` : ''}`;
  }
  const choisir = (k) => { sel = k; if (!k) isole = false; dessineInfo(); dessineListe(); maj(); };

  /* Quiz : montrer une structure nommée (en touchant le modèle) ou nommer celle qui est allumée */
  let quiz = null;
  function lancerQuiz() {
    const qs = shuffle(vrais).slice(0, Math.min(8, vrais.length)).map((p, i) => ({ p, type: p.interne || i % 2 ? 'nommer' : 'toucher' }));
    let i = 0; let ok = 0; let fini = false; let rep = null;
    const q = () => qs[i];
    quiz = {
      get glow() { return !fini && (rep || (q().type === 'nommer' && !q().p.interne)) ? q().p.k : null; },
      etat: (k) => (!fini && q().p.interne ? (k === q().p.k ? 'plein' : 'fantome') : (!fini && q().type === 'toucher' && !rep && by[k].interne ? 'fantome' : 'plein')),
      pick(k) { if (!fini && q().type === 'toucher' && !rep && k) repondre(k); },
    };
    const repondre = (k) => { rep = k; if (k === q().p.k) ok++; answered(); draw(); maj(); };
    const draw = () => {
      if (fini) {
        const score = Math.round((ok / qs.length) * 100);
        info.innerHTML = `${bilan(ok, qs.length)}<div class="actions"><button class="btn primary" data-q="again">🔁 Recommencer</button></div><p class="a3d-hint">Meilleur score : ${getScore(`3d:${id}`)?.best ?? score} %</p>`;
        info.querySelector('[data-q]').onclick = lancerQuiz; return;
      }
      const { p, type } = q(); const juste = rep === p.k;
      const opts = q().opts || (q().opts = shuffle([p, ...shuffle(vrais.filter((x) => x !== p)).slice(0, 3)]));
      info.innerHTML = `<p class="a3d-hint">Question ${i + 1} / ${qs.length}</p>
        <strong class="a3d-nom">${type === 'toucher' ? `Touche : ${esc(p.nom)}` : 'Quelle est la structure mise en évidence ?'}</strong>
        ${type === 'nommer' ? opts.map((o) => `<button class="option a3d-opt ${rep ? (o === p ? 'correct' : o.k === rep ? 'wrong' : '') : ''}" data-o="${o.k}" ${rep ? 'disabled' : ''}>${esc(o.nom)}</button>`).join('') : ''}
        ${rep ? `<div class="explanation"><strong>${juste ? '✅ Juste' : `❌ ${type === 'toucher' ? `Tu as touché : ${esc(by[rep].nom)}. La bonne réponse est allumée.` : `C'est : ${esc(p.nom)}.`}`}</strong><br>${inline(p.info)}</div><div class="actions"><button class="btn primary" data-q="next">${i + 1 < qs.length ? 'Question suivante' : 'Voir mon score'}</button></div>`
          : type === 'toucher' ? '<button class="chip" data-q="pass">Je ne sais pas</button>' : ''}`;
      info.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => repondre(b.dataset.o); });
      const b = info.querySelector('[data-q]');
      if (b) b.onclick = () => {
        if (b.dataset.q === 'pass') { rep = 'pass'; answered(); info.innerHTML = ''; draw(); maj(); return; }
        i++; rep = null; if (i >= qs.length) { fini = true; saveScore(`3d:${id}`, Math.round((ok / qs.length) * 100)); }
        draw(); maj();
      };
    };
    by.pass = by.pass || { nom: 'rien' };
    v?.view(0, 0); v?.frame(); draw(); maj();
  }

  app.querySelector('.a3d').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.v != null) v?.view(+t.dataset.v);
    if (t.dataset.k) choisir(sel === t.dataset.k ? null : t.dataset.k);
    if (t.dataset.a === 'isole') { isole = !isole; dessineInfo(); maj(); }
    if (t.dataset.a === 'cache') { if (caches.has(sel)) caches.delete(sel); else { caches.add(sel); sel = null; isole = false; } choisir(sel); }
    if (t.dataset.a === 'tout') { caches.clear(); choisir(sel); }
    if (t.dataset.m) {
      mode = t.dataset.m; app.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === mode));
      sel = null; isole = false; caches.clear();
      if (mode === 'quiz') { dessineListe(); lancerQuiz(); } else { quiz = null; choisir(null); }
    }
  });
  choisir(null);
  const nettoyer = () => { dead = true; v?.destroy(); v = null; };
  loadModel(`assets/3d/${id}.m3d`).then((m) => {
    if (dead) return;
    v = new Viewer($('.a3d-canvas'), m, Object.fromEntries(parts.map((p) => [p.k, p.couleur])), { onPick: (k) => { if (k && by[k].fond) k = null; if (mode === 'quiz') quiz?.pick(k); else choisir(k === sel ? null : k); } });
    app.querySelector('.a3d').viewer = v; // pour les tests
    $('.a3d-load').remove(); maj();
  }).catch((e) => { console.warn(e); if (!dead) $('.a3d-load').textContent = `Impossible d'afficher le modèle : ${e.message}. La liste des structures reste utilisable.`; });
  return nettoyer;
}
