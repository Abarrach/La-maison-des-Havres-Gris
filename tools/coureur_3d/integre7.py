# Passage de l'essai au vrai jeu du hub : scores, classement, plus de raccourcis d'essai. À lancer après charge6.py.
import io
def ouvre(f): return io.open(f,encoding='utf-8').read()
def ecrit(f,s): io.open(f,'w',encoding='utf-8',newline='\n').write(s)
s=ouvre('vue.js')
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("new URLSearchParams(location.search)","new URLSearchParams(window.__BANC ? location.search : '')",2)
r("/* essai : ?zone=1 à 4 démarre","/* banc d'essai seulement : ?zone=1 à 4 démarre"); r("/* essai : ?voir=ver ou","/* banc d'essai seulement : ?voir=ver ou")
r("depuis = 0; ralenti = 1; choc = 0; acc = 0;","debut = performance.now(); $('fserveur').hidden = true; depuis = 0; ralenti = 1; choc = 0; acc = 0;")
i=s.index("function termine() {"); j=s.index("\n",i)
s=s[:i]+"""function termine() {
    ecran('fin'); depuis = 0; const nv = e.score > record, n = e.nCh - 1; if (nv) { record = e.score; ecrire('sr3d_record', record); }
    $('fscore').textContent = nf(e.score); $('frecord').textContent = nv ? 'Nouveau record personnel' : 'Ton record : ' + nf(record);
    $('fdet').textContent = nf(Math.floor(e.d)) + ' m · ' + nf(e.epice) + ' épices · ' + e.abattus + ' Harkonnens · combo x' + e.multMax + (n > 0 ? ' · ' + n + (n > 1 ? ' vers semés' : ' ver semé') : '');
    $('fcause').textContent = e.mort === 'gueule' ? 'Avalé par Shai-Hulud' : e.mort === 'crevasse' ? 'Tombé dans la crevasse' : 'Shai-Hulud t’a rattrapé';
    if (!window.__BANC) envoieScore(e.score, Math.round((performance.now() - debut) / 1000));
}

// ---- Scores : même API et même signature que les autres jeux du hub ----
const ID_JEU = 'spice_runner_3d', nf = n => Number(n).toLocaleString('fr-FR'); let secret = null, envoi = 0;
const api = c => fetch('scores_api.php', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }).then(r => r.json());
async function chercheSecret() { try { const j = await api({ action: 'token', game: ID_JEU }); if (j.ok) secret = j.secret; } catch (_) { } }
// Un score perdu doit se VOIR (deux vrais records ont disparu en silence en septembre 2026).
const REFUS = { no_session: 'ta session a expiré, reconnecte-toi au portail', invalid_score: 'il dépasse le plafond autorisé, préviens un admin', cooldown: 'deux courses trop rapprochées', storage_error: 'le serveur ne peut pas écrire, préviens un admin' };
async function envoieScore(s, dur) {
    if (s <= 0) return;
    const n = ++envoi, refuse = m => { if (n === envoi && etat === 'fin') { $('fserveur').textContent = 'Score non enregistré au classement : ' + m + '.'; $('fserveur').hidden = false; } };
    try {
        if (!secret) await chercheSecret(); if (!secret) return refuse('le serveur ne répond pas');
        const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ID_JEU + s + dur + secret)), hash = Array.from(new Uint8Array(h)).map(b => b.toString(16).padStart(2, '0')).join('');
        const j = await api({ action: 'submit', game: ID_JEU, score: s, duration: dur, hash }); if (!j.ok) { console.warn('Score refusé :', j.error); refuse(REFUS[j.error] || 'refus du serveur (' + j.error + ')'); } classement();
    } catch (_) { refuse('le serveur ne répond pas'); }
}
async function classement() {
    try {
        const j = await fetch('scores_api.php?action=leaderboard&game=' + ID_JEU + '&limit=5&scope=weekly', { credentials: 'same-origin' }).then(r => r.json()); if (!j.ok || !j.leaderboard.length) return;
        document.querySelectorAll('.lb').forEach(o => { o.hidden = false; const l = o.querySelector('ol'); l.textContent = ''; for (const x of j.leaderboard) { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('b'); a.textContent = x.player; b.textContent = nf(x.score); li.append(a, b); l.append(li); } });
    } catch (_) { }
}"""+s[j:]
r("avant = 0; ecran('menu'); }" if "avant = 0; ecran('menu'); }" in s else "avant = 0; ecran('menu');","avant = 0; if (record) $('mrecord').textContent = 'Ton record : ' + nf(record); ecran('menu'); if (!window.__BANC) { chercheSecret(); classement(); }")
r("ombV = 1;","ombV = 1, debut = 0, tPause = 0;")
i=s.index("function pause() {"); s=s[:i]+"function pause() { tPause = performance.now();"+s[i+len("function pause() {"):]
i=s.index("function reprend() {"); s=s[:i]+"function reprend() { debut += performance.now() - tPause;"+s[i+len("function reprend() {"):]
s=s.replace("'sr3d_record'","'spice_runner_3d_record'")  # repart de zéro : les records de l'essai ne comptent pas
r("(etat === 'menu' || etat === 'fin') && depuis > .7) commence()","(etat === 'menu' || etat === 'fin') && depuis > .7 && !document.getElementById('attente')) commence()")  # Entrée ne lance rien pendant le chargement
ecrit('vue.js',s)
s=ouvre('tete.html')
r("<title>Spice Runner 3D (essai) — Hub Jeux</title>","<title>Spice Runner — Hub Jeux</title>")
r('<p class="ess">Essai — aucun score envoyé</p>','')
r('<button class="grand" id="go">Courir</button><button class="bson">Son</button><a class="lien" href="hub.html">Retour aux jeux</a></div>','<button class="grand" id="go">Courir</button><button class="bson">Son</button><a class="lien" href="hub.html">Retour aux jeux</a></div><p id="mrecord"></p>')
r('lame lente</span></p></div>','lame lente</span></p><div class="lb" hidden><h2>Cette semaine</h2><ol></ol></div></div>')
r('<div id="fscore">0</div><p class="sous" id="fdet"></p>','<div id="fscore">0</div><p id="frecord"></p><p id="fserveur" role="status" hidden></p><p class="sous" id="fdet"></p>')
r('id="encore">Recommencer</button><a class="lien" href="hub.html">Retour aux jeux</a></div></div>','id="encore">Recommencer</button><a class="lien" href="hub.html">Retour aux jeux</a></div><div class="lb" hidden><h2>Cette semaine</h2><ol></ol></div></div>')
r(".ess{color:var(--ep);font-weight:600;margin:0}","")
r("</style>","""#mrecord,#frecord{margin:0;color:#ffd98a;text-shadow:0 1px 8px #000}#mrecord:empty{display:none}#fin .li,#pause .li{justify-content:center}#fserveur{margin:0;color:#ffb59a;max-width:34em}
.lb{width:min(320px,80vw);text-shadow:0 1px 8px #000}#menu .lb{position:absolute;right:max(20px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));width:230px}.lb h2{font-size:17px;margin:0 0 6px;color:var(--or)}.lb ol{list-style:none;margin:0;padding:0}.lb li{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-top:1px solid rgba(245,222,179,.18);font-size:15px}.lb span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lb b{color:#ffd98a;font-variant-numeric:tabular-nums}
@media(max-width:760px){#menu .lb{display:none}}@media(max-height:480px){.lb,#menu .aide{display:none}#fin{gap:8px}#fscore{font-size:54px}}
</style>""")
ecrit('tete.html',s)
s=ouvre('monte_cou.py')
s=s.replace("jeux/spice.html","jeux/spice_runner_3d.html"); ecrit('monte_cou.py',s)
