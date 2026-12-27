<?php
// ============================================================
//  Situation d'une soirée épice — ce qu'on montre, et l'image
//  (inclus par situation_sortie.php ; fonctions seules, rien ne s'exécute ici)
//
//  Reprend la vue « Sortie » de l'Activité (activite/fiche.js, dispositif() et
//  panneauConsignes()) : chefs, schéma, couleurs de groupe. Si le schéma change
//  là-bas, le changer ici aussi : le navigateur dessine en SVG, le serveur avec GD,
//  il n'y a pas de code commun possible.
//
//  Écarts voulus avec la page :
//   - textes plus gros : Discord affiche l'image réduite de moitié ;
//   - 2e escouade de défense sous la 1re, au même cardinal (« N1 », « N2 »), et non en
//     diagonale : avec de vrais noms, les diagonales se chevauchaient ;
//   - pictogrammes dessinés : GD ne sait pas écrire les emojis.
//
//  Polices : epice/fonts/inter-*.ttf (GD ne lit pas le woff2), tirées de
//  activite/fonts/inter-latin.woff2. Alphabet latin seulement : un nom que la police
//  ne sait pas écrire fait passer le message en TEXTE (situation_ecrivable()).
// ============================================================

const SIT_CARDINAUX = ['nord' => 'N', 'est' => 'E', 'sud' => 'S', 'ouest' => 'O'];
const SIT_CHEFS     = ['cs' => 'Chef de sortie', 'cdr' => 'Chef défense', 'cp' => 'Chef patrouille', 'cb' => 'Chef de base'];
const SIT_COULEURS  = ['jaune' => ['Jaune', '#f2c230'], 'orange' => ['Orange', '#f08a24'], 'rouge' => ['Rouge', '#e0483a'],
    'rose' => ['Rose', '#e86aa6'], 'violet' => ['Violet', '#9a6ee0'], 'bleu' => ['Bleu', '#3d8fe0'], 'cyan' => ['Cyan', '#38c6d9'],
    'vert' => ['Vert', '#4cb85c'], 'blanc' => ['Blanc', '#eef2f6']];
const SIT_TEINTES   = ['recolte' => '#e8b44a', 'defense' => '#5aa9e6', 'patrouille' => '#e0604a', 'reperage' => '#b9a6e0', 'base' => '#f0a24a'];

// ---------------------------------------------------------------- Données

function sit_txt($v): string { return is_scalar($v) ? trim(preg_replace('/\s+/u', ' ', (string)$v) ?? '') : ''; }
function sit_nom($v): string { return sit_txt(is_array($v) ? ($v['nom'] ?? '') : $v); }
function sit_couleur($v): array {
    $p = is_array($v) ? (string)($v['premiere'] ?? '') : (is_string($v) ? $v : '');
    $s = is_array($v) ? (string)($v['seconde'] ?? '') : '';
    if (!array_key_exists($p, SIT_COULEURS)) return ['', '', ''];
    return [$p, array_key_exists($s, SIT_COULEURS) ? $s : '', is_array($v) ? sit_txt($v['note'] ?? '') : ''];
}

/**
 * Une compo (n'importe quelle époque du site) ramenée à ce que l'image montre, ou null si
 * elle est vide. Un chef seul ne fait pas une compo : il en faut au moins un à un poste.
 */
function situation_compo($c): ?array {
    if (!is_array($c)) return null;
    $co = is_array($c['couleurs'] ?? null) ? $c['couleurs'] : [];
    $liste = function ($v) { return is_array($v) ? array_values($v) : []; };
    $v = ['chefs' => [], 'recolte' => [], 'defense' => [], 'patrouille' => [], 'reperage' => [], 'base' => null, 'couleurs' => []];

    foreach (SIT_CHEFS as $k => $_) { $n = sit_nom($c['commandement'][$k] ?? ''); if ($n !== '') $v['chefs'][$k] = $n; }
    foreach ($liste($c['recolte'] ?? []) as $i => $r) {
        $noms = array_values(array_filter([sit_nom($r['transporteur'] ?? ''), sit_nom($r['moissonneur'] ?? '')], 'strlen'));
        $v['recolte'][] = ['noms' => $noms, 'couleur' => sit_couleur($co['recolte'][$i] ?? '')];
    }
    // Anciennes compos : une seule escouade, rangée sans tableau.
    $def = $c['defense'] ?? [];
    if (is_array($def) && array_intersect_key($def, SIT_CARDINAUX)) $def = [$def];
    foreach ($liste($def) as $i => $sq) {
        $e = [];
        foreach (SIT_CARDINAUX as $k => $_) {
            $x = $sq[$k] ?? '';
            $e[$k] = ['nom' => sit_nom($x), 'assaut' => is_array($x) && !empty($x['assaut']), 'cac' => is_array($x) && !empty($x['cac'])];
        }
        $v['defense'][] = ['postes' => $e, 'couleur' => sit_couleur($co['defense'][$i] ?? '')];
    }
    foreach ($liste($c['distance']['pilotes'] ?? []) as $p) { $n = sit_nom($p); if ($n !== '') $v['patrouille'][] = ['nom' => $n, 'cac' => is_array($p) && !empty($p['cac'])]; }
    foreach ($liste($c['recon']['scouts'] ?? []) as $p) { $n = sit_nom($p); if ($n !== '') $v['reperage'][] = $n; }
    if (!empty($c['base_avancee']['active']))
        $v['base'] = array_values(array_filter([sit_nom($c['base_avancee']['constructeur'] ?? ''), sit_nom($c['base_avancee']['buggy'] ?? '')], 'strlen'));
    $v['couleurs'] = ['patrouille' => sit_couleur($co['patrouille'] ?? ''), 'base' => sit_couleur($co['base'] ?? '')];

    // Groupes ou escouades ajoutés mais laissés vides en fin de liste : rien à dessiner.
    while ($v['recolte'] && !end($v['recolte'])['noms']) array_pop($v['recolte']);
    while (count($v['defense']) > 1 && !implode('', array_column(end($v['defense'])['postes'], 'nom'))) array_pop($v['defense']);

    $postes = $v['patrouille'] || $v['reperage'] || $v['base'] || $v['recolte'];
    foreach ($v['defense'] as $d) if (implode('', array_column($d['postes'], 'nom')) !== '') $postes = true;
    return $postes ? $v : null;
}

/** Équipages dans l'ordre de la page : [libellé, couleur, noms]. */
function situation_equipages(array $v): array {
    $l = []; $nr = count($v['recolte']); $nd = count($v['defense']);
    foreach ($v['recolte'] as $i => $r) $l[] = ['Récolte' . ($nr > 1 ? ' ' . ($i + 1) : ''), $r['couleur'], $r['noms']];
    foreach ($v['defense'] as $i => $d) {
        $noms = [];
        foreach (SIT_CARDINAUX as $k => $L) if ($d['postes'][$k]['nom'] !== '')
            $noms[] = $L . ' ' . $d['postes'][$k]['nom'] . ($d['postes'][$k]['assaut'] ? ' 🛡️' : '') . ($d['postes'][$k]['cac'] ? ' ⚔️' : '');
        $l[] = ['Défense rapprochée' . ($nd > 1 ? ' ' . ($i + 1) : ''), $d['couleur'], $noms];
    }
    $l[] = ['Patrouille', $v['couleurs']['patrouille'], array_map(function ($p) { return $p['nom'] . ($p['cac'] ? ' ⚔️' : ''); }, $v['patrouille'])];
    $l[] = ['Repérage', ['', '', ''], $v['reperage']];
    if ($v['base'] !== null) $l[] = ['Base avancée', $v['couleurs']['base'], $v['base']];
    return $l;
}

/** La même chose en texte Discord : repli quand l'image n'est pas possible. */
function situation_texte(array $v): string {
    static $rond = ['jaune' => '🟡', 'orange' => '🟠', 'rouge' => '🔴', 'rose' => '🩷', 'violet' => '🟣',
                    'bleu' => '🔵', 'cyan' => '🩵', 'vert' => '🟢', 'blanc' => '⚪'];
    $net = function ($s) { return preg_replace('/([*_~`|>\\\\])/', '\\\\$1', $s); };
    $l = [];
    foreach ($v['chefs'] as $k => $n) $l[] = '⭐ ' . SIT_CHEFS[$k] . ' : **' . $net($n) . '**';
    if ($l) $l[] = '';
    foreach (situation_equipages($v) as [$lib, $c, $noms]) {
        if (!$noms) continue;
        $l[] = ($rond[$c[0]] ?? '') . ($rond[$c[1]] ?? '') . ($c[0] !== '' ? ' ' : '') . '**' . $lib . '** : ' . $net(implode(', ', $noms))
             . ($c[2] !== '' ? ' · *' . $net($c[2]) . '*' : '');
    }
    return implode("\n", $l);
}

// ---------------------------------------------------------------- Texte écrivable par la police

/**
 * Le texte tel que la police peut l'écrire : lettres « fantaisie » des pseudos ramenées à
 * l'alphabet, emojis retirés. '' si rien n'en reste, ou si des LETTRES manqueraient
 * (cyrillique…) : mieux vaut un message en texte qu'un pseudo amputé.
 */
function situation_ecrivable(string $s): string {
    $s = strtr($s, ['Ł' => 'L', 'ł' => 'l', 'Š' => 'S', 'š' => 's', 'Ž' => 'Z', 'ž' => 'z', 'Č' => 'C', 'č' => 'c', 'ć' => 'c', 'ę' => 'e', 'ą' => 'a',
        'ń' => 'n', 'ś' => 's', 'ż' => 'z', 'ź' => 'z', 'ě' => 'e', 'ř' => 'r', 'ů' => 'u', 'ő' => 'o', 'ű' => 'u', 'ğ' => 'g', 'ş' => 's', 'ș' => 's',
        'ț' => 't', 'ă' => 'a', 'ā' => 'a', 'ē' => 'e', 'ī' => 'i', 'ō' => 'o', 'ū' => 'u', '≈' => '~', '→' => '-']);
    // 𝕷𝖔𝖗𝖊, 𝓛𝓸𝓻𝓮… : alphabets mathématiques, 52 lettres à la suite chacun.
    $s = preg_replace_callback('/[\x{1D400}-\x{1D6A3}]/u', function ($m) {
        $u = unpack('N', iconv('UTF-8', 'UCS-4BE', $m[0]))[1];
        $i = ($u - 0x1D400) % 52;
        return chr($i < 26 ? 65 + $i : 71 + $i);
    }, $s) ?? '';
    $permis = '\x20-\x7E\x{A0}-\x{FF}\x{131}\x{152}\x{153}\x{2013}\x{2014}\x{2018}-\x{201A}\x{201C}-\x{201E}\x{2022}\x{2026}';
    if (preg_match('/(?![' . $permis . '])\p{L}/u', $s)) return '';
    return trim(preg_replace('/\s+/u', ' ', preg_replace('/[^' . $permis . ']/u', '', $s) ?? '') ?? '');
}

/** Peut-on dessiner cette situation ? Sinon, la raison. */
function situation_obstacle(array $v): string {
    if (!function_exists('imagettftext') || !function_exists('imagepng')) return 'GD absent, ou sans FreeType';
    foreach ([400, 600] as $g) if (!is_readable(__DIR__ . "/fonts/inter-$g.ttf")) return "police epice/fonts/inter-$g.ttf absente";
    $noms = array_values($v['chefs']);
    foreach ($v['recolte'] as $r) $noms = array_merge($noms, $r['noms']);
    foreach ($v['defense'] as $d) $noms = array_merge($noms, array_column($d['postes'], 'nom'));
    $noms = array_merge($noms, array_column($v['patrouille'], 'nom'), $v['reperage'], $v['base'] ?? []);
    foreach ($noms as $n) if ($n !== '' && situation_ecrivable($n) === '') return 'pseudo que la police ne sait pas écrire : ' . $n;
    return '';
}

// ---------------------------------------------------------------- Dessin

/** Petit crayon GD : coordonnées en unités de dessin, tout est tracé en grand puis réduit (bords lisses). */
class SitToile {
    const E = 3;          // agrandissement du tracé
    public $im; public $l; public $h;
    function __construct(int $l, int $h) {
        $this->l = $l; $this->h = $h;
        $this->im = imagecreatetruecolor($l * self::E, $h * self::E);
        imagealphablending($this->im, true);
    }
    function c(string $hex, float $op = 1): int {
        [$r, $v, $b] = sscanf($hex, '#%02x%02x%02x');
        return imagecolorallocatealpha($this->im, $r, $v, $b, (int)round(127 * (1 - $op)));
    }
    function disque(float $x, float $y, float $r, int $c) { imagefilledellipse($this->im, (int)round($x * self::E), (int)round($y * self::E), (int)round(2 * $r * self::E), (int)round(2 * $r * self::E), $c); }
    function poly(array $pts, int $c) {
        $p = [];
        foreach ($pts as [$x, $y]) { $p[] = (int)round($x * self::E); $p[] = (int)round($y * self::E); }
        imagefilledpolygon($this->im, $p, $c);
    }
    /** Portion d'anneau, angles en degrés (0 = est, sens des aiguilles). */
    function arc(float $x, float $y, float $r, float $ep, float $a0, float $a1, int $c) {
        $n = max(2, (int)ceil(($a1 - $a0) / 2)); $ext = []; $int = [];
        for ($i = 0; $i <= $n; $i++) {
            $a = deg2rad($a0 + ($a1 - $a0) * $i / $n);
            $ext[] = [$x + ($r + $ep / 2) * cos($a), $y + ($r + $ep / 2) * sin($a)];
            $int[] = [$x + ($r - $ep / 2) * cos($a), $y + ($r - $ep / 2) * sin($a)];
        }
        $this->poly(array_merge($ext, array_reverse($int)), $c);
    }
    function anneau(float $x, float $y, float $r, float $ep, int $c, float $trait = 0, float $vide = 0) {
        if (!$trait) { for ($a = 0; $a < 360; $a += 30) $this->arc($x, $y, $r, $ep, $a, $a + 30, $c); return; }
        $n = (int)round(2 * M_PI * $r / ($trait + $vide)); $pas = 360 / $n;
        for ($i = 0; $i < $n; $i++) $this->arc($x, $y, $r, $ep, $i * $pas, $i * $pas + $pas * $trait / ($trait + $vide), $c);
    }
    function ligne(float $x1, float $y1, float $x2, float $y2, float $ep, int $c) {
        $d = hypot($x2 - $x1, $y2 - $y1) ?: 1; $nx = -($y2 - $y1) / $d * $ep / 2; $ny = ($x2 - $x1) / $d * $ep / 2;
        $this->poly([[$x1 + $nx, $y1 + $ny], [$x2 + $nx, $y2 + $ny], [$x2 - $nx, $y2 - $ny], [$x1 - $nx, $y1 - $ny]], $c);
    }
    function cadre(float $x, float $y, float $l, float $h, float $r, string $fond, string $bord) {
        foreach ([[0, $bord], [1.2, $fond]] as [$m, $hex]) {
            $c = $this->c($hex); $x0 = $x + $m; $y0 = $y + $m; $x1 = $x + $l - $m; $y1 = $y + $h - $m; $q = $r - $m;
            $this->poly([[$x0 + $q, $y0], [$x1 - $q, $y0], [$x1 - $q, $y1], [$x0 + $q, $y1]], $c);
            $this->poly([[$x0, $y0 + $q], [$x1, $y0 + $q], [$x1, $y1 - $q], [$x0, $y1 - $q]], $c);
            foreach ([[$x0, $y0], [$x1 - 2 * $q, $y0], [$x0, $y1 - 2 * $q], [$x1 - 2 * $q, $y1 - 2 * $q]] as [$a, $b]) $this->disque($a + $q, $b + $q, $q, $c);
        }
    }
    static function police(int $graisse): string { return __DIR__ . "/fonts/inter-$graisse.ttf"; }
    static function largeur(string $t, float $px, int $graisse = 600): float {
        $b = imagettfbbox($px * .75 * 10, 0, self::police($graisse), $t);
        return ($b[2] - $b[0]) / 10;
    }
    /** Texte centré en hauteur sur $y. $ancre : g(auche), c(entre), d(roite). $halo : liseré sombre. */
    function texte(float $x, float $y, string $t, float $px, string $hex, string $ancre = 'g', int $graisse = 600, bool $halo = false) {
        if ($t === '') return;
        $l = self::largeur($t, $px, $graisse);
        $x -= $ancre === 'c' ? $l / 2 : ($ancre === 'd' ? $l : 0);
        $X = (int)round($x * self::E); $Y = (int)round(($y + $px * .36) * self::E); $pt = $px * .75 * self::E; $f = self::police($graisse);
        if ($halo) {
            $n = $this->c('#0b0705');
            for ($a = 0; $a < 360; $a += 24) imagettftext($this->im, $pt, 0, $X + (int)round(3 * self::E * cos(deg2rad($a))), $Y + (int)round(3 * self::E * sin(deg2rad($a))), $n, $f, $t);
        }
        imagettftext($this->im, $pt, 0, $X, $Y, $this->c($hex), $f, $t);
    }
    /** Coupe à la largeur voulue, avec « … ». */
    static function court(string $t, float $max, float $px, int $graisse = 600): string {
        if (self::largeur($t, $px, $graisse) <= $max) return $t;
        while ($t !== '' && self::largeur($t . '…', $px, $graisse) > $max) $t = preg_replace('/.$/us', '', $t);
        return rtrim($t) . '…';
    }
    static function lignes(string $t, float $max, float $px, int $graisse): array {
        $l = []; $cour = '';
        foreach (explode(' ', $t) as $mot) {
            $essai = $cour === '' ? $mot : $cour . ' ' . $mot;
            if ($cour !== '' && self::largeur($essai, $px, $graisse) > $max) { $l[] = $cour; $cour = $mot; } else $cour = $essai;
        }
        if ($cour !== '') $l[] = $cour;
        return array_map(function ($x) use ($max, $px, $graisse) { return self::court($x, $max, $px, $graisse); }, $l);
    }
    // --- Pictogrammes, dans un carré de 20 centré sur (x, y)
    function bouclier(float $x, float $y) {
        foreach ([['#0b0705', 12], ['#8fc6f2', 9.5], ['#2f6fa8', 6.8]] as [$hex, $r]) {
            $p = [[$x - $r * .85, $y - $r * .8], [$x, $y - $r], [$x + $r * .85, $y - $r * .8]];
            for ($i = 0; $i <= 8; $i++) { $t = $i / 8; $p[] = [$x + $r * .85 * cos($t * M_PI / 2), $y + $r * (.05 + .95 * sin($t * M_PI / 2))]; }
            for ($i = 7; $i >= 0; $i--) { $t = $i / 8; $p[] = [$x - $r * .85 * cos($t * M_PI / 2), $y + $r * (.05 + .95 * sin($t * M_PI / 2))]; }
            $this->poly($p, $this->c($hex));
        }
    }
    function epees(float $x, float $y) {
        foreach ([['#0b0705', 6], ['#e9eef5', 2.4]] as [$hex, $ep]) foreach ([1, -1] as $s) $this->ligne($x - 8 * $s, $y - 8, $x + 7 * $s, $y + 7, $ep, $this->c($hex));
        foreach ([1, -1] as $s) {
            $this->ligne($x + 1.2 * $s, $y + 7.4, $x + 7.4 * $s, $y + 1.2, 2.6, $this->c('#e8b44a'));
            $this->ligne($x + 5 * $s, $y + 5, $x + 8.6 * $s, $y + 8.6, 2.8, $this->c('#e8b44a'));
        }
    }
    function oeil(float $x, float $y, string $hex) {
        $p = [];
        for ($i = 0; $i <= 16; $i++) $p[] = [$x - 11 + 22 * $i / 16, $y - 7 * sin(M_PI * $i / 16)];
        for ($i = 15; $i > 0; $i--)  $p[] = [$x - 11 + 22 * $i / 16, $y + 7 * sin(M_PI * $i / 16)];
        $this->poly($p, $this->c($hex)); $this->disque($x, $y, 4.6, $this->c('#0b0705')); $this->disque($x, $y, 2, $this->c($hex));
    }
    function ailes(float $x, float $y, string $hex) {
        foreach ([1, -1] as $s) $this->poly([[$x, $y - 1], [$x + 5 * $s, $y - 6], [$x + 13 * $s, $y - 5], [$x + 7 * $s, $y - 1], [$x + 2 * $s, $y + 5]], $this->c($hex));
        $this->poly([[$x - 2.4, $y - 5], [$x, $y - 9], [$x + 2.4, $y - 5], [$x + 1.6, $y + 8], [$x - 1.6, $y + 8]], $this->c($hex));
    }
    function spirale(float $x, float $y, string $hex) {
        for ($i = 0; $i < 60; $i++) { $a = $i * .24; $r = 1.5 + $i * .27; $this->disque($x + $r * cos($a), $y + $r * sin($a), 1.9, $this->c($hex)); }
    }
}

/**
 * Le PNG de la situation. $avatars : clé de chef → octets de l'image (facultatif, sinon l'initiale).
 */
function situation_png(array $v, array $avatars = []): string {
    $n = function ($s) { return situation_ecrivable((string)$s); };
    $legende = array_values(array_filter(situation_equipages($v), function ($e) { return $e[1][0] !== ''; }));
    $L = $legende ? 1230 : 868; $haut = $v['chefs'] ? 92 : 20; $hs = 724 + ($v['base'] !== null ? 34 : 0);
    $H = $haut + $hs + 20;
    $t = new SitToile($L, $H);
    imagefilledrectangle($t->im, 0, 0, $L * SitToile::E, $H * SitToile::E, $t->c('#140c06'));

    // ---- Les chefs
    $nb = count($v['chefs']); $i = 0; $lc = $nb ? min(($L - 40) / $nb, 330) : 0;
    foreach ($v['chefs'] as $k => $nom) {
        $x = 20 + $i++ * $lc; $y = 46;
        $t->disque($x + 26, $y, 27.5, $t->c('#eba443')); $t->disque($x + 26, $y, 26, $t->c('#2a1a0e'));
        $av = !empty($avatars[$k]) ? @imagecreatefromstring($avatars[$k]) : false;
        if ($av) sit_avatar($t, $av, $x + 26, $y, 26);
        else { preg_match('/[\p{L}\p{N}]/u', $n($nom), $m); $t->texte($x + 26, $y, strtr(strtoupper($m[0] ?? '?'), ['é' => 'É', 'è' => 'È', 'ç' => 'Ç', 'à' => 'À']), 24, '#ffd98a', 'c'); }
        $t->texte($x + 62, $y - 11, SitToile::court($n($nom), $lc - 74, 23), 23, '#f4e7cf');
        $t->texte($x + 62, $y + 14, SIT_CHEFS[$k], 17, '#c4ab84', 'g', 400);
    }

    // ---- Le schéma
    $t->cadre(20, $haut, 828, $hs, 14, '#0f0804', '#4a3520');
    $cx = 434; $cy = $haut + 376; $R5 = 310; $R3 = 186; $RD = 92 + 22 * max(0, count($v['recolte']) - 2);
    $xmin = 30; $xmax = 838; $clair = '#e9eef5'; $T = 21;
    $hex = function (array $c, string $defaut) { return $c[0] !== '' ? SIT_COULEURS[$c[0]][1] : $defaut; };
    $point = function ($x, $y, $r, array $c, $defaut) use ($t, $hex) {
        if ($c[1] !== '') $t->disque($x, $y, $r + 4, $t->c(SIT_COULEURS[$c[1]][1]));
        $t->disque($x, $y, $r, $t->c($hex($c, $defaut)));
    };
    $cp = $v['couleurs']['patrouille']; $tp = $hex($cp, SIT_TEINTES['patrouille']);
    $t->anneau($cx, $cy, $R5, 2.4, $t->c(SIT_TEINTES['reperage'], .6), 4, 9);
    $t->anneau($cx, $cy, $R3, 2.4, $t->c($tp, .6), 11, 8);
    $t->anneau($cx, $cy, $RD, 2.4, $t->c($v['defense'] ? $hex($v['defense'][0]['couleur'], SIT_TEINTES['defense']) : SIT_TEINTES['defense'], .6));
    foreach ([[$R5, 'Repérage ~ 5000 m', SIT_TEINTES['reperage'], 'oeil'], [$R3, 'Patrouille ~ 3000 m', $tp, 'ailes']] as [$r, $lib, $h, $pic]) {
        $l = SitToile::largeur($lib, 19); $y = $cy - $r - 20;
        $t->$pic($cx - $l / 2 - 6, $y, $h); $t->texte($cx - $l / 2 + 14, $y, $lib, 19, $h, 'g', 600, true);
    }

    // Un nom et ses pictogrammes, ancrés comme un seul bloc.
    $etiquette = function ($x, $y, $lettre, $nom, $pics, $ancre, $hl = '#ffcf70') use ($t, $T, $clair) {
        $a = $lettre !== '' ? SitToile::largeur($lettre, $T) + 9 : 0; $b = SitToile::largeur($nom, $T);
        $x -= ($a + $b + 24 * count($pics)) * ($ancre === 'c' ? .5 : ($ancre === 'd' ? 1 : 0));
        if ($lettre !== '') $t->texte($x, $y, $lettre, $T, $hl, 'g', 600, true);
        $t->texte($x + $a, $y, $nom, $T, $clair, 'g', 600, true);
        foreach ($pics as $i => $p) $t->$p($x + $a + $b + 16 + 24 * $i, $y);
    };

    // Patrouille : groupée à 30°, noms en colonne (elle vole ensemble).
    $np = count($v['patrouille']);
    if ($np) {
        $pas = min(6, 40 / $np); $a0 = 30 - $pas * ($np - 1) / 2; $pasY = min(27, 250 / $np);
        if ($np > 1) $t->arc($cx, $cy, $R3, 14, $a0, $a0 + $pas * ($np - 1), $t->c($tp, .3));
        for ($i = 0; $i < $np; $i++) $point($cx + $R3 * cos(deg2rad($a0 + $i * $pas)), $cy + $R3 * sin(deg2rad($a0 + $i * $pas)), 6.5, $cp, $tp);
        $x = $cx + $R3 * cos(deg2rad(30)) + 24; $y0 = max($cy + 44, $cy + $R3 * sin(deg2rad(30)) - $pasY * ($np - 1) / 2);
        foreach ($v['patrouille'] as $i => $p)
            $etiquette($x, $y0 + $i * $pasY, '', SitToile::court($n($p['nom']), $xmax - $x - 34, $T), $p['cac'] ? ['epees'] : [], 'g');
    }

    // Repérage : répartis sur leur anneau, en évitant le titre (haut), la patrouille (30°) et la base (bas).
    $ns = count($v['reperage']);
    if ($ns) {
        $zones = [[30, $np ? 42 : 0], [270, 24], [90, $v['base'] !== null ? 22 : 0]]; $mieux = -INF; $dec = 24;
        for ($d = 24; $d < 24 + 360 / $ns; $d += 5) {
            $note = INF;
            for ($i = 0; $i < $ns; $i++) {
                $a = fmod(-90 + ($i + .5) * 360 / $ns + $d + 720, 360);
                foreach ($zones as [$z, $m]) $note = min($note, min(abs($a - $z), 360 - abs($a - $z)) - $m);
            }
            if ($note > $mieux) { $mieux = $note; $dec = $d; }
            if ($note >= 0) break;
        }
        foreach ($v['reperage'] as $i => $nom) {
            $a = deg2rad(-90 + ($i + .5) * 360 / $ns + $dec); $co = cos($a); $x = $cx + $R5 * $co; $y = $cy + $R5 * sin($a);
            $t->disque($x, $y, 6.5, $t->c(SIT_TEINTES['reperage']));
            $s = SitToile::court($n($nom), 190, $T); $l = SitToile::largeur($s, $T);
            // Sur le côté s'il y a la place, sinon au-dessus ou au-dessous, sans sortir du cadre.
            if ($co > .3 && $x + 14 + $l <= $xmax) $t->texte($x + 14, $y, $s, $T, $clair, 'g', 600, true);
            elseif ($co < -.3 && $x - 14 - $l >= $xmin) $t->texte($x - 14, $y, $s, $T, $clair, 'd', 600, true);
            else $t->texte(max($xmin + $l / 2, min($xmax - $l / 2, $x)), $y + (sin($a) > 0 ? 23 : -23), $s, $T, $clair, 'c', 600, true);
        }
    }

    // Défense en croix. Deux escouades : points côte à côte, noms l'un sous l'autre.
    $nd = count($v['defense']);
    $dir = ['nord' => [0, -1, 'c'], 'est' => [1, 0, 'g'], 'sud' => [0, 1, 'c'], 'ouest' => [-1, 0, 'd']];
    foreach ($v['defense'] as $si => $d) foreach ($dir as $k => [$dx, $dy, $ancre]) {
        $p = $d['postes'][$k]; $ec = ($si - ($nd - 1) / 2) * 20;
        $point($cx + $RD * $dx + ($dy ? $ec : 0), $cy + $RD * $dy + ($dx ? $ec : 0), 7.5, $d['couleur'], SIT_TEINTES['defense']);
        $rang = $dy < 0 ? $nd - 1 - $si : $si;
        $y = $dy ? $cy + $dy * ($RD + 24 + 25 * $rang) : $cy + ($si - ($nd - 1) / 2) * 26;
        $pics = array_keys(array_filter(['bouclier' => $p['assaut'], 'epees' => $p['cac']]));
        $etiquette($cx + $dx * ($RD + 16), $y, SIT_CARDINAUX[$k] . ($nd > 1 ? $si + 1 : ''), $p['nom'] !== '' ? SitToile::court($n($p['nom']), 150, $T) : '—', $pics, $ancre);
    }

    // Le champ et la récolte.
    $t->disque($cx, $cy, 29, $t->c(SIT_TEINTES['recolte'])); $t->disque($cx, $cy, 27, $t->c('#33240f'));
    $t->spirale($cx, $cy, SIT_TEINTES['recolte']);
    foreach ($v['recolte'] as $i => $r) {
        $s = implode(' · ', array_map(function ($x) use ($n) { return SitToile::court($n($x), 150, 19); }, $r['noms']));
        $t->texte($cx, $cy + 44 + 22 * $i, $s, 19, $hex($r['couleur'], SIT_TEINTES['recolte']), 'c', 600, true);
    }

    // Bas du cadre : la base, et le sens des pictogrammes s'il y en a.
    if ($v['base'] !== null) $t->texte($cx, $haut + $hs - 24, SitToile::court('Base avancée près du champ' . ($v['base'] ? ' : ' . implode(', ', array_map($n, $v['base'])) : ''), 540, 19), 19,
        $hex($v['couleurs']['base'], SIT_TEINTES['base']), 'c', 600, true);
    $ass = false; $cac = (bool)array_filter(array_column($v['patrouille'], 'cac'));
    foreach ($v['defense'] as $d) { $ass = $ass || array_filter(array_column($d['postes'], 'assaut')); $cac = $cac || array_filter(array_column($d['postes'], 'cac')); }
    $y = $haut + 24;
    if ($ass) { $t->bouclier(44, $y); $t->texte(60, $y, 'Assaut', 17, '#c4ab84', 'g', 400); $y += 27; }
    if ($cac) { $t->epees(44, $y); $t->texte(60, $y, 'Corps à corps', 17, '#c4ab84', 'g', 400); }

    // ---- Les couleurs de groupe
    if ($legende) {
        $x = 862; $l = $L - 20 - $x; $blocs = []; $h = 58;
        foreach ($legende as [$lib, $c, $_]) {
            $notes = $c[2] !== '' ? array_slice(SitToile::lignes($n($c[2]), $l - 58, 17, 400), 0, 4) : [];
            $blocs[] = [$lib, $c, $notes]; $h += 60 + 22 * count($notes);
        }
        $y = $haut + ($hs - $h) / 2;
        $t->cadre($x, $y, $l, $h, 14, '#0f0804', '#4a3520');
        $t->texte($x + 18, $y + 28, 'Couleurs de groupe', 20, '#ffd98a'); $y += 54;
        foreach ($blocs as [$lib, $c, $notes]) {
            $t->disque($x + 31, $y + 20, 13, $t->c(SIT_COULEURS[$c[0]][1]));
            if ($c[1] !== '') { $t->disque($x + 47, $y + 20, 15, $t->c('#0f0804')); $t->disque($x + 47, $y + 20, 13, $t->c(SIT_COULEURS[$c[1]][1])); }
            $xt = $x + ($c[1] !== '' ? 70 : 54);
            $t->texte($xt, $y + 9, $lib, 20, '#f4e7cf');
            $t->texte($xt, $y + 32, SIT_COULEURS[$c[0]][0] . ($c[1] !== '' ? ' / ' . SIT_COULEURS[$c[1]][0] : ''), 17, SIT_COULEURS[$c[0]][1]);
            foreach ($notes as $j => $s) $t->texte($x + 54, $y + 54 + 22 * $j, $s, 17, '#c4ab84', 'g', 400);
            $y += 60 + 22 * count($notes);
        }
    }

    $f = 1.5; $out = imagecreatetruecolor((int)($L * $f), (int)($H * $f));
    imagecopyresampled($out, $t->im, 0, 0, 0, 0, imagesx($out), imagesy($out), imagesx($t->im), imagesy($t->im));
    ob_start(); imagepng($out, null, 9); return (string)ob_get_clean();
}

/** Avatar rond : on ne copie que les pixels du disque. */
function sit_avatar(SitToile $t, $av, float $x, float $y, float $r) {
    $d = (int)round(2 * $r * SitToile::E); $c = min(imagesx($av), imagesy($av));
    $p = imagecreatetruecolor($d, $d);
    imagefill($p, 0, 0, imagecolorallocate($p, 42, 26, 14));   // fond d'un avatar transparent
    imagecopyresampled($p, $av, 0, 0, intdiv(imagesx($av) - $c, 2), intdiv(imagesy($av) - $c, 2), $d, $d, $c, $c);
    $X = (int)round($x * SitToile::E - $d / 2); $Y = (int)round($y * SitToile::E - $d / 2);
    for ($j = 0; $j < $d; $j++) {
        $demi = sqrt(max(0, $d * $d / 4 - ($j + .5 - $d / 2) ** 2)); $g = (int)round($d / 2 - $demi);
        if ($d - 2 * $g > 0) imagecopy($t->im, $p, $X + $g, $Y + $j, $g, $j, $d - 2 * $g, 1);
    }
}
