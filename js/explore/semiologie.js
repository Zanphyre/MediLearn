// Page « Sémiologie » : sons du cœur et des poumons, signes visibles, quiz d'écoute.
import { SYNTH, jouer, arreter, enCours, position, decoder } from './sons.js';
import { DESSINS, thorax } from './dessins.js';
import { esc, inline, shuffle, json, css, saveScore, getScore, answered, bilan } from './commun.js';

const data = () => json('content/explore/semiologie.json');
const sonsPrets = new Map();
const synth = (id) => { if (!sonsPrets.has(id)) sonsPrets.set(id, SYNTH[id]()); return sonsPrets.get(id); };
async function reel(nom) {
  if (!sonsPrets.has(nom)) {
    const [s, rep] = await Promise.all([decoder(`assets/sons/${nom}.mp3`), json('assets/sons/reperes.json')]);
    const seg = rep[nom].seg; const zones = []; const reperes = [];
    // 1 = B1, 2 = systole, 3 = B2, 4 = diastole (segmentation fournie avec la base)
    for (const [a, b, e] of seg) { if (e === 1) reperes.push([a, 'B1']); if (e === 3) reperes.push([a, 'B2']); if (e === 2) zones.push([a, b, 'Systole', 'sys']); if (e === 4) zones.push([a, b, 'Diastole', 'dia']); }
    sonsPrets.set(nom, { ...s, reperes, zones, court: seg.length > 0 }); // les poumons sont montrés en entier : deux respirations
  }
  return sonsPrets.get(nom);
}
let hp = window.matchMedia?.('(pointer: coarse)').matches ?? false; // téléphone : mode haut-parleur par défaut

/* ---------- Tracé du son ---------- */
function traceur(cv, son, { muet = false } = {}) {
  const c = cv.getContext('2d'); let raf = 0; let fond = null;
  const duree = son.x.length / son.fs; const vue = son.court ? Math.min(duree, 4) : duree; // un vrai enregistrement défile par pages de 4 s
  const styles = () => { const s = getComputedStyle(cv); const v = (n) => s.getPropertyValue(n).trim(); return { ink: v('--text'), muted: v('--muted'), accent: v('--accent'), red: v('--red'), sys: v('--red-soft'), dia: v('--blue-soft') }; };
  let page = -1;
  const dessineFond = (p) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2); const w = cv.clientWidth; const h = cv.clientHeight; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr; const f = document.createElement('canvas'); f.width = cv.width; f.height = cv.height; const g = f.getContext('2d'); g.scale(dpr, dpr);
    const S = styles(); const t0 = p * vue; const X = (t) => ((t - t0) / vue) * w; const haut = 22; const bas = h - 20; const mid = (haut + bas) / 2;
    g.font = '12px system-ui, sans-serif'; g.textAlign = 'center';
    if (!muet) for (const [a, b, nom, type] of son.zones) for (const d of [0, duree, -duree]) { // une zone peut chevaucher la boucle
      const x1 = Math.max(0, X(a + d)); const x2 = Math.min(w, X(b + d)); if (x2 - x1 < 2) continue;
      g.fillStyle = type === 'sys' || type === 'insp' ? S.sys : S.dia; g.fillRect(x1, haut, x2 - x1, bas - haut);
      const court = { Systole: 'Sys.', Diastole: 'Dia.', Inspiration: 'Insp.', Expiration: 'Exp.' }[nom]; const mot = [nom, court].find((m) => x2 - x1 > g.measureText(m).width + 4);
      if (mot) { g.fillStyle = S.muted; g.fillText(mot, (x1 + x2) / 2, h - 5); }
    }
    let m = 0.12; for (const v of son.x) { const a = Math.abs(v); if (a > m) m = a; }
    g.fillStyle = S.accent; const n = son.x.length;
    for (let x = 0; x < w; x++) { const i0 = Math.floor((t0 + (x / w) * vue) * son.fs); const i1 = Math.min(n, Math.floor((t0 + ((x + 1) / w) * vue) * son.fs)); let lo = 0; let hi = 0; for (let i = i0; i < i1; i++) { if (son.x[i] < lo) lo = son.x[i]; if (son.x[i] > hi) hi = son.x[i]; } const k = (bas - haut) / 2 / m; g.fillRect(x, mid - hi * k, 1, Math.max(1, (hi - lo) * k)); }
    if (!muet) { g.fillStyle = S.ink; g.font = '700 12px system-ui, sans-serif'; for (const [t, nom] of son.reperes) { const x = X(t % duree); if (x > 6 && x < w - 6) g.fillText(nom, x + 5, 15); } }
    fond = f; page = p;
  };
  const image = () => {
    const pos = position(); const joue = enCours() === cv.dataset.son; const p = joue && pos != null ? Math.floor(pos / vue) : Math.max(page, 0);
    if (p !== page || !fond) dessineFond(p); if (!fond) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.drawImage(fond, 0, 0);
    if (joue && pos != null) { const x = ((pos - page * vue) / vue) * cv.width; c.fillStyle = styles().red; c.fillRect(x - 1, 0, 3, cv.height); }
  };
  const boucle = () => { image(); raf = enCours() === cv.dataset.son ? requestAnimationFrame(boucle) : 0; };
  const ro = new ResizeObserver(() => { fond = null; image(); }); ro.observe(cv);
  return { image, lance: () => { if (!raf) boucle(); }, fin: () => { cancelAnimationFrame(raf); ro.disconnect(); } };
}

// Lecteur complet dans un élément. Renvoie une fonction de nettoyage.
function lecteur(box, cle, charge, opts = {}) {
  box.innerHTML = `<canvas class="son-trace" data-son="${cle}" aria-hidden="true"></canvas>
    <div class="son-cmd"><button class="btn primary son-play">▶ Écouter</button><button class="chip ${hp ? 'on' : ''} son-hp" aria-pressed="${hp}" title="Rend les sons graves audibles sur un petit haut-parleur">🔈 Mode haut-parleur</button></div>`;
  const cv = box.querySelector('canvas'); const b = box.querySelector('.son-play'); const h = box.querySelector('.son-hp'); let t = null; let son = null; let mort = false;
  const pret = Promise.resolve().then(charge).then((s) => { if (mort) return; son = s; t = traceur(cv, s, opts); t.image(); }).catch((e) => { console.warn(e); b.disabled = true; b.textContent = 'Son indisponible'; });
  const marche = async () => { await pret; if (!son || mort) return; await jouer(cle, son, { hautParleur: hp, fin: () => { b.textContent = '▶ Écouter'; t?.image(); } }); b.textContent = '⏸ Arrêter'; t.lance(); };
  b.onclick = () => (enCours() === cle ? arreter() : marche());
  h.onclick = () => { hp = !hp; h.classList.toggle('on', hp); h.setAttribute('aria-pressed', hp); if (enCours() === cle) marche(); };
  return { marche, fin: () => { mort = true; if (enCours() === cle) arreter(); t?.fin(); } };
}

const CONSEIL = '🎧 Les bruits du cœur sont très graves : mets un casque si tu peux. Sur un téléphone ou un ordinateur portable, garde le « mode haut-parleur ». Si tu n\'entends rien sur iPhone, vérifie que le mode silencieux est désactivé.';

/* ---------- Liste ---------- */
export async function vueListe(app) {
  await css(); const d = await data();
  const carte = (x, e) => `<a class="card module-card semio-card" href="#/semiologie/${x.id}"><h3>${e} ${esc(x.titre)}</h3></a>`;
  const q = (id, t) => { const s = getScore(`son:${id}`); return `<a class="btn primary" href="#/semiologie/quiz-${id}">${t}${s ? ` · ${s.best} %` : ''}</a>`; };
  app.innerHTML = `
    <h1>🩺 Sémiologie : regarder et écouter</h1>
    <p class="subtitle">La sémiologie est l'étude des signes. C'est le premier apprentissage de l'examen du patient en médecine : reconnaître un signe, comprendre son mécanisme, puis penser aux maladies possibles.</p>
    <div class="grid">${d.methode.map(([t, x]) => `<div class="card"><h3>${esc(t)}</h3><p>${inline(x)}</p></div>`).join('')}</div>
    <h2>Où poser le stéthoscope</h2>
    <div class="semio-thorax"><div class="figure">${thorax(d.foyers)}</div><div class="a3d-info" id="foyer" aria-live="polite"><p class="a3d-hint">Touche un point du thorax.</p></div></div>
    <h2>❤️ Écouter le cœur</h2><p class="subtitle">${CONSEIL}</p>
    <div class="actions">${q('coeur', '🎯 Quiz : les bruits du cœur')}</div>
    <div class="grid semio-grid">${d.sons.filter((s) => s.g === 'coeur').map((s) => carte(s, s.reel ? '🎙️' : '🔊')).join('')}</div>
    <h2>🫁 Écouter les poumons</h2><div class="actions">${q('poumon', '🎯 Quiz : les bruits des poumons')}</div>
    <div class="grid semio-grid">${d.sons.filter((s) => s.g === 'poumon').map((s) => carte(s, s.reel ? '🎙️' : '🔊')).join('')}</div>
    <h2>👀 Les signes visibles</h2><div class="actions">${q('signes', '🎯 Quiz : du signe à la maladie')}</div>
    <div class="grid semio-grid">${d.signes.map((s) => carte(s, s.emoji)).join('')}</div>
    <p class="disclaimer">🔊 son de synthèse, fabriqué par MediLearn pour faire ressortir un signe à la fois. 🎙️ contient aussi un son enregistré au stéthoscope. ${esc(d.creditReel)} ${esc(d.creditMannequin)} Ces pages servent à apprendre, pas à se diagnostiquer.</p>`;
  const montre = (g) => { const [n, t] = d.foyers[g.dataset.foyer]; app.querySelectorAll('.foyer').forEach((x) => x.classList.toggle('on', x === g)); const sons = d.sons.filter((s) => s.foyer === g.dataset.foyer); app.querySelector('#foyer').innerHTML = `<strong class="a3d-nom">${esc(n)}</strong><p>${inline(t)}</p>${sons.length ? `<p class="a3d-hint">À écouter ici :</p><div class="select-row">${sons.map((s) => `<a class="chip" href="#/semiologie/${s.id}">${esc(s.titre)}</a>`).join('')}</div>` : ''}`; };
  app.querySelectorAll('.foyer').forEach((g) => { g.addEventListener('click', () => montre(g)); g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); montre(g); } }); });
  return null;
}

const photo = (s) => (s.photo ? `<figure class="figure"><img loading="lazy" src="${esc(s.photo.src)}" alt="${esc(s.photo.alt)}"><figcaption>${esc(s.photo.alt)}<span class="credit"><a href="${esc(s.photo.lien)}" target="_blank" rel="noopener">Source : ${esc(s.photo.credit)}</a></span></figcaption></figure>` : '');

/* ---------- Fiche ---------- */
export async function vueSigne(app, id) {
  await css(); const d = await data();
  if (id.startsWith('quiz-')) return quiz(app, d, id.slice(5));
  const liste = [...d.sons, ...d.signes]; const s = liste.find((x) => x.id === id);
  if (!s) { app.innerHTML = '<h1>Fiche introuvable</h1><p><a href="#/semiologie">Toute la sémiologie</a></p>'; return null; }
  const estSon = d.sons.includes(s); const groupe = estSon ? d.sons.filter((x) => x.g === s.g) : d.signes; const k = groupe.indexOf(s); const prev = groupe[k - 1]; const next = groupe[k + 1];
  const normal = estSon ? groupe[0] : null;
  app.innerHTML = `
    <div class="breadcrumb"><a href="#/semiologie">Sémiologie</a> › ${esc(s.titre)}</div>
    <h1>${estSon ? (s.g === 'coeur' ? '❤️' : '🫁') : s.emoji} ${esc(s.titre)}</h1>
    ${estSon ? `<div class="semio-fiche"><div>
        <div class="card son"><h3>🔊 Son de synthèse</h3><div data-l="synth"></div></div>
        ${s.reel ? `<div class="card son"><h3>🎙️ ${s.g === 'poumon' ? 'Enregistré sur un mannequin' : 'Enregistrement réel'}</h3><div data-l="reel"></div></div>` : ''}
        ${normal !== s ? `<div class="card son"><h3>↔️ Pour comparer : ${esc(normal.titre)}</h3><div data-l="normal"></div></div>` : ''}
      </div><div class="figure semio-foyer">${thorax(d.foyers, [s.foyer])}<figcaption><strong>${esc(d.foyers[s.foyer][0])}</strong><br>${inline(d.foyers[s.foyer][1])}</figcaption></div></div>
      <p class="a3d-hint">${CONSEIL}</p>`
    : `${s.dessin ? `<div class="figure semio-dessin">${DESSINS[s.dessin]}<figcaption><span class="credit">Dessin MediLearn</span></figcaption></div>` : ''}${photo(s)}`}
    <article class="lesson">
      <h2>${estSon ? 'Ce qu\'on entend' : 'Ce qu\'on voit'}</h2><p>${inline(estSon ? s.entend : s.voit)}</p>
      <h2>Pourquoi</h2><p>${inline(s.pourquoi)}</p>
      <div class="callout clinique"><span class="callout-title">À quoi cela fait penser</span><ul>${s.evoque.map((x) => `<li>${inline(x)}</li>`).join('')}</ul></div>
    </article>
    <div class="actions"><a class="btn" href="#/module/${s.module}">📘 Revoir la leçon</a>${prev ? `<a class="btn" href="#/semiologie/${prev.id}">← ${esc(prev.titre)}</a>` : ''}${next ? `<a class="btn" href="#/semiologie/${next.id}">${esc(next.titre)} →</a>` : ''}</div>
    ${s.reel ? `<p class="a3d-credit">${esc(s.g === 'poumon' ? d.creditMannequin : d.creditReel)}</p>` : ''}`;
  if (!estSon) return null;
  const L = [lecteur(app.querySelector('[data-l=synth]'), s.id, () => synth(s.id))];
  if (s.reel) L.push(lecteur(app.querySelector('[data-l=reel]'), s.reel, () => reel(s.reel)));
  if (normal !== s) L.push(lecteur(app.querySelector('[data-l=normal]'), normal.id, () => synth(normal.id)));
  return () => L.forEach((l) => l.fin());
}

/* ---------- Quiz ---------- */
function quiz(app, d, type) {
  const sons = type !== 'signes'; const pool = sons ? d.sons.filter((s) => s.g === type) : d.signes;
  if (!pool.length) { app.innerHTML = '<h1>Quiz introuvable</h1><p><a href="#/semiologie">Toute la sémiologie</a></p>'; return null; }
  const titre = { coeur: '❤️ Quel est ce bruit du cœur ?', poumon: '🫁 Quel est ce bruit des poumons ?', signes: '👀 Quel est ce signe ?' }[type];
  let l = null;
  const lancer = () => {
    const qs = shuffle(pool).slice(0, 8); let i = 0; let ok = 0;
    const question = () => {
      l?.fin(); l = null;
      if (i >= qs.length) {
        saveScore(`son:${type}`, Math.round((ok / qs.length) * 100));
        app.innerHTML = `<h1>${titre}</h1>${bilan(ok, qs.length)}<div class="actions"><button class="btn primary" id="again">🔁 Recommencer</button><a class="btn" href="#/semiologie">Revoir les fiches</a></div>`;
        app.querySelector('#again').onclick = lancer; return;
      }
      const s = qs[i]; const opts = shuffle([s, ...shuffle(pool.filter((x) => x !== s)).slice(0, 3)]);
      // Pour les signes : on donne le mécanisme sans nommer le signe
      app.innerHTML = `<div class="breadcrumb"><a href="#/semiologie">Sémiologie</a> › Quiz</div><h1>${titre}</h1><p class="subtitle">Question ${i + 1} / ${qs.length}${sons ? '. Écoute, repère les deux temps, puis choisis.' : ''}</p>
        <div class="question">${sons ? '<div class="son" id="son"></div>' : `<div class="q">${inline(s.pourquoi)}</div><p>Fait penser, par exemple, à : ${inline(s.evoque[0])}</p>`}
        ${opts.map((o) => `<button class="option a3d-opt" data-o="${o.id}">${esc(o.titre)}</button>`).join('')}<div id="fb" aria-live="polite"></div></div>`;
      if (sons) l = lecteur(app.querySelector('#son'), s.id, () => synth(s.id), { muet: true });
      app.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => {
        const juste = b.dataset.o === s.id; if (juste) ok++; answered();
        app.querySelectorAll('[data-o]').forEach((x) => { x.disabled = true; if (x.dataset.o === s.id) x.classList.add('correct'); else if (x === b) x.classList.add('wrong'); });
        if (sons) { const joue = enCours() === s.id; l.fin(); l = lecteur(app.querySelector('#son'), s.id, () => synth(s.id)); if (joue) l.marche(); }
        app.querySelector('#fb').innerHTML = `<div class="explanation"><strong>${juste ? '✅ Juste' : `❌ C'était : ${esc(s.titre)}`}</strong><br>${inline(sons ? s.entend : s.voit)}</div>${sons ? '' : photo(s)}<div class="actions"><button class="btn primary" id="suite">${i + 1 < qs.length ? 'Question suivante' : 'Voir mon score'}</button><a class="btn" href="#/semiologie/${s.id}">Ouvrir la fiche</a></div>`;
        app.querySelector('#suite').onclick = () => { i++; question(); };
      }; });
    };
    question();
  };
  lancer();
  return () => l?.fin();
}
