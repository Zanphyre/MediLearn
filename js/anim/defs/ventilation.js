// La mécanique ventilatoire : diaphragme, côtes, pression alvéolaire et volume.
import { draw, set, el, ep, plot, scale, frac, clamp, along } from '../engine.js';

const V = {
  calme: (t) => (t < 5.5 ? 0.5 * ep(t, 1.5, 4.5) : 0.5 * (1 - ep(t, 5.5, 9.5))),
  profonde: (t) => (t < 6 ? 3 * ep(t, 1.5, 5) : t < 11 ? 3 - 4.5 * ep(t, 6, 8.5) : -1.5 + 1.5 * ep(t, 11, 13.5)),
};
const flow = (f, t) => (f(t + 0.02) - f(t - 0.02)) / 0.04;

export default {
  id: 'ventilation',
  titre: 'La mécanique de la respiration',
  module: 'respiratoire',
  viewBox: '0 0 780 400',
  variants: [{ id: 'calme', label: 'Respiration calme' }, { id: 'profonde', label: 'Respiration forcée (spirométrie)' }],
  duree: (v) => (v === 'calme' ? 10 : 14),
  steps: (v) => (v === 'calme' ? [
    { t: 0, titre: 'Au repos, entre deux respirations', texte: "Les muscles sont relâchés. La pression dans les alvéoles est égale à celle de l'air extérieur : l'air ne bouge pas. Les poumons n'ont pas de muscle : ils sont « collés » à la paroi du thorax par la **plèvre** et suivent tous ses mouvements." },
    { t: 1.5, titre: 'Inspiration : un effort musculaire', texte: "Le **diaphragme** se contracte et **s'abaisse**, les muscles **intercostaux** soulèvent les côtes. Le thorax s'agrandit, et les poumons avec lui. La même quantité d'air occupe un volume plus grand : la pression dans les alvéoles devient légèrement **négative** (environ −1 cmH₂O) et l'air **entre**, aspiré vers la pression la plus basse." },
    { t: 4.5, titre: "Fin de l'inspiration", texte: "Environ **0,5 L** d'air est entré : c'est le **volume courant**. La pression dans les alvéoles est revenue à zéro, il n'y a plus de différence avec l'extérieur : le flux d'air s'arrête." },
    { t: 5.5, titre: 'Expiration : passive au repos', texte: "Les muscles se relâchent. Les poumons, **élastiques**, reviennent sur eux-mêmes comme un ballon qui se dégonfle, et le diaphragme remonte. Le volume diminue, la pression devient **positive** et l'air **sort**. Au repos, expirer ne demande aucun effort." },
  ] : [
    { t: 0, titre: 'Au repos', texte: "On part de la fin d'une expiration calme. Pour une **spirométrie** (EFR), on va demander une inspiration la plus profonde possible, puis une expiration la plus forte et la plus complète possible." },
    { t: 1.5, titre: 'Inspiration forcée', texte: "Le diaphragme descend au maximum et des **muscles accessoires** (au cou : scalènes, sterno-cléido-mastoïdiens) aident à soulever le thorax. On peut faire entrer environ **3 L** de plus qu'au repos. La dépression dans les alvéoles est plus forte." },
    { t: 5, titre: 'Poumons pleins', texte: "C'est la **capacité pulmonaire totale** (environ 6 L chez l'adulte). Le flux s'arrête quand la pression des alvéoles revient à zéro." },
    { t: 6, titre: 'Expiration forcée : là, elle est active', texte: "Les **abdominaux** se contractent et repoussent le diaphragme vers le haut, les intercostaux internes abaissent les côtes. La pression dans les alvéoles monte fortement et l'air sort très vite. Le volume expiré pendant la 1re seconde est le **VEMS** : il s'effondre quand les bronches sont rétrécies (asthme, BPCO)." },
    { t: 9.5, titre: 'Le volume résiduel', texte: "Même en forçant, les poumons ne se vident jamais complètement : il reste environ 1,2 L d'air (le **volume résiduel**). Ce qu'on a expiré, de l'inspiration maximale à l'expiration maximale, est la **capacité vitale** : 4 à 5 L chez l'adulte." },
  ]),
  build(svg, { variant }) {
    const f = V[variant];
    const calm = variant === 'calme';
    const D = calm ? 10 : 14;
    const vMin = calm ? -0.15 : -1.8; const vMax = calm ? 0.65 : 3.4;
    const sx = scale(0, D, 440, 760);
    const sy = scale(vMin, vMax, 380, 250);
    const pMax = calm ? 1.5 : 12;
    const R = draw(svg, `
      <!-- Thorax -->
      <path d="M100 70 Q 210 20 320 70 Q 372 200 360 330 L 60 330 Q 48 200 100 70 Z" class="soft" fill-opacity=".0" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 5"/>
      <g data-k="ribsL" fill="none" stroke="#cbd5e1" stroke-width="7" stroke-linecap="round"></g>
      <g data-k="ribsR" fill="none" stroke="#cbd5e1" stroke-width="7" stroke-linecap="round"></g>
      <rect x="200" y="80" width="20" height="170" rx="6" fill="#e2e8f0" stroke="#94a3b8"/>
      <path data-k="lungL" fill="#fda4af" stroke="#e11d48" stroke-width="2.5"/>
      <path data-k="lungR" fill="#fda4af" stroke="#e11d48" stroke-width="2.5"/>
      <path data-k="trachea" d="M210 6 V 104" stroke="#e2e8f0" stroke-width="18" stroke-linecap="round" fill="none"/>
      <path d="M210 6 V 104" stroke="#94a3b8" stroke-width="18" stroke-linecap="round" fill="none" opacity=".35"/>
      <path d="M210 100 Q 190 112 170 132 M210 100 Q 230 112 250 132" stroke="#94a3b8" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path data-k="air" d="M210 -6 V 104" fill="none" stroke="none"/>
      <g data-k="airDots"></g>
      <path data-k="diaph" fill="none" stroke="#b45309" stroke-width="9" stroke-linecap="round"/>
      <text data-k="diaLbl" x="380" y="300" font-size="12" font-weight="700" fill="#b45309">Diaphragme</text>
      <g data-k="abdo" opacity="0"><g stroke="#7c3aed" stroke-width="4"><path d="M120 374 V 350" marker-end="url(#vt-arr)"/><path d="M210 380 V 354" marker-end="url(#vt-arr)"/><path d="M300 374 V 350" marker-end="url(#vt-arr)"/></g><text x="210" y="396" text-anchor="middle" font-size="11" font-weight="700" fill="#7c3aed">les abdominaux poussent</text></g>
      <defs><marker id="vt-arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#7c3aed"/></marker>
        <marker id="vt-arrA" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#0284c7"/></marker>
        <marker id="vt-arrB" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#dc2626"/></marker></defs>
      <g data-k="airIn"><path d="M246 20 V 70" stroke="#0284c7" stroke-width="5" marker-end="url(#vt-arrA)"/><text x="256" y="44" font-size="12" font-weight="700" fill="#0284c7">l'air entre</text></g>
      <g data-k="airOut"><path d="M246 70 V 20" stroke="#dc2626" stroke-width="5" marker-end="url(#vt-arrB)"/><text x="256" y="44" font-size="12" font-weight="700" fill="#dc2626">l'air sort</text></g>
      <!-- Jauge de pression -->
      <text x="440" y="30" font-size="12" font-weight="700" class="ink">Pression dans les alvéoles</text>
      <text x="440" y="46" font-size="11" class="muted">par rapport à l'air extérieur (cmH₂O)</text>
      <rect x="440" y="62" width="320" height="22" rx="11" class="soft" stroke="#cbd5e1"/>
      <rect data-k="pBar" y="64" height="18" rx="9"/>
      <line x1="600" y1="56" x2="600" y2="90" class="s-ink" stroke-width="2"/>
      <text x="446" y="104" font-size="11" fill="#0284c7">− : l'air entre</text><text x="754" y="104" font-size="11" fill="#dc2626" text-anchor="end">+ : l'air sort</text>
      <text data-k="pTxt" x="600" y="122" text-anchor="middle" font-size="14" font-weight="700" class="ink"></text>
      <!-- Spirogramme -->
      <text x="440" y="230" font-size="12" font-weight="700" class="ink">Volume d'air mobilisé (L)</text>
      <line x1="440" x2="760" y1="${sy(0)}" y2="${sy(0)}" class="s-muted" stroke-dasharray="3 4"/>
      <text x="436" y="${sy(0) + 4}" font-size="10" text-anchor="end" class="muted">0</text>
      <text x="436" y="${sy(calm ? 0.5 : 3) + 4}" font-size="10" text-anchor="end" class="muted">${calm ? '+0,5' : '+3'}</text>
      <line x1="440" x2="760" y1="${sy(calm ? 0.5 : 3)}" y2="${sy(calm ? 0.5 : 3)}" class="s-muted" stroke-dasharray="1 5"/>
      ${calm ? '' : `<text x="436" y="${sy(-1.5) + 4}" font-size="10" text-anchor="end" class="muted">−1,5</text><line x1="440" x2="760" y1="${sy(-1.5)}" y2="${sy(-1.5)}" class="s-muted" stroke-dasharray="1 5"/>`}
      <path data-k="spiroG" fill="none" stroke="#0d9488" stroke-width="2" opacity=".18"/>
      <path data-k="spiro" fill="none" stroke="#0d9488" stroke-width="3"/>
      <circle data-k="spDot" r="5" fill="#0d9488"/>
      <text data-k="vTxt" x="600" y="160" text-anchor="middle" font-size="13" font-weight="600" fill="#0d9488"></text>
      <g data-k="vcBrace" opacity="0"><line x1="752" x2="752" y1="${sy(3)}" y2="${sy(-1.5)}" stroke="#7c3aed" stroke-width="2"/><text x="746" y="${(sy(3) + sy(-1.5)) / 2}" text-anchor="end" font-size="11" font-weight="700" fill="#7c3aed">capacité vitale ≈ 4,5 L</text></g>
    `);
    const ribsL = []; const ribsR = [];
    for (let i = 0; i < 6; i++) {
      const y = 92 + i * 36;
      ribsL.push({ e: el('path', { d: `M205 ${y} Q 120 ${y - 6} ${86 - i * 2} ${y + 34}` }, R.ribsL), y });
      ribsR.push({ e: el('path', { d: `M215 ${y} Q 300 ${y - 6} ${334 + i * 2} ${y + 34}` }, R.ribsR), y });
    }
    const dots = []; for (let i = 0; i < 9; i++) dots.push(el('circle', { r: 4, fill: '#38bdf8' }, R.airDots));
    set(R.spiroG, { d: plot(f, 0, D, sx, sy) });

    return (t) => {
      const v = f(t); const q = flow(f, t);
      const P = clamp(-3 * q, -pMax, pMax);
      // Diaphragme : il descend (et s'aplatit) quand le volume augmente
      const desc = v * (calm ? 60 : 17);
      const base = 300 + desc * 0.35; const dome = 215 + desc;
      const domeY = (x) => { const u = (x - 66) / 288; return (1 - u) * (1 - u) * base + 2 * u * (1 - u) * dome + u * u * base; };
      set(R.diaph, { d: `M66 ${base} Q 210 ${2 * dome - base} 354 ${base}` });
      set(R.diaLbl, { y: base + 4 });
      const exp = v * (calm ? 14 : 4.5); // expansion latérale
      const lung = (side) => {
        const s = side === 'L' ? -1 : 1;
        const ox = 210 + s * (122 + exp); const mx = 210 + s * 20; const apex = 210 + s * 58;
        let d = `M${apex} 92 Q ${ox} ${110} ${ox} ${domeY(ox) - 6}`;
        for (let k = 0; k <= 12; k++) { const x = ox + ((mx - ox) * k) / 12; d += ` L${x.toFixed(1)} ${(domeY(x) - 6).toFixed(1)}`; }
        return `${d} L${mx} 132 Q ${210 + s * 26} 96 ${apex} 92 Z`;
      };
      set(R.lungL, { d: lung('L') }); set(R.lungR, { d: lung('R') });
      const lift = v * (calm ? 8 : 2.4);
      ribsL.forEach((r) => set(r.e, { transform: `rotate(${lift} 205 ${r.y})` }));
      ribsR.forEach((r) => set(r.e, { transform: `rotate(${-lift} 215 ${r.y})` }));
      set(R.abdo, { opacity: !calm && t > 6 && t < 9 ? 1 : 0 });
      // Air dans la trachée : il avance avec le volume inspiré
      const intensity = clamp(Math.abs(q) / (calm ? 0.25 : 1.2));
      dots.forEach((d, i) => { const a = along(R.air, frac(i / dots.length + v * (calm ? 1.6 : 0.4))); set(d, { cx: a.x + ((i % 3) - 1) * 4, cy: a.y, opacity: intensity }); });
      set(R.airIn, { opacity: q > 0 ? intensity : 0 });
      set(R.airOut, { opacity: q < 0 ? intensity : 0 });
      // Jauge
      const w = (Math.abs(P) / pMax) * 158;
      set(R.pBar, { x: P < 0 ? 600 - w : 600, width: w, fill: P < 0 ? '#0284c7' : '#dc2626' });
      set(R.pTxt, { text: `${P > 0.05 ? '+' : P < -0.05 ? '−' : ''}${Math.abs(P).toFixed(1).replace('.', ',')} cmH₂O` });
      // Spirogramme
      set(R.spiro, { d: plot(f, 0, t, sx, sy) });
      set(R.spDot, { cx: sx(t), cy: sy(v) });
      set(R.vTxt, { text: `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2).replace('.', ',')} L par rapport au repos` });
      set(R.vcBrace, { opacity: !calm && t > 9.5 ? 1 : 0 });
    };
  },
  quiz: [
    {
      q: "Pourquoi l'air **entre**-t-il dans les poumons à l'inspiration ?",
      options: ['Le thorax s\'agrandit, la pression dans les alvéoles devient inférieure à celle de l\'air extérieur', 'Les poumons se contractent activement pour aspirer l\'air', 'Le diaphragme remonte et pousse l\'air vers le bas', 'La trachée se contracte'],
      answer: [0],
      explication: "Les poumons n'ont pas de muscle. C'est le diaphragme (qui s'abaisse) et les intercostaux qui agrandissent le thorax ; les poumons suivent grâce à la plèvre, la pression alvéolaire devient négative et l'air entre.",
    },
    {
      q: "Au repos, l'**expiration** est :",
      options: ['Passive, grâce à l\'élasticité des poumons', 'Active, grâce aux abdominaux', 'Impossible sans le diaphragme', 'Due à la contraction des bronches'],
      answer: [0],
      explication: "Au repos, il suffit de relâcher les muscles : les poumons élastiques reviennent sur eux-mêmes. L'expiration ne devient active (abdominaux, intercostaux internes) qu'à l'effort ou quand on souffle fort, comme lors d'une spirométrie.",
    },
  ],
};
