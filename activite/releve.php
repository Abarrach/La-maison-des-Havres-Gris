<?php
// ============================================================
//  Activité Discord — données de la carte de la semaine (lecture seule)
//
//  Relit le dernier relevé publié par le bouton « Envoyer la carte sur
//  Discord » (dd_cartes/releve.json, écrit par dd_publish.php) et le sert
//  à la page de l'Activité, avec les schémas regroupés comme dans `/carte plan`.
//
//  Pourquoi ce relais plutôt que dd_cartes/ directement : l'Activité est
//  servie par le proxy de Discord avec activite/ pour racine, elle ne voit
//  rien au-dessus. Rien n'est écrit ici.
//
//  ?img=1 renvoie l'image de la carte (même raison).
// ============================================================

require __DIR__ . '/../dd_discord.php';

$r = dd_lire_releve();

if (isset($_GET['img'])) {
    $nom = $r ? basename((string)($r['image'] ?? '')) : '';
    $f = DD_CARTES_DIR . '/' . $nom;
    if (!preg_match('/^carte_s\d+_\d{8}-\d{6}\.jpg$/', $nom) || !is_file($f)) {
        http_response_code(404);
        exit;
    }
    header('Content-Type: image/jpeg');
    header('Content-Length: ' . filesize($f));
    // Nom unique par publication : l'image ne change jamais sous ce nom-là.
    header('Cache-Control: public, max-age=604800');
    header('ETag: "' . md5($nom) . '"');
    readfile($f);
    exit;
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if (!$r) {
    echo json_encode(['ok' => false, 'error' => "Aucune carte n'a encore été envoyée sur Discord."], JSON_UNESCAPED_UNICODE);
    exit;
}

$plans = array_values(dd_plans_semaine($r));
usort($plans, function ($a, $b) { return strcmp($a['nom'], $b['nom']); });

$couches = [];
foreach (DD_COUCHES as $id => $lib) {
    $liste = $r['affiche'][$id] ?? null;
    if (!is_array($liste) || !$liste) continue;
    if (isset($liste[0]['count'])) usort($liste, function ($a, $b) { return ($b['count'] ?? 0) <=> ($a['count'] ?? 0); });
    $couches[] = ['id' => $id, 'nom' => $lib, 'items' => array_values($liste)];
}

$reset = (int)($r['reset'] ?? 0);
echo json_encode([
    'ok'       => true,
    'a_jour'   => dd_releve_a_jour($r),
    'semaine'  => $reset ? dd_date_fr($reset) : '',
    'publie'   => isset($r['publie_le']) ? dd_date_fr((int)$r['publie_le']) : '',
    'par'      => (string)($r['par'] ?? ''),
    'image'    => 'releve.php?img=1&v=' . rawurlencode(basename((string)($r['image'] ?? ''))),
    'couches'  => $couches,
    'plans'    => $plans,
    'types'    => DD_TYPES,
], JSON_UNESCAPED_UNICODE);
