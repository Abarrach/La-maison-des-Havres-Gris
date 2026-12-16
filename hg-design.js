/* =====================================================================
   HAVRES GRIS — hg-design.js   (socle commun, lot 1)

   À charger dans le <head>, SANS defer, juste après hg-design.css :
     <link rel="stylesheet" href="hg-design.css"><script src="hg-design.js"></script>

   - Thème Sable / Givre / Cendre : lu AVANT le premier rendu (pas de flash),
     mémorisé PAR NAVIGATEUR dans localStorage « hg-theme » (Sable par
     défaut), forçable pour un essai par ?theme=givre (non mémorisé).
     Événement « hg:theme » sur document à chaque bascule (detail = thème).
   - Touche T = thème suivant (Sable → Givre → Cendre), sauf dans un champ de saisie. Une page qui
     se sert déjà de T (le constructeur : vue pleine) la coupe avec
     <html data-hg-keys="off">.
   - Bascule animée : front circulaire qui part du bouton cliqué
     (View Transitions API ; repli instantané si le navigateur ne l'a pas).
   - Particules d'ambiance : grains de sable portés par le vent / neige / cendre et braises.
   - Apparition au défilement, inclinaison 3D des tuiles, compteurs.
   - Palette de commandes Ctrl+K (liste fournie par window.HG_PAGES).
   Tout est coupé si l'utilisateur demande « mouvement réduit ».
   ===================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  var qs = new URLSearchParams(location.search);
  var KEY = 'hg-theme';
  var THEMES = ['sable', 'givre', 'cendre'];

  // 1. Thème appliqué immédiatement (le script est chargé dans <head>)
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {} // navigation privée stricte : on reste en Sable
  var initial = qs.get('theme') || saved || 'sable';
  if (THEMES.indexOf(initial) < 0) initial = 'sable';
  root.dataset.theme = initial;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function setTheme(t, origin) {
    if (THEMES.indexOf(t) < 0 || t === root.dataset.theme) return;
    var apply = function () {
      root.dataset.theme = t;
      try { localStorage.setItem(KEY, t); } catch (e) {}
      syncButtons();
      document.dispatchEvent(new CustomEvent('hg:theme', { detail: t }));
    };
    if (!document.startViewTransition || reduce) { apply(); return; }
    var x = origin ? origin.x : innerWidth / 2, y = origin ? origin.y : 0;
    var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('hg-vt-theme');
    var vt = document.startViewTransition(apply);
    vt.finished.then(function () { root.classList.remove('hg-vt-theme'); }, function () { root.classList.remove('hg-vt-theme'); });
    // Bascule pendant le fondu d'arrivée d'une page : le navigateur abandonne l'animation
    // (« Page already revealed »). Promesse rejetée à intercepter, et thème appliqué quand même.
    vt.updateCallbackDone.catch(function () { if (root.dataset.theme !== t) apply(); });
    vt.ready.then(function () {
      root.animate(
        { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 900, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' }
      );
    }).catch(function () {});
  }
  function syncButtons() {
    document.querySelectorAll('[data-set-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.setTheme === root.dataset.theme));
    });
  }
  window.HG = { setTheme: setTheme, theme: function () { return root.dataset.theme; }, themes: THEMES.slice() };

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-set-theme]');
    if (b) setTheme(b.dataset.setTheme, { x: e.clientX, y: e.clientY });
  });
  // Raccourci clavier : T bascule le thème (hors champ de saisie)
  document.addEventListener('keydown', function (e) {
    if (root.dataset.hgKeys === 'off' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !e.key) return;
    var a = document.activeElement;
    if (a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable)) return;
    if (e.key.toLowerCase() === 't') {
      var b = document.querySelector('.hg-theme-switch'); var rc = b ? b.getBoundingClientRect() : null;
      setTheme(THEMES[(THEMES.indexOf(root.dataset.theme) + 1) % THEMES.length], rc ? { x: rc.left + rc.width / 2, y: rc.top + rc.height / 2 } : null);
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    syncButtons();
    particles();
    reveal();
    tilt();
    counters();
    palette();
  });

  // 2. Particules — sable : grains horizontaux en rafales ; givre : flocons qui tombent en oscillant ;
  //    cendre : paillettes grises qui descendent en vrillant, et de rares braises cramoisies qui montent
  function particles() {
    if (reduce) return;
    var c = document.getElementById('hg-particles'); if (!c) return;
    var ctx = c.getContext('2d'), W, H, dpr = Math.min(devicePixelRatio || 1, 2), P = [], t = 0;
    function size() { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function seed() {
      var th = root.dataset.theme;
      P = []; var n = Math.round(W * H / (th === 'givre' ? 9000 : th === 'cendre' ? 11000 : 6500));
      for (var i = 0; i < n; i++) P.push({ x: Math.random() * W, y: Math.random() * H, z: Math.random(), p: Math.random() * 6.28, b: Math.random() < .06 });
    }
    function frame() {
      t += 1; ctx.clearRect(0, 0, W, H);
      var givre = root.dataset.theme === 'givre', cendre = root.dataset.theme === 'cendre';
      var gust = givre || cendre ? 0 : (Math.sin(t / 240) * .5 + .5) * 2.2;
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        if (cendre) {
          if (p.b) { // braise : monte lentement, vacille, s'éteint et renaît en bas
            p.y -= .25 + p.z * .5; p.x += Math.sin(t / 50 + p.p) * .3;
            if (p.y < -6) { p.y = H + 6; p.x = Math.random() * W; }
            var f = .35 + .35 * Math.sin(t / 14 + p.p * 3);
            ctx.fillStyle = 'rgba(236,52,64,' + (f * (.4 + p.z * .6)) + ')';
            ctx.shadowColor = 'rgba(216,36,58,.9)'; ctx.shadowBlur = 6;
            ctx.beginPath(); ctx.arc(p.x, p.y, .8 + p.z * 1.2, 0, 6.28); ctx.fill();
            ctx.shadowBlur = 0;
          } else { // cendre : paillette plate qui tourne sur elle-même en tombant de biais
            p.y += .12 + p.z * .45; p.x -= .1 + p.z * .25 + Math.sin(t / 120 + p.p) * .2;
            if (p.y > H + 6 || p.x < -6) { p.y = -6; p.x = Math.random() * (W + 80); }
            var s = 1 + p.z * 2.4, a = t / 40 + p.p;
            ctx.fillStyle = 'rgba(205,198,188,' + (.1 + p.z * .38) + ')';
            ctx.beginPath(); ctx.ellipse(p.x, p.y, s, s * Math.abs(Math.cos(a)) * .55 + .3, a * .5, 0, 6.28); ctx.fill();
          }
        } else if (givre) {
          p.y += .25 + p.z * .9; p.x += Math.sin(t / 90 + p.p) * .35 * p.z;
          if (p.y > H + 4) { p.y = -4; p.x = Math.random() * W; }
          var r = .6 + p.z * 1.8;
          ctx.fillStyle = 'rgba(225,245,255,' + (.18 + p.z * .55) + ')';
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.28); ctx.fill();
          if (p.z > .93 && Math.sin(t / 20 + p.p) > .9) { // scintillement de cristal
            ctx.strokeStyle = 'rgba(200,240,255,.7)'; ctx.lineWidth = .6;
            ctx.beginPath(); ctx.moveTo(p.x - 4, p.y); ctx.lineTo(p.x + 4, p.y); ctx.moveTo(p.x, p.y - 4); ctx.lineTo(p.x, p.y + 4); ctx.stroke();
          }
        } else {
          p.x += (.4 + p.z * 1.6) * (1 + gust); p.y += Math.sin(t / 60 + p.p) * .15 + .05;
          if (p.x > W + 10) { p.x = -10; p.y = Math.random() * H; }
          ctx.strokeStyle = 'rgba(240,190,120,' + (.08 + p.z * .35) + ')'; ctx.lineWidth = .5 + p.z * 1.1;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (2 + p.z * 6) * (1 + gust * .6), p.y - .3); ctx.stroke();
        }
      }
    }
    size(); seed(); frame(); // une première image même si requestAnimationFrame ne tourne pas
    (function loop() { if (!document.hidden) frame(); requestAnimationFrame(loop); })();
    addEventListener('resize', function () { size(); seed(); });
    document.addEventListener('hg:theme', function () { seed(); frame(); });
  }

  // Les éléments ajoutés après le chargement (tuiles rendues depuis un fetch…) passent
  // par HG.scan(conteneur) : sans lui, un .hg-reveal ajouté plus tard resterait invisible.
  // Chaque élément n'est pris en charge qu'une fois (data-hg-vu / data-hg-tilt).
  function nouveaux(root, sel, marque) {
    return [].slice.call((root || document).querySelectorAll(sel)).filter(function (el) {
      if (el.hasAttribute(marque)) return false; el.setAttribute(marque, ''); return true;
    });
  }

  // 3. Apparition progressive des blocs .hg-reveal
  var io = null;
  function reveal(root) {
    var els = nouveaux(root, '.hg-reveal', 'data-hg-vu');
    var show = function (el) { el.classList.add('in'); };
    if (reduce || !('IntersectionObserver' in window)) { els.forEach(show); return; }
    io = io || new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight) requestAnimationFrame(function () { show(el); }); else io.observe(el);
    });
    setTimeout(function () { els.forEach(function (el) { if (el.getBoundingClientRect().top < innerHeight) show(el); }); }, 600);
  }

  // 4. Inclinaison 3D + reflet qui suit le pointeur (.hg-tilt)
  function tilt(root) {
    if (reduce) return;
    nouveaux(root, '.hg-tilt', 'data-hg-tilt').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--rx', ((.5 - py) * 7).toFixed(2) + 'deg');
        el.style.setProperty('--ry', ((px - .5) * 9).toFixed(2) + 'deg');
        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }

  // 5. Compteurs [data-count] (montée rapide à l'apparition)
  function counters() {
    document.querySelectorAll('[data-count]').forEach(function (el) { animateCount(el); });
  }
  function animateCount(el) {
    var to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
    var fmt = function (v) { return v.toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }); };
    if (reduce) { el.textContent = fmt(to); return; }
    var t0 = performance.now(), D = 900;
    el.textContent = fmt(to); // valeur juste tout de suite (si rAF ne tourne pas)
    requestAnimationFrame(function step(now) {
      var k = Math.min(1, (now - t0) / D); k = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(to * k);
      if (k < 1) requestAnimationFrame(step);
    }); // pas d'appel synchrone : sans rAF, la valeur finale reste affichée
  }
  window.HG.count = animateCount;
  window.HG.scan = function (root) { reveal(root); tilt(root); };

  // 6. Palette de commandes (Ctrl+K)
  function palette() {
    var wrap = document.createElement('div'); wrap.className = 'hg-palette'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-label', 'Aller à une page');
    wrap.innerHTML = '<div class="hg-panel hg-reticle hg-palette-box"><input placeholder="Aller à… (carte, optimiseur, sortie…)" aria-label="Rechercher une page"><div class="hg-palette-list"></div></div>';
    document.body.appendChild(wrap);
    var input = wrap.querySelector('input'), list = wrap.querySelector('.hg-palette-list'), sel = 0, cur = [];
    var norm = function (s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
    function render() {
      var q = norm(input.value);
      var pages = window.HG_PAGES || [];
      cur = pages.filter(function (p) { return !q || norm(p.title + ' ' + p.desc + ' ' + (p.groupe || '')).indexOf(q) >= 0; });
      sel = Math.min(sel, Math.max(0, cur.length - 1));
      list.innerHTML = cur.map(function (p, i) {
        return '<div class="hg-palette-item' + (i === sel ? ' sel' : '') + (p.off ? ' off' : '') + '" data-i="' + i + '"><svg viewBox="0 0 24 24">' + p.icon + '</svg><div><b>' + p.title + '</b><span>' + (p.off ? 'En travaux — ' : '') + p.desc + '</span></div></div>';
      }).join('') || '<div class="hg-palette-item">Aucune page</div>';
    }
    function open() { wrap.classList.add('open'); input.value = ''; sel = 0; render(); setTimeout(function () { input.focus(); }, 10); }
    function close() { wrap.classList.remove('open'); }
    function go(i) { var p = cur[i]; if (p && !p.off) location.href = p.href; }
    window.HG.openPalette = open;
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); wrap.classList.contains('open') ? close() : open(); }
      else if (wrap.classList.contains('open')) {
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowDown') { sel = Math.min(cur.length - 1, sel + 1); render(); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); render(); e.preventDefault(); }
        else if (e.key === 'Enter') go(sel);
      }
    });
    input.addEventListener('input', function () { sel = 0; render(); });
    list.addEventListener('click', function (e) { var it = e.target.closest('[data-i]'); if (it) go(+it.dataset.i); });
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    document.querySelectorAll('[data-open-palette]').forEach(function (b) { b.addEventListener('click', open); });
  }
})();
