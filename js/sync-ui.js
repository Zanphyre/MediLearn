// Carte « Synchronisation » des réglages et petit indicateur du menu.
import * as sync from './sync.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FRIENDLY = {
  over_email_send_rate_limit: "Trop d'e-mails demandés. Réessaie dans une heure.",
  email_address_not_authorized: "Cette adresse n'est pas autorisée. Utilise celle de ton compte Supabase.",
  email_address_invalid: 'Cette adresse e-mail semble incorrecte.',
  otp_expired: 'Ce lien a expiré ou a déjà servi. Demande un nouvel e-mail.',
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
  let sentTo = null; let signedIn = null;
  const draw = (s) => {
    signedIn = s.signedIn;
    if (s.signedIn) {
      el.innerHTML = `<h3>Synchronisation entre appareils</h3>
        <p>Connecté avec <strong>${esc(s.email)}</strong>. Connecte-toi avec la même adresse sur tes autres appareils.</p>
        <p data-state role="status"></p>
        <div class="actions"><button class="btn primary" data-now>🔄 Synchroniser maintenant</button><button class="btn" data-out>Se déconnecter</button></div>`;
      el.querySelector('[data-now]').addEventListener('click', () => sync.sync());
      el.querySelector('[data-out]').addEventListener('click', () => sync.signOut());
      return;
    }
    el.innerHTML = `<h3>Synchronisation entre appareils</h3>
      <p>Retrouve ta progression sur ton Mac et ton téléphone. Pas de mot de passe : tu reçois un lien par e-mail. Ta progression actuelle est conservée et fusionnée.</p>
      <form class="actions sync-form" data-mail><input type="email" required autocomplete="email" placeholder="ton adresse e-mail" aria-label="Adresse e-mail"><button class="btn primary">Recevoir le lien</button></form>
      <div data-paste ${sentTo ? '' : 'hidden'}>
        <p><strong>Sur ordinateur</strong>, clique sur le lien reçu. <strong>Dans l'app installée sur iPhone</strong>, n'ouvre pas le lien : garde le doigt dessus dans l'e-mail, choisis « Copier le lien », puis colle-le ici.</p>
        <form class="actions sync-form" data-link><input type="text" required autocomplete="off" placeholder="colle le lien ici" aria-label="Lien de connexion"><button class="btn">Me connecter</button></form>
      </div>
      <p data-have ${sentTo ? 'hidden' : ''}><button type="button" class="btn">J'ai déjà un lien</button></p>
      <p data-state role="status"></p>`;
    const state = el.querySelector('[data-state]');
    const submit = (form, run) => form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const button = form.querySelector('button'); button.disabled = true; state.textContent = '…';
      try { await run(form.querySelector('input').value.trim()); } catch (err) { state.textContent = `⚠️ ${explain(err)}`; }
      button.disabled = false;
    });
    const showPaste = () => { el.querySelector('[data-paste]').hidden = false; el.querySelector('[data-have]').hidden = true; };
    el.querySelector('[data-have]').addEventListener('click', showPaste);
    submit(el.querySelector('[data-mail]'), async (email) => {
      await sync.sendLink(email);
      sentTo = email; showPaste();
      state.textContent = `📧 E-mail envoyé à ${email}. Pense à regarder dans les indésirables.`;
    });
    submit(el.querySelector('[data-link]'), (link) => sync.signInWithLink(link));
  };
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
