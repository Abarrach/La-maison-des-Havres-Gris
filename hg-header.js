/* =====================================================================
   HAVRES GRIS — hg-header.js   (en-tête commun, lot 2 de la refonte)

   Blason, fil d'Ariane, recherche rapide (Ctrl K), bascule Sable/Givre/Cendre,
   compte. Un seul en-tête pour tout le site.

   INTÉGRATION (après hg-design.css + hg-design.js dans le <head>) :
     <header data-hg-header> …ancien en-tête, laissé tel quel… </header>
     <script src="hg-header.js" data-page="optimiseur" defer></script>
   Depuis un sous-dossier : src="../hg-header.js" (la racine du site est
   déduite de l'adresse du script, comme pour auth-guard.js).

   Options du <script> :
     data-page        clé de la page dans pages.js (titre du fil d'Ariane)
     data-titre       titre à afficher si la page n'est pas dans pages.js
     data-sous-titre  petite ligne sous le titre (grands écrans)

   GREFFE, PAS REMPLACEMENT : l'en-tête commun est dessiné dans un Shadow
   DOM attaché à l'élément <header data-hg-header> existant.
     - La page garde la place, la hauteur, la position et les règles mobiles
       de SON en-tête (sa CSS continue de s'appliquer à l'élément) : la mise
       en page ne bouge pas d'un pixel.
     - Le Shadow DOM isole l'en-tête des styles de la page (et inversement) :
       les « button { … } » ou « a { … } » globaux d'une page ne l'abîment pas.
     - L'ancien contenu reste dans le document, simplement non affiché : les
       scripts de la page qui le lisent (getElementById…) marchent toujours.
     - Un élément de l'ancien en-tête marqué data-hg-garder reste VISIBLE,
       dans la zone d'actions du nouvel en-tête (ex. un bouton propre à la
       page). Il garde son style et ses écouteurs.
   Sans <header data-hg-header>, un en-tête est créé en tête de <body>.
   ===================================================================== */
(function () {
  'use strict';
  var me = document.currentScript;
  if (!me || window.__hgHeader) return;
  window.__hgHeader = true;

  var ROOT = (me.src || '').replace(/hg-header\.js(\?.*)?$/, '');
  var KEY = me.dataset.page || '';
  var html = document.documentElement;

  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>',
    // Soleil de cendre : disque sur l'horizon, sous un ciel lourd
    ash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="11" r="4.5"/><path d="M2 17.5h20M5 21h14"/></svg>'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // ---------- 1. Hôte : l'ancien <header>, ou un en-tête créé ----------
  function host() {
    var h = document.querySelector('[data-hg-header]');
    if (h) return h;
    h = document.createElement('div');
    h.setAttribute('data-hg-header', '');
    h.className = 'hg-header-cree'; // hauteur et position : hg-design.css
    document.body.insertBefore(h, document.body.firstChild);
    return h;
  }

  // ---------- 2. Feuille de style du Shadow DOM ----------
  // On recopie les règles de hg-design.css déjà chargé par la page (synchrone :
  // pas d'en-tête nu le temps d'un chargement) ; repli : <link>.
  function sheetFor(shadow) {
    var CSS_LOCAL =
      ':host{all:initial}' +
      '.bar{all:initial;box-sizing:border-box;flex:1;display:flex;align-items:center;gap:var(--hg-s5);min-width:0;' +
      'padding:0 clamp(12px,2.4vw,32px);font-family:var(--hg-font-ui);font-size:var(--hg-fs-md);line-height:1.4;color:var(--hg-text);' +
      'background:color-mix(in srgb,var(--hg-bg-0) 70%,transparent);backdrop-filter:blur(16px) saturate(1.3);-webkit-backdrop-filter:blur(16px) saturate(1.3);' +
      'border-bottom:1px solid var(--hg-line);-webkit-font-smoothing:antialiased}' +
      '.bar *,.bar *::before,.bar *::after{box-sizing:border-box}' +
      'a{color:inherit;text-decoration:none}' +
      '.hg-brand img{height:34px}' +
      '.logo-givre,.logo-cendre{display:none}:host([data-theme="givre"]) .logo-givre,:host([data-theme="cendre"]) .logo-cendre{display:block}:host([data-theme="givre"]) .logo-sable,:host([data-theme="cendre"]) .logo-sable{display:none}' +
      // Les règles du socle écrites « [data-theme=givre] .x » ne traversent pas le Shadow DOM.
      ':host([data-theme="givre"]) .hg-theme-switch::before{transform:translateX(100%)}' +
      ':host([data-theme="cendre"]) .hg-theme-switch::before{transform:translateX(200%)}' +
      '.where{display:flex;flex-direction:column;min-width:0;padding-left:var(--hg-s5);border-left:1px solid var(--hg-line)}' +
      '.hg-crumb{white-space:nowrap;min-width:0}.hg-crumb b{overflow:hidden;text-overflow:ellipsis}' +
      '.hg-crumb a:hover{color:var(--hg-accent)}' +
      '.sub{font-size:.68rem;color:var(--hg-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46vw}' +
      '.hg-header-end{margin-left:auto;display:flex;align-items:center;gap:var(--hg-s3);flex:none}' +
      '.actions{display:flex;align-items:center;gap:var(--hg-s2)}' +
      '.hg-kbd-btn{min-width:180px;white-space:nowrap}.hg-kbd-btn svg{width:15px;height:15px;flex:none}' +
      '.compte{display:flex;align-items:center;gap:8px;padding:3px 10px 3px 3px;border-radius:var(--hg-r-pill);border:1px solid transparent;transition:border-color var(--hg-t-fast),background var(--hg-t-fast)}' +
      '.compte:hover{border-color:var(--hg-line-strong);background:var(--hg-surface)}' +
      '.compte .hg-avatar{flex:none;width:32px;height:32px;font-size:.85rem;overflow:hidden;color:#fff}' +
      '.compte .hg-avatar img{width:100%;height:100%;object-fit:cover}' +
      '.compte .nom{font-size:var(--hg-fs-sm);font-weight:600;color:var(--hg-text-2);max-width:140px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      ':focus-visible{outline:2px solid var(--hg-signal);outline-offset:2px;border-radius:6px}' +
      // Familles (Explorer, Bâtir…) : un bouton par famille, ses pages dans un menu déroulant.
      '.hg-nav{align-self:stretch;margin-left:0}.hg-nav:empty{display:none}' +
      '.fam{position:relative;display:flex;align-items:center}' +
      '.fam-btn{all:unset;cursor:pointer;display:flex;align-items:center;gap:5px;color:var(--hg-text-2);font:500 var(--hg-fs-sm)/1.2 var(--hg-font-ui);padding:8px 10px;border-radius:var(--hg-r-sm);white-space:nowrap;transition:color var(--hg-t-fast),background var(--hg-t-fast)}' +
      '.fam-btn svg{width:12px;height:12px;opacity:.6;transition:transform var(--hg-t-fast)}' +
      '.fam-btn:hover,.fam-btn[aria-expanded="true"]{color:var(--hg-text);background:var(--hg-surface-hover)}' +
      '.fam-btn[aria-expanded="true"] svg{transform:rotate(180deg)}' +
      '.fam-btn.ici{color:var(--hg-accent)}' +
      '.fam-pop{position:absolute;top:100%;left:-6px;z-index:60;width:330px;margin-top:-1px;padding:6px;border-radius:var(--hg-r-md);' +
        'background:var(--hg-bg-1);border:1px solid var(--hg-line-strong);box-shadow:0 18px 40px rgba(0,0,0,.45)}' +
      '.fam-pop[hidden]{display:none}' +
      '.fam-pop a{display:grid;grid-template-columns:30px 1fr;gap:2px 10px;align-items:center;padding:8px 10px;border-radius:var(--hg-r-sm);color:var(--hg-text)}' +
      '.fam-pop a:hover,.fam-pop a:focus-visible{background:var(--hg-surface-hover)}' +
      '.fam-pop a[aria-current]{background:var(--hg-surface);box-shadow:inset 2px 0 0 var(--hg-accent)}' +
      '.fam-pop .ico{grid-row:span 2;width:30px;height:30px;display:grid;place-items:center;border-radius:8px;background:var(--hg-surface);color:var(--hg-accent)}' +
      '.fam-pop .ico svg{width:17px;height:17px}' +
      '.fam-pop b{font-weight:600;font-size:var(--hg-fs-sm)}' +
      '.fam-pop small{font-size:.72rem;color:var(--hg-text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '.fam-pop a.off{opacity:.45;pointer-events:none}.fam-pop a.off b::after{content:" · en travaux";font-weight:400;color:var(--hg-text-3)}' +
      // L'en-tête s'encombre vite : sous 1400 px la recherche se réduit à sa loupe,
      // sous 1280 px le fil d'Ariane laisse la place aux familles.
      '@media (max-width:1400px){.sub{display:none}.hg-kbd-btn{min-width:0}.hg-kbd-btn .lbl,.hg-kbd-btn kbd{display:none}.compte .nom{display:none}.compte{padding:3px}}' +
      '@media (max-width:1280px){.where{display:none}}' +
      // Page qui garde un bouton à elle dans l'en-tête (ex. analytics) : les familles cèdent la place plus tôt.
      '.where{overflow:hidden}.hg-crumb b{min-width:0}' +
      '@media (max-width:1500px){.avec-actions .where{display:none}}' +
      // Trois thèmes : sur une page qui garde son bouton dans l'en-tête, la bascule passe en icônes seules
      // (sinon 36 px de débordement à 1 290 px et 91 px à 1 440 px sur l'Œil du Mentat).
      '@media (max-width:1600px){.avec-actions .hg-theme-switch button{font-size:0;gap:0;padding:6px 10px}}' +
      '@media (max-width:1240px){.avec-actions .hg-nav{display:none}.avec-actions .where{display:flex}}' +
      '@media (max-width:1100px){.where{display:flex}}' +
      '@media (max-width:1100px){.sub{display:none}.hg-kbd-btn{min-width:0}.hg-kbd-btn .lbl,.hg-kbd-btn kbd{display:none}.compte .nom{display:none}.compte{padding:3px}}' +
      '@media (max-width:760px){.hg-brand span{display:none}.where{padding-left:var(--hg-s3)}.hg-crumb .racine,.hg-crumb .sep{display:none}}' +
      '@media (max-width:520px){.bar{gap:var(--hg-s3)}.hg-brand img{height:28px}.hg-kbd-btn{display:none}.hg-theme-switch button{font-size:0;gap:0;padding:6px 8px}}';
    var src = null;
    for (var i = 0; i < document.styleSheets.length; i++) {
      var s = document.styleSheets[i];
      if (s.href && /hg-design\.css(\?|$)/.test(s.href)) { src = s; break; }
    }
    if (src && 'adoptedStyleSheets' in shadow) {
      try {
        var txt = [].map.call(src.cssRules, function (r) { return r.type === 5 ? '' : r.cssText; }).join('\n'); // 5 = @font-face
        var sh = new CSSStyleSheet();
        sh.replaceSync(txt + '\n' + CSS_LOCAL);
        shadow.adoptedStyleSheets = [sh];
        return;
      } catch (e) { /* repli plus bas */ }
    }
    shadow.innerHTML = '<link rel="stylesheet" href="' + ROOT + 'hg-design.css"><style>' + CSS_LOCAL + '</style>';
  }

  // ---------- 3. Rendu ----------
  function build() {
    var h = host();
    if (h.shadowRoot) return;
    var before = h.getBoundingClientRect().height;

    // Les éléments à garder visibles passent dans la zone d'actions (slot).
    [].forEach.call(h.querySelectorAll('[data-hg-garder]'), function (el) {
      el.setAttribute('slot', 'actions');
      if (el.parentNode !== h) h.appendChild(el);
    });

    var shadow = h.attachShadow({ mode: 'open' });
    sheetFor(shadow);

    var user = ls('user') || '';
    var titre = me.dataset.titre || '';
    var sous = me.dataset.sousTitre || '';
    var wrap = document.createElement('div');
    wrap.className = 'bar';
    wrap.innerHTML =
      '<a class="hg-brand" href="' + ROOT + 'menu.html" aria-label="Portail des Havres Gris">' +
        '<img class="logo-sable" src="' + ROOT + 'images/logoguilde_entete.webp" alt="">' +
        '<img class="logo-givre" src="' + ROOT + 'images/logoguilde_givre_entete.webp" alt="">' +
        '<img class="logo-cendre" src="' + ROOT + 'images/logoguilde_cendre_entete.webp" alt="">' +
        '<span><b>HAVRES GRIS</b><small>Portail de guilde</small></span>' +
      '</a>' +
      '<div class="where">' +
        '<nav class="hg-crumb" aria-label="Fil d\'Ariane"><a class="racine" href="' + ROOT + 'menu.html">Portail</a><span class="sep">›</span><b class="titre">' + esc(titre) + '</b></nav>' +
        (sous ? '<div class="sub">' + esc(sous) + '</div>' : '') +
      '</div>' +
      '<nav class="hg-nav" aria-label="Sections du portail"></nav>' +
      '<div class="hg-header-end">' +
        '<div class="actions"><slot name="actions"></slot></div>' +
        '<button class="hg-kbd-btn" type="button" aria-label="Aller à une page (Ctrl K)">' + ICON.search + '<span class="lbl">Aller à…</span><kbd>Ctrl K</kbd></button>' +
        '<div class="hg-theme-switch" role="group" aria-label="Thème du site">' +
          '<button type="button" data-set-theme="sable" aria-label="Thème Sable (désert)">' + ICON.sun + 'Sable</button>' +
          '<button type="button" data-set-theme="givre" aria-label="Thème Givre (Fosse Polaire)">' + ICON.snow + 'Givre</button>' +
          '<button type="button" data-set-theme="cendre" aria-label="Thème Cendre (l\'Empire)">' + ICON.ash + 'Cendre</button>' +
        '</div>' +
        '<a class="compte" href="' + ROOT + 'account.html" aria-label="Mon compte">' + avatar(user) + '<span class="nom">' + esc(user || 'Compte') + '</span></a>' +
      '</div>';
    shadow.appendChild(wrap);
    if (h.querySelector('[slot="actions"]')) wrap.classList.add('avec-actions');

    // L'hôte garde la GÉOMÉTRIE de l'ancien en-tête (position, hauteur, z-index,
    // règles mobiles de la page) ; on neutralise seulement son habillage.
    var st = h.style;
    st.setProperty('display', 'flex', 'important');
    st.setProperty('align-items', 'stretch', 'important');
    st.setProperty('padding', '0', 'important');
    st.setProperty('background', 'none', 'important');
    st.setProperty('border', '0', 'important');
    st.setProperty('box-shadow', 'none', 'important');
    st.viewTransitionName = 'hg-header';
    // Hauteur dictée par le contenu (h1 + boutons) : elle s'effondrerait sans lui.
    var after = h.getBoundingClientRect().height;
    if (before > 0 && after < before - 1) st.minHeight = Math.round(before) + 'px';
    if (!h.getAttribute('role') && h.tagName !== 'HEADER') h.setAttribute('role', 'banner');

    // Thème : reflet sur l'hôte (pour les règles :host([data-theme])) + boutons
    function sync() {
      var t = /^(givre|cendre)$/.test(html.dataset.theme) ? html.dataset.theme : 'sable';
      h.setAttribute('data-theme', t);
      [].forEach.call(shadow.querySelectorAll('[data-set-theme]'), function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-set-theme') === t));
      });
    }
    sync();
    document.addEventListener('hg:theme', sync);
    shadow.addEventListener('click', function (e) {
      var b = e.target.closest('[data-set-theme]');
      if (b && window.HG) HG.setTheme(b.getAttribute('data-set-theme'), { x: e.clientX, y: e.clientY });
      if (e.target.closest('.hg-kbd-btn') && window.HG && HG.openPalette) HG.openPalette();
    });

    pagesEtTitre(shadow);
  }

  // Même avatar que l'ancien widget compte : image choisie dans Mon Compte, sinon initiale sur teinte stable.
  // account_api.php enregistre un chemin RELATIF à la racine (« avatars/u_…png ») : on le préfixe de ROOT
  // pour qu'il marche aussi depuis un sous-dossier (jeux/, epice/, bd/). Les URL https (Discord) passent telles quelles.
  function avatar(u) {
    var img = ls('avatar'), src = '';
    if (img && /^https:\/\//.test(img)) src = img;
    else if (img && /^avatars\/[^"'<>\\]+$/.test(img) && img.indexOf('..') < 0) src = ROOT + img;
    if (src) return '<span class="hg-avatar"><img src="' + esc(src) + '" alt=""></span>';
    var hsh = 0;
    for (var i = 0; i < u.length; i++) hsh = ((hsh << 5) - hsh) + u.charCodeAt(i);
    return '<span class="hg-avatar" style="background:hsl(' + (Math.abs(hsh) % 360) + ',55%,32%)">' + esc((u.charAt(0) || '?').toUpperCase()) + '</span>';
  }

  // ---------- 4. Registre des pages : titre + liste de la palette Ctrl K ----------
  function loadPages(cb) {
    if (window.MENU_PAGES) return cb(window.MENU_PAGES);
    var s = document.createElement('script');
    s.src = ROOT + 'pages.js';
    s.onload = function () { cb(window.MENU_PAGES || []); };
    s.onerror = function () { cb([]); };
    document.head.appendChild(s);
  }

  function pagesEtTitre(shadow) {
    loadPages(function (pages) {
      var p = null;
      for (var i = 0; i < pages.length; i++) if (pages[i].key === KEY) p = pages[i];
      var t = shadow.querySelector('.titre');
      if (!t.textContent) t.textContent = p ? p.title : (KEY === 'compte' ? 'Mon Compte' : 'Accueil');
      if (!me.dataset.titre && p) document.title = document.title || p.title;

      // Palette : mêmes règles que le menu. Admin = tout ; joueur = pages ouvertes,
      // ou accordées nominativement ; « en travaux » visibles mais grisées ; « pas
      // active » absentes. Sans réponse du serveur : seulement les pages sans état.
      var admin = ls('role') === 'admin', moi = (ls('user') || '').toLowerCase();
      function publier(settings) {
        var etats = (settings && settings.pages) || {}, acces = (settings && settings.pages_access) || {};
        var liste = [];
        pages.forEach(function (q) {
          var etat = etats[q.key] || q.defaut || 'open';
          var permis = (acces[q.key] || []).some(function (u) { return String(u).toLowerCase() === moi; });
          if (!admin && !permis && etat === 'hidden') return;
          liste.push({ key: q.key, groupe: q.groupe, title: q.title, desc: q.desc, icon: q.icon, href: ROOT + q.href, off: !admin && !permis && etat === 'wip' });
        });
        familles(shadow, liste, p && p.groupe);
        liste.push({ title: 'Mon Compte', desc: 'Profil, préférences et administration.', href: ROOT + 'account.html',
          icon: '<path d="M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z"/>' });
        window.HG_PAGES = liste;
      }
      if (admin) return publier(null);
      fetch(ROOT + 'save.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'getSettings' }) })
        .then(function (r) { return r.json(); })
        .then(publier)
        .catch(function () { publier({ pages: {} }); });
    });
  }

  // ---------- 5. Familles : Explorer, Bâtir, La guilde, Détente ----------
  // Mêmes familles et même ordre que les tuiles de l'accueil (champ `groupe` de
  // pages.js), mêmes droits que la palette. La famille de la page courante est
  // soulignée. Clic ou survol pour ouvrir, Échap ou clic ailleurs pour fermer.
  var FAMILLES = [['explorer', 'Explorer'], ['batir', 'Bâtir'], ['guilde', 'La guilde'], ['detente', 'Détente'], ['', 'Et aussi']];
  var CHEVRON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m6 9 6 6 6-6"/></svg>';

  function familles(shadow, liste, ici) {
    var nav = shadow.querySelector('.hg-nav');
    if (!nav) return;
    var connus = FAMILLES.map(function (f) { return f[0]; });
    nav.innerHTML = FAMILLES.map(function (f) {
      var pages = liste.filter(function (q) {
        var g = q.groupe || '';
        return f[0] ? g === f[0] : connus.indexOf(g) < 0;
      });
      if (!pages.length) return '';
      return '<div class="fam">' +
        '<button type="button" class="fam-btn' + (f[0] && f[0] === ici ? ' ici' : '') + '" aria-expanded="false" aria-controls="fam-' + (f[0] || 'autres') + '">' + esc(f[1]) + CHEVRON + '</button>' +
        '<div class="fam-pop" id="fam-' + (f[0] || 'autres') + '" hidden>' +
        pages.map(function (q) {
          return '<a href="' + esc(q.href) + '"' + (q.key === KEY ? ' aria-current="page"' : '') +
            (q.off ? ' class="off" tabindex="-1" aria-disabled="true"' : '') + '>' +
            '<span class="ico"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + (q.icon || '') + '</svg></span>' +
            '<b>' + esc(q.title) + '</b><small>' + esc(q.desc || '') + '</small></a>';
        }).join('') +
        '</div></div>';
    }).join('');

    var minuteur = null;
    function fermer(sauf) {
      [].forEach.call(nav.querySelectorAll('.fam-btn'), function (b) {
        if (b === sauf) return;
        b.setAttribute('aria-expanded', 'false');
        b.nextElementSibling.hidden = true;
      });
    }
    function ouvrir(b) {
      fermer(b);
      b.setAttribute('aria-expanded', 'true');
      b.nextElementSibling.hidden = false;
    }
    var survol = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
    [].forEach.call(nav.querySelectorAll('.fam'), function (fam) {
      var b = fam.querySelector('.fam-btn');
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-expanded') === 'true') fermer(); else ouvrir(b);
      });
      b.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); ouvrir(b); var a = fam.querySelector('.fam-pop a:not(.off)'); if (a) a.focus(); }
      });
      if (survol) {
        fam.addEventListener('mouseenter', function () { clearTimeout(minuteur); ouvrir(b); });
        fam.addEventListener('mouseleave', function () { clearTimeout(minuteur); minuteur = setTimeout(fermer, 220); });
      }
      fam.querySelector('.fam-pop').addEventListener('keydown', function (e) {
        var liens = [].slice.call(fam.querySelectorAll('.fam-pop a:not(.off)'));
        var i = liens.indexOf(shadow.activeElement);
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          var n = liens[(i + (e.key === 'ArrowDown' ? 1 : liens.length - 1)) % liens.length];
          if (n) n.focus();
        }
      });
    });
    nav.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var ouvert = nav.querySelector('.fam-btn[aria-expanded="true"]');
      if (ouvert) { fermer(); ouvert.focus(); }
    });
    // Clic ailleurs (dans la page ou dans l'en-tête) : on referme.
    document.addEventListener('click', function (e) {
      var chemin = e.composedPath ? e.composedPath() : [];
      if (chemin.indexOf(nav) < 0) fermer();
    });
    nav.addEventListener('focusout', function (e) {
      if (!e.relatedTarget || !nav.contains(e.relatedTarget)) fermer();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
