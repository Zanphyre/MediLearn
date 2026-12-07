// Propagation de l'influx : de proche en proche (fibre sans myéline) ou par sauts
// d'un nœud de Ranvier à l'autre (fibre myélinisée), et effet d'une plaque de démyélinisation.
import { draw, set, el, bump, clamp } from '../engine.js';

const X0 = 70; const X1 = 740; const NODES = 9;
const nodeX = (k) => X0 + ((X1 - X0) * k) / (NODES - 1);
const START = 2;

// Calcule, pour une fibre, l'instant d'arrivée de l'influx en chaque point.
function fiber(kind, demy) {
  if (kind === 'unmy') {
    const v = (X1 - X0) / 14; // px/s
    return { front: (t) => clamp(X0 + (t - START) * v, X0 - 1, X1), arrive: START + 14 };
  }
  const hop = 0.34; const slow = 34; // s par saut ; px/s dans la zone démyélinisée
  const times = [START];
  for (let k = 1; k < NODES; k++) {
    const a = nodeX(k - 1); const b = nodeX(k);
    const bad = demy && a >= demy[0] && b <= demy[1];
    times.push(times[k - 1] + (bad ? (b - a) / slow : hop));
  }
  const front = (t) => {
    if (t < START) return X0 - 1;
    for (let k = 1; k < NODES; k++) {
      if (t < times[k]) {
        const a = nodeX(k - 1); const b = nodeX(k);
        const bad = demy && a >= demy[0] && b <= demy[1];
        return bad ? a + (t - times[k - 1]) * slow : a; // par sauts : le front « reste » au nœud actif
      }
    }
    return X1;
  };
  return { front, times, arrive: times[NODES - 1] };
}

export default {
  id: 'propagation',
  titre: "La propagation de l'influx et la myéline",
  module: 'nerveux',
  viewBox: '0 0 780 380',
  variants: [{ id: 'normal', label: 'Avec ou sans myéline' }, { id: 'sep', label: 'Sclérose en plaques' }],
  duree: (v) => (v === 'normal' ? 18 : 13),
  steps: (v) => (v === 'normal' ? [
    { t: 0, titre: 'Deux fibres nerveuses', texte: "En haut, une fibre **sans myéline** (comme celles qui conduisent la douleur sourde). En bas, une fibre entourée de **myéline**, une gaine isolante faite de couches de membrane, interrompue tous les millimètres environ par un **nœud de Ranvier**." },
    { t: 2, titre: 'Même départ… et la fibre myélinisée a déjà gagné', texte: "Sous la myéline, le courant ne peut pas traverser la membrane : le potentiel d'action ne se produit qu'aux **nœuds de Ranvier**, et l'influx **saute** d'un nœud à l'autre (conduction **saltatoire**). C'est très rapide : jusqu'à **100 m/s**, environ 50 à 100 fois plus vite qu'ici (l'animation est ralentie)." },
    { t: 6, titre: 'Sans myéline : de proche en proche', texte: "Dans la fibre nue, chaque petit segment dépolarisé (en orange) dépolarise son voisin, comme une traînée de poudre : environ **1 m/s**. Derrière, la membrane est en **période réfractaire** (en bleu) : l'influx ne peut pas repartir en arrière." },
    { t: 16, titre: 'Pourquoi c\'est important', texte: "La myéline permet des fibres fines **et** rapides : indispensable pour commander les muscles ou percevoir le toucher en un éclair. Quand elle est détruite, la conduction ralentit ou se bloque : c'est ce qui se passe dans la **sclérose en plaques** (onglet ci-dessus)." },
  ] : [
    { t: 0, titre: 'Une plaque de démyélinisation', texte: "Dans la **sclérose en plaques**, le système immunitaire attaque la **myéline** du cerveau et de la moelle épinière, par endroits : les **plaques**. En haut, une fibre saine ; en bas, la même fibre avec une plaque où la myéline a disparu." },
    { t: 2, titre: "L'influx ralentit dans la plaque", texte: "L'influx saute normalement de nœud en nœud jusqu'à la plaque. Là, privé de myéline, il doit avancer **de proche en proche**, beaucoup plus lentement… quand il ne s'arrête pas complètement (**bloc de conduction**)." },
    { t: 8, titre: 'Des symptômes selon la zone touchée', texte: "Selon l'endroit de la plaque : baisse de la vision d'un œil (**névrite optique**), faiblesse d'un membre, fourmillements, troubles de l'équilibre. Les signes apparaissent par **poussées**, puis régressent souvent en partie quand l'inflammation se calme. L'IRM montre les plaques." },
  ]),
  build(svg, { variant }) {
    const sep = variant === 'sep';
    const demy = [nodeX(3), nodeX(5)];
    const fibers = sep
      ? [{ y: 110, kind: 'my', label: 'Fibre saine', f: fiber('my') }, { y: 270, kind: 'my', demy, label: 'Fibre avec une plaque', f: fiber('my', demy) }]
      : [{ y: 110, kind: 'unmy', label: 'Fibre sans myéline', f: fiber('unmy') }, { y: 270, kind: 'my', label: 'Fibre myélinisée', f: fiber('my') }];
    const R = draw(svg, `
      <defs>
        <linearGradient id="pg-front" x1="0" x2="1"><stop offset="0" stop-color="#f59e0b" stop-opacity="0"/><stop offset=".7" stop-color="#f59e0b"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></linearGradient>
        <marker id="pg-arr" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#ea580c"/></marker>
      </defs>
      <line x1="${X1 + 6}" x2="${X1 + 6}" y1="40" y2="340" stroke="#16a34a" stroke-width="3" stroke-dasharray="6 5"/>
      <text x="${X1 + 2}" y="30" text-anchor="end" font-size="11" font-weight="700" fill="#16a34a">arrivée</text>
      <g data-k="f0"></g><g data-k="f1"></g>
    `);
    const state = fibers.map((fb, i) => {
      const g = R[`f${i}`];
      const y = fb.y;
      const refs = draw(g, `
        <circle cx="${X0 - 32}" cy="${y}" r="26" fill="#fde68a" stroke="#d97706" stroke-width="2"/>
        <text x="${X0 - 32}" y="${y + 4}" text-anchor="middle" font-size="9.5" fill="#92400e">corps</text>
        <rect x="${X0 - 8}" y="${y - 8}" width="${X1 - X0 + 14}" height="16" rx="8" fill="#fde68a" stroke="#d97706" stroke-width="1.5"/>
        <rect data-k="refr" y="${y - 8}" height="16" fill="#60a5fa" opacity="0"/>
        <rect data-k="front" y="${y - 12}" height="24" rx="10" fill="url(#pg-front)" opacity="0"/>
        <g data-k="myelin"></g><g data-k="nodes"></g><g data-k="arcs"></g>
        <text x="${X0 - 4}" y="${y - 40}" font-size="12.5" font-weight="700" class="ink">${fb.label}</text>
        <text data-k="spd" x="${X1}" y="${y - 40}" text-anchor="end" font-size="11.5" font-weight="600" class="muted"></text>
        <g data-k="done" opacity="0"><rect x="${X1 - 64}" y="${y + 24}" width="70" height="22" rx="11" fill="#16a34a"/><text x="${X1 - 29}" y="${y + 39}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">arrivé ✓</text></g>
      `);
      const nodes = [];
      if (fb.kind === 'my') {
        for (let k = 0; k < NODES - 1; k++) {
          const a = nodeX(k) + 7; const b = nodeX(k + 1) - 7;
          const bad = fb.demy && nodeX(k) >= fb.demy[0] && nodeX(k + 1) <= fb.demy[1];
          if (bad) el('rect', { x: a, y: y - 18, width: b - a, height: 36, rx: 14, fill: 'none', stroke: '#dc2626', 'stroke-dasharray': '4 4', 'stroke-width': 1.5 }, refs.myelin);
          else el('rect', { x: a, y: y - 18, width: b - a, height: 36, rx: 14, fill: '#f8fafc', stroke: '#94a3b8', 'stroke-width': 1.5 }, refs.myelin);
        }
        if (fb.demy) el('text', { x: (fb.demy[0] + fb.demy[1]) / 2, y: y + 38, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700, fill: '#dc2626', text: 'plaque : myéline détruite' }, refs.myelin);
        else if (i === 1 || sep) el('text', { x: (nodeX(1) + nodeX(2)) / 2, y: y + 4, 'text-anchor': 'middle', 'font-size': 10, fill: '#475569', text: 'myéline' }, refs.myelin);
        for (let k = 0; k < NODES; k++) {
          nodes.push(el('circle', { cx: nodeX(k), cy: y, r: 9, fill: '#f59e0b', opacity: 0 }, refs.nodes));
        }
        if (i === 1 && !sep) el('text', { x: nodeX(3), y: y + 36, 'text-anchor': 'middle', 'font-size': 10, fill: '#475569', text: 'nœud de Ranvier' }, refs.myelin);
      }
      const arcs = [];
      if (fb.kind === 'my') for (let k = 0; k < NODES - 1; k++) arcs.push(el('path', { d: `M${nodeX(k) + 6} ${y - 22} Q ${(nodeX(k) + nodeX(k + 1)) / 2} ${y - 44} ${nodeX(k + 1) - 6} ${y - 22}`, fill: 'none', stroke: '#ea580c', 'stroke-width': 2, 'stroke-dasharray': '5 4', 'marker-end': 'url(#pg-arr)', opacity: 0 }, refs.arcs));
      return { fb, refs, nodes, arcs };
    });

    return (t) => {
      state.forEach(({ fb, refs, nodes, arcs }) => {
        const xf = fb.f.front(t);
        const arrived = t >= fb.f.arrive;
        set(refs.done, { opacity: arrived ? 1 : 0 });
        if (fb.kind === 'unmy') {
          const on = t >= START && !arrived ? 1 : 0;
          set(refs.front, { x: xf - 34, width: 44, opacity: on });
          set(refs.refr, { x: Math.max(X0 - 8, xf - 110), width: Math.max(0, Math.min(80, xf - 30 - X0 + 8)), opacity: on * 0.45 });
          set(refs.spd, { text: t >= START ? '≈ 1 m/s' : '' });
        } else {
          const tm = fb.f.times;
          nodes.forEach((n, k) => {
            const inBad = fb.demy && nodeX(k) > fb.demy[0] && nodeX(k) < fb.demy[1];
            set(n, { opacity: inBad ? 0 : bump(t, tm[k] - 0.02, tm[k] + 0.6), r: 9 + 3 * bump(t, tm[k], tm[k] + 0.3) });
          });
          arcs.forEach((a, k) => {
            const bad = fb.demy && nodeX(k) >= fb.demy[0] && nodeX(k + 1) <= fb.demy[1];
            set(a, { opacity: bad ? 0 : bump(t, tm[k] - 0.02, tm[k + 1] + 0.05) });
          });
          const slowZone = fb.demy && xf > fb.demy[0] && xf < fb.demy[1];
          set(refs.front, { x: xf - 34, width: 44, opacity: slowZone ? 1 : 0 });
          set(refs.refr, { opacity: 0 });
          set(refs.spd, { text: t >= START ? (fb.demy ? (slowZone ? 'ralenti dans la plaque' : '') : "jusqu'à 100 m/s") : '' });
        }
      });
    };
  },
  quiz: [
    {
      q: 'Pourquoi l\'influx est-il beaucoup plus rapide dans une fibre **myélinisée** ?',
      options: ['Il saute d\'un nœud de Ranvier à l\'autre : le potentiel d\'action ne se produit qu\'aux nœuds', 'La myéline produit elle-même des potentiels d\'action', 'Les ions sodium circulent plus vite dans la myéline', 'La fibre myélinisée est toujours plus courte'],
      answer: [0],
      explication: "La myéline est un isolant : la membrane n'est excitable qu'aux nœuds de Ranvier, et l'influx « saute » de nœud en nœud (conduction saltatoire), jusqu'à 100 m/s contre environ 1 m/s sans myéline.",
    },
    {
      q: "Qu'est-ce qui empêche l'influx de repartir **en arrière** le long de l'axone ?",
      options: ['La période réfractaire de la membrane qui vient d\'être dépolarisée', 'La myéline', 'La pompe Na⁺/K⁺', 'Rien : il repart dans les deux sens'],
      answer: [0],
      explication: "Juste après un potentiel d'action, les canaux sodium sont inactivés : la portion de membrane qui vient de « tirer » ne peut pas être réexcitée tout de suite. L'influx ne peut donc avancer que vers l'avant.",
    },
  ],
};
