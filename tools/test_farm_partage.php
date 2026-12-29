<?php
// Test du partage de farm ponctuel : calcul, API de l'Activité, clics du sondage.
//   php -d extension=sodium tools/test_farm_partage.php
// Copie les fichiers dans un dossier temporaire et remplace l'adresse de Discord par un faux
// serveur local : aucun message réel ne part. --garder laisse tourner le site pour l'essayer
// au navigateur (adresse affichée), jusqu'à Ctrl+C.

if (!function_exists('sodium_crypto_sign_keypair')) { echo "Lancer avec : php -d extension=sodium tools/test_farm_partage.php\n"; exit(2); }
$racine = dirname(__DIR__);
$tmp = str_replace('\\', '/', sys_get_temp_dir()) . '/test_farm_' . getmypid();
foreach (['epice/data', 'faux', 'uploads'] as $d) mkdir("$tmp/$d", 0775, true);
$faux = 18000 + getmypid() % 900; $site = $faux + 1000;

function copier(string $de, string $vers) { @mkdir($vers, 0775, true); foreach (scandir($de) as $f) if ($f[0] !== '.' && is_file("$de/$f")) copy("$de/$f", "$vers/$f"); }
copier("$racine/activite", "$tmp/activite"); copier("$racine/activite/img", "$tmp/activite/img"); copier("$racine/activite/img/farm", "$tmp/activite/img/farm");
foreach (glob("$racine/*.php") as $f) copy($f, "$tmp/" . basename($f));
foreach (glob("$racine/epice/*.php") as $f) copy($f, "$tmp/epice/" . basename($f));
@unlink("$tmp/discord_oauth_config.php");
foreach (array_merge(glob("$tmp/*.php"), glob("$tmp/epice/*.php"), glob("$tmp/activite/*.php")) as $f)
    file_put_contents($f, str_replace('https://discord.com/api/v10', "http://127.0.0.1:$faux", file_get_contents($f)));

$cles = sodium_crypto_sign_keypair(); $secret = sodium_crypto_sign_secretkey($cles);
const SALON = '555555555555555555';
function config(array $plus = []) {
    global $tmp, $racine, $cles, $site;
    file_put_contents("$tmp/epice/discord_sortie_config.php", '<?php return ' . var_export($plus + ['public_key' => bin2hex(sodium_crypto_sign_publickey($cles)),
        'bot_token' => 'faux', 'guild_id' => '777777777777777777', 'app_id' => '1', 'activite_sorties' => true, 'site_url' => "http://127.0.0.1:$site"], true) . ';');
}
config();
file_put_contents("$tmp/faux/index.php", <<<'P'
<?php
$f = __DIR__ . '/etat.json'; $e = json_decode((string)@file_get_contents($f), true) ?: ['msg' => [], 'n' => 900000000000000000, 'membres' => 0];
$m = $_SERVER['REQUEST_METHOD']; $u = $_SERVER['REQUEST_URI']; $c = json_decode(file_get_contents('php://input'), true);
$fin = function ($code, $r) use (&$e, $f) { file_put_contents($f, json_encode($e)); http_response_code($code); header('Content-Type: application/json'); echo json_encode($r); exit; };
if (strpos($u, '/members') !== false) { $e['membres']++; $l = [];
    foreach (['Ada', 'Bob', 'Chani', 'Dorin', 'Éléa', 'Faysal'] as $i => $n) $l[] = ['nick' => $i % 2 ? $n : null, 'user' => ['id' => '10000000000000000' . $i, 'username' => strtolower($n), 'global_name' => $n]];
    $l[] = ['user' => ['id' => '100000000000000099', 'username' => 'robot', 'bot' => true]]; $fin(200, $l); }
if (preg_match('#^/channels/(\d+)$#', $u, $x)) $fin(200, ['id' => $x[1], 'name' => 'farm', 'guild_id' => $x[1] === '666666666666666666' ? '1' : '777777777777777777']);
if (is_file(__DIR__ . '/refus')) $fin(403, ['message' => 'Missing Access']);
if ($m === 'POST' && preg_match('#^/channels/(\d+)/messages$#', $u, $x)) {
    if (strlen(iconv('UTF-8', 'UTF-16LE', $c['content'] ?? '')) / 2 > 2000) $fin(400, ['message' => 'trop long']);
    $id = (string)(++$e['n']); $e['msg'][$id] = $c + ['salon' => $x[1]]; $fin(200, ['id' => $id]); }
if (preg_match('#^/channels/(\d+)/messages/(\d+)$#', $u, $x)) { if (!isset($e['msg'][$x[2]])) $fin(404, ['message' => 'Unknown Message']);
    if ($m === 'DELETE') { unset($e['msg'][$x[2]]); $fin(200, []); } $e['msg'][$x[2]] = $c + $e['msg'][$x[2]]; $fin(200, ['id' => $x[2]]); }
$fin(404, []);
P
);
$gens = ['ada' => ['100000000000000000', 'Ada', false], 'bob' => ['100000000000000001', 'Bob', false], 'chani' => ['100000000000000002', 'Chani', false], 'faysal' => ['100000000000000005', 'Faysal', false], 'chef' => ['200', 'Chef', true]];
$jetons = []; foreach ($gens as $k => $g) $jetons[hash('sha256', "jeton-de-test-$k-0123456789")] = ['u' => ['id' => $g[0], 'name' => $g[1], 'admin' => $g[2]], 'exp' => time() + 36000];
file_put_contents("$tmp/epice/data/activite_jetons.json", json_encode($jetons));

$procs = [];
foreach ([[$faux, "$tmp/faux", 'index.php'], [$site, $tmp, '']] as [$p, $d, $r])
    $procs[] = proc_open(array_merge([PHP_BINARY, '-d', 'extension=sodium', '-S', "127.0.0.1:$p", '-t', $d], $r ? ["$d/$r"] : []), [1 => ['file', "$tmp/$p.log", 'a'], 2 => ['file', "$tmp/$p.log", 'a']], $pi, null, ['PHP_CLI_SERVER_WORKERS' => '4'] + getenv());
usleep(700000);

$ok = $ko = 0; $code = 0;
function verif($c, string $nom) { global $ok, $ko; if ($c) $ok++; else { $ko++; echo "ÉCHEC : $nom\n"; } }
function appel(string $qui, string $action, array $corps = []): array {
    global $site, $code;
    $r = file_get_contents("http://127.0.0.1:$site/activite/farm_api.php?action=$action", false, stream_context_create(['http' => ['method' => 'POST', 'ignore_errors' => true, 'header' => 'Content-Type: application/json', 'content' => json_encode($corps + ['jeton' => "jeton-de-test-$qui-0123456789"])]]));
    preg_match('#HTTP/\S+ (\d+)#', $http_response_header[0], $m); $code = (int)$m[1];
    return json_decode((string)$r, true) ?: ['brut' => $r];
}
function clic(string $uid, string $cid): array {
    global $site, $secret, $code;
    $raw = json_encode(['type' => 3, 'guild_id' => '777777777777777777', 'channel_id' => SALON, 'data' => ['custom_id' => $cid], 'member' => ['user' => ['id' => $uid, 'username' => 'x']]]); $ts = (string)time();
    $r = file_get_contents("http://127.0.0.1:$site/discord_interactions.php", false, stream_context_create(['http' => ['method' => 'POST', 'ignore_errors' => true, 'header' => "Content-Type: application/json\r\nX-Signature-Timestamp: $ts\r\nX-Signature-Ed25519: " . bin2hex(sodium_crypto_sign_detached($ts . $raw, $secret)), 'content' => $raw]]));
    preg_match('#HTTP/\S+ (\d+)#', $http_response_header[0], $m); $code = (int)$m[1];
    return json_decode((string)$r, true) ?: ['brut' => $r];
}
function msgs(): array { global $tmp; return json_decode((string)@file_get_contents("$tmp/faux/etat.json"), true)['msg'] ?? []; }

// ================================================================ Calcul
require "$tmp/epice/farm_partage.php";
if (!function_exists('sn_cut')) { function sn_cut($t, $n) { return substr($t, 0, $n); } }
$cas = function (string $type, array $stock, array $choix, array $plus = []) {
    $g = []; $c = []; foreach ($choix as $i => $x) { $g[] = ['id' => (string)$i, 'nom' => "J$i"]; $c[(string)$i] = is_array($x) ? $x : [$type => $x]; }
    return $plus + ['id' => 'x', 'type' => $type, 'titre' => 'T', 'date' => '2026-12-27', 'createur' => ['id' => '0', 'nom' => 'J0'], 'stock' => $stock, 'gens' => $g, 'corr' => $c];
};
$calc = function (...$a) use ($cas) { $r = farm_calcul($cas(...$a)); return $r + $r['filieres'][0]; };      // une seule filière : ses clés à plat
$g = function (array $r, string $c) { foreach ($r['groupes'] as $x) if ($x['choix'] === $c) return $x['part']; return null; };

$r = $calc('plasta', ['titane' => 10003], ['brut', 'brut', 'brut', 'brut']);
verif($g($r, 'brut') === ['titane' => 2500] && $r['reste'] === ['titane' => 3] && $r['cout']['eau'] === 0, 'titane : quatre parts égales, reste connu, pas de coût');
$r = $calc('plasta', ['titane' => 10000], ['brut', 'don', 'brut', 'brut', 'brut']);
verif($g($r, 'brut') === ['titane' => 2500] && $g($r, 'don') === [], 'une part donnée va aux autres');
$r = $calc('plasta', ['titane' => 4000, 'stravi' => 3000], ['raffine', 'raffine', 'raffine', 'raffine']);
verif($g($r, 'raffine') === ['plasta' => 250], 'plastanium : 4 titane + 3 stravidium = 1 lingot');
verif($r['cout']['eau'] === 1000 * 1350 && $r['cout']['corps'] === 30 && $r['cout']['corps_simple'] === 54, 'plastanium : 1 350 L, 30 corps (élaborée), 54 (simple)');
verif($r['cout']['materiaux'] === ['titane' => 4000, 'stravi' => 3000], 'plastanium : matériaux consommés');
$r = $calc('plasta', ['titane' => 4000, 'stravi' => 3000], ['raffine', 'raffine', 'brut', 'don']);
verif($g($r, 'raffine') === ['plasta' => 333, 'stravi' => 1, 'titane' => 1] && $g($r, 'brut') === ['stravi' => 1000, 'titane' => 1333], 'plastanium : raffiné et brut côte à côte');
$r = $calc('plasta', ['titane' => 1000, 'stravi' => 3000], ['raffine', 'raffine']);
verif($g($r, 'raffine') === ['plasta' => 125, 'stravi' => 1125] && $r['manque'] === ['titane', 3000, 'stravidium'], 'plastanium : le surplus revient brut, le manque est dit');
verif($calc('plasta', ['titane' => 4000, 'fibre' => 9, 'melange' => 9], ['brut'])['recolte'] === ['titane' => 4000], 'la récolte ne contient que du brut, de la bonne filière');
$r = $calc('epice', ['sable' => 40000], ['raffine', 'raffine', 'brut', 'brut']);
verif($g($r, 'raffine') === ['melange' => 200, 'residu' => 1000] && $g($r, 'brut') === ['sable' => 10000], 'épice : 10 000 sable = 200 mélange + 1 000 résidu');
verif($g($calc('epice', ['sable' => 7500], ['raffine'], ['cases' => ['moins25' => true, 'art_epice' => true]]), 'raffine')['melange'] === 260, 'épice, −25 % et artisan : 7 500 sable = 260 mélange, comme aux soirées de guilde');
$d25 = function ($s, $c, $x = []) use ($calc, $g) { return $g($calc('plasta', $s, [$c], ['cases' => ['moins25' => true]] + $x), $c); };
verif($d25(['titane' => 3000, 'stravi' => 3000], 'raffine') === ['plasta' => 1000] && $d25(['stravi' => 3000], 'fibre') === ['fibre' => 1000], 'décret −25 % : 3 titane par lingot au lieu de 4, fibres toujours à 3 stravidium');
verif($d25(['titane' => 5000, 'stravi' => 4000], 'raffine', ['raff' => ['plasta' => 'rapide'], 'chimie' => 'rapide']) === ['plasta' => 1000], 'décret −25 %, raffineries rapides : arrondi au-dessus (6 → 5, 5 → 4)');
$r = $calc('plasta', ['stravi' => 3900, 'titane' => 4000], ['raffine'], ['cases' => ['art_chimie' => true, 'art_minerai' => true]]);
verif($g($r, 'raffine') === ['plasta' => 1300, 'stravi' => 1590, 'fibre' => 1] && $r['cout']['eau'] === 1000 * 1250 + 770 * 100, 'artisans : +30 % de lingots, et moins de stravidium pour les fibres');
$r = $calc('plasta', ['stravi' => 25001, 'titane' => 12001], ['fibre', 'raffine']);
verif($g($r, 'fibre') === ['fibre' => 4166, 'stravi' => 2, 'titane' => 6000] && $g($r, 'raffine') === ['plasta' => 1500, 'stravi' => 8000] && $r['reste'] === ['stravi' => 1, 'titane' => 1], 'à l\'unité près : ce qui ne sert pas revient brut, le reste va à l\'organisation');
$r = $calc('epice', ['sable' => 50001], ['raffine', 'raffine', 'raffine']);
verif($g($r, 'raffine') === ['melange' => 333, 'residu' => 1666] && $r['reste'] === ['sable' => 1, 'melange' => 1, 'residu' => 2], 'épice : lots en commun, reste à l\'organisation');
$r = $calc('plasta', ['stravi' => 3000], ['fibre'], ['cases' => ['eau70' => true]]);
verif($g($r, 'fibre') === ['fibre' => 1000] && $r['cout']['eau'] === 100000, 'stravidium : 3 pour 1 fibre ; l\'ancienne case eau est sans effet');
verif(farm_calcul($cas('plasta', [], []))['parts'] === 0 && farm_calcul($cas('plasta', ['titane' => 5], ['don', 'don']))['reste'] === [], 'partage vide ou tous donneurs : pas d\'erreur');
$r = $calc('plasta', ['stravi' => 6000, 'titane' => 8000], ['brut', 'fibre', 'raffine', 'brut']);
verif($g($r, 'brut') === ['stravi' => 1500, 'titane' => 2000] && $g($r, 'fibre') === ['fibre' => 500, 'titane' => 2000] && $g($r, 'raffine') === ['plasta' => 500], 'même sortie, stravidium et titane : brut, fibres et lingots côte à côte');
verif($r['cout']['eau'] === 500 * 100 + 500 * 1350 && $r['cout']['materiaux'] == ['stravi' => 3000, 'titane' => 2000], '… et le coût additionne les deux raffinages');
verif(array_column($r['options'], 'choix') === ['brut', 'tout', 'raffine', 'fibre'] && $r['options'][3]['part'] === ['fibre' => 500, 'titane' => 2000] && $r['options'][3]['une']['eau'] === 50000 && $r['options'][3]['une']['corps'] === 2, 'options : une part et son eau, pour chaque choix');
verif($calc('plasta', ['stravi' => 90], ['brut'])['possibles'] === ['brut' => ['🪨', 'Minerai brut'], 'fibre' => ['🧵', 'Fibres de stravidium'], 'don' => ['🎁', 'Je donne ma part']] && array_keys($calc('plasta', ['titane' => 90], ['raffine'])['possibles']) === ['brut', 'don'], 'choix proposés selon la récolte');
verif(array_column($calc('plasta', ['stravi' => 90, 'titane' => 90], ['fibre'])['possibles'], 1) === ['Tout brut', 'Tout raffiné', 'Lingots de plastanium', 'Fibres et titane', 'Je donne ma part'], 'deux minerais : cinq choix, dans l\'ordre');
// Une part : 3 000 stravidium et 2 000 titane, soit 500 lingots. Il reste 1 500 stravidium, ou 500 fibres.
$x = $calc('plasta', ['stravi' => 6000, 'titane' => 4000], ['tout', 'raffine']); $gx = array_column($x['groupes'], 'part', 'choix');
verif($gx['tout'] == ['plasta' => 500, 'fibre' => 500] && $gx['raffine'] == ['plasta' => 500, 'stravi' => 1500], 'tout raffiné : le stravidium restant passe en fibres');
$x = $calc('plasta', ['stravi' => 300, 'titane' => 4000], ['tout']); verif($x['groupes'][0]['part'] == ['plasta' => 100, 'titane' => 3600], 'tout raffiné : le titane en trop reste brut');
$note = implode(' ', array_column(farm_note(), 1));
foreach (['10 000 sable pour 200 mélange', '3 stravidium pour 1 fibre', '1 fibre et 4 titane pour 1 lingot', '45 L en distille', ' : 50 000, ou 75 000'] as $x) verif(strpos(preg_replace('/\x{202F}|\x{A0}/u', ' ', $note), $x) !== false, "note de calcul : $x");
verif($g($calc('plasta', ['titane' => 90], ['raffine']), 'brut') === ['titane' => 90], 'choix devenu impossible : brut');
$x = farm_migrer(['type' => 'stravi', 'votes' => ['1' => 'raffine'], 'raff' => 'rapide', 'createur' => ['id' => '1', 'nom' => 'A'], 'resp' => ['id' => '2', 'nom' => 'B']]); verif($x['type'] === 'plasta' && $x['votes'] === ['1' => ['plasta' => 'fibre']] && $x['raff'] === ['plasta' => 'rapide'] && farm_migrer($x) === $x && $x['delegues'] === [['id' => '2', 'nom' => 'B']] && farm_responsables($x) === 'A et B', 'partage créé avec la première version : repris');
// Production à partager : sortie de la récolte, jamais ajoutée. Puis sortie mixte.
$r = $calc('plasta', ['stravi' => 12000, 'titane' => 15000, 'plasta' => 3000], ['raffine', 'brut']);
verif($g($r, 'brut') === ['plasta' => 1500, 'stravi' => 1500, 'titane' => 1500] && count($r['groupes']) === 1 && $r['trop'] === null, 'production : 3 000 lingots déduits de la récolte, même part pour tous');
verif($r['cout']['materiaux'] === ['titane' => 12000, 'stravi' => 9000] && $r['cout']['eau'] === 3000 * 1350 && array_keys($r['possibles']) === ['brut', 'don'], '… matériaux et eau de ce qui a été raffiné, plus rien à choisir');
$r = $calc('plasta', ['stravi' => 12000, 'titane' => 15000, 'plasta' => 3900, 'fibre' => 300], ['brut'], ['cases' => ['art_minerai' => true]]);
verif($g($r, 'brut') === ['plasta' => 3900, 'fibre' => 300, 'stravi' => 2100, 'titane' => 3000] && $r['trop'] === null, 'production : lingots et fibres, bonus d\'artisan compris');
$r = $calc('plasta', ['stravi' => 12000, 'titane' => 15000, 'plasta' => 6750], ['brut']);
verif($r['trop'] === ['plasta', 3750] && ($g($r, 'brut')['titane'] ?? 0) === 0, 'production impossible avec cette récolte : signalée');
$r = $calc('plasta', ['stravi' => 3000, 'fibre' => 1200], ['brut']); verif($r['trop'] === ['fibre', 1000], '… pour les fibres aussi');
$r = $calc('epice', ['sable' => 25688, 'melange' => 520], ['brut', 'brut', 'don'], ['cases' => ['art_epice' => true]]);
verif($g($r, 'brut') === ['melange' => 260, 'residu' => 1000, 'sable' => 2844] && $r['cout']['eau'] === 150000, 'production d\'épice : mélange saisi, résidu et sable restant calculés');
$r = $calc('plasta', ['plasta' => 900], ['brut', 'brut']); verif($r['trop'] === null && $g($r, 'brut') === ['plasta' => 450] && $r['cout']['eau'] === 900 * 1350 && $r['recolte'] === [], 'production sans récolte saisie : partagée telle quelle, sans alerte');
$r = $calc('epice', ['melange' => 400], ['brut']); verif($r['trop'] === null && $g($r, 'brut') === ['melange' => 400, 'residu' => 2000], '… pour l\'épice aussi');
$r = $calc('epice', ['sable' => 20000, 'melange' => 450], ['brut']); verif($r['trop'] === ['melange', 400], '… trop de mélange : signalé');
verif($g($calc('plasta', ['plasta' => 301], ['brut', 'brut', 'don']), 'brut') === ['plasta' => 150], 'production sans récolte saisie : partagée');
$mx = $cas('mixte', ['sable' => 20000, 'titane' => 4000, 'stravi' => 3000], [['epice' => 'raffine', 'plasta' => 'brut'], ['epice' => 'don', 'plasta' => 'raffine'], []], ['raff' => ['epice' => 'petite']]); $r = farm_calcul($mx); $l = array_column($r['lignes'], 'part');
verif($l[0] === ['melange' => 100, 'residu' => 500, 'stravi' => 1000, 'titane' => 1333] && $l[1] === ['plasta' => 333, 'stravi' => 1, 'titane' => 1] && $l[2] === ['sable' => 10000, 'stravi' => 1000, 'titane' => 1333], 'mixte : un choix par filière, don de l\'épice seulement');
verif(array_column($r['filieres'], 'parts') === [2, 3] && $r['cout']['eau'] === 100 * 750 + 333 * 1350, 'mixte : parts par filière, eau additionnée');
verif(array_column(farm_calcul(['stock' => ['sable' => 5]] + $mx)['filieres'], 'cle') === ['epice'] && count(farm_calcul(['stock' => []] + $mx)['filieres']) === 2, 'mixte : une filière sans récolte ne s\'affiche pas');
$t = farm_annonce($mx, $r); verif(strpos($t, '__**Épice**__') !== false && strpos($t, '__**Minerai**__') !== false && strpos($t, 'entre **2** joueurs') !== false && strpos($t, 'entre **3** joueurs') !== false, 'mixte : deux sections dans le message');
if (in_array('--montrer', $argv, true)) echo "\n$t\n\n";
// Rien ne se crée ni ne se perd : parts + matériaux raffinés + reste = récolte, à l'unité près.
$bon = true;
for ($i = 0; $i < 600; $i++) {
    $ep = $i % 2; $s = $ep ? ['sable' => random_int(0, 200000)] : ['titane' => random_int(0, 90000), 'stravi' => random_int(0, 90000)];
    $ch = []; for ($j = random_int(1, 9); $j > 0; $j--) $ch[] = ['brut', 'raffine', 'don', $ep ? 'raffine' : 'fibre'][random_int(0, 3)];
    $cs = []; foreach (array_keys(FARM_CASES) as $k) $cs[$k] = (bool)random_int(0, 1);
    $r = $calc($ep ? 'epice' : 'plasta', $s, $ch, ['cases' => $cs]); if (!$r['parts']) continue;
    foreach ($s as $k => $q) {
        $t = ($r['cout']['materiaux'][$k] ?? 0) + ($r['reste'][$k] ?? 0); foreach ($r['lignes'] as $l) $t += $l['part'][$k] ?? 0;
        if ($t !== $q || ($r['reste'][$k] ?? 0) >= 2 * count($ch)) $bon = false;
    }
}
for ($i = 0; $i < 600; $i++) {      // production possible : obtenue par le calcul lui-même
    $s = ['titane' => random_int(0, 90000), 'stravi' => random_int(0, 90000)]; $cs = []; foreach (array_keys(FARM_CASES) as $k) $cs[$k] = (bool)random_int(0, 1);
    $a = $calc('plasta', $s, ['raffine'], ['cases' => $cs]); $q = $a['lignes'][0]['part']['plasta'] ?? 0; if (!$q) continue;
    $b = $calc('plasta', $s + ['plasta' => $q], ['brut'], ['cases' => $cs]);
    if ($b['trop'] || $b['cout'] !== $a['cout'] || $b['lignes'][0]['part']['plasta'] !== $q) $bon = false;
}
verif($bon, '600 tirages : récolte entièrement retrouvée, reste de quelques unités');
$t = farm_transport(['titane' => 2600]); verif($t['volume'] === 2340 && $t['cases'] === 6 && $t['conseil'] === '2 voyages en orni d\'assaut, 1 en moissonneuse ou 1 en orni de transport', 'transport : piles, volume, véhicule');
$noms = []; for ($i = 0; $i < 40; $i++) $noms[] = ['id' => (string)$i, 'nom' => str_repeat('_*É', 13) . $i];
foreach (['plasta', 'mixte'] as $ty) {
$long = $cas($ty, array_fill_keys(['sable', 'titane', 'stravi'], 9999991), []); $long['gens'] = $noms; $long['delegues'] = array_slice($noms, 0, 5); $long['titre'] = str_repeat('_', 80); $long['precisions'] = str_repeat('🏜', 400);
for ($i = 0; $i < 40; $i++) $long['votes'][(string)$i] = ['epice' => ['brut', 'raffine', 'don'][$i % 3], 'plasta' => ['brut', 'raffine', 'don', 'fibre'][$i % 4]];
$n = part_long(farm_annonce($long, farm_calcul($long))); verif($n <= 2000, "message le plus long ($ty) : $n caractères");
for ($i = 0; $i < 35; $i++) $long['recupere'][(string)$i] = true; $long['contenants'] = array_fill_keys(['sable', 'titane', 'stravi'], ['moisso' => 99, 'conteneur' => 99]); $long['cuve'] = 'grande';
$n = part_long($t = farm_annonce($long, farm_calcul($long))); verif($n <= 2000 && strpos($t, 'Parts récupérées') !== false, "… avec les parts récupérées ($ty) : $n caractères");
$n = part_long(farm_sondage($long, true)['embeds'][0]['description']); verif($n <= 4096, "sondage le plus long ($ty) : $n caractères");
}

// ================================================================ API et droits
$A = $gens['ada'][0]; $B = $gens['bob'][0]; $C = $gens['chani'][0];
$r = appel('ada', 'creer', ['type' => 'plasta', 'titre' => 'Plasta du soir', 'date' => '2026-12-27']); $p = $r['partage'] ?? []; $id = $p['id'] ?? '';
verif($code === 200 && $p['gere'] && count($p['calcul']['lignes']) === 1, 'tout membre crée, et compte parmi les présents');
appel('ada', 'creer', ['type' => 'or']); verif($code === 400, 'type inconnu refusé');
$m = appel('ada', 'membres'); verif(count($m['membres']) === 6 && !in_array('robot', array_column($m['membres'], 'pseudo'), true), 'membres du Discord, sans les robots');
$enr = function (string $qui, array $c) use (&$p, $id) { $r = appel($qui, 'enregistrer', $c + ['id' => $id, 'rev' => $p['rev']]); if (isset($r['partage'])) $p = $r['partage']; return $r; };
$enr('ada', ['stock' => ['titane' => 4000, 'stravi' => 3000, 'or' => 5], 'gens' => [['id' => $A], ['id' => $B, 'nom' => 'Faux nom'], ['id' => $C], ['id' => 'libre_abc', 'nom' => 'Invité'], ['id' => '999999999999999999', 'nom' => 'Inconnu']]]);
verif(array_column($p['calcul']['lignes'], 'nom') === ['Ada', 'Bob', 'Chani', 'Invité'] && !isset($p['stock']['or']), 'présents : nom du Discord, invité libre, inconnu écarté');
appel('bob', 'enregistrer', ['id' => $id, 'rev' => $p['rev'], 'titre' => 'x']); verif($code === 403, 'un participant ne modifie pas');
verif((appel('bob', 'voir', ['id' => $id])['partage']['gere'] ?? null) === false, '… mais il voit le partage');
appel('faysal', 'voir', ['id' => $id]); verif($code === 403 && appel('faysal', 'liste')['partages'] === [], 'un non-participant ne le voit pas, ni dans sa liste');
appel('chef', 'voir', ['id' => $id]); verif($code === 200, 'un admin le voit');
foreach (['enregistrer', 'publier', 'archiver'] as $x) { appel('chef', $x, ['id' => $id, 'rev' => $p['rev'], 'titre' => 'x']); verif($code === 403, "un admin ne touche pas au partage d'un autre : $x"); }
appel('ada', 'enregistrer', ['id' => $id, 'rev' => 1, 'titre' => 'x']); verif($code === 409, 'version dépassée : refusée');
foreach (['sondage', 'publier', 'supprimer', 'image'] as $x) { appel('bob', $x, ['id' => $id]); verif($code === 403, "$x : refusé à un participant"); }

// ================================================================ Sondage
appel('ada', 'sondage', ['id' => $id, 'channel_id' => '666666666666666666']); verif($code === 400 && !msgs(), 'salon d\'un autre serveur : refusé');
$r = appel('ada', 'sondage', ['id' => $id, 'channel_id' => SALON]); $m = array_values(msgs());
verif(count($m) === 1 && $m[0]['salon'] === SALON && $m[0]['allowed_mentions']['users'] === [$A, $B, $C], 'sondage posté, participants mentionnés');
verif(strpos($m[0]['embeds'][0]['description'], '338 L') !== false && strpos($m[0]['embeds'][0]['description'], '8 cadavres') !== false && count($m[0]['components'][0]['components']) === 5, 'sondage : eau et corps annoncés');
$r = clic($B, "farm:raffine:$id"); verif(($r['type'] ?? 0) === 7 && strpos($r['data']['embeds'][0]['description'], '✅ 1 : Bob') !== false && strpos($r['data']['embeds'][0]['description'], 'Bob') !== false, 'clic : routé, compté, nommé');
$r = clic($gens['faysal'][0], "farm:brut:$id"); verif(($r['type'] ?? 0) === 4 && ($r['data']['flags'] ?? 0) === 64, 'vote d\'un absent : refus privé');
verif((clic($B, "farm:or:$id")['type'] ?? 0) === 4 && (clic($B, 'farm:brut:farm_0')['type'] ?? 0) === 4, 'choix ou partage inconnu : refus privé');
verif((clic($A, "farm:voir:$id")['type'] ?? 0) === 12 && (json_decode((string)file_get_contents("$tmp/epice/data/activite_lancements.json"), true)[$A]['sortie_id'] ?? '') === $id, 'Voir le partage : ouvre l\'interface dessus');
$l = []; foreach ([$A, $B, $C] as $x) $l[] = $x;
$p = appel('ada', 'voir', ['id' => $id])['partage']; $x = array_column($p['calcul']['lignes'], null, 'id');
verif($x[$B]['choix']['plasta'] === 'raffine' && $x[$A]['choix']['plasta'] === 'brut', 'la page lit les réponses ; sans réponse : brut');
$enr('ada', ['corr' => ["plasta:$A" => 'raffine', "plasta:$C" => 'raffine', "epice:$C" => 'raffine'], 'recupere' => [$C => true]]); clic($C, "farm:don:$id"); $enr('ada', ['corr' => ['plasta:libre_abc' => 'raffine']]); $x = array_column($p['calcul']['lignes'], null, 'id');
verif($x[$A]['choix'] === ['plasta' => 'raffine'] && $x[$C]['choix']['plasta'] === 'don' && $x['libre_abc']['choix']['plasta'] === 'raffine' && $x[$C]['recupere'], 'correction du responsable, puis vote qui la remplace');
appel('ada', 'sondage', ['id' => $id]); verif(count(msgs()) === 1 && array_values(msgs())[0]['allowed_mentions'] === ['parse' => []], 'mise à jour du sondage : même message, sans nouvelle mention');

// ================================================================ Délégation, images, publication
appel('ada', 'enregistrer', ['id' => $id, 'rev' => $p['rev'], 'delegues' => ['999999999999999999']]); verif($code === 400, 'délégué inconnu refusé');
$enr('ada', ['delegues' => [$B, $C, $A], 'precisions' => "Coffre B @everyone"]); verif(array_column($p['delegues'], 'nom') === ['Bob', 'Chani'] && $p['gere'], 'deux délégués, le créateur garde la main');
appel('bob', 'enregistrer', ['id' => $id, 'rev' => $p['rev'], 'delegues' => [$B]]); verif($code === 403, 'un délégué ne choisit pas les délégués');
$enr('chani', ['titre' => 'Plasta à trois']); verif($code === 200, 'chaque délégué modifie');
$enr('ada', ['delegues' => [$B]]); appel('chani', 'enregistrer', ['id' => $id, 'rev' => $p['rev'], 'titre' => 'x']); verif($code === 403, 'délégation retirée : la main aussi');
$enr('bob', ['titre' => 'Plasta de Bob']); verif($code === 200 && $p['titre'] === 'Plasta de Bob', 'le responsable modifie');
appel('bob', 'supprimer', ['id' => $id]); verif($code === 403, 'le responsable ne supprime pas');
$im = imagecreatetruecolor(4, 4); ob_start(); imagepng($im); $png = 'data:image/png;base64,' . base64_encode(ob_get_clean());
$r = appel('bob', 'image', ['id' => $id, 'image' => $png]); $f = basename($r['partage']['images'][0] ?? '');
verif(@file_get_contents("http://127.0.0.1:$site/activite/farm_api.php?action=image&f=$f") === file_get_contents("$tmp/uploads/$f"), 'image enregistrée et relayée à la page');
verif(strpos((string)@file_get_contents("http://127.0.0.1:$site/activite/farm_api.php?action=image&f=" . rawurlencode('../epice/discord_sortie_config.php')), 'faux') === false, 'relais d\'image : pas d\'autre fichier');
appel('bob', 'image', ['id' => $id, 'image' => 'data:image/png;base64,' . base64_encode('<?php')]); verif($code === 400, 'faux fichier image refusé');
touch("$tmp/faux/refus"); $r = appel('bob', 'publier', ['id' => $id, 'channel_id' => SALON]); unlink("$tmp/faux/refus");
verif(isset($r['error']) && strpos($r['error'], 'y écrire') !== false && !appel('bob', 'voir', ['id' => $id])['partage']['poste'], 'refus de Discord : dit clairement, rien marqué publié');
$r = appel('bob', 'publier', ['id' => $id, 'channel_id' => SALON]); $m = array_values(msgs()); $t = $m[0]['content'] ?? '';
verif(count($m) === 1 && strpos($t, 'Plasta de Bob') !== false && strpos($t, '27/12/2026') !== false && strpos($t, 'Part donnée') !== false && strpos($t, '30 cadavres en distille de mort élaboré') !== false && strpos($t, 'Coffre B') !== false && strpos($t, 'Pour transporter une part') !== false && strpos($t, 'éclaireur') === false && strpos($t, "pour l'organisation : 1 titane") !== false && $m[0]['allowed_mentions'] === ['parse' => []] && count($m[0]['embeds']) === 1, 'publié, sondage retiré, aucune mention possible');
if (in_array('--montrer', $argv, true)) echo "\n$t\n\n";
verif((clic($A, "farm:brut:$id")['type'] ?? 0) === 4, 'après publication : plus de vote');
$p = appel('ada', 'voir', ['id' => $id])['partage']; $enr('ada', ['stock' => ['titane' => 8000, 'stravi' => 6000]]); verif(array_values(msgs())[0]['content'] === $t, 'corriger ne change pas Discord');
appel('ada', 'publier', ['id' => $id]); $m = array_values(msgs()); verif(count($m) === 1 && $m[0]['content'] !== $t && strpos($m[0]['content'], '8 000') !== false, '… jusqu\'à la mise à jour, sur le même message');

// Part récupérée : depuis Discord, puis depuis la page
$pub = function () { return array_values(msgs())[0]; };
verif(($pub()['components'][0]['components'][0]['custom_id'] ?? '') === "farm:recup:$id" && strpos($pub()['content'], 'récupérées') === false, 'partage publié : bouton « J\'ai récupéré ma part »');
$enr('ada', ['stock' => ['titane' => 40]]);      // correction pas encore republiée
$r = clic($A, "farm:recup:$id"); $t = $r['data']['content'] ?? '';
verif(($r['type'] ?? 0) === 7 && strpos($t, "Parts récupérées : 1 sur 3**\nAda") !== false && strpos($t, '8 000') !== false && !isset($r['data']['embeds']) && $r['data']['allowed_mentions'] === ['parse' => []], 'clic : le message l\'affiche, sans la correction en attente, images gardées');
$x = array_column(appel('bob', 'voir', ['id' => $id])['partage']['calcul']['lignes'], null, 'id')[$A]; verif($x['recupere'] && $x['recupere_info']['par'] === 'Ada', '… et la case est cochée dans la page');
$r = clic($A, "farm:recup:$id"); verif(($r['type'] ?? 0) === 4 && strpos($r['data']['content'], 'déjà noté') !== false, 'second clic : réponse privée, rien ne change');
verif((clic($C, "farm:recup:$id")['type'] ?? 0) === 4 && strpos(clic($C, "farm:recup:$id")['data']['content'], 'donné ta part') !== false && (clic($gens['faysal'][0], "farm:recup:$id")['type'] ?? 0) === 4 && empty(farm_trouver($id)['recupere'][$gens['faysal'][0]]), 'donneur ou absent : refus privé');
$p = appel('ada', 'voir', ['id' => $id])['partage']; $enr('ada', ['recupere' => ['libre_abc' => true]]); verif(count(msgs()) === 1 && strpos($pub()['content'], '2 sur 3') !== false && strpos($pub()['content'], '8 000') !== false, 'case cochée dans la page : le message suit');
$enr('ada', ['recupere' => [$B => true]]); verif(strpos($pub()['content'], 'Toutes les parts sont récupérées') !== false && $pub()['components'] === [], 'tout est pris : plus de bouton');
touch("$tmp/faux/refus"); $r = $enr('ada', ['recupere' => [$A => false]]); unlink("$tmp/faux/refus"); verif(isset($r['avis']) && !array_column($p['calcul']['lignes'], null, 'id')[$A]['recupere'], 'Discord refuse : noté quand même, et dit');
$enr('ada', ['recupere' => [$B => false, 'libre_abc' => false], 'stock' => ['titane' => 8000, 'stravi' => 6000]]); verif(strpos($pub()['content'], 'récupérées') === false && count($pub()['components']) === 1, 'décoché : le bouton revient');

// Archives
$p = appel('bob', 'voir', ['id' => $id])['partage']; $enr('bob', ['recupere' => [$A => true]]); $x = array_column($p['calcul']['lignes'], null, 'id')[$A];
verif($x['recupere'] && $x['recupere_info']['par'] === 'Bob' && strtotime($x['recupere_info']['le']) > time() - 60, 'part récupérée : date et nom de qui l\'a noté');
$enr('bob', ['stock' => ['titane' => 40]]);      // corrigé, pas republié
$r = appel('chani', 'archiver', ['id' => $id, 'archive' => true]); verif($code === 403, 'archiver : refusé à un participant');
$r = appel('bob', 'archiver', ['id' => $id, 'archive' => true]); $q = $r['partage'];
verif($q['archive'] && !$q['gere'] && $q['archivable'] && $q['stock']['titane'] === 8000 && $q['calcul']['filieres'][0]['recolte']['titane'] === 8000 && $q['publie_par'] === 'Ada', 'archivé : tel que publié la dernière fois, et par qui');
verif(array_column($q['calcul']['lignes'], null, 'id')[$A]['recupere'], '… avec les parts récupérées');
foreach ([['enregistrer', ['rev' => $q['rev'], 'titre' => 'x']], ['publier', []], ['image', ['image' => $png]]] as [$x, $c]) { appel('bob', $x, $c + ['id' => $id]); verif($code === 409, "archivé : $x refusé"); }
$l = appel('chani', 'liste'); verif(!in_array($id, array_column($l['partages'], 'id'), true) && $l['archives'][0]['id'] === $id && strpos($l['archives'][0]['noms'], 'Chani') !== false && appel('chani', 'voir', ['id' => $id])['partage']['archive'], 'un participant le retrouve dans ses archives');
verif(appel('faysal', 'liste')['archives'][0]['id'] === $id && appel('faysal', 'liste')['partages'] === [] && ($q = appel('faysal', 'voir', ['id' => $id])['partage'])['archive'] && !$q['archivable'] && !$q['supprimer'], '… les autres membres aussi, sans pouvoir y toucher');
appel('ada', 'supprimer', ['id' => $id]); verif($code === 403 && farm_trouver($id) !== null, 'publié : son créateur ne le supprime plus');
$q = appel('bob', 'archiver', ['id' => $id, 'archive' => false])['partage']; verif($q['gere'] && !$q['archive'] && $q['stock']['titane'] === 40, 'rouvert : on retrouve les corrections');
farm_modifier(function (&$d) use ($id) { unset($d[$id]['archive']); $d[$id]['publie'] = date('c', time() - 31 * 86400); }); verif(farm_archive(farm_trouver($id)), 'archivé d\'office après 30 jours');
farm_modifier(function (&$d) use ($id) { $d[$id]['archive'] = false; }); verif(!farm_archive(farm_trouver($id)), '… sauf s\'il a été rouvert');
$p = appel('ada', 'creer', ['type' => 'epice'])['partage']; appel('ada', 'archiver', ['id' => $p['id'], 'archive' => true]); verif($code === 400, 'pas encore publié : ne s\'archive pas'); appel('ada', 'supprimer', ['id' => $p['id']]); verif($code === 200, '… mais son créateur le supprime');

// Récolte saisie en contenants
verif([farm_plein('moisso', 'sable'), farm_plein('conteneur', 'sable'), farm_plein('moisso', 'stravi'), farm_plein('conteneur', 'titane')] === [50000, 100000, 10000, 16666], 'contenants pleins : volume ou emplacements, le plus petit des deux');
$p = appel('ada', 'creer', ['type' => 'epice'])['partage']; $ide = $p['id'];
$sc = function (array $c) use (&$p, &$ide) { $r = appel('ada', 'enregistrer', $c + ['id' => $ide, 'rev' => $p['rev']]); if (isset($r['partage'])) $p = $r['partage']; };
$sc(['stock' => ['sable' => 1200], 'contenants' => ['sable' => ['moisso' => 1, 'conteneur' => 3, 'coffre' => 4], 'or' => ['moisso' => 1]]]);
verif($p['stock']['sable'] === 351200 && $p['vrac']['sable'] === 1200 && $p['contenants'] === ['sable' => ['moisso' => 1, 'conteneur' => 3]], '1 moissonneuse + 3 conteneurs + 1 200 = 351 200');
verif($p['calcul']['filieres'][0]['detail'] === '1 moissonneuse + 3 conteneurs + 1 200 en vrac' && strpos(farm_annonce(farm_trouver($ide), farm_calcul(farm_trouver($ide))), 'sable épicé (1 moissonneuse + 3 conteneurs + 1 200 en vrac)') !== false, '… détaillé dans la page et le message');
$sc(['titre' => 'x']); verif($p['stock']['sable'] === 351200 && $p['contenants']['sable']['conteneur'] === 3, 'autre modification : la récolte ne bouge pas');
$sc(['stock' => ['sable' => 0], 'contenants' => ['sable' => ['conteneur' => 9999]]]); verif($p['contenants']['sable']['conteneur'] === FARM_CONTENANTS_MAX && $p['vrac']['sable'] === 0, 'nombre de contenants borné');
$sc(['stock' => ['sable' => 700]]); verif($p['stock']['sable'] === 700 && $p['contenants'] === [] && $p['calcul']['filieres'][0]['detail'] === '', 'sans contenant : tout en vrac, comme avant');
appel('ada', 'supprimer', ['id' => $ide]);
verif(farm_detail(['stock' => ['stravi' => 30000, 'titane' => 17166], 'contenants' => ['stravi' => ['conteneur' => 1], 'titane' => ['conteneur' => 1]]], 'plasta') === 'stravidium 1 conteneur ; titane 1 conteneur + 500 en vrac', 'minerai : détail par ressource');

// Cuve de la moissonneuse
verif([farm_plein('moisso', 'sable', 'grande'), farm_plein('moisso', 'stravi', 'grande'), farm_plein('moisso', 'titane', 'grande'), farm_plein('conteneur', 'sable', 'grande')] === [75000, 15000, 12500, 100000], 'grande cuve : 75 000 sable, le conteneur ne change pas');
$p = appel('ada', 'creer', ['type' => 'epice'])['partage']; $ide = $p['id'];
$sc(['stock' => ['sable' => 1200], 'contenants' => ['sable' => ['moisso' => 2]]]); verif($p['cuve'] === 'normale' && $p['stock']['sable'] === 101200, 'cuve normale par défaut');
$sc(['cuve' => 'grande']); verif($p['stock']['sable'] === 151200 && $p['vrac']['sable'] === 1200 && $p['calcul']['filieres'][0]['detail'] === '2 moissonneuses (grande cuve) + 1 200 en vrac', 'changer de cuve refait le total, le vrac reste');
$sc(['cuve' => 'normale', 'stock' => ['sable' => 1500], 'contenants' => ['sable' => ['moisso' => 2]]]); verif($p['stock']['sable'] === 101500 && $p['vrac']['sable'] === 1500, 'cuve et récolte envoyées ensemble, comme le fait la page : contenants comptés une seule fois');
$sc(['cuve' => 'grande', 'stock' => ['sable' => 1500], 'contenants' => ['sable' => ['moisso' => 2]]]); verif($p['stock']['sable'] === 151500, '… dans les deux sens');
$sc(['cuve' => 'or']); verif($p['cuve'] === 'grande', 'cuve inconnue ignorée'); appel('ada', 'supprimer', ['id' => $ide]);
verif(strpos(farm_transport(['sable' => 60000], 'grande')['conseil'], '1 en moissonneuse') !== false && strpos(farm_transport(['sable' => 60000])['conseil'], '2 en moissonneuse') !== false, 'transport : la cuve compte');

// Sortie mixte de bout en bout : saisie, sondage à deux rangées, clics, page
$p = appel('ada', 'creer', ['type' => 'mixte'])['partage']; $idm = $p['id'];
$p = appel('ada', 'enregistrer', ['id' => $idm, 'rev' => 1, 'stock' => ['sable' => 20000, 'titane' => 4000, 'stravi' => 3000, 'melange' => 40], 'raff' => ['epice' => 'moyenne', 'plasta' => 'rapide', 'or' => 'x'], 'gens' => [['id' => $A], ['id' => $B]]])['partage'];
verif($p['raff'] === ['epice' => 'moyenne', 'plasta' => 'rapide'] && $p['stock']['melange'] === 40 && count($p['calcul']['filieres']) === 2, 'mixte : récolte, production et raffineries enregistrées');
appel('ada', 'enregistrer', ['id' => $idm, 'rev' => 2, 'stock' => ['sable' => 20000, 'titane' => 4000, 'stravi' => 3000]]);
appel('ada', 'sondage', ['id' => $idm, 'channel_id' => SALON]); $m = array_values(array_slice(msgs(), -1))[0]; $n = array_map(function ($x) { return count($x['components']); }, $m['components']);
verif($n === [3, 5, 1], 'mixte : une rangée de boutons par filière, cinq au plus');
$r = clic($B, "farm:plasta.tout:$idm"); verif(($r['type'] ?? 0) === 7 && strpos($r['data']['embeds'][0]['description'], 'Tout raffiné') !== false, 'sondage : « Tout raffiné » accepté');
clic($B, "farm:epice.raffine:$idm"); $r = clic($B, "farm:plasta.don:$idm"); $x = array_column(appel('ada', 'voir', ['id' => $idm])['partage']['calcul']['lignes'], null, 'id');
verif(($r['type'] ?? 0) === 7 && $x[$B]['choix'] === ['epice' => 'raffine', 'plasta' => 'don'] && (clic($B, "farm:epice.fibre:$idm")['type'] ?? 0) === 4, 'mixte : les deux réponses se gardent, un choix d\'une autre filière est refusé');
appel('chef', 'supprimer', ['id' => $idm]); verif($code === 200, 'un admin supprime');

// Votes simultanés, suppression, salon fixe
$p = appel('chef', 'creer', ['type' => 'epice'])['partage']; $id2 = $p['id'];
appel('chef', 'enregistrer', ['id' => $id2, 'rev' => 1, 'stock' => ['sable' => 10000], 'gens' => array_map(function ($i) { return ['id' => '10000000000000000' . $i]; }, range(0, 5))]);
config(['farm_channel_id' => '888888888888888888']); appel('chef', 'sondage', ['id' => $id2, 'channel_id' => SALON]); verif((array_values(array_slice(msgs(), -1))[0]['salon'] ?? '') === '888888888888888888', 'salon fixe de la configuration');
file_put_contents("$tmp/vote.php", '<?php require __DIR__ . "/epice/farm_partage.php"; farm_modifier(function (&$d) use ($argv) { $d[$argv[1]]["votes"][$argv[2]]["epice"] = "raffine"; });');
$l = []; for ($i = 0; $i < 6; $i++) $l[] = proc_open([PHP_BINARY, "$tmp/vote.php", $id2, '10000000000000000' . $i], [], $pi2); foreach ($l as $x) proc_close($x);
verif(count(farm_trouver($id2)['votes'] ?? []) === 6, 'six votes en même temps : aucun perdu');
$n = count(msgs()); appel('chef', 'supprimer', ['id' => $id2]); verif(farm_trouver($id2) === null && count(msgs()) === $n - 1, 'supprimé, sondage compris');
file_put_contents(farm_fichier() . '.bon', file_get_contents(farm_fichier())); file_put_contents(farm_fichier(), '{abîmé'); appel('ada', 'creer', ['type' => 'plasta']); verif($code !== 200 && file_get_contents(farm_fichier()) === '{abîmé', 'fichier abîmé : jamais écrasé');
copy(farm_fichier() . '.bon', farm_fichier());
$e = json_decode(file_get_contents("$tmp/faux/etat.json"), true); verif($e['membres'] === 1, 'liste des membres demandée une seule fois à Discord');
foreach (glob("$tmp/1*.log") as $f) foreach (file($f) as $li) if (preg_match('/PHP (Warning|Notice|Fatal|Deprecated)/', $li)) { verif(false, trim($li)); break; }

echo "$ok OK, $ko échec(s)\n";
if (in_array('--garder', $argv, true)) { config(); echo "http://127.0.0.1:$site/activite/index.html?essai_jeton=jeton-de-test-ada-0123456789&vue=farm\n"; while (true) sleep(5); }
foreach ($procs as $x) { proc_terminate($x); proc_close($x); }
function effacer(string $d) { foreach (scandir($d) as $f) if ($f !== '.' && $f !== '..') is_dir("$d/$f") ? effacer("$d/$f") : @unlink("$d/$f"); @rmdir($d); }
effacer($tmp);
exit($ko ? 1 : 0);
