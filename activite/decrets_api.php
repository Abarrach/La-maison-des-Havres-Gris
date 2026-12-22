<?php
// ============================================================
//  Activité Discord — les décrets du Landsraad (vue « Décrets »)
//
//  Le sondage de la semaine, comme /decret (discord_decret.php, chargé en bibliothèque :
//  DUNE_DECRET_LIB) : on coche les 2 ou 3 décrets que le jeu propose, le bot poste les
//  décrets et le sondage natif de la guilde dans `decret_channel_id`. Un seul par semaine
//  (blocs du mardi, comme la carte). En plus du menu du bot : les votes en cours (nombres
//  par réponse, ce que le sondage montre déjà à tous) et un aperçu avant de publier.
//
//  Remplacer le sondage d'un autre : celui qui l'a lancé, ou un admin. (Le bot accepte
//  aussi « gérer les messages » ; l'Activité ne connaît pas les permissions par salon.)
//
//  POST ?action=etat     {jeton}                 catalogue, semaine, sondage en cours + votes
//  POST ?action=publier  {jeton, decrets[], channel_id}
// ============================================================

define('DUNE_ACTIVITE_API_LIB', true);
require __DIR__ . '/sortie_api.php';             // api_out, api_utilisateur, api_discord, $CFG…
define('DUNE_DECRET_LIB', true);
require_once __DIR__ . '/../discord_decret.php';  // decret_catalogue, decret_publier… (+ dd_discord.php)

// Salon du sondage : decret_channel_id (comme le bot), sinon celui du lancement (/decret tapé
// il y a moins d'une heure), sinon celui de l'Activité, vérifié auprès de Discord.
function dec_salon(array $u, $demande): string {
    global $CFG;
    $fixe = trim((string)($CFG['decret_channel_id'] ?? ''));
    if ($fixe !== '') return $fixe;
    $lan = api_lancement($u['id']);
    if (!empty($lan['channel_id'])) return (string)$lan['channel_id'];
    $id = preg_match('/^\d{15,25}$/', (string)$demande) ? (string)$demande : '';
    if ($id === '') return '';
    [$code, $c] = api_discord('/channels/' . $id, 'Bot ' . ($CFG['bot_token'] ?? ''));
    $guilde = trim((string)($CFG['guild_id'] ?? ''));
    return $code === 200 && ($guilde === '' || (string)($c['guild_id'] ?? '') === $guilde) ? $id : '';
}

function dec_peut_remplacer(array $u, ?array $existant): bool {
    return !$existant || (string)($existant['par_id'] ?? '') === $u['id'] || !empty($u['admin']);
}

/** Le sondage en cours, tel que la page le montre (sans identifiant de qui que ce soit). */
function dec_existant(?array $e, array $cat, array $u): ?array {
    if (!$e) return null;
    return [
        'par' => (string)($e['par'] ?? '?'), 'moi' => (string)($e['par_id'] ?? '') === $u['id'],
        'le' => (string)($e['le'] ?? ''), 'lien' => decret_lien($e),
        'decrets' => array_values(array_filter(array_map(function ($id) use ($cat) { return $cat[$id] ?? null; }, $e['decrets'] ?? []))),
        'votes' => decret_resultats($e),
    ];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') api_out(405, ['error' => 'méthode non permise']);
$action = (string)($_GET['action'] ?? '');
$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) api_out(400, ['error' => 'requête illisible']);
$u = api_utilisateur($in);
$cat = decret_catalogue();
if (!$cat) api_out(503, ['error' => 'Catalogue des décrets absent du serveur (landsraad_decrets.json).']);

if ($action === 'etat') {
    $e = decret_semaine();
    api_out(200, [
        'semaine' => 'semaine du mardi ' . dd_date_fr(dd_reset_courant()),
        'catalogue' => array_values(array_map(function ($d) {
            return ['id' => $d['id'], 'nom' => $d['nom'], 'effet' => $d['effet'], 'emoji' => $d['emoji']];
        }, $cat)),
        'question' => DECRET_QUESTION,
        'reponses' => array_map(function ($r) { return ['emoji' => $r[0], 'texte' => $r[1]]; }, DECRET_REPONSES),
        'existant' => dec_existant($e, $cat, $u),
        'peut_publier' => dec_peut_remplacer($u, $e),
        'moi' => $u['name'],
    ]);
}

// Pour la tuile de l'accueil : sans lire les votes (pas d'appel à Discord).
if ($action === 'resume') {
    $e = decret_semaine();
    api_out(200, ['lance' => (bool)$e, 'par' => $e ? (string)($e['par'] ?? '') : '']);
}

if ($action === 'publier') {
    $choix = [];
    foreach ((array)($in['decrets'] ?? []) as $id) if (is_string($id) && isset($cat[$id]) && !in_array($cat[$id], $choix, true)) $choix[] = $cat[$id];
    if (count($choix) < 2 || count($choix) > 3) api_out(400, ['error' => 'Coche 2 ou 3 décrets, ceux que le jeu propose cette semaine.']);
    // Relu au dernier moment : un autre membre a pu lancer le sondage entre-temps.
    $existant = decret_semaine();
    if (!dec_peut_remplacer($u, $existant)) {
        api_out(409, ['error' => ($existant['par'] ?? 'Quelqu\'un') . ' a déjà lancé le sondage de cette semaine.']);
    }
    if (empty($CFG['bot_token'])) api_out(503, ['error' => 'Bot non configuré sur le serveur.']);
    $salon = dec_salon($u, $in['channel_id'] ?? '');
    if ($salon === '') api_out(400, ['error' => 'Salon introuvable : relance l\'interface depuis un salon de la guilde.']);
    $pub = decret_publier(['id' => $u['id'], 'nom' => $u['name'], 'perm' => 0], $choix, $salon,
        trim((string)($CFG['guild_id'] ?? '')) ?: (string)(api_lancement($u['id'])['guild_id'] ?? ''), $existant);
    if (!$pub['ok']) api_out(502, ['error' => $pub['motif']]);
    api_out(200, ['ok' => true, 'remplace' => (bool)$existant, 'lien' => decret_lien($pub['etat'])]);
}

api_out(400, ['error' => 'action inconnue']);
