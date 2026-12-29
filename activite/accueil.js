// Activité Discord — vue « Accueil » : la porte d'entrée de l'interface, ouverte par le
// bouton « Ouvrir l'interface » du menu /havres et par le lancement de l'Activité depuis
// Discord (App Launcher).
//
//  - cinq raccourcis : la carte du Désert profond, la création d'une activité, les
//    commandes de craft (avec le nombre de demandes à prendre), les fiches objets et les
//    décrets du Landsraad (le sondage de la semaine est-il lancé ?) ;
//  - les sorties à venir ou en cours (sortie_api.php?action=sorties) : un clic ouvre la
//    vue « Sortie » (inscription, composition), comme le bouton « Ouvrir » d'un encart.
//
// Rien de nominatif : pour chaque sortie, ce que l'encart du salon montre déjà à tous
// (activité, date, nombre d'inscrits) et la réponse de la personne elle-même.
// Toutes les familles du menu /havres ont maintenant leur vue ici, sauf l'aide (/aide).

import { api } from './discord.js?v=20';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

const PARIS = 'Europe/Paris';
const isoDuJour = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: PARIS }).format(d);   // AAAA-MM-JJ
const enDate = (iso) => new Date(iso + 'T00:00:00Z');
const jourLong = (iso) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(enDate(iso));

/** « ce soir 21:00 », « demain 21:00 », « samedi 27 décembre 21:00 ». */
function quand(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date || '')) return '';
  const auj = isoDuJour(new Date());
  const dem = isoDuJour(new Date(Date.now() + 86400000));
  let j = jourLong(s.date);
  if (s.date === auj) j = /^(1[8-9]|2\d)/.test(s.heure || '') ? 'ce soir' : 'aujourd\'hui';
  else if (s.date === dem) j = 'demain';
  return j + (s.heure ? ' · ' + s.heure.replace(':', 'h') : '') + (s.duree ? ' · ' + s.duree : '');
}

const REPONSE = { present: '✅ Inscrit', maybe: '❔ Peut-être', absent: '❌ Absent' };

let racine = null;
let ctx = null;
let aller = () => {};

/**
 * @param {HTMLElement} conteneur
 * @param {object|null} contexte   contexte Discord (null = aperçu hors Discord)
 * @param {(vue: string, id?: string) => void} versVue  change de vue (index.html)
 */
export function demarrerAccueil(conteneur, contexte, versVue) {
  racine = conteneur;
  ctx = contexte;
  aller = versVue;
  dessiner();
}

function tuile({ ico, nom, desc, img, badge, tip, action, classe }) {
  const t = el('button', 's-tuile a-tuile' + (classe ? ' ' + classe : ''));
  t.type = 'button';
  if (img) t.style.setProperty('--img', `url("${img}")`);
  const haut = el('div', 's-tuile-haut');
  haut.append(el('span', 's-ico', ico));
  if (badge) {
    const b = el('span', 's-badge' + (badge.classe ? ' ' + badge.classe : ''), badge.txt);
    if (badge.tip) b.dataset.tip = badge.tip;
    haut.append(b);
  }
  const bas = el('div', 's-tuile-bas');
  bas.append(el('span', 's-nom', nom));
  for (const d of [].concat(desc || [])) if (d) bas.append(el('span', 's-desc', d));
  t.append(haut, bas);
  if (tip) t.dataset.tip = tip;
  t.onclick = action;
  return t;
}

function dessiner() {
  const page = el('div', 'a-page');

  const entete = el('div', 's-entete');
  entete.append(el('h2', null, 'Havres Gris'),
    el('p', null, 'Le bot de la guilde, en grand, dans Discord.'));

  const raccourcis = el('div', 's-tuiles a-raccourcis');
  raccourcis.append(
    tuile({ ico: '🗺️', nom: 'Carte du Désert profond', classe: 'a-carte',
            desc: 'Épice, filons, grottes, labos et schémas uniques de la semaine.',
            action: () => aller('carte') }),
    tuile({ ico: '＋', nom: 'Nouvelle activité', img: 'sortie_api.php?action=image&f=sortie.jpg',
            desc: 'Annoncer une sortie : l\'encart part dans le salon, chacun s\'y inscrit.',
            action: () => aller('sortie') }),
    tuileCommandes(),
    tuile({ ico: '🔎', nom: 'Fiches objets', classe: 'a-objets',
            desc: 'Armes, tenues, outils, augments : stats, classement, où les trouver, recette.',
            action: () => aller('objets') }),
    tuileDecrets(),
    tuile({ ico: '⚖️', nom: 'Partage de farm', classe: 'a-farm',
            desc: 'Épice, stravidium, titane, plastanium : qui était là, et à chacun sa part.',
            action: () => aller('farm') }),
  );

  const bloc = el('section', 'a-bloc');
  const titre = el('h3', 'a-titre', '📅 Sorties à venir');
  const liste = el('div', 's-tuiles a-liste');
  liste.append(el('div', 's-vide', 'Chargement des sorties…'));
  bloc.append(titre, liste);

  const pied = el('p', 'a-pied', 'Tout le bot tient aussi dans le menu ');
  pied.append(el('code', null, '/havres'), document.createTextNode(', à taper dans n\'importe quel salon ; la liste des commandes : '),
    el('code', null, '/aide'), document.createTextNode('.'));

  page.append(entete, raccourcis, bloc, pied);
  racine.replaceChildren(page);
  chargerSorties(liste);
}

// Commandes de craft : le nombre de demandes à prendre s'affiche en badge dès qu'il est connu.
// Décrets : le badge dit si le sondage de la semaine est lancé (sans lire les votes).
function tuileDecrets() {
  const t = tuile({ ico: '🏛️', nom: 'Décrets du Landsraad', classe: 'a-decrets',
                    desc: 'Le sondage de la semaine : jouer le Landsraad activement ou non.',
                    action: () => aller('decrets') });
  if (ctx && ctx.jeton) {
    api('resume', ctx.jeton, {}, 'decrets_api.php').then((r) => {
      if (!r || r.error) return;
      const b = r.lance ? el('span', 's-badge', '✅ Lancé') : el('span', 's-badge a-encours', 'À lancer');
      b.dataset.tip = r.lance ? 'Sondage de la semaine lancé par ' + r.par + '.' : 'Personne n\'a encore lancé le sondage de cette semaine.';
      t.querySelector('.s-tuile-haut').append(b);
    }).catch(() => {});
  }
  return t;
}

function tuileCommandes() {
  const t = tuile({ ico: '🛠️', nom: 'Commandes de craft', classe: 'a-commandes',
                    desc: 'Raffinage, fabrication, schémas : demander, prendre en charge, livrer.',
                    action: () => aller('commandes') });
  if (ctx && ctx.jeton) {
    api('resume', ctx.jeton, {}, 'commandes_api.php').then((r) => {
      if (!r || r.error) return;
      const bouts = [];
      if (r.a_prendre) bouts.push(r.a_prendre + ' à prendre');
      if (r.je_fabrique) bouts.push(r.je_fabrique + ' en cours chez toi');
      if (r.j_attends) bouts.push(r.j_attends + ' que tu attends');
      if (!bouts.length) return;
      const b = el('span', 's-badge' + (r.a_prendre ? ' a-encours' : ''), bouts[0]);
      if (bouts.length > 1) b.dataset.tip = bouts.join(' · ');
      t.querySelector('.s-tuile-haut').append(b);
    }).catch(() => {});
  }
  return t;
}

async function chargerSorties(liste) {
  const vide = (txt) => liste.replaceChildren(el('div', 's-vide', txt));
  if (!ctx || !ctx.jeton) {
    vide(ctx && ctx.erreur ? 'Identification Discord impossible : ' + ctx.erreur
                           : 'Ouverte dans Discord, cette page liste ici les sorties à venir de la guilde.');
    return;
  }
  let r;
  try { r = await api('sorties', ctx.jeton); } catch (e) { r = { error: 'serveur injoignable' }; }
  if (r.error) { vide('Sorties indisponibles : ' + r.error); return; }
  if (!r.sorties.length) {
    liste.replaceChildren(el('div', 's-vide', 'Aucune sortie prévue pour l\'instant.'));
    const go = el('button', 's-chip a-lancer', '＋ En organiser une');
    go.type = 'button';
    go.onclick = () => aller('sortie');
    liste.append(go);
    return;
  }
  liste.replaceChildren(...r.sorties.map(s => {
    const monStatut = s.moi && REPONSE[s.moi.statut];
    const badge = s.en_cours
      ? { txt: '● En cours', classe: 'a-encours', tip: 'La sortie a commencé et n\'est pas terminée.' }
      : (monStatut ? { txt: monStatut, classe: 'a-moi', tip: 'Ta réponse' + (s.moi.poste ? ' : ' + s.moi.poste : '') + '.' } : null);
    const compte = s.presents + (s.presents > 1 ? ' inscrits' : ' inscrit') + (s.peut_etre ? ' · ' + s.peut_etre + ' peut-être' : '');
    return tuile({
      ico: s.icon || '📅', img: s.image, badge,
      nom: s.titre || s.label,
      desc: [s.titre && s.titre !== s.label ? s.label : '', quand(s), '👥 ' + compte],
      tip: 'Ouvrir la sortie : inscription' + (s.site ? ', composition' : '') + '.',
      action: () => aller('fiche', s.id),
    });
  }));
}
