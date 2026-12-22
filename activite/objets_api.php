<?php
// ============================================================
//  Activité Discord — les fiches objets (vue « Objets »)
//
//  La fiche est CELLE DU BOT (/objet, clic droit « Fiches objets ») : discord_objet.php
//  chargé en bibliothèque (DUNE_OBJET_LIB) la compose (stats, classement dans sa
//  catégorie, versions Mk, où le trouver, recette) ; la page l'affiche en grand. Un seul
//  code, donc la même fiche partout, et rien d'inventé (stuff_data.json, recettes et
//  lieux dataminés).
//
//  GET  ?action=icone&p=<chemin>   icône d'objet : l'Activité ne peut charger que ce qui
//                                  vient de son dossier (sécurité de Discord), on relaie
//                                  donc le CDN de gaming.tools, avec un cache disque
//                                  (epice/data/icones/). Échec = 404, la page s'en passe.
//  POST ?action=index    {jeton}   tous les objets, en léger (nom, tier, catégorie, icône)
//  POST ?action=fiche    {jeton, id}
//  POST ?action=publier  {jeton, id, channel_id}  la fiche dans le salon, par le bot
//                                  (comme le bouton « Publier » du bot : objet_channel_id
//                                  s'il est réglé, sinon le salon d'où l'on vient)
// ============================================================

define('DUNE_ACTIVITE_API_LIB', true);
require __DIR__ . '/sortie_api.php';             // api_out, api_utilisateur, api_discord, $CFG…
define('DUNE_OBJET_LIB', true);
require_once __DIR__ . '/../discord_objet.php';   // do_charger, do_fiches…

const OBJ_ICONES_DIR = __DIR__ . '/../epice/data/icones';
const OBJ_ICONE_CDN  = 'https://cdn-hosted.gaming.tools/dune/images';

// Familles et catégories, pour parcourir sans rien taper (libellés de la page).
const OBJ_GROUPES = ['weapons' => 'Armes', 'garment' => 'Tenues', 'utility' => 'Outils', 'augment' => 'Augments'];
const OBJ_CATS = [
    'weapons/sidearms/pistol' => 'Pistolets', 'weapons/sidearms/smg' => 'Pistolets-mitrailleurs',
    'weapons/scatterguns/shotgun' => 'Fusils à pompe', 'weapons/rifles/battlerifle' => 'Fusils de combat',
    'weapons/rifles/spitdart' => 'Fusils à fléchettes', 'weapons/heavyweapons/lmg' => 'Mitrailleuses',
    'weapons/heavyweapons/lasgun' => 'Fusils laser', 'weapons/heavyweapons/flamethrower' => 'Lance-flammes',
    'weapons/heavyweapons/rocketlauncher' => 'Lance-roquettes', 'weapons/heavyweapons/fireballer' => 'Fireballers',
    'weapons/shortblades' => 'Lames courtes', 'weapons/longblades' => 'Lames longues', 'weapons/ammunition' => 'Munitions',
    'garment/heavyarmor' => 'Armure lourde', 'garment/lightarmor' => 'Armure légère', 'garment/stillsuits' => 'Distilles',
    'garment/socialwearables' => 'Tenues de ville', 'garment/utilitywearables' => 'Équipement porté',
    'utility/gatheringtools' => 'Récolte', 'utility/hydrationtools' => 'Eau et sang', 'utility/utilitytools' => 'Ceintures et batteries',
    'utility/consumables' => 'Consommables', 'utility/buildingtools' => 'Construction', 'utility/cartographytools' => 'Cartographie',
    'augment/ranged' => 'Armes à distance', 'augment/melee' => 'Corps à corps', 'augment/armor' => 'Armures',
    'augment/tool' => 'Outils', 'augment/vehicle' => 'Véhicules', 'augment/misc' => 'Divers',
];
const OBJ_PIECES = ['head' => 'tête', 'chest' => 'torse', 'hands' => 'mains', 'legs' => 'jambes', 'feet' => 'pieds'];

/** Catégorie lisible : « Armure lourde · torse ». Les catégories sont regroupées au 2e niveau. */
function obj_cat(string $cat): array {
    $p = explode('/', $cat);
    $cle = isset(OBJ_CATS[$cat]) ? $cat : implode('/', array_slice($p, 0, 2));
    $lib = OBJ_CATS[$cle] ?? ucfirst((string)end($p));
    if (($p[0] ?? '') === 'garment' && isset(OBJ_PIECES[end($p)])) $lib .= ' · ' . OBJ_PIECES[end($p)];
    return [$cle, $lib];
}

/** Icône relayée par cette API ('' sans icône). Le chemin reste celui du CDN. */
function obj_icone(string $icon): string {
    $p = preg_replace('#^/images(?=/)#', '', $icon);
    return preg_match('#^/[A-Za-z0-9_/.-]+\.(webp|png)$#', $p) ? 'objets_api.php?action=icone&p=' . rawurlencode($p) : '';
}

// Salon fixe des fiches publiées (objet_channel_id, comme le bouton du bot), '' = aucun.
function obj_salon_fixe(): string {
    global $CFG;
    $id = trim((string)($CFG['objet_channel_id'] ?? ''));
    return preg_match('/^\d{15,25}$/', $id) ? $id : '';
}

// Salon où publier : le salon fixe s'il y en a un ; sinon celui du lancement (commande tapée
// il y a moins d'une heure), sinon celui de l'Activité, vérifié auprès de Discord (il vient du
// client : il doit être dans la guilde).
function obj_salon(array $u, $demande): string {
    global $CFG;
    if (($fixe = obj_salon_fixe()) !== '') return $fixe;
    $lan = api_lancement($u['id']);
    if (!empty($lan['channel_id'])) return (string)$lan['channel_id'];
    $id = preg_match('/^\d{15,25}$/', (string)$demande) ? (string)$demande : '';
    if ($id === '') return '';
    [$code, $c] = api_discord('/channels/' . $id, 'Bot ' . ($CFG['bot_token'] ?? ''));
    $guilde = trim((string)($CFG['guild_id'] ?? ''));
    return $code === 200 && ($guilde === '' || (string)($c['guild_id'] ?? '') === $guilde) ? $id : '';
}

function obj_base_url(): string {
    global $CFG;
    return rtrim(trim((string)($CFG['site_url'] ?? '')) ?: 'https://havresgris.ddns.net', '/');
}

// ---- Icône relayée ------------------------------------------------------------------
$action = (string)($_GET['action'] ?? '');
if ($action === 'icone') {
    $p = (string)($_GET['p'] ?? '');
    if (!preg_match('#^/[A-Za-z0-9_/.-]+\.(webp|png)$#', $p) || strpos($p, '..') !== false) { http_response_code(404); exit; }
    $f = OBJ_ICONES_DIR . '/' . sha1($p) . '.' . pathinfo($p, PATHINFO_EXTENSION);
    $type = pathinfo($p, PATHINFO_EXTENSION) === 'png' ? 'image/png' : 'image/webp';
    if (!is_file($f)) {
        // Échec récent noté à côté : on ne redemande pas le CDN à chaque affichage.
        if (is_file($f . '.ko') && filemtime($f . '.ko') > time() - 6 * 3600) { http_response_code(404); exit; }
        if (!is_dir(OBJ_ICONES_DIR)) @mkdir(OBJ_ICONES_DIR, 0775, true);
        $ch = curl_init(OBJ_ICONE_CDN . $p);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6,
                                CURLOPT_USERAGENT => 'HavresGris/1.0 (activite)']);
        $bin = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code !== 200 || !is_string($bin) || $bin === '' || @getimagesizefromstring($bin) === false) {
            @touch($f . '.ko');
            http_response_code(404); exit;
        }
        @file_put_contents($f, $bin, LOCK_EX);
        header('Content-Type: ' . $type);
        header('Cache-Control: public, max-age=2592000');
        echo $bin;
        exit;
    }
    header('Content-Type: ' . $type);
    header('Content-Length: ' . filesize($f));
    header('Cache-Control: public, max-age=2592000');
    readfile($f);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') api_out(405, ['error' => 'méthode non permise']);
$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) api_out(400, ['error' => 'requête illisible']);
$u = api_utilisateur($in);
$data = do_charger();
if (empty($data['items'])) api_out(503, ['error' => 'Données des objets absentes du serveur (stuff_data.json).']);

// ---- Index : de quoi chercher et parcourir dans la page ---------------------------
if ($action === 'index') {
    $items = []; $cats = [];
    foreach ($data['items'] as $it) {
        [$cle, $lib] = obj_cat((string)($it['cat'] ?? ''));
        $g = (string)($it['group'] ?? '');
        $cats[$g][$cle] = OBJ_CATS[$cle] ?? $lib;
        $items[] = ['id' => $it['id'], 'n' => $it['name'], 't' => $it['tier'] ?? null,
                    'r' => ($it['rarity'] ?? '') === 'Common' ? '' : (string)($it['rarity'] ?? ''),
                    'g' => $g, 'c' => $cle, 'cl' => $lib, 'i' => obj_icone((string)($it['icon'] ?? ''))];
    }
    $groupes = [];
    foreach (OBJ_GROUPES as $g => $lib) $groupes[] = ['id' => $g, 'nom' => $lib, 'cats' => array_map(
        function ($k, $v) { return ['id' => $k, 'nom' => $v]; }, array_keys($cats[$g] ?? []), array_values($cats[$g] ?? []))];
    $date = !empty($data['generated_at']) ? date('d/m/Y', strtotime($data['generated_at'])) : '';
    // Nom du salon fixe, pour le bouton (« Publier dans #… ») ; inconnu = libellé générique.
    $salon = '';
    if (($fixe = obj_salon_fixe()) !== '' && !empty($CFG['bot_token'])) {
        [$code, $c] = api_discord('/channels/' . $fixe, 'Bot ' . $CFG['bot_token']);
        if ($code === 200 && !empty($c['name'])) $salon = (string)$c['name'];
    }
    api_out(200, ['items' => $items, 'groupes' => $groupes, 'date' => $date, 'salon' => $salon]);
}

$id = (string)($in['id'] ?? '');
$it = $id !== '' ? do_par_id($data['items'], $id) : null;
if (!$it) api_out(404, ['error' => 'Objet inconnu.']);

// ---- Une fiche : l'encadré du bot, tel quel ----------------------------------------
if ($action === 'fiche') {
    $e = do_fiches([$id], $data, obj_base_url())[0] ?? null;
    if (!$e) api_out(404, ['error' => 'Fiche impossible à composer.']);
    [, $lib] = obj_cat((string)($it['cat'] ?? ''));
    api_out(200, ['fiche' => [
        'id' => $id, 'titre' => $e['title'], 'url' => $e['url'], 'description' => $e['description'],
        'couleur' => sprintf('#%06x', (int)($e['color'] ?? 0)), 'stats' => $e['fields'] ?? [],
        'pied' => $e['footer']['text'] ?? '', 'icone' => obj_icone((string)($it['icon'] ?? '')),
        'categorie' => $lib, 'optimiseur' => do_lien_optimiseur($it, obj_base_url()),
    ]]);
}

// ---- Publier dans le salon ------------------------------------------------------------
if ($action === 'publier') {
    if (empty($CFG['bot_token'])) api_out(503, ['error' => 'Bot non configuré sur le serveur.']);
    $salon = obj_salon($u, $in['channel_id'] ?? '');
    if ($salon === '') api_out(400, ['error' => 'Salon introuvable : relance l\'interface depuis un salon de la guilde.']);
    $e = do_fiches([$id], $data, obj_base_url())[0] ?? null;
    if (!$e) api_out(404, ['error' => 'Fiche impossible à composer.']);
    $ch = curl_init('https://discord.com/api/v10/channels/' . $salon . '/messages');
    curl_setopt_array($ch, [
        CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['Authorization: Bot ' . $CFG['bot_token'], 'Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode(['content' => '<@' . $u['id'] . '> partage cette fiche', 'embeds' => [$e],
            'allowed_mentions' => ['parse' => []]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    ]);
    $r = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($code < 200 || $code >= 300) {
        $j = json_decode((string)$r, true) ?: [];
        api_out(502, ['error' => 'Discord a refusé (' . $code . (!empty($j['message']) ? ' : ' . $j['message'] : '') . ').']);
    }
    api_out(200, ['ok' => true]);
}

api_out(400, ['error' => 'action inconnue']);
