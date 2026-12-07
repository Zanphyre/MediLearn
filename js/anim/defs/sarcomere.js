// La contraction du sarcomère : calcium, troponine-tropomyosine, cycle des ponts actine-myosine
// (fixation, coup de rame, détachement par l'ATP), raccourcissement et relâchement.
import { draw, set, el, ep, prog, lerp, frac } from '../engine.js';

const ACT_Y = [92, 152, 212, 272];
const MYO_Y = [122, 182, 242];
const MYO = [240, 540];
const BASES_L = [258, 290, 322]; const BASES_R = [458, 490, 522];
const STROKE = 10; // demi-amplitude du coup de rame (px)

// Cycle des ponts : numéro du cycle et phase (0-1)
function cyc(t) {
  if (t < 5.5 || t >= 14) return null;
  if (t < 10) {
    const map = [[5.5, 0], [6.4, 0.2], [8.3, 0.6], [8.6, 0.6], [9.2, 0.75], [10, 1]];
    for (let i = 0; i < map.length - 1; i++) if (t <= map[i + 1][0]) return { n: 0, ph: lerp(map[i][1], map[i + 1][1], prog(t, map[i][0], map[i + 1][0])) };
  }
  return { n: t < 12 ? 1 : 2, ph: frac((t - 10) / 2) };
}
const shortening = (t) => {
  if (t >= 14) return 1 - ep(t, 14.8, 16.3);
  const c = cyc(t); if (!c) return 0;
  return (c.n + ep(c.ph, 0.2, 0.6)) / 3;
};

export default {
  id: 'sarcomere',
  titre: 'La contraction du sarcomère',
  module: 'locomoteur',
  viewBox: '0 0 780 400',
  duree: 16.5,
  steps: [
    { t: 0, titre: 'Le sarcomère, unité de contraction', texte: "Une fibre musculaire est faite de milliers de **sarcomères** alignés, délimités par les **stries Z**. Des filaments fins d'**actine** (orange) partent des stries Z ; au centre, des filaments épais de **myosine** (violet) portent des « têtes ». Au repos, la **tropomyosine** (fil bleu) masque les sites d'accrochage sur l'actine." },
    { t: 3, titre: 'Le calcium arrive', texte: "Le potentiel d'action venu du nerf fait libérer du **calcium** (Ca²⁺) par le réticulum sarcoplasmique, le réservoir de la fibre. Le calcium se fixe sur la **troponine**, qui déplace la tropomyosine : les sites d'accrochage de l'actine sont **démasqués**." },
    { t: 5.5, titre: 'Le pont et le coup de rame', texte: "Les têtes de myosine s'**accrochent** à l'actine (on parle de **pont**), puis **pivotent** : c'est le coup de rame, qui tire les filaments d'actine vers le centre du sarcomère." },
    { t: 8.5, titre: "L'ATP détache et réarme la tête", texte: "Une molécule d'**ATP** se fixe sur la tête de myosine : elle se **détache**. L'ATP est coupé, et l'énergie libérée **réarme** la tête, prête pour un nouveau cycle. Sans ATP, les têtes restent accrochées : c'est la **rigidité cadavérique**." },
    { t: 10, titre: 'Le cycle se répète : le sarcomère raccourcit', texte: "Tant qu'il y a du calcium et de l'ATP, les cycles s'enchaînent : les filaments **glissent** les uns sur les autres sans changer de longueur. Les stries Z se rapprochent, la **zone H** et la **bande I** rétrécissent, la **bande A** (la longueur de la myosine) ne change pas. Des milliers de sarcomères raccourcis = un muscle qui se contracte." },
    { t: 14, titre: 'Le relâchement', texte: "Quand le nerf se tait, le calcium est **repompé** dans le réticulum (ce qui consomme aussi de l'ATP). La tropomyosine recouvre les sites, les ponts ne se forment plus : le muscle se relâche et peut être étiré par le muscle opposé." },
  ],
  build(svg) {
    const R = draw(svg, `
      <rect x="20" y="58" width="740" height="236" rx="16" fill="#fdf2f8" opacity=".7"/>
      <text x="30" y="40" font-size="12.5" font-weight="700" class="ink">Un sarcomère (environ 2 micromètres)</text>
      <g data-k="ca"></g>
      <g data-k="actin"></g>
      <g data-k="myo"></g>
      <g data-k="heads"></g>
      <g data-k="z"></g>
      <g data-k="bands" font-size="11" font-weight="700"></g>
      <g font-size="11" font-weight="600">
        <line x1="560" y1="18" x2="586" y2="18" stroke="#f97316" stroke-width="5"/><text x="592" y="22" fill="#c2410c">actine</text>
        <line x1="650" y1="18" x2="676" y2="18" stroke="#6366f1" stroke-width="9"/><text x="682" y="22" fill="#4338ca">myosine</text>
        <line x1="560" y1="38" x2="586" y2="38" stroke="#0ea5e9" stroke-width="2.5"/><text x="592" y="42" fill="#0369a1">tropomyosine</text>
        <circle cx="690" cy="38" r="5" fill="#eab308"/><text x="700" y="42" fill="#a16207">calcium</text>
      </g>
      <text data-k="atp" font-size="10" font-weight="800" fill="#f97316"></text>
    `);
    const NS = 5; // sites de liaison visibles par filament
    const actins = [];
    ACT_Y.forEach((y) => ['L', 'R'].forEach((side) => {
      const g = el('g', {}, R.actin);
      const line = el('line', { y1: y, y2: y, stroke: '#f97316', 'stroke-width': 6, 'stroke-linecap': 'round' }, g);
      const sites = []; for (let i = 0; i < NS; i++) sites.push(el('circle', { cy: y, r: 3, fill: '#be123c' }, g));
      const tropo = el('line', { stroke: '#0ea5e9', 'stroke-width': 2.5 }, g);
      const tns = []; for (let i = 0; i < 3; i++) tns.push(el('circle', { r: 4, fill: '#10b981' }, g));
      actins.push({ y, side, line, sites, tropo, tns });
    }));
    MYO_Y.forEach((y) => el('line', { x1: MYO[0], x2: MYO[1], y1: y, y2: y, stroke: '#6366f1', 'stroke-width': 12, 'stroke-linecap': 'round' }, R.myo));
    MYO_Y.forEach((y) => el('line', { x1: 390, x2: 390, y1: y - 9, y2: y + 9, stroke: '#312e81', 'stroke-width': 2 }, R.myo));
    const heads = [];
    MYO_Y.forEach((y) => [-1, 1].forEach((dir) => {
      BASES_L.forEach((b) => heads.push({ base: b, y, dir, side: -1, ln: el('line', { stroke: '#4f46e5', 'stroke-width': 3 }, R.heads), hd: el('ellipse', { rx: 6, ry: 4, fill: '#818cf8', stroke: '#4338ca' }, R.heads) }));
      BASES_R.forEach((b) => heads.push({ base: b, y, dir, side: 1, ln: el('line', { stroke: '#4f46e5', 'stroke-width': 3 }, R.heads), hd: el('ellipse', { rx: 6, ry: 4, fill: '#818cf8', stroke: '#4338ca' }, R.heads) }));
    }));
    const zs = [0, 1].map(() => el('path', { fill: 'none', class: 's-ink', 'stroke-width': 3.5 }, R.z));
    const zl = [0, 1].map(() => el('text', { 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle', class: 'ink', text: 'strie Z' }, R.z));
    const cas = []; for (let i = 0; i < 16; i++) cas.push(el('circle', { r: 4, fill: '#eab308' }, R.ca));
    const band = (color) => ({ p: el('path', { fill: 'none', stroke: color, 'stroke-width': 1.5 }, R.bands), t: el('text', { 'text-anchor': 'middle', fill: color }, R.bands) });
    const bA = band('#4338ca'); const bI = band('#c2410c'); const bI2 = band('#c2410c'); const bH = band('#0f766e');
    const brace = (b, x1, x2, y, label) => { set(b.p, { d: `M${x1} ${y - 5} V${y} H${x2} V${y - 5}` }); set(b.t, { x: (x1 + x2) / 2, y: y + 15, text: label }); };

    return (t) => {
      const s = shortening(t);
      const xL = 70 + 60 * s; const xR = 710 - 60 * s;
      const ca = prog(t, 3, 4.5) * (1 - prog(t, 14, 15));
      const expose = ep(t, 3.8, 5) * (1 - ep(t, 14.2, 15.2));
      // Stries Z
      [xL, xR].forEach((x, i) => {
        let d = `M${x} 70`; for (let y = 70; y <= 290; y += 20) d += ` L${x + (((y - 70) / 20) % 2 ? 6 : -6)} ${y}`;
        set(zs[i], { d }); set(zl[i], { x, y: 308 });
      });
      // Actine (fixée aux stries Z), sites, tropomyosine, troponine
      actins.forEach((a) => {
        const x1 = a.side === 'L' ? xL : xR - 250; const x2 = a.side === 'L' ? xL + 250 : xR;
        set(a.line, { x1, x2 });
        a.sites.forEach((c, i) => {
          const x = a.side === 'L' ? xL + 160 + i * 22 - 60 : xR - 160 - i * 22 + 60;
          set(c, { cx: x, opacity: expose });
        });
        set(a.tropo, { x1, x2, y1: a.y - 1 + 4 * expose, y2: a.y - 1 + 4 * expose, opacity: 0.95 });
        a.tns.forEach((c, i) => set(c, { cx: x1 + 40 + i * 80, cy: a.y - 6 + 2 * expose, fill: ca > 0.5 ? '#eab308' : '#10b981' }));
      });
      // Calcium libéré
      cas.forEach((c, i) => {
        const p = frac(i * 0.37 + 0.1);
        set(c, { cx: 120 + p * 540, cy: lerp(66, ACT_Y[i % 4] - 10, ep(t, 3 + (i % 5) * 0.2, 4.2 + (i % 5) * 0.2)), opacity: ca });
      });
      // Têtes de myosine
      const c = cyc(t);
      heads.forEach((h) => {
        const by = h.y + h.dir * 6;
        const ay = h.y + h.dir * 25; // filament d'actine voisin
        let tx; let ty;
        if (!c) {
          tx = h.base + h.side * STROKE; ty = h.y + h.dir * 15; // tête armée, détachée
        } else {
          const ph = c.ph;
          const pre = h.base + h.side * STROKE; const post = h.base - h.side * STROKE;
          if (ph < 0.2) { tx = pre; ty = lerp(h.y + h.dir * 15, ay - h.dir * 5, ep(ph, 0, 0.2)); } else if (ph < 0.6) { tx = lerp(pre, post, ep(ph, 0.2, 0.6)); ty = ay - h.dir * 5; } else if (ph < 0.75) { tx = post; ty = lerp(ay - h.dir * 5, h.y + h.dir * 15, ep(ph, 0.6, 0.75)); } else { tx = lerp(post, pre, ep(ph, 0.75, 1)); ty = h.y + h.dir * 15; }
        }
        set(h.ln, { x1: h.base, y1: by, x2: tx, y2: ty });
        set(h.hd, { cx: tx, cy: ty });
      });
      const det = c && c.ph > 0.6 && c.ph < 0.8;
      set(R.atp, { x: BASES_L[1] - 14, y: MYO_Y[0] - 30, text: det ? 'ATP' : '' });
      // Bandes
      const lEnd = xL + 250; const rStart = xR - 250;
      brace(bA, MYO[0], MYO[1], 330, 'bande A (constante)');
      brace(bI, xL, MYO[0], 354, 'bande I'); brace(bI2, MYO[1], xR, 354, 'bande I');
      brace(bH, Math.min(lEnd, 390), Math.max(rStart, 390), 378, rStart - lEnd > 30 ? 'zone H' : '');
    };
  },
  quiz: [
    {
      q: 'Quel est le rôle du **calcium** dans la contraction musculaire ?',
      options: ['Il se fixe sur la troponine et démasque les sites d\'accrochage de l\'actine', 'Il détache la myosine de l\'actine', 'Il fournit l\'énergie du coup de rame', 'Il raccourcit les filaments d\'actine'],
      answer: [0],
      explication: "Le calcium est le « déclencheur » : il déplace le complexe troponine-tropomyosine. L'énergie vient de l'ATP, qui sert aussi à détacher la tête de myosine.",
    },
    {
      q: 'Quand le sarcomère se contracte :',
      options: ['Les stries Z se rapprochent', 'La bande A garde la même longueur', 'Les filaments d\'actine et de myosine raccourcissent', 'La zone H rétrécit'],
      answer: [0, 1, 3],
      explication: "C'est la théorie du **glissement des filaments** : actine et myosine gardent leur longueur, elles glissent les unes sur les autres. Seules les zones où elles ne se chevauchent pas (bande I, zone H) rétrécissent.",
    },
  ],
};
