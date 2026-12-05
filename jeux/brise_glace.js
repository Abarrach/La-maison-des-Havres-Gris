/* Brise-Glace : interface, commandes, sons de synthèse et classement de guilde.
 * Le moteur (brise_glace_engine.js) et le rendu (brise_glace_view.js) sont chargés avant. */
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const GAME_ID = 'brise_glace';
    const E = BriseGlace, canvas = $('game');
    const ICONES = ['multi', 'chauffe', 'large', 'tailleray', 'thermique', 'froidvif', 'vie', 'glace', 'chromium', 'isotope'];
    const icons = {};
    // Images peintes (buggy, fond) : facultatives, le rendu dessine un repli tant qu'elles ne
    // sont pas chargées — une image manquante ne casse jamais la partie. Les blocs restent codés.
    const PEINTS = ['buggy', 'fond'];
    // Icônes : même URL que la rangée de la carte d'intro (une seule requête). Images peintes
    // versionnées : à incrémenter si on les régénère.
    for (const k of ICONES.concat(PEINTS)) { const img = new Image(); img.src = 'img/brise_glace/' + k + '.webp' + (PEINTS.includes(k) ? '?v=1' : ''); icons[k] = img; }
    let game = new E.Game(), view = new BriseGlaceView(canvas, icons), mode = 'menu';
    document.querySelectorAll('canvas[data-bloc]').forEach(c => BriseGlaceView.blockIcon(c, c.dataset.bloc));
    // Infobulles des bonus (carte d'intro) : durées et plafonds lus dans le moteur, pour que le
    // texte suive les réglages. Affichées par ../dune-tip.js (thème du site).
    const PERDU = '\nPerdu si la charge tombe.';
    const AIDE_BONUS = {
        multi: 'Chaque charge en jeu se dédouble en trois (' + E.MAX_BALLS + ' au maximum).',
        chauffe: 'Pendant ' + E.DUREE.chauffe + ' s, la charge traverse la glace sans rebondir et brise chaque bloc d\'un coup. La roche l\'arrête toujours.' + PERDU,
        tailleray: 'Pendant ' + E.DUREE.tailleray + ' s, le buggy tire en continu deux rayons de découpe vers le haut.' + PERDU,
        large: 'Pendant ' + E.DUREE.large + ' s, le buggy s\'élargit de ' + Math.round((E.PW_LARGE / E.PW - 1) * 100) + ' %.' + PERDU,
        thermique: 'Une barrière sous le buggy rattrape la prochaine charge qui passe, une seule fois.',
        froidvif: 'Pendant ' + E.DUREE.froidvif + ' s, la charge va nettement moins vite : plus de temps pour viser.' + PERDU,
        vie: 'Une charge de réserve en plus (' + E.MAX_LIVES + ' au maximum). Rare.'
    };
    document.querySelectorAll('.bonus-row img[data-bonus]').forEach(img => {
        const k = img.dataset.bonus, b = E.BONUS[k];
        if (!b || !AIDE_BONUS[k]) return;
        img.alt = b.nom; img.dataset.tip = b.nom + ' — ' + b.effet + '\n' + AIDE_BONUS[k];
    });
    let last = 0, accumulator = 0, runId = 0, lastResult = null, saving = false;
    let scope = 'weekly', leaderboardRequest = 0, best = 0, fxSig = null;
    const keys = { left: false, right: false };
    const failedResults = [];
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
    const format = n => Math.floor(n).toLocaleString('fr-FR');

    // ---- Sons : tout est synthétisé (aucun enregistrement extrait du jeu) ----
    const audio = {
        ctx: null, master: null, noise: null, enabled: true, last: {}, wind: null,
        async unlock() {
            if (!this.enabled) return;
            try {
                if (!this.ctx) {
                    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
                    this.master = this.ctx.createGain(); this.master.gain.value = 0.3; this.master.connect(this.ctx.destination);
                    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
                    const d = this.noise.getChannelData(0);
                    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
                }
                if (this.ctx.state === 'suspended') await this.ctx.resume();
            } catch (_) { this.enabled = false; $('sound').textContent = 'Son indisponible'; $('sound').setAttribute('aria-pressed', 'false'); }
        },
        ok() { return this.enabled && this.ctx && this.ctx.state === 'running'; },
        tone(type, f1, f2, len, vol, at = 0) {
            const c = this.ctx, t = c.currentTime + at;
            const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); g.connect(this.master);
            const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len);
            o.connect(g); o.start(t); o.stop(t + len + 0.02); o.onended = () => { o.disconnect(); g.disconnect(); };
        },
        hiss(filter, freq, len, vol, at = 0, q = 0.8) {
            const c = this.ctx, t = c.currentTime + at;
            const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
            s.buffer = this.noise; f.type = filter; f.frequency.value = freq; f.Q.value = q;
            g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
            s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + len + 0.02);
            s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
        },
        play(e) {
            if (!this.ok()) return;
            const now = this.ctx.currentTime, gap = { coup: 0.03, casse: 0.035, paroi: 0.05, plafond: 0.05, roche: 0.05, recolte: 0.05, laser: 0.08, impact: 0.04 }[e.type] || 0;
            if (gap && now - (this.last[e.type] || -1) < gap) return;
            this.last[e.type] = now;
            // La hauteur des sons de glace monte avec la volée : on ENTEND la série s'allonger.
            const v = Math.min(24, e.volley || 0), up = 1 + v * 0.035;
            switch (e.type) {
            case 'coup': this.tone('sine', 1900 * up, 1300 * up, 0.09, 0.12); this.hiss('highpass', 4500, 0.05, 0.08); break;
            case 'casse':
                if (e.bloc !== 'chromium') for (let i = 0; i < 3; i++) this.tone('sine', (2200 + Math.random() * 1400) * up, 1400 * up, 0.12 + i * 0.04, 0.07, i * 0.012);
                else this.tone('triangle', 520, 260, 0.15, 0.12);
                this.hiss('bandpass', 3200, 0.16, 0.16, 0, 0.6);
                break;
            case 'explosion': this.hiss('lowpass', 1400, 0.55, 0.42); this.tone('sine', 110, 38, 0.5, 0.32); this.hiss('highpass', 5000, 0.3, 0.08, 0.05); break;
            case 'buggy': this.tone('square', 230, 170, 0.06, 0.05); this.hiss('lowpass', 900, 0.05, 0.08); break;
            case 'paroi': case 'plafond': this.tone('sine', 900, 700, 0.035, 0.04); break;
            case 'roche': this.tone('triangle', 150, 90, 0.1, 0.16); this.hiss('lowpass', 700, 0.08, 0.12); break;
            case 'eboulement': this.tone('triangle', 95, 45, 0.45, 0.2); this.hiss('lowpass', 500, 0.5, 0.22); break;
            case 'percee': this.hiss('bandpass', 2500, 0.32, 0.12, 0, 1.5); this.tone('sine', 880, 1760, 0.3, 0.12); this.tone('sine', 1320, 2640, 0.3, 0.06, 0.05); break;
            case 'libere': this.tone('triangle', 1250, 1500, 0.1, 0.07); break;
            case 'bonus': [660, 880, 1320].forEach((f, i) => this.tone('triangle', f, f * 1.01, 0.16, 0.11, i * 0.06)); break;
            case 'recolte': this.tone('sine', 1500, 2100, 0.08, 0.08); break;
            case 'laser': this.tone('sawtooth', 1300, 500, 0.07, 0.035); break;
            case 'impact': this.hiss('bandpass', 2600, 0.05, 0.08); break;
            case 'launch': this.tone('sine', 420, 760, 0.12, 0.1); break;
            case 'perte': this.tone('sine', 320, 70, 0.7, 0.28); this.hiss('lowpass', 600, 0.5, 0.2); break;
            case 'perte_partielle': this.tone('sine', 400, 200, 0.2, 0.08); break;
            case 'strate': this.tone('sine', 440, 440, 0.5, 0.1); this.tone('sine', 660, 660, 0.5, 0.08); this.tone('sine', 554, 554, 0.6, 0.08, 0.25); this.tone('sine', 831, 831, 0.6, 0.06, 0.25); break;
            case 'sauvetage': this.tone('sine', 520, 1040, 0.25, 0.14); break;
            case 'degage': [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.22, 0.1, i * 0.08)); break;
            case 'alerte': this.hiss('lowpass', 140, 0.9, 0.35, 0, 2); this.tone('sine', 70, 52, 0.9, 0.18); break;
            case 'over': this.hiss('lowpass', 300, 1.4, 0.4); this.tone('sine', 140, 40, 1.4, 0.3); break;
            }
        },
        // Vent polaire en fond, pendant la partie seulement.
        windOn(on) {
            if (!this.ok()) return;
            const c = this.ctx;
            if (on && !this.wind) {
                const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
                s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.7;
                lfo.frequency.value = 0.09; lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency);
                g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.linearRampToValueAtTime(0.045, c.currentTime + 1.5);
                s.connect(f); f.connect(g); g.connect(this.master); s.start(); lfo.start();
                this.wind = { s, f, g, lfo, lg };
            } else if (!on && this.wind) {
                const w = this.wind; this.wind = null;
                w.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.3);
                setTimeout(() => { try { w.s.stop(); w.lfo.stop(); } catch (_) {} for (const n of [w.s, w.f, w.g, w.lfo, w.lg]) n.disconnect(); }, 1500);
            }
        }
    };

    // ---- Classement et record ----
    function status(message, error = false) { $('save').textContent = message; $('save').classList.toggle('error', error); }
    async function request(url, body) {
        const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 8000);
        try {
            const response = await fetch(url, { credentials: 'same-origin', signal: controller.signal,
                ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            return await response.json();
        } finally { clearTimeout(timeout); }
    }
    async function leaderboard() {
        if (local) { $('leaderboard').textContent = 'Essai local · aucun score envoyé'; return; }
        const id = ++leaderboardRequest;
        try {
            const data = await request('scores_api.php?action=leaderboard&game=' + GAME_ID + '&limit=8&scope=' + scope);
            if (id !== leaderboardRequest) return;
            if (!data.ok) throw new Error('indisponible');
            $('leaderboard').replaceChildren();
            for (const [i, entry] of data.leaderboard.entries()) {
                const li = document.createElement('li'), name = document.createElement('span'), score = document.createElement('b');
                name.textContent = (i + 1) + '. ' + entry.player; score.textContent = format(entry.score); li.append(name, score); $('leaderboard').append(li);
            }
            if (!data.leaderboard.length) $('leaderboard').textContent = 'Le premier record vous attend.';
        } catch (_) { if (id === leaderboardRequest) $('leaderboard').textContent = 'Classement indisponible pour le moment.'; }
    }
    function montreRecord() {
        $('best').textContent = 'Record personnel : ' + (best > 0 ? format(best) : '—');
        $('intro-best').textContent = best > 0 ? 'Meilleur : ' + format(best) : 'Aucun record';
    }
    async function personalBest() {
        if (local) return;
        try {
            const data = await request('scores_api.php?action=my_scores&game=' + GAME_ID);
            if (data.ok) { best = Math.max(best, ...data.scores.map(s => Number(s.score) || 0)); montreRecord(); }
        } catch (_) { /* Le classement n'empêche jamais de jouer. */ }
    }
    async function submit(result) {
        if (saving || !result || result.saved || result.score <= 0) return;
        if (local) { status('Essai local : score non envoyé au classement de guilde.'); return; }
        saving = true;
        if (result.id === runId) { status('Enregistrement du score…'); $('retry-save').hidden = true; }
        try {
            const token = await request('scores_api.php', { action: 'token', game: GAME_ID });
            if (!token.ok || !token.secret) throw new Error('Session indisponible. Reconnectez-vous au hub.');
            const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(GAME_ID + result.score + result.duration + token.secret));
            const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
            const data = await request('scores_api.php', { action: 'submit', game: GAME_ID, score: result.score, duration: result.duration, hash });
            if (!data.ok) {
                const messages = { no_session: 'Session expirée : reconnectez-vous au hub.', invalid_score: 'Score refusé par le serveur' + (data.max ? ' (plafond actuel : ' + format(data.max) + ').' : '.'),
                    unknown_game: 'Le serveur ne connaît pas encore Brise-Glace : games_catalog.php doit être mis à jour.',
                    cooldown: 'Envoi trop rapproché. Réessayez dans quelques secondes.', invalid_hash: 'Validation du score refusée. Réessayez.', storage_error: 'Le serveur ne peut pas enregistrer le score.' };
                throw new Error(messages[data.error] || 'Score non enregistré par le serveur.');
            }
            result.saved = true; best = Math.max(best, result.score);
            const i = failedResults.indexOf(result); if (i >= 0) failedResults.splice(i, 1);
            $('retry-save').hidden = failedResults.length === 0;
            montreRecord();
            if (result.id === runId) status('Score accepté par le serveur : ' + format(result.score) + ' points.');
            leaderboard();
        } catch (error) {
            if (!failedResults.includes(result)) failedResults.push(result);
            status('Score non enregistré (' + format(result.score) + ' points). ' + (error.name === 'AbortError' ? 'Le serveur ne répond pas.' : error.message), true);
            $('retry-save').hidden = false;
        } finally {
            saving = false;
            if (lastResult && lastResult !== result && !lastResult.saved) submit(lastResult);
        }
    }

    // ---- Déroulé d'une partie ----
    function resize() {
        const rect = canvas.getBoundingClientRect(), ratio = Math.min(2, window.devicePixelRatio || 1);
        if (rect.width < 1) return;
        canvas.width = Math.round(rect.width * ratio); canvas.height = Math.round(rect.width * ratio * 2 / 3);
        view.draw(mode === 'menu' ? null : game, mode === 'playing');
    }
    function start() {
        runId++; lastResult = null; accumulator = 0; keys.left = keys.right = false; fxSig = null;
        game = new E.Game((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
        view = new BriseGlaceView(canvas, icons); mode = 'playing';
        for (const id of ['intro', 'paused', 'ending']) $(id).hidden = true;
        $('retry-save').hidden = failedResults.length === 0;
        $('pause').disabled = false; $('pause').textContent = 'Pause · P';
        status(local ? 'Essai local · aucun score envoyé. Souris ou ← → pour le buggy, clic ou Espace pour lancer. Échap libère la souris.' : 'Souris, doigt ou ← → : le buggy · clic ou Espace : lancer la charge · Échap : libérer la souris.');
        if (failedResults.length) status('Un score précédent reste non enregistré. Le bouton de nouvelle tentative est disponible.', true);
        audio.unlock().then(() => audio.windOn(true));
        canvas.focus({ preventScroll: true }); capture(); events(); hud();
    }
    function pause() {
        if (mode !== 'playing' && mode !== 'paused') return;
        mode = mode === 'playing' ? 'paused' : 'playing'; accumulator = 0; keys.left = keys.right = false; game.setDirection(0);
        $('paused').hidden = mode !== 'paused'; $('pause').textContent = mode === 'paused' ? 'Reprendre · P' : 'Pause · P';
        audio.windOn(mode === 'playing');
        if (mode === 'playing') { canvas.focus({ preventScroll: true }); capture(); } else libere();
        hud();
    }
    function end() {
        mode = 'over'; $('ending').hidden = false; $('pause').disabled = true; audio.windOn(false); libere();
        $('end-score').textContent = format(game.score);
        $('end-cause').textContent = game.cause === 'glacier' ? 'Le glacier a englouti la ligne de forage' : 'Plus aucune charge thermique';
        $('end-title').textContent = game.score > best && game.score > 0 ? 'Nouveau record !' : 'Le froid a gagné…';
        const s = game.stats;
        $('stats').replaceChildren();
        for (const [value, label] of [[game.strate, 'Strate atteinte'], [duree(game.time), 'Tenue'], [s.broken, 'Blocs brisés'], [s.bestVolley, 'Meilleure volée'],
            [s.percees, 'Percées'], [s.fragments, 'Glace récoltée'], [s.bonus, 'Bonus attrapés'], [s.explosions, 'Explosions']]) {
            const item = document.createElement('div'), number = document.createElement('b'), caption = document.createElement('small');
            number.textContent = value; caption.textContent = label; item.append(number, caption); $('stats').append(item);
        }
        $('advice').textContent = conseil(game);
        lastResult = { id: runId, score: game.score, duration: Math.floor(game.time), saved: false };
        if (game.score > 0) submit(lastResult); else status('Aucun point cette fois. Lancez la charge et visez le bas du glacier.');
        setTimeout(() => { if (mode === 'over') $('restart').focus({ preventScroll: true }); }, 250);
    }
    function conseil(g) {
        const s = g.stats;
        if (g.cause === 'charges' && g.time < 60) return 'Gardez le buggy sous la charge : le renvoi dépend de l’endroit où elle touche, le centre la renvoie droit, les bords en biais.';
        if (s.percees === 0) return 'Ouvrez une brèche jusqu’en haut : une charge qui passe derrière le glacier casse tout sans que vous ayez à la renvoyer (Percée).';
        if (g.cause === 'glacier' && s.bonus < 3) return 'Les objets pris dans la glace sont visibles : visez-les, le tailleray et les charges multiples font reculer le glacier.';
        if (g.cause === 'glacier') return 'Visez le bas du glacier en priorité : c’est lui qui menace la ligne de forage. Les bords du buggy envoient la charge en biais.';
        if (s.explosions < 2) return 'Les poches d’isotopes explosent et brisent leurs voisins, roche comprise : touchez-les quand elles sont entourées.';
        return 'Les débris de chromium valent trois fois la glace : allez les chercher pendant que la charge est haute.';
    }
    const duree = t => { const m = Math.floor(t / 60), s = Math.floor(t % 60); return m ? m + ' min ' + String(s).padStart(2, '0') : s + ' s'; };
    function events() {
        const list = game.drainEvents(); view.events(list);
        for (const e of list) { audio.play(e); if (e.type === 'over') end(); }
    }
    function hud() {
        $('score').textContent = format(game.score);
        $('lives').textContent = '◆'.repeat(Math.max(0, game.lives)) + '◇'.repeat(Math.max(0, 3 - game.lives));
        const m = game.volleyMult();
        $('volley').textContent = game.volley > 0 ? 'Volée ' + game.volley + ' · ×' + m.toFixed(1) : 'Volée —';
        $('volley').classList.toggle('chaud', m >= 1.5);
        $('strate').textContent = 'STRATE ' + String(game.strate).padStart(2, '0');
        $('strate-nom').textContent = E.STRATES[Math.min(game.strate, E.STRATES.length) - 1];
        const d = game.danger;
        $('glacier').style.width = Math.round(d * 100) + '%';
        $('glacier').style.background = d > 0.6 ? '#e8705a' : '#9fd3ee';
        $('glacier-label').textContent = d > 0.6 ? 'GLACIER TOUT PROCHE' : 'AVANCÉE DU GLACIER';
        // Bonus en cours : la rangée n'est reconstruite que si la liste change.
        const actifs = ['chauffe', 'large', 'tailleray', 'froidvif'].filter(k => game.fx[k] > 0);
        if (game.fx.barriere > 0) actifs.push('thermique');
        const sig = actifs.join(',');
        if (sig !== fxSig) {
            fxSig = sig; $('fx').replaceChildren();
            for (const k of actifs) {
                const span = document.createElement('span'), img = document.createElement('img'), bar = document.createElement('i');
                span.dataset.k = k; span.style.setProperty('--c', BriseGlaceView.TEINTE_BONUS[k]);
                img.src = 'img/brise_glace/' + k + '.webp'; img.alt = '';
                span.append(img, bar); $('fx').append(span);
            }
        }
        for (const span of $('fx').children) {
            const k = span.dataset.k, f = k === 'thermique' ? 1 : game.fx[k] / E.DUREE[k];
            span.lastChild.style.width = Math.round(f * 100) + '%';
            span.classList.toggle('fin', f < 0.25);
        }
    }

    // ---- Commandes ----
    function toLogical(clientX) { const r = canvas.getBoundingClientRect(); return (clientX - r.left) / r.width * E.W; }
    function steerKeys() { game.setDirection((keys.right ? 1 : 0) - (keys.left ? 1 : 0)); }
    // Souris en MOUVEMENT RELATIF : pendant la partie, le pointeur est capturé (Pointer Lock) et
    // seuls ses déplacements gauche/droite comptent. Le curseur ne peut plus sortir du jeu, et sa
    // position (dans la fenêtre, à l'écran, en hauteur) ne joue plus. Même échelle qu'avant : un
    // pixel de souris déplace le buggy d'un pixel affiché. Le moteur n'en sait rien — il reçoit
    // toujours une cible — donc la partie elle-même est inchangée.
    // Doigt : toujours en position absolue (pas de capture sur écran tactile). Navigateur sans
    // capture ou capture refusée : repli sur l'ancien suivi absolu, document entier.
    const verrouille = () => document.pointerLockElement === canvas;
    function capture() {
        if (mode !== 'playing' || verrouille() || typeof canvas.requestPointerLock !== 'function') return;
        try { const p = canvas.requestPointerLock(); if (p && typeof p.catch === 'function') p.catch(() => {}); } catch (_) { /* repli absolu */ }
    }
    function libere() { if (verrouille() && typeof document.exitPointerLock === 'function') document.exitPointerLock(); }
    canvas.addEventListener('pointerdown', event => {
        if (mode !== 'playing' || event.button !== 0) return;
        event.preventDefault(); audio.unlock();
        // Capturé, clientX est figé à l'endroit de la capture : il ne doit plus déplacer le buggy.
        if (!verrouille()) game.setTarget(toLogical(event.clientX));
        if (event.pointerType === 'mouse') capture();
        game.launch(); events();
    });
    document.addEventListener('pointermove', event => {
        if (mode !== 'playing' || keys.left || keys.right) return;
        if (verrouille()) {
            const p = game.paddle, r = canvas.getBoundingClientRect();
            if (!r.width || !event.movementX) return;
            // La cible part du buggy (ou de la cible en cours) et reste dans sa course : pas de
            // zone morte contre les parois.
            const depart = p.target != null ? p.target : p.x;
            game.setTarget(Math.max(E.L + p.w / 2, Math.min(E.R - p.w / 2, depart + event.movementX / r.width * E.W)));
            return;
        }
        if (event.pointerType !== 'mouse' && event.target !== canvas) return;
        game.setTarget(toLogical(event.clientX));
    });
    // Échap (ou changement de fenêtre) libère la souris : la partie se met en pause avec elle.
    document.addEventListener('pointerlockchange', () => { if (!verrouille() && mode === 'playing') pause(); });
    canvas.addEventListener('contextmenu', event => event.preventDefault());
    const GAUCHE = ['ArrowLeft', 'KeyA', 'KeyQ'], DROITE = ['ArrowRight', 'KeyD'], LANCER = ['Space', 'ArrowUp', 'KeyW', 'KeyZ'];
    document.addEventListener('keydown', event => {
        if (event.target.closest && event.target.closest('input,textarea,select')) return;
        if (GAUCHE.includes(event.code) || DROITE.includes(event.code) || LANCER.includes(event.code)) { if (mode === 'playing') event.preventDefault(); }
        if (event.repeat) return;
        if (event.code === 'Escape') { if (mode === 'playing') { event.preventDefault(); pause(); } return; }
        if (event.code === 'KeyP') { event.preventDefault(); pause(); return; }
        if (mode !== 'playing') return;
        if (GAUCHE.includes(event.code)) { keys.left = true; steerKeys(); }
        if (DROITE.includes(event.code)) { keys.right = true; steerKeys(); }
        if (LANCER.includes(event.code)) { audio.unlock(); game.launch(); events(); }
    });
    document.addEventListener('keyup', event => {
        if (GAUCHE.includes(event.code)) keys.left = false;
        if (DROITE.includes(event.code)) keys.right = false;
        if (mode === 'playing' && (GAUCHE.includes(event.code) || DROITE.includes(event.code))) steerKeys();
    });
    $('start').addEventListener('click', start); $('restart').addEventListener('click', start);
    $('pause').addEventListener('click', pause); $('resume').addEventListener('click', pause);
    $('sound').addEventListener('click', () => {
        audio.enabled = !audio.enabled; $('sound').textContent = audio.enabled ? 'Son activé' : 'Son coupé'; $('sound').setAttribute('aria-pressed', String(audio.enabled));
        if (audio.master) audio.master.gain.value = audio.enabled ? 0.3 : 0;
        if (audio.enabled) audio.unlock().then(() => audio.windOn(mode === 'playing'));
    });
    $('retry-save').addEventListener('click', () => submit(failedResults[0] || lastResult));
    window.addEventListener('blur', () => { if (mode === 'playing') pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'playing') pause(); });
    for (const button of document.querySelectorAll('[data-scope]')) button.addEventListener('click', () => {
        scope = button.dataset.scope; for (const b of document.querySelectorAll('[data-scope]')) b.setAttribute('aria-pressed', String(b === button)); leaderboard();
    });

    // ---- Boucle : pas fixe de 1/120 s, rendu à la fréquence de l'écran ----
    function frame(now) {
        requestAnimationFrame(frame);
        const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
        if (mode === 'playing') {
            accumulator += dt;
            while (accumulator >= 1 / 120 && mode === 'playing') {
                game.step(1 / 120); events(); view.advance(1 / 120, game); accumulator -= 1 / 120;
            }
            hud();
        } else view.advance(dt, mode === 'menu' ? null : game);
        view.draw(mode === 'menu' ? null : game, mode === 'playing');
    }
    window.addEventListener('resize', resize);
    for (const img of Object.values(icons)) img.onload = () => { if (mode !== 'playing') view.draw(mode === 'menu' ? null : game, false); };
    montreRecord(); resize(); leaderboard(); personalBest(); requestAnimationFrame(frame);
})();
