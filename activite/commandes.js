// Activité Discord — vue « Commandes » : les commandes de craft de la guilde, dans Discord.
// Ouverte par /commande creer, le bouton 🛠️ du menu /havres et la tuile de l'accueil.
//
// Calquée sur la page Commandes du site (commandes.html) : compteurs, nouvelle demande
// (type, détails, jusqu'à 4 captures collées ou choisies), tableau À prendre · En cours ·
// Terminées, filtre « Les miennes ». Les données et les droits viennent de
// commandes_api.php ; chaque geste tient aussi l'encart du salon à jour (le bot).
// Les droits des boutons sont ceux des boutons de l'encart, calculés par le serveur.

import { api } from './discord.js?v=19';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const API = 'commandes_api.php';
const TERMINEES_VUES = 8;

let racine = null;
let ctx = null;
let D = null;                    // dernière réponse de « liste »
let aEnvoyer = [];               // captures du formulaire : { nom, b64 }
let seulementMiennes = false;
let toutesTerminees = false;
let occupe = false;
let formEl = null;               // formulaire gardé d'un rendu à l'autre (saisie en cours)

/**
 * @param {HTMLElement} conteneur
 * @param {object|null} contexte  contexte Discord (null = aperçu hors Discord)
 */
export function demarrerCommandes(conteneur, contexte) {
  ctx = contexte;
  if (racine !== conteneur) { racine = conteneur; brancherCollage(); }
  charger();
}

// ---------------------------------------------------------------- Petits outils
function toast(msg, type = 'ok') {
  let t = document.getElementById('c-toast');
  if (!t) { t = el('div'); t.id = 'c-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.dataset.type = type; t.classList.add('visible');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('visible'), 2800);
}

// confirm() est bloqué dans le cadre de Discord : petite fenêtre maison (styles de fiche.css).
function confirmer(texte, oui) {
  return new Promise((ok) => {
    const fond = el('div', 'f-modal');
    const boite = el('div', 'f-modal-boite');
    const non = el('button', 's-chip', 'Annuler'); non.type = 'button';
    const go = el('button', 's-publier c-danger', oui); go.type = 'button';
    const fin = (v) => { fond.remove(); ok(v); };
    non.onclick = () => fin(false); go.onclick = () => fin(true);
    fond.onclick = (e) => { if (e.target === fond) fin(false); };
    const act = el('div', 'f-actions'); act.append(non, go);
    boite.append(el('p', null, texte), act);
    fond.append(boite);
    document.body.append(fond);
    non.focus();
  });
}

// Capture en grand : un clic n'importe où la referme.
function agrandir(src) {
  const fond = el('div', 'f-modal c-grand');
  const img = el('img'); img.src = src; img.alt = 'Capture en grand';
  fond.append(img);
  fond.onclick = () => fond.remove();
  document.body.append(fond);
}

// Âge d'une demande : uniqid() de PHP = secondes en hexadécimal (comme sur le site).
function age(id) {
  const m = /^req_([0-9a-f]{8})/.exec(id || '');
  if (!m) return '';
  const s = Date.now() / 1000 - parseInt(m[1], 16);
  if (s < 0) return '';
  if (s < 3600) return `il y a ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  const j = Math.round(s / 86400);
  return j < 60 ? `il y a ${j} j` : `il y a ${Math.round(j / 30)} mois`;
}

// Réduit une image à 1280 px de côté, en JPEG : même réglage que le site.
function reduire(fichier, max = 1280) {
  return new Promise((ok, ko) => {
    const lecteur = new FileReader();
    lecteur.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > h) { if (w > max) { h = Math.round(h * max / w); w = max; } }
        else if (h > max) { w = Math.round(w * max / h); h = max; }
        const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        ok(cv.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = ko; img.src = e.target.result;
    };
    lecteur.onerror = ko; lecteur.readAsDataURL(fichier);
  });
}

const maxImages = () => (D && D.images_max) || 4;

// ---------------------------------------------------------------- Chargement
async function charger() {
  if (!ctx || !ctx.jeton) {
    racine.replaceChildren(page(ctx && ctx.erreur ? 'Identification Discord impossible : ' + ctx.erreur
      : 'Ouverte dans Discord, cette page montre les commandes de craft de la guilde : les poster, les prendre en charge, les livrer.'));
    return;
  }
  let r;
  try { r = await api('liste', ctx.jeton, {}, API); } catch (e) { r = { error: 'serveur injoignable' }; }
  if (r.error) { racine.replaceChildren(page('Commandes indisponibles : ' + r.error)); return; }
  D = r;
  racine.replaceChildren(page());
}

// ---------------------------------------------------------------- Page
function page(message) {
  const p = el('div', 'c-page');

  const tete = el('div', 'c-tete');
  const txt = el('div', 's-entete');
  txt.append(el('h2', null, 'Commandes de craft'),
    el('p', null, 'Raffinage, fabrication et schémas : demander, prendre en charge, livrer. Une demande postée ici part dans le salon des commandes, et l\'encart suit chaque étape.'));
  tete.append(txt);
  if (message) { p.append(tete, el('div', 's-vide', message)); return p; }

  const nb = (f) => D.demandes.filter(f).length;
  const compteurs = el('div', 'c-compteurs');
  for (const [lib, n, tip] of [
    ['À prendre', nb(d => d.status === 'pending'), 'Demandes que personne n\'a encore prises.'],
    ['Je fabrique', nb(d => d.status === 'progress' && d.artisan), 'Demandes que tu as prises en charge.'],
    ['J\'attends', nb(d => d.status !== 'done' && d.mienne), 'Tes demandes pas encore livrées.'],
  ]) {
    const c = el('div', 'c-stat'); c.dataset.tip = tip;
    c.append(el('span', 'c-stat-lib', lib), el('span', 'c-stat-val', String(n)));
    compteurs.append(c);
  }
  tete.append(compteurs);

  const grille = el('div', 'c-grille');
  if (!formEl) formEl = formulaire();
  grille.append(formEl, tableau());
  p.append(tete, grille);
  return p;
}

// ---------------------------------------------------------------- Nouvelle demande
function formulaire() {
  const f = el('section', 'c-form');
  f.append(el('h3', 'c-titre', 'Nouvelle demande'));

  const lType = el('label', 'c-champ');
  const type = el('select', 's-input');
  const vide = el('option', null, 'Choisir…'); vide.value = ''; vide.disabled = true; vide.selected = true;
  type.append(vide);
  for (const g of D.types) {
    const og = el('optgroup'); og.label = g.groupe;
    for (const t of g.types) { const o = el('option', null, t.label); o.value = t.v; og.append(o); }
    type.append(og);
  }
  lType.append(el('span', 's-label', 'Type'), type);

  const lNotes = el('label', 'c-champ');
  const notes = el('textarea', 's-input');
  notes.rows = 4; notes.maxLength = D.notes_max; notes.placeholder = 'Quoi, combien, où te retrouver…';
  const cpt = el('small', 'c-cpt', '0 / ' + D.notes_max);
  notes.oninput = () => { cpt.textContent = notes.value.length + ' / ' + D.notes_max; };
  const titreNotes = el('span', 's-label', 'Détails ');
  titreNotes.append(cpt);
  lNotes.append(titreNotes, notes);

  const zone = el('div', 'c-champ');
  const titreCapt = el('span', 's-label', 'Captures ');
  titreCapt.append(el('small', null, `jusqu'à ${maxImages()} · Ctrl+V pour coller`));
  const depot = el('label', 'c-depot');
  const fichier = el('input'); fichier.type = 'file'; fichier.accept = 'image/jpeg,image/png,image/webp'; fichier.multiple = true;
  fichier.onchange = () => { ajouterFichiers(Array.from(fichier.files || [])); fichier.value = ''; };
  depot.append(fichier, el('span', null, '🖼️ Déposer, coller ou choisir des images'));
  ['dragenter', 'dragover'].forEach(t => depot.addEventListener(t, (e) => { e.preventDefault(); depot.classList.add('survol'); }));
  ['dragleave', 'drop'].forEach(t => depot.addEventListener(t, () => depot.classList.remove('survol')));
  depot.addEventListener('drop', (e) => { e.preventDefault(); ajouterFichiers(Array.from(e.dataTransfer.files || [])); });
  const vign = el('div', 'c-vignettes'); vign.id = 'c-vignettes';
  zone.append(titreCapt, depot, vign);

  const err = el('p', 's-erreur');
  const go = el('button', 's-publier', 'Poster la demande'); go.type = 'button';
  go.onclick = async () => {
    err.textContent = '';
    if (!type.value) { err.textContent = 'Choisis d\'abord le type de demande.'; type.focus(); return; }
    if (occupe) return;
    occupe = true; go.disabled = true; go.textContent = 'Envoi…';
    let r;
    try { r = await api('creer', ctx.jeton, { type: type.value, notes: notes.value, images: aEnvoyer.map(i => i.b64) }, API); }
    catch (e) { r = { error: 'serveur injoignable' }; }
    occupe = false; go.disabled = false; go.textContent = 'Poster la demande';
    if (r.error) { err.textContent = r.error; return; }
    aEnvoyer = []; formEl = null;
    toast(r.discord ? 'Demande postée, l\'encart est parti dans le salon des commandes.' : 'Demande enregistrée, mais l\'encart n\'a pas pu partir sur Discord.', r.discord ? 'ok' : 'warn');
    charger();
  };

  f.append(lType, lNotes, zone, err, go);
  setTimeout(dessinerVignettes);
  return f;
}

async function ajouterFichiers(fichiers) {
  const images = fichiers.filter(f => f && f.type && f.type.startsWith('image/'));
  if (!images.length || !document.getElementById('c-vignettes')) return;
  const place = maxImages() - aEnvoyer.length;
  if (place <= 0) { toast(`${maxImages()} captures au plus.`, 'warn'); return; }
  if (images.length > place) toast(`Seules ${place} capture(s) ajoutée(s) sur ${images.length}.`, 'warn');
  try {
    const lues = await Promise.all(images.slice(0, place).map(f => reduire(f).then(b64 => ({ nom: f.name || 'capture collée', b64 }))));
    aEnvoyer.push(...lues);
  } catch (e) { toast('Image illisible.', 'warn'); }
  dessinerVignettes();
}

function dessinerVignettes() {
  const box = document.getElementById('c-vignettes');
  if (!box) return;
  box.replaceChildren(...aEnvoyer.map((im, i) => {
    const fig = el('figure', 'c-vignette');
    const img = el('img'); img.src = im.b64; img.alt = im.nom; img.onclick = () => agrandir(im.b64);
    const x = el('button', null, '×'); x.type = 'button'; x.dataset.tip = 'Retirer cette capture'; x.setAttribute('aria-label', 'Retirer');
    x.onclick = () => { aEnvoyer.splice(i, 1); dessinerVignettes(); };
    fig.append(img, x);
    return fig;
  }));
  const depot = box.parentElement.querySelector('.c-depot');
  if (depot) depot.classList.toggle('plein', aEnvoyer.length >= maxImages());
}

// Coller une capture (Ctrl+V) n'importe où dans la vue, quand elle est affichée.
function brancherCollage() {
  document.addEventListener('paste', (e) => {
    if (!racine || racine.hidden || document.querySelector('.f-modal')) return;
    const fichiers = Array.from((e.clipboardData && e.clipboardData.items) || []).filter(i => i.kind === 'file').map(i => i.getAsFile()).filter(Boolean);
    if (!fichiers.some(f => f.type.startsWith('image/'))) return;
    e.preventDefault();
    ajouterFichiers(fichiers);
    toast('Capture collée.');
  });
}

// ---------------------------------------------------------------- Tableau
function tableau() {
  const t = el('section', 'c-tableau');
  const filtres = el('div', 'c-filtres');
  const mien = el('button', 's-chip', 'Les miennes'); mien.type = 'button';
  mien.setAttribute('aria-pressed', String(seulementMiennes));
  mien.dataset.tip = 'Seulement les demandes que j\'ai postées ou que j\'ai prises en charge';
  mien.onclick = () => { seulementMiennes = !seulementMiennes; racine.replaceChildren(page()); };
  const actu = el('button', 's-chip', '⟳ Actualiser'); actu.type = 'button';
  actu.onclick = () => charger();
  filtres.append(mien, actu);

  const garde = (d) => !seulementMiennes || d.mienne || d.artisan;
  const par = { pending: [], progress: [], done: [] };
  for (const d of D.demandes) if (garde(d)) (par[d.status] || par.pending).push(d);

  const cols = el('div', 'c-colonnes');
  const vides = {
    pending: seulementMiennes ? 'Aucune demande de ta part en attente.' : 'Aucune demande en attente.',
    progress: 'Personne n\'est sur une commande en ce moment.',
    done: 'Pas encore de commande livrée.',
  };
  for (const [st, nom] of [['pending', 'À prendre'], ['progress', 'En cours'], ['done', 'Terminées']]) {
    const col = el('div', 'c-col'); col.dataset.statut = st;
    const h = el('h4', null);
    h.append(el('i'), document.createTextNode(nom + ' '));
    const total = st === 'done' && !seulementMiennes ? D.nb_terminees : par[st].length;
    h.append(el('span', 'c-nb', total ? String(total) : ''));
    let liste = par[st];
    if (st === 'done' && !toutesTerminees) liste = liste.slice(0, TERMINEES_VUES);
    const box = el('div', 'c-liste');
    if (liste.length) box.append(...liste.map(carte)); else box.append(el('p', 'c-vide', vides[st]));
    col.append(h, box);
    if (st === 'done' && par.done.length > TERMINEES_VUES) {
      const plus = el('button', 's-chip c-plus', toutesTerminees ? 'Ne garder que les plus récentes' : `Voir les ${par.done.length - TERMINEES_VUES} plus anciennes`);
      plus.type = 'button';
      plus.onclick = () => { toutesTerminees = !toutesTerminees; racine.replaceChildren(page()); };
      col.append(plus);
    }
    cols.append(col);
  }
  t.append(filtres, cols);
  return t;
}

function carte(d) {
  const c = el('article', 'c-carte' + (d.mienne ? ' mienne' : '') + (d.artisan ? ' artisan' : ''));
  const tete = el('div', 'c-carte-tete');
  tete.append(el('span', 'c-type', d.type));
  if (d.discord) { const b = el('span', 's-badge', 'Discord'); b.dataset.tip = 'Créée depuis Discord'; tete.append(b); }
  const qui = el('p', 'c-qui');
  qui.append(el('b', null, d.player));
  const quand = age(d.id);
  if (quand) qui.append(el('span', 'c-age', ' · ' + quand));
  c.append(tete, qui);
  if (d.notes) c.append(el('p', 'c-notes', d.notes));
  if (d.images.length) {
    const imgs = el('div', 'c-imgs');
    for (const s of d.images) { const i = el('img'); i.src = s; i.alt = 'Capture'; i.loading = 'lazy'; i.onclick = () => agrandir(s); imgs.append(i); }
    c.append(imgs);
  }
  if (d.crafter) {
    const a = el('p', 'c-artisan', d.status === 'done' ? 'Livrée par ' : 'Pris en charge par ');
    a.append(el('b', null, d.crafter));
    c.append(a);
  }

  const act = el('div', 'c-actions');
  const bouton = (txt, cls, tip, fn) => {
    const b = el('button', cls, txt); b.type = 'button';
    if (tip) b.dataset.tip = tip;
    b.onclick = async () => { if (occupe) return; occupe = true; b.disabled = true; try { await fn(); } finally { occupe = false; b.disabled = false; } };
    act.append(b);
  };
  const dr = d.droits;
  if (dr.prendre) bouton('✋ Prendre en charge', 's-chip c-prim', 'Tu t\'en occupes : l\'encart du salon l\'indique.', () => agir(d, 'prendre', 'Commande prise en charge.'));
  if (dr.terminer) bouton('✅ Terminée', 's-chip c-prim', 'Marquer la commande livrée : l\'encart devient un remerciement.', () => agir(d, 'terminer', 'Commande marquée terminée.'));
  if (dr.laisser) bouton('↩️ Laisser', 's-chip', 'Rendre la commande : elle repasse « à prendre ».', () => agir(d, 'laisser', 'Commande rendue, elle repasse à prendre.'));
  if (dr.captures) bouton('📎 Captures', 's-chip', `Ajouter des captures (${maxImages() - d.images.length} possibles)`, () => ajouterCaptures(d));
  if (dr.supprimer) bouton('🗑️', 's-chip c-suppr', d.mienne ? 'Supprimer ma demande' : 'Supprimer la demande (admin)', async () => {
    if (!(await confirmer('Supprimer cette demande ? Elle disparaît du site et son encart Discord est retiré. Impossible de revenir en arrière.', 'Supprimer'))) return;
    await agir(d, 'supprimer', 'Demande supprimée.');
  });
  if (act.children.length) c.append(act);
  return c;
}

async function agir(d, quoi, ok) {
  let r;
  try { r = await api('agir', ctx.jeton, { id: d.id, quoi }, API); } catch (e) { r = { error: 'serveur injoignable' }; }
  if (r.error) { toast(r.error, 'warn'); charger(); return; }
  toast(ok);
  await charger();
}

function ajouterCaptures(d) {
  return new Promise((fini) => {
    const inp = el('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp'; inp.multiple = true;
    inp.onchange = async () => {
      const fichiers = Array.from(inp.files || []).slice(0, maxImages() - d.images.length);
      if (!fichiers.length) { fini(); return; }
      let r;
      try {
        const b64 = await Promise.all(fichiers.map(f => reduire(f)));
        r = await api('captures', ctx.jeton, { id: d.id, images: b64 }, API);
      } catch (e) { r = { error: 'envoi impossible' }; }
      if (r.error) toast(r.error, 'warn'); else toast('Captures ajoutées.');
      await charger();
      fini();
    };
    // Fenêtre de fichiers fermée sans choix : rien ne se passe, on libère le bouton.
    window.addEventListener('focus', () => setTimeout(() => { if (!inp.files || !inp.files.length) fini(); }, 600), { once: true });
    inp.click();
  });
}
