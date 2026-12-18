<?php
// ============================================================
//  Sortie épice de DÉMONSTRATION, pour /v2 seulement.
//
//  Crée une sortie « 🧪 DÉMO » complète — 16 inscrits fictifs sur tous les postes,
//  chefs, base avancée, défense, patrouille, repérage, groupes en jeu — et fait poster
//  son encart par le bot. But : voir l'encart et l'interface (bouton Ouvrir) remplis
//  comme un soir de grosse sortie, sans mobiliser la guilde.
//
//  Sur le serveur, depuis le dossier du site /v2 :
//    php tools/sortie_demo.php --salon=<id du salon>     crée la démo et poste l'encart
//    php tools/sortie_demo.php --supprimer               retire la démo (encart + données)
//  Sans --salon, prend sortie_channel_id de la config.
//    --sans-encart : données seules, rien posté (banc d'essai local, avec --hors-v2).
//
//  Garde-fous : refuse de tourner hors d'un dossier …/v2/ (les données de test ne se
//  mêlent jamais à la prod) ; n'en crée qu'une à la fois ; ne touche pas à la sortie
//  « vedette » du site. Les inscrits fictifs n'ont pas de compte Discord : leurs
//  avatars sont des initiales, et ils ne reçoivent rien.
// ============================================================

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

$site = dirname(__DIR__);
if (strpos(str_replace('\\', '/', realpath($site)) . '/', '/v2/') === false && !in_array('--hors-v2', $argv, true)) {
    fwrite(STDERR, "Refusé : ce script ne tourne que dans le site de test (/v2). Dossier : $site\n");
    exit(1);
}

define('DUNE_SORTIE_LIB', true);
require $site . '/epice/discord_sortie.php';

$args = [];
foreach (array_slice($argv, 1) as $a) {
    if (preg_match('/^--([a-z-]+)(?:=(.*))?$/', $a, $m)) $args[$m[1]] = $m[2] ?? true;
}

function demo_trouver(): ?array {
    foreach (read_data()['sorties'] ?? [] as $s) if (!empty($s['demo'])) return $s;
    return null;
}

// ---------------------------------------------------------------- Suppression
if (isset($args['supprimer'])) {
    $s = demo_trouver();
    if (!$s) { echo "Aucune sortie de démo.\n"; exit(0); }
    discord_delete_message_api($s['discord']['channel_id'] ?? '', $s['discord']['message_id'] ?? '');
    $d = read_data();
    $d['sorties'] = array_values(array_filter($d['sorties'], function ($x) { return empty($x['demo']); }));
    if (!empty($d['soiree_active']['id']) && $d['soiree_active']['id'] === $s['id']) $d['soiree_active'] = null;
    if (!write_data($d)) { fwrite(STDERR, "Écriture impossible (droits de epice/data ?)\n"); exit(1); }
    echo "Démo supprimée (encart retiré du salon).\n";
    exit(0);
}

// ---------------------------------------------------------------- Création
if (demo_trouver()) { fwrite(STDERR, "Une démo existe déjà : php tools/sortie_demo.php --supprimer d'abord.\n"); exit(1); }
$salon = (string)($args['salon'] ?? ($CFG['sortie_channel_id'] ?? ''));
if (isset($args['sans-encart']) && $salon === '') $salon = '000000000000000000';
if (!preg_match('/^\d{15,25}$/', $salon)) { fwrite(STDERR, "Indique le salon : --salon=<id> (clic droit sur le salon > Copier l'identifiant).\n"); exit(1); }

// Inscrits fictifs : [nom, poste, statut, chef de section]
$gens = [
    ['Aria', 'transporteur', 'present', true],  ['Brann', 'moissonneur', 'present', false],
    ['Cyra', 'pilote_orni_cac', 'present', true], ['Dorin', 'pilote_orni_cac', 'present', false],
    ['Elsk', 'pilote_orni', 'present', false],   ['Fenn', 'pilote_orni', 'present', false],
    ['Gael', 'pilote_orni', 'present', false],   ['Hask', 'pilote_orni_cac', 'present', false],
    ['Iven', 'orni_scout', 'present', false],    ['Jora', 'orni_scout', 'present', false],
    ['Kael', 'base_avancee', 'present', false],  ['Lyss', 'base_avancee', 'present', false],
    ['Moro', 'present', 'present', false],       ['Nesh', 'pilote_orni', 'present', false],
    ['Oren', '', 'maybe', false],                ['Pim', '', 'absent', false],
];
$signups = [];
foreach ($gens as $i => [$nom, $poste, $statut, $chef]) {
    $su = ['id' => (string)(900000000000000001 + $i), 'name' => $nom, 'poste' => $poste, 'statut' => $statut, 'ts' => time()];
    if ($chef) $su['chef_section'] = true;
    $signups[] = $su;
}
$cardinal = function ($nom, $assaut = false, $cac = false) { return ['nom' => $nom, 'faucon' => false, 'passager' => '', 'cac' => $cac, 'assaut' => $assaut]; };
// Même forme que la page Débrief (emptyCompo / normalizeCompo de debrief.html).
$compo = [
    'tactical_version' => 2,
    'commandement' => ['cs' => 'Aria', 'cdr' => 'Cyra', 'cp' => 'Elsk', 'cb' => 'Kael'],
    'base_avancee' => ['active' => true, 'constructeur' => 'Kael', 'buggy' => 'Lyss', 'sous_fief' => true, 'patrouilleurs' => ['Fenn', 'Gael']],
    'briefing_notes' => "Rendez-vous à la base 15 min avant.\nVocal : salon Sortie épice.",
    // Couleurs de groupe par équipage (lues par l'Activité ; le site garde le champ tel quel).
    // Une couleur seule sans commentaire = une chaîne ; sinon premiere / seconde + un commentaire.
    'couleurs' => ['recolte' => [['premiere' => 'jaune', 'seconde' => '', 'note' => 'La teinte de maison, pas le doré']], 'defense' => [['premiere' => 'bleu', 'seconde' => 'blanc', 'note' => 'Bleu sur le nez, blanc sur les ailes']],
                   'patrouille' => 'rouge', 'base' => 'orange'],
    'recolte' => [['transporteur' => 'Aria', 'moissonneur' => 'Brann']],
    'defense' => [['nord' => $cardinal('Cyra', true, true), 'sud' => $cardinal('Dorin', false, true), 'est' => $cardinal('Hask', false, true),
                   'ouest' => $cardinal('Nesh'), 'assauts' => []]],
    'distance' => ['pilotes' => [['nom' => 'Elsk', 'faucon' => false, 'passager' => '', 'cac' => false],
                                 ['nom' => 'Fenn', 'faucon' => false, 'passager' => '', 'cac' => false],
                                 ['nom' => 'Gael', 'faucon' => false, 'passager' => '', 'cac' => false]]],
    'recon' => ['scouts' => [['nom' => 'Iven'], ['nom' => 'Jora']]],
    // Exactement ce que donne « Former les groupes » (build() de epice/raid-groups.js) :
    // chacun une seule fois, dans l'ordre Récolte, Base, Défense, Patrouille, Repérage.
    // Fenn et Gael, patrouilleurs de la base, y restent : la Patrouille garde Elsk.
    'ingame' => [
        ['label' => 'Récolte · transporteur, moissonneur, scout, assaut', 'membres' => ['Aria', 'Brann', 'Iven', 'Cyra']],
        ['label' => 'Base avancée · 2 buggys + 2 patrouilleurs', 'membres' => ['Kael', 'Lyss', 'Fenn', 'Gael']],
        ['label' => 'Défense rapprochée', 'membres' => ['Dorin', 'Hask', 'Nesh']],
        ['label' => 'Patrouille', 'membres' => ['Elsk']],
        ['label' => 'Repérage — scouts supplémentaires', 'membres' => ['Jora']],
    ],
];

$tz = new DateTimeZone('Europe/Paris');
$demain = (new DateTime('tomorrow', $tz))->format('Y-m-d');
$sortie = [
    'id' => 'sortie_' . time(), 'type' => 'epice', 'date' => $demain, 'heure' => '21:00',
    'titre' => '🧪 DÉMO — sortie épice complète', 'zone' => 'Désert profond, E5', 'duree' => '3',
    'description' => "Sortie fictive pour voir l'encart et l'interface remplis. À supprimer après essai.",
    'statut' => 'ouverte', 'source' => 'discord', 'createur' => 'Démo', 'demo' => true,
    'discord' => ['user_id' => '', 'channel_id' => $salon, 'guild_id' => trim((string)($CFG['guild_id'] ?? '')), 'via' => 'demo'],
    'signups' => $signups, 'debriefs' => [], 'assignation' => $compo,
];

// Pas de bascule de la sortie « vedette » : la démo reste à l'écart du site.
$d = read_data();
$d['sorties'][] = $sortie;
if (!write_data($d)) { fwrite(STDERR, "Écriture impossible (droits de epice/data ?)\n"); exit(1); }

if (isset($args['sans-encart'])) { echo "Démo créée sans encart (" . $sortie['id'] . ").\n"; exit(0); }
$mid = discord_post_message_api($salon, build_sortie_message($sortie));
if ($mid === '') {
    $d = read_data();
    $d['sorties'] = array_values(array_filter($d['sorties'], function ($x) { return empty($x['demo']); }));
    write_data($d);
    fwrite(STDERR, "Le bot n'a pas pu poster dans ce salon (droits, identifiant ?). Rien n'a été gardé. Détail : epice/data/discord_sortie.log\n");
    exit(1);
}
mutate_sortie($sortie['id'], function (&$s) use ($mid) { $s['discord']['message_id'] = $mid; });
echo "Démo créée : encart posté dans le salon $salon.\n"
   . (empty($CFG['activite_sorties']) ? "⚠ activite_sorties est faux : pas de bouton « Ouvrir » sur l'encart.\n" : "Bouton « Ouvrir » sur l'encart pour l'interface.\n")
   . "Pour la retirer : php tools/sortie_demo.php --supprimer\n";
