<?php
// Test : epice/situation_sortie.php (cron) et epice/situation_image.php, de bout en bout.
//   php tools/test_situation_sortie.php [--garder]
// Copie le bot dans un dossier temporaire et remplace Discord par un serveur local qui tient
// la liste des messages : rien ne part sur le réseau. Les heures sont jouées en déplaçant la
// sortie autour de l'instant présent. --garder : laisse les images produites, pour les regarder.

$racine = dirname(__DIR__);
$tmp = sys_get_temp_dir() . '/test_situation_' . getmypid();
foreach (['epice/data', 'epice/fonts', 'faux'] as $d) mkdir("$tmp/$d", 0775, true);
foreach (glob("$racine/epice/fonts/*.ttf") as $f) copy($f, "$tmp/epice/fonts/" . basename($f));
foreach (['epice/situation_sortie.php', 'epice/situation_image.php', 'epice/partage_sondage.php'] as $f) copy("$racine/$f", "$tmp/$f");
$port = 8900 + getmypid() % 900;
foreach (['dd_discord.php', 'epice/discord_sortie.php', 'epice/data-api.php'] as $f) {
    $c = str_replace('https://discord.com/api/v10', "http://127.0.0.1:$port/faux/index.php", file_get_contents("$racine/$f"), $n);
    if (!$n) { echo "Adresse de Discord introuvable dans $f : test à revoir.\n"; exit(1); }
    file_put_contents("$tmp/$f", $c);
}
const SALON = '123456789012345678';
function config(array $plus = []) {
    global $tmp, $racine, $port;
    $c = $plus + ['bot_token' => 'faux', 'situation_channel_id' => SALON, 'site_url' => "http://127.0.0.1:$port", 'activite_sorties' => true, 'alerte_user_id' => '900000000000000009'];
    file_put_contents("$tmp/epice/discord_sortie_config.php", '<?php return ' . var_export($c, true) . ' + require ' . var_export("$racine/epice/discord_sortie_config.example.php", true) . ';');
}
// Faux Discord : messages présents, journal des appels, pannes à la demande.
file_put_contents("$tmp/faux/index.php", '<?php
$d = __DIR__; $l = is_file("$d/etat.json") ? json_decode(file_get_contents("$d/etat.json"), true) : ["n" => 0, "msg" => [], "mp" => []];
$m = $_SERVER["REQUEST_METHOD"]; $u = $_SERVER["PATH_INFO"] ?? ""; $c = json_decode(file_get_contents("php://input"), true); $code = 200; $r = [];
if ($u === "/users/@me/channels") $r = ["id" => "777"];
elseif ($u === "/channels/777/messages") { $l["mp"][] = $c["content"]; $r = ["id" => "1"]; }
elseif (is_file("$d/refus")) { $code = 403; $r = ["message" => "Missing Access"]; }
elseif ($m === "POST") {
    $id = "";
    foreach ($l["msg"] as $k => $x) if (($x["nonce"] ?? "") !== "" && $x["nonce"] === ($c["nonce"] ?? "")) $id = $k;
    if ($id === "") { $id = (string)(90000 + ++$l["n"]); $l["msg"][$id] = $c + ["salon" => explode("/", $u)[2]]; }
    $r = ["id" => $id];
    if (is_file("$d/perdu")) { unlink("$d/perdu"); $code = 502; $r = []; }
} elseif ($m === "DELETE") { $id = basename($u); if (isset($l["msg"][$id])) { unset($l["msg"][$id]); $code = 204; } else $code = 404; }
elseif ($m === "PATCH") { $id = basename($u); if (isset($l["msg"][$id])) $l["msg"][$id] = $c + $l["msg"][$id]; else $code = 404; }
else $code = 404;
file_put_contents("$d/etat.json", json_encode($l)); http_response_code($code); if ($code !== 204) echo json_encode($r);');
$srv = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", '-t', $tmp], [1 => ['file', "$tmp/s.log", 'a'], 2 => ['file', "$tmp/s.log", 'a']], $p);
// Le site appelle Discord : un serveur PHP ne sait pas s'appeler lui-même, d'où le second.
$site = $port - 1000;   // au-dessus de 10 400, Windows réserve des plages
$srv2 = proc_open([PHP_BINARY, '-S', "127.0.0.1:$site", '-t', $tmp], [1 => ['file', "$tmp/s2.log", 'a'], 2 => ['file', "$tmp/s2.log", 'a']], $p);
foreach ([$port, $site] as $x) for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $x); $i++) usleep(50000);

$ok = 0; $ko = 0;
function verif($cond, $nom) { global $ok, $ko, $sortie; if ($cond) $ok++; else { $ko++; echo "ÉCHEC : $nom\n   " . str_replace("\n", "\n   ", $sortie) . "\n"; } }
function passage(string ...$opt): string { global $tmp, $sortie; exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg("$tmp/epice/situation_sortie.php") . ' ' . implode(' ', $opt) . ' 2>&1', $o); return $sortie = implode("\n", $o); }
function msgs(): array { global $tmp; return is_file("$tmp/faux/etat.json") ? json_decode(file_get_contents("$tmp/faux/etat.json"), true)['msg'] : []; }
function images(): array { global $tmp; return array_map('basename', glob("$tmp/epice/situations/*.png") ?: []); }
function ecrire(array $s) { global $tmp; file_put_contents("$tmp/epice/data/debriefs.json", json_encode(['soiree_active' => null, 'sorties' => $s], JSON_UNESCAPED_UNICODE)); }
/** Une sortie qui part dans $min minutes. */
function sortie(int $min, array $plus = []): array {
    $d = new DateTime('@' . (time() + 60 * $min)); $d->setTimezone(new DateTimeZone('Europe/Paris'));
    return $plus + ['id' => 'sortie_1', 'type' => 'epice', 'titre' => 'Épice du mercredi', 'date' => $d->format('Y-m-d'), 'heure' => $d->format('H:i'), 'duree' => '2', 'zone' => 'E5',
        'statut' => 'ouverte', 'discord' => [], 'signups' => [['id' => '900000000000000001', 'name' => 'Aria', 'statut' => 'present'], ['id' => '900000000000000002', 'name' => 'AbsentConnu', 'statut' => 'absent']], 'assignation' => compo()];
}
function compo(string $nord = 'Dorin'): array {
    return ['commandement' => ['cs' => 'Aria', 'cdr' => $nord, 'cp' => 'Elsk'], 'briefing_notes' => "Rendez-vous 15 min avant\nà la base", 'recolte' => [['transporteur' => 'Aria', 'moissonneur' => 'Brann']],
        'defense' => [['nord' => ['nom' => $nord, 'assaut' => true], 'sud' => ['nom' => 'Œdipe'], 'est' => ['nom' => 'Hask', 'cac' => true], 'ouest' => ['nom' => 'Nesh']]],
        'distance' => ['pilotes' => [['nom' => 'Elsk', 'cac' => true]]], 'recon' => ['scouts' => [['nom' => 'Iven']]],
        'couleurs' => ['recolte' => ['jaune'], 'defense' => [['premiere' => 'bleu', 'seconde' => 'blanc', 'note' => 'Bleu sur le nez']], 'patrouille' => 'rouge']];
}

// ---- Avant l'heure, compo vide
config(['situation_channel_id' => '']);
ecrire([sortie(20)]);
verif(strpos(passage(), 'situation_channel_id non renseigné') !== false && !msgs(), 'sans salon configuré : rien ne part');
config();
ecrire([sortie(65)]); passage(); verif(!msgs(), 'à 1 h 05 : rien');
ecrire([sortie(58)]); passage('--dry'); verif(strpos($sortie, 'publierait') !== false, 'à 58 min : c\'est l\'heure');
ecrire([sortie(20, ['assignation' => ['commandement' => ['cs' => 'Aria']]])]); passage(); verif(!msgs(), 'un chef sans équipe : on attend la compo');
ecrire([sortie(20, ['type' => 'labo'])]); passage(); verif(!msgs(), 'autre activité que l\'épice : rien');
ecrire([sortie(20)]); passage('--dry'); verif(!msgs() && !images() && strpos($sortie, 'publierait') !== false, '--dry : rien posté ni écrit');

// ---- Publication
passage(); $m = msgs(); $un = reset($m) ?: []; $txt = json_encode($un, JSON_UNESCAPED_UNICODE);
verif(count($m) === 1 && $un['salon'] === SALON, 'à 20 min : publiée une fois, dans le bon salon');
$url = $un['embeds'][0]['image']['url'] ?? ''; $png = $url ? @file_get_contents($url) : '';
verif(substr((string)$png, 1, 3) === 'PNG' && count(images()) === 1, 'image servie par le site');
verif(strpos($txt, 'Rendez-vous 15 min avant') !== false && strpos($txt, 'ouvrir:sortie_1') !== false, 'consignes et bouton Ouvrir');
verif(strpos($txt, 'AbsentConnu') === false && ($un['allowed_mentions'] ?? null) === ['parse' => []], 'ni absent, ni mention');
passage(); passage(); verif(array_keys(msgs()) === array_keys($m), 'passages suivants : pas de doublon');
if (in_array('--garder', $argv, true)) file_put_contents(sys_get_temp_dir() . '/situation_test.png', $png);

// ---- Changements
$s = sortie(20); $s['signups'][] = ['id' => '900000000000000003', 'name' => 'Tardif', 'statut' => 'present']; ecrire([$s]);
passage(); verif(array_keys(msgs()) === array_keys($m), 'nouvel inscrit sans poste : le message ne bouge pas');
ecrire([sortie(20, ['assignation' => compo('Remplaçant')])]); passage(); $m2 = msgs();
verif(count($m2) === 1 && array_keys($m2) !== array_keys($m) && count(images()) === 1, 'remplacement : un message neuf, l\'ancien et son image partis');
file_put_contents("$tmp/epice/data/debriefs.json", ''); passage(); verif(msgs() === $m2, 'fichier du site lu en pleine écriture : rien touché');

// ---- Déplacement, fins
ecrire([sortie(300, ['assignation' => compo('Remplaçant')])]); passage(); verif(!msgs() && !images(), 'sortie déplacée : message retiré');
ecrire([sortie(10)]); passage(); verif(count(msgs()) === 1, 'puis reposté 1 h avant la nouvelle heure');
ecrire([sortie(-60)]); passage(); verif(count(msgs()) === 1, 'en cours de sortie : toujours là');
ecrire([sortie(-60, ['statut' => 'archivée'])]); passage(); verif(!msgs(), 'clôture sur le site : supprimé');
ecrire([sortie(-90)]); passage(); verif(count(msgs()) === 1, 'compo faite en retard, sortie commencée : publiée');
ecrire([sortie(-121)]); passage(); verif(!msgs(), 'fin prévue atteinte sans clôture : supprimé');
passage(); verif(!msgs(), 'sortie finie : jamais republiée');
ecrire([sortie(10)]); passage(); ecrire([sortie(10, ['discord' => ['cleaned' => true]])]); passage(); verif(!msgs(), 'post retiré avec 🗑️ : supprimé');
ecrire([sortie(10)]); passage(); ecrire([]); passage(); verif(!msgs(), 'sortie supprimée du site : supprimé');

// ---- Pannes
touch("$tmp/faux/perdu"); ecrire([sortie(10)]); passage(); passage(); verif(count(msgs()) === 1, 'réponse de Discord perdue : pas de doublon');
touch("$tmp/faux/refus"); ecrire([]); passage(); passage(); verif(count(msgs()) === 1 && strpos($sortie, 'nouvel essai') !== false, 'suppression refusée : gardée en mémoire');
unlink("$tmp/faux/refus"); passage(); verif(!msgs() && !images(), '… et refaite au passage suivant');
touch("$tmp/faux/refus"); ecrire([sortie(10)]); passage(); passage(); $mp = json_decode(file_get_contents("$tmp/faux/etat.json"), true)['mp'];
verif(count($mp) === 1 && strpos($mp[0], 'Voir le salon') !== false && !images(), 'salon refusé : une seule alerte, avec le remède');
unlink("$tmp/faux/refus"); passage(); verif(count(msgs()) === 1, 'panne finie : publiée (rattrapage)');
$f = "$tmp/epice/data/situations.json"; $bon = file_get_contents($f); file_put_contents($f, '{'); passage(); verif(count(msgs()) === 1, 'état abîmé : on ne reposte pas'); file_put_contents($f, $bon);
$v = fopen("$tmp/epice/data/situations.lock", 'c'); flock($v, LOCK_EX); ecrire([]); passage(); verif(count(msgs()) === 1 && strpos($sortie, 'déjà en cours') !== false, 'deux crons à la fois : le second passe son tour'); fclose($v); passage();

// ---- Repli en texte
ecrire([sortie(10, ['assignation' => compo('Жанна')])]); passage(); $x = array_values(msgs())[0] ?? [];
verif(!isset($x['embeds'][0]['image']) && strpos($x['embeds'][0]['description'] ?? '', '**Défense rapprochée** : N Жанна 🛡️') !== false, 'pseudo hors alphabet latin : message en texte');
ecrire([]); passage(); rename("$tmp/epice/fonts", "$tmp/epice/fonts_"); ecrire([sortie(10)]); passage(); $x = array_values(msgs())[0] ?? [];
verif(strpos($x['embeds'][0]['description'] ?? '', '🟡 **Récolte** : Aria, Brann') !== false, 'police absente : message en texte'); rename("$tmp/epice/fonts_", "$tmp/epice/fonts");
ecrire([]); passage();

// ---- Rally, deux sorties, essai
ecrire([sortie(-150, ['duree' => '8', 'assignations' => ['1' => compo('Жанна')]])]); passage(); $x = json_encode(msgs(), JSON_UNESCAPED_UNICODE); verif(count(msgs()) === 1 && strpos($x, 'Créneau') !== false && strpos($x, 'N Жанна') !== false, 'rally : créneau en cours annoncé, avec la compo de la relève');
ecrire([sortie(10), sortie(15, ['id' => 'sortie_2'])]); passage(); verif(count(msgs()) === 2, 'deux sorties : deux messages'); ecrire([]); passage();
ecrire([sortie(600)]); passage('--essai'); verif(count(msgs()) === 1, '--essai : poste sans attendre'); passage(); verif(!msgs(), '… et le passage suivant retire');
passage('--apercu=' . escapeshellarg("$tmp/a.png")); verif(is_file("$tmp/a.png") && !msgs(), '--apercu : image dans un fichier, rien posté');
verif(strpos(passage('--fenetres'), 'compo faite → pas encore l\'heure') !== false, '--fenetres');

// ---- Sondage du partage (sortie de 2 h : à -110 min il reste 10 min)
file_put_contents("$tmp/epice/auth_epice.php", '<?php $R = is_file(__DIR__ . "/joueur") ? "user" : "admin"; $J = (string)@file_get_contents(__DIR__ . "/joueur"); $_SESSION = ["discord_id" => ctype_digit($J) ? $J : ""]; function epice_user() { return $GLOBALS["J"]; } function epice_role() { return $GLOBALS["R"]; } function epice_can_organize() { return $GLOBALS["R"] === "admin"; } function epice_owns_sortie($s) { return epice_can_organize(); } function epice_require_admin() {} function epice_require_organize() { if (!epice_can_organize()) exit("{\"ok\":false}"); } function epice_require_login() {}');
file_put_contents("$tmp/clic.php", '<?php define("DUNE_SORTIE_LIB", true); require __DIR__ . "/epice/discord_sortie.php"; handle_part(["application_id" => "app", "token" => $argv[3] ?? "", "member" => ["user" => ["id" => $argv[1], "username" => "x"]]], $argv[2]);');
function clic(string $uid, string $choix, string $jeton = ''): array { global $tmp, $sortie; return json_decode($sortie = (string)shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg("$tmp/clic.php") . " $uid $choix:sortie_1 $jeton"), true) ?: []; }
function api(string $action, array $corps): array { global $site, $sortie; return json_decode($sortie = (string)file_get_contents("http://127.0.0.1:$site/epice/data-api.php?action=$action", false, stream_context_create(['http' => ['method' => 'POST', 'header' => 'Content-Type: application/json', 'content' => json_encode($corps)]])), true) ?: []; }
function choix(): array { global $tmp; return json_decode((string)@file_get_contents("$tmp/epice/data/partage_choix.json"), true)['sortie_1'] ?? []; }
$pres = ['presence' => ['ticks' => ['2026-12-23T21:00' => ['11', '12', '13'], '2026-12-23T21:30' => ['11', '12', '13']], 'noms' => ['11' => 'Aria', '12' => 'Brann', '13' => 'Dorin']], 'assignation' => []];
ecrire([]); passage();
ecrire([sortie(-105, $pres)]); passage(); verif(!msgs(), 'sondage : rien à 15 min de la fin');
ecrire([sortie(-111, ['assignation' => []])]); passage(); verif(!msgs(), 'sondage : rien sans présence relevée');
ecrire([sortie(-111, $pres)]); passage('--dry'); verif(!msgs() && strpos($sortie, 'posterait le sondage') !== false, 'sondage : --dry');
passage(); passage(); $m = array_values(msgs()); $txt = json_encode($m, JSON_UNESCAPED_UNICODE);
verif(count($m) === 1 && strpos($txt, 'part:melange:sortie_1') !== false && $m[0]['salon'] === SALON, 'sondage : posté une seule fois à 9 min de la fin');
$r = clic('11', 'melange'); verif(($r['type'] ?? 0) === 7 && strpos($r['data']['embeds'][0]['description'], "Mélange : **1**\nAria") !== false, 'clic : compteur et nom à jour');
passage(); verif(count(msgs()) === 1 && strpos(array_values(msgs())[0]['embeds'][0]['description'], "Mélange : **1**\nAria") !== false, 'le cron remet le message à jour, sans le doubler');
$r = clic('77', 'sable'); verif(strpos($r['data']['embeds'][0]['description'], "Sable épicé : **1**\nx") !== false, 'votant ni inscrit ni présent : son nom vient du clic');
clic('11', 'don'); verif(choix() == ['11' => 'don', '77' => 'sable'], 'changer d\'avis remplace la réponse');
clic('12', 'melange', 'jeton'); verif(strpos(json_encode(msgs(), JSON_UNESCAPED_UNICODE), 'Noté : 🟠 **Mélange**') !== false, 'confirmation privée envoyée');
verif((clic('11', 'or')['type'] ?? 0) === 4 && count(choix()) === 3, 'choix inconnu refusé');
$l = []; for ($i = 0; $i < 10; $i++) $l[] = proc_open([PHP_BINARY, "$tmp/clic.php", (string)(100 + $i), 'sable:sortie_1'], [1 => ['file', "$tmp/c.log", 'a']], $p2);
foreach ($l as $x) proc_close($x); verif(count(choix()) === 13, 'dix clics simultanés : aucun perdu');
// Aria donne, Brann en mélange, Dorin sans réponse (sable) : 40 000 à deux.
$t = $pres['presence']['ticks'];
$r = api('save_presence', ['sid' => 'sortie_1', 'ticks' => $t, 'volume' => 40000, 'choix' => []]); $q = array_column($r['parts']['lignes'] ?? [], null, 'nom');
verif(($q['Aria']['part'] ?? 1) === 0 && ($q['Brann']['melange'] ?? 0) === 780 && ($q['Brann']['sable'] ?? 1) === 0 && ($q['Dorin']['sable'] ?? 0) === 20000, 'le site calcule avec les réponses du sondage');
foreach ([[1, 520, 5000], ['1', 520, 5000], ['0,7', 520, 0], ['n\'importe quoi', 780, 0], [null, 780, 0]] as [$reg, $me, $sa]) {
    config(['partage_seuil_melange' => $reg]); $q = array_column(api('save_presence', ['sid' => 'sortie_1', 'volume' => 40000])['parts']['lignes'] ?? [], null, 'nom');
    verif([$q['Brann']['melange'] ?? null, $q['Brann']['sable'] ?? null] === [$me, $sa], 'seuil du mélange lu dans la config : ' . json_encode($reg));
}
config();
$r = api('save_presence', ['sid' => 'sortie_1', 'ticks' => array_map(function ($x) { return ['11', '12']; }, $t), 'volume' => 40000, 'choix' => ['11' => 'sable', '12' => 'or']]); $q = array_column($r['parts']['lignes'] ?? [], null, 'nom');
verif(!isset($q['Dorin']) && ($q['Aria']['part'] ?? 0) === 20000 && ($q['Brann']['choix'] ?? '') === 'melange', 'membre retiré, choix corrigé, correction invalide ignorée');
$t['2026-12-23T21:30'][] = '900000000000000001'; api('save_presence', ['sid' => 'sortie_1', 'ticks' => $t, 'volume' => 40000]);
$d = json_decode(file_get_contents("$tmp/epice/data/debriefs.json"), true)['sorties'][0]; verif(($d['presence']['noms']['900000000000000001'] ?? '') === 'Aria' && !isset($d['sondage']), 'inscrit ajouté à la main : nommé ; réponses pas recopiées dans debriefs.json');
$r = api('list', ['sid' => 'sortie_1']); verif(($r['sortie']['sondage']['12'] ?? '') === 'melange' && !empty($r['parts']['volume']), 'la page relit réponses et parts');
// Volontaire du partage : rien avant d'être désigné, puis le partage et lui seul.
$joueur = function (string $id) use ($tmp) { if ($id === '') @unlink("$tmp/epice/joueur"); else file_put_contents("$tmp/epice/joueur", $id); };
$essai = function () use ($t) { return [api('partage_charger&sid=sortie_1', [])['ok'] ?? null, api('save_presence', ['sid' => 'sortie_1', 'ticks' => $t, 'volume' => 40000])['ok'] ?? null]; };
$joueur('12'); verif($essai() === [false, false] && (api('publish_shares', ['sid' => 'sortie_1'])['ok'] ?? null) === false && (api('set_partageur', ['sid' => 'sortie_1', 'id' => '12'])['ok'] ?? null) === false && api('partages', [])['sorties'] === [], 'simple joueur : aucun droit, ne peut pas se désigner');
$joueur(''); verif((api('set_partageur', ['sid' => 'sortie_1', 'id' => '999'])['ok'] ?? null) === false, 'inconnu refusé comme volontaire'); verif(!empty(api('set_partageur', ['sid' => 'sortie_1', 'id' => '12'])['ok']), 'volontaire désigné');
$joueur('13'); verif($essai() === [false, false], 'un autre joueur : toujours rien');
// Connexion par mot de passe : pas d'identifiant Discord en session, celui du compte fait foi.
file_put_contents("$tmp/users_SECURE_9x.json", json_encode([['user' => 'Brann', 'discord_id' => '12'], ['user' => 'Sans'], ['user' => 'Dorin', 'discord_id' => '13']]));
foreach (['Brann' => 1, 'Sans' => 0, 'Dorin' => 0, 'Inconnu' => 0] as $q => $att) { $joueur($q); verif($essai() === [(bool)$att, (bool)$att] && count(api('partages', [])['sorties']) === $att, "mot de passe, compte $q"); }
$joueur(''); verif((api('set_partageur', ['sid' => 'sortie_1', 'id' => '11'])['relie'] ?? null) === false && (api('set_partageur', ['sid' => 'sortie_1', 'id' => '12'])['relie'] ?? null) === true, 'volontaire sans compte relié : signalé');
$joueur('12'); verif($essai() === [true, true] && count(api('partages', [])['sorties']) === 1, 'volontaire : charge et enregistre');
$x = api('partage_charger&sid=sortie_1', []); verif(strpos($sortie, 'AbsentConnu') === false && !isset($x['assignation'], $x['debriefs']), 'volontaire : ni absents ni compo');
verif((api('list&sid=sortie_1', [])['ok'] ?? null) === false && (api('close_soiree', ['id' => 'sortie_1'])['ok'] ?? null) === false, 'volontaire : ni page Admin, ni clôture');
// L'API publie par une adresse en dur, remplacée ici par le faux Discord.
config(['partage_channel_id' => '555']);
$im = imagecreatetruecolor(4, 4); ob_start(); imagepng($im); $png = 'data:image/jpeg;base64,' . base64_encode(ob_get_clean());
$img = function (string $a, $i) { return api($a, ['sid' => 'sortie_1', 'image' => $i]); };
$joueur('13'); verif(($img('partage_image', $png)['ok'] ?? null) === false && !glob("$tmp/uploads/*"), 'image : refusée à un autre joueur'); $joueur('12');
verif(($img('partage_image', 'data:image/png;base64,' . base64_encode('<?php echo 1;'))['ok'] ?? null) === false && ($img('partage_image', ['x'])['ok'] ?? null) === false && !glob("$tmp/uploads/*"), 'image : faux fichier refusé, rien écrit');
$x = $img('partage_image', $png)['images'] ?? []; verif(count($x) === 1 && substr($x[0], -4) === '.png' && is_file("$tmp/$x[0]"), 'image : écrite, extension prise dans le contenu');
$img('partage_image_retirer', $x[0]); verif(!glob("$tmp/uploads/*"), 'image retirée : fichier effacé');
$img('partage_image_retirer', '../epice/data/debriefs.json'); verif(is_file("$tmp/epice/data/debriefs.json"), 'image : on ne peut pas effacer autre chose');
$img('partage_image', $png); $x_img = $img('partage_image', $png)['images'] ?? []; verif(count($x_img) === 2 && ($img('partage_image', $png)['ok'] ?? null) === false && count(glob("$tmp/uploads/*")) === 2, 'image : deux au plus');
api('save_presence', ['sid' => 'sortie_1', 'ticks' => $t, 'volume' => 40000]);
$r = api('publish_shares', ['sid' => 'sortie_1', 'precisions' => 'RDV à ma base @everyone']); $x = json_encode(msgs(), JSON_UNESCAPED_UNICODE); verif(!empty($r['ok']) && strpos($x, 'à parts égales') !== false && strpos($x, 'mélange') !== false && strpos($x, 'Orni d') === false && strpos($x, 'orni d') !== false && strpos($x, 'RDV à ma base') !== false && strpos($x, 'par point') === false, 'partage publié par le volontaire : formes, précisions, sans points');
verif(count(array_filter(msgs(), function ($m) { return strpos($m['content'] ?? '', 'RDV') !== false && ($m['allowed_mentions'] ?? null) === ['parse' => []]; })) === 1, 'aucune mention possible par les précisions');
$e = array_values(array_filter(msgs(), function ($m) { return strpos($m['content'] ?? '', 'RDV') !== false; }))[0]['embeds'] ?? [];
verif(array_column(array_column($e, 'image'), 'url') === ["http://127.0.0.1:$port/$x_img[0]", "http://127.0.0.1:$port/$x_img[1]"] && @file_get_contents($e[0]['image']['url']) !== false && $e[0]['url'] === $e[1]['url'], 'les deux images dans le message, adresses lisibles');
$img('partage_image_retirer', $x_img[0]); verif(is_file("$tmp/$x_img[0]"), 'image publiée puis retirée : fichier gardé pour Discord');
// Deuxième publication : le même message est corrigé, images comprises.
$part = function () { return array_filter(msgs(), function ($m) { return strpos($m['content'] ?? '', 'RDV') !== false; }); };
$publier = function (string $t) { return api('publish_shares', ['sid' => 'sortie_1', 'precisions' => $t]); };
$avant = array_keys($part()); $n = count(msgs());
api('save_presence', ['sid' => 'sortie_1', 'volume' => 77000]); verif(strpos(json_encode($part()), 'corrigé') === false && count(msgs()) === $n, 'enregistrer et calculer : Discord inchangé');
$r = $publier('RDV corrigé'); $m = array_values($part())[0] ?? [];
verif(!empty($r['ok']) && strpos($r['message'], 'mis à jour') !== false && (string)$r['post']['id'] === (string)$avant[0] && count(msgs()) === $n && array_keys($part()) === $avant && strpos($m['content'], 'RDV corrigé') !== false && strpos($m['content'], '77') !== false && count($m['embeds']) === 1, 'post corrigé en place, sans doublon');
$img('partage_image_retirer', $x_img[1]); $publier('RDV corrigé'); verif((array_values($part())[0]['embeds'] ?? null) === [], 'dernière image retirée : elle quitte le post');
touch("$tmp/faux/refus"); $r = $publier('RDV refus'); unlink("$tmp/faux/refus"); verif(($r['ok'] ?? null) === false && count(msgs()) === $n, 'mise à jour refusée : erreur affichée, pas de second post');
$e = json_decode(file_get_contents("$tmp/faux/etat.json"), true); unset($e['msg'][$avant[0]]); file_put_contents("$tmp/faux/etat.json", json_encode($e));
$r = $publier('RDV neuf'); verif(!empty($r['ok']) && strpos($r['message'], 'publiée') !== false && (string)$r['post']['id'] !== (string)$avant[0] && count($part()) === 1, 'post supprimé sur Discord : un nouveau part');
$publier('RDV neuf 2'); verif(count($part()) === 1 && strpos(json_encode($part()), 'RDV neuf 2') !== false, '… et c\'est lui qu\'on corrige ensuite');
$joueur('12'); foreach ([[1, 1], [8, 0]] as [$j, $att]) {
    $e = json_decode($brut = file_get_contents("$tmp/epice/data/debriefs.json"), true); $e['sorties'][0]['statut'] = 'archivée'; $e['sorties'][0]['presence']['publie'] = date('c', time() - $j * 86400);
    file_put_contents("$tmp/epice/data/debriefs.json", json_encode($e)); verif(count(api('partages', [])['sorties']) === $att, "volontaire, sortie clôturée et publiée depuis $j jour(s)"); file_put_contents("$tmp/epice/data/debriefs.json", $brut);
}
verif((json_decode(file_get_contents("$tmp/epice/data/debriefs.json"), true)['sorties'][0]['presence']['precisions'] ?? '') === 'RDV neuf 2', 'précisions enregistrées');
$joueur(''); api('set_partageur', ['sid' => 'sortie_1', 'id' => '']); $joueur('12'); verif($essai() === [false, false], 'volontaire retiré : plus de droit'); $joueur('');
config();
$d = sortie(-111, $pres); $d['presence']['publie'] = 'x'; ecrire([$d]); verif((clic('11', 'sable')['type'] ?? 0) === 4 && choix()['11'] === 'don', 'partage publié : plus de vote');
passage(); verif(strpos(json_encode(msgs()), 'part:melange') === false, 'partage publié : sondage retiré');
passage(); verif(strpos(json_encode(msgs()), 'part:melange') === false, '… et jamais reposté');
ecrire([]); passage(); ecrire([sortie(-111, $pres)]); passage(); ecrire([sortie(-200, ['statut' => 'archivée'] + $pres)]); passage(); verif(strpos(json_encode(msgs()), 'part:melange') !== false, 'sortie finie et clôturée : le sondage reste');
ecrire([sortie(-1600, $pres)]); passage(); verif(strpos(json_encode(msgs()), 'part:melange') !== false, 'gardé 24 h à partir de l\'envoi');
$e = json_decode(file_get_contents($f), true); $e['sondages']['sortie_1']['ts'] -= 90000; file_put_contents($f, json_encode($e)); passage(); verif(strpos(json_encode(msgs()), 'part:melange') === false, 'plus de 24 h : retiré');

// ---- Lecture des compos
require_once "$tmp/epice/situation_image.php";
$v = situation_compo(['defense' => ['nord' => 'Bob'], 'recolte' => [['transporteur' => 'Aria']]]);
verif($v['defense'][0]['postes']['nord']['nom'] === 'Bob' && !$v['defense'][0]['postes']['nord']['cac'], 'ancienne compo (escouade seule, noms simples)');
verif(situation_compo([]) === null && situation_compo(null) === null, 'compo vide');
verif(situation_ecrivable('𝕷𝖔𝖗𝖊✨') === 'Lore' && situation_ecrivable('Łukasz') === 'Lukasz' && situation_ecrivable('Жанна') === '' && situation_ecrivable('✨') === '', 'pseudos : fantaisie, polonais, cyrillique, emoji seul');

foreach ([$srv, $srv2] as $x) { proc_terminate($x); proc_close($x); }
$vider = function ($d) use (&$vider) { foreach (array_diff(scandir($d), ['.', '..']) as $f) is_dir("$d/$f") ? $vider("$d/$f") : @unlink("$d/$f"); @rmdir($d); };
$vider($tmp);
echo "$ok OK, $ko échec(s).\n";
exit($ko ? 1 : 0);
