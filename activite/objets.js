// Activité Discord — vue « Objets » : les fiches objets du bot, en grand, dans Discord.
// Ouverte par le bouton 🔎 du menu /havres et la tuile de l'accueil ; /objet tapé et le
// clic droit « Fiches objets » restent les réponses rapides du bot.
//
// À gauche : recherche instantanée (tous les mots tapés, accents et « Mk 6 » indifférents)
// et parcours par famille et catégorie. À droite : la fiche, composée par le serveur avec
// le code du bot (objets_api.php) : la même fiche partout. « Publier dans le salon » la
// poste par le bot, comme le bouton de la réponse privée de /objet.

import { api, ouvrirLien } from './discord.js?v=20';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const API = 'objets_api.php';
const MAX_LISTE = 150;
const RARETE = { Unique: 'Unique', Memento: 'Memento' };

let racine = null;
let ctx = null;
let I = null;                       // index : { items, groupes, date }
let groupe = '';                    // famille choisie ('' = toutes)
let cat = '';                       // catégorie choisie
let texte = '';
let choisi = '';                    // id de la fiche affichée
let liste = null, zoneFiche = null, page = null;

/** Minuscules, sans accents, « Mk 6 » / « MK6 » → « mk6 », ponctuation → espace (comme do_norm du bot). */
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').replace(/\bmk ?(\d)\b/g, 'mk$1').trim();

/**
 * @param {HTMLElement} conteneur
 * @param {object|null} contexte  contexte Discord (null = aperçu hors Discord)
 */
export function demarrerObjets(conteneur, contexte) {
  ctx = contexte;
  if (racine === conteneur && I) return;        // déjà montée : on garde recherche et fiche
  racine = conteneur;
  charger();
}

function toast(msg, type = 'ok') {
  let t = document.getElementById('c-toast');      // même bandeau que la vue Commandes (commandes.css)
  if (!t) { t = el('div'); t.id = 'c-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.dataset.type = type; t.classList.add('visible');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('visible'), 2800);
}

function icone(src, cls) {
  const box = el('span', cls);
  if (src) {
    const i = el('img'); i.src = src; i.alt = ''; i.loading = 'lazy';
    i.onerror = () => { i.remove(); box.classList.add('sans'); };   // CDN injoignable : la case reste vide
    box.append(i);
  } else box.classList.add('sans');
  return box;
}

// ---------------------------------------------------------------- Chargement
async function charger() {
  const tete = el('div', 's-entete');
  tete.append(el('h2', null, 'Fiches objets'),
    el('p', null, 'Armes, tenues, outils et augments : stats, classement dans leur catégorie, où les trouver, recette. Les mêmes fiches que /objet.'));
  if (!ctx || !ctx.jeton) {
    const p = el('div', 'o-page o-seule'); p.append(tete, el('div', 's-vide', ctx && ctx.erreur ? 'Identification Discord impossible : ' + ctx.erreur
      : 'Ouverte dans Discord, cette page cherche et affiche les fiches des objets du jeu.'));
    racine.replaceChildren(p);
    return;
  }
  racine.replaceChildren(el('div', 's-vide o-attente', 'Chargement des objets…'));
  let r;
  try { r = await api('index', ctx.jeton, {}, API); } catch (e) { r = { error: 'serveur injoignable' }; }
  if (r.error) { racine.replaceChildren(el('div', 's-vide o-attente', 'Objets indisponibles : ' + r.error)); return; }
  I = r;
  for (const it of I.items) it._n = norm(it.n);
  dessiner(tete);
}

function dessiner(tete) {
  page = el('div', 'o-page');
  const gauche = el('section', 'o-gauche');

  const rech = el('input', 's-recherche o-recherche');
  rech.type = 'search'; rech.placeholder = 'Chercher un objet (ex. : ceinture elohim, karpov mk6)…'; rech.value = texte;
  rech.oninput = () => { texte = rech.value; remplir(); };

  const familles = el('div', 'o-familles');
  const puce = (id, nom) => {
    const b = el('button', 's-chip', nom); b.type = 'button';
    b.setAttribute('aria-pressed', String(groupe === id));
    b.onclick = () => { groupe = id; cat = ''; familles.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); majCats(); remplir(); };
    return b;
  };
  familles.append(puce('', 'Tout'), ...I.groupes.map(g => puce(g.id, g.nom)));

  const cats = el('select', 's-input o-cats');
  const majCats = () => {
    const g = I.groupes.find(x => x.id === groupe);
    cats.hidden = !g;
    if (!g) return;
    const tout = el('option', null, 'Toutes les catégories'); tout.value = '';
    cats.replaceChildren(tout, ...g.cats.map(c => { const o = el('option', null, c.nom); o.value = c.id; return o; }));
    cats.value = cat;
  };
  cats.onchange = () => { cat = cats.value; remplir(); };
  majCats();

  liste = el('div', 'o-liste');
  const pied = el('p', 'o-source', I.date ? 'Données gaming.tools du ' + I.date + ', recoupées avec les fichiers du jeu.' : '');
  gauche.append(rech, familles, cats, liste, pied);

  zoneFiche = el('section', 'o-fiche');
  page.append(gauche, zoneFiche);
  if (tete) { const cadre = el('div', 'o-cadre'); cadre.append(tete, page); racine.replaceChildren(cadre); }
  remplir();
  if (choisi) ouvrir(choisi, false); else zoneFiche.append(el('div', 's-vide o-invite', 'Choisis un objet dans la liste, ou tape son nom.'));
  setTimeout(() => rech.focus(), 50);
}

// ---------------------------------------------------------------- Liste
function filtrer() {
  const mots = norm(texte).split(' ').filter(Boolean);
  let res = I.items.filter(it => (!groupe || it.g === groupe) && (!cat || it.c === cat)
    && mots.every(m => it._n.includes(m)));
  const d = mots[0] || '';
  res.sort((a, b) => (d ? (a._n.startsWith(d) ? 0 : 1) - (b._n.startsWith(d) ? 0 : 1) : 0)
    || (b.t ?? -1) - (a.t ?? -1) || a._n.localeCompare(b._n));
  return res;
}

function remplir() {
  const res = filtrer();
  if (!res.length) { liste.replaceChildren(el('div', 's-vide', 'Aucun objet ne correspond. Essaie un seul mot du nom.')); return; }
  const lignes = res.slice(0, MAX_LISTE).map(it => {
    const b = el('button', 'o-ligne' + (it.id === choisi ? ' choisi' : '') + (it.r ? ' o-' + it.r.toLowerCase() : ''));
    b.type = 'button'; b.dataset.id = it.id;
    const txt = el('span', 'o-ligne-txt');
    txt.append(el('span', 'o-ligne-nom', it.n), el('span', 'o-ligne-cat', [it.cl, it.t != null ? 'T' + it.t : '', RARETE[it.r] || ''].filter(Boolean).join(' · ')));
    b.append(icone(it.i, 'o-ico'), txt);
    b.onclick = () => ouvrir(it.id, true);
    return b;
  });
  if (res.length > MAX_LISTE) lignes.push(el('div', 'o-plus', `${res.length - MAX_LISTE} autres : précise la recherche.`));
  liste.replaceChildren(...lignes);
}

// ---------------------------------------------------------------- Fiche
// Texte de l'encadré du bot (Markdown de Discord) en HTML sûr : on échappe tout, puis
// liens [texte](url), **gras**, *italique*, paragraphes. Les liens passent par le SDK.
function markdown(src) {
  const esc = String(src || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enLigne = (t) => t
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="#" data-lien="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/\*([^*]+)\*/g, '<i>$1</i>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>');
  return esc.split(/\n\n+/).map(p => '<p>' + enLigne(p) + '</p>').join('');
}

async function ouvrir(id, faireDefiler) {
  choisi = id;
  liste.querySelectorAll('.o-ligne').forEach(b => b.classList.toggle('choisi', b.dataset.id === id));
  page.classList.add('avec-fiche');
  zoneFiche.replaceChildren(el('div', 's-vide o-invite', 'Chargement de la fiche…'));
  let r;
  try { r = await api('fiche', ctx.jeton, { id }, API); } catch (e) { r = { error: 'serveur injoignable' }; }
  if (choisi !== id) return;                                  // un autre clic entre-temps
  if (r.error) { zoneFiche.replaceChildren(el('div', 's-vide o-invite', r.error)); return; }
  const f = r.fiche;

  const carte = el('article', 'o-carte');
  carte.style.setProperty('--teinte', f.couleur);
  const retour = el('button', 's-chip o-retour', '← Liste'); retour.type = 'button';
  retour.onclick = () => page.classList.remove('avec-fiche');
  const tete = el('header', 'o-carte-tete');
  const txt = el('div');
  txt.append(el('span', 'o-carte-cat', f.categorie), el('h3', null, f.titre));
  tete.append(icone(f.icone, 'o-grande-ico'), txt);

  const desc = el('div', 'o-desc');
  desc.innerHTML = markdown(f.description);
  desc.querySelectorAll('a[data-lien]').forEach(a => a.onclick = (e) => { e.preventDefault(); ouvrirLien(ctx, a.dataset.lien); });

  const stats = el('div', 'o-stats');
  for (const s of f.stats) { const c = el('div', 'o-stat'); c.append(el('span', null, s.name), el('b', null, s.value)); stats.append(c); }

  const act = el('div', 'o-actions');
  const ou = I.salon ? '#' + I.salon : 'le salon';          // salon fixe des fiches (objet_channel_id)
  const pub = el('button', 's-publier', '📢 Publier dans ' + ou); pub.type = 'button';
  pub.dataset.tip = 'Le bot poste cette fiche dans ' + ou + ', à ton nom.';
  pub.onclick = async () => {
    pub.disabled = true;
    let p;
    try { p = await api('publier', ctx.jeton, { id, channel_id: ctx.channelId || '' }, API); } catch (e) { p = { error: 'serveur injoignable' }; }
    pub.disabled = false;
    if (p.error) toast(p.error, 'warn'); else toast('Fiche publiée dans ' + ou + '.');
  };
  act.append(pub);

  carte.append(retour, tete);
  if (f.stats.length) carte.append(stats);
  carte.append(desc);
  if (f.pied) carte.append(el('p', 'o-pied', f.pied));
  carte.append(act);
  zoneFiche.replaceChildren(carte);
  zoneFiche.scrollTop = 0;
  if (faireDefiler && matchMedia('(max-width: 760px)').matches) racine.scrollTop = 0;
}
