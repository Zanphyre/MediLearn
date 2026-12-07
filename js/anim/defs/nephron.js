// La fabrication de l'urine dans le néphron : filtration, réabsorption, concentration,
// réglage hormonal ; variantes : diabète déséquilibré (glycosurie) et diurétique de l'anse.
import { draw, set, el, along, frac, prog, clamp } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 77.7 + 3.3) * 43758.5453);
// Segments du tubule (chemins) et leur durée de parcours relative
const SEG = [
  { k: 'cap', d: 'M96 112 L 132 112', w: 0.35 },
  { k: 'pct', d: 'M132 112 C 150 84 166 140 184 112 S 218 84 236 112 S 270 140 296 116', w: 1.5 },
  { k: 'desc', d: 'M296 116 L 300 150 L 300 352', w: 1.1 },
  { k: 'bend', d: 'M300 352 Q 300 392 330 392 Q 360 392 360 352', w: 0.35 },
  { k: 'asc', d: 'M360 352 L 360 156', w: 1.1 },
  { k: 'dct', d: 'M360 156 C 380 126 396 176 414 146 S 448 116 466 146 S 500 168 540 140', w: 1.2 },
  { k: 'cd', d: 'M540 140 L 572 140 L 572 404', w: 1.5 },
];
const TOTAL = SEG.reduce((a, s) => a + s.w, 0);

// Types de particules filtrées et où elles quittent le tubule (segment, position) ; null = urine.
function population(variant) {
  const P = [];
  const add = (type, exits) => exits.forEach((e) => P.push({ type, exit: e }));
  const water = [['pct', 0.2], ['pct', 0.35], ['pct', 0.5], ['pct', 0.6], ['pct', 0.75], ['pct', 0.85], ['pct', 0.92], ['desc', 0.3], ['desc', 0.55], ['desc', 0.8], ['cd', 0.3], ['cd', 0.55]];
  const na = [['pct', 0.3], ['pct', 0.55], ['pct', 0.8], ['asc', 0.3], ['asc', 0.6], ['asc', 0.85], ['dct', 0.6], ['cd', 0.4]];
  if (variant === 'furosemide') {
    add('water', [...water.slice(0, 7), ['desc', 0.5], ['cd', 0.4], null, null, null]);
    add('na', [na[0], na[1], na[2], null, null, null, na[6], na[7]]);
  } else if (variant === 'diabete') {
    add('water', [...water.slice(0, 7), ['desc', 0.4], ['desc', 0.75], ['cd', 0.4], null, null]);
    add('na', na);
  } else { add('water', [...water, null]); add('na', na); }
  if (variant === 'diabete') add('glu', [['pct', 0.25], ['pct', 0.45], ['pct', 0.6], ['pct', 0.8], null, null, null, null]);
  else add('glu', [['pct', 0.25], ['pct', 0.45], ['pct', 0.65], ['pct', 0.85]]);
  add('urea', [['cd', 0.7], null, null]);
  return P;
}
const STYLE = {
  water: { fill: '#38bdf8', r: 4.5 }, na: { fill: '#facc15', r: 4.5 }, glu: { fill: '#22c55e', r: 5 }, urea: { fill: '#64748b', r: 4.5 },
};

export default {
  id: 'nephron',
  titre: "La fabrication de l'urine dans le néphron",
  module: 'renal',
  viewBox: '0 0 780 420',
  variants: [{ id: 'normal', label: 'Normal' }, { id: 'diabete', label: 'Diabète déséquilibré' }, { id: 'furosemide', label: "Diurétique de l'anse (furosémide)" }],
  duree: 17.5,
  steps: (v) => [
    { t: 0, titre: '1. La filtration glomérulaire', texte: "Le sang arrive sous pression dans le **glomérule**. L'eau et les petites molécules (sel, glucose, urée, créatinine) traversent le filtre vers la capsule de Bowman. Les **globules rouges** et les **grosses protéines** (albumine) restent dans le sang. Les deux reins filtrent ainsi environ **180 litres par jour** (le DFG, 120 mL/min)." },
    { t: 3.5, titre: '2. Le tubule proximal récupère l\'essentiel', texte: v === 'diabete'
      ? "Normalement, **tout** le glucose est récupéré ici. Mais quand la glycémie dépasse environ **1,8 g/L**, il y a trop de glucose filtré : les transporteurs sont **saturés** et le surplus continue vers l'urine (**glycosurie**), en retenant de l'eau avec lui."
      : "Le tubule proximal renvoie dans le sang environ **2/3 de l'eau et du sodium**, **100 % du glucose** et des acides aminés. Rien d'utile n'est perdu." },
    { t: 7, titre: "3. L'anse de Henlé concentre", texte: v === 'furosemide'
      ? "Le **furosémide** bloque le transporteur qui réabsorbe le sel dans la branche ascendante. Le sodium reste dans le tubule et l'eau le suit : on urine beaucoup plus. C'est le diurétique le plus puissant, utilisé dans l'insuffisance cardiaque (œdèmes, poumon « noyé ») ; il fait perdre aussi du potassium."
      : "L'anse plonge dans la médullaire. La branche **descendante** laisse sortir de l'**eau** ; la branche **ascendante** pompe du **sel** sans laisser passer l'eau. Ce système rend la médullaire très salée, ce qui permettra plus loin de **concentrer** l'urine." },
    { t: 10.5, titre: '4. Le réglage fin, sous contrôle hormonal', texte: "Dans le tubule distal et le **tube collecteur**, les hormones ajustent selon les besoins : l'**aldostérone** fait réabsorber du sodium (et éliminer du potassium), l'**ADH** (hormone antidiurétique) fait réabsorber de l'**eau** quand on est déshydraté. C'est là qu'agissent aussi les autres diurétiques (thiazidiques, spironolactone)." },
    { t: 14, titre: "5. L'urine", texte: v === 'diabete'
      ? "L'urine contient du **glucose** (détectable à la bandelette) et beaucoup d'eau : d'où les urines abondantes (**polyurie**) et la **soif** du diabète déséquilibré."
      : v === 'furosemide'
        ? "Beaucoup plus de sel et d'eau partent dans l'urine : le volume de liquide dans le corps diminue. C'est l'effet recherché pour soulager les œdèmes et faire baisser la pression artérielle."
        : "Il reste ce que le corps veut éliminer : **urée**, **créatinine**, excès d'eau, de sel, de potassium, d'acides, et beaucoup de médicaments. Sur 180 L filtrés, il ne reste qu'environ **1,5 L** d'urine par jour : **99 %** de l'eau a été réabsorbée." },
  ],
  build(svg, { variant }) {
    const R = draw(svg, `
      <rect x="0" y="232" width="640" height="188" fill="#fde68a" opacity=".22"/>
      <text x="8" y="224" font-size="11" class="muted">cortex</text>
      <text x="8" y="250" font-size="11" class="muted">médullaire (très salée en profondeur)</text>
      <!-- Vaisseaux du glomérule -->
      <path data-k="blood" d="M0 92 L 64 104 C 74 66 126 70 124 112 C 122 150 74 158 64 122 L 0 136" fill="none" stroke="#fca5a5" stroke-width="14" stroke-linecap="round"/>
      <circle cx="96" cy="112" r="44" fill="#fff1f2" stroke="#be123c" stroke-width="2.5" opacity=".9"/>
      <g fill="#ef4444" opacity=".8"><circle cx="86" cy="100" r="11"/><circle cx="106" cy="98" r="10"/><circle cx="110" cy="118" r="11"/><circle cx="90" cy="124" r="10"/><circle cx="98" cy="110" r="9"/></g>
      <path data-k="bloodPath" d="M0 92 L 64 104 C 74 66 126 70 124 112 C 122 150 74 158 64 122 L 0 136" fill="none" stroke="none"/>
      <text x="96" y="176" text-anchor="middle" font-size="11.5" font-weight="700" fill="#be123c">Glomérule</text>
      <text x="6" y="84" font-size="10" class="muted">sang qui arrive</text><text x="6" y="152" font-size="10" class="muted">sang qui repart</text>
      <!-- Tubule -->
      <g data-k="hl"></g>
      <g data-k="tub" fill="none" stroke="#c4b5fd" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"></g>
      <g data-k="tubIn" fill="none" stroke="#f5f3ff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"></g>
      <g data-k="paths"></g>
      <g font-size="11" font-weight="600" fill="#5b21b6">
        <text x="214" y="76" text-anchor="middle">tubule proximal</text>
        <text x="290" y="290" text-anchor="end">branche</text><text x="290" y="304" text-anchor="end">descendante</text>
        <text x="372" y="290">branche</text><text x="372" y="304">ascendante</text>
        <text x="330" y="414" text-anchor="middle">anse de Henlé</text>
        <text x="452" y="110" text-anchor="middle">tubule distal</text>
        <text x="558" y="292" text-anchor="end">tube</text><text x="558" y="306" text-anchor="end">collecteur</text>
        <text x="586" y="398" fill="#7c3aed">→ urine</text>
      </g>
      <g data-k="hormones" font-size="11" font-weight="700" opacity="0">
        <rect x="586" y="250" width="110" height="22" rx="11" fill="#dbeafe" stroke="#2563eb"/><text x="641" y="265" text-anchor="middle" fill="#1d4ed8">ADH : + eau</text>
        <rect x="474" y="168" width="148" height="22" rx="11" fill="#fef9c3" stroke="#ca8a04"/><text x="548" y="183" text-anchor="middle" fill="#854d0e">aldostérone : + Na⁺</text>
      </g>
      <g data-k="furo" opacity="0" font-size="11" font-weight="700"><rect x="378" y="320" width="150" height="34" rx="10" fill="#fce7f3" stroke="#db2777"/><text x="453" y="334" text-anchor="middle" fill="#9d174d">💊 furosémide</text><text x="453" y="348" text-anchor="middle" fill="#9d174d" font-weight="400">bloque la réabsorption du sel</text></g>
      <g data-k="parts"></g><g data-k="bparts"></g>
      <!-- Légende et compteurs -->
      <g font-size="11" font-weight="600">
        <circle cx="660" cy="30" r="5" fill="#38bdf8"/><text x="670" y="34" class="ink">eau</text>
        <circle cx="660" cy="50" r="5" fill="#facc15"/><text x="670" y="54" class="ink">sodium (sel)</text>
        <circle cx="660" cy="70" r="5" fill="#22c55e"/><text x="670" y="74" class="ink">glucose</text>
        <circle cx="660" cy="90" r="5" fill="#64748b"/><text x="670" y="94" class="ink">urée, créatinine</text>
        <circle cx="660" cy="110" r="5" fill="#dc2626"/><text x="670" y="114" class="ink">globule rouge</text>
        <circle cx="660" cy="130" r="7" fill="#a855f7"/><text x="672" y="134" class="ink">albumine</text>
      </g>
      <g data-k="counter" opacity="0"><rect x="600" y="300" width="170" height="64" rx="10" class="panel" stroke="#7c3aed"/><text x="612" y="322" font-size="11.5" class="ink">Filtré : <tspan font-weight="800">180 L / jour</tspan></text><text data-k="urine" x="612" y="344" font-size="11.5" class="ink"></text><text data-k="urine2" x="612" y="358" font-size="10" class="muted"></text></g>
    `);
    const segs = SEG.map((s) => {
      el('path', { d: s.d }, R.tub); el('path', { d: s.d }, R.tubIn);
      const hl = el('path', { d: s.d, fill: 'none', stroke: '#fbbf24', 'stroke-width': 30, 'stroke-linecap': 'round', opacity: 0 }, R.hl);
      return { ...s, path: el('path', { d: s.d, fill: 'none', stroke: 'none' }, R.paths), hl };
    });
    const start = []; let acc = 0; segs.forEach((s) => { start.push(acc); acc += s.w; });
    const pop = [...population(variant), ...population(variant)];
    const parts = pop.map((p, i) => ({ ...p, e: el('circle', { r: STYLE[p.type].r, fill: STYLE[p.type].fill, stroke: '#0000002a' }, R.parts), ph: (i * 0.618034) % 1 }));
    const bl = []; for (let i = 0; i < 12; i++) bl.push({ e: el('circle', { r: i % 3 === 0 ? 7 : 5.5, fill: i % 3 === 0 ? '#a855f7' : '#dc2626', stroke: '#0000002a' }, R.bparts), ph: i / 12 });
    const segIdx = Object.fromEntries(SEG.map((s, i) => [s.k, i]));
    const stepSeg = [['cap'], ['pct'], ['desc', 'bend', 'asc'], ['dct', 'cd'], []];
    const steps = [0, 3.5, 7, 10.5, 14];

    return (t) => {
      const k = steps.filter((s) => t >= s).length - 1;
      segs.forEach((s) => set(s.hl, { opacity: stepSeg[k].includes(s.k) ? 0.35 : 0 }));
      // Particules filtrées
      parts.forEach((p) => {
        const pos = frac(p.ph + t * 0.075) * TOTAL;
        let si = 0; while (si < segs.length - 1 && pos > start[si] + segs[si].w) si++;
        const u = clamp((pos - start[si]) / segs[si].w);
        let x; let y; let o = 1;
        if (p.exit && (si > segIdx[p.exit[0]] || (si === segIdx[p.exit[0]] && u > p.exit[1]))) {
          // Réabsorbée : elle sort du tubule et retourne vers le sang
          const es = segs[segIdx[p.exit[0]]];
          const a = along(es.path, p.exit[1]);
          const dist = (pos - (start[segIdx[p.exit[0]]] + p.exit[1] * es.w)) * 45;
          const nx = -a.ty; const ny = a.tx;
          const side = es.k === 'asc' || es.k === 'cd' ? 1 : -1;
          x = a.x + nx * side * dist; y = a.y + ny * side * dist;
          o = 1 - clamp((dist - 10) / 26);
        } else {
          const a = along(segs[si].path, u);
          x = a.x + Math.sin(pos * 20 + p.ph * 9) * 2.2; y = a.y + Math.cos(pos * 17 + p.ph * 7) * 2.2;
          if (si === segs.length - 1 && u > 0.97) o = 0;
        }
        set(p.e, { cx: x, cy: y, opacity: o });
      });
      // Sang : globules rouges et albumine ne passent pas le filtre
      bl.forEach((b) => { const a = along(R.bloodPath, frac(b.ph + t * 0.12)); set(b.e, { cx: a.x, cy: a.y }); });
      set(R.hormones, { opacity: prog(t, 10.6, 11.2) });
      set(R.furo, { opacity: variant === 'furosemide' ? prog(t, 7.1, 7.6) : 0 });
      set(R.counter, { opacity: prog(t, 14.1, 14.6) });
      set(R.urine, { text: variant === 'normal' ? 'Urine : ≈ 1,5 L / jour' : variant === 'diabete' ? 'Urine : abondante, sucrée' : 'Urine : beaucoup plus abondante' });
      set(R.urine2, { text: variant === 'normal' ? "99 % de l'eau réabsorbée" : variant === 'diabete' ? 'glycosurie + polyurie' : 'perte de sel, d\'eau (et de K⁺)' });
    };
  },
  quiz: [
    {
      q: "Que trouve-t-on normalement dans l'**urine primitive** (juste après la filtration) ?",
      options: ['Eau, sel, glucose, urée', 'Globules rouges', 'Albumine en grande quantité', 'Plaquettes'],
      answer: [0],
      explication: "Le filtre glomérulaire laisse passer l'eau et les petites molécules, mais retient les cellules et les grosses protéines. Du sang ou des protéines dans les urines signalent une atteinte du glomérule.",
    },
    {
      q: 'Où le **glucose** filtré est-il normalement réabsorbé ?',
      options: ['En totalité dans le tubule proximal', 'Dans le tube collecteur sous l\'effet de l\'ADH', 'Il n\'est jamais réabsorbé', 'Dans la vessie'],
      answer: [0],
      explication: "Le tubule proximal récupère 100 % du glucose filtré… tant que la glycémie reste sous environ 1,8 g/L. Au-delà, les transporteurs sont saturés : c'est la glycosurie du diabète. (Les gliflozines, des antidiabétiques récents, bloquent volontairement ces transporteurs.)",
    },
  ],
};
