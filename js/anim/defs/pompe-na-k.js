// La pompe Na⁺/K⁺-ATPase : un cycle complet (3 Na⁺ sortent, 2 K⁺ entrent, 1 ATP consommé).
import { draw, set, el, ep, prog, lerp, frac } from '../engine.js';

const rnd = (i) => frac(Math.sin(i * 29.3 + 5.1) * 43758.5453);
const PX = 300;

export default {
  id: 'pompe-na-k',
  titre: 'La pompe sodium-potassium',
  module: 'cellule',
  viewBox: '0 0 780 400',
  duree: 13,
  steps: [
    { t: 0, titre: 'La pompe, ouverte vers l\'intérieur', texte: "La **pompe Na⁺/K⁺-ATPase** est une protéine enchâssée dans la membrane. Ouverte vers l'intérieur de la cellule, elle capte **3 ions sodium (Na⁺)**." },
    { t: 2.5, titre: "L'ATP fournit l'énergie", texte: "Une molécule d'**ATP**, la « monnaie énergétique » de la cellule, se fixe et se coupe en **ADP**. Le phosphate (P) reste accroché à la pompe. C'est un **transport actif** : il consomme de l'énergie, car il fait passer les ions **contre leur gradient** (là où ils sont déjà très concentrés)." },
    { t: 4.5, titre: 'Elle bascule et libère 3 Na⁺ dehors', texte: "La pompe change de forme et s'ouvre vers l'extérieur : les 3 Na⁺ sont relâchés **à l'extérieur**, où le sodium est pourtant déjà très concentré." },
    { t: 6.5, titre: 'Elle capte 2 K⁺', texte: "Dans cette position, elle capte **2 ions potassium (K⁺)** venus de l'extérieur." },
    { t: 8.5, titre: 'Retour et libération des 2 K⁺ dedans', texte: "Le phosphate se détache, la pompe reprend sa forme de départ et relâche les 2 K⁺ **à l'intérieur**. Bilan d'un cycle : 3 Na⁺ sortis, 2 K⁺ entrés, 1 ATP consommé." },
    { t: 11, titre: 'Pourquoi c\'est vital', texte: "Chaque pompe fait environ 100 cycles par seconde, et ce travail consomme environ **un quart de l'énergie** du corps au repos. Il maintient le **sodium dehors** et le **potassium dedans**, base de l'activité électrique des nerfs et du cœur. La **digoxine**, un médicament du cœur, agit en freinant cette pompe." },
  ],
  build(svg) {
    let heads = '';
    for (let x = 14; x < 560; x += 12) if (Math.abs(x - PX) > 64) heads += `<circle cx="${x}" cy="172" r="5" fill="#fde68a" stroke="#d97706" stroke-width=".8"/><circle cx="${x}" cy="228" r="5" fill="#fde68a" stroke="#d97706" stroke-width=".8"/>`;
    const R = draw(svg, `
      <rect x="0" y="0" width="560" height="166" fill="#fff7ed" opacity=".8"/>
      <rect x="0" y="234" width="560" height="166" fill="#f5f3ff" opacity=".8"/>
      <rect x="0" y="176" width="560" height="48" fill="#fef3c7"/>
      ${heads}
      <text x="12" y="22" font-size="12.5" font-weight="700" fill="#9a3412">Extérieur de la cellule</text>
      <text x="12" y="390" font-size="12.5" font-weight="700" fill="#5b21b6">Intérieur de la cellule</text>
      <g data-k="bg"></g>
      <path data-k="halfL" fill="#14b8a6" stroke="#0f766e" stroke-width="2"/>
      <path data-k="halfR" fill="#14b8a6" stroke="#0f766e" stroke-width="2"/>
      <g data-k="phos" opacity="0"><circle r="10" fill="#f97316" stroke="#9a3412"/><text y="4" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">P</text></g>
      <g data-k="atp" opacity="0"><rect x="-26" y="-12" width="52" height="24" rx="12" fill="#f97316"/><text data-k="atpTxt" y="5" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff">ATP</text></g>
      <g data-k="ions"></g>
      <text x="${PX}" y="146" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f766e" data-k="pumpLbl">pompe Na⁺/K⁺</text>
      <!-- Panneau concentrations -->
      <text x="590" y="40" font-size="12" font-weight="700" class="ink">Concentrations (mmol/L)</text>
      <g font-size="11.5" font-weight="600">
        <text x="590" y="72" fill="#b45309">Na⁺ dehors</text><rect x="590" y="78" width="${145 * 1.0}" height="12" rx="6" fill="#facc15"/><text x="${594 + 145 * 1.0}" y="89" class="ink">145</text>
        <text x="590" y="112" fill="#b45309">Na⁺ dedans</text><rect x="590" y="118" width="${12 * 1.0}" height="12" rx="6" fill="#facc15"/><text x="${598 + 12 * 1.0}" y="129" class="ink">12</text>
        <text x="590" y="262" fill="#6d28d9">K⁺ dedans</text><rect x="590" y="268" width="${140 * 1.0}" height="12" rx="6" fill="#a78bfa"/><text x="${594 + 140 * 1.0}" y="279" class="ink">140</text>
        <text x="590" y="302" fill="#6d28d9">K⁺ dehors</text><rect x="590" y="308" width="${4 * 1.0}" height="12" rx="6" fill="#a78bfa"/><text x="${600 + 4 * 1.0}" y="319" class="ink">4</text>
      </g>
      <text data-k="tally" x="590" y="190" font-size="12" font-weight="700" fill="#0f766e"></text>
      <text data-k="tally2" x="590" y="208" font-size="11" class="muted"></text>
      <g font-size="11" font-weight="700"><circle cx="420" cy="18" r="6" fill="#facc15" stroke="#a16207"/><text x="430" y="22" fill="#a16207">Na⁺</text><circle cx="476" cy="18" r="6" fill="#a78bfa" stroke="#5b21b6"/><text x="486" y="22" fill="#5b21b6">K⁺</text></g>
    `);
    // Ions de fond (gradients)
    const bgIons = [];
    for (let i = 0; i < 22; i++) bgIons.push({ e: el('circle', { r: 6, fill: '#facc15', stroke: '#a16207' }, R.bg), x: 20 + rnd(i) * 520, y: 34 + rnd(i + 30) * 120 });
    for (let i = 0; i < 3; i++) bgIons.push({ e: el('circle', { r: 6, fill: '#facc15', stroke: '#a16207' }, R.bg), x: 20 + rnd(i + 60) * 520, y: 260 + rnd(i + 70) * 110 });
    for (let i = 0; i < 22; i++) bgIons.push({ e: el('circle', { r: 6, fill: '#a78bfa', stroke: '#5b21b6' }, R.bg), x: 20 + rnd(i + 100) * 520, y: 256 + rnd(i + 130) * 110 });
    for (let i = 0; i < 2; i++) bgIons.push({ e: el('circle', { r: 6, fill: '#a78bfa', stroke: '#5b21b6' }, R.bg), x: 20 + rnd(i + 160) * 520, y: 40 + rnd(i + 170) * 110 });
    bgIons.forEach((b) => { if (Math.abs(b.x - PX) < 80) b.x += b.x < PX ? -80 : 80; });
    // Ions transportés : 3 Na⁺ (dedans → pompe → dehors), 2 K⁺ (dehors → pompe → dedans)
    const na = [0, 1, 2].map((i) => ({ e: el('circle', { r: 7, fill: '#facc15', stroke: '#a16207', 'stroke-width': 1.5 }, R.ions), from: [PX - 110 + i * 70, 330 - (i % 2) * 30], site: [PX - 10 + (i === 1 ? 20 : 0), 186 + i * 14], to: [PX - 90 + i * 80, 60 + (i % 2) * 30] }));
    const k = [0, 1].map((i) => ({ e: el('circle', { r: 7, fill: '#a78bfa', stroke: '#5b21b6', 'stroke-width': 1.5 }, R.ions), from: [PX - 70 + i * 140, 70 + i * 26], site: [PX + (i ? 8 : -8), 196 + i * 16], to: [PX - 80 + i * 150, 320 + i * 20] }));
    const at = (o, p1, p2, q) => set(o.e, { cx: lerp(p1[0], p2[0], q), cy: lerp(p1[1], p2[1], q) });

    return (t) => {
      // Conformation : 0 = ouverte vers l'intérieur, 1 = vers l'extérieur
      const c = ep(t, 4.5, 5.6) * (1 - ep(t, 9, 10.2));
      const gTop = lerp(2, 26, c); const gBot = lerp(26, 2, c);
      const half = (s) => `M${PX + s * gTop} 150 L${PX + s * 62} 152 Q ${PX + s * 72} 200 ${PX + s * 62} 248 L${PX + s * gBot} 250 Q ${PX + s * (gTop + gBot) / 2 + s * 4} 200 ${PX + s * gTop} 150 Z`;
      set(R.halfL, { d: half(-1) }); set(R.halfR, { d: half(1) });
      // Na⁺
      na.forEach((o, i) => {
        if (t < 4.8) at(o, o.from, o.site, ep(t, 0.4 + i * 0.5, 1.6 + i * 0.5));
        else at(o, o.site, o.to, ep(t, 5.4 + i * 0.25, 6.4 + i * 0.25));
      });
      // K⁺
      k.forEach((o, i) => {
        if (t < 9.2) at(o, o.from, o.site, ep(t, 6.7 + i * 0.5, 7.9 + i * 0.5));
        else at(o, o.site, o.to, ep(t, 9.8 + i * 0.3, 10.8 + i * 0.3));
      });
      // ATP → ADP + P
      const atpIn = ep(t, 2.6, 3.4); const split = prog(t, 3.6, 3.9); const adpOut = ep(t, 3.9, 4.8);
      set(R.atp, { opacity: t > 2.5 && t < 4.8 ? 1 - prog(t, 4.4, 4.8) : 0, transform: `translate(${PX + 40 + adpOut * 90} ${lerp(330, 262, atpIn) + adpOut * 60})` });
      set(R.atpTxt, { text: split > 0.5 ? 'ADP' : 'ATP' });
      const pOn = t > 3.7 && t < 10.4;
      set(R.phos, { opacity: pOn ? 1 - prog(t, 10, 10.4) : 0, transform: `translate(${PX + 54 + prog(t, 8.6, 10.2) * 40} ${252 + prog(t, 8.6, 10.2) * 60})` });
      set(R.pumpLbl, { text: c > 0.5 ? 'ouverte vers l\'extérieur' : t > 0.2 ? 'ouverte vers l\'intérieur' : 'pompe Na⁺/K⁺' });
      set(R.tally, { text: t > 10.8 ? 'Un cycle : 3 Na⁺ dehors, 2 K⁺ dedans' : t > 6.5 ? '3 Na⁺ sortis' : '' });
      set(R.tally2, { text: t > 10.8 ? '1 ATP consommé · 100 cycles par seconde' : '' });
      bgIons.forEach((b, i) => set(b.e, { cx: b.x + Math.sin(t * 1.8 + i) * 2.5, cy: b.y + Math.cos(t * 1.5 + i) * 2.5 }));
    };
  },
  quiz: [
    {
      q: 'À chaque cycle, la pompe Na⁺/K⁺ :',
      options: ['Fait sortir 3 Na⁺ et entrer 2 K⁺', 'Fait entrer 3 Na⁺ et sortir 2 K⁺', 'Consomme une molécule d\'ATP', 'Fonctionne sans énergie, par diffusion'],
      answer: [0, 2],
      explication: "C'est un **transport actif** : elle déplace les ions contre leur gradient et consomme de l'ATP. Résultat : beaucoup de sodium dehors, beaucoup de potassium dedans.",
    },
    {
      q: 'Pourquoi cette pompe est-elle indispensable aux neurones ?',
      options: ['Elle maintient les différences de concentration à la base du potentiel de repos et du potentiel d\'action', 'Elle fabrique les neurotransmetteurs', 'Elle produit l\'ATP', 'Elle forme la myéline'],
      answer: [0],
      explication: "Sans gradient de Na⁺ et de K⁺, pas de potentiel de repos ni de potentiel d'action : la pompe « recharge la batterie » en permanence.",
    },
  ],
};
