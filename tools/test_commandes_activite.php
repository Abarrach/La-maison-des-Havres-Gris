<?php
// Test : activite/commandes_api.php (vue « Commandes » de l'Activité Discord), de bout en bout.
//   php tools/test_commandes_activite.php
// Copie l'API, le bot et la bibliothèque Discord dans un dossier temporaire, lance
// `php -S`, et joue des appels sous plusieurs identités (jetons pré-vérifiés dans le cache
// epice/data/activite_jetons.json, comme le banc d'essai local : aucun appel à Discord).
// Discord n'est pas configuré (ni bot ni webhook) : les encarts ne partent pas, le reste
// doit marcher. Vérifie les droits des boutons du bot, l'écriture de requetes.json dans
// la forme du site, les captures (uploads/, relayées) et le résumé de l'accueil.

$racine = dirname(__DIR__);
$tmp = sys_get_temp_dir() . '/test_commandes_activite_' . getmypid();
foreach (['activite', 'epice/data', 'uploads'] as $d) @mkdir("$tmp/$d", 0775, true);
foreach (['activite/sortie_api.php', 'activite/commandes_api.php', 'epice/discord_sortie.php', 'discord_helper.php'] as $f) copy("$racine/$f", "$tmp/$f");
file_put_contents("$tmp/epice/discord_sortie_config.php",
    "<?php \$c = require " . var_export($racine . '/epice/discord_sortie_config.example.php', true) . ";\n"
    . "\$c['site_url'] = 'https://exemple.test'; \$c['guild_id'] = ''; \$c['bot_token'] = ''; \$c['commandes_channel_id'] = '';\n"
    . "\$c['activite_sorties'] = true; return \$c;\n");

// Identités : Alice a un compte du site lié (pseudo « AliceSite »), Bob non, Carol non plus,
// Ada est admin. Le cache des jetons tient lieu de vérification auprès de Discord.
$gens = [
    'alice' => ['id' => '101', 'name' => 'Alice', 'admin' => false],
    'bob'   => ['id' => '102', 'name' => 'Bob', 'admin' => false],
    'carol' => ['id' => '103', 'name' => 'Carol', 'admin' => false],
    'ada'   => ['id' => '104', 'name' => 'Ada', 'admin' => true],
];
$cache = [];
foreach ($gens as $k => $u) $cache[hash('sha256', "jeton-de-test-$k-0123456789")] = ['u' => $u, 'exp' => time() + 3600];
file_put_contents("$tmp/epice/data/activite_jetons.json", json_encode($cache));
file_put_contents("$tmp/users_SECURE_9x.json", json_encode([['user' => 'AliceSite', 'discord_id' => '101', 'role' => 'user']]));
// Une demande du site, d'avant l'Activité : pas de creatorDiscordId, Alice reconnue à son pseudo.
file_put_contents("$tmp/requetes.json", json_encode([
    ['id' => 'req_6700000000001', 'player' => 'AliceSite', 'type' => "⚔️ Craft d'Armes", 'notes' => 'Un Karpov', 'image' => null, 'images' => [],
     'status' => 'pending', 'crafterAssigned' => null, 'discordMsgId' => null, 'discordMsgVia' => null, 'siteUrl' => ''],
    ['id' => 'req_6700000000000', 'player' => 'Zed', 'type' => '🌿 Raffinage d\'Épice', 'notes' => '', 'status' => 'done', 'crafterAssigned' => 'AliceSite'],
], JSON_UNESCAPED_UNICODE));

$port = 8790 + getmypid() % 100;
$php = PHP_BINARY;
$srv = proc_open([$php, '-d', 'extension=sodium', '-S', "127.0.0.1:$port", '-t', $tmp], [1 => ['file', "$tmp/serveur.log", 'a'], 2 => ['file', "$tmp/serveur.log", 'a']], $pipes);
usleep(600000);

$ok = 0; $ko = 0;
function verif($cond, $nom) { global $ok, $ko; if ($cond) { $ok++; } else { $ko++; echo "ÉCHEC : $nom\n"; } }

function appel(string $qui, string $action, array $corps = []): array {
    global $port;
    $corps['jeton'] = $qui === '' ? 'x' : "jeton-de-test-$qui-0123456789";
    $ctx = stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\n",
        'content' => json_encode($corps), 'ignore_errors' => true, 'timeout' => 10]]);
    $r = @file_get_contents("http://127.0.0.1:$port/activite/commandes_api.php?action=$action", false, $ctx);
    preg_match('#HTTP/\S+ (\d+)#', $http_response_header[0] ?? '', $m);
    $j = json_decode((string)$r, true);
    return ['code' => (int)($m[1] ?? 0), 'j' => is_array($j) ? $j : ['brut' => $r]];
}
function demandes(): array { global $tmp; return json_decode((string)file_get_contents("$tmp/requetes.json"), true) ?: []; }
function trouve(array $l, string $id): ?array { foreach ($l as $d) if (($d['id'] ?? '') === $id) return $d; return null; }

// Une vraie petite image PNG, en data-URL, comme l'envoie la page.
$im = imagecreatetruecolor(4, 4); ob_start(); imagepng($im); $png = 'data:image/png;base64,' . base64_encode(ob_get_clean());

// ---- Identification
$r = appel('', 'liste');
verif($r['code'] === 401, 'jeton absent ou mal formé : 401');

// ---- Liste
$r = appel('alice', 'liste');
verif($r['code'] === 200 && count($r['j']['types'] ?? []) === 3, 'liste : 3 groupes de types');
$vieille = trouve($r['j']['demandes'] ?? [], 'req_6700000000001');
verif($vieille && $vieille['mienne'] === true && $vieille['droits']['supprimer'] === true, 'demande du site reconnue à son pseudo (Alice)');
verif(($r['j']['moi']['label'] ?? '') === 'AliceSite', 'compte lié : on signe avec le pseudo du site');
verif(($r['j']['nb_terminees'] ?? 0) === 1, 'compte des terminées');

// ---- Création
$r = appel('bob', 'creer', ['type' => 'Pas un type', 'notes' => 'x']);
verif($r['code'] === 400, 'type inconnu refusé');
$r = appel('bob', 'creer', ['type' => "🛡️ Craft d'Armures", 'notes' => "Deux plastrons\nmerci", 'images' => [$png, 'data:image/png;base64,' . base64_encode('pas une image')]]);
verif($r['code'] === 200 && !empty($r['j']['ok']), 'création acceptée');
verif(($r['j']['discord'] ?? null) === false, 'Discord non configuré : signalé, sans erreur');
verif(($r['j']['images'] ?? 0) === 1, 'la fausse image est écartée');
$id = (string)($r['j']['id'] ?? '');
$d = demandes()[0] ?? [];
verif(($d['id'] ?? '') === $id && $d['player'] === 'Bob' && $d['creatorDiscordId'] === '102' && $d['status'] === 'pending', 'en tête de requetes.json, signée Bob');
verif(($d['notes'] ?? '') === "Deux plastrons\nmerci" && ($d['source'] ?? '') === 'discord', 'notes multilignes et source discord');
verif(count($d['images'] ?? []) === 1 && is_file("$tmp/" . $d['images'][0]) && $d['image'] === $d['images'][0], 'capture écrite dans uploads/, champ legacy rempli');
verif(array_key_exists('crafterAssigned', $d) && array_key_exists('discordMsgId', $d) && array_key_exists('siteUrl', $d), 'même forme que le site');

// ---- Capture relayée
$l = appel('bob', 'liste')['j']['demandes'];
$moi = trouve($l, $id);
$url = $moi['images'][0] ?? '';
verif(strpos($url, 'commandes_api.php?action=image&f=img_') === 0, 'capture servie par l\'API (l\'Activité ne voit que son dossier)');
$bin = @file_get_contents("http://127.0.0.1:$port/activite/$url");
verif($bin !== false && substr($bin, 1, 3) === 'PNG', 'capture relayée lisible');
verif(@file_get_contents("http://127.0.0.1:$port/activite/commandes_api.php?action=image&f=" . rawurlencode('../requetes.json')) === false, 'pas de sortie du dossier uploads/');
verif($moi['mienne'] && $moi['droits']['prendre'] && $moi['droits']['captures'] && !$moi['droits']['terminer'], 'droits du demandeur sur une demande à prendre');

// ---- Prendre, terminer, laisser : les droits des boutons du bot
$r = appel('alice', 'agir', ['id' => $id, 'quoi' => 'prendre']);
verif($r['code'] === 200, 'Alice prend la demande');
$d = trouve(demandes(), $id);
verif($d['status'] === 'progress' && $d['crafterAssigned'] === 'AliceSite' && $d['crafterDiscordId'] === '101', 'fabricant noté (pseudo + id Discord)');
$r = appel('carol', 'agir', ['id' => $id, 'quoi' => 'prendre']);
verif($r['code'] === 409 && strpos($r['j']['error'] ?? '', 'AliceSite') !== false, 'déjà prise : 409, avec le nom du fabricant');
foreach (['terminer', 'laisser', 'supprimer'] as $q) verif(appel('carol', 'agir', ['id' => $id, 'quoi' => $q])['code'] === 403, "Carol (étrangère) ne peut pas $q");
verif(appel('bob', 'agir', ['id' => $id, 'quoi' => 'laisser'])['code'] === 403, 'le demandeur ne peut pas « laisser » à la place du fabricant');
$vue = trouve(appel('alice', 'liste')['j']['demandes'], $id);
verif($vue['artisan'] && $vue['droits']['terminer'] && $vue['droits']['laisser'] && !$vue['droits']['supprimer'], 'droits du fabricant');
$res = appel('alice', 'resume')['j'];
verif(($res['je_fabrique'] ?? -1) === 1 && ($res['j_attends'] ?? -1) === 1 && ($res['a_prendre'] ?? -1) === 1, 'résumé de l\'accueil (Alice)');
verif(appel('alice', 'agir', ['id' => $id, 'quoi' => 'laisser'])['code'] === 200, 'Alice laisse la demande');
$d = trouve(demandes(), $id);
verif($d['status'] === 'pending' && $d['crafterAssigned'] === null && $d['crafterDiscordId'] === null, 'retour à prendre, fabricant effacé');
appel('carol', 'agir', ['id' => $id, 'quoi' => 'prendre']);
verif(appel('bob', 'agir', ['id' => $id, 'quoi' => 'terminer'])['code'] === 200, 'le demandeur peut marquer terminée');
verif(trouve(demandes(), $id)['status'] === 'done', 'demande terminée');
verif(appel('carol', 'agir', ['id' => $id, 'quoi' => 'terminer'])['code'] === 403, 'déjà terminée : plus de « terminer »');
verif(appel('carol', 'captures', ['id' => $id, 'images' => [$png]])['code'] === 403, 'pas de captures sur une demande terminée');
verif(appel('ada', 'agir', ['id' => $id, 'quoi' => 'supprimer'])['code'] === 403, 'une commande livrée ne se supprime plus, même par un admin (site et bot de même)');

// ---- Captures ajoutées : demandeur seulement, 4 au total
$r = appel('carol', 'captures', ['id' => 'req_6700000000001', 'images' => [$png]]);
verif($r['code'] === 403, 'Carol ne peut pas ajouter de captures à la demande d\'Alice');
$r = appel('alice', 'captures', ['id' => 'req_6700000000001', 'images' => [$png, $png, $png, $png, $png, $png]]);
verif($r['code'] === 200 && count(trouve(demandes(), 'req_6700000000001')['images']) === 4, 'captures ajoutées, plafonnées à 4');
verif(appel('alice', 'captures', ['id' => 'req_6700000000001', 'images' => [$png]])['code'] === 403, '5e capture refusée');

// ---- Suppression : demandeur ou admin
verif(appel('ada', 'agir', ['id' => 'req_6700000000001', 'quoi' => 'supprimer'])['code'] === 200, 'un admin peut supprimer');
verif(trouve(demandes(), 'req_6700000000001') === null, 'demande retirée du fichier');
verif(appel('ada', 'agir', ['id' => 'req_6700000000001', 'quoi' => 'supprimer'])['code'] === 404, 'demande disparue : 404 clair');

// ---- Ménage
proc_terminate($srv);
proc_close($srv);
if ($ko) echo "Fichiers et journal du serveur : $tmp\n";
else {
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($tmp, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($it as $f) { $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname()); }
    @rmdir($tmp);
}
echo "$ok OK, $ko échec(s).\n";
exit($ko ? 1 : 0);
