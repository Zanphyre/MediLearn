// Les échanges gazeux alvéole-capillaire : diffusion de l'O₂ et du CO₂, équilibre des pressions
// partielles le long du capillaire, au repos et à l'effort, avec une membrane normale ou épaissie.
import { draw, set, el, prog, ep, plot, scale, frac, mix, clamp } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 91.7 + 17.3) * 43758.5453);
const CONF = {
  repos: { tau: 0.08, transit: 0.75, fib: false },
  effort: { tau: 0.08, transit: 0.25, fib: false },
  fibrose: { tau: 0.3, transit: 0.75, fib: true },
  'fibrose-effort': { tau: 0.3, transit: 0.25, fib: true },
};
const sat = (p) => 1 / (1 + (26.8 / p) ** 2.7);
// Tirage d'une position (0-1) selon une exponentielle décroissante tronquée à 1.
const expo = (u, tau) => -tau * Math.log(1 - u * (1 - Math.exp(-1 / tau)));

export default {
  id: 'echanges-gazeux',
  titre: "Les échanges gazeux dans l'alvéole",
  module: 'respiratoire',
  viewBox: '0 0 780 400',
  variants: [
    { id: 'repos', label: 'Normal, au repos' },
    { id: 'effort', label: "Normal, à l'effort" },
    { id: 'fibrose', label: 'Membrane épaissie, au repos' },
    { id: 'fibrose-effort', label: "Membrane épaissie, à l'effort" },
  ],
  duree: 13,
  steps: (v) => [
    { t: 0, titre: 'Le sang veineux arrive', texte: "Le sang qui arrive du cœur droit par l'artère pulmonaire est **pauvre en O₂** (PO₂ ≈ 40 mmHg) et **riche en CO₂** (PCO₂ ≈ 46 mmHg). Dans l'alvéole, l'air contient beaucoup d'O₂ (PO₂ ≈ 100 mmHg) et peu de CO₂ (40 mmHg). Seule une **membrane très fine** sépare l'air du sang." },
    { t: 3, titre: "L'O₂ passe dans le sang", texte: "L'O₂ **diffuse** de là où sa pression est la plus forte (l'alvéole, 100) vers là où elle est la plus faible (le sang, 40). Sans dépense d'énergie. Dans le sang, il se fixe sur l'**hémoglobine** des globules rouges, qui passent du rouge sombre au rouge vif." },
    { t: 6.5, titre: 'Le CO₂ fait le chemin inverse', texte: "Le CO₂ passe du sang vers l'alvéole, puis il est expiré. La différence de pression est petite (46 contre 40), mais le CO₂ diffuse environ **20 fois plus facilement** que l'O₂ : l'échange est tout aussi rapide." },
    {
      t: 9.5,
      ...({
        repos: { titre: 'Une grande marge de sécurité', texte: "Au repos, un globule rouge met environ **0,75 s** à traverser le capillaire, mais l'équilibre est atteint dès le **premier tiers** du trajet (courbe du bas). Le reste du capillaire est une **réserve**." },
        effort: { titre: "À l'effort : on puise dans la réserve", texte: "À l'effort, le cœur pompe plus fort et le sang traverse le capillaire **3 fois plus vite** (environ 0,25 s). Grâce à la réserve, l'équilibre est encore atteint avant la sortie : le sang repart bien oxygéné." },
        fibrose: { titre: 'Une membrane épaissie ralentit la diffusion', texte: "La diffusion est d'autant plus lente que la membrane est **épaisse** (loi de Fick). Dans une **fibrose pulmonaire**, la membrane s'épaissit : au repos, l'équilibre est atteint, mais **de justesse**, à la fin du capillaire." },
        'fibrose-effort': { titre: "À l'effort, le temps manque", texte: "Avec une membrane épaissie, quand le sang passe plus vite, il quitte le capillaire **avant l'équilibre** : il repart moins oxygéné (**hypoxémie d'effort**). C'est pourquoi l'essoufflement à l'effort et la baisse de la saturation pendant un test de marche sont des signes précoces des fibroses pulmonaires." },
      })[v],
    },
  ],
  build(svg, { variant }) {
    const c = CONF[variant];
    const tauX = c.tau / c.transit;
    const po2 = (x) => 100 - 60 * Math.exp(-x / tauX);
    const pco2 = (x) => 40 + 6 * Math.exp(-x / (tauX * 0.8));
    const X0 = 60; const X1 = 740;
    const xs = scale(0, 1, X0, X1);
    const mT = c.fib ? 30 : 8; // épaisseur de la membrane
    const capTop = 140 + mT; const capBot = capTop + 70;
    const gy = scale(30, 110, 382, 270);
    let fibTex = '';
    if (c.fib) for (let x = X0; x < X1; x += 14) fibTex += `<path d="M${x} ${142 + (x % 28 ? 6 : 14)} q7 -6 14 0" fill="none" stroke="#a16207" stroke-width="1.5" opacity=".6"/>`;
    const R = draw(svg, `
      <rect x="${X0 - 20}" y="16" width="${X1 - X0 + 40}" height="124" rx="40" fill="#e0f2fe" stroke="#7dd3fc" stroke-width="2"/>
      <text x="${X0 + 10}" y="40" font-size="13" font-weight="700" fill="#075985">Air de l'alvéole</text>
      <text x="${X0 + 10}" y="58" font-size="12" fill="#075985">PO₂ ≈ 100 mmHg · PCO₂ ≈ 40 mmHg</text>
      <rect x="${X0 - 20}" y="140" width="${X1 - X0 + 40}" height="${mT}" fill="${c.fib ? '#fde68a' : '#fcd34d'}"/>
      ${fibTex}
      <text x="${X1 + 14}" y="${140 + mT / 2 + 4}" font-size="10" text-anchor="end" fill="#92400e" font-weight="600">${c.fib ? 'membrane épaissie' : ''}</text>
      <rect x="${X0 - 20}" y="${capTop}" width="${X1 - X0 + 40}" height="70" fill="#fee2e2" stroke="#fca5a5"/>
      <text x="${X0 - 14}" y="${capBot + 18}" font-size="11" font-weight="600" fill="#2563eb">← sang veineux (artère pulmonaire)</text>
      <text x="${X1 + 14}" y="${capBot + 18}" font-size="11" font-weight="600" fill="#dc2626" text-anchor="end">sang oxygéné (veine pulmonaire) →</text>
      <g data-k="o2"></g><g data-k="co2"></g><g data-k="rbc"></g>
      <g font-size="11" font-weight="700"><circle cx="560" cy="34" r="5" fill="#0891b2"/><text x="570" y="38" fill="#0e7490">O₂</text><circle cx="610" cy="34" r="5" fill="#64748b"/><text x="620" y="38" fill="#475569">CO₂</text></g>
      <!-- Graphique le long du capillaire -->
      <line x1="${X0}" x2="${X1}" y1="382" y2="382" class="s-muted" opacity=".6"/>
      <line x1="${X0}" x2="${X0}" y1="262" y2="382" class="s-muted" opacity=".6"/>
      <text x="${X0 - 4}" y="${gy(100) + 4}" font-size="10" text-anchor="end" class="muted">100</text>
      <line x1="${X0}" x2="${X1}" y1="${gy(100)}" y2="${gy(100)}" class="s-muted" stroke-dasharray="2 4" opacity=".5"/>
      <text x="${X0 - 4}" y="${gy(40) + 4}" font-size="10" text-anchor="end" class="muted">40</text>
      <line x1="${X0}" x2="${X1}" y1="${gy(40)}" y2="${gy(40)}" class="s-muted" stroke-dasharray="2 4" opacity=".5"/>
      <text x="${X1}" y="396" text-anchor="end" font-size="10" class="muted">position le long du capillaire (entrée → sortie)</text>
      <text x="${X0 + 40}" y="${gy(100) - 8}" font-size="11" font-weight="700" class="ink">Pressions partielles dans le sang (mmHg)</text>
      <path data-k="gO2" fill="none" stroke="#dc2626" stroke-width="3"/>
      <path data-k="gCO2" fill="none" stroke="#64748b" stroke-width="3"/>
      <text data-k="lO2" font-size="11" font-weight="700" fill="#dc2626">PO₂</text>
      <text data-k="lCO2" font-size="11" font-weight="700" fill="#475569">PCO₂</text>
      <line data-k="third" x1="${xs(1 / 3)}" x2="${xs(1 / 3)}" y1="262" y2="382" stroke="#0d9488" stroke-dasharray="4 4" opacity="0"/>
      <text data-k="out" x="${X1 + 14}" y="${capBot + 36}" text-anchor="end" font-size="12" font-weight="700" fill="#dc2626"></text>
    `);
    const NR = 9; const rbcs = [];
    for (let i = 0; i < NR; i++) rbcs.push(el('ellipse', { rx: 22, ry: 13, stroke: '#00000022', 'stroke-width': 2 }, R.rbc));
    const NO = 26; const o2 = []; const co2 = [];
    for (let i = 0; i < NO; i++) o2.push(el('circle', { r: 4.2, fill: '#0891b2' }, R.o2));
    for (let i = 0; i < 16; i++) co2.push(el('circle', { r: 4.2, fill: '#64748b' }, R.co2));
    for (let i = 0; i < 16; i++) el('circle', { r: 4.2, fill: '#0891b2', opacity: 0.45, cx: xs(rnd(i + 500)), cy: 70 + rnd(i + 600) * 50 }, R.o2);
    const speed = 0.75 / c.transit;

    return (t) => {
      const ox = prog(t, 3, 4); const cx2 = prog(t, 6.5, 7.5);
      for (let i = 0; i < NR; i++) {
        const p = frac(i / NR + t * 0.09 * speed);
        const x = X0 - 40 + p * (X1 - X0 + 80);
        const xr = clamp((x - X0) / (X1 - X0));
        set(rbcs[i], { cx: x, cy: capTop + 35 + (i % 2 ? 10 : -10), fill: mix('#3b5bdb', '#e03131', ((po2(xr) - 40) / 60) * ox) });
      }
      // O₂ : de l'alvéole vers le sang, là où l'écart de pression est grand
      // (positions tirées selon le profil du gradient le long du capillaire).
      o2.forEach((d, i) => {
        const xr = expo(rnd(i), tauX); const ph = frac(rnd(i + 70) + t * 0.55);
        set(d, { cx: xs(xr) + Math.sin(ph * 6 + i) * 3, cy: 100 + ph * (capTop + 22 - 100), opacity: ox * (ph < 0.9 ? 1 : (1 - ph) * 10) });
      });
      co2.forEach((d, i) => {
        const xr = expo(rnd(i + 300), tauX * 0.8); const ph = frac(rnd(i + 170) + t * 0.6);
        set(d, { cx: xs(xr) + Math.cos(ph * 6 + i) * 3, cy: capTop + 30 - ph * (capTop + 30 - 96), opacity: cx2 * (ph < 0.9 ? 1 : (1 - ph) * 10) });
      });
      // Courbes
      const pr1 = ep(t, 3, 6.3); const pr2 = ep(t, 6.5, 9.3);
      set(R.gO2, { d: plot(po2, 0, pr1, xs, gy) });
      set(R.gCO2, { d: plot(pco2, 0, pr2, xs, gy) });
      set(R.lO2, { x: xs(pr1) + 6, y: gy(po2(pr1)) - 6, opacity: pr1 > 0.02 ? 1 : 0 });
      set(R.lCO2, { x: xs(pr2) + 6, y: gy(pco2(pr2)) + 16, opacity: pr2 > 0.02 ? 1 : 0 });
      set(R.third, { opacity: variant === 'repos' && t > 9.5 ? 0.9 : 0 });
      const end = po2(1);
      set(R.out, { text: t > 6.3 ? `à la sortie : PO₂ ${Math.round(end)} mmHg · SaO₂ ${Math.round(sat(end) * 100)} %` : '' });
    };
  },
  quiz: [
    {
      q: "Comment l'O₂ passe-t-il de l'alvéole au sang ?",
      options: ['Par diffusion, de la pression partielle la plus forte vers la plus faible', 'Par un transport actif qui consomme de l\'ATP', 'Grâce à la contraction des alvéoles', 'Il ne passe que pendant l\'inspiration'],
      answer: [0],
      explication: "Les échanges gazeux sont **passifs** : chaque gaz diffuse selon sa différence de pression partielle. L'O₂ va de l'alvéole (100 mmHg) au sang veineux (40 mmHg), le CO₂ du sang (46) vers l'alvéole (40). Ils ont lieu en continu, car l'alvéole n'est jamais vide.",
    },
    {
      q: "Chez un patient dont la membrane alvéolo-capillaire est épaissie (fibrose), quand l'oxygénation du sang risque-t-elle le plus de baisser ?",
      options: ['À l\'effort, car le sang traverse le capillaire plus vite', 'Au repos, plus qu\'à l\'effort', 'Jamais, la diffusion est toujours suffisante', 'Uniquement pendant le sommeil'],
      answer: [0],
      explication: "À l'effort, le temps de passage dans le capillaire est divisé par trois. Avec une membrane épaissie, la diffusion est trop lente pour atteindre l'équilibre dans ce temps réduit : la PO₂ et la saturation baissent à l'effort.",
    },
  ],
};
