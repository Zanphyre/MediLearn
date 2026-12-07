// Pharmacocinétique : concentration d'un médicament (fictif) dans le sang après une prise orale,
// une injection intraveineuse, ou des prises répétées (accumulation, plateau, insuffisance rénale).
import { draw, set, el, plot, scale, clamp, frac, prog } from '../engine.js';

const LN2 = Math.LN2;
const KA = 1.5; const F = 0.6; const DOSE = 10; const CME = 2; const CMT = 12;
const ke = (th) => LN2 / th;
const oral1 = (h, th = 4) => (h <= 0 ? 0 : F * DOSE * KA / (KA - ke(th)) * (Math.exp(-ke(th) * h) - Math.exp(-KA * h)));
const iv1 = (h) => (h <= 0 ? 0 : DOSE * Math.exp(-ke(4) * h) * clamp(h / 0.05));
const TAU = 4; const NDOSES = 8;
const rep = (h, th = 4) => { let c = 0; for (let k = 0; k < NDOSES; k++) c += oral1(h - k * TAU, th); return c; };
const gut1 = (h) => (h < 0 ? 0 : Math.exp(-KA * h));
const gutRep = (h) => { let g = 0; for (let k = 0; k < NDOSES; k++) g += gut1(h - k * TAU); return g; };
const mapper = (map) => (t) => {
  for (let i = 0; i < map.length - 1; i++) {
    const [a, ha] = map[i]; const [b, hb] = map[i + 1];
    if (t <= b) return ha + ((t - a) / (b - a)) * (hb - ha);
  }
  return map[map.length - 1][1];
};
const CONF = {
  orale: { D: 15, H: 24, map: [[0, 0], [2, 0], [5, 1.6], [7, 2.5], [11.5, 14], [15, 24]], C: (h) => oral1(h), gut: gut1, yMax: 13 },
  iv: { D: 11, H: 24, map: [[0, 0], [2.5, 0.06], [7, 12], [11, 24]], C: iv1, gut: () => 0, yMax: 13 },
  repetees: { D: 14.5, H: 36, map: [[0, 0], [3, 4.5], [6.5, 12], [11, 30], [14.5, 36]], C: (h) => rep(h), gut: gutRep, yMax: 19.5 },
};

export default {
  id: 'pharmacocinetique',
  titre: "La concentration d'un médicament dans le sang",
  module: 'homeostasie',
  viewBox: '0 0 780 400',
  variants: [{ id: 'orale', label: 'Un comprimé' }, { id: 'iv', label: 'Une injection intraveineuse' }, { id: 'repetees', label: 'Des prises répétées' }],
  duree: (v) => CONF[v].D,
  steps: (v) => ({
    orale: [
      { t: 0, titre: 'La prise du comprimé', texte: "Le comprimé arrive dans l'intestin. Pour l'instant, la concentration dans le sang est nulle. La **zone thérapeutique** (en vert) est la fourchette de concentrations où le médicament est efficace sans être toxique." },
      { t: 2, titre: 'Absorption et premier passage', texte: "Le médicament traverse la paroi de l'intestin, puis passe par la veine porte jusqu'au **foie**, qui en détruit une partie avant qu'il n'atteigne la circulation générale : c'est l'**effet de premier passage**. Ici, seuls 60 % arrivent dans le sang : la **biodisponibilité** est de 60 %." },
      { t: 5, titre: 'Le pic : Cmax et Tmax', texte: "La concentration atteint son maximum (**Cmax**) au bout d'un temps **Tmax** (ici environ 1 h 30). L'effet commence quand la concentration dépasse le seuil d'efficacité." },
      { t: 7, titre: 'Élimination : la demi-vie', texte: "Le foie (métabolisme) et le rein (élimination) font baisser la concentration. Elle est **divisée par deux** à intervalles réguliers : c'est la **demi-vie** (ici 4 heures). 4 h plus tard, la moitié ; encore 4 h, le quart…" },
      { t: 11.5, titre: "Fin de l'effet", texte: "Sous le seuil d'efficacité, l'effet s'arrête : il faudra une nouvelle prise. Après environ **5 demi-vies** (20 h ici), il ne reste quasiment plus rien (3 %). La demi-vie fixe donc le **rythme des prises**." },
    ],
    iv: [
      { t: 0, titre: "L'injection intraveineuse", texte: "Injecté directement dans une veine, le médicament est **immédiatement** dans la circulation : pas d'absorption, pas de premier passage hépatique. La **biodisponibilité** est de **100 %**." },
      { t: 2.5, titre: 'Puis seulement l\'élimination', texte: "La concentration part d'emblée de son maximum, puis diminue de moitié toutes les 4 heures (la demi-vie ne dépend pas de la voie d'administration)." },
      { t: 7, titre: 'Comparaison avec un comprimé', texte: "En pointillés gris, la même dose prise par la bouche : pic plus tardif et plus bas, car une partie est perdue au premier passage. C'est pourquoi la voie IV est utilisée en **urgence**, et pourquoi la dose IV d'un médicament est souvent **plus faible** que sa dose orale." },
    ],
    repetees: [
      { t: 0, titre: 'Première prise', texte: "Un comprimé toutes les **4 heures**, soit toutes les demi-vies (exemple fictif)." },
      { t: 3, titre: "La prise suivante arrive avant l'élimination complète", texte: "À chaque nouvelle prise, il reste encore du médicament de la précédente : les concentrations s'**additionnent** et montent prise après prise. C'est l'**accumulation**." },
      { t: 6.5, titre: "Le plateau (état d'équilibre)", texte: "Au bout d'environ **5 demi-vies** (ici 20 h), ce qui est éliminé entre deux prises égale ce qui est apporté : la concentration oscille dans la **zone thérapeutique**, entre un pic et une vallée stables. C'est pourquoi certains traitements mettent quelques jours à être pleinement efficaces." },
      { t: 11, titre: 'Si le rein élimine mal', texte: "Courbe rouge pâle : le même traitement chez un patient dont le rein élimine moitié moins vite (demi-vie de 8 h, par exemple un sujet âgé ou insuffisant rénal). Le médicament **s'accumule** jusqu'à la zone **toxique** : il faut **réduire la dose** ou espacer les prises." },
    ],
  })[v],
  build(svg, { variant }) {
    const c = CONF[variant];
    const toH = mapper(c.map);
    const sx = scale(0, c.H, 400, 760);
    const sy = scale(0, c.yMax, 340, 50);
    const iv = variant === 'iv'; const repV = variant === 'repetees';
    const tank = (x, label, color, k) => `
      <rect x="${x}" y="110" width="58" height="130" rx="10" class="panel" stroke="${color}" stroke-width="2"/>
      <rect data-k="${k}" x="${x + 4}" width="50" rx="7" fill="${color}" opacity=".75"/>
      <text x="${x + 29}" y="258" text-anchor="middle" font-size="11.5" font-weight="700" fill="${color}">${label}</text>`;
    const R = draw(svg, `
      <defs><marker id="pk-arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#94a3b8"/></marker></defs>
      <g opacity="${iv ? 0.3 : 1}">${tank(20, 'Intestin', '#d97706', 'tGut')}</g>
      <g opacity="${iv ? 0.3 : 1}"><rect x="104" y="140" width="70" height="70" rx="24" fill="#fecaca" stroke="#b91c1c" stroke-width="2"/><text x="139" y="172" text-anchor="middle" font-size="11.5" font-weight="700" fill="#7f1d1d">Foie</text><text x="139" y="188" text-anchor="middle" font-size="9.5" fill="#7f1d1d">1er passage</text></g>
      ${tank(200, 'Sang', '#dc2626', 'tBlood')}
      ${tank(290, 'Éliminé', '#7c3aed', 'tOut')}
      <g stroke="#94a3b8" stroke-width="2" marker-end="url(#pk-arr)"><line x1="80" y1="175" x2="100" y2="175" opacity="${iv ? 0.3 : 1}"/><line x1="176" y1="175" x2="196" y2="175" opacity="${iv ? 0.3 : 1}"/><line x1="260" y1="175" x2="286" y2="175"/></g>
      <text x="139" y="228" text-anchor="middle" font-size="10" fill="#b91c1c" opacity="${iv ? 0 : 1}">40 % détruits</text>
      <text x="317" y="274" text-anchor="middle" font-size="9.5" class="muted">foie, rein</text>
      <g data-k="pills" font-size="22"></g>
      ${iv ? '<g><rect x="208" y="40" width="42" height="14" rx="3" fill="#bae6fd" stroke="#0284c7"/><line x1="250" y1="47" x2="268" y2="47" stroke="#0284c7" stroke-width="2"/><line x1="229" y1="54" x2="229" y2="104" stroke="#0284c7" stroke-width="3"/><text x="229" y="32" text-anchor="middle" font-size="11" font-weight="700" fill="#0284c7">injection IV</text></g>' : ''}
      <g data-k="moving"></g>
      <text data-k="cnt" x="20" y="304" font-size="12" font-weight="600" class="ink"></text>
      <text data-k="cnt2" x="20" y="322" font-size="11.5" class="muted"></text>
      <!-- Graphique -->
      <text x="400" y="34" font-size="12" font-weight="700" class="ink">Concentration dans le sang</text>
      <rect x="400" y="${sy(CMT)}" width="360" height="${sy(CME) - sy(CMT)}" fill="#16a34a" opacity=".1"/>
      <rect x="400" y="50" width="360" height="${Math.max(0, sy(CMT) - 50)}" fill="#dc2626" opacity=".07"/>
      <line x1="400" x2="760" y1="${sy(CME)}" y2="${sy(CME)}" stroke="#16a34a" stroke-dasharray="5 4"/>
      <line x1="400" x2="760" y1="${sy(CMT)}" y2="${sy(CMT)}" stroke="#dc2626" stroke-dasharray="5 4"/>
      <text x="756" y="${sy(CME) - 5}" text-anchor="end" font-size="10.5" fill="#15803d">seuil d'efficacité</text>
      <text x="756" y="${sy(CMT) - 5}" text-anchor="end" font-size="10.5" fill="#b91c1c">seuil de toxicité</text>
      <text x="406" y="${sy(CMT) + 16}" font-size="11" font-weight="700" fill="#15803d">zone thérapeutique</text>
      <line x1="400" y1="46" x2="400" y2="340" class="s-muted" opacity=".6"/><line x1="400" x2="760" y1="340" y2="340" class="s-muted" opacity=".6"/>
      ${Array.from({ length: c.H / 4 + 1 }, (_, i) => i * 4).map((h) => `<text x="${sx(h)}" y="354" text-anchor="middle" font-size="9.5" class="muted">${h}</text>`).join('')}
      <text x="760" y="370" text-anchor="end" font-size="10" class="muted">heures</text>
      <path data-k="cmpOral" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 4" opacity="0"/>
      <path data-k="slow" fill="none" stroke="#f87171" stroke-width="2.5" opacity="0"/>
      <path data-k="ghost" fill="none" stroke="#2563eb" stroke-width="2" opacity=".15"/>
      <path data-k="curve" fill="none" stroke="#2563eb" stroke-width="3.5"/>
      <circle data-k="dot" r="5.5" fill="#2563eb"/>
      <g data-k="peak" opacity="0" font-size="11" font-weight="700" fill="#1d4ed8"><line data-k="pkV" stroke="#1d4ed8" stroke-dasharray="3 3"/><text data-k="pkT"></text><text data-k="pkT2"></text></g>
      <g data-k="halves" opacity="0"></g>
      <g data-k="plateau" opacity="0"><rect x="${sx(20)}" y="${sy(9.6)}" width="${sx(36) - sx(20)}" height="${sy(4.2) - sy(9.6)}" fill="none" stroke="#7c3aed" stroke-dasharray="4 3" rx="6"/><text x="${sx(28)}" y="${sy(9.6) - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#7c3aed">plateau</text></g>
    `);
    set(R.ghost, { d: plot(c.C, 0, c.H, sx, sy, 300) });
    if (iv) set(R.cmpOral, { d: plot(oral1, 0, c.H, sx, sy, 200) });
    if (repV) set(R.slow, { d: plot((h) => rep(h, 8), 0, c.H, sx, sy, 300) });
    // Repères de demi-vie (prise orale)
    if (variant === 'orale') {
      [4, 8, 12, 16].forEach((h, i, a) => {
        if (i === a.length - 1) return;
        const y1 = sy(oral1(h)); const y2 = sy(oral1(a[i + 1]));
        draw(R.halves, `<path d="M${sx(h)} ${y1} H${sx(a[i + 1])} V${y2}" fill="none" stroke="#7c3aed" stroke-width="1.5" stroke-dasharray="3 3"/><text x="${(sx(h) + sx(a[i + 1])) / 2}" y="${y1 - 5}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7c3aed">÷ 2 en 4 h</text>`);
      });
    }
    const tH = 126;
    const fill = (e, v) => { const h = clamp(v) * tH; set(e, { y: 236 - h, height: h }); };
    const dots = []; for (let i = 0; i < 16; i++) dots.push(el('circle', { r: 4, fill: '#2563eb' }, R.moving));

    return (t) => {
      const h = toH(t);
      const C = c.C(h);
      set(R.curve, { d: plot(c.C, 0, h, sx, sy, 300) });
      set(R.dot, { cx: sx(h), cy: sy(C) });
      // Réservoirs
      const g = c.gut(h);
      fill(R.tGut, iv ? 0 : (repV ? g / 1.2 : g));
      fill(R.tBlood, C / c.yMax);
      let elim;
      if (repV) { const doses = Math.min(NDOSES, Math.floor(h / TAU) + 1); elim = (doses * F * 1 - (g * F) - C / DOSE) / (NDOSES * F); } else {
        const absorbed = iv ? (h > 0 ? 1 : 0) : F * (1 - g);
        elim = absorbed - C / DOSE;
      }
      fill(R.tOut, clamp(elim));
      // Flux : absorption (intestin → foie → sang), élimination (sang → dehors)
      const fa = iv ? 0 : KA * g; const fe = ke(4) * C / DOSE * 4;
      dots.forEach((d, i) => {
        const absorb = i < 8; const p = frac(i / 8 + t * 0.7);
        if (absorb) set(d, { cx: 80 + p * 120, cy: 175 + Math.sin(i * 3) * 4, opacity: clamp(fa * 1.2) * (p < 0.92 ? 1 : 0), fill: p > 0.4 && p < 0.65 && i % 3 === 0 ? '#9ca3af' : '#2563eb' });
        else set(d, { cx: 260 + p * 30, cy: 175 + Math.sin(i * 3) * 4, opacity: clamp(fe) * (p < 0.92 ? 1 : 0) });
      });
      set(R.pills, { text: '' });
      set(R.cnt, { text: `Concentration : ${C.toFixed(1).replace('.', ',')} mg/L` });
      set(R.cnt2, { text: C > CMT ? 'zone toxique !' : C >= CME ? 'efficace' : h > 0.1 ? 'sous le seuil d\'efficacité' : '' });
      // Repères
      if (variant === 'orale') {
        const tmax = Math.log(KA / ke(4)) / (KA - ke(4));
        set(R.peak, { opacity: prog(h, tmax, tmax + 0.3) });
        set(R.pkV, { x1: sx(tmax), x2: sx(tmax), y1: sy(oral1(tmax)), y2: 340 });
        set(R.pkT, { x: sx(tmax) + 8, y: sy(oral1(tmax)) - 6, text: 'Cmax' });
        set(R.pkT2, { x: sx(tmax) + 4, y: 334, text: 'Tmax' });
        set(R.halves, { opacity: prog(h, 8, 9) });
      }
      set(R.cmpOral, { opacity: iv && t > 7 ? 1 : 0 });
      set(R.slow, { opacity: repV && t > 11 ? 0.9 : 0 });
      set(R.plateau, { opacity: repV && t > 7.5 && t < 11 ? 1 : 0 });
    };
  },
  quiz: [
    {
      q: 'La **demi-vie** d\'un médicament est de 6 heures. Environ combien de temps faut-il pour qu\'il soit quasiment éliminé ?',
      options: ['Environ 30 heures (5 demi-vies)', '6 heures', '12 heures', 'Il n\'est jamais éliminé'],
      answer: [0],
      explication: "On considère qu'un médicament est quasiment éliminé (97 %) après environ 5 demi-vies : 5 × 6 h = 30 h. De même, en prises répétées, le plateau est atteint après environ 5 demi-vies.",
    },
    {
      q: "Pourquoi la **biodisponibilité** d'un comprimé est-elle souvent inférieure à 100 % ?",
      options: ['Une partie n\'est pas absorbée ou est détruite par le foie lors du premier passage', 'Parce que le rein élimine le comprimé avant qu\'il soit avalé', 'Parce que la demi-vie est trop courte', 'Elle est toujours de 100 %'],
      answer: [0],
      explication: "Par voie orale, le médicament doit être absorbé puis traverser le foie avant d'atteindre la circulation générale (effet de premier passage). Par voie intraveineuse, la biodisponibilité est de 100 % par définition.",
    },
  ],
};
