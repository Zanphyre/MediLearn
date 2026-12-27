// Sons d'auscultation synthétisés : fonctions pures (paramètres -> échantillons + repères).
// Avantages : aucun fichier à télécharger, aucun droit d'auteur, repères temporels exacts.
// Chaque son est une boucle : { x: Float32Array, fs, reperes: [[t, 'B1']], zones: [[a, b, nom, type]] }.
export const FS = 22050;

function hasard(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Bruit filtré (passe-bande : deux biquads en cascade), d'énergie normalisée
function bruit(n, f1, f2, rnd) {
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = rnd() * 2 - 1;
  const filtre = (type, f) => { for (let r = 0; r < 2; r++) {
    const w = (2 * Math.PI * f) / FS; const c = Math.cos(w); const al = Math.sin(w) / 1.414; const a0 = 1 + al;
    const b1 = type === 'bas' ? (1 - c) / a0 : -(1 + c) / a0; const b0 = type === 'bas' ? b1 / 2 : -b1 / 2; const a1 = (-2 * c) / a0; const a2 = (1 - al) / a0;
    let x1 = 0; let x2 = 0; let y1 = 0; let y2 = 0;
    for (let i = 0; i < n; i++) { const v = y[i]; const o = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  } };
  filtre('haut', f1); filtre('bas', f2);
  let e = 0; for (let i = 0; i < n; i++) e += y[i] * y[i]; e = Math.sqrt(e / n) || 1; for (let i = 0; i < n; i++) y[i] /= e;
  return y;
}
// Ajoute g(t local) dans la boucle, avec retour au début si l'événement dépasse la fin
function ajoute(x, t0, dur, g) { const n = Math.round(dur * FS); const o = Math.round(t0 * FS); for (let i = 0; i < n; i++) { const k = (((o + i) % x.length) + x.length) % x.length; x[k] += g(i / FS, i); } }
const cloche = (t, d, p = 0.3) => (t < 0 || t > d ? 0 : t < d * p ? Math.sin((Math.PI / 2) * (t / (d * p))) : Math.cos((Math.PI / 2) * ((t - d * p) / (d * (1 - p)))));

/* ---------- Cœur ---------- */
const FORMES = { losange: (u) => Math.sin(Math.PI * u) ** 1.4, plateau: (u) => Math.min(1, u * 14, (1 - u) * 14), decrescendo: (u) => Math.min(1, u * 25) * (1 - u) ** 1.3, crescendo: (u) => u ** 1.5 * Math.min(1, (1 - u) * 20) };
const coup = (x, t, amp, fs, d) => ajoute(x, t, d * 4, (s) => amp * Math.min(1, s / 0.006) * Math.exp(-s / (d / 2.2)) * fs.reduce((a, f, i) => a + Math.sin(2 * Math.PI * f * s + i) / (i + 1), 0));

function coeur({ bpm = 72, n = 4, irregulier, dedouble = 0, b1 = 1, b2 = 1, b3 = 0, b4 = 0, claquement = 0, souffles = [], frottement = 0 }) {
  const rnd = hasard(7); const base = 60 / bpm;
  const cycles = irregulier ? [0.92, 0.62, 1.18, 0.74, 0.56, 1.05, 0.83, 0.68].map((k) => k * base) : Array(n).fill(base);
  const x = new Float32Array(Math.round(cycles.reduce((a, b) => a + b, 0) * FS));
  const reperes = []; const zones = []; let t = 0;
  for (const T of cycles) {
    const B1 = t + 0.12; const S = Math.min(0.32, 0.2 + 0.14 * T); const B2 = B1 + S; const fin = t + T + 0.12; // la diastole déborde sur le cycle suivant
    coup(x, B1, 0.62 * b1, [48, 78, 115], 0.1); coup(x, B1 + 0.022, 0.3 * b1, [62, 96], 0.07); reperes.push([B1, 'B1']);
    coup(x, B2, 0.55 * b2, [72, 118, 165], 0.065); if (dedouble) coup(x, B2 + dedouble, 0.4, [66, 105, 150], 0.06); reperes.push([B2, 'B2']);
    if (b3) { coup(x, B2 + 0.14, 0.42 * b3, [38, 55], 0.09); reperes.push([B2 + 0.14, 'B3']); }
    if (b4) { coup(x, fin - 0.11, 0.4 * b4, [40, 58], 0.08); reperes.push([fin - 0.11, 'B4']); }
    if (claquement) { coup(x, B2 + 0.085, 0.45 * claquement, [170, 240], 0.022); reperes.push([B2 + 0.085, 'CO']); }
    zones.push([B1, B2, 'Systole', 'sys'], [B2, fin, 'Diastole', 'dia']);
    for (const s of souffles) {
      const [a, b] = { sys: [B1 + 0.045, B2 - 0.02], holo: [B1 + 0.01, B2 + 0.01], dia: [B2 + 0.015, B2 + (fin - B2) * 0.8], roul: [B2 + 0.1, fin - 0.02], cont: [B1, fin] }[s.temps];
      const d = b - a; const z = bruit(Math.round(d * FS) + 2, s.f[0], s.f[1], rnd); const forme = s.temps === 'cont' ? (u) => 0.35 + 0.65 * Math.exp(-(((u * d - S) / 0.16) ** 2)) : FORMES[s.forme];
      ajoute(x, a, d, (q, i) => s.amp * forme(q / d) * z[i]);
    }
    if (frottement) for (const [a, d, g] of [[B1 + 0.05, 0.17, 1], [B2 + 0.1, 0.13, 0.75], [fin - 0.14, 0.1, 0.65]]) { const z = bruit(Math.round(d * FS) + 2, 180, 620, rnd); ajoute(x, a, d, (q, i) => frottement * g * cloche(q, d, 0.5) * z[i] * (0.35 + 0.65 * Math.abs(Math.sin(q * 160 + Math.sin(q * 47) * 2)))); }
    t += T;
  }
  return fini(x, reperes, zones);
}

/* ---------- Poumons ---------- */
function poumon({ n = 2, T = 4, insp = 1.5, exp = 1.7, vi = 0.12, ve = 0.045, bande = [110, 480], siffle, ronfle, crepite, frotte, stridor }) {
  const rnd = hasard(21); const x = new Float32Array(Math.round(n * T * FS)); const zones = [];
  for (let c = 0; c < n; c++) {
    const a = c * T + 0.2; const b = a + insp + 0.12; const fin = c * T + T;
    zones.push([a, a + insp, 'Inspiration', 'insp'], [b, Math.min(b + exp, fin), 'Expiration', 'expi']);
    for (const [t0, d, v] of [[a, insp, vi], [b, exp, ve]]) if (v) { const z = bruit(Math.round(d * FS) + 2, bande[0], bande[1], rnd); ajoute(x, t0, d, (q, i) => v * cloche(q, d, 0.4) * z[i]); }
    if (siffle) for (const [f, t0, d, g] of [[415, 0.1, exp - 0.15, 1], [560, 0.35, exp - 0.55, 0.6], [330, 0.55, exp - 0.7, 0.55]]) { let ph = 0; ajoute(x, b + t0, d, (q) => { ph += (2 * Math.PI * f * (1 + 0.05 * Math.sin(q * 5 + f) - 0.07 * (q / d))) / FS; return siffle * g * cloche(q, d, 0.25) * (Math.sin(ph) + 0.25 * Math.sin(2 * ph)); }); }
    if (ronfle) for (const [t0, d, g] of [[a + 0.15, insp - 0.3, 0.6], [b + 0.05, exp - 0.1, 1]]) { let ph = 0; ajoute(x, t0, d, (q) => { ph += (2 * Math.PI * (118 + 14 * Math.sin(q * 7) + 8 * Math.sin(q * 23))) / FS; let s = 0; for (let h = 1; h < 7; h++) s += Math.sin(h * ph + h) / h; return ronfle * g * cloche(q, d, 0.3) * s * (0.7 + 0.3 * Math.sin(q * 60)); }); }
    if (stridor) { let ph = 0; ajoute(x, a, insp, (q) => { ph += (2 * Math.PI * (640 + 90 * Math.sin((q / insp) * Math.PI) + 12 * Math.sin(q * 38))) / FS; return stridor * cloche(q, insp, 0.35) * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.3 * Math.sin(3 * ph)); }); }
    if (crepite) { // petits « clics » amortis : fins (aigus, brefs, fin d'inspiration) ou gros (graves, plus longs, aux deux temps)
      const { f, d, nb, amp, temps } = crepite;
      const tirs = temps === 'fin' ? Array.from({ length: nb }, () => a + insp * (0.45 + 0.53 * Math.sqrt(rnd()))) : [...Array.from({ length: nb }, () => a + insp * (0.05 + 0.65 * rnd())), ...Array.from({ length: Math.round(nb * 0.6) }, () => b + exp * (0.05 + 0.6 * rnd()))];
      for (const t0 of tirs) { const ff = f * (0.85 + 0.4 * rnd()); const g = amp * (0.5 + 0.5 * rnd()); ajoute(x, t0, d * 3, (q) => g * Math.sin(2 * Math.PI * ff * q * (1 - q * 6)) * Math.exp(-q / (d / 2)) * Math.min(1, q / 0.0006)); }
    }
    if (frotte) for (const [t0, d] of [[a + 0.25, insp - 0.4], [b + 0.1, exp - 0.6]]) for (let q0 = 0; q0 < d;) { const l = 0.035 + 0.05 * rnd(); const z = bruit(Math.round(l * FS) + 2, 140, 520, rnd); const g = frotte * (0.5 + 0.5 * rnd()); ajoute(x, t0 + q0, l, (q, i) => g * cloche(q, l, 0.15) * z[i]); q0 += l + 0.015 + 0.05 * rnd(); }
  }
  return fini(x, [], zones);
}

function fini(x, reperes, zones) { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); const g = m > 0.95 ? 0.95 / m : 1; for (let i = 0; i < x.length; i++) x[i] *= g; return { x, fs: FS, reperes, zones }; }

export const SYNTH = {
  'coeur-normal': () => coeur({}),
  'dedoublement-b2': () => coeur({ dedouble: 0.055, bpm: 66 }),
  'souffle-ejectionnel': () => coeur({ b2: 0.55, souffles: [{ temps: 'sys', forme: 'losange', f: [120, 420], amp: 0.26 }] }),
  'souffle-holosystolique': () => coeur({ b1: 0.7, souffles: [{ temps: 'holo', forme: 'plateau', f: [200, 620], amp: 0.17 }] }),
  'souffle-diastolique': () => coeur({ bpm: 66, souffles: [{ temps: 'dia', forme: 'decrescendo', f: [260, 760], amp: 0.17 }] }),
  'roulement-diastolique': () => coeur({ bpm: 64, b1: 1.35, claquement: 1, souffles: [{ temps: 'roul', forme: 'crescendo', f: [45, 130], amp: 0.2 }] }),
  'souffle-continu': () => coeur({ bpm: 76, souffles: [{ temps: 'cont', f: [150, 520], amp: 0.2 }] }),
  'galop-b3': () => coeur({ bpm: 98, n: 5, b3: 1 }),
  'galop-b4': () => coeur({ bpm: 74, b4: 1 }),
  'fibrillation-atriale': () => coeur({ bpm: 92, irregulier: true }),
  'frottement-pericardique': () => coeur({ bpm: 84, b1: 0.8, b2: 0.8, frottement: 0.22 }),
  'murmure-vesiculaire': () => poumon({}),
  'sibilants': () => poumon({ siffle: 0.2, exp: 2.1, vi: 0.09 }),
  'ronchi': () => poumon({ ronfle: 0.22, vi: 0.08 }),
  'crepitants': () => poumon({ crepite: { f: 700, d: 0.005, nb: 34, amp: 0.55, temps: 'fin' }, vi: 0.075, ve: 0.03 }),
  'sous-crepitants': () => poumon({ crepite: { f: 330, d: 0.013, nb: 13, amp: 0.6, temps: 'gros' }, vi: 0.075, ve: 0.035 }),
  'souffle-tubaire': () => poumon({ vi: 0.13, ve: 0.17, bande: [320, 1300], exp: 1.9 }),
  'stridor': () => poumon({ stridor: 0.26, vi: 0.05 }),
  'frottement-pleural': () => poumon({ frotte: 0.24, vi: 0.06 }),
  'silence': () => poumon({ vi: 0.006, ve: 0.002 }),
};

/* ---------- Lecture ---------- */
let ctx = null; let actif = null;
export function arreter() { if (!actif) return; const a = actif; actif = null; try { a.src.stop(); } catch { /* déjà arrêté */ } a.fin?.(); }
export const position = () => (actif ? (((ctx.currentTime - actif.t0) * actif.src.playbackRate.value) % actif.src.buffer.duration + actif.src.buffer.duration) % actif.src.buffer.duration : null);
export const enCours = () => actif?.id ?? null;
// Les sons du cœur sont très graves : un petit haut-parleur ne les rend pas. Ce mode ajoute des
// harmoniques plus aiguës (distorsion douce), ce qui les rend audibles sans changer leur rythme.
function courbe() { const c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const v = (i / 512 - 1) * 6; c[i] = Math.tanh(v + 0.35 * v * v * Math.sign(v)) * 0.8; } return c; }
export async function jouer(id, son, { hautParleur = false, fin } = {}) {
  arreter();
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') await ctx.resume();
  const buf = ctx.createBuffer(1, son.x.length, son.fs); buf.copyToChannel(son.x, 0);
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const g = ctx.createGain(); g.gain.value = hautParleur ? 0.7 : 0.9;
  if (hautParleur) { const w = ctx.createWaveShaper(); w.curve = courbe(); w.oversample = '2x'; const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 170; src.connect(w).connect(h).connect(g); } else src.connect(g);
  g.connect(ctx.destination); src.start(0, 0);
  actif = { id, src, t0: ctx.currentTime, fin };
}
export async function decoder(url) {
  const b = await fetch(url).then((r) => { if (!r.ok) throw new Error(`son introuvable (${r.status})`); return r.arrayBuffer(); });
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const a = await new Promise((ok, ko) => { new C(1, 1, 22050).decodeAudioData(b, ok, ko); });
  return { x: a.getChannelData(0).slice(), fs: a.sampleRate };
}
