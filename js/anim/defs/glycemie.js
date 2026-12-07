// La glycémie autour d'un repas : insuline, glucagon, foie, muscles, rein ;
// comparaison avec un diabète de type 1 non traité et un diabète de type 2.
import { draw, set, el, curve, plot, scale, frac, clamp, prog } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 19.19 + 4.4) * 43758.5453);
const MAP = [[0, 0], [3, 1], [6, 1.7], [9.5, 3], [13.5, 7]];
const toH = (t) => {
  for (let i = 0; i < MAP.length - 1; i++) {
    const [a, ha] = MAP[i]; const [b, hb] = MAP[i + 1];
    if (t <= b) return ha + ((t - a) / (b - a)) * (hb - ha);
  }
  return 7;
};
const DATA = {
  normal: {
    g: curve([[0, 0.9], [1, 0.9], [1.6, 1.35], [2, 1.32], [3, 1.0], [4, 0.84], [5, 0.82], [6, 0.86], [7, 0.88]]),
    ins: curve([[0, 0.15], [1, 0.15], [1.5, 0.8], [2, 0.92], [3, 0.5], [4, 0.2], [7, 0.12]]),
    glu: curve([[0, 0.4], [1, 0.4], [1.6, 0.12], [3, 0.2], [4, 0.45], [5, 0.62], [6, 0.52], [7, 0.45]]),
    eff: 1,
  },
  dt1: {
    g: curve([[0, 1.7], [1, 1.7], [2, 2.75], [3, 3.0], [4, 2.95], [5, 2.85], [7, 2.75]]),
    ins: curve([[0, 0.02], [7, 0.02]]),
    glu: curve([[0, 0.7], [7, 0.72]]),
    eff: 0,
  },
  dt2: {
    g: curve([[0, 1.3], [1, 1.3], [2, 2.05], [3, 2.2], [4, 1.95], [5, 1.65], [6, 1.45], [7, 1.35]]),
    ins: curve([[0, 0.4], [1, 0.4], [2, 1.0], [3, 1.1], [4, 0.9], [5, 0.7], [7, 0.5]]),
    glu: curve([[0, 0.5], [1.6, 0.42], [7, 0.5]]),
    eff: 0.35,
  },
};

export default {
  id: 'glycemie',
  titre: "La glycémie autour d'un repas",
  module: 'endocrinien',
  viewBox: '0 0 780 420',
  variants: [{ id: 'normal', label: 'Normal' }, { id: 'dt1', label: 'Diabète de type 1 (sans insuline)' }, { id: 'dt2', label: 'Diabète de type 2' }],
  duree: 13.5,
  steps: (v) => [
    { t: 0, titre: 'À jeun', texte: v === 'normal'
      ? "Le matin à jeun, la glycémie est autour de **0,9 g/L**. Un peu de **glucagon** (cellules α du pancréas) fait libérer par le **foie** le glucose qu'il a stocké, juste ce qu'il faut pour le cerveau, qui en consomme en permanence."
      : v === 'dt1'
        ? "Dans le **diabète de type 1**, le système immunitaire a détruit les cellules β du pancréas : il n'y a **plus d'insuline**. Même à jeun, rien ne freine le foie, que le glucagon pousse à libérer du glucose : la glycémie est déjà haute."
        : "Dans le **diabète de type 2**, les cellules répondent mal à l'insuline (**insulinorésistance**, favorisée par l'excès de graisse abdominale et la sédentarité). Le pancréas compense en fabriquant **plus** d'insuline, mais la glycémie à jeun est déjà trop haute (≥ 1,26 g/L à deux reprises = diabète)." },
    { t: 3, titre: 'Le repas', texte: "Les glucides du repas sont digérés en **glucose**, absorbé par l'intestin : la glycémie monte." + (v === 'normal' ? '' : " Ici, elle monte beaucoup plus haut et plus longtemps.") },
    { t: 6, titre: v === 'normal' ? "L'insuline fait entrer le glucose" : v === 'dt1' ? 'Pas d\'insuline : le glucose reste dans le sang' : "L'insuline agit mal", texte: v === 'normal'
      ? "Les **cellules β** du pancréas détectent la hausse et sécrètent de l'**insuline**. Elle ouvre les portes des **muscles** et des cellules graisseuses au glucose, et fait stocker le glucose dans le **foie** sous forme de **glycogène**. La glycémie redescend en 2 à 3 heures. L'insuline est la **seule** hormone qui fait baisser la glycémie."
      : v === 'dt1'
        ? "Sans insuline, le glucose ne peut pas entrer dans les muscles : les cellules « ont faim » au milieu de l'abondance. Au-delà d'environ **1,8 g/L**, le rein ne peut plus tout récupérer : du glucose passe dans les **urines** et entraîne de l'eau (urines abondantes, **soif**, amaigrissement). Le traitement est vital : l'**insuline** en injections."
        : "Il y a beaucoup d'insuline, mais les muscles et le foie y répondent mal : le glucose entre lentement, la glycémie reste haute longtemps. Le traitement commence par l'activité physique et l'alimentation, puis la **metformine**, qui améliore l'action de l'insuline." },
    { t: 9.5, titre: 'Entre les repas', texte: v === 'normal'
      ? "Quand la glycémie redescend, l'insuline diminue et le **glucagon** remonte : le foie déstocke son glycogène et libère du glucose. La glycémie reste ainsi entre 0,7 et 1,1 g/L : un bel exemple de **rétrocontrôle négatif** à deux hormones opposées."
      : v === 'dt1'
        ? "La glycémie reste très haute. Sans traitement, l'organisme brûle ses graisses faute de pouvoir utiliser le glucose, et produit des corps cétoniques acides : c'est l'**acidocétose**, une urgence."
        : "Au fil des années, le pancréas s'épuise à force de compenser et produit moins d'insuline : d'autres médicaments, puis souvent l'insuline, deviennent nécessaires. L'hyperglycémie prolongée abîme les vaisseaux (yeux, reins, nerfs, cœur)." },
  ],
  build(svg, { variant }) {
    const D = DATA[variant];
    const sx = scale(0, 7, 440, 760);
    const sg = scale(0, 3.3, 240, 50);
    const sh = scale(0, 1.2, 392, 290);
    const R = draw(svg, `
      <!-- Organes -->
      <rect x="20" y="30" width="130" height="76" rx="16" fill="#fde68a" stroke="#d97706" stroke-width="2"/><text x="85" y="58" text-anchor="middle" font-size="12" font-weight="700" fill="#92400e">Intestin</text><text data-k="meal" x="85" y="80" text-anchor="middle" font-size="18"></text>
      <rect x="220" y="30" width="160" height="76" rx="30" fill="#fbcfe8" stroke="#db2777" stroke-width="2"/><text x="300" y="52" text-anchor="middle" font-size="12" font-weight="700" fill="#9d174d">Pancréas</text>
      <g font-size="10.5" font-weight="600"><circle data-k="beta" cx="262" cy="78" r="14" fill="#93c5fd" stroke="#1d4ed8"/><text x="262" y="82" text-anchor="middle" fill="#1e3a8a">β</text><text x="262" y="102" text-anchor="middle" fill="#1d4ed8">insuline</text>
        <circle data-k="alpha" cx="338" cy="78" r="14" fill="#fdba74" stroke="#c2410c"/><text x="338" y="82" text-anchor="middle" fill="#7c2d12">α</text><text x="338" y="102" text-anchor="middle" fill="#c2410c">glucagon</text></g>
      <g data-k="xbeta" opacity="0"><line x1="250" y1="66" x2="274" y2="90" stroke="#dc2626" stroke-width="3"/><line x1="274" y1="66" x2="250" y2="90" stroke="#dc2626" stroke-width="3"/></g>
      <rect x="10" y="168" width="390" height="50" rx="25" fill="#fee2e2" stroke="#f87171" stroke-width="2"/>
      <text x="22" y="160" font-size="12" font-weight="700" fill="#b91c1c">Sang</text>
      <rect x="20" y="276" width="130" height="86" rx="20" fill="#fecaca" stroke="#b91c1c" stroke-width="2"/><text x="85" y="296" text-anchor="middle" font-size="12" font-weight="700" fill="#7f1d1d">Foie</text>
      <text x="85" y="352" text-anchor="middle" font-size="10" fill="#7f1d1d">glycogène</text>
      <rect x="40" y="306" width="90" height="32" rx="5" fill="#fff" stroke="#b91c1c"/><rect data-k="glyco" x="42" y="308" height="28" rx="4" fill="#f59e0b"/>
      <rect x="180" y="276" width="120" height="86" rx="20" fill="#fecdd3" stroke="#be123c" stroke-width="2"/><text x="240" y="296" text-anchor="middle" font-size="12" font-weight="700" fill="#881337">Muscles, graisse</text>
      <g data-k="doors"></g>
      <rect x="320" y="276" width="80" height="86" rx="30" fill="#e9d5ff" stroke="#7c3aed" stroke-width="2"/><text x="360" y="300" text-anchor="middle" font-size="12" font-weight="700" fill="#5b21b6">Rein</text>
      <text data-k="uri" x="360" y="390" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7c3aed"></text>
      <g data-k="dots"></g><g data-k="moving"></g>
      <!-- Graphique -->
      <text x="440" y="34" font-size="12" font-weight="700" class="ink">Glycémie (g/L)</text>
      <rect x="440" y="${sg(1.1)}" width="320" height="${sg(0.7) - sg(1.1)}" fill="#16a34a" opacity=".1"/>
      <text x="756" y="${sg(1.1) + 13}" text-anchor="end" font-size="10" fill="#15803d">zone normale</text>
      <line x1="440" x2="760" y1="${sg(1.8)}" y2="${sg(1.8)}" stroke="#7c3aed" stroke-dasharray="5 4"/>
      <text x="756" y="${sg(1.8) - 5}" text-anchor="end" font-size="10" fill="#7c3aed">seuil rénal ≈ 1,8</text>
      <line x1="440" y1="44" x2="440" y2="${sg(0)}" class="s-muted" opacity=".6"/><line x1="440" x2="760" y1="${sg(0)}" y2="${sg(0)}" class="s-muted" opacity=".6"/>
      ${[1, 2, 3].map((v) => `<text x="434" y="${sg(v) + 4}" text-anchor="end" font-size="10" class="muted">${v}</text>`).join('')}
      <path data-k="gG" fill="none" stroke="#dc2626" stroke-width="2" opacity=".15"/>
      <path data-k="gl" fill="none" stroke="#dc2626" stroke-width="3.5"/>
      <circle data-k="gDot" r="5" fill="#dc2626"/>
      <text data-k="gTxt" x="600" y="34" font-size="14" font-weight="800" fill="#dc2626"></text>
      <text x="${sx(1)}" y="${sg(0) + 16}" text-anchor="middle" font-size="16">🍽️</text>
      <text x="440" y="282" font-size="12" font-weight="700" class="ink">Hormones dans le sang</text>
      <line x1="440" x2="760" y1="${sh(0)}" y2="${sh(0)}" class="s-muted" opacity=".6"/>
      <path data-k="iG" fill="none" stroke="#1d4ed8" stroke-width="2" opacity=".15"/><path data-k="ins" fill="none" stroke="#1d4ed8" stroke-width="3"/>
      <path data-k="aG" fill="none" stroke="#ea580c" stroke-width="2" opacity=".15"/><path data-k="glu" fill="none" stroke="#ea580c" stroke-width="3"/>
      <text x="${sx(7)}" y="406" text-anchor="end" font-size="10" class="muted">heures</text>
      <g font-size="11" font-weight="700"><text x="600" y="282" fill="#1d4ed8">— insuline</text><text x="680" y="282" fill="#ea580c">— glucagon</text></g>
    `);
    set(R.gG, { d: plot(D.g, 0, 7, sx, sg) }); set(R.iG, { d: plot(D.ins, 0, 7, sx, sh) }); set(R.aG, { d: plot(D.glu, 0, 7, sx, sh) });
    set(R.xbeta, { opacity: variant === 'dt1' ? 1 : 0 });
    const NG = 40; const gl = [];
    for (let i = 0; i < NG; i++) gl.push(el('polygon', { points: '0,-5 4.5,-2.5 4.5,2.5 0,5 -4.5,2.5 -4.5,-2.5', fill: '#16a34a', stroke: '#14532d', 'stroke-width': 0.8 }, R.dots));
    const mv = (n, color, shape) => { const a = []; for (let i = 0; i < n; i++) a.push(el(shape === 'hex' ? 'polygon' : 'circle', shape === 'hex' ? { points: '0,-5 4.5,-2.5 4.5,2.5 0,5 -4.5,2.5 -4.5,-2.5', fill: color } : { r: 3.5, fill: color }, R.moving)); return a; };
    const fromGut = mv(6, '#16a34a', 'hex'); const toMuscle = mv(6, '#16a34a', 'hex'); const liver = mv(6, '#16a34a', 'hex'); const kidney = mv(5, '#16a34a', 'hex');
    const insD = mv(6, '#1d4ed8'); const gluD = mv(6, '#ea580c');
    const doors = [0, 1, 2].map((k) => el('rect', { x: 196 + k * 34, y: 312, width: 22, height: 8, rx: 3 }, R.doors));
    const flowY = (arr, x, y0, y1, k, speed, t) => arr.forEach((e, i) => { const p = frac(i / arr.length + t * speed); const y = y0 + (y1 - y0) * p; const o = clamp(k) * (p < 0.92 ? 1 : 0); if (e.tagName === 'polygon') set(e, { transform: `translate(${(x + Math.sin(i * 2) * 6).toFixed(1)} ${y.toFixed(1)})`, opacity: o }); else set(e, { cx: x + Math.sin(i * 2) * 6, cy: y, opacity: o }); });

    return (t) => {
      const h = toH(t);
      const g = D.g(h); const ins = D.ins(h); const glu = D.glu(h);
      set(R.gl, { d: plot(D.g, 0, h, sx, sg) }); set(R.ins, { d: plot(D.ins, 0, h, sx, sh) }); set(R.glu, { d: plot(D.glu, 0, h, sx, sh) });
      set(R.gDot, { cx: sx(h), cy: sg(g) });
      set(R.gTxt, { text: `${g.toFixed(2).replace('.', ',')} g/L` });
      const n = Math.round((g / 3.1) * NG);
      gl.forEach((e, i) => { const x = 24 + frac(rnd(i) + t * 0.05) * 362; const y = 178 + rnd(i + 50) * 30; set(e, { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, opacity: i < n ? 1 : 0 }); });
      const meal = prog(h, 0.95, 1.1) * (1 - prog(h, 2.0, 2.4));
      set(R.meal, { text: meal > 0.1 ? '🍝' : '' });
      flowY(fromGut, 85, 106, 176, meal, 0.6, t);
      flowY(insD, 262, 104, 176, ins * 1.2, 0.5, t);
      flowY(gluD, 338, 104, 176, glu * 1.2, 0.5, t);
      const uptake = ins * D.eff * Math.min(1.4, g);
      flowY(toMuscle, 240, 212, 300, uptake * 1.5, 0.55, t);
      const store = ins * D.eff - glu * 0.6; // > 0 : le foie stocke ; < 0 : il libère
      flowY(liver, 85, store > 0 ? 212 : 300, store > 0 ? 300 : 212, Math.abs(store) * 2.2, 0.5, t);
      const gs = g > 1.8 ? clamp((g - 1.8) * 1.5) : 0;
      flowY(kidney, 360, 212, 370, gs, 0.5, t);
      set(R.uri, { text: gs > 0.05 ? 'glucose dans les urines' : '' });
      doors.forEach((d) => set(d, { fill: uptake > 0.25 ? '#16a34a' : '#9ca3af', y: uptake > 0.25 ? 304 : 312 }));
      // Réserve de glycogène : se remplit après le repas, se vide entre les repas
      const gly = variant === 'normal' ? 0.45 + 0.35 * prog(h, 1.6, 3) - 0.25 * prog(h, 3.5, 7) : variant === 'dt1' ? 0.15 : 0.35 + 0.1 * prog(h, 1.6, 3.5);
      set(R.glyco, { width: 86 * gly });
    };
  },
  quiz: [
    {
      q: "Quel est le rôle de l'**insuline** ?",
      options: ['Faire baisser la glycémie en faisant entrer le glucose dans les cellules', 'Faire stocker le glucose dans le foie sous forme de glycogène', 'Faire libérer le glucose par le foie', 'Augmenter la glycémie entre les repas'],
      answer: [0, 1],
      explication: "L'insuline (cellules β) est la seule hormone hypoglycémiante : entrée du glucose dans les muscles et la graisse, stockage en glycogène. Le **glucagon** (cellules α) fait l'inverse : il fait libérer le glucose par le foie.",
    },
    {
      q: 'Pourquoi trouve-t-on du **glucose dans les urines** d\'un diabétique mal équilibré ?',
      options: ['La glycémie dépasse ~1,8 g/L : le rein ne peut plus tout réabsorber', 'Le rein fabrique du glucose', 'L\'insuline fait passer le glucose dans les urines', 'C\'est normal chez tout le monde après un repas'],
      answer: [0],
      explication: "Normalement, le rein réabsorbe 100 % du glucose filtré. Au-delà du seuil rénal (environ 1,8 g/L), ses transporteurs sont saturés : c'est la **glycosurie**, qui entraîne de l'eau (polyurie) et donc une soif intense.",
    },
  ],
};
