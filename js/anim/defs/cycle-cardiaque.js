// Le cycle cardiaque (cœur gauche) : valves, pressions, volume et ECG synchronisés
// (diagramme de Wiggers simplifié). Valeurs d'un adulte au repos, 75 battements/min.
import { draw, set, curve, plot, scale, bump, clamp, gauss, along, frac, lerp } from '../engine.js';

// Temps de l'animation (s) -> temps du cycle (ms). Les phases brèves sont ralenties.
const MAP = [[0, 0], [2.5, 100], [6, 210], [10, 485], [13, 555], [16.5, 800]];
const toMs = (t) => {
  for (let i = 0; i < MAP.length - 1; i++) {
    const [a, ma] = MAP[i]; const [b, mb] = MAP[i + 1];
    if (t <= b) return ma + ((t - a) / (b - a)) * (mb - ma);
  }
  return 800;
};
const EV = { mClose: 160, aoOpen: 210, aoClose: 485, mOpen: 555 };

const pLV = curve([[0, 4], [50, 6], [100, 9], [130, 8], [160, 11], [185, 42], [210, 80], [265, 112], [320, 120], [400, 112], [450, 104], [485, 96], [520, 40], [555, 7], [600, 3], [700, 4], [800, 4]]);
const pAo = curve([[0, 84], [100, 81], [210, 80], [265, 108], [320, 118], [400, 112], [470, 100], [485, 97], [495, 93], [510, 99], [560, 96], [800, 84]]);
const pLA = curve([[0, 6], [50, 11], [100, 8], [150, 6], [170, 8], [210, 4], [300, 7], [480, 12], [540, 13], [570, 9], [620, 6], [700, 5], [800, 6]]);
const vol = curve([[0, 112], [100, 128], [160, 130], [210, 130], [300, 96], [400, 68], [485, 58], [555, 58], [620, 92], [680, 106], [800, 112]]);
const ecg = (ms) => 0.15 * gauss(ms, 55, 16) - 0.1 * gauss(ms, 124, 4) + 1 * gauss(ms, 136, 5) - 0.25 * gauss(ms, 148, 5) + 0.3 * gauss(ms, 400, 32);

export default {
  id: 'cycle-cardiaque',
  titre: 'Le cycle cardiaque : valves, pressions, volume',
  module: 'cardio',
  viewBox: '0 0 780 440',
  duree: 16.5,
  steps: [
    { t: 0, titre: 'Systole auriculaire', texte: "L'**onde P** de l'ECG déclenche la contraction de l'**oreillette** : elle chasse ses derniers millilitres de sang dans le ventricule, à travers la **valve mitrale** ouverte. Le ventricule atteint son volume maximal (environ 130 mL, le *volume télédiastolique*). L'essentiel du remplissage s'était pourtant fait avant, passivement." },
    { t: 2.5, titre: 'Contraction isovolumique', texte: "Après le **QRS**, le ventricule se contracte. Sa pression dépasse celle de l'oreillette : la valve mitrale **se ferme**. C'est le **1er bruit du cœur (B1)**, « toum ». La valve aortique est encore fermée : les deux valves sont closes, le volume ne bouge pas, mais la pression grimpe très vite." },
    { t: 6, titre: 'Éjection', texte: "Dès que la pression du ventricule dépasse celle de l'aorte (environ 80 mmHg), la valve aortique **s'ouvre** et le sang est éjecté. La pression culmine vers **120 mmHg** : c'est la pression artérielle **systolique**. Environ 70 mL sortent à chaque battement (le **volume d'éjection systolique**). L'**onde T** marque la repolarisation des ventricules." },
    { t: 10, titre: 'Relaxation isovolumique', texte: "Le ventricule se relâche et sa pression passe sous celle de l'aorte : la valve aortique **se ferme**. C'est le **2e bruit (B2)**, « ta », qui laisse une petite encoche sur la courbe de l'aorte. Les deux valves sont de nouveau fermées et la pression du ventricule s'effondre, à volume constant." },
    { t: 13, titre: 'Remplissage', texte: "Quand la pression du ventricule tombe sous celle de l'oreillette, la valve mitrale **s'ouvre** : le sang accumulé dans l'oreillette se déverse dans le ventricule. Pendant ce temps, l'aorte, élastique, restitue l'énergie emmagasinée et maintient la pression vers **80 mmHg** (la **diastolique**). Le cœur droit fait exactement la même chose au même moment, avec des pressions bien plus basses (environ 25 mmHg dans l'artère pulmonaire)." },
  ],
  build(svg) {
    const sx = scale(0, 800, 340, 760);
    const sp = scale(0, 130, 222, 34);
    const sv = scale(40, 140, 322, 256);
    const se = (v) => 398 - v * 38;
    const R = draw(svg, `
      <defs>
        <clipPath id="cc-clip"><rect x="330" y="20" width="440" height="410"/></clipPath>
      </defs>
      <!-- Bandes systole / diastole -->
      <rect x="${sx(EV.mClose)}" y="26" width="${sx(EV.aoClose) - sx(EV.mClose)}" height="400" fill="#2563eb" opacity=".07"/>
      <text x="${(sx(EV.mClose) + sx(EV.aoClose)) / 2}" y="20" text-anchor="middle" font-size="12" font-weight="700" fill="#2563eb">SYSTOLE ventriculaire</text>
      <text x="${(sx(0) + sx(EV.mClose)) / 2}" y="20" text-anchor="middle" font-size="11" class="muted">diastole</text>
      <text x="${(sx(EV.aoClose) + sx(800)) / 2}" y="20" text-anchor="middle" font-size="11" class="muted">diastole</text>
      <!-- Axes -->
      <g class="s-muted" stroke-width="1" opacity=".55">
        <line x1="340" y1="30" x2="340" y2="224"/><line x1="340" y1="224" x2="762" y2="224"/>
        <line x1="340" y1="252" x2="340" y2="324"/><line x1="340" y1="324" x2="762" y2="324"/>
        <line x1="340" y1="398" x2="762" y2="398" stroke-dasharray="2 4"/>
      </g>
      <g font-size="10" class="muted">
        <text x="334" y="${sp(120) + 4}" text-anchor="end" class="muted">120</text>
        <text x="334" y="${sp(80) + 4}" text-anchor="end" class="muted">80</text>
        <text x="334" y="${sp(0) + 4}" text-anchor="end" class="muted">0</text>
        <text x="334" y="${sv(130) + 4}" text-anchor="end" class="muted">130</text>
        <text x="334" y="${sv(58) + 4}" text-anchor="end" class="muted">58</text>
      </g>
      <line x1="340" x2="762" y1="${sp(120)}" y2="${sp(120)}" class="s-muted" stroke-dasharray="2 4" opacity=".4"/>
      <line x1="340" x2="762" y1="${sp(80)}" y2="${sp(80)}" class="s-muted" stroke-dasharray="2 4" opacity=".4"/>
      <text x="346" y="44" font-size="11" font-weight="600" class="ink">Pressions (mmHg)</text>
      <text x="346" y="250" font-size="11" font-weight="600" class="ink">Volume du ventricule gauche (mL)</text>
      <text x="346" y="344" font-size="11" font-weight="600" class="ink">ECG</text>
      <g font-size="11" font-weight="600">
        <text x="520" y="44" fill="#dc2626">— Aorte</text>
        <text x="578" y="44" fill="#2563eb">— Ventricule G</text>
        <text x="672" y="44" fill="#16a34a">— Oreillette G</text>
      </g>
      <g clip-path="url(#cc-clip)">
        <path data-k="gAo" fill="none" stroke="#dc2626" stroke-width="2" opacity=".18"/>
        <path data-k="gLV" fill="none" stroke="#2563eb" stroke-width="2" opacity=".18"/>
        <path data-k="gLA" fill="none" stroke="#16a34a" stroke-width="2" opacity=".18"/>
        <path data-k="gV" fill="none" stroke="#0d9488" stroke-width="2" opacity=".18"/>
        <path data-k="gE" fill="none" class="s-ink" stroke-width="1.5" opacity=".18"/>
        <path data-k="Ao" fill="none" stroke="#dc2626" stroke-width="3"/>
        <path data-k="LV" fill="none" stroke="#2563eb" stroke-width="3"/>
        <path data-k="LA" fill="none" stroke="#16a34a" stroke-width="3"/>
        <path data-k="V" fill="none" stroke="#0d9488" stroke-width="3"/>
        <path data-k="E" fill="none" class="s-ink" stroke-width="2"/>
      </g>
      <!-- Événements valvulaires -->
      <g font-size="10" font-weight="600">
        <g data-k="ev1"><line x1="${sx(EV.mClose)}" x2="${sx(EV.mClose)}" y1="52" y2="400" stroke="#16a34a" stroke-dasharray="3 3"/><text x="${sx(EV.mClose) - 3}" y="236" text-anchor="end" fill="#16a34a">mitrale se ferme · B1</text></g>
        <g data-k="ev2"><line x1="${sx(EV.aoOpen)}" x2="${sx(EV.aoOpen)}" y1="52" y2="400" stroke="#dc2626" stroke-dasharray="3 3"/><text x="${sx(EV.aoOpen) + 3}" y="${sp(80) + 14}" fill="#dc2626">aortique s'ouvre</text></g>
        <g data-k="ev3"><line x1="${sx(EV.aoClose)}" x2="${sx(EV.aoClose)}" y1="52" y2="400" stroke="#dc2626" stroke-dasharray="3 3"/><text x="${sx(EV.aoClose) + 3}" y="70" fill="#dc2626">aortique se ferme · B2</text></g>
        <g data-k="ev4"><line x1="${sx(EV.mOpen)}" x2="${sx(EV.mOpen)}" y1="52" y2="400" stroke="#16a34a" stroke-dasharray="3 3"/><text x="${sx(EV.mOpen) + 3}" y="${sp(20)}" fill="#16a34a">mitrale s'ouvre</text></g>
      </g>
      <g font-size="11" font-weight="700" class="muted">
        <text x="${sx(55)}" y="${se(0.15) - 6}" text-anchor="middle" class="muted">P</text>
        <text x="${sx(136)}" y="${se(1) - 4}" text-anchor="middle" class="muted">QRS</text>
        <text x="${sx(400)}" y="${se(0.3) - 6}" text-anchor="middle" class="muted">T</text>
      </g>
      <line data-k="cursor" y1="28" y2="424" class="s-ink" stroke-width="1.5" opacity=".7"/>
      <circle data-k="dLV" r="4.5" fill="#2563eb"/><circle data-k="dAo" r="4.5" fill="#dc2626"/><circle data-k="dLA" r="4.5" fill="#16a34a"/>
      <circle data-k="dV" r="4.5" fill="#0d9488"/>

      <!-- Cœur gauche schématique -->
      <path d="M0 96 C 20 96 30 100 46 104" fill="none" stroke="#dc2626" stroke-width="18" stroke-linecap="round" opacity=".85"/>
      <text x="2" y="124" font-size="10" class="muted">veines</text><text x="2" y="135" font-size="10" class="muted">pulm.</text>
      <path data-k="aoTube" d="M175 162 V84 Q175 38 219 38 Q262 38 262 84 V150" fill="none" stroke="#b91c1c" stroke-width="44"/>
      <path data-k="aoLumen" d="M175 162 V84 Q175 38 219 38 Q262 38 262 84 V150" fill="none" stroke="#f87171" stroke-width="34"/>
      <text x="219" y="12" text-anchor="middle" font-size="12" font-weight="700" class="ink">Aorte</text>
      <ellipse data-k="laWall" cx="95" cy="110" rx="56" ry="44" fill="#b91c1c"/>
      <ellipse data-k="la" cx="95" cy="110" rx="49" ry="37" fill="#f87171"/>
      <text x="95" y="106" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">Oreillette</text>
      <text x="95" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">gauche</text>
      <path data-k="lvWall" fill="#b91c1c"/>
      <path data-k="lv" fill="#f87171"/>
      <text x="128" y="250" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">Ventricule</text>
      <text x="128" y="265" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">gauche</text>
      <g data-k="particles"></g>
      <g stroke="#fde68a" stroke-width="5" stroke-linecap="round">
        <line data-k="m1"/><line data-k="m2"/><line data-k="a1"/><line data-k="a2"/>
      </g>
      <g data-k="b1" opacity="0"><rect x="0" y="172" width="64" height="24" rx="12" fill="#16a34a"/><text x="32" y="188" text-anchor="middle" fill="#fff" font-weight="700" font-size="12">B1 toum</text></g>
      <g data-k="b2" opacity="0"><rect x="204" y="172" width="58" height="24" rx="12" fill="#dc2626"/><text x="233" y="188" text-anchor="middle" fill="#fff" font-weight="700" font-size="12">B2 ta</text></g>
      <g font-size="11.5">
        <circle data-k="mDot" cx="24" cy="372" r="6"/><text data-k="mTxt" x="36" y="376" class="ink"></text>
        <circle data-k="aDot" cx="24" cy="394" r="6"/><text data-k="aTxt" x="36" y="398" class="ink"></text>
        <text data-k="vTxt" x="18" y="420" class="muted" font-size="11"></text>
      </g>
      <path data-k="flowLA" d="M30 98 C60 104 80 120 95 150 L 105 230" fill="none" stroke="none"/>
      <path data-k="flowLV" d="M120 280 C150 250 175 220 175 160 V84 Q175 38 219 38 Q262 38 262 84 V150" fill="none" stroke="none"/>
    `);
    const NP = 12;
    const parts = [];
    for (let i = 0; i < NP * 2; i++) parts.push(draw(R.particles, '<circle data-k="c" r="4" fill="#7f1d1d" opacity="0"/>').c);
    const leaflet = (e, hx, hy, ang, len) => set(e, { x1: hx, y1: hy, x2: hx + Math.cos(ang) * len, y2: hy + Math.sin(ang) * len });

    set(R.gAo, { d: plot(pAo, 0, 800, sx, sp) }); set(R.gLV, { d: plot(pLV, 0, 800, sx, sp) }); set(R.gLA, { d: plot(pLA, 0, 800, sx, sp) });
    set(R.gV, { d: plot(vol, 0, 800, sx, sv) }); set(R.gE, { d: plot(ecg, 0, 800, sx, se, 240) });

    return (t) => {
      const ms = toMs(t);
      const x = sx(ms);
      // Courbes
      set(R.Ao, { d: plot(pAo, 0, ms, sx, sp) }); set(R.LV, { d: plot(pLV, 0, ms, sx, sp) }); set(R.LA, { d: plot(pLA, 0, ms, sx, sp) });
      set(R.V, { d: plot(vol, 0, ms, sx, sv) }); set(R.E, { d: plot(ecg, 0, ms, sx, se, 240) });
      set(R.cursor, { x1: x, x2: x });
      set(R.dLV, { cx: x, cy: sp(pLV(ms)) }); set(R.dAo, { cx: x, cy: sp(pAo(ms)) }); set(R.dLA, { cx: x, cy: sp(pLA(ms)) }); set(R.dV, { cx: x, cy: sv(vol(ms)) });
      [['ev1', EV.mClose], ['ev2', EV.aoOpen], ['ev3', EV.aoClose], ['ev4', EV.mOpen]].forEach(([k, e]) => set(R[k], { opacity: ms >= e ? 1 : 0 }));

      // Valves (0 = fermée, 1 = ouverte)
      const mitral = ms < EV.mClose ? 1 - clamp((ms - (EV.mClose - 12)) / 12) : clamp((ms - EV.mOpen) / 20);
      const aortic = ms < EV.aoOpen ? 0 : ms < EV.aoClose ? clamp((ms - EV.aoOpen) / 15) : 1 - clamp((ms - EV.aoClose) / 10);
      leaflet(R.m1, 70, 158, lerp(0, 1.35, mitral), 26); leaflet(R.m2, 120, 158, Math.PI - lerp(0, 1.35, mitral), 26);
      leaflet(R.a1, 153, 160, -lerp(0, 1.4, aortic), 23); leaflet(R.a2, 197, 160, Math.PI + lerp(0, 1.4, aortic), 23);

      // Cavités : le ventricule suit le volume ; l'oreillette se vide lors de sa contraction
      const v = vol(ms); const w = 46 + ((v - 58) / 72) * 26; const cx = 128;
      const cav = (ww, extra) => `M${cx - ww - extra} 158 C ${cx - ww - 14 - extra} 236 ${cx - 26 - extra / 2} 318 ${cx} ${330 + extra} C ${cx + 26 + extra / 2} 318 ${cx + ww + 14 + extra} 236 ${cx + ww + extra} 158 Z`;
      set(R.lvWall, { d: cav(w, 11) }); set(R.lv, { d: cav(w, 0) });
      const laK = 1 - 0.14 * bump(ms, 0, 110);
      set(R.la, { rx: 49 * laK, ry: 37 * laK }); set(R.laWall, { rx: 49 * laK + 7, ry: 37 * laK + 7 });

      // Flux de sang : remplissage (oreillette -> ventricule) et éjection (ventricule -> aorte)
      const fill = ms < EV.mClose ? 0.5 + 0.5 * bump(ms, 0, 120) : ms > EV.mOpen ? clamp((ms - EV.mOpen) / 30) * (ms < 690 ? 1 : 0.5) : 0;
      const eject = ms > EV.aoOpen && ms < EV.aoClose ? Math.sin(Math.PI * clamp((ms - EV.aoOpen) / (EV.aoClose - EV.aoOpen))) : 0;
      for (let i = 0; i < NP; i++) {
        const p = frac(i / NP + ms / 260);
        const a = along(R.flowLA, p); set(parts[i], { cx: a.x, cy: a.y, opacity: fill * (p < 0.9 ? 0.85 : 0) });
        const q = frac(i / NP + ms / 180);
        const b = along(R.flowLV, q); set(parts[NP + i], { cx: b.x, cy: b.y, opacity: eject * 0.9 });
      }
      set(R.b1, { opacity: bump(ms, EV.mClose - 5, EV.mClose + 70) * 1.4 });
      set(R.b2, { opacity: bump(ms, EV.aoClose - 5, EV.aoClose + 55) * 1.4 });
      const mo = mitral > 0.5; const ao = aortic > 0.5;
      set(R.mDot, { fill: mo ? '#16a34a' : '#9ca3af' }); set(R.mTxt, { text: `Valve mitrale : ${mo ? 'ouverte' : 'fermée'}` });
      set(R.aDot, { fill: ao ? '#dc2626' : '#9ca3af' }); set(R.aTxt, { text: `Valve aortique : ${ao ? 'ouverte' : 'fermée'}` });
      set(R.vTxt, { text: `Volume du ventricule : ${Math.round(v)} mL · P = ${Math.round(pLV(ms))} mmHg` });
    };
  },
  quiz: [
    {
      q: 'Pendant la **contraction isovolumique** :',
      options: ['Les valves mitrale et aortique sont toutes les deux fermées', 'Le volume du ventricule ne change pas', 'Le sang est éjecté dans l\'aorte', 'La pression dans le ventricule monte rapidement'],
      answer: [0, 1, 3],
      explication: "« Iso-volumique » = à volume constant : le ventricule se contracte valves fermées, donc sa pression monte sans que le sang sorte. L'éjection ne commence qu'à l'ouverture de la valve aortique, quand la pression ventriculaire dépasse celle de l'aorte.",
    },
    {
      q: 'Le **2e bruit du cœur (B2)** correspond à :',
      options: ['La fermeture des valves aortique et pulmonaire', 'La fermeture des valves mitrale et tricuspide', 'La contraction des oreillettes', 'L\'ouverture de la valve aortique'],
      answer: [0],
      explication: "B1 = fermeture des valves auriculo-ventriculaires (mitrale, tricuspide), au début de la systole. B2 = fermeture des valves artérielles (aortique, pulmonaire), à la fin de la systole. Les ouvertures de valves sont silencieuses.",
    },
  ],
};
