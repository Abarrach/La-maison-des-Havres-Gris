// === CONFIGURATION DES STATS (Label + Description) ===
const statConfig = {
    "degats": { label: "Dégâts", desc: "Augmente les dégâts globaux infligés." },
    "attenuation": { label: "Atténuation Dégâts", desc: "Réduit les dégâts subis." },
    "dmg_chancelant": { label: "Dégâts (Chancelant)", desc: "Augmente les dégâts contre les cibles chancelantes." },
    "stockage": { label: "Capacité Stockage", desc: "Augmente le poids et le volume maximum transportable." },
    "rendement_vehicule": { label: "Rendement (Véhicule)", desc: "Améliore l'extraction minière par véhicule." },
    "rendement_compacteur": { label: "Rendement (Compacteur)", desc: "Améliore le rendement du compacteur statique." },
    "rendement_base": { label: "Rendement Minier", desc: "Améliore l'extraction minière de base." },
    "durabilite_craft": { label: "Durabilité (Craft)", desc: "Augmente la durabilité maximale des objets fabriqués." },
    "hp": { label: "Santé Max", desc: "Augmente vos points de vie totaux." },
    "stamina": { label: "Endurance Max", desc: "Augmente votre barre d'énergie pour courir/grimper." },
    "headshot_dmg": { label: "Dégâts Tête", desc: "Augmente les dégâts infligés lors des tirs à la tête." },
    "barrel_dmg": { label: "Dégâts Explosifs", desc: "Augmente les dégâts des grenades et barils explosifs." },
    "butin_humain": { label: "Butin Humain", desc: "Améliore le butin trouvé sur les cadavres ennemis." },
    "scrip": { label: "Gains Scrip", desc: "Augmente l'argent (Solaris) gagné lors des missions." },
    "landsraad_points": { label: "Contrib. Faction", desc: "Augmente les points d'influence gagnés pour la guilde." },
    "tax_reduction": { label: "Réduc. Impôts", desc: "Réduit les taxes d'entretien hebdomadaires de la base." },
    "corruption_cost": { label: "Coût Corruption", desc: "Réduit le coût pour corrompre les officiels Landsraad." },
    "stealth_range": { label: "Discrétion Visuelle", desc: "Réduit la distance à laquelle les ennemis vous repèrent." },
    "detection_speed": { label: "Vitesse Détection", desc: "Réduit la vitesse à laquelle les ennemis vous identifient." },
    "scan_range": { label: "Protection Scan", desc: "Il faut être plus près de vous pour pouvoir vous scanner." },
    "duree_scan": { label: "Réduc. Scan Subi", desc: "Réduit la durée pendant laquelle vous restez affiché sur les radars." },
    "delai_piege": { label: "Délai Mines", desc: "Retarde l'explosion des pièges ennemis déclenchés." },
    "inv_slots": { label: "Emplacements", desc: "Ajoute des slots permanents à votre inventaire." },
    "fuel_efficiency": { label: "Éco. Carburant", desc: "Réduit la consommation de fuel des véhicules." },
    "boost_heat": { label: "Réduc. Chaleur", desc: "Le boost du véhicule génère moins de chaleur." },
    "refroidissement": { label: "Refroidissement", desc: "Le véhicule refroidit plus vite après une surchauffe." },
    "vitesse": { label: "Vitesse Pointe", desc: "Augmente la vitesse maximale du véhicule." },
    "tempete": { label: "Résist. Tempête", desc: "Réduit les dégâts subis par le véhicule dans les tempêtes de Coriolis." },
    "recup_vehicule": { label: "Coût Récupération", desc: "Réduit le prix pour rappeler un véhicule détruit ou perdu." },
    "resistance_vehicule": { label: "Résistance Dégâts", desc: "Le véhicule subit moins de dégâts des chocs et tirs." },
    "conso_suspensor": { label: "Conso. Suspensor", desc: "Réduit l'énergie consommée par la ceinture antigravité." },
    "escalade": { label: "Endurance Escalade", desc: "Réduit le coût en endurance pour grimper aux murs." },
    "scanner": { label: "Portée Scanner", desc: "Détecte les ressources et ennemis de plus loin." },
    "sonde": { label: "Vitesse Sonde", desc: "Réduit le temps nécessaire pour scanner une zone avec la sonde." },
    "brouillard": { label: "Dévoilement Carte", desc: "Dévoile une plus grande zone de la carte en explorant." },
    "menace_vers": { label: "Discrétion Vers", desc: "Réduit les vibrations (Pas rythmés) pour ne pas attirer les Vers." },
    "qualite_butin": { label: "Niveau Butin", desc: "Augmente la qualité des objets trouvés dans les coffres." },
    "butin_general": { label: "Qualité Butin", desc: "Chance accrue de trouver des objets rares dans les caches." },
    "yield_water": { label: "Récolte Eau", desc: "Augmente la quantité d'eau récoltée sur les plantes." },
    "yield_blood": { label: "Récolte Sang", desc: "Augmente la quantité de sang récoltée sur les cadavres." },
    "ramassage": { label: "Ramassage Manuel", desc: "Multiplie les ressources ramassées à la main (pierres, fibres)." },
    "salvage_chance": { label: "Recyclage Ferraille", desc: "Augmente le rendement en recyclant les débris de ferraille." },
    "mineraux_rares": { label: "Chance Minéraux", desc: "Augmente la chance de trouver des gemmes ou métaux rares en minant." },
    "jackpot": { label: "Chance Jackpot", desc: "Petite chance d'obtenir un énorme montant de ressources d'un coup." },
    "compacteur": { label: "Portée Compacteur", desc: "Permet d'utiliser le compacteur de ressources de plus loin." },
    "menace_compacteur": { label: "Discrétion Compacteur", desc: "Le compacteur génère moins de vibrations." },
    "tool_energy": { label: "Éco. Outils", desc: "Les outils (lasers, pioches) consomment moins d'énergie/durabilité." },
    "taille_cadavre": { label: "Place Cadavres", desc: "Les cadavres occupent moins de place dans l'inventaire." },
    "slot_dist": { label: "Slot Arme Dist.", desc: "Ajoute un emplacement de modification pour arme à distance." },
    "slot_melee": { label: "Slot Arme Mêlée", desc: "Ajoute un emplacement de modification pour arme de mêlée." },
    "slot_armor": { label: "Slot Armure", desc: "Ajoute un emplacement de modification pour l'armure." },
    "repair_efficiency": { label: "Efficacité Répa.", desc: "Vous perdez moins de durabilité max en réparant un objet." },
    "double_craft": { label: "Chance Double Craft", desc: "Chance de produire deux objets pour le prix d'un (munitions/soins)." },
    "epice": { label: "Rendement Épice", desc: "Augmente la quantité d'épice raffinée." },
    "recyclage": { label: "Rendement Recyclage", desc: "Augmente les ressources récupérées en recyclant des objets." },
    "jackpot_recycle": { label: "Jackpot Recyclage", desc: "Chance d'obtenir des composants rares en recyclant." },
    "vitesse_usine": { label: "Vitesse Usine", desc: "Réduit le temps de fabrication et de raffinage des machines." },
    "cout_modif": { label: "Coût Modifs", desc: "Réduit les ressources nécessaires pour fabriquer des améliorations." },
    "qualite_modif": { label: "Qualité Modifs", desc: "Augmente la chance d'obtenir de meilleures statistiques sur les améliorations créées." },
    "chimie": { label: "Rendement Chimie", desc: "Bonus de production lors du raffinage chimique." },
    "minerais": { label: "Rendement Lingots", desc: "Bonus de production lors de la fonte de minerais." },
    "recup_schema": { label: "Récupération Schéma", desc: "Chance de récupérer le schéma de fabrication lors du recyclage." },
    "double_permis": { label: "Chance Double Permis", desc: "Chance d'obtenir un permis supplémentaire en apprenant un schéma." },
    "skill_points": { label: "Points Compétence", desc: "Points utilisés pour débloquer de nouveaux talents." },
    // 1.6 (Fosse Polaire) : talents ajoutés par le patch
    "resist_ralenti": { label: "Résistance Ralentissement", desc: "Réduit les effets ralentissants." },
    "prescience_duree": { label: "Durée Prescience", desc: "Rallonge la durée du mode prescience." },
    "sous_fiefs": { label: "Sous-fiefs max", desc: "Augmente le maximum de sous-fiefs possédés (pas la limite par lieu)." },
    "prix_vente": { label: "Prix de Vente", desc: "Le prix des marchandises vendues aux marchands augmente." },
    "protection_froid": { label: "Protection Froid", desc: "Augmente la protection contre le froid (Fosse Polaire)." },
    "usure_voyage": { label: "Usure Véhicule (voyage)", desc: "Réduit la détérioration des véhicules utilisés pour voyager." },
    "rendement_glace": { label: "Rendement Glace", desc: "Rendement de l'extraction de glace au buggy équipé d'un tailleray pour la glace." },
    "moissonneuse": { label: "Efficacité Moissonneuse", desc: "Efficacité de récolte d'épice de la moissonneuse." },
    "raffinage_glace": { label: "Glace pour Deutérium", desc: "Moins de glace pour fabriquer du deutérium, plus d'eau tirée de la glace." },
    "slot_vehicule": { label: "Slots Augment (bloc véhicule)", desc: "Augmentations supplémentaires sur le bloc d'alimentation des véhicules." },
    "slot_utilitaire": { label: "Slots Augment (utilitaires)", desc: "Augmentations supplémentaires sur les boucliers et cellules d'énergie." },
    "augment_sans_usure": { label: "Perte Durabilité (augment)", desc: "Supprime la perte de durabilité quand on applique une augmentation." }
};

// === JALONS IMPORTANTS PAR MÉTIER ===
const MILESTONES = {
    "COMBAT":      { 6: "Santé +15", 77: "Santé +25 🏛 + Casque niv.75", 100: "+5 pts compétence" },
    "SABOTAGE":    { 19: "+5% Contrib. Faction 🏛", 43: "+10% Contrib. Faction 🏛", 75: "Casque Saboteur" },
    "EXPLORATION": { 25: "+5 emplacements d'inventaire 🏛", 50: "+5 emplacements d'inventaire 🏛", 74: "Discrétion Vers 🏛", 75: "Casque Explorateur" },
    "RECOLTE":     { 15: "Ramassage +100% 🏛", 55: "Ramassage +100% 🏛", 75: "Casque Récolteur" },
    "FABRICATION": { 8: "25% Double Craft 🏛", 52: "Fusion de Fragments 🏛", 63: "Rendement Minerai 🏛", 75: "Casque Artisan", 100: "15% Double Permis 🏛" }
};

// === BUILDS PRÉDÉFINIS ===
const PRESETS = [
    { id: "spice_farmer",  icon: "🌾", label: "Farmer d'Épice",       desc: "Maximise l'épice raffinée et les rendements de recyclage.", levels: { COMBAT:0, SABOTAGE:0, EXPLORATION:0, RECOLTE:35, FABRICATION:52 } },
    { id: "guild_crafter", icon: "🔨", label: "Crafteur de Guilde",    desc: "Slots d'augmentation max, double craft et recyclage optimisé.", levels: { COMBAT:0, SABOTAGE:0, EXPLORATION:0, RECOLTE:0, FABRICATION:100 } },
    { id: "landsraad",     icon: "🏛", label: "Contributeur Landsraad",desc: "Maximise les points de faction et les bonus Landsraad.", levels: { COMBAT:0, SABOTAGE:72, EXPLORATION:38, RECOLTE:15, FABRICATION:22 } },
    { id: "explorer",      icon: "🚗", label: "Explorateur",           desc: "Performance véhicule, inventaire étendu, survie tempêtes.", levels: { COMBAT:0, SABOTAGE:0, EXPLORATION:100, RECOLTE:0, FABRICATION:0 } },
    { id: "pvp",           icon: "⚔", label: "Combattant PvP",        desc: "HP + endurance + discrétion et dégâts headshots.", levels: { COMBAT:77, SABOTAGE:50, EXPLORATION:0, RECOLTE:0, FABRICATION:0 } },
    { id: "balanced",      icon: "⚖", label: "Équilibré",             desc: "Un peu de tout : craft, exploration, récolte et faction.", levels: { COMBAT:0, SABOTAGE:19, EXPLORATION:50, RECOLTE:35, FABRICATION:52 } }
];


// ================================================================
// TABLES XP & MISSIONS : XP_CUMUL = m_XPCurve du jeu (vérifiée par tools/build_metiers_from_datamine.js)
// 1 mission Landsraad = 150 XP (1.6 ; 125 avant). Identiques pour tous les arbres.
// ================================================================
const XP_CUMUL     = {1:100, 2:205, 3:315, 4:431, 5:553, 6:681, 7:816, 8:958, 9:1107, 10:1264, 11:1428, 12:1599, 13:1777, 14:1963, 15:2157, 16:2359, 17:2570, 18:2790, 19:3019, 20:3258, 21:3504, 22:3757, 23:4017, 24:4285, 25:4561, 26:4845, 27:5137, 28:5438, 29:5748, 30:6067, 31:6393, 32:6727, 33:7069, 34:7419, 35:7777, 36:8143, 37:8518, 38:8902, 39:9295, 40:9697, 41:10107, 42:10525, 43:10951, 44:11385, 45:11827, 46:12277, 47:12736, 48:13204, 49:13681, 50:14167, 51:14661, 52:15163, 53:15673, 54:16191, 55:16717, 56:17251, 57:17794, 58:18346, 59:18907, 60:19477, 61:20052, 62:20632, 63:21217, 64:21807, 65:22402, 66:23002, 67:23608, 68:24220, 69:24838, 70:25462, 71:26086, 72:26710, 73:27334, 74:27958, 75:28582, 76:29206, 77:29830, 78:30454, 79:31078, 80:31702, 81:32326, 82:32950, 83:33574, 84:34198, 85:34822, 86:35446, 87:36070, 88:36694, 89:37318, 90:37942, 91:38566, 92:39190, 93:39814, 94:40438, 95:41062, 96:41686, 97:42310, 98:42934, 99:43558, 100:44182};
const MISSIONS_CUMUL = {1:1, 2:2, 3:3, 4:3, 5:4, 6:5, 7:6, 8:7, 9:8, 10:9, 11:10, 12:11, 13:12, 14:14, 15:15, 16:16, 17:18, 18:19, 19:21, 20:22, 21:24, 22:26, 23:27, 24:29, 25:31, 26:33, 27:35, 28:37, 29:39, 30:41, 31:43, 32:45, 33:48, 34:50, 35:52, 36:55, 37:57, 38:60, 39:62, 40:65, 41:68, 42:71, 43:74, 44:76, 45:79, 46:82, 47:85, 48:89, 49:92, 50:95, 51:98, 52:102, 53:105, 54:108, 55:112, 56:116, 57:119, 58:123, 59:127, 60:130, 61:134, 62:138, 63:142, 64:146, 65:150, 66:154, 67:158, 68:162, 69:166, 70:170, 71:174, 72:179, 73:183, 74:187, 75:191, 76:195, 77:199, 78:204, 79:208, 80:212, 81:216, 82:220, 83:224, 84:228, 85:233, 86:237, 87:241, 88:245, 89:249, 90:253, 91:258, 92:262, 93:266, 94:270, 95:274, 96:278, 97:283, 98:287, 99:291, 100:295};
// Calcule XP et missions entre deux niveaux (from → to)
// Les missions utilisent la table officielle MISSIONS_CUMUL pour éviter les écarts d'arrondi
function progressionEntre(from, to) {
    const xpFrom  = XP_CUMUL[from]      || 0;
    const xpTo    = XP_CUMUL[to]        || 0;
    const xp      = Math.max(0, xpTo - xpFrom);
    const mFrom   = MISSIONS_CUMUL[from] || 0;
    const mTo     = MISSIONS_CUMUL[to]   || 0;
    const missions = Math.max(0, mTo - mFrom);
    return { xp, missions };
}

// ================================================================
// PAGE MÉTIERS (refonte 2026-12-19) : pistes à gauche, frise de la piste
// choisie au centre, bilan de TOUT le plan à droite.
//   actuel[piste] : niveau atteint en jeu (mémorisé dans le navigateur)
//   vise[piste]   : niveau visé (dans l'URL, c/s/e/r/f, pour partager le plan)
// Un passif vaut valeur × niveau ; un palier (keystone) compte dès que niveau ≤ N.
// Les commandes de craft ont leur propre page : commandes.html.
// ================================================================
const PISTES = ["COMBAT", "SABOTAGE", "EXPLORATION", "RECOLTE", "FABRICATION"];
const NOMS = { COMBAT: "Combat", SABOTAGE: "Sabotage", EXPLORATION: "Exploration", RECOLTE: "Récolte", FABRICATION: "Fabrication" };
const ICONES = {
    COMBAT: '<path d="M5 5l9 9M19 5l-9 9M4 15l5 5M15 20l5-5M8 17l-2 2M16 17l2 2"/>',
    SABOTAGE: '<circle cx="11" cy="14" r="6"/><path d="M15 10l3-3M18 4v2M21 7h-2M19.5 5.5l-1 1"/>',
    EXPLORATION: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    RECOLTE: '<path d="M12 3c3.5 4.5 6 7.6 6 10.5a6 6 0 0 1-12 0C6 10.6 8.5 7.5 12 3z"/>',
    FABRICATION: '<path d="M14 6l4 4M4 20l8.5-8.5M13 4l7 7-3 3-7-7z"/>'
};
const FLOCON = '<svg viewBox="0 0 24 24" aria-label="froid"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>';
const URL_KEYS = { COMBAT: "c", SABOTAGE: "s", EXPLORATION: "e", RECOLTE: "r", FABRICATION: "f" };
const CLE_ACTUEL = "hg_metiers_actuel", CLE_PISTE = "hg_metiers_piste";
const MISSIONS_SEMAINE = 35, MISSIONS_JOUR = 5;

const etat = {
    actuel: Object.fromEntries(PISTES.map(p => [p, 0])),
    vise: Object.fromEntries(PISTES.map(p => [p, 0])),
    piste: "COMBAT",
    filtre: null            // null | "landsraad" | "nouveau"
};
let talents = {};           // piste → { passifs: [], paliers: [] } (paliers triés par niveau)

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const borne = n => Math.max(0, Math.min(100, parseInt(n, 10) || 0));
const nombre = v => (Math.round(v * 100) / 100).toLocaleString("fr-FR");
const signe = v => (v > 0 ? "+" : "") + nombre(v);
const fmt = n => n.toLocaleString("fr-FR");

// ================================================================
// CALCULS
// ================================================================
/** Bonus d'une piste au niveau n : stats additionnées et déblocages sans stat. */
function bonusPiste(piste, n) {
    const stats = {}, deblocages = [];
    const ajoute = (stat, v, suffixe) => {
        if (!stats[stat]) stats[stat] = { val: 0, suffixe: suffixe || "" };
        stats[stat].val += v;
    };
    if (n > 0) for (const t of talents[piste].passifs) if (t.stat) ajoute(t.stat, t.valeur * n, t.suffixe);
    for (const t of talents[piste].paliers) {
        if (t.niveau > n) break;
        if (t.stat && t.valeur !== undefined) ajoute(t.stat, t.valeur, t.suffixe);
        else if (!deblocages.some(d => d.talent === t.talent)) deblocages.push(t);
    }
    return { stats, deblocages };
}
/** Ce qu'il en coûte pour passer d'actuel à visé sur une piste. */
function coutPiste(piste) {
    const de = etat.actuel[piste], a = Math.max(de, etat.vise[piste]);
    const prog = progressionEntre(de, a);
    let epice = 0, paliers = 0;
    for (const t of talents[piste].paliers) if (t.niveau > de && t.niveau <= a) { epice += t.cout_epice || 0; paliers++; }
    return { de, a, xp: prog.xp, missions: prog.missions, epice, paliers };
}

// ================================================================
// RENDU : PISTES (colonne de gauche)
// ================================================================
/** Infobulle d'un repère du rail : pourquoi il est marqué (jalon, nouveauté 1.6) et ce qu'il apporte. */
function tipRepere(p, t, etatT) {
    const val = t.stat && t.valeur !== undefined ? ` (${signe(t.valeur)}${t.suffixe || ""})` : "";
    const raisons = [];
    const jalon = MILESTONES[p]?.[t.niveau];
    if (jalon) raisons.push("Jalon : " + jalon.replace(/🏛\s*/g, "").trim() + (/🏛/.test(jalon) ? " (Landsraad)" : ""));
    if (t.nouveau) raisons.push(t.polaire ? "Nouveauté 1.6, utile contre le froid" : "Nouveauté 1.6");
    const fin = etatT === "acq" ? "Déjà acquis" : "Cliquer pour viser ce niveau";
    return [`Niveau ${t.niveau} · ${t.talent}${val}`, ...raisons, fin].join(" · ");
}
function rendrePistes() {
    const box = document.getElementById("mt-pistes");
    box.innerHTML = PISTES.map(p => {
        const c = coutPiste(p);
        const ticks = talents[p].paliers.filter(t => t.nouveau || MILESTONES[p]?.[t.niveau]).map(t => {
            const etatT = t.niveau <= etat.actuel[p] ? "acq" : t.niveau <= c.a ? "vis" : "";
            return `<i class="${etatT}${t.niveau === c.a ? " cur" : ""}" style="left:${t.niveau}%" data-niveau="${t.niveau}" data-tip="${esc(tipRepere(p, t, etatT))}"></i>`;
        }).join("");
        const resume = c.paliers
            ? `<b class="hg-num">${c.paliers}</b> palier${c.paliers > 1 ? "s" : ""} à débloquer · <b class="hg-num">${fmt(c.epice)}</b> épice`
            : (c.a > 0 ? "Plan atteint sur cette piste" : "Pas encore commencée");
        return `
        <article class="mt-piste${p === etat.piste ? " choisie" : ""}" data-piste="${p}" tabindex="0" aria-current="${p === etat.piste}">
          <div class="mt-piste-tete">
            <svg viewBox="0 0 24 24" class="mt-ic" aria-hidden="true">${ICONES[p]}</svg>
            <h2>${NOMS[p]}</h2>
            <span class="mt-niv hg-num" data-tip="Niveau actuel → niveau visé">${c.de}<span class="fl">→</span><b>${c.a}</b></span>
          </div>
          <div class="mt-rail" style="--a:${etat.actuel[p]}%;--v:${c.a}%">${ticks}
            <input type="range" class="mt-curseur" min="0" max="100" value="${c.a}" data-champ="vise" aria-label="Niveau visé en ${NOMS[p]}" data-tip="Glisser pour régler le niveau visé">
          </div>
          <div class="mt-champs">
            <label>Actuel <input type="number" min="0" max="100" value="${etat.actuel[p]}" data-champ="actuel" class="hg-num"></label>
            <label>Visé <input type="number" min="0" max="100" value="${c.a}" data-champ="vise" class="hg-num"></label>
          </div>
          <p class="mt-resume">${resume}</p>
        </article>`;
    }).join("");
}

// ================================================================
// RENDU : FRISE (colonne centrale)
// ================================================================
function badgesPalier(t, piste) {
    const b = [];
    if (t.is_landsraad_favorable) b.push(`<span class="hg-badge" data-tip="Favorable au Landsraad (avis de la guilde)">Landsraad</span>`);
    if (t.nouveau) {
        const tip = t.polaire
            ? "Ajouté par la 1.6 (Fosse Polaire) : utile contre le froid ou pour la glace. Sur la piste habituelle du métier."
            : "Ajouté par la 1.6 (Fosse Polaire), sur la piste habituelle du métier, à un niveau qui était vide.";
        b.push(`<span class="hg-badge hg-badge--signal" data-tip="${esc(tip)}">${t.polaire ? FLOCON : ""}${esc(t.nouveau)}</span>`);
    }
    const jalon = MILESTONES[piste]?.[t.niveau];
    if (jalon) b.push(`<span class="hg-badge mt-jalon" data-tip="${esc(jalon.replace(/🏛/g, "(Landsraad)"))}">Jalon</span>`);
    return b.join("");
}
function rendreFrise() {
    const p = etat.piste, c = coutPiste(p);
    document.getElementById("mt-frise-tete").innerHTML = `
        <div>
          <span class="hg-eyebrow">Piste</span>
          <h2 class="hg-h2">${NOMS[p]}</h2>
        </div>
        <div class="mt-frise-chiffres">
          <span><b class="hg-num">${c.de}</b> actuel</span>
          <span><b class="hg-num">${c.a}</b> visé</span>
          <span><b class="hg-num">${c.paliers}</b> à débloquer</span>
          <span><b class="hg-num">${fmt(c.epice)}</b> épice</span>
        </div>`;

    const passifs = talents[p].passifs;
    document.getElementById("mt-passifs").innerHTML = passifs.length ? `
        <span class="mt-etiq">Passifs, au niveau visé</span>
        <div class="mt-passifs-liste">${passifs.map(t => {
            const cfg = statConfig[t.stat] || { label: t.talent, desc: t.description };
            return `<div class="mt-passif" data-tip="${esc(t.description)} (${signe(t.valeur)}${esc(t.suffixe || "")} par niveau)">
                <span>${esc(cfg.label)}</span><b class="hg-num">${signe(t.valeur * c.a)}${esc(t.suffixe || "")}</b></div>`;
        }).join("")}</div>` : "";

    const f = etat.filtre;
    document.getElementById("mt-frise").innerHTML = talents[p].paliers.map(t => {
        const st = t.niveau <= c.de ? "acquis" : t.niveau <= c.a ? "vise" : "futur";
        const estompe = f && !(f === "landsraad" ? t.is_landsraad_favorable : t.nouveau);
        const val = t.stat && t.valeur !== undefined ? `<span class="mt-val hg-num">${signe(t.valeur)}${esc(t.suffixe || "")}</span>` : "";
        const tipClic = st === "acquis" ? "Déjà acquis (niveau actuel)"
            : t.niveau === c.a ? "Cliquer pour viser le palier précédent" : `Cliquer pour viser le niveau ${t.niveau}`;
        return `
        <li class="mt-palier ${st}${estompe ? " estompe" : ""}">
          <button type="button" data-niveau="${t.niveau}" ${st === "acquis" ? "disabled" : ""} data-tip="${tipClic}">
            <span class="mt-palier-niv hg-num">${t.niveau}</span>
            <span class="mt-palier-corps">
              <span class="mt-palier-nom">${esc(t.talent)} ${badgesPalier(t, p)}</span>
              <span class="mt-palier-desc">${esc(t.description)}</span>
            </span>
            ${val}
            <span class="mt-epice hg-num" data-tip="Coût en épice du palier">${t.cout_epice ? fmt(t.cout_epice) : "—"}</span>
          </button>
        </li>`;
    }).join("");
}

// ================================================================
// RENDU : BILAN (colonne de droite)
// ================================================================
/** Durée minimale d'une piste montée seule, à 5 missions par jour (5 × 7 = 35 : le plafond hebdo ne change rien). */
function dureePiste(missions) {
    const jours = Math.ceil(missions / MISSIONS_JOUR);
    return jours <= 1 ? "1 jour" : `${jours} jours`;
}
function rendreBilan() {
    const couts = PISTES.map(p => ({ p, ...coutPiste(p) }));
    const tot = couts.reduce((s, c) => ({ xp: s.xp + c.xp, missions: s.missions + c.missions, epice: s.epice + c.epice, paliers: s.paliers + c.paliers }),
        { xp: 0, missions: 0, epice: 0, paliers: 0 });
    const enCours = couts.filter(c => c.a > c.de);

    let html = `<section class="hg-panel mt-carte">
      <div class="mt-carte-tete"><span class="hg-eyebrow">Pour atteindre le plan</span></div>`;
    if (!enCours.length) {
        html += `<p class="mt-vide">Rien à gagner : vise un niveau au-dessus de ton niveau actuel sur une piste, ou pars d'un build.</p>`;
    } else {
        html += `
      <div class="mt-tuiles">
        <div class="hg-stat"><div class="hg-stat-label">Missions</div><div class="hg-stat-value">${fmt(tot.missions)}</div></div>
        <div class="hg-stat"><div class="hg-stat-label">Épice</div><div class="hg-stat-value">${fmt(tot.epice)}</div></div>
        <div class="hg-stat"><div class="hg-stat-label">Semaines</div><div class="hg-stat-value">${Math.ceil(tot.missions / MISSIONS_SEMAINE)}</div></div>
        <div class="hg-stat"><div class="hg-stat-label">Jours min.</div><div class="hg-stat-value">${Math.ceil(tot.missions / MISSIONS_JOUR)}</div></div>
      </div>
      <ul class="mt-detail">${enCours.map(c => `
        <li><span>${NOMS[c.p]} <span class="hg-faint hg-num">${c.de} → ${c.a}</span></span>
            <span class="hg-num">${fmt(c.missions)} missions · ${dureePiste(c.missions)} · ${fmt(c.epice)} épice</span></li>`).join("")}
      </ul>
      <p class="mt-note">${fmt(tot.xp)} XP en tout, à 150 XP par mission Landsraad (1.6). Au plus ${MISSIONS_SEMAINE} missions par semaine et ${MISSIONS_JOUR} par jour. Les jours d'une piste valent si tu ne montes qu'elle.</p>`;
    }
    html += `</section>`;

    // Bonus au niveau visé, piste par piste
    const pistesVisees = PISTES.filter(p => Math.max(etat.actuel[p], etat.vise[p]) > 0);
    html += `<section class="hg-panel mt-carte">
      <div class="mt-carte-tete"><span class="hg-eyebrow">Bonus au niveau visé</span></div>`;
    if (!pistesVisees.length) html += `<p class="mt-vide">Aucune piste engagée pour l'instant.</p>`;
    const deblocages = [];
    for (const p of pistesVisees) {
        const a = Math.max(etat.actuel[p], etat.vise[p]);
        const apres = bonusPiste(p, a), avant = bonusPiste(p, etat.actuel[p]);
        apres.deblocages.forEach(d => deblocages.push({ ...d, neuf: !avant.deblocages.some(x => x.talent === d.talent) }));
        const lignes = Object.entries(apres.stats).map(([k, o]) => {
            const cfg = statConfig[k] || { label: k, desc: "" };
            const gain = o.val - (avant.stats[k]?.val || 0);
            const g = gain && etat.actuel[p] > 0 ? `<small class="mt-gain">${signe(gain)}</small>` : "";
            return `<li data-tip="${esc(cfg.desc)}"><span>${esc(cfg.label)}</span><span class="hg-num"><b>${signe(o.val)}${esc(o.suffixe)}</b>${g}</span></li>`;
        }).join("");
        html += `<div class="mt-bonus-piste"><h3>${NOMS[p]} <span class="hg-faint hg-num">niv. ${a}</span></h3><ul class="mt-stats">${lignes}</ul></div>`;
    }
    html += `</section>`;

    if (deblocages.length) {
        html += `<section class="hg-panel mt-carte">
          <div class="mt-carte-tete"><span class="hg-eyebrow">Déblocages</span></div>
          <ul class="mt-deblocages">${deblocages.map(d =>
            `<li data-tip="${esc(d.description)}"${d.neuf ? ' class="neuf"' : ""}><span>${esc(d.talent)}</span><span class="hg-faint">${NOMS[d.metier]} ${d.niveau}</span></li>`).join("")}
          </ul></section>`;
    }
    document.getElementById("mt-bilan").innerHTML = html;
}

function rendreBuilds() {
    document.querySelectorAll("#mt-builds .hg-chip").forEach(b => {
        const pr = PRESETS.find(x => x.id === b.dataset.build);
        const actif = PISTES.every(p => Math.max(etat.actuel[p], etat.vise[p]) === Math.max(etat.actuel[p], pr.levels[p] || 0));
        b.setAttribute("aria-pressed", String(actif));
    });
}
function toutRendre() { rendrePistes(); rendreFrise(); rendreBilan(); rendreBuilds(); }

// ================================================================
// ÉTAT : URL, mémoire du navigateur
// ================================================================
function memoriser() {
    try { localStorage.setItem(CLE_ACTUEL, JSON.stringify(etat.actuel)); localStorage.setItem(CLE_PISTE, etat.piste); } catch { /* navigation privée */ }
    const u = new URLSearchParams(location.search);
    for (const p of PISTES) { const v = Math.max(etat.actuel[p], etat.vise[p]); if (v > 0) u.set(URL_KEYS[p], v); else u.delete(URL_KEYS[p]); }
    history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : ""));
}
function charger() {
    try {
        const a = JSON.parse(localStorage.getItem(CLE_ACTUEL) || "{}");
        for (const p of PISTES) etat.actuel[p] = borne(a[p]);
        const pc = localStorage.getItem(CLE_PISTE);
        if (PISTES.includes(pc)) etat.piste = pc;
    } catch { /* rien de mémorisé */ }
    const u = new URLSearchParams(location.search);
    for (const p of PISTES) {
        const v = u.get(URL_KEYS[p]);
        etat.vise[p] = Math.max(etat.actuel[p], v === null ? 0 : borne(v));
    }
    // Lien partagé : on ouvre la première piste du plan.
    if (PISTES.some(p => u.has(URL_KEYS[p]))) etat.piste = PISTES.find(p => u.has(URL_KEYS[p])) || etat.piste;
}

// ================================================================
// INTERACTIONS
// ================================================================
function changer(piste, champ, valeur) {
    const v = borne(valeur);
    if (champ === "actuel") { etat.actuel[piste] = v; if (etat.vise[piste] < v) etat.vise[piste] = v; }
    else etat.vise[piste] = Math.max(v, etat.actuel[piste]);
    memoriser();
}
function brancher() {
    const pistes = document.getElementById("mt-pistes");
    pistes.addEventListener("click", e => {
        const carte = e.target.closest(".mt-piste");
        // Repère du rail : vise son niveau (sans redescendre sous l'actuel).
        const repere = e.target.closest(".mt-rail i[data-niveau]");
        if (carte && repere) {
            const p = carte.dataset.piste;
            etat.piste = p;
            etat.vise[p] = Math.max(etat.actuel[p], parseInt(repere.dataset.niveau, 10));
            memoriser(); toutRendre();
            return;
        }
        if (!carte || e.target.closest("input") || carte.dataset.piste === etat.piste) return;
        etat.piste = carte.dataset.piste; memoriser(); toutRendre();
        // Sur téléphone, la frise est sous les pistes et le bilan : on y descend.
        if (matchMedia("(max-width: 820px)").matches)
            document.querySelector(".mt-frise-panel").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    pistes.addEventListener("keydown", e => {
        const carte = e.target.closest(".mt-piste");
        if (carte && e.target === carte && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); carte.click(); }
    });
    // Curseur : rendu léger pendant le glissé, complet au lâcher.
    pistes.addEventListener("input", e => {
        const champ = e.target.dataset.champ, carte = e.target.closest(".mt-piste");
        if (!champ || !carte || e.target.type !== "range") return;
        const p = carte.dataset.piste;
        changer(p, champ, e.target.value);
        etat.piste = p;
        const a = Math.max(etat.actuel[p], etat.vise[p]);
        carte.querySelector(".mt-niv b").textContent = a;
        carte.querySelector('input[type=number][data-champ="vise"]').value = a;
        carte.querySelector(".mt-rail").style.setProperty("--v", a + "%");
        rendreFrise(); rendreBilan(); rendreBuilds();
    });
    pistes.addEventListener("change", e => {
        const champ = e.target.dataset.champ, carte = e.target.closest(".mt-piste");
        if (!champ || !carte) return;
        etat.piste = carte.dataset.piste;
        changer(carte.dataset.piste, champ, e.target.value);
        toutRendre();
        const garder = document.querySelector(`.mt-piste[data-piste="${etat.piste}"] [data-champ="${champ}"][type="${e.target.type}"]`);
        if (garder && e.target.type === "number") garder.focus();
    });

    document.getElementById("mt-frise").addEventListener("click", e => {
        const b = e.target.closest("button[data-niveau]");
        if (!b || b.disabled) return;
        const n = parseInt(b.dataset.niveau, 10), p = etat.piste;
        if (n === Math.max(etat.actuel[p], etat.vise[p])) {
            const avant = talents[p].paliers.filter(t => t.niveau < n).pop();
            etat.vise[p] = Math.max(etat.actuel[p], avant ? avant.niveau : 0);
        } else etat.vise[p] = n;
        memoriser(); toutRendre();
    });

    const builds = document.getElementById("mt-builds");
    builds.innerHTML = PRESETS.map(pr => `<button class="hg-chip" data-build="${pr.id}" aria-pressed="false" data-tip="${esc(pr.desc)}">${esc(pr.label)}</button>`).join("");
    builds.addEventListener("click", e => {
        const b = e.target.closest("[data-build]");
        if (!b) return;
        const pr = PRESETS.find(x => x.id === b.dataset.build);
        for (const p of PISTES) etat.vise[p] = Math.max(etat.actuel[p], pr.levels[p] || 0);
        etat.piste = PISTES.slice().sort((x, y) => (pr.levels[y] || 0) - (pr.levels[x] || 0))[0];
        memoriser(); toutRendre();
    });

    const filtre = (id, nom) => document.getElementById(id).addEventListener("click", () => {
        etat.filtre = etat.filtre === nom ? null : nom;
        document.getElementById("mt-f-landsraad").setAttribute("aria-pressed", String(etat.filtre === "landsraad"));
        document.getElementById("mt-f-nouveau").setAttribute("aria-pressed", String(etat.filtre === "nouveau"));
        rendreFrise();
    });
    filtre("mt-f-landsraad", "landsraad");
    filtre("mt-f-nouveau", "nouveau");

    document.getElementById("mt-reinit").addEventListener("click", () => {
        for (const p of PISTES) etat.vise[p] = etat.actuel[p];
        memoriser(); toutRendre();
    });
    document.getElementById("mt-partager").addEventListener("click", async e => {
        const b = e.currentTarget, url = location.href;
        try { await navigator.clipboard.writeText(url); }
        catch {
            const ta = Object.assign(document.createElement("textarea"), { value: url });
            ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select();
            try { document.execCommand("copy"); } catch { prompt("Lien :", url); }
            ta.remove();
        }
        const t = b.textContent; b.textContent = "Lien copié"; setTimeout(() => { b.textContent = t; }, 1800);
    });
}

// ================================================================
// DÉMARRAGE
// ================================================================
document.addEventListener("DOMContentLoaded", async () => {
    if (!localStorage.getItem("user")) { window.location.href = "index.html"; return; }
    let donnees;
    try { donnees = await (await fetch("metiers.json?v=" + Date.now())).json(); }
    catch {
        document.getElementById("mt-frise").innerHTML = `<li class="mt-vide">Données des métiers introuvables (metiers.json).</li>`;
        return;
    }
    for (const p of PISTES) talents[p] = { passifs: [], paliers: [] };
    for (const t of donnees) {
        if (!talents[t.metier]) continue;
        (t.is_passive ? talents[t.metier].passifs : talents[t.metier].paliers).push(t);
    }
    for (const p of PISTES) talents[p].paliers.sort((a, b) => a.niveau - b.niveau);
    charger();
    brancher();
    toutRendre();
});
