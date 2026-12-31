// Fantômes : l'API réelle, sur une copie isolée (dossier temporaire, session simulée, aucun webhook).
//   node jeux/tests/fantomes_api.test.cjs      (PHP : variable PHP, sinon C:\php\php.exe)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { spawn } = require('child_process'), { createHash } = require('crypto');
const PHP = process.env.PHP || (fs.existsSync('C:/php/php.exe') ? 'C:/php/php.exe' : 'php'), PORT = 8900 + process.pid % 90, ICI = path.join(__dirname, '..');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'fantomes-')); fs.mkdirSync(path.join(D, 'jeux/data'), { recursive: true });
for (const f of ['scores_api.php', 'games_catalog.php', 'weekly_reset.php']) fs.copyFileSync(path.join(ICI, f), path.join(D, 'jeux', f));
fs.writeFileSync(path.join(D, 'discord_oauth.php'), "<?php $q = rawurldecode($_SERVER['HTTP_X_JOUEUR'] ?? ''); session_save_path(__DIR__); session_id(sha1($q)); session_start(['use_cookies' => 0]); $_SESSION['user'] = $q;");
const srv = spawn(PHP, ['-S', '127.0.0.1:' + PORT, '-t', D], { stdio: 'ignore' }), J = 'worm_rider_3d', dodo = m => new Promise(r => setTimeout(r, m));
const api = (qui, c) => fetch(`http://127.0.0.1:${PORT}/jeux/scores_api.php`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Joueur': encodeURIComponent(qui) }, body: JSON.stringify(c) }).then(async r => { const t = await r.text(); try { return JSON.parse(t); } catch (_) { throw new Error('réponse illisible : ' + t.slice(0, 300)); } });
// Trajectoire factice : n points qui totalisent `score`
const trace = (score, n = 40) => { const o = []; let p = 0; for (let i = 1; i <= n; i++) { const q = Math.floor(score * i / n), dp = q - p; p = q; o.push(60, 0, 6, dp & 255, dp >> 8); } return Buffer.from(o).toString('base64'); };
const lisJ = f => JSON.parse(fs.readFileSync(path.join(D, 'jeux/data', f), 'utf8')), FAN = () => fs.readdirSync(path.join(D, 'jeux/data/fantomes'));
let secret, n = 0; const ok = async (nom, f) => { await f(); n++; console.log('ok  ' + nom); };
const marque = async (qui, score) => { const j = await api(qui, { action: 'submit', game: J, score, duration: 60, hash: createHash('sha256').update(J + score + 60 + secret).digest('hex') }); assert(j.ok, JSON.stringify(j)); };
const depose = (qui, score, o) => api(qui, Object.assign({ action: 'trace', game: J, score, graine: 4000000000, parcours: 1, trace: trace(score) }, o));
const vieillit = () => { const f = path.join(D, 'jeux/data/scores.json'), l = JSON.parse(fs.readFileSync(f)); for (const e of l) e.ts -= 60; fs.writeFileSync(f, JSON.stringify(l)); }; // saute le délai entre deux envois
(async () => {
    for (let i = 0; i < 80; i++) { try { secret = (await api('A', { action: 'token', game: J })).secret; break; } catch (_) { await dodo(100); } } assert(secret, 'PHP ne démarre pas');
    await ok('sans session : refus', async () => { for (const a of ['trace', 'defis', 'defi']) assert.strictEqual((await api('', { action: a, game: J })).error, 'no_session'); });
    await ok('un jeu sans fantômes est refusé', async () => assert.strictEqual((await api('Azrod', { action: 'defis', game: 'orni_flap' })).error, 'unknown_game'));
    await ok('au départ, aucun défi', async () => assert.deepStrictEqual((await api('Azrod', { action: 'defis', game: J })).defis, []));
    const liste = async () => (await api('Zoé', { action: 'defis', game: J })).defis.map(x => [x.player, x.score, x.scope, x.record]), B = 'Bahlor « L\'Éclair »';
    await ok('une trajectoire sans score accepté est refusée', async () => assert.strictEqual((await depose('Azrod', 5000)).error, 'score_non_valide'));
    await marque('Azrod', 5000);
    await ok('trajectoires fausses refusées', async () => { for (const o of [{ trace: trace(4999) }, { trace: '***' }, { trace: '' }, { trace: 12 }, { graine: -1 }, { graine: 'x' }, { graine: 5e9 }, { trace: Buffer.alloc(5 * 18001).toString('base64') }]) assert.strictEqual((await depose('Azrod', 5000, o)).error, 'invalid_trace', JSON.stringify(o).slice(0, 60)); });
    await ok('ancien parcours refusé', async () => assert.strictEqual((await depose('Azrod', 5000, { parcours: 0 })).error, 'parcours'));
    await ok('un autre score que celui accepté est refusé', async () => assert.strictEqual((await depose('Azrod', 5001)).error, 'score_non_valide'));
    await ok('la course acceptée laisse son fantôme, une seule fois', async () => { assert.deepStrictEqual((await depose('Azrod', 5000)).garde, ['weekly', 'alltime']); assert.strictEqual((await depose('Azrod', 5000)).error, 'score_non_valide'); });
    await ok('on ne dépose pas pour un autre', async () => assert.strictEqual((await depose(B, 5000)).error, 'score_non_valide'));
    await marque(B, 3000); await depose(B, 3000);
    await ok('liste : par score, sans doublon', async () => assert.deepStrictEqual(await liste(), [['Azrod', 5000, 'weekly', true], [B, 3000, 'weekly', false]]));
    await ok('le défi rend la graine et la trajectoire à l\'identique', async () => { const j = await api('Zoé', { action: 'defi', game: J, player: B, scope: 'weekly' }); assert.deepStrictEqual([j.graine, j.score, j.trace], [4000000000, 3000, trace(3000)]); });
    await ok('joueur ou nom piégé : introuvable', async () => { for (const p of ['Inconnu', '../../scores', ['x'], null]) assert.strictEqual((await api('Zoé', { action: 'defi', game: J, player: p })).error, 'introuvable'); });
    // Le cas réel du 2026-12-30 : un vieux record énorme, sans trajectoire
    const F = path.join(D, 'jeux/data/scores.json'), FW = path.join(D, 'jeux/data/scores_weekly.json'), plus = (f, e) => fs.writeFileSync(f, JSON.stringify([...JSON.parse(fs.readFileSync(f)), e])), vieux = { player: 'Ancien', game: J, score: 341202, duration: 60, ts: 0 };
    plus(F, vieux); plus(FW, vieux); await marque('Ancien', 12000);
    await ok('sous son vieux record, la course laisse quand même un fantôme', async () => { assert.deepStrictEqual((await depose('Ancien', 12000)).garde, ['weekly', 'alltime']); assert.deepStrictEqual((await liste())[0], ['Ancien', 12000, 'weekly', false]); });
    await ok('une course moins bonne ne remplace pas le fantôme', async () => { await marque('Ancien', 800); assert.deepStrictEqual((await depose('Ancien', 800)).garde, []); assert.strictEqual((await liste())[0][1], 12000); });
    vieillit(); await marque('Azrod', 9000); await depose('Azrod', 9000);
    await ok('une meilleure remplace l\'ancienne, sans rien laisser traîner', async () => { const l = FAN(); assert.strictEqual(l.length, 6, l.join()); assert(!l.some(f => f.includes('.5000.') || f.endsWith('.tmp'))); });
    await ok('après le mardi, il reste la meilleure course de chacun ; une nouvelle course de la semaine s\'ajoute', async () => {
        for (const f of FAN()) if (f.includes('.weekly.')) { const t = Date.now() / 1000 - 8 * 86400; fs.utimesSync(path.join(D, 'jeux/data/fantomes', f), t, t); }
        assert.deepStrictEqual((await liste()).map(x => x.slice(0, 3)), [['Ancien', 12000, 'alltime'], ['Azrod', 9000, 'alltime'], [B, 3000, 'alltime']]);
        vieillit(); await marque('Azrod', 700); assert.deepStrictEqual((await depose('Azrod', 700)).garde, ['weekly']); assert.deepStrictEqual((await liste()).slice(-1)[0], ['Azrod', 700, 'weekly', false]);
    });
    await ok('score retiré par un admin : son fantôme disparaît', async () => { fs.writeFileSync(F, JSON.stringify(lisJ('scores.json').filter(e => e.player !== 'Ancien'))); assert(!(await liste()).some(x => x[0] === 'Ancien')); assert.strictEqual((await api('Zoé', { action: 'defi', game: J, player: 'Ancien', scope: 'alltime' })).error, 'introuvable'); });
    await ok('les classements n\'ont pas bougé', async () => assert.deepStrictEqual(lisJ('scores.json').map(e => [e.player, e.score]).sort(), [['Azrod', 9000], [B, 3000]]));
    // ---- Course de la semaine ----
    const K = 'worm_rider_3d_semaine', sem = q => api(q, { action: 'semaine', game: K }), G = (await sem('Zoé')).graine;
    const court = (qui, score, o) => api(qui, Object.assign({ action: 'submit', game: K, score, duration: 60, graine: G, hash: createHash('sha256').update(K + score + 60 + secret).digest('hex') }, o));
    const laisse = (qui, score, o) => api(qui, Object.assign({ action: 'trace', game: K, score, graine: G, parcours: 1, trace: trace(score) }, o));
    await ok('semaine : même parcours pour tous, fin un mardi 05:00 UTC à venir', async () => { const a = await sem('Zoé'), b = await sem('Azrod'), f = new Date(a.fin * 1000); assert(Number.isInteger(G) && G >= 0 && G <= 0xFFFFFFFF); assert.strictEqual(b.graine, G); assert.deepStrictEqual([f.getUTCDay(), f.getUTCHours(), f.getUTCMinutes()], [2, 5, 0]); assert(a.fin * 1000 > Date.now() && a.fin * 1000 - Date.now() <= 7 * 864e5); assert.deepStrictEqual([a.moi, a.classement], ['Zoé', []]); });
    await ok('semaine : sans session, ou sur un jeu normal, refus', async () => { assert.strictEqual((await sem('')).error, 'no_session'); assert.strictEqual((await api('Zoé', { action: 'semaine', game: J })).error, 'unknown_game'); });
    await ok('semaine : une course faite sur un autre parcours est refusée', async () => { assert.strictEqual((await court('Azrod', 4000, { graine: G ^ 1 })).error, 'semaine_finie'); assert.strictEqual((await court('Azrod', 4000, { graine: undefined })).error, 'semaine_finie'); });
    const tout = fs.readFileSync(F, 'utf8'); await court('Azrod', 4000); await laisse('Azrod', 4000); await court('Zoé', 2500); await laisse('Zoé', 2500);
    await ok('semaine : classement à part, le Hall of Fame ne bouge pas', async () => { assert.deepStrictEqual((await sem('Zoé')).classement, [{ player: 'Azrod', score: 4000 }, { player: 'Zoé', score: 2500 }]); assert.strictEqual(fs.readFileSync(F, 'utf8'), tout); assert(!FAN().some(f => f.startsWith(K + '.alltime'))); });
    await ok('semaine : deux envois collés sont refusés, un moins bon essai ne remplace rien', async () => { assert.strictEqual((await court('Azrod', 9999)).error, 'cooldown'); const l = JSON.parse(fs.readFileSync(FW)); for (const e of l) e.ts -= 60; fs.writeFileSync(FW, JSON.stringify(l)); assert.strictEqual((await court('Azrod', 10)).new_personal, false); assert.strictEqual((await sem('Zoé')).classement[0].score, 4000); });
    await ok('semaine : fantômes du parcours en cours, séparés de ceux des courses libres', async () => { assert.deepStrictEqual((await api('Zoé', { action: 'defis', game: K })).defis.map(x => [x.player, x.score]), [['Azrod', 4000], ['Zoé', 2500]]); assert.strictEqual((await api('Zoé', { action: 'defi', game: K, player: 'Azrod', scope: 'weekly' })).graine, G); assert(!(await liste()).some(x => x[1] === 4000)); });
// Annonces : faux Discord local, jamais le vrai
    const recus = [], faux = require('http').createServer((q, r) => { let t = ''; q.on('data', d => t += d).on('end', () => { recus.push(JSON.parse(t).embeds[0]); r.writeHead(204).end(); }); }); await new Promise(r => faux.listen(0, '127.0.0.1', r));
    fs.writeFileSync(path.join(D, 'jeux/data/discord_webhook.txt'), `http://127.0.0.1:${faux.address().port}/`); await court('Mal*ice_', 1500);
    const cron = (...o) => new Promise((r, x) => require('child_process').execFile(PHP, [path.join(D, 'jeux/weekly_reset.php'), ...o], { encoding: 'utf8' }, (e, t) => e ? x(new Error(t)) : r(t))), avantCron = fs.readFileSync(FW, 'utf8');
    await ok('annonce en simulation : rien n\'est envoyé, rien n\'est effacé', async () => { for (const o of [['--dry'], ['--annonce-course', '--dry']]) { const t = await cron(...o); assert(/\[DRY\] annonce de la course/.test(t) && t.includes('Azrod'), t); } assert.strictEqual(recus.length, 0); assert.strictEqual(fs.readFileSync(FW, 'utf8'), avantCron); });
    await ok('annonce de lancement : un seul message, aucune remise à zéro', async () => { await cron('--annonce-course'); assert.strictEqual(recus.length, 1); assert(recus[0].title.includes('est ouverte') && recus[0].description.includes('worm_rider_3d.html?semaine') && recus[0].fields[0].name.includes('En tête')); assert.strictEqual(fs.readFileSync(FW, 'utf8'), avantCron); recus.length = 0; });
    await ok('le mardi : annonce générale, puis celle de la course avec son podium, sans doublon', async () => {
        const t = await cron(); assert.strictEqual(recus.length, 2, t); const [g, k] = recus; assert(g.title.includes('Tempête') && !JSON.stringify(g).includes('course de la semaine')); assert(g.fields[0].value.includes('Worm Rider'));
        assert.strictEqual(k.fields[0].name, '🏆 Podium de la course écoulée (3 participants)'); assert.deepStrictEqual(k.fields[0].value.split('\n'), ['🥇 **Azrod** — 4 000', '🥈 **Zoé** — 2 500', '🥉 **Mal\\*ice\\_** — 1 500']);
        assert.deepStrictEqual(lisJ('scores_weekly.json'), []); const a = fs.readdirSync(path.join(D, 'jeux/data/weekly_archive')); assert.strictEqual(lisJ('weekly_archive/' + a[0]).champions[K].player, 'Azrod'); recus.length = 0;
    });
    await ok('le mardi, si personne n\'a couru : pas de podium, mais la nouvelle course est annoncée', async () => { await cron(); assert.strictEqual(recus.length, 2); assert.deepStrictEqual(recus[1].fields, []); assert(recus[1].title.includes('nouvelle course')); }); faux.close();
    console.log(n + ' tests passés');
})().catch(e => { console.error('ÉCHEC', e); process.exitCode = 1; }).finally(() => { srv.kill(); setTimeout(() => { try { fs.rmSync(D, { recursive: true, force: true }); } catch (_) {} process.exit(); }, 300); });
