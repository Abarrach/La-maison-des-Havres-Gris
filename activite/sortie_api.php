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
//  POST ?action=sorties   {jeton}      les sorties à venir ou en cours (écran d'accueil)
//  POST ?action=creer     {jeton, …}   crée la sortie et poste l'encart
//  POST ?action=voir      {jeton, id}  une sortie : inscrits (avatars), ma réponse,
//                                      composition (épice), droit de la modifier
//  POST ?action=inscrire  {jeton, id, statut, poste, creneaux, chef}
//  POST ?action=compo     {jeton, id, creneau, assignation, garder_parametres}
//                                      épice, créateur ou admin
//  POST ?action=parametres {jeton, id, creneau, couleurs, briefing_notes}
//                                      couleurs de groupe (+ consignes : créateur, admin) ;
//                                      un chef nommé dans la compo : les couleurs de SON
//                                      groupe seulement (cf. API_CHEF_GROUPES)
//  GET  ?action=module&m=raid-auto|raid-groups   les modules de composition du site
//                                      (epice/), relayés : une seule source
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
        [$c2, $membre] = api_discord('/guilds/' . $guilde . '/members/' . $moi['id'], 'Bot ' . $CFG['bot_token']);
        if ($c2 !== 200) api_out(403, ['error' => 'Réservé aux membres de la guilde.']);
    }

    $u = ['id' => (string)$moi['id'], 'name' => $nom,
          'admin' => api_est_admin((string)$moi['id'], $membre['roles'] ?? [])];
    $cache = array_filter($cache, function ($e) { return (int)($e['exp'] ?? 0) > time(); });
    $cache[$cle] = ['u' => $u, 'exp' => time() + API_DUREE_JETON];
    @file_put_contents($f, json_encode($cache), LOCK_EX);
    return $u;
}

// Admin du site, mêmes règles que discord_oauth.php (dco_compute_role) : un rôle Discord
// de admin_role_ids, ou un compte promu admin (users_SECURE_9x.json, lié par discord_id).
// On ne charge pas discord_oauth.php : il ouvre une session PHP à l'inclusion.
function api_est_admin(string $id, array $roles): bool {
    $oc = __DIR__ . '/../discord_oauth_config.php';
    $cfg = is_file($oc) ? @include $oc : null;
    foreach ((is_array($cfg) ? ($cfg['admin_role_ids'] ?? []) : []) as $rid) {
        if (in_array((string)$rid, array_map('strval', $roles), true)) return true;
    }
    $uf = __DIR__ . '/../users_SECURE_9x.json';
    $users = is_file($uf) ? (json_decode((string)@file_get_contents($uf), true) ?: []) : [];
    foreach ($users as $x) {
        if ((string)($x['discord_id'] ?? '') !== $id) continue;
        return ($x['role'] ?? '') === 'admin' || strcasecmp((string)($x['user'] ?? ''), 'Abarrach') === 0;
    }
    return false;
}

// Avatars des inscrits, par le bot (une requête par membre, en parallèle) ; gardés 6 h.
function api_avatars(array $ids): array {
    global $CFG;
    $f = __DIR__ . '/../epice/data/activite_avatars.json';
    $cache = is_file($f) ? (json_decode((string)@file_get_contents($f), true) ?: []) : [];
    $out = []; $manque = [];
    foreach (array_unique($ids) as $id) {
        if (!preg_match('/^\d{15,25}$/', (string)$id)) continue;
        if (isset($cache[$id]) && (int)$cache[$id]['t'] > time() - 21600) $out[$id] = $cache[$id]['url'];
        else $manque[] = $id;
    }
    $guilde = trim((string)($CFG['guild_id'] ?? ''));
    if ($manque && $guilde !== '' && !empty($CFG['bot_token']) && function_exists('curl_multi_init')) {
        $mh = curl_multi_init(); $hs = [];
        foreach (array_slice($manque, 0, 40) as $id) {
            $h = curl_init('https://discord.com/api/v10/guilds/' . $guilde . '/members/' . $id);
            curl_setopt_array($h, [CURLOPT_HTTPHEADER => ['Authorization: Bot ' . $CFG['bot_token']],
                CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6]);
            curl_multi_add_handle($mh, $h); $hs[$id] = $h;
        }
        do { $st = curl_multi_exec($mh, $actifs); if ($actifs) curl_multi_select($mh, 0.5); } while ($actifs && $st === CURLM_OK);
        foreach ($hs as $id => $h) {
            $m = json_decode((string)curl_multi_getcontent($h), true);
            $code = (int)curl_getinfo($h, CURLINFO_HTTP_CODE);
            curl_multi_remove_handle($mh, $h); curl_close($h);
            if ($code !== 200 || !is_array($m)) continue;
            $url = '';
            if (!empty($m['avatar'])) $url = 'https://cdn.discordapp.com/guilds/' . $guilde . '/users/' . $id . '/avatars/' . $m['avatar'] . '.png?size=64';
            elseif (!empty($m['user']['avatar'])) $url = 'https://cdn.discordapp.com/avatars/' . $id . '/' . $m['user']['avatar'] . '.png?size=64';
            $cache[$id] = ['url' => $url, 't' => time()];
            $out[$id] = $url;
        }
        curl_multi_close($mh);
        $cache = array_filter($cache, function ($e) { return (int)($e['t'] ?? 0) > time() - 86400; });
        @file_put_contents($f, json_encode($cache), LOCK_EX);
    }
    return $out;
}

// Une sortie ouverte et ce que l'appelant peut en faire.
function api_sortie(array $in, array $u): array {
    $id = (string)($in['id'] ?? '');
    if ($id === '') { $lan = api_lancement($u['id']); $id = (string)($lan['sortie_id'] ?? ''); }
    if (!preg_match('/^sortie_\d+$/', $id)) api_out(404, ['error' => 'Aucune activité choisie : ouvre l\'interface avec le bouton « Ouvrir » d\'un encart.']);
    $s = find_sortie($id);
    if (!$s) api_out(404, ['error' => 'Cette activité n\'existe plus.']);
    return $s;
}

function api_peut_composer(array $s, array $u): bool {
    return !empty($u['admin']) || (string)($s['discord']['user_id'] ?? '') === $u['id'];
}

// Un chef nommé au commandement règle les couleurs de SON groupe, rien d'autre (ni rôles,
// ni consignes). Le chef de sortie dirige toute la sortie : toutes les couleurs, Récolte
// comprise (elle n'a pas de chef à elle). Même table côté page (fiche.js).
const API_CHEF_GROUPES = ['cs' => ['recolte', 'defense', 'patrouille', 'base'], 'cdr' => ['defense'], 'cp' => ['patrouille'], 'cb' => ['base']];

// Les groupes dont l'utilisateur est chef dans une compo (les compos portent les noms d'inscription).
function api_chef_groupes(array $s, array $u, $c): array {
    if (!is_array($c)) return [];
    $noms = [strtolower(trim((string)$u['name']))];
    foreach ($s['signups'] ?? [] as $su) if ((string)($su['id'] ?? '') === $u['id']) $noms[] = strtolower(trim((string)($su['name'] ?? '')));
    $g = [];
    foreach (API_CHEF_GROUPES as $k => $types) {
        $n = strtolower(trim((string)($c['commandement'][$k] ?? '')));
        if ($n !== '' && in_array($n, $noms, true)) $g = array_merge($g, $types);
    }
    return array_values(array_unique($g));
}

// Par créneau ('0', '2'…) : les groupes dont l'utilisateur est chef. Absent = chef de rien.
function api_chef_de(array $s, array $u): array {
    $o = [];
    $compos = ['0' => $s['assignation'] ?? null];
    foreach ((is_array($s['assignations'] ?? null) ? $s['assignations'] : []) as $k => $v) $compos[(string)$k] = $v;
    foreach ($compos as $k => $c) { $g = api_chef_groupes($s, $u, $c); if ($g) $o[(string)$k] = $g; }
    return $o;
}

// Nettoyage d'une compo reçue : même forme que celle du site (debrief.html la normalise
// à la lecture), chaînes coupées, profondeur et taille bornées. Rien d'autre n'est jugé :
// les règles de composition (rôles en double, groupes de quatre) sont des AVERTISSEMENTS
// côté page, comme sur le site, pas des refus.
function api_compo_propre($v, int $prof = 0) {
    if ($prof > 6) return null;
    if (is_array($v)) {
        $o = [];
        $n = 0;
        foreach ($v as $k => $x) {
            if (++$n > 60) break;
            if (!is_int($k) && !preg_match('/^[a-z_]{1,30}$/', (string)$k)) continue;
            $o[$k] = api_compo_propre($x, $prof + 1);
        }
        return $o;
    }
    if (is_bool($v) || is_int($v)) return $v;
    if (is_string($v)) return api_txt($v, 2000, true);
    return null;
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

// Début et fin d'une sortie, en horodatages. Même règle que sortie_end_ts() du script de
// purge (epice/discord_sortie_cleanup.php) : durée « 8 » ou « 2h30 », 4 h si absente ou
// illisible. Sans heure, la journée entière. Sans date lisible : null (pas listée).
const API_DUREE_DEFAUT_H = 4;
function api_horaires(array $s, DateTimeZone $tz): ?array {
    $date = trim((string)($s['date'] ?? ''));
    $heure = trim((string)($s['heure'] ?? ''));
    $sansHeure = !preg_match('/^\d{2}:\d{2}$/', $heure);
    $dt = DateTime::createFromFormat('!Y-m-d H:i', $date . ' ' . ($sansHeure ? '00:00' : $heure), $tz);
    if (!($dt instanceof DateTime)) return null;
    if ($sansHeure) return [$dt->getTimestamp(), $dt->getTimestamp() + 86400];
    $d = trim((string)($s['duree'] ?? ''));
    $h = API_DUREE_DEFAUT_H;
    if (ctype_digit($d) && $d !== '') $h = (float)$d;
    elseif (preg_match('/^(\d+)\s*h\s*(\d+)?$/i', $d, $m)) $h = (float)$m[1] + (isset($m[2]) && $m[2] !== '' ? ((int)$m[2]) / 60 : 0);
    elseif (preg_match('/^\d+(?:[.,]\d+)?$/', $d)) $h = (float)str_replace(',', '.', $d);
    return [$dt->getTimestamp(), $dt->getTimestamp() + (int)round($h * 3600)];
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
// Bibliothèque pour les autres API de l'Activité (commandes_api.php) : identification,
// réponses, $CFG — sans le routage ci-dessous.
if (defined('DUNE_ACTIVITE_API_LIB')) return;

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

if ($action === 'module') {
    $m = (string)($_GET['m'] ?? '');
    $f = __DIR__ . '/../epice/' . $m . '.js';
    if (!in_array($m, ['raid-auto', 'raid-groups'], true) || !is_file($f)) { http_response_code(404); exit; }
    header('Content-Type: application/javascript; charset=utf-8');
    header('Cache-Control: no-cache');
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
        'sortie_id' => $lan ? (string)($lan['sortie_id'] ?? '') : '',
        'salon' => api_salon($u, $in['channel_id'] ?? ''),
    ]);
}

// Écran d'accueil : les sorties pas encore terminées, des deux stores (épice dans
// debriefs.json, le reste dans discord_sorties.json), les plus proches d'abord. On n'y
// montre QUE ce que l'encart du salon montre déjà à tous (activité, date, nombre
// d'inscrits) et la réponse de l'appelant : aucune liste de noms, l'activité de chacun
// reste l'affaire des admins (doctrine du site).
const API_SORTIES_MAX = 30;
if ($action === 'sorties') {
    $u = api_utilisateur($in);
    $tz = new DateTimeZone(API_FUSEAU);
    $now = time();
    $liste = [];
    foreach ([read_data()['sorties'] ?? [], read_dstore()['sorties'] ?? []] as $lot) {
        foreach ((array)$lot as $s) {
            if (!is_array($s) || !preg_match('/^sortie_\d+$/', (string)($s['id'] ?? ''))) continue;
            if (!in_array((string)($s['statut'] ?? 'ouverte'), ['', 'ouverte'], true)) continue;
            if (!empty($s['discord']['cleaned'])) continue;      // encart déjà retiré du salon
            $h = api_horaires($s, $tz);
            if (!$h || $h[1] <= $now) continue;
            $stype = (string)($s['type'] ?? 'epice');
            $t = sortie_type($stype);
            $presents = 0; $peutEtre = 0; $moi = null;
            foreach ($s['signups'] ?? [] as $su) {
                $st = (string)($su['statut'] ?? 'present');
                if ($st === 'present') $presents++;
                if ($st === 'maybe') $peutEtre++;
                if ((string)($su['id'] ?? '') === $u['id']) {
                    $p = (string)($su['poste'] ?? '');
                    $moi = ['statut' => $st, 'poste' => $p !== '' ? (string)(postes_all($stype)[$p] ?? '') : ''];
                }
            }
            $liste[] = [
                'id' => (string)$s['id'], 'type' => $stype, 'label' => $t['label'], 'icon' => $t['icon'],
                'titre' => (string)($s['titre'] ?? ''), 'date' => (string)($s['date'] ?? ''), 'heure' => (string)($s['heure'] ?? ''),
                'duree' => fmt_duree($s['duree'] ?? ''), 'image' => api_banniere($stype), 'site' => !empty($t['site']),
                'debut' => $h[0], 'en_cours' => $h[0] <= $now,
                'presents' => $presents, 'peut_etre' => $peutEtre, 'moi' => $moi,
            ];
        }
    }
    usort($liste, function ($a, $b) { return $a['debut'] <=> $b['debut']; });
    api_out(200, ['sorties' => array_slice($liste, 0, API_SORTIES_MAX), 'maintenant' => $now]);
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

if ($action === 'voir') {
    $u = api_utilisateur($in);
    $s = api_sortie($in, $u);
    $stype = (string)($s['type'] ?? 'epice');
    $t = sortie_type($stype);
    $signups = [];
    foreach ($s['signups'] ?? [] as $su) {
        $signups[] = ['id' => (string)($su['id'] ?? ''), 'name' => (string)($su['name'] ?? ''), 'poste' => (string)($su['poste'] ?? ''),
                      'statut' => (string)($su['statut'] ?? 'present'), 'chef' => !empty($su['chef_section']),
                      // null = pas de créneaux déclarés = disponible partout (cf. creneau_couverture)
                      'creneaux' => isset($su['creneaux']) && is_array($su['creneaux']) ? array_values(array_map('intval', $su['creneaux'])) : null];
    }
    $postes = [];
    if ($t['postes']) {
        $choix = postes_selectable($stype);
        foreach (postes_all($stype) as $pid => $lib) $postes[] = ['id' => $pid, 'label' => $lib, 'icon' => POSTE_ICON[$pid] ?? '•', 'choix' => array_key_exists($pid, $choix)];
    }
    $compos = null;
    if (!empty($t['site'])) {
        $compos = ['0' => $s['assignation'] ?? null];
        foreach (($s['assignations'] ?? []) as $k => $v) $compos[(string)$k] = $v;
    }
    api_out(200, [
        'sortie' => ['id' => $s['id'], 'type' => $stype, 'label' => $t['label'], 'icon' => $t['icon'], 'titre' => (string)($s['titre'] ?? ''),
                     'date' => (string)($s['date'] ?? ''), 'heure' => (string)($s['heure'] ?? ''), 'duree' => fmt_duree($s['duree'] ?? ''),
                     'zone' => (string)($s['zone'] ?? ''), 'description' => (string)($s['description'] ?? ''), 'statut' => (string)($s['statut'] ?? ''),
                     'createur' => (string)($s['createur'] ?? ''), 'image' => api_banniere($stype), 'site' => !empty($t['site'])],
        'signups'  => $signups,
        'avatars'  => api_avatars(array_column($signups, 'id')),
        'postes'   => $postes,
        'creneaux' => creneaux_sortie($s),
        'compos'   => $compos,
        'peut_composer' => !empty($t['site']) && api_peut_composer($s, $u),
        'peut_parametrer' => !empty($t['site']) && (api_peut_composer($s, $u) || (bool)api_chef_de($s, $u)),
        'chef_de'  => !empty($t['site']) ? (object)api_chef_de($s, $u) : new stdClass(),
        'moi'      => $u,
    ]);
}

if ($action === 'inscrire') {
    $u = api_utilisateur($in);
    $s = api_sortie($in, $u);
    if (($s['statut'] ?? '') !== 'ouverte') api_out(409, ['error' => 'Cette activité est close.']);
    $stype = (string)($s['type'] ?? 'epice');
    $statut = (string)($in['statut'] ?? '');
    $poste = '';
    $crens = null;
    if ($statut === 'retirer') {
        $fn = function (&$x) use ($u) { $x['signups'] = array_values(array_filter($x['signups'], function ($su) use ($u) { return ($su['id'] ?? '') !== $u['id']; })); };
    } else {
        if (!in_array($statut, ['present', 'maybe', 'absent'], true)) api_out(400, ['error' => 'Réponse inconnue.']);
        if ($statut === 'present' && sortie_type($stype)['postes']) {
            $poste = (string)($in['poste'] ?? '');
            if (!array_key_exists($poste, postes_selectable($stype))) api_out(400, ['error' => 'Choisis ton poste.', 'champ' => 'poste']);
            $blocs = creneaux_sortie($s);
            if ($blocs) {
                $permis = array_column($blocs, 'i');
                $crens = array_values(array_unique(array_filter(array_map('intval', (array)($in['creneaux'] ?? [])), function ($i) use ($permis) { return in_array($i, $permis, true); })));
                sort($crens);
                if (!$crens) api_out(400, ['error' => 'Coche au moins un créneau où tu es là.', 'champ' => 'creneaux']);
            }
        }
        $chef = !empty($in['chef']);
        $fn = function (&$x) use ($u, $poste, $statut, $crens, $chef) {
            upsert_signup($x, $u, $poste, $statut);
            foreach ($x['signups'] as &$su) {
                if (($su['id'] ?? '') !== $u['id']) continue;
                if ($crens !== null) $su['creneaux'] = $crens;
                if ($poste !== '') $su['chef_section'] = $chef; else unset($su['chef_section']);
            }
            unset($su);
        };
    }
    $maj = mutate_sortie($s['id'], $fn);
    if (!$maj) api_out(404, ['error' => 'Cette activité n\'existe plus.']);
    $encart = sortie_maj_encart($maj);
    api_out(200, ['ok' => true, 'encart' => $encart]);
}

if ($action === 'compo') {
    $u = api_utilisateur($in);
    $s = api_sortie($in, $u);
    if (empty(sortie_type($s['type'] ?? '')['site'])) api_out(400, ['error' => 'La composition ne concerne que l\'épice.']);
    if (!api_peut_composer($s, $u)) api_out(403, ['error' => 'Seuls l\'organisateur et les admins composent les groupes.']);
    if (($s['statut'] ?? '') !== 'ouverte') api_out(409, ['error' => 'Cette activité est close.']);
    $k = (int)($in['creneau'] ?? 0);
    $crens = creneaux_sortie($s);
    if ($k < 0 || ($k > 0 && !in_array($k, array_column($crens, 'i'), true))) api_out(400, ['error' => 'Créneau inconnu.']);
    if (!is_array($in['assignation'] ?? null) || strlen(json_encode($in['assignation'])) > 100000) api_out(400, ['error' => 'Composition illisible.']);
    $compo = api_compo_propre($in['assignation']);
    $garder = !empty($in['garder_parametres']);
    // Même écriture que save_assign du site (apply_compos, ancien client) : le créneau 0
    // est `assignation`, les relèves d'un rally sont dans `assignations`.
    $maj = mutate_sortie($s['id'], function (&$x) use ($k, $compo, $garder) {
        // L'organisateur n'a pas touché aux couleurs ni aux consignes : on garde celles
        // enregistrées, qu'un chef a pu régler entre-temps.
        $avant = $k === 0 ? ($x['assignation'] ?? null) : ($x['assignations'][$k] ?? null);
        if ($garder && is_array($avant)) foreach (['couleurs', 'briefing_notes'] as $p) if (array_key_exists($p, $avant)) $compo[$p] = $avant[$p];
        if ($k === 0) $x['assignation'] = $compo;
        else { $a = is_array($x['assignations'] ?? null) ? $x['assignations'] : []; $a[$k] = $compo; $x['assignations'] = $a; }
    });
    if (!$maj) api_out(404, ['error' => 'Cette activité n\'existe plus.']);
    $encart = sortie_maj_encart($maj);
    dlog('activite: compo ' . $s['id'] . ' créneau ' . $k . ' par ' . $u['name']);
    api_out(200, ['ok' => true, 'encart' => $encart]);
}

if ($action === 'parametres') {
    $u = api_utilisateur($in);
    $s = api_sortie($in, $u);
    if (empty(sortie_type($s['type'] ?? '')['site'])) api_out(400, ['error' => 'Les couleurs de groupe ne concernent que l\'épice.']);
    if (($s['statut'] ?? '') !== 'ouverte') api_out(409, ['error' => 'Cette activité est close.']);
    $k = (int)($in['creneau'] ?? 0);
    $avant = $k === 0 ? ($s['assignation'] ?? null) : ($s['assignations'][$k] ?? null);
    if (!is_array($avant)) api_out(409, ['error' => 'La composition de ce créneau n\'est pas encore faite.']);
    $orga = api_peut_composer($s, $u);
    $groupes = $orga ? API_CHEF_GROUPES['cs'] : api_chef_groupes($s, $u, $avant);
    if (!$groupes) api_out(403, ['error' => 'Seuls l\'organisateur, les admins et les chefs (pour la couleur de leur groupe) règlent les couleurs.']);
    $coul = is_array($in['couleurs'] ?? null) && strlen(json_encode($in['couleurs'])) < 5000 ? api_compo_propre($in['couleurs']) : [];
    $notes = $orga ? api_txt($in['briefing_notes'] ?? '', 2000, true) : null;
    // Seuls bougent les couleurs des groupes permis (fusion avec celles enregistrées, lues
    // sous verrou : deux chefs qui enregistrent ensemble ne s'écrasent pas) et, pour
    // l'organisateur, les consignes. Les rôles restent ceux de l'organisateur.
    $maj = mutate_sortie($s['id'], function (&$x) use ($k, $coul, $notes, $groupes) {
        $c = $k === 0 ? ($x['assignation'] ?? []) : ($x['assignations'][$k] ?? []);
        $co = is_array($c['couleurs'] ?? null) ? $c['couleurs'] : [];
        foreach ($groupes as $g) { if (array_key_exists($g, $coul)) $co[$g] = $coul[$g]; else unset($co[$g]); }
        $c['couleurs'] = $co;
        if ($notes !== null) $c['briefing_notes'] = $notes;
        if ($k === 0) $x['assignation'] = $c; else $x['assignations'][$k] = $c;
    });
    if (!$maj) api_out(404, ['error' => 'Cette activité n\'existe plus.']);
    $encart = sortie_maj_encart($maj);
    dlog('activite: couleurs/consignes ' . $s['id'] . ' créneau ' . $k . ' par ' . $u['name']);
    api_out(200, ['ok' => true, 'encart' => $encart]);
}

api_out(400, ['error' => 'action inconnue']);
