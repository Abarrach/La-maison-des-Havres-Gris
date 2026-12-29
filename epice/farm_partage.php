<?php
// ============================================================
//  Partage d'un farm ponctuel : épice, stravidium et titane, ou les deux dans la même sortie
//  (inclus par activite/farm_api.php, la page, et discord_farm.php, les clics du sondage ;
//  fonctions seules, rien ne s'exécute ici)
//
//  À part du partage des soirées épice de guilde (partage_sondage.php, data-api.php), qui ne
//  change pas. On en reprend seulement l'envoi du message, les images et les précisions.
//
//  Règle : parts ÉGALES entre les présents, quel que soit le temps passé (choix de
//  l'utilisateur, 2026-12-27). Une part donnée grossit celle des autres. On raffine ce qu'on peut,
//  à l'unité près : ce qui ne sert pas revient brut dans la part. Le reste de la division (quelques
//  unités) va à l'organisation, et on le dit (2026-12-28).
//
//  Le CALCUL n'existe qu'ici, farm_calcul() : la page et Discord affichent ce qu'il rend.
//
//  Chiffres du jeu relevés le 2026-12-27 dans l'export du 2026-12-01 :
//    recettes       Systems/Crafting/DT_ItemsCraftingRecipes
//    piles, volume  Systems/Items/CDT_BaseItems (MaxStackSize, ItemSize)
//    moissonneuse   Systems/Vehicles/Modules/DT_Sandcrawler_Modules (SandcrawlerSpiceContainer_6)
//    distilles      Systems/Building/Data/PlaceableData/DT_PlaceableBlood_Settings
//  À revérifier après un patch.
// ============================================================

require_once __DIR__ . '/partage_sondage.php';   // part_publier, part_images, part_precisions, PART_SOUTE…

// nom, taille d'une pile, volume d'une unité en centièmes
const FARM_RES = [
    'sable'   => ['sable épicé', 2500, 15],
    'melange' => ['mélange', 500, 20],
    'residu'  => ['résidu d\'épice', 1000, 8],
    'titane'  => ['titane', 500, 90],
    'stravi'  => ['stravidium', 500, 50],
    'fibre'   => ['fibres de stravidium', 500, 60],
    'plasta'  => ['lingots de plastanium', 500, 100],
];

// Cuves de la moissonneuse : [volume, emplacements]. La normale est la Mk 6, que tout le monde peut
// fabriquer ; la grande est l'unique de Regis (SandcrawlerSpiceContainer). Au choix dans chaque partage.
const FARM_CUVES = ['normale' => [7500, 20], 'grande' => [11250, 30]];

// La récolte se saisit en contenants pleins plus du vrac (2026-12-28) : on regroupe le sable dans
// des conteneurs, inutile de tout recompter. [singulier, pluriel, soute (null : la cuve choisie), accord de « plein »]
const FARM_CONTENANTS = [
    'moisso'    => ['moissonneuse', 'moissonneuses', null, 'pleine'],
    'conteneur' => ['conteneur', 'conteneurs', PART_SOUTE['conteneur'], 'plein'],
];
const FARM_CONTENANTS_MAX = 200;

// Une sortie = une ou deux FILIÈRES (épice, minerai), calculées chacune à part : on peut prendre
// son épice en mélange et son minerai brut, ou ne donner que l'un des deux.
//   champs : la récolte brute. prod : la production à partager, si tout a été raffiné avant le
//   partage. Elle est SORTIE de la récolte (farm_produire), jamais ajoutée (2026-12-28).
//   choix : [icône, nom, transformation, ce qu'elle donne].
const FARM_TYPES = [
    'epice'  => ['nom' => 'Épice', 'court' => 'Épice', 'icone' => '🏜️', 'filieres' => ['epice'], 'champs' => ['sable'], 'prod' => ['melange'],
                 'choix' => ['brut' => ['🏜️', 'Sable épicé'], 'raffine' => ['🟠', 'Mélange', 'epice', 'melange'], 'don' => ['🎁', 'Je donne ma part']]],
    'plasta' => ['nom' => 'Stravidium et titane', 'court' => 'Minerai', 'icone' => '⛏️', 'filieres' => ['plasta'], 'champs' => ['stravi', 'titane'], 'prod' => ['fibre', 'plasta'],
                 'choix' => ['brut' => ['🪨', 'Minerai brut'], 'tout' => ['⚗️', 'Tout raffiné', 'tout', 'plasta'], 'raffine' => ['🔩', 'Lingots de plastanium', 'plasta', 'plasta'],
                             'fibre' => ['🧵', 'Fibres de stravidium', 'stravi', 'fibre'], 'don' => ['🎁', 'Je donne ma part']]],
    'mixte'  => ['nom' => 'Épice et minerai', 'court' => '', 'icone' => '⚖️', 'filieres' => ['epice', 'plasta']],
];

// Raffineries : ce qu'une fabrication consomme et rend. Eau en millilitres, comme dans le jeu.
const FARM_RAFFINERIES = [
    'epice' => [
        'grande'   => ['Grande', ['sable' => 10000, 'melange' => 200, 'residu' => 1000, 'eau' => 75000]],
        'moyenne'  => ['Moyenne', ['sable' => 750, 'melange' => 10, 'residu' => 75, 'eau' => 7000]],
        'petite'   => ['Petite', ['sable' => 100, 'melange' => 1, 'residu' => 5, 'eau' => 750]],
    ],
    'plasta' => [
        'grande'  => ['Grande', ['titane' => 4, 'fibre' => 1, 'eau' => 1250]],
        'moyenne' => ['Moyenne', ['titane' => 6, 'fibre' => 1, 'eau' => 1250]],
        'rapide'  => ['Rapide', ['titane' => 6, 'fibre' => 1, 'eau' => 2500]],
    ],
];
// Le stravidium devient fibre en raffinerie chimique.
const FARM_CHIMIE = [
    'moyenne' => ['Moyenne', ['stravi' => 3, 'eau_fibre' => 100]],
    'rapide'  => ['Rapide', ['stravi' => 5, 'eau_fibre' => 200]],
];

// Ce qui change le raffinage : une case à cocher chacun. [nom, effet, filière ('' = toutes)]
//  - décret : landsraad_decrets.json. Le −25 % multiplie chaque ingrédient par 0,75
//    (BP_LandsraadCraftingCostMultiplier, m_CraftingCostMultiplier) et arrondit au-dessus : 3 minerais
//    de stravidium en demandent toujours 3 (constaté en jeu), 4 titane passent à 3.
//  - artisan : talents « Toujours plus de… » de metiers.json, tous débloqués. Le jeu parle d'une
//    chance d'obtenir plus ; on compte +30 %, comme pour les soirées épice de guilde.
const FARM_CASES = [
    'moins25'     => ['Décret : coûts réduits de 25 %', ['epice' => '7 500 sable par lot au lieu de 10 000', 'plasta' => '3 titane par lingot au lieu de 4 en grande raffinerie'], ''],
    'art_epice'   => ['Artisan spécialisé en épice', '+30 % de mélange', 'epice'],
    'art_chimie'  => ['Artisan spécialisé en chimie', '+30 % de fibres', 'plasta'],
    'art_minerai' => ['Artisan spécialisé en minerai', '+30 % de lingots', 'plasta'],
];

const FARM_CORPS_ELABOREE = 45000;   // ml d'eau par cadavre, distille de mort élaboré (masculin, comme dans le jeu)
const FARM_CORPS_SIMPLE   = 25000;   // distille de mort simple
const FARM_MAX = 100000000;
const FARM_GENS_MAX = 40;
const FARM_DELEGUES_MAX = 5;
const FARM_ARCHIVE_JOURS = 30;   // un partage publié s'archive tout seul après ce délai

// ---------------------------------------------------------------- Données

function farm_fichier(): string { return __DIR__ . '/data/farm_partages.json'; }

function farm_lire(): array {
    $fp = @fopen(farm_fichier(), 'r'); if (!$fp) return [];
    flock($fp, LOCK_SH); $d = json_decode((string)stream_get_contents($fp), true); fclose($fp);
    return is_array($d) ? array_map('farm_migrer', $d) : [];
}

/** Partages des premiers jours : stravidium et titane à part, un seul choix et une seule raffinerie. */
function farm_migrer(array $p): array {
    if (!isset(FARM_TYPES[$p['type']])) {
        if ($p['type'] === 'stravi') foreach (['votes', 'corr'] as $k) foreach ($p[$k] ?? [] as $id => $c) if ($c === 'raffine') $p[$k][$id] = 'fibre';
        $p['type'] = 'plasta';
    }
    foreach (['votes', 'corr'] as $k) foreach ($p[$k] ?? [] as $id => $c) if (is_string($c)) $p[$k][$id] = [$p['type'] => $c];
    // Un seul responsable, au début : il devient délégué.
    if (isset($p['resp'])) { if (!isset($p['delegues'])) $p['delegues'] = $p['resp']['id'] === $p['createur']['id'] ? [] : [$p['resp']]; unset($p['resp']); }
    if (is_string($p['raff'] ?? null)) $p['raff'] = [$p['type'] => $p['raff']];
    return $p;
}

function farm_trouver(string $id): ?array { return farm_lire()[$id] ?? null; }

/**
 * Modifie le fichier, verrou tenu de la lecture à l'écriture (plusieurs votes à la même
 * seconde). $fn(&$tous) renvoie false pour ne rien écrire. Faux si l'écriture est impossible.
 */
function farm_modifier(callable $fn): bool {
    $dir = dirname(farm_fichier());
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    $fp = @fopen(farm_fichier(), 'c+'); if (!$fp) return false;
    @chmod(farm_fichier(), 0664);
    $ok = false;
    for ($i = 0; $i < 40 && !($ok = flock($fp, LOCK_EX | LOCK_NB)); $i++) usleep(50000);
    if (!$ok) { fclose($fp); return false; }
    $txt = (string)stream_get_contents($fp); $d = json_decode($txt, true);
    if (!is_array($d)) { if (trim($txt) !== '') { fclose($fp); return false; } $d = []; }   // abîmé : ne rien effacer
    $d = array_map('farm_migrer', $d);
    if ($fn($d) === false) { fclose($fp); return true; }
    $json = json_encode($d, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    if ($json === false) { fclose($fp); return false; }   // encoder AVANT de vider le fichier
    rewind($fp); ftruncate($fp, 0);
    $ok = fwrite($fp, $json) !== false && fflush($fp);
    flock($fp, LOCK_UN); fclose($fp);
    return $ok;
}

/** Corrige, publie et archive ce partage : son créateur et ceux à qui il l'a délégué. Pas les admins. */
function farm_gere(array $p, string $uid): bool {
    return $uid !== '' && ($uid === (string)$p['createur']['id'] || in_array($uid, array_column($p['delegues'] ?? [], 'id'), true));
}

/** Le créateur et ses délégués, pour les textes. */
function farm_responsables(array $p, string $lien = ' et '): string {
    $l = array_merge([$p['createur']['nom']], array_column($p['delegues'] ?? [], 'nom')); $fin = array_pop($l);
    return $l ? implode(', ', $l) . $lien . $fin : $fin;
}

/**
 * Archivé : par le responsable, ou d'office un mois après la publication. En lecture seule, tel
 * qu'il a été publié. `archive` = false : rouvert à la main, il le reste jusqu'à la publication suivante.
 */
function farm_archive(array $p): bool {
    if (isset($p['archive'])) return (bool)$p['archive'];
    return !empty($p['publie']) && strtotime($p['publie']) < time() - FARM_ARCHIVE_JOURS * 86400;
}

/** Ce qui vient d'être publié, chiffres compris : une recette changée par un patch n'y touchera pas. */
function farm_figer(array $p, array $calcul, string $par): array {
    $f = ['calcul' => $calcul, 'par' => $par];
    // Champ vide compris : rempli après la publication, il ne doit pas passer pour publié.
    foreach (['titre', 'date', 'delegues', 'stock', 'contenants', 'cuve', 'raff', 'chimie', 'cases', 'precisions', 'images'] as $k) $f[$k] = $p[$k] ?? null;
    return $f;
}

// ---------------------------------------------------------------- Calcul

/** Ce que contient un contenant plein d'une seule ressource : limité par le volume ou les emplacements. */
function farm_plein(string $contenant, string $k, string $cuve = 'normale'): int {
    [$vol, $emp] = FARM_CONTENANTS[$contenant][2] ?? FARM_CUVES[$cuve]; [, $pile, $v] = FARM_RES[$k];
    return min(intdiv($vol * 100, $v), $emp * $pile);
}

/** Quantité totale d'une ressource : le vrac et les contenants pleins, $n = [contenant => nombre]. */
function farm_total(string $k, int $vrac, array $n, string $cuve): int {
    foreach ($n as $c => $x) $vrac += $x * farm_plein($c, $k, $cuve);
    return min(FARM_MAX, $vrac);
}

/** La cuve choisie pour ce partage. */
function farm_cuve(array $p): string { return isset(FARM_CUVES[$p['cuve'] ?? '']) ? $p['cuve'] : 'normale'; }

/** Ce qui a été saisi hors contenants. */
function farm_vrac(array $p, string $k): int {
    return max(0, (int)($p['stock'][$k] ?? 0) - farm_total($k, 0, $p['contenants'][$k] ?? [], farm_cuve($p)));
}

/** « 1 moissonneuse + 3 conteneurs + 1 200 en vrac », ou '' si rien n'est en contenants. */
function farm_detail(array $p, string $f): string {
    $l = []; $champs = FARM_TYPES[$f]['champs'];
    foreach ($champs as $k) {
        $x = []; foreach (FARM_CONTENANTS as $c => $d) if ($n = (int)($p['contenants'][$k][$c] ?? 0)) $x[] = $n . ' ' . $d[$n > 1 ? 1 : 0] . ($c === 'moisso' && farm_cuve($p) === 'grande' ? ' (grande cuve)' : '');
        if (!$x) continue;
        if ($v = farm_vrac($p, $k)) $x[] = part_nb($v) . ' en vrac';
        $l[] = (count($champs) > 1 ? FARM_RES[$k][0] . ' ' : '') . implode(' + ', $x);
    }
    return implode(' ; ', $l);
}

/** Ce qui a été saisi dans une filière : [récolte brute, production]. */
function farm_stock(array $p, string $f): array {
    $l = [[], []];
    foreach ([FARM_TYPES[$f]['champs'], FARM_TYPES[$f]['prod']] as $i => $cles)
        foreach ($cles as $k) $l[$i][$k] = max(0, min(FARM_MAX, (int)($p['stock'][$k] ?? 0)));
    return $l;
}

/** Les filières à partager : celles où quelque chose est saisi, toutes tant que rien ne l'est. */
function farm_filieres(array $p): array {
    $l = FARM_TYPES[$p['type']]['filieres'];
    return array_values(array_filter($l, function ($f) use ($p) { [$s, $d] = farm_stock($p, $f); return array_filter($s + $d); })) ?: $l;
}

/** La recette des raffineries choisies, avec les cases cochées. */
function farm_recette(array $p, string $t): array {
    $c = function ($k) use ($p) { return !empty($p['cases'][$k]); };
    $r = (FARM_RAFFINERIES[$t][$p['raff'][$t] ?? ''] ?? FARM_RAFFINERIES[$t]['grande'])[1];
    if ($t === 'plasta') $r += (FARM_CHIMIE[$p['chimie'] ?? ''] ?? FARM_CHIMIE['moyenne'])[1];
    if ($c('moins25')) foreach (['sable', 'titane', 'fibre', 'stravi'] as $k) if (isset($r[$k])) $r[$k] = intdiv($r[$k] * 3 + 3, 4);
    if ($t === 'epice') return $r + ['bonus' => $c('art_epice') ? 30 : 0];
    return $r
        + ['bonus' => $c('art_minerai') ? 30 : 0, 'bonus_fibre' => $c('art_chimie') ? 30 : 0];
}

/**
 * Transforme un stock. Rend ce qui n'a pas servi (reste), ce qui a été obtenu, ce qui a été
 * consommé, et l'eau en ml. Seules des fabrications entières comptent.
 */
function farm_convertir(string $t, array $q, array $r): array {
    $plus = function (int $n, int $b) { return intdiv($n * (100 + $b), 100); };
    if ($t === 'epice') {
        $n = intdiv($q['sable'], $r['sable']);
        return ['reste' => ['sable' => $q['sable'] - $n * $r['sable']], 'obtenu' => ['melange' => $plus($n * $r['melange'], $r['bonus']), 'residu' => $n * $r['residu']],
                'conso' => ['sable' => $n * $r['sable']], 'eau' => $n * $r['eau']];
    }
    $max = intdiv($q['stravi'], $r['stravi']);      // fabrications de fibres possibles
    if ($t === 'stravi')
        return ['reste' => ['stravi' => $q['stravi'] - $max * $r['stravi']], 'obtenu' => ['fibre' => $plus($max, $r['bonus_fibre'])],
                'conso' => ['stravi' => $max * $r['stravi']], 'eau' => $max * $r['eau_fibre']];
    // Plastanium : juste ce qu'il faut de stravidium en fibres, le reste ressort brut.
    // « Tout raffiné » : autant de lingots, et tout le stravidium passe en fibres.
    $n = min(intdiv($q['titane'], $r['titane']), intdiv($plus($max, $r['bonus_fibre']), $r['fibre']));
    $faire = $t === 'tout' ? $max : intdiv($n * $r['fibre'] * 100 + 99 + $r['bonus_fibre'], 100 + $r['bonus_fibre']);
    return ['reste' => ['titane' => $q['titane'] - $n * $r['titane'], 'stravi' => $q['stravi'] - $faire * $r['stravi']],
            'obtenu' => ['plasta' => $plus($n, $r['bonus']), 'fibre' => $plus($faire, $r['bonus_fibre']) - $n * $r['fibre']],
            'conso' => ['titane' => $n * $r['titane'], 'stravi' => $faire * $r['stravi']],
            'eau' => $n * $r['eau'] + $faire * $r['eau_fibre']];
}

/**
 * La production saisie, et ce qu'il reste de la récolte une fois les matériaux déduits :
 * [ce qu'on partage, conv, trop]. Les fabrications se déduisent de la recette et des cases
 * cochées. trop : [ressource, maximum possible] si la récolte ne permet pas d'en faire autant.
 * Récolte non saisie : on partage la production telle quelle, sans rien vérifier.
 */
function farm_produire(string $f, array $s, array $d, array $r): array {
    $sans = !array_filter($s);
    $fab = function (int $q, int $b) { return intdiv($q * 100 + 99 + $b, 100 + $b); };      // fabrications pour obtenir $q
    if ($f === 'epice') {
        $max = intdiv($s['sable'], $r['sable']);
        $lot = $r['melange'] * (100 + $r['bonus']);
        $n = intdiv($d['melange'] * 100 + $lot - 1, $lot);
        $trop = $n > $max ? ['melange', intdiv($max * $r['melange'] * (100 + $r['bonus']), 100)] : null;
        if ($sans) $trop = null; else $n = min($n, $max);
        return [['melange' => $d['melange'], 'residu' => $n * $r['residu'], 'sable' => max(0, $s['sable'] - $n * $r['sable'])],
                ['conso' => ['sable' => $n * $r['sable']], 'eau' => $n * $r['eau']], $trop];
    }
    $chimie = intdiv($s['stravi'], $r['stravi']); $trop = null;                             // fabrications de fibres possibles
    $fibres = intdiv($chimie * (100 + $r['bonus_fibre']), 100);
    $n = $fab($d['plasta'], $r['bonus']); $max = min(intdiv($s['titane'], $r['titane']), intdiv($fibres, $r['fibre']));
    if ($n > $max && !$sans) { $trop = ['plasta', intdiv($max * (100 + $r['bonus']), 100)]; $n = $max; }
    $c = $fab($n * $r['fibre'] + $d['fibre'], $r['bonus_fibre']);
    if ($c > $chimie && !$sans) { $trop = $trop ?? ['fibre', $fibres - $n * $r['fibre']]; $c = $chimie; }
    return [['plasta' => $d['plasta'], 'fibre' => $d['fibre'], 'stravi' => max(0, $s['stravi'] - $c * $r['stravi']), 'titane' => max(0, $s['titane'] - $n * $r['titane'])],
            ['conso' => ['titane' => $n * $r['titane'], 'stravi' => $c * $r['stravi']], 'eau' => $n * $r['eau'] + $c * $r['eau_fibre']], $trop];
}

/** Matériaux, eau et corps d'un raffinage. */
function farm_cout(array $conv): array {
    $eau = $conv['eau'];
    $corps = function ($n) use ($eau) { return intdiv($eau + $n - 1, $n); };
    return ['materiaux' => array_filter($conv['conso']), 'eau' => $eau, 'corps' => $corps(FARM_CORPS_ELABOREE), 'corps_simple' => $corps(FARM_CORPS_SIMPLE)];
}

/** Piles, volume et voyages : orni d'assaut avec soute, moissonneuse, orni de transport avec conteneur. */
function farm_transport(array $part, string $cuve = 'normale'): array {
    $cases = 0; $v = 0;
    foreach ($part as $k => $q) {
        if ($q <= 0) continue;
        [, $pile, $vol] = FARM_RES[$k];
        $p = intdiv($q, $pile); $r = $q % $pile;
        $cases += $p + ($r ? 1 : 0); $v += $q * $vol;
    }
    $v = intdiv($v + 99, 100);
    $voyages = function (array $soute) use ($v, $cases) { [$vol, $emp] = $soute; return max(intdiv($v + $vol - 1, $vol), intdiv($cases + $emp - 1, $emp)); };
    $a = $voyages(PART_SOUTE['assaut']); $m = $voyages(FARM_CUVES[$cuve]); $c = $voyages(PART_SOUTE['conteneur']);
    $n = function ($x) { return $x . ' voyage' . ($x > 1 ? 's' : ''); };
    if (!$v)         $conseil = '';
    elseif ($a === 1) $conseil = 'un voyage en orni d\'assaut';
    else             $conseil = $n($a) . ' en orni d\'assaut, ' . $m . ' en moissonneuse ou ' . $c . ' en orni de transport';
    return ['cases' => $cases, 'volume' => $v, 'conseil' => $conseil];
}

/** Les choix possibles dans une filière : pas de fibres sans stravidium, pas de lingots sans titane. */
function farm_options(array $p, string $f): array {
    [$s, $d] = farm_stock($p, $f); $c = FARM_TYPES[$f]['choix'];
    if (count(FARM_TYPES[$p['type']]['filieres']) > 1) $c['don'][1] = $f === 'epice' ? 'Je donne mon épice' : 'Je donne mon minerai';
    if (!array_filter($s + $d)) return $c;      // rien de saisi encore : tout reste ouvert
    // Production saisie : tout a été raffiné, il n'y a plus rien à choisir, sauf donner sa part.
    if (array_filter($d)) return ['brut' => ['📦', 'Je prends ma part'], 'don' => $c['don']];
    if ($f === 'epice') { if (!$s['sable']) unset($c['raffine']); return $c; }
    if (!$s['stravi']) unset($c['fibre']);
    if (!$s['titane'] || !$s['stravi']) unset($c['raffine'], $c['tout']);
    // Les deux minerais : chaque choix dit ce qu'on reçoit de l'un ET de l'autre (un lingot demande les deux).
    else { $c['brut'][1] = 'Tout brut'; $c['fibre'][1] = 'Fibres et titane'; }
    return $c;
}

/** Le choix retenu : la correction du responsable, sinon la réponse au sondage, sinon brut. */
function farm_choix(array $p, string $f, string $id): string {
    $o = farm_options($p, $f);
    foreach ([$p['corr'][$id][$f] ?? '', $p['votes'][$id][$f] ?? ''] as $c) if (is_string($c) && isset($o[$c])) return $c;
    return 'brut';
}

/**
 * Répartit le stock d'une filière : $choix = [id => choix]. Rend la part de chaque choix, ce que coûte le
 * raffinage (conv) et le reste, pour l'organisation.
 */
function farm_repartir(string $f, array $s, array $choix, array $r): array {
    $n = count(array_filter($choix, function ($c) { return $c !== 'don'; }));
    $part = []; $reste = []; foreach ($s as $res => $q) { $part[$res] = $n ? intdiv($q, $n) : 0; $reste[$res] = $n ? $q % $n : 0; }
    $parts = ['brut' => array_filter($part), 'don' => []]; $conv = ['conso' => [], 'eau' => 0];
    foreach (FARM_TYPES[$f]['choix'] as $c => $def) {
        $k = count(array_keys($choix, $c, true));
        if (!isset($def[2]) || !$k) continue;
        // L'épice se raffine par gros lots : on met les parts en commun, sinon une petite part ne
        // donnerait rien. Stravidium et titane se raffinent presque à l'unité : chaque part à part, sans perte.
        $ens = $f === 'epice' ? $k : 1;
        $lot = []; foreach ($part as $res => $q) $lot[$res] = $q * $ens;
        $x = farm_convertir($def[2], $lot, $r);
        $fois = intdiv($k, $ens);
        foreach ($x['conso'] as $res => $q) $conv['conso'][$res] = ($conv['conso'][$res] ?? 0) + $q * $fois;
        $conv['eau'] += $x['eau'] * $fois;
        $m = $part;
        foreach ($x['reste'] as $res => $q) $m[$res] = 0;            // le brut : seulement ce qui n'a pas servi
        foreach ($x['reste'] + $x['obtenu'] as $res => $q) { $m[$res] = ($m[$res] ?? 0) + intdiv($q, $ens); $reste[$res] = ($reste[$res] ?? 0) + $q % $ens; }
        $parts[$c] = array_filter([$def[3] => $m[$def[3]]] + $m);      // le produit en tête
    }
    return ['n' => $n, 'parts' => $parts, 'conv' => $conv, 'reste' => array_filter($reste)];
}

/** Une filière : les groupes à part identique, les options, le coût, le reste. */
function farm_calcul_filiere(array $p, string $f): array {
    $r = farm_recette($p, $f); [$s, $deja] = farm_stock($p, $f); $trop = null; $fait = null;
    if (array_filter($deja)) [$tout, $fait, $trop] = farm_produire($f, $s, $deja, $r); else $tout = $s;
    $poss = farm_options($p, $f);
    $choix = []; $groupes = [];
    foreach ($p['gens'] ?? [] as $g) { $choix[$g['id']] = $c = farm_choix($p, $f, $g['id']); $groupes[$c][] = $g['nom']; }
    $x = farm_repartir($f, $tout, $choix, $r);
    $out = [];
    foreach (['tout', 'raffine', 'fibre', 'brut', 'don'] as $c) if (isset($groupes[$c]))
        $out[] = ['choix' => $c, 'noms' => $groupes[$c], 'part' => $x['parts'][$c], 'transport' => farm_transport($x['parts'][$c], farm_cuve($p))];

    // Ce que donnerait chaque choix si tous (sauf les donneurs) le faisaient : une part, et son coût.
    $options = [];
    if ($x['n'] && array_filter($tout)) foreach ($poss as $c => $def) {
        if ($c === 'don') continue;
        $y = farm_repartir($f, $tout, array_map(function ($a) use ($c) { return $a === 'don' ? 'don' : $c; }, $choix), $r);
        $une = $y['conv']; $une['eau'] = intdiv($une['eau'] + $y['n'] - 1, $y['n']);
        $options[] = ['choix' => $c, 'part' => $y['parts'][$c], 'transport' => farm_transport($y['parts'][$c], farm_cuve($p)), 'une' => farm_cout($une)];
    }

    // Ce qui bloque la transformation de toute la récolte en lingots.
    $manque = null;
    if ($f === 'plasta' && isset($poss['raffine'])) {
        $nt = intdiv($s['titane'], $r['titane']);
        $b = 100 + $r['bonus_fibre']; $nf = intdiv(intdiv(intdiv($s['stravi'], $r['stravi']) * $b, 100), $r['fibre']);
        if ($nt > $nf) $manque = ['stravi', intdiv($nt * $r['fibre'] * 100 + $b - 1, $b) * $r['stravi'] - $s['stravi'], 'titane'];
        elseif ($nf > $nt) $manque = ['titane', $nf * $r['titane'] - $s['titane'], 'stravidium'];
    }
    return ['cle' => $f, 'nom' => FARM_TYPES[$f]['court'], 'icone' => FARM_TYPES[$f]['icone'], 'parts' => $x['n'], 'recolte' => array_filter($s), 'detail' => farm_detail($p, $f), 'produit' => $fait ? array_filter($tout) : [], 'trop' => $trop,
            'retenu' => $choix, 'groupes' => $out, 'options' => $options, 'possibles' => array_map(function ($d) { return [$d[0], $d[1]]; }, $poss),
            'par_choix' => $x['parts'], 'conv' => $fait ?? $x['conv'], 'manque' => $manque, 'reste' => $x['reste']];
}

/** Tout le partage : chaque filière, et une ligne par personne, toutes filières réunies. */
function farm_calcul(array $p): array {
    $fil = []; $conv = ['conso' => [], 'eau' => 0]; $reste = []; $saisi = false;
    foreach (farm_filieres($p) as $f) {
        $x = farm_calcul_filiere($p, $f); $fil[] = $x;
        $conv = ['conso' => $conv['conso'] + $x['conv']['conso'], 'eau' => $conv['eau'] + $x['conv']['eau']];
        $reste += $x['reste']; $saisi = $saisi || $x['recolte'] || $x['produit'];
    }
    $lignes = [];
    foreach ($p['gens'] ?? [] as $g) {
        $id = $g['id']; $l = ['id' => $id, 'nom' => $g['nom'], 'choix' => [], 'vote' => [], 'part' => [], 'recupere' => !empty($p['recupere'][$id])];
        foreach ($fil as $x) {
            $c = $x['retenu'][$id]; $l['choix'][$x['cle']] = $c; $l['part'] += $x['par_choix'][$c];
            $l['vote'][$x['cle']] = (string)($p['votes'][$id][$x['cle']] ?? '');
        }
        $lignes[] = $l;
    }
    // parts : le plus petit nombre de parts. Zéro = une récolte que personne ne prend.
    return ['saisi' => $saisi, 'parts' => min(array_column($fil, 'parts')), 'lignes' => $lignes, 'cout' => farm_cout($conv), 'reste' => $reste,
            'filieres' => array_map(function ($x) { unset($x['retenu'], $x['par_choix'], $x['conv']); return $x; }, $fil)];
}

// ---------------------------------------------------------------- Textes

/** « Comment c'est calculé », pour tous : [titre, texte]. Écrit d'après les constantes, jamais recopié. */
function farm_note(): array {
    $nb = 'part_nb'; $R = FARM_RAFFINERIES; $min = function (string $t) { return strtolower($t); };
    $ep = []; foreach ($R['epice'] as [$n, $r]) $ep[] = $min($n) . ', ' . $nb($r['sable']) . ' sable pour ' . $nb($r['melange']) . ' mélange';
    $ch = []; foreach (FARM_CHIMIE as [$n, $r]) $ch[] = $min($n) . ', ' . $r['stravi'] . ' stravidium pour 1 fibre';
    $pl = []; foreach ($R['plasta'] as [$n, $r]) $pl[] = $min($n) . ', ' . $r['fibre'] . ' fibre et ' . $r['titane'] . ' titane pour 1 lingot';
    return [
        ['Les parts', 'Tous les présents ont la même part, quel que soit le temps passé. Une part donnée est répartie entre les autres.'],
        ['L\'épice', 'Selon la raffinerie : ' . implode(' ; ', $ep) . '. Les parts de ceux qui veulent du mélange sont raffinées ensemble, pour perdre moins de sable.'],
        ['Le stravidium et le titane', 'Raffinerie chimique : ' . implode(' ; ', $ch) . '. Raffinerie de minerai : ' . implode(' ; ', $pl) . '. « Tout raffiné » fait le plus de lingots possible et passe le stravidium restant en fibres ; « Lingots de plastanium » laisse ce restant brut.'],
        ['Les bonus', 'Décret : 25 % de moins sur chaque ingrédient, arrondi au-dessus. Artisan spécialisé : 30 % de plus. Le jeu parle d\'une chance d\'obtenir plus, ce chiffre est donc une moyenne.'],
        ['Ce qui reste', 'On ne compte que des fabrications entières. Ce qui n\'a pas servi revient brut dans la part. Les quelques unités impossibles à partager vont à l\'organisation, et le message le dit.'],
        ['Les contenants', 'Sable dans une moissonneuse pleine : ' . $nb(farm_plein('moisso', 'sable')) . ', ou ' . $nb(farm_plein('moisso', 'sable', 'grande')) . ' avec la grande cuve. Dans un conteneur plein : ' . $nb(farm_plein('conteneur', 'sable')) . '.'],
        ['L\'eau', 'Un cadavre donne ' . intdiv(FARM_CORPS_ELABOREE, 1000) . ' L en distille de mort élaboré, ' . intdiv(FARM_CORPS_SIMPLE, 1000) . ' L en distille simple.'],
        ['D\'où viennent les chiffres', 'Des fichiers du jeu, version du 1er décembre 2026. Une mise à jour du jeu peut les changer.'],
    ];
}

function farm_quantites(array $part, string $gras = '**'): string {
    $l = []; foreach ($part as $k => $q) if ($q > 0) $l[] = $gras . part_nb($q) . $gras . ' ' . FARM_RES[$k][0];
    return implode(' + ', $l);
}

/** Eau en litres : le jeu compte en millilitres, trop de zéros pour se représenter la chose. */
function farm_eau(int $ml): string {
    return $ml >= 100000 ? part_nb(intdiv($ml + 999, 1000)) . ' L' : str_replace('.', ',', (string)(ceil($ml / 100) / 10)) . ' L';
}

function farm_corps(int $n): string { return part_nb($n) . ' cadavre' . ($n > 1 ? 's' : ''); }

/** L'eau du raffinage, en une ligne. Vide s'il n'y a rien à raffiner. */
function farm_texte_cout(array $c): string {
    if (!$c['eau']) return '';
    return '-# 💧 Eau pour le raffinage : ' . farm_eau($c['eau']) . ', soit ' . farm_corps($c['corps']) . ' en distille de mort élaboré, ou ' . part_nb($c['corps_simple']) . ' en distille simple.';
}

/** Tronque une liste de noms à un budget, sans jamais couper un nom. */
function farm_noms(array $noms, int $max): string {
    $q = ''; $i = 0;
    foreach ($noms as $nom) {
        $a = ($i ? ', ' : '') . part_md($nom);
        if (part_long($q . $a) > $max) break;
        $q .= $a; $i++;
    }
    $r = count($noms) - $i;
    return $q . ($r ? ($i ? " et $r autre" . ($r > 1 ? 's' : '') : "$r joueur" . ($r > 1 ? 's' : '')) : '');
}

/** Ce qu'on partage dans une filière, en une phrase. */
function farm_texte_recolte(array $x): string {
    $l = []; if ($x['recolte']) $l[] = 'Récolte : ' . farm_quantites($x['recolte']) . (!empty($x['detail']) ? ' (' . $x['detail'] . ')' : '');
    if ($x['produit']) $l[] = 'Production à partager : ' . farm_quantites($x['produit']);
    return implode("\n", $l);
}

/** Le message publié : mêmes informations que celui des soirées épice, plus le coût. */
function farm_annonce(array $p, array $r): string {
    $T = FARM_TYPES[$p['type']]; $deux = count($r['filieres']) > 1;
    $t = $T['icone'] . ' **Partage du farm — ' . part_md($p['titre']) . "**\n" . implode('/', array_reverse(explode('-', $p['date']))) . ' · ' . $T['nom'];
    $blocs = []; $port = [];
    foreach ($r['filieres'] as $x) {
        $tete = ($deux ? $x['icone'] . ' __**' . $x['nom'] . "**__\n" : '') . farm_texte_recolte($x) . ($x['parts'] > 1 ? ', à parts égales entre **' . $x['parts'] . '** joueurs.' : '.') . "\n\n";
        foreach ($x['groupes'] as $g) {
            $def = $x['possibles'][$g['choix']];
            if ($g['choix'] === 'don') $blocs[] = [$tete . '🎁 Part donnée aux autres, merci !', $g['noms']];
            else {
                $blocs[] = [$tete . $def[0] . ' ' . farm_quantites($g['part']) . ' chacun', $g['noms']];
                if ($g['transport']['conseil'] !== '') $port[] = '- ' . ($g['choix'] === 'brut' && $x['produit'] ? ($deux ? $x['nom'] : 'Une part') : $def[1]) . ' : ' . part_nb($g['transport']['volume']) . ' de volume, ' . $g['transport']['conseil'];
            }
            $tete = '';
        }
    }
    $cout = farm_texte_cout($r['cout']); $resp = farm_responsables($p);
    $reste = $r['reste'] ? ($cout !== '' ? "\n" : "\n\n") . "-# Reste de l'arrondi, pour l'organisation : " . farm_quantites($r['reste'], '') . '.' : '';
    $port = $port ? "\n\n🚁 **Pour transporter une part**\n" . implode("\n", $port) : '';
    $prec = part_precisions($p['precisions'] ?? '');
    $recup = farm_texte_recup($p, $r, 250);
    // Discord refuse EN ENTIER un message de plus de 2 000 caractères. Les noms s'abrègent
    // d'abord ; puis le transport saute, et les précisions seulement si le reste remplit déjà le message.
    $base = part_long($t . $port . $cout . $reste . $recup . part_md($resp)) + 90; foreach ($blocs as $b) $base += part_long($b[0]) + 45;
    if ($base + part_long($prec) > 1950) { $base -= part_long($port); $port = ''; }
    if ($base + part_long($prec) > 1950) { $base -= part_long($recup); $recup = farm_texte_recup($p, $r, 0); $base += part_long($recup); }
    while ($prec !== '' && $base + part_long($prec) > 1950) $prec = rtrim(preg_replace('/.{1,10}$/us', '', $prec));
    $pied = $port . ($prec !== '' ? "\n\n📍 **Pour récupérer ta part**\n" . $prec : '') . $recup
        . ($cout !== '' ? "\n\n" . $cout : '') . $reste . ($reste . $cout !== '' ? "\n" : "\n\n") . "-# Partage préparé par " . part_md($resp) . '.';
    $fixe = part_long($t . $pied); foreach ($blocs as $b) $fixe += part_long($b[0]) + 30;
    $max = intdiv(max(0, 1950 - $fixe), max(1, count($blocs)));
    foreach ($blocs as [$titre, $noms]) $t .= "\n\n" . $titre . "\n" . farm_noms($noms, $max);
    return $t . $pied;
}

/** Qui a une part à récupérer, et qui l'a prise : [noms servis, nombre de parts]. Un donneur n'attend rien. */
function farm_recup(array $p, array $r): array {
    $l = array_filter($r['lignes'], function ($x) { return array_filter($x['part']); });
    return [array_column(array_filter($l, function ($x) use ($p) { return !empty($p['recupere'][$x['id']]); }), 'nom'), count($l)];
}

/** La ligne du message : le nombre et les noms de ceux qui se sont servis. $max = 0 : le nombre seul. */
function farm_texte_recup(array $p, array $r, int $max): string {
    [$noms, $n] = farm_recup($p, $r);
    if (!$noms) return '';
    if (count($noms) === $n) return "\n\n✅ **Toutes les parts sont récupérées**";
    return "\n\n✅ **Parts récupérées : " . count($noms) . " sur $n**" . ($max ? "\n" . farm_noms($noms, $max) : '');
}

/** Le message complet : texte et bouton, tant qu'il reste une part à prendre. */
function farm_message(array $p, array $r): array {
    [$noms, $n] = farm_recup($p, $r);
    $b = ['type' => 2, 'style' => 3, 'label' => 'J\'ai récupéré ma part', 'emoji' => ['name' => '📦'], 'custom_id' => 'farm:recup:' . $p['id']];
    return ['content' => farm_annonce($p, $r), 'components' => count($noms) < $n ? [['type' => 1, 'components' => [$b]]] : [], 'allowed_mentions' => ['parse' => []]];
}

/**
 * Le message tel que publié, avec les parts récupérées depuis : une correction pas encore republiée
 * n'y passe pas. Null si le partage a été publié avant qu'on fige les chiffres.
 */
function farm_message_publie(array $p): ?array {
    return isset($p['fige']['calcul']) ? farm_message($p['fige'] + $p, $p['fige']['calcul']) : null;
}

/** Le sondage : ce que donnerait chaque choix, et qui a répondu quoi. Une rangée de boutons par filière. */
function farm_sondage(array $p, bool $lien): array {
    $T = FARM_TYPES[$p['type']]; $r = farm_calcul($p); $deux = count($r['filieres']) > 1;
    $l = []; $rangs = []; $eau = [];
    foreach ($r['filieres'] as $x) {
        $si = array_column($x['options'], null, 'choix'); $b = []; $f = $x['cle'];
        $q = farm_texte_recolte($x); if ($deux) $q = $x['icone'] . ' __**' . $x['nom'] . '**__' . ($q !== '' ? "\n" . $q : '');
        if ($q !== '') $l[] = $q;
        foreach ($x['possibles'] as $c => [$e, $lib]) {
            $noms = []; foreach ($r['lignes'] as $j) if ($j['vote'][$f] !== '' && $j['choix'][$f] === $c) $noms[] = $j['nom'];
            natcasesort($noms);
            $o = $si[$c] ?? null; $t = "$e **$lib**" . ($o ? "\nTa part : " . farm_quantites($o['part']) : '');
            if ($o && $o['une']['eau']) $eau[] = strtolower($lib) . ' ' . farm_eau($o['une']['eau']) . ' (' . farm_corps($o['une']['corps']) . ')';
            $l[] = $t . ($noms ? "\n✅ " . count($noms) . ' : ' . farm_noms($noms, 380) : '');
            $b[] = ['type' => 2, 'style' => 2, 'label' => $lib, 'emoji' => ['name' => $e], 'custom_id' => "farm:$f.$c:" . $p['id']];
        }
        $rangs[] = $b;
    }
    // Cinq boutons au plus par rangée : au-delà, Discord refuse tout le message.
    if ($lien) $rangs[count($rangs) - (count(end($rangs)) < 5 ? 1 : 0)][] = ['type' => 2, 'style' => 1, 'label' => 'Voir le partage', 'emoji' => ['name' => '🧭'], 'custom_id' => 'farm:voir:' . $p['id']];
    return ['embeds' => [[
        'title' => $T['icone'] . ' Comment veux-tu ta part ?',
        'description' => '**' . part_md($p['titre']) . "**\n\n" . implode("\n\n", $l)
            . ($eau ? "\n\n-# 💧 Eau pour raffiner une part, en distille de mort élaboré : " . implode(', ', $eau) . '.' : '')
            . ($eau ? "\n" : "\n\n") . '-# Réservé aux participants.' . ($deux ? ' Une réponse par rangée de boutons.' : '') . ' Sans réponse : ' . (array_filter(array_column($r['filieres'], 'produit')) ? 'tu prends ta part' : 'brut') . ". Une part donnée est répartie entre les autres.",
        'color' => 0xD4A23B,
    ]], 'components' => array_map(function ($b) { return ['type' => 1, 'components' => $b]; }, $rangs), 'allowed_mentions' => ['parse' => []]];
}
