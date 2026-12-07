// Le péristaltisme de l'œsophage et le sphincter inférieur, avec la manométrie correspondante ;
// variante : le reflux gastro-œsophagien (sphincter qui se ferme mal).
import { draw, set, el, ep, prog, bump, lerp, gauss, plot, scale, frac } from '../engine.js';

const CX = 200; const LES = 318;
const yb = (t) => (t < 2.5 ? lerp(-12, 60, ep(t, 0.3, 2.5)) : t < 8.5 ? lerp(60, 292, prog(t, 2.5, 8.5)) : lerp(292, 372, ep(t, 8.5, 10.3)));
const yc = (t) => (t < 2.5 ? -100 : t < 11 ? Math.min(LES + 10, yb(t) - 46) : LES + 10 + (t - 11) * 60);
const rnd = (i) => frac(Math.sin(i * 45.1 + 9.7) * 43758.5453);

export default {
  id: 'peristaltisme',
  titre: "Le péristaltisme de l'œsophage",
  module: 'digestif',
  viewBox: '0 0 780 420',
  variants: [{ id: 'normal', label: 'Normal' }, { id: 'rgo', label: 'Reflux gastro-œsophagien (RGO)' }],
  duree: 13.5,
  steps: (v) => [
    { t: 0, titre: 'La déglutition', texte: "La langue pousse le **bol alimentaire** dans le pharynx. Le **sphincter supérieur** de l'œsophage s'ouvre un instant pour le laisser entrer, pendant que l'épiglotte ferme le larynx. À partir de là, tout est **automatique** : on ne contrôle plus rien." },
    { t: 2.5, titre: "L'onde péristaltique", texte: "Le muscle **se contracte juste derrière** le bol et **se relâche juste devant** : une vague de contraction descend et pousse le bol, comme on presse un tube de dentifrice. Ça marche même la tête en bas ! La descente prend environ 8 secondes. Sur la **manométrie** (à droite), chaque capteur voit passer un pic de pression." },
    { t: 8.5, titre: "Le sphincter inférieur s'ouvre", texte: "En bas, le **sphincter inférieur de l'œsophage**, normalement serré (la pression y reste élevée), s'est **relâché** dès la déglutition : le bol passe dans l'estomac." },
    v === 'normal'
      ? { t: 10.5, titre: 'Le sphincter se referme', texte: "Le sphincter se **referme** aussitôt : il empêche le contenu de l'estomac, très **acide** (pH 1 à 2), de remonter dans l'œsophage, dont la paroi n'est pas protégée contre l'acide." }
      : { t: 10.5, titre: 'Le sphincter se ferme mal : le reflux', texte: "Dans le **RGO**, le sphincter reste trop lâche : l'**acide remonte** et irrite l'œsophage. D'où la **brûlure** qui remonte derrière le sternum (le *pyrosis*), favorisée par la position allongée ou penchée en avant et les repas copieux. Les **IPP** (oméprazole…) diminuent la fabrication d'acide par l'estomac." },
  ],
  build(svg, { variant }) {
    const rgo = variant === 'rgo';
    const les = (t) => ep(t, 6.6, 8.3) * (1 - (rgo ? 0.5 : 1) * ep(t, 10.4, 11.6));
    const ues = (t) => bump(t, 0.2, 2.4);
    const halfW = (y, t) => {
      const b = yb(t); const c = yc(t);
      let w = 4 + 24 * gauss(y, b, 20) * (b < LES + 5 ? 1 : 0);
      w = Math.max(1.5, w - 5 * gauss(y, c, 14));
      if (y < 44) w = Math.max(w, 2 + 26 * ues(t) * gauss(y, 30, 16));
      if (Math.abs(y - LES) < 16) w = Math.min(w, 1.5) + 14 * les(t) * gauss(y, LES, 14) * 1.1;
      return w;
    };
    const thick = (y, t) => 13 + 9 * gauss(y, yc(t), 14) + (Math.abs(y - LES) < 18 ? 9 * (1 - les(t)) * gauss(y, LES, 10) : 0);
    const LV = [{ y: 90, l: 'haut' }, { y: 170, l: 'milieu' }, { y: 250, l: 'bas' }, { y: LES, l: 'sphincter inf.' }];
    const px = scale(0, 13.5, 520, 760);
    const R = draw(svg, `
      <!-- Estomac -->
      <defs><clipPath id="pe-st"><path d="M${CX - 10} 330 C ${CX - 60} 340 ${CX - 70} 410 ${CX + 20} 414 C ${CX + 150} 418 ${CX + 230} 380 ${CX + 200} 330 C ${CX + 180} 300 ${CX + 60} 300 ${CX + 14} 326 Z"/></clipPath></defs>
      <path d="M${CX - 10} 330 C ${CX - 60} 340 ${CX - 70} 410 ${CX + 20} 414 C ${CX + 150} 418 ${CX + 230} 380 ${CX + 200} 330 C ${CX + 180} 300 ${CX + 60} 300 ${CX + 14} 326 Z" fill="#fde68a" stroke="#d97706" stroke-width="2.5"/>
      <rect x="${CX - 80}" y="384" width="320" height="40" fill="#bef264" opacity=".9" clip-path="url(#pe-st)"/>
      <path d="M${CX - 10} 330 C ${CX - 60} 340 ${CX - 70} 410 ${CX + 20} 414 C ${CX + 150} 418 ${CX + 230} 380 ${CX + 200} 330 C ${CX + 180} 300 ${CX + 60} 300 ${CX + 14} 326 Z" fill="none" stroke="#d97706" stroke-width="2.5"/>
      <text x="${CX + 120}" y="352" font-size="12" font-weight="700" fill="#92400e">Estomac</text>
      <text x="${CX + 90}" y="402" font-size="10.5" font-weight="600" fill="#3f6212">acide (pH 1-2)</text>
      <path data-k="wall" fill="#fda4af" stroke="#be123c" stroke-width="1.5" fill-rule="evenodd"/>
      <ellipse data-k="bolus" fill="#a16207" stroke="#713f12" stroke-width="1.5"/>
      <g data-k="acid"></g>
      <g font-size="11.5" font-weight="600">
        <text x="${CX - 150}" y="30" class="ink">Sphincter supérieur</text>
        <text x="${CX - 150}" y="${LES + 4}" class="ink">Sphincter inférieur</text>
        <text x="${CX + 40}" y="132" class="muted" font-size="11">Œsophage (25 cm)</text>
      </g>
      <g data-k="contr" opacity="0"><path data-k="ca1" fill="none" stroke="#be123c" stroke-width="3"/><text data-k="ct" font-size="11" font-weight="700" fill="#be123c">contraction</text></g>
      <g data-k="relax" opacity="0"><text data-k="rt" font-size="11" font-weight="700" fill="#0f766e">relâchement</text></g>
      <g data-k="burn" opacity="0"><text x="${CX + 50}" y="210" font-size="13" font-weight="800" fill="#dc2626">🔥 brûlure</text></g>
      <!-- Manométrie -->
      <text x="480" y="30" font-size="12" font-weight="700" class="ink">Manométrie : pression à 4 niveaux</text>
      <g data-k="mano"></g>
    `);
    const traces = LV.map((L, i) => {
      const y0 = 64 + i * 82;
      const f = L.l === 'sphincter inf.'
        ? (τ) => 26 * (1 - les(τ)) + 4
        : (τ) => 6 + 62 * gauss(L.y, yc(τ), 16) + 8 * gauss(L.y, yb(τ), 18) * (τ > 2.5 ? 1 : 0);
      const sy = (v) => y0 + 60 - v * 0.8;
      el('line', { x1: 520, x2: 762, y1: y0 + 60, y2: y0 + 60, class: 's-muted', opacity: 0.4 }, R.mano);
      el('text', { x: 512, y: y0 + 56, 'text-anchor': 'end', 'font-size': 10.5, class: 'muted', text: L.l }, R.mano);
      el('line', { x1: 210, x2: 470, y1: L.y, y2: L.y, stroke: '#94a3b8', 'stroke-dasharray': '2 5', opacity: 0.6 }, R.mano);
      el('circle', { cx: CX + 40, cy: L.y, r: 3.5, fill: '#64748b' }, R.mano);
      el('path', { fill: 'none', stroke: '#0d9488', 'stroke-width': 1.5, opacity: 0.15, d: plot(f, 0, 13.5, px, sy, 220) }, R.mano);
      const p = el('path', { fill: 'none', stroke: L.l === 'sphincter inf.' ? '#7c3aed' : '#0d9488', 'stroke-width': 2.5 }, R.mano);
      return { f, sy, p };
    });
    const acid = []; for (let i = 0; i < 14; i++) acid.push(el('circle', { r: 4, fill: '#65a30d' }, R.acid));

    return (t) => {
      // Paroi de l'œsophage (côtés gauche et droit)
      let outer = ''; let inner = '';
      const ys = []; for (let y = 6; y <= LES + 12; y += 4) ys.push(y);
      const L = []; const Ri = []; const Lo = []; const Ro = [];
      ys.forEach((y) => { const w = halfW(y, t); const k = thick(y, t); L.push([CX - w, y]); Ri.push([CX + w, y]); Lo.push([CX - w - k, y]); Ro.push([CX + w + k, y]); });
      outer = `M${Lo.map((p) => p.join(' ')).join(' L')} L${[...Ro].reverse().map((p) => p.join(' ')).join(' L')} Z`;
      inner = `M${L.map((p) => p.join(' ')).join(' L')} L${[...Ri].reverse().map((p) => p.join(' ')).join(' L')} Z`;
      set(R.wall, { d: `${outer} ${inner}` });
      const b = yb(t);
      const inStomach = prog(b, LES + 10, 372);
      set(R.bolus, { cx: CX + 40 * inStomach, cy: b, rx: Math.max(5, halfW(b, t) - 2) * (1 - 0.3 * inStomach) + 14 * inStomach, ry: 18, opacity: 1 - prog(t, 10, 11) });
      const c = yc(t);
      const on = t > 2.6 && t < 10.5 ? 1 : 0;
      set(R.contr, { opacity: on }); set(R.relax, { opacity: on && b < LES - 20 ? 1 : 0 });
      set(R.ca1, { d: `M${CX - 40} ${c - 8} L${CX - 26} ${c} L${CX - 40} ${c + 8} M${CX + 40} ${c - 8} L${CX + 26} ${c} L${CX + 40} ${c + 8}` });
      set(R.ct, { x: CX + 46, y: c + 4 }); set(R.rt, { x: CX + 46, y: b + 30 });
      // Reflux acide
      const reflux = rgo ? prog(t, 11, 12) : 0;
      acid.forEach((a, i) => {
        const ph = frac(rnd(i) + t * 0.35);
        set(a, { cx: CX + (rnd(i + 4) - 0.5) * 6, cy: LES + 30 - ph * 130, opacity: reflux * (ph < 0.85 ? 1 : 0) });
      });
      set(R.burn, { opacity: rgo ? prog(t, 11.6, 12.2) : 0 });
      // Manométrie
      traces.forEach((tr) => set(tr.p, { d: plot(tr.f, 0, t, px, tr.sy, 160) }));
    };
  },
  quiz: [
    {
      q: 'Comment le bol alimentaire descend-il dans l\'œsophage ?',
      options: ['Par une onde de contraction derrière lui et de relâchement devant lui', 'Uniquement par la gravité', 'Grâce à des cils qui le poussent', 'Par aspiration de l\'estomac'],
      answer: [0],
      explication: "C'est le **péristaltisme**, automatique, assuré par les muscles lisses de la paroi digestive. Il fonctionne même la tête en bas ; on le retrouve tout le long du tube digestif.",
    },
    {
      q: 'Dans le **reflux gastro-œsophagien**, quel est le problème principal ?',
      options: ['Le sphincter inférieur de l\'œsophage se ferme mal et laisse remonter l\'acide', 'L\'estomac ne fabrique plus d\'acide', 'Le péristaltisme pousse les aliments vers le haut', 'Le sphincter supérieur reste fermé'],
      answer: [0],
      explication: "Le sphincter inférieur est une barrière anti-reflux. Quand il est trop lâche (ou en cas de hernie hiatale), l'acide remonte et brûle l'œsophage. Les IPP réduisent l'acidité : ils soulagent, sans réparer le sphincter.",
    },
  ],
};
