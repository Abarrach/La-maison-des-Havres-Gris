<?php
// ============================================================
//  PARTAGE AU PRORATA DE LA PRÉSENCE — le calcul qui ne doit pas se tromper
// ============================================================
// C'est le seul chiffre de tout le portail qui se traduit en ressources dans les
// poches des joueurs. Une erreur ici ne se voit pas : elle se découvre trois
// semaines plus tard, quand quelqu'un refait le calcul à la main.
//
//     php epice/parts_presence.test.php

require_once __DIR__ . '/partage_sondage.php';
$src = file_get_contents(__DIR__ . '/data-api.php');
foreach (['parts_presence', 'message_parts'] as $fn) {
    if (!preg_match('/\nfunction ' . $fn . '\(.*?\n\}\r?\n/s', $src, $m)) {
        fwrite(STDERR, "introuvable dans data-api.php : $fn()\n"); exit(2);
    }
    eval($m[0]);
}

$ko = 0;
function ok(string $label, bool $cond) {
    global $ko;
    echo ($cond ? '  ok  ' : '  KO  ') . $label . "\n";
    if (!$cond) $ko++;
}

/** Construit des ticks à partir de [pseudo => nombre de demi-heures consécutives]. */
function sortie(array $presences, int $volume): array {
    $ticks = []; $noms = [];
    $max = $presences ? max($presences) : 0;
    foreach ($presences as $nom => $n) $noms[$nom] = $nom;
    for ($i = 0; $i < $max; $i++) {
        $cle = sprintf('2026-09-26T%02d:%02d', 8 + intdiv($i, 2), ($i % 2) * 30);
        foreach ($presences as $nom => $n) if ($i < $n) $ticks[$cle][] = $nom;
    }
    return ['titre' => 'Rally test', 'date' => '2026-09-26', 'heure' => '08:00', 'duree' => '8',   // un rally : partage à la présence
            'presence' => ['ticks' => $ticks, 'noms' => $noms, 'volume' => $volume]];
}

// --- L'exemple publié à la guilde : il doit tomber au chiffre près ---
$s = sortie(['Sarazin' => 16, 'Abarrach' => 8, 'Karrel' => 2, 'Lohre' => 6], 64000);
$r = parts_presence($s);
$par = [];
foreach ($r['lignes'] as $l) $par[$l['nom']] = $l;

ok('32 points au total',        $r['total_points'] === 32);
ok('1 point = 2 000',           (float)$r['par_point'] === 2000.0);
ok('Sarazin 16 pts -> 32 000',  $par['Sarazin']['part'] === 32000);
ok('Abarrach 8 pts -> 16 000',  $par['Abarrach']['part'] === 16000);
ok('Lohre 6 pts -> 12 000',     $par['Lohre']['part'] === 12000);
ok('Karrel 2 pts -> 4 000',     $par['Karrel']['part'] === 4000);
ok('rien ne se perd en route',  $r['distribue'] === 64000);
ok('trie par points decroissants', $r['lignes'][0]['nom'] === 'Sarazin');

// --- Effectif fluctuant : la valeur du point ne dépend PAS du nombre de présents ---
// C'est la propriété qui a été promise à la guilde. Deux journées identiques en
// points totaux doivent donner la même valeur de point, quel que soit le nombre de gens.
$a = parts_presence(sortie(['A' => 10, 'B' => 10], 40000));          // 2 joueurs, 20 pts
$b = parts_presence(sortie(['A' => 5, 'B' => 5, 'C' => 5, 'D' => 5], 40000)); // 4 joueurs, 20 pts
ok('valeur du point indifférente à l effectif', (float)$a['par_point'] === (float)$b['par_point']);
ok('2 joueurs -> 20 000 chacun', $a['lignes'][0]['part'] === 20000);
ok('4 joueurs -> 10 000 chacun', $b['lignes'][0]['part'] === 10000);

// --- Aucun reste : tout est distribué, à l unité près ---
$r = parts_presence(sortie(['A' => 1, 'B' => 1, 'C' => 1], 10000));  // 3333,33 chacun
ok('10 000 à trois : 3334, 3333, 3333', array_column($r['lignes'], 'part') === [3334, 3333, 3333]);
$juste = true;
for ($i = 0; $i < 300; $i++) {
    mt_srand($i); $g = []; for ($j = 0; $j <= $i % 25; $j++) $g["J$j"] = mt_rand(1, 16);
    $v = mt_rand(1, 900000); $x = parts_presence(sortie($g, $v)); $tp = array_sum($g);
    if (array_sum(array_column($x['lignes'], 'part')) !== $v) $juste = false;
    foreach ($x['lignes'] as $q) if (abs($q['part'] - $v * $q['points'] / $tp) >= 1) $juste = false;
}
ok('300 partages au hasard : somme exacte, écart sous 1 unité', $juste);

// --- Cas limites : rien ne doit exploser ni inventer ---
$vide = parts_presence(['presence' => ['ticks' => [], 'noms' => [], 'volume' => 50000]]);
ok('aucune présence -> aucune ligne', $vide['lignes'] === [] && $vide['total_points'] === 0);
ok('aucune présence -> pas de division par zéro', $vide['par_point'] === 0);

$sansVolume = parts_presence(sortie(['A' => 4], 0));
ok('volume non saisi -> part nulle', $sansVolume['lignes'][0]['part'] === 0);

ok('sortie sans clé presence',  parts_presence(['titre' => 'x'])['total_points'] === 0);

// Un même joueur listé deux fois dans le MÊME tick (bug de relevé) ne doit pas
// compter double : la présence est un booléen par demi-heure, pas un compteur.
$double = parts_presence(['presence' => [
    'ticks'  => ['2026-09-26T08:00' => ['A', 'A', 'B']],
    'noms'   => ['A' => 'A', 'B' => 'B'],
    'volume' => 1000,
]]);
$pts = array_column($double['lignes'], 'points', 'nom');
ok('un doublon dans un tick ne compte pas double', $pts['A'] === 1);

// --- Le message Discord ---
$s = sortie(['Sarazin' => 16, 'Abarrach' => 8, 'Karrel' => 2, 'Lohre' => 6], 64000);
$msg = message_parts($s, parts_presence($s));
ok('le message tient dans les 2000 caractères de Discord', strlen($msg) < 2000);
ok('il nomme la sortie',        strpos($msg, 'Rally test') !== false);
ok('il donne la valeur du point', strpos($msg, 'par point') !== false);
// Le pied explicatif a été retiré à la demande de l'organisateur : la règle est
// annoncée une fois à la guilde, pas répétée sous chaque partage. On le VÉRIFIE, pour
// qu'un retour en arrière involontaire se voie.
ok('ni rappel de règle, ni reliquat', strpos($msg, 'Aucun prélèvement') === false && strpos($msg, 'eliquat') === false);
ok('il liste les parts',        strpos($msg, '32 000') !== false);

// 40 joueurs sur 16 demi-heures : le pire cas réaliste doit rester publiable.
$gros = [];
for ($i = 0; $i < 40; $i++) $gros['Joueur' . $i . 'AuPseudoTresLong'] = 16;
$sg  = sortie($gros, 500000);
$mg  = message_parts($sg, parts_presence($sg));
ok('40 joueurs : message toujours sous 2000 car.', strlen($mg) < 2000);

// --- Sable, mélange ou don ---
$s = sortie(['Don' => 4, 'Mel' => 4, 'Sab' => 4], 40000);
$s['sondage'] = ['Don' => 'don', 'Mel' => 'melange'];
$r = parts_presence($s); $l = array_column($r['lignes'], null, 'nom');
ok('la part donnée va aux autres', $l['Don']['part'] === 0 && $l['Sab']['sable'] === 20000 && $r['total_points'] === 8);
ok('20 000 en mélange : 2,67 lots -> 3 = 780, pas de sable', $l['Mel']['melange'] === 780 && $l['Mel']['sable'] === 0);
ok('totaux à distribuer', $r['a_sable'] === 20000 && $r['a_melange'] === 780 && $r['a_raffiner'] === 22500);
$m = message_parts($s, $r);
ok('message : mélange, sable et don', (bool)preg_match('/Mel +4 +780 +-\n/', $m) && (bool)preg_match('/Sab +4 +- +20 000\n/', $m) && strpos($m, 'donnée') !== false);
foreach ([[0.4, 2999, 0, 2999], [0.4, 3000, 260, 0], [0.4, 7500, 260, 0], [0.4, 77999, 2600, 0], [0.4, 78000, 2860, 0], [0.4, 81262, 2860, 0],
    [0, 7500, 260, 0], [0, 7501, 520, 0], [0, 75000, 2600, 0], [0.7, 12749, 260, 0], [0.7, 12750, 520, 0],
    [1, 7499, 0, 7499], [1, 7500, 260, 0], [1, 14999, 260, 7499], [1, 20000, 520, 5000]] as [$seuil, $v, $me, $sa]) {
    $x = ['seuil' => $seuil, 'sondage' => ['M' => 'melange']] + sortie(['M' => 1], $v); $q = parts_presence($x)['lignes'][0];
    ok("seuil $seuil : $v sable en mélange", [$q['melange'], $q['sable']] === [$me, $sa]);
}
$s['presence']['choix'] = ['Don' => 'melange'];
ok('la correction l emporte sur le sondage', array_column(parts_presence($s)['lignes'], 'choix', 'nom')['Don'] === 'melange');
$s['presence']['choix'] = ['Don' => 'don', 'Mel' => 'don', 'Sab' => 'don'];
ok('tout le monde donne : rien à répartir, sans erreur', parts_presence($s)['total_points'] === 0 && parts_presence($s)['distribue'] === 0);
$sg['sondage'] = array_fill_keys(array_keys($sg['presence']['noms']), 'melange');
ok('40 joueurs avec choix : sous 2000 car.', strlen(message_parts($sg, parts_presence($sg))) < 2000);
$lg = array_map(function ($x) { return strlen(preg_replace('/[\x80-\xBF]/', '', $x)); }, explode("\n", explode('```', $m)[1]));
ok('colonnes alignées sur 35', array_values(array_unique(array_filter($lg))) === [35]);

// --- Soirée ordinaire : parts égales, transport, précisions ---
$e = sortie(['Tard' => 1, 'Tot' => 8, 'Mel' => 4, 'Don' => 4], 85715); $e['duree'] = '2';
$e['sondage'] = ['Mel' => 'melange', 'Don' => 'don']; $e['presence']['precisions'] = 'RDV à ma base';
$r = parts_presence($e); $l = array_column($r['lignes'], null, 'nom');
ok('arriver tard ne change rien : 28 571 pour tous', $r['egal'] && $l['Mel']['part'] === 28571 && $l['Tard']['part'] === 28571 && $l['Tot']['part'] === 28571);
ok('le résidu de l arrondi n est pas évoqué', strpos(message_parts($e, $r), '+1') === false && strpos(message_parts($e, $r), 'premier') === false);
$m = message_parts($e, $r); echo "\n$m\n\n";
ok('ni points, ni tableau', stripos($m, 'point') === false && strpos($m, '```') === false);
ok('précisions, don et noms présents', strpos($m, 'RDV à ma base') !== false && strpos($m, "merci !\nDon") !== false && strpos($m, 'Tard, Tot') !== false);
ok('durée absente : parts égales ; 5 h égales ; 6 h non', part_egal([]) && part_egal(['duree' => '5h30']) && !part_egal(['duree' => '6']) && !part_egal(['duree' => '10h']));
foreach ([[3333, 0, 500, 'éclaireur'], [3334, 0, 501, 'dans un orni d\'assaut'], [13333, 0, 2000, 'dans un orni d\'assaut'], [13334, 0, 2001, 'conteneur et orni de transport, sinon 2 voyages'],
    [100000, 0, 15000, 'conteneur et orni de transport, sinon 8'], [100001, 0, 15001, '(2 voyages)'], [0, 780, 156, 'éclaireur']] as [$sa, $me, $vol, $mot]) {
    $t = part_transport($sa, $me); ok("transport $sa sable, $me mélange", $t['volume'] === $vol && strpos($t['conseil'], $mot) !== false);
}
$t = part_transport(28572, 0); ok('28 572 sable : 11 piles + 1 072, 12 emplacements', $t['piles'] === '11 piles de 2 500 + 1 072 sable' && $t['cases'] === 12);
$t = part_transport(2500, 500); ok('piles pleines : pas de « + 0 »', $t['piles'] === '1 pile de 500 mélange · 1 pile de 2 500 sable' && $t['cases'] === 2);
ok('moins d un lot : prévenu', strpos(message_parts($p = ['sondage' => ['A' => 'melange'], 'duree' => '2'] + sortie(['A' => 1], 2500), parts_presence($p)), 'pas assez pour un lot') !== false);
// Pire cas : 60 pseudos longs, trois formes, 400 emojis de précisions.
$gros = []; for ($i = 0; $i < 60; $i++) $gros["Joueur{$i}_AuPseudo✨TresLong"] = 1;
$sg = sortie($gros, 5000001); $sg['duree'] = '3'; $i = 0;
foreach ($gros as $nom => $x) $sg['sondage'][$nom] = ['sable', 'melange', 'don'][$i++ % 3];
$sg['presence']['precisions'] = str_repeat('é', 5000); $m = message_parts($sg, parts_presence($sg));
ok('60 joueurs et longues précisions : ' . part_long($m) . ' car.', part_long($m) <= 2000 && strpos($m, ' autres') !== false);
$sg['presence']['precisions'] = str_repeat('🚁', 400); ok('400 emojis : sous 2000', part_long(message_parts($sg, parts_presence($sg))) <= 2000);
$sg['duree'] = '8'; ok('rally : précisions jointes, sous 2000', part_long($m = message_parts($sg, parts_presence($sg))) <= 2000 && strpos($m, '📍') !== false);

echo "\n" . ($ko ? "$ko ÉCHEC(S)\n" : "tout passe\n");
exit($ko ? 1 : 0);
