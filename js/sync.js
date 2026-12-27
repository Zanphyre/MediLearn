// Synchronisation de la progression entre appareils (Supabase, sans bibliothèque).
//
// L'app écrit toujours d'abord en local et reste utilisable hors ligne. Ce module compare la
// progression locale à la dernière version commune avec le serveur (state.base) : la différence
// est la file d'attente des envois. Elle survit donc à une coupure ou à une fermeture de l'app.
import * as store from './store.js';
import { flatten, assign, mergeEntry, same, sectionOf, WRITE_ONCE } from './sync-merge.js';
import { SUPABASE_URL, SUPABASE_KEY } from './sync-config.js';

const SESSION = 'medilearn:session';
const STATE = 'medilearn:sync';
const TOUCHED = 'medilearn:touched';
const BACKUP = 'medilearn:avant-synchro';
const PUSH_DELAY = 1500;
const RETRY_DELAY = 60000;
const BATCH = 1000;

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const uid = () => crypto.randomUUID();

/* ---------------- État affiché ---------------- */
const listeners = new Set();
let status = { phase: 'idle', error: null }; // idle | syncing | offline | error
export function onStatus(fn) { listeners.add(fn); fn(getStatus()); return () => listeners.delete(fn); }
export function getStatus() {
  const s = read(SESSION);
  return { ...status, signedIn: !!s, email: s?.email || null, lastSync: read(STATE)?.lastSync || null };
}
function setStatus(phase, error = null) {
  status = { phase, error };
  listeners.forEach((l) => l(getStatus()));
}

/* ---------------- Connexion ---------------- */
class ApiError extends Error { constructor(message, code, id) { super(message); this.code = code; this.id = id; } }

async function call(path, body, token) {
  const res = await fetch(SUPABASE_URL + path, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(json?.msg || json?.message || json?.error_description || `Erreur ${res.status}`, res.status, json?.error_code || json?.code);
  return json;
}

const claims = (jwt) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

function saveSession(t) {
  const c = claims(t.access_token);
  write(SESSION, { access: t.access_token, refresh: t.refresh_token, exp: c.exp, userId: c.sub, email: c.email });
}

/** Envoie l'e-mail de connexion. */
export function sendLink(email) {
  const back = location.origin + location.pathname;
  return call(`/auth/v1/otp?redirect_to=${encodeURIComponent(back)}`, { email, create_user: true });
}

/** Extrait le jeton d'un lien de connexion collé, même réécrit par une messagerie. */
export function parseLink(text) {
  let t = String(text).trim();
  for (let i = 0; i < 3; i++) { try { t = decodeURIComponent(t); } catch { break; } }
  t = t.replace(/&amp;/g, '&');
  const access = t.match(/access_token=([\w.-]+)/)?.[1]; const refresh = t.match(/refresh_token=([\w.-]+)/)?.[1];
  if (access && refresh) return { access_token: access, refresh_token: refresh };
  const token = t.match(/[?&]token(?:_hash)?=([\w-]+)/)?.[1];
  return token ? { token_hash: token, type: t.match(/[?&]type=(\w+)/)?.[1] || 'email' } : null;
}

/**
 * Connexion avec le lien collé dans l'app. Indispensable sur iPhone : le lien de l'e-mail
 * s'ouvre dans Safari, dont le stockage est séparé de l'app posée sur l'écran d'accueil.
 */
export async function signInWithLink(text) {
  const p = parseLink(text);
  if (!p) throw new Error('Ce texte ne contient pas de lien de connexion.');
  saveSession(p.access_token ? p : await call('/auth/v1/verify', p));
  await sync();
}

export async function signOut() {
  const s = read(SESSION);
  localStorage.removeItem(SESSION);
  setStatus('idle');
  if (s) await call('/auth/v1/logout?scope=local', {}, s.access).catch(() => {});
}

/** Retour depuis le lien de l'e-mail : les jetons arrivent dans l'adresse, on les en retire aussitôt. */
function consumeRedirect() {
  const h = location.hash;
  if (!/^#(?:.*&)?(access_token|error_code|error)=/.test(h)) return;
  history.replaceState(null, '', `${location.pathname}${location.search}#/reglages`);
  const p = new URLSearchParams(h.slice(1));
  if (p.get('access_token')) {
    try { saveSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token') }); } catch { setStatus('error', 'Lien de connexion illisible.'); }
  } else setStatus('error', 'Ce lien de connexion a expiré ou a déjà servi. Demande un nouvel e-mail.');
}

async function accessToken() {
  const s = read(SESSION);
  if (s.exp * 1000 > Date.now() + 60000) return s.access;
  try {
    const t = await call('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh });
    if (!read(SESSION)) throw new ApiError('Déconnecté', 0, 'signed_out'); // déconnexion pendant l'appel
    saveSession(t);
    return t.access_token;
  } catch (e) {
    if (e instanceof ApiError && [400, 401, 403].includes(e.code)) {
      localStorage.removeItem(SESSION);
      throw new ApiError('Ta connexion a expiré : reconnecte-toi pour reprendre la synchronisation. Ta progression reste sur cet appareil.', e.code, 'expired');
    }
    throw e;
  }
}

/* ---------------- Échange avec le serveur ---------------- */
// Les entrées écrites une seule fois n'ont pas besoin d'être recopiées dans la base commune.
const compact = (key, v) => (WRITE_ONCE.has(sectionOf(key)) && v != null ? 1 : v ?? null);
const unchanged = (key, base, v) => (WRITE_ONCE.has(sectionOf(key)) ? (base == null) === (v == null) : same(base, v));

function loadState(userId) {
  const s = read(STATE);
  if (s?.userId === userId) return s;
  if (!localStorage.getItem(BACKUP)) localStorage.setItem(BACKUP, store.exportJSON());
  return { userId, device: s?.device || uid(), cursor: 0, base: {}, inflight: null, erase: false, lastSync: null };
}

const localTime = (key, touched) => touched[key] || Date.parse(store.get().updatedAt) || 0;

function pending(state) {
  const local = flatten(store.get());
  const defaults = flatten(store.defaults());
  const touched = read(TOUCHED) || {};
  const out = [];
  for (const [key, value] of local) {
    const b = state.base[key];
    if (b ? unchanged(key, b.v, value) : defaults.has(key) && same(defaults.get(key), value)) continue;
    out.push({ key, value, mtime: localTime(key, touched), rev: b?.rev ?? 0 });
  }
  for (const [key, b] of Object.entries(state.base)) {
    if (!local.has(key) && b.v !== null) out.push({ key, value: null, mtime: localTime(key, touched), rev: b.rev });
  }
  return out;
}

let applying = false;
function applyRows(state, rows) {
  const touched = read(TOUCHED) || {};
  const sent = state.inflight;
  const local = flatten(store.get());
  const changes = [];
  for (const row of rows) {
    // Le serveur confirme avoir reçu notre dernier envoi : il devient la version commune.
    const got = sent && row.ack === sent.id && row.key in sent.values;
    const base = got ? sent.values[row.key] : state.base[row.key]?.v;
    const mine = local.get(row.key) ?? null;
    const merged = mergeEntry(row.key, base, mine, row.value, { localNewer: localTime(row.key, touched) > row.mtime, erase: state.erase });
    if (!same(merged, mine)) changes.push([row.key, merged]);
    if (row.value === null && merged === null) delete state.base[row.key];
    else state.base[row.key] = { v: compact(row.key, row.value), rev: row.rev };
  }
  if (changes.length) {
    applying = true;
    try { store.applyRemote((d) => changes.forEach(([k, v]) => assign(d, k, v))); } finally { applying = false; }
  }
}

async function exchange() {
  const session = read(SESSION);
  if (!session) return;
  const token = await accessToken();
  store.reloadIfStale();
  const state = loadState(session.userId);
  for (let round = 0; round < 50; round++) {
    // Un envoi resté sans réponse : on relit d'abord le serveur pour savoir s'il était arrivé.
    const recovering = !!state.inflight || (round === 0 && state.cursor === 0);
    const all = recovering ? [] : pending(state);
    const changes = all.slice(0, BATCH);
    if (round > 0 && !recovering && !changes.length) break;
    if (changes.length) {
      state.inflight = { id: uid(), values: Object.fromEntries(changes.map((c) => [c.key, compact(c.key, c.value)])) };
      write(STATE, state);
    }
    const erasing = state.erase;
    const res = await call('/rest/v1/rpc/sync_progress', { p_device: state.device, p_push: state.inflight?.id || '', p_cursor: state.cursor, p_changes: changes }, token);
    if (read(SESSION)?.userId !== session.userId) return; // déconnexion pendant l'échange
    store.reloadIfStale();
    state.erase = erasing || !!read(STATE)?.erase; // remise à zéro faite pendant l'échange
    applyRows(state, res.rows);
    state.cursor = res.cursor;
    state.inflight = null;
    if (erasing && !recovering && all.length <= BATCH) state.erase = false;
    state.lastSync = new Date().toISOString();
    write(STATE, state);
  }
}

let running = null; let again = false; let timer = null;
/** Lance une synchronisation (une seule à la fois, tous onglets confondus). */
export function sync() {
  if (!read(SESSION)) return Promise.resolve();
  if (running) { again = true; return running; }
  clearTimeout(timer); timer = null;
  setStatus('syncing');
  const locked = navigator.locks ? navigator.locks.request('medilearn-sync', exchange) : exchange();
  running = locked.then(() => setStatus('idle'), (e) => {
    if (e.id === 'signed_out') return setStatus('idle');
    const offline = !(e instanceof ApiError) && (e instanceof TypeError || !navigator.onLine);
    if (!offline) console.error('Synchronisation', e);
    setStatus(offline ? 'offline' : 'error', offline ? null : e.message);
    if (e.id !== 'expired') schedule(RETRY_DELAY);
  }).finally(() => {
    running = null;
    if (again) { again = false; schedule(0); }
  });
  return running;
}
function schedule(delay) {
  if (timer || !read(SESSION)) return;
  timer = setTimeout(() => { timer = null; sync(); }, delay);
}

/* ---------------- Démarrage ---------------- */
// Sections fusionnées sans comparer les dates de modification.
const TIMELESS = new Set([...WRITE_ONCE, 'cards', 'activity', 'newToday']);
let snapshot = null;
function onChange(data, reason) {
  const now = flatten(data);
  if (!applying) {
    // Date de modification de chaque élément, pour départager deux appareils.
    const touched = read(TOUCHED) || {};
    for (const key of new Set([...now.keys(), ...snapshot.keys()])) {
      if (!TIMELESS.has(sectionOf(key)) && JSON.stringify(now.get(key)) !== snapshot.get(key)) touched[key] = Date.now();
    }
    write(TOUCHED, touched);
    if (reason === 'replace') {
      const state = read(STATE);
      if (state) write(STATE, { ...state, erase: true });
    }
    if (running) again = true;
    else if (read(SESSION)) { clearTimeout(timer); timer = null; schedule(PUSH_DELAY); }
  }
  snapshot = serialize(now);
}
const serialize = (map) => new Map([...map].filter(([k]) => !TIMELESS.has(sectionOf(k))).map(([k, v]) => [k, JSON.stringify(v)]));

export function init() {
  consumeRedirect();
  snapshot = serialize(flatten(store.get()));
  store.subscribe(onChange);
  window.addEventListener('online', () => sync());
  // À l'ouverture on récupère, à la fermeture on envoie ce qui attend.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' || timer) sync(); });
  sync();
}
