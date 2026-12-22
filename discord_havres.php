<?php
// ============================================================
//  COMMANDE DISCORD /havres — tout le bot derrière une seule commande
//
//  /havres   réponse PRIVÉE (visible du seul membre) : un menu en boutons.
//    🧭 Ouvrir l'interface  → l'Activité (activite/), sur son écran d'accueil :
//                             carte DD, sorties à venir, nouvelle activité.
//                             Montré seulement si `activite_sorties` est activé.
//    📅 🛠️ 🏜️ 🔎 🏛️ ❓       → REJOUENT les commandes existantes (/sortie creer,
//                             /commande creer, /carte, /objet, /decret, /aide).
//                             Activité active : sortie, commande et décrets ouvrent
//                             leur vue (leur commande le fait d'elle-même), Fiche
//                             objet et Carte DD aussi (le bouton le fait : tapées,
//                             /objet et /carte restent des réponses rapides du bot).
//
//  Rejouer = réécrire l'interaction du bouton en interaction de commande, puis la
//  confier au handler de cette commande par la table du dispatcher
//  ($DISPATCH_FICHIERS + detect_route()). Même code, mêmes droits, même réponse que
//  si le membre avait tapé la commande : rien n'est recopié ici, et une commande qui
//  évolue évolue aussi dans le menu. Discord accepte d'un bouton les mêmes réponses
//  que d'une commande (message 4, attente 5, formulaire 9, Activité 12) ; seule
//  exception : un formulaire ne peut pas répondre par un autre formulaire, d'où
//  l'objet demandé AVANT (havres_saisie:objet) et jamais après.
//
//  Ajouter une famille au menu = une ligne dans havres_familles(). Elle doit
//  correspondre à une commande que detect_route() sait router.
//
//  Appelé par le dispatcher racine (discord_interactions.php), qui a déjà vérifié la
//  signature Ed25519. Test : php tools/test_havres.php (DUNE_HAVRES_LIB).
// ============================================================

const HAVRES_PREFIXE = 'havres:';         // boutons du menu
const HAVRES_SAISIE  = 'havres_saisie:';  // formulaire d'une famille qui demande un texte

/**
 * Les familles du menu, dans l'ordre des boutons.
 *   cmd / sub : la commande rejouée (sous-commande facultative)
 *   saisie    : nom de l'option texte à demander d'abord (formulaire), si la commande en exige une
 */
function havres_familles(): array {
    return [
        'sortie'   => ['label' => 'Nouvelle sortie',   'emoji' => '📅', 'cmd' => 'sortie',   'sub' => 'creer'],
        'commande' => ['label' => 'Commandes de craft','emoji' => '🛠️', 'cmd' => 'commande', 'sub' => 'creer'],
        'carte'    => ['label' => 'Carte DD',          'emoji' => '🏜️', 'cmd' => 'carte'],
        'objet'    => ['label' => 'Fiche objet',       'emoji' => '🔎', 'cmd' => 'objet', 'saisie' => 'nom',
                       'titre' => 'Fiche objet', 'question' => 'Quel objet ?', 'exemple' => 'Ceinture Elohim, Fusil laser…'],
        'decret'   => ['label' => 'Décrets',           'emoji' => '🏛️', 'cmd' => 'decret'],
        'aide'     => ['label' => 'Aide',              'emoji' => '❓', 'cmd' => 'aide'],
    ];
}

/** Le menu (données d'une réponse de type 4). */
function havres_menu(array $CFG): array {
    $base = rtrim(trim((string)($CFG['site_url'] ?? '')) ?: 'https://havresgris.ddns.net', '/');
    $activite = !empty($CFG['activite_sorties']);
    $lignes = [];
    $haut = [];
    if ($activite) $haut[] = ['type' => 2, 'style' => 1, 'label' => "Ouvrir l'interface", 'emoji' => ['name' => '🧭'], 'custom_id' => HAVRES_PREFIXE . 'ui'];
    $haut[] = ['type' => 2, 'style' => 5, 'label' => 'Le site', 'emoji' => ['name' => '🌐'], 'url' => $base . '/'];
    $lignes[] = ['type' => 1, 'components' => $haut];
    $boutons = [];
    foreach (havres_familles() as $id => $f) {
        $boutons[] = ['type' => 2, 'style' => 2, 'label' => $f['label'], 'emoji' => ['name' => $f['emoji']], 'custom_id' => HAVRES_PREFIXE . $id];
    }
    foreach (array_chunk($boutons, 3) as $rang) $lignes[] = ['type' => 1, 'components' => $rang];

    $desc = ($activite
            ? "🧭 **Ouvrir l'interface** : tout en grand, dans Discord : carte du Désert profond, sorties à venir, commandes de craft, fiches objets, décrets du Landsraad.\n"
            . "Les autres boutons ouvrent directement leur page (l'aide répond ici)."
            : "Les boutons lancent la commande du bot, comme si tu l'avais tapée.");
    return [
        'flags'      => 64,
        'embeds'     => [[
            'title'       => '🏛️ Havres Gris — tout le bot',
            'description' => $desc,
            'color'       => 0xC89210,
            'footer'      => ['text' => 'Les commandes habituelles (/sortie, /objet…) marchent toujours.'],
        ]],
        'components' => $lignes,
    ];
}

/** Le formulaire d'une famille qui demande un texte (données d'une réponse de type 9). */
function havres_formulaire(string $id): ?array {
    $f = havres_familles()[$id] ?? null;
    if (!$f || empty($f['saisie'])) return null;
    return [
        'custom_id'  => HAVRES_SAISIE . $id,
        'title'      => $f['titre'] ?? $f['label'],
        'components' => [[
            'type' => 1,
            'components' => [[
                'type' => 4, 'custom_id' => 'saisie', 'style' => 1, 'label' => $f['question'] ?? $f['label'],
                'placeholder' => $f['exemple'] ?? '', 'required' => true, 'min_length' => 2, 'max_length' => 100,
            ]],
        ]],
    ];
}

/** Le texte saisi dans un formulaire (premier champ). */
function havres_valeur_saisie(array $body): string {
    foreach ($body['data']['components'] ?? [] as $rang) {
        foreach ($rang['components'] ?? [] as $c) {
            if (($c['custom_id'] ?? '') === 'saisie') return trim((string)($c['value'] ?? ''));
        }
        // Formulaires récents : composant « libellé » (type 18) qui porte le champ.
        if (($rang['component']['custom_id'] ?? '') === 'saisie') return trim((string)($rang['component']['value'] ?? ''));
    }
    return '';
}

/**
 * L'interaction du bouton (ou du formulaire) réécrite en interaction de COMMANDE.
 * Tout le reste est gardé tel quel (id, token, membre, salon, guilde, application) :
 * le handler répond à la vraie interaction, Discord ne voit pas la différence.
 * null = famille inconnue.
 */
function havres_rejouer(array $body, string $id, string $saisie = ''): ?array {
    $f = havres_familles()[$id] ?? null;
    if (!$f) return null;
    $opts = [];
    if (!empty($f['saisie'])) $opts[] = ['type' => 3, 'name' => $f['saisie'], 'value' => $saisie];
    $data = ['type' => 1, 'name' => $f['cmd']];
    if (!empty($f['sub']))  $data['options'] = [['type' => 1, 'name' => $f['sub'], 'options' => $opts]];
    elseif ($opts)          $data['options'] = $opts;
    $b = $body;
    unset($b['message']);   // une commande n'a pas de message d'origine
    $b['type'] = 2;
    $b['data'] = $data;
    return $b;
}

function havres_log(string $m) {
    if (function_exists('dispatcher_log')) dispatcher_log('havres : ' . $m);
}

function havres_repondre(int $type, ?array $data = null) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data === null ? ['type' => $type] : ['type' => $type, 'data' => $data], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function havres_prive(string $texte) {
    havres_repondre(4, ['content' => $texte, 'flags' => 64]);
}

// Banc d'essai (tools/test_havres.php) : les fonctions seules, sans routage.
if (defined('DUNE_HAVRES_LIB')) return;

// ============================================================
//  ROUTAGE — $CFG, $body, $raw viennent du dispatcher
// ============================================================
$type = (int)($body['type'] ?? 0);
$rejoue = null;

// ---- /havres : le menu ---------------------------------------------------------
if ($type === 2) havres_repondre(4, havres_menu($CFG));

// ---- Un bouton du menu -----------------------------------------------------------
if ($type === 3) {
    $cid = (string)($body['data']['custom_id'] ?? '');
    $id  = strpos($cid, HAVRES_PREFIXE) === 0 ? substr($cid, strlen(HAVRES_PREFIXE)) : '';

    if ($id === 'ui') {
        // Un menu posté avant qu'on coupe l'Activité garde son bouton : on le dit.
        if (empty($CFG['activite_sorties'])) havres_prive("L'interface n'est pas activée sur ce serveur. Les autres boutons du menu marchent toujours.");
        havres_log('ouvrir l\'interface');
        define('DUNE_SORTIE_LIB', true);
        require __DIR__ . '/epice/discord_sortie.php';   // activite_lancer() : note le lancement, répond type 12
        activite_lancer($body, 'accueil');
    }

    // Familles qui ont leur vue dans l'Activité et dont la commande tapée reste une réponse
    // rapide du bot (/objet nom:…, /carte) : le bouton ouvre la vue. Les autres (sortie,
    // commande, decret) ouvrent déjà l'Activité d'elles-mêmes quand on les rejoue.
    $vues = ['objet' => 'objets', 'carte' => 'carte'];
    if (isset($vues[$id]) && !empty($CFG['activite_sorties'])) {
        havres_log('ouvrir la vue ' . $vues[$id]);
        define('DUNE_SORTIE_LIB', true);
        require __DIR__ . '/epice/discord_sortie.php';
        activite_lancer($body, $vues[$id]);
    }

    if ($form = havres_formulaire($id)) havres_repondre(9, $form);
    $rejoue = havres_rejouer($body, $id);
    if (!$rejoue) havres_prive('Bouton inconnu : relance `/havres`.');
}

// ---- Le formulaire d'une famille qui demande un texte (objet) ------------------
if ($type === 5) {
    $cid = (string)($body['data']['custom_id'] ?? '');
    $id  = strpos($cid, HAVRES_SAISIE) === 0 ? substr($cid, strlen(HAVRES_SAISIE)) : '';
    $rejoue = havres_rejouer($body, $id, havres_valeur_saisie($body));
    if (!$rejoue) havres_prive('Formulaire inconnu : relance `/havres`.');
}

if (!$rejoue) havres_prive('Action inconnue : relance `/havres`.');

// ---- Rejouer la commande : le handler lit $body, $raw et $type dans ce scope -----
$route = detect_route($rejoue);
if ($route === null || $route === 'havres' || !isset($DISPATCH_FICHIERS[$route])) {
    havres_log('commande rejouée non routable : ' . ($rejoue['data']['name'] ?? '?'));
    havres_prive('Cette fonction n\'est pas disponible ici.');
}
havres_log('rejoue /' . $rejoue['data']['name'] . ' → ' . $route);
$body = $rejoue;
$raw  = json_encode($rejoue, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
$type = 2;
require __DIR__ . $DISPATCH_FICHIERS[$route];
exit;
