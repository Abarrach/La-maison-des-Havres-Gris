<?php
// Test : epice/discord_sortie.php inclus comme BIBLIOTHÈQUE (DUNE_SORTIE_LIB), tel que
// l'utilise l'Activité (activite/sortie_api.php).
//   php tools/test_sortie_activite.php
// Vérifie qu'aucune requête n'est lue ni aucune réponse émise, que les constantes et
// les fonctions déclarées APRÈS le point d'arrêt sont bien disponibles (liaison à la
// compilation), et que la bannière extraite garde l'ordre de repli d'origine.

$racine = dirname(__DIR__);
$tmp = sys_get_temp_dir() . '/test_sortie_activite_' . getmypid();
@mkdir($tmp . '/epice', 0775, true);
copy($racine . '/epice/discord_sortie.php', $tmp . '/epice/discord_sortie.php');
// Config de test : le gabarit, avec un site_url connu et aucune bannière déclarée.
file_put_contents($tmp . '/epice/discord_sortie_config.php',
    "<?php \$c = require " . var_export($racine . '/epice/discord_sortie_config.example.php', true) . ";\n"
    . "\$c['site_url'] = 'https://exemple.test'; \$c['banners'] = []; \$c['banner_url'] = ''; return \$c;\n");

$ok = 0; $ko = 0;
function verif($cond, $nom) { global $ok, $ko; if ($cond) { $ok++; } else { $ko++; echo "ÉCHEC : $nom\n"; } }

define('DUNE_SORTIE_LIB', true);
ob_start();
require $tmp . '/epice/discord_sortie.php';
$sortie = ob_get_clean();

verif($sortie === '', 'rien n\'est émis en mode bibliothèque');
verif(!headers_sent(), 'aucun en-tête envoyé');
verif(defined('SORTIE_TYPES') && defined('DUREE_OPTIONS') && defined('SORTIE_CATEGORIES'), 'constantes du catalogue disponibles');
foreach (['build_sortie_message', 'mutate_sortie', 'read_data', 'write_data', 'read_dstore', 'write_dstore',
          'discord_post_message_api', 'sortie_doublon_recent', 'parse_heure', 'sortie_banniere_url',
          'activite_lancements_file', 'activite_lancer', 'sortie_proposee', 'sortie_sub', 'sortie_cat'] as $fn) {
    verif(function_exists($fn), "fonction $fn disponible");
}
verif(isset($CFG) && is_array($CFG), '$CFG chargé dans la portée globale');

// Bannières : image livrée avec le code, puis le fichier par défaut.
verif(sortie_banniere_url('tournoi_deb') === 'https://exemple.test/epice/img/sortietournoispvp.jpg', 'bannière livrée avec le code');
verif(sortie_banniere_url('quizz') === 'https://exemple.test' . BANNIERE_DEFAUT_FICHIER, 'repli sur le fichier par défaut');
$CFG['banners'] = ['pvp_train' => 'https://exemple.test/a.jpg', 'guilde' => 'https://exemple.test/g.jpg'];
verif(sortie_banniere_url('pvp_train_int') === 'https://exemple.test/a.jpg', 'héritage par « banniere »');
verif(sortie_banniere_url('quizz') === 'https://exemple.test/g.jpg', 'repli sur Activité Guilde');

// L'encart se construit toujours, avec la bannière au même endroit.
$m = build_sortie_message(['id' => 'sortie_1', 'type' => 'quizz', 'titre' => 'Essai', 'date' => '2026-12-20', 'heure' => '21:00', 'signups' => []]);
verif(($m['embeds'][0]['image']['url'] ?? '') === 'https://exemple.test/g.jpg', 'bannière posée dans l\'encart');

array_map('unlink', glob($tmp . '/epice/*'));
@rmdir($tmp . '/epice'); @rmdir($tmp);
echo "$ok OK, $ko échec(s).\n";
exit($ko ? 1 : 0);
