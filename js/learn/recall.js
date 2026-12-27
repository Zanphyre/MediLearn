// Rappel libre : l'utilisateur écrit ou dicte sa réponse, l'app repère les idées clés présentes.
// La comparaison porte sur les mots, pas sur le sens : elle aide à s'évaluer, elle ne note pas.
import { esc, onCleanup } from '../ui.js';
import { inline } from '../markdown.js';

const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '⁺': '', '⁻': '' };
const NUMBERS = { deux: '2', trois: '3', quatre: '4', cinq: '5', six: '6', sept: '7', huit: '8', neuf: '9', dix: '10', douze: '12', vingt: '20' };
const STOP = new Set('dans avec pour sans sous plus moins entre vers leur leurs cette cela elle elles sont est une des les aux par sur qui que dont donc mais comme tout tous toute toutes tres environ peut fait faire etre avoir ainsi puis aussi chez autre autres mmhg mmol min jour jours'.split(' '));

export function norm(text) {
  return String(text).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[₀-₄⁺⁻]/g, (c) => SUB[c] ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
    .split(' ').map((w) => NUMBERS[w] || w).join(' ');
}

function near(a, b) { // vrai si a et b diffèrent d'une seule lettre au plus
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; let j = 0; let diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
}

function hasWord(words, text, key) {
  if (key.includes(' ')) return ` ${text} `.includes(` ${key}`);
  if (key.length <= 3 || /^\d+$/.test(key)) return words.some((w) => w === key || w === `${key}s`);
  return words.some((w) => w.startsWith(key) || (key.length >= 6 && near(w.slice(0, key.length), key)));
}

const strip = (md) => md.replace(/\{\{(.+?)::.+?\}\}/g, '$1').replace(/[*`_]/g, '');
// Mots porteurs de sens : au moins 4 lettres, un nombre, ou un sigle (EPO, CO₂, TSH…).
const significant = (s) => {
  const acronyms = new Set((s.match(/\b[A-ZÉ][A-Z0-9₀-₄]+/g) || []).map(norm));
  return norm(s).split(' ').filter((w) => (w.length >= 4 || /^\d+$/.test(w) || acronyms.has(w)) && !STOP.has(w));
};

/** Idées clés d'une réponse : celles du contenu si elles existent, sinon les mots en gras. */
export function keyPoints(item) {
  if (item.points) return item.points;
  const bold = [...item.a.matchAll(/\*\*(.+?)\*\*/g)].map((m) => strip(m[1]));
  const points = pick(bold, item.q, 0.6);
  // Le gras ne fait parfois que reprendre la question (« Arthrose : … ») : on prend alors chaque phrase.
  return points.length ? points : pick(strip(item.a).split(/[.;]\s+|\s*→\s*/), item.q, 0.4);
}

function pick(parts, question, need) {
  const inQuestion = new Set(significant(strip(question)));
  const seen = new Set(); const out = [];
  for (const t of parts) {
    const words = significant(t).filter((w) => !inQuestion.has(w));
    const id = words.join(' ');
    if (!words.length || seen.has(id)) continue;
    seen.add(id); out.push({ t: t.trim(), words, need });
  }
  return out.slice(0, 8);
}

function found(p, words, text) {
  if (p.k) return p.k.some((k) => k.split('+').every((x) => hasWord(words, text, norm(x))));
  // Racine du mot : tolère les accords et les formes voisines.
  const hits = p.words.filter((w) => hasWord(words, text, /^\d+$/.test(w) || w.length < 6 ? w : w.slice(0, Math.max(5, w.length - 3))));
  return hits.length / p.words.length >= p.need;
}

/** Compare une réponse libre aux idées clés. `suggest` est la note proposée (0 à 2), ou null sans réponse. */
export function compare(input, item) {
  const text = norm(input); const words = text.split(' ');
  const points = keyPoints(item).map((p) => ({ t: p.t, ok: !!text && found(p, words, text) }));
  const hit = points.filter((p) => p.ok).length;
  const ratio = points.length ? hit / points.length : 0;
  return { points, hit, ratio, suggest: !text || !points.length ? null : ratio >= 0.99 ? 2 : ratio >= 0.5 ? 1 : 0 };
}

/* ---------------- Champ de réponse et dictée ---------------- */
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

export function answerField(value = '', { rows = 3, placeholder = 'Écris ta réponse avec tes mots…' } = {}) {
  return `<div class="recall">
    <textarea class="recall-text" rows="${rows}" placeholder="${esc(placeholder)}" aria-label="Ta réponse">${esc(value)}</textarea>
    <div class="recall-tools">${Speech ? '<button class="btn" type="button" data-mic aria-pressed="false">🎙️ Dicter</button>' : ''}<span class="recall-msg" role="status">${Speech ? '' : 'Pour dicter, utilise le micro du clavier de ton appareil.'}</span></div>
  </div>`;
}

/** Active la dictée d'un champ créé par answerField(). Renvoie une fonction qui l'arrête. */
export function bindAnswerField(root, onChange) {
  const area = root.querySelector('.recall-text'); const mic = root.querySelector('[data-mic]'); const msg = root.querySelector('.recall-msg');
  if (!area) return () => {};
  area.addEventListener('input', () => onChange(area.value));
  if (!mic) return () => {};
  let rec = null;
  const reset = () => { rec = null; mic.textContent = '🎙️ Dicter'; mic.setAttribute('aria-pressed', 'false'); };
  const stop = () => { if (rec) { const r = rec; reset(); r.onresult = null; r.onend = null; r.onerror = null; r.abort(); } };
  mic.addEventListener('click', () => {
    if (rec) { rec.stop(); return; }
    const r = new Speech(); rec = r;
    r.lang = 'fr-FR'; r.continuous = true; r.interimResults = true;
    const before = area.value ? `${area.value.trim()} ` : '';
    r.onresult = (e) => { area.value = before + [...e.results].map((x) => x[0].transcript.trim()).join(' '); onChange(area.value); };
    r.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      msg.textContent = e.error === 'not-allowed' ? 'Le micro est bloqué : autorise-le dans le navigateur, ou utilise le micro de ton clavier.' : 'Dictée indisponible ici. Utilise le micro du clavier de ton appareil.';
    };
    r.onend = reset;
    try {
      r.start(); mic.textContent = '⏹️ Arrêter'; mic.setAttribute('aria-pressed', 'true');
      msg.textContent = "Parle, le texte s'écrit tout seul. Selon le navigateur, la voix peut être traitée par Apple ou Google.";
    } catch { reset(); }
  });
  return onCleanup(stop);
}

export function pointsList(points) {
  return `<ul class="points">${points.map((p) => `<li class="${p.ok ? 'ok' : 'ko'}"><span aria-hidden="true">${p.ok ? '✓' : '○'}</span> <span>${inline(p.t)}<span class="sr"> : ${p.ok ? 'présent' : 'non repéré'}</span></span></li>`).join('')}</ul>`;
}
