// La crise d'asthme vue en coupe de bronche : inflammation, bronchoconstriction,
// effet du salbutamol puis du corticoïde inhalé. Résistance ∝ 1/r⁴ (loi de Poiseuille).
import { draw, set, el, ep, frac, mix, clamp } from '../engine.js';

const CX = 210; const CY = 200;
const rnd = (i) => frac(Math.sin(i * 51.3 + 7.1) * 43758.5453);

export default {
  id: 'asthme',
  titre: "La crise d'asthme et son traitement",
  module: 'respiratoire',
  viewBox: '0 0 780 400',
  duree: 17,
  steps: [
    { t: 0, titre: 'Une bronche normale, en coupe', texte: "La bronche est un tube entouré d'un anneau de **muscle lisse**, tapissé à l'intérieur d'une **muqueuse** qui fabrique un peu de mucus. Le passage pour l'air (la *lumière*) est large : la résistance est faible, on respire sans effort." },
    { t: 3, titre: "L'inflammation", texte: "Chez l'asthmatique, un déclencheur (allergène, infection, froid, effort, fumée) active des cellules de l'inflammation, qui libèrent notamment de l'**histamine** et des **leucotriènes**. La muqueuse **gonfle** (œdème) et produit un **mucus** épais : la lumière se rétrécit." },
    { t: 6.5, titre: 'La bronchoconstriction', texte: "Le muscle lisse **se contracte** et serre la bronche : la lumière devient minuscule. Or la résistance au passage de l'air varie comme **1/rayon⁴** : quand le rayon est divisé par 2, la résistance est multipliée par **16**. D'où l'essoufflement, la toux et les **sifflements**, surtout à l'expiration." },
    { t: 10, titre: 'Le salbutamol : un bronchodilatateur', texte: "Inhalé, le **salbutamol** (un **bêta-2 agoniste** de courte durée d'action, le « traitement de la crise ») active les récepteurs β2 du muscle lisse, qui **se relâche** en quelques minutes. La bronche se rouvre… mais l'inflammation, elle, est toujours là." },
    { t: 13.5, titre: 'Le corticoïde inhalé : le traitement de fond', texte: "Le **corticoïde inhalé**, pris tous les jours, **calme l'inflammation** : en quelques jours à semaines, la muqueuse dégonfle et la bronche devient moins réactive. C'est lui qui **prévient les crises**. Un asthme qui oblige à utiliser souvent le salbutamol est un asthme mal contrôlé." },
  ],
  build(svg) {
    const R = draw(svg, `
      <circle cx="${CX}" cy="${CY}" r="172" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
      <text x="${CX}" y="${CY - 178}" text-anchor="middle" font-size="11" class="muted">tissu autour de la bronche</text>
      <circle data-k="muscle" cx="${CX}" cy="${CY}" fill="none"/>
      <g data-k="fibers" stroke="#7f1d1d" stroke-width="1.5" opacity=".5"></g>
      <path data-k="mucosa" fill-rule="evenodd"/>
      <g data-k="cells"></g>
      <path data-k="lumen" fill="#e0f2fe" stroke="#be185d" stroke-width="2"/>
      <g data-k="mucus" fill="#84cc16" stroke="#4d7c0f" stroke-width="1.5"></g>
      <g data-k="drugs"></g>
      <!-- Légendes -->
      <g font-size="11.5" font-weight="600">
        <line data-k="lnMus" x2="420" y2="70" stroke="#7f1d1d" opacity=".6"/><text x="424" y="74" fill="#7f1d1d">Muscle lisse</text>
        <line data-k="lnMuc" x1="${CX + 82}" y1="${CY - 52}" x2="420" y2="100" stroke="#be185d" opacity=".6"/><text x="424" y="104" fill="#be185d">Muqueuse</text>
        <line x1="${CX + 10}" y1="${CY + 10}" x2="420" y2="130" stroke="#0369a1" opacity=".6"/><text x="424" y="134" fill="#0369a1">Passage de l'air</text>
        <g data-k="lblMucus" opacity="0"><text x="424" y="164" fill="#4d7c0f">Mucus</text></g>
      </g>
      <!-- Panneau de droite -->
      <text x="540" y="210" font-size="12" font-weight="700" class="ink">Résistance au passage de l'air</text>
      <text data-k="res" x="540" y="244" font-size="28" font-weight="800" fill="#be185d"></text>
      <text x="540" y="282" font-size="12" font-weight="700" class="ink">Débit d'air pour un même effort</text>
      <rect x="540" y="292" width="220" height="16" rx="8" class="soft" stroke="#cbd5e1"/>
      <rect data-k="flow" x="540" y="292" height="16" rx="8"/>
      <text x="540" y="332" font-size="11" class="muted">Résistance ∝ 1 / rayon⁴</text>
      <text x="540" y="348" font-size="11" class="muted">rayon ÷ 2 → résistance × 16</text>
      <g data-k="inhaler" opacity="0">
        <rect x="430" y="300" width="44" height="74" rx="10" fill="#38bdf8"/><rect x="438" y="286" width="28" height="20" rx="4" fill="#0284c7"/>
        <rect x="420" y="358" width="30" height="22" rx="4" fill="#0369a1"/>
        <text data-k="inhTxt" x="452" y="398" text-anchor="middle" font-size="11" font-weight="700" fill="#0369a1"></text>
      </g>
    `);
    const fibers = [];
    for (let i = 0; i < 36; i++) fibers.push(el('line', {}, R.fibers));
    const cells = [];
    for (let i = 0; i < 22; i++) cells.push(el('circle', { r: 3.5, fill: i % 3 ? '#a855f7' : '#f97316' }, R.cells));
    const mucus = [];
    for (let i = 0; i < 6; i++) mucus.push(el('ellipse', {}, R.mucus));
    const drugs = [];
    for (let i = 0; i < 18; i++) drugs.push(el('circle', { r: 3.5 }, R.drugs));
    const ring = (r, amp, n = 10) => {
      let d = '';
      for (let k = 0; k <= 72; k++) {
        const a = (k / 72) * Math.PI * 2; const rr = r * (1 + amp * Math.sin(n * a));
        d += `${k ? 'L' : 'M'}${(CX + Math.cos(a) * rr).toFixed(1)} ${(CY + Math.sin(a) * rr).toFixed(1)}`;
      }
      return `${d}Z`;
    };

    return (t) => {
      const m = ep(t, 6.5, 8.5) * (1 - ep(t, 10.4, 12.4));
      const inf = ep(t, 3, 5.5) * (1 - ep(t, 14, 16.5));
      const muc = ep(t, 4, 6) * (1 - ep(t, 14, 16.5));
      const outer = 132 - 32 * m; const inner = outer - 15;
      const mt = 22 + 22 * inf;
      const rl = inner - mt;
      set(R.muscle, { r: (outer + inner) / 2, 'stroke-width': 15 + 4 * m, stroke: mix('#f87171', '#b91c1c', m) });
      fibers.forEach((f, i) => {
        const a = (i / fibers.length) * Math.PI * 2;
        set(f, { x1: CX + Math.cos(a) * (inner + 2), y1: CY + Math.sin(a) * (inner + 2), x2: CX + Math.cos(a + 0.08) * (outer - 2), y2: CY + Math.sin(a + 0.08) * (outer - 2) });
      });
      const fold = 0.13 * m;
      set(R.mucosa, { d: `${ring(inner + 1, 0)} ${ring(rl, fold)}`, fill: mix('#fbcfe8', '#f472b6', inf) });
      set(R.lumen, { d: ring(rl, fold) });
      cells.forEach((c, i) => {
        const a = rnd(i) * Math.PI * 2; const r = rl + 6 + rnd(i + 40) * (mt - 12);
        set(c, { cx: CX + Math.cos(a) * r, cy: CY + Math.sin(a) * r, opacity: inf });
      });
      mucus.forEach((e, i) => {
        const a = (i / mucus.length) * Math.PI * 2 + 0.4; const r = rl * (1 - 0.12);
        set(e, { cx: CX + Math.cos(a) * r, cy: CY + Math.sin(a) * r, rx: 3 + 11 * muc, ry: 2 + 7 * muc, transform: `rotate(${(a * 180) / Math.PI + 90} ${(CX + Math.cos(a) * r).toFixed(1)} ${(CY + Math.sin(a) * r).toFixed(1)})`, opacity: muc > 0.02 ? 1 : 0 });
      });
      set(R.lblMucus, { opacity: muc });
      set(R.lnMus, { x1: CX + 0.707 * (outer - 7), y1: CY - 0.707 * (outer - 7) });
      set(R.lnMuc, { x1: CX + (rl + mt / 2) * 0.7, y1: CY - (rl + mt / 2) * 0.7 });
      // Médicaments inhalés
      const sal = t > 10 && t < 12.5; const cort = t > 13.5 && t < 16;
      drugs.forEach((d, i) => {
        const ph = frac(rnd(i) + t * 0.7);
        const a = rnd(i + 90) * Math.PI * 2;
        const r = (1 - ph) * rl * 0.8;
        set(d, { cx: CX + Math.cos(a) * r, cy: CY + Math.sin(a) * r, fill: sal ? '#0284c7' : '#f59e0b', opacity: (sal || cort) ? 0.9 : 0 });
      });
      set(R.inhaler, { opacity: t > 9.8 ? 1 : 0 });
      set(R.inhTxt, { text: t < 13.5 ? 'salbutamol' : 'corticoïde inhalé', fill: t < 13.5 ? '#0369a1' : '#b45309' });
      // Résistance (normalisée à la bronche saine)
      const reff = Math.max(8, rl - 7 * muc);
      const res = (95 / reff) ** 4;
      set(R.res, { text: `× ${res < 1.5 ? res.toFixed(1).replace('.', ',') : Math.round(res)}` });
      set(R.flow, { width: clamp(1 / res, 0.02, 1) * 220, fill: res > 8 ? '#dc2626' : res > 2 ? '#f59e0b' : '#16a34a' });
    };
  },
  quiz: [
    {
      q: "Pendant une crise d'asthme, qu'est-ce qui rétrécit la bronche ?",
      options: ['La contraction du muscle lisse (bronchoconstriction)', 'L\'œdème inflammatoire de la muqueuse', 'Le mucus épais', 'La destruction des alvéoles'],
      answer: [0, 1, 2],
      explication: "Trois mécanismes s'additionnent : bronchoconstriction, inflammation de la muqueuse et mucus. La destruction des alvéoles, c'est l'**emphysème** (dans la BPCO), pas l'asthme.",
    },
    {
      q: 'Quel est le rôle du **corticoïde inhalé** dans l\'asthme ?',
      options: ['Traitement de fond : il réduit l\'inflammation et prévient les crises', 'Traitement de la crise : il dilate les bronches en quelques minutes', 'Il fluidifie le mucus', 'Il remplace le salbutamol en cas de crise grave'],
      answer: [0],
      explication: "Le salbutamol (bêta-2 agoniste) soulage la crise en relâchant le muscle. Le corticoïde inhalé, pris au long cours, traite l'inflammation, cause profonde de la maladie.",
    },
  ],
};
