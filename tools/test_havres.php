<?php
// Test de bout en bout de /havres (discord_havres.php), À TRAVERS le vrai dispatcher.
//   php -d extension=sodium tools/test_havres.php
//
// Monte une copie des handlers dans un dossier temporaire, avec une config de test et une
// paire de clés Ed25519 fabriquée ici ; lance le serveur intégré de PHP et lui envoie des
// interactions SIGNÉES, comme Discord. Vérifie que le menu se construit, que chaque bouton
// rejoue bien la commande d'origine (même réponse que la commande tapée) et que
// « Ouvrir l'interface » note un lancement « accueil » pour l'Activité.
// Les handlers qui interrogent Discord (aide) le font avec un faux jeton : ils retombent
// sur leur repli, c'est voulu. Aucun fichier du dépôt n'est écrit.

if (!function_exists('sodium_crypto_sign_keypair')) { echo "Lancer avec : php -d extension=sodium tools/test_havres.php\n"; exit(2); }

$racine = dirname(__DIR__);
$tmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'test_havres_' . getmypid();
@mkdir($tmp . '/epice/data', 0775, true);
foreach (['discord_interactions.php', 'discord_havres.php', 'discord_aide.php', 'discord_carte.php', 'discord_objet.php',
          'discord_decret.php', 'discord_commande.php', 'discord_helper.php', 'discord_plan.php', 'dd_discord.php',
          'stuff_data.json', 'stuff_loot.json', 'stuff_recipes.json', 'plan_locations.json', 'plans_uniques.json',
          'landsraad_decrets.json', 'epice/discord_sortie.php'] as $f) {
    if (is_file("$racine/$f")) copy("$racine/$f", "$tmp/$f");
}

$cles = sodium_crypto_sign_keypair();
$secret = sodium_crypto_sign_secretkey($cles);
$public = bin2hex(sodium_crypto_sign_publickey($cles));
function config(bool $activite) {
    global $tmp, $racine, $public;
    file_put_contents($tmp . '/epice/discord_sortie_config.php',
        "<?php \$c = require " . var_export($racine . '/epice/discord_sortie_config.example.php', true) . ";\n"
        . "\$c['app_id'] = '1'; \$c['public_key'] = '$public'; \$c['bot_token'] = 'faux.jeton.de.test';\n"
        . "\$c['site_url'] = 'https://exemple.test'; \$c['guild_id'] = ''; \$c['activite_sorties'] = " . ($activite ? 'true' : 'false') . ";\n"
        . "return \$c;\n");
}
config(true);

// Serveur intégré, sur un port libre.
$port = 0;
$s = stream_socket_server('tcp://127.0.0.1:0');
$port = (int)substr(strrchr(stream_socket_get_name($s, false), ':'), 1);
fclose($s);
$cmd = escapeshellarg(PHP_BINARY) . ' -d extension=sodium -S 127.0.0.1:' . $port . ' -t ' . escapeshellarg($tmp);
$srv = proc_open($cmd, [0 => ['pipe', 'r'], 1 => ['file', $tmp . '/srv.log', 'a'], 2 => ['file', $tmp . '/srv.log', 'a']], $pipes);
for ($i = 0; $i < 50 && !@fsockopen('127.0.0.1', $port); $i++) usleep(100000);

$ok = 0; $ko = 0;
function verif($cond, $nom) { global $ok, $ko; if ($cond) { $ok++; } else { $ko++; echo "ÉCHEC : $nom\n"; } }

function interaction(array $corps): array {
    global $port, $secret;
    $base = ['id' => '1200000000000000000', 'application_id' => '1', 'token' => 'jeton-interaction', 'version' => 1,
             'guild_id' => '42', 'channel_id' => '4242', 'channel' => ['id' => '4242'],
             'member' => ['user' => ['id' => '777', 'username' => 'testeur', 'global_name' => 'Testeur'], 'roles' => [], 'permissions' => '0', 'nick' => null]];
    $raw = json_encode($corps + $base, JSON_UNESCAPED_UNICODE);
    $ts = (string)time();
    $sig = bin2hex(sodium_crypto_sign_detached($ts . $raw, $secret));
    $ctx = stream_context_create(['http' => ['method' => 'POST', 'ignore_errors' => true, 'timeout' => 30,
        'header' => "Content-Type: application/json\r\nX-Signature-Ed25519: $sig\r\nX-Signature-Timestamp: $ts\r\n", 'content' => $raw]]);
    $r = @file_get_contents("http://127.0.0.1:$port/discord_interactions.php", false, $ctx);
    return json_decode((string)$r, true) ?: ['_brut' => (string)$r];
}
function bouton(string $cid): array { return interaction(['type' => 3, 'data' => ['custom_id' => $cid, 'component_type' => 2],
                                                        'message' => ['id' => '9', 'flags' => 64, 'components' => []]]); }
function ids(array $r): array {
    $o = [];
    foreach ($r['data']['components'] ?? [] as $rang) foreach ($rang['components'] ?? [] as $c) $o[] = $c['custom_id'] ?? ($c['url'] ?? '');
    return $o;
}

// ---- /havres : le menu
$m = interaction(['type' => 2, 'data' => ['type' => 1, 'name' => 'havres']]);
verif(($m['type'] ?? 0) === 4 && (($m['data']['flags'] ?? 0) & 64), '/havres répond un message privé');
$ids = ids($m);
verif($ids[0] === 'havres:ui', 'premier bouton = Ouvrir l\'interface (Activité activée)');
foreach (['sortie', 'commande', 'carte', 'objet', 'decret', 'aide'] as $f) verif(in_array('havres:' . $f, $ids, true), "bouton $f présent");
verif(count($m['data']['components']) <= 5, 'au plus 5 rangées');
foreach ($m['data']['components'] as $rang) verif(count($rang['components']) <= 5, 'au plus 5 boutons par rangée');

// ---- Ouvrir l'interface → Activité, lancement « accueil »
$r = bouton('havres:ui');
verif(($r['type'] ?? 0) === 12, 'Ouvrir l\'interface répond LAUNCH_ACTIVITY');
$lan = json_decode((string)@file_get_contents($tmp . '/epice/data/activite_lancements.json'), true);
verif(($lan['777']['mode'] ?? '') === 'accueil', 'lancement noté en mode accueil');

// ---- Les boutons rejouent les commandes
$r = bouton('havres:sortie');
verif(($r['type'] ?? 0) === 12 && (json_decode((string)file_get_contents($tmp . '/epice/data/activite_lancements.json'), true)['777']['mode'] ?? '') === 'sortie',
      'Nouvelle sortie = /sortie creer (ouvre la création dans l\'Activité)');

$r = bouton('havres:commande');
verif(($r['type'] ?? 0) === 12 && (json_decode((string)file_get_contents($tmp . '/epice/data/activite_lancements.json'), true)['777']['mode'] ?? '') === 'commandes',
      'Commande de craft = /commande creer (ouvre la vue Commandes de l\'Activité)');

// Activité active : chaque famille qui a sa vue l'ouvre (lancement noté dans le bon mode).
$mode = function () use ($tmp) { return json_decode((string)file_get_contents($tmp . '/epice/data/activite_lancements.json'), true)['777']['mode'] ?? ''; };
foreach (['carte' => 'carte', 'decret' => 'decrets', 'objet' => 'objets'] as $bt => $vue) {
    $r = bouton('havres:' . $bt);
    verif(($r['type'] ?? 0) === 12 && $mode() === $vue, "bouton $bt = vue « $vue » de l'Activité");
}
$r = interaction(['type' => 2, 'data' => ['type' => 1, 'name' => 'decret']]);
verif(($r['type'] ?? 0) === 12 && $mode() === 'decrets', '/decret tapée ouvre aussi la vue Décrets');

$r = bouton('havres:aide');
verif(($r['type'] ?? 0) === 4 && strpos((string)($r['data']['embeds'][0]['title'] ?? ''), 'bot de la guilde') !== false, 'Aide = réponse de /aide');
$aide = json_encode($r, JSON_UNESCAPED_UNICODE);
verif(strpos($aide, 'havres') !== false, '/havres figure dans l\'aide');
// ---- Inconnus
$r = bouton('havres:nimporte');
verif(($r['type'] ?? 0) === 4 && strpos((string)($r['data']['content'] ?? ''), 'inconnu') !== false, 'bouton inconnu : message clair');

// ---- Activité coupée : pas de bouton d'interface, et un vieux bouton le dit
config(false);
$m = interaction(['type' => 2, 'data' => ['type' => 1, 'name' => 'havres']]);
verif(!in_array('havres:ui', ids($m), true), 'Activité coupée : pas de bouton Ouvrir l\'interface');
$r = bouton('havres:ui');
verif(($r['type'] ?? 0) === 4 && strpos((string)($r['data']['content'] ?? ''), "n'est pas activée") !== false, 'vieux bouton d\'interface : message clair');
$r = bouton('havres:sortie');
// Le sélecteur est en Components V2 (composants imbriqués) : on cherche dans toute la réponse.
verif(($r['type'] ?? 0) === 4 && strpos(json_encode($r), 'newcat:') !== false, 'Activité coupée : Nouvelle sortie = sélecteur du bot');
$r = bouton('havres:commande');
verif(($r['type'] ?? 0) === 9 && strpos((string)($r['data']['custom_id'] ?? ''), 'cmd_create_modal:') === 0, 'Activité coupée : Commande de craft = formulaire de /commande creer');
$r = bouton('havres:carte');
verif(($r['type'] ?? 0) === 4 && !empty($r['data']['embeds']), 'Activité coupée : Carte DD = réponse de /carte');
$r = bouton('havres:decret');
verif(($r['type'] ?? 0) === 4 && in_array('decret_choix', ids($r), true), 'Activité coupée : Décrets = menu de /decret');

// Fiche objet, Activité coupée : formulaire d'abord, puis /objet nom:<saisie>
$r = bouton('havres:objet');
verif(($r['type'] ?? 0) === 9 && ($r['data']['custom_id'] ?? '') === 'havres_saisie:objet', 'Activité coupée : Fiche objet ouvre la saisie');
$items = json_decode((string)file_get_contents($racine . '/stuff_data.json'), true)['items'] ?? [];
$nom = (string)(array_values($items)[0]['name'] ?? 'Combinaison');
$r = interaction(['type' => 5, 'data' => ['custom_id' => 'havres_saisie:objet',
    'components' => [['type' => 1, 'components' => [['type' => 4, 'custom_id' => 'saisie', 'value' => $nom]]]]]]);
verif(($r['type'] ?? 0) === 4 && !empty($r['data']['embeds']) && strpos(json_encode($r, JSON_UNESCAPED_UNICODE), $nom) !== false, "la saisie « $nom » donne sa fiche");

// ---- Ménage
proc_terminate($srv);
proc_close($srv);
if ($ko) echo "Journal du serveur et du dispatcher : $tmp\n";
else {
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($it as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
    @rmdir($tmp);
}
echo "$ok OK, $ko échec(s).\n";
exit($ko ? 1 : 0);
