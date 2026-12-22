<?php
// Test : activite/objets_api.php et activite/decrets_api.php (vues « Objets » et « Décrets »
// de l'Activité Discord), de bout en bout.
//   php -d extension=sodium tools/test_objets_decrets_activite.php
// Copie les API, les bots (en bibliothèque) et leurs données dans un dossier temporaire,
// lance `php -S` et joue des appels sous trois identités (jetons pré-vérifiés dans le cache
// epice/data/activite_jetons.json : aucun appel à Discord). Le bot n'est pas configuré :
// les publications s'arrêtent sur « bot non configuré », APRÈS les contrôles de choix et de
// droits, qui sont donc testés sans réseau. (Les pannes serveur partent en 424, jamais en 5xx :
// le proxy de Discord remplacerait le message, cf. api_out().)

$racine = dirname(__DIR__);
$tmp = sys_get_temp_dir() . '/test_objets_decrets_' . getmypid();
foreach (['activite', 'epice/data/icones'] as $d) @mkdir("$tmp/$d", 0775, true);
foreach (['activite/sortie_api.php', 'activite/objets_api.php', 'activite/decrets_api.php', 'epice/discord_sortie.php',
          'discord_objet.php', 'discord_decret.php', 'dd_discord.php', 'stuff_data.json', 'stuff_recipes.json', 'stuff_loot.json',
          'plan_locations.json', 'plans_uniques.json', 'landsraad_decrets.json'] as $f) {
    if (is_file("$racine/$f")) copy("$racine/$f", "$tmp/$f");
}
file_put_contents("$tmp/epice/discord_sortie_config.php",
    "<?php \$c = require " . var_export($racine . '/epice/discord_sortie_config.example.php', true) . ";\n"
    . "\$c['site_url'] = 'https://exemple.test'; \$c['guild_id'] = ''; \$c['bot_token'] = ''; \$c['decret_channel_id'] = '';\n"
    . "\$c['activite_sorties'] = true; return \$c;\n");
$gens = [
    'bob'   => ['id' => '102', 'name' => 'Bob', 'admin' => false],
    'carol' => ['id' => '103', 'name' => 'Carol', 'admin' => false],
    'ada'   => ['id' => '104', 'name' => 'Ada', 'admin' => true],
];
$cache = [];
foreach ($gens as $k => $u) $cache[hash('sha256', "jeton-de-test-$k-0123456789")] = ['u' => $u, 'exp' => time() + 3600];
file_put_contents("$tmp/epice/data/activite_jetons.json", json_encode($cache));

$port = 8700 + getmypid() % 90;
$srv = proc_open([PHP_BINARY, '-d', 'extension=sodium', '-S', "127.0.0.1:$port", '-t', $tmp],
    [1 => ['file', "$tmp/serveur.log", 'a'], 2 => ['file', "$tmp/serveur.log", 'a']], $pipes);
usleep(600000);

$ok = 0; $ko = 0;
function verif($cond, $nom) { global $ok, $ko; if ($cond) { $ok++; } else { $ko++; echo "ÉCHEC : $nom\n"; } }
function appel(string $api, string $qui, string $action, array $corps = []): array {
    global $port;
    $corps['jeton'] = "jeton-de-test-$qui-0123456789";
    $ctx = stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\n",
        'content' => json_encode($corps), 'ignore_errors' => true, 'timeout' => 20]]);
    $r = @file_get_contents("http://127.0.0.1:$port/activite/$api?action=$action", false, $ctx);
    preg_match('#HTTP/\S+ (\d+)#', $http_response_header[0] ?? '', $m);
    $j = json_decode((string)$r, true);
    return ['code' => (int)($m[1] ?? 0), 'j' => is_array($j) ? $j : ['brut' => substr((string)$r, 0, 300)]];
}
function brut(string $chemin): array {
    global $port;
    $r = @file_get_contents("http://127.0.0.1:$port/activite/$chemin", false, stream_context_create(['http' => ['ignore_errors' => true]]));
    preg_match('#HTTP/\S+ (\d+)#', $http_response_header[0] ?? '', $m);
    return [(int)($m[1] ?? 0), (string)$r];
}

// ================================================================ Objets
$r = appel('objets_api.php', 'bob', 'index');
$items = $r['j']['items'] ?? [];
$source = json_decode((string)file_get_contents("$racine/stuff_data.json"), true)['items'] ?? [];
verif($r['code'] === 200 && count($items) === count($source) && count($source) > 100, 'index : tous les objets (' . count($items) . ')');
verif(array_column($r['j']['groupes'] ?? [], 'id') === ['weapons', 'garment', 'utility', 'augment'], 'quatre familles');
$sansCat = array_filter($items, function ($i) { return $i['cl'] === '' || $i['c'] === ''; });
verif(!$sansCat, 'chaque objet a une catégorie lisible');
$casque = null;
foreach ($items as $i) if ($i['g'] === 'garment' && strpos($i['c'], 'garment/heavyarmor') === 0 && strpos($i['cl'], '·') !== false) { $casque = $i; break; }
verif($casque !== null, 'pièce d\'armure lourde nommée avec sa partie (« Armure lourde · torse »)');
$avecIcone = array_values(array_filter($items, function ($i) { return $i['i'] !== ''; }));
verif(count($avecIcone) > count($items) * 0.9 && strpos($avecIcone[0]['i'], 'objets_api.php?action=icone&p=%2F') === 0, 'icônes relayées par l\'API');

// Une arme classée (DPS) : la fiche est celle du bot.
$arme = null;
foreach ($source as $it) if (($it['group'] ?? '') === 'weapons' && ($it['cat'] ?? '') === 'weapons/sidearms/pistol') { $arme = $it; break; }
$f = appel('objets_api.php', 'bob', 'fiche', ['id' => $arme['id']]);
verif($f['code'] === 200 && strpos($f['j']['fiche']['titre'] ?? '', $arme['name']) === 0, 'fiche : titre de l\'objet');
verif(strpos($f['j']['fiche']['description'] ?? '', 'de sa catégorie') !== false, 'fiche : classement dans sa catégorie');
verif(count($f['j']['fiche']['stats'] ?? []) > 0 && preg_match('/^#[0-9a-f]{6}$/', $f['j']['fiche']['couleur'] ?? ''), 'fiche : stats et couleur');
verif(strpos($f['j']['fiche']['optimiseur'] ?? '', 'https://exemple.test/optimiseur.html#objet=') === 0, 'fiche : lien optimiseur sur le site configuré');
verif(appel('objets_api.php', 'bob', 'fiche', ['id' => 'nexistepas'])['code'] === 404, 'objet inconnu : 404');
verif(appel('objets_api.php', 'bob', 'publier', ['id' => $arme['id']])['code'] === 424, 'publier sans bot : refus clair');
verif(($r['j']['salon'] ?? null) === '', 'index : pas de salon fixe connu sans bot (libellé générique)');

// Icône : servie depuis le cache disque, chemins douteux refusés (sans réseau).
$p = '/dune/gui/essai/t_ui_icon_essai.webp';
$im = imagecreatetruecolor(2, 2); ob_start(); imagewebp($im); file_put_contents("$tmp/epice/data/icones/" . sha1($p) . '.webp', ob_get_clean());
[$c, $bin] = brut('objets_api.php?action=icone&p=' . rawurlencode($p));
verif($c === 200 && substr($bin, 0, 4) === 'RIFF', 'icône servie depuis le cache');
verif(brut('objets_api.php?action=icone&p=' . rawurlencode('/../../epice/discord_sortie_config.php'))[0] === 404, 'chemin d\'icône hors CDN refusé');
verif(brut('objets_api.php?action=icone&p=' . rawurlencode('/a/../b.webp'))[0] === 404, '« .. » refusé');

// ================================================================ Décrets
$r = appel('decrets_api.php', 'bob', 'etat');
$cat = json_decode((string)file_get_contents("$racine/landsraad_decrets.json"), true)['decrets'];
verif($r['code'] === 200 && count($r['j']['catalogue'] ?? []) === count($cat), 'catalogue complet (' . count($cat) . ' décrets)');
verif(array_key_exists('existant', $r['j']) && $r['j']['existant'] === null && ($r['j']['peut_publier'] ?? false) === true, 'pas de sondage : tout membre peut le lancer');
verif(count($r['j']['reponses'] ?? []) === 4 && strpos($r['j']['semaine'] ?? '', 'semaine du mardi') === 0, 'question, réponses et semaine');
verif(appel('decrets_api.php', 'bob', 'resume')['j'] === ['lance' => false, 'par' => ''], 'résumé : pas lancé');
$ids = array_column($cat, 'id');
verif(appel('decrets_api.php', 'bob', 'publier', ['decrets' => [$ids[0]]])['code'] === 400, 'un seul décret : refusé');
verif(appel('decrets_api.php', 'bob', 'publier', ['decrets' => array_slice($ids, 0, 4)])['code'] === 400, 'quatre décrets : refusés');
verif(appel('decrets_api.php', 'bob', 'publier', ['decrets' => [$ids[0], 'inventé']])['code'] === 400, 'décret inventé : ignoré, donc trop peu');
verif(appel('decrets_api.php', 'bob', 'publier', ['decrets' => array_slice($ids, 0, 2)])['code'] === 424, 'choix valide, bot absent : refus clair');

// Sondage de la semaine lancé par Bob.
require_once "$tmp/dd_discord.php";
file_put_contents("$tmp/epice/data/decret_semaine.json", json_encode(['reset' => dd_reset_courant(), 'message_id' => '555', 'channel_id' => '666',
    'guild_id' => '777', 'par' => 'Bob', 'par_id' => '102', 'decrets' => array_slice($ids, 0, 3), 'le' => gmdate('c')]));
$e = appel('decrets_api.php', 'carol', 'etat')['j'];
verif(($e['existant']['par'] ?? '') === 'Bob' && count($e['existant']['decrets'] ?? []) === 3, 'sondage en cours : auteur et décrets');
verif(($e['existant']['lien'] ?? '') === 'https://discord.com/channels/777/666/555', 'lien vers le sondage');
verif(array_key_exists('votes', $e['existant'] ?? []) && $e['existant']['votes'] === null, 'votes illisibles sans bot : null, pas d\'erreur');
verif(($e['peut_publier'] ?? true) === false && ($e['existant']['moi'] ?? true) === false, 'Carol ne peut pas remplacer le sondage de Bob');
verif(appel('decrets_api.php', 'carol', 'publier', ['decrets' => array_slice($ids, 0, 2)])['code'] === 409, 'remplacement par Carol : 409');
verif(appel('decrets_api.php', 'bob', 'etat')['j']['peut_publier'] === true, 'Bob peut corriger son sondage');
verif(appel('decrets_api.php', 'ada', 'publier', ['decrets' => array_slice($ids, 0, 2)])['code'] === 424, 'un admin peut remplacer (arrêté ici faute de bot)');
verif(appel('decrets_api.php', 'carol', 'resume')['j'] === ['lance' => true, 'par' => 'Bob'], 'résumé : lancé par Bob');
// Sondage d'une semaine passée : ignoré.
file_put_contents("$tmp/epice/data/decret_semaine.json", json_encode(['reset' => dd_reset_courant() - 7 * 86400, 'par' => 'Zed', 'par_id' => '1', 'decrets' => []]));
verif(appel('decrets_api.php', 'carol', 'etat')['j']['existant'] === null, 'sondage de la semaine passée : ignoré');

// ---- Ménage
proc_terminate($srv);
proc_close($srv);
if ($ko) echo "Fichiers et journal du serveur : $tmp\n";
else {
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($it as $x) { $x->isDir() ? @rmdir($x->getPathname()) : @unlink($x->getPathname()); }
    @rmdir($tmp);
}
echo "$ok OK, $ko échec(s).\n";
exit($ko ? 1 : 0);
