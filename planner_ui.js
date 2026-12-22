/* ==========================================================================
   planner_ui.js — Interface de la refonte du Constructeur de Base (2026-12)

   Ce fichier HABILLE le planner, il ne calcule rien : le moteur (base_planner.js) prévient
   par des événements `bp:*` sur document, et expose window.__bp pour les quelques actions
   dont l'interface a besoin. Si ce fichier manque, le planner fonctionne toujours (sans
   accueil ni visite) : pas de dépendance dure dans ce sens-là.

   - Panneaux : palette repliable (P), tiroir de filtres, menus, pastille Fief, panneau de
     la pièce sélectionnée qui n'apparaît qu'à la sélection.
   - Accueil (1re visite, ou sans brouillon) : base d'exemple qui tourne en fond, choix
     d'entrée, galerie (exemples + plans montrés par la guilde).
   - Brouillon automatique dans le navigateur (localStorage), repris au retour.
   - Amorce sur scène vide, ligne d'état pendant la pose, pièces récentes (1–9), notifications.
   - Aperçu 3D au survol de la palette ; clic droit = épingler une pièce dans la barre 1–9.
   - Visite guidée : six étapes qui ATTENDENT l'action réelle du joueur.

   Classique (pas un module) et chargé en `defer` AVANT base_planner.js : les écouteurs
   bp:* sont donc en place quand le moteur émet `bp:pret`.
   ========================================================================== */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const on = (nom, fn) => document.addEventListener('bp:' + nom, e => { try { fn(e.detail || {}); } catch (err) { console.warn('[planner_ui] bp:' + nom, err); } });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MOINS_D_ANIM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ls = {
    get(k, def) { try { const v = localStorage.getItem(k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const CLES = {
    brouillon: 'bp_brouillon', precedent: 'bp_brouillon_precedent', vu: 'bp_accueil_vu',
    visite: 'bp_visite_faite', palette: 'bp_palette_repliee', recents: 'bp_recents', epingles: 'bp_epingles',
    amorce: 'bp_amorce_vue',
  };
  // Édition publique (planner-standalone) : pas de serveur → ni « Mes plans » ni galerie de la guilde.
  const EDITION_SITE = !!document.getElementById('btn-my-plans');
  // Le plan demandé par l'URL passe avant l'accueil et le brouillon (lu AVANT que le moteur nettoie l'URL).
  const PLAN_DANS_URL = /[?&]plan=/.test(location.search) || /(^#|&)p=/.test(location.hash);

  let layout, bp = null;
  let accueilOuvert = false, visiteEnCours = null, demoEnCours = false;
  // chargeUi : un chargement lancé par l'interface elle-même (démo, exemple, brouillon repris).
  // Tout AUTRE chargement (Mes plans, import, lien) remplace le plan affiché : son brouillon
  // passe d'abord en « précédent » pour ne pas être écrasé par l'enregistrement automatique.
  let chargeUi = false;
  let resetBrut = () => window.bpResetPlan && window.bpResetPlan();
  function appliquer(data) { chargeUi = true; try { window.bpApplyPlanData(data); } finally { chargeUi = false; } }

  // ======================================================================
  // NOTIFICATIONS
  // ======================================================================
  function toast(html, type, duree) {
    const box = $('#bp-toasts');
    if (!box) return;
    const t = document.createElement('div');
    t.className = 'bp-toast' + (type ? ' ' + type : '');
    t.innerHTML = html;
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => { t.classList.add('sort'); setTimeout(() => t.remove(), 260); }, duree || 2600);
    return t;
  }

  // ======================================================================
  // PANNEAUX : palette, filtres, menus, fief, sélection
  // ======================================================================
  function initPanneaux() {
    layout = $('#bp-layout');
    if (!layout) return;

    // Palette repliable (mémorisée)
    const replier = v => {
      layout.classList.toggle('bp-palette-repliee', v);
      ls.set(CLES.palette, v);
    };
    replier(!!ls.get(CLES.palette, false) && innerWidth > 900);
    if (innerWidth <= 900) layout.classList.add('bp-palette-repliee');
    $('#bp-palette-replier')?.addEventListener('click', () => replier(true));
    $('#bp-palette-ouvrir')?.addEventListener('click', () => replier(false));
    window.bpPalette = replier;

    // Tiroir de filtres + pastille du nombre de filtres actifs
    const btnF = $('#bp-filtres-btn'), tiroir = $('#bp-filtres-tiroir');
    btnF?.addEventListener('click', () => {
      tiroir.hidden = !tiroir.hidden;
      btnF.setAttribute('aria-expanded', String(!tiroir.hidden));
    });
    const majFiltres = () => {
      const n = ($('.bp-faction-pill.active[data-faction]:not([data-faction=""])') ? 1 : 0) + ($('#bp-category-select')?.value ? 1 : 0);
      const badge = $('#bp-filtres-nb');
      if (badge) { badge.hidden = !n; badge.textContent = n; }
    };
    $('#bp-faction-filters')?.addEventListener('click', () => setTimeout(majFiltres, 0));
    $('#bp-category-select')?.addEventListener('change', majFiltres);

    // Menus déroulants (un seul ouvert à la fois ; clic dehors / Échap pour fermer)
    const fermerMenus = sauf => $$('.bp-menu-pop').forEach(m => {
      if (m === sauf) return;
      m.hidden = true;
      m.parentElement.querySelector('.bp-menu-btn')?.setAttribute('aria-expanded', 'false');
    });
    $$('.bp-menu').forEach(menu => {
      const btn = menu.querySelector('.bp-menu-btn'), pop = menu.querySelector('.bp-menu-pop');
      if (!btn || !pop) return;
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const ouvrir = pop.hidden;
        fermerMenus();
        fermerFief();
        pop.hidden = !ouvrir;
        btn.setAttribute('aria-expanded', String(ouvrir));
      });
      // Le zoom se répète : son menu reste ouvert ; les autres choix le referment.
      pop.addEventListener('click', e => {
        const it = e.target.closest('.bp-menu-item');
        if (it && !/^tool-zoom-/.test(it.id)) setTimeout(() => fermerMenus(), 60);
      });
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.bp-menu')) fermerMenus();
      if (!e.target.closest('#bp-fief-pop, #bp-fief-pill')) fermerFief();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { fermerMenus(); fermerFief(); } });

    // Pastille Fief → popover (blocs, pieux, hauteur)
    const pill = $('#bp-fief-pill'), pop = $('#bp-fief-pop');
    function fermerFief() { if (pop && !pop.hidden) { pop.hidden = true; pill?.setAttribute('aria-expanded', 'false'); } }
    pill?.addEventListener('click', e => {
      e.stopPropagation();
      fermerMenus();
      pop.hidden = !pop.hidden;
      pill.setAttribute('aria-expanded', String(!pop.hidden));
    });
    const majFief = () => {
      const blocs = ($('#bp-claim-blocks')?.textContent || '1 / 6').replace(/\s/g, '');
      const haut = ($('#bp-height-range')?.textContent || '').trim();
      const r = $('#bp-fief-resume');
      if (r) r.textContent = blocs;
      // Vocabulaire du jeu : le fief principal + des « extensions de fief » (pas des « blocs »).
      const ext = blocs.replace(/^\s*(\d+)\s*\/\s*(\d+).*$/, (m, n, t) => { const e = +n - 1, max = +t - 1;
        return e ? e + (e > 1 ? ' extensions' : ' extension') + ' de fief sur ' + max : 'aucune extension de fief (' + max + ' possibles)'; });
      if (pill) pill.dataset.tip = 'Fief : ' + ext + (haut ? ' · étages ' + haut : '') + ' — cliquer pour régler';
    };
    ['#bp-claim-blocks', '#bp-height-range'].forEach(sel => {
      const el = $(sel);
      if (el) new MutationObserver(majFief).observe(el, { childList: true, characterData: true, subtree: true });
    });
    majFief();

    // La barre d'outils s'arrête là où commence la barre du plan (largeur variable selon le nom)
    const planbar = $('#bp-planbar');
    if (planbar && window.ResizeObserver) new ResizeObserver(() => layout.style.setProperty('--bp-planbar-w', Math.ceil(planbar.getBoundingClientRect().width) + 'px')).observe(planbar);

    // Barre du plan : nom + état, recopiés depuis le panneau historique (bpRefreshPlanHud)
    const majPlan = () => {
      const nom = ($('#bp-plan-name')?.textContent || 'Nouveau plan').trim();
      const meta = ($('#bp-plan-meta')?.textContent || '');
      const n = bp ? bp.planInfo.pieces : 0;
      const nomEl = $('#bp-planbar-nom'), etatEl = $('#bp-planbar-etat');
      if (nomEl) nomEl.textContent = nom;
      if (!etatEl) return;
      let txt = n + (n > 1 ? ' pièces' : ' pièce'), cls = '';
      if (/Lecture seule/.test(meta)) txt += ' · lecture seule';
      else if (/Enregistré/.test(meta)) { txt += ' · enregistré'; cls = 'ok'; }
      else if (/•/.test(meta)) { txt += ' · non sauvegardé'; cls = 'modifie'; }
      etatEl.textContent = txt;
      etatEl.className = 'bp-planbar-etat' + (cls ? ' ' + cls : '');
    };
    ['#bp-plan-name', '#bp-plan-meta'].forEach(sel => {
      const el = $(sel);
      if (el) new MutationObserver(majPlan).observe(el, { childList: true, characterData: true, subtree: true });
    });
    ['modif', 'charge', 'vide', 'etat', 'pose'].forEach(n => on(n, majPlan));
    window.bpMajBarrePlan = majPlan;

    // Panneau de la pièce sélectionnée : seulement quand il y a une sélection
    on('selection', d => layout.classList.toggle('bp-a-selection', d.nombre > 0));
    $('#bp-panel-fermer')?.addEventListener('click', () => bp && bp.deselectAll());

    $('#bp-recentrer')?.addEventListener('click', () => bp && bp.resetView());

    // Menu du plan : accueil + visite
    $('#bp-ouvrir-accueil')?.addEventListener('click', () => ouvrirAccueil(true));
    // Même geste depuis la barre d'outils (2026-12-19) : le menu ⋯ était trop caché.
    $('#tool-accueil')?.addEventListener('click', () => ouvrirAccueil(true));
    $('#bp-ouvrir-visite')?.addEventListener('click', () => lancerVisite());
    $('#help-lancer-visite')?.addEventListener('click', () => { $('#modal-help')?.classList.remove('open'); lancerVisite(); });

    // Raccourcis ajoutés par la refonte : P (palette), G (grille), 1–9 (pièces récentes)
    document.addEventListener('keydown', e => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (accueilOuvert) return;
      if (e.key === 'p' || e.key === 'P') { replier(!layout.classList.contains('bp-palette-repliee')); return; }
      if (e.key === 'g' || e.key === 'G') { $('#tool-grid')?.click(); return; }
      if (/^[1-9]$/.test(e.key)) {
        const id = emplacements()[+e.key - 1];
        if (id && bp) { bp.setActivePiece(id); e.preventDefault(); }
      }
    });
  }

  // ======================================================================
  // AMORCE (scène vide) — dit quoi faire tant qu'aucune pièce n'est posée
  // ======================================================================
  // Une seule fois (2026-12-19) : à la toute première base vide, et jamais après la visite guidée.
  // Montrée, elle reste jusqu'à la première pièce (ou la croix) pendant cette visite de la page,
  // puis ne revient plus — elle n'est qu'un conseil, rien n'oblige à commencer par une fondation.
  let amorceEnCours = false, arriveeFaite = false;
  function majAmorce() {
    const a = $('#bp-amorce');
    if (!a || !bp) return;
    const vide = bp.planInfo.pieces === 0;
    const permise = amorceEnCours || (!ls.get(CLES.amorce, false) && !ls.get(CLES.visite, false));
    const montrer = arriveeFaite && permise && vide && !bp.activePieceId && !accueilOuvert && !demoEnCours
      && !visiteEnCours && !bp.state.readonly;
    if (montrer && !amorceEnCours) { amorceEnCours = true; ls.set(CLES.amorce, true); }
    a.hidden = !montrer;
  }
  function ouvrirBlueprints() {
    amorceEnCours = false;
    majAmorce();
    $('#tool-gabarit')?.click();
  }
  function prendreCategorie(cat) {
    if (window.bpPalette) window.bpPalette(false);
    // Onglet Structures, puis catégorie dans le tiroir de filtres (ouvert pour qu'on voie le filtre)
    $('.bp-mode-tab[data-tab="structures"]')?.click();
    const sel = $('#bp-category-select');
    if (sel) { sel.value = cat; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    const tiroir = $('#bp-filtres-tiroir');
    if (tiroir) { tiroir.hidden = false; $('#bp-filtres-btn')?.setAttribute('aria-expanded', 'true'); }
    const liste = $('#bp-piece-list');
    if (liste) liste.scrollTop = 0;
  }
  // La catégorie « Fondations » du catalogue range aussi colonnes et piliers (en tête de
  // liste) : on cible la première VRAIE fondation, carrée de préférence.
  const estFondation = id => { const p = bp && bp.piece(id); return !!(p && p.is_foundation); };
  function premiereFondation() {
    const items = $$('#bp-piece-list .bp-piece-item').filter(e => estFondation(e.dataset.pieceId));
    return items.find(e => (bp.piece(e.dataset.pieceId).group || '') === 'Foundation') || items[0] || null;
  }
  function montrerItem(item) {
    if (!item) return;
    item.scrollIntoView({ block: 'center', behavior: MOINS_D_ANIM ? 'auto' : 'smooth' });
    item.classList.remove('bp-piece-montre'); void item.offsetWidth; item.classList.add('bp-piece-montre');
  }
  function montrerCategorie(cat) {
    prendreCategorie(cat);
    setTimeout(() => montrerItem(cat === 'foundations' ? premiereFondation() : $('#bp-piece-list .bp-piece-item')), 80);
  }
  function armerPremiere(cat) {
    prendreCategorie(cat);
    setTimeout(() => {
      const item = cat === 'foundations' ? premiereFondation() : $('#bp-piece-list .bp-piece-item');
      montrerItem(item);
      if (item && bp && bp.activePieceId !== item.dataset.pieceId) item.click();
    }, 80);
  }

  // ======================================================================
  // LIGNE D'ÉTAT DE LA POSE
  // ======================================================================
  let dernierFantome = null, minuterieSolidite = null, cleSolidite = '';
  function rendreEtatPose(f) {
    const box = $('#bp-etat-pose');
    if (!box || !bp) return;
    const id = bp.activePieceId;
    if (!id) { box.hidden = true; return; }
    const piece = bp.piece(id);
    const nom = esc(piece ? (piece.label_fr || piece.id) : id);
    let statut, cls;
    if (!f) {
      // Rien à quoi s'accrocher : on dit À QUEL ÉTAGE on cherche (l'onglet courant), cause la plus
      // fréquente d'un fantôme absent (onglet resté sur un étage vide).
      const z = (bp.state && bp.state.currentFloor) || 0;
      const etage = z === 0 ? 'RDC' : (z > 0 ? 'N' + z : 'S' + (-z));
      statut = 'Rien où l\'accrocher ici · vise une pièce de l\'étage ' + etage + ' ou change d\'étage';
      cls = 'libre';
    }
    else if (f.raison) { statut = '✕ ' + esc(f.raison); cls = 'ko'; }
    else if (f.instable) { statut = '✕ Instable ici'; cls = 'ko'; }
    else if (f.accroche) { statut = '✓ S\'accroche'; cls = 'ok'; }
    else { statut = '● Pose libre'; cls = 'libre'; }
    const cout = bp.cout(id);
    const coutTxt = cout && cout.length
      ? cout.slice(0, 2).map(([m, q]) => q + ' ' + esc(m)).join(' · ') + (cout.length > 2 ? ' …' : '')
      : '';
    const sol = (f && !f.raison) ? '<span class="bp-ep-sep"></span><span class="bp-ep-solid" id="bp-ep-solid">Solidité …</span>' : '';
    const touches = '<span class="bp-ep-sep"></span><span class="bp-ep-touches"><kbd>R</kbd> tourner'
      + (f && f.accroches > 1 ? ' · <kbd>Tab</kbd> autre accroche (' + f.accroches + ')' : '')
      + ' · <kbd>Échap</kbd></span>';
    box.className = 'bp-etat-pose bp-verre ' + cls;
    box.innerHTML = '<span class="bp-ep-nom">' + nom + '</span><span class="bp-ep-sep"></span>'
      + '<span class="bp-ep-statut">' + statut + '</span>'
      + (coutTxt ? '<span class="bp-ep-sep"></span><span class="bp-ep-cout">' + coutTxt + '</span>' : '')
      + sol + touches;
    box.hidden = false;
    if (f && !f.raison) planifierSolidite(f);
  }
  // Solidité prévue : simulation complète du plan → limitée à une fois toutes les 180 ms,
  // et seulement quand la cible change.
  function planifierSolidite(f) {
    const cle = f.pieceId + '|' + Math.round(f.pos.x) + '|' + Math.round(f.pos.y) + '|' + Math.round(f.pos.z) + '|' + f.rotation;
    if (cle === cleSolidite && minuterieSolidite === null) { afficherSolidite(dernierBudget); return; }
    cleSolidite = cle;
    clearTimeout(minuterieSolidite);
    minuterieSolidite = setTimeout(() => {
      minuterieSolidite = null;
      try { dernierBudget = bp.budgetCandidat(f.pieceId, f.pos, f.niveau, f.rotation); }
      catch (e) { dernierBudget = undefined; }
      afficherSolidite(dernierBudget);
    }, 180);
  }
  let dernierBudget;
  function afficherSolidite(b) {
    const el = $('#bp-ep-solid');
    if (!el || b === undefined) return;
    const max = bp.budgetMax || 9;
    if (b === null) { el.innerHTML = 'Solidité <b style="color:var(--hg-danger)">aucune</b> (trop loin d\'une ancre)'; return; }
    const niveau = b >= 4 ? '' : b >= 2 ? ' moyen' : ' faible';
    let jauge = '';
    for (let i = 0; i < max; i++) jauge += '<i class="' + (i < b ? 'on' : '') + '"></i>';
    el.innerHTML = 'Solidité <b>' + b + '/' + max + '</b><span class="bp-ep-jauge' + niveau + '">' + jauge + '</span>';
  }

  // ======================================================================
  // PIÈCES RÉCENTES (touches 1–9) — positions stables, on remplace la plus ancienne
  // ======================================================================
  let recents = [];
  const usage = new Map();
  function noterRecent(id) {
    if (!id) return;
    usage.set(id, Date.now());
    if (!recents.includes(id)) {
      if (recents.length < 9) recents.push(id);
      else {
        let vieux = 0;
        recents.forEach((r, i) => { if ((usage.get(r) || 0) < (usage.get(recents[vieux]) || 0)) vieux = i; });
        recents[vieux] = id;
      }
      ls.set(CLES.recents, recents);
      rendreRecents(id);
    } else rendreRecents();
  }
  // ======================================================================
  // ÉPINGLES — clic droit sur une tuile de la palette (ou de la barre) : la pièce reste
  // en tête de la barre 1–9, sans être chassée par les dernières posées.
  // ======================================================================
  let epingles = [];
  const estEpinglee = id => epingles.includes(id);
  // Barre du bas : les épingles d'abord (dans leur ordre), puis les récentes non épinglées.
  function emplacements() {
    return epingles.concat(recents.filter(id => !epingles.includes(id))).slice(0, 9);
  }
  function basculerEpingle(id) {
    if (!id || !bp || !bp.piece(id)) return;
    const nom = esc(bp.piece(id).label_fr || id);
    if (estEpinglee(id)) {
      epingles = epingles.filter(x => x !== id);
      toast('Pièce désépinglée : <b>' + nom + '</b>', 'info', 1800);
    } else {
      if (epingles.length >= 9) { toast('Neuf pièces déjà épinglées : désépingle-en une (clic droit dans la barre).', 'ko', 3200); return; }
      epingles.push(id);
      toast('Pièce épinglée : <b>' + nom + '</b> (touche <kbd>' + epingles.length + '</kbd>)', 'ok', 2200);
    }
    ls.set(CLES.epingles, epingles);
    rendreRecents(estEpinglee(id) ? id : null);
    majCarteEpingle();
  }

  function rendreRecents(nouveau) {
    const box = $('#bp-recents');
    if (!box || !bp) return;
    recents = recents.filter(id => bp.piece(id));
    epingles = epingles.filter(id => bp.piece(id));
    const liste = emplacements();
    box.hidden = !liste.length;
    box.innerHTML = '';
    liste.forEach((id, i) => {
      const p = bp.piece(id);
      const epi = estEpinglee(id);
      if (i > 0 && !epi && estEpinglee(liste[i - 1])) box.insertAdjacentHTML('beforeend', '<span class="bp-recents-sep"></span>');
      const b = document.createElement('button');
      b.className = 'bp-recent' + (epi ? ' epingle' : '') + (bp.activePieceId === id ? ' active' : '') + (id === nouveau && !MOINS_D_ANIM ? ' arrive' : '');
      b.dataset.tip = (p.label_fr || id) + ' — touche ' + (i + 1) + (epi ? ' · épinglée (clic droit : désépingler)' : ' · clic droit : épingler');
      b.innerHTML = '<span class="bp-recent-num">' + (i + 1) + '</span>' + (epi ? '<span class="bp-recent-epingle" aria-hidden="true"></span>' : '');
      b.addEventListener('click', () => bp.setActivePiece(bp.activePieceId === id ? null : id));
      b.addEventListener('contextmenu', e => { e.preventDefault(); basculerEpingle(id); });
      box.appendChild(b);
      bp.vignette(id).then(url => { if (url) b.style.backgroundImage = 'url("' + url + '")'; else b.insertAdjacentText('beforeend', '■'); });
    });
  }

  // ======================================================================
  // APERÇU AU SURVOL DE LA PALETTE — la pièce en 3D qui tourne, avec ce qu'il faut savoir
  // avant de la prendre. Clic droit sur la tuile : épingler.
  // ======================================================================
  let carte = null, carteId = null, minuterieCarte = null, minuterieCacher = null;
  const SANS_SURVOL = window.matchMedia && matchMedia('(hover: none)').matches;
  // Noms complets des factions (les pastilles de la palette sont abrégées)
  const FACTIONS = { choam_shelter: 'Shelter', choam: 'CHOAM', choam_lvl2: 'CHOAM niveau 2', atreides: 'Atréides',
    harkonnen: 'Harkonnen', sardaukar: 'Sardaukar', smugglers: 'Contrebandiers', watershippers: 'Porteurs d\'eau', extra: 'Mini-sets' };
  function nomCategorie(id) {
    const v = bp.categorie(id);
    const opt = v && $('#bp-category-select option[value="' + v + '"]');
    return opt ? opt.textContent.trim() : '';
  }
  function majCarteEpingle() {
    if (!carte || !carteId) return;
    const el = carte.querySelector('.bp-apercu-epingle');
    if (el) el.innerHTML = estEpinglee(carteId)
      ? '<b>Épinglée</b> dans la barre · clic droit : désépingler'
      : 'Clic : prendre · <b>clic droit : épingler</b> dans la barre 1–9';
  }
  function remplirCarte(id) {
    const p = bp.piece(id);
    if (!p) return false;
    const fac = p.faction_id && p.faction_id !== 'placeables' ? esc(FACTIONS[p.faction_id] || p.faction_label || '') : '';
    const cat = esc(nomCategorie(id));
    const cout = bp.cout(id) || [];
    const rs = p.real_size_m;
    const taille = rs && rs.w ? [rs.w, rs.d, rs.h].filter(v => v).map(v => String(Math.round(v * 10) / 10).replace('.', ',')).join(' × ') + ' m' : '';
    carte.querySelector('.bp-apercu-nom').textContent = p.label_fr || id;
    carte.querySelector('.bp-apercu-meta').innerHTML = [fac, cat].filter(Boolean).join(' · ');
    carte.querySelector('.bp-apercu-infos').innerHTML =
      (cout.length ? '<div class="bp-apercu-ligne"><span>Coût</span><b>' + cout.map(([m, q]) => q + ' ' + esc(m)).join('<br>') + '</b></div>' : '')
      + (taille ? '<div class="bp-apercu-ligne"><span>Taille</span><b>' + taille + '</b></div>' : '');
    majCarteEpingle();
    return true;
  }
  function placerCarte(item) {
    const L = layout.getBoundingClientRect(), S = $('#bp-sidebar').getBoundingClientRect(), I = item.getBoundingClientRect();
    const h = carte.offsetHeight || 320;
    let top = I.top + I.height / 2 - h / 2 - L.top;
    top = Math.max(12, Math.min(top, L.height - h - 12));
    carte.style.left = (S.right - L.left + 10) + 'px';
    carte.style.top = top + 'px';
  }
  function montrerCarte(item) {
    const id = item.dataset.pieceId;
    if (!id) return;
    carteId = id;
    if (!remplirCarte(id)) { carteId = null; return; }
    carte.hidden = false;
    placerCarte(item);
    carte.classList.remove('vide');
    carte.classList.toggle('sans-3d', !bp.piece(id).mesh);
    bp.apercu(carte.querySelector('canvas'), id).then(ok => { if (!ok && carteId === id) carte.classList.add('sans-3d'); });
    requestAnimationFrame(() => carte.classList.add('visible'));
  }
  function cacherCarte() {
    clearTimeout(minuterieCarte);
    if (!carte || carte.hidden) return;
    carte.classList.remove('visible');
    carteId = null;
    bp && bp.apercuStop && bp.apercuStop();
    setTimeout(() => { if (!carteId) carte.hidden = true; }, MOINS_D_ANIM ? 0 : 160);
  }
  function initApercu() {
    const liste = $('#bp-piece-list');
    if (!liste || carte) return;
    carte = document.createElement('div');
    carte.className = 'bp-apercu bp-verre';
    carte.id = 'bp-apercu';
    carte.hidden = true;
    carte.setAttribute('aria-hidden', 'true');
    carte.innerHTML = '<div class="bp-apercu-scene"><canvas width="264" height="200"></canvas></div>'
      + '<div class="bp-apercu-nom"></div><div class="bp-apercu-meta"></div>'
      + '<div class="bp-apercu-infos"></div><div class="bp-apercu-epingle"></div>';
    layout.appendChild(carte);

    // Clic droit sur une tuile : épingler (la palette n'avait pas de menu contextuel)
    liste.addEventListener('contextmenu', e => {
      const item = e.target.closest('.bp-piece-item');
      if (!item) return;
      e.preventDefault();
      basculerEpingle(item.dataset.pieceId);
    });
    if (SANS_SURVOL) return;
    liste.addEventListener('mouseover', e => {
      const item = e.target.closest('.bp-piece-item');
      if (!item) return;
      clearTimeout(minuterieCacher);
      clearTimeout(minuterieCarte);
      if (item.dataset.pieceId === carteId) return;
      // Première carte après un court arrêt (on ne la fait pas clignoter en traversant la
      // liste) ; ensuite, d'une tuile à l'autre, elle suit tout de suite.
      minuterieCarte = setTimeout(() => montrerCarte(item), carteId ? 60 : 280);
    });
    liste.addEventListener('mouseleave', () => {
      clearTimeout(minuterieCarte);
      minuterieCacher = setTimeout(cacherCarte, 120);
    });
    liste.addEventListener('scroll', cacherCarte, { passive: true });
    liste.addEventListener('dragstart', cacherCarte);
    document.addEventListener('bp:pose', cacherCarte);
    window.addEventListener('blur', cacherCarte);
  }

  // ======================================================================
  // BROUILLON AUTOMATIQUE (navigateur)
  // ======================================================================
  let minuterieBrouillon = null;
  function planifierBrouillon() {
    if (demoEnCours || !bp) return;
    clearTimeout(minuterieBrouillon);
    minuterieBrouillon = setTimeout(ecrireBrouillon, 1200);
  }
  function ecrireBrouillon() {
    if (demoEnCours || !bp || bp.state.readonly) return;
    const info = bp.planInfo;
    if (!info.pieces) return;   // un plan vide n'écrase jamais un brouillon
    const ok = ls.set(CLES.brouillon, { t: Date.now(), id: info.id, nom: info.nom, modifie: info.modifie, pieces: info.pieces, data: bp.serialize() });
    if (!ok && !ecrireBrouillon.alerte) {
      ecrireBrouillon.alerte = true;
      toast('Brouillon trop gros pour le navigateur : pense à <b>Sauvegarder</b> ou <b>Exporter</b>.', 'ko', 5000);
    }
  }
  // Nouveau plan sur un brouillon non vide : il passe en « précédent » au lieu de disparaître.
  function mettreDeCoteBrouillon() {
    const b = ls.get(CLES.brouillon, null);
    if (b && b.pieces) ls.set(CLES.precedent, b);
    ls.del(CLES.brouillon);
  }
  function reprendreBrouillon(cle) {
    const b = ls.get(cle || CLES.brouillon, null);
    if (!b || !b.data) return false;
    resetBrut();
    appliquer(b.data);
    bp.restaurerIdentite(b.id, b.nom, b.modifie !== false);
    cadrerDemo(false);
    if (cle === CLES.precedent) { ls.set(CLES.brouillon, b); ls.del(CLES.precedent); }
    return b;
  }
  function depuis(t) {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'à l\'instant';
    if (m < 60) return 'il y a ' + m + ' min';
    const h = Math.round(m / 60);
    if (h < 24) return 'il y a ' + h + ' h';
    const j = Math.round(h / 24);
    return j === 1 ? 'hier' : 'il y a ' + j + ' jours';
  }

  // ======================================================================
  // ACCUEIL
  // ======================================================================
  const EXEMPLES_URL = 'planner_exemples/index.json?v=lot75exemples';
  let exemples = null, galerieGuilde = null, chargeDemo = 0;

  async function chargerExemples() {
    if (exemples) return exemples;
    try { exemples = (await (await fetch(EXEMPLES_URL)).json()).exemples || []; }
    catch (e) { exemples = []; }
    return exemples;
  }
  async function chargerGalerieGuilde() {
    if (!EDITION_SITE) return [];
    try {
      const r = await fetch('base_planner_api.php', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list_gallery', owner: localStorage.getItem('user') || '' }),
      });
      const j = await r.json();
      galerieGuilde = j.status === 'ok' ? j.plans : [];
    } catch (e) { galerieGuilde = []; }
    return galerieGuilde;
  }
  async function donneesExemple(ex) {
    const r = await fetch('planner_exemples/' + ex.fichier + '?v=lot75exemples');
    const j = await r.json();
    return j.data || j;
  }

  /** Fond de l'accueil : un plan qui tourne lentement, décalé vers la droite de l'écran. */
  async function montrerEnFond(ex) {
    if (!bp || !ex) return;
    const jeton = ++chargeDemo;
    let data;
    try { data = await donneesExemple(ex); } catch (e) { return; }
    if (jeton !== chargeDemo || !accueilOuvert) return;
    demoEnCours = true;
    appliquer(data);
    cadrerDemo(true);
  }
  function cadrerDemo(actif) {
    if (!bp) return;
    const orbit = bp.orbit, cam = bp.camera;
    if (actif) {
      bp.setCameraMode('persp');
      bp.resetView();
      if (orbit) {
        const k = bp.echelleVue ? bp.echelleVue() : 1;   // fief étendu : on recule d'autant
        orbit.target.y = 4.2 * Math.min(k, 1.6);
        cam.position.set(orbit.target.x - 24 * k, 19 * k, orbit.target.z + 26 * k);
        orbit.autoRotate = !MOINS_D_ANIM;
        orbit.autoRotateSpeed = 0.55;
        orbit.update();
      }
      decalerVue();
    } else {
      if (orbit) { orbit.autoRotate = false; }
      if (cam && cam.clearViewOffset) { cam.clearViewOffset(); cam.updateProjectionMatrix(); }
      if (bp.state.cameraMode === 'persp') {
        bp.resetView();
        // Grosse base ouverte (exemple, brouillon) : on recule pour la voir en entier
        if (orbit && bp.planInfo.pieces > 40) {
          const k = bp.echelleVue ? bp.echelleVue() : 1;
          orbit.target.y = 4.2 * Math.min(k, 1.6);
          cam.position.set(orbit.target.x - 24 * k, 19 * k, orbit.target.z + 26 * k);
          orbit.update();
        }
      }
    }
  }
  // La base s'affiche dans la moitié droite, à côté des choix (décalage du cadre de la caméra).
  function decalerVue() {
    const cam = bp && bp.camera, cont = $('#bp-stage-container');
    if (!cam || !cam.setViewOffset || !cont || !accueilOuvert) return;
    const w = cont.clientWidth, h = cont.clientHeight;
    if (innerWidth <= 980) { cam.clearViewOffset(); cam.updateProjectionMatrix(); return; }
    // Décalée à droite (le texte est à gauche) et vers le haut (la galerie occupe le bas)
    cam.setViewOffset(w, h, -w * 0.2, h * 0.14, w, h);
    cam.updateProjectionMatrix();
  }

  function carteGalerie(titre, meta, image, tip, delai, action) {
    const b = document.createElement('button');
    b.className = 'bp-galerie-carte';
    b.style.animationDelay = delai + 'ms';
    if (tip) b.dataset.tip = tip;
    b.innerHTML = '<div class="bp-galerie-img' + (image ? '' : ' vide') + '"' + (image ? ' style="background-image:url(\'' + esc(image) + '\')"' : '') + '>'
      + (image ? '' : esc((titre || '?').trim().charAt(0).toUpperCase())) + '</div>'
      + '<div class="bp-galerie-txt"><div class="bp-galerie-nom">' + esc(titre) + '</div><div class="bp-galerie-meta">' + esc(meta) + '</div></div>';
    b.addEventListener('click', action);
    return b;
  }

  // manuel : rouvert depuis le menu ⋯ avec un plan en cours → lien « Revenir à mon plan » + Échap
  async function ouvrirAccueil(manuel) {
    if (!bp || accueilOuvert) return;
    // Plan en cours non vide : le brouillon est à jour avant qu'on remplace la scène par la démo.
    clearTimeout(minuterieBrouillon); ecrireBrouillon();
    if (visiteEnCours) finirVisite(false);
    accueilOuvert = true;            // avant setActivePiece : son événement relit l'amorce
    bp.setActivePiece(null);
    bp.deselectAll();
    layout.classList.add('bp-accueil-ouvert');
    majAmorce();
    ls.set(CLES.vu, true);

    const brouillon = ls.get(CLES.brouillon, null);
    const precedent = ls.get(CLES.precedent, null);
    const repris = brouillon || precedent;
    // Brouillon en cours : « Reprendre » devient la grande carte (geste le plus probable, l'accueil
    // s'ouvrant désormais à chaque visite), « Nouvelle base » passe juste après.
    const carteNouveau = `<button class="bp-acc-carte${brouillon ? '' : ' principale'}" data-choix="nouveau"><span class="ico">＋</span><span class="tt">Nouvelle base</span><span class="st">Une grille vide, ton fief, et c'est parti.</span></button>`;
    const el = document.createElement('div');
    el.className = 'bp-accueil';
    el.id = 'bp-accueil';
    el.innerHTML = `
      <div class="bp-acc-gauche">
        ${manuel && brouillon ? '<button class="bp-acc-retour" data-choix="brouillon">← Revenir à mon plan</button>' : ''}
        <div class="bp-acc-sur">Havres Gris · Dune Awakening</div>
        <h1 class="bp-acc-titre">Constructeur<br>de base</h1>
        <div class="bp-acc-trait"></div>
        <p class="bp-acc-intro">Dessine ta base avant d'y mettre une pierre : les vraies pièces du jeu,
          qui s'accrochent comme en jeu, avec la stabilité, le coût en matériaux et l'énergie calculés pour toi.</p>
        <div class="bp-acc-choix">
          ${brouillon ? '' : carteNouveau}
          <button class="bp-acc-carte${brouillon ? ' principale' : ''}" data-choix="brouillon"${repris ? '' : ' hidden'}><span class="ico">↺</span><span class="tt">Reprendre ${brouillon ? 'mon brouillon' : 'le brouillon précédent'}</span><span class="st">${repris ? esc(repris.nom) + ' · ' + repris.pieces + ' pièces · ' + depuis(repris.t) : ''}</span></button>
          ${brouillon ? carteNouveau : ''}
          <button class="bp-acc-carte" data-choix="blueprint"><span class="ico">⬡</span><span class="tt">Partir d'un blueprint</span><span class="st">Forts, tours rondes, rosaces de la guilde : le gabarit en fond, puis posé d'un clic.</span></button>
          <button class="bp-acc-carte" data-choix="visite"><span class="ico">▶</span><span class="tt">Visite guidée</span><span class="st">Six étapes, à faire pour de vrai. Trois minutes.</span></button>
          <button class="bp-acc-carte" data-choix="plans"${EDITION_SITE ? '' : ' hidden'}><span class="ico">▤</span><span class="tt">Mes plans</span><span class="st">Les plans sauvegardés sur ton compte.</span></button>
          <button class="bp-acc-carte" data-choix="importer"><span class="ico">⬆</span><span class="tt">Importer un fichier</span><span class="st">Un plan .json reçu ou exporté.</span></button>
        </div>
        <div class="bp-acc-pied">Le plan en cours est gardé dans ton navigateur à chaque modification.</div>
      </div>
      <div class="bp-acc-droite">
        <div class="bp-acc-section-titre">Bases d'exemple <small>survole pour voir · clique pour l'ouvrir</small></div>
        <div class="bp-galerie" id="bp-galerie-exemples"></div>
        <div id="bp-galerie-guilde-bloc"${EDITION_SITE ? '' : ' hidden'}>
          <div class="bp-acc-section-titre">Plans de la guilde <small>montrés par leurs auteurs</small></div>
          <div class="bp-galerie" id="bp-galerie-guilde"><div class="bp-galerie-vide">Chargement…</div></div>
        </div>
      </div>`;
    layout.appendChild(el);
    el.querySelector('.bp-acc-carte.principale').focus({ preventScroll: true });
    if (manuel && brouillon) {
      const echap = e => {
        if (e.key !== 'Escape') return;
        document.removeEventListener('keydown', echap);
        if (accueilOuvert && document.getElementById('bp-accueil') === el) el.querySelector('.bp-acc-retour')?.click();
      };
      document.addEventListener('keydown', echap);
    }

    el.addEventListener('click', e => {
      const c = e.target.closest('[data-choix]');
      if (!c) return;
      const choix = c.dataset.choix;
      if (choix === 'nouveau') fermerAccueil('vide');
      else if (choix === 'brouillon') {
        fermerAccueil(null);
        const b = reprendreBrouillon(brouillon ? CLES.brouillon : CLES.precedent);
        if (b) toast('Brouillon repris : <b>' + esc(b.nom) + '</b> · ' + b.pieces + ' pièces', 'ok');
      } else if (choix === 'visite') { fermerAccueil('vide'); lancerVisite(); }
      else if (choix === 'blueprint') { fermerAccueil('vide'); ouvrirBlueprints(); }
      else if (choix === 'plans') { fermerAccueil('vide'); window.bpOpenPlansModal && window.bpOpenPlansModal(); }
      else if (choix === 'importer') {
        fermerAccueil('vide');
        ($('#file-import-input') || $('#import-file-input'))?.click();
      }
    });

    // Galerie d'exemples : survol = aperçu en fond, clic = ouvrir comme nouveau plan
    const ex = await chargerExemples();
    const boxEx = $('#bp-galerie-exemples');
    if (boxEx) {
      if (!ex.length) boxEx.innerHTML = '<div class="bp-galerie-vide">Aucune base d\'exemple trouvée.</div>';
      let survol = null;
      ex.forEach((x, i) => {
        const c = carteGalerie(x.nom, x.faction + ' · ' + x.pieces + ' pièces', 'planner_exemples/' + x.image, x.description, 120 + i * 60, async () => {
          const data = await donneesExemple(x);
          fermerAccueil('remplacer');
          resetBrut();
          appliquer(data);
          bp.restaurerIdentite(null, 'Exemple — ' + x.nom);
          cadrerDemo(false);
          toast('Base d\'exemple ouverte : <b>' + esc(x.nom) + '</b>. Modifie-la et sauvegarde-la comme la tienne.', 'ok', 4200);
        });
        c.addEventListener('mouseenter', () => { clearTimeout(survol); survol = setTimeout(() => montrerEnFond(x), 450); });
        c.addEventListener('mouseleave', () => clearTimeout(survol));
        boxEx.appendChild(c);
      });
      if (ex.length) montrerEnFond(ex[Math.floor(Math.random() * ex.length)]);
    }
    // Plans montrés par la guilde
    if (EDITION_SITE) {
      const pl = await chargerGalerieGuilde();
      const boxG = $('#bp-galerie-guilde');
      if (boxG && accueilOuvert) {
        boxG.innerHTML = '';
        if (!pl.length) boxG.innerHTML = '<div class="bp-galerie-vide">Personne n\'a encore montré de plan. Sauvegarde le tien, puis <b>⋯ › Partager</b> et coche « Montrer dans la galerie de la guilde ».</div>';
        pl.forEach((p, i) => {
          const meta = (p.owner || '?') + (p.item_count ? ' · ' + p.item_count + ' pièces' : '');
          boxG.appendChild(carteGalerie(p.name, meta, null, p.description || '', 160 + i * 50, () => {
            location.href = location.pathname + '?plan=' + encodeURIComponent(p.share_token);
          }));
        });
      }
    }
  }

  function fermerAccueil(apres) {
    const el = $('#bp-accueil');
    if (!el) return;
    accueilOuvert = false;
    layout.classList.remove('bp-accueil-ouvert');
    chargeDemo++;
    cadrerDemo(false);
    // Repartir d'autre chose que le brouillon : il est mis de côté (« Reprendre le brouillon précédent »).
    if (apres === 'vide' || apres === 'remplacer') mettreDeCoteBrouillon();
    if (apres === 'vide') resetBrut();
    demoEnCours = false;
    el.classList.add('sort');
    setTimeout(() => el.remove(), MOINS_D_ANIM ? 0 : 320);
    majAmorce();
  }
  window.bpOuvrirAccueil = ouvrirAccueil;

  // ======================================================================
  // VISITE GUIDÉE — chaque étape attend l'action réelle
  // ======================================================================
  const ETAPES = [
    {
      titre: 'Choisis une fondation',
      texte: 'Tout part d\'une <b>fondation</b>. Dans la palette, clique une pièce de la catégorie Fondations pour l\'« armer ». <b>Montre-moi</b> filtre la palette pour toi.',
      cible: '#bp-sidebar', cote: 'droite',
      montrer: () => montrerCategorie('foundations'),
      attendre: 'arme', ok: d => estFondation(d.pieceId),
      attente: 'En attente : une fondation armée',
    },
    {
      titre: 'Pose-la dans le fief',
      texte: 'Le cadre doré, c\'est ton <b>fief</b>. Clique dedans pour poser la fondation, autant de fois que tu veux. <kbd>R</kbd> la fait tourner, <kbd>Échap</kbd> range la pièce.',
      cible: '#bp-stage-container', cote: 'haut',
      attendre: 'pose', ok: d => estFondation(d.pieceId),
      attente: 'En attente : une fondation posée',
    },
    {
      titre: 'Accroche un mur',
      texte: 'Prends un <b>mur</b> et approche-le d\'un bord de fondation : le fantôme devient vert quand il <b>s\'accroche</b>. La ligne d\'état en bas te dit pourquoi si ça refuse.',
      cible: '#bp-sidebar', cote: 'droite',
      montrer: () => montrerCategorie('walls'),
      attendre: 'pose', ok: d => bp.categorie(d.pieceId) === 'walls',
      attente: 'En attente : un mur posé',
    },
    {
      titre: 'Tourne autour',
      texte: 'Glisse avec le clic gauche <b>dans le vide</b> pour tourner, molette pour zoomer. <kbd>V</kbd> bascule en vue de dessus, pratique pour aligner.',
      cible: '#bp-stage-container', cote: 'haut',
      attendre: 'orbite', ok: () => true,
      attente: 'En attente : la vue a tourné',
    },
    {
      titre: 'Monte d\'un étage',
      texte: 'Le rail à droite choisit l\'<b>étage</b> où tu construis : le plus haut en haut, les sous-sols sous le trait doré. Passe au N1.',
      cible: '#bp-etages', cote: 'gauche',
      attendre: 'etage', ok: d => d.z !== 0,
      attente: 'En attente : un autre étage',
    },
    {
      titre: 'Vérifie que ça tient',
      texte: '<b>Stabilité</b> colore chaque pièce : vert bien porté, orange limite, rouge instable (9 pas depuis une fondation). <b>Synthèse</b> donne le coût en matériaux et l\'énergie. Ouvre l\'un des deux.',
      cible: '#tool-stability', cible2: '#tool-summary', cote: 'bas',
      attendre: ['stabilite', 'synthese'], ok: d => d.actif || d.ouvert,
      attente: 'En attente : Stabilité ou Synthèse',
    },
  ];
  const FIN = {
    titre: 'Bien joué !',
    texte: 'Tu as les bases. Garde ton plan avec <b>Sauvegarder</b> en haut à droite (le menu <b>⋯</b> partage, exporte, importe). Les pièces déjà posées reviennent en bas : touches <kbd>1</kbd>–<kbd>9</kbd> ; un <b>clic droit</b> sur une pièce l\'y épingle. Tous les raccourcis sont dans <b>?</b>.',
  };

  function lancerVisite() {
    if (!bp) return;
    if (accueilOuvert) fermerAccueil(null);
    finirVisite(false);
    const coach = document.createElement('div');
    coach.className = 'bp-coach';
    coach.id = 'bp-coach';
    const cible = document.createElement('div');
    cible.className = 'bp-cible';
    cible.id = 'bp-cible';
    layout.appendChild(cible);
    layout.appendChild(coach);
    visiteEnCours = { i: 0, coach, cible, ecouteurs: [] };
    majAmorce();
    afficherEtape();
  }
  function finirVisite(complete) {
    const v = visiteEnCours;
    if (!v) return;
    v.ecouteurs.forEach(([n, f]) => document.removeEventListener(n, f));
    v.coach.remove();
    v.cible.remove();
    visiteEnCours = null;
    if (complete !== null) ls.set(CLES.visite, true);
    majAmorce();
  }
  function afficherEtape() {
    const v = visiteEnCours;
    if (!v) return;
    v.ecouteurs.forEach(([n, f]) => document.removeEventListener(n, f));
    v.ecouteurs = [];
    const fin = v.i >= ETAPES.length;
    const et = fin ? FIN : ETAPES[v.i];
    const points = ETAPES.map((_, k) => '<i class="' + (k < v.i ? 'fait' : k === v.i ? 'cours' : '') + '"></i>').join('');
    v.coach.classList.remove('change'); void v.coach.offsetWidth; v.coach.classList.add('change');
    v.coach.innerHTML =
      '<div class="bp-coach-etape"><span>' + (fin ? 'Visite terminée' : 'Étape ' + (v.i + 1) + ' sur ' + ETAPES.length) + '</span><span class="bp-coach-points">' + points + '</span></div>'
      + '<div class="bp-coach-titre">' + et.titre + '</div>'
      + '<div class="bp-coach-texte">' + et.texte + '</div>'
      + (fin ? '' : '<div class="bp-coach-attente" id="bp-coach-attente">' + et.attente + '</div>')
      + '<div class="bp-coach-actions">'
      + (fin ? '<span></span><button class="bp-coach-btn" data-coach="terminer">Terminer</button>'
             : '<button class="bp-coach-passer" data-coach="passer">Passer la visite</button><span style="display:flex;gap:6px;">'
               + (et.montrer ? '<button class="bp-coach-btn secondaire" data-coach="montrer">Montre-moi</button>' : '')
               + '<button class="bp-coach-btn secondaire" data-coach="suivant" title="">Étape suivante</button></span>')
      + '</div>';
    v.coach.querySelectorAll('[data-coach]').forEach(b => b.addEventListener('click', () => {
      const a = b.dataset.coach;
      if (a === 'passer') finirVisite(true);
      else if (a === 'terminer') finirVisite(true);
      else if (a === 'montrer') et.montrer && et.montrer();
      else if (a === 'suivant') { v.i++; afficherEtape(); }
    }));
    if (fin) { placerCoach(null, 'centre'); confettis(); return; }
    // Attente de l'action réelle
    const noms = Array.isArray(et.attendre) ? et.attendre : [et.attendre];
    noms.forEach(n => {
      const f = e => {
        let ok = false;
        try { ok = et.ok(e.detail || {}); } catch (err) {}
        if (!ok || visiteEnCours !== v) return;
        const att = $('#bp-coach-attente');
        if (att) { att.classList.add('fait'); att.textContent = '✓ C\'est fait'; }
        v.ecouteurs.forEach(([nn, ff]) => document.removeEventListener(nn, ff));
        v.ecouteurs = [];
        setTimeout(() => { if (visiteEnCours === v) { v.i++; afficherEtape(); } }, 700);
      };
      document.addEventListener('bp:' + n, f);
      v.ecouteurs.push(['bp:' + n, f]);
    });
    placerCoach(et.cible, et.cote, et.cible2);
  }
  function placerCoach(selCible, cote, selCible2) {
    const v = visiteEnCours;
    if (!v) return;
    const L = layout.getBoundingClientRect();
    const cw = 344, ch = v.coach.offsetHeight || 200, m = 14;
    const el = selCible && $(selCible);
    let r = el ? el.getBoundingClientRect() : null;
    if (r && selCible2 && $(selCible2)) {
      const r2 = $(selCible2).getBoundingClientRect();
      r = { left: Math.min(r.left, r2.left), top: Math.min(r.top, r2.top), right: Math.max(r.right, r2.right), bottom: Math.max(r.bottom, r2.bottom) };
      r.width = r.right - r.left; r.height = r.bottom - r.top;
    }
    let x, y;
    if (!r || cote === 'centre') { x = L.width / 2 - cw / 2; y = L.height / 2 - ch / 2; v.cible.hidden = true; }
    else {
      const rx = r.left - L.left, ry = r.top - L.top;
      // La cible de la scène est trop grande pour un anneau : on ne surligne que les petites.
      const grande = r.width > L.width * 0.5;
      v.cible.hidden = grande;
      if (!grande) Object.assign(v.cible.style, { left: (rx - 4) + 'px', top: (ry - 4) + 'px', width: (r.width + 8) + 'px', height: (r.height + 8) + 'px' });
      if (cote === 'droite') { x = rx + r.width + m; y = ry + 80; }
      else if (cote === 'gauche') { x = rx - cw - m; y = ry + r.height / 2 - ch / 2; }
      else if (cote === 'bas') { x = rx + r.width / 2 - cw / 2; y = ry + r.height + m; }
      else { // haut de la scène, centré dans la partie visible
        const g = parseFloat(getComputedStyle(layout).getPropertyValue('--bp-gauche')) || 0;
        x = g + (L.width - g - 84) / 2 - cw / 2; y = 64;
      }
    }
    x = Math.max(8, Math.min(L.width - cw - 8, x));
    y = Math.max(8, Math.min(L.height - ch - 8, y));
    v.coach.style.left = x + 'px';
    v.coach.style.top = y + 'px';
  }
  function confettis() {
    if (MOINS_D_ANIM) return;
    const box = document.createElement('div');
    box.className = 'bp-confettis';
    const couleurs = ['var(--hg-accent)', 'var(--hg-accent-hi)', 'var(--hg-signal)', 'var(--hg-ok)'];
    for (let i = 0; i < 46; i++) {
      const c = document.createElement('i');
      c.style.left = (40 + Math.random() * 20) + '%';
      c.style.top = '45%';
      c.style.background = couleurs[i % couleurs.length];
      c.style.setProperty('--dx', (Math.random() * 640 - 320) + 'px');
      c.style.setProperty('--dy', (Math.random() * 380 - 60) + 'px');
      c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      c.style.animationDelay = (Math.random() * 120) + 'ms';
      box.appendChild(c);
    }
    layout.appendChild(box);
    setTimeout(() => box.remove(), 1900);
  }
  addEventListener('resize', () => {
    decalerVue();
    const v = visiteEnCours;
    if (v) { const et = ETAPES[v.i]; placerCoach(et ? et.cible : null, et ? et.cote : 'centre', et && et.cible2); }
  });

  // ======================================================================
  // PARTAGE : case « Montrer dans la galerie de la guilde »
  // ======================================================================
  function initGalerieGuilde() {
    const modal = $('#modal-share'), box = $('#share-toggle-galerie');
    if (!modal || !box || !EDITION_SITE) { $('#share-galerie-row')?.remove(); return; }
    const api = body => fetch('base_planner_api.php', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ owner: localStorage.getItem('user') || '' }, body)),
    }).then(r => r.json());
    new MutationObserver(async () => {
      if (!modal.classList.contains('open') || !bp) return;
      const id = bp.planInfo.id;
      box.disabled = !id;
      box.checked = false;
      if (!id) return;
      try {
        const r = await api({ action: 'list' });
        const p = (r.plans || []).find(x => x.id === id);
        box.checked = !!(p && p.in_gallery);
      } catch (e) {}
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    box.addEventListener('change', async () => {
      const id = bp && bp.planInfo.id;
      if (!id) return;
      try {
        const r = await api({ action: 'gallery', id, show: box.checked });
        if (r.status !== 'ok') throw new Error(r.message || '?');
        if (box.checked) {
          // Montrer rend le plan public : on reflète le lien dans la modale
          bp.state.currentShareToken = r.share_token;
          const pub = $('#share-toggle-public'); if (pub) pub.checked = true;
          const lien = $('#share-link-input');
          if (lien && r.share_token) lien.value = location.origin + location.pathname + '?plan=' + r.share_token;
        }
        toast(box.checked ? 'Plan montré dans la galerie de la guilde' : 'Plan retiré de la galerie', 'ok');
      } catch (e) {
        box.checked = !box.checked;
        toast('Galerie : ' + esc(e.message), 'ko');
      }
    });
    // Rendre le plan privé le sort aussi de la galerie (côté serveur) : on décoche.
    $('#share-toggle-public')?.addEventListener('change', e => { if (!e.target.checked) box.checked = false; });
  }

  // ======================================================================
  // DÉMARRAGE
  // ======================================================================
  function demarrer() {
    bp = window.__bp;
    if (!bp) return;
    recents = (ls.get(CLES.recents, []) || []).filter(id => bp.piece(id)).slice(0, 9);
    epingles = (ls.get(CLES.epingles, []) || []).filter(id => bp.piece(id)).slice(0, 9);
    rendreRecents();
    initApercu();

    on('arme', d => {
      if (!d.pieceId) { dernierFantome = null; }
      rendreEtatPose(dernierFantome && d.pieceId === dernierFantome.pieceId ? dernierFantome : null);
      rendreRecents();
      majAmorce();
    });
    on('fantome', d => { dernierFantome = d && d.pieceId ? d : null; rendreEtatPose(dernierFantome); });
    on('pose', d => { noterRecent(d.pieceId); amorceEnCours = false; majAmorce(); planifierBrouillon(); });
    on('refus', d => toast('Pose refusée : ' + esc((d.raison || '').toLowerCase()), 'ko', 2000));
    on('modif', planifierBrouillon);
    on('charge', () => {
      // Chargement venu d'ailleurs (Mes plans, fichier importé, lien) : l'ancien brouillon passe
      // en « précédent » et le plan chargé devient le brouillon (un rechargement y ramène).
      if (!chargeUi && !demoEnCours) { mettreDeCoteBrouillon(); setTimeout(ecrireBrouillon, 0); }
      majAmorce(); planifierBrouillon();
    });
    on('vide', () => { majAmorce(); });

    // « Nouveau plan » (menu ou modale) : le brouillon en cours passe en « précédent ».
    const avantVide = window.bpResetPlan;
    if (avantVide && !avantVide.__ui) {
      resetBrut = () => avantVide();
      window.bpResetPlan = function () {
        if (!demoEnCours && !accueilOuvert) { clearTimeout(minuterieBrouillon); ecrireBrouillon(); mettreDeCoteBrouillon(); }
        return avantVide.apply(this, arguments);
      };
      window.bpResetPlan.__ui = true;
    }

    $('#bp-amorce-fondation')?.addEventListener('click', () => armerPremiere('foundations'));
    $('#bp-amorce-visite')?.addEventListener('click', () => lancerVisite());
    $('#bp-amorce-blueprint')?.addEventListener('click', () => ouvrirBlueprints());
    $('#bp-amorce-fermer')?.addEventListener('click', () => { amorceEnCours = false; ls.set(CLES.amorce, true); majAmorce(); });
    initGalerieGuilde();

    // Arrivée : un plan dans l'URL (lien partagé) s'ouvre directement ; sinon, TOUJOURS l'accueil
    // (2026-12-19, choix de l'utilisateur — avant, un habitué avec un brouillon y était renvoyé sans
    // le voir). Le brouillon reste à un clic : c'est la grande carte « Reprendre mon brouillon ».
    arriveeFaite = true;
    if (PLAN_DANS_URL) { majAmorce(); return; }
    ouvrirAccueil();
  }

  document.addEventListener('DOMContentLoaded', initPanneaux);
  on('pret', () => {
    // Le catalogue et la scène sont prêts ; on laisse le moteur finir son tour (chargement ?plan=).
    setTimeout(demarrer, 0);
  });
})();
