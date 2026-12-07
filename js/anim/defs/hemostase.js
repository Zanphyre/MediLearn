// L'hémostase : vasoconstriction, clou plaquettaire, coagulation, fibrinolyse,
// et le point d'action des antiagrégants et des anticoagulants.
import { draw, set, el, ep, prog, frac, gauss, clamp, lerp } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 127.1 + 311.7) * 43758.5453);
const CX = 380; // centre de la brèche

export default {
  id: 'hemostase',
  titre: "L'arrêt d'un saignement : plaquettes et coagulation",
  module: 'cardio',
  viewBox: '0 0 780 400',
  duree: 19,
  steps: [
    { t: 0, titre: 'La brèche', texte: "La paroi d'un petit vaisseau est rompue : le sang s'échappe. Sous la couche de cellules qui tapisse le vaisseau (l'**endothélium**), du **collagène** est mis à nu. C'est le signal d'alarme qui déclenche toute la suite." },
    { t: 3, titre: 'Vasoconstriction réflexe', texte: "En quelques secondes, le vaisseau se **contracte** : son calibre diminue, le débit de sang et la fuite aussi. Cela ne suffit pas à fermer la brèche, mais cela gagne du temps." },
    { t: 5.5, titre: 'Adhésion des plaquettes', texte: "Les **plaquettes** (en violet) qui passent s'accrochent au collagène grâce à une protéine du sang, le **facteur de von Willebrand**. Elles s'**activent** : elles changent de forme et hérissent des prolongements." },
    { t: 8.5, titre: "Agrégation : le clou plaquettaire", texte: "Les plaquettes activées libèrent des messagers (**ADP**, **thromboxane A2**) qui recrutent d'autres plaquettes : elles s'agrègent en un **clou plaquettaire** qui bouche la brèche en quelques minutes (c'est l'**hémostase primaire**). Les **antiagrégants** agissent ici : l'**aspirine** bloque la fabrication du thromboxane, le **clopidogrel** bloque le récepteur de l'ADP." },
    { t: 11.5, titre: 'Coagulation : le filet de fibrine', texte: "En parallèle, une **cascade de facteurs de coagulation** (des protéines fabriquées par le foie, dont plusieurs ont besoin de **vitamine K**) aboutit à la **thrombine**. Elle transforme le **fibrinogène** soluble en **fibrine**, des fils qui consolident le clou et emprisonnent les globules rouges : c'est le **caillot**. Les **anticoagulants** freinent cette cascade : héparines, AVK (antivitamine K) et AOD (anti-Xa ou anti-thrombine)." },
    { t: 15.5, titre: 'Fibrinolyse', texte: "Une fois la paroi réparée, une enzyme, la **plasmine**, dissout la fibrine : le caillot disparaît. Les **thrombolytiques** utilisent ce mécanisme pour dissoudre en urgence un caillot qui bouche une artère (AVC, infarctus). À l'inverse, si la coagulation se déclenche sans brèche (sang qui stagne, paroi abîmée), un caillot se forme dans le vaisseau : c'est une **thrombose**." },
  ],
  build(svg) {
    const R = draw(svg, `
      <defs><clipPath id="hm-gap"><rect data-k="gapClip" x="${CX}" y="240" width="0" height="70"/></clipPath></defs>
      <!-- Cascade de la coagulation -->
      <g data-k="cascade" font-size="11" font-weight="600" text-anchor="middle">
        <g data-k="c1"><rect x="20" y="8" width="170" height="40" rx="8" fill="#fef3c7" stroke="#d97706"/><text x="105" y="25" fill="#78350f">Lésion : facteur tissulaire</text><text x="105" y="40" fill="#78350f" font-weight="400">mis au contact du sang</text></g>
        <g data-k="c2"><rect x="214" y="8" width="170" height="40" rx="8" fill="#fef3c7" stroke="#d97706"/><text x="299" y="25" fill="#78350f">Cascade de facteurs</text><text x="299" y="40" fill="#78350f" font-weight="400">(foie, vitamine K)</text></g>
        <g data-k="c3"><rect x="408" y="8" width="130" height="40" rx="8" fill="#fef3c7" stroke="#d97706"/><text x="473" y="32" fill="#78350f">Thrombine</text></g>
        <g data-k="c4"><rect x="562" y="8" width="198" height="40" rx="8" fill="#fef3c7" stroke="#d97706"/><text x="661" y="25" fill="#78350f">Fibrinogène → fibrine</text><text x="661" y="40" fill="#78350f" font-weight="400">(soluble → fils insolubles)</text></g>
        <g stroke="#d97706" stroke-width="2"><line x1="190" y1="28" x2="212" y2="28"/><line x1="384" y1="28" x2="406" y2="28"/><line x1="538" y1="28" x2="560" y2="28"/></g>
      </g>
      <!-- Tissu autour du vaisseau -->
      <rect x="0" y="296" width="780" height="104" fill="#fdf2e9"/>
      <text x="14" y="388" font-size="11" class="muted" fill="#9a6b4f">Tissu autour du vaisseau</text>
      <!-- Lumière du vaisseau -->
      <path data-k="lumen" fill="#fee2e2"/>
      <path data-k="wallTop" fill="#fb7185"/>
      <path data-k="wallBot" fill="#fb7185"/>
      <text x="14" y="84" font-size="11" font-weight="600" fill="#fff">Paroi du vaisseau</text>
      <!-- Brèche : collagène exposé -->
      <g clip-path="url(#hm-gap)">
        <rect x="300" y="240" width="160" height="70" fill="#fdf2e9"/>
        <g fill="none" stroke="#eab308" stroke-width="2.5" stroke-linecap="round">
          <path d="M300 282 q10 -8 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0"/>
          <path d="M300 292 q10 -8 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0"/>
        </g>
      </g>
      <g data-k="collagenLbl" font-size="11" font-weight="600" fill="#a16207"><text x="${CX}" y="318" text-anchor="middle">collagène mis à nu</text></g>
      <g data-k="rbc"></g>
      <g data-k="leak"></g>
      <g data-k="plt"></g>
      <g data-k="trapped"></g>
      <g data-k="fibrin" fill="none" stroke="#ca8a04" stroke-width="2" stroke-linecap="round"></g>
      <g data-k="signals"></g>
      <g data-k="plasmin" opacity="0"></g>
      <!-- Médicaments -->
      <g data-k="drugA" opacity="0" font-size="11.5" font-weight="600">
        <rect x="474" y="318" width="290" height="44" rx="10" fill="#f3e8ff" stroke="#7e22ce"/>
        <text x="486" y="336" fill="#581c87">💊 Antiagrégants (aspirine, clopidogrel)</text>
        <text x="486" y="352" fill="#581c87" font-weight="400">empêchent les plaquettes de s'agréger</text>
        <path d="M474 330 Q 440 320 428 296" fill="none" stroke="#7e22ce" stroke-width="1.5"/>
      </g>
      <g data-k="drugC" opacity="0" font-size="11.5" font-weight="600">
        <rect x="474" y="60" width="290" height="44" rx="10" fill="#fef3c7" stroke="#b45309"/>
        <text x="486" y="78" fill="#78350f">💊 Anticoagulants (héparines, AVK, AOD)</text>
        <text x="486" y="94" fill="#78350f" font-weight="400">freinent la cascade et la thrombine</text>
      </g>
      <g data-k="plasLbl" opacity="0" font-size="11.5" font-weight="600"><rect x="474" y="318" width="290" height="44" rx="10" fill="#dcfce7" stroke="#15803d"/><text x="486" y="336" fill="#14532d">✂️ La plasmine découpe la fibrine</text><text x="486" y="352" fill="#14532d" font-weight="400">la paroi réparée, le caillot se dissout</text></g>
    `);
    // Globules rouges qui circulent
    const NR = 30;
    const rbcs = [];
    for (let i = 0; i < NR; i++) rbcs.push(el('ellipse', { rx: 8, ry: 5, fill: '#dc2626', stroke: '#991b1b', 'stroke-width': 1 }, R.rbc));
    // Globules rouges qui fuient par la brèche
    const leaks = [];
    for (let i = 0; i < 9; i++) leaks.push(el('ellipse', { rx: 7, ry: 4.5, fill: '#dc2626', opacity: 0 }, R.leak));
    // Plaquettes du clou : 3 rangées
    const plts = [];
    for (let r = 0; r < 4; r++) {
      for (let k = 0; k < (r === 3 ? 4 : r === 2 ? 5 : 6); k++) {
        const g = el('g', {}, R.plt);
        const rest = el('ellipse', { rx: 7.5, ry: 4.5, fill: '#a855f7', stroke: '#7e22ce' }, g);
        let pts = '';
        for (let j = 0; j < 12; j++) { const a = (j / 12) * Math.PI * 2; const rr = j % 2 ? 5 : 11; pts += `${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr * 0.75).toFixed(1)} `; }
        const act = el('polygon', { points: pts, fill: '#7e22ce', opacity: 0 }, g);
        const idx = plts.length;
        const arrive = r === 0 ? 6 + k * 0.35 + rnd(idx) * 0.3 : 8.8 + (r - 1) * 0.8 + k * 0.18 + rnd(idx) * 0.25;
        plts.push({ g, rest, act, tx: CX - 43 + k * 17 + (r % 2) * 8.5 + (r === 3 ? 8 : 0), ty: 290 - r * 13, arrive, lane: 150 + rnd(idx + 7) * 80 });
      }
    }
    // Signaux chimiques (ADP, TXA2)
    const sigs = [];
    for (let i = 0; i < 4; i++) sigs.push(el('circle', { fill: 'none', stroke: '#a855f7', 'stroke-width': 2, r: 0 }, R.signals));
    const sigLbl = el('text', { x: CX, y: 222, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#7e22ce', text: 'ADP, thromboxane A2' }, R.signals);
    // Filet de fibrine
    const fibs = [];
    for (let i = 0; i < 34; i++) {
      const x1 = CX - 50 + rnd(i) * 64; const y1 = 240 + rnd(i + 50) * 52;
      const a = (rnd(i + 100) - 0.5) * Math.PI * 0.9; const L = 22 + rnd(i + 150) * 26;
      fibs.push(el('path', { d: `M${x1.toFixed(1)} ${y1.toFixed(1)} q ${(Math.cos(a) * L / 2 + 6).toFixed(1)} ${(Math.sin(a) * L / 2 - 6).toFixed(1)} ${(Math.cos(a) * L).toFixed(1)} ${(Math.sin(a) * L).toFixed(1)}`, pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, R.fibrin));
    }
    const trapped = [];
    [[-46, 246], [-14, 238], [20, 242], [50, 254], [-56, 268], [56, 280]].forEach(([dx, y]) => trapped.push(el('ellipse', { cx: CX + dx, cy: y, rx: 7.5, ry: 4.8, fill: '#dc2626', stroke: '#991b1b', opacity: 0 }, R.trapped)));

    return (t) => {
      const gap = 104 * ep(t, 0.2, 1.2) * (1 - ep(t, 16, 18.2));
      const c = 20 * ep(t, 3, 5) * (1 - 0.5 * ep(t, 11, 13)) * (1 - ep(t, 16, 18));
      const off = (x) => c * gauss(x, CX, 150);
      // Parois
      let top = 'M0 66'; let bot = 'M0 300'; let lum = 'M0 98';
      const xs = []; for (let x = 0; x <= 780; x += 20) xs.push(x);
      xs.forEach((x) => { top += ` L${x} ${98 + off(x)}`; });
      top += ' L780 66 Z';
      xs.forEach((x) => { lum += ` L${x} ${98 + off(x)}`; });
      [...xs].reverse().forEach((x) => { lum += ` L${x} ${266 - off(x)}`; });
      lum += ' Z';
      xs.forEach((x) => { bot += ` L${x} ${266 - off(x)}`; });
      bot += ' L780 300 Z';
      set(R.wallTop, { d: top }); set(R.wallBot, { d: bot }); set(R.lumen, { d: lum });
      set(R.gapClip, { x: CX - gap / 2, width: gap, y: 262 - c });
      set(R.collagenLbl, { opacity: clamp(gap / 80) * (1 - prog(t, 8, 9)) });
      // Circulation (le centre du vaisseau se resserre avec la vasoconstriction)
      const k = 1 - c / 90;
      for (let i = 0; i < NR; i++) {
        const lane = 118 + rnd(i) * 108;
        const x = frac(rnd(i + 20) + t * (0.11 + rnd(i + 40) * 0.05) * (1 - c / 60)) * 860 - 40;
        const y = 182 + (lane - 182) * k;
        set(rbcs[i], { cx: x, cy: y, transform: `rotate(${(rnd(i + 3) - 0.5) * 40} ${x.toFixed(0)} ${y.toFixed(0)})` });
      }
      // Fuite par la brèche, de moins en moins importante
      const leak = prog(t, 0.6, 1.4) * (1 - 0.35 * ep(t, 3, 5)) * (1 - prog(t, 7.5, 11));
      leaks.forEach((e, i) => {
        const p = frac(i / leaks.length + t * 0.6);
        const x0 = CX - 30 + rnd(i) * 60;
        set(e, { cx: x0 + (rnd(i + 9) - 0.5) * 120 * p, cy: 230 + 150 * p, opacity: leak * (p < 0.85 ? 1 : 0) });
      });
      // Plaquettes : arrivent avec le flux, adhèrent, s'activent
      let nAct = 0;
      plts.forEach((pl) => {
        const fade = 1 - ep(t, 16, 18.5);
        if (t < pl.arrive) {
          const x = pl.tx - (pl.arrive - t) * 150;
          const s = ep(t, pl.arrive - 0.6, pl.arrive);
          set(pl.g, { transform: `translate(${x.toFixed(1)} ${lerp(pl.lane, pl.ty, s).toFixed(1)})`, opacity: x > -20 ? 1 : 0 });
          set(pl.rest, { opacity: 1 }); set(pl.act, { opacity: 0 });
        } else {
          const a = prog(t, pl.arrive, pl.arrive + 0.6);
          if (a > 0.5) nAct++;
          set(pl.g, { transform: `translate(${pl.tx} ${pl.ty - c * 0.15})`, opacity: fade });
          set(pl.rest, { opacity: 1 - a }); set(pl.act, { opacity: a });
        }
      });
      const sig = prog(t, 8.5, 11.5) > 0 && t < 11.8 ? 1 : 0;
      sigs.forEach((s, i) => { const p = frac(t * 0.8 + i / 4); set(s, { cx: CX - 30 + i * 20, cy: 270, r: 6 + p * 46, opacity: sig * (1 - p) * 0.8 }); });
      set(sigLbl, { opacity: sig });
      // Cascade puis fibrine
      [R.c1, R.c2, R.c3, R.c4].forEach((g, i) => set(g, { opacity: 0.3 + 0.7 * prog(t, 11.6 + i * 0.6, 12.1 + i * 0.6) }));
      fibs.forEach((f, i) => {
        const p = prog(t, 12.8 + rnd(i + 200) * 1.8, 13.8 + rnd(i + 200) * 1.8);
        set(f, { 'stroke-dashoffset': 1 - p, opacity: 1 - ep(t, 15.8, 17.8) });
      });
      trapped.forEach((e, i) => set(e, { opacity: prog(t, 13.4 + i * 0.25, 13.9 + i * 0.25) * (1 - ep(t, 16.2, 18)) }));
      // Médicaments et fibrinolyse
      set(R.drugA, { opacity: prog(t, 9.6, 10.2) * (1 - prog(t, 11.5, 11.9)) });
      set(R.drugC, { opacity: prog(t, 13.2, 13.8) * (1 - prog(t, 15.5, 15.9)) });
      set(R.plasLbl, { opacity: prog(t, 15.7, 16.2) });
          };
  },
  quiz: [
    {
      q: "Un patient prend de l'**aspirine** à faible dose après un infarctus. Sur quelle étape agit-elle ?",
      options: ['L\'agrégation des plaquettes (clou plaquettaire)', 'La transformation du fibrinogène en fibrine', 'La vasoconstriction', 'La dissolution du caillot par la plasmine'],
      answer: [0],
      explication: "L'aspirine est un **antiagrégant** : elle bloque la fabrication du thromboxane A2 par les plaquettes, qui s'agrègent moins. Les anticoagulants (héparines, AVK, AOD), eux, freinent la cascade de la coagulation et la formation de fibrine.",
    },
    {
      q: 'Pourquoi les **AVK** (antivitamine K) diminuent-ils la coagulation ?',
      options: ['Le foie fabrique moins de facteurs de coagulation actifs', 'Ils détruisent les plaquettes', 'Ils dissolvent les caillots déjà formés', 'Ils dilatent les vaisseaux'],
      answer: [0],
      explication: "Plusieurs facteurs de coagulation (II, VII, IX, X) ont besoin de vitamine K pour être fabriqués par le foie sous une forme active. En la bloquant, les AVK (warfarine, fluindione) diminuent la coagulation. On surveille leur effet par l'**INR**.",
    },
  ],
};
