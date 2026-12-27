// Page « Carte des concepts » : une notion au centre, ses liens autour. On navigue de proche en proche.
import { esc, inline, json, css, shuffle, answered, saveScore, getScore, bilan } from './commun.js';
import { getIndex } from '../content.js';

const data = () => json('content/explore/concepts.json');
const COUL = { cardio: '#dc2626', respiratoire: '#0284c7', renal: '#b45309', nerveux: '#7c3aed', digestif: '#15803d', endocrinien: '#be185d', locomoteur: '#475569', cellule: '#0f766e', homeostasie: '#4338ca', vocabulaire: '#525252' };
const SENS = { '+': ['augmente', '＋', '#15803d'], '-': ['diminue', '−', '#c2410c'], '=': ['agit sur', '●', '#64748b'] };
let cache = false; // mode « explique d'abord »

async function charge() {
  await css(); const [d, idx] = await Promise.all([data(), getIndex()]);
  const N = Object.fromEntries(d.noeuds.map(([id, nom, module, def]) => [id, { id, nom, module, def }]));
  const L = d.liens.map(([a, b, s, t]) => ({ a, b, s, t }));
  return { d, N, L, mods: Object.fromEntries(idx.modules.map((m) => [m.id, m])) };
}
const legende = `<p class="carte-legende"><span><i style="background:${SENS['+'][2]}">＋</i> augmente ou active</span><span><i style="background:${SENS['-'][2]}">−</i> diminue ou freine</span><span><i style="background:${SENS['='][2]}">●</i> agit sur, dans un sens ou l'autre</span></p>`;

export async function vueListe(app) {
  const { d, L, mods } = await charge();
  const parMod = Object.keys(mods).map((m) => [mods[m], d.noeuds.filter((n) => n[2] === m)]).filter(([, l]) => l.length);
  const sc = getScore('carte');
  app.innerHTML = `
    <h1>🕸️ Carte des concepts</h1>
    <p class="subtitle">Le corps n'est pas découpé en chapitres. Cette carte relie ${d.noeuds.length} notions des différents modules par ${L.length} liens de cause à effet. Pars d'un thème, puis suis les flèches.</p>
    <div class="actions"><a class="btn primary" href="#/carte/quiz">🎯 Quiz : augmente ou diminue ?${sc ? ` · ${sc.best} %` : ''}</a></div>
    <h2>Partir d'un thème</h2>
    <div class="grid wide">${d.themes.map(([id, t, x]) => `<a class="card module-card" href="#/carte/${id}"><h3>${esc(t)}</h3><p>${esc(x)}</p><div class="meta">${L.filter((l) => l.a === id || l.b === id).length} liens directs</div></a>`).join('')}</div>
    <h2>Toutes les notions</h2><input type="search" id="cq" placeholder="Chercher une notion…" aria-label="Chercher une notion">
    <div id="cl">${parMod.map(([m, l]) => `<div class="carte-mod"><h3>${m.emoji} ${esc(m.title)}</h3><div class="select-row">${l.map(([id, nom]) => `<a class="chip" href="#/carte/${id}" data-nom="${esc(nom)}">${esc(nom)}</a>`).join('')}</div></div>`).join('')}</div>`;
  const plat = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  app.querySelector('#cq').addEventListener('input', (e) => { const q = plat(e.target.value); app.querySelectorAll('.carte-mod').forEach((b) => { let n = 0; b.querySelectorAll('.chip').forEach((c) => { const ok = plat(c.dataset.nom).includes(q); c.hidden = !ok; n += ok; }); b.hidden = !n; }); });
  return null;
}

const coupe = (t, max) => { const out = ['']; for (const m of t.replace(/-/g, '- ').split(' ')) { const l = out[out.length - 1]; const j = l && (l.endsWith('-') ? l + m : `${l} ${m}`); if (l && j.length > max) out.push(m); else out[out.length - 1] = j || m; } return out; };

export async function vueConcept(app, id) {
  const ctx = await charge();
  if (id === 'quiz') return quiz(app, ctx);
  const { N, L, mods } = ctx; const c = N[id];
  if (!c) { app.innerHTML = '<h1>Notion introuvable</h1><p><a href="#/carte">Toute la carte</a></p>'; return null; }
  const entrants = L.filter((l) => l.b === id); const sortants = L.filter((l) => l.a === id);
  const ligne = (l, autre) => `<li class="carte-lien" data-autre="${autre}"><i style="background:${SENS[l.s][2]}" aria-hidden="true">${SENS[l.s][1]}</i><div><a href="#/carte/${autre}"><strong>${esc(N[autre].nom)}</strong></a> <small>${{ '+': 'augmente ou active', '-': 'diminue ou freine', '=': 'dans un sens ou l\'autre' }[l.s]}</small><p class="${cache ? 'cache' : ''}">${inline(l.t)}</p>${cache ? '<button class="chip" data-voir>Voir l\'explication</button>' : ''}</div></li>`;
  app.innerHTML = `
    <div class="breadcrumb"><a href="#/carte">Carte des concepts</a> › ${esc(c.nom)}</div>
    <h1>${esc(c.nom)}</h1><p class="subtitle">${esc(c.def)} <a href="#/module/${c.module}">${mods[c.module].emoji} ${esc(mods[c.module].title)}</a></p>
    <div class="figure carte-fig"><div class="carte-svg"></div>${legende}</div>
    <div class="select-row"><button class="chip ${cache ? 'on' : ''}" id="mode" aria-pressed="${cache}">🧠 Expliquer de tête d'abord</button></div>
    <div class="carte-listes">${entrants.length ? `<div><h2>Ce qui agit sur cette notion</h2><ul>${entrants.map((l) => ligne(l, l.a)).join('')}</ul></div>` : ''}${sortants.length ? `<div><h2>Sur quoi elle agit</h2><ul>${sortants.map((l) => ligne(l, l.b)).join('')}</ul></div>` : ''}</div>`;
  const box = app.querySelector('.carte-svg');
  const dessine = () => { box.innerHTML = carteSvg(c, entrants, sortants, N, box.clientWidth || 600); };
  dessine(); let w = box.clientWidth; const ro = new ResizeObserver(() => { if (Math.abs(box.clientWidth - w) > 20) { w = box.clientWidth; dessine(); } }); ro.observe(box);
  box.addEventListener('click', (e) => { const g = e.target.closest('[data-n]'); if (g && g.dataset.n !== id) location.hash = `#/carte/${g.dataset.n}`; });
  box.addEventListener('keydown', (e) => { const g = e.target.closest('[data-n]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); location.hash = `#/carte/${g.dataset.n}`; } });
  app.querySelector('#mode').onclick = () => { cache = !cache; vueConcept(app, id); };
  app.querySelectorAll('[data-voir]').forEach((b) => { b.onclick = () => { b.previousElementSibling.classList.remove('cache'); b.remove(); answered(); }; });
  return () => ro.disconnect();
}

// Causes à gauche, notion au centre, effets à droite. Une notion liée dans les deux sens apparaît des deux côtés.
function carteSvg(c, entrants, sortants, N, W) {
  W = Math.max(330, Math.min(W, 860)); const petit = W < 560;
  const bw = petit ? Math.floor((W - 92) / 3) + 12 : 180; const bh = petit ? 46 : 40; const pas = bh + (petit ? 8 : 12);
  const H = Math.max(entrants.length, sortants.length, 3) * pas + 20; const cx = W / 2; const cy = H / 2; const cw = petit ? bw - 14 : 190;
  const boite = (n, x, y, w, h, centre) => {
    const max = Math.floor(w / (petit ? 6.3 : 7.6)); const li = coupe(n.nom, max).slice(0, 3); const lh = petit ? 13 : 16; const col = COUL[n.module];
    return `<g data-n="${n.id}" ${centre ? '' : 'tabindex="0" role="link"'} class="${centre ? 'centre' : 'noeud'}" aria-label="${esc(n.nom)}"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="10" fill="${centre ? col : 'var(--panel)'}" stroke="${col}" stroke-width="2"/>${li.map((t, i) => `<text x="${x}" y="${y + (i - (li.length - 1) / 2) * lh + (petit ? 4 : 5)}" text-anchor="middle" font-size="${petit ? 11.5 : 14}" font-weight="${centre ? 700 : 500}" fill="${centre ? '#fff' : 'var(--text)'}">${esc(t)}</text>`).join('')}</g>`;
  };
  let traits = ''; let boites = '';
  const cote = (liste, gauche) => liste.forEach((l, i) => {
    const n = N[gauche ? l.a : l.b]; const y = cy + (i - (liste.length - 1) / 2) * pas; const x = gauche ? bw / 2 + 2 : W - bw / 2 - 2; const [, sym, col] = SENS[l.s];
    const yc = cy + (liste.length > 1 ? ((i / (liste.length - 1)) * 2 - 1) * (bh * 0.32) : 0);
    const [x1, y1, x2, y2] = gauche ? [x + bw / 2, y, cx - cw / 2 - 9, yc] : [cx + cw / 2, yc, x - bw / 2 - 9, y]; const mx = (x1 + x2) / 2;
    traits += `<path d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="2.5"/><path d="M${x2 - 1} ${y2 - 6}L${x2 + 8} ${y2}L${x2 - 1} ${y2 + 6}Z" fill="${col}"/>`;
    const px = gauche ? x + bw / 2 : x - bw / 2 - 12; boites += boite(n, x, y, bw, bh) + `<circle cx="${gauche ? px + 1 : px + 13}" cy="${y - bh / 2 + 2}" r="9" fill="${col}"/><text x="${gauche ? px + 1 : px + 13}" y="${y - bh / 2 + 6.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" pointer-events="none">${sym}</text>`;
  });
  cote(entrants, true); cote(sortants, false);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="Carte autour de : ${esc(c.nom)}">${traits}${boites}${boite(c, cx, cy, cw, petit ? 62 : 64, true)}</svg>`;
}

function quiz(app, { N, L }) {
  const pool = L.filter((l) => l.s !== '=');
  const lancer = () => {
    const qs = shuffle(pool).slice(0, 10); let i = 0; let ok = 0;
    const q = () => {
      if (i >= qs.length) { saveScore('carte', Math.round((ok / qs.length) * 100)); app.innerHTML = `<h1>🎯 Augmente ou diminue ?</h1>${bilan(ok, qs.length)}<div class="actions"><button class="btn primary" id="again">🔁 Recommencer</button><a class="btn" href="#/carte">Retour à la carte</a></div>`; app.querySelector('#again').onclick = lancer; return; }
      const l = qs[i];
      app.innerHTML = `<div class="breadcrumb"><a href="#/carte">Carte des concepts</a> › Quiz</div><h1>🎯 Augmente ou diminue ?</h1><p class="subtitle">Question ${i + 1} / ${qs.length}. Dis-toi pourquoi avant de répondre.</p>
        <div class="question"><div class="q carte-q"><span>${esc(N[l.a].nom)}</span><b aria-label="agit sur">→</b><span>${esc(N[l.b].nom)}</span></div><p class="hint">Quel est l'effet de la première notion sur la seconde ?</p>
        <div class="actions"><button class="btn" data-r="+">＋ Augmente ou favorise</button><button class="btn" data-r="-">− Diminue ou freine</button></div><div id="fb" aria-live="polite"></div></div>`;
      app.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => {
        const juste = b.dataset.r === l.s; if (juste) ok++; answered(); app.querySelectorAll('[data-r]').forEach((x) => { x.disabled = true; if (x.dataset.r === l.s) x.style.cssText = 'opacity:1;border-color:var(--green);background:var(--green-soft)'; });
        app.querySelector('#fb').innerHTML = `<div class="explanation"><strong>${juste ? '✅ Juste' : '❌ C\'est l\'inverse'}</strong><br>${inline(l.t)}</div><div class="actions"><button class="btn primary" id="suite">${i + 1 < qs.length ? 'Question suivante' : 'Voir mon score'}</button><a class="btn" href="#/carte/${l.b}">Voir sur la carte</a></div>`;
        app.querySelector('#suite').onclick = () => { i++; q(); };
      }; });
    };
    q();
  };
  lancer(); return null;
}
