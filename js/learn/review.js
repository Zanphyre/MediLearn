// Révision des cartes et des questions « pourquoi ? » : rappel (de tête, écrit ou dicté), confiance, note, bilan.
import * as store from '../store.js';
import * as srs from '../srs.js';
import { render, inline } from '../markdown.js';
import { getAllModules } from '../content.js';
import { app, esc, shuffle, cardKey, progressBar, enhance, onCleanup } from '../ui.js';
import { askConfidence, confidenceButtons, CONFIDENCE, record, unrecord } from './journal.js';
import { answerField, bindAnswerField, compare, pointsList } from './recall.js';

const LEECH = 4;       // oublis à partir desquels une carte est signalée comme difficile
const RETRY_AFTER = 8; // une carte ratée revient après ce nombre de cartes

const stateOf = (c) => store.get().cards[cardKey(c.moduleId, c.id)];
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

export function toItem(mod, c, why = false) {
  return { ...c, why, moduleId: mod.id, moduleTitle: mod.title, emoji: mod.emoji };
}

/** Modules déjà commencés (leçon lue, même en partie, ou au moins une carte vue). */
export function startedModules(mods) {
  const d = store.get();
  return mods.filter((m) => d.lessons[m.id] || d.lessons[`${m.id}:sections`] || m.flashcards.some((c) => d.cards[cardKey(m.id, c.id)]));
}

/** Tout ce qui est à revoir aujourd'hui dans ces modules : cartes et questions « pourquoi ? » déjà commencées. */
export function dueItems(mods) {
  return mods.flatMap((m) => [...m.flashcards.map((c) => toItem(m, c)), ...(m.why || []).map((w) => toItem(m, w, true))])
    .filter((c) => srs.isDue(stateOf(c)));
}

export function newCardsLeft() {
  const d = store.get();
  return Math.max(0, d.settings.newPerDay - (d.newToday.date === store.today() ? d.newToday.count : 0));
}

// Entrelacement : répartit les cartes pour éviter deux cartes du même module à la suite.
export function interleave(items) {
  const buckets = new Map();
  for (const it of items) { if (!buckets.has(it.moduleId)) buckets.set(it.moduleId, []); buckets.get(it.moduleId).push(it); }
  const out = []; let last = null;
  while (out.length < items.length) {
    const candidates = [...buckets.entries()].filter(([k, v]) => v.length && k !== last);
    const pool = candidates.length ? candidates : [...buckets.entries()].filter(([, v]) => v.length);
    const max = Math.max(...pool.map(([, v]) => v.length));
    const best = shuffle(pool.filter(([, v]) => v.length >= max - 1));
    const [k, v] = best[0];
    out.push(v.shift()); last = k;
  }
  return out;
}

// Nouvelles cartes : prises à tour de rôle dans chaque module, dans l'ordre du module.
function pickNew(fresh, n) {
  const byMod = new Map();
  for (const c of fresh) { if (!byMod.has(c.moduleId)) byMod.set(c.moduleId, []); byMod.get(c.moduleId).push(c); }
  const lists = [...byMod.values()]; const out = [];
  while (out.length < n && lists.some((l) => l.length)) for (const l of lists) if (l.length && out.length < n) out.push(l.shift());
  return out;
}

/**
 * Fait passer une file de cartes dans `el`.
 * options : intro (html affiché avant la première réponse), onIntro (branche ses boutons), finish(bilan) appelé à la fin,
 *           inline (petit exercice dans une leçon : sans raccourcis clavier ni barre de progression).
 */
export function runCards(el, items, { intro = '', onIntro, finish, inline: small = false } = {}) {
  const queue = [...items];
  const total = queue.length;
  let i = 0; let done = 0; let revealed = false; let text = ''; let conf = '';
  let stopMic = () => {};
  const history = [];              // pour annuler
  const results = new Map();       // première réponse de la session pour chaque carte

  const writing = (c) => c.why || store.get().settings.answerMode === 'ecrit';

  const summary = () => {
    const list = [...results.values()];
    const missed = list.filter((r) => r.grade === 0);
    return { total: list.length, ok: list.length - missed.length, missed, sureWrong: missed.filter((r) => r.conf === 's') };
  };

  const reveal = (c0 = '') => { stopMic(); conf = c0; revealed = true; show(); };

  const show = () => {
    stopMic(); stopMic = () => {};
    if (i >= queue.length) { off(); finish?.(summary()); return; }
    const c = queue[i]; const st = stateOf(c);
    const write = writing(c);
    const cmp = revealed && text.trim() ? compare(text, c) : null;
    const confLabel = CONFIDENCE.find((x) => x.key === conf);
    const status = st ? (c.retry ? 'on la reprend' : `révision · probabilité de t'en souvenir : ${Math.round((srs.recallToday(st) || 0) * 100)} %`) : (c.why ? 'nouvelle question' : 'nouvelle carte');
    el.innerHTML = `
      ${history.length || revealed ? '' : intro}
      ${small ? '' : `<p class="subtitle review-status"><span>${Math.min(done, total)} / ${total} · ${status}</span>${history.length ? '<button class="link-btn" id="undo">↩︎ Annuler la dernière réponse</button>' : ''}</p>${progressBar((done / total) * 100)}`}
      <div class="flashcard ${write ? 'write' : ''}">
        ${small ? '' : `<div class="fc-module">${c.emoji} ${esc(c.moduleTitle)}${c.why ? ' · 💡 pourquoi ?' : ''}</div>`}
        <div class="fc-q">${inline(c.q)}</div>
        ${write && !revealed ? answerField(text, { placeholder: c.why ? 'Explique avec tes mots…' : 'Écris ta réponse de mémoire…' }) : ''}
        ${cmp ? `<div class="mine"><span class="mine-title">Ta réponse</span>${esc(text)}</div>` : ''}
        ${revealed ? `<div class="fc-a">${render(c.a)}</div>` : ''}
        ${cmp && cmp.points.length ? `<div class="cmp"><span class="mine-title">Idées clés repérées : ${cmp.hit} / ${cmp.points.length}</span>${pointsList(cmp.points)}<p class="cmp-note">L'app cherche des mots, elle ne juge pas le sens. C'est toi qui décides de la note.</p></div>` : ''}
      </div>
      ${revealed ? `
        ${confLabel ? `<p class="kbd-hint">Tu étais : ${confLabel.emoji} ${confLabel.label.toLowerCase()}</p>` : ''}
        <div class="grade">${srs.GRADES.map((g, gi) => `<button class="btn ${g.key} ${cmp?.suggest === gi ? 'suggested' : ''}" data-g="${gi}">${g.label}<small>${cmp?.suggest === gi ? 'proposé · ' : ''}${srs.previewLabel(st, gi)}</small></button>`).join('')}</div>
        ${(st?.lapses || 0) >= LEECH ? `<div class="callout attention"><span class="callout-title">Carte difficile (${st.lapses} oublis)</span>La revoir encore ne suffit sans doute pas. Relis le passage dans <a href="#/module/${c.moduleId}">la leçon</a>, ou invente une image ou une phrase qui relie la question à la réponse.</div>` : ''}
        ${small ? '' : '<p class="kbd-hint">Raccourcis : 1 2 3 4</p>'}`
        : `${askConfidence()
          ? confidenceButtons(write ? 'Quand tu as répondu : es-tu sûr de toi ?' : 'Réponds de tête. Es-tu sûr de toi ?')
          : '<div class="actions" style="justify-content:center"><button class="btn primary" id="reveal">Afficher la réponse</button></div>'}
          ${small ? '' : `<p class="kbd-hint">${write ? 'Raccourci : Ctrl ou ⌘ + Entrée pour voir la réponse' : askConfidence() ? 'Raccourcis : 1 sûr, 2 hésitant, 3 au hasard, espace pour voir la réponse sans le dire' : 'Raccourci : espace'}</p>`}`}
      ${small ? '' : `<p class="kbd-hint"><a href="#/module/${c.moduleId}">Revoir la leçon</a></p>`}`;
    enhance(el);
    if (!history.length && !revealed) onIntro?.();
    stopMic = bindAnswerField(el, (v) => { text = v; });
    if (write && !revealed && !small && matchMedia('(pointer: fine)').matches) el.querySelector('.recall-text').focus({ preventScroll: true });
    el.querySelector('#reveal')?.addEventListener('click', () => reveal());
    el.querySelectorAll('[data-conf]').forEach((b) => b.addEventListener('click', () => reveal(b.dataset.conf)));
    el.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => grade(+b.dataset.g)));
    el.querySelector('#undo')?.addEventListener('click', undo);
  };

  const grade = (g) => {
    const c = queue[i]; const k = cardKey(c.moduleId, c.id);
    const before = store.get().cards[k] ? structuredClone(store.get().cards[k]) : null;
    const sameDay = before?.last === store.today();
    const kind = !before ? 'n' : sameDay ? 'r' : 'c';
    const pred = before ? srs.recallToday(before) : null;
    const countsAsNew = !before && !c.why;
    store.update((x) => {
      x.cards[k] = srs.schedule(x.cards[k], g);
      if (countsAsNew) x.newToday = x.newToday.date === store.today() ? { ...x.newToday, count: x.newToday.count + 1 } : { date: store.today(), count: 1 };
    });
    const logKey = record({ id: k, grade: g, conf, pred, kind });
    const first = !results.has(k);
    if (first) results.set(k, { item: c, grade: g, conf });
    let retryAt = -1;
    if (g === 0) { retryAt = Math.min(queue.length, i + 1 + RETRY_AFTER); queue.splice(retryAt, 0, { ...c, retry: true }); } else done++;
    history.push({ k, before, logKey, countsAsNew, first, retryAt, text, conf });
    i++; revealed = false; text = ''; conf = ''; show();
  };

  const undo = () => {
    const h = history.pop(); if (!h) return;
    store.update((x) => {
      if (h.before) x.cards[h.k] = h.before; else delete x.cards[h.k];
      if (h.countsAsNew) x.newToday = { ...x.newToday, count: Math.max(0, x.newToday.count - 1) };
    });
    unrecord(h.logKey);
    if (h.first) results.delete(h.k);
    if (h.retryAt >= 0) queue.splice(h.retryAt, 1); else done--;
    i--; text = h.text; conf = h.conf; revealed = true; show();
  };

  const onKey = (e) => {
    if (!el.isConnected || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
      if (!revealed && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); reveal(); }
      return;
    }
    if (e.metaKey || e.ctrlKey) return;
    const onButton = e.target.closest?.('button, a, summary');
    if (!revealed && (e.key === ' ' || e.key === 'Enter') && !onButton) { e.preventDefault(); reveal(); }
    else if (!revealed && askConfidence() && ['1', '2', '3'].includes(e.key)) reveal(CONFIDENCE[+e.key - 1].key);
    else if (revealed && ['1', '2', '3', '4'].includes(e.key)) grade(+e.key - 1);
  };
  let off = () => {};
  if (!small) { document.addEventListener('keydown', onKey); off = onCleanup(() => document.removeEventListener('keydown', onKey)); }
  show();
  return () => { stopMic(); off(); };
}

/** Bilan d'une session de cartes. */
export function summaryHtml(s) {
  if (!s.total) return '';
  const list = (rs) => `<ul>${rs.map((r) => `<li>${inline(r.item.q)} <a href="#/module/${r.item.moduleId}">${r.item.emoji} leçon</a></li>`).join('')}</ul>`;
  const others = s.missed.filter((r) => r.conf !== 's');
  return `<p>${s.ok} sur ${s.total} retrouvée${s.ok > 1 ? 's' : ''} du premier coup.</p>
    ${s.sureWrong.length ? `<div class="callout attention"><span class="callout-title">Tu étais sûr, et pourtant…</span>${list(s.sureWrong)}Ces erreurs sont les plus utiles : une fois corrigées avec attention, elles se retiennent souvent mieux que les autres.</div>` : ''}
    ${others.length ? `<details class="card"><summary>${plural(others.length, 'autre carte')} à consolider</summary>${list(others)}</details>` : ''}`;
}

export async function viewRevision(moduleId) {
  const allMods = await getAllModules();
  const { settings } = store.get();

  // Modules inclus : un seul (depuis une leçon), ou la sélection mémorisée, ou par défaut les modules commencés.
  const started = startedModules(allMods).map((m) => m.id);
  const selected = moduleId ? [moduleId] : (settings.reviewModules?.length ? settings.reviewModules : (started.length ? started : [allMods[0].id]));
  const mixed = moduleId ? false : settings.reviewMode !== 'bloc';
  const mods = allMods.filter((m) => selected.includes(m.id));

  const due = dueItems(mods);
  const fresh = mods.flatMap((m) => m.flashcards.map((c) => toItem(m, c))).filter((c) => !stateOf(c));
  const newLeft = newCardsLeft();
  const newCards = mixed ? pickNew(fresh, newLeft) : fresh.slice(0, newLeft);
  // Mode mélangé : révisions et nouvelles cartes de tous les modules choisis, entrelacées.
  // Mode par bloc : module après module.
  const order = Object.fromEntries(allMods.map((m, k) => [m.id, k]));
  const queue = mixed ? interleave([...shuffle(due), ...newCards])
    : [...due, ...newCards].sort((a, b) => order[a.moduleId] - order[b.moduleId]);
  const title = moduleId ? `Réviser : ${mods[0]?.title || moduleId}` : 'Session de révision';
  const write = settings.answerMode === 'ecrit';

  const modeRow = `<div class="select-row">
      <button class="chip ${write ? '' : 'on'}" data-answer="tete">🧠 Répondre de tête</button>
      <button class="chip ${write ? 'on' : ''}" data-answer="ecrit">✍️ Écrire ou dicter</button>
    </div>`;
  const setup = modeRow + (moduleId ? '' : `
    <details class="card" style="margin:12px 0 4px">
      <summary style="cursor:pointer"><strong>Réglages de la session</strong> · ${mixed ? '🔀 mélangée' : '📚 par module'} · ${plural(mods.length, 'module')}</summary>
      <p style="margin-top:10px">Modules inclus${settings.reviewModules ? '' : ' (par défaut : ceux que tu as commencés)'} :</p>
      <div class="select-row">${allMods.map((m) => `<button class="chip ${selected.includes(m.id) ? 'on' : ''}" data-mod="${m.id}">${m.emoji} ${esc(m.title)}</button>`).join('')}</div>
      <div class="select-row">
        <button class="chip ${mixed ? 'on' : ''}" data-mode="mix">🔀 Mélangée (recommandé)</button>
        <button class="chip ${mixed ? '' : 'on'}" data-mode="bloc">📚 Module par module</button>
      </div>
      <p style="font-size:.85rem">En mode mélangé, les cartes des différents modules alternent. C'est plus difficile sur le moment, mais on retient mieux et on apprend à reconnaître de quel sujet relève chaque question.</p>
    </details>`);

  let stop = () => {};
  const redraw = (open) => { stop(); viewRevision(moduleId).then(() => { if (open) app.querySelector('details')?.setAttribute('open', ''); }); };
  const bindSetup = () => {
    app.querySelectorAll('[data-answer]').forEach((b) => b.addEventListener('click', () => {
      store.update((x) => { x.settings.answerMode = b.dataset.answer; }); redraw(false);
    }));
    app.querySelectorAll('[data-mod]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.mod;
      const sel = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
      if (!sel.length) return;
      store.update((x) => { x.settings.reviewModules = sel; }); redraw(true);
    }));
    app.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      store.update((x) => { x.settings.reviewMode = b.dataset.mode; }); redraw(true);
    }));
  };

  if (!queue.length) {
    app.innerHTML = `<h1>${esc(title)}</h1>${setup}<div class="card empty-state"><p style="font-size:2rem">🎉</p>
      <p>Rien à réviser pour l'instant. ${fresh.length ? `Tu as atteint ta limite de ${settings.newPerDay} nouvelles cartes aujourd'hui (modifiable dans les réglages).` : 'Toutes les cartes de ces modules sont à jour.'}</p>
      <p><a href="#/comprendre">Répondre à un « pourquoi ? »</a>, <a href="#/schemas">compléter un schéma</a>, <a href="#/parcours">lire une leçon</a> ou <a href="#/qcm">faire un QCM</a>.</p></div>`;
    bindSetup();
    return;
  }

  app.innerHTML = `<h1>${esc(title)}</h1><div id="cards"></div>`;
  const box = document.getElementById('cards');
  stop = runCards(box, queue, {
    intro: setup, onIntro: bindSetup,
    finish: (s) => {
      box.innerHTML = `<div class="card"><h2 style="margin-top:0">✅ Session terminée</h2>${summaryHtml(s)}
        <div class="actions"><a class="btn primary" href="#/">Tableau de bord</a><a class="btn" href="#/stats">📈 Ma mémoire</a></div></div>`;
      window.scrollTo(0, 0);
    },
  });
}
