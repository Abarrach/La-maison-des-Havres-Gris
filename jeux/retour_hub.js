// ============================================================
//  RETOUR AU HUB — commun à tous les mini-jeux
//
//  Une seule présentation et un seul comportement pour quitter un jeu :
//    .hub-lien            « ← Hub Jeux », en haut à gauche
//    .hub-lien--coin      le même, posé dans le coin des jeux plein écran (caché pendant l'action)
//    .hub-lien--bouton    « Retour au hub », à côté de Reprendre / Rejouer
//  Ce sont de vrais liens vers hub.html : si ce fichier manque, on sort quand même.
//
//  Il attend aussi que le score soit parti : cliquer juste après la défaite coupait
//  l'envoi en cours, et le score pouvait se perdre sans aucun message.
// ============================================================
(function () {
    'use strict';
    var css = document.createElement('style');
    css.textContent =
        '.hub-lien{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;flex:none;min-height:36px;padding:0 14px;' +
        'font:600 14px/1 "Segoe UI",system-ui,sans-serif;letter-spacing:0;text-transform:none;text-shadow:none;white-space:nowrap;text-decoration:none;' +
        'color:#e0b84c;background:linear-gradient(180deg,#2a1a0b,#1a0f05);border:1px solid #7c5e2a;border-radius:4px;' +
        'cursor:pointer;pointer-events:auto;touch-action:manipulation;transition:background .2s,color .2s,border-color .2s}' +
        '.hub-lien:hover{background:#cda434;color:#1a0c04;border-color:#f1d27a}' +
        '.hub-lien:focus-visible{outline:2px solid #f1d27a;outline-offset:3px}' +
        '.hub-lien[aria-busy=true]{opacity:.75;cursor:progress}' +
        '.hub-lien--bouton{min-height:44px;padding:0 20px;font-size:15px}' +
        '.hub-lien--coin{position:fixed;z-index:60;top:max(14px,env(safe-area-inset-top));left:max(14px,env(safe-area-inset-left))}' +
        '[data-etat=jeu] .hub-lien--coin{display:none}' +
        '@media(pointer:coarse){.hub-lien{min-height:44px}}';
    document.head.appendChild(css);

    // Envois de score en cours (jeton puis score : deux requêtes à la suite)
    var enCours = 0, dernier = 0, vraiFetch = window.fetch;
    function fini() { enCours--; dernier = Date.now(); }
    if (vraiFetch) window.fetch = function (url, options) {
        var p = vraiFetch.apply(window, arguments);
        if (options && options.method === 'POST' && String(url).indexOf('scores_api.php') === 0) { enCours++; p.then(fini, fini); }
        return p;
    };

    var CALME = 120, MAXI = 4000; // ms : silence exigé entre deux requêtes, attente maximale si le serveur ne répond pas
    var minuterie = 0, lien = null, texte = '';
    function remet() { clearInterval(minuterie); minuterie = 0; if (lien) { lien.textContent = texte; lien.removeAttribute('aria-busy'); lien = null; } }
    document.addEventListener('click', function (ev) {
        var a = ev.target.closest && ev.target.closest('a.hub-lien');
        if (!a || ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        if (minuterie) return;
        var debut = Date.now(), href = a.href;
        lien = a; texte = a.textContent; a.setAttribute('aria-busy', 'true');
        minuterie = setInterval(function () {
            var t = Date.now();
            if (enCours && t - debut > 250) a.textContent = 'Envoi du score…';
            if ((!enCours && t - Math.max(debut, dernier) >= CALME) || t - debut > MAXI) { clearInterval(minuterie); location.href = href; }
        }, 30);
    });
    // Retour par la flèche du navigateur : la page revient telle quelle, lien compris
    window.addEventListener('pageshow', remet);
})();
