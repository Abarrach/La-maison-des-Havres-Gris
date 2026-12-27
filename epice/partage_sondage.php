<?php
// ============================================================
//  Sondage du partage de l'épice : « sable, mélange, ou je donne ma part ? »
//  (inclus par situation_sortie.php qui le poste, discord_sortie.php qui reçoit les
//  clics, data-api.php qui calcule ; fonctions seules, rien ne s'exécute ici)
//
//  Des BOUTONS et non un sondage Discord : un sondage natif dure au moins 1 h et ne se
//  modifie pas, et il faudrait relire ses votants un par un.
//
//  Les réponses vivent à part, dans epice/data/partage_choix.json, et non dans
//  debriefs.json : douze personnes cliquent dans la même minute, et mutate_sortie() lit
//  puis réécrit tout le fichier sans tenir le verrou entre les deux (des votes se
//  perdraient). Ici, le verrou couvre la lecture ET l'écriture.
//
//  Le CALCUL n'est pas ici : parts_presence() dans data-api.php, seul endroit.
// ============================================================

const PART_CHOIX = ['sable' => ['🏜️', 'Sable épicé'], 'melange' => ['🟠', 'Mélange'], 'don' => ['🎁', 'Je donne ma part']];

function part_fichier(): string { return __DIR__ . '/data/partage_choix.json'; }

/** Réponses d'une sortie : id Discord → 'sable' | 'melange' | 'don'. */
function part_choix(string $sid): array {
    $fp = @fopen(part_fichier(), 'r'); if (!$fp) return [];
    flock($fp, LOCK_SH); $d = json_decode((string)stream_get_contents($fp), true); fclose($fp);
    return is_array($d[$sid] ?? null) ? $d[$sid] : [];
}

/** Note une réponse. Renvoie toutes celles de la sortie, ou null si l'écriture échoue. */
function part_voter(string $sid, string $uid, string $choix, string $nom = ''): ?array {
    if ($uid === '' || !array_key_exists($choix, PART_CHOIX)) return null;
    $fp = @fopen(part_fichier(), 'c+'); if (!$fp) return null;
    @chmod(part_fichier(), 0664);
    $ok = false;
    for ($i = 0; $i < 40 && !($ok = flock($fp, LOCK_EX | LOCK_NB)); $i++) usleep(50000);
    if (!$ok) { fclose($fp); return null; }
    $txt = (string)stream_get_contents($fp); $d = json_decode($txt, true);
    if (!is_array($d)) { if (trim($txt) !== '') { fclose($fp); return null; } $d = []; }   // abîmé : ne pas effacer les autres
    $d[$sid][$uid] = $choix;
    if ($nom !== '') $d['_noms'][$uid] = $nom;   // un votant peut n'être ni inscrit ni vu en vocal
    rewind($fp); ftruncate($fp, 0);
    $ok = fwrite($fp, json_encode($d, JSON_PRETTY_PRINT)) !== false && fflush($fp);
    flock($fp, LOCK_UN); fclose($fp);
    return $ok ? $d[$sid] : null;
}

// ---- Transport : chiffres du jeu (CDT_BaseItems et DT_*_Modules, relevés le 2026-12-24) ----
// Volumes en centièmes, pour rester en entiers. Soutes : Mk 4 pour l'éclaireur, Mk 5 ou 6 pour
// l'orni d'assaut (même capacité). Un orni de transport ne porte rien lui-même : il lui faut
// un conteneur.
const PART_PILE   = ['sable' => 2500, 'melange' => 500];
const PART_VOLUME = ['sable' => 15, 'melange' => 20];                     // 0,15 et 0,2 l'unité
const PART_SOUTE  = ['eclaireur' => [500, 10], 'assaut' => [2000, 20], 'conteneur' => [15000, 150]];   // [volume, emplacements]

function part_nb($n): string { return number_format($n, 0, ',', ' '); }

/** Parts égales sur une soirée ; à la présence sur un rally (6 h et plus, comme RALLY_SEUIL_H). */
function part_egal(array $s): bool {
    $d = trim((string)($s['duree'] ?? ''));
    return !preg_match('/^\d+(?:[.,]\d+)?/', $d, $m) || (float)str_replace(',', '.', $m[0]) < 6;
}

/**
 * À partir de quelle fraction un lot de mélange entamé compte pour un lot entier. Réglage
 * `partage_seuil_melange` de discord_sortie_config.php, 0.4 s'il est absent ou illisible.
 */
function part_seuil(): float {
    $f = __DIR__ . '/discord_sortie_config.php';
    $c = is_file($f) ? require $f : [];
    $v = str_replace(',', '.', trim((string)(is_array($c) ? $c['partage_seuil_melange'] ?? '' : '')));
    return is_numeric($v) && $v >= 0 && $v <= 1 ? (float)$v : 0.4;
}

/**
 * Une part de sable prise en mélange : [lots, sable rendu]. Un lot entamé compte entier à partir
 * du seuil, sinon il est abandonné. Seuil à 1 : lots entiers seulement, le surplus est rendu.
 * Une part trop petite pour un seul lot reste en sable.
 */
function part_lots(int $part, int $lot, float $seuil): array {
    $lots = intdiv($part, $lot); $r = $part % $lot;
    if ($seuil >= 1) return [$lots, $r];
    if ($r > 0 && $r >= $seuil * $lot) $lots++;
    return [$lots, $lots ? 0 : $part];
}

/** Piles, volume et véhicule conseillé pour emporter une part. */
function part_transport(int $sable, int $melange): array {
    $l = []; $cases = 0; $v = 0;
    foreach (['melange' => $melange, 'sable' => $sable] as $k => $q) {
        if ($q <= 0) continue;
        $p = intdiv($q, PART_PILE[$k]); $r = $q % PART_PILE[$k];
        $l[] = ($p ? $p . ' pile' . ($p > 1 ? 's' : '') . ' de ' . part_nb(PART_PILE[$k]) . ($r ? ' + ' : '') : '') . ($r ? part_nb($r) : '')
            . ' ' . ($k === 'sable' ? 'sable' : 'mélange');
        $cases += $p + ($r ? 1 : 0); $v += $q * PART_VOLUME[$k];
    }
    $v = intdiv($v + 99, 100);
    $voyages = function ($soute) use ($v, $cases) { [$vol, $emp] = PART_SOUTE[$soute]; return max(intdiv($v + $vol - 1, $vol), intdiv($cases + $emp - 1, $emp)); };
    $a = $voyages('assaut'); $c = $voyages('conteneur');
    if (!$v)                              $conseil = '';
    elseif ($voyages('eclaireur') === 1)  $conseil = 'un orni éclaireur avec soute suffit';
    elseif ($a === 1)                     $conseil = 'tient dans un orni d\'assaut avec soute';
    else $conseil = 'conteneur et orni de transport' . ($c > 1 ? " ($c voyages)" : '') . ", sinon $a voyages d'orni d'assaut avec soute";
    return ['piles' => implode(' · ', $l), 'cases' => $cases, 'volume' => $v, 'conseil' => $conseil];
}

/** Parts égales : un groupe par forme de part, avec de quoi la transporter. */
function part_groupes(array $lignes): array {
    $g = [];
    foreach ($lignes as $l) if ($l['choix'] !== 'don') $g[$l['melange']][] = $l;
    krsort($g); $out = [];
    foreach ($g as $m => $ls) {
        $q = $ls[0]['sable'];   // la même pour tout le groupe
        $out[] = ['melange' => $m, 'sable' => $q, 'noms' => array_column($ls, 'nom'),
            'petits' => $m ? 0 : count(array_filter($ls, function ($l) { return $l['choix'] === 'melange'; })),
            'transport' => part_transport($q, $m)];
    }
    return $out;
}

/** Longueur comme Discord la compte au pire : un emoji pèse 2. */
function part_long(string $t): int { return strlen(preg_replace('/[\x80-\xBF]/', '', $t)) + preg_match_all('/[\xF0-\xF7]/', $t); }

/** Précisions du distributeur : 400 caractères, fins de ligne propres. */
function part_precisions($t): string {
    $t = trim(str_replace("\r", '', is_string($t) ? $t : ''));
    return preg_match('/^.{0,400}/us', $t, $m) ? $m[0] : '';
}

// ---- Images jointes aux précisions : deux au plus, dans uploads/ (comme les commandes) ----
const PART_IMAGES = 2;

/** Écrit une image reçue en data-URL. Renvoie [chemin, ''] ou ['', raison]. */
function part_image_ecrire($b64): array {
    if (!is_string($b64) || !preg_match('#^data:image/\w+;base64,#', $b64, $m)) return ['', 'Ce fichier n\'est pas une image.'];
    $bin = base64_decode(substr($b64, strlen($m[0])), true);
    if ($bin === false || strlen($bin) > 5000000) return ['', 'Image illisible ou trop lourde (5 Mo au plus).'];
    // L'extension vient du CONTENU, jamais de ce que le navigateur annonce.
    $ext = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp'][(@getimagesizefromstring($bin) ?: [2 => 0])[2]] ?? '';
    if ($ext === '') return ['', 'Format refusé : JPG, PNG ou WebP.'];
    $dir = dirname(__DIR__) . '/uploads';
    if (!is_dir($dir)) { @mkdir($dir, 0775); @chmod($dir, 02775); }
    $nom = 'partage_' . bin2hex(random_bytes(12)) . '.' . $ext;
    if (@file_put_contents("$dir/$nom", $bin) !== strlen($bin)) { @unlink("$dir/$nom"); return ['', 'Écriture impossible dans uploads/ (droits ?).']; }
    @chmod("$dir/$nom", 0664);
    return ["uploads/$nom", ''];
}

/** Images de la sortie, réduites aux chemins que part_image_ecrire() fabrique. */
function part_images(array $s): array {
    $l = array_filter((array)($s['presence']['images'] ?? []), function ($x) { return is_string($x) && preg_match('#^uploads/partage_[0-9a-f]{24}\.(jpg|png|webp)$#', $x); });
    return array_slice(array_values($l), 0, PART_IMAGES);
}

/** Embeds Discord. La même `url` partout : Discord range alors les images côte à côte. */
function part_embeds(array $s, string $base): array {
    return array_map(function ($x) use ($base) { return ['url' => $base, 'color' => 0xD4A23B, 'image' => ['url' => "$base/$x"]]; }, part_images($s));
}

/**
 * Publie le partage, ou corrige le message déjà publié ($post = ['salon','id']). Message supprimé
 * entre-temps (404) : on en publie un neuf. Tout autre refus est rendu tel quel, sans doublon.
 * $http(méthode, chemin, corps) → [code, réponse]. Renvoie [code, réponse, post, corrigé ?].
 */
function part_publier(callable $http, string $chan, $post, array $msg): array {
    if (is_array($post) && ctype_digit((string)($post['salon'] ?? '')) && ctype_digit((string)($post['id'] ?? ''))) {
        // `embeds` toujours présent : absent, Discord garderait les images retirées de la page.
        [$code, $resp] = $http('PATCH', "/channels/{$post['salon']}/messages/{$post['id']}", $msg + ['embeds' => []]);
        if ($code !== 404) return [$code, $resp, $post, true];
    }
    [$code, $resp] = $http('POST', "/channels/$chan/messages", $msg);
    $id = (string)(json_decode((string)$resp, true)['id'] ?? '');
    return [$code, $resp, $id !== '' ? ['salon' => $chan, 'id' => $id] : null, false];
}

/** Pseudo sans mise en forme Discord. */
function part_md(string $t): string { return preg_replace('/([\\\\*_~`|<>\[\]])/', '\\\\$1', $t); }

/** Annonce du partage à parts égales : ni points, ni détail du calcul. */
function part_annonce(array $s, array $r): string {
    $dons = []; foreach ($r['lignes'] as $l) if ($l['choix'] === 'don') $dons[] = $l['nom'];
    $g = $r['groupes']; $n = $r['total_points'];
    $tete = '🌾 **Partage de l’épice — ' . part_md(trim((string)($s['titre'] ?? 'Sortie'))) . "**\n"
        . trim(($s['date'] ?? '') . ' · ' . ($s['heure'] ?? ''), ' ·') . "\n\n"
        . 'Récolte : **' . part_nb($r['volume']) . '** sable épicé, à parts égales' . ($n > 1 ? " entre **$n** joueurs" : '') . '.';
    $blocs = [];
    foreach ($g as $x) {
        $q = $x['melange'] ? '**' . part_nb($x['melange']) . '** mélange' . ($x['sable'] ? ' + **' . part_nb($x['sable']) . '** sable' : '') : '**' . part_nb($x['sable']) . '** sable';
        $blocs[] = [($x['melange'] ? '🟠 ' : '🏜️ ') . $q . ' chacun',
            '📦 ' . $x['transport']['piles'] . ' = **' . part_nb($x['transport']['volume']) . '** de volume' . "\n🚁 " . ucfirst($x['transport']['conseil'])
            . ($x['petits'] ? "\n-# Part trop petite : pas assez pour un lot de mélange." : ''), $x['noms']];
    }
    if ($dons) $blocs[] = ['🎁 Part donnée aux autres, merci !', '', $dons];
    $prec = part_precisions($s['presence']['precisions'] ?? '');
    $pied = ($prec !== '' ? "\n\n📍 **Pour récupérer ta part**\n" . $prec : '')
        . "\n\n-# Soute d'orni d'assaut : 2 000 de volume (13 333 sable). Conteneur : 15 000 (100 000 sable).";
    // Seuls les noms s'abrègent : Discord refuse EN ENTIER un message de plus de 2 000 caractères.
    $fixe = part_long($tete . $pied); foreach ($blocs as $b) $fixe += part_long($b[0] . $b[1]) + 30;
    $max = intdiv(max(0, 1950 - $fixe), max(1, count($blocs)));
    foreach ($blocs as [$titre, $bas, $noms]) {
        $qui = ''; $i = 0;
        foreach ($noms as $nom) {
            $a = ($i ? ', ' : '') . part_md($nom);
            if (part_long($qui . $a) > $max) break;
            $qui .= $a; $i++;
        }
        if ($i < count($noms)) $qui .= ($i ? ' et ' : '') . (count($noms) - $i) . ($i ? ' autres' : ' joueurs');
        $tete .= "\n\n" . $titre . "\n" . $qui . ($bas !== '' ? "\n" . $bas : '');
    }
    return $tete . $pied;
}

/** La sortie, avec les réponses au sondage là où parts_presence() les lit. */
function part_joindre(array $s): array {
    $s['sondage'] = part_choix((string)($s['id'] ?? ''));
    $s['egal'] = part_egal($s);
    $s['seuil'] = part_seuil();
    return $s;
}

/** Pseudo de chaque votant possible : relevé de présence, inscriptions, puis nom donné au clic. */
function part_noms(array $s): array {
    $n = part_choix('_noms');
    foreach ($s['presence']['noms'] ?? [] as $id => $x) $n[$id] = $x;
    foreach ($s['signups'] ?? [] as $x) if (!empty($x['id']) && !empty($x['name'])) $n[$x['id']] = $x['name'];
    return $n;
}

/** Le message du sondage, avec qui a choisi quoi (demandé par l'utilisateur le 2026-12-24). */
function part_message(array $s, array $choix): array {
    $sid = (string)$s['id']; $titre = sn_cut($s['titre'] ?? 'Sortie épice', 200);
    $noms = part_noms($s); $n = []; $l = []; $b = [];
    foreach ($choix as $uid => $c) $n[$c][] = part_md((string)($noms[$uid] ?? 'Inconnu'));
    foreach (PART_CHOIX as $k => [$e, $lib]) {
        $qui = $n[$k] ?? []; natcasesort($qui);
        $l[] = "$e $lib : **" . count($qui) . '**' . ($qui ? "\n" . sn_cut(implode(', ', $qui), 1000) : '');
        $b[] = ['type' => 2, 'style' => 2, 'label' => $lib, 'emoji' => ['name' => $e], 'custom_id' => "part:$k:$sid"];
    }
    return ['embeds' => [[
        'title'       => '🌾 Comment veux-tu ta part d\'épice ?',
        'description' => "**$titre**\n\n" . implode("\n\n", $l)
            . "\n\nTu peux changer d'avis jusqu'à la publication du partage."
            . "\n-# Sans réponse : du sable épicé. Mélange : 260 par lot de 7 500 sable, le reste en sable. Une part donnée est répartie entre les autres.",
        'color'       => 0xD4A23B,
    ]], 'components' => [['type' => 1, 'components' => $b]], 'allowed_mentions' => ['parse' => []]];
}
