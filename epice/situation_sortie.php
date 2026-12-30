<?php
// ============================================================
//  SITUATION DE LA SOIRÉE ÉPICE — publiée 1 h avant, retirée à la fin
// ============================================================
// Lancé par CRON toutes les 5 minutes (utilisateur dune). Pour chaque sortie épice :
//   - 1 h avant le départ, dès que la composition existe : poste l'image de la
//     situation (chefs, dispositif, couleurs de groupe) dans `situation_channel_id` ;
//   - si la composition, l'heure ou les consignes changent : remplace le message ;
//   - à la clôture, à l'annulation ou à l'heure de fin prévue : supprime le message ;
//   - 10 min avant la fin : poste le sondage du partage (sable, mélange, don), retiré une
//     fois le partage publié, ou 24 h après la fin (cf. partage_sondage.php).
//
//   */5 * * * *  /usr/bin/php /srv/dune-map/epice/situation_sortie.php >> /home/dune/data/situation_sortie.log 2>&1
//
//   php epice/situation_sortie.php --fenetres        ce que le script voit (n'écrit rien, ne poste rien)
//   php epice/situation_sortie.php --dry             ce qu'il ferait maintenant (idem)
//   php epice/situation_sortie.php --apercu=x.png    l'image de la prochaine sortie composée, dans un fichier
//   php epice/situation_sortie.php --essai           poste POUR DE VRAI la prochaine sortie composée, sans
//                                                    attendre l'heure ; le passage suivant du cron la retire
//   php epice/situation_sortie.php --sondage         poste POUR DE VRAI le sondage de la sortie en cours (à
//                                                    défaut la prochaine), sans attendre l'heure
//
// Décisions de l'utilisateur (2026-12-23) : rien n'est posté tant que la compo est vide ;
// suppression à la fin PRÉVUE, sans marge, si personne ne clôture.
//
// État : epice/data/situations.json (qui est publié, où), à part de debriefs.json pour ne
// jamais écrire dans le fichier du site. Images : epice/situations/, nom au hasard.
// ============================================================

if (PHP_SAPI !== 'cli') { http_response_code(403); exit("CLI uniquement.\n"); }

const SIT_AVANCE = 3600;                 // 1 heure (30 min à l'origine, changé par l'utilisateur le 2026-12-23)
const SIT_SONDAGE = 600;                 // sondage du partage : 10 min avant la fin
const SIT_DUREE_DEFAUT_H = 4;            // durée absente : comme discord_sortie_cleanup.php
const SIT_ETAT   = __DIR__ . '/data/situations.json';
const SIT_IMAGES = __DIR__ . '/situations';

function slog(string $m): void { echo '[' . (new DateTime('now', new DateTimeZone('Europe/Paris')))->format('Y-m-d H:i:s') . '] ' . $m . "\n"; }
function sfin(string $m, int $code = 1): void { slog($m); exit($code); }

$args = [];
foreach (array_slice($argv, 1) as $a) {
    if (!preg_match('/^--(fenetres|dry|essai|apercu|sondage)(?:=(.+))?$/', $a, $m)) sfin("Option inconnue : $a");
    $args[$m[1]] = $m[2] ?? true;
}
$DRY = isset($args['dry']) || isset($args['fenetres']);
if (!file_exists(__DIR__ . '/discord_sortie_config.php')) sfin('Config absente : epice/discord_sortie_config.php');

define('DUNE_SORTIE_LIB', true);
require __DIR__ . '/discord_sortie.php';      // catalogue, créneaux, MP d'alerte
require_once __DIR__ . '/../dd_discord.php';  // dd_api, dd_refus, écriture JSON sûre
require_once __DIR__ . '/situation_image.php';
require_once __DIR__ . '/partage_sondage.php';

$SALON = trim((string)($CFG['situation_channel_id'] ?? ''));
$TOKEN = trim((string)($CFG['bot_token'] ?? ''));
$BASE  = rtrim(trim((string)($CFG['site_url'] ?? '')) ?: 'https://havresgris.ddns.net', '/');
$API   = ['token' => $TOKEN];
if (!isset($args['apercu']) && !isset($args['fenetres'])) {
    if (!preg_match('/^\d{15,25}$/', $SALON)) sfin('situation_channel_id non renseigné dans epice/discord_sortie_config.php : rien à faire.');
    if ($TOKEN === '' || strpos($TOKEN, 'COLLE_TON') !== false || !function_exists('curl_init')) sfin('bot_token ou cURL absent.');
}

// ---------------------------------------------------------------- Lecture des sorties

/**
 * Les sorties, ou null si le fichier n'est pas lisible À CET INSTANT. Le site le vide puis
 * le réécrit sous verrou : lu sans verrou au mauvais moment, il paraît vide, et toutes les
 * situations publiées sembleraient annulées. Dans le doute, on ne touche à rien.
 */
function situation_sorties(): ?array {
    $f = __DIR__ . '/data/debriefs.json';
    if (!file_exists($f)) return null;
    $fp = @fopen($f, 'r'); if (!$fp) return null;
    $ok = false;
    for ($i = 0; $i < 30 && !($ok = flock($fp, LOCK_SH | LOCK_NB)); $i++) usleep(100000);
    $d = $ok ? json_decode((string)stream_get_contents($fp), true) : null;
    fclose($fp);
    return is_array($d) && is_array($d['sorties'] ?? null) ? $d['sorties'] : null;
}

/** [départ, fin] en secondes, ou null. Même lecture de la durée que le script de purge et l'Activité. */
function situation_horaires(array $s): ?array {
    $dt = DateTime::createFromFormat('!Y-m-d H:i', trim((string)($s['date'] ?? '')) . ' ' . trim((string)($s['heure'] ?? '')), new DateTimeZone('Europe/Paris'));
    if (!$dt) return null;
    $d = trim((string)($s['duree'] ?? '')); $h = SIT_DUREE_DEFAUT_H;
    if (preg_match('/^(\d+)\s*h\s*(\d+)?$/i', $d, $m)) $h = $m[1] + (int)($m[2] ?? 0) / 60;
    elseif (preg_match('/^\d+(?:[.,]\d+)?$/', $d)) $h = (float)str_replace(',', '.', $d);
    return [$dt->getTimestamp(), $dt->getTimestamp() + (int)round($h * 3600)];
}

/**
 * Ce qu'il faut montrer pour cette sortie à cet instant, ou null si la compo est vide.
 * Rally : la compo du créneau en cours (créneau 0 dans `assignation`, relèves dans
 * `assignations`) ; une relève non composée garde celle du départ, comme l'Activité.
 */
function situation_vue(array $s, int $now): ?array {
    [$debut, $fin] = situation_horaires($s);
    $c = $s['assignation'] ?? null; $creneau = '';
    $crens = creneaux_sortie($s);
    $releves = is_array($s['assignations'] ?? null) ? array_filter($s['assignations'], 'situation_compo') : [];
    if ($crens && $releves) {
        $i = min(count($crens) - 1, max(0, intdiv($now - $debut, RALLY_BLOC_H * 3600)));
        if ($i > 0 && isset($releves[$i])) $c = $releves[$i];
        $creneau = $crens[$i]['label'];
    }
    $v = situation_compo($c);
    if (!$v) return null;
    return ['compo' => $v, 'creneau' => $creneau, 'titre' => trim((string)($s['titre'] ?? '')) ?: 'Sortie épice', 'debut' => $debut, 'fin' => $fin,
            'zone' => sit_txt($s['zone'] ?? ''), 'notes' => trim((string)(is_array($c) && is_string($c['briefing_notes'] ?? null) ? $c['briefing_notes'] : ''))];
}

// ---------------------------------------------------------------- Message

/** Avatars des chefs : le cache de l'Activité, sinon le bot. Sans avatar, l'image met l'initiale. */
function situation_avatars(array $chefs, array $signups): array {
    global $CFG, $API;
    $ids = [];
    foreach ($signups as $su) $ids[strtolower(trim((string)($su['name'] ?? '')))] = (string)($su['id'] ?? '');
    $cache = dd_lire_json(__DIR__ . '/data/activite_avatars.json') ?? [];
    $guilde = trim((string)($CFG['guild_id'] ?? '')); $out = [];
    foreach ($chefs as $k => $nom) {
        $id = $ids[strtolower($nom)] ?? '';
        if (!preg_match('/^\d{15,25}$/', $id)) continue;
        $url = (string)($cache[$id]['url'] ?? '');
        if (!isset($cache[$id]) && $guilde !== '') {
            [$code, $m] = dd_api($API, 'GET', "/guilds/$guilde/members/$id");
            if ($code === 200 && !empty($m['avatar'])) $url = "https://cdn.discordapp.com/guilds/$guilde/users/$id/avatars/{$m['avatar']}.png?size=128";
            elseif ($code === 200 && !empty($m['user']['avatar'])) $url = "https://cdn.discordapp.com/avatars/$id/{$m['user']['avatar']}.png?size=128";
        }
        if (strpos($url, 'https://cdn.discordapp.com/') !== 0) continue;
        [$code, $img] = situation_http(preg_replace('/size=\d+$/', 'size=128', $url));
        if ($code === 200 && $img !== '') $out[$k] = $img;
    }
    return $out;
}

function situation_http(string $url): array {
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6]);
    $r = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    return [$r === false ? 0 : $code, (string)$r];
}

/** Dessine et dépose l'image. Renvoie son nom, ou '' (le message partira en texte). */
function situation_deposer_image(array $vue, array $signups): string {
    global $BASE;
    $non = situation_obstacle($vue['compo']);
    if ($non !== '') { slog("⚠️ Pas d'image ($non) : message en texte."); return ''; }
    if (!is_dir(SIT_IMAGES)) { @mkdir(SIT_IMAGES, 0775); @chmod(SIT_IMAGES, 02775); }
    // Nom neuf à chaque version : Discord garde l'ancienne image en cache par adresse.
    $nom = bin2hex(random_bytes(12)) . '.png'; $f = SIT_IMAGES . '/' . $nom;
    $png = situation_png($vue['compo'], situation_avatars($vue['compo']['chefs'], $signups));
    if ($png === '' || @file_put_contents($f, $png) === false) { @unlink($f); slog('⚠️ Image impossible à écrire dans epice/situations/ (droits ?) : message en texte.'); return ''; }
    @chmod($f, 0664);
    // Refus net du serveur web (403, 404) : Discord ne la verrait pas non plus. Une adresse
    // injoignable d'ici (0) ne prouve rien : beaucoup de box refusent de se rappeler elles-mêmes.
    [$code] = situation_http($BASE . '/epice/situations/' . $nom);
    if ($code >= 400) { @unlink($f); slog("⚠️ $BASE/epice/situations/ répond HTTP $code : message en texte."); return ''; }
    return $nom;
}

function situation_message(string $sid, array $vue, string $image): array {
    global $CFG, $BASE;
    $d = '🕘 Départ à **<t:' . $vue['debut'] . ':t>**, <t:' . $vue['debut'] . ':R>';
    if ($vue['creneau'] !== '') $d .= "\n⏱️ Créneau **" . $vue['creneau'] . '**';
    if ($vue['zone'] !== '')    $d .= "\n📍 " . sn_cut($vue['zone'], 200);
    if ($image === '')          $d .= "\n\n" . sn_cut(situation_texte($vue['compo']), 2400);
    if ($vue['notes'] !== '')   $d .= "\n\n📣 **Consignes du soir**\n" . sn_cut($vue['notes'], 1000);
    $e = ['author' => ['name' => '🧭 Situation de la sortie'], 'title' => sn_cut('🏜️ ' . $vue['titre'], 256), 'description' => $d,
          'color' => 0xD4A23B, 'footer' => ['text' => 'Mis à jour tout seul si la composition change']];
    if ($image !== '') $e['image'] = ['url' => $BASE . '/epice/situations/' . $image];
    $m = ['embeds' => [$e], 'allowed_mentions' => ['parse' => []]];
    // Même bouton que l'encart : routé par le filet « :sortie_<n> » de discord_interactions.php.
    if (!empty($CFG['activite_sorties'])) $m['components'] = [['type' => 1, 'components' => [
        ['type' => 2, 'style' => 1, 'label' => 'Ouvrir', 'emoji' => ['name' => '🧭'], 'custom_id' => "ouvrir:$sid"]]]];
    return $m;
}

/** MP à alerte_user_id, une fois par cause jusqu'à ce qu'un envoi réussisse. */
function situation_alerter(array &$etat, string $texte): void {
    global $CFG;
    $uid = trim((string)($CFG['alerte_user_id'] ?? ''));
    if ($uid === '' || ($etat['alerte'] ?? '') === $texte) return;
    if (dm_send($uid, "🧨 **Un message de la soirée épice n'a pas pu être publié.**\n" . $texte)) { $etat['alerte'] = $texte; slog('📨 Alerte envoyée en MP.'); }
}

/**
 * Poste dans le salon. Renvoie [id du message ou '', code HTTP, réponse].
 * `nonce` + `enforce_nonce` : si la réponse se perd, le second essai rend le message déjà
 * créé au lieu d'en faire un deuxième.
 */
function situation_poster(array $msg, string $graine): array {
    global $API, $SALON;
    $msg += ['nonce' => substr(sha1($graine), 0, 24), 'enforce_nonce' => true];
    for ($essai = 0; $essai < 3; $essai++) {
        if ($essai) sleep(1);
        [$code, $j] = dd_api($API, 'POST', "/channels/$SALON/messages", $msg);
        if ($code !== 0 && $code < 500) break;
    }
    return [$code >= 200 && $code < 300 ? (string)($j['id'] ?? '') : '', $code, $j];
}

function situation_garder(array $etat): bool { return dd_ecrire_json(SIT_ETAT, $etat); }

/** Supprime les messages mis au rebut ; ce qui résiste est retenté au passage suivant, une journée. */
function situation_vider(array &$etat): void {
    global $API;
    $reste = [];
    foreach ($etat['rebut'] ?? [] as $r) {
        [$code, $j] = dd_api($API, 'DELETE', '/channels/' . $r['salon'] . '/messages/' . $r['id']);
        if (($code >= 200 && $code < 300) || $code === 404) { slog("Message {$r['id']} supprimé" . ($code === 404 ? ' (il l\'était déjà)' : '') . " : {$r['motif']}."); }
        elseif (time() - $r['ts'] < 86400) { $reste[] = $r; slog("⚠️ Message {$r['id']} non supprimé, nouvel essai au prochain passage. " . dd_refus($code, $j)); continue; }
        else slog("⚠️ Message {$r['id']} abandonné après 24 h d'essais : à supprimer à la main. " . dd_refus($code, $j));
        if (!empty($r['image'])) @unlink(SIT_IMAGES . '/' . basename($r['image']));
    }
    $etat['rebut'] = $reste;
}

// ---------------------------------------------------------------- Passage

$now = time();
$sorties = situation_sorties();
if ($sorties === null) sfin('debriefs.json absent, occupé ou illisible : rien touché.', 0);
$sorties = array_values(array_filter($sorties, function ($s) { return is_array($s) && ($s['type'] ?? 'epice') === 'epice' && !empty($s['id']); }));

/** Pourquoi cette sortie n'a pas (ou plus) à être affichée ; '' = elle doit l'être. */
$motif = function (array $s) use ($now): string {
    if (($s['statut'] ?? '') !== 'ouverte') return 'sortie clôturée';
    if (!empty($s['discord']['cleaned'])) return 'sortie retirée de Discord';
    $h = situation_horaires($s);
    if (!$h) return 'sortie sans heure exploitable';
    if ($now >= $h[1]) return 'fin prévue atteinte';
    if ($now < $h[0] - SIT_AVANCE) return 'pas encore l\'heure';
    return situation_vue($s, $now) ? '' : 'composition vide';
};
$heure = function (int $t): string { return (new DateTime('@' . $t))->setTimezone(new DateTimeZone('Europe/Paris'))->format('d/m H:i'); };

if (isset($args['fenetres'])) {
    slog('Salon : ' . ($SALON ?: '(situation_channel_id non renseigné)') . '. Sorties épice ouvertes :');
    foreach ($sorties as $s) {
        if (($s['statut'] ?? '') !== 'ouverte') continue;
        $h = situation_horaires($s);
        slog('  ' . sn_cut($s['titre'] ?? '?', 40) . ' : ' . ($h ? 'affichée du ' . $heure($h[0] - SIT_AVANCE) . ' au ' . $heure($h[1]) . ', ' : '')
            . (situation_compo($s['assignation'] ?? null) ? 'compo faite' : 'compo vide') . ' → ' . ($motif($s) ?: 'à afficher maintenant'));
    }
    exit(0);
}

// La prochaine sortie composée, sans attendre l'heure (--apercu, --essai).
$forcee = null;
if (isset($args['apercu']) || isset($args['essai'])) {
    $l = array_filter($sorties, function ($s) use ($now) { $h = situation_horaires($s); return ($s['statut'] ?? '') === 'ouverte' && $h && $h[1] > $now && situation_vue($s, $now); });
    usort($l, function ($a, $b) { return situation_horaires($a)[0] <=> situation_horaires($b)[0]; });
    if (!$l) sfin('Aucune sortie épice à venir avec une composition.');
    $forcee = $l[0];
    if (isset($args['apercu'])) {
        $v = situation_vue($forcee, $now); $non = situation_obstacle($v['compo']);
        if ($non !== '') sfin("Pas d'image possible : $non.");
        $f = is_string($args['apercu']) ? $args['apercu'] : 'situation.png';
        $av = $TOKEN !== '' && function_exists('curl_init') ? situation_avatars($v['compo']['chefs'], $forcee['signups'] ?? []) : [];
        if (@file_put_contents($f, situation_png($v['compo'], $av)) === false) sfin("Écriture impossible : $f");
        sfin('Image de « ' . $forcee['titre'] . " » écrite dans $f.", 0);
    }
}

// Un seul passage à la fois : deux crons qui se chevauchent posteraient deux fois.
if (!$DRY) {
    $verrou = @fopen(__DIR__ . '/data/situations.lock', 'c');
    if (!$verrou) sfin('epice/data/ inaccessible en écriture (droits ?).');
    @chmod(__DIR__ . '/data/situations.lock', 0664);
    if (!flock($verrou, LOCK_EX | LOCK_NB)) sfin('Un passage est déjà en cours.', 0);
}
$etat = ['publies' => [], 'rebut' => [], 'sondages' => []];
if (file_exists(SIT_ETAT)) {
    $e = dd_lire_json(SIT_ETAT);
    // Repartir de zéro reposterait ce qui est déjà publié : on s'arrête, et on le dit.
    if ($e === null) sfin('epice/data/situations.json illisible : rien touché. Le corriger ou le supprimer.');
    $etat = array_merge($etat, $e);
}
$initial = $etat;

$parId = [];
foreach ($sorties as $s) $parId[(string)$s['id']] = $s;
$essaiId = $forcee ? (string)$forcee['id'] : '';

// 1. Ce qui n'a plus lieu d'être affiché.
foreach ($etat['publies'] as $sid => $p) {
    $m = isset($parId[$sid]) ? $motif($parId[$sid]) : 'sortie supprimée du site';
    if ($m === '' || (string)$sid === $essaiId) continue;
    if ($DRY) { slog("[DRY] supprimerait le message {$p['id']} : $m."); continue; }
    $etat['rebut'][] = ['salon' => $p['salon'], 'id' => $p['id'], 'image' => $p['image'] ?? '', 'motif' => $m, 'ts' => $now];
    unset($etat['publies'][$sid]);
}

// 2. Ce qu'il faut publier ou remplacer.
$echec = false;
foreach ($sorties as $s) {
    $sid = (string)$s['id'];
    if ($sid !== $essaiId && $motif($s) !== '') continue;
    $vue = situation_vue($s, $now);
    $emp = sha1(json_encode($vue, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
    $deja = $etat['publies'][$sid] ?? null;
    if ($deja && $deja['empreinte'] === $emp && $deja['salon'] === $SALON) continue;
    if ($DRY) { slog('[DRY] ' . ($deja ? 'remplacerait' : 'publierait') . ' la situation de « ' . $s['titre'] . ' ».'); continue; }

    // Sans état enregistrable, chaque passage reposterait : on vérifie AVANT d'envoyer.
    if (!situation_garder($etat)) sfin('🧨 epice/data/situations.json impossible à écrire (droits ?) : rien posté.');

    $image = situation_deposer_image($vue, $s['signups'] ?? []);
    [$id, $code, $j] = situation_poster(situation_message($sid, $vue, $image), $sid . $emp . $now);
    if ($id === '') {
        // L'ancien message, s'il y en a un, reste en place : périmé vaut mieux que rien.
        if ($image !== '') @unlink(SIT_IMAGES . '/' . $image);
        slog('🧨 « ' . $s['titre'] . ' » non publiée. ' . dd_refus($code, $j));
        situation_alerter($etat, 'Sortie « ' . $s['titre'] . ' ». ' . dd_refus($code, $j) . '. Nouvel essai toutes les 5 minutes.');
        $echec = true;
        continue;
    }
    // Le neuf est là : l'ancien part ensuite. Jamais d'édition : changer l'image d'un message
    // la faisait disparaître chez Discord (carte Deep Desert, 2026-10-21).
    if ($deja) $etat['rebut'][] = ['salon' => $deja['salon'], 'id' => $deja['id'], 'image' => $deja['image'] ?? '', 'motif' => 'remplacé, la situation a changé', 'ts' => $now];
    $etat['publies'][$sid] = ['salon' => $SALON, 'id' => $id, 'image' => $image, 'empreinte' => $emp, 'ts' => $now];
    unset($etat['alerte']);
    if (!situation_garder($etat)) {
        dd_api($API, 'DELETE', "/channels/$SALON/messages/$id");
        sfin('🧨 État non enregistré (disque plein, droits ?) : message retiré pour ne pas le doubler.');
    }
    slog('✅ « ' . $s['titre'] . ' » ' . ($deja ? 'remplacée' : 'publiée') . ($image === '' ? ' (en texte)' : '') . ", message $id.");
}

// 3. Sondage du partage. Il faut quelqu'un entre qui partager : au moins un relevé de présence.
$voulu = '';
if (isset($args['sondage'])) {
    $l = array_filter($sorties, function ($s) use ($now) { $h = situation_horaires($s); return ($s['statut'] ?? '') === 'ouverte' && $h && $h[1] > $now - 86400; });
    usort($l, function ($a, $b) use ($now) { return abs(situation_horaires($a)[0] - $now) <=> abs(situation_horaires($b)[0] - $now); });
    if (!$l) sfin('Aucune sortie épice ouverte pour le sondage.');
    $voulu = (string)$l[0]['id'];
}
foreach ($etat['sondages'] as $sid => $p) {
    $s = $parId[$sid] ?? null; $h = $s ? situation_horaires($s) : null;
    $m = !$s ? 'sortie supprimée du site' : (!empty($s['presence']['publie']) ? 'partage publié' : ($now > max($p['ts'], $h[1] ?? 0) + 86400 ? 'sondage terminé' : ''));
    if ($m === '') {
        // Un clic redessine déjà le message ; ici on rattrape ce qui a changé autrement (texte
        // du bot, pseudo, deux clics arrivés dans le désordre).
        $msg = part_message($s, part_choix((string)$sid)); $emp = sha1(json_encode($msg));
        if ($DRY || ($p['empreinte'] ?? '') === $emp) continue;
        [$code] = dd_api($API, 'PATCH', "/channels/{$p['salon']}/messages/{$p['id']}", $msg);
        if ($code >= 200 && $code < 300) $etat['sondages'][$sid]['empreinte'] = $emp;
        continue;
    }
    if ($DRY) { slog("[DRY] supprimerait le sondage {$p['id']} : $m."); continue; }
    $etat['rebut'][] = ['salon' => $p['salon'], 'id' => $p['id'], 'motif' => $m, 'ts' => $now];
    unset($etat['sondages'][$sid]);
}
foreach ($sorties as $s) {
    $sid = (string)$s['id']; $h = situation_horaires($s);
    if (isset($etat['sondages'][$sid]) || !empty($s['presence']['publie'])) continue;
    // Rattrapage : jusqu'à 30 min après la fin si des passages ont été manqués.
    if ($sid !== $voulu && (($s['statut'] ?? '') !== 'ouverte' || !empty($s['discord']['cleaned']) || !$h
        || $now < max($h[0], $h[1] - SIT_SONDAGE) || $now > $h[1] + 1800 || empty($s['presence']['ticks']))) continue;
    if ($DRY) { slog('[DRY] posterait le sondage du partage de « ' . $s['titre'] . ' ».'); continue; }
    if (!situation_garder($etat)) sfin('🧨 epice/data/situations.json impossible à écrire (droits ?) : rien posté.');
    [$id, $code, $j] = situation_poster($msg = part_message($s, part_choix($sid)), 'sondage' . $sid . $now);
    if ($id === '') {
        slog('🧨 Sondage de « ' . $s['titre'] . ' » non posté. ' . dd_refus($code, $j));
        situation_alerter($etat, 'Sondage du partage, sortie « ' . $s['titre'] . ' ». ' . dd_refus($code, $j) . '.');
        $echec = true; continue;
    }
    $etat['sondages'][$sid] = ['salon' => $SALON, 'id' => $id, 'ts' => $now, 'empreinte' => sha1(json_encode($msg))];
    if (!situation_garder($etat)) {
        dd_api($API, 'DELETE', "/channels/$SALON/messages/$id");
        sfin('🧨 État non enregistré (disque plein, droits ?) : sondage retiré pour ne pas le doubler.');
    }
    slog('✅ Sondage du partage de « ' . $s['titre'] . " » posté, message $id.");
}
if ($DRY) { slog('[DRY] terminé.'); exit(0); }

// 4. Suppressions, puis images orphelines (passage interrompu).
situation_vider($etat);
if ($etat !== $initial) if (!situation_garder($etat)) slog('⚠️ État non enregistré : les suppressions seront retentées.');
$tenues = array_merge(array_column($etat['publies'], 'image'), array_column($etat['rebut'], 'image'));
foreach (glob(SIT_IMAGES . '/*.png') ?: [] as $f) if (!in_array(basename($f), $tenues, true) && filemtime($f) < $now - 3600) @unlink($f);
exit($echec ? 1 : 0);
