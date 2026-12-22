// Activité Discord — vue « Décrets » : le sondage des décrets du Landsraad de la semaine.
// Ouverte par /decret, le bouton 🏛️ du menu /havres et la tuile de l'accueil.
//
// En haut, le sondage en cours (qui l'a lancé, décrets, votes : les nombres que le
// sondage montre à tous). Dessous, les décrets du jeu : on coche les 2 ou 3 proposés
// cette semaine (Landsraad → décrets, en jeu), l'aperçu montre le message, et le bot
// publie les décrets et le sondage de la guilde (decrets_api.php → discord_decret.php).

import { api, ouvrirLien } from './discord.js?v=20';

const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const API = 'decrets_api.php';

let racine = null;
let ctx = null;
let D = null;
const choix = new Set();
let occupe = false;

/**
 * @param {HTMLElement} conteneur
 * @param {object|null} contexte  contexte Discord (null = aperçu hors Discord)
 */
export function demarrerDecrets(conteneur, contexte) {
  racine = conteneur;
  ctx = contexte;
  charger();
}

function toast(msg, type = 'ok') {
  let t = document.getElementById('c-toast');      // bandeau commun (commandes.css)
  if (!t) { t = el('div'); t.id = 'c-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.dataset.type = type; t.classList.add('visible');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('visible'), 3200);
}

// confirm() est bloqué dans le cadre de Discord : petite fenêtre maison (styles de fiche.css).
function confirmer(texte, oui) {
  return new Promise((ok) => {
    const fond = el('div', 'f-modal');
    const boite = el('div', 'f-modal-boite');
    const non = el('button', 's-chip', 'Annuler'); non.type = 'button';
    const go = el('button', 's-publier', oui); go.type = 'button';
    const fin = (v) => { fond.remove(); ok(v); };
    non.onclick = () => fin(false); go.onclick = () => fin(true);
    fond.onclick = (e) => { if (e.target === fond) fin(false); };
    const act = el('div', 'f-actions'); act.append(non, go);
    boite.append(el('p', null, texte), act);
    fond.append(boite);
    document.body.append(fond);
    go.focus();
  });
}

async function charger() {
  const page = el('div', 'd-page');
  const tete = el('div', 's-entete');
  tete.append(el('h2', null, 'Décrets du Landsraad'),
    el('p', null, 'Le sondage de la guilde : jouer le Landsraad activement ou non, au vu des décrets que le jeu propose cette semaine.'));
  page.append(tete);
  racine.replaceChildren(page);
  if (!ctx || !ctx.jeton) {
    page.append(el('div', 's-vide', ctx && ctx.erreur ? 'Identification Discord impossible : ' + ctx.erreur
      : 'Ouverte dans Discord, cette page lance le sondage des décrets de la semaine et en montre les votes.'));
    return;
  }
  page.append(el('div', 's-vide', 'Chargement…'));
  let r;
  try { r = await api('etat', ctx.jeton, {}, API); } catch (e) { r = { error: 'serveur injoignable' }; }
  if (r.error) { page.lastChild.textContent = 'Décrets indisponibles : ' + r.error; return; }
  D = r;
  choix.clear();
  if (D.existant) for (const d of D.existant.decrets) choix.add(d.id);   // remplacement : on part du sondage actuel
  page.lastChild.remove();
  tete.querySelector('h2').textContent = 'Décrets — ' + D.semaine;
  if (D.existant) page.append(enCours(D.existant));
  page.append(formulaire());
}

// ---------------------------------------------------------------- Sondage en cours
function enCours(e) {
  const s = el('section', 'd-encours');
  const h = el('div', 'd-encours-tete');
  h.append(el('h3', null, '🗳️ Sondage de la semaine'),
    e.votes ? el('span', 's-badge', e.votes.termine ? 'Terminé' : 'En cours') : '');
  s.append(h, el('p', 'd-par', 'Lancé par ' + e.par + (e.le ? ' · ' + new Date(e.le).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : '')));
  const dec = el('div', 'd-decrets-choisis');
  for (const d of e.decrets) { const c = el('div', 'd-mini'); c.append(el('span', 'd-emoji', d.emoji), el('b', null, d.nom), el('span', null, d.effet)); dec.append(c); }
  s.append(dec);
  if (e.votes) {
    const total = e.votes.reponses.reduce((n, r) => n + r.votes, 0);
    const v = el('div', 'd-votes');
    for (const r of e.votes.reponses) {
      const l = el('div', 'd-vote');
      const barre = el('div', 'd-barre'); barre.style.setProperty('--part', total ? (r.votes / total * 100).toFixed(1) + '%' : '0%');
      l.append(el('span', 'd-vote-txt', r.emoji + ' ' + r.texte), el('b', null, String(r.votes)), barre);
      v.append(l);
    }
    v.append(el('p', 'd-total', total + (total > 1 ? ' votes' : ' vote')
      + (e.votes.fin && !e.votes.termine ? ' · fin ' + new Date(e.votes.fin).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }) : '')));
    s.append(v);
  } else s.append(el('p', 'd-par', 'Votes illisibles (message retiré ou bot sans accès au salon).'));
  if (e.lien) {
    const b = el('button', 's-chip', '↗ Voir le sondage dans le salon'); b.type = 'button';
    b.onclick = () => ouvrirLien(ctx, e.lien);
    s.append(b);
  }
  return s;
}

// ---------------------------------------------------------------- Choix et publication
function formulaire() {
  const f = el('section', 'd-form');
  const ex = D.existant;
  f.append(el('h3', null, ex ? 'Corriger le sondage' : 'Lancer le sondage'));
  if (ex && !D.peut_publier) {
    f.append(el('p', 'd-aide', `Seul ${ex.par} ou un admin peut le remplacer. Une erreur dans les décrets ? Préviens-les.`));
    return f;
  }
  f.append(el('p', 'd-aide', ex
    ? 'Le sondage actuel sera retiré du salon et remplacé (ses votes sont perdus). Coche les bons décrets.'
    : 'En jeu : Landsraad → décrets. Coche les 2 ou 3 décrets proposés cette semaine, puis publie : le sondage part pour toute la guilde.'));

  const grille = el('div', 'd-grille');
  const apercu = el('div', 's-embed d-apercu');
  const go = el('button', 's-publier', ex ? 'Remplacer le sondage' : 'Publier le sondage'); go.type = 'button';
  const compte = el('span', 'd-compte');
  const maj = () => {
    grille.querySelectorAll('.d-carte').forEach(c => {
      const sel = choix.has(c.dataset.id);
      c.setAttribute('aria-pressed', String(sel));
      c.disabled = !sel && choix.size >= 3;
    });
    compte.textContent = choix.size + ' / 3' + (choix.size < 2 ? ' · encore ' + (2 - choix.size) : '');
    go.disabled = choix.size < 2 || occupe;
    const sel = D.catalogue.filter(d => choix.has(d.id));
    apercu.replaceChildren();
    apercu.append(el('div', 's-embed-auteur', 'Havres Gris · aperçu'),
      el('div', 's-embed-titre', '🏛️ Décrets du Landsraad — ' + D.semaine));
    const corps = el('div', 's-embed-desc');
    if (!sel.length) corps.append(el('p', null, 'Les décrets cochés s\'afficheront ici.'));
    for (const d of sel) { const p = el('p'); p.append(d.emoji + ' ', el('b', null, d.nom), ' — ' + d.effet); corps.append(p); }
    const q = el('div', 'd-sondage');
    q.append(el('b', null, D.question), ...D.reponses.map(r => el('span', 'd-rep', r.emoji + ' ' + r.texte)));
    apercu.append(corps, q, el('div', 's-embed-pied', 'Relevés par ' + D.moi + ' avec /decret'));
  };
  for (const d of D.catalogue) {
    const c = el('button', 'd-carte'); c.type = 'button'; c.dataset.id = d.id;
    c.append(el('span', 'd-emoji', d.emoji), el('b', null, d.nom), el('span', 'd-effet', d.effet));
    c.onclick = () => { if (choix.has(d.id)) choix.delete(d.id); else if (choix.size < 3) choix.add(d.id); maj(); };
    grille.append(c);
  }
  go.onclick = async () => {
    if (ex && !(await confirmer('Remplacer le sondage de ' + ex.par + ' ? L\'ancien est retiré du salon, ses votes sont perdus.', 'Remplacer'))) return;
    occupe = true; maj(); go.textContent = 'Publication…';
    let r;
    try { r = await api('publier', ctx.jeton, { decrets: [...choix], channel_id: ctx.channelId || '' }, API); } catch (e) { r = { error: 'serveur injoignable' }; }
    occupe = false;
    if (r.error) { go.textContent = ex ? 'Remplacer le sondage' : 'Publier le sondage'; maj(); toast(r.error, 'warn'); return; }
    toast(r.remplace ? 'Sondage remplacé.' : 'Sondage publié pour toute la guilde.');
    charger();
  };
  const bas = el('div', 'd-bas');
  bas.append(compte, go);
  const cols = el('div', 'd-cols');
  const gauche = el('div'); gauche.append(grille);
  const droite = el('div', 'd-droite'); droite.append(bas, el('span', 's-label', 'Aperçu du message'), apercu);   // le bouton d'abord : l'aperçu est long
  cols.append(gauche, droite);
  f.append(cols);
  maj();
  return f;
}
