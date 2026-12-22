// Activité Discord — connexion à Discord, commune aux vues.
//
// Hors Discord (pas de frame_id dans l'adresse) : null, la page tourne en aperçu.
// Dans Discord : handshake du SDK, autorisation (scope identify), échange du code
// contre un jeton par token.php, authentification. Le jeton sert ensuite à
// sortie_api.php, qui le vérifie lui-même auprès de Discord.

export function dansDiscord() {
  return new URLSearchParams(location.search).has('frame_id');
}

/**
 * @param {(participants: object[]) => void} surPresents  appelée à chaque arrivée / départ
 * @returns {Promise<null | {sdk, jeton: string, user: object, channelId: string, guildId: string, erreur?: string}>}
 */
export async function connecter(surPresents) {
  if (!dansDiscord()) return null;
  const { DiscordSDK } = await import('./discord-sdk.js');
  const { client_id } = await (await fetch('token.php')).json();
  if (!client_id) throw new Error('application Discord non configurée sur le serveur');
  const sdk = new DiscordSDK(client_id);
  await sdk.ready();
  const base = { sdk, jeton: '', user: null, channelId: sdk.channelId || '', guildId: sdk.guildId || '' };
  // Chaque étape dit son nom en cas d'échec : « autorisation » (Discord, côté portail),
  // « jeton » (token.php : secret, application), « authentification » (Discord).
  const etape = async (nom, f) => {
    try { return await f(); } catch (e) { throw new Error(nom + ' — ' + (e && (e.message || e.code) || e)); }
  };
  try {
    const { code } = await etape('autorisation', () => sdk.commands.authorize({ client_id, response_type: 'code', state: '', prompt: 'none', scope: ['identify'] }));
    const rep = await etape('jeton', async () => {
      const r = await (await fetch('token.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) })).json();
      if (!r.access_token) throw new Error(r.error || 'pas de jeton');
      return r;
    });
    const auth = await etape('authentification', () => sdk.commands.authenticate({ access_token: rep.access_token }));
    base.jeton = rep.access_token;
    base.user = auth.user;
    // Les avatars des présents sont un plus : leur échec ne vaut pas « non identifié ».
    if (surPresents) {
      try {
        const { participants } = await sdk.commands.getActivityInstanceConnectedParticipants();
        surPresents(participants);
        sdk.subscribe('ACTIVITY_INSTANCE_PARTICIPANTS_UPDATE', (e) => surPresents(e.participants));
      } catch (e) { console.warn('Présents :', e); }
    }
  } catch (err) {
    // On reste dans Discord, sans identité : la carte marche, la création non.
    console.warn('Identification Discord :', err);
    base.erreur = err.message || String(err);
  }
  return base;
}

/** Appel authentifié à sortie_api.php (POST JSON, jeton dans le corps). */
// fichier : l'API visée (sortie_api.php par défaut, commandes_api.php pour la vue Commandes).
export async function api(action, jeton, corps = {}, fichier = 'sortie_api.php') {
  const r = await fetch(fichier + '?action=' + encodeURIComponent(action), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...corps, jeton }),
  });
  let j = {};
  try { j = await r.json(); } catch (e) { j = { error: 'Réponse illisible du serveur (' + r.status + ').' }; }
  if (!r.ok && !j.error) j.error = 'Erreur ' + r.status;
  return j;
}

/**
 * Ouvre un lien hors de l'Activité : dans Discord, par le SDK (Discord demande confirmation
 * pour un site inconnu) ; hors Discord, dans un nouvel onglet.
 */
export async function ouvrirLien(ctx, url) {
  if (ctx && ctx.sdk) {
    try { await ctx.sdk.commands.openExternalLink({ url }); return; } catch (e) { console.warn('Lien externe :', e); }
  }
  window.open(url, '_blank', 'noopener');
}
