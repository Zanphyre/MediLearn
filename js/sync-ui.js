// Carte « Synchronisation » des réglages et petit indicateur du menu.
import * as sync from './sync.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FRIENDLY = {
  over_email_send_rate_limit: "Trop d'e-mails demandés. Réessaie dans une heure.",
  email_address_not_authorized: "Cette adresse n'est pas autorisée. Utilise celle de ton compte Supabase.",
  email_address_invalid: 'Cette adresse e-mail semble incorrecte.',
  code_invalid: "Ce code est incorrect, a expiré ou a déjà servi. Affiche un nouveau code sur l'appareil connecté.",
};
const explain = (e) => FRIENDLY[e.id] || (e instanceof TypeError ? 'Pas de connexion internet.' : e.message);

function ago(iso) {
  if (!iso) return 'jamais';
  const min = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  return `le ${new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`;
}

function describe(s) {
  if (s.phase === 'syncing') return '🔄 Synchronisation en cours…';
  if (s.phase === 'offline') return '📴 Hors ligne : tes révisions partiront dès le retour de la connexion.';
  if (s.phase === 'error') return `⚠️ ${esc(s.error)}`;
  return `✅ Progression synchronisée ${ago(s.lastSync)}.`;
}

/** Remplit la carte des réglages. */
export function mountSyncCard(el) {
  let signedIn = null;
  // Exécute une action en désactivant son bouton, et affiche l'erreur éventuelle.
  const attempt = async (button, state, run) => {
    button.disabled = true; state.textContent = '…';
    try { await run(); } catch (err) { state.textContent = `⚠️ ${explain(err)}`; }
    button.disabled = false;
  };
  const drawSignedIn = (s) => {
    el.innerHTML = `<h3>Synchronisation entre appareils</h3>
      <p>Connecté avec <strong>${esc(s.email)}</strong>.</p>
      <p data-state role="status"></p>
      <div class="actions"><button class="btn primary" data-code>📱 Connecter un autre appareil</button><button class="btn" data-now>🔄 Synchroniser</button><button class="btn" data-out>Se déconnecter</button></div>
      <div data-code-box role="status"></div>`;
    const box = el.querySelector('[data-code-box]');
    const button = el.querySelector('[data-code]');
    button.addEventListener('click', () => attempt(button, box, async () => {
      const code = await sync.createCode();
      box.innerHTML = `<p class="sync-code">${esc(code.slice(0, 4))} ${esc(code.slice(4))}</p>
        <p>Sur l'autre appareil (ou dans l'app installée), ouvre MediLearn, va dans Réglages et tape ce code. Il est valable 10 minutes et ne sert qu'une fois.</p>`;
    }));
    el.querySelector('[data-now]').addEventListener('click', () => sync.sync());
    el.querySelector('[data-out]').addEventListener('click', () => sync.signOut());
  };
  const drawSignedOut = () => {
    el.innerHTML = `<h3>Synchronisation entre appareils</h3>
      <p>Retrouve ta progression sur ton Mac et ton téléphone. Ta progression actuelle est conservée et fusionnée.</p>
      <p><strong>Tu as déjà un appareil connecté ?</strong> Dans ses Réglages, choisis « Connecter un autre appareil », puis tape ici le code affiché.</p>
      <form class="actions sync-form" data-with-code><input type="text" required maxlength="12" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD 2345" aria-label="Code de connexion"><button class="btn primary">Me connecter</button></form>
      <p><strong>C'est ton premier appareil ?</strong> Reçois un lien par e-mail. Il connecte le navigateur où il s'ouvre. Si tu utilises l'app installée, affiche ensuite un code dans ce navigateur et tape-le ici.</p>
      <form class="actions sync-form" data-mail><input type="email" required autocomplete="email" placeholder="ton adresse e-mail" aria-label="Adresse e-mail"><button class="btn">Recevoir le lien</button></form>
      <p data-state role="status"></p>`;
    const state = el.querySelector('[data-state]');
    const onSubmit = (form, run) => form.addEventListener('submit', (e) => {
      e.preventDefault();
      attempt(form.querySelector('button'), state, () => run(form.querySelector('input').value.trim()));
    });
    onSubmit(el.querySelector('[data-with-code]'), (code) => sync.signInWithCode(code));
    onSubmit(el.querySelector('[data-mail]'), async (email) => {
      await sync.sendLink(email);
      state.textContent = `📧 E-mail envoyé à ${email}. Pense à regarder dans les indésirables.`;
    });
  };
  const draw = (s) => { signedIn = s.signedIn; if (signedIn) drawSignedIn(s); else drawSignedOut(); };
  const off = sync.onStatus((s) => {
    if (!el.isConnected && signedIn !== null) { queueMicrotask(() => off()); return; }
    if (s.signedIn !== signedIn) draw(s);
    if (s.signedIn) el.querySelector('[data-state]').innerHTML = describe(s);
    else if (s.phase === 'error') el.querySelector('[data-state]').innerHTML = describe(s);
  });
}

/** Indicateur discret dans le menu (élément #syncStatus, s'il existe). */
export function mountSyncBadge() {
  sync.onStatus((s) => {
    const el = document.getElementById('syncStatus');
    if (!el) return;
    const label = { idle: '✅ Synchronisé', syncing: '🔄 Synchronisation…', offline: '📴 Hors ligne', error: '⚠️ Synchro à vérifier' }[s.phase];
    el.innerHTML = s.signedIn || s.phase === 'error' ? `<a href="#/reglages">${label}</a>` : '<a href="#/reglages">☁️ Activer la synchro</a>';
  });
}
