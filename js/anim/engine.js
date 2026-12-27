// Moteur des animations pédagogiques MediLearn.
//
// Une animation est un objet « définition » (voir js/anim/defs/*.js) :
//   {
//     id, titre, module, viewBox: '0 0 760 420',
//     steps: [{ t: 0, titre, texte }, …]   (t = début de l'étape, en secondes)
//     duree: 14,                            (durée totale, en secondes)
//     variants: [{ id, label }],            (facultatif : comparer normal / maladie / médicament)
//     build(svg, ctx) -> update(t)          (dessine le schéma, renvoie la fonction d'image)
//     quiz: [{ q, options, answer: [i…], explication }]
//   }
// steps, duree et quiz peuvent aussi être des fonctions de la variante.
//
// update(t) doit être une fonction pure du temps : on peut ainsi revenir en arrière,
// sauter d'étape en étape et afficher une image fixe (mouvement réduit).

import { inline } from '../markdown.js';
import * as store from '../store.js';

export const NS = 'http://www.w3.org/2000/svg';

/* ---------------- Outils de dessin et d'interpolation ---------------- */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
/** Progression 0 → 1 de t entre a et b. */
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2);
/** Progression adoucie (ease-in-out) de t entre a et b. */
export const ep = (t, a, b) => ease(prog(t, a, b));
/** 0 → 1 → 0 entre a et b. */
export const bump = (t, a, b) => { const p = prog(t, a, b); return p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p); };
export const frac = (x) => x - Math.floor(x);
export const gauss = (x, mu, s) => Math.exp(-((x - mu) ** 2) / (2 * s * s));

/** Crée un élément SVG. attrs.text = contenu texte. */
export function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') e.textContent = v;
    else if (v != null) e.setAttribute(k, v);
  }
  if (parent) parent.appendChild(e);
  return e;
}
/** Modifie des attributs (évite les écritures inutiles). */
export function set(e, attrs) {
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'text') { if (e.textContent !== String(v)) e.textContent = v; continue; }
    const s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : v;
    if (e.getAttribute(k) !== s) e.setAttribute(k, s);
  }
}
/** Insère du balisage SVG dans un groupe et renvoie un dictionnaire des éléments portant un id local (data-k). */
export function draw(parent, markup) {
  const g = el('g', {}, parent);
  g.innerHTML = markup;
  const refs = {};
  g.querySelectorAll('[data-k]').forEach((x) => { refs[x.getAttribute('data-k')] = x; });
  return refs;
}

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function mix(c1, c2, p) {
  const a = hex(c1); const b = hex(c2);
  return `rgb(${a.map((x, i) => Math.round(lerp(x, b[i], clamp(p)))).join(',')})`;
}

/** Interpolation cubique monotone (Fritsch–Carlson) : courbe lisse passant par des points, sans dépassement. */
export function curve(points) {
  const xs = points.map((p) => p[0]); const ys = points.map((p) => p[1]);
  const n = xs.length;
  const d = []; const m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i]; const b = m[i + 1] / d[i]; const s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i]; const u = (x - xs[i]) / h;
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1; const h10 = u ** 3 - 2 * u ** 2 + u;
    const h01 = -2 * u ** 3 + 3 * u ** 2; const h11 = u ** 3 - u ** 2;
    return h00 * ys[i] + h10 * h * m[i] + h01 * ys[i + 1] + h11 * h * m[i + 1];
  };
}

/** Chemin SVG d'une fonction y = f(x) tracée de x0 à x1 (coordonnées déjà converties par sx, sy). */
export function plot(f, x0, x1, sx, sy, n = 160) {
  if (x1 <= x0) return '';
  let d = '';
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    d += `${i ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(f(x)).toFixed(1)}`;
  }
  return d;
}
export const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);

/** Position sur un chemin SVG (p entre 0 et 1), avec la tangente. */
export function along(path, p) {
  if (!path._len) path._len = path.getTotalLength();
  const L = path._len; const s = clamp(p) * L;
  const a = path.getPointAtLength(s); const b = path.getPointAtLength(Math.min(L, s + 0.5));
  const c = path.getPointAtLength(Math.max(0, s - 0.5));
  const dx = b.x - c.x; const dy = b.y - c.y; const len = Math.hypot(dx, dy) || 1;
  return { x: a.x, y: a.y, tx: dx / len, ty: dy / len };
}

/** Une série d'étiquettes « bulle » qui apparaissent / disparaissent. */
export function fade(e, o) { set(e, { opacity: clamp(o) }); }

export const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ---------------- Lecteur ---------------- */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const resolve = (v, variant) => (typeof v === 'function' ? v(variant) : v);

export function mount(root, def, { compact = false } = {}) {
  const reduced = reducedMotion();
  let variant = def.variants?.[0]?.id || null;
  let steps; let duree; let update; let quiz;
  let t = 0; let playing = false; let speed = 1; let last = 0; let raf = 0; let stopAt = null;
  let autoPause = store.get().settings.animAutoPause !== false;

  root.classList.add('anim');
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', `Animation : ${def.titre}`);
  root.innerHTML = `
    ${def.variants ? `<div class="anim-variants" role="radiogroup" aria-label="Situation">${def.variants.map((v) => `<button class="chip" role="radio" data-variant="${v.id}">${esc(v.label)}</button>`).join('')}</div>` : ''}
    <div class="anim-stage"><svg viewBox="${def.viewBox}" font-family="system-ui, -apple-system, sans-serif" font-size="13" role="img" aria-label="${esc(def.titre)}"></svg></div>
    <div class="anim-caption" aria-live="polite"><div class="anim-step"></div><div class="anim-text"></div></div>
    <div class="anim-controls">
      <button class="anim-btn" data-act="prev" title="Étape précédente (←)" aria-label="Étape précédente">⏮</button>
      <button class="anim-btn play" data-act="play" title="Lecture / pause (espace)" aria-label="Lecture">▶</button>
      <button class="anim-btn" data-act="next" title="Étape suivante (→)" aria-label="Étape suivante">⏭</button>
      <div class="anim-track"><input type="range" min="0" max="1000" value="0" aria-label="Position dans l'animation"><div class="anim-ticks"></div></div>
      <button class="anim-btn speed" data-act="speed" title="Vitesse" aria-label="Vitesse de lecture">1×</button>
      ${root.closest('.figure') ? '<button class="anim-btn" data-fullscreen title="Agrandir" aria-label="Agrandir">⛶</button>' : ''}
    </div>
    <div class="anim-options">
      <label><input type="checkbox" data-act="autopause" ${autoPause ? 'checked' : ''}> Pause à la fin de chaque étape</label>
      ${reduced ? '<span class="anim-reduced">Mouvement réduit activé : l\'animation avance image par image.</span>' : ''}
      ${def.quiz ? '<button class="btn anim-quiz-btn" data-act="quiz">🧠 Vérifier ma compréhension</button>' : ''}
    </div>
    <div class="anim-quiz" hidden></div>`;

  const svg = root.querySelector('svg');
  const range = root.querySelector('input[type=range]');
  const playBtn = root.querySelector('[data-act=play]');
  const stepEl = root.querySelector('.anim-step');
  const textEl = root.querySelector('.anim-text');
  const ticks = root.querySelector('.anim-ticks');
  const quizEl = root.querySelector('.anim-quiz');
  if (compact) root.classList.add('compact');

  function setup() {
    steps = resolve(def.steps, variant);
    duree = resolve(def.duree, variant);
    quiz = resolve(def.quiz, variant);
    svg.innerHTML = '';
    update = def.build(svg, { variant, reduced });
    ticks.innerHTML = steps.map((s, i) => `<button class="anim-tick" style="left:${(s.t / duree) * 100}%" data-step="${i}" title="${esc(s.titre)}" aria-label="Aller à l'étape ${i + 1}"></button>`).join('');
    ticks.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => goStep(+b.dataset.step, false)));
    root.querySelectorAll('[data-variant]').forEach((b) => {
      b.classList.toggle('on', b.dataset.variant === variant);
      b.setAttribute('aria-checked', b.dataset.variant === variant);
    });
    quizEl.hidden = true; quizEl.innerHTML = '';
    t = 0; render();
  }

  const stepIndex = (x) => { let k = 0; for (let i = 0; i < steps.length; i++) if (x >= steps[i].t - 1e-6) k = i; return k; };
  const stepEnd = (k) => (k + 1 < steps.length ? steps[k + 1].t : duree);
  let shownStep = -1;

  function render() {
    update(t);
    range.value = Math.round((t / duree) * 1000);
    const k = stepIndex(t);
    if (k !== shownStep) {
      shownStep = k;
      const s = steps[k];
      stepEl.innerHTML = `<span class="pill a">Étape ${k + 1} / ${steps.length}</span> <strong>${inline(s.titre)}</strong>`;
      textEl.innerHTML = inline(s.texte);
      ticks.querySelectorAll('.anim-tick').forEach((b, i) => b.classList.toggle('done', i <= k));
    }
  }

  function setPlaying(p) {
    playing = p;
    playBtn.textContent = p ? '⏸' : '▶';
    playBtn.setAttribute('aria-label', p ? 'Pause' : 'Lecture');
    if (p) { last = performance.now(); raf = requestAnimationFrame(loop); } else cancelAnimationFrame(raf);
  }

  function loop(now) {
    if (!root.isConnected) { playing = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    t += dt * speed;
    if (stopAt != null && t >= stopAt) { t = stopAt; stopAt = null; render(); setPlaying(false); return; }
    if (t >= duree) { t = duree; render(); setPlaying(false); finished(); return; }
    render();
    if (playing) raf = requestAnimationFrame(loop);
  }

  function finished() {
    store.update((d) => { d.animations = d.animations || {}; d.animations[def.id] = { ...(d.animations[def.id] || {}), seen: store.today() }; });
    const btn = root.querySelector('[data-act=quiz]');
    if (btn && quizEl.hidden) btn.classList.add('primary');
  }

  // Lecture : joue l'étape en cours jusqu'à sa fin (si pause auto), sinon jusqu'au bout.
  function play() {
    if (t >= duree - 1e-3) t = 0;
    if (reduced) { const k = stepIndex(t); goStep(t < stepEnd(k) - 0.01 ? k : k + 1); return; }
    const k = stepIndex(t);
    stopAt = autoPause && k + 1 < steps.length ? stepEnd(k) - 1e-3 : null;
    setPlaying(true);
  }

  // Aller à l'étape k. En mouvement réduit (ou sur demande), on montre directement l'image finale de l'étape.
  function goStep(k, andPlay = true) {
    setPlaying(false); stopAt = null;
    k = clamp(k, 0, steps.length - 1);
    if (reduced) { t = stepEnd(k) - 1e-3; render(); if (k === steps.length - 1) { t = duree; render(); finished(); } return; }
    t = steps[k].t; render();
    if (andPlay) play();
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'play') { if (playing) setPlaying(false); else play(); }
    if (act === 'next') goStep(stepIndex(t) + (t >= duree - 1e-3 ? 0 : 1));
    if (act === 'prev') { const k = stepIndex(t); goStep(t - steps[k].t > 0.6 && !reduced ? k : k - 1, false); }
    if (act === 'speed') { speed = speed === 1 ? 1.5 : speed === 1.5 ? 0.5 : 1; b.textContent = `${String(speed).replace('.', ',')}×`; }
    if (act === 'quiz') { b.classList.remove('primary'); showQuiz(); }
  });
  root.querySelector('[data-act=autopause]').addEventListener('change', (e) => {
    autoPause = e.target.checked;
    store.update((d) => { d.settings.animAutoPause = autoPause; });
    if (!autoPause) stopAt = null;
  });
  root.querySelectorAll('[data-variant]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.variant === variant) return;
    setPlaying(false); variant = b.dataset.variant; shownStep = -1; setup();
  }));
  range.addEventListener('input', () => { setPlaying(false); stopAt = null; t = (range.value / 1000) * duree; render(); });
  root.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === ' ') { e.preventDefault(); if (playing) setPlaying(false); else play(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); goStep(stepIndex(t) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goStep(stepIndex(t) - 1, false); }
  });
  // Pause automatique quand l'animation sort de l'écran.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => { if (!entries[0].isIntersecting && playing) setPlaying(false); }, { threshold: 0.1 }).observe(root);
  }

  function showQuiz() {
    if (!quiz?.length) return;
    quizEl.hidden = false;
    quizEl.innerHTML = quiz.map((q, qi) => `
      <div class="question" data-qi="${qi}">
        <div class="q">${inline(q.q)}</div>
        <div class="hint">${q.answer.length > 1 ? 'Plusieurs réponses possibles' : 'Une ou plusieurs réponses possibles'}</div>
        ${q.options.map((o, oi) => `<label class="option"><input type="checkbox" value="${oi}"> <span>${String.fromCharCode(65 + oi)}. ${inline(o)}</span></label>`).join('')}
        <div class="actions"><button class="btn primary" data-check="${qi}">Valider</button></div>
        <div class="fb"></div>
      </div>`).join('');
    const results = new Map();
    quizEl.querySelectorAll('[data-check]').forEach((btn) => btn.addEventListener('click', () => {
      const qi = +btn.dataset.check; const q = quiz[qi];
      const box = quizEl.querySelector(`[data-qi="${qi}"]`);
      const chosen = [...box.querySelectorAll('input:checked')].map((x) => +x.value);
      if (!chosen.length) return;
      const ok = chosen.length === q.answer.length && chosen.every((c) => q.answer.includes(c));
      box.querySelectorAll('.option').forEach((opt, oi) => {
        opt.querySelector('input').disabled = true;
        const isAns = q.answer.includes(oi); const picked = chosen.includes(oi);
        if (isAns && picked) opt.classList.add('correct');
        else if (!isAns && picked) opt.classList.add('wrong');
        else if (isAns) opt.classList.add('missed');
      });
      btn.remove();
      box.querySelector('.fb').innerHTML = `<div class="explanation"><strong>${ok ? '✅ Juste' : '❌ Pas tout à fait'}</strong> — réponse : ${q.answer.map((a) => String.fromCharCode(65 + a)).join(', ')}<br>${inline(q.explication || '')}</div>`;
      results.set(qi, ok);
      store.logActivity(1);
      if (results.size === quiz.length) {
        const score = Math.round(([...results.values()].filter(Boolean).length / quiz.length) * 100);
        store.update((d) => {
          d.animations = d.animations || {};
          const p = d.animations[def.id] || {};
          d.animations[def.id] = { ...p, best: Math.max(p.best || 0, score), last: score, lastDate: store.today() };
        });
      }
    }));
    quizEl.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' });
  }

  setup();
  return { destroy() { setPlaying(false); } };
}
