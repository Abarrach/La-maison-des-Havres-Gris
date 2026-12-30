<?php
// ============================================================
//  Activité Discord — partage d'un farm ponctuel (vue « Farm », farm.js)
//  Calcul, textes et données : epice/farm_partage.php.
//
//  POST {jeton, …} ?action=
//    liste                 mes partages (créés, délégués, ou où je suis participant) et les archives
//    membres               les membres du Discord, pour choisir les présents
//    creer    {type, titre, date}
//    voir     {id}
//    enregistrer {id, rev, …}   renvoie le partage recalculé
//    sondage  {id, channel_id}  poste ou met à jour le sondage
//    publier  {id, channel_id}  poste ou corrige le partage
//    image    {id, image} / image_retirer {id, image}
//    archiver {id, archive}     range le partage publié, ou le rouvre
//    supprimer {id}             publié : admin seulement, c'est une preuve
//
//  Tout membre crée. Modifient, publient et archivent : le créateur et ses délégués, qu'il est seul à
//  choisir. Un admin consulte et supprime. Un participant voit le partage sans y toucher ; les autres
//  ne le voient qu'une fois archivé : les archives sont ouvertes à tous les membres.
// ============================================================

define('DUNE_ACTIVITE_API_LIB', true);
require __DIR__ . '/sortie_api.php';                 // api_out, api_utilisateur, api_discord, $CFG…
require_once __DIR__ . '/../epice/farm_partage.php';

/** Membres du Discord : même serveur et même cache que les tournois (une heure). [liste, raison]. */
function farm_membres(): array {
    global $CFG;
    static $m = null;
    if ($m !== null) return $m;
    $cache = __DIR__ . '/../epice/data/tournois_membres_cache.json';
    $vieux = is_file($cache) ? json_decode((string)@file_get_contents($cache), true) : null;
    if (is_array($vieux) && filemtime($cache) > time() - 3600) return $m = [$vieux, ''];
    $oa = __DIR__ . '/../discord_oauth_config.php';
    $OA = is_file($oa) ? (array)(@include $oa) : [];
    $g = ''; foreach ([$CFG['membres_guild_id'] ?? '', $OA['guild_id'] ?? '', $CFG['rally_guild_id'] ?? '', $CFG['guild_id'] ?? ''] as $x) if ($g === '') $g = trim((string)$x);
    if ($g === '' || empty($CFG['bot_token'])) return $m = [is_array($vieux) ? $vieux : [], 'bot non configuré'];
    $l = []; $apres = '';
    for ($i = 0; $i < 5; $i++) {
        [$code, $lot] = api_discord("/guilds/$g/members?limit=1000" . ($apres !== '' ? "&after=$apres" : ''), 'Bot ' . $CFG['bot_token']);
        if ($code !== 200) return $m = [is_array($vieux) ? $vieux : [], "Discord refuse la liste des membres (HTTP $code)"];
        foreach ($lot as $x) {
            $u = $x['user'] ?? []; if (empty($u['id'])) continue;
            $apres = (string)$u['id'];
            if (!empty($u['bot'])) continue;
            $nom = ''; foreach ([$x['nick'] ?? '', $u['global_name'] ?? '', $u['username'] ?? ''] as $c) if ($nom === '') $nom = api_txt($c, 40);
            if ($nom !== '') $l[] = ['discord_id' => (string)$u['id'], 'nom' => $nom, 'pseudo' => (string)($u['username'] ?? '')];
        }
        if (count($lot) < 1000) break;
    }
    usort($l, function ($a, $b) { return strcasecmp($a['nom'], $b['nom']); });
    @file_put_contents($cache, json_encode($l, JSON_UNESCAPED_UNICODE), LOCK_EX); @chmod($cache, 0664);
    return $m = [$l, ''];
}

function farm_nom(string $id, string $sinon = ''): string {
    foreach (farm_membres()[0] as $m) if ($m['discord_id'] === $id) return $m['nom'];
    return $sinon;
}

/** Salon : `farm_channel_id`, sinon celui où l'interface est ouverte (vérifié), sinon `partage_channel_id`. */
function farm_salon($demande): string {
    global $CFG;
    $fixe = trim((string)($CFG['farm_channel_id'] ?? '')); if ($fixe !== '') return $fixe;
    $id = is_string($demande) && preg_match('/^\d{15,25}$/', $demande) ? $demande : '';
    $g = trim((string)($CFG['guild_id'] ?? ''));
    if ($id !== '' && $g !== '') {
        [$code, $c] = api_discord('/channels/' . $id, 'Bot ' . ($CFG['bot_token'] ?? ''));
        if ($code === 200 && (string)($c['guild_id'] ?? '') === $g) return $id;
    }
    return trim((string)($CFG['partage_channel_id'] ?? ''));
}

/** Requête au bot, au format attendu par part_publier() : [code, réponse brute]. */
function farm_http(string $methode, string $chemin, $corps = null): array {
    global $CFG;
    $ch = curl_init('https://discord.com/api/v10' . $chemin);
    curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $methode, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 10,
        CURLOPT_HTTPHEADER => ['Authorization: Bot ' . ($CFG['bot_token'] ?? ''), 'Content-Type: application/json']]);
    if ($corps !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($corps, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $r = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    return [$code, (string)$r];
}

function farm_poster(string $salon, $post, array $msg): array {
    global $CFG;
    if (empty($CFG['bot_token'])) api_out(503, ['error' => 'Bot non configuré sur le serveur.']);
    if ($salon === '' && !is_array($post)) api_out(400, ['error' => 'Salon introuvable : ouvre l\'interface depuis un salon de la guilde.']);
    [$code, $rep, $post, $corrige] = part_publier('farm_http', $salon, $post, $msg);
    if ($code < 200 || $code >= 300 || !$post) {
        $j = json_decode($rep, true); $quoi = (string)($j['message'] ?? '');
        api_out(502, ['error' => 'Discord a refusé le message (HTTP ' . $code . ($quoi !== '' ? ' : ' . $quoi : '') . ').'
            . (stripos($quoi, 'Missing') === 0 ? ' Le bot doit pouvoir voir ce salon et y écrire.' : '')]);
    }
    return [$post, $corrige];
}

/** Un partage publié sert de preuve : seul un admin le supprime. */
function farm_supprimable(array $p, array $u): bool {
    return !empty($u['admin']) || (empty($p['publie']) && $u['id'] === (string)$p['createur']['id']);
}

/** Un partage tel que la page le montre. */
function farm_vue(array $p, array $u): array {
    $gere = farm_gere($p, $u['id']);
    // Archive : ce qui a été publié. Seul « récupéré » vient d'après.
    $arch = farm_archive($p); $calcul = $arch && isset($p['fige']['calcul']) ? $p['fige']['calcul'] : farm_calcul($p);
    if ($arch) $p = ($p['fige'] ?? []) + $p;
    foreach ($calcul['lignes'] as &$l) { $x = $p['recupere'][$l['id']] ?? null; $l['recupere'] = !empty($x); $l['recupere_info'] = is_array($x) ? $x : null; }
    unset($l);
    $v = array_intersect_key($p, array_flip(['id', 'rev', 'type', 'titre', 'date', 'stock', 'raff', 'chimie', 'cases', 'precisions', 'publie']));
    $v['vrac'] = []; foreach (FARM_TYPES[$p['type']]['filieres'] as $f) foreach (FARM_TYPES[$f]['champs'] as $k) $v['vrac'][$k] = farm_vrac($p, $k);
    $v['cuve'] = farm_cuve($p);
    $v['contenants'] = (object)($p['contenants'] ?? []);
    return $v + ['createur' => $p['createur'], 'delegues' => $p['delegues'], 'gere' => $gere && !$arch, 'archive' => $arch, 'archivable' => $gere && !empty($p['publie']), 'publie_par' => $p['fige']['par'] ?? '',
        'supprimer' => farm_supprimable($p, $u), 'images' => part_images(['presence' => $p]),
        'sondage' => !empty($p['sondage']), 'poste' => !empty($p['post']), 'calcul' => $calcul];
}

/** Le partage demandé, si l'appelant y a droit. */
function farm_exiger(array $in, array $u, bool $gerer, bool $archive = false): array {
    $p = farm_trouver((string)($in['id'] ?? ''));
    if (!$p) api_out(404, ['error' => 'Ce partage n\'existe plus.']);
    $gere = farm_gere($p, $u['id']);
    if (!$gere && ($gerer || (empty($u['admin']) && !farm_archive($p) && !in_array($u['id'], array_column($p['gens'], 'id'), true))))
        api_out(403, ['error' => $gerer ? 'Réservé au créateur du partage et à ses délégués.' : 'Ce partage est visible de ses participants.']);
    if ($gerer && !$archive && farm_archive($p)) api_out(409, ['error' => 'Ce partage est archivé. Rouvre-le pour le modifier.']);
    return $p;
}

/** Modifie un partage sous verrou, droits revérifiés. $fn(&$p) renvoie un message d'erreur ou null. */
function farm_changer(string $id, array $u, callable $fn): array {
    $err = null; $p = null;
    $ok = farm_modifier(function (&$d) use ($id, $u, $fn, &$err, &$p) {
        if (!isset($d[$id])) { $err = [404, 'Ce partage n\'existe plus.']; return false; }
        if (!farm_gere($d[$id], $u['id'])) { $err = [403, 'Réservé au créateur du partage et à ses délégués.']; return false; }
        $x = $d[$id]; $e = $fn($x);
        if ($e) { $err = $e; return false; }
        $d[$id] = $p = $x;
    });
    if ($err) api_out($err[0], ['error' => $err[1]]);
    if (!$ok) api_echec_ecriture(farm_fichier());
    return $p;
}

function farm_date($v): string {
    $v = (string)$v; $d = DateTime::createFromFormat('!Y-m-d', $v, new DateTimeZone(API_FUSEAU));
    return $d && $d->format('Y-m-d') === $v ? $v : (new DateTime('now', new DateTimeZone(API_FUSEAU)))->format('Y-m-d');
}

// ================================================================ Actions
// Image d'un partage : la page ne peut charger que ce qui est sous activite/. Déjà publiques
// par leur adresse (Discord les affiche), nom aléatoire : pas de jeton demandé.
if ($_SERVER['REQUEST_METHOD'] === 'GET' && ($_GET['action'] ?? '') === 'image') {
    $f = (string)($_GET['f'] ?? '');
    $chemin = __DIR__ . '/../uploads/' . $f;
    if (!preg_match('/^partage_[0-9a-f]{24}\.(jpg|png|webp)$/', $f, $m) || !is_file($chemin)) { http_response_code(404); exit; }
    header('Content-Type: image/' . ($m[1] === 'jpg' ? 'jpeg' : $m[1]));
    header('Cache-Control: private, max-age=86400');
    readfile($chemin); exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') api_out(405, ['error' => 'méthode non permise']);
$action = (string)($_GET['action'] ?? '');
$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) api_out(400, ['error' => 'requête illisible']);
$u = api_utilisateur($in);
$id = (string)($in['id'] ?? '');

if ($action === 'liste') {
    $l = []; $a = [];
    foreach (farm_lire() as $p) {
        $gere = farm_gere($p, $u['id']);
        $arch = farm_archive($p);
        if (!$gere && !$arch && empty($u['admin']) && !in_array($u['id'], array_column($p['gens'], 'id'), true)) continue;
        $x = ['id' => $p['id'], 'type' => $p['type'], 'icone' => FARM_TYPES[$p['type']]['icone'], 'titre' => $p['titre'], 'date' => $p['date'],
                'resp' => farm_responsables($p), 'gens' => count($p['gens']), 'publie' => !empty($p['publie']), 'gere' => $gere, 'cree' => $p['cree']];
        // Les noms servent à retrouver une archive par participant.
        if ($arch) $a[] = $x + ['noms' => implode(', ', array_column($p['gens'], 'nom'))]; else $l[] = $x;
    }
    $tri = function ($a, $b) { return [$b['date'], $b['cree']] <=> [$a['date'], $a['cree']]; };
    usort($l, $tri); usort($a, $tri);
    $noms = []; foreach (FARM_RES as $k => $r) $noms[$k] = $r[0];
    $raf = []; foreach (FARM_RAFFINERIES as $t => $x) foreach ($x as $k => $r) $raf[$t][$k] = $r[0];
    $chi = []; foreach (FARM_CHIMIE as $k => $r) $chi[$k] = $r[0];
    $con = []; foreach (FARM_CONTENANTS as $c => $x) { $con[$c] = ['nom' => $x[0], 'noms' => $x[1], 'plein_mot' => $x[3], 'plein' => []]; foreach (FARM_RES as $k => $r) $con[$c]['plein'][$k] = farm_plein($c, $k); }
    $cuves = []; foreach (FARM_CUVES as $c => $x) foreach (FARM_RES as $k => $r) $cuves[$c][$k] = farm_plein('moisso', $k, $c);
    api_out(200, ['contenants' => $con, 'cuves' => $cuves, 'partages' => array_slice($l, 0, 40), 'archives' => array_slice($a, 0, 300), 'archive_jours' => FARM_ARCHIVE_JOURS, 'delegues_max' => FARM_DELEGUES_MAX, 'types' => FARM_TYPES, 'ressources' => $noms, 'raffineries' => $raf, 'chimie' => $chi,
                  'cases' => FARM_CASES, 'note' => farm_note(), 'gens_max' => FARM_GENS_MAX, 'moi' => $u['id']]);
}

// La liste ne sert qu'à composer un partage : identifiant, surnom, pseudo, rien d'autre.
if ($action === 'membres') {
    [$l, $raison] = farm_membres();
    api_out(200, ['membres' => array_map(function ($m) { return ['id' => $m['discord_id'], 'nom' => $m['nom'], 'pseudo' => $m['pseudo'] ?? '']; }, $l), 'raison' => $raison]);
}

if ($action === 'creer') {
    $type = (string)($in['type'] ?? '');
    if (!array_key_exists($type, FARM_TYPES)) api_out(400, ['error' => 'Choisis ce que vous avez farmé.']);
    $date = farm_date($in['date'] ?? '');
    $moi = ['id' => $u['id'], 'nom' => farm_nom($u['id'], $u['name'])];
    $p = ['id' => 'farm_' . time() . bin2hex(random_bytes(3)), 'rev' => 1, 'cree' => date('c'), 'type' => $type, 'date' => $date,
          'titre' => api_txt($in['titre'] ?? '', 80) ?: 'Farm ' . FARM_TYPES[$type]['nom'],
          'createur' => $moi, 'delegues' => [], 'gens' => [$moi], 'stock' => [], 'votes' => [], 'corr' => []];
    if (!farm_modifier(function (&$d) use ($p) { $d[$p['id']] = $p; })) api_echec_ecriture(farm_fichier());
    api_out(200, ['partage' => farm_vue($p, $u)]);
}

if ($action === 'voir') api_out(200, ['partage' => farm_vue(farm_exiger($in, $u, false), $u)]);

if ($action === 'enregistrer') {
    farm_exiger($in, $u, true);
    $membres = []; foreach (farm_membres()[0] as $m) $membres[$m['discord_id']] = $m['nom'];
    $p = farm_changer($id, $u, function (&$p) use ($in, $membres, $u) {
        // Deux personnes peuvent gérer le même partage : la seconde ne doit pas écraser la première.
        if ((int)($in['rev'] ?? 0) !== (int)$p['rev']) return [409, 'Ce partage vient d\'être modifié ailleurs.'];
        $fils = FARM_TYPES[$p['type']]['filieres'];
        $nb = function ($v, $max = FARM_MAX) { return is_numeric($v) ? max(0, min($max, (int)$v)) : 0; };
        if (isset($in['titre'])) $p['titre'] = api_txt($in['titre'], 80) ?: $p['titre'];
        if (isset($in['date'])) $p['date'] = farm_date($in['date']);
        if (is_array($in['stock'] ?? null)) { $p['stock'] = []; foreach ($fils as $f) foreach (array_merge(FARM_TYPES[$f]['champs'], FARM_TYPES[$f]['prod']) as $k) $p['stock'][$k] = $nb($in['stock'][$k] ?? 0); }
        if (is_string($in['cuve'] ?? null) && isset(FARM_CUVES[$in['cuve']])) {
            // Cuve seule : le total est refait. Avec la récolte, le total se fait juste après.
            $v = []; if (!is_array($in['stock'] ?? null)) foreach ($p['contenants'] ?? [] as $k => $n) $v[$k] = farm_vrac($p, $k);
            $p['cuve'] = $in['cuve'];
            foreach ($v as $k => $q) $p['stock'][$k] = farm_total($k, $q, $p['contenants'][$k], $p['cuve']);
        }
        // La récolte arrive en vrac + contenants pleins ; `stock` garde le total.
        if (is_array($in['stock'] ?? null)) {
            $p['contenants'] = [];
            foreach ($fils as $f) foreach (FARM_TYPES[$f]['champs'] as $k) {
                $n = []; foreach (FARM_CONTENANTS as $c => $x) if ($q = $nb($in['contenants'][$k][$c] ?? 0, FARM_CONTENANTS_MAX)) $n[$c] = $q;
                if ($n) { $p['contenants'][$k] = $n; $p['stock'][$k] = farm_total($k, $p['stock'][$k], $n, farm_cuve($p)); }
            }
        }
        foreach ((array)($in['raff'] ?? []) as $f => $v) if (in_array($f, $fils, true) && is_string($v) && isset(FARM_RAFFINERIES[$f][$v])) $p['raff'][$f] = $v;
        if (is_string($in['chimie'] ?? null) && isset(FARM_CHIMIE[$in['chimie']])) $p['chimie'] = $in['chimie'];
        foreach ((array)($in['cases'] ?? []) as $k => $v) if (isset(FARM_CASES[$k])) $p['cases'][$k] = (bool)$v;
        if (isset($in['precisions'])) $p['precisions'] = part_precisions($in['precisions']);
        if (is_array($in['gens'] ?? null)) {
            $anciens = array_column($p['gens'], 'nom', 'id'); $g = [];
            foreach ($in['gens'] as $x) {
                $gid = is_string($x['id'] ?? null) ? $x['id'] : '';
                // Un membre du Discord, quelqu'un déjà présent, ou un nom libre (joueur hors Discord).
                $nom = $membres[$gid] ?? $anciens[$gid] ?? (preg_match('/^libre_[a-z0-9]{1,20}$/', $gid) ? api_txt($x['nom'] ?? '', 40) : '');
                if ($nom !== '') $g[$gid] = ['id' => $gid, 'nom' => $nom];
            }
            if (count($g) > FARM_GENS_MAX) return [400, FARM_GENS_MAX . ' participants au plus.'];
            $p['gens'] = array_values($g);
            $p['votes'] = array_intersect_key($p['votes'] ?? [], $g);
        }
        $ids = array_flip(array_column($p['gens'], 'id'));
        // Seulement les lignes touchées : un vote arrivé entre-temps n'est pas écrasé.
        foreach ((array)($in['corr'] ?? []) as $k => $c) {      // clé : « filière:personne »
            [$f, $qui] = array_pad(explode(':', (string)$k, 2), 2, '');
            if (in_array($f, $fils, true) && is_string($c) && isset(FARM_TYPES[$f]['choix'][$c])) $p['corr'][$qui][$f] = $c;
        }
        $p['corr'] = array_intersect_key($p['corr'] ?? [], $ids);
        // Déjà noté (le joueur a cliqué sur Discord) : on garde la première date.
        foreach ((array)($in['recupere'] ?? []) as $k => $c) if (!$c || empty($p['recupere'][$k])) $p['recupere'][$k] = $c ? ['le' => date('c'), 'par' => $membres[$u['id']] ?? $u['name']] : false;
        $p['recupere'] = array_filter(array_intersect_key($p['recupere'] ?? [], $ids));
        if (is_array($in['delegues'] ?? null)) {
            if ($u['id'] !== (string)$p['createur']['id']) return [403, 'Seul le créateur du partage choisit ses délégués.'];
            $anciens = array_column($p['delegues'], 'nom', 'id'); $g = [];
            foreach ($in['delegues'] as $x) {
                if (!is_string($x) || $x === (string)$p['createur']['id']) continue;
                $nom = $membres[$x] ?? $anciens[$x] ?? '';
                if ($nom === '') return [400, 'Un délégué doit être un membre du Discord.'];
                $g[$x] = ['id' => $x, 'nom' => $nom];
            }
            if (count($g) > FARM_DELEGUES_MAX) return [400, FARM_DELEGUES_MAX . ' délégués au plus.'];
            $p['delegues'] = array_values($g);
        }
        $p['rev']++;
        return null;
    });
    // Une part cochée se voit tout de suite dans le message publié. Le reste attend « Mettre à jour ».
    $avis = [];
    if (!empty($in['recupere']) && !empty($p['publie']) && !empty($p['post']) && ($msg = farm_message_publie($p))) {
        [$c] = farm_http('PATCH', "/channels/{$p['post']['salon']}/messages/{$p['post']['id']}", $msg);
        if ($c !== 200) $avis = ['avis' => 'Noté ici, mais le message Discord n\'a pas pu être mis à jour.'];
    }
    api_out(200, $avis + ['partage' => farm_vue($p, $u)]);
}

if ($action === 'sondage') {
    $p = farm_exiger($in, $u, true);
    if (!empty($p['publie'])) api_out(409, ['error' => 'Le partage est déjà publié.']);
    if (count($p['gens']) < 2) api_out(400, ['error' => 'Ajoute d\'abord les participants.']);
    $msg = farm_sondage($p, !empty($CFG['activite_sorties']));
    $neuf = empty($p['sondage']);
    // Au premier envoi seulement, les participants sont prévenus dans le salon.
    $ids = array_values(array_filter(array_column($p['gens'], 'id'), 'ctype_digit'));
    $msg['content'] = implode(' ', array_map(function ($x) { return "<@$x>"; }, $ids));
    if ($neuf) $msg['allowed_mentions'] = ['parse' => [], 'users' => $ids];
    [$post, $corrige] = farm_poster($neuf ? farm_salon($in['channel_id'] ?? '') : (string)$p['sondage']['salon'], $p['sondage'] ?? null, $msg);
    $p = farm_changer($id, $u, function (&$p) use ($post) { $p['sondage'] = $post; return null; });
    api_out(200, ['partage' => farm_vue($p, $u), 'message' => $corrige ? 'Sondage mis à jour.' : 'Sondage posté.']);
}

if ($action === 'publier') {
    $p = farm_exiger($in, $u, true);
    $r = farm_calcul($p);
    if (!$r['saisi']) api_out(400, ['error' => 'Saisis la récolte avant de publier.']);
    if (!$r['parts']) api_out(400, ['error' => 'Personne à qui donner une part : ajoute des participants.']);
    $msg = farm_message($p, $r);
    $base = rtrim(trim((string)($CFG['site_url'] ?? '')) ?: 'https://havresgris.ddns.net', '/');
    if ($emb = part_embeds(['presence' => $p], $base)) $msg['embeds'] = $emb;
    [$post, $corrige] = farm_poster(empty($p['post']) ? farm_salon($in['channel_id'] ?? '') : (string)$p['post']['salon'], $p['post'] ?? null, $msg);
    $fige = farm_figer($p, $r, farm_nom($u['id'], $u['name']));
    // Le sondage a fini son travail. S'il ne part pas, ses boutons répondent « déjà publié ».
    if (!empty($p['sondage'])) farm_http('DELETE', "/channels/{$p['sondage']['salon']}/messages/{$p['sondage']['id']}");
    $p = farm_changer($id, $u, function (&$p) use ($post, $fige) { $p['post'] = $post; $p['publie'] = date('c'); $p['fige'] = $fige; unset($p['sondage'], $p['archive']); return null; });
    api_out(200, ['partage' => farm_vue($p, $u), 'message' => $corrige ? 'Message Discord mis à jour.' : 'Partage publié.']);
}

if ($action === 'image' || $action === 'image_retirer') {
    $p = farm_exiger($in, $u, true);
    $f = (string)($in['image'] ?? '');
    if ($action === 'image') {
        if (count(part_images(['presence' => $p])) >= PART_IMAGES) api_out(400, ['error' => PART_IMAGES . ' images au plus.']);
        [$f, $err] = part_image_ecrire($in['image'] ?? null);
        if ($err !== '') api_out(400, ['error' => $err]);
    }
    $p = farm_changer($id, $u, function (&$p) use ($action, $f) {
        $l = part_images(['presence' => $p]);
        // Une image déjà publiée reste sur le disque : le message Discord l'affiche.
        if ($action === 'image_retirer' && in_array($f, $l, true) && empty($p['publie'])) @unlink(__DIR__ . '/../' . $f);
        $p['images'] = $action === 'image' ? array_slice(array_merge($l, [$f]), 0, PART_IMAGES) : array_values(array_diff($l, [$f]));
        return null;
    });
    api_out(200, ['partage' => farm_vue($p, $u)]);
}

if ($action === 'archiver') {
    $p = farm_exiger($in, $u, true, true);
    if (empty($p['publie'])) api_out(400, ['error' => 'Publie le partage avant de l\'archiver.']);
    $oui = !empty($in['archive']);
    $p = farm_changer($id, $u, function (&$p) use ($oui) {
        $p['archive'] = $oui; $p['rev']++;
        if ($oui && empty($p['fige'])) $p['fige'] = farm_figer($p, farm_calcul($p), '');      // publié avant les archives
        return null;
    });
    api_out(200, ['partage' => farm_vue($p, $u), 'message' => $oui ? 'Partage archivé.' : 'Partage rouvert.']);
}

if ($action === 'supprimer') {
    $p = farm_exiger($in, $u, false);
    if (!farm_supprimable($p, $u)) api_out(403, ['error' => empty($p['publie']) ? 'Réservé au créateur du partage.' : 'Un partage publié ne se supprime plus, sauf par un admin. Archive-le.']);
    if (!farm_modifier(function (&$d) use ($id) { unset($d[$id]); })) api_echec_ecriture(farm_fichier());
    // Le sondage part avec lui ; un partage déjà publié reste dans le salon.
    if (!empty($p['sondage']) && !empty($CFG['bot_token'])) farm_http('DELETE', "/channels/{$p['sondage']['salon']}/messages/{$p['sondage']['id']}");
    if (empty($p['publie'])) foreach (part_images(['presence' => $p]) as $f) @unlink(__DIR__ . '/../' . $f);
    api_out(200, ['ok' => true]);
}

api_out(400, ['error' => 'action inconnue']);
