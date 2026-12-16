// Activité Discord — infobulles dans le thème du site, pour tout élément [data-tip].
//
// Le site a dune-tip.js ; l'Activité ne voit que son dossier, d'où cette version courte :
// une seule écoute sur le document (les vues se redessinent sans cesse), texte sur
// plusieurs lignes permis (\n), bulle gardée dans l'écran. Au doigt, pas de survol :
// un appui long (450 ms) affiche la bulle.
//
// Nom accessible : un bouton qui n'affiche qu'une icône (🛡, ⚔, ✕…) reçoit le texte de
// sa bulle en aria-label, sinon un lecteur d'écran ne lirait que l'émoji.

let bulle = null;
let cible = null;
let minuterie = 0;

function montrer(e) {
  const t = e.dataset.tip;
  if (!t) return;
  cacher();
  cible = e;
  bulle = document.createElement('div');
  bulle.className = 'bulle';
  bulle.setAttribute('role', 'tooltip');
  bulle.textContent = t;
  document.body.append(bulle);
  const r = e.getBoundingClientRect(), b = bulle.getBoundingClientRect();
  const marge = 6;
  let x = r.left + r.width / 2 - b.width / 2;
  x = Math.max(marge, Math.min(x, innerWidth - b.width - marge));
  let y = r.bottom + marge;
  if (y + b.height > innerHeight - marge) y = r.top - b.height - marge;
  bulle.style.left = x + 'px';
  bulle.style.top = Math.max(marge, y) + 'px';
}

function cacher() {
  clearTimeout(minuterie);
  if (bulle) bulle.remove();
  bulle = null; cible = null;
}

function nommer(e) {
  if (e.getAttribute('aria-label') || !e.matches('button, [role="button"]')) return;
  const txt = e.textContent.trim();
  // Que des icônes ou une marque (« ✕ », « 🛡 », « − ») : on prête le texte de la bulle.
  if (txt.length <= 3 && !/[A-Za-zÀ-ÿ0-9]{2}/.test(txt)) e.setAttribute('aria-label', e.dataset.tip);
}

document.addEventListener('pointerover', (ev) => {
  const e = ev.target.closest && ev.target.closest('[data-tip]');
  if (!e || e === cible) return;
  nommer(e);
  if (ev.pointerType === 'mouse') montrer(e);
});
document.addEventListener('pointerout', (ev) => {
  if (!cible) return;
  const vers = ev.relatedTarget;
  if (!vers || !cible.contains(vers)) cacher();
});
document.addEventListener('pointerdown', (ev) => {
  cacher();
  if (ev.pointerType === 'mouse') return;
  const e = ev.target.closest && ev.target.closest('[data-tip]');
  if (e) minuterie = setTimeout(() => montrer(e), 450);
});
document.addEventListener('pointerup', () => clearTimeout(minuterie));
document.addEventListener('scroll', cacher, true);
document.addEventListener('focusin', (ev) => {
  const e = ev.target.closest && ev.target.closest('[data-tip]');
  if (e && e.matches(':focus-visible')) { nommer(e); montrer(e); }
});
document.addEventListener('focusout', cacher);
