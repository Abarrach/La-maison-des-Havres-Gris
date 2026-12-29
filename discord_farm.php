<?php
// ============================================================
//  Boutons du sondage et du partage d'un farm ponctuel (epice/farm_partage.php)
//    farm:<filière>.<choix>:<id>    la réponse d'un participant (sans filière : sondage des premiers jours)
//    farm:recup:<id>                « J'ai récupéré ma part », sous le partage publié
//    farm:voir:<id>                 ouvre la page du partage dans Discord
//  Appelé par le dispatcher (discord_interactions.php), qui a vérifié la signature.
// ============================================================

require_once __DIR__ . '/epice/farm_partage.php';

function farm_repondre(array $r) {
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($r, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function farm_prive(string $t) { farm_repondre(['type' => 4, 'data' => ['content' => $t, 'flags' => 64]]); }

[, $choix, $id] = array_pad(explode(':', (string)($body['data']['custom_id'] ?? ''), 3), 3, '');
$p = farm_trouver($id);
if (!$p) farm_prive("Ce partage n'existe plus.");

if ($choix === 'voir') {
    if (empty($CFG['activite_sorties'])) farm_prive("L'interface n'est pas activée sur ce serveur.");
    define('DUNE_SORTIE_LIB', true);
    require __DIR__ . '/epice/discord_sortie.php';
    activite_lancer($body, 'farm', $id);
}

$uid = (string)($body['member']['user']['id'] ?? $body['user']['id'] ?? '');

// Le joueur dit qu'il s'est servi : le message se met à jour, la case se coche dans la page.
if ($choix === 'recup') {
    $refus = '';
    $ok = farm_modifier(function (&$d) use ($id, $uid, &$refus, &$p) {
        if (empty($d[$id]['publie'])) { $refus = "Ce partage n'est pas publié."; return false; }
        $x = $d[$id]; $vois = farm_responsables($x, ' ou ');
        $l = array_column(($x['fige']['calcul'] ?? farm_calcul($x))['lignes'], null, 'id')[$uid] ?? null;
        if (!$l) { $refus = "Tu n'es pas dans ce partage. Une erreur ? Vois avec $vois."; return false; }
        if (!array_filter($l['part'])) { $refus = "Tu as donné ta part : rien à récupérer."; return false; }
        if ($e = $x['recupere'][$uid] ?? null) { $refus = "C'est déjà noté" . (is_array($e) ? ' depuis le <t:' . strtotime($e['le']) . ':f>, par ' . part_md($e['par']) : '') . ". Une erreur ? Vois avec $vois."; return false; }
        $d[$id]['recupere'][$uid] = ['le' => date('c'), 'par' => $l['nom']];
        $p = $d[$id];
    });
    if ($refus !== '') farm_prive($refus);
    if (!$ok) farm_prive('Réponse non enregistrée. Réessaie dans quelques secondes.');
    // Sans `embeds` : les images du message restent en place.
    farm_repondre(['type' => 7, 'data' => farm_message_publie($p) ?? farm_message($p, farm_calcul($p))]);
}

[$fil, $choix] = strpos($choix, '.') ? explode('.', $choix, 2) : [FARM_TYPES[$p['type']]['filieres'][0], $choix];
if (!in_array($fil, farm_filieres($p), true) || !isset(farm_options($p, $fil)[$choix])) farm_prive("Ce choix n'est pas proposé pour cette récolte.");

// Tout est relu sous verrou : le partage a pu être publié ou corrigé depuis l'affichage.
$refus = '';
$ok = farm_modifier(function (&$d) use ($id, $uid, $fil, $choix, &$refus, &$p) {
    if (!isset($d[$id])) { $refus = "Ce partage n'existe plus."; return false; }
    if (!empty($d[$id]['publie'])) { $refus = 'Le partage est déjà publié. Vois avec ' . farm_responsables($d[$id], ' ou ') . ' pour changer ta part.'; return false; }
    if (!in_array($uid, array_column($d[$id]['gens'], 'id'), true)) { $refus = 'Seuls les participants répondent. Tu y étais ? Demande à ' . farm_responsables($d[$id], ' ou ') . " de t'ajouter."; return false; }
    $d[$id]['votes'][$uid][$fil] = $choix;
    // La personne change d'avis après une correction faite pour elle : son choix l'emporte.
    unset($d[$id]['corr'][$uid][$fil]);
    $p = $d[$id];
});
if ($refus !== '') farm_prive($refus);
if (!$ok) farm_prive('Réponse non enregistrée. Réessaie dans quelques secondes.');
farm_repondre(['type' => 7, 'data' => farm_sondage($p, !empty($CFG['activite_sorties']))]);
