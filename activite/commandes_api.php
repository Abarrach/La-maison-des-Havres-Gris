<?php
// ============================================================
//  Activité Discord — les commandes de craft (vue « Commandes »)
//
//  Mêmes données que le site (requetes.json, captures dans uploads/) et que le bot
//  (/commande) : une demande créée ou prise ici est la même partout, et son encart
//  dans le salon des commandes est tenu à jour par le bot (discord_helper.php).
//  Mise en page reprise de la page Commandes du site (commandes.html) : même liste de
//  types, 400 caractères de détails, 4 captures au plus.
//
//  Droits : ceux des BOUTONS DU BOT (discord_commande.php), puisqu'on est dans Discord :
//    ✋ prendre    : tout membre, demande à prendre
//    ✅ terminer   : le fabricant, le demandeur ou un admin, demande en cours
//    ↩️ laisser    : le fabricant ou un admin, demande en cours
//    🗑️ supprimer  : le demandeur ou un admin, demande pas terminée (comme le site)
//    📎 captures   : le demandeur ou un admin, demande pas terminée, 4 au total
//  Le demandeur est reconnu à son pseudo du site (compte lié à Discord), à son nom
//  Discord, ou à l'id Discord noté à la création ; le fabricant à l'id noté à la prise.
//
//  GET  ?action=image&f=<img_….jpg>         une capture (uploads/), relayée : l'Activité
//                                            ne voit que son dossier
//  POST ?action=liste    {jeton}            types, qui je suis, demandes avec mes droits
//  POST ?action=resume   {jeton}            à prendre, je fabrique, j'attends (accueil)
//  POST ?action=creer    {jeton, type, notes, images[]}
//  POST ?action=agir     {jeton, id, quoi: prendre|terminer|laisser|supprimer}
//  POST ?action=captures {jeton, id, images[]}
// ============================================================

define('DUNE_ACTIVITE_API_LIB', true);
require __DIR__ . '/sortie_api.php';             // api_out, api_utilisateur, $CFG…
require_once __DIR__ . '/../discord_helper.php';  // requetes.json, encarts du bot

const CMD_NOTES_MAX  = 400;
const CMD_IMAGES_MAX = 4;
const CMD_TERMINEES  = 60;   // terminées renvoyées au plus (les plus récentes)

// Les types de la page du site (commandes.html, et skills.html avant elle) : leur texte
// part tel quel sur Discord et dans l'historique, il ne faut pas en changer un mot.
function cmd_types(): array {
    return [
        ['groupe' => 'Raffinage', 'types' => [
            ['v' => "🌿 Raffinage d'Épice",   'label' => 'Épice'],
            ['v' => '⛏️ Fonte de Minerais',   'label' => 'Fonte de minerais'],
            ['v' => '⚗️ Raffinage Chimique',  'label' => 'Chimique'],
        ]],
        ['groupe' => 'Fabrication', 'types' => [
            ['v' => "🔩 Craft d'Augmentations", 'label' => 'Augmentations'],
            ['v' => "⚔️ Craft d'Armes",         'label' => 'Armes'],
            ['v' => "🛡️ Craft d'Armures",       'label' => 'Armures'],
            ['v' => '🚗 Craft de Véhicules',    'label' => 'Véhicules'],
        ]],
        ['groupe' => 'Schémas', 'types' => [
            ['v' => '📋 Demande de schéma — Pour craft au profit de la guilde', 'label' => 'Je cherche un schéma'],
            ['v' => '🎁 Proposition de schéma — Don aux artisans de la guilde', 'label' => 'Je propose un schéma'],
        ]],
    ];
}

// Page du site citée dans l'encart. L'ancienne adresse redirige vers commandes.html là où
// la page à part est déployée : elle marche donc partout.
function cmd_page_site(): string { return dune_site_base_url() . '/skills.html?tab=requetes'; }

/** Qui suis-je pour les commandes : pseudo du site si le compte est lié, sinon le nom Discord. */
function cmd_moi(array $u): array {
    $pseudo = '';
    $uf = __DIR__ . '/../users_SECURE_9x.json';
    $users = is_file($uf) ? (json_decode((string)@file_get_contents($uf), true) ?: []) : [];
    foreach ($users as $x) {
        if ((string)($x['discord_id'] ?? '') === $u['id']) { $pseudo = (string)($x['user'] ?? ''); break; }
    }
    return ['id' => $u['id'], 'nom' => $u['name'], 'pseudo' => $pseudo,
            'label' => $pseudo !== '' ? $pseudo : $u['name'], 'admin' => !empty($u['admin'])];
}

function cmd_est_demandeur(array $m, array $r): bool {
    $p = (string)($r['player'] ?? '');
    if ((string)($r['creatorDiscordId'] ?? '') !== '' && (string)$r['creatorDiscordId'] === $m['id']) return true;
    if ($p === '') return false;
    return ($m['pseudo'] !== '' && strcasecmp($m['pseudo'], $p) === 0) || strcasecmp($m['nom'], $p) === 0;
}

function cmd_est_fabricant(array $m, array $r): bool {
    $cd = (string)($r['crafterDiscordId'] ?? '');
    $cn = (string)($r['crafterAssigned'] ?? '');
    if ($cd !== '' && $cd === $m['id']) return true;
    return $cn !== '' && (($m['pseudo'] !== '' && strcasecmp($m['pseudo'], $cn) === 0) || strcasecmp($m['nom'], $cn) === 0);
}

function cmd_images(array $r): array {
    $l = is_array($r['images'] ?? null) && $r['images'] ? $r['images'] : (!empty($r['image']) ? [$r['image']] : []);
    return array_values(array_filter(array_map('strval', $l)));
}

/** Une demande telle que la page la reçoit, avec ce que l'appelant peut en faire. */
function cmd_pour_page(array $r, array $m): array {
    $st = (string)($r['status'] ?? 'pending');
    $dem = cmd_est_demandeur($m, $r);
    $fab = cmd_est_fabricant($m, $r);
    $imgs = [];
    foreach (cmd_images($r) as $p) {
        $nom = basename($p);
        if (preg_match('/^[A-Za-z0-9_.-]+\.(jpe?g|png|webp)$/i', $nom)) $imgs[] = 'commandes_api.php?action=image&f=' . rawurlencode($nom);
    }
    return [
        'id' => (string)$r['id'], 'type' => (string)($r['type'] ?? ''), 'player' => (string)($r['player'] ?? ''),
        'notes' => (string)($r['notes'] ?? ''), 'images' => $imgs, 'status' => $st,
        'crafter' => (string)($r['crafterAssigned'] ?? ''), 'discord' => ($r['source'] ?? '') === 'discord',
        'mienne' => $dem, 'artisan' => $fab,
        'droits' => [
            'prendre'   => $st === 'pending',
            'terminer'  => $st === 'progress' && ($fab || $dem || $m['admin']),
            'laisser'   => $st === 'progress' && ($fab || $m['admin']),
            'supprimer' => $st !== 'done' && ($dem || $m['admin']),   // une livrée reste (site et bot de même)
            'captures'  => $st !== 'done' && ($dem || $m['admin']) && count(cmd_images($r)) < CMD_IMAGES_MAX,
        ],
    ];
}

/** Captures envoyées par la page : data-URL d'image, CMD_IMAGES_MAX au plus. */
function cmd_b64(array $in, int $place): array {
    $l = is_array($in['images'] ?? null) ? $in['images'] : [];
    return array_values(array_filter(array_slice($l, 0, max(0, $place)), 'is_string'));
}

// ---- Capture relayée ------------------------------------------------------------
$action = (string)($_GET['action'] ?? '');
if ($action === 'image') {
    $nom = basename((string)($_GET['f'] ?? ''));
    $f = __DIR__ . '/../uploads/' . $nom;
    if (!preg_match('/^[A-Za-z0-9_.-]+\.(jpe?g|png|webp)$/i', $nom) || !is_file($f)) { http_response_code(404); exit; }
    $ext = strtolower(pathinfo($nom, PATHINFO_EXTENSION));
    header('Content-Type: ' . ($ext === 'png' ? 'image/png' : ($ext === 'webp' ? 'image/webp' : 'image/jpeg')));
    header('Content-Length: ' . filesize($f));
    header('Cache-Control: public, max-age=604800');
    readfile($f);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') api_out(405, ['error' => 'méthode non permise']);
$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) api_out(400, ['error' => 'requête illisible']);
$u = api_utilisateur($in);
$m = cmd_moi($u);

// ---- Liste ------------------------------------------------------------------------
if ($action === 'liste') {
    $ouvertes = []; $terminees = []; $nbTerminees = 0;
    foreach (req_toutes() as $r) {
        if (!is_array($r) || empty($r['id'])) continue;
        if (($r['status'] ?? '') === 'done') {
            $nbTerminees++;
            if (count($terminees) < CMD_TERMINEES) $terminees[] = cmd_pour_page($r, $m);
        } else $ouvertes[] = cmd_pour_page($r, $m);
    }
    api_out(200, ['types' => cmd_types(), 'moi' => ['label' => $m['label'], 'admin' => $m['admin']],
                  'demandes' => array_merge($ouvertes, $terminees), 'nb_terminees' => $nbTerminees,
                  'notes_max' => CMD_NOTES_MAX, 'images_max' => CMD_IMAGES_MAX]);
}

// ---- Résumé pour la tuile de l'accueil -------------------------------------------
if ($action === 'resume') {
    $n = ['a_prendre' => 0, 'je_fabrique' => 0, 'j_attends' => 0];
    foreach (req_toutes() as $r) {
        if (!is_array($r) || empty($r['id'])) continue;
        $st = (string)($r['status'] ?? 'pending');
        if ($st === 'pending') $n['a_prendre']++;
        if ($st === 'progress' && cmd_est_fabricant($m, $r)) $n['je_fabrique']++;
        if ($st !== 'done' && cmd_est_demandeur($m, $r)) $n['j_attends']++;
    }
    api_out(200, $n);
}

// ---- Nouvelle demande -------------------------------------------------------------
if ($action === 'creer') {
    $type = (string)($in['type'] ?? '');
    $connus = [];
    foreach (cmd_types() as $g) foreach ($g['types'] as $t) $connus[] = $t['v'];
    if (!in_array($type, $connus, true)) api_out(400, ['error' => 'Choisis le type de demande.']);
    $notes = api_txt($in['notes'] ?? '', CMD_NOTES_MAX, true);
    $imgs = req_enregistrer_images(cmd_b64($in, CMD_IMAGES_MAX), CMD_IMAGES_MAX);

    // Même forme que save.php (addRequete) et le bot (handle_create_submit).
    $req = [
        'id' => uniqid('req_'), 'player' => $m['label'], 'type' => $type, 'notes' => $notes,
        'image' => $imgs[0] ?? null, 'images' => $imgs, 'status' => 'pending',
        'crafterAssigned' => null, 'crafterDiscordId' => null,
        'discordMsgId' => null, 'discordMsgVia' => null,
        'siteUrl' => cmd_page_site(), 'source' => 'discord', 'creatorDiscordId' => $m['id'],
    ];
    if (!prepend_req($req)) api_out(503, ['error' => 'Fichier des commandes occupé ou protégé : réessaie dans un instant.']);

    // L'encart part dans le salon des commandes (le bot ; à défaut l'ancien webhook).
    $post = discord_post_request($req, $req['siteUrl']);
    if ($post && !empty($post['id'])) {
        mutate_req($req['id'], function (&$r) use ($post) { $r['discordMsgId'] = $post['id']; $r['discordMsgVia'] = $post['via']; });
    } else {
        req_log('activité creer : encart non posté (raison=' . ($GLOBALS['discord_last_error'] ?? '?') . ')');
    }
    api_out(200, ['ok' => true, 'id' => $req['id'], 'discord' => (bool)$post, 'images' => count($imgs)]);
}

// ---- Prendre, terminer, laisser, supprimer ---------------------------------------
if ($action === 'agir') {
    $id = (string)($in['id'] ?? '');
    $quoi = (string)($in['quoi'] ?? '');
    $r = $id !== '' ? find_req($id) : null;
    if (!$r) api_out(404, ['error' => 'Cette demande n\'existe plus.']);
    $d = cmd_pour_page($r, $m)['droits'];

    if ($quoi === 'prendre') {
        if (!$d['prendre']) api_out(409, ['error' => ($r['status'] ?? '') === 'progress'
            ? 'Déjà prise en charge par ' . ($r['crafterAssigned'] ?? '?') . '.' : 'Cette demande est déjà terminée.']);
        $maj = mutate_req($id, function (&$x) use ($m) {
            if (($x['status'] ?? 'pending') !== 'pending') return;   // prise entre-temps
            $x['status'] = 'progress'; $x['crafterAssigned'] = $m['label']; $x['crafterDiscordId'] = $m['id'];
        });
        if (!$maj) api_out(503, ['error' => 'Fichier des commandes occupé : réessaie.']);
        if (($maj['crafterDiscordId'] ?? '') !== $m['id']) api_out(409, ['error' => 'Quelqu\'un vient de la prendre : ' . ($maj['crafterAssigned'] ?? '?') . '.']);
        discord_edit_message($maj['discordMsgId'] ?? '', $maj, $maj['siteUrl'] ?? '');
        api_out(200, ['ok' => true]);
    }
    if ($quoi === 'terminer') {
        if (!$d['terminer']) api_out(403, ['error' => 'Réservé au fabricant, au demandeur ou à un admin, sur une demande en cours.']);
        $maj = mutate_req($id, function (&$x) { $x['status'] = 'done'; });
        if (!$maj) api_out(503, ['error' => 'Fichier des commandes occupé : réessaie.']);
        discord_complete_message($maj['discordMsgId'] ?? '', $maj);   // l'encart devient un remerciement
        api_out(200, ['ok' => true]);
    }
    if ($quoi === 'laisser') {
        if (!$d['laisser']) api_out(403, ['error' => 'Seul le fabricant ou un admin peut la laisser.']);
        $maj = mutate_req($id, function (&$x) { $x['status'] = 'pending'; $x['crafterAssigned'] = null; $x['crafterDiscordId'] = null; });
        if (!$maj) api_out(503, ['error' => 'Fichier des commandes occupé : réessaie.']);
        discord_edit_message($maj['discordMsgId'] ?? '', $maj, $maj['siteUrl'] ?? '');
        api_out(200, ['ok' => true]);
    }
    if ($quoi === 'supprimer') {
        if (!$d['supprimer']) api_out(403, ['error' => ($r['status'] ?? '') === 'done' ? 'Une commande livrée ne se supprime plus.' : 'Réservé au demandeur ou à un admin.']);
        $sup = remove_req($id);
        if (!$sup) api_out(503, ['error' => 'Fichier des commandes occupé : réessaie.']);
        if (!empty($sup['discordMsgId'])) discord_delete_message($sup['discordMsgId'], $sup);
        api_out(200, ['ok' => true]);
    }
    api_out(400, ['error' => 'action inconnue']);
}

// ---- Ajouter des captures à une demande ------------------------------------------
if ($action === 'captures') {
    $id = (string)($in['id'] ?? '');
    $r = $id !== '' ? find_req($id) : null;
    if (!$r) api_out(404, ['error' => 'Cette demande n\'existe plus.']);
    if (!cmd_pour_page($r, $m)['droits']['captures']) api_out(403, ['error' => 'Réservé au demandeur ou à un admin, 4 captures au plus.']);
    $imgs = req_enregistrer_images(cmd_b64($in, CMD_IMAGES_MAX - count(cmd_images($r))), CMD_IMAGES_MAX);
    if (!$imgs) api_out(400, ['error' => 'Aucune image lisible.']);
    $maj = mutate_req($id, function (&$x) use ($imgs) {
        $toutes = array_slice(array_merge(cmd_images($x), $imgs), 0, CMD_IMAGES_MAX);
        $x['images'] = $toutes; $x['image'] = $toutes[0];
    });
    if (!$maj) api_out(503, ['error' => 'Fichier des commandes occupé : réessaie.']);
    discord_edit_message($maj['discordMsgId'] ?? '', $maj, $maj['siteUrl'] ?? '');   // la vignette apparaît
    api_out(200, ['ok' => true]);
}

api_out(400, ['error' => 'action inconnue']);
