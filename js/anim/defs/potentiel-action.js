// Le potentiel d'action : canaux sodium et potassium, mouvements d'ions et tracé du potentiel,
// avec la comparaison sous lidocaïne (anesthésique local, bloqueur des canaux sodium).
import { draw, set, el, curve, plot, scale, bump, prog, frac, clamp } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 12.9898 + 78.233) * 43758.5453);
const VN = curve([[0, -70], [1, -70], [1.42, -55], [1.55, -38], [1.8, 22], [1.95, 30], [2.1, 24], [2.6, -40], [3.0, -76], [3.35, -83], [4.1, -78], [5.1, -71], [6, -70]]);
const VL = curve([[0, -70], [1, -70], [1.45, -59], [1.7, -61], [2.4, -66], [3.2, -69.5], [6, -70]]);
const MAPS = {
  normal: [[0, 0], [2.5, 1], [5, 1.45], [8, 1.95], [11, 3.0], [14.5, 6]],
  lidocaine: [[0, 0], [2.5, 1], [6, 1.7], [10, 6]],
};
const toMs = (map, t) => {
  for (let i = 0; i < map.length - 1; i++) {
    const [a, ma] = map[i]; const [b, mb] = map[i + 1];
    if (t <= b) return ma + ((t - a) / (b - a)) * (mb - ma);
  }
  return 6;
};

export default {
  id: 'potentiel-action',
  titre: "Le potentiel d'action : les ions en mouvement",
  module: 'nerveux',
  viewBox: '0 0 780 400',
  variants: [{ id: 'normal', label: 'Neurone normal' }, { id: 'lidocaine', label: 'Avec un anesthésique local (lidocaïne)' }],
  duree: (v) => (v === 'normal' ? 14.5 : 10),
  steps: (v) => (v === 'normal' ? [
    { t: 0, titre: 'Le potentiel de repos', texte: "Dehors, beaucoup de **sodium (Na⁺)** ; dedans, beaucoup de **potassium (K⁺)**, grâce à la pompe Na⁺/K⁺. Les canaux sont fermés. L'intérieur de la membrane est **négatif** : environ **−70 mV**." },
    { t: 2.5, titre: "Une stimulation atteint le seuil", texte: "Une stimulation (un message venu d'une autre cellule, par exemple) fait remonter le potentiel. Quand il atteint le **seuil** (environ −55 mV), les canaux sodium s'ouvrent en cascade : c'est parti, en **tout ou rien**." },
    { t: 5, titre: 'Dépolarisation : le Na⁺ entre', texte: "Les **canaux sodium** sont grands ouverts : le Na⁺, très concentré dehors, **se rue à l'intérieur**. L'intérieur devient **positif**, jusqu'à environ **+30 mV**. Puis les canaux sodium se bouchent d'eux-mêmes (on dit qu'ils s'**inactivent**)." },
    { t: 8, titre: 'Repolarisation : le K⁺ sort', texte: "Plus lents, les **canaux potassium** s'ouvrent à leur tour : le K⁺, très concentré dedans, **sort**, emportant des charges positives. L'intérieur redevient **négatif**. Pendant ce temps, les canaux sodium inactivés ne peuvent pas se rouvrir : c'est la **période réfractaire**, qui empêche l'influx de repartir en arrière." },
    { t: 11, titre: 'Hyperpolarisation, puis retour au repos', texte: "Les canaux potassium tardent à se refermer : le potentiel descend brièvement **sous −70 mV**, puis revient au repos. Le tout a duré environ **2 millisecondes**. La pompe Na⁺/K⁺ remet en place les quelques ions déplacés." },
  ] : [
    { t: 0, titre: 'Le potentiel de repos', texte: "Même point de départ : −70 mV, sodium dehors, potassium dedans. Mais la **lidocaïne** (l'anesthésique du dentiste) s'est fixée dans les **canaux sodium** et les bouche." },
    { t: 2.5, titre: 'La même stimulation… sans effet', texte: "La stimulation est identique, mais les canaux sodium bloqués ne peuvent pas s'ouvrir : le potentiel monte un peu, **n'atteint pas le seuil**, puis redescend." },
    { t: 6, titre: "Pas de potentiel d'action", texte: "Aucun influx ne naît ni ne se propage : le message de **douleur** n'arrive pas au cerveau. C'est le principe de l'**anesthésie locale**. Le même blocage des canaux sodium explique l'usage de certains antiarythmiques et antiépileptiques." },
  ]),
  build(svg, { variant }) {
    const V = variant === 'normal' ? VN : VL;
    const map = MAPS[variant];
    const lido = variant === 'lidocaine';
    const sx = scale(0, 6, 440, 760);
    const sy = scale(-90, 40, 350, 60);
    let heads = '';
    for (let x = 22; x < 400; x += 12) heads += `<circle cx="${x}" cy="186" r="5" fill="#fde68a" stroke="#d97706" stroke-width=".8"/><circle cx="${x}" cy="226" r="5" fill="#fde68a" stroke="#d97706" stroke-width=".8"/>`;
    const R = draw(svg, `
      <rect x="16" y="20" width="390" height="160" rx="10" fill="#fff7ed" opacity=".85"/>
      <rect x="16" y="232" width="390" height="140" rx="10" fill="#f5f3ff" opacity=".85"/>
      <text x="26" y="40" font-size="12" font-weight="700" fill="#9a3412">Extérieur de la cellule</text>
      <text x="26" y="364" font-size="12" font-weight="700" fill="#5b21b6">Intérieur du neurone</text>
      <rect x="16" y="190" width="390" height="32" fill="#fef3c7"/>
      ${heads}
      <g data-k="ionsStatic"></g>
      <!-- Canal sodium -->
      <g>
        <rect x="96" y="176" width="18" height="60" rx="6" fill="#f59e0b"/><rect x="134" y="176" width="18" height="60" rx="6" fill="#f59e0b"/>
        <rect data-k="naGate" x="112" y="176" width="24" height="10" rx="3" fill="#b45309"/>
        <circle data-k="naBall" cx="124" cy="252" r="9" fill="#b45309"/>
        <line data-k="naChain" x1="134" y1="236" x2="124" y2="252" stroke="#b45309" stroke-width="2"/>
        <g data-k="lido" opacity="0"><polygon points="124,190 133,195 133,205 124,210 115,205 115,195" fill="#2563eb" stroke="#1e3a8a"/></g>
        <text x="90" y="204" text-anchor="end" font-size="11" font-weight="700" fill="#b45309">canal Na⁺</text>
        <text data-k="naState" x="90" y="218" text-anchor="end" font-size="10.5" fill="#b45309"></text>
      </g>
      <!-- Canal potassium -->
      <g>
        <rect x="266" y="176" width="18" height="60" rx="6" fill="#8b5cf6"/><rect x="304" y="176" width="18" height="60" rx="6" fill="#8b5cf6"/>
        <rect data-k="kGate" x="282" y="226" width="24" height="10" rx="3" fill="#5b21b6"/>
        <text x="328" y="204" font-size="11" font-weight="700" fill="#6d28d9">canal K⁺</text>
        <text data-k="kState" x="328" y="218" font-size="10.5" fill="#6d28d9"></text>
      </g>
      <g data-k="charges" font-size="13" font-weight="800"></g>
      <g data-k="flux"></g>
      <g font-size="11" font-weight="700">
        <circle cx="300" cy="36" r="5" fill="#f59e0b"/><text x="310" y="40" fill="#b45309">Na⁺</text>
        <circle cx="350" cy="36" r="5" fill="#8b5cf6"/><text x="360" y="40" fill="#6d28d9">K⁺</text>
      </g>
      ${lido ? '<g font-size="11" font-weight="700"><polygon points="214,30 221,34 221,42 214,46 207,42 207,34" fill="#2563eb"/><text x="226" y="42" fill="#1d4ed8">lidocaïne</text></g>' : ''}
      <!-- Tracé -->
      <text x="440" y="34" font-size="12" font-weight="700" class="ink">Potentiel de membrane (mV)</text>
      <line x1="440" y1="50" x2="440" y2="360" class="s-muted" opacity=".6"/><line x1="440" y1="360" x2="762" y2="360" class="s-muted" opacity=".6"/>
      ${[30, 0, -55, -70].map((v) => `<line x1="440" x2="762" y1="${sy(v)}" y2="${sy(v)}" class="s-muted" stroke-dasharray="${v === -55 ? '6 4' : '2 4'}" opacity="${v === -55 ? 0.9 : 0.45}"/><text x="434" y="${sy(v) + 4}" font-size="10" text-anchor="end" class="muted">${v > 0 ? '+' : ''}${v}</text>`).join('')}
      <text x="760" y="${sy(-55) - 5}" text-anchor="end" font-size="10.5" font-weight="700" fill="#d97706">seuil</text>
      <text x="760" y="${sy(-70) + 14}" text-anchor="end" font-size="10.5" class="muted">repos</text>
      <text x="760" y="376" text-anchor="end" font-size="10" class="muted">temps (ms)</text>
      <path data-k="ghost" fill="none" stroke="#0f766e" stroke-width="2" opacity=".15"/>
      <path data-k="trace" fill="none" stroke="#0f766e" stroke-width="3.5" stroke-linejoin="round"/>
      <circle data-k="dot" r="5.5" fill="#0f766e"/>
      <text data-k="vTxt" x="600" y="54" text-anchor="middle" font-size="16" font-weight="800" fill="#0f766e"></text>
      <g data-k="noAP" opacity="0"><text x="600" y="${sy(10)}" text-anchor="middle" font-size="14" font-weight="800" fill="#dc2626">seuil non atteint : pas de potentiel d'action</text></g>
    `);
    // Ions « de fond »
    const na = []; const k = [];
    for (let i = 0; i < 26; i++) na.push({ e: el('circle', { r: 5, fill: '#f59e0b' }, R.ionsStatic), x: 30 + rnd(i) * 360, y: 50 + rnd(i + 40) * 115 });
    for (let i = 0; i < 4; i++) na.push({ e: el('circle', { r: 5, fill: '#f59e0b' }, R.ionsStatic), x: 30 + rnd(i + 90) * 360, y: 250 + rnd(i + 99) * 95 });
    for (let i = 0; i < 26; i++) k.push({ e: el('circle', { r: 5, fill: '#8b5cf6' }, R.ionsStatic), x: 30 + rnd(i + 200) * 360, y: 250 + rnd(i + 240) * 95 });
    for (let i = 0; i < 4; i++) k.push({ e: el('circle', { r: 5, fill: '#8b5cf6' }, R.ionsStatic), x: 30 + rnd(i + 300) * 360, y: 55 + rnd(i + 310) * 110 });
    // Flux à travers les canaux
    const naF = []; const kF = [];
    for (let i = 0; i < 12; i++) naF.push(el('circle', { r: 5, fill: '#f59e0b', stroke: '#92400e' }, R.flux));
    for (let i = 0; i < 12; i++) kF.push(el('circle', { r: 5, fill: '#8b5cf6', stroke: '#4c1d95' }, R.flux));
    // Charges de part et d'autre de la membrane
    const ch = [];
    for (let x = 40; x < 400; x += 40) {
      if (Math.abs(x - 124) < 30 || Math.abs(x - 294) < 30 || x < 60) continue;
      ch.push({ top: el('text', { x, y: 172, 'text-anchor': 'middle' }, R.charges), bot: el('text', { x, y: 250, 'text-anchor': 'middle' }, R.charges) });
    }
    set(R.ghost, { d: plot(V, 0, 6, sx, sy) });

    return (t) => {
      const ms = toMs(map, t);
      const v = V(ms);
      set(R.trace, { d: plot(V, 0, ms, sx, sy) });
      set(R.dot, { cx: sx(ms), cy: sy(v) });
      set(R.vTxt, { text: `${v > 0 ? '+' : ''}${Math.round(v)} mV` });
      set(R.noAP, { opacity: lido ? prog(ms, 1.8, 2.2) : 0 });
      set(R.lido, { opacity: lido ? 1 : 0 });
      // États des canaux
      const naOpen = lido ? 0 : clamp(prog(ms, 1.4, 1.5)) * (1 - prog(ms, 1.95, 2.05));
      const naInact = lido ? 0 : prog(ms, 1.9, 2.0) * (1 - prog(ms, 3.4, 3.8));
      const kOpen = lido ? 0 : prog(ms, 1.85, 2.15) * (1 - prog(ms, 3.4, 4.2));
      set(R.naGate, { y: 176 - 14 * naOpen - 14 * naInact, opacity: 1 - 0.85 * (naOpen > 0.5 || naInact > 0.5 ? 1 : 0) });
      set(R.naBall, { cy: 252 - 34 * naInact }); set(R.naChain, { y2: 252 - 34 * naInact });
      set(R.kGate, { y: 226 + 16 * kOpen, opacity: 1 - 0.85 * (kOpen > 0.5 ? 1 : 0) });
      set(R.naState, { text: lido ? 'bloqué' : naInact > 0.5 ? 'inactivé (bouché)' : naOpen > 0.5 ? 'ouvert' : 'fermé' });
      set(R.kState, { text: kOpen > 0.5 ? 'ouvert' : 'fermé' });
      // Flux d'ions
      const fNa = lido ? 0 : bump(ms, 1.42, 2.0);
      const fK = lido ? 0 : bump(ms, 1.9, 3.5);
      naF.forEach((e, i) => { const p = frac(i / naF.length + ms * 1.6); set(e, { cx: 124 + Math.sin(p * 8 + i) * (p > 0.6 ? (p - 0.6) * 70 : 2), cy: 120 + p * 200, opacity: fNa * (p < 0.92 ? 1 : 0) }); });
      kF.forEach((e, i) => { const p = frac(i / kF.length + ms * 1.1); set(e, { cx: 294 + Math.cos(p * 8 + i) * (p > 0.6 ? (p - 0.6) * 70 : 2), cy: 300 - p * 200, opacity: fK * (p < 0.92 ? 1 : 0) }); });
      // Un peu d'agitation thermique
      na.forEach((n, i) => set(n.e, { cx: n.x + Math.sin(t * 2 + i) * 2, cy: n.y + Math.cos(t * 1.7 + i) * 2 }));
      k.forEach((n, i) => set(n.e, { cx: n.x + Math.cos(t * 2 + i) * 2, cy: n.y + Math.sin(t * 1.6 + i) * 2 }));
      const pos = v > 0;
      ch.forEach((c) => {
        set(c.top, { text: pos ? '−' : '+', fill: pos ? '#2563eb' : '#dc2626' });
        set(c.bot, { text: pos ? '+' : '−', fill: pos ? '#dc2626' : '#2563eb' });
      });
    };
  },
  quiz: [
    {
      q: "Pendant la **dépolarisation**, que se passe-t-il ?",
      options: ['Les canaux sodium s\'ouvrent et le Na⁺ entre dans le neurone', 'Le K⁺ entre dans le neurone', 'L\'intérieur de la membrane devient positif', 'La pompe Na⁺/K⁺ s\'arrête'],
      answer: [0, 2],
      explication: "Le Na⁺, très concentré à l'extérieur, entre par les canaux sodium ouverts : l'intérieur passe de −70 à environ +30 mV. Le K⁺, lui, **sort** pendant la repolarisation.",
    },
    {
      q: "Pourquoi la **lidocaïne** supprime-t-elle la douleur ?",
      options: ['Elle bloque les canaux sodium : le seuil n\'est pas atteint, aucun potentiel d\'action ne part', 'Elle détruit les neurones de la douleur', 'Elle ouvre les canaux potassium en permanence', 'Elle agit dans le cerveau comme la morphine'],
      answer: [0],
      explication: "Sans ouverture des canaux sodium, la dépolarisation ne peut pas s'emballer : le message n'est ni créé ni propagé. L'effet est réversible : quand la lidocaïne est éliminée, la sensibilité revient.",
    },
  ],
};
