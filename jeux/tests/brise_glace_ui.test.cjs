'use strict';
/* Banc d'essai de l'interface de Brise-Glace : DOM et canvas simulés, réponses de l'API simulées
 * (aucun contact avec le serveur). Lancer : node jeux/tests/brise_glace_ui.test.cjs */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto, createHash } = require('node:crypto');
const Engine = require('../brise_glace_engine.js');
const View = require('../brise_glace_view.js');

function harness({ local = true, accept = true, networkFail = false } = {}) {
    const elements = new Map(), requests = [], windowHandlers = {}, documentHandlers = {};
    const gradient = { addColorStop() {} };
    const context = new Proxy({}, { get: (o, p) => p in o ? o[p] : String(p).startsWith('create') ? () => gradient : () => {}, set: (o, p, v) => (o[p] = v, true) });
    function element(id) {
        if (!elements.has(id)) elements.set(id, {
            id, hidden: false, textContent: '', style: { setProperty() {} }, dataset: {}, disabled: false, handlers: {}, children: [], width: 960, height: 640,
            classList: { toggle() {} }, addEventListener(type, fn) { this.handlers[type] = fn; }, focus() {}, setAttribute() {},
            getBoundingClientRect() { return { width: 960, height: 640, left: 0, top: 0 }; }, getContext() { return context; },
            setPointerCapture() {}, closest() { return null; }, replaceChildren() { this.children = []; }, append(...items) { this.children.push(...items); },
            get lastChild() { return this.children[this.children.length - 1]; }
        });
        return elements.get(id);
    }
    let latest, frame, nextTimer = 1, created = 0; const timers = new Map();
    class TrackedGame extends Engine.Game { constructor(seed) { super(seed); latest = this; } }
    const window = { devicePixelRatio: 1, addEventListener: (k, fn) => windowHandlers[k] = fn };
    const document = { hidden: false, getElementById: element, createElement: tag => element('created' + (created++) + tag),
        querySelectorAll: () => [], addEventListener: (k, fn) => documentHandlers[k] = fn };
    // Le module de rendu est chargé hors du bac à sable : on lui donne la fabrique de canvas du DOM simulé.
    class SandboxView extends View { constructor(c, i, o = {}) { super(c, i, { makeCanvas: () => document.createElement('canvas'), ...o }); } }
    const sandbox = { BriseGlace: { ...Engine, Game: TrackedGame }, BriseGlaceView: SandboxView, document, window, Image: class {},
        location: { hostname: local ? '127.0.0.1' : 'guild.invalid', protocol: 'http:' }, crypto: webcrypto, TextEncoder, AbortController,
        setTimeout: fn => { timers.set(nextTimer, fn); return nextTimer++; }, clearTimeout: id => timers.delete(id),
        requestAnimationFrame: fn => { frame = fn; }, console,
        fetch: async (url, options = {}) => {
            const body = options.body ? JSON.parse(options.body) : null; requests.push({ url, body });
            if (networkFail && body?.action === 'submit') throw new Error('Network failed');
            let data = { ok: true, leaderboard: [], scores: [] };
            if (body?.action === 'token') data = { ok: true, secret: 'test-only-no-live-secret' };
            if (body?.action === 'submit') data = accept ? { ok: true } : { ok: false, error: 'invalid_score', max: 500 };
            return { ok: true, json: async () => data };
        } };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../brise_glace.js'), 'utf8'), sandbox);
    let now = 100;
    return { element, requests, windowHandlers, documentHandlers, document,
        game: () => latest, click: id => element(id).handlers.click(),
        tick(seconds) { for (let i = 0; i < seconds * 60; i++) { now += 1000 / 60; frame(now); } },
        key(type, code) { documentHandlers[type]({ code, repeat: false, target: element('game'), preventDefault() {} }); },
        pointer(type, x = 300) { const h = type === 'pointermove' ? documentHandlers.pointermove : element('game').handlers[type]; h({ button: 0, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: 500, target: element('game'), preventDefault() {} }); } };
}
async function settle(done) {
    const deadline = Date.now() + 5000;
    while (!done()) {
        if (Date.now() > deadline) throw new Error('La soumission simulée ne se termine pas.');
        await new Promise(resolve => setTimeout(resolve, 5));
    }
}
function perdre(h) {
    // Fait perdre les trois charges : le buggy file à gauche, la charge tombe à droite.
    const g = h.game();
    for (let i = 0; i < 3 && g.state === 'playing'; i++) {
        g.launch();
        g.paddle.x = Engine.L + 70; g.paddle.target = g.paddle.x;
        Object.assign(g.balls[0], { x: Engine.R - 20, y: Engine.H + 40, vx: 0, vy: 300 });
        h.tick(0.05);
    }
}
let passed = 0;
async function test(nom, fn) { await fn(); passed++; console.log('  ok  ' + nom); }

(async () => {
    console.log('Brise-Glace — interface');
    await test('démarrage, pause qui fige le temps, reprise', () => {
        const h = harness(); h.click('start');
        assert.equal(h.element('intro').hidden, true);
        h.tick(0.5); assert.ok(h.game().time > 0.4);
        h.click('pause'); const t = h.game().time; h.tick(2); assert.equal(h.game().time, t);
        assert.equal(h.element('paused').hidden, false);
        h.click('resume'); h.tick(0.2); assert.ok(h.game().time > t);
    });
    await test('clavier : flèches et Q/D pilotent le buggy, Espace lance la charge', () => {
        const h = harness(); h.click('start'); h.tick(0.1);
        const x0 = h.game().paddle.x;
        h.key('keydown', 'ArrowLeft'); h.tick(0.3); h.key('keyup', 'ArrowLeft');
        assert.ok(h.game().paddle.x < x0 - 100, 'le buggy ne part pas à gauche');
        const x1 = h.game().paddle.x;
        h.key('keydown', 'KeyD'); h.tick(0.2); h.key('keyup', 'KeyD');
        assert.ok(h.game().paddle.x > x1 + 60);
        assert.ok(h.game().docked);
        h.key('keydown', 'Space'); assert.ok(!h.game().docked);
    });
    await test('souris : le buggy suit le pointeur, le clic lance', () => {
        const h = harness(); h.click('start');
        h.pointer('pointermove', 900); h.tick(0.4);
        const p = h.game().paddle, attendu = Math.min(900, Engine.R - p.w / 2);   // contre la paroi droite
        assert.ok(Math.abs(p.x - attendu) < 2, 'buggy en ' + p.x);
        h.pointer('pointermove', 400); h.tick(0.4); assert.ok(Math.abs(p.x - 400) < 2);
        h.pointer('pointerdown', 300); assert.ok(!h.game().docked);
    });
    await test('souris capturée : seul le mouvement gauche/droite compte, Échap met en pause', () => {
        const h = harness(), cv = h.element('game');
        let demandes = 0;
        cv.requestPointerLock = () => { demandes++; h.document.pointerLockElement = cv; return Promise.resolve(); };
        h.document.exitPointerLock = () => { h.document.pointerLockElement = null; h.documentHandlers.pointerlockchange(); };
        h.click('start'); h.documentHandlers.pointerlockchange();
        assert.equal(demandes, 1, 'la partie doit capturer la souris');
        const p = h.game().paddle, bouge = dx => h.documentHandlers.pointermove({ pointerType: 'mouse', movementX: dx, clientX: 5000, target: cv });
        const x0 = p.x; bouge(100); h.tick(0.4);
        assert.ok(Math.abs(p.x - (x0 + 100)) < 2, 'déplacement relatif : ' + x0 + ' → ' + p.x);
        // clientX figé (5000, hors fenêtre) ignoré ; contre la paroi, aucun temps mort au retour.
        bouge(5000); h.tick(0.6); const paroi = p.x;
        assert.ok(Math.abs(paroi - (Engine.R - p.w / 2)) < 2);
        bouge(-50); h.tick(0.3); assert.ok(Math.abs(p.x - (paroi - 50)) < 2, 'zone morte contre la paroi : ' + p.x);
        // Le clic capturé lance sans téléporter le buggy vers clientX.
        const avant = p.x; cv.handlers.pointerdown({ button: 0, pointerType: 'mouse', clientX: 0, preventDefault() {} }); h.tick(0.2);
        assert.ok(Math.abs(p.x - avant) < 2); assert.ok(!h.game().docked);
        // Le navigateur libère la souris (Échap) : pause, et un Échap de plus ne relance pas.
        h.document.pointerLockElement = null; h.documentHandlers.pointerlockchange();
        assert.equal(h.element('paused').hidden, false);
        h.key('keydown', 'Escape'); assert.equal(h.element('paused').hidden, false);
        h.click('resume'); assert.equal(demandes, 2, 'la reprise recapture la souris');
        h.key('keydown', 'KeyP'); assert.equal(h.element('paused').hidden, false); assert.equal(h.document.pointerLockElement, null, 'la pause rend la souris');
    });
    await test('perte de focus ou onglet masqué : pause automatique', () => {
        const h = harness(); h.click('start'); h.tick(0.1);
        h.windowHandlers.blur(); assert.equal(h.element('paused').hidden, false);
        h.click('resume'); h.document.hidden = true; h.documentHandlers.visibilitychange();
        assert.equal(h.element('paused').hidden, false);
    });
    await test('fin de partie en local : bilan affiché, aucun envoi au serveur', () => {
        const h = harness(); h.click('start'); h.tick(0.2);
        h.game().score = 1234; perdre(h);
        assert.equal(h.element('ending').hidden, false);
        assert.equal(h.element('end-score').textContent, (1234).toLocaleString('fr-FR'));
        assert.equal(h.element('stats').children.length, 8);
        assert.ok(h.element('advice').textContent.length > 20);
        assert.ok(!h.requests.some(r => r.body?.action === 'submit'));
    });
    await test('serveur : score accepté, empreinte conforme à scores_api.php', async () => {
        const h = harness({ local: false }); h.click('start'); h.tick(0.2);
        h.game().score = 4321; perdre(h);
        await settle(() => h.requests.some(r => r.body?.action === 'submit') && /accepté/.test(h.element('save').textContent));
        const sub = h.requests.find(r => r.body?.action === 'submit').body;
        assert.equal(sub.game, 'brise_glace'); assert.equal(sub.score, 4321);
        const attendu = createHash('sha256').update('brise_glace' + sub.score + sub.duration + 'test-only-no-live-secret').digest('hex');
        assert.equal(sub.hash, attendu);
        assert.equal(h.element('retry-save').hidden, true);
    });
    await test('serveur : score refusé → message et bouton de nouvelle tentative', async () => {
        const h = harness({ local: false, accept: false }); h.click('start'); h.tick(0.2);
        h.game().score = 999; perdre(h);
        await settle(() => /refusé/.test(h.element('save').textContent));
        assert.equal(h.element('retry-save').hidden, false);
        assert.match(h.element('save').textContent, /plafond actuel/);
    });
    await test('serveur injoignable : le score reste renvoyable après « Relancer »', async () => {
        const h = harness({ local: false, networkFail: true }); h.click('start'); h.tick(0.2);
        h.game().score = 777; perdre(h);
        await settle(() => /non enregistré/.test(h.element('save').textContent));
        h.click('restart');
        assert.equal(h.element('retry-save').hidden, false);
    });
    await test('une partie à 0 point n\'est jamais envoyée', async () => {
        const h = harness({ local: false }); h.click('start'); h.tick(0.2);
        h.game().score = 0; perdre(h);
        await new Promise(r => setTimeout(r, 30));
        assert.ok(!h.requests.some(r => r.body?.action === 'submit'));
    });
    console.log(`\n${passed} tests réussis.`);
})().catch(e => { console.error(e); process.exit(1); });
