// La synapse chimique : arrivée de l'influx, entrée du calcium, exocytose, fixation sur les
// récepteurs, recapture ; et l'effet d'un antidépresseur ISRS qui bloque la recapture.
import { draw, set, el, prog, ep, bump, frac, lerp, plot, scale, clamp } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 33.7 + 2.9) * 43758.5453);
const N = 24;
const REC = [222, 266, 310, 354, 398];
const FUSE = [262, 336];
const TR = 432; // transporteur de recapture

export default {
  id: 'synapse',
  titre: 'La transmission synaptique',
  module: 'nerveux',
  viewBox: '0 0 780 420',
  variants: [{ id: 'normal', label: 'Synapse normale' }, { id: 'isrs', label: 'Avec un antidépresseur ISRS' }],
  duree: 15,
  steps: (v) => [
    { t: 0, titre: "L'influx arrive au bout de l'axone", texte: "Le potentiel d'action descend l'axone jusqu'à la **terminaison** (le bouton synaptique). Entre ce neurone et le suivant, il n'y a pas de contact : une fente d'environ 20 nanomètres, la **fente synaptique**. Le signal électrique ne peut pas la franchir." },
    { t: 2.5, titre: 'Le calcium entre', texte: "La dépolarisation ouvre des **canaux calcium** : le **Ca²⁺** entre dans la terminaison. C'est lui qui donne l'ordre de libérer le messager." },
    { t: 5, titre: 'Libération du neurotransmetteur', texte: "Des **vésicules** remplies de **neurotransmetteur** fusionnent avec la membrane et déversent leur contenu dans la fente (c'est l'**exocytose**). Le signal électrique est devenu **chimique**." },
    { t: 8, titre: 'Fixation sur les récepteurs', texte: "Le neurotransmetteur diffuse et se fixe sur les **récepteurs** du neurone suivant. Ici, ce sont des canaux qui s'ouvrent : des ions entrent et un **nouveau signal électrique** naît (courbe à droite). Selon le neurotransmetteur et le récepteur, le message peut être excitateur ou inhibiteur." },
    v === 'normal'
      ? { t: 11, titre: 'Fin du signal : la recapture', texte: "Le neurotransmetteur se détache et il est **recapturé** par un transporteur de la terminaison, pour être recyclé (ou dégradé par une enzyme, comme l'acétylcholine par l'acétylcholinestérase). La fente se vide : le signal s'arrête. C'est ce qui permet des messages brefs et précis." }
      : { t: 11, titre: 'La recapture est bloquée', texte: "Un **ISRS** (inhibiteur sélectif de la recapture de la sérotonine, comme la sertraline ou la fluoxétine) bloque le transporteur. La **sérotonine** reste plus longtemps dans la fente et continue d'agir sur les récepteurs : le signal est **prolongé**. L'effet sur l'humeur demande pourtant 2 à 4 semaines, le temps que le cerveau s'adapte." },
  ],
  build(svg, { variant }) {
    const ssri = variant === 'isrs';
    const gx = scale(0, 15, 560, 760);
    const gy = scale(0, 1, 380, 280);
    const R = draw(svg, `
      <!-- Neurone présynaptique -->
      <path d="M270 0 H330 V40 C 330 60 470 70 470 140 V200 H150 V140 C 150 70 270 60 270 40 Z" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>
      <rect data-k="ap" x="272" width="56" height="40" rx="10" fill="#f59e0b" opacity="0"/>
      <ellipse data-k="apBouton" cx="310" cy="130" rx="150" ry="62" fill="#f59e0b" opacity="0"/>
      <text x="350" y="22" font-size="12" font-weight="700" fill="#92400e">Neurone qui émet le message</text>
      <!-- Neurone postsynaptique -->
      <path d="M110 240 H510 V420 H110 Z" fill="#ede9fe" stroke="#7c3aed" stroke-width="2.5"/>
      <rect data-k="post" x="112" y="242" width="396" height="176" fill="#8b5cf6" opacity="0"/>
      <text x="124" y="410" font-size="12" font-weight="700" fill="#5b21b6">Neurone qui reçoit le message</text>
      <text x="520" y="224" font-size="11" class="muted">fente synaptique</text>
      <line x1="470" y1="220" x2="516" y2="220" class="s-muted" stroke-dasharray="2 3"/>
      <!-- Canaux calcium -->
      <g fill="#0ea5e9"><rect x="166" y="190" width="9" height="20" rx="3"/><rect x="183" y="190" width="9" height="20" rx="3"/><rect x="290" y="190" width="9" height="20" rx="3"/><rect x="307" y="190" width="9" height="20" rx="3"/></g>
      <text x="178" y="186" text-anchor="middle" font-size="10" fill="#0369a1" font-weight="600">Ca²⁺</text>
      <g data-k="ca"></g>
      <!-- Transporteur de recapture -->
      <g><rect x="${TR - 13}" y="188" width="10" height="22" rx="3" fill="#16a34a"/><rect x="${TR + 3}" y="188" width="10" height="22" rx="3" fill="#16a34a"/></g>
      <text x="${TR}" y="182" text-anchor="middle" font-size="10" fill="#15803d" font-weight="600">recapture</text>
      <g data-k="block" opacity="0"><rect x="${TR - 19}" y="200" width="38" height="16" rx="8" fill="#ec4899" stroke="#9d174d"/><text x="${TR}" y="212" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">ISRS</text></g>
      <!-- Vésicules -->
      <g data-k="ves"></g>
      <!-- Récepteurs -->
      <g data-k="recs"></g>
      <text x="${REC[0] - 30}" y="268" font-size="10" fill="#6d28d9" font-weight="600">récepteurs</text>
      <g data-k="na"></g>
      <g data-k="nt"></g>
      <!-- Courbe du signal postsynaptique -->
      <text x="560" y="262" font-size="12" font-weight="700" class="ink">Signal dans le neurone suivant</text>
      <line x1="560" y1="382" x2="762" y2="382" class="s-muted" opacity=".6"/><line x1="560" y1="270" x2="560" y2="382" class="s-muted" opacity=".6"/>
      <path data-k="sig" fill="none" stroke="#7c3aed" stroke-width="3"/>
      <circle data-k="sigDot" r="4.5" fill="#7c3aed"/>
      <g font-size="11" font-weight="600">
        <circle cx="568" cy="40" r="5" fill="#0ea5e9"/><text x="580" y="44" fill="#0369a1">Ca²⁺</text>
        <circle cx="568" cy="62" r="5" fill="#db2777"/><text x="580" y="66" fill="#9d174d">${ssri ? 'sérotonine' : 'neurotransmetteur'}</text>
        <circle cx="568" cy="84" r="5" fill="#f59e0b"/><text x="580" y="88" fill="#92400e">Na⁺ (ions qui entrent)</text>
      </g>
    `);
    const recs = REC.map((x) => draw(R.recs, `<rect x="${x - 12}" y="232" width="9" height="24" rx="3" fill="#8b5cf6"/><rect x="${x + 3}" y="232" width="9" height="24" rx="3" fill="#8b5cf6"/><rect data-k="gate" x="${x - 4}" y="250" width="8" height="6" fill="#5b21b6"/>`));
    const ves = [[262, 160], [336, 160], [220, 120], [380, 118], [300, 95]].map(([x, y], k) => ({ x, y, k, c: el('circle', { cx: x, cy: y, r: 17, fill: '#fce7f3', stroke: '#db2777', 'stroke-width': 2 }, R.ves) }));
    const nts = []; for (let i = 0; i < N; i++) nts.push(el('circle', { r: 4.2, fill: '#db2777' }, R.nt));
    const cas = []; for (let i = 0; i < 10; i++) cas.push(el('circle', { r: 4, fill: '#0ea5e9' }, R.ca));
    const nas = []; for (let i = 0; i < 12; i++) nas.push(el('circle', { r: 4, fill: '#f59e0b' }, R.na));
    // Pour chaque molécule : vésicule d'origine, instants de libération, de fixation et de décrochage.
    const P = [];
    for (let i = 0; i < N; i++) {
      const v = i % 2; const rel = 5.6 + rnd(i) * 1.6;
      const rec = REC[i % REC.length] + ((i % 3) - 1) * 3;
      P.push({ v, rel, bind: rel + 1 + rnd(i + 5) * 0.8, unb: 11.1 + rnd(i + 9) * 1.6, rec, ox: (rnd(i + 2) - 0.5) * 18, oy: (rnd(i + 3) - 0.5) * 18 });
    }
    const bound = (p, t) => {
      const on = prog(t, p.bind - 0.2, p.bind + 0.3);
      if (!ssri) return on * (1 - prog(t, p.unb - 0.2, p.unb + 0.4));
      return on * (1 - 0.2 * prog(t, p.unb, p.unb + 0.8));
    };
    const signal = (t) => { let s = 0; for (const p of P) s += clamp(bound(p, t)); return (s / N) * (1 - 0.15 * prog(t, 13, 15) * (ssri ? 0 : 1)); };

    return (t) => {
      // Influx
      set(R.ap, { y: lerp(-40, 30, prog(t, 0, 1.4)), opacity: bump(t, 0, 2) * 0.8 });
      set(R.apBouton, { opacity: bump(t, 1.2, 3.6) * 0.35 });
      // Calcium
      cas.forEach((c, i) => {
        const left = i < 5; const p = prog(t, 2.6 + (i % 5) * 0.25, 4 + (i % 5) * 0.25);
        const x0 = left ? 179 : 303; const dx = left ? 1 : (i % 2 ? 1 : -1);
        set(c, { cx: x0 + dx * p * (20 + rnd(i) * 50), cy: 222 - p * (40 + rnd(i + 1) * 40), opacity: p > 0 && t < 9 ? 1 - prog(t, 7.5, 9) : 0 });
      });
      // Vésicules : deux fusionnent avec la membrane
      ves.forEach((v) => {
        if (v.k < 2) {
          const d = ep(t, 4.6, 5.6); const f = ep(t, 5.6, 6.4);
          set(v.c, { cy: lerp(v.y, 190, d), r: 17 * (1 - f * 0.9), opacity: 1 - f });
        } else set(v.c, { cy: v.y + Math.sin(t + v.k) * 2 });
      });
      // Molécules de neurotransmetteur
      nts.forEach((e, i) => {
        const p = P[i]; const vx = FUSE[p.v];
        let x; let y; let o = 1;
        if (t < p.rel) {
          const vy = lerp(160, 190, ep(t, 4.6, 5.6));
          x = vx + p.ox * 0.6; y = vy + p.oy * 0.6;
        } else if (t < p.bind) {
          const q = ep(t, p.rel, p.bind);
          x = lerp(vx + p.ox, p.rec, q) + Math.sin(t * 9 + i) * 3 * (1 - q); y = lerp(204, 228, q);
        } else if (t < p.unb || ssri) {
          if (!ssri || t < p.unb) { x = p.rec; y = 228; } else {
            const w = 0.55 + 0.45 * Math.sin((t - p.unb) * 3 + p.rec);
            x = p.rec + Math.sin((t - p.unb) * 2 + i) * 18; y = lerp(212, 228, w);
          }
        } else {
          const q = ep(t, p.unb, p.unb + 1.4);
          if (q < 0.7) { x = lerp(p.rec, TR, q / 0.7); y = lerp(228, 214, q / 0.7) + Math.sin(t * 8 + i) * 2; } else { x = TR; y = lerp(214, 160, (q - 0.7) / 0.3); }
          o = 1 - prog(t, p.unb + 1.4, p.unb + 1.8);
        }
        set(e, { cx: x, cy: y, opacity: o });
      });
      // Récepteurs activés, entrée d'ions dans le neurone suivant
      const s = signal(t);
      recs.forEach((r, k) => set(r.gate, { opacity: s > 0.15 && k < Math.round(s * 6) ? 0 : 1 }));
      nas.forEach((e, i) => { const ph = frac(rnd(i) + t * 0.8); const x = REC[i % 5]; set(e, { cx: x + Math.sin(ph * 5 + i) * ph * 30, cy: 214 + ph * 110, opacity: s > 0.2 ? s * (ph < 0.9 ? 1 : 0) : 0 }); });
      set(R.post, { opacity: s * 0.16 });
      set(R.block, { opacity: ssri && t > 10.6 ? 1 : 0 });
      set(R.sig, { d: plot(signal, 0, t, gx, gy, 150) });
      set(R.sigDot, { cx: gx(t), cy: gy(s) });
    };
  },
  quiz: [
    {
      q: 'Dans quel ordre se déroule la transmission synaptique ?',
      options: ['Influx → entrée de Ca²⁺ → libération du neurotransmetteur → fixation sur les récepteurs', 'Libération du neurotransmetteur → influx → entrée de Ca²⁺ → récepteurs', 'Entrée de Na⁺ dans la fente → contact direct entre les deux neurones', 'Recapture → libération → influx'],
      answer: [0],
      explication: "L'influx électrique ouvre les canaux calcium ; le calcium déclenche l'exocytose des vésicules ; le neurotransmetteur traverse la fente et active les récepteurs du neurone suivant ; puis il est recapturé ou dégradé.",
    },
    {
      q: "Comment agit un antidépresseur **ISRS** comme la sertraline ?",
      options: ['Il bloque la recapture de la sérotonine, qui reste plus longtemps dans la fente', 'Il remplace la sérotonine sur ses récepteurs', 'Il détruit la sérotonine', 'Il empêche la libération de sérotonine'],
      answer: [0],
      explication: "ISRS = inhibiteur sélectif de la **recapture** de la sérotonine. La sérotonine libérée agit plus longtemps. Beaucoup de médicaments du système nerveux agissent ainsi sur une étape de la synapse.",
    },
  ],
};
