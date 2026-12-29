// Activité Discord — vue « Farm » : partager la récolte d'un farm ponctuel.
//
// N'importe quel membre crée un partage, dit qui était là et ce qui a été récolté ; il peut
// le déléguer à d'autres membres. Tout le calcul vient du serveur
// (farm_api.php → epice/farm_partage.php) : ici on saisit et on affiche.

import { api } from './discord.js?v=20';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const API = 'farm_api.php';
const nb = (n) => Number(n || 0).toLocaleString('fr-FR');
const pluriel = (n, mot) => `${nb(n)} ${mot}${n > 1 ? 's' : ''}`;
const simple = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();      // recherche sans accents
const quand = (iso) => { const d = new Date(iso); return `${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`; };
const jour = (iso) => iso.split('-').reverse().join('/');

let racine = null, ctx = null;
let D = null;            // catalogue et liste (action « liste »)
let P = null;            // partage ouvert
let M = null;            // membres du Discord
let attente = {};        // modifications pas encore envoyées
let minuterie = 0, envoi = null;
let resultat = null, etat = null;

export function demarrerFarm(conteneur, contexte, id = '') {
  racine = conteneur; ctx = contexte;
  if (!ctx || !ctx.jeton) {
    racine.replaceChildren(page(el('div', 's-vide', ctx && ctx.erreur ? 'Identification Discord impossible : ' + ctx.erreur
      : 'Ouverte dans Discord, cette page partage la récolte d\'un farm entre ceux qui étaient là.')));
    return;
  }
  liste(id || (P && P.id) || '');
}

const appel = async (action, corps = {}) => {
  try { return await api(action, ctx.jeton, corps, API); } catch (e) { return { error: 'Serveur injoignable.' }; }
};

function toast(msg, type = 'ok') {
  let t = document.getElementById('c-toast');      // bandeau commun (commandes.css)
  if (!t) { t = el('div'); t.id = 'c-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.dataset.type = type; t.classList.add('visible');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('visible'), 3600);
}

// confirm() est bloqué dans le cadre de Discord.
function confirmer(texte, oui) {
  return new Promise((ok) => {
    const fond = el('div', 'f-modal'), boite = el('div', 'f-modal-boite'), act = el('div', 'f-actions');
    const fin = (v) => { fond.remove(); ok(v); };
    const go = bouton(oui, () => fin(true), 's-publier');
    fond.onclick = (e) => { if (e.target === fond) fin(false); };
    act.append(bouton('Annuler', () => fin(false)), go);
    boite.append(el('p', null, texte), act); fond.append(boite); document.body.append(fond); go.focus();
  });
}

function page(...blocs) { const p = el('div', 'p-page'); p.append(...blocs); return p; }
function bloc(titre, ...contenu) { const b = el('section', 'p-bloc'); b.append(el('h3', null, titre), ...contenu); return b; }
function replie(titre, ...contenu) {
  const d = el('details', 'p-bloc p-replie'), c = el('div', 'p-corps');
  c.append(...contenu); d.append(el('summary', null, titre), c);
  return d;
}
function bouton(txt, action, cls = 's-chip') { const b = el('button', cls, txt); b.type = 'button'; b.onclick = action; return b; }
function champ(nom, entree) { const l = el('label', 'p-champ'); l.append(el('span', 's-label', nom), entree); return l; }
function entree(valeur, surSaisie, attrs = {}) {
  const i = Object.assign(el('input', 's-input'), { value: valeur ?? '', ...attrs });
  i.oninput = () => surSaisie(i.value);
  return i;
}
// Quantité : clavier numérique sur téléphone, espaces acceptées (« 12 500 »).
function quantite(valeur, surSaisie) {
  const i = entree(valeur ? nb(valeur) : '', (v) => surSaisie(Number(v.replace(/\D/g, '') || 0)), { inputMode: 'numeric', placeholder: '0' });
  i.onblur = () => { const n = Number(i.value.replace(/\D/g, '') || 0); i.value = n ? nb(n) : ''; };
  return i;
}
function liste_deroulante(options, valeur, surChoix) {
  const s = el('select', 's-input');
  for (const [v, t] of options) { const o = el('option', null, t); o.value = v; o.selected = v === valeur; s.append(o); }
  s.onchange = () => surChoix(s.value);
  return s;
}

// ---------------------------------------------------------------- Liste et création
async function liste(ouvrir = '') {
  await vider();
  if (!D) racine.replaceChildren(page(el('div', 's-vide', 'Chargement…')));
  const r = await appel('liste');
  if (r.error) { racine.replaceChildren(page(el('div', 's-vide', r.error), bouton('Réessayer', () => liste(ouvrir)))); return; }
  D = r;
  if (ouvrir && await charger(ouvrir)) return;
  P = null;

  const tete = el('div', 's-entete');
  tete.append(el('h2', null, 'Partage de farm'),
    el('p', null, 'Pour les farms ponctuels. Tous les présents ont la même part, quel que soit le temps passé.'));

  let type = Object.keys(D.types)[0];
  const types = el('div', 'p-types'), quoi = el('p', 'p-aide', CE_QUE_C_EST[type]);
  for (const [k, t] of Object.entries(D.types)) {
    const b = bouton(`${t.icone} ${t.nom}`, () => { type = k; types.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); quoi.textContent = CE_QUE_C_EST[k]; });
    b.setAttribute('aria-pressed', k === type); types.append(b);
  }
  const titre = Object.assign(el('input', 's-input'), { maxLength: 80, placeholder: 'Facultatif' });
  const d = new Date();
  const date = Object.assign(el('input', 's-input'), { type: 'date', value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` });
  const champs = el('div', 'p-champs'); champs.append(champ('Titre', titre), champ('Date', date));
  const go = bouton('Créer le partage', async () => {
    go.disabled = true;
    const c = await appel('creer', { type, titre: titre.value, date: date.value });
    go.disabled = false;
    if (c.error) { toast(c.error, 'warn'); return; }
    ouvrirPartage(c.partage);
  }, 's-publier');
  const act = el('div', 'p-actions'); act.append(go);

  const tuile = (x) => {
    const t = el('button', 's-tuile'); t.type = 'button';
    const haut = el('div', 's-tuile-haut'), bas = el('div', 's-tuile-bas');
    haut.append(el('span', 's-ico', x.icone), el('span', 's-badge', x.noms != null ? 'Archivé' : x.publie ? 'Publié' : 'En cours'));
    bas.append(el('span', 's-nom', x.titre), el('span', 's-desc', `${jour(x.date)} · ${pluriel(x.gens, 'participant')} · ${x.resp}`));
    t.append(haut, bas); t.onclick = () => charger(x.id); return t;
  };
  const tuiles = el('div', 's-tuiles'); tuiles.append(...D.partages.map(tuile));
  const blocs = [];
  if (D.archives.length) {
    const vues = el('div', 's-tuiles'), cherche = Object.assign(el('input', 's-input p-cherche'), { placeholder: 'Chercher un titre, un participant, une date…', type: 'search' });
    cherche.setAttribute('aria-label', 'Chercher dans les archives');
    const montrer = () => {
      const q = simple(cherche.value.trim()), l = D.archives.filter(x => simple([x.titre, x.noms, x.resp, jour(x.date)].join(' ')).includes(q));
      vues.replaceChildren(...(l.length ? l.slice(0, 60).map(tuile) : [el('div', 's-vide', 'Rien ne correspond.')]));
    };
    cherche.oninput = montrer; montrer();
    blocs.push(replie(`Archives (${D.archives.length})`, el('p', 'p-aide', `Les partages publiés, gardés tels quels. Ils arrivent ici ${D.archive_jours} jours après leur publication, ou quand leur créateur les archive. Tous les membres peuvent les consulter.`), cherche, vues));
  }
  racine.replaceChildren(page(tete, bloc('Nouveau partage', types, quoi, champs, act),
    bloc('Mes partages', D.partages.length ? tuiles : el('div', 's-vide', 'Aucun pour le moment. Tu verras ici ceux que tu crées et ceux où tu es participant.')), ...blocs, blocNote()));
}

async function charger(id) {
  const r = await appel('voir', { id });
  if (r.error) { toast(r.error, 'warn'); return false; }
  ouvrirPartage(r.partage);
  return true;
}

// ---------------------------------------------------------------- Enregistrement
// Chaque saisie part toute seule après une courte pause ; un envoi à la fois.
function modifier(corps, vite = false) {
  for (const [k, v] of Object.entries(corps)) attente[k] = ['stock', 'raff', 'cases', 'corr', 'recupere'].includes(k) ? { ...attente[k], ...v } : v;
  if (etat) etat.textContent = 'Modification en cours…';
  clearTimeout(minuterie);
  minuterie = setTimeout(vider, vite ? 0 : 600);
}

// Attend que tout soit enregistré. Faux si un envoi a échoué.
async function vider() {
  clearTimeout(minuterie);
  if (envoi) await envoi;
  if (!P || !Object.keys(attente).length) return true;
  const corps = attente, id = P.id; attente = {};
  envoi = appel('enregistrer', { ...corps, id, rev: P.rev });
  const r = await envoi; envoi = null;
  if (!P || P.id !== id) return false;
  if (r.error) {
    toast(r.error, 'warn');
    if (etat) etat.textContent = 'Non enregistré';
    // Modifié ailleurs : on repart de la version du serveur. Sinon la saisie est gardée pour le prochain envoi.
    if (/modifié ailleurs/.test(r.error)) { attente = {}; await charger(id); } else attente = { ...corps, ...attente };
    return false;
  }
  P = r.partage;
  if (r.avis) toast(r.avis, 'warn');
  if (etat) etat.textContent = 'Enregistré';
  if (corps.gens && resultat) resultat._gens();
  dessinerResultat();
  return Object.keys(attente).length ? vider() : true;
}

async function action(nom, corps = {}) {
  if (!await vider()) return false;
  const r = await appel(nom, { ...corps, id: P.id });
  if (r.error) { toast(r.error, 'warn'); return false; }
  if (r.message) toast(r.message);
  if (r.partage) { P = r.partage; dessinerResultat(); }
  return true;
}

// ---------------------------------------------------------------- Un partage
function ouvrirPartage(p) {
  P = p; attente = {};
  const T = D.types[P.type];
  const haut = el('div', 'p-haut');
  etat = el('span', 'p-etat');
  haut.append(bouton('‹ Mes partages', () => liste()), el('h2', null, `${T.icone} ${P.titre}`), etat);
  resultat = el('div'); resultat._gens = resultat._totaux = resultat._aide = () => {};
  const corps = el('div', 'p-editeur' + (P.gere ? '' : ' seul'));
  if (P.gere) corps.append(saisie(T));
  corps.append(resultat);
  if (P.archive) etat.textContent = 'Archivé';
  const aide = blocAide(); resultat._aide = aide._maj;
  racine.replaceChildren(page(haut, aide, corps, blocNote()));
  dessinerResultat();
}

// ---------------------------------------------------------------- Aide
// Les étapes de CE partage : selon la récolte, la production cochée, l'avancement, et qui regarde.
// Les quatre premières portent le numéro des blocs de la page. [titre, texte, fait ?, facultatif ?]
const CE_QUE_C_EST = {
  epice: 'Vous avez récolté du sable épicé. Chacun prend sa part en sable, ou raffinée en mélange.',
  plasta: 'Vous avez récolté du stravidium, du titane ou les deux. Chacun prend sa part brute, en fibres ou en lingots de plastanium.',
  mixte: 'Vous avez récolté de l\'épice et du minerai dans la même sortie. Chacun choisit pour l\'un et pour l\'autre.',
};

function etapes() {
  const c = P.calcul, fil = D.types[P.type].filieres, epice = fil.includes('epice'), minerai = fil.includes('plasta'), publie = !!P.publie;
  const fait = c.filieres.some(f => Object.keys(f.produit).length > 0), moi = c.lignes.find(x => x.id === D.moi);
  const attendus = c.lignes.filter(x => quantites(x.part)), pris = attendus.length > 0 && attendus.every(x => x.recupere);
  const selon = (e, m) => [epice && e, minerai && m].filter(Boolean).join(' et ');
  if (!P.gere) {
    if (!moi) return [];
    const l = [];
    if (P.sondage || Object.values(moi.vote).some(Boolean)) l.push(['Choisis ta part', 'Réponds au sondage dans le salon Discord. Tu peux changer d\'avis jusqu\'à la publication. Sans réponse, ' + (fait ? 'tu prends ta part.' : 'ta part est brute.'), publie || Object.values(moi.vote).some(Boolean)]);
    l.push(['Attends la publication', `${P.createur.nom} vérifie les chiffres, puis publie le partage dans le salon.`, publie]);
    if (publie && !quantites(moi.part)) return [...l, ['C\'est fini pour toi', 'Tu as donné ta part, elle est répartie entre les autres.', true]];
    l.push(['Va chercher ta part', 'La quantité est à côté de ton nom, dans « Qui prend quoi ». Le lieu est indiqué plus bas s\'il a été précisé.', moi.recupere]);
    l.push(['Dis que tu t\'es servi', 'Clique sur « J\'ai récupéré ma part » sous le message Discord.', moi.recupere]);
    return l;
  }
  const l = [
    ['La récolte', `Compte les moissonneuses et les conteneurs pleins${epice ? ' de sable' : ''}. Ce qui reste va dans « En vrac ». Choisis la taille de la cuve si vous aviez une moissonneuse.` + (minerai ? ' Fais-le pour le stravidium, puis pour le titane.' : '')
      + ` Déjà raffiné ? Coche « Production à partager » et saisis ${selon('le mélange', 'les fibres ou les lingots')} obtenus.`.replace('le mélange obtenus', 'le mélange obtenu'), c.saisi],
    ['Qui était là', 'Tape le début d\'un nom et clique dessus. Tous les présents ont la même part.' + (c.lignes.some(x => x.id === D.moi) ? ' Tu es déjà dans la liste.' : ''), c.lignes.length > 1],
    ['Le raffinage', fait ? 'Choisis la raffinerie qui a servi : elle permet de calculer ce qui reste de la récolte. Coche le décret ou l\'artisan s\'il y en avait un.'
      : `Choisis la raffinerie que vous utilisez pour ${selon('l\'épice', 'le minerai')}. Coche le décret ou l'artisan s'il y en a un. Dans le doute, laisse comme c'est.`, publie, true],
    ['Où récupérer sa part', 'Écris où sont les coffres et jusqu\'à quand. Une capture d\'écran aide bien.', !!P.precisions || P.images.length > 0, true],
  ];
  if (!fait) l.push(['Ce que chacun veut', P.sondage ? 'Le sondage est dans le salon. Les réponses s\'affichent dans « Qui prend quoi », avec le bouton « Voir les nouvelles réponses ».'
    : `Clique sur « Demander à chacun » pour poster un sondage, ou choisis toi-même dans « Qui prend quoi » : ${epice && minerai ? 'sable ou mélange pour l\'épice ; brut, fibres ou lingots pour le minerai' : selon('sable ou mélange', 'minerai brut, fibres ou lingots')}. On peut aussi donner sa part.`, publie, true]);
  l.push(['Publier', 'Relis les parts, puis clique sur « Publier le partage ». Le message part dans le salon. Une erreur ? Corrige, puis mets le message à jour.', publie]);
  l.push(['Suivre les parts', 'Chacun clique sur « J\'ai récupéré ma part » dans Discord. Coche toi-même « Récupéré » pour les autres.' + ` Le partage s'archive tout seul au bout de ${D.archive_jours} jours.`, publie && pris]);
  return l;
}

// Ouverte la première fois ; ensuite, comme la personne l'a laissée.
function blocAide() {
  const liste = el('ol', 'p-etapes'), d = replie('❔ Comment faire', liste), CLE = 'farm_aide_fermee';
  try { d.open = localStorage.getItem(CLE) !== '1'; } catch (e) { d.open = true; }
  d.addEventListener('toggle', () => { try { localStorage.setItem(CLE, d.open ? '0' : '1'); } catch (e) { /* stockage refusé */ } });
  d._maj = () => {
    const l = P.archive ? [] : etapes(), ici = l.findIndex(x => !x[2] && !x[3]);
    d.hidden = !l.length;
    d.firstChild.textContent = '❔ Comment faire' + (ici >= 0 ? ` : étape ${ici + 1} sur ${l.length}` : '');
    liste.replaceChildren(...l.map(([nom, texte, fait, libre], i) => {
      const x = el('li', fait ? 'faite' : i === ici ? 'ici' : ''), t = el('b', null, nom);
      if (i === ici) x.setAttribute('aria-current', 'step');
      x.append(el('span', 'p-num', fait ? '✓' : String(i + 1)));
      const corps = el('div'); corps.append(t);
      if (fait) corps.append(el('span', 'p-lu', ' (fait)')); else if (libre) corps.append(el('span', 'p-libre', ' facultatif'));
      corps.append(el('p', null, texte)); x.append(corps); return x;
    }));
  };
  return d;
}

// Les règles du calcul, les mêmes pour tous les partages (farm_note, côté serveur).
function blocNote() {
  const l = el('div', 'p-details');
  for (const [nom, texte] of D.note) { const p = el('p'); p.append(el('b', null, nom + ' : '), texte); l.append(p); }
  return replie('🧮 Comment c\'est calculé', l);
}

// Partage publié : les joueurs cochent leur part depuis Discord, la page suit toute seule.
setInterval(async () => {
  const p = P, dehors = () => P !== p || envoi || Object.keys(attente).length || document.hidden || !resultat || !resultat.isConnected || resultat.contains(document.activeElement);
  if (!p || !p.publie || dehors()) return;
  const r = await appel('voir', { id: p.id });
  // Modifié par un délégué entre-temps : on ne touche à rien, l'enregistrement le signalera.
  if (r.error || dehors() || r.partage.rev !== p.rev || JSON.stringify(r.partage.calcul.lignes) === JSON.stringify(p.calcul.lignes)) return;
  P = r.partage; dessinerResultat();
}, 15000);

// Range le partage publié, ou le rouvre.
async function archiver(oui) {
  if (oui && !await confirmer('Archiver ce partage ? Il devient consultable par tous les membres, tel que publié la dernière fois.', 'Archiver')) return;
  if (!await vider()) return;
  const r = await appel('archiver', { id: P.id, archive: oui });
  if (r.error) { toast(r.error, 'warn'); return; }
  toast(r.message); ouvrirPartage(r.partage);
}

async function supprimer() {
  if (!await confirmer('Supprimer ce partage ? ' + (P.publie ? 'Il disparaît aussi des archives. Le message Discord reste dans le salon.' : 'Il n\'est pas récupérable.'), 'Supprimer')) return;
  attente = {};
  const r = await appel('supprimer', { id: P.id });
  if (r.error) { toast(r.error, 'warn'); return; }
  P = null; toast('Partage supprimé.'); liste();
}

const adresseImage = (x) => `${API}?action=image&f=${encodeURIComponent(x.split('/').pop())}`;

// En lecture : ce qui a été récolté, et dans quelles conditions c'est calculé.
function details(T) {
  const l = el('div', 'p-details'), c = P.calcul, ligne = (nom, txt) => { if (txt) { const p = el('p'); p.append(el('b', null, nom + ' : '), txt); l.append(p); } };
  for (const f of c.filieres) {
    ligne(c.filieres.length > 1 ? 'Récolte, ' + f.nom.toLowerCase() : 'Récolte', quantites(f.recolte) + (f.detail ? ` (${f.detail})` : ''));
    ligne('Production à partager', quantites(f.produit));
  }
  const r = T.filieres.map(f => (f === 'epice' ? 'épice ' : 'minerai ') + D.raffineries[f][(P.raff || {})[f] || 'grande'].toLowerCase());
  if (T.filieres.includes('plasta')) r.push('chimique ' + D.chimie[P.chimie || 'moyenne'].toLowerCase());
  ligne('Raffineries', r.join(', '));
  ligne('Cases cochées', Object.entries(D.cases).filter(([k]) => (P.cases || {})[k]).map(([, x]) => x[0]).join(', '));
  ligne('Présents', c.lignes.map(x => x.nom).join(', '));
  ligne('Créé par', P.createur.nom);
  ligne('Délégué à', P.delegues.map(x => x.nom).join(', '));
  if (P.publie) ligne('Publié', 'le ' + quand(P.publie) + (P.publie_par ? ' par ' + P.publie_par : ''));
  ligne('Pour récupérer sa part', P.precisions);
  for (const x of P.images) { const i = el('img', 'p-image'); i.src = adresseImage(x); i.alt = 'Image du partage'; l.append(i); }
  const b = bloc(P.archive ? 'Ce qui a été publié' : 'Le partage', l), a = el('div', 'p-actions');
  if (P.archive && P.archivable) a.append(bouton('Rouvrir pour corriger', () => archiver(false)));
  if (P.supprimer) a.append(bouton('Supprimer ce partage', supprimer));
  if (a.childNodes.length) b.append(a);
  return b;
}

function saisie(T) {
  const g = el('div');

  // Récolte, et production si tout a été raffiné avant le partage
  const fils = T.filieres.map(f => ({ cle: f, ...D.types[f] }));
  const bruts = fils.flatMap(f => f.champs), prods = fils.flatMap(f => f.prod);
  // Ce qui est saisi : le vrac et la production d'un côté, les contenants pleins de l'autre. Le serveur fait le total.
  const vrac = { ...P.stock, ...P.vrac }, cont = {};
  for (const k of bruts) cont[k] = { ...P.contenants[k] };
  const pilules = (nom, options, valeur, corps) => {
    const d = el('div', 'p-choix'), l = el('div', 'p-types');
    for (const [k, t] of Object.entries(options)) {
      const b = bouton(t, () => { l.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); modifier(corps(k), true); });
      b.setAttribute('aria-pressed', k === valeur); l.append(b);
    }
    d.append(el('div', 's-label', nom), l); return d;
  };
  let cuve = P.cuve; const contenances = [];
  const envoyerStock = () => modifier({ stock: { ...vrac }, contenants: cont, cuve });
  const saisir = (k, v) => { vrac[k] = v; envoyerStock(); };
  const grille = (cles) => { const d = el('div', 'p-champs'); for (const k of cles) d.append(champ(maj(D.ressources[k]), quantite(vrac[k], (v) => saisir(k, v)))); return d; };
  const totaux = {};
  const recolte = (k) => {
    const aide = el('p', 'p-sous');
    contenances.push(() => { aide.textContent = maj(Object.entries(D.contenants).map(([c, x]) => `${x.nom} ${x.plein_mot} : ${nb(c === 'moisso' ? D.cuves[cuve][k] : x.plein[k])}`).join(', ')); });
    contenances[contenances.length - 1]();
    const d = el('div', 'p-recolte'), l = el('div', 'p-contenants');
    for (const [c, x] of Object.entries(D.contenants)) l.append(champ(maj(x.noms), quantite(cont[k][c], (v) => { cont[k][c] = v; envoyerStock(); })));
    l.append(champ('En vrac', quantite(vrac[k], (v) => saisir(k, v))));
    totaux[k] = el('b');
    const t = el('div', 'p-recolte-nom', maj(D.ressources[k])); t.append(totaux[k]);
    d.append(t, l, aide);
    d.setAttribute('role', 'group'); d.setAttribute('aria-label', maj(D.ressources[k]));
    return d;
  };
  resultat._totaux = () => { for (const k of bruts) totaux[k].textContent = P.stock[k] > 0 ? nb(P.stock[k]) : ''; };
  const caseA = (nom, aide, coche, surChange) => {
    const l = el('label', 'p-case'), i = Object.assign(el('input'), { type: 'checkbox', checked: coche }), t = el('span', null, nom);
    i.onchange = () => surChange(i.checked);
    t.append(el('small', null, aide)); l.append(i, t); return l;
  };
  const production = el('div', 'p-prod'); production.hidden = !prods.some(k => P.stock[k] > 0);
  production.append(grille(prods));
  const avecProd = caseA('Production à partager', 'tout est raffiné : saisis ce que vous avez obtenu, le reste de la récolte est calculé', !production.hidden, (oui) => {
    production.hidden = !oui;
    if (!oui) { for (const k of prods) saisir(k, 0); production.querySelectorAll('input').forEach(i => { i.value = ''; }); }
  });
  const cuves = el('div', 'p-cuve'); cuves.append(pilules('Cuve de la moissonneuse, en sable épicé', Object.fromEntries(Object.entries(D.cuves).map(([c, x]) => [c, nb(x.sable)])), cuve, (c) => {
    cuve = c; contenances.forEach(f => f());
    return { stock: { ...vrac }, contenants: cont, cuve };
  }));
  g.append(bloc('1. La récolte', ...bruts.map(recolte), cuves, avecProd, production));

  // Présents
  const noms = el('div', 'p-gens'), trouves = el('div', 'p-trouves');
  const cherche = Object.assign(el('input', 's-input'), { placeholder: 'Chercher un membre du Discord…', autocomplete: 'off' });
  cherche.setAttribute('aria-label', 'Chercher un membre du Discord');
  let gens = P.calcul.lignes.map(l => ({ id: l.id, nom: l.nom }));
  const change = () => { dessinerGens(); modifier({ gens }, true); };
  const ajouter = (m) => {
    if (gens.length >= D.gens_max) { toast(`${D.gens_max} participants au plus.`, 'warn'); return; }
    gens = [...gens, m]; cherche.value = ''; trouves.replaceChildren(); change(); cherche.focus();
  };
  const dessinerGens = () => {
    noms.replaceChildren(...gens.map(x => {
      const s = el('span', 'p-gen', x.nom);
      const b = bouton('✕', () => { gens = gens.filter(y => y.id !== x.id); change(); }, null); b.setAttribute('aria-label', 'Retirer ' + x.nom);
      s.append(b); return s;
    }));
    titreGens.textContent = `2. Qui était là (${gens.length})`;
  };
  resultat._gens = () => { if (!attente.gens) { gens = P.calcul.lignes.map(l => ({ id: l.id, nom: l.nom })); dessinerGens(); } };
  cherche.oninput = async () => {
    const q = simple(cherche.value.trim());
    if (!q) { trouves.replaceChildren(); return; }
    await membres();
    if (simple(cherche.value.trim()) !== q) return;      // la saisie a continué pendant le chargement
    const pris = new Set(gens.map(x => x.id));
    const l = M.membres.filter(m => !pris.has(m.id) && (simple(m.nom).includes(q) || simple(m.pseudo).includes(q))).slice(0, 12);
    const b = l.map(m => { const x = bouton('', () => ajouter({ id: m.id, nom: m.nom }), null); x.append(el('span', null, m.nom), el('small', null, m.pseudo)); return x; });
    const nom = cherche.value.trim().slice(0, 40);
    b.push(bouton(`Ajouter « ${nom} » hors Discord`, () => ajouter({ id: 'libre_' + Date.now().toString(36), nom }), null));
    if (M.raison) b.unshift(el('p', 'p-aide', 'Liste des membres incomplète : ' + M.raison + '.'));
    trouves.replaceChildren(...b);
  };
  const bg = bloc('', noms, cherche, trouves), titreGens = bg.firstChild;
  dessinerGens();
  g.append(bg);

  // Raffinage : tout ce qui peut le changer, en boutons et cases à cocher.
  const cases = el('div');
  for (const [k, [nom, effet, fil]] of Object.entries(D.cases)) {
    if (fil && !T.filieres.includes(fil)) continue;
    cases.append(caseA(nom, typeof effet === 'string' ? effet : T.filieres.map(f => effet[f]).join(' ; '), !!(P.cases || {})[k], (oui) => modifier({ cases: { [k]: oui } }, true)));
  }
  const raff = (nom, f) => pilules(nom, D.raffineries[f], (P.raff || {})[f] || 'grande', (k) => ({ raff: { [f]: k } }));
  g.append(bloc('3. Le raffinage',
    ...(T.filieres.includes('epice') ? [raff('Raffinerie d\'épice', 'epice')] : []),
    ...(T.filieres.includes('plasta') ? [pilules('Raffinerie chimique (fibres)', D.chimie, P.chimie || 'moyenne', (k) => ({ chimie: k })), raff('Raffinerie de minerai (lingots)', 'plasta')] : []),
    cases));

  // Infos et récupération
  const infos = el('div', 'p-champs');
  infos.append(champ('Titre', entree(P.titre, (v) => modifier({ titre: v }), { maxLength: 80 })),
    champ('Date', entree(P.date, (v) => { if (v) modifier({ date: v }); }, { type: 'date' })));
  // Délégués : ils font tout ce que fait le créateur, sauf choisir les délégués et supprimer.
  const resp = el('div');
  const dessinerDelegues = () => {
    const moi = D.moi === P.createur.id, noms = el('div', 'p-gens');
    const envoyer = (l) => { P.delegues = l; modifier({ delegues: l.map(x => x.id) }, true); dessinerDelegues(); };
    noms.append(...P.delegues.map(x => {
      const s = el('span', 'p-gen' + (moi ? '' : ' fixe'), x.nom);
      if (moi) { const b = bouton('✕', () => envoyer(P.delegues.filter(y => y.id !== x.id)), null); b.setAttribute('aria-label', 'Retirer le délégué ' + x.nom); s.append(b); }
      return s;
    }));
    resp.replaceChildren(el('div', 's-label', `Créé par ${P.createur.nom}` + (P.delegues.length ? ', délégué à' : '')), noms);
    if (!moi) return;
    if (P.delegues.length < D.delegues_max) {
      const plus = bouton('Déléguer à quelqu\'un…', async () => {
        plus.disabled = true; await membres();
        const pris = new Set([P.createur.id, ...P.delegues.map(x => x.id)]), l = M.membres.filter(m => !pris.has(m.id));
        if (!l.length) { plus.disabled = false; toast('Liste des membres indisponible' + (M.raison ? ' : ' + M.raison : '') + '.', 'warn'); return; }
        const s = liste_deroulante([['', 'Choisir un membre'], ...l.map(m => [m.id, m.nom])], '', (v) => { const m = l.find(x => x.id === v); if (m) envoyer([...P.delegues, { id: m.id, nom: m.nom }]); });
        s.setAttribute('aria-label', 'Choisir un délégué'); plus.replaceWith(s); s.focus();
      });
      resp.append(plus);
    }
    resp.append(el('p', 'p-aide p-apres', 'Un délégué peut corriger, publier et archiver ce partage.'));
  };
  dessinerDelegues();
  const prec = Object.assign(el('textarea', 's-input'), { value: P.precisions || '', maxLength: 400, placeholder: 'Ex. : coffre à gauche de l\'entrée, base de la guilde, jusqu\'à dimanche' });
  prec.oninput = () => modifier({ precisions: prec.value });
  const images = el('div', 'p-actions');
  let enCours = false;
  const ajouterImage = async (fichier) => {
    if (enCours) return;
    if (P.images.length >= 2) { toast('2 images au plus. Retires-en une d\'abord.', 'warn'); return; }
    enCours = true;
    try {
      let b64; try { b64 = await reduire(fichier); } catch (e) { toast('Image illisible.', 'warn'); return; }
      if (await action('image', { image: b64 })) dessinerImages();
    } finally { enCours = false; }
  };
  // Ctrl+V d'une capture, depuis n'importe quel champ. Un texte copié se colle comme d'habitude.
  g.addEventListener('paste', (e) => {
    const x = [...(e.clipboardData ? e.clipboardData.items : [])];
    const i = x.find(y => y.kind === 'file' && y.type.startsWith('image/'));
    if (!i || x.some(y => y.type === 'text/plain')) return;
    e.preventDefault(); ajouterImage(i.getAsFile());
  });
  const dessinerImages = () => {
    const f = Object.assign(el('input'), { type: 'file', accept: 'image/*', hidden: true });
    f.onchange = () => { if (f.files[0]) ajouterImage(f.files[0]); };
    const vues = P.images.map((x, i) => {
      const fig = el('figure', 'c-vignette'), img = el('img'); img.src = adresseImage(x); img.alt = 'Image ' + (i + 1);
      const b = bouton('×', async () => { if (await action('image_retirer', { image: x })) dessinerImages(); }, null); b.setAttribute('aria-label', 'Retirer l\'image ' + (i + 1));
      fig.append(img, b); return fig;
    });
    images.replaceChildren(...vues, f, ...(P.images.length < 2 ? [bouton('Ajouter une image', () => f.click()), el('span', 'p-sous', 'ou colle-la ici avec Ctrl+V')] : []));
  };
  dessinerImages();
  g.append(bloc('4. Où récupérer sa part', prec, images));
  prec.setAttribute('aria-label', 'Où et quand récupérer sa part');
  const bi = replie('Titre, date, délégués', infos, resp);
  if (P.supprimer) {
    const a = el('div', 'p-actions');
    a.append(bouton('Supprimer ce partage', supprimer));
    bi.lastChild.append(a);
  }
  g.append(bi);
  return g;
}

const maj = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const quantites = (o) => Object.entries(o).filter(([, q]) => q > 0).map(([k, q]) => `${nb(q)} ${D.ressources[k]}`).join(' + ');
const litres = (ml) => (ml >= 100000 ? nb(Math.ceil(ml / 1000)) : nb(Math.ceil(ml / 100) / 10)) + ' L';

async function membres() {
  if (M && M.membres.length) return;
  const r = await appel('membres');
  M = r.error ? { membres: [], raison: r.error } : r;
}

function reduire(fichier, max = 1280) {
  return new Promise((ok, ko) => {
    const u = URL.createObjectURL(fichier), img = new Image();
    img.onload = () => {
      const f = Math.min(1, max / Math.max(img.width, img.height));
      const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * f), height: Math.round(img.height * f) });
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(u); ok(cv.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(u); ko(); };
    img.src = u;
  });
}

// ---------------------------------------------------------------- Résultat
// Une ressource par ligne, le nombre d'abord : se lit en colonne.
function part(o) {
  const d = el('div', 'p-quantites');
  for (const [k, q] of Object.entries(o)) if (q > 0) { const l = el('div'); l.append(el('b', null, nb(q)), ' ' + D.ressources[k]); d.append(l); }
  return d;
}

// Les parts possibles, côte à côte : ce qu'on reçoit, comment le porter.
function carteOption(o, nom, combien) {
  const d = el('div', 'p-option' + (combien ? ' prise' : '')), t = el('div', 'p-option-nom', nom.join(' '));
  if (combien) t.append(el('span', 's-badge', `${combien} ${combien > 1 ? 'joueurs' : 'joueur'}`));
  d.append(t, part(o.part));
  if (o.transport.conseil) {
    const p = el('div', 'p-port');
    p.append(el('div', 's-label', 'Transport'), el('p', 'p-sous', `${nb(o.transport.volume)} de volume, ${pluriel(o.transport.cases, 'pile')}`), el('p', 'p-sous', maj(o.transport.conseil)));
    d.append(p);
  }
  return d;
}

const noteRecup = (x) => 'Récupéré' + (x.recupere_info ? ` le ${quand(x.recupere_info.le)}, noté par ${x.recupere_info.par}` : '');

function dessinerResultat() {
  if (!P || !resultat) return;
  resultat._totaux(); resultat._aide();
  const c = P.calcul, blocs = [], vide = !c.saisi, deux = c.filieres.length > 1;

  if (vide || !c.parts) blocs.push(bloc('Une part, au choix', el('div', 's-vide', !vide ? 'Personne à qui donner une part.' : P.gere ? 'Saisis la récolte : les parts s\'affichent ici.' : 'La récolte n\'est pas encore saisie.')));
  else for (const f of c.filieres) {
    const combien = (k) => c.lignes.filter(x => x.choix[f.cle] === k).length;
    const fait = Object.keys(f.produit).length > 0;
    const o = el('div', 'p-options'); o.append(...f.options.map(x => carteOption(x, fait ? ['📦', 'Production et reste'] : f.possibles[x.choix], combien(x.choix))));
    const b = bloc((deux ? `${f.icone} ${f.nom} : une part` : 'Une part') + (f.parts > 1 ? ` sur ${f.parts}` : '') + (f.options.length > 1 ? ', au choix' : ''), o);
    if (f.trop && P.gere) b.append(el('p', 'p-aide p-apres p-alerte', `⚠️ Avec cette récolte, on obtient au plus ${nb(f.trop[1])} ${D.ressources[f.trop[0]]}. Vérifie la saisie, la raffinerie et les cases cochées.`));
    if (f.manque && f.manque[1] > 0) b.append(el('p', 'p-aide p-apres', `Pour passer tout le ${f.manque[2]} en lingots, il manque ${nb(f.manque[1])} ${D.ressources[f.manque[0]]}.`));
    if (P.gere && Object.keys(f.reste).length) b.append(el('p', 'p-aide p-apres', `Reste de l'arrondi, pour l'organisation : ${quantites(f.reste)}.`));
    blocs.push(b);
  }

  const l = bloc('Qui prend quoi');
  for (const x of c.lignes) {
    const d = el('div', 'p-ligne' + (P.gere ? '' : ' lecture')), nom = el('div', 'p-nom', x.nom);
    const q = quantites(x.part) || (Object.values(x.choix).every(k => k === 'don') ? 'Donne sa part' : '');
    if (q) nom.append(el('small', null, q));
    d.append(nom);
    if (P.gere) {
      const choix = el('div', 'p-selects');
      for (const f of c.filieres) {
        const s = liste_deroulante(Object.entries(f.possibles).map(([k, n]) => [k, n[1]]), x.choix[f.cle], (v) => modifier({ corr: { [`${f.cle}:${x.id}`]: v } }, true));
        s.setAttribute('aria-label', `Part de ${x.nom}, ${f.nom}`);
        if (f.possibles[x.vote[f.cle]]) s.dataset.tip = 'A répondu au sondage : ' + f.possibles[x.vote[f.cle]][1];
        choix.append(s);
      }
      const r = el('label', 'p-recup'), i = Object.assign(el('input'), { type: 'checkbox', checked: x.recupere });
      i.onchange = () => modifier({ recupere: { [x.id]: i.checked } }, true);
      if (x.recupere_info) r.dataset.tip = noteRecup(x);
      r.append(i, el('span', null, 'Récupéré'));
      d.append(choix, r);
    } else {
      if (x.recupere) nom.append(el('small', 'p-ok', '✅ ' + noteRecup(x)));
      d.append(el('span', 'p-sous', c.filieres.map(f => f.possibles[x.choix[f.cle]][1]).join(' · ')));
    }
    l.append(d);
  }
  if (c.cout.eau) l.append(el('p', 'p-aide p-apres', `💧 Eau pour le raffinage : ${litres(c.cout.eau)}, soit ${pluriel(c.cout.corps, 'cadavre')} en distille de mort élaboré, ou ${nb(c.cout.corps_simple)} en distille simple.`));
  blocs.push(l);

  if (P.gere) {
    const a = el('div', 'p-actions');
    const go = bouton(P.publie ? 'Mettre à jour le message Discord' : 'Publier le partage', async () => {
      if (!P.publie && !await confirmer('Publier le partage dans le salon ?' + (P.sondage ? ' Le sondage sera retiré.' : ''), 'Publier')) return;
      go.disabled = true; if (!await action('publier', { channel_id: salon() })) go.disabled = false;
    }, 's-publier');
    go.disabled = !c.parts || vide;
    if (!P.publie) {
      a.append(bouton(P.sondage ? 'Mettre à jour le sondage' : 'Demander à chacun (sondage)', async (e) => {
        if (!P.sondage && !await confirmer('Poster le sondage dans le salon ? Les participants seront mentionnés.', 'Poster')) return;
        e.target.disabled = true; if (!await action('sondage', { channel_id: salon() })) e.target.disabled = false;
      }));
      if (P.sondage) a.append(bouton('Voir les nouvelles réponses', () => action('voir')));
    }
    a.append(go);
    if (P.archivable) a.append(bouton('Archiver', () => archiver(true)));
    blocs.push(bloc('Sur Discord', el('p', 'p-aide', P.publie ? 'Publié. Chacun peut y indiquer qu\'il a récupéré sa part, et la case se coche ici. Après une autre correction, mets le message à jour.' : 'Le sondage est facultatif.' + (c.filieres.some(f => Object.keys(f.produit).length) ? '' : ' Sans réponse, la part est brute.')), a));
  }
  if (!P.gere) blocs.push(details(D.types[P.type]));
  resultat.replaceChildren(...blocs);
}

// Le salon où l'interface est ouverte ; à défaut, celui de la commande qui l'a lancée.
const salon = () => ctx.channelId || (ctx.salon && ctx.salon.id) || '';
