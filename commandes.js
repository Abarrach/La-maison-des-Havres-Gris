// ================================================================
// COMMANDES DE CRAFT — page à part depuis la refonte de Métiers (2026-12-19).
// Même API qu'avant (save.php : addRequete, getRequetes, updateRequete,
// deleteRequete, addImagesToRequete) ; le bot Discord tient les messages à jour.
// Tableau : À prendre (pending) · En cours (progress) · Terminées (done).
// ?addImgs=<id> : lien de /commande creer (Discord) pour ajouter des captures.
// ================================================================
(() => {
"use strict";

const moi = localStorage.getItem("user");
const MAX_IMAGES = 4, NOTES_MAX = 400, TERMINEES_VUES = 8;
let demandes = [], basesCarte = [], aEnvoyer = [], seulementMiennes = false, toutesTerminees = false;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function api(corps) {
    const r = await fetch("save.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) });
    const brut = await r.text();
    try { return JSON.parse(brut); }
    catch { console.error("Réponse PHP non-JSON (HTTP " + r.status + ") :", brut); throw new Error("réponse du serveur illisible (HTTP " + r.status + ")"); }
}

// ---------- Petit message en bas d'écran ----------
function toast(msg, type = "ok") {
    let t = $("cm-toast");
    if (!t) { t = document.createElement("div"); t.id = "cm-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.dataset.type = type; t.classList.add("visible");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("visible"), 2600);
}

// ---------- Âge d'une demande : uniqid() de PHP = secondes en hexadécimal ----------
function age(id) {
    const m = /^req_([0-9a-f]{8})/.exec(id || "");
    if (!m) return "";
    const s = Date.now() / 1000 - parseInt(m[1], 16);
    if (s < 0) return "";
    if (s < 3600) return `il y a ${Math.max(1, Math.round(s / 60))} min`;
    if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
    const j = Math.round(s / 86400);
    return j < 60 ? `il y a ${j} j` : `il y a ${Math.round(j / 30)} mois`;
}

// ================================================================
// FORMULAIRE
// ================================================================
function compteur() {
    const n = $("cm-notes").value.length, c = $("cm-compteur");
    c.textContent = `${n} / ${NOTES_MAX}`;
    c.dataset.niveau = n > 350 ? "haut" : n > 280 ? "moyen" : "";
}

function reduire(fichier, max = 1280) {
    return new Promise((ok, ko) => {
        const lecteur = new FileReader();
        lecteur.onload = e => {
            const img = new Image();
            img.onload = () => {
                let w = img.width, h = img.height;
                if (w > h) { if (w > max) { h = Math.round(h * max / w); w = max; } }
                else if (h > max) { w = Math.round(w * max / h); h = max; }
                const cv = Object.assign(document.createElement("canvas"), { width: w, height: h });
                cv.getContext("2d").drawImage(img, 0, 0, w, h);
                ok(cv.toDataURL("image/jpeg", .8));
            };
            img.onerror = ko; img.src = e.target.result;
        };
        lecteur.onerror = ko; lecteur.readAsDataURL(fichier);
    });
}

async function ajouterFichiers(fichiers) {
    const images = fichiers.filter(f => f.type.startsWith("image/"));
    const place = MAX_IMAGES - aEnvoyer.length;
    if (!images.length) return;
    if (place <= 0) { toast(`${MAX_IMAGES} captures au plus.`, "warn"); return; }
    if (images.length > place) toast(`Seules ${place} capture(s) ajoutée(s) sur ${images.length}.`, "warn");
    const lues = await Promise.all(images.slice(0, place).map(f => reduire(f).then(b64 => ({ nom: f.name || "capture collée", b64 }))));
    aEnvoyer.push(...lues);
    vignettes();
}

function vignettes() {
    $("cm-vignettes").innerHTML = aEnvoyer.map((im, i) => `
        <figure class="cm-vignette">
          <img src="${im.b64}" alt="${esc(im.nom)}" data-agrandir>
          <button type="button" data-retirer="${i}" data-tip="Retirer cette capture" aria-label="Retirer">×</button>
        </figure>`).join("");
    $("cm-depot").classList.toggle("plein", aEnvoyer.length >= MAX_IMAGES);
}

async function envoyer() {
    const type = $("cm-type").value, notes = $("cm-notes").value.trim();
    if (!type) { toast("Choisis d'abord le type de demande.", "warn"); $("cm-type").focus(); return; }
    const b = $("cm-envoyer");
    b.disabled = true; b.textContent = "Envoi…";
    try {
        const r = await api({
            action: "addRequete", user: moi, type, notes,
            images: aEnvoyer.map(i => i.b64),
            siteUrl: location.origin + location.pathname   // lien du message Discord vers cette page
        });
        if (!r.ok) { toast("Erreur du serveur : " + (r.error || "inconnue"), "warn"); return; }
        $("cm-type").value = ""; $("cm-notes").value = ""; compteur();
        aEnvoyer = []; vignettes();
        await charger();
        if (r.discord) toast("Demande postée et annoncée sur Discord.");
        else {
            if (r.discordReason) console.warn("Discord non prévenu :", r.discordReason);
            messageDiscord(type, notes);
        }
    } catch (e) {
        toast("Envoi impossible : " + e.message, "warn");
    } finally {
        b.disabled = false; b.textContent = "Poster la demande";
    }
}

// ================================================================
// TABLEAU
// ================================================================
function images(d) { return Array.isArray(d.images) && d.images.length ? d.images : (d.image ? [d.image] : []); }

function carte(d) {
    const imgs = images(d), mienne = d.player === moi, artisan = d.crafterAssigned === moi;
    const aUneBase = basesCarte.some(b => b.user === d.player);
    const boutons = [];
    if (d.status === "pending") boutons.push(`<button class="hg-btn hg-btn--primary hg-btn--sm" data-action="prendre">Prendre en charge</button>`);
    if (d.status === "progress" && artisan) boutons.push(`<button class="hg-btn hg-btn--primary hg-btn--sm" data-action="terminer">Marquer terminée</button>`);
    if (aUneBase) boutons.push(`<a class="hg-btn hg-btn--ghost hg-btn--sm" href="map.html?focus=${encodeURIComponent(d.player)}" data-tip="Voir la base de ${esc(d.player)} sur la carte">Voir la base</a>`);
    if (mienne && d.status !== "done" && imgs.length < MAX_IMAGES)
        boutons.push(`<button class="hg-btn hg-btn--ghost hg-btn--sm" data-action="captures" data-tip="Ajouter des captures (${MAX_IMAGES - imgs.length} possibles)">+ Captures</button>`);
    if (mienne && d.status !== "done")
        boutons.push(`<button class="hg-btn hg-btn--ghost hg-btn--sm cm-suppr" data-action="supprimer" data-tip="Supprimer ma demande" aria-label="Supprimer ma demande"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>`);

    const quand = age(d.id);
    return `
    <article class="cm-carte${mienne ? " mienne" : ""}" id="req-${esc(d.id)}" data-id="${esc(d.id)}">
      <div class="cm-carte-tete">
        <span class="cm-type">${esc(d.type)}</span>
        ${d.source === "discord" ? `<span class="hg-badge" data-tip="Créée depuis Discord avec /commande creer">Discord</span>` : ""}
      </div>
      <p class="cm-qui"><b>${esc(d.player)}</b>${quand ? ` <span class="hg-faint">· ${quand}</span>` : ""}</p>
      ${d.notes ? `<p class="cm-notes">${esc(d.notes)}</p>` : ""}
      ${imgs.length ? `<div class="cm-imgs">${imgs.map(s => `<img src="${esc(s)}" alt="Capture" loading="lazy" data-agrandir>`).join("")}</div>` : ""}
      ${d.crafterAssigned ? `<p class="cm-artisan">${d.status === "done" ? "Livrée par" : "Pris en charge par"} <b>${esc(d.crafterAssigned)}</b></p>` : ""}
      ${boutons.length ? `<div class="cm-actions">${boutons.join("")}</div>` : ""}
    </article>`;
}

function rendre() {
    const filtre = d => !seulementMiennes || d.player === moi || d.crafterAssigned === moi;
    const parStatut = { pending: [], progress: [], done: [] };
    for (const d of demandes) if (filtre(d)) (parStatut[d.status] || parStatut.pending).push(d);

    const vides = {
        pending: seulementMiennes ? "Aucune demande de ta part en attente." : "Aucune demande en attente.",
        progress: "Personne n'est sur une commande en ce moment.",
        done: "Pas encore de commande livrée."
    };
    for (const col of document.querySelectorAll(".cm-col")) {
        const st = col.dataset.statut;
        let liste = parStatut[st];
        col.querySelector("[data-nb]").textContent = liste.length || "";
        if (st === "done" && !toutesTerminees) liste = liste.slice(0, TERMINEES_VUES);
        col.querySelector(".cm-liste").innerHTML = liste.length ? liste.map(carte).join("") : `<p class="cm-vide">${vides[st]}</p>`;
    }
    const reste = parStatut.done.length - TERMINEES_VUES, plus = $("cm-plus");
    plus.hidden = reste <= 0;
    plus.textContent = toutesTerminees ? "Ne garder que les plus récentes" : `Voir les ${reste} plus anciennes`;

    const enCoursMoi = demandes.filter(d => d.status === "progress" && d.crafterAssigned === moi).length;
    const attenteMoi = demandes.filter(d => d.status !== "done" && d.player === moi).length;
    $("cm-compteurs").innerHTML = `
        <div class="hg-stat"><div class="hg-stat-label">À prendre</div><div class="hg-stat-value">${demandes.filter(d => d.status === "pending").length}</div></div>
        <div class="hg-stat"><div class="hg-stat-label">Je fabrique</div><div class="hg-stat-value">${enCoursMoi}</div></div>
        <div class="hg-stat"><div class="hg-stat-label">J'attends</div><div class="hg-stat-value">${attenteMoi}</div></div>`;
}

async function charger() {
    try {
        const r = await api({ action: "getRequetes" });
        demandes = Array.isArray(r) ? r : [];
    } catch (e) { console.error(e); toast("Impossible de charger les demandes.", "warn"); }
    try {
        const b = await fetch("bases.json?ts=" + Date.now());
        if (b.ok) basesCarte = await b.json();
    } catch { /* pas de bases : pas de bouton « Voir la base » */ }
    rendre();
    lienDiscord();
}

// ?addImgs=<id> (lien éphémère de /commande creer) : on montre la carte et on ouvre le sélecteur.
function lienDiscord() {
    const u = new URL(location.href), id = u.searchParams.get("addImgs");
    if (!id) return;
    const el = document.getElementById("req-" + id);
    if (!el) return;
    u.searchParams.delete("addImgs");
    history.replaceState(null, "", u.pathname + (u.search || ""));
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("signalee");
    setTimeout(() => el.classList.remove("signalee"), 2600);
    if (el.querySelector('[data-action="captures"]')) setTimeout(() => ajouterCaptures(id), 450);
}

// ================================================================
// ACTIONS SUR UNE DEMANDE
// ================================================================
async function statut(id, s) {
    try {
        const r = await api({ action: "updateRequete", id, status: s, crafter: moi });
        if (!r.ok) { toast("Erreur : " + (r.error || "inconnue"), "warn"); return; }
        toast(s === "progress" ? "Commande prise en charge." : "Commande marquée terminée.");
        charger();
    } catch (e) { toast("Erreur réseau : " + e.message, "warn"); }
}

function ajouterCaptures(id) {
    const inp = Object.assign(document.createElement("input"), { type: "file", accept: "image/jpeg,image/png,image/webp", multiple: true });
    inp.onchange = async () => {
        const fichiers = Array.from(inp.files || []).slice(0, MAX_IMAGES);
        if (!fichiers.length) return;
        try {
            const b64 = await Promise.all(fichiers.map(f => reduire(f)));
            const r = await api({ action: "addImagesToRequete", id, user: moi, images: b64 });
            if (!r.ok) { toast("Erreur : " + (r.error || "inconnue"), "warn"); return; }
            toast("Captures ajoutées.");
            charger();
        } catch (e) { toast("Erreur réseau : " + e.message, "warn"); }
    };
    inp.click();
}

let aSupprimer = null;
function confirmerSuppression(id) { aSupprimer = id; ouvrir("cm-suppr"); $("cm-suppr-oui").focus(); }
async function supprimer() {
    const id = aSupprimer; fermer(); aSupprimer = null;
    if (!id) return;
    try {
        const r = await api({ action: "deleteRequete", id, user: moi });
        if (!r.ok) { toast("Erreur : " + (r.error || "inconnue"), "warn"); return; }
        toast("Demande supprimée.");
        charger();
    } catch (e) { toast("Erreur réseau : " + e.message, "warn"); }
}

// ================================================================
// FENÊTRES (image en grand, suppression, repli Discord)
// ================================================================
let ouverte = null, focusAvant = null;
function ouvrir(id) { focusAvant = document.activeElement; ouverte = $(id); ouverte.hidden = false; }
function fermer() {
    if (!ouverte) return;
    ouverte.hidden = true; ouverte = null;
    if (focusAvant && focusAvant.focus) focusAvant.focus();
}

function messageDiscord(type, notes) {
    let msg = `🛠️ **${moi}** a posté une demande de fabrication !\n⚙️ **${type}**`;
    if (notes) msg += `\n📝 "${notes}"`;
    msg += `\n👉 ${location.origin}${location.pathname}`;
    $("cm-discord-texte").value = msg;
    $("cm-discord-copier").textContent = "Copier";
    ouvrir("cm-discord");
}
async function copier(texte) {
    try { await navigator.clipboard.writeText(texte); return; } catch { /* http : repli */ }
    const ta = Object.assign(document.createElement("textarea"), { value: texte });
    ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); ta.remove();
}

// ================================================================
// BRANCHEMENTS
// ================================================================
function brancher() {
    $("cm-notes").addEventListener("input", compteur);
    $("cm-fichiers").addEventListener("change", e => { ajouterFichiers(Array.from(e.target.files)); e.target.value = ""; });
    const depot = $("cm-depot");
    ["dragenter", "dragover"].forEach(t => depot.addEventListener(t, e => { e.preventDefault(); depot.classList.add("survol"); }));
    ["dragleave", "drop"].forEach(t => depot.addEventListener(t, () => depot.classList.remove("survol")));
    depot.addEventListener("drop", e => { e.preventDefault(); ajouterFichiers(Array.from(e.dataTransfer.files)); });
    document.addEventListener("paste", e => {
        if (ouverte) return;
        const fichiers = Array.from(e.clipboardData?.items || []).filter(i => i.kind === "file").map(i => i.getAsFile()).filter(Boolean);
        if (fichiers.some(f => f.type.startsWith("image/"))) { e.preventDefault(); ajouterFichiers(fichiers); toast("Capture collée."); }
    });
    $("cm-vignettes").addEventListener("click", e => {
        const r = e.target.closest("[data-retirer]");
        if (r) { aEnvoyer.splice(+r.dataset.retirer, 1); vignettes(); }
    });
    $("cm-envoyer").addEventListener("click", envoyer);

    $("cm-miennes").addEventListener("click", e => {
        seulementMiennes = !seulementMiennes;
        e.currentTarget.setAttribute("aria-pressed", String(seulementMiennes));
        rendre();
    });
    $("cm-plus").addEventListener("click", () => { toutesTerminees = !toutesTerminees; rendre(); });

    document.querySelector(".cm-colonnes").addEventListener("click", e => {
        const b = e.target.closest("[data-action]"), c = e.target.closest(".cm-carte");
        if (!b || !c) return;
        const id = c.dataset.id;
        if (b.dataset.action === "prendre") statut(id, "progress");
        else if (b.dataset.action === "terminer") statut(id, "done");
        else if (b.dataset.action === "captures") ajouterCaptures(id);
        else if (b.dataset.action === "supprimer") confirmerSuppression(id);
    });

    // Toute image marquée data-agrandir s'ouvre en grand.
    document.addEventListener("click", e => {
        const img = e.target.closest("img[data-agrandir]");
        if (!img) return;
        $("cm-image-hd").src = img.src; ouvrir("cm-image");
    });
    $("cm-image").addEventListener("click", fermer);
    document.querySelectorAll(".cm-modale").forEach(m => m.addEventListener("click", e => {
        if (e.target === m || e.target.closest("[data-fermer]")) fermer();
    }));
    document.addEventListener("keydown", e => { if (e.key === "Escape") fermer(); });
    $("cm-suppr-oui").addEventListener("click", supprimer);
    $("cm-discord-copier").addEventListener("click", async e => {
        await copier($("cm-discord-texte").value);
        e.currentTarget.textContent = "Copié";
        setTimeout(fermer, 800);
    });
}

document.addEventListener("DOMContentLoaded", () => {
    if (!moi) { location.href = "index.html"; return; }
    brancher();
    charger();
});
})();
