<?php
// ============================================================
//  Activité Discord — création d'une sortie depuis l'interface
//
//  Réutilise le bot des sorties (epice/discord_sortie.php) comme BIBLIOTHÈQUE :
//  même catalogue, mêmes fichiers de données, même encart posté par le bot.
//  Une sortie créée ici est indiscernable d'une sortie créée par /sortie.
//
//  GET  ?action=catalogue              familles, sous-catégories, activités, durées
//  GET  ?action=image&f=<fichier>      bannière (epice/img/), relayée : l'Activité
//                                      ne voit que ce dossier-ci
//  POST ?action=contexte  {jeton}      qui je suis, d'où je viens (salon, mode)
//  POST ?action=creer     {jeton, …}   crée la sortie et poste l'encart
//
//  Identification : le jeton d'accès Discord obtenu par l'Activité (token.php),
//  vérifié auprès de Discord (users/@me), puis l'appartenance à la guilde vérifiée
//  par le bot. Résultat gardé 10 min (epice/data/activite_jetons.json).
// ============================================================

define('DUNE_SORTIE_LIB', true);
require __DIR__ . '/../epice/discord_sortie.php';   // $CFG, SORTIE_*, fonctions du bot

const API_FUSEAU = 'Europe/Paris';
const API_JOURS_MAX = 60;          // jours proposés au calendrier
const API_DUREE_JETON = 600;       // secondes de confiance accordées à un jeton vérifié

// ⚠ Jamais de code 5xx vers la page : le proxy de Discord remplace le corps d'une
// réponse 5xx par SA page d'erreur HTML, et la page ne lit plus que « <!DOCTYPE… is not
// valid JSON » au lieu de notre message (vécu le 2026-12-16). Les pannes côté serveur
// partent donc en 424, avec le message en JSON.
function api_out(int $code, array $d) {
    http_response_code($code >= 500 ? 424 : $code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}

// Coupe propre (sans mbstring) et sans caractères de contrôle, retours à la ligne permis.
function api_txt($v, int $max, bool $lignes = false): string {
    $s = (string)$v;
    $s = $lignes ? preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $s) : preg_replace('/[\x00-\x1F\x7F]/u', ' ', $s);
    return sn_cut(trim((string)$s), $max);
}

// Appel REST Discord. $auth : 'Bot …' ou 'Bearer …'.
function api_discord(string $chemin, string $auth): array {
    $ch = curl_init('https://discord.com/api/v10' . $chemin);
    curl_setopt_array($ch, [
        CURLOPT_HTTPHEADER     => ['Authorization: ' . $auth],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT        => 6,
    ]);
    $r = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return [$code, is_string($r) ? (json_decode($r, true) ?: []) : []];
}

// Bannière d'une activité → adresse servie par ce script, ou '' si l'image n'est pas
// un fichier du site (une URL externe ne passerait pas la sécurité de Discord).
function api_banniere(string $stype): string {
    $url = sortie_banniere_url($stype);
    $nom = basename((string)parse_url($url, PHP_URL_PATH));
    if (!preg_match('/^[A-Za-z0-9_.-]+\.(jpe?g|png|webp)$/', $nom)) return '';
    if (!is_file(__DIR__ . '/../epice/img/' . $nom)) return '';
    return 'sortie_api.php?action=image&f=' . rawurlencode($nom);
}

// ---- Qui appelle ? ------------------------------------------------------------
function api_jetons_file(): string { return __DIR__ . '/../epice/data/activite_jetons.json'; }

function api_utilisateur(array $in): array {
    global $CFG;
    $jeton = (string)($in['jeton'] ?? '');
    if (!preg_match('/^[A-Za-z0-9._-]{20,200}$/', $jeton)) api_out(401, ['error' => 'Identification Discord absente.']);
    $cle = hash('sha256', $jeton);

    $f = api_jetons_file();
    $cache = is_file($f) ? (json_decode((string)@file_get_contents($f), true) ?: []) : [];
    if (isset($cache[$cle]) && (int)$cache[$cle]['exp'] > time()) return $cache[$cle]['u'];

    [$code, $moi] = api_discord('/users/@me', 'Bearer ' . $jeton);
    if ($code !== 200 || empty($moi['id'])) api_out(401, ['error' => 'Jeton Discord refusé, relance l\'interface.']);
    $nom = trim((string)($moi['global_name'] ?? '')) ?: trim((string)($moi['username'] ?? '')) ?: 'Inconnu';

    // Membre de la guilde ? Vérifié par le bot (il en fait partie), pas par le client.
    $guilde = trim((string)($CFG['guild_id'] ?? ''));
    if ($guilde !== '') {
        if (empty($CFG['bot_token'])) api_out(503, ['error' => 'Bot non configuré sur le serveur.']);
        [$c2] = api_discord('/guilds/' . $guilde . '/members/' . $moi['id'], 'Bot ' . $CFG['bot_token']);
        if ($c2 !== 200) api_out(403, ['error' => 'Réservé aux membres de la guilde.']);
    }

    $u = ['id' => (string)$moi['id'], 'name' => $nom];
    $cache = array_filter($cache, function ($e) { return (int)($e['exp'] ?? 0) > time(); });
    $cache[$cle] = ['u' => $u, 'exp' => time() + API_DUREE_JETON];
    @file_put_contents($f, json_encode($cache), LOCK_EX);
    return $u;
}

// Le lancement par /sortie, s'il date de moins d'une heure (cf. activite_lancer()).
function api_lancement(string $uid): ?array {
    $f = activite_lancements_file();
    $l = is_file($f) ? (json_decode((string)@file_get_contents($f), true) ?: []) : [];
    $e = $l[$uid] ?? null;
    return ($e && (int)($e['t'] ?? 0) > time() - 3600) ? $e : null;
}

// Salon où poster l'encart : même règle que le bot (sortie_channel_id d'abord), puis
// le salon de la commande /sortie, puis celui où l'Activité tourne — ce dernier vient
// du client, on vérifie auprès de Discord qu'il est bien dans la guilde.
function api_salon(array $u, $demande): array {
    global $CFG;
    $fixe = trim((string)($CFG['sortie_channel_id'] ?? ''));
    $lan  = api_lancement($u['id']);
    $id   = $fixe !== '' ? $fixe : (string)($lan['channel_id'] ?? '');
    $sur  = $id !== '';
    if (!$sur) $id = preg_match('/^\d{15,25}$/', (string)$demande) ? (string)$demande : '';
    if ($id === '') return ['id' => '', 'nom' => ''];
    [$code, $c] = api_discord('/channels/' . $id, 'Bot ' . ($CFG['bot_token'] ?? ''));
    $guilde = trim((string)($CFG['guild_id'] ?? ''));
    if (!$sur && ($code !== 200 || ($guilde !== '' && (string)($c['guild_id'] ?? '') !== $guilde))) return ['id' => '', 'nom' => ''];
    return ['id' => $id, 'nom' => (string)($c['name'] ?? '')];
}

// L'écriture a échoué : droits (le plus courant après un dépôt WinSCP) ou verrou pris.
// Le message dit lequel, avec le chemin relatif au site, pour corriger sans lire les journaux.
function api_echec_ecriture(string $fichier) {
    $rel = 'epice/data/' . basename($fichier);
    $dir = dirname($fichier);
    $proprio = function ($p) {
        $u = @fileowner($p); $g = @filegroup($p);
        $nu = ($u !== false && function_exists('posix_getpwuid')) ? (posix_getpwuid($u)['name'] ?? $u) : $u;
        $ng = ($g !== false && function_exists('posix_getgrgid')) ? (posix_getgrgid($g)['name'] ?? $g) : $g;
        return $nu . ':' . $ng . ' ' . substr(sprintf('%o', @fileperms($p)), -3);
    };
    if (!is_dir($dir)) api_out(500, ['error' => 'Dossier epice/data absent sur le serveur.']);
    if (!file_exists($fichier) && !is_writable($dir)) {
        api_out(500, ['error' => 'Le serveur ne peut pas créer ' . $rel . ' : dossier epice/data non inscriptible (' . $proprio($dir) . ', il faut dune:www-data 775).']);
    }
    if (file_exists($fichier) && !is_writable($fichier)) {
        api_out(500, ['error' => 'Le serveur ne peut pas écrire ' . $rel . ' (' . $proprio($fichier) . ', il faut dune:www-data 664).']);
    }
    api_out(503, ['error' => 'Fichier des sorties occupé, réessaie dans quelques secondes.']);
}

// Retire une sortie qu'on vient d'enregistrer (l'encart n'a pas pu être posté) et rend
// sa place à la sortie « vedette » qu'elle avait remplacée.
function api_annuler(string $sid, bool $site, $vedette = null) {
    if ($site) {
        $d = read_data();
        $d['sorties'] = array_values(array_filter($d['sorties'] ?? [], function ($s) use ($sid) { return ($s['id'] ?? '') !== $sid; }));
        if (($d['soiree_active']['id'] ?? '') === $sid) $d['soiree_active'] = $vedette;
        write_data($d);
    } else {
        $d = read_dstore();
        $d['sorties'] = array_values(array_filter($d['sorties'] ?? [], function ($s) use ($sid) { return ($s['id'] ?? '') !== $sid; }));
        write_dstore($d);
    }
}

// ================================================================== Routage
$action = (string)($_GET['action'] ?? '');

if ($action === 'image') {
    $nom = basename((string)($_GET['f'] ?? ''));
    $f = __DIR__ . '/../epice/img/' . $nom;
    if (!preg_match('/^[A-Za-z0-9_.-]+\.(jpe?g|png|webp)$/', $nom) || !is_file($f)) { http_response_code(404); exit; }
    $ext = strtolower(pathinfo($nom, PATHINFO_EXTENSION));
    header('Content-Type: ' . ($ext === 'png' ? 'image/png' : ($ext === 'webp' ? 'image/webp' : 'image/jpeg')));
    header('Content-Length: ' . filesize($f));
    header('Cache-Control: public, max-age=86400');
    readfile($f);
    exit;
}

if ($action === 'catalogue') {
    $types = [];
    foreach (SORTIE_TYPES as $id => $t) {
        if (!sortie_proposee($id)) continue;
        $types[] = ['id' => $id, 'label' => $t['label'], 'icon' => $t['icon'], 'desc' => $t['desc'] ?? '',
                    'sub' => sortie_sub($id), 'cat' => sortie_cat($id),
                    'postes' => $t['postes'] ? true : false, 'site' => !empty($t['site']),
                    'image' => api_banniere($id)];
    }
    $cats = [];
    foreach (SORTIE_CATEGORIES as $id => $c) $cats[] = ['id' => $id] + $c;
    $subs = [];
    foreach (SORTIE_SOUS_CATEGORIES as $id => $c) $subs[] = ['id' => $id] + $c;
    $durees = [];
    foreach (DUREE_OPTIONS as $v => $lib) $durees[] = ['v' => (string)$v, 'label' => $lib];
    $tz = new DateTimeZone(API_FUSEAU);
    api_out(200, [
        'familles' => $cats, 'sous' => $subs, 'types' => $types, 'durees' => $durees,
        'aujourdhui' => (new DateTime('now', $tz))->format('Y-m-d'),
        'maintenant' => (new DateTime('now', $tz))->format('H:i'),
        'jours_max' => API_JOURS_MAX,
        'rally_h' => RALLY_SEUIL_H,
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') api_out(405, ['error' => 'méthode non permise']);
$in = json_decode((string)file_get_contents('php://input'), true);
if (!is_array($in)) api_out(400, ['error' => 'requête illisible']);

if ($action === 'contexte') {
    $u = api_utilisateur($in);
    $lan = api_lancement($u['id']);
    api_out(200, [
        'user'  => $u,
        'mode'  => $lan ? (string)$lan['mode'] : '',
        'salon' => api_salon($u, $in['channel_id'] ?? ''),
    ]);
}

if ($action === 'creer') {
    $u = api_utilisateur($in);

    $stype = (string)($in['type'] ?? '');
    if (!array_key_exists($stype, SORTIE_TYPES) || !sortie_proposee($stype)) api_out(400, ['error' => 'Activité inconnue.']);
    $titre = api_txt($in['titre'] ?? '', 100);
    if ($titre === '') api_out(400, ['error' => 'Le titre est obligatoire.', 'champ' => 'titre']);

    $tz = new DateTimeZone(API_FUSEAU);
    $date = (string)($in['jour'] ?? '');
    $jour = DateTime::createFromFormat('!Y-m-d', $date, $tz);
    if (!$jour || $jour->format('Y-m-d') !== $date) api_out(400, ['error' => 'Choisis un jour.', 'champ' => 'jour']);
    $heure = parse_heure($in['heure'] ?? '');
    if ($heure === '') api_out(400, ['error' => 'Choisis une heure.', 'champ' => 'heure']);
    $debut = DateTime::createFromFormat('Y-m-d H:i', $date . ' ' . $heure, $tz);
    $now = new DateTime('now', $tz);
    if ($debut < (clone $now)->modify('-15 minutes')) api_out(400, ['error' => 'Ce créneau est déjà passé.', 'champ' => 'heure']);
    if ($debut > (clone $now)->modify('+' . API_JOURS_MAX . ' days')) api_out(400, ['error' => 'Pas plus de ' . API_JOURS_MAX . ' jours à l\'avance.', 'champ' => 'jour']);

    $duree = (string)($in['duree'] ?? '');
    if ($duree !== '' && !array_key_exists($duree, DUREE_OPTIONS)) api_out(400, ['error' => 'Durée inconnue.', 'champ' => 'duree']);

    $salon = api_salon($u, $in['channel_id'] ?? '');
    if ($salon['id'] === '') api_out(400, ['error' => 'Aucun salon où poster l\'encart : lance l\'interface depuis un salon de la guilde.']);

    $deja = sortie_doublon_recent($u['id'], $titre, $date, $heure);
    if ($deja !== null) api_out(409, ['error' => 'Cette activité vient d\'être créée : son encart est déjà dans le salon.']);

    $sortie = [
        'id'          => 'sortie_' . time(),
        'type'        => $stype,
        'date'        => $date,
        'heure'       => $heure,
        'titre'       => $titre,
        'zone'        => api_txt($in['zone'] ?? '', 100),
        'duree'       => $duree,
        'description' => api_txt($in['desc'] ?? '', 600, true),
        'statut'      => 'ouverte',
        'source'      => 'discord',
        'createur'    => $u['name'],
        'discord'     => [
            'user_id'    => $u['id'],
            'channel_id' => $salon['id'],
            'guild_id'   => trim((string)($CFG['guild_id'] ?? '')),
            'via'        => 'activite',
        ],
        'signups'     => [],
        'debriefs'    => [],
    ];

    // Même rangement que handle_create() : l'épice va dans le débrief et devient la
    // sortie « vedette », le reste dans le store Discord.
    $site = (bool)sortie_type($stype)['site'];
    $vedette = null;
    if ($site) {
        $d = read_data();
        $vedette = $d['soiree_active'] ?? null;
        $d['sorties'][] = $sortie;
        $d['soiree_active'] = ['id' => $sortie['id'], 'date' => $date, 'titre' => $titre, 'zone' => $sortie['zone'], 'statut' => 'ouverte'];
        if (!write_data($d)) api_echec_ecriture(data_file());
    } else {
        $ds = read_dstore();
        $ds['sorties'][] = $sortie;
        if (!write_dstore($ds)) api_echec_ecriture(dstore_file());
    }

    $mid = discord_post_message_api($salon['id'], build_sortie_message($sortie));
    if ($mid === '') {
        // Pas d'encart = personne ne peut s'inscrire : on n'en garde aucune trace.
        api_annuler($sortie['id'], $site, $vedette);
        api_out(502, ['error' => 'Le bot n\'a pas pu poster l\'encart dans ' . ($salon['nom'] !== '' ? '#' . $salon['nom'] : 'le salon') . ' (droits du bot ?). Rien n\'a été créé.']);
    }
    mutate_sortie($sortie['id'], function (&$s) use ($mid) { $s['discord']['message_id'] = $mid; });
    dlog('activite: sortie ' . $sortie['id'] . ' créée par ' . $u['name'] . ' (' . $stype . ')');

    api_out(200, [
        'ok' => true,
        'id' => $sortie['id'],
        'salon' => $salon,
        'lien' => 'https://discord.com/channels/' . ($sortie['discord']['guild_id'] ?: '@me') . '/' . $salon['id'] . '/' . $mid,
    ]);
}

api_out(400, ['error' => 'action inconnue']);
