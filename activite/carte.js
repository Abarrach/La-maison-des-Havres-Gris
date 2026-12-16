// Activité Discord — vue « Carte DD » : la carte du Désert profond de la semaine
// (dernier relevé envoyé sur Discord, servi par releve.php). Voir README.md,
// « Activité Discord ».
const LIGNES = 'ABCDEFGHI';
const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

let D = null;            // relevé servi par releve.php
let onglet = 'ressources';
let caseChoisie = null;  // case ouverte dans l'onglet « Case »
let enAvant = [];        // cases surlignées sur la carte

// ---------------------------------------------------------------- Pourcentages
// Mêmes règles que /carte plan (dd_pct / dd_pct_site dans dd_discord.php).
const pct = (p) => p >= 0.01 ? Math.round(p * 100) + ' %' : '< 1 %';
const pctSite = (s) => (s.p || 0) <= 0 && s.pp != null ? 'PvP ' + pct(s.pp) : pct(s.p || 0) + (s.pp != null ? ' · PvP ' + pct(s.pp) : '');
const fort = (s) => Math.max(s.p || 0, s.pp || 0);

// ---------------------------------------------------------------- Carte : zoom et déplacement
const vue = $('vue'), plan = $('plan');
const V = { s: 1, x: 0, y: 0, base: 0 };
function taille() {
  const r = vue.getBoundingClientRect();
  V.base = Math.min(r.width, r.height) - 24;
  plan.style.width = plan.style.height = V.base + 'px';
}
function borner() {
  const r = vue.getBoundingClientRect(), w = V.base * V.s, m = 60;
  V.x = Math.min(r.width - m, Math.max(m - w, V.x));
  V.y = Math.min(r.height - m, Math.max(m - w, V.y));
}
function appliquer() { borner(); plan.style.transform = `translate(${V.x}px, ${V.y}px) scale(${V.s})`; }
function toutVoir() {
  const r = vue.getBoundingClientRect();
  V.s = 1; V.x = (r.width - V.base) / 2; V.y = (r.height - V.base) / 2; appliquer();
}
function zoomer(f, px, py) {
  const r = vue.getBoundingClientRect();
  if (px == null) { px = r.width / 2; py = r.height / 2; }
  const s = Math.min(8, Math.max(1, V.s * f));
  V.x = px - (px - V.x) * (s / V.s); V.y = py - (py - V.y) * (s / V.s); V.s = s; appliquer();
}
function centrerSur(cases) {
  if (!cases.length) return;
  const pts = cases.map(xy).filter(Boolean);
  const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])) + 1;
  const y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1])) + 1;
  const r = vue.getBoundingClientRect();
  const etendue = Math.max(x1 - x0, y1 - y0);
  V.s = Math.min(4, Math.max(1, 9 / (etendue + 1.2)));
  // Cases aux deux bouts de la carte : on la montre entière plutôt que décentrée.
  if (V.s < 1.3) { toutVoir(); return; }
  const c = V.base * V.s / 9;
  V.x = r.width / 2 - (x0 + x1) / 2 * c; V.y = r.height / 2 - (y0 + y1) / 2 * c; appliquer();
}
const xy = (cell) => { const r = LIGNES.indexOf(cell[0]), c = +cell.slice(1) - 1; return r < 0 || !(c >= 0 && c < 9) ? null : [c, 8 - r]; };

// Souris, doigt, pincement. Un appui sans glissement = clic sur une case.
const appuis = new Map();
let depart = null, pince = null;
vue.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.outils, .pastille')) return;
  vue.setPointerCapture(e.pointerId);
  appuis.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (appuis.size === 1) depart = { x: e.clientX, y: e.clientY, vx: V.x, vy: V.y, bouge: false };
  if (appuis.size === 2) {
    const [a, b] = [...appuis.values()];
    pince = { d: Math.hypot(a.x - b.x, a.y - b.y), s: V.s };
    depart = null;
  }
});
vue.addEventListener('pointermove', (e) => {
  if (!appuis.has(e.pointerId)) return;
  appuis.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pince && appuis.size === 2) {
    const [a, b] = [...appuis.values()], r = vue.getBoundingClientRect();
    const f = (pince.s * Math.hypot(a.x - b.x, a.y - b.y) / pince.d) / V.s;
    zoomer(f, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
  } else if (depart) {
    const dx = e.clientX - depart.x, dy = e.clientY - depart.y;
    if (Math.hypot(dx, dy) > 5) { depart.bouge = true; vue.classList.add('glisse'); }
    if (depart.bouge) { V.x = depart.vx + dx; V.y = depart.vy + dy; appliquer(); }
  }
});
function relacher(e) {
  if (!appuis.has(e.pointerId)) return;
  appuis.delete(e.pointerId);
  vue.classList.remove('glisse');
  if (depart && !depart.bouge && e.type === 'pointerup') cliquerCarte(e);
  if (appuis.size < 2) pince = null;
  depart = null;
}
vue.addEventListener('pointerup', relacher);
vue.addEventListener('pointercancel', relacher);
vue.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = vue.getBoundingClientRect();
  zoomer(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top);
}, { passive: false });
$('z-plus').onclick = () => zoomer(1.4);
$('z-moins').onclick = () => zoomer(1 / 1.4);
$('z-tout').onclick = toutVoir;
window.addEventListener('resize', () => { if (vue.offsetParent) { taille(); toutVoir(); } });

function cliquerCarte(e) {
  const r = plan.getBoundingClientRect();
  const c = Math.floor((e.clientX - r.left) / r.width * 9), l = Math.floor((e.clientY - r.top) / r.height * 9);
  if (c < 0 || c > 8 || l < 0 || l > 8) return;
  ouvrirCase(LIGNES[8 - l] + (c + 1));
}

// ---------------------------------------------------------------- Surlignage
function surligner(cases, choisie) {
  enAvant = [...new Set(cases)];
  const svg = $('calque');
  svg.replaceChildren();
  for (const cell of enAvant) {
    const p = xy(cell); if (!p) continue;
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', p[0]); rect.setAttribute('y', p[1]); rect.setAttribute('width', 1); rect.setAttribute('height', 1);
    rect.setAttribute('class', 'case-vue' + (cell === choisie ? ' choisie' : ''));
    svg.append(rect);
  }
}

// ---------------------------------------------------------------- Panneau
function changerOnglet(o) {
  onglet = o;
  document.querySelectorAll('.onglets button').forEach(b => b.setAttribute('aria-selected', b.dataset.onglet === o));
  dessiner();
}
document.querySelectorAll('.onglets button').forEach(b => b.onclick = () => changerOnglet(b.dataset.onglet));

function puceCase(cell, extra) {
  const b = el('button', 'case', cell);
  if (extra) b.append(el('small', null, extra));
  b.onclick = () => ouvrirCase(cell);
  b.onmouseenter = () => surligner([cell], cell);
  return b;
}

function dessiner() {
  const corps = $('corps');
  corps.replaceChildren();
  if (onglet === 'ressources') dessinerRessources(corps);
  else if (onglet === 'schemas') dessinerSchemas(corps);
  else dessinerCase(corps);
}

function dessinerRessources(corps) {
  if (!D.couches.length) { corps.append(el('p', 'vide', 'Rien de relevé sur cette carte.')); return; }
  for (const c of D.couches) {
    const bloc = el('div', 'bloc');
    const h = el('h2', null, c.nom);
    const cases = c.items.map(i => i.cell);
    h.onclick = () => { surligner(cases); centrerSur(cases); };
    const liste = el('div', 'cases');
    for (const i of c.items) liste.append(puceCase(i.cell, i.count ? i.count : null));
    bloc.append(h, liste);
    corps.append(bloc);
  }
  corps.append(el('p', 'note', 'Clique un titre pour tout montrer sur la carte, une case pour son détail. Les nombres sont la taille des filons.'));
}

let filtre = '';
function dessinerSchemas(corps) {
  const champ = el('input', 'recherche');
  champ.type = 'search'; champ.placeholder = 'Chercher un schéma (ex. : extracteur, Mk 6)…'; champ.value = filtre;
  const liste = el('div');
  const remplir = () => {
    liste.replaceChildren();
    const q = filtre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const plans = D.plans.filter(p => !q || p.nom.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(q));
    if (!plans.length) { liste.append(el('p', 'vide', q ? 'Aucun schéma unique de ce nom cette semaine.' : 'Aucun schéma unique relevé.')); return; }
    for (const p of plans) {
      const l = el('div', 'plan-l');
      const tete = el('button');
      tete.append(el('span', 'nom', p.nom), el('span', 'pct', 'jusqu\'à ' + pct(fort(p.sites[0]))));
      const sites = el('div', 'sites');
      for (const s of p.sites) {
        const ligne = el('div', 'site');
        ligne.append(el('b', null, s.cell), el('span', null, (D.types[s.type] || 'Site') + (s.name ? ' · ' + s.name : '')), el('span', 'pct', pctSite(s)));
        ligne.onclick = () => ouvrirCase(s.cell);
        sites.append(ligne);
      }
      tete.onclick = () => {
        const ouvert = l.classList.toggle('ouvert');
        if (ouvert) { const cs = p.sites.map(s => s.cell); surligner(cs, cs[0]); centrerSur(cs); }
      };
      l.append(tete, sites);
      liste.append(l);
    }
  };
  champ.oninput = () => { filtre = champ.value; remplir(); };
  remplir();
  corps.append(champ, liste, el('p', 'note', 'Chance par coffre, en PvE puis en PvP quand elle diffère. Même source que /carte plan.'));
}

function ouvrirCase(cell) {
  caseChoisie = cell;
  surligner([cell], cell);
  if (onglet !== 'case') changerOnglet('case'); else dessiner();
}

function dessinerCase(corps) {
  if (!caseChoisie) { corps.append(el('p', 'vide', 'Touche une case de la carte pour voir ce qu\'elle contient.')); return; }
  const f = el('div', 'fiche');
  f.append(el('h3', null, 'Case ' + caseChoisie));
  let rien = true;
  for (const c of D.couches) {
    const ici = c.items.filter(i => i.cell === caseChoisie);
    if (!ici.length) continue;
    rien = false;
    f.append(el('div', 'ligne', c.nom + (ici[0].count ? ' — ' + ici.map(i => i.count).join(', ') : '') + (ici[0].name ? ' — ' + ici.map(i => i.name).join(', ') : '')));
  }
  // Sites à schémas uniques de la case
  const sites = new Map();
  for (const p of D.plans) for (const s of p.sites) if (s.cell === caseChoisie) {
    const k = s.type + '|' + s.name;
    if (!sites.has(k)) sites.set(k, { s, plans: [] });
    sites.get(k).plans.push({ nom: p.nom, s });
  }
  for (const { s, plans } of sites.values()) {
    rien = false;
    f.append(el('div', 'ligne', (D.types[s.type] || 'Site') + (s.name ? ' « ' + s.name + ' »' : '')));
    const ul = el('ul');
    plans.sort((a, b) => fort(b.s) - fort(a.s));
    for (const p of plans) { const li = el('li'); li.append(el('span', null, p.nom), document.createTextNode(' — ' + pctSite(p.s))); ul.append(li); }
    f.append(ul);
  }
  if (rien) f.append(el('p', 'vide', 'Rien de relevé dans cette case.'));
  corps.append(f);
}

// ---------------------------------------------------------------- Bandeau et présents
function bandeau(txt, alerte) { const p = el('span', 'pastille' + (alerte ? ' alerte' : ''), txt); $('bandeau').append(p); return p; }

// ---------------------------------------------------------------- Démarrage
// La carte ne se charge qu'à sa première ouverture : lancée par /sortie, l'interface
// n'a pas à télécharger l'image de la semaine.
let pret = null;
export function demarrerCarte() { if (!pret) pret = charger(); return pret; }
// Retour sur la vue après un passage par une autre : les dimensions ont pu changer.
export function montrerCarte() { if (V.base) { taille(); toutVoir(); } }
export { bandeau };

async function charger() {
  try {
    D = await (await fetch('releve.php')).json();
  } catch (e) { D = { ok: false, error: 'Données injoignables.' }; }
  if (!D.ok) { $('attente').textContent = D.error || 'Carte indisponible.'; return; }
  $('semaine').textContent = 'Semaine du ' + D.semaine + (D.par ? ' · envoyée par ' + D.par : '');
  if (!D.a_jour) bandeau('Carte de la semaine passée : la nouvelle n\'a pas encore été envoyée', true);
  const img = $('img');
  img.onload = () => { $('attente').remove(); taille(); toutVoir(); };
  img.onerror = () => { $('attente').textContent = 'Image de la carte introuvable.'; };
  img.src = D.image;
  dessiner();
}
