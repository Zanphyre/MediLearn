// Le trajet de l'influx électrique dans le cœur, synchronisé avec le tracé de l'ECG.
import { draw, set, plot, scale, bump, clamp, gauss, prog, ep } from '../engine.js';

const MAP = [[0, 0], [1.5, 15], [4.5, 110], [7.5, 165], [11, 240], [13, 360], [16, 560]];
const toMs = (t) => {
  for (let i = 0; i < MAP.length - 1; i++) {
    const [a, ma] = MAP[i]; const [b, mb] = MAP[i + 1];
    if (t <= b) return ma + ((t - a) / (b - a)) * (mb - ma);
  }
  return 560;
};
const ecg = (ms) => 0.15 * gauss(ms, 65, 18) - 0.12 * gauss(ms, 172, 5) + 1 * gauss(ms, 189, 7) - 0.28 * gauss(ms, 208, 6) + 0.32 * gauss(ms, 430, 38);

export default {
  id: 'conduction-ecg',
  titre: "L'influx électrique du cœur et l'ECG",
  module: 'cardio',
  viewBox: '0 0 780 400',
  duree: 16,
  steps: [
    { t: 0, titre: 'Le nœud sinusal donne le départ', texte: "Tout part du **nœud sinusal**, dans la paroi de l'oreillette droite. Ses cellules se dépolarisent spontanément, 60 à 100 fois par minute au repos : c'est le **pacemaker naturel**. Sur l'ECG, rien ne se voit encore : ce petit groupe de cellules est trop petit." },
    { t: 1.5, titre: "Les oreillettes se dépolarisent : l'onde P", texte: "L'influx se propage de proche en proche dans les deux **oreillettes** (en jaune), qui se contractent juste après. Cette dépolarisation dessine l'**onde P** sur l'ECG." },
    { t: 4.5, titre: 'Le nœud auriculo-ventriculaire freine', texte: "Entre oreillettes et ventricules, le seul passage électrique est le **nœud auriculo-ventriculaire (NAV)**. Il **ralentit** l'influx d'environ un dixième de seconde, le temps que les oreillettes finissent de remplir les ventricules. Sur l'ECG, le tracé revient à plat : c'est le **segment PR**." },
    { t: 7.5, titre: 'His, Purkinje et ventricules : le QRS', texte: "L'influx dévale le **faisceau de His**, ses **branches droite et gauche**, puis le **réseau de Purkinje**, un câblage très rapide. Les ventricules se dépolarisent presque d'un coup, de la cloison et de la pointe vers la base : grand **complexe QRS**. La repolarisation des oreillettes a lieu au même moment, masquée par le QRS." },
    { t: 11, titre: 'Les ventricules se contractent : segment ST', texte: "Toutes les cellules ventriculaires sont dépolarisées en même temps : il n'y a plus de différence électrique à mesurer, le tracé est plat (**segment ST**). C'est pendant ce plateau que les ventricules éjectent le sang. Un ST surélevé est le signe d'alerte de l'**infarctus**." },
    { t: 13, titre: "Retour au repos : l'onde T", texte: "Les ventricules se **repolarisent** : c'est l'**onde T**. Le cœur est prêt pour le battement suivant, que le nœud sinusal déclenchera environ 0,8 s après le précédent (à 75 battements par minute)." },
  ],
  build(svg) {
    const sx = scale(0, 560, 410, 762);
    const se = (v) => 250 - v * 110;
    let grid = '';
    for (let x = 400; x <= 770; x += 18.5) grid += `<line x1="${x}" y1="70" x2="${x}" y2="330" stroke="#fda4af" stroke-width="${Math.round((x - 400) / 18.5) % 5 === 0 ? 1.2 : 0.4}"/>`;
    for (let y = 70; y <= 330; y += 18.5) grid += `<line x1="400" y1="${y}" x2="770" y2="${y}" stroke="#fda4af" stroke-width="${Math.round((y - 70) / 18.5) % 5 === 0 ? 1.2 : 0.4}"/>`;
    const R = draw(svg, `
      <defs>
        <clipPath id="ce-atria"><ellipse cx="118" cy="112" rx="66" ry="54"/><ellipse cx="238" cy="102" rx="60" ry="48"/></clipPath>
        <clipPath id="ce-vent"><path d="M56 176 Q 66 300 180 352 Q 292 300 304 176 Z"/></clipPath>
        <filter id="ce-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <!-- Cœur : 4 cavités -->
      <g data-k="atria">
        <ellipse cx="118" cy="112" rx="66" ry="54" fill="#fecaca" stroke="#b91c1c" stroke-width="3"/>
        <ellipse cx="238" cy="102" rx="60" ry="48" fill="#fecaca" stroke="#b91c1c" stroke-width="3"/>
        <g clip-path="url(#ce-atria)"><circle data-k="aWave" cx="96" cy="70" r="0" fill="#facc15" opacity=".8"/></g>
      </g>
      <g data-k="vent">
        <path d="M56 176 Q 66 300 180 352 Q 292 300 304 176 Z" fill="#fca5a5" stroke="#b91c1c" stroke-width="3"/>
        <g clip-path="url(#ce-vent)"><circle data-k="vWave" cx="182" cy="300" r="0" fill="#facc15" opacity=".8"/></g>
        <path d="M182 176 Q 172 262 180 350" fill="none" stroke="#b91c1c" stroke-width="5"/>
      </g>
      <g font-size="11" font-weight="700" class="ink" text-anchor="middle">
        <text x="112" y="132">OD</text><text x="242" y="122">OG</text><text x="118" y="262">VD</text><text x="246" y="262">VG</text>
      </g>
      <!-- Tissu de conduction : tracé de fond -->
      <g fill="none" stroke="#92400e" stroke-width="4" stroke-linecap="round" opacity=".35">
        <path d="M96 70 Q 128 122 170 170"/><path d="M96 70 Q 170 40 236 72"/>
        <path d="M170 170 L 180 206"/><path d="M180 206 Q 194 262 210 316 Q 250 324 282 238"/><path d="M180 206 Q 166 262 150 316 Q 108 318 80 238"/>
      </g>
      <!-- Tissu de conduction : influx -->
      <g fill="none" stroke="#eab308" stroke-width="5" stroke-linecap="round" filter="url(#ce-glow)">
        <path data-k="p1" pathLength="1" stroke-dasharray="1 1" d="M96 70 Q 128 122 170 170"/>
        <path data-k="p2" pathLength="1" stroke-dasharray="1 1" d="M96 70 Q 170 40 236 72"/>
        <path data-k="p3" pathLength="1" stroke-dasharray="1 1" d="M170 170 L 180 206"/>
        <path data-k="p4" pathLength="1" stroke-dasharray="1 1" d="M180 206 Q 194 262 210 316 Q 250 324 282 238"/>
        <path data-k="p5" pathLength="1" stroke-dasharray="1 1" d="M180 206 Q 166 262 150 316 Q 108 318 80 238"/>
      </g>
      <circle data-k="sa" cx="96" cy="70" r="9" fill="#eab308" stroke="#fff" stroke-width="2"/>
      <circle data-k="av" cx="170" cy="170" r="8" fill="#eab308" stroke="#fff" stroke-width="2"/>
      <g font-size="11" font-weight="600" class="ink">
        <text x="20" y="40">Nœud sinusal</text><line x1="64" y1="44" x2="90" y2="64" class="s-ink" opacity=".5"/>
        <text x="306" y="200" class="ink">Faisceau de His</text><line x1="304" y1="196" x2="184" y2="194" class="s-ink" opacity=".4"/>
        <text x="306" y="172" class="ink">Nœud AV</text><line x1="304" y1="168" x2="180" y2="169" class="s-ink" opacity=".4"/>
        <text x="200" y="372" class="ink">Réseau de Purkinje</text>
      </g>
      <!-- ECG -->
      <rect x="400" y="70" width="370" height="260" fill="#fff1f2" rx="4"/>
      ${grid}
      <text x="404" y="62" font-size="12" font-weight="700" class="ink">Électrocardiogramme (ECG)</text>
      <path data-k="eGhost" fill="none" stroke="#111827" stroke-width="1.5" opacity=".12"/>
      <path data-k="ecg" fill="none" stroke="#111827" stroke-width="2.5" stroke-linejoin="round"/>
      <circle data-k="pen" r="4.5" fill="#dc2626"/>
      <g font-size="12" font-weight="700" text-anchor="middle">
        <g data-k="lP"><text x="${sx(65)}" y="${se(0.15) - 10}" fill="#b45309">P</text></g>
        <g data-k="lPR"><path d="M${sx(20)} 290 V296 H${sx(165)} V290" fill="none" stroke="#6b7280"/><text x="${(sx(20) + sx(165)) / 2}" y="312" fill="#374151" font-size="11">PR</text></g>
        <g data-k="lQRS"><text x="${sx(189)}" y="${se(1) - 8}" fill="#b45309">QRS</text></g>
        <g data-k="lST"><path d="M${sx(225)} 290 V296 H${sx(360)} V290" fill="none" stroke="#6b7280"/><text x="${(sx(225) + sx(360)) / 2}" y="312" fill="#374151" font-size="11">ST</text></g>
        <g data-k="lT"><text x="${sx(430)}" y="${se(0.32) - 10}" fill="#b45309">T</text></g>
      </g>
      <text x="585" y="352" text-anchor="middle" font-size="11" class="muted">1 grand carreau = 0,2 seconde</text>
    `);
    set(R.eGhost, { d: plot(ecg, 0, 560, sx, se, 260) });
    const dash = (e, p) => set(e, { 'stroke-dashoffset': 1 - clamp(p), opacity: p > 0 ? 1 : 0 });

    return (t) => {
      const ms = toMs(t);
      set(R.ecg, { d: plot(ecg, 0, ms, sx, se, 260) });
      set(R.pen, { cx: sx(ms), cy: se(ecg(ms)) });
      // Nœud sinusal puis oreillettes
      set(R.sa, { r: 9 + 5 * bump(ms, 0, 30), fill: ms < 120 ? '#facc15' : '#eab308' });
      const atr = prog(ms, 10, 105);
      const atrFade = 1 - prog(ms, 190, 260); // repolarisation auriculaire, cachée dans le QRS
      set(R.aWave, { r: atr * 230, opacity: 0.8 * atrFade });
      dash(R.p1, prog(ms, 10, 85)); dash(R.p2, prog(ms, 10, 70));
      // Nœud AV : il « retient » l'influx
      set(R.av, { r: 8 + 4 * bump(ms, 85, 165), fill: ms > 85 && ms < 170 ? '#facc15' : '#eab308' });
      dash(R.p3, prog(ms, 160, 175)); dash(R.p4, prog(ms, 172, 205)); dash(R.p5, prog(ms, 172, 205));
      // Ventricules
      const ven = ep(ms, 172, 235);
      const venFade = 1 - prog(ms, 370, 520);
      set(R.vWave, { r: ven * 260, opacity: 0.8 * venFade });
      // Contraction mécanique, juste après l'activation électrique
      const ka = 1 - 0.05 * bump(ms, 90, 230);
      const kv = 1 - 0.07 * bump(ms, 230, 480);
      set(R.atria, { transform: `translate(178 106) scale(${ka}) translate(-178 -106)` });
      set(R.vent, { transform: `translate(180 250) scale(${kv}) translate(-180 -250)` });
      // Étiquettes de l'ECG
      set(R.lP, { opacity: ms > 70 ? 1 : 0 }); set(R.lPR, { opacity: ms > 165 ? 1 : 0 });
      set(R.lQRS, { opacity: ms > 200 ? 1 : 0 }); set(R.lST, { opacity: ms > 355 ? 1 : 0 }); set(R.lT, { opacity: ms > 440 ? 1 : 0 });
    };
  },
  quiz: [
    {
      q: "Pourquoi le **nœud auriculo-ventriculaire** ralentit-il l'influx ?",
      options: ['Pour laisser le temps aux oreillettes de finir de remplir les ventricules', 'Parce qu\'il est abîmé chez tout le monde', 'Pour que les ventricules se contractent avant les oreillettes', 'Pour fabriquer l\'onde T'],
      answer: [0],
      explication: "Ce délai (le segment PR de l'ECG) permet à la contraction des oreillettes de compléter le remplissage des ventricules avant qu'ils ne se contractent. Si le NAV conduit mal, on parle de **bloc auriculo-ventriculaire**.",
    },
    {
      q: "Sur l'ECG, le **complexe QRS** correspond à :",
      options: ['La dépolarisation des ventricules', 'La dépolarisation des oreillettes', 'La repolarisation des ventricules', 'La fermeture des valves'],
      answer: [0],
      explication: "P = dépolarisation des oreillettes, QRS = dépolarisation des ventricules (grande masse musculaire, d'où sa taille), T = repolarisation des ventricules. L'ECG enregistre l'électricité, pas les bruits des valves.",
    },
  ],
};
