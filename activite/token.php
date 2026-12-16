<?php
// ============================================================
//  Activité Discord — identification du joueur
//
//  GET  → { client_id } : l'identifiant PUBLIC de l'application, lu dans la
//         même config que la connexion au site (discord_oauth_config.php).
//  POST { code } → { access_token } : échange du code donné par
//         discordSdk.commands.authorize(). Le client_secret ne quitte jamais
//         le serveur ; pas de redirect_uri (le SDK s'en charge).
//
//  L'Activité doit être activée sur CETTE application (portail Discord →
//  Activities), sans quoi authorize() échoue et la page reste en mode anonyme.
//  Application différente du bot : voir activite_client_id ci-dessous.
// ============================================================

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// ⚠ Jamais de code 5xx vers la page : le proxy de Discord remplace le corps d'une
// réponse 5xx par SA page d'erreur HTML, et la page ne lit plus que « <!DOCTYPE… is not
// valid JSON » au lieu de notre message (vécu le 2026-12-16). Les pannes côté serveur
// partent donc en 424, avec le message en JSON.
function tk_out(int $code, array $d) {
    http_response_code($code >= 500 ? 424 : $code);
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}

$path = __DIR__ . '/../discord_oauth_config.php';
$cfg = file_exists($path) ? @include $path : null;
// L'Activité peut vivre sur une AUTRE application que le bot (ex. une appli de test
// « DuneMap Dev ») : activite_client_id / activite_client_secret, facultatifs, priment.
$id = '';
$secret = '';
if (is_array($cfg)) {
    $aid = trim((string)($cfg['activite_client_id'] ?? ''));
    $id = $aid !== '' ? $aid : trim((string)($cfg['client_id'] ?? ''));
    $secret = trim((string)($cfg[$aid !== '' ? 'activite_client_secret' : 'client_secret'] ?? ''));
}
if ($id === '') tk_out(503, ['error' => 'configuration Discord absente sur le serveur']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') tk_out(200, ['client_id' => $id]);

$in = json_decode((string)file_get_contents('php://input'), true);
$code = is_array($in) ? (string)($in['code'] ?? '') : '';
if (!preg_match('/^[A-Za-z0-9]{10,100}$/', $code)) tk_out(400, ['error' => 'code absent ou invalide']);
if ($secret === '' || strpos($secret, 'COLLE_TON') !== false) tk_out(503, ['error' => 'client_secret non configuré']);
if (!function_exists('curl_init')) tk_out(503, ['error' => 'cURL indisponible sur le serveur']);

$ch = curl_init('https://discord.com/api/oauth2/token');
curl_setopt_array($ch, [
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => http_build_query([
        'client_id'     => $id,
        'client_secret' => $secret,
        'grant_type'    => 'authorization_code',
        'code'          => $code,
    ]),
    CURLOPT_HTTPHEADER     => ['Content-Type: application/x-www-form-urlencoded'],
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT        => 10,
]);
$rep = curl_exec($ch);
$http = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$j = is_string($rep) ? json_decode($rep, true) : null;
if ($http === 401) {
    // invalid_client : identifiant et secret ne vont pas ensemble.
    tk_out(502, ['error' => 'secret refusé par Discord : vérifier activite_client_secret (celui de l\'application ' . $id . ') dans discord_oauth_config.php']);
}
if ($http !== 200 || !is_array($j) || empty($j['access_token'])) {
    tk_out(502, ['error' => 'Discord a refusé le code (' . $http . ($j['error'] ?? '' ? ' ' . $j['error'] : '') . ')']);
}
// On ne renvoie QUE le jeton d'accès : le refresh_token n'a rien à faire côté page.
tk_out(200, ['access_token' => (string)$j['access_token']]);
