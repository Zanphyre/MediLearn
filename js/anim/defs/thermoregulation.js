// Une boucle de régulation : la température du corps (capteurs, hypothalamus, effecteurs,
// rétrocontrôle négatif), au chaud, au froid, et pendant une fièvre traitée par paracétamol.
import { draw, set, el, curve, plot, scale, clamp, mix, frac, prog } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 63.7 + 1.3) * 43758.5453);
const DATA = {
  chaud: { D: 12, T: curve([[0, 37], [2, 37], [5, 37.6], [6.5, 37.55], [9, 37.15], [10.5, 37.02], [12, 37]]), S: () => 37 },
  froid: { D: 12, T: curve([[0, 37], [2, 37], [5, 36.4], [6.5, 36.45], [9, 36.85], [10.5, 36.98], [12, 37]]), S: () => 37 },
  fievre: { D: 15, T: curve([[0, 37], [3.5, 37], [6, 38.2], [8, 38.95], [10.5, 39], [11.5, 38.95], [13.5, 37.9], [15, 37.6]]), S: curve([[0, 37], [2.2, 37], [3, 39], [10.5, 39], [11.3, 37.5], [15, 37.5]]) },
};

export default {
  id: 'thermoregulation',
  titre: 'Une boucle de régulation : la température',
  module: 'homeostasie',
  viewBox: '0 0 780 400',
  variants: [{ id: 'chaud', label: 'Il fait chaud' }, { id: 'froid', label: 'Il fait froid' }, { id: 'fievre', label: 'La fièvre et le paracétamol' }],
  duree: (v) => DATA[v].D,
  steps: (v) => ({
    chaud: [
      { t: 0, titre: "L'équilibre", texte: "La température centrale est stable, autour de **37 °C** : c'est la **valeur de consigne**, fixée par un centre du cerveau, l'**hypothalamus**, qui fonctionne comme un thermostat." },
      { t: 2, titre: 'Une perturbation', texte: "Il fait chaud, ou on fait un effort (les muscles produisent de la chaleur) : la température du corps commence à **monter**." },
      { t: 4.5, titre: 'Les capteurs préviennent le centre', texte: "Des **capteurs** (thermorécepteurs de la peau et du sang) informent l'**hypothalamus**. Il compare la température mesurée à la consigne et détecte un **écart**." },
      { t: 6, titre: 'Les effecteurs corrigent', texte: "L'hypothalamus active des **effecteurs** : les glandes sudoripares (**transpiration** : en s'évaporant, la sueur emporte de la chaleur) et les vaisseaux de la peau, qui **se dilatent** (la peau rougit et évacue la chaleur du sang)." },
      { t: 9, titre: 'Retour à la normale : la correction s\'arrête', texte: "La température revient à 37 °C, l'écart disparaît, la transpiration s'arrête. La réponse s'est **opposée** à la variation qui l'a déclenchée : c'est le **rétrocontrôle négatif**, le principe de presque toutes les régulations du corps." },
    ],
    froid: [
      { t: 0, titre: "L'équilibre", texte: "Température centrale stable autour de **37 °C**, la consigne de l'**hypothalamus**." },
      { t: 2, titre: 'Une perturbation', texte: "Il fait froid : le corps perd de la chaleur et sa température commence à **baisser**." },
      { t: 4.5, titre: 'Les capteurs préviennent le centre', texte: "Les **thermorécepteurs** de la peau et du sang signalent la baisse à l'**hypothalamus**, qui détecte un écart avec la consigne." },
      { t: 6, titre: 'Les effecteurs corrigent', texte: "Les vaisseaux de la peau **se resserrent** (la peau pâlit et refroidit, mais le sang chaud reste au centre du corps) et les muscles **frissonnent** : ces petites contractions involontaires produisent de la chaleur. On a aussi envie de se couvrir : le comportement participe à la régulation." },
      { t: 9, titre: 'Retour à la normale', texte: "La température remonte à 37 °C : les frissons s'arrêtent. Encore un **rétrocontrôle négatif**." },
    ],
    fievre: [
      { t: 0, titre: "L'équilibre", texte: "Tout va bien : 37 °C, consigne à 37 °C." },
      { t: 2, titre: "Une infection déplace la consigne", texte: "Lors d'une infection, des messagers de l'immunité (les **cytokines**) font fabriquer par l'hypothalamus une **prostaglandine (PGE2)**, qui **relève la consigne**, ici à **39 °C**. La fièvre n'est pas un thermostat en panne : c'est un thermostat **réglé plus haut**." },
      { t: 4, titre: 'On frissonne… à 37 °C', texte: "Le corps est à 37 °C, mais le centre le juge **trop froid** par rapport à la nouvelle consigne : vaisseaux de la peau resserrés (mains froides, pâleur), **frissons**, sensation de froid. La température monte." },
      { t: 8, titre: 'Le plateau', texte: "La température atteint la nouvelle consigne : les frissons s'arrêtent, le corps **régule** autour de 39 °C. La chaleur aide à lutter contre certains microbes." },
      { t: 10.5, titre: 'Le paracétamol abaisse la consigne', texte: "Le **paracétamol** (comme l'aspirine ou l'ibuprofène) bloque la fabrication des prostaglandines dans le cerveau : la consigne **redescend**. Le corps, à 39 °C, est maintenant **trop chaud** pour elle : il **transpire** et rougit, la température baisse. Ce sont les sueurs de la fin d'un accès de fièvre." },
    ],
  })[v],
  build(svg, { variant }) {
    const D = DATA[variant];
    const sx = scale(0, D.D, 560, 760);
    const sy = scale(35.8, 39.6, 330, 180);
    const R = draw(svg, `
      <defs><marker id="th-arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#64748b"/></marker></defs>
      <!-- Silhouette -->
      <g data-k="body">
        <circle cx="110" cy="70" r="30" data-k="head"/>
        <path data-k="torso" d="M70 110 Q 110 98 150 110 L 160 230 Q 110 240 60 230 Z"/>
        <path data-k="armL" d="M70 116 L 40 220 L 54 224 L 80 140 Z"/><path data-k="armR" d="M150 116 L 180 220 L 166 224 L 140 140 Z"/>
        <path data-k="legL" d="M66 228 L 74 360 L 100 360 L 106 236 Z"/><path data-k="legR" d="M154 228 L 146 360 L 120 360 L 114 236 Z"/>
        <g data-k="vessels" fill="none" stroke-linecap="round"><path d="M86 130 q -8 40 0 80"/><path d="M134 130 q 8 40 0 80"/><path d="M110 120 v 100"/><path d="M88 250 q -4 50 0 96"/><path d="M132 250 q 4 50 0 96"/></g>
      </g>
      <g data-k="sweat"></g>
      <text data-k="sun" x="200" y="40" font-size="30"></text>
      <text data-k="bodyLbl" x="110" y="384" text-anchor="middle" font-size="11.5" font-weight="700" class="ink"></text>
      <!-- Boucle -->
      <g font-size="11" font-weight="600" text-anchor="middle">
        <rect data-k="b1" x="234" y="40" width="140" height="48" rx="10" class="panel" stroke-width="2"/><text x="304" y="60" class="ink">Capteurs</text><text x="304" y="76" class="muted" font-weight="400">peau, sang</text>
        <rect data-k="b2" x="398" y="130" width="140" height="58" rx="10" class="panel" stroke-width="2"/><text x="468" y="150" class="ink">Centre : hypothalamus</text><text data-k="cons" x="468" y="168" fill="#7c3aed">consigne 37 °C</text><text data-k="cmp" x="468" y="182" class="muted" font-weight="400" font-size="10"></text>
        <rect data-k="b3" x="234" y="236" width="140" height="58" rx="10" class="panel" stroke-width="2"/><text x="304" y="256" class="ink">Effecteurs</text><text data-k="eff" x="304" y="274" class="muted" font-weight="400" font-size="10.5"></text><text data-k="eff2" x="304" y="287" class="muted" font-weight="400" font-size="10.5"></text>
        <rect data-k="b4" x="216" y="130" width="120" height="58" rx="10" class="panel" stroke-width="2"/><text x="276" y="152" class="ink">Température</text><text data-k="tv" x="276" y="174" font-size="15" font-weight="800" fill="#dc2626"></text>
      </g>
      <g stroke="#94a3b8" stroke-width="2" fill="none" marker-end="url(#th-arr)">
        <path d="M374 64 Q 460 70 466 126"/><path d="M466 190 Q 460 262 378 264"/><path d="M262 236 L 268 192"/><path d="M262 130 L 280 92"/>
      </g>
      <circle data-k="pulse" r="7" fill="#f59e0b" opacity="0"/>
      <path data-k="loopPath" d="M276 128 L 300 90 Q 460 70 466 128 L 466 190 Q 460 262 374 264 L 304 236 L 276 190 Z" fill="none" stroke="none"/>
      <!-- Thermomètre et courbe -->
      <rect x="566" y="40" width="16" height="104" rx="8" class="panel" stroke="#94a3b8" stroke-width="2"/>
      <circle cx="574" cy="152" r="14" fill="#dc2626"/>
      <rect data-k="merc" x="570" width="8" fill="#dc2626"/>
      <text x="600" y="60" font-size="12" font-weight="700" class="ink">Température centrale</text>
      <text data-k="big" x="600" y="92" font-size="26" font-weight="800" fill="#dc2626"></text>
      ${[36, 37, 38, 39].map((v) => `<line x1="560" x2="760" y1="${sy(v)}" y2="${sy(v)}" class="s-muted" stroke-dasharray="2 4" opacity=".4"/><text x="554" y="${sy(v) + 4}" text-anchor="end" font-size="10" class="muted">${v}</text>`).join('')}
      <path data-k="sG" fill="none" stroke="#7c3aed" stroke-width="2" stroke-dasharray="6 4" opacity=".25"/>
      <path data-k="s" fill="none" stroke="#7c3aed" stroke-width="2.5" stroke-dasharray="6 4"/>
      <path data-k="tG" fill="none" stroke="#dc2626" stroke-width="2" opacity=".15"/>
      <path data-k="tc" fill="none" stroke="#dc2626" stroke-width="3"/>
      <circle data-k="tDot" r="5" fill="#dc2626"/>
      <g font-size="11" font-weight="700"><text x="560" y="356" fill="#dc2626">— température</text><text x="660" y="356" fill="#7c3aed">- - consigne</text></g>
    `);
    set(R.sG, { d: plot(D.S, 0, D.D, sx, sy) }); set(R.tG, { d: plot(D.T, 0, D.D, sx, sy) });
    const drops = []; for (let i = 0; i < 12; i++) drops.push(el('path', { d: 'M0 -6 Q 4 0 0 4 Q -4 0 0 -6 Z', fill: '#38bdf8' }, R.sweat));
    const parts = ['head', 'torso', 'armL', 'armR', 'legL', 'legR'];

    return (t) => {
      const T = D.T(t); const S = D.S(t);
      const err = D.T(Math.max(0, t - 0.6)) - D.S(Math.max(0, t - 0.6));
      const hot = clamp((err - 0.08) * 3.5); const cold = clamp((-err - 0.08) * 3.5);
      // Corps : couleur de la peau, frissons, transpiration
      const skin = hot > 0 ? mix('#f5c9a5', '#f28b82', hot) : mix('#f5c9a5', '#e6dcd6', cold);
      parts.forEach((p) => set(R[p], { fill: skin }));
      set(R.vessels, { stroke: hot > 0 ? '#dc2626' : '#b91c1c', 'stroke-width': 1.5 + 3.5 * hot - 1 * cold, opacity: 0.25 + 0.6 * hot - 0.15 * cold });
      const jit = cold * Math.sin(t * 70) * 2.2;
      set(R.body, { transform: `translate(${jit.toFixed(2)} 0)` });
      drops.forEach((d, i) => { const ph = frac(rnd(i) + t * 0.6); const x = 60 + rnd(i + 5) * 100; set(d, { transform: `translate(${x.toFixed(1)} ${(110 + rnd(i + 9) * 100 + ph * 50).toFixed(1)})`, opacity: hot * (ph < 0.85 ? 1 : 0) }); });
      const env = variant === 'chaud' ? prog(t, 1.8, 2.4) * (1 - prog(t, 10, 11)) : variant === 'froid' ? prog(t, 1.8, 2.4) * (1 - prog(t, 10, 11)) : 0;
      set(R.sun, { text: env > 0.5 ? (variant === 'chaud' ? '☀️' : '❄️') : variant === 'fievre' && t > 2 && t < 10.5 ? '🦠' : variant === 'fievre' && t >= 10.5 ? '💊' : '' });
      set(R.bodyLbl, { text: hot > 0.3 ? 'transpiration, peau rouge' : cold > 0.3 ? 'frissons, peau pâle' : '' });
      // Boucle
      const active = Math.max(hot, cold);
      ['b1', 'b2', 'b3', 'b4'].forEach((k, i) => set(R[k], { stroke: active > 0.1 ? ['#0ea5e9', '#7c3aed', '#ea580c', '#dc2626'][i] : '#cbd5e1' }));
      set(R.cons, { text: `consigne ${S.toFixed(1).replace('.', ',')} °C` });
      set(R.cmp, { text: Math.abs(T - S) < 0.08 ? 'mesure = consigne' : T > S ? 'mesure > consigne : trop chaud' : 'mesure < consigne : trop froid' });
      set(R.eff, { text: hot > 0.1 ? 'transpiration' : cold > 0.1 ? 'frissons' : 'au repos' });
      set(R.eff2, { text: hot > 0.1 ? 'vaisseaux de la peau dilatés' : cold > 0.1 ? 'vaisseaux de la peau serrés' : '' });
      set(R.tv, { text: `${T.toFixed(1).replace('.', ',')} °C` });
      if (!R.loopPath._len) R.loopPath._len = R.loopPath.getTotalLength();
      const pt = R.loopPath.getPointAtLength(frac(t * 0.35) * R.loopPath._len);
      set(R.pulse, { cx: pt.x, cy: pt.y, opacity: active > 0.15 ? 0.9 : 0 });
      // Thermomètre et courbe
      const h = clamp((T - 35.5) / 4.5) * 96;
      set(R.merc, { y: 140 - h, height: h + 4 });
      set(R.big, { text: `${T.toFixed(1).replace('.', ',')} °C` });
      set(R.s, { d: plot(D.S, 0, t, sx, sy) }); set(R.tc, { d: plot(D.T, 0, t, sx, sy) });
      set(R.tDot, { cx: sx(t), cy: sy(T) });
    };
  },
  quiz: [
    {
      q: "Dans une boucle de **rétrocontrôle négatif**, la réponse de l'effecteur :",
      options: ['S\'oppose à la variation qui l\'a déclenchée', 'Amplifie la variation', 'Ne dépend pas de la mesure des capteurs', 'Continue même une fois le paramètre revenu à la normale'],
      answer: [0],
      explication: "Négatif = la réponse va dans le sens contraire de la perturbation (il fait chaud → on évacue de la chaleur), puis s'arrête quand l'écart disparaît. Les rétrocontrôles positifs (accouchement, coagulation) amplifient au contraire la variation.",
    },
    {
      q: "Pourquoi frissonne-t-on au **début d'une fièvre** ?",
      options: ['La consigne de l\'hypothalamus a été relevée : le corps à 37 °C est jugé trop froid', 'Parce que la température du corps baisse', 'Parce que le paracétamol fait frissonner', 'À cause du froid extérieur uniquement'],
      answer: [0],
      explication: "Lors d'une infection, la PGE2 relève la consigne. Le corps produit et conserve de la chaleur (frissons, vasoconstriction) pour l'atteindre. Les antipyrétiques (paracétamol, AINS) bloquent la PGE2 et abaissent la consigne.",
    },
  ],
};
