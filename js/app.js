import * as store from './store.js';
import * as srs from './srs.js';
import { render, inline, extractTerms } from './markdown.js';
import { getIndex, getModule, getAllModules, getSchema, getSchemas } from './content.js';
import { ANIMATIONS, loadAnimation } from './anim/registry.js';
import { mount as mountAnimation } from './anim/engine.js';
import * as sync from './sync.js';
import { mountSyncCard, mountSyncBadge } from './sync-ui.js';

const app = document.getElementById('app');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const cardKey = (moduleId, cardId) => `${moduleId}:${cardId}`;
let cleanup = null; // retire les écouteurs clavier de la vue précédente

/* ---------------- Routeur ---------------- */
const routes = [
  [/^\/$/, viewHome, 'home'],
  [/^\/parcours$/, viewParcours, 'parcours'],
  [/^\/module\/([\w-]+)(?:\/(\w+))?$/, viewModule, 'parcours'],
  [/^\/revision(?:\/([\w-]+))?$/, viewRevision, 'revision'],
  [/^\/qcm(?:\/([\w-]+))?$/, viewQcmRoute, 'qcm'],
  [/^\/cas(?:\/([\w-]+)\/([\w-]+))?$/, viewCasRoute, 'cas'],
  [/^\/schemas$/, viewSchemaList, 'schemas'],
  [/^\/schemas\/([\w.-]+\.svg)$/, viewSchemaExercise, 'schemas'],
  [/^\/flux\/([\w-]+)$/, viewFlux, 'schemas'],
  [/^\/animations$/, viewAnimationList, 'animations'],
  [/^\/animations\/([\w-]+)$/, viewAnimation, 'animations'],
  // Pages « Explorer » (js/explore), chargées à la demande. Une vue peut renvoyer une fonction de nettoyage.
  [/^\/anatomie(?:\/([\w-]+))?$/, explorer('anatomie', 'vueScene'), 'anatomie'],
  [/^\/semiologie(?:\/([\w-]+))?$/, explorer('semiologie', 'vueSigne'), 'semiologie'],
  [/^\/carte(?:\/([\w-]+))?$/, explorer('carte', 'vueConcept'), 'carte'],
  [/^\/glossaire$/, viewGlossaire, 'glossaire'],
  [/^\/methode$/, viewMethode, 'methode'],
  [/^\/reglages$/, viewReglages, 'reglages'],
];

let visite = 0; // évite qu'une page lente à charger remplace la suivante
function explorer(fichier, detail) {
  return async (id) => {
    const n = visite;
    const page = document.createElement('div');
    const mod = await import(`./explore/${fichier}.js`);
    if (n !== visite) return;
    app.replaceChildren(page);
    const fin = await (id ? mod[detail](page, id) : mod.vueListe(page));
    if (typeof fin !== 'function') return;
    if (n === visite) cleanup = fin; else fin();
  };
}

async function router() {
  visite++;
  if (cleanup) { cleanup(); cleanup = null; }
  const path = location.hash.replace(/^#/, '') || '/';
  document.getElementById('sidebar').classList.remove('open');
  for (const [re, view, nav] of routes) {
    const m = path.match(re);
    if (m) {
      document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
      try { await view(...m.slice(1)); } catch (e) { console.error(e); app.innerHTML = `<h1>Oups</h1><p>Impossible de charger cette page : ${esc(e.message)}</p>`; }
      window.scrollTo(0, 0);
      return;
    }
  }
  app.innerHTML = '<h1>Page introuvable</h1><p><a href="#/">Retour au tableau de bord</a></p>';
}
window.addEventListener('hashchange', router);
document.getElementById('menuToggle').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));

/* ---------------- Helpers de progression ---------------- */
function moduleStats(mod) {
  const d = store.get();
  const states = mod.flashcards.map((c) => d.cards[cardKey(mod.id, c.id)]);
  const learned = states.filter(srs.isLearned).length;
  const due = states.filter(srs.isDue).length;
  const mature = states.filter(srs.isMature).length;
  const read = !!d.lessons[mod.id];
  const qcm = d.qcm[mod.id];
  const total = mod.flashcards.length || 1;
  // Score global : 20 % leçon lue, 50 % cartes apprises, 30 % meilleur score QCM
  const pct = Math.round((read ? 20 : 0) + 50 * (learned / total) + 30 * ((qcm?.best || 0) / 100));
  return { learned, due, mature, read, qcm, pct, total: mod.flashcards.length };
}

function progressBar(pct) { return `<div class="progress"><span style="width:${Math.min(100, pct)}%"></span></div>`; }

/* ---------------- Tableau de bord ---------------- */
async function viewHome() {
  const [idx, mods] = [await getIndex(), await getAllModules()];
  const d = store.get();
  const stats = mods.map((m) => ({ m, s: moduleStats(m) }));
  const due = stats.reduce((n, x) => n + x.s.due, 0);
  const learned = stats.reduce((n, x) => n + x.s.learned, 0);
  const totalCards = stats.reduce((n, x) => n + x.s.total, 0);
  const next = stats.find((x) => x.s.pct < 60) || stats[0];
  const newLeft = Math.max(0, d.settings.newPerDay - (d.newToday.date === store.today() ? d.newToday.count : 0));
  const recalls = Object.values(d.cards).filter(srs.isLearned).map(srs.recallToday).filter((x) => x != null);
  const retention = recalls.length ? Math.round((recalls.reduce((a, b) => a + b, 0) / recalls.length) * 100) : null;

  app.innerHTML = `
    <h1>Bonjour 👋</h1>
    <p class="subtitle">${idx.tagline}</p>
    <div class="grid">
      <div class="card stat"><div class="value">${due}</div><div class="label">cartes à réviser aujourd'hui</div></div>
      <div class="card stat"><div class="value">${newLeft}</div><div class="label">nouvelles cartes disponibles aujourd'hui</div></div>
      <div class="card stat"><div class="value">${learned}<span style="font-size:1rem;color:var(--muted)"> / ${totalCards}</span></div><div class="label">cartes apprises</div></div>
      <div class="card stat"><div class="value">${store.streak()} 🔥</div><div class="label">jours d'affilée</div></div>
      <div class="card stat" title="Moyenne, sur les cartes déjà apprises, de la probabilité estimée par FSRS que tu t'en souviennes aujourd'hui."><div class="value">${retention == null ? '–' : `${retention} %`}</div><div class="label">rétention estimée (FSRS)</div></div>
    </div>
    <div class="actions">
      <a class="btn primary" href="#/revision">🃏 Lancer ma session de révision</a>
      <a class="btn" href="#/module/${next.m.id}">${next.m.emoji} Continuer : ${esc(next.m.title)}</a>
    </div>
    <h2>Activité sur 30 jours</h2>
    <div class="card">${activityChart(d.activity)}</div>
    <h2>Progression par module</h2>
    <div class="grid wide">
      ${stats.map(({ m, s }) => `
        <a class="card module-card" href="#/module/${m.id}">
          <h3>${m.emoji} ${esc(m.title)}</h3>
          ${progressBar(s.pct)}
          <div class="meta">${s.pct} % · ${s.read ? 'leçon lue ✓' : 'leçon à lire'} · ${s.learned}/${s.total} cartes${s.qcm ? ` · QCM ${s.qcm.best} %` : ''}${s.due ? ` · <strong>${s.due} à réviser</strong>` : ''}</div>
        </a>`).join('')}
    </div>
    <p class="disclaimer">⚠️ ${idx.disclaimer}</p>`;
}

function activityChart(activity) {
  const days = [];
  for (let i = 29; i >= 0; i--) { const dt = new Date(); dt.setDate(dt.getDate() - i); days.push(dt); }
  const key = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  const vals = days.map((x) => activity[key(x)] || 0);
  const max = Math.max(10, ...vals);
  const w = 600; const h = 120; const bw = w / 30;
  const bars = vals.map((v, i) => {
    const bh = (v / max) * (h - 20);
    return `<rect x="${i * bw + 2}" y="${h - 16 - bh}" width="${bw - 4}" height="${Math.max(bh, v ? 2 : 0)}" rx="2"><title>${days[i].toLocaleDateString('fr-FR')} : ${v}</title></rect>`;
  }).join('');
  const labels = [0, 10, 20, 29].map((i) => `<text x="${i === 0 ? 2 : i === 29 ? w - 2 : i * bw + bw / 2}" y="${h - 2}" text-anchor="${i === 0 ? 'start' : i === 29 ? 'end' : 'middle'}">${days[i].toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</text>`).join('');
  const total = vals.reduce((a, b) => a + b, 0);
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Activité">${bars}${labels}</svg>
    <p style="margin:6px 0 0;color:var(--muted);font-size:.85rem">${total} révisions et réponses sur les 30 derniers jours.</p>`;
}

/* ---------------- Parcours ---------------- */
async function viewParcours() {
  const idx = await getIndex();
  const mods = await getAllModules();
  const byId = Object.fromEntries(mods.map((m) => [m.id, m]));
  app.innerHTML = `
    <h1>Parcours</h1>
    <p class="subtitle">${esc(idx.parcoursIntro)}</p>
    ${idx.parts.map((p) => `
      <h2>${esc(p.title)}</h2>
      <p class="subtitle">${esc(p.description)}</p>
      <div class="grid wide">
        ${p.modules.map((id) => { const m = byId[id]; const s = moduleStats(m); return `
          <a class="card module-card" href="#/module/${m.id}">
            <div class="emoji">${m.emoji}</div>
            <h3>${esc(m.title)}</h3>
            <p>${esc(m.summary)}</p>
            ${progressBar(s.pct)}
            <div class="meta">${m.cursus.map((c) => `<span class="pill">${esc(c)}</span>`).join('')}</div>
          </a>`; }).join('')}
      </div>`).join('')}`;
}

/* ---------------- Module ---------------- */
// Raccourcis vers les pages « Explorer » : [adresse, libellé]
const EXPLORER = {
  cardio: [['anatomie/coeur', '🧍 Le cœur en 3D'], ['anatomie/vaisseaux', '🧍 Les vaisseaux en 3D'], ['semiologie/coeur-normal', '👂 Écouter le cœur'], ['carte/pression-arterielle', '🕸️ Carte : pression artérielle']],
  respiratoire: [['anatomie/respiratoire', '🧍 Les poumons en 3D'], ['semiologie/murmure-vesiculaire', '👂 Écouter les poumons'], ['carte/oxygene', '🕸️ Carte : oxygène']],
  renal: [['anatomie/urinaire', '🧍 L\'appareil urinaire en 3D'], ['semiologie/godet', '👀 Signe du godet'], ['carte/rein', '🕸️ Carte : rein']],
  nerveux: [['anatomie/cerveau', '🧍 Le cerveau en 3D'], ['semiologie/pupilles', '👀 Les pupilles'], ['carte/stress', '🕸️ Carte : stress']],
  digestif: [['anatomie/digestif', '🧍 L\'appareil digestif en 3D'], ['semiologie/ictere', '👀 L\'ictère'], ['carte/foie', '🕸️ Carte : foie']],
  endocrinien: [['anatomie/endocrinien', '🧍 Les glandes en 3D'], ['semiologie/exophtalmie', '👀 L\'exophtalmie'], ['carte/glycemie', '🕸️ Carte : glycémie']],
  locomoteur: [['anatomie/squelette', '🧍 Le squelette en 3D'], ['anatomie/muscles', '🧍 Les muscles en 3D'], ['carte/calcium', '🕸️ Carte : calcium']],
  homeostasie: [['carte/ph', '🕸️ Carte : pH du sang']],
  cellule: [['carte/mitochondrie', '🕸️ Carte : mitochondrie']],
};
async function viewModule(id, tab = 'lecon') {
  const mod = await getModule(id);
  const s = moduleStats(mod);
  const tabs = [['lecon', '📘 Leçon'], ...(mod.physio ? [['physio', '🩻 Physiopathologie']] : []), ['cartes', `🃏 Flashcards (${mod.flashcards.length})`], ['qcm', `✅ QCM (${mod.qcm.length})`], ['cas', `🩺 Cas cliniques (${mod.cases.length})`]];
  app.innerHTML = `
    <div class="breadcrumb"><a href="#/parcours">Parcours</a> › ${esc(mod.title)}</div>
    <h1>${mod.emoji} ${esc(mod.title)}</h1>
    <p class="subtitle">${esc(mod.summary)}</p>
    <div>${mod.cursus.map((c) => `<span class="pill a">${esc(c)}</span>`).join('')}</div>
    ${EXPLORER[id] ? `<div class="select-row">${EXPLORER[id].map(([h, l]) => `<a class="chip" style="text-decoration:none" href="#/${h}">${l}</a>`).join('')}</div>` : ''}
    <nav class="tabs">${tabs.map(([k, l]) => `<a href="#/module/${id}/${k}" class="${k === tab ? 'active' : ''}">${l}</a>`).join('')}</nav>
    <div id="tab"></div>`;
  const el = document.getElementById('tab');
  if (tab === 'lecon') return renderLesson(el, mod, s, false);
  if (tab === 'physio') return renderLesson(el, mod, s, !!mod.physio);
  if (tab === 'cartes') return renderCardList(el, mod);
  if (tab === 'qcm') return runQcm(el, mod.qcm.map((q) => ({ ...q, moduleId: mod.id })), mod.id);
  if (tab === 'cas') return renderCaseList(el, [mod]);
}

function renderLesson(el, mod, s, physio) {
  const headings = [];
  const body = render(physio ? mod.physio : mod.lesson, headings);
  const key = physio ? `${mod.id}:physio` : mod.id;
  const read = !!store.get().lessons[key];
  el.innerHTML = `
    ${headings.length > 2 ? `<div class="toc"><strong>Sommaire</strong><ol>${headings.map((h) => `<li><a href="#" data-goto="${h.id}">${inline(h.text)}</a></li>`).join('')}</ol></div>` : ''}
    <article class="lesson">${body}</article>
    <div class="actions">
      <button class="btn ${read ? '' : 'primary'}" id="markRead">${read ? '✓ Leçon lue' : '✓ Marquer la leçon comme lue'}</button>
      ${!physio && mod.physio ? `<a class="btn" href="#/module/${mod.id}/physio">🩻 Suite : physiopathologie</a>` : ''}
      <a class="btn primary" href="#/revision/${mod.id}">🃏 Réviser les flashcards</a>
      <a class="btn" href="#/module/${mod.id}/qcm">✅ Faire le QCM</a>
    </div>`;
  el.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); document.getElementById(a.dataset.goto)?.scrollIntoView({ behavior: 'smooth' }); }));
  el.querySelector('#markRead').addEventListener('click', (e) => {
    store.update((d) => { d.lessons[key] = { readAt: new Date().toISOString() }; });
    store.logActivity(1);
    e.target.textContent = '✓ Leçon lue'; e.target.classList.remove('primary');
  });
  enhance(el);
}

function renderCardList(el, mod) {
  const d = store.get();
  el.innerHTML = `
    <div class="actions"><a class="btn primary" href="#/revision/${mod.id}">🃏 Réviser ce module</a></div>
    <p class="subtitle">Aperçu de toutes les cartes du module. Pour les apprendre efficacement, utilise la révision : l'app te les représente au bon moment.</p>
    ${mod.flashcards.map((c) => { const st = d.cards[cardKey(mod.id, c.id)]; return `
      <div class="question">
        <div class="q">${inline(c.q)}</div>
        <div class="explanation">${render(c.a)}</div>
        <div style="margin-top:8px">${c.physio ? '<span class="pill">physiopathologie</span>' : ''}${st ? `<span class="pill a">prochaine révision : ${st.due.split('-').reverse().join('/')}</span>` : '<span class="pill">nouvelle</span>'}</div>
      </div>`; }).join('')}`;
  enhance(el);
}

/* ---------------- Améliorations : termes, schémas, zoom ---------------- */
const tooltip = document.getElementById('tooltip');
function enhance(root) {
  root.querySelectorAll('.term').forEach((t) => {
    t.tabIndex = 0;
    const show = () => {
      tooltip.textContent = t.dataset.def; tooltip.hidden = false;
      const r = t.getBoundingClientRect();
      tooltip.style.left = `${Math.min(r.left, window.innerWidth - 340)}px`;
      tooltip.style.top = `${r.bottom + 6}px`;
    };
    t.addEventListener('mouseenter', show); t.addEventListener('focus', show);
    t.addEventListener('click', show);
    t.addEventListener('mouseleave', () => { tooltip.hidden = true; });
    t.addEventListener('blur', () => { tooltip.hidden = true; });
  });
  root.querySelectorAll('.figure:not(.schema) img').forEach((img) => img.addEventListener('click', () => {
    const lb = document.createElement('div'); lb.className = 'lightbox';
    lb.innerHTML = `<img src="${img.src}" alt="${esc(img.alt)}">`;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
  }));
  root.querySelectorAll('.figure.anim-figure').forEach(async (fig) => {
    const box = fig.querySelector('.anim-mount');
    try { mountAnimation(box, await loadAnimation(fig.dataset.anim)); } catch (e) { console.warn(e); box.textContent = 'Animation indisponible.'; }
  });
  root.querySelectorAll('.figure.schema').forEach(async (fig) => {
    try {
      fig.querySelector('.schema-svg').innerHTML = await getSchema(fig.dataset.schema);
      const info = fig.querySelector('.schema-info');
      fig.querySelectorAll('[data-info]').forEach((elx) => elx.addEventListener('click', () => {
        info.classList.remove('empty');
        const title = elx.getAttribute('data-title');
        info.innerHTML = `${title ? `<strong>${esc(title)}</strong> — ` : ''}${inline(elx.getAttribute('data-info'))}`;
      }));
    } catch { fig.querySelector('.schema-svg').textContent = 'Schéma indisponible.'; }
  });
}

/* ---------------- Révision (flashcards) ---------------- */
// Entrelacement : répartit les cartes pour éviter deux cartes du même module à la suite.
function interleave(items) {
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

async function viewRevision(moduleId) {
  const allMods = await getAllModules();
  const d = store.get();
  if (d.newToday.date !== store.today()) store.update((x) => { x.newToday = { date: store.today(), count: 0 }; });
  const newLeft = Math.max(0, d.settings.newPerDay - store.get().newToday.count);

  // Modules inclus : un seul (depuis une leçon), ou la sélection mémorisée, ou par défaut les modules commencés.
  const started = allMods.filter((m) => d.lessons[m.id] || m.flashcards.some((c) => d.cards[cardKey(m.id, c.id)])).map((m) => m.id);
  const selected = moduleId ? [moduleId] : (d.settings.reviewModules?.length ? d.settings.reviewModules : (started.length ? started : [allMods[0].id]));
  const mixed = moduleId ? false : d.settings.reviewMode !== 'bloc';
  const mods = allMods.filter((m) => selected.includes(m.id));

  const due = []; const fresh = [];
  for (const m of mods) {
    for (const c of m.flashcards) {
      const st = d.cards[cardKey(m.id, c.id)];
      const item = { ...c, moduleId: m.id, moduleTitle: m.title, emoji: m.emoji };
      if (!st) fresh.push(item); else if (srs.isDue(st)) due.push(item);
    }
  }
  const newCards = mixed ? pickNew(fresh, newLeft) : fresh.slice(0, newLeft);
  // Mode mélangé : révisions et nouvelles cartes de tous les modules choisis, entrelacées.
  // Mode par bloc : module après module.
  const order = Object.fromEntries(allMods.map((m, k) => [m.id, k]));
  const queue = mixed ? interleave([...due, ...newCards])
    : [...due, ...newCards].sort((a, b) => order[a.moduleId] - order[b.moduleId]);
  const title = moduleId ? `Réviser : ${mods[0].title}` : 'Session de révision';

  const setup = moduleId ? '' : `
    <details class="card" style="margin:12px 0 4px" ${d.settings.reviewModules ? '' : ''}>
      <summary style="cursor:pointer"><strong>Réglages de la session</strong> · ${mixed ? '🔀 mélangée' : '📚 par module'} · ${mods.length} module${mods.length > 1 ? 's' : ''}</summary>
      <p style="margin-top:10px">Modules inclus${d.settings.reviewModules ? '' : ' (par défaut : ceux que tu as commencés)'} :</p>
      <div class="select-row">${allMods.map((m) => `<button class="chip ${selected.includes(m.id) ? 'on' : ''}" data-mod="${m.id}">${m.emoji} ${esc(m.title)}</button>`).join('')}</div>
      <div class="select-row">
        <button class="chip ${mixed ? 'on' : ''}" data-mode="mix">🔀 Mélangée (recommandé)</button>
        <button class="chip ${mixed ? '' : 'on'}" data-mode="bloc">📚 Module par module</button>
      </div>
      <p style="font-size:.85rem">En mode mélangé, les cartes des différents modules alternent. C'est plus difficile sur le moment, mais on retient mieux et on apprend à reconnaître de quel sujet relève chaque question.</p>
    </details>`;
  const bindSetup = () => {
    app.querySelectorAll('[data-mod]').forEach((b) => b.addEventListener('click', () => {
      let sel = [...selected];
      sel = sel.includes(b.dataset.mod) ? sel.filter((x) => x !== b.dataset.mod) : [...sel, b.dataset.mod];
      if (!sel.length) return;
      store.update((x) => { x.settings.reviewModules = sel; });
      viewRevision().then(() => app.querySelector('details')?.setAttribute('open', ''));
    }));
    app.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      store.update((x) => { x.settings.reviewMode = b.dataset.mode; });
      viewRevision().then(() => app.querySelector('details')?.setAttribute('open', ''));
    }));
  };

  if (cleanup) { cleanup(); cleanup = null; }
  if (!queue.length) {
    app.innerHTML = `<h1>${esc(title)}</h1>${setup}<div class="card empty-state"><p style="font-size:2rem">🎉</p>
      <p>Rien à réviser pour l'instant. ${fresh.length ? `Tu as atteint ta limite de ${d.settings.newPerDay} nouvelles cartes aujourd'hui (modifiable dans les réglages).` : 'Toutes les cartes de ces modules sont à jour.'}</p>
      <p><a href="#/schemas">Compléter un schéma</a>, <a href="#/parcours">lire une leçon</a> ou <a href="#/qcm">faire un QCM</a>.</p></div>`;
    bindSetup();
    return;
  }

  let i = 0; let revealed = false; let done = 0;
  const total = queue.length;
  const show = () => {
    if (i >= queue.length) {
      app.innerHTML = `<h1>${esc(title)}</h1><div class="card empty-state"><p style="font-size:2rem">✅</p><p>Session terminée : ${done} révisions.</p>
        <p><a class="btn primary" href="#/">Tableau de bord</a></p></div>`;
      return;
    }
    const c = queue[i];
    const st = store.get().cards[cardKey(c.moduleId, c.id)];
    app.innerHTML = `
      <h1>${esc(title)}</h1>
      ${done === 0 && !revealed ? setup : ''}
      <p class="subtitle">${Math.min(done, total)} / ${total} · ${st ? `révision · probabilité de t'en souvenir : ${Math.round((srs.recallToday(st) || 0) * 100)} %` : 'nouvelle carte'}</p>
      ${progressBar((done / total) * 100)}
      <div class="flashcard">
        <div class="fc-module">${c.emoji} ${esc(c.moduleTitle)}</div>
        <div class="fc-q">${inline(c.q)}</div>
        ${revealed ? `<div class="fc-a">${render(c.a)}</div>` : ''}
      </div>
      ${revealed ? `<div class="grade">${srs.GRADES.map((g, gi) => `<button class="btn ${g.key}" data-g="${gi}">${g.label}<small>${srs.previewLabel(st, gi)}</small></button>`).join('')}</div>
        <p class="kbd-hint">Raccourcis : 1 2 3 4</p>`
        : `<div class="actions" style="justify-content:center"><button class="btn primary" id="reveal">Afficher la réponse</button></div><p class="kbd-hint">Essaie de répondre de tête avant de retourner la carte. Raccourci : espace</p>`}
      <p class="kbd-hint"><a href="#/module/${c.moduleId}">Revoir la leçon</a></p>`;
    enhance(app);
    bindSetup();
    app.querySelector('#reveal')?.addEventListener('click', () => { revealed = true; show(); });
    app.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => grade(+b.dataset.g)));
  };
  const grade = (g) => {
    const c = queue[i];
    const k = cardKey(c.moduleId, c.id);
    const wasNew = !store.get().cards[k];
    store.update((x) => {
      x.cards[k] = srs.schedule(x.cards[k], g);
      if (wasNew) x.newToday.count += 1;
    });
    store.logActivity(1);
    if (g === 0) queue.push(c); else done++;
    i++; revealed = false; show();
  };
  const onKey = (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (!revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); revealed = true; show(); }
    else if (revealed && ['1', '2', '3', '4'].includes(e.key)) grade(+e.key - 1);
  };
  document.addEventListener('keydown', onKey);
  cleanup = () => document.removeEventListener('keydown', onKey);
  show();
}

/* ---------------- QCM ---------------- */
async function viewQcmRoute(moduleId) {
  const idx = await getIndex();
  const mods = await getAllModules();
  if (moduleId === 'melange') {
    const pool = shuffle(mods.flatMap((m) => m.qcm.map((q) => ({ ...q, moduleId: m.id, moduleTitle: m.title })))).slice(0, 15);
    app.innerHTML = '<h1>QCM : mélange de tous les modules</h1><div id="tab"></div>';
    return runQcm(document.getElementById('tab'), pool, null);
  }
  if (moduleId) { location.hash = `#/module/${moduleId}/qcm`; return; }
  const d = store.get();
  app.innerHTML = `
    <h1>QCM</h1>
    <p class="subtitle">Format inspiré des EDN : une ou plusieurs réponses justes par question. Se tester est plus efficace que relire (effet de test).</p>
    <div class="actions"><a class="btn primary" href="#/qcm/melange">🔀 15 questions mélangées (tous modules)</a></div>
    <div class="grid wide">${mods.map((m) => `
      <a class="card module-card" href="#/module/${m.id}/qcm"><h3>${m.emoji} ${esc(m.title)}</h3>
      <p>${m.qcm.length} questions${d.qcm[m.id] ? ` · meilleur score ${d.qcm[m.id].best} %` : ''}</p></a>`).join('')}</div>`;
}

function runQcm(el, questions, moduleId) {
  const qs = shuffle(questions);
  const answered = new Map();
  el.innerHTML = qs.map((q, qi) => {
    const multi = q.answer.length > 1;
    return `<div class="question" data-qi="${qi}">
      ${q.moduleTitle ? `<div class="hint">${esc(q.moduleTitle)}</div>` : ''}
      <div class="q">${qi + 1}. ${inline(q.q)}</div>
      <div class="hint">${multi ? 'Plusieurs réponses possibles' : 'Une ou plusieurs réponses possibles'}</div>
      ${q.options.map((o, oi) => `<label class="option"><input type="checkbox" value="${oi}"> <span>${String.fromCharCode(65 + oi)}. ${inline(o)}</span></label>`).join('')}
      <div class="actions"><button class="btn primary" data-check="${qi}">Valider</button></div>
      <div class="fb"></div>
    </div>`;
  }).join('') + '<div id="qcmResult"></div>';

  el.querySelectorAll('[data-check]').forEach((btn) => btn.addEventListener('click', () => {
    const qi = +btn.dataset.check; const q = qs[qi];
    const box = el.querySelector(`[data-qi="${qi}"]`);
    const chosen = [...box.querySelectorAll('input:checked')].map((x) => +x.value);
    if (!chosen.length) return;
    const ok = chosen.length === q.answer.length && chosen.every((c) => q.answer.includes(c));
    box.querySelectorAll('.option').forEach((opt, oi) => {
      opt.querySelector('input').disabled = true;
      const isAns = q.answer.includes(oi); const picked = chosen.includes(oi);
      if (isAns && picked) opt.classList.add('correct');
      else if (!isAns && picked) opt.classList.add('wrong');
      else if (isAns) opt.classList.add('missed');
    });
    btn.remove();
    box.querySelector('.fb').innerHTML = `<div class="explanation"><strong>${ok ? '✅ Juste' : '❌ Pas tout à fait'}</strong> — réponse : ${q.answer.map((a) => String.fromCharCode(65 + a)).join(', ')}<br>${inline(q.explication || '')}</div>`;
    answered.set(qi, ok);
    store.logActivity(1);
    if (answered.size === qs.length) {
      const score = Math.round(([...answered.values()].filter(Boolean).length / qs.length) * 100);
      if (moduleId) store.update((d) => { const p = d.qcm[moduleId] || { best: 0, attempts: 0 }; d.qcm[moduleId] = { best: Math.max(p.best, score), last: score, attempts: p.attempts + 1 }; });
      const cls = score >= 80 ? 'good' : score >= 50 ? 'mid' : 'bad';
      el.querySelector('#qcmResult').innerHTML = `<div class="result-banner ${cls}">Score : ${score} % (${[...answered.values()].filter(Boolean).length}/${qs.length})${score < 80 ? ' — relis les explications, puis refais le QCM dans quelques jours.' : ' — bravo !'}</div>
        <div class="actions"><button class="btn" id="again">🔁 Recommencer</button></div>`;
      el.querySelector('#again').addEventListener('click', () => runQcm(el, questions, moduleId));
      el.querySelector('#qcmResult').scrollIntoView({ behavior: 'smooth' });
    }
  }));
}

/* ---------------- Cas cliniques (dossiers progressifs) ---------------- */
async function viewCasRoute(moduleId, caseId) {
  if (moduleId && caseId) {
    const mod = await getModule(moduleId);
    const cas = mod.cases.find((c) => c.id === caseId);
    return runCase(mod, cas);
  }
  const mods = await getAllModules();
  app.innerHTML = `<h1>Cas cliniques</h1>
    <p class="subtitle">Des « dossiers progressifs » simplifiés, comme aux EDN : une histoire de patient qui se dévoile étape par étape. Ils relient l'anatomie, la physiologie et les médicaments.</p><div id="tab"></div>`;
  renderCaseList(document.getElementById('tab'), mods);
}

function renderCaseList(el, mods) {
  const d = store.get();
  const items = mods.flatMap((m) => m.cases.map((c) => ({ m, c })));
  if (!items.length) { el.innerHTML = '<p class="empty-state">Pas encore de cas pour ce module.</p>'; return; }
  el.innerHTML = `<div class="grid wide">${items.map(({ m, c }) => { const st = d.cases[`${m.id}:${c.id}`]; return `
    <a class="card module-card" href="#/cas/${m.id}/${c.id}"><div class="emoji">🩺</div><h3>${esc(c.titre)}</h3>
    <p>${m.emoji} ${esc(m.title)} · ${c.etapes.length} étapes</p>
    <div class="meta">${st ? `meilleur score : ${st.best} %` : 'pas encore fait'}</div></a>`; }).join('')}</div>`;
}

function runCase(mod, cas) {
  let step = 0; let good = 0;
  const show = () => {
    const done = step >= cas.etapes.length;
    const e = cas.etapes[step];
    app.innerHTML = `
      <div class="breadcrumb"><a href="#/cas">Cas cliniques</a> › ${esc(cas.titre)}</div>
      <h1>🩺 ${esc(cas.titre)}</h1>
      <p class="subtitle">${mod.emoji} ${esc(mod.title)} · ${done ? 'terminé' : `étape ${step + 1} / ${cas.etapes.length}`}</p>
      <div class="case-context lesson">${render(cas.contexte)}</div>
      <div id="steps"></div>`;
    const steps = document.getElementById('steps');
    cas.etapes.slice(0, step).forEach((p) => { steps.innerHTML += `<div class="question">${p.contexte ? `<div class="lesson">${render(p.contexte)}</div>` : ''}<div class="q">${inline(p.q)}</div><div class="explanation">${p.answer.map((a) => `✔︎ ${inline(p.options[a])}`).join('<br>')}<br><br>${inline(p.explication)}</div></div>`; });
    if (done) {
      const score = Math.round((good / cas.etapes.length) * 100);
      store.update((d) => { const p = d.cases[`${mod.id}:${cas.id}`] || { best: 0, attempts: 0 }; d.cases[`${mod.id}:${cas.id}`] = { best: Math.max(p.best, score), last: score, attempts: p.attempts + 1 }; });
      steps.innerHTML += `<div class="result-banner ${score >= 80 ? 'good' : score >= 50 ? 'mid' : 'bad'}">Cas terminé : ${good}/${cas.etapes.length} étapes réussies (${score} %).</div>
        ${cas.conclusion ? `<div class="callout retenir"><span class="callout-title">À retenir</span>${render(cas.conclusion)}</div>` : ''}
        <div class="actions"><a class="btn" href="#/cas">Autres cas</a><a class="btn" href="#/module/${mod.id}">Revoir la leçon</a></div>`;
      enhance(app);
      return;
    }
    const div = document.createElement('div');
    div.className = 'question';
    div.innerHTML = `${e.contexte ? `<div class="lesson">${render(e.contexte)}</div>` : ''}<div class="q">${inline(e.q)}</div><div class="hint">Une ou plusieurs réponses possibles</div>
      ${e.options.map((o, oi) => `<label class="option"><input type="checkbox" value="${oi}"> <span>${String.fromCharCode(65 + oi)}. ${inline(o)}</span></label>`).join('')}
      <div class="actions"><button class="btn primary" id="check">Valider</button></div><div class="fb"></div>`;
    steps.appendChild(div);
    enhance(app);
    div.querySelector('#check').addEventListener('click', (ev) => {
      const chosen = [...div.querySelectorAll('input:checked')].map((x) => +x.value);
      if (!chosen.length) return;
      const ok = chosen.length === e.answer.length && chosen.every((c) => e.answer.includes(c));
      if (ok) good++;
      div.querySelectorAll('.option').forEach((opt, oi) => {
        opt.querySelector('input').disabled = true;
        const isAns = e.answer.includes(oi); const picked = chosen.includes(oi);
        opt.classList.add(isAns && picked ? 'correct' : !isAns && picked ? 'wrong' : isAns ? 'missed' : 'x');
      });
      store.logActivity(1);
      div.querySelector('.fb').innerHTML = `<div class="explanation"><strong>${ok ? '✅ Juste' : '❌ Pas tout à fait'}</strong><br>${inline(e.explication)}</div>
        <div class="actions"><button class="btn primary" id="next">${step + 1 < cas.etapes.length ? 'Étape suivante →' : 'Voir le bilan'}</button></div>`;
      ev.target.remove();
      div.querySelector('#next').addEventListener('click', () => { step++; show(); window.scrollTo(0, document.body.scrollHeight); });
    });
  };
  show();
}


/* ---------------- Schémas à compléter ---------------- */
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9⁺⁻₂ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const cleanTitle = (t) => t.replace(/^\d+\.\s*/, '');
// Partie « essentielle » d'un titre : sans parenthèses ni complément après un tiret.
const coreTitle = (t) => cleanTitle(t).replace(/\(.*?\)/g, '').split(/\s[—–:]\s/).map((x) => x.trim()).filter(Boolean);

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

// Réponse tapée de mémoire : tolère les accents, les fautes de frappe et les réponses partielles mais significatives.
function matches(input, title) {
  const x = norm(input); if (!x) return false;
  const targets = [cleanTitle(title), ...coreTitle(title)].map(norm).filter(Boolean);
  return targets.some((t) => x === t || levenshtein(x, t) <= Math.max(1, Math.floor(t.length * 0.2))
    || (x.length >= 4 && t.includes(x) && x.length >= t.length * 0.45)
    || (t.length >= 3 && x.includes(t)));
}

async function viewSchemaList() {
  const [{ schemas, flux }, mods] = [await getSchemas(), await getAllModules()];
  const byId = Object.fromEntries(mods.map((m) => [m.id, m]));
  const d = store.get();
  const score = (k) => d.schemas[k] ? `meilleur score : ${d.schemas[k].best} %` : 'pas encore fait';
  app.innerHTML = `
    <h1>✏️ Schémas à compléter</h1>
    <p class="subtitle">Les légendes disparaissent : à toi de les replacer, en choisissant dans une liste ou, plus difficile, de mémoire. Puis reconstitue les grands flux dans le bon ordre. Associer une image et un mot, en allant les chercher dans ta mémoire, est l'une des façons les plus efficaces de retenir.</p>
    <h2>Légendes à replacer</h2>
    <div class="grid wide">${schemas.map((x) => { const m = byId[x.module]; return `
      <a class="card module-card" href="#/schemas/${x.file}"><h3>${esc(x.titre)}</h3><p>${m.emoji} ${esc(m.title)}</p><div class="meta">${score(x.file)}</div></a>`; }).join('')}</div>
    <h2>Flux à reconstituer</h2>
    <div class="grid wide">${flux.map((x) => { const m = byId[x.module]; return `
      <a class="card module-card" href="#/flux/${x.id}"><h3>${esc(x.titre)}</h3><p>${m.emoji} ${esc(m.title)} · ${x.etapes.length} étapes</p><div class="meta">${score('flux:' + x.id)}</div></a>`; }).join('')}</div>`;
}

function saveScore(key, score) {
  store.update((d) => { const p = d.schemas[key] || { best: 0, attempts: 0 }; d.schemas[key] = { best: Math.max(p.best, score), last: score, attempts: p.attempts + 1, lastDate: store.today() }; });
  store.logActivity(1);
}

async function viewSchemaExercise(file, mode) {
  const { schemas } = await getSchemas();
  const meta = schemas.find((x) => x.file === file) || { titre: file };
  mode = mode || store.get().settings.schemaMode || 'liste';
  app.innerHTML = `
    <div class="breadcrumb"><a href="#/schemas">Schémas à compléter</a> › ${esc(meta.titre)}</div>
    <h1>✏️ ${esc(meta.titre)}</h1>
    <div class="select-row">
      <button class="chip ${mode === 'liste' ? 'on' : ''}" data-m="liste">Choisir dans une liste</button>
      <button class="chip ${mode === 'memoire' ? 'on' : ''}" data-m="memoire">De mémoire (plus difficile)</button>
    </div>
    <figure class="figure schema"><div class="schema-svg" id="svgbox"></div></figure>
    <div id="answers"></div>
    <div class="actions"><button class="btn primary" id="check">Vérifier</button>${meta.module ? `<a class="btn" href="#/module/${meta.module}">Revoir la leçon</a>` : ''}</div>
    <div id="result"></div>`;
  app.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    store.update((x) => { x.settings.schemaMode = b.dataset.m; });
    viewSchemaExercise(file, b.dataset.m);
  }));
  const box = document.getElementById('svgbox');
  box.innerHTML = await getSchema(file);
  const svg = box.querySelector('svg');
  const groups = [...svg.querySelectorAll('[data-title]')];
  const items = shuffle(groups.map((g) => ({ g, title: g.getAttribute('data-title') })));
  const NS = 'http://www.w3.org/2000/svg';
  items.forEach((it, k) => {
    it.n = k + 1;
    it.g.querySelectorAll('text').forEach((t) => { t.style.visibility = 'hidden'; t.classList.add('hidden-label'); });
    let x; let y;
    const anchor = it.g.getAttribute('data-anchor');
    if (anchor) [x, y] = anchor.split(',').map(Number);
    else { const b = it.g.getBBox(); x = b.x + b.width / 2; y = b.y + b.height / 2; }
    const badge = document.createElementNS(NS, 'g');
    badge.setAttribute('class', 'badge'); badge.style.cursor = 'pointer';
    badge.innerHTML = `<circle cx="${x}" cy="${y}" r="14" fill="#111827" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#fff" font-family="system-ui">${it.n}</text>`;
    badge.addEventListener('click', () => document.getElementById(`ans${it.n}`)?.focus());
    svg.appendChild(badge); it.badge = badge;
  });
  const options = shuffle(items.map((it) => cleanTitle(it.title)));
  const sorted = [...items].sort((a, b) => a.n - b.n);
  document.getElementById('answers').innerHTML = `<div class="question">${sorted.map((it) => `
    <label class="option" style="align-items:center"><strong style="min-width:28px">${it.n}.</strong>
      ${mode === 'liste'
        ? `<select id="ans${it.n}" style="flex:1;font:inherit;padding:6px;border-radius:8px;border:1px solid var(--border);background:var(--panel);color:var(--text)"><option value="">— choisir —</option>${options.map((o) => `<option>${esc(o)}</option>`).join('')}</select>`
        : `<input id="ans${it.n}" type="search" autocomplete="off" placeholder="Nom de l'élément ${it.n}" style="flex:1;max-width:none">`}
      <span class="fbk" id="fb${it.n}" style="flex:1"></span></label>`).join('')}</div>`;

  document.getElementById('check').addEventListener('click', () => {
    let ok = 0;
    for (const it of sorted) {
      const v = document.getElementById(`ans${it.n}`).value;
      const good = mode === 'liste' ? v === cleanTitle(it.title) : matches(v, it.title);
      if (good) ok++;
      it.badge.querySelector('circle').setAttribute('fill', good ? '#15803d' : '#c2410c');
      const row = document.getElementById(`ans${it.n}`).closest('.option');
      row.classList.remove('correct', 'wrong'); row.classList.add(good ? 'correct' : 'wrong');
      document.getElementById(`fb${it.n}`).innerHTML = good ? '✓' : `→ <strong>${esc(cleanTitle(it.title))}</strong>`;
    }
    svg.querySelectorAll('.hidden-label').forEach((t) => { t.style.visibility = 'visible'; });
    const score = Math.round((ok / sorted.length) * 100);
    saveScore(file, score);
    const cls = score >= 80 ? 'good' : score >= 50 ? 'mid' : 'bad';
    document.getElementById('result').innerHTML = `<div class="result-banner ${cls}">${ok} / ${sorted.length} légendes justes (${score} %)</div>
      <div class="question"><div class="q">Les explications</div>${sorted.map((it) => `<p><strong>${it.n}. ${esc(cleanTitle(it.title))}</strong> — ${inline(it.g.getAttribute('data-info'))}</p>`).join('')}</div>
      <div class="actions"><button class="btn" id="retry">🔁 Recommencer (nouvel ordre)</button><a class="btn" href="#/schemas">Autres schémas</a></div>`;
    document.getElementById('retry').addEventListener('click', () => viewSchemaExercise(file, mode));
    document.getElementById('result').scrollIntoView({ behavior: 'smooth' });
  });
}

async function viewFlux(id) {
  const { flux } = await getSchemas();
  const f = flux.find((x) => x.id === id);
  let order = shuffle(f.etapes.map((t, k) => ({ t, k })));
  while (f.etapes.length > 2 && order.every((o, i) => o.k === i)) order = shuffle(order);
  let checked = false;
  const draw = () => {
    app.innerHTML = `
      <div class="breadcrumb"><a href="#/schemas">Schémas à compléter</a> › Flux</div>
      <h1>🔁 ${esc(f.titre)}</h1>
      <p class="subtitle">Remets les étapes dans l'ordre avec les flèches, puis vérifie.</p>
      <div class="question">${order.map((o, i) => `
        <div class="option ${checked ? (o.k === i ? 'correct' : 'wrong') : ''}" style="align-items:center;cursor:default">
          <strong style="min-width:28px">${i + 1}.</strong><span style="flex:1">${esc(o.t)}</span>
          ${checked ? (o.k === i ? '✓' : `<small>→ position ${o.k + 1}</small>`) : `<button class="btn" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Monter">↑</button><button class="btn" data-down="${i}" ${i === order.length - 1 ? 'disabled' : ''} aria-label="Descendre">↓</button>`}
        </div>`).join('')}</div>
      <div class="actions">${checked ? '<button class="btn" id="retry">🔁 Recommencer</button><a class="btn" href="#/schemas">Autres exercices</a>' : '<button class="btn primary" id="check">Vérifier</button>'}<a class="btn" href="#/module/${f.module}">Revoir la leçon</a></div>
      <div id="result"></div>`;
    app.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.up; [order[i - 1], order[i]] = [order[i], order[i - 1]]; draw(); }));
    app.querySelectorAll('[data-down]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.down; [order[i + 1], order[i]] = [order[i], order[i + 1]]; draw(); }));
    app.querySelector('#check')?.addEventListener('click', () => {
      checked = true; draw();
      const ok = order.filter((o, i) => o.k === i).length;
      const score = Math.round((ok / order.length) * 100);
      saveScore(`flux:${f.id}`, score);
      document.getElementById('result').innerHTML = `<div class="result-banner ${score >= 80 ? 'good' : score >= 50 ? 'mid' : 'bad'}">${ok} / ${order.length} étapes à la bonne place (${score} %)</div>
        <div class="callout retenir"><span class="callout-title">Le bon ordre</span><ol>${f.etapes.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></div>`;
    });
    app.querySelector('#retry')?.addEventListener('click', () => viewFlux(id));
  };
  draw();
}

/* ---------------- Animations ---------------- */
async function viewAnimationList() {
  const mods = await getAllModules();
  const byId = Object.fromEntries(mods.map((m) => [m.id, m]));
  const d = store.get();
  const status = (id) => { const a = d.animations?.[id]; if (!a) return 'pas encore vue'; return a.best != null ? `vue · quiz ${a.best} %` : 'vue'; };
  const order = mods.map((m) => m.id);
  const groups = order.map((mid) => [mid, ANIMATIONS.filter((a) => a.module === mid)]).filter(([, l]) => l.length);
  app.innerHTML = `
    <h1>🎬 Animations</h1>
    <p class="subtitle">Les mécanismes les plus importants, en mouvement. Chaque animation se regarde étape par étape (lecture, pause, curseur), parfois en comparant la situation normale à une maladie ou à l'effet d'un médicament, puis se termine par une question pour vérifier que tu as compris. Tu les retrouves aussi dans les leçons.</p>
    ${groups.map(([mid, list]) => `
      <h2>${byId[mid].emoji} ${esc(byId[mid].title)}</h2>
      <div class="grid wide">${list.map((a) => `
        <a class="card module-card" href="#/animations/${a.id}"><h3>${esc(a.titre)}</h3><div class="meta">${status(a.id)}</div></a>`).join('')}</div>`).join('')}`;
}

async function viewAnimation(id) {
  const meta = ANIMATIONS.find((a) => a.id === id);
  if (!meta) { app.innerHTML = '<h1>Animation introuvable</h1><p><a href="#/animations">Toutes les animations</a></p>'; return; }
  const mod = (await getIndex()).modules.find((m) => m.id === meta.module);
  const k = ANIMATIONS.indexOf(meta);
  const prev = ANIMATIONS[k - 1]; const next = ANIMATIONS[k + 1];
  app.innerHTML = `
    <div class="breadcrumb"><a href="#/animations">Animations</a> › ${esc(meta.titre)}</div>
    <h1>🎬 ${esc(meta.titre)}</h1>
    <p class="subtitle">${mod ? `${mod.emoji} ${esc(mod.title)} · ` : ''}Appuie sur ▶ (ou la barre d'espace). Les flèches ← → passent d'une étape à l'autre.</p>
    <div class="figure anim-figure"><div id="animBox"></div></div>
    <div class="actions">
      ${mod ? `<a class="btn" href="#/module/${mod.id}">📘 Revoir la leçon</a>` : ''}
      ${prev ? `<a class="btn" href="#/animations/${prev.id}">← ${esc(prev.titre)}</a>` : ''}
      ${next ? `<a class="btn" href="#/animations/${next.id}">${esc(next.titre)} →</a>` : ''}
    </div>`;
  mountAnimation(document.getElementById('animBox'), await loadAnimation(id));
  document.getElementById('animBox').focus({ preventScroll: true });
}

/* ---------------- Glossaire ---------------- */
async function viewGlossaire() {
  const mods = await getAllModules();
  const map = new Map();
  for (const m of mods) for (const t of extractTerms(m.lesson + (m.physio || ""))) {
    const k = t.term.toLowerCase();
    if (!map.has(k)) map.set(k, { ...t, mod: m });
  }
  const all = [...map.values()].sort((a, b) => a.term.localeCompare(b.term, 'fr'));
  app.innerHTML = `<h1>Glossaire</h1><p class="subtitle">${all.length} termes médicaux rencontrés dans les leçons.</p>
    <input type="search" id="q" placeholder="Rechercher un terme…" autofocus><dl class="glossary-list" id="list"></dl>`;
  const list = document.getElementById('list');
  const draw = (f = '') => {
    const n = f.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    list.innerHTML = all.filter((t) => (t.term + ' ' + t.def).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(n))
      .map((t) => `<dt>${esc(t.term)}</dt><dd>${esc(t.def)} <a class="src" href="#/module/${t.mod.id}">${t.mod.emoji} ${esc(t.mod.title)}</a></dd>`).join('') || '<p class="empty-state">Aucun terme trouvé.</p>';
  };
  document.getElementById('q').addEventListener('input', (e) => draw(e.target.value));
  draw();
}

/* ---------------- Méthode ---------------- */
async function viewMethode() {
  const md = await fetch('content/methode.md').then((r) => r.text());
  app.innerHTML = `<article class="lesson">${render(md)}</article>`;
  enhance(app);
}

/* ---------------- Réglages ---------------- */
function viewReglages() {
  const d = store.get();
  app.innerHTML = `
    <h1>Réglages</h1>
    <div class="card" id="syncCard"></div>
    <div class="card" style="margin-top:16px">
      <h3>Nouvelles cartes par jour</h3>
      <p>Commence doucement (10 à 20 par jour) : chaque nouvelle carte génère des révisions les jours suivants.</p>
      <div class="actions"><input type="number" id="npd" min="0" max="100" value="${d.settings.newPerDay}"><button class="btn primary" id="saveNpd">Enregistrer</button></div>
    </div>
    <div class="card" style="margin-top:16px">
      <h3>Rétention visée</h3>
      <p>L'algorithme FSRS programme chaque carte au moment où la probabilité de t'en souvenir tombe à ce niveau. Plus il est haut, plus les révisions sont fréquentes. 90 % est un bon équilibre.</p>
      <div class="select-row">${[0.85, 0.9, 0.95].map((r) => `<button class="chip ${Math.abs((d.settings.retention || 0.9) - r) < 0.001 ? 'on' : ''}" data-ret="${r}">${Math.round(r * 100)} %</button>`).join('')}</div>
    </div>
    <div class="card" style="margin-top:16px">
      <h3>Sauvegarde de la progression</h3>
      <p>Ta progression est enregistrée dans ce navigateur. Un export de temps en temps te garde une copie de secours. Si la synchronisation est active, importer un fichier ou tout réinitialiser s'applique à tous tes appareils.</p>
      <div class="actions">
        <button class="btn" id="export">⬇️ Exporter (JSON)</button>
        <label class="btn">⬆️ Importer<input type="file" id="import" accept="application/json" hidden></label>
        <button class="btn" id="reset" style="border-color:var(--red);color:var(--red)">Tout réinitialiser</button>
      </div>
      <p id="msg"></p>
    </div>
    <div class="card" style="margin-top:16px">
      <h3>Installer l'app</h3>
      <p>Sur Mac avec Safari : menu <strong>Fichier › Ajouter au Dock</strong>. Avec Chrome : icône d'installation dans la barre d'adresse. Sur iPhone : bouton Partager › <strong>Sur l'écran d'accueil</strong>. L'app fonctionne ensuite hors ligne.</p>
    </div>`;
  mountSyncCard(document.getElementById('syncCard'));
  const msg = document.getElementById('msg');
  app.querySelectorAll('[data-ret]').forEach((b) => b.addEventListener('click', () => {
    store.update((x) => { x.settings.retention = +b.dataset.ret; });
    srs.setRetention(+b.dataset.ret);
    viewReglages();
  }));
  document.getElementById('saveNpd').addEventListener('click', () => {
    const v = Math.max(0, Math.min(100, +document.getElementById('npd').value || 0));
    store.update((x) => { x.settings.newPerDay = v; });
    msg.textContent = '';
    document.getElementById('saveNpd').textContent = 'Enregistré ✓';
  });
  document.getElementById('export').addEventListener('click', () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `medilearn-progression-${store.today()}.json`; a.click();
  });
  document.getElementById('import').addEventListener('change', async (e) => {
    try { store.importJSON(await e.target.files[0].text()); msg.textContent = 'Progression importée ✓'; } catch (err) { msg.textContent = `Erreur : ${err.message}`; }
  });
  document.getElementById('reset').addEventListener('click', () => {
    const b = document.getElementById('reset');
    if (b.dataset.confirm) { store.reset(); msg.textContent = 'Progression réinitialisée.'; delete b.dataset.confirm; b.textContent = 'Tout réinitialiser'; }
    else { b.dataset.confirm = '1'; b.textContent = 'Clique encore pour confirmer'; }
  });
}

/* ---------------- Démarrage ---------------- */
srs.setRetention(store.get().settings.retention);
store.subscribe((d, reason) => {
  srs.setRetention(d.settings.retention);
  // Progression reçue d'un autre appareil : on rafraîchit les pages de suivi, jamais un exercice en cours.
  if (reason !== 'remote' || !/^#?\/?(parcours|animations|schemas|reglages)?$/.test(location.hash)) return;
  if (document.activeElement?.id === 'npd') return; // réglage en cours de saisie
  const y = window.scrollY;
  router().then(() => window.scrollTo(0, y));
});
sync.init();
mountSyncBadge();
router();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
