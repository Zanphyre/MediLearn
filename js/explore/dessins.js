// Dessins MediLearn pour la sémiologie (SVG, couleurs lisibles en clair et en sombre).
const svg = (vb, titre, corps) => `<svg viewBox="${vb}" role="img" aria-label="${titre}" xmlns="http://www.w3.org/2000/svg">${corps}</svg>`;
const T = (x, y, t, a = 'middle', c = '') => `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${t}</text>`;
const PEAU = '#e8b796'; const BORD = '#a86f50';

export const DESSINS = {
  godet: svg('0 0 520 210', 'Signe du godet : le doigt appuie, puis l\'empreinte reste', `
    <defs><linearGradient id="gp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PEAU}"/><stop offset="1" stop-color="#f6d9c4"/></linearGradient></defs>
    <path d="M20 90H75C95 90 98 128 122 128S149 90 169 90H240V170H20Z" fill="url(#gp)" stroke="${BORD}" stroke-width="2"/>
    <path d="M103 20C103 8 141 8 141 20L143 104C143 128 101 128 101 104Z" fill="#d99b78" stroke="${BORD}" stroke-width="2"/><path d="M108 100C110 84 134 84 136 100" fill="none" stroke="${BORD}" stroke-width="1.5"/>
    <path d="M165 30V70M157 60L165 72L173 60" fill="none" class="s" stroke-width="3"/>
    ${[40, 60, 185, 205, 225].map((x) => `<circle cx="${x}" cy="${135 + (x % 3) * 8}" r="5" fill="#60a5fa"/>`).join('')}
    <path d="M280 90H338C356 90 360 122 382 122S408 90 426 90H500V170H280Z" fill="url(#gp)" stroke="${BORD}" stroke-width="2"/>
    ${[300, 322, 440, 462, 484].map((x) => `<circle cx="${x}" cy="${135 + (x % 3) * 8}" r="5" fill="#60a5fa"/>`).join('')}
    <path d="M382 60V108M375 98L382 110L389 98" fill="none" class="s" stroke-width="2"/>${T(382, 52, 'l\'empreinte reste')}
    ${T(130, 195, '1. Appuyer quelques secondes')}${T(390, 195, '2. Retirer le doigt')}`),
  hippocratisme: svg('0 0 520 230', 'Doigt normal et hippocratisme digital', `
    <path d="M20 80H130C170 80 178 88 200 92C226 97 236 112 226 126C216 140 180 140 130 140H20Z" fill="${PEAU}" stroke="${BORD}" stroke-width="2"/>
    <path d="M150 82C178 80 206 88 224 100C214 92 190 90 150 90Z" fill="#fbe3e0" stroke="${BORD}" stroke-width="1.5"/>
    <path d="M100 76L150 78L205 58" fill="none" stroke="#0d9488" stroke-width="3"/>${T(130, 50, 'angle d\'environ 160°')}
    <path d="M285 85H385C415 70 455 66 478 88C500 112 482 152 440 154C420 155 405 142 385 142H285Z" fill="${PEAU}" stroke="${BORD}" stroke-width="2"/>
    <path d="M405 78C440 56 480 74 484 106C470 84 440 76 405 86Z" fill="#fbe3e0" stroke="${BORD}" stroke-width="1.5"/>
    <path d="M350 82L405 74L450 46" fill="none" stroke="#c2410c" stroke-width="3"/>${T(395, 32, 'angle effacé, plus de 180°')}
    ${T(120, 190, 'Doigt normal', 'middle', 'b')}${T(385, 190, 'Hippocratisme digital', 'middle', 'b')}${T(385, 212, 'ongle bombé, bout élargi')}`),
  jugulaire: svg('0 0 520 280', 'Patient assis à 45 degrés, veine jugulaire gonflée', `
    <path d="M60 250H260L430 80" fill="none" class="s" stroke-width="6" stroke-linecap="round" opacity=".35"/>
    <path d="M70 236C150 222 210 224 246 226L372 92C390 104 398 118 396 130L286 246H70Z" fill="#93c5fd" stroke="#3b82f6" stroke-width="2"/>
    <circle cx="418" cy="62" r="34" fill="${PEAU}" stroke="${BORD}" stroke-width="2"/><path d="M376 96L396 74L416 96L398 118Z" fill="${PEAU}" stroke="${BORD}" stroke-width="2"/>
    <path d="M352 142C366 122 380 110 402 82" fill="none" stroke="#1d4ed8" stroke-width="9" stroke-linecap="round"/>
    <path d="M330 150C346 138 362 152 352 170C344 184 326 186 318 178C312 168 318 156 330 150Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
    <path d="M330 250A70 70 0 0 0 310 200" fill="none" class="s" stroke-width="2"/>${T(345, 226, '45°', 'start', 'b')}
    <path d="M250 70L372 108" class="s" stroke-width="1.5"/>${T(244, 60, 'veine jugulaire gonflée', 'end', 'b')}
    <path d="M250 160L312 168" class="s" stroke-width="1.5"/>${T(244, 164, 'oreillette droite', 'end')}
    ${T(130, 90, 'Elle reflète la pression', 'middle')}${T(130, 110, 'dans le cœur droit', 'middle')}`),
  pupilles: svg('0 0 560 330', 'Pupilles normales, myosis, mydriase et anisocorie', [['Normales', 11, 11], ['Myosis', 4, 4], ['Mydriase', 20, 20], ['Anisocorie', 9, 20]].map(([n, a, b], i) => {
    const x = 20 + (i % 2) * 280; const y = 20 + Math.floor(i / 2) * 160;
    return [[x + 65, a], [x + 185, b]].map(([cx, r]) => `<path d="M${cx - 52} ${y + 50}Q${cx} ${y - 4} ${cx + 52} ${y + 50}Q${cx} ${y + 100} ${cx - 52} ${y + 50}Z" fill="#fff" stroke="#475569" stroke-width="2"/><circle cx="${cx}" cy="${y + 49}" r="25" fill="#7aa66b" stroke="#3f6212" stroke-width="2"/><circle cx="${cx}" cy="${y + 49}" r="${r}" fill="#0b0f14"/><circle cx="${cx + 7}" cy="${y + 41}" r="3" fill="#fff"/>`).join('') + T(x + 125, y + 125, n, 'middle', 'b');
  }).join('')),
  purpura: svg('0 0 520 220', 'Test du verre : la rougeur simple s\'efface, le purpura reste', [['Rougeur simple', 'elle s\'efface sous le verre', '#ef4444', 0], ['Purpura', 'il reste visible', '#7e22ce', 1]].map(([n, s, c, reste], i) => {
    const x = 20 + i * 260; const pts = [[30, 40], [60, 70], [95, 45], [130, 80], [165, 50], [195, 85], [45, 110], [85, 115], [125, 120], [170, 118]];
    return `<rect x="${x}" y="15" width="220" height="140" rx="16" fill="${PEAU}" stroke="${BORD}" stroke-width="2"/>${pts.map(([a, b]) => { const sous = a > 70 && a < 180 && b > 40; return sous && !reste ? '' : `<circle cx="${x + a}" cy="${15 + b}" r="${reste ? 6 : 9}" fill="${c}" opacity="${reste ? 0.9 : 0.55}"/>`; }).join('')}<rect x="${x + 72}" y="48" width="108" height="98" rx="10" fill="#fff" opacity=".28"/><rect x="${x + 72}" y="48" width="108" height="98" rx="10" fill="none" stroke="#38bdf8" stroke-width="3"/>${T(x + 110, 182, n, 'middle', 'b')}${T(x + 110, 204, s)}`;
  }).join('')),
  face: svg('0 0 560 270', 'Paralysie faciale centrale et périphérique', [['Centrale', 'le front plisse encore', 1], ['Périphérique', 'front lisse, œil mal fermé', 0]].map(([n, s, central], i) => {
    const x = 140 + i * 280;
    const rides = (d) => [58, 68].map((y) => `<path d="M${x + d * 12} ${y}Q${x + d * 34} ${y - 7} ${x + d * 54} ${y + 2}" fill="none" stroke="${BORD}" stroke-width="2"/>`).join('');
    return `<ellipse cx="${x}" cy="115" rx="80" ry="98" fill="${PEAU}" stroke="${BORD}" stroke-width="2"/>${rides(1)}${central ? rides(-1) : ''}
      <ellipse cx="${x + 32}" cy="98" rx="14" ry="8" fill="#fff" stroke="#475569" stroke-width="1.5"/><circle cx="${x + 32}" cy="98" r="5" fill="#1f2937"/>
      <ellipse cx="${x - 32}" cy="${central ? 98 : 99}" rx="14" ry="${central ? 8 : 12}" fill="#fff" stroke="#475569" stroke-width="1.5"/><circle cx="${x - 32}" cy="98" r="5" fill="#1f2937"/>
      <path d="M${x} 100L${x + 7} 134H${x - 5}" fill="none" stroke="${BORD}" stroke-width="2"/><path d="M${x + 16} 128Q${x + 32} 138 ${x + 38} 154" fill="none" stroke="${BORD}" stroke-width="2"/>
      <path d="M${x - 34} 176Q${x} 172 ${x + 38} 152" fill="none" stroke="#9f1239" stroke-width="5" stroke-linecap="round"/>
      ${T(x, 238, n, 'middle', 'b')}${T(x, 260, s)}`;
  }).join('')),
};

// Thorax de face avec les foyers d'auscultation. Le côté droit du patient est à gauche du dessin.
export function thorax(foyers, actifs) {
  const cotes = [0, 1, 2, 3, 4, 5].map((i) => { const y = 108 + i * 26; const w = 62 + i * 8; return `<path d="M190 ${y}Q${190 - w * 0.6} ${y - 14} ${190 - w} ${y + 20}M210 ${y}Q${210 + w * 0.6} ${y - 14} ${210 + w} ${y + 20}"/>`; }).join('');
  return svg('0 0 400 300', 'Thorax de face et foyers d\'auscultation', `
    <path d="M168 20V58C150 78 96 78 70 98C50 114 46 150 44 200L40 296H360L356 200C354 150 350 114 330 98C304 78 250 78 232 58V20Z" fill="${PEAU}" opacity=".5" stroke="${BORD}" stroke-width="2"/>
    <path d="M178 104C150 96 118 122 108 170C102 204 102 232 110 244C140 236 168 226 178 216Z" fill="#f9a8b4" opacity=".55"/><path d="M222 104C250 96 282 122 292 170C298 204 298 232 290 244C270 238 252 232 246 220C232 200 222 180 222 160Z" fill="#f9a8b4" opacity=".55"/>
    <path d="M196 150C216 136 246 150 262 184C274 208 276 222 266 226C240 230 204 222 192 200C184 182 186 160 196 150Z" fill="#dc2626" opacity=".5"/>
    <g fill="none" stroke="#fff" stroke-width="7" opacity=".55">${cotes}</g><path d="M190 96H210L208 236L200 250L192 236Z" fill="#fff" opacity=".7"/>
    <path d="M188 92Q130 78 84 100M212 92Q270 78 316 100" fill="none" stroke="#fff" stroke-width="8" opacity=".7"/>
    ${T(24, 24, 'Droite', 'start')}${T(376, 24, 'Gauche', 'end')}
    ${Object.entries(foyers).filter(([k]) => !actifs || actifs.includes(k)).map(([k, [nom, , x, y]]) => `<g class="foyer" data-foyer="${k}" tabindex="0" role="button" aria-label="${nom}"><circle cx="${x}" cy="${y}" r="18" fill="transparent"/><circle class="halo" cx="${x}" cy="${y}" r="13"/><circle class="pt" cx="${x}" cy="${y}" r="7"/></g>`).join('')}`);
}
