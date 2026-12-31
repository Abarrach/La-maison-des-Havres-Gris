# DuneMap — Portail de la Maison des Havres Gris

Portail web de gestion collaborative pour guilde du jeu **Dune: Awakening**.  
Interface centralisée pour la cartographie, la planification et la coordination entre membres.

> [!NOTE]
> Ce site est partagé afin de faire bénéficier du travail réalisé à toutes les personnes qui pourraient être interessées par un tel projet. Je ne ferai pas de maintenance.

> [!NOTE]
> Pour être parfaitement transparent, je n'ai pas de connaissances en programmation et même si les idées et l'organisation du site sont de moi, **tout** est vibecodé par diverses IA


---

## Aperçu

DuneMap est un outil interne destiné aux membres de la guilde *Maison des Havres Gris*. Il permet de gérer les territoires, planifier les événements Landsraad et soumettre des demandes de craft, le tout dans une interface immersive à l'univers Dune.

---

## Fonctionnalités

### Menu Principal (`menu.html`)
- Grille de tuiles (flex-wrap), responsive : la dernière ligne reste centrée, 1 colonne sur mobile
- 10 destinations : Cartographie, Métiers, Missions, Migration, Chroniques, Œil du Mentat, Constructeur de Base, Optimiseur de Stuff, Retours de Soirée (Activité Guilde), Hub Jeux
- **Tuiles générées depuis le registre central `pages.js`** — ajouter une page = une seule entrée, elle apparaît automatiquement dans le menu **et** dans la gestion des accès (Mon Compte)
- **Accès par tuile** (défini par les admins, voir Mon Compte) : *active* (visible/cliquable), *pas active* (masquée pour les joueurs), *en travaux* (grisée + image `en_travaux.png` + non cliquable). Les admins voient et accèdent à tout en permanence, mais les tuiles non standard sont **signalées visuellement** : *en travaux* → ruban + image `en_travaux.png` ; *masquée* → vignette désaturée, icône œil barré et ruban « Masquée »
- Widget compte joueur et déconnexion accessibles depuis le menu

### Carte Interactive
- Visualisation des deux zones de jeu : **Bassin de Hagga** et **Désert Profond**
- Placement de bases avec marqueurs typés (Guilde, Landsraad, Joueur, Ressource)
- Zoom et navigation sur des cartes haute résolution
- **Wipe hebdomadaire automatique** du Désert Profond chaque mardi à 5h00 (heure de Paris)
- Minuterie de tempête affichée en temps réel
- Panneau d'administration pour approuver, modifier ou supprimer des bases

#### Hagga — Gestion multi-sietchs
- Liste fixe de **27 sietchs** (serveur Galacia) — Sietch Matar et Sietch Thueban ajoutés le 2026-10-22 : ils apparaissaient dans la collecte de l'Œil du Mentat (`dune_counts.csv`) mais pas dans la liste. C'est la collecte qui fait foi pour la contrôler (`SIETCHS` en tête de `script.js`)
- Sélecteur de sietch au-dessus de la carte pour filtrer la vue
- **Boutons rapides** apparaissant uniquement pour les sietchs qui ont au moins une base
- Bouton **Tous** en tête de barre : affiche toutes les bases d'un coup avec le total des joueurs
- Chaque bouton sietch affiche un **badge compteur** avec le nombre de bases dans ce sietch
- Chaque base est taguée avec son sietch ; cliquer un joueur dans la liste bascule automatiquement sur son sietch
- Un joueur a **une seule base principale** sur Hagga (avec son sietch)

#### Désert Profond — Instances PVP / PVE
- Le DD est split en **deux instances** : PVP et PVE
- Au placement, le joueur choisit son instance
- Icône avec **pastille rouge** (PVP) ou **bleue** (PVE)
- Légende visible sur la carte du Désert Profond
- Un joueur peut avoir une base dans chaque instance (max 2)

#### Modifier une base (Hagga et Désert Profond) — 2026-10-22
- La fenêtre d'une base porte trois boutons pour son **propriétaire** et pour les **admins** : **✏️ Modifier**, **📍 Déplacer**, **🗑 Supprimer**. Auparavant, seule la note se modifiait, en cliquant sur son texte, sans que rien ne l'indique
- **Modifier** (`openBaseEditor`) : note pour tous ; **sietch** sur Hagga, **instance PVP/PVE** sur le Désert Profond ; **nom et type** pour les admins seulement (ce sont eux qui posent les POI de guilde, Landsraad, ressources)
- **Déplacer** (`startBaseMove`) : bandeau « Cliquez sur le nouvel emplacement », curseur viseur, Échap pour annuler. La base garde note, sietch et instance — le « déplacement » à la pose (cliquer ailleurs quand on a déjà une base) supprime puis recrée, et faisait tout ressaisir
- Les boutons désignent la base par son rang dans `markers` : la note n'est plus recopiée dans un `onclick` (une apostrophe dans une note cassait le JavaScript de la fenêtre). Nom, sietch et note sont échappés
- L'infobulle de survol restait affichée **derrière** la fenêtre ouverte (texte en double, flou) : elle est retirée le temps que la fenêtre est ouverte
- **Serveur : action `updateBase`** dans `save.php` (note, sietch, instance, nouvelle position ; nom et type si admin). Un joueur garde **une base par instance** : passer sa base PVP en PVE alors qu'il en a déjà une est refusé
- ⚠ **`add`, `updateNote`, `remove` ne vérifiaient AUCUN droit** jusqu'au 2026-10-22 : n'importe qui pouvait effacer ou réécrire la base d'un autre en appelant `save.php` directement. Toutes les actions sur les bases passent désormais par `requireBaseOwner()` : pseudo de **session** (jamais celui envoyé par la page) égal au propriétaire, ou rôle admin. Sans session → `not_logged_in` (401)
- Testé sur un banc isolé (copie de `save.php` + `bases.json` fictif, connexion simulée) : anonyme refusé, joueur refusé sur la base d'un autre, nom/type ignorés pour un joueur, règle une-base-par-instance, déplacement, renommage admin, type invalide refusé ; puis l'interface dans Chrome (joueur sur Hagga, admin sur le Désert Profond)

#### Polar Cap — 3e carte des bases (2026-11-27, client de test)
- Bouton **Polar Cap** dans le sélecteur de `map.html` (`mapConfig.polar_cap` dans `script.js`). **Même règle que Hagga** :
  un joueur pose **une** base (la reposer ailleurs propose de la déplacer), avec une note ; les admins en posent autant qu'ils
  veulent (POI, guilde, Landsraad…) par le panneau admin. Pas de sietch ni d'instance : on ne sait pas encore comment la calotte
  est répartie entre les serveurs. Rien à changer côté `save.php` (le champ `map` accepte toute carte ; la purge hebdo ne vise
  que `deep_desert`).
- Fond : `polar_cap.jpg`, **relief du terrain du jeu** (5 081 px pour 4 064 m, `tools/build_carte_relief.js`, voir la section
  « Page d'aperçu Polar Cap »). Repère Leaflet : 1 unité = 1 m, `bounds [[0,0],[4064,4064]]`. Tiré du **serveur de test** :
  à refaire depuis le jeu live à la sortie (le terrain peut bouger ; les bases posées gardent leurs coordonnées en mètres).
- **2026-11-30 — renommée « Fosse Polaire », avec sietchs.** `DT_MapsInfo_PolarCap.PolarCap_1` est la seule carte du jeu
  avec `bAllowDimensionSelection` : on choisit son instance au voyage, comme son sietch sur Hagga. La carte reprend donc
  tout le système de Hagga (`SIETCH_MAPS` / `aSietchs()` dans `script.js`) : choix du sietch à la pose, sélecteur et
  boutons rapides comptés sur la carte affichée, sous-titre dans la liste des joueurs, sietch modifiable. Une base par
  joueur **et par carte**. `save.php` accepte la modification du sietch sur `polar_cap`. Le filtre de sietch est remis à
  « Tous » quand on change de carte. Les bases posées avant gardent un sietch vide (à compléter par « Modifier »).
- **2026-12-01 — sietch remplacé par un NUMÉRO D'INSTANCE** (confirmé en jeu par l'utilisateur).
  La fenêtre de voyage affiche « Instance N » : les noms de sietch sont ceux des serveurs, pas des instances de la Fosse Polaire.
  - `SIETCH_MAPS` revient à `['hagga']`. Nouveau : `INSTANCE_NUM_MAPS = ['polar_cap']` / `aInstanceNum()`.
  - Le numéro va dans le champ `instance` de la base, comme PVP/PVE au Désert profond.
  - À la pose (joueur ou admin) : saisie libre d'un numéro, car le nombre d'instances n'est pas connu.
    Valeur proposée : le filtre en cours, sinon la dernière saisie (`localStorage.derniere_instance_polar_cap`).
  - Affichage : boutons rapides « Instance N » avec leur compte (la liste des sietchs est masquée sur cette carte),
    badge et infobulle « Instance N », sous-titre dans la liste des joueurs, champ numérique dans « Modifier ».
  - `save.php` : à la pose, une valeur non numérique est ignorée sur `polar_cap`.
    En modification, `instance` est accepté de 1 à 9999 (sinon `instance_invalide`), et le `sietch` n'est modifiable que sur Hagga.
  - Les bases déjà posées avec un sietch gardent ce champ sans effet : leur instance est à renseigner par « Modifier ».
- **2026-12-03 — fond « façon jeu » et lieux du jeu** (retour utilisateur : carte du site difficile à lire face à celle du jeu).
  - Le jeu n'a pas d'image de sa carte : il la dessine avec `Systems/Cartography/PolarCap/Materials/M_UIMap_Polarcap_Landscape`.
    Ce matériau répartit quatre sols répétés à l'échelle du monde, selon le masque `T_PolarCapLandscape_M` :
    R = mousse `T_Lib_Bio_Tundra_Moss_02`, G = roche `Bedrock_02`, B = givre `Frost_01` ou sable `T_Dunes_Soft_1`.
    Le bleu couvre aussi le désert du nord : le masque coloré `T_Polarcap_RGBMask_D` sépare sable (orangé) et glace.
    Tailles de répétition : « World Size » de `MI_UIMap_Polarcap_Landscape`, prises en mètres.
  - Recette :
    1. `node tools/build_carte_relief.js --terrain <D>/terrain --out <x>.png --hauteurs <h>.png --grille 5081`
       (altitudes pleine résolution, 0,8 m/point).
    2. `node tools/build_carte_ombrage.js --hauteurs <h>.png --out <préfixe> --pas 10`
       (ombrage nord-ouest ×3 et courbes de niveau tous les 10 m, appuyées tous les 50 m).
    3. `python tools/build_carte_jeu.py --tex <PNG des 6 textures> --ombrage <préfixe> --out polar_cap.jpg --taille 8192 --qualite 82`
       (Pillow seul : pas de numpy sur la machine).
    Textures : `DuneExtract --textures "DuneSandbox/Content/..."` ; exports dans `J:\Download\dune_extract\live_26983797\carto\`.
  - Résultat :
    - `polar_cap.jpg` : 8 192 px, 0,5 m/px, 11 Mo, comme `map.jpg` de Hagga, en `?v=jeu20261203` ;
    - `polarcap/img/carte_jeu.jpg` : 4 096 px, pour la page Fosse Polaire (2D, 3D, mini-cartes). L'ancien `img/carte.jpg` n'est plus lu.
    Les rochers « en paliers » et les maquettes de lieux de la carte du jeu (maillages 3D) ne sont pas repris.
  - `map.html`, onglet Fosse Polaire : grille A–J × 1–10 (celle de la page) et les 61 lieux du jeu,
    avec l'icône de la carte du jeu et une infobulle nom · type · case.
    Panneau « 📍 Lieux du jeu » : un bouton par type présent (pastille de couleur + nombre), plus « Tout » / « Rien ».
    Les types masqués sont mémorisés dans le navigateur (`localStorage.polar_types_off`). Code : `afficherCalquePolaire()`,
    `POLAR_TYPES` et `polarTypesOff` dans `script.js`.
    Données : `polarcap/lieux.json` (8 Ko), écrit par `build_apercu_polarcap.js` pour ne pas charger `data.json` (735 Ko).
    Style « glace » (demande utilisateur) : infobulles `polar-tooltip`, repères de grille `polar-grid-label`, pastilles et bouton
    aux couleurs de la page Fosse Polaire (`#9fd3ee`, `#3d6b85`, nuit `#0b1620`), dans `map.html`. La bordure des pastilles garde
    la couleur du type de lieu. Les bases aussi (demande utilisateur, 2026-12-03) : infobulle `polar-tooltip` et fenêtre
    au clic `polar-popup` (fond nuit, boutons Modifier / Déplacer en bleu glace, Supprimer reste rouge), posées par
    `addMarker()` seulement sur la Fosse Polaire ; Hagga et le Deep Desert gardent le doré.
  - **Bases « glace »** sur la Fosse Polaire (`iconeBaseGlace()` dans `script.js`) : mêmes écussons que les autres cartes,
    recolorés en dégradé glacé par `python tools/build_icones_glace.py` → `icons/glace/{joueur,guilde,landsraad,ressource}.png`
    (la luminance de l'écusson doré est reportée sur le dégradé, la transparence est gardée).
    À relancer si les écussons de `icons/` changent. Pour que les bases ressortent devant les lieux du jeu :
    48 px avec un halo givré (`.base-glace`), contre 20 px pour les lieux (`.polar-lieu`, icône 13 px), et le numéro
    d'instance en pastille dans le coin (`.base-glace-inst`).
- **Cadrage** : la carte s'ouvrait plus petite que Hagga, car Leaflet arrondissait le zoom d'ouverture à l'entier
  (4 064 m tombait un cran sous 2 556). `zoomSnap: 0.1` (`zoomDelta` reste à 1) : chaque carte remplit le cadre.

#### Désert Profond — Carte dynamique, champs d'épice et POI
- **Seed hebdomadaire = formule de date, pas de scraping.** Le tileset tourne sur **12 variantes** (`deepdesert_1_00` … `_11`, vérifié : `_12` n'existe pas) ; le seed actif = `compteur_hebdo % 12`, avec pour référence le compteur **16 = semaine du 9 juin 2026** (reset **mardi 05h Paris**). La même formule est écrite côté client (`currentActorSeed()` dans `script.js`) et côté serveur (`dd_week_count()` dans `dd_map_update.php`) → image et marqueurs ne divergent jamais.
  - ⚠ **Cloudflare bloque le serveur** (403 « Just a moment ») sur la page et l'API gaming.tools : impossible de scraper le seed côté PHP. Les **tuiles .webp passent**, d'où la recomposition d'image qui fonctionne. `dd_seed.php` et `dd_proxy.php` sont conservés comme **replis inertes** (bloqués en pratique) — ne pas s'y fier.
  - Le **navigateur** (IP résidentielle) passe Cloudflare : c'est lui qui récupère les données de la carte, en direct, avec CORS `*`.
- **`dd_map_update.php`** recompose `deep_desert.jpg` chaque semaine en assemblant les 64 tuiles (8×8) du tileset `deepdesert_1_NN`. Cron : **crontab de `dune`**, mardi 6 h 30 UTC, sur la prod racine (`30 6 * * 2 /usr/bin/php /srv/dune-map/dd_map_update.php >/dev/null 2>>/srv/dune-map/dd_map_update.log`) — sous `dune`, pas `www-data`. Validé sur `/v2` le 2026-10-23 (composition, panne simulée avec `--cdn`, MP reçu) ; c'est là qu'on a vu que le journal de `/v2` était en 644 et n'avait plus été écrit depuis le 14 août (essais manuels sous `www-data`).
  - ⚠ gaming.tools charge désormais ses propres tuiles en un paquet `.gtpk` : les `.webp` répondent encore, mais peuvent disparaître sans prévenir. Le script **contrôle donc chaque tuile** (HTTP 200, image décodable, pas un aplat) et le lot entier (au moins 16 tuiles différentes : un CDN qui renverrait la même image de remplacement partout passerait tous les autres contrôles). Au-delà de **8 tuiles manquantes ou vides**, ou sous ce seuil de diversité, `deep_desert.jpg` **n'est pas remplacé** : la carte de la semaine précédente reste affichée, au lieu d'un aplat de sable.
  - **Source principale depuis le 2026-10-23 : le paquet `.gtpk` gardé sur le serveur** (`dd_fonds/deepdesert_1_NN.gtpk`). gaming.tools charge désormais ses tuiles d'un seul fichier par variante : la pyramide complète (zooms 0 à 5, 1 365 tuiles WebP, 2,2 Mo), **fixe** pour une variante (celui de la variante 11 date du 2 juillet 2026). Avec les 12 paquets sur le serveur, la rotation tourne sans rien demander à gaming.tools, et la carte passe à **4096 px** (zoom 4, 16×16 tuiles, ~1,3 Mo) au lieu de 2048. Format relevé dans l'en-tête de `dd_map_update.php` (`dd_lire_paquet`).
    - **Le serveur ne peut pas télécharger les paquets** : Cloudflare lui présente un défi JavaScript (vérifié le 2026-10-23). Depuis le PC, même PHP et Node sont refusés ; seul le `curl` de Git Bash passe, avec des en-têtes de navigateur. D'où **`bash tools/fetch_dd_fonds.sh`** (les 12, ou `… 3 11` pour certaines variantes) : il contrôle chaque paquet (signature, taille) et l'écrit dans `dd_fonds/`, **gitignoré** (26 Mo), à déposer par WinSCP à la racine du site et dans `/v2`. En dernier recours, le navigateur (méthode de `tools/recepteur_snapshot.cjs`).
    - **Contrôle de fraîcheur** : chaque mardi, 3 tuiles `.webp` (zoom 3) sont comparées octet pour octet au zoom 3 du paquet. Identiques → paquet. Différentes → un patch a changé la carte : composition depuis les `.webp` (2048 px) et **MP « fond local périmé »** qui donne la commande à relancer (chaque semaine tant que le paquet n'est pas remplacé). `.webp` injoignables → paquet sans contrôle, sans alerte (c'est précisément pour ça qu'on le garde). Paquet absent → `.webp`, comme avant.
    - Testé en local (5 cas : paquet à jour, périmé, absent, `.webp` en panne, les deux en panne) ; option `--fonds=<dossier>` pour simuler un paquet absent.
  - Écriture dans `deep_desert.jpg.tmp` puis renommage (plus d'image tronquée), droits remis à 664.
  - **Panne → message privé Discord** à `alerte_user_id` (même bot et même config que le relevé de présence, `epice/discord_sortie_config.php`), une fois par cause et par 24 h ; marqueur `dd_map_alerte.json`, effacé au premier passage réussi. `php dd_map_update.php --alerte-test` envoie un MP de contrôle ; `--sortie=<fichier>` et `--cdn=<url>` servent aux essais (écrire ailleurs, simuler une panne avec un faux CDN).
- Côté client (`script.js`), deux sources gaming.tools :
  - API acteurs (`actors?world=deepdesert_1&seed=N`) → zones PVP/PVE, champs d'épice (L/M/S), filons titane/stravidium **regroupés en champs** (clustering `ddClusterPts`, badge = nb de nœuds)
  - données carte (`deepdesert_1_NN.d.json`, format « flatted » décodé par `ddFlatResolve`) → **grottes, labos (stations de test), épaves**
- **Barre de filtres à icônes** (façon method.gg) : chaque couche se masque/affiche, état mémorisé (localStorage `ddFiltersV3` + `ddStarredOnlyV3`)
- **Vue par défaut à l'ouverture = « le meilleur »** : grands champs d'épice, titane, stravidium, labos et grottes affichés, **★ ACTIF d'origine**. La carte s'ouvre donc sur les sites à schéma unique / loot ultra-rare et sur les plus grosses concentrations de filons.
  - ⚠ Conséquence assumée : avec ★ actif, seuls les champs de **70 nœuds et plus** sont visibles — souvent **un seul par carte**, alors qu'une quinzaine sont exploitables. La légende affiche donc « Filtre ★ actif : seuls les plus gros champs de filons » tant que le filtre est en place (`#dd-star-hint`, `ddUpdateStatus`).
- **Légende réduite à l'essentiel** (2026-10-21, demande de l'utilisateur) : PVP, PVE, ★ = schéma unique / loot ultra-rare, et le rappel ★ ci-dessus. La ligne « Seed #N — X zones · Y grands champs (direct) » était une info de **mise au point**, retirée : la ligne d'état (`ddSetStatus`) ne parle plus que quand quelque chose ne va pas (chargement, récolte en cours, panne).
- **« ⏳ Données en cours de récolte »** (texte de l'utilisateur, « ça fait plus role play ») : juste après le reset, gaming.tools répond **0 acteur** pour la nouvelle variante tant qu'il ne l'a pas relevée. La carte s'ouvre alors avec grottes et labos (fixes par variante, le `.d.json` est déjà là) mais sans épice ni filons. ⚠ **L'ancien repli sur `seed=0` est supprimé** : il affichait l'épice d'une AUTRE carte sous l'étiquette de la semaine, en silence, à chaque reset. Délai réel entre le reset et le relevé : **non mesuré**.
  - Les clés localStorage sont **versionnées** (`…V3`) : en changer le numéro remet tous les joueurs aux nouveaux défauts, y compris ceux qui ont déjà ouvert la carte. Sans ça, un réglage mémorisé l'emporterait indéfiniment sur les défauts.
- **Seuils des champs de filons** : une concentration s'affiche à partir de **20 nœuds**, et le bouton **★** relève le seuil à **70 nœuds** (« que les gros »). L'ancien seuil unique de 70 ne laissait souvent qu'**un seul** marqueur sur toute la carte (ex. seed 01 : 1 champ ≥ 70, mais 15 titane et 10 stravidium ≥ 20)
- **Icônes de filons graduées** : la taille et l'opacité du marqueur suivent le nombre de nœuds (55 % de la taille et 60 % d'opacité au seuil bas → pleine taille et pleine opacité au seuil ★), et les gros champs passent au-dessus des petits. Avec une quinzaine de champs affichés, les grosses concentrations restent repérables d'un coup d'œil — même principe que les POI ordinaires estompés
- **Schémas uniques nommés** : les coffres du `.d.json` listent leur butin notable (`notableLoot`) avec l'objet enseigné et sa chance de tirage. L'infobulle d'une grotte / d'un labo / d'une épave affiche donc **la liste des schémas uniques qui peuvent y tomber, en français** — les noms FR viennent de `plans_uniques.json` (registre dataminé du site), rebranchés sur l'id de l'objet **ou** du schéma (les deux conventions coexistent) → **135/140 uniques nommés en FR**, les 5 restants gardant leur nom anglais plutôt qu'une traduction inventée
- ⚠ **Le contenu des tables de butin ne change PAS d'une semaine à l'autre** (vérifié sur les seeds 01, 02 et 05 : les mêmes 140 schémas uniques, 140 en commun). Ce qui tourne, c'est le **placement** des coffres — quelle grotte hérite de quelle table. Impossible donc de restreindre l'affichage aux « uniques de la semaine » : ils sont tous disponibles chaque semaine
- La table d'un coffre compte de **7 à 50 entrées** selon son type : `Unique_T5_*` = peu d'entrées à forte probabilité (**un vrai spot**), `UltraRare_Cave_Main` = jusqu'à 50 entrées à 13 % et moins (**une loterie**). L'infobulle détaille donc les **8 plus probables** puis résume (« + 31 autres, 8 % ou moins »), ce qui rend la différence lisible d'un coup d'œil
- Le bouton **★** cumule les deux effets : POI à schéma unique / loot ultra-rare **et** champs de filons les plus gros
- **Couches ajoutées le 2026-10-22** (toutes **décochées** par défaut : la vue par défaut est aussi l'image envoyée sur Discord, qui ne change pas). Repérées en comparant à la carte de gaming.tools, toutes tirées des MÊMES sources (API acteurs + `.d.json`) :
  - **Épaves tombées** (~110 par carte, acteurs `BP_SmallShipwreck_*`, icône `salvagesteel`) : même table de butin pour toutes, décrite une fois par zone dans le `.d.json`. Pas des pépites (★ ne les retient pas), mais en PvP ce sont parmi les meilleures chances du Deep Desert (≈ 20 % par schéma contre 3 % en PvE)
  - **Coffre ultra-rare isolé** : coffre `UltraRare`/`Unique` posé hors de tout site (`lootContainer` sans `parentMarkers`). Les autres coffres ultra-rares sont DANS les grottes, labos et épaves et y sont déjà comptés — en faire une couche les aurait doublés
  - **Points de renseignement** (`intelPoint`) et **représentants des Maisons** (icône propre à chaque Maison, `item.icon`)
  - **Petits champs d'épice**, et les ressources **aluminium, cuivre, fer, carbone, érythrite, sable farine**. ⚠ Les noms d'acteurs trompent : `AzuriteOre` = cuivre, `DolomiteOre` = carbone, `MagnetiteOre` = fer (correspondance relevée dans le code de gaming.tools). Aluminium et cuivre ont les seuils du titane (20 / ★ 70) ; fer, carbone et érythrite tiennent en un ou deux champs sur toute la carte (variante 11), d'où un seuil à 1. Basalte, granit, ferraille, fibre et carburant ne sont pas repris : présents partout, ils noieraient la carte
  - Pas de **taxis** : gaming.tools a la catégorie, mais aucune donnée de taxi n'existe pour le Deep Desert
  - La barre passe de 7 à 18 couches, séparées par famille (épice | filons | sites | ressources). ⚠ Elle passait à la ligne à **mi-écran** : `left:50%` + `translateX(-50%)` borne la largeur d'un élément absolu à la moitié de l'écran. Remède : `width: max-content` (avec `max-width: 90vw`)
- ⚠ **Chances PvE et PvP séparées** (corrigé le 2026-10-22) : chaque coffre est listé **deux fois** dans le `.d.json`, une par zone (`zone: pve` / `pvp`), avec des chances très différentes — épave tombée 2,7 % / 19,6 %, Extracteur impur Mk 6 0,6 % / 11 % ; un labo ultra-rare a même 38 uniques en PvE et 24 en PvP. L'ancien code fusionnait les deux en gardant la meilleure chance : la carte **affichait en fait la chance PvP partout**. Désormais `p` = chance PvE (ou commune si le coffre n'a pas de zone), `pp` = chance PvP quand elle diffère, `seulPvp` = absent de la table PvE (`ddUniquesListe`, `ddPctTxt`). L'infobulle affiche « 3 % · PvP 20 % », et le relevé Discord transmet `pp` jusqu'à `/carte plan` (`dd_pct_site`)
- ⚠ **Les zones PVP/PVE ne sont plus publiées** par gaming.tools depuis la **variante 7 (semaine du 22/09/2026)**, juste après la 1.5.3.0 : 0 acteur `BP_SecurityZone_C` sur les variantes 7 à 11, contre 43 à 48 sur les variantes 2 à 6. Les rectangles n'étaient donc plus dessinés depuis un mois ; la légende PVP/PVE se masque désormais quand il n'y a aucune zone (`.dd-legend-zone`, avec `.legend-item[hidden]{display:none}` car `hidden` ne gagne pas contre `display:flex`). Conséquence : impossible de dire dans quelle zone tombe un site, d'où les DEUX chances
- **« Où tombe… »** (champ en tête de la légende DD, `ddBuildSearch` / `ddSearch`) : on tape le nom d'un schéma unique (liste des schémas réellement présents cette semaine, 144 sur la variante 11), la carte entoure d'un anneau doré chaque site qui le propose et liste case, nom et chance (PvE · PvP), meilleure d'abord ; un clic centre la carte. Les épaves tombées sont résumées en une ligne (« Épaves tombées (112 sur la carte) — 3 % · PvP 20 % ») : un anneau sur chacune noierait la carte
- Les infobulles au survol utilisent le composant commun **`dune-tip.js`** (voir la section dédiée)
- Les marqueurs sont projetés via `gameToLeaflet()` (coordonnées monde gaming.tools → pixels Leaflet), validé contre le `gridCell` officiel de gaming.tools
- Chaque tooltip indique la **cellule de la grille** (ex. F5) et le nom du POI le cas échéant
- La carte est versionnée côté client (`?v=<seed>`) pour invalider le cache navigateur à chaque rotation de tileset

#### Désert Profond — la carte de la semaine sur Discord (`/carte`) — ✅ EN PROD (confirmé le 2026-10-22)
Chaque semaine, la carte des ressources était capturée à la main et postée dans le salon Deep Desert. Désormais **le premier membre qui passe sur la carte DD** clique sur un bouton, et tout le monde la consulte sans quitter Discord.
- **Pourquoi un bouton et pas un bot autonome** : le serveur ne peut **pas** lire les données de la semaine — API acteurs et `.d.json` répondent **403 Cloudflare**, revérifié le 2026-10-21 (seules les tuiles et les icônes passent). Seul un navigateur y arrive. C'est donc la page qui fabrique l'image et le relevé, et le serveur se contente de les ranger et de les poster.
  - ⚠ **Impasse « préparer les 12 variantes d'avance + cron »** (codée puis retirée le 2026-10-21) : le DD ne tourne que sur 12 variantes, mais chez gaming.tools **les 2 prochaines ont 0 acteur** (épice, filons) alors que leurs grottes/labos existent — relevé à seed 11 (00 et 01 vides) comme en juin (5 et 6 vides à seed 4). L'épice et les filons ne sont relevés qu'une fois la semaine commencée et changent sans doute à chaque passage : une carte préparée 12 semaines plus tôt serait fausse.
  - ⚠ **Chrome sans fenêtre** (`--headless=new`, même avec `--virtual-time-budget`) reste bloqué sur le défi Cloudflare « Un instant… » : pas d'automatisation côté serveur sans un vrai navigateur.
- **Publier** : carte Deep Desert → bouton rond au **logo Discord** au bout de la barre de filtres, après ★ (SVG en ligne `DD_DISCORD_SVG`, tracé Simple Icons ; libellé dans l'infobulle ; allumé = envoi possible, grisé avec pastille ✓ = déjà envoyée, ⏳ = envoi en cours), **ouvert à tout membre connecté** (décision de l'utilisateur : « le premier qui passe envoie l'info », sinon il faudrait absolument un admin). Une fois la carte de la semaine postée, le bouton est **grisé jusqu'au reset** (✅) ; seul un **admin** peut alors republier (infobulle « Republier la carte (admin) »), ce qui **supprime le message de la semaine et en poste un neuf** — toujours un seul message. **La carte de la semaine suivante remplace de même celle de la semaine passée** (demande de l'utilisateur) : le salon ne garde que la carte en cours. Si la suppression de l'ancienne échoue, la nouvelle part quand même (pour la même semaine, on s'arrête plutôt que de doubler). ⚠ Pas d'édition (PATCH) : changer l'URL de l'image d'un message édité la faisait **disparaître** dans Discord (constaté le 2026-10-21 sur /v2, alors que la nouvelle image était bien servie). Le bot qui supprime son propre message n'a besoin d'aucun droit en plus ; un 404 (déjà supprimé à la main) est ignoré. Le serveur refait le contrôle **sous verrou** (`dd_cartes/.verrou`) : deux membres qui cliquent ensemble ne postent pas deux messages, et le grisé n'est qu'un confort.
  - **Quelle vue part** : **toujours la vue de base**, admins compris (`ddDefaultVue` : défauts de `DD_LAYERS` + ★), jamais les filtres de l'écran — décision de l'utilisateur (2026-10-21) « pour habituer tout le monde à avoir la même chose ». Une première version laissait les admins envoyer leur vue.
  - Données **incomplètes** (semaine en cours de récolte, ou cache du proxy) : bouton éteint, rien ne part (`ddEnvoyable`). **Heure d'activation** : le bouton s'allume dès que la semaine est complète chez gaming.tools — reset du mardi à 03:00 UTC (5 h à Paris l'été, 4 h l'hiver ; nouvelle variante = nouveaux POI, fixes et déjà connus) **et** épice + filons publiés (plus de 100 acteurs). Depuis le 2026-10-23, une page ouverte pendant la récolte **revérifie toute seule toutes les 5 minutes** (`_ddRecolteTimer` dans `loadDDOverlay`) : la carte se complète et le bouton s'allume sans recharger.
  - **Aperçu joueur** des admins : la session PHP reste admin, la page envoie donc `apercu=1` (`ddApercu()`) et `dd_publish.php` la traite en membre — sinon l'aperçu affichait « Republier (admin) » (constaté le 2026-10-21, même piège que les tournois). Le paramètre ne fait que retirer des droits.
  - `ddComposeShot()` (`script.js`) redessine sur un canevas de 1 800 px le fond, les zones et les marqueurs, en réutilisant **les mêmes règles** que la carte (`ddFilterList`, `ddItemLook`, `ddClusterScale`, sorties de `renderDDData` pour ne pas les écrire deux fois). JPEG ≈ 400 Ko.
  - Le **fond vient des 64 tuiles de la semaine**, pas de `deep_desert.jpg` : celui-ci n'est recomposé par cron que le mardi à 6 h 30 UTC, une publication faite juste après le reset serait partie sur le fond de la semaine précédente. Depuis le 2026-10-23, ces tuiles sont lues **dans le paquet local `dd_fonds/` de notre site** (`ddLirePaquet`, `ddFondTuiles` : même domaine, ni Cloudflare ni CORS), contrôlé par une tuile `.webp` comparée octet pour octet — même logique que `dd_map_update.php` ; paquet absent ou périmé → `.webp` comme avant ; `.webp` injoignables → paquet seul.
  - Les icônes du CDN portent `Access-Control-Allow-Origin: *` : chargées en `crossOrigin`, elles ne « souillent » pas le canevas, qui reste exportable.
  - ⚠ **Pas de grille dessinée sur l'image** : les tuiles gaming.tools portent déjà les lignes et le nom de chaque case. La grille de `createDDGrid` les doublait (deux étiquettes par case, constaté au premier essai).
- **Le message** (`dd_discord.php`) : l'image + **les cases seulement** des grands champs d'épice, du titane (plus gros champs d'abord), du stravidium, des labos et des grottes, **hors rangée A** (la bande sud se lit sur l'image ; l'image et `/carte plan` la gardent) — ≈ 500 caractères. Un premier essai détaillait les schémas (nombre, meilleure chance) et listait les schémas que personne dans la guilde n'avait : jugé **« trop long »** par l'utilisateur au premier vrai message. Le détail est renvoyé vers deux portes **rappelées en gras sous le résumé** : `/carte plan:` et un lien **Carte interactive** pour les autres filtres (doublé du bouton sous le message ; `map.html?carte=dd` ouvre directement la Deep Desert). Les couches cochées en plus par l'admin (épice moyenne, épaves) restent sur l'image mais pas dans le texte. Aucun ping.
- **`/carte`** (réponses **privées**, décision de l'utilisateur) : sans option, l'encart de la semaine ; **`/carte plan:<nom>`** (autocomplétion) → les sites où il tombe cette semaine, case et chance par coffre. La liste montre déjà le meilleur site (« Pantalon de Mendek — Épave A2 · 14 % (+4 autres sites) »). ⚠ Elle ne contient que les schémas de la **carte envoyée** : sans carte publiée, elle était VIDE et la commande semblait cassée (prod, 2026-10-21) — elle répond désormais toujours par une ligne qui explique (« ⏳ Carte de la semaine pas encore envoyée… » ou « Aucun schéma unique « … » »). Rien n'est recalculé : le handler relit `dd_cartes/releve.json`. Après le reset du mardi, tant que personne n'a republié, les réponses le disent (⚠️ carte de la semaine dernière).
- **Pas de croisement avec le registre des plans** (« personne dans la guilde ne l'a ») : le registre n'est **pas en production** (décision de l'utilisateur, 2026-10-21), la fonction a donc été retirée du message et de `/carte plan`. Le relevé garde pour chaque schéma la clé `pid` de `plans_uniques.json` (`ddPlanKey`, même recherche à 4 clés que les noms FR) — c'est aussi la clé de `plans_guilde.json` → `possede`, de quoi le rebrancher le jour où le registre sera en prod. Règle à garder alors : un schéma sans `pid` ne doit jamais être déclaré « manquant ».
- **Stockage** : `dd_cartes/` (gitignoré, **public** : Discord vient y chercher l'image). Une image par publication, nom horodaté (Discord met les images en cache par URL), les **12** dernières gardées car les anciens messages pointent dessus. Le relevé est filtré et borné par `dd_publish.php` avant d'être écrit (il est réinjecté dans des messages Discord) ; le rôle admin vient de la **session**, jamais de la page.
- **Semaine** : `dd_reset_courant()` compte en blocs **fixes** de 7 × 24 h depuis la même référence que `currentActorSeed()` (compteur 16 = 9 juin 2026 05:00 Paris) et non « mardi 05:00 heure de Paris » : à l'heure d'hiver les deux divergent d'une heure, et le message aurait annoncé l'ancienne semaine avec la nouvelle carte.
- **Mise en service** :
  1. Renseigner **`dd_channel_id`** dans `epice/discord_sortie_config.php` (pas de repli sur un autre salon). Droits du bot dans ce salon : « Voir le salon », « Envoyer des messages », « Intégrer des liens ».
  2. Créer `dd_cartes/` à la main dans le site (`dune:www-data`, **775** setgid), sinon PHP le crée en `www-data` et il échappe à WinSCP.
  3. Ouvrir `discord_register_carte.php` dans le navigateur (**POST**, n'efface pas les autres commandes).
  4. ⚠ L'image passe en multipart du navigateur au serveur : si nginx renvoie 413, relever `client_max_body_size` (≥ 2 Mo suffit).
- Testé en local (serveur PHP + navigateur, données réelles du seed 11) : composition depuis les tuiles, envoi, contrôle du relevé, message, `/carte`, `/carte plan`, autocomplétion, relevé périmé, bouton membre (actif → grisé après publication, refus serveur si déjà publiée, vue par défaut envoyée malgré des filtres exotiques), bouton admin (« Republier »). L'envoi réel à Discord n'était pas testable en local (pas de bot) ; il l'a été en production (fonctionnement confirmé par l'utilisateur le 2026-10-22). `script.js` et `map.html` commités = octet pour octet ceux de la prod (fins de ligne normalisées).

#### Fiches objets sur Discord (clic droit « Fiches objets » et `/objet`) — ✅ EN PROD (2026-10-23)
L'équivalent des infobulles wowhead des forums. Discord n'exécute aucun script dans les messages : une infobulle au survol est impossible, d'où une fiche **à la demande**.
- **Clic droit sur un message** (appui long sur mobile) → **Applications → Fiches objets** : le bot repère les noms d'objets cités dans le texte (et dans les encadrés, pour les messages de bots) et répond par **une fiche par objet**, 10 au plus. Repérage tolérant (`do_trouver`) : majuscules, accents, ponctuation et « MK6 / Mk 6 / mk-6 » indifférents ; un nom **sans version** (« extracteur impur ») donne la version la plus haute ; le nom le plus long l'emporte quand deux se chevauchent ; noms de moins de 5 lettres ignorés (faux positifs).
- **Noms abrégés ou mal tapés** (`do_approcher`, ajouté après le premier essai en prod : « ceinture elohim » pour « Ceinture à suspenseur de classe Elohim » n'était pas trouvé). Il faut **au moins deux mots du nom**, à moins de 3 mots l'un de l'autre, **dont la combinaison ne désigne qu'un objet** (ou les versions Mk d'un même objet ; le Mk tapé juste après départage, sinon la version la plus haute). Par mot : une faute de frappe tolérée (2 au-delà de 8 lettres, jamais sur la 1ʳᵉ lettre ni sous 5 lettres) ou un début de mot de 4 lettres (« combi » → « combinaison ») ; un mot qui existe tel quel dans les noms n'est jamais « corrigé » (« lourd » ne glisse pas vers « lourde »). Ce qu'on refuse exprès : un mot rare **seul** (« au final » ≠ « Point final ») et les combinaisons ambiguës (« casque lourd », « veste suspenseur » : plusieurs objets différents — on ne devine pas). La fiche l'annonce : « 🔎 Reconnu d'après « ceinture elohim » », pour qu'une erreur se voie. **Un mot seul** (« Elohim », demandé après un essai en prod) n'est accepté qu'en dernier recours (`do_mot_seul`) : message **court** (4 mots de 3 lettres et plus au maximum), **rien d'autre reconnu** dedans, mot qui désigne **un seul objet** (ou ses Mk) et qui est un **nom propre dans le nom du jeu** (majuscule, pas en premier mot). « au final c'est mieux » ne sort donc pas « Point final » (« final » y est en minuscule), et « on va dans le désert profond ce soir » rien du tout (phrase trop longue). L'autocomplétion de `/objet` retente aussi avec une faute par mot quand la recherche stricte ne donne rien.
- **Dans l'Activité** (2026-12-21) : vue 🔎 Objets, la même fiche avec recherche et icônes (voir « Fiches objets et Décrets dans l'Activité »). `/objet` et le clic droit restent des réponses du bot.
- **`/objet nom:`** avec autocomplétion (tous les mots tapés, dans n'importe quel ordre) : la même fiche.
- **La fiche** : stats au format du jeu, **classement dans sa catégorie** (« 1ᵉʳ sur 10 de sa catégorie, selon efficacité de l'extraction », puis les suivants — ou le meilleur si ce n'est pas lui), **versions Mk** avec leur valeur, liens **fiche gaming.tools en français** (`dune.gaming.tools/fr/items/<id>`) et **Comparer dans l'optimiseur** (armes et armures seulement). Le classement ne compare que le comparable : même `cat` (pistolet contre pistolet, casque léger contre casque léger), sur **une** stat nommée dans la fiche (`DO_STATS_CLASSEMENT` : DPS effectif comme l'optimiseur, valeur d'armure, efficacité d'extraction… ; plus bas = meilleur pour la consommation des boucliers). **Pas de classement des ceintures à suspenseur** : vol complet (57/s) et planage (14/s) ne font pas la même chose, classer sur la conso mettait la Elohim 11ᵉ sur 13 derrière des ceintures de planage. Pas de classement sous 3 objets comparables ni pour un objet sans stat chiffrée (augments).
- **Où le trouver** (ajouté le 2026-10-23, `do_lieux`), de la ligne la plus utile à la plus vague, et rien quand on ne sait rien (un objet fabriqué n'a pas de lieu) :
  1. 🏜️ **Deep Desert cette semaine** : meilleur site (type, case, chance PvE · PvP) lu dans le relevé publié par le bouton de la carte (`dd_cartes/releve.json`, mêmes fonctions que `/carte plan`, vers laquelle la ligne renvoie s'il y a d'autres sites). Relevé périmé ou absent → pas de ligne.
  2. 📍 **Lieux nommés** (`stuff_loot.json`) : stations expérimentales et donjon, **chance par coffre ultra-rare** dataminée (3 meilleures).
  3. 🗝️ **Coffres de schémas uniques** (`plan_locations.json`, relié à l'objet par l'id du plan ou son nom via `plans_uniques.json`) : **types de lieux seulement**, « sans chance connue » — la chance dépend du pool tiré et la position n'est pas dans les fichiers (assemblage procédural) ; afficher un chiffre serait inventer. Omis dans les fiches compactes.
  Couverture : ~300 objets sur 693 (tous les augments, ~190 armes et armures uniques).
- **Recette** (ajoutée le 2026-12-12, `do_recette` / `do_recette_txt`) : ingrédients et quantités de `stuff_recipes.json` (dataminé). Pour un objet **gradé** (armes, armures, augments : champ `grades`), la recette du **grade le plus haut fabricable** — le grade 5 en pratique, c'est ce qu'on fabrique en fin de jeu ; la fiche le dit et renvoie à l'optimiseur pour les autres grades. Sinon la recette unique, avec la quantité produite si elle dépasse 1 (« donne 30 » pour les munitions). Fiche compacte : les 4 premiers ingrédients (l'eau en tête) et le nombre des autres. Le fichier (3 Mo) n'est lu que pour composer une fiche, jamais pour l'autocomplétion (23 ms, 26 Mo pour deux fiches). Pour tenir sous 6000 caractères, on retire d'abord les stats au-delà de 3, puis les recettes, puis des fiches entières. 809 objets sur 825 ont une recette.
- **Réponses privées** + bouton **« Publier dans le salon »** : la fiche se consulte d'abord pour soi, le salon ne se remplit pas à chaque discussion de stuff. Publier reposte les fiches publiquement avec un lien vers le message d'origine, **sans ping**.
  **Salon des fiches** (2026-12-22) : avec `'objet_channel_id'` dans `epice/discord_sortie_config.php` (en prod : 🤝 donner-recevoir-aide),
  « Publier » poste dans CE salon, d'où que vienne la recherche (le bouton devient « Publier dans le salon des fiches », la
  personne reçoit « 📢 Publiée dans #… » en privé). Vide = le salon où l'on est. Même règle dans l'Activité (`activite/objets_api.php`,
  bouton « Publier dans #nom-du-salon »).
- **Volontairement écarté** : réagir tout seul à chaque message qui cite un objet — il faudrait un bot connecté en permanence avec l'intention privilégiée « contenu des messages », et le salon serait inondé.
- Données : `stuff_data.json` et `stuff_recipes.json` (déjà déployés pour l'optimiseur). 1 à 2 objets → fiche complète ; au-delà, fiches compactes (6 stats, sans description), rognées si besoin sous la limite Discord de 6000 caractères. Pas de mbstring sur le serveur : longueurs et coupes en caractères via `preg_*`.
- **Fichiers** : `discord_objet.php` (handler, fonctions pures testées par `php tools/test_discord_objet.php`, 75 cas sur les vraies données, dont les vrais messages du salon), route `objet` dans `discord_interactions.php` (noms `objet` et `Fiches objets`, préfixe `objet_pub:`), `discord_register_objet.php`, et dans `optimiseur.html` le lien `#objet=<id>` (ouvre le sélecteur sur la catégorie de l'objet, objet mis en évidence, **sans toucher au build enregistré**).
- **Mise en service** : déployer `discord_objet.php`, `discord_interactions.php`, `discord_register_objet.php`, `optimiseur.html`, puis ouvrir **`discord_register_objet.php`** dans le navigateur (POST, n'efface pas les autres commandes). Discord peut demander de relancer l'application (Ctrl+R) pour faire apparaître l'entrée du menu.
- Testé en local : repérage, valeurs, classements, limites de taille, réponses complètes du dispatcher (clic droit, `/objet` par identifiant et en texte libre, autocomplétion, message sans objet, publication). Essayé en prod le 2026-10-23 : `/objet` et le clic droit répondent ; le premier essai réel (« ceinture elohim ») a motivé le rapprochement des noms abrégés.

#### Aide du bot (`/aide`) — 🧪 À TESTER SUR /v2 (2026-10-28)
Le bot a désormais huit points d'entrée, que personne ne connaît tous : `/aide` les résume en une réponse.
- **Réponse privée classée par usage** (📅 Sorties, 🛠️ Fabrication, 🏜️ Deep Desert, 🔎 Objets, 🏛️ Landsraad), une phrase par commande : à quoi elle sert, quand s'en servir.
- **Commandes cliquables** : mentions de commande Discord (`</sortie creer:ID>`), un clic pré-remplit la commande dans la barre de saisie. Le clic droit « Fiches objets » ne se mentionne pas : il est décrit (« Clic droit sur un message → Applications → Fiches objets »).
- **La liste ne ment jamais** : on demande à Discord les commandes **réellement enregistrées** (globales + serveur `guild_id`, deux appels en parallèle bornés à 1,5 s pour tenir les 3 s). Une commande pas encore en prod n'apparaît pas ; `/plan`, déployé mais volontairement non documenté, est masqué exprès (`AIDE_MASQUEES`) ; une commande neuve apparaît dès son enregistrement, dans « 🧩 Autres » avec sa description Discord tant qu'elle n'a pas sa ligne dans le catalogue. Réponse gardée **une heure** (`epice/data/aide_commandes.json`) ; si Discord ne répond pas, cache même périmé, et sans cache tout le catalogue sans liens (le pied de l'encart le dit).
- **Le bon salon, d'où qu'on clique** : un lien de l'aide pré-remplit la commande dans le salon où l'on lit l'aide, mais chaque commande publie au bon endroit : `/decret` dans `decret_channel_id`, `/commande creer` dans `commandes_channel_id`, `/sortie creer` dans **`sortie_channel_id`** (réglage ajouté pour ça le 2026-10-28 ; vide = salon où la commande est tapée, comportement d'origine), et `/carte`, `/objet`, `/aide` répondent en privé. Quand l'encart de sortie part dans un autre salon, l'accusé « ✅ Activité créée » le dit (`<#salon>`) et n'est plus effacé. `/sortie panneau` reste posté là où on le tape (c'est le panneau qu'on épingle).
- **Clic droit « Aide du bot »** (commande de membre) : clic droit sur un membre → **Applications → Aide du bot**, la même aide en privé. Discord ne sait pas limiter une commande de membre au profil du bot : elle apparaît sur **tous** les membres et répond pareil quel que soit le membre visé. Le bot étant « hors ligne » (endpoint, pas de passerelle), il n'est pas toujours visible dans la liste des membres des gros serveurs : on le trouve en cliquant sur son nom au-dessus d'un de ses messages. Masquée dans l'aide elle-même (`AIDE_MASQUEES`).
- **📢 Publier dans le salon** : la même aide en public, pour l'épingler dans un salon d'accueil. **Réservé aux admins et modérateurs** (droit Discord « Administrateur » ou « Gérer les messages » dans le salon), pour que chacun ne la reposte pas : le bouton n'est montré qu'à eux, et le droit est revérifié au clic. Bouton 🌐 vers le site.
- **Ajouter une commande au bot = lui écrire sa ligne** dans `AIDE_FAMILLES`, en tête de `discord_aide.php`.
- **`/havres`** (2026-12-21) : le menu en boutons de tout le bot, et l'accès à l'Activité. Voir « `/havres` » dans la partie Activité Discord.
- **Fichiers** : `discord_aide.php`, route `aide` dans `discord_interactions.php` (noms `aide` et `Aide du bot`, préfixe `aide_`), `discord_register_aide.php` (enregistre les deux). **Mise en service** : déployer ces trois fichiers, puis ouvrir `discord_register_aide.php` (POST, n'efface pas les autres commandes).
- Testé en local : rendu sur une liste de commandes semblable à la prod (sans `/plan`, plus une commande inconnue), rendu sans Discord, chemin complet `/aide` et Publier (78 ms avec un refus de Discord, rien mis en cache dans ce cas). Pas encore testé contre le vrai Discord.

#### Sondage des décrets du Landsraad (`/decret`) — 🧪 À TESTER SUR /v2 (2026-10-28)
Chaque semaine après Coriolis, le jeu propose quelques décrets au vote du Landsraad ; au vu de ces décrets, la guilde vote par sondage pour jouer le Landsraad **activement ou non** cette semaine. Jusqu'ici il fallait qu'un officier se connecte, relève les décrets puis rédige le sondage à la main : trop tard certains matins.
- **Pas de lecture automatique possible** : les décrets de la semaine sont **tirés au sort par serveur** (colonne `Weight` de la table du jeu) et aucun site ne les publie (gaming.tools n'a que le catalogue des Maisons, recherche du 2026-10-28). Un membre doit donc les voir en jeu ; on réduit le reste à trois clics.
- **`/decret`** (ouvert à **tous les membres**, comme la carte) : menu privé des 10 décrets du jeu, on coche ceux proposés (2 ou 3), et le bot poste dans `decret_channel_id` (à défaut, le salon de la commande) les décrets de la semaine avec leur effet complet, puis le **sondage Discord natif** de la guilde : « VOTE pour jouer ACTIVEMENT ou NON le Landsraad… », réponses ✅ OUI · 🌙 OUI et dispo mardi soir · 🌘 OUI et dispo mercredi soir · ❌ NON (texte repris du sondage que la guilde postait à la main, constantes `DECRET_QUESTION` et `DECRET_REPONSES` en tête de `discord_decret.php`) et, si `decret_role_id` est renseigné, une mention du rôle. Durée : `decret_poll_heures` (**8 h** par défaut, demande de la guilde).
- **Depuis le 2026-12-21**, si `activite_sorties` est actif, `/decret` ouvre la vue **Décrets** de l'Activité (cartes à cocher, aperçu, votes en direct ; voir « Fiches objets et Décrets dans l'Activité ») ; le menu ci-dessus reste le repli.
- **Un sondage par semaine** (même découpage que la carte DD : mardi, blocs fixes de 7 × 24 h). Un autre membre qui tape `/decret` reçoit le lien de celui déjà lancé. **L'auteur, ou un membre qui peut gérer les messages**, peut le remplacer (erreur de saisie) : l'ancien est supprimé, le neuf reposté. Revérifié au moment de publier : deux membres qui valident en même temps ne doublent pas le sondage.
- **Réponse immédiate** (« Publication du sondage… ») puis publication après `fastcgi_finish_request` : suppression de l'ancien + envoi du nouveau ne tiennent pas forcément dans les 3 s de Discord. Le message privé est ensuite mis à jour avec le lien, ou le motif du refus.
- **Catalogue dataminé** : `landsraad_decrets.json`, généré par `tools/build_landsraad_decrets.js` depuis `Systems/Landsraad/DT_LandsraadDecrees` (cible `landsraad_decrees` de DuneExtract, étape `decrets` de `update_datamine.js`). Noms et effets en français du jeu ; décrets désactivés ou solo écartés. Deux décrets portent le même nom (« En l'honneur des défunts », distance et mêlée) : le libellé du menu est un résumé écrit par identifiant dans la table `COURT` du script ; un décret nouveau sans résumé garde son nom du jeu et le script le signale.
- **Fichiers** : `discord_decret.php` (handler), route `decret` dans `discord_interactions.php` (nom `decret`, préfixe `decret_`), `discord_register_decret.php`, état de la semaine dans `epice/data/decret_semaine.json`, journal `epice/data/discord_decret.log`.
- **Mise en service** (/v2 d'abord, app « DuneMap Dev ») : déployer `discord_decret.php`, `discord_interactions.php`, `landsraad_decrets.json`, `discord_register_decret.php` ; renseigner `decret_channel_id` (et au besoin `decret_role_id`, `decret_poll_heures`) dans `epice/discord_sortie_config.php` ; droits du bot dans ce salon : « Voir le salon », « Envoyer des messages », **« Créer des sondages »** et, pour remplacer, « Gérer les messages » ; puis ouvrir **`discord_register_decret.php`** dans le navigateur (POST, n'efface pas les autres commandes).
- Testé en local avec un faux bot (réponses du handler et corps envoyés à Discord) : menu, publication, état écrit, autre membre renvoyé au lien, remplacement par l'auteur et par un modérateur, validations simultanées. Pas encore testé contre le vrai Discord.

#### Ménage automatique — bases des joueurs partis du Discord
- **`discord_purge.php`** retire de la carte les bases des comptes qui ne sont **plus membres du Discord** de la guilde. Un partant ne revient jamais sur le site, donc la revérification de session (`session_check.php`) ne se déclenche jamais pour lui : sans ce script, sa base restait jusqu'à un ménage manuel.
- Usage : `php discord_purge.php` (**simulation**, n'écrit rien) puis `php discord_purge.php --apply`. Cron conseillé : `0 6 * * *`.
- Bouton **« 🧹 Purger les bases des partis »** dans *Mon Compte > Gestion des utilisateurs* : affiche d'abord qui est concerné, applique après confirmation (même code que le cron).
- **Boîte de dialogue maison** (`duneDialog()` dans `account.html`, au style du site) à la place des `alert()`/`confirm()` natifs : titre, liste des joueurs concernés avec leur nombre de bases, bouton d'action explicite (« Retirer 3 bases »), fermeture par Échap ou clic sur le fond. Utilisée par la purge et par la suppression d'un utilisateur.
- Garde-fous : seuls les comptes **liés à Discord** sont vérifiables (un compte mot de passe n'est jamais touché) ; une erreur transitoire Discord (429/5xx/réseau) est traitée comme « inconnu », **jamais** comme « parti » ; responsable du site et cheffe de guilde intouchables ; les bases retirées sont **archivées** dans `discord_purge_removed.json` et chaque passage journalisé dans `discord_purge.log` ; les bases **orphelines** (pseudo sans compte, souvent des POI posés par un admin) sont seulement signalées.
- Le **compte n'est pas supprimé** (il porte l'historique sorties / registre des plans) — seule la base disparaît de la carte.
- **Étiquette `left_guild_at` sur le compte** (`users_SECURE_9x.json`) : date du premier constat d'absence. Elle est posée/effacée côté serveur à trois endroits — connexion réussie (`dco_apply_session`), revérification de session (`session_check.php`) et balayage quotidien (`dp_apply`) — plus le bouton « Vérifier Discord ». Sans elle, l'administration ne savait qui était parti qu'**après** un clic manuel, et les anciens joueurs restaient mélangés aux actifs à l'ouverture de la page.
  - Un id **non vérifiable** (erreur transitoire) n'est jamais étiqueté ni désétiqueté : « inconnu » ≠ « parti », comme pour la purge.
  - L'horodatage est celui du **premier** constat : un second passage ne le réécrit pas.
  - **Retour d'un joueur** : s'il revient avec le **même compte Discord**, l'étiquette s'efface toute seule à sa connexion et il retrouve ses données — `dco_resolve_account()` le reconnaît par son `discord_id`, il n'y a rien à fusionner. S'il revient avec un **autre** compte Discord, un compte en double est créé (`<pseudo>2`) et un rattachement manuel reste nécessaire.
- **Liste d'administration** (*Mon Compte > Gestion des utilisateurs*) : les anciens joueurs sont regroupés en bas dans un bloc **« Anciens joueurs (N) » replié**, avec la date de départ. Une vérification Discord fraîche fait autorité sur l'étiquette (un joueur revenu remonte immédiatement parmi les actifs). Le responsable du site et le chef de guilde n'y descendent **jamais**, même étiquetés.

### Infobulles au survol (`dune-tip.js`)
Composant commun à **tout le site** : l'attribut `title` natif du navigateur est hors thème et met 1 à 2 s à apparaître.

- **Usage** : `<script src="dune-tip.js" defer></script>` (depuis un sous-dossier : `../dune-tip.js`), puis `data-tip="…"` au lieu de `title="…"`
- **Instantané** (transition 0,08 s), palette du site, positionné au-dessus de l'élément — **en dessous** s'il n'y a pas la place — et **ramené dans l'écran** s'il déborde sur les bords
- **Délégation d'événements sur le document** → couvre aussi les éléments créés en JS (barre de filtres de la carte, boutons sietch, lignes de tableaux rendues dynamiquement)
- **Multi-lignes conservées** (`white-space: pre-line`) : plusieurs pages listent des sources ou des lieux de drop séparés par des `\n`
- **Accessibilité** : `title` servait aussi de nom accessible aux boutons à icône. `data-tip` est donc recopié dans `aria-label` **si** l'élément n'a ni texte visible ni libellé propre (balisage statique au chargement, éléments dynamiques au premier survol)
- **Déployé sur** : `map.html`, `base_planner.html`, `optimiseur.html`, `plans.html`, `account.html`, `menu.html`, `skills.html`, `epice/debrief.html` (+ `script.js`, `base_planner.js`, `skills.js`). **84 infobulles converties, plus aucun `title` natif** sur ces pages
- Deux infobulles CSS locales du planner ont été retirées à cette occasion : celle des boutons d'outils (`content: attr(title)`, en `nowrap` donc débordante) et une règle `[data-tooltip]` **déjà morte** (plus aucun élément ne la portait)
- **Thème Sable & Givre** (lot 1 de la refonte) : les couleurs passent par les jetons `--hg-tip-bg`, `--hg-tip-line`, `--hg-tip-text`, `--hg-tip-weight`, `--hg-font-ui` de `hg-design.css`, **avec en repli les couleurs historiques** : une page sans le socle garde exactement son infobulle actuelle

### Métiers (`skills.html`, `skills.js`, `skills.css`)
**Refonte du 2026-12-19** sur le socle Sable & Givre (en-tête commun, jetons `--hg-*`, trois thèmes). La page ne fait plus que le simulateur : les commandes de craft ont leur page, `commandes.html` (section suivante).
- **Trois colonnes** : à gauche les **cinq pistes** (Combat, Sabotage, Exploration, Récolte, Fabrication), chacune avec son niveau **actuel** et son niveau **visé** (champs + curseur posé sur un rail qui marque l'acquis, le visé et les repères des jalons et des nouveautés 1.6 ; chaque repère dit au survol ce qu'il apporte et pourquoi il est marqué, et un clic vise son niveau — les repères passent au-dessus du curseur, sinon il capte le survol) ; au centre la **frise** de la piste choisie ; à droite le **bilan de tout le plan**.
- **Frise** : passifs au niveau visé (valeur × niveau), puis chaque palier avec son coût en épice, sa valeur, ses badges (Landsraad, 1.6 et flocon pour le froid, Jalon). Trois états : **acquis** (≤ niveau actuel, grisé), **visé** (à débloquer, surligné), **au-delà**. Cliquer un palier vise ce niveau ; recliquer le palier visé redescend au palier précédent (comportement de l'ancienne page). Les filtres « Landsraad » et « Nouveautés 1.6 » estompent le reste.
- **Bilan** : missions, épice, semaines (35 missions/semaine) et jours minimum (5/jour) pour passer de l'actuel au visé, **toutes pistes cumulées**, avec le détail par piste (missions, jours si on ne monte que cette piste, épice) ; puis les bonus au niveau visé piste par piste (gain vert par rapport à l'actuel) et les déblocages (point = nouveau).
- **Niveau actuel** mémorisé dans le navigateur (`localStorage` « hg_metiers_actuel », piste ouverte dans « hg_metiers_piste ») ; **niveaux visés dans l'URL** (`?c=&s=&e=&r=&f=`, mêmes clés qu'avant : les liens partagés restent bons). « Copier le lien » partage le plan ; « Réinitialiser » ramène le visé à l'actuel. Les six **builds de départ** (`PRESETS`) ne descendent jamais sous l'actuel.
- Écran étroit : pistes puis bilan à gauche et frise à droite (≤ 1 280 px), une seule colonne sur téléphone (≤ 820 px, choisir une piste descend à sa frise).
- **Ancien lien** `skills.html?tab=requetes[&addImgs=…]` (messages Discord déjà postés) → redirigé vers `commandes.html` en gardant `addImgs`. `skills_additions.css` supprimé (plus utilisé).
- **`metiers.json` est dataminé** depuis le 2026-10-23 (`tools/build_metiers_from_datamine.js`, étape `metiers`). Il était saisi à la main en avril : la STRUCTURE était juste (205 paliers + 8 passifs, aux mêmes niveaux que le jeu), mais titres et descriptions étaient paraphrasés (« Endurance maximale » au lieu de « Accroissement du maximum d'endurance »), **51 coûts en épice** différaient (ex. niveau 1 : 0 → 2 sur les cinq pistes ; 40 → 35 dans les derniers paliers) et **21 valeurs** étaient fausses : Sherpa = **+5 emplacements** (1 rangée de sac, le jeu affiche ×5), Meilleur ramassage **+100 %** (×2, pas 150 %), Compacteur plus sûr **−5 %** (×0,95, pas −4,6 %), Machinerie efficace **+15 %** de vitesse (valeur affichée par le jeu, pas −10 %), Maîtrise de la fabrication augmentée 2,5 %, Meilleur recyclage 33,33 %
  - Chaîne : `Systems/Specialization/DA_<Piste>Track` (courbe d'XP, passifs = attribut + courbe `CF_Passive*` par niveau, `m_Keystones[]` = niveau, coût en épice, effet) → `Keystones/DA_*` (points de compétence, modificateurs d'attribut, cosmétique, recette, étiquette de joueur) → `GUI/DA_*GUIData` (titre et description FR, et l'extension d'affichage : libellé, %, multiplicateur, « soustraire 1 », inversion de signe)
  - Restent à nous : la clé `stat` (sert aux sommes, reprise palier par palier) et **« favorable Landsraad »** (jugement de la guilde, pas une donnée du jeu)
  - ⚠ **Signe** : « −15 % » ou « +15 % » pour une même réduction n'est qu'une convention liée aux libellés de la page ; à valeur absolue égale, le signe en place est conservé. ⚠ **Précision** : le jeu arrondit l'AFFICHAGE (`m_NumDecimals`), on garde le centième car la page additionne. ⚠ Passifs de Récolte : 3 attributs pour 2 libellés — les deux qui suivent la même courbe partagent le libellé (« soustraire 1 »), sinon 100,5 % au lieu de 0,5 %
  - 3 paliers à étiquette (« +1 niveau de qualité du butin ») ne sont pas chiffrés par le jeu : la valeur saisie est conservée et le script les liste
  - **Tables d'XP de `skills.js`** (`XP_CUMUL`, `MISSIONS_CUMUL`) : codées en dur, VÉRIFIÉES à chaque passage — conformes au jeu (courbe commune aux 5 pistes, 125 XP de spécialisation par mission Landsraad sur serveur officiel, 1 500 en solo/serveur hébergé, `DT_LandsraadContractsDailyBonus`). Les plafonds « 5 par jour / 35 par semaine » sont côté serveur, pas dans le client
  - Jalons (`MILESTONES`) corrigés à la main en conséquence : Exploration 25/50 « +5 emplacements d'inventaire », Récolte 15/55 « Ramassage +100 % »

### Commandes (`commandes.html`, `commandes.js`, `commandes.css`)
**Page à part depuis le 2026-12-19** (avant : onglet de `skills.html`). Même API `save.php`, même bot ; seule l'interface change.
- Formulaire à gauche (type, détails 400 caractères, jusqu'à 4 captures : glisser-déposer, Ctrl+V ou sélecteur, réduites à 1 280 px en JPEG), **tableau en trois colonnes** à droite : **À prendre** / **En cours** / **Terminées** (les 8 plus récentes, le reste sur demande). Filtre « Les miennes » (postées ou prises en charge). Compteurs en tête : à prendre, je fabrique, j'attends.
- Chaque carte : type, demandeur, **âge** (lu dans l'identifiant `uniqid()` de PHP, aucune date stockée), notes, captures (clic = en grand), artisan ; actions Prendre en charge / Marquer terminée (artisan assigné) / Voir la base / + Captures / Supprimer (demandeur, avec confirmation). Badge « Discord » sur les demandes créées par `/commande creer`.
- Les **types** gardent exactement les libellés de l'ancienne page (ils s'affichent tels quels sur Discord et dans l'historique).
- Liens Discord : `siteUrl` = `commandes.html` pour les nouvelles demandes, `DUNE_SITE_URL` (`discord_helper.php`) et les liens de `discord_commande.php` pointent sur `commandes.html` ; les anciennes demandes gardent leur lien `skills.html?tab=requetes`, redirigé.
- Tuile du menu : `pages.js` clé `commandes` (Bâtir, 3×1, Métiers passe aussi en 3×1) ; image `commandes.jpg` pas encore fournie → aplat + icône.
- Formulaire de soumission avec description détaillée
- Ajout de jusqu'à 4 images par demande
- Suivi et gestion des requêtes côté administration
- **Intégration Discord automatique** (`discord_helper.php` via `save.php`) : à la création, un embed est posté sur le salon (bordure dorée, type/note/lien + capture en **vignette**) ; à la prise en charge il devient **vert** avec « Pris en charge par … » ; une fois **terminé**, le message est **transformé en remerciement** (« 🙏 Merci à … », bordure violette, captures retirées) au lieu d'être effacé ; **supprimé** → le message Discord est effacé. Lien adaptatif (`window.location`), repli sur copie manuelle si Discord absent.
- **Deux modes de post** (choisis automatiquement, sans intervention) :
  - **MODE BOT** — actif si `epice/discord_sortie_config.php` contient `bot_token` **ET** `commandes_channel_id`. Le bot poste et édite lui-même via l'API REST Discord ; l'encart porte des **boutons interactifs** (`✋ Je prends en charge`, `✅ Terminé`, `↩️ Libérer`, `🗑️ Retirer`) qui pilotent la demande depuis Discord (handlers dans `discord_commande.php`, cf. section bot). Les custom_id sont préfixés `cmd_` (routés par `discord_interactions.php`).
  - **MODE WEBHOOK (fallback historique)** — actif si `commandes_channel_id` vide. URL secrète dans `discord_webhook.txt` (non versionné). Pas de boutons (les webhooks entrants n'ont pas droit aux composants) : le suivi reste 100 % côté site.
- **Création depuis Discord** (`/commande creer categorie:…`, uniquement en mode bot) — ⚠ depuis le 2026-12-21, si `activite_sorties` est actif, `/commande creer` ouvre plutôt la vue Commandes de l'Activité (captures comprises, voir « Commandes de craft dans l'Activité ») ; le formulaire ci-dessous reste le repli :
  - La commande native Discord ouvre un menu de **catégories** (Armes, Armures, Outils, Véhicules, Consommables, Modules, Autre — 7 choix), puis un **modal** (Objet précis + Tier/qualité optionnel + Notes optionnel). Discord ne supportant pas l'upload d'image dans les modals, les captures se rajoutent depuis le site via un lien envoyé dans l'éphémère de confirmation (`commandes.html?addImgs=<id>`, anciennement `skills.html?tab=requetes&addImgs=<id>` → auto-scroll + auto-open du file picker sur la carte concernée). Nouvelle case `addImagesToRequete` de `save.php` (max 4 images cumulées, réservée au demandeur ou à un admin) et bouton `📸 +N` visible sur les demandes actives du user avec places restantes.
  - La demande est enregistrée dans `requetes.json` avec `source='discord'`, `player` = pseudo site du créateur (reverse-lookup Discord ID → `users_SECURE_9x.json`, fallback display name Discord), `type` = « Armes · Fusil laser Mk III · T5 unique » (catégorie · objet · tier si présent), puis l'encart est posté via bot avec les boutons du lot 3.
  - Enregistrement Discord : `discord_register_commande.php` (lancer une fois via navigateur, à chaque changement de la commande). Utilise le MÊME `app_id` que /sortie (une seule application Discord derrière le dispatcher).
- **Boutons Discord** (`discord_commande.php`, uniquement en mode bot) :
  - `✋ Je prends en charge` (visible en `pending`) → statut `progress`, `crafterAssigned` = pseudo site du cliqueur (reverse-lookup `discord_id` → `users_SECURE_9x.json`, fallback display name Discord), `crafterDiscordId` mémorisé pour les checks d'autorisation ultérieurs. Encart passe **vert**.
  - `✅ Terminé` (visible en `progress`) → statut `done`. Réservé au **crafteur assigné**, au **demandeur**, ou à un **admin site**. Encart transformé en remerciement **violet** (boutons retirés).
  - `↩️ Libérer` (visible en `progress`) → statut revient à `pending`, `crafterAssigned` remis à null. Réservé au **crafteur assigné** ou à un **admin**. Encart redevient **doré**.
  - `🗑️ Retirer` (visible en `pending` et `progress`) → confirmation éphémère (visible du seul cliqueur), puis suppression complète (entrée `requetes.json` + message Discord). Réservé au **demandeur** ou à un **admin**.
  - **Pas de MP** : le salon commandes est l'unique canal d'information, pour ne pas fragmenter les échanges hors du Discord guilde (les joueurs continuent d'y venir). Le helper `discord_bot_dm` reste dispo dans `discord_helper.php` si besoin futur.
  - Journal : `epice/data/discord_commande.log`.
- Chaque demande stocke `discordMsgVia` = `'bot'` ou `'webhook'` dans `requetes.json` pour router les édits ultérieurs vers la bonne API (un message posté par le webhook ne peut être édité que par le webhook, et inversement — Discord vérifie l'auteur). Les entrées historiques sans ce champ tombent automatiquement en webhook (rétrocompat).
- **Images = URL publique**, jamais d'upload multipart : la vignette de l'encart pointe sur `https://havresgris.ddns.net[/v2]/uploads/img_xxx.png` (Discord fetch depuis son CDN, avec cache). Évite le **double affichage** grand-plan + vignette qu'on avait avec les attachements multipart. Nécessite que la config contienne `site_url` (fallback prod si absent) — utilisé par `dune_site_base_url()` / `dune_image_absolute_url()` / `discord_first_image_url()` dans `discord_helper.php`.
- **≥2 images** : la 1re reste en vignette (thumbnail top-right) de l'embed, les suivantes sont annoncées par une mention *« 📸 +N autres captures sur le site »* dans la description → incite à cliquer sur le lien du site pour voir tout (aligné avec la doctrine « Discord guilde = canal principal, site = détails »). Testé le mode galerie multi-embeds (Discord regroupe via `url` partagée) : `image` sur les extras = grosses images pleine largeur (trop invasif), `thumbnail` sur les extras = embeds silencieusement ignorés. La mention texte est le compromis raisonnable.
- `discord_complete_message` reste robuste en mode webhook (repli si Discord refuse `attachments:[]`, log dans `discord_debug.log`).
- Confirmation de suppression dans une modale stylisée (thème sombre, cohérent avec le site)
- **Suppression protégée** : seul l'auteur peut supprimer sa propre demande (vérification côté serveur) ; les demandes marquées « Terminé » sont verrouillées en historique permanent
- Correction : guard contre un `id` undefined sur les anciennes entrées (évite l'erreur `missing_data`)

### Plan de Migration (`migration.html`)
- Chaque joueur place son marqueur sur la carte et choisit son sietch de destination parmi **8 sietchs** : 5 premiers choix (Rajifiri, Fajr, Al Rab, Umbu, Tharwa) et 3 seconds choix (Kathib, Makab, Saajid)
- Deux types de placement : **Impératif** (base ne rentre nulle part ailleurs) ou **Souhait** (flexible)
- Gestion de la disponibilité : présent seul, présent avec fief libre à offrir, ou absent
- Système d'entraide : lier un helper à un joueur absent (sous-fief)
- Filtre par sietch, listes « Besoin d'un fief » et « Fief libre » en temps réel
- **Limite : 1 marqueur par joueur par sietch** — un joueur peut placer sur plusieurs sietches différents mais pas deux fois sur le même
- **Pseudo pré-rempli** depuis la session connectée ; champ verrouillé pour les joueurs, éditable pour les admins (placement pour un tiers)
- **Offre de fief** : en un clic depuis le popup, sans ressaisir son pseudo
- **Validation par un officier** : chaque marqueur démarre en attente (pointillés pâles) jusqu'à validation
  - ✔ **Valider** → marqueur passe en solide ; message Discord pré-rempli généré automatiquement
  - ✖ **Refuser** → note de refus obligatoire + jusqu'à 2 photos explicatives ; message Discord généré
  - Tout edit d'un marqueur le remet en attente de validation
- **Marqueurs refusés** affichés en orange pour que le joueur repositionne sans ambiguïté
- Message Discord copié en un clic (fermeture automatique de la fenêtre après copie)
- **Capture d'écran joueur** : avant validation, l'officier peut ajouter une photo de l'emplacement vérifié (glisser-déposer, coller Ctrl+V ou sélecteur de fichier) ; un message Discord est généré automatiquement pour inviter le joueur à vérifier sa position
- Accessible depuis le menu principal (tuile dédiée avec image `migration.png`)
- Header standard avec widget compte joueur et bouton retour **Menu**

### Planificateur d'Événements Landsraad (`planner.html`)
- Sélection de quêtes parmi les **41 missions du jeu**, rangées par spécialité dans l'ordre du jeu (Artisanat, Récolte, Exploration, Combat, Sabotage)
- **`landsraad_data.json` est dataminé** depuis le 2026-10-22 (`tools/build_landsraad_from_datamine.js`, étape `landsraad` de `update_datamine.js`) : il était saisi à la main (25 missions relevées en avril), alors que la 1.4 en a ajouté 16 (Ruines de Tsimpo, Passe du Vent, Piste des Contrebandiers). Noms et descriptions sont ceux du jeu en français, qui en a renommé plusieurs (« Frappe de décapitation » → « La tête du serpent ») : le jeu fait foi
  - Chaîne : `Systems/Landsraad/VotingBlock/DA_LVB_VotingBlock1..5` (un pool par spécialité, nom FR) → `JourneyCards/LandsraadContracts/DA_LDR_*` (nom, description, cartes cibles, points, Solaris) → `Maps/DT_MapsInfo` (nom FR du lieu, taille de groupe conseillée)
  - Les pools contiennent aussi **13 contrats de test** (`DA_LDR_Test*`), écartés. ⚠ Filtrer sur le PRÉFIXE `DA_LDR_Test`, pas sur « _Test » : ce motif écartait « Nettoyage de Station Expérimentale » (`DA_LDR_Gather_TestingStationCleanup_01`)
  - **Missions désactivées** (Convergence, Récupération d'échantillon, patch 1.5.3.0) : Funcom les coupe côté serveur, elles restent dans leur pool et rien dans les fichiers ne les distingue. Elles sont déclarées dans `DESACTIVEES` en tête du script, avec la note de patch en source ; la page les montre barrées, non cochables. Le jour où l'une revient, retirer sa ligne
  - 👥 = lieu prévu pour un groupe (`EGroupSize::Party` : les stations expérimentales et l'Ancienne carrière) ; la description complète s'affiche au survol
  - Identifiants de mission = noms d'assets (`DA_LDR_…`), et non plus des numéros 1 à 25 : les inscriptions déjà sauvegardées portent une copie complète de la mission, elles restent lisibles
- Gestion des participants (ajout/suppression de membres)
- Attribution automatique des rôles selon la composition du groupe
- Aperçu et sauvegarde des données de l'événement

### Chronologie de Dune
- Timeline de l'univers Dune sur 15 000 ans
- Référence historique et narrative pour les joueurs

### Télémétrie des Mondes (`dune_analytics.html`)
- **Accès géré comme toutes les autres tuiles** depuis **Mon Compte > Gestion des pages** (clé `analytics`) : *active* / *pas active* / *en travaux*. L'ancien toggle « 📊 Analytiques membres » du panneau ⚙️ de la carte a été retiré ; l'ancien flag booléen `analytics_public` est migré automatiquement vers `pages.analytics` au premier appel de `getSettings`
- La tuile est masquée (ou grisée) sur le menu pour les joueurs selon l'état choisi ; l'accès direct par URL est bloqué par `page-guard.js`
- L'état est persisté dans `settings.json` → `pages.analytics` (le fichier doit être en `664` sur le serveur). ⚠ **`settings.json` est GITIGNORÉ** (gabarit : `settings.example.json`) : c'est une donnée vivante écrite par les admins depuis Mon Compte, pas du code. Il était suivi jusqu'au 2026-08-09 — un déploiement complet aurait remis toutes les pages à leur état par défaut en écrasant silencieusement les choix de visibilité. **Ne jamais l'envoyer au déploiement.** `save.php` le recrée vide s'il manque, donc un serveur neuf n'a rien à copier.
- Chargement automatique du fichier `dune_counts.csv` (ou import manuel par glisser-déposer)
- **Disclaimer** : bandeau précisant que les données proviennent de Gaming Tools, couvrent uniquement les **serveurs européens** (guilde française) et les joueurs présents dans Hagga Basin (hors Deep Desert)
- KPIs : monde le plus peuplé, pic d'affluence (d'un monde), sietch dominant, **tendance** (évolution sur la fenêtre courante vs la même durée précédente, calculée sur le **total** de connectés, label dynamique)
- **Cartes « Pic de connexion »** : pic du total de joueurs connectés sur les **3 derniers jours** et les **3 derniers mois**, avec indicateur d'évolution rapide (pic 3j rapporté au pic 3 mois)
- **Courbe « Fluctuations »** : **total des joueurs connectés par heure** (somme des mondes EU ; en vue serveur unique = population de ce serveur), avec rangeslider et boutons de zoom (12h → Max)
- **Matrice d'activité** (heatmap heures de pointe par jour, en **moyenne**), **Top 15 Mondes** et **Top 15 Sietches** se mettent à jour automatiquement selon la fenêtre temporelle visible sur la courbe (rangeslider inclus)
- Filtre global : monde cible ; drill-down clic/Ctrl+Clic sur les barres
- **Serveurs désactivés** (regroupement Funcom du 26/05/2026) : les 59 mondes fermés sont **retirés des listes déroulantes** (on ne peut plus s'y connecter) mais **conservés dans les données** pour que totaux, tendances et historique restent justes
- **Sietch dominant** : calculé sur le serveur le plus peuplé de la fenêtre active (ou le serveur sélectionné), pour éviter une moyenne diluée par des mondes quasi-vides
- **Comparateur de Serveurs et Sietches** : ajoutez plusieurs mondes pour comparer leurs courbes ; tableau de synthèse avec pop. moy. (période), pic, heure de pointe, tendance et sietch dominant par serveur — les stats et tendances se recalculent automatiquement selon la fenêtre de zoom du graphe de comparaison ; répartition par sietch dépliable avec tooltip d'évolution temporelle au survol
- **Chargement d'archive transparent** : les boutons de zoom > 1 mois (1m, 3m, 6m, 1y) déclenchent automatiquement le chargement de `dune_counts_archive.csv` si non encore chargé — fusion et déduplication en mémoire, sans action manuelle ; si les données archivées restent insuffisantes pour la période demandée, retour automatique à la vue Max
- **Lien vers la synthèse** : bouton « 📊 Synthèse Regroupement » dans l'en-tête, vers `rapport_regroupement.html`

### Synthèse Regroupement des serveurs (`rapport_regroupement.html`)

Rapport autonome (HTML + Plotly) destiné à la guilde, documentant le regroupement des serveurs EU de mai 2026 (87 → 28 mondes).

- **Comparaison Avant / Après** des 28 mondes conservés (population au pic début mai vs fin mai), côte à côte, pour identifier les mondes qui ont absorbé la migration
- KPIs : mondes fermés (59), conservés (28), croissance des survivants (×2,1), plus gros gain
- Synthèse rédigée + classement des mondes conservés par palier de population
- Bouton « ← Retour aux Analytiques » vers `dune_analytics.html`

#### ⚠ Ce que la page mesure VRAIMENT (2026-09-21)

**Les mondes officiels européens, et rien d'autre.** Jusqu'au 17 septembre 2026 c'était sans
conséquence — la mesure collait à la population européenne totale. Depuis la **mise à jour 1.5**
(18/09/2026), qui a largement ouvert la personnalisation des serveurs auto-hébergés et loués, ce
n'est plus vrai du tout :

| Date | Page | dunestatus Europe | Rapport |
|---|---|---|---|
| 15 sept | ~2 200 | ~2 300 | **96 %** |
| 20 sept 18:45 | 3 484 | 6 531 | **53 %** |
| 21 sept 17:08 | 2 939 | 5 904 | **50 %** |

```
15 sept   Europe totale 2 300   officiels 2 200   privés    ~100
20 sept   Europe totale 6 531   officiels 3 484   privés  ~3 047
```

Les mondes officiels ont fait ×1,6 sur la semaine ; les privés sont passés de quasi vides à **la
moitié de la population européenne**. La page n'est pas fausse, son **périmètre a cessé d'être
représentatif** — d'où la correction des libellés (« tous mondes EU » → « mondes **officiels** EU »,
« Population Mondiale » → « Population des Mondes ») et la note datée sous le titre du graphe.

**Décision prise : on ne collecte PAS les serveurs privés.** 280 mondes européens au lieu de 97, soit
près de trois fois le temps de collecte et le volume de CSV (déjà 91 Mo parsés par le navigateur),
pour une population qui n'intéresse pas la guilde. Le libellé suffit.

Contre-vérification qui clôt le dossier : sur la semaine, **SteamDB fait ×3,8 et le total mondial de
dunestatus ×3,9**. Les deux concordent, l'afflux est réel et mondial — seul le périmètre européen
officiel a moins bougé.

⚠ **Deux erreurs de diagnostic à ne pas refaire**, toutes deux nées d'un relevé pris au mauvais
moment :
- Un premier relevé à 05:00 UTC donnait « Europe 390 / 4 131 mondial », d'où la conclusion que le jeu
  était massivement nord-américain. **Faux** : à l'heure de pointe européenne, l'Europe est la plus
  grosse région (6 693 contre 5 597 pour l'Amérique du Nord le 20/09 à 19:10). Un relevé de nuit ne
  dit rien d'une répartition.
- Deux points pris le même jour montraient un rapport « stable » de 50-53 %, d'où la conclusion que
  la forme de la courbe était juste à l'échelle près. **Faux aussi** : les deux points étaient APRÈS
  la bascule. Sur la semaine le rapport passe de 96 % à 50 %. **Une série se lit sur sa durée, pas
  sur deux points voisins.**

### Collecte de données (`dune_logger_all.py`)

Script Python/Playwright tournant en cron toutes les heures sur le serveur. Scrape [gaming.tools/server-status](https://dune.gaming.tools/server-status) et alimente `dune_counts.csv`.

- **Whitelist des 87 serveurs officiels Hagga Basin** : seuls les serveurs officiels Funcom sont collectés (les serveurs privés apparus post-maj sont ignorés)
- Extraction DOM via Playwright : clic JS ciblé sur les serveurs officiels uniquement (évite le freeze de 30s causé par les 140+ serveurs privés)
- Correspondance nom DOM → nom canonique par sous-chaîne (gère les suffixes de région ex. `"Actaeon Europe Paris"` → `"Actaeon"`)
- Normalisation des espaces avant le regex pour éviter les décalages d'index avec `innerText` brut
- Filtrage des entrées parasites (`"Players Status"`) issues du DOM de gaming.tools
- Format CSV : `timestamp;serveur;sietch;joueurs` (séparateur `;`, encodage UTF-8)
- Cron suggéré : `0 * * * *` (toutes les heures)

### Archivage des données (`dune_archiver.py`)

Script Python d'archivage hebdomadaire. Maintient `dune_counts.csv` dans une fenêtre glissante de 30 jours.

- Lit `dune_counts.csv`, sépare les données récentes (< 30 jours) des anciennes
- Agrège les anciennes en **moyennes journalières** par `(jour, serveur, sietch)` avec timestamp `T12:00:00Z`
- Ajoute les lignes agrégées dans `dune_counts_archive.csv` (append, crée le fichier si absent)
- Réécrit `dune_counts.csv` avec uniquement les données récentes
- Cron suggéré : `0 3 * * 1` (tous les lundis à 3h)

---

### Constructeur de Base (`base_planner.html`)

> [!NOTE]
> **Refonte de l'interface : la scène d'abord, un accueil, une visite guidée (2026-12-19).** Constat : page austère, tout affiché d'un coup, aucun didacticiel. Inspiration d'esprit (pas de mise en page ni de code) : tinkertownhq, dune.layout.tools (galerie en vitrine, amorce sur la scène vide), Rust Base Builder (ligne d'état de pose, barre 1–9, brouillon local). **Le moteur n'est pas modifié** : il émet seulement des événements `bp:*` (`bpEmit` : `pret`, `modif`, `arme`, `fantome`, `refus`, `pose`, `selection`, `camera`, `etage`, `stabilite`, `synthese`, `charge`, `vide`, `etat`, `orbite`) et `window.__bp` s'enrichit (`vignette`, `cout`, `budgetCandidat` = même calcul que `socketCandidateStable`, `planInfo`, `restaurerIdentite`…). Toute l'interface est dans **`planner_ui.js`** (script classique `defer`, chargé AVANT le module) et **`planner_ui.css`** (après le `<style>` de la page, variables du thème : Sable / Givre / Cendre suivent seuls). **Mise en page** : scène plein cadre ; palette en panneau de verre repliable (`P`, mémorisé), filtres faction/catégorie dans un tiroir ; barre d'outils flottante en groupes (Plan/3D, Stabilité, Synthèse, menus **Outils** et **Affichage** — zoom, grille, vue solide) ; barre du plan en haut à droite (pastille **Fief** qui ouvre l'ancien encart « Plan actif », nom + état, **Sauvegarder**, menu **⋯** : nouveau, Mes plans, Partager, Exporter, Importer, Accueil, Visite) ; rail d'étages vertical à droite (le plus haut en haut, compte de pièces sous le libellé) ; panneau de sélection à droite seulement quand une pièce est sélectionnée. Boutons morts retirés (`tool-select`, `tool-pan`, `tool-snap`, `bp-floor-add/del` : aucun code ne les écoutait). **3D par défaut.** **Accueil** (à chaque ouverture depuis le 2026-12-19, sauf lien vers un plan `?plan=` ; avant : 1re visite ou pas de brouillon seulement) : nouvelle base, reprendre le brouillon (grande carte en premier quand un brouillon existe), visite, Mes plans, importer ; **5 bases d'exemple** (`planner_exemples/` : `index.json` + plans + vignettes .jpg prises dans la scène) dont le survol charge la base en fond, en rotation lente ; **galerie de la guilde** (plans montrés par leurs auteurs). Rouvrable par ⋯ › Accueil, avec « ← Revenir à mon plan » / `Échap`. **Amorce** sur la scène vide (« Prendre une fondation » arme la première VRAIE fondation : la catégorie Fondations range aussi colonnes et piliers en tête). **Ligne d'état** sous la scène pendant la pose : s'accroche / pose libre / raison du refus, coût, solidité x/9 (jauge), nombre d'accroches `Tab`. **Récents** : les 9 dernières pièces posées, touches `1`–`9`. **Aperçu 3D au survol** d'une tuile de la palette (ajouté le même jour, cache `lot57apercu`) : une carte à droite de la palette montre la pièce qui tourne (`__bp.apercu(canvas, id)` / `apercuStop()` : un seul `WebGLRenderer` posé sur le canvas de la carte, même éclairage que les vignettes, rotation coupée si `prefers-reduced-motion`), avec faction, catégorie, coût et taille (machines, véhicules, utilitaires). Pas de carte sur écran tactile. **Épingles** : clic droit sur une tuile de la palette (ou sur une case de la barre) l'épingle en tête de la barre du bas (punaise dorée, séparateur), où elle n'est plus chassée par les dernières posées ; les touches `1`–`9` suivent l'ordre affiché (épingles puis récentes), 9 épingles au plus, clé `bp_epingles`. **Animation de pose** (la pièce descend + anneau doré ; coupée si `prefers-reduced-motion`). **Brouillon automatique** (`localStorage` `bp_brouillon`, 1,2 s après la dernière modif, jamais pour un plan vide / en lecture seule / la démo) repris d'un clic depuis l'accueil ; repartir de zéro ou ouvrir un autre plan le range en `bp_brouillon_precedent` (« Reprendre le brouillon précédent ») au lieu de l'effacer ; un plan ouvert (Mes plans, fichier, lien) devient le brouillon. Un `?plan=` / `#p=` dans l'URL passe devant tout. Autres clés : `bp_accueil_vu`, `bp_visite_faite`, `bp_recents`, `bp_palette_repliee`. **Visite guidée** en 6 étapes à faire pour de vrai (armer une fondation, la poser, accrocher un mur, tourner la vue, changer d'étage, ouvrir Stabilité ou Synthèse), chaque étape attend l'événement du moteur, « Montre-moi » filtre la palette et fait clignoter la pièce. **Galerie de la guilde** : case « Montrer dans la galerie de la guilde » dans la modale Partager (propriétaire seulement) ; `base_planner_api.php` gagne `gallery` (crée le lien public s'il manque) et `list_gallery` (24 plus récents, `in_gallery` ET lien public) ; « Ne plus partager » retire aussi de la galerie. Édition publique : l'accueil la repère (pas de `#btn-my-plans`) et n'y montre ni Mes plans ni galerie. Cache `lot56refonte` puis `lot57apercu` (imports, script, `planner_pieces.json`, `planner_costs.json`, et `planner_ui.*`). **Pièges** : `base_planner.js` / `.html` sont en **CRLF** (un remplacement en `\n` ne trouve rien) ; `requestAnimationFrame` de l'accueil ne tourne pas dans un onglet caché ; pour une capture de la scène, `scene.updateMatrixWorld(true)` + `renderOnce()` avant `drawImage`.

> **Moins « plastique » : ombre des creux, arêtes usées, grain des matières (2026-12-19).** Demande : le même rendu plus vrai que la cabine d'essayage. Essai d'abord sur 8 pièces, puis tout le catalogue. **Ce que la cabine utilisait ne marche pas tel quel** : les bâtiments n'ont presque jamais de relief propre (« Mesh Normal » : 13 modèles sur 769 ; la seule carte trouvée sur l'échantillon, `T_MaterialPreview_N`, est une carte vide de l'éditeur, désormais filtrée), et le relief des **bords usés** (« Surface Edge - Normal ») que la cabine pose sur toute une couche transforme un mur en béton concassé : le jeu ne le met que sur les arêtes. Nouvelle option **`--sans-bords`** de `build_colored_models.js` : grain de surface seul (« Layer Normal », 84 textures, 1,2 Mo, discret à cette distance). **Le vrai gain vient du masque propre de chaque modèle** (« Mesh Mask (Non VT) », `T_…_M`, déplié sur les UV de la pièce, 551 masques pour 769 modèles, véhicules et machines compris). Canaux lus en les posant sur les pièces : R = salissure nuageuse (non gardée), **V = arêtes saillantes**, **B = faces tournées vers le haut** (dépôt de sable), **A = occlusion** — mais à une échelle qui change d'un masque à l'autre (presque vide sur des murs CHOAM, quelques points clairs sur fond noir ailleurs). Nouvelle option **`--masques`** : la primitive garde ses UV de pièce (`TEXCOORD_1`, en entiers 16 bits normalisés quand elles tiennent dans [0, 1], flottants sinon) et le nom de son masque (`extras.masque`) ; **`DuneExtract --masques`** (nouveau mode, même chemin que `--reliefs`) écrit un JPEG 256 px R = arêtes, V = dessus, B = occlusion, l'occlusion **ramenée à une moyenne de 0,72**, et laissée pleine quand le canal est inutilisé (99e centile < 24) ou quand, même ramenée, la moitié de la pièce resterait sous 0,35 (69 masques). `planner_mesh.js` lit le masque sur `uv1` (via `aoMap`, `onBeforeCompile`) : arêtes éclaircies, voile de sable, ombre sur la lumière ambiante (et 40 % sur la directe). Forces partagées et modifiables sans recompiler : `MASQUE_FORCES` = (creux 0,55, arêtes 0,35, sable 0,1) — à 1, l'occlusion fait des taches de salissure sur les murs CHOAM / Porteurs d'eau ; au-delà de 0,1 le sable vire tout au beige. `MASQUE_VUE` (exporté) : 0 = effet, 1–3 = un canal seul, −1 = masque ignoré (débogage). **Piège** : un masque pas encore chargé se lit noir = ombre totale ; `loadModel` attend donc les masques de son modèle avant de le rendre (vignettes de la palette noires sinon), et un masque introuvable est ignoré. Les modèles et `couches.json` sont demandés avec **`?v=masques1`** (option `modelesVersion` de `createMeshFactory`, réglée par le constructeur seul) : à changer après chaque envoi de `models/`. Étape `couleurs` d'`update_datamine.js` : `--extraire --reliefs --sans-bords --masques`. Poids : `models_planner/` **229 → 278 Mo** (UV de pièce ≈ +30 Mo, masques 16 Mo) ; **à renvoyer en entier** dans `/srv/dune-map/models/` (dossiers `masques/`, `couches_n/`, `reliefs/` compris). Sans les nouveaux modèles, rien ne change (pas de `extras.masque` = pas d'effet). Cabine et Fosse Polaire inchangées (vérifié : arme à relief compilée et rendue). Cache `lot59masques` (constructeur, cabine `optimiseur-cabine.js?v=10`, Fosse Polaire).

> **Fantôme invisible, échelles, historique : diagnostic de la pose (2026-12-19).** Signalement : « la pièce est choisie, la croix est là, aucun fantôme, impossible de poser ». **Trois causes, toutes corrigées.** (1) **La vue solide** (active par défaut) affiche tous les étages opaques quel que soit l'onglet : en posant au RDC d'une tour, la visée touchait le haut de la tour et le fantôme naissait *dans* la tour, caché (reproduit sur la base d'exemple Bastion : « ✓ S'accroche » affiché, rien de visible). Désormais, **tant qu'une pièce est armée**, les étages au-dessus de l'onglet courant passent en quasi-transparence (`appliquerCoupe`, opacité 0,12, sans écriture de profondeur) et la visée les traverse (`meshesTouchables` : pièces visibles et non estompées — **Three.js ne regarde pas `visible` quand il lance un rayon**, la visée touchait aussi les étages masqués de la vue normale). Hors pose, la vue solide reste entière. Le fantôme a en plus une **silhouette vue à travers les murs** (option `rayonX` de `buildObject` : sans test de profondeur, opacité 0,18). (2) **Viser le vide** (juste à côté d'un bord — là où vont les murs de périmètre — ou n'importe où à un étage) projetait le curseur sur le plan du **sol** (y = 0) : en vue 3D, plusieurs mètres plus loin, hors de portée d'accroche. `socketCursorCm` projette maintenant sur le **plan de pose** de la pièce armée (`expectedCzFor` : dessus des fondations pour un mur du RDC, plancher de l'étage sinon ; fondations de l'étage sans pièce armée, pour l'outil cercle). (3) **Gestes orphelins** : un glisser-déposer interrompu sans `dragend`, une sélection rectangle ou un déplacement dont le relâché s'est perdu laissaient la souris « prise » jusqu'au rechargement — remis à zéro au premier mouvement sans bouton enfoncé. Et `dragleave` (survol d'un bandeau posé sur le canvas pendant un glisser) oubliait la pièce glissée : plus de fantôme ni de pose au retour. **Échelles imposables** (toutes factions) : leur accroche au bâtiment (`LadderToBuildingSocket`, sommet de l'échelle, lx = ly = 0) était classée « passive » par la règle des sockets verticaux purs — elle en est exemptée ; elles prennent la hauteur des fondations (elles reposent sur le niveau de l'étage) ; et échelle sur échelle ne fait plus de demi-tour (les deux sockets regardent du même côté), elles s'empilent. **Historique** : supprimer ou tourner (R) une sélection faisait une entrée par pièce — un Ctrl+Z n'en rendait qu'une, et au-delà de 50 (taille de l'historique) la suppression n'était plus annulable en entier. `enLot(fn)` regroupe ; le bouton Supprimer du panneau ôte toute la sélection, comme la touche Suppr. Le fantôme ne libère plus la géométrie du modèle à chaque mouvement de souris (partagée avec toutes les pièces posées du même type : renvoi à la carte graphique à chaque fois). Message d'état sans accroche : « Rien où l'accrocher ici · vise une pièce de l'étage RDC ou change d'étage » (l'onglet resté sur un étage vide est l'autre cause fréquente). **Vérifié** (serveur local) : balayage des 645 pièces de structure sur une scène de test (toutes s'accrochent, hors cas qui demandent une pièce absente de la scène), 55 machines/véhicules sur 61 posés puis annulés (les 6 refusés sont plus grands que la dalle de test), glisser-déposer, outil cercle, copier-coller d'étage, stabilité, synthèse, export → import identique, visite guidée, console sans erreur. Diagnostic gardé dans la console : `__bp.diagSnap(id, {x, y, z, floor})` et `__bp.diagCurseur(clientX, clientY)`. Cache `lot61accueil` depuis l'accueil systématique (constructeur, cabine `optimiseur-cabine.js?v=12`, Fosse Polaire) ; `lot62penta` depuis les pentashields.

> **L'accroche sous la croix, Page↑/Page↓ (2026-12-19).** Retour : il fallait changer d'onglet pour les parois des étages, le fantôme s'accrochait un peu partout et la croix tombait loin de l'arête selon l'angle. Cause : l'accroche partait de l'onglet et mesurait la distance AU SOL depuis le point touché (viser le haut d'un mur = viser son pied). Maintenant (`socketComputeSnap`) chaque étage, de l'onglet + 1 jusqu'en bas, est essayé le long du RAYON de la souris (échantillonné dans la tranche de l'étage, élargie de 3/4 d'étage), et la pose retenue est celle qui passe le plus près du rayon en 3D — sur toute sa hauteur pour une pièce debout (`estDebout`) —, la première rencontrée à égalité, ce qui est caché derrière la pièce touchée écarté, et une petite préférence pour la pose proche du point touché. Tab fait défiler les poses les plus proches du rayon. Au-dessus de l'onglet + 1 (coupe) : **Page↑ / Page↓** changent d'étage quand rien n'est sélectionné. Vérifié : 53 visées sur 55 justes sous 5 angles (les 2 autres visent une pièce cachée), aucune des 737 pièces de structure ne perd son accroche, ~1 ms par mouvement de souris sur les bases d'exemple de 1 200 pièces (l'ancienne recherche, gardée pour `__bp.diagSnap`, coûtait ~70 ms dans le vide). Diagnostic : `__bp.diagSnapEcran(id, clientX, clientY)`. Cache `base_planner.js?v=lot64visee`.

> **Tirer un pentashield d'un coin à l'autre (2026-12-19).** Comme en jeu : pentashield en main, on appuie sur le fantôme accroché (un coin), on glisse jusqu'au coin opposé et on relâche. Le champ reste dans le plan de la case de départ — le mur pour le vertical (largeur le long du mur, hauteur en étages, rayon de la souris coupé par ce plan), le plancher pour l'horizontal — et s'arrête à la taille maximale du jeu (`PENTA_MAX` : 14 × 14 vertical, 14 × 10 horizontal). Pendant le glissé, l'aperçu du champ fusionné et « l cases × h étages — n à poser » ; les cases hors du fief, hors des étages permis ou déjà occupées sont sautées. Relâcher pose tout en une seule entrée d'historique (un Ctrl+Z retire le champ), Échap annule, un simple clic pose une case comme avant, Ctrl+glisser garde l'orbite de la caméra. Code : `debutTracePenta` / `casesTracePenta` / `finTracePenta` (`socketPlaceAt` accepte une pose imposée, mêmes contrôles). Cache `base_planner.js?v=lot65trace`, `planner_pentashield.js?v=lot65trace`.

> **Bouton Accueil dans la barre d'outils (2026-12-19).** Une maison (⌂, `#tool-accueil`) en tête de la barre flottante rouvre l'accueil du constructeur, comme « Accueil du constructeur » du menu ⋯ qu'on ne trouvait pas : le plan en cours est écrit en brouillon avant, la carte « Reprendre mon brouillon » le rouvre. Cache `planner_ui.js?v=lot66accueil`.

> **Blueprints : gabarits de fondations en fond (2026-12-19).** Bouton **Blueprints** de la barre d'outils (mis en avant, à côté de Synthèse — il était d'abord caché dans le menu Outils) et carte **Partir d'un blueprint** de l'accueil. Un blueprint n'est pas une image à caler : c'est une liste de fondations carrées et triangulaires (`Foundation` / `Foundation_Wedge`), position et rotation en cm, donc toujours à la bonne échelle. Galerie (`planner_blueprints.js`) : hexagones ×1 à ×4, tours rondes (dodécagones réguliers) 1 à 6, bandes de triangles — construites en coordonnées EXACTES (un sommet de pavage carrés-triangles = combinaison entière de 4 directions à 30°), si bien que les triangles retombent où le jeu les accroche : vérifié, chaque fondation posée d'une tour ronde 2, et d'une tour ronde 3 tournée de 30°, est une accroche proposée par le moteur de sockets à partir de ses voisines. Le blueprint suit la souris case par case (un carré droit tombe sur une case de la grille), tourne par pas de 30°, s'épingle d'un clic et reste en fond (cyan, opacité réglable) pendant qu'on construit dessus ; il ne compte ni dans les matériaux, ni dans la stabilité, ni dans les collisions, et il est enregistré avec le plan (champ `gabarit`). **Poser les fondations** le transforme en vraies pièces de la faction dominante, un seul Ctrl+Z (cases hors fief ou déjà occupées sautées). **Enregistrer la sélection** : les fondations sélectionnées deviennent un blueprint personnel (navigateur, clé `bp_gabarits_perso`). Cache `base_planner.js?v=lot67gabarits`, `planner_blueprints.js?v=lot67gabarits`.

> **Blueprints : les 34 planches de la guilde (2026-12-19).** La galerie s'ouvre sur trois groupes **Planches — Formes libres / Forts et tours / Rosaces** (A01 à A09, B01 à B25, nommés « B12 · Tour et escalier »…), **lus sur les images** (`Blueprints_Havres_Gris_34_PNG.zip`, PNG agrandis ×4) par `tools/lire_blueprints.mjs` : fond sombre ou clair détecté, angle et taille d'un côté cherchés, puis les traits suivis de sommet en sommet en **coordonnées exactes** (chaque sommet recalé sur l'image), faces = carrés et triangles, **complétion** des tuiles aux traits flous en bordure, **cases blanches** des planches repérées (dessinées plus claires dans le calque). Contrôles : aucune tuile superposée (34/34), part du dessin hors des tuiles lues, superposition des tuiles sur chaque image **regardée une par une**, et pose réelle de B12 (107 fondations, toutes des accroches que le moteur propose, même sens que l'image — pas de miroir). `tools/assembler_blueprints.cjs` garde la meilleure de deux lectures par image et écrit `planner_blueprints_galerie.js` (généré, 79 Ko). **Limites, dites franchement** : là où le **dessin lui-même** ne se referme pas, la lecture s'arrête — **B11** (le carré central 2×2 manque), **B15** (une colonne du bord droit), **A02** (un triangle au bord) ; l'équerre **A06** (5 tuiles, trop peu de carrefours) est relevée à la main ; sur les planches d'origine basse définition la lecture échouait (il faut les PNG agrandis). Les images ne sont pas dans le dépôt. Cache `base_planner.js?v=lot68planches`, `planner_blueprints.js?v=lot68planches`, `planner_blueprints_galerie.js?v=lot68planches`.

> **Message « Commence par une fondation » : une seule fois (2026-12-19).** Il s'affichait sur chaque base vide tant qu'aucune pièce n'était posée. Il n'apparaît plus qu'à la **toute première** base vide (clé `bp_amorce_vue`), jamais après la visite guidée, et se ferme d'une croix ; il propose aussi **Partir d'un blueprint**. Rien n'oblige à commencer par une fondation. Au passage, l'accueil se marque ouvert avant de désarmer la pièce (l'événement relisait l'amorce trop tôt). Cache `base_planner.js?v=lot69vedette`, `planner_ui.js?v=lot69vedette`, `planner_ui.css?v=lot69vedette`.

> **Blueprints : aperçu au survol (2026-12-19).** La liste déroulante du panneau est remplacée par une liste à **vignettes** (chaque forme dessinée à plat, carrés plus soutenus que les triangles, cases blanches des planches en clair), regroupée par groupe ; **au survol** (ou au clavier), un grand aperçu s'ouvre à droite du panneau avec le nom et le nombre de fondations carrées / triangulaires. Même sens que la vue 3D par défaut et que les planches d'origine. Clic = choisir, comme avant. Cache `base_planner.js?v=lot70apercu`. **Centrer sur le fief** (bouton du panneau) : le milieu de la forme tombe au milieu des blocs du fief, à une case près pour que les carrés droits restent sur la grille, et le blueprint y est épinglé (cache `lot71centrer`).

> **Vocabulaire du fief (2026-12-19).** L'interface parle comme le jeu : **extensions de fief** (et non « blocs ») et **extensions verticales** (et non « pieux ») — pastille Fief, panneau, infobulles de la forme du fief (« Fief principal », « Extension de fief (x,y) », « Cliquer pour ajouter cette extension de fief »), aide. Le code garde ses noms internes (`claim.blocks`, `vertical_extensions`). Cache `base_planner.js?v=lot72fief`, `planner_ui.js?v=lot72fief`.

> **Échap et icônes des pentashields (2026-12-19).** **Échap** ferme maintenant le panneau Blueprints (comme la croix ; un blueprint épinglé reste affiché), et **« Poser les fondations »** referme le panneau une fois la pose faite : le bouton Blueprints ne reste plus allumé. Les **pentashields vertical et horizontal** (sans modèle 3D, le champ est un calque) avaient pour vignette un petit carré dans la palette et la barre des raccourcis : ils ont maintenant une icône dessinée, un panneau bleuté debout ou à plat avec ses bras aux coins. Cache `base_planner.js?v=lot73echap`.

> **Style des fondations d'un blueprint (2026-12-19).** Le panneau Blueprints a un sélecteur **Style** (Shelter, CHOAM, CHOAM niveau 2, Atréides, Harkonnen, Sardaukar, Contrebandiers, Marchands d'eau, Mini-sets), mémorisé dans le navigateur, appliqué aux carrés **et** aux triangles. CHOAM et Marchands d'eau n'ont pas de fondation triangulaire : leurs triangles sont posés en Shelter (indiqué dans la liste). **Automatique** garde l'ancienne règle (fondation en main, sinon filtre de faction de la palette, sinon faction la plus présente sur le plan), corrigée : la forme qui manque suit maintenant la faction de la fondation tenue en main au lieu de retomber sur une autre faction. Cache `base_planner.js?v=lot74style`.

> **Nouvelles bases d'exemple, tirées des planches de la guilde (2026-12-19).** Les 5 bases de l'accueil (Rotonde, Bastion, Citerne, Griffe, Repaire : des boîtes sur un seul bloc) sont remplacées par 5 forteresses sur **fief étendu**, bâties sur le tuilage exact des blueprints : **Couronne** (Atréides, B02 + rosace B25 en donjon, fief + 3 extensions), **Croix** (Harkonnen, B07, onze tours, fief + 5 extensions), **Ovale** (Sardaukar, B13 + donjon B25 couronné de flèches), **Arbre** (Contrebandiers, B08, tours qui grandissent vers le fond), **Cité** (CHOAM niveau 2, quatre blueprints réunis : B22 + B25 + B17 + 2 × B24, fief + 5 extensions). 1 856 à 3 056 pièces chacune, 0 échec d'accroche, stabilité 100 % verte. Principe : rempart d'une tuile d'épaisseur avec chemin de ronde, une tour par dodécagone repéré dans la planche (motif « Tour ronde 1 »), lanterne vitrée au sommet, escalier en va-et-vient dans chaque tour et piles de colonnes pour la stabilité. Générateur gardé dans le dépôt : **`tools/planner_exemples_gen.js`** (s'exécute dans la page, en local ; mode d'emploi en tête du fichier). La vue d'ensemble (« Recentrer », accueil, ouverture d'un exemple) se centre désormais sur le **fief entier** et recule selon sa taille (`echelleVue()`), au lieu de viser le seul bloc principal. L'édition publique reprend le dossier `planner_exemples/` à sa prochaine génération (`node tools/build_planner_standalone.js`). Cache `base_planner.js` / `planner_ui.js` `?v=lot75exemples`, exemples `?v=lot75exemples`.

> **Vue en verre fluide sur les grosses bases (2026-12-19).** Signalement : la vue en verre ramait sur la Croix (3 056 pièces), pas la vue pleine. Cause mesurée : en vue verre, les ~7 000 morceaux des étages du dessous deviennent translucides ; three.js dessine un objet translucide double face en **deux passes** (dos puis face), et ils projetaient encore leurs ombres. Correctif : matériaux translucides en une seule passe (`forceSinglePass`, `planner_mesh.js`) et plus d'ombre portée pour une pièce estompée (elle la retrouve opaque). Rendu d'une image de la Croix : **285 à 407 ms → 45 ms**, autant que la vue pleine. Cache `planner_mesh.js?v=lot76verre`, `base_planner.js?v=lot76verre`.

> **Métal rendu en métal, char d'assaut (2026-12-19).** Signalement : « y'a pas de texture pour le tank ? ». Le char est bien texturé (12 couches de la bibliothèque du jeu) et sa peinture est la bonne : le jeu n'a qu'**une** livrée pour lui (`ML_C4MGC_Skin_01`, vérifié par `DuneExtract --find C4MGC`), crème `C1C0B5` avec un cuir gris clair `AAAAAA` sur les chenilles et l'aluminium (« Layer Override - ColorTint »). Ce qui l'aplatissait : ses parties de **métal nu** (aluminium, or) rendues comme une peinture mate claire. Désormais, toute couche dont la texture est un métal non peint (`_Metal_` sans `Painted`) est rendue métallique (metalness 0,8, rugosité ≤ 0,45), avec l'éclairage d'environnement du constructeur : reflets et gris plus sombres sur les véhicules, les machines et les garnitures des bâtiments. Option `metal` de `createMeshFactory`, activée par le seul constructeur (la cabine d'essayage garde ses couleurs calées sur les icônes). Pas inventé : ni livrée sombre, ni salissure (le jeu en a, mais procédurale). Cache `planner_mesh.js?v=lot77metal`, `base_planner.js?v=lot77metal`.

> **Machines blanches repeintes (2026-12-19).** Signalement : « certaines pièces n'ont pas de texture, juste les masques ». Les textures étaient là ; c'est la **peinture** qui manquait. Les citernes, générateurs, fabricateurs, raffineries, pièges à vent… héritent de `ML_Env_Prop_Choam_Machinery_0Parent`, où leurs couches « Painted_01_Tintable » ont une teinte simple **blanche** : la vraie couleur est dans « Layer Override - ColorTint » (crème `FFEBC4`, brun rouille `A66A3F`). `build_colored_models.js` n'appliquait cette surcharge qu'aux véhicules et aux posables de la 1.6 : il l'applique maintenant à **toutes les machines et tous les utilitaires** du constructeur (`is_utility` / `is_machine`), sans option. Les structures gardent leur règle. 37 modèles repeints sur 48 (les 11 autres, posables de la 1.6, l'étaient déjà). Version des modèles `peintures2` (`modelesVersion`, ajoutée en `?v=` aux .glb), `base_planner.js?v=lot63peintures`. **À envoyer** : les 48 `.glb` de machines et d'utilitaires de `models_planner/` (ou tout le dossier) dans `/srv/dune-map/models/`.

> **Pentashields (2026-12-19).** Les deux champs de force du jeu, **vertical** et **horizontal**, dans l'onglet **Utilitaires** (comme en jeu). **Pose** : en jeu on tire le champ d'un coin à l'autre ; ici on pose **case par case** (une case = un mur ou un plancher, mêmes accroches : bord de fondation, dessus de mur, côté d'un autre champ, empilement en recliquant) et le constructeur **fusionne les cases voisines d'un même plan en un seul champ**, découpé à la **taille maximale du jeu**. Ce que disent les fichiers du jeu : `DT_PentashieldSurfaceData` (coins sur les sockets `Wall_Quarter` / `Floor_Quarter`), `CDT_PlaceableData` (`m_bMustBeAttachedToSocket`, `m_PowerConsumption` 3, coins 0), **`DefaultGame.ini`** : `m_PentashieldSurfaceMaxWidth` **7424 cm** et `m_PentashieldSurfaceMaxHeight` **5568 cm**, soit 14 cases de large et 14 étages de haut (champ horizontal : 14 × 10 cases, la 2e dimension du jeu s'appelant « hauteur »). Le jeu enregistre la taille d'un champ en **nombre entier de cases** (`building_blueprint_pentashields` : `scale_x, scale_y, scale_z` en entiers). **Énergie** : la consommation dépend de la taille, mais le calcul est dans le **code** du jeu, pas dans ses fichiers : la synthèse l'**estime à 3 par case** et le dit (info-bulle) ; un champ fusionné compte pour **un** pentashield (un coût : 2 lingots d'acier, 20 pâte de cobalt, 6 servoks calibrés), listé avec ses dimensions (« Pentashield vertical 3 × 2 »). Rien ne s'accroche à un champ (sauf un autre champ), il n'entre pas dans la stabilité (ne porte rien, n'est pas porté). **Aspect** (`planner_pentashield.js`, nouveau module) : un shader reprend le matériau des bases de joueurs (`MI_VFX_Pentashield_PlayersBase` : non éclairé, translucide, deux faces, presque transparent de face et dense de biais, deux bruits en cellules qui montent, bords renforcés), en **bleu** (`m_PentashieldAccessAllowedColor`, la couleur d'un champ auquel on a accès), avec des **vagues de lumière** qui montent ; les bruits sont une texture de bruit de Worley calculée une fois au chargement (128 px qui se répètent, deux bruits dans r et g, rien à télécharger) — le premier essai les recalculait dans le shader pour chaque point à chaque image, 2,5 fois plus lourd, ce qui ramait sur les grands champs superposés (`base_planner.js?v=lot63peintures` / `planner_pentashield.js?v=lot63peintures`). Aux 4 coins, les **bras du jeu** (`SM_Env_Prop_Neut_PentashieldWall`, en miroir comme dans `BP_CHOAM_PentashieldSurfaceVertical`). La case posée est invisible (visée, sélection — elle s'allume —, historique) ; le champ est un calque refait dès qu'une case bouge (signature comparée à chaque image : pose, suppression, déplacement, annulation, chargement). **Outils** : `DuneExtract --brut <chemin>[,…] --models <dossier>` copie tel quel un fichier monté qui n'est pas un asset (les `.ini` : c'est là que sont les réglages C++ du jeu) ; `build_colored_models.js` ne perd plus la liste des reliefs de matière (`normales` de `couches.json`) sur un `--seul` / `--liste`. **Au passage** : les boutons **Annuler / Rétablir** de la barre n'avaient jamais été reliés (seuls Ctrl+Z / Ctrl+Y marchaient). **À envoyer** en plus des fichiers du site : `models_planner/SM_Env_Prop_Neut_PentashieldWall.glb` et son masque `models_planner/masques/T_Env_Prop_Neut_PentashieldWall_M.jpg` dans `/srv/dune-map/models/` (sans eux, pas de bras aux coins, le champ s'affiche quand même). Cache `lot62penta` (constructeur, cabine `optimiseur-cabine.js?v=13`, Fosse Polaire).

> **Le tank, pas encore sorti, avec ses couleurs (2026-10-24).** Nom interne « 4MGC » (`GroundCar/ChoamFaction/4Man`), non chiffré. Pas de modèle simplifié comme les autres véhicules : 19 pièces **squelettiques** modélisées en place (assemblées à la même origine = le tank : 12,5 × 6,9 × 4,65 m, 3 × 2 cases). `DuneExtract` exporte désormais les SkeletalMesh (pose de repos) et les textures en PNG (`--textures <chemins> --models <dossier>`, BC7 via Detex). **`node tools/build_tank_model.js`** assemble la configuration canon + booster en `SM_Composite_CH_4MGC_Tank.glb` (base des modèles, ~5,6 Mo) et le **colore** : le jeu n'a pas de texture « couleur » d'une pièce, son matériau superpose 12 couches de la bibliothèque (métal peint, aluminium, or CHOAM, cuir, caoutchouc…) et chaque morceau choisit sa couche par `TEXCOORD_1`, qui pointe dans une case de `T_LayerPreset_12_V2_ID_IndexMap_D` (5 × 2 + 2 cases). Chaque sommet prend la couleur moyenne de la texture de sa couche × la teinte de la couche (`Layer ColorTint`, matériau puis parents). Approximation : pas d'usure, de saleté ni de motif ; la peinture principale (couche 0, personnalisable en jeu) garde sa couleur de base, d'où la livrée blanche à filets dorés. Pièce « Char d'assaut (à venir) » sortie d'`EXCLUDED_PIECE_IDS` ; `mesh_colors: true` → `planner_mesh.js` garde les couleurs (sauf fantôme et vue stabilité). Les véhicules sont désormais **posés au sol** par leur point le plus bas (`mesh_center_m.y`) : le tank descendait de 1,8 m sous le plancher, les ornis flottaient. Cache `lot48tank`. Le mode texturé reste abandonné pour les pièces de construction (même système de couches, mais 700 pièces) — le principe pourrait s'y appliquer.

> **Toutes les pièces en couleurs, et 3 fois plus légères (2026-10-24).** La méthode du tank appliquée aux 757 modèles du catalogue : **`node tools/build_colored_models.js`** fait extraire par `DuneExtract --materiaux <liste> --models <dossier>` les matériaux des pièces (parents compris) et les textures de leurs couches (mip 256 px), puis colore chaque sommet par sa couche (`TEXCOORD_1` → case de `OpaqueLayerIndexMap`) × `Layer ColorTint`. Résultat : 98 % des sommets colorés par couches, 1 % en couleur unie, 2 % en repli argile (4 matériaux introuvables dans les paks : un escalier d'angle Atréides et les 3 cadres de porte à autocollants du Mécano). Sortie **allégée** (POSITION, NORMAL, COLOR_0 en octets, indices) : **545 Mo → 169 Mo**. La base locale reste intacte (on recalcule depuis elle) ; le résultat va dans **`models_planner/`**, à côté d'elle (gitignoré), et c'est **ce dossier** qu'on envoie dans `/srv/dune-map/models/` (mêmes noms). Le planner reconnaît un modèle coloré à son `generator` glTF (`DuneMap …`), pas à la présence de `COLOR_0` (les modèles bruts en ont un, sans rapport avec la couleur) ; un modèle brut reste en argile, donc un déploiement partiel ne casse rien. Matériaux partagés par opacité : l'estompage des étages et la vue stabilité (argile teintée) continuent de marcher. Étape **`couleurs`** ajoutée à `update_datamine.js` après `meshes` (`--extraire` : relit les teintes après un patch). Tourne en priorité basse, donc pendant qu'on joue. Cache `lot49couleurs`.

> **Éclairage « plein soleil » (2026-10-24).** Les couleurs étaient justes (le vert des Atréides est leur bronze patiné, le beige leur béton) mais l'éclairage, réglé pour l'argile, les rendait marron-gris. Désormais : courbe de tons ACES (exposition 1,1), lumière d'environnement précalculée (`RoomEnvironment`, intensité 0,5) à la place de l'ambiance uniforme, soleil 2,6, ciel chaud / rebond du sable, et **ombres portées par les pièces** (pas par le fantôme), avec biais contre les rayures. Sol du claim assombri pour garder le même contraste. Les **vignettes de la palette** sont en couleurs (même courbe, exposition 1,6). Cache `lot50eclairage`. Étape suivante possible : les vraies textures de couches (84 textures partagées) au lieu d'une couleur moyenne par morceau.

> **Les vraies textures des couches (2026-10-24).** Les pièces affichent désormais les textures du jeu (béton hexagonal, grain de pierre, métaux, bronze) au lieu d'une couleur moyenne. Les coordonnées répétées des couches sont dans le 3e jeu d'UV du jeu (`TEXCOORD_2` ; `TEXCOORD_0` n'est que le dépliage unique de la pièce), à multiplier par `Layer Tiling` de la couche. `build_colored_models.js` écrit donc, par sommet, ces coordonnées (`TEXCOORD_0` de sortie) et le n° de couche (alpha de `COLOR_0`, local à la primitive), et, par primitive, la table de ses couches `{ t: texture, c: teinte }` dans `extras`. Les textures sont **partagées par toutes les pièces** : `DuneExtract --materiaux` les écrit aussi en JPEG 256 px, copiées dans `models_planner/couches/` avec `couches.json` (69 textures, **0,6 Mo** en tout). `planner_mesh.js` les charge une fois dans une texture-tableau (`DataArrayTexture`) et un `MeshStandardMaterial` modifié (`onBeforeCompile`) les applique (teinte en uniforms, sRGB décodé dans le shader), un matériau par primitive partagé par toutes les copies de la pièce. Sans `couches.json`, retour à la couleur moyenne ; vue stabilité, estompage des étages et vignettes suivent. Modèles : **169 → 206 Mo**. Pas encore : relief (`Layer Normal`), usure, saleté. L'édition autonome prend désormais `models_planner/` par défaut. Cache `lot51textures`.

> **Les véhicules recomposés et peints (2026-10-24).** Le jeu n'a pour la plupart des véhicules qu'un `SM_ProxyMesh` gris (matériau « blockout ») : rien à peindre. **`node tools/build_vehicle_models.js`** recompose chaque véhicule depuis ses vraies pièces, modélisées en place comme celles du tank, en gardant les UV et le nom des matériaux ; l'étape `couleurs` les colore et les texture ensuite comme n'importe quelle pièce. Livrée **Atréides** quand elle existe (moto, buggy, ornis léger et moyen), CHOAM sinon (transport, chenillette, tank). Les pièces sont prises en **LOD 2** (`DuneExtract --lod N`, nouveau) : 1 million de sommets en LOD 0, ~530 000 ici, **20 Mo** pour les sept. La peinture d'un véhicule est personnalisable : sa texture est blanche et sa couleur par défaut, celle du pack de teintes de la faction (`DA_DyePack_Atre_01` : vert 313F29, gris, olive, beige), est dans `Layer Override - ColorTint` des matériaux. `build_colored_models.js` l'applique aux seuls matériaux de véhicules (`MI_DuneMaster_Vehicle`), en la divisant par la luminance moyenne de la texture pour garder son grain. L'orni léger est modélisé **ailes repliées** : il remplace le proxy de l'orni léger replié, le déployé garde son proxy, comme les ornis moyen et transport repliés et la TreadWheel (pas de pièces équivalentes). Étape **`vehicules`** du pipeline, avant `planner_pieces`. `build_tank_model.js` est supprimé (le tank passe par le même script, désormais texturé). Correctif : `--seul` complète `couches.json` au lieu de le remplacer. Cache `lot52vehicules`.

> **Châssis remis à leur place, maquettes peintes (2026-10-24).** Les pièces ne sont pas toutes « en place » : le **châssis** est dans son propre repère et le reste est accroché à son os `body` (châssis du buggy posé sur le toit, patins de l'orni léger au-dessus de la caisse, caisse de l'orni moyen sous ses trains). `build_vehicle_models.js` lit la position de cet os dans les matrices de liaison du squelette du châssis (`inverseBindMatrices`) et relève toutes les autres pièces de sa hauteur, en valeur absolue : 0,75 m (moto), 1,5 (buggy), 2 (chenillette, tank), 2,3 (orni léger), 3,67 (orni moyen), 5 (transport). Le signe de l'os dépend du repère du châssis (retourné sur certains véhicules), alors que les pièces tombent juste relevées de |hauteur| dans les deux cas : vérifié contre les maquettes du jeu, dont les hauteurs sont retrouvées (buggy 3,15 m contre 3,19, moto 1,44 contre 1,5). Les épaves, aux mêmes positions que les pièces saines, montrent que chaque pièce est juste dans son repère. Les **maquettes restées** (orni léger déployé, ornis moyen et transport repliés) prennent la peinture principale de leur véhicule recomposé : couche 0 (celle que le joueur personnalise) la plus étendue, avec sa teinte et son grain, projetée selon l'orientation des faces, à la densité de texture du véhicule (`PROXY_LIVREE` dans `build_colored_models.js`). Une seule couleur, mais plus d'argile. Seule la TreadWheel (pas de pièces) reste grise. Cache `lot53chassis`.

> [!NOTE]
> **Véhicules : ornis ailes repliées et vraie emprise (2026-10-24).** Le jeu a un modèle **ailes repliées** pour trois ornis (`SM_ProxyMesh_Choam_Ornithopter_Transport_Folded`, `SM_ProxyMesh_Atreides_Ornithopter_Light_Folded`, `…_Medium_Folded`), rangé à côté du proxy déployé mais cité par aucune pièce du catalogue, donc jamais extrait. Ils deviennent trois pièces à part de l'onglet Véhicules, « … (ailes repliées) » (`VEHICULES_REPLIES` dans `tools/build_planner_pieces.js` : clone de la pièce d'origine, même `label_en` donc mêmes coûts en Synthèse). Les deux légers/moyens repliés sont des modèles Atréides (le jeu n'en a pas en CHOAM). **Emprise des véhicules prise sur leur modèle** : le `real_size_m` du catalogue était très en dessous (orni de transport réservé 16 × 12 m pour un modèle de 32 × 68 m : il traversait les murs quelle que soit la position des ailes). Le build mesure la boîte du `.glb` (base locale des modèles) et note son centre (`mesh_center_m`) ; `planner_mesh.js` recentre le modèle sur l'emprise (les ornis étaient décalés de 2 à 8 m). Transport : 7 × 14 cases déployé, **9 × 6 replié** (42 × 28 m). Les modèles de véhicules sont dans `meshes.extra` de `extract.config.json` (nouvelle liste lue par `DuneExtract --meshes`) : ils sont désormais extraits comme le reste. TreadWheel : modèle trouvé et branché, mais la pièce reste masquée (`PLANNER_HIDDEN`, choix antérieur). Cache `lot47ornis`.

> [!NOTE]
> **Édition publique autonome (`planner-standalone/`, 2026-10-24).** Le même constructeur en site statique, sans compte ni PHP, à héberger ailleurs : partage par lien auto-porteur (`#p=` gzip + base64url) et export/import `.json`. Le dossier est **généré** depuis le planner du site par `node tools/build_planner_standalone.js` (`--models=<dossier>` pour joindre les `.glb`) : transformations repérées de `base_planner.html` + copie des fichiers que la page charge ; seuls `README.md` et `nginx.conf` y sont versionnés. `base_planner.js` expose pour cela `window.bpSerializePlanData` / `bpApplyPlanData`. La copie faite à la main en juin (worktree `wizardly-buck`) était restée vingt lots en arrière — d'où le générateur. Mode d'emploi : `planner-standalone/README.md`.

> [!IMPORTANT]
> **Refonte v2 (2026-06) — moteur sockets + meshes réels du jeu.** Le planner n'utilise plus
> de primitives schématiques : il charge les **vrais maillages `.glb`** extraits du jeu (FModel)
> et un **accrochage par sockets** (points de connexion du jeu). Bascule via le flag `ENGINE`
> dans `base_planner.js` (`'sockets'` = nouveau moteur, `'legacy'` = ancien). Voir la section
> **« Refonte v2 »** ci-dessous. L'historique des sessions 0–8 (approche primitives) reste documenté plus bas.

Outil de planification 3D pour Dune Awakening. Permet aux membres de la guilde de poser virtuellement les pièces de construction du jeu sur une grille de claim avant de bâtir in-game.

#### Refonte v2 — Sockets + meshes réels (2026-06)

**Pourquoi.** L'approche v1 (chaque pièce = une primitive faite main) rendait les formes spéciales
(triangles, rampes longues, coins arrondis) non reconnaissables et coûtait un temps fou à caler.
Le reverse-engineering de `dune.layout.tools` a montré le bon chemin : réutiliser **les données du jeu**.

**Architecture (3 modules réutilisables) :**
- `planner_socket_engine.js` — moteur d'accrochage **sans dépendance Three** : matcher socket-à-socket
  généralisé (chaque socket actif vs chaque socket posé, compat `type`+`cost`), `gridSnap`, garde NaN,
  filtre de hauteur (`zHint`). Travaille en **cm Unreal** (X/Y horizontal, Z up).
- `planner_mesh.js` — rendu Three.js : cache `GLTFLoader`, matériau « argile » clair `DoubleSide`,
  fallback boîte dérivée des sockets, swap async glb→clay. Mesh FModel = mètres → échelle `100×SCALE`.
- `planner_pieces.json` — catalogue unifié (généré par `tools/build_planner_pieces.js`) : champs UI de
  `base_pieces_v3.json` + sockets/mesh/size de `dune_pieces_sockets.json`.

**Données du jeu (reverse de dune.layout.tools + extraction FModel) :**
- `dune_socket_profiles.json` (71 profils de sockets), `dune_group_config.json` (92 groupes),
  `dune_pieces_sockets.json` (552 pièces : sockets `{lx,ly,lz,yawDeg,cost,types}`, size, mesh).
- Meshes `.glb` : export FModel de `DuneSandbox/Content/Dune/Environment/PlayerBuilt/<Faction>/Outpost/Meshes/`
  (index **non chiffré**, UE **5.2.1**, profil natif `GAME_DuneAwakening`, `.usmap` auto). Aplatis dans
  `models/<basename>.glb` via `tools/flatten_glb.js`. **`models/` est gitignoré (~357 Mo, assets Funcom) —
  déploiement séparé via WinSCP.** Smuggler/Watershippers sous `/DLC/...` restent à exporter.

**Bridge coordonnées (intégration dans `base_planner.js`) :**
- 1 unité monde = 1 cellule = `CM_PER_CELL` (512 cm = 1 fondation) ; 1 niveau = `CM_PER_LEVEL` (384 cm) ;
  `WORLD_PER_CM = 1/512`. Échelle uniforme (pas de distorsion des meshes).
- Item v2 : `{ id, piece_id, x, y (cm), cz (cm hauteur), z (niveau d'étage), rotation }`.
  Sauvegarde **version 2** (`cz` sérialisé). Pas de migration v1 (repartir à zéro).
- Coutures : `buildMeshForPiece`/`placeMeshAt` → meshes ; `tryShowGhostForPiece`/`tryPlacePieceAt` → snap ;
  `loadCatalog` → catalogue + re-dérivation catégories (`deriveGameCategory`) + désactivation du groupement de variantes.

**Acquis v2 (vérifiés) :** accrochage fidèle (triangles, rampes, demi-pièces), centrage cases, anti-superposition,
rotation `R`/`Ctrl+molette` (autour du centre), **étages** (snap conscient de la hauteur, visibilité par span,
pièces hautes type Grande porte), vue solide, **limites du fief** (ghost rouge hors zone) + **grille dynamique**
qui suit l'extension du claim (5 extensions dans toutes les directions), sauvegarde/chargement v2.

**Pièges rencontrés (à retenir) :** une erreur d'éval ESM (déclaration dupliquée) fait planter **tout** le module
silencieusement → la console preview ne la capture pas ; diag via `import('/base_planner.js?probe=…').catch`.
Le **cache navigateur des modules ES** masque les déploiements → versioning `?v=lotX` sur le `<script>` + les
`import` (bumper à chaque modif) + Ctrl+Shift+R.

**Finitions (2026-06, lots `lot1`→`lot20`) :**
- **Stabilité (socket)** : `computeStabilitySocket` — connectivité par **coïncidence de sockets monde**
  (mêmes règles que le snap, `costMatch`/`typeMatch` exportés), **budget 9 pas** (corrigé au lot 38 —
  on comptait 10 en additionnant l'ancre) propagé en BFS depuis
  les ancres (fondations + **piliers/colonnes au sol**). Coût : horizontal 1, vertical via mur 1, via
  pilier/fondation 0. Rejet des jonctions **coin↔coin** (sinon raccourci diagonal sol↔sol). Bouton
  bouclier : vert/orange/rouge + pose bloquée si hors budget.
- **Catalogue mesh complet** : 100 % des factions structurelles (Atréides, Harkonnen, CHOAM, CHOAM N2,
  Abri CHOAM, Contrebandiers, Marchands d'eau, extra) + **17 machines** + **6 véhicules** (via les
  **proxy meshes** statiques `SM_ProxyMesh_*`, ornithoptères ailes ouvertes mais collision sur boîte
  garée). 3 racines de mesh : `Dune/Environment/PlayerBuilt`, `/Game/DLC/…`, `Dune/Vehicles/…`.
- **Vignettes de palette** : rendu offscreen des `.glb` (vue iso, lazy via IntersectionObserver, cache).
  Fallback **glyphe SVG** par type tant que le mesh charge / si absent. Piège CSS : `background:` (raccourci)
  réinitialise `background-size` → vignettes rognées ; fix `background-color:` + longhands JS.
- **Machines/véhicules** : pose libre centrée (empreinte parité-aware depuis la **vraie bbox du glb**,
  `real_size_m` ayant des axes incohérents) + **règles de pose** : pas de chevauchement placeable↔placeable,
  **sol porteur requis** sous l'empreinte, **pas à travers un mur**.
- **Auto-empilement** : cliquer plusieurs fois au même endroit empile murs/sols/fondations vers le haut
  (scan des niveaux, priorité au plus bas si accroche sous le curseur). Fondations/piliers idem.
- **Piliers/colonnes** = catégorie `foundations` (comme le jeu), **pose libre** au sol (ancres), empilables.
  Colonne **centrale** = support ponctuel (pas de bords) ; colonne **de coin** supporte les coins de sol.
- **UX** : sélection réparée (raycast récursif sur les groupes glb + surbrillance émissive), curseur
  contextuel (pointeur sur survol), drag-vs-clic (orbiter sans poser), **bouton Nouveau plan** + flag
  « modifié » + confirmation, **modale d'aide** (raccourcis + tutoriel), URL `?plan=` nettoyée après load.
- **Mode texturé : abandonné** — les `_M` exportés sont des masques packés, la couleur du jeu est composée
  à l'exécution par un matériau en couches (non reproductible). On garde l'argile (comme dune.layout.tools).

**Durcissement post-lancement (lots `lot21`→`lot33`, retours utilisateurs en prod) :**
- **Sol ↔ pilier** : le socket central des sols (`No_Cost`) est promu en `Foundation_Edge` au build →
  on peut poser un sol sur un pilier et inversement.
- **Chemins legacy réparés** : le drag-and-drop, le copier-coller d'étage (Ctrl+C/V) et la rotation d'une
  pièce posée passaient encore par l'ancien moteur (coordonnées cellules) → re-câblés sur le moteur sockets.
- **Mode solide actif par défaut** à l'ouverture.
- **Curseur 3D fidèle** : le point actif suit la géométrie sous la souris (raycast) ; l'étage suit l'**onglet**
  (sauf escaliers/rampes qui suivent la hauteur survolée pour enchaîner vers le haut). Les **sols arrondis**
  se posent via un **plan de construction** (projection sur un plan horizontal à la hauteur de l'étage) →
  fiable partout, quel que soit l'angle.
- **Sélection « clic-pour-traverser »** : un re-clic au même endroit sélectionne la pièce occultée derrière
  (utile en 3D quand un mur masque un sol).
- **Fief sauvegardé/rechargé correctement** : l'UI (onglets d'étage, compteurs d'extensions) est rafraîchie
  au chargement (bug `rebuildFloorTabs` inexistant corrigé) ; éditeur de fief mort retiré de la modale Sauvegarder.
- **Meshes machines/véhicules câblés dans le build** (`MV_MESH`) → plus perdus à chaque régénération de `planner_pieces.json`.
- **Rambardes inclinées** s'accrochent au flanc des escaliers/rampes ; le **mur arrondi** n'« aspire » plus le sol arrondi.
- **Anti-cache** : versioning `?v=lotX` sur le `<script>` + les `import` + le `fetch` de `planner_pieces.json`
  (bumper à chaque modif, actuellement `lot39move`).

**Lot 39 — déplacer une pièce posée :**
Il n'existait aucun moyen de bouger une pièce déjà posée — il fallait la supprimer et la reposer,
en reperdant rotation, variante et demi-étage. `moveSelected(dx, dy, dz)` déplace la **sélection
entière** d'une cellule (512 cm) dans le plan ou d'un niveau en hauteur.
- **Toujours des pas entiers de la grille.** Un décalage libre mettrait les pièces entre deux cases
  et casserait l'accroche par sockets.
- **Repère ÉCRAN, pas repère monde** (`nudgeDirFromKey`) : « flèche du haut » éloigne la pièce de
  l'observateur quel que soit l'angle de vue, sinon les flèches deviennent illisibles dès qu'on a
  tourné autour du fief. En vue de dessus l'axe de visée ne projette rien au sol : on bascule alors
  sur le vecteur `up` de la caméra, qui EST le haut de l'écran. Vérifié aux 4 azimuts.
- **`socketPlaceableReason` prend un `ignoreIds`.** Sans lui, une machine se voit elle-même à sa
  nouvelle position et TOUT déplacement est refusé (« Emplacement occupé » — mesuré). Le contrôle
  n'a lieu que pour machines/véhicules : les structures se superposent déjà librement à la pose,
  on ne durcit pas la règle au déplacement.
- **On applique d'abord, on contrôle ensuite, on revient en arrière si refus** : `socketPlaceableReason`
  raisonne sur l'état réel du plan, pas sur une position hypothétique.
- Accès : flèches, `Page↑`/`Page↓`, le pavé directionnel du panneau, **ou le glisser-déposer** :
  glisser une pièce **déjà sélectionnée**, ou `Alt`+glisser n'importe laquelle (celle-ci est alors
  sélectionnée, pour qu'on voie ce qu'on bouge). `Échap` pendant le glissé annule et remet en place.
  Une seule entrée d'historique par déplacement, sélection multiple comprise.
- **Contrepartie assumée du glissé** : sur une pièce sélectionnée, le glissé ne fait plus tourner la
  caméra. Partout ailleurs — vide, pièce non sélectionnée — l'orbite est intacte. `Alt`+glisser
  existe justement pour qui orbite en glissant sur sa base.
- Pendant le glissé le curseur est projeté sur le **plan de l'étage**, pas sur la géométrie sous la
  souris : la pièce suit le curseur, donc se viser elle-même rendrait le déplacement récursif et
  sautillant. On raisonne en **écart de cellules depuis le point de départ**, jamais en position
  absolue — la pièce garde sa place relative sous le curseur même si on l'a saisie par le bord.
- Validé : 4 flèches (aller-retour exact), sélection de 3 pièces, Ctrl+Z/Ctrl+Y, changement d'étage
  avec rattachement correct, refus « emplacement occupé » et « pas de sol sous la pièce » avec
  rollback, les 6 boutons, et les 4 azimuts caméra. Au glissé : pièce non sélectionnée sans `Alt`
  qui ne bouge pas, glissé de +2 cases, `Alt`+glissé, sélection de 3 pièces d'un bloc, Ctrl+Z/Y,
  `Échap` qui annule en cours de geste, refus avec rollback complet, orbite restaurée après coup.
- **Piège du banc d'essai** (à resservir) : dans le panneau d'aperçu la page 3D n'est pas peinte,
  donc la boucle `requestAnimationFrame` ne tourne jamais et **les matrices monde ne sont pas mises
  à jour** → tous les raycasts ratent, y compris la sélection au clic. Remèdes : stuber
  `canvas.getBoundingClientRect()` (le rect vaut 0×0) et appeler `scene.updateMatrixWorld(true)`
  avant chaque mesure. Et se fier au **raycast** pour situer une pièce à l'écran, pas à une
  projection maison — les deux divergeaient d'une cellule.

**Exporter / Importer un plan en fichier (2026-12-13) :** boutons **⬇ Exporter** et **⬆ Importer** dans la
barre du bas du planner du site, à côté de Sauvegarder / Mes plans / Partager. Même format que l'édition publique
(`{ app: 'dunemap-base-planner', format: 1, data }`, ou `data` brut), donc un plan passe d'une édition à l'autre.
L'import demande confirmation, puis appelle `bpResetPlan()` avant `bpApplyPlanData()` : le plan importé est un
**nouveau** plan, « Sauvegarder » en crée un au lieu d'écraser le plan serveur qui était ouvert. Code dans le
`<script>` inline de `base_planner.html` (aucun changement de `base_planner.js`, donc pas de cache à monter).
`tools/build_planner_standalone.js` retire ces boutons de l'édition publique, qui a les siens.
Depuis la refonte du 2026-12-19, ils sont dans le menu **⋯** de la barre du plan.
Premier usage : une base générée hors du planner (« Spirale de Givre », Fosse Polaire) dont chaque pièce a été
posée par `socketEngine.snapCandidates()` dans la page, puis exportée dans ce format.

**Lot 38 — ergonomie de pose (comparaison avec `tinkertownhq.com/dune-base-builder`) :**
- **Budget de stabilité corrigé : 9 pas, pas 10.** L'ancienne valeur additionnait les 9 pièces portées
  *et* la pièce de soubassement qui les ancre — or celle-ci est l'ancre, pas un pas. Valeur confirmée
  par le planner concurrent, qui refuse la pose au-delà de 9 (`Too far from support`).
- **Cycle d'accroche (`Tab`)** : `snapCandidates()` (moteur sockets) renvoie désormais **toutes** les
  accroches valides sous le curseur, dédoublonnées par (position, rotation) et **regroupées par
  emplacement** — `Tab` fait donc d'abord le tour des arêtes distinctes, les variantes de rotation
  (mur retourné, porte qui s'ouvre de l'autre côté) venant après. `snapPiece()` en garde la première :
  comportement par défaut inchangé. Le HUD affiche `accroche i/n (Tab)`. Le cycle se réinitialise dès
  que le curseur bouge de plus de 28 px, et après chaque pose.
- **Sélection rectangle (`Shift` + glisser)** : sélectionne tout ce qui est **visible** dans le rectangle
  (les étages masqués ne sont jamais pris). L'orbite est coupée pendant le tracé — `onPointerMove`
  d'OrbitControls sort tôt quand `enabled === false`, donc la caméra ne bouge pas ; `onPointerUp` n'a
  pas ce garde et nettoie sa capture normalement. Filet de sécurité sur `blur` (bouton relâché hors
  fenêtre). `Shift`+clic sans glissé reste « ajouter à la sélection ».
- **Construction assistée** (groupe « Auto » de la barre d'outils) :
  - **Cercle de fondations** — disque ou anneau, rayon 1→20 cases, aperçu filaire suivant le curseur,
    pose au clic. Les cases hors fief ou déjà occupées sont ignorées.
  - **Mur de périmètre** — ceinture l'étage courant. Repère les arêtes de bord (case portante dont le
    voisin ne l'est pas) puis laisse le **moteur de sockets** calculer position et rotation depuis le
    milieu de l'arête (aucune géométrie devinée) ; une accroche à plus de 40 cm de l'arête visée est rejetée.
  - **Murs ±1 niveau** — déplace les murs/portes/fenêtres **sélectionnés**, sinon tous ceux de l'étage.
  - Les trois passent par `bulkPlace()` : **une seule entrée d'historique par lot** (un Ctrl+Z défait
    « le cercle », pas 81 fondations).
  - Pièce utilisée : la pièce **active** si elle est du bon groupe, sinon celle de la **faction dominante
    du plan** (comptage des pièces posées), sinon la première du catalogue.
- **Photo de référence** : image projetée à plat au niveau de l'étage courant pour la décalquer
  (opacité, largeur en cases, rotation, miroir, décalage ½ case, masquer/retirer). Volontairement
  **non sauvegardée** avec le plan — une dataURL ferait grossir chaque enregistrement de plusieurs Mo.

---

#### Historique v1 (approche primitives schématiques)

#### Choix techniques fondateurs
- **3D abstraite avec Three.js r170** (via importmap ES module + OrbitControls). Pas de modèles in-game importés ; chaque pièce est représentée par une primitive (pavé, prisme triangulaire, rampe inclinée, marches, quart de cylindre…). Le rendu 3D est intentionnellement schématique pour rester lisible comme un blueprint.
- **Double caméra** : orthographique top-down (vue plan, équivalent 2D) ↔ perspective orbit (vue 3D inclinée). Bascule par bouton ou touche `V`. C'est le pari ergonomique central : le plan reste l'outil de travail, la 3D sert à vérifier que ça tient debout.
- **Modèle de données sémantique** : chaque pièce porte `placement_rules` indiquant `snap_target` (cell / edge / corner), `footprint_shape`, `ignore_groups`. Le moteur de placement dispatche selon ces règles — pas de cas particuliers en dur.

#### Pipeline de données — v3 (datamining FModel direct)

La donnée est désormais entièrement dérivée des **DataTables FModel** du jeu, sans catalogue curé manuel :

```
j:\Download\Fmodel\Output\Exports\DuneSandbox\Content\Dune\Systems\Building\Data\
  BuildingData\DT_BuildingData_Atreides.json      ┐
  BuildingData\DT_BuildingData_Harkonnen.json      │  1 fichier par faction
  BuildingData\DT_BuildingData_Choam.json          │  (9 fichiers au total)
  BuildingData\DT_BuildingData_Choam_Level2.json   │
  BuildingData\DT_BuildingData_Choam_Shelter.json  │
  BuildingData\DT_BuildingData_Smugglers.json      │
  BuildingData\DT_BuildingData_Watershippers.json  │
  BuildingData\DT_BuildingData_Blockout.json       │
  BuildingData\DT_BuildingData_MiniSets.json       ┘
  BuildableGroupData\DT_BuildableGroupData_Building.json  (92 groupes, shapes, snap)
  DT_DuneBuildableUiSubcategory.json                      (catégories UI officielles)
                              ↓
               j:\Download\Fmodel\import_building_data.js   (script Node, ~350 lignes)
                              ↓
               base_pieces_v3.json   (670 pièces, ~820 KB, source unique du planner)
```

**Logique du script `import_building_data.js` :**
- La faction est dérivée du **nom du fichier** (pas de `m_BuildableFaction.Name` qui a des valeurs inconsistantes comme `Choam2`, `ExtraSets`, `Smuggler`)
- `m_BuildableBrushCornersShape` → forme de la grille (Square / TriangleIsosceles / TriangleEquilateral) via `BRUSH_SHAPE_MAP`
- `GROUP_VISUAL_SHAPE_OVERRIDE` : force `dim.shape = 'corner'` pour les groupes visuellement arrondis (`Wall_Round_Corner*`, `Roof_Round_Corner*`, etc.) que le jeu stocke avec footprint `Square`
- Hauteur inférée du suffixe : `_Half` → 0.5, `_Tall` → 2.0, sinon 1.0 ; largeur : `_Wide` → 2
- Détection fenêtres : `/window/i.test(rowId)` OU `group.startsWith('Window')` OU **`/fenêtre/i.test(label_fr)`** (capture les pièces comme `Wall_Round_Corner_03` = "Fenêtre arrondie" dont l'ID ne contient pas "Window")
- Labels depuis `m_DisplayName.LocalizedString` (traduction officielle du jeu)
- Filtre `faction_id !== 'blockout'` à l'usage (les Blockout restent dans le JSON comme référence)

Stats v3 (post-session 7b) : **670 pièces** = 643 structurelles + 19 machines (raffineries + fabricateurs, depuis `DT_PlaceableData_Functional.json`) + 8 véhicules (depuis les BPs `Systems/Vehicles/Blueprints/*`). 9 factions structurelles + 1 faction virtuelle `placeables` pour machines/véhicules (universelle).

#### État au moment de la pause de cette branche

**Sessions livrées :**

| Session | Contenu |
|---|---|
| 0 | Pipeline d'enrichissement (`tools/build_enriched_pieces.js`), génération `base_pieces_v2.json` |
| 1 | Socle Three.js : scène, caméras ortho/perspective, grille de claim 10×10, drag & drop palette → canvas, sélection / suppression, rotation, raycaster, bascule ortho ↔ 3D, HUD coords/zoom |
| 2 | Géométries sémantiques (prismes triangulaires pour wedges/round-corners, rampes inclinées, escaliers en marches, panneaux verticaux fins pour murs), snap par catégorie (cellule/arête/coin), Y-base correct par catégorie, hover indicator visuel, ghost rouge si conflit `ignore_groups` |
| 2.5 | **Correctifs placement vertical** : auto-stack murs (`findBestPlacementFloor` cherche le 1er étage libre), coexistence sol + toit dans `sameVerticalSpace`, fix `placeMeshAt` qui utilisait `state.currentFloor` au lieu de `item.z`. |
| 3 | **Système de claim complet** : boundary XZ + limites verticales strictes + gestion interactive des blocs (clic + / × avec validation BFS de connectivité) + pieux verticaux cliquables (5 pips) + onglets d'étage dynamiques [`getMinFloor()..getMaxFloor()`] + `ensureFloors()`. Règles : 1 bloc principal + 5 extensions horizontales max, shape libre, 5 pieux verticaux max (+7 niveaux / +5 sous-sol par pieu). |
| 4 | **Multi-étages lisibles** : opacité par étage (N-1 à 40%, N-2+ à 18%), contours discrets noirs, badge compteur sur chaque onglet (`updateFloorBadges`), HUD doré `↑ N2` quand l'auto-stack dépose sur un étage différent du courant (`showFloorResolveHud`), `userData.floorZ` sur chaque mesh. |
| 5 | **UX avancée** : géométrie stairs/ramps creuse, géométrie `Wall_Round_Corner` (quart de cylindre creux 8 segments), sous-catégories sidebar FR (70+ groupes), **undo/redo** stack 50 ops (Ctrl+Z/Y), **rotation** R + Ctrl+molette, **mode click-to-place** (highlight doré + ghost + pose multiple), détection toits par label (`isPieceRooflike`). |
| 5.1 | **Correctifs visibilité** : fix rotation géométrie triangulaire (`rotateX +π/2`), plafond physique (toit Z visible comme plafond depuis Z, plancher Z+1 idem), surbrillance sidebar stable après drag. |
| 5.5 | **Système demi-étages** : `state.ghostHalf` + bouton UI — `findBestPlacementFloor` retourne `currentFloor - 1` si ghostHalf actif, `placeMeshAt` ajoute `+0.5 * WALL_UNIT` en Y. Détection de conflit half-aware : edge snaps comparent `it.half !== state.ghostHalf`, cell snaps idem — deux pièces à ±0.5 du même niveau ne se bloquent plus mutuellement. |
| 6 | **Pipeline datamining v3** : `import_building_data.js` génère `base_pieces_v3.json` directement depuis les DataTables FModel. 9 factions (Atréides, Harkonnen, CHOAM, CHOAM Shelter, CHOAM N2, Contrebandiers, Marchands d'eau, Blockout, Mini-sets) avec onglets faction dans la sidebar. `BRUSH_SHAPE_MAP` mappe les enums jeu → géométrie JS. `GROUP_VISUAL_SHAPE_OVERRIDE` force `shape='corner'` pour les groupes visuellement arrondis (footprint Square dans le jeu, cylindre creux en 3D). Fenêtres arrondies distinctes des murs arrondis : cadre ouvert (`makeRoundCornerWindowGeometry` : allège + traverse + montants) + vitrage bleu (`makeRoundCornerWallGeometry` thin). Format JSON v3 : wrapper `{ pieces: [...] }`, champs `faction_id`, `label_fr/en`, `dimensions.w/d/h/shape`, `placement_rules.footprint_shape`, `menu_order`. |
| 6.1 | **Correctifs fenêtres & catégories** : (1) `isPieceWindowType` étendu au label_fr (`/fenêtre/i`) — capture `Wall_Round_Corner_03` = "Fenêtre arrondie" dont l'ID ne contient pas "Window" → correctement classé en `category: windows` dans v3 et rendu avec cadre ouvert + vitrage ; (2) `buildVariantIndex` utilise `getDisplayGroup(p)` à la place de `p.group` brut → fenêtres arrondies et murs arrondis ne partagent plus le même groupe de variantes ; (3) vitrage des fenêtres arrondies stocké dans `userData.cornerGlass` (pas `glassPanel`) → **toujours visible** même en solidView (opacité 0.38 normal / 0.18 solidView), épaisseur portée à 60% de l'épaisseur du mur pour être clairement identifiable. Même logique de détection appliquée dans `import_building_data.js` pour la génération du JSON. |
| 6.2 | **Murs triangulaires (géométrie 3D) + séparation Sols/Toits-plats** : (1) `makeTriangleWallGeometry(w, h, corner)` + helper `triangleWallCorner(group)` → 4 variantes BL/BR/TL/TR couvrant les 88 entrées `Wall_Triangle_*` (Half/Wide/Tall traitées automatiquement via `dim.w/h`) ; (2) `MIXED_FLOOR_GROUPS` whitelist (`Floor`, `Floor_Round_Corner`, `Floor_Round_Corner_Inverted`, `Floor_Wedge`) + `getDisplayGroup` suffixe `_Roof` aux pièces rooflike → séparation des tuiles "Toit plat" et "Plancher" dans la sidebar ; (3) `getEffectiveCategory` retourne `'roofs_flat'` pour les rooflike → catégorie sidebar séparée. `piece.category` JSON reste `'floors'` donc aucun impact sur `getCategoryYOffset` / `isPieceRooflike` / `ignore_groups`. |
| 8 | **Sauvegarde PHP + partage public + tuile menu** : (1) `base_planner_api.php` (~190 lignes) — CRUD plans avec actions `list`/`load`/`load_shared`/`save`/`delete`/`share`/`unshare`, stockage dans `base_plans.json`, ownership vérifiée pour les actions destructives. (2) Section persistance dans `base_planner.js` (~280 lignes) — `bpSerializePlanData` (claim + items, pas les meshes) / `bpApplyPlanData` (reconstruit les meshes via `buildMeshForPiece`) / `bpResetPlan` / modale save/list/share/delete câblées / auto-load via URL `?plan=<token>` (lecture seule si pas owner). Exposition explicite des fonctions sur `window` car le script est chargé en `type="module"` (scope module → handlers inline HTML ne voient pas les fonctions sans cet expose). Synchronisation `state.plan.{id,name}` avec `state.currentPlanId/Name`. (3) `menu.html` : tuile "Constructeur de Base" ajoutée comme 7ème carte (icône maison stylisée, fallback `intro.jpg`). Déploiement : `chmod 664 base_plans.json` lors de la première sauvegarde. |
| 7b (restreint) | **Machines + véhicules** : (1) Pipeline étendu (`import_building_data.js` + 100 lignes) — lit `DT_PlaceableData_Functional.json` pour 19 machines (whitelist `MACHINE_IDS_REFINERIES` 8 + `MACHINE_IDS_FABRICATORS` 11) et parse les BPs `Systems/Vehicles/Blueprints/{Ground,Flying}Vehicles/BP_*` pour 8 véhicules. Dimensions calculées depuis `m_PlaceableBoxesData.m_PlacementCheckBox.m_Extent` (machines) ou `VehicleInteractionComponent.m_BoxExtent` (véhicules) — convention `taille_cells = ceil(extent×2/100 / 2.5)`, `real_size_m` conservé pour rendu visuel. Constante `CELL_METERS = 2.5`, faction virtuelle `placeables`, flags `is_machine`/`is_vehicle`. (2) **Onglets sidebar Structures/Machines/Véhicules** (`state.activeTab`, `pieceTabOf(p)`, `TAB_CATEGORIES`, `setActiveTab`) avec pills faction cachées sur Machines/Véhicules. (3) **Rendu** : `createGeometryForPiece` retourne `BoxGeometry` aux vraies dimensions m (centré sur footprint), matériau semi-transparent (opacity 0.55, edges 0.75), couleurs distinctes via `getPieceColor` (`placeables=0xc8a64a` ambré machines, `vehicles=0x4a78b8` bleu acier véhicules), label sprite-canvas `makeMachineLabelSprite` flottant au sommet (depthTest false → toujours lisible). (4) **Blocage volumétrique** : `getOccupiedCells(piece, item)` (footprint avec échange w↔d à rotation 90/270), `getFloorRange` (`[z, z+h-1]` pour machines), `edgeAdjacentCells` / `cornerAdjacentCells`, `isMachinePlacementAllowed` (machine vs autre machine = intersection footprints ; vs mur = mur intérieur ; vs pilier coin = 4 cellules adjacentes ; vs pilier central = dans footprint ; vs sol/plafond via `carriedFloorIndex` → conflit ssi plancher porté strictement à l'intérieur de la plage verticale machine), `checkAgainstExistingMachines` (symétrique). (5) `findBestPlacementFloor` retourne `state.currentFloor` pour les machines (PAS d'auto-stack — ghost rouge force le changement d'étage manuel). |

**Sessions à venir :**

| Session | Contenu prévu |
|---|---|
| 7a | **Toits inclinés** : géométries dédiées pour `Roof`, `Roof_Half`, `Roof_Corner` (+ `_Half`, `_Inward`), `Roof_Round_Corner`, `Roof_Wedge_Bottom/Top`, `Roof_Cover_*`, `Angled_Wedge_*`. ⚠️ **Session partiellement faite** : les pièces sont posables et identifiables, mais les géométries sont des **approximations** (rampes / pyramides simples) qui ne correspondent pas à la réalité du jeu. **À refaire** sur la base des thumbnails FModel observés (`J:\Download\Fmodel\...\Thumbnails\Atre\`) : (1) **`Roof_Half`** = 3 plaques empilées en cascade descendante (escalier de toit Atréides), pas une rampe inclinée — c'est la signature visuelle de la faction ; (2) **`Roof_Corner_Half`** = cascade diagonale descendant vers un coin ; (3) **`Roof_Corner_Half_In`** = cascade concave inverse (proche de l'impl actuelle mais pas exactement) ; (4) **`Roof_Cover_*`** = wedge effilé asymétrique (auvent / couverture allongée), différencié par Bottom/Top (orientation du mur vertical) et Left/Right (miroir) ; (5) **`Roof_Round_Corner_Half`** = quart de cylindre arrondi sur ~3 niveaux verticaux superposés (pas un slab plate quart de disque) ; (6) **`Rooftop_*`** = toit plat avec léger décrochement décoratif. Pas de variantes "full height" en jeu — l'utilisateur empile plusieurs `_Half` pour gagner en hauteur. **`Roof_Wedge_*`** n'a pas de thumbnail dédié dans `Atre/` — probablement la même cascade orientée sur un footprint triangulaire. |
| 7c | **UX d'édition** : sélection multiple (Shift+clic), copier-coller un étage entier (Ctrl+C / Ctrl+V sur onglet d'étage), déplacement/rotation/suppression en groupe. |
| 7d | **Simulation de stabilité** : module dédié basé sur les sockets dataminés (`DT_DuneSocketCostsData.json` + `DT_DuneSocketSetupData.json`). Règles confirmées par vidéo : ancrage uniquement Foundation/Pillar/Column au sol, budget de **9 pas** propagé depuis chaque ancrage (1 pas = 10 unités cost), horizontal = 1 pas, vertical via mur = 1 pas, vertical via pilier/empilement fondations = 0 pas. Algorithme : BFS depuis pièces ancrées, pièces non atteintes → overlay d'alerte rouge. |

#### Conventions techniques (à garder en tête pour la suite)
- 1 cellule = 1 unité monde Three.js (CELL = 1)
- Axe Y = vers le haut (convention Three.js par défaut)
- 1 mur plein = 1 unité de hauteur (`WALL_UNIT = 1`)
- 1 bloc de claim = 10×10 cellules (`BLOCK_CELLS = 10`)
- **Surface de marche au niveau Z** = `FOUNDATION_DEPTH + Z * WALL_UNIT` (= 0.5 + Z)
- **Fondation au niveau Z** : pavé épais, TOP à la surface du niveau, BOTTOM 0.5 unité en-dessous
- **Sol au niveau Z** : slab fin (15 cm), TOP à la surface du niveau
- **Toit au niveau Z** (catégorie `roofs` OU groupe `Rooftop` OU label "Toit*/Plafond*") : slab fin, TOP à la surface du niveau Z+1 — un toit à Z et un plancher à Z+1 occupent **exactement le même Y**
- **Mur / pilier / escalier / porte** : posés sur la surface, montent de 1 unité (ou 0.5 pour les demis)
- **Demi-étage** (`dim.h === 0.5`, bouton UI ½) : `findBestPlacementFloor` retourne `currentFloor - 1`, `placeMeshAt` ajoute `+0.5 * WALL_UNIT`. Conflit détecté par comparaison `it.half !== state.ghostHalf`.
- Représentation des arêtes (`snap_target: 'edge'`) : `{ x, y, axis: 'h' | 'v' }` (forme canonique)
- Représentation des coins (`snap_target: 'corner'`) : `{ x, y }` aux intersections de grille (entiers)
- **`isPieceWindowType(p)`** : vérifie `/window/i.test(p.id)` OU `p.group.startsWith('Window')` OU `/fenêtre/i.test(p.label_fr)` — même logique dans le JS et dans `import_building_data.js`
- **`getDisplayGroup(p)`** : retourne `'Window_Round_Corner'` / `'Window'` pour les fenêtres, sinon `p.group` — utilisé par `buildVariantIndex` pour séparer les variantes fenêtres des variantes murs
- **`GROUP_VISUAL_SHAPE_OVERRIDE`** : liste de groupes dont `dim.shape` est forcé à `'corner'` (ex. `Wall_Round_Corner`) indépendamment du footprint jeu (`Square`) — nécessaire pour que la géométrie JS soit correcte
- **Historique undo/redo** : `state.history = [{undo, redo}]` + `state.histFront`, push à chaque place/remove/rotate, max 50 entrées
- **OrbitControls** : `enableZoom = false` — tout le zoom passe par `zoomBy(factor)`, ce qui libère Ctrl+molette pour la rotation du ghost

#### Fichiers de la feature

```
base_planner.html              # Layout + importmap Three.js + modales + CSS sidebar
base_planner.js                # Logique 3D complète (~6150 lignes, moteur sockets — script type="module" → expose API sur window)
base_planner_api.php           # CRUD plans côté serveur (list/load/save/delete/share/unshare/gallery/list_gallery)
planner_ui.js / planner_ui.css # Interface (refonte 2026-12) : accueil, visite, ligne d'état, récents, brouillon, menus
planner_exemples/              # Bases d'exemple de l'accueil : index.json + plans .json + vignettes .jpg
base_pieces_v3.json            # Catalogue dataminé (670 pièces, ~820 KB, source unique)
base_plans.json                # Plans utilisateurs (créé automatiquement à la 1ère sauvegarde, chmod 664 si write_error)
base_planner_v1.bak.html       # Backup Konva (à supprimer après validation longue)
base_planner_v1.bak.js         # Backup Konva (idem)
tools/
  └── build_enriched_pieces.js # Script v2 — conservé mais remplacé par import_building_data.js

j:\Download\Fmodel\
  └── import_building_data.js  # Script v3 — génère base_pieces_v3.json depuis les DataTables FModel
                               # À relancer après chaque ré-extraction FModel post-patch du jeu
```

#### Relancer le pipeline après un patch jeu

Passer par l'orchestrateur, qui enchaîne le script externe **et** la régénération de
`planner_pieces.json` qui en dépend (voir
[« Mettre à jour les données après un patch du jeu »](#mettre-à-jour-les-données-après-un-patch-du-jeu)) :

```bash
node tools/update_datamine.js --run-planner-import
# → lance J:\Download\Fmodel\import_building_data.js (qui écrit toujours vers la racine du
#   dépôt PRINCIPAL, chemin absolu codé en dur), recopie base_pieces_v3.json dans le dépôt
#   courant, puis régénère planner_pieces.json en cascade.
# Puis déployer base_pieces_v3.json + planner_pieces.json + base_planner.js via WinSCP → /srv/dune-map/v2/
# (et bumper le ?v=lotXX de base_planner.js, sinon le navigateur sert l'ancien module)
```

#### Raccourcis clavier / souris

| Raccourci | Action |
|---|---|
| `R` | Rotation +90° de la pièce sélectionnée OU du ghost (drag / click-to-place). Reset vue si rien d'actif. |
| `Ctrl + molette` | Rotation ±90° du ghost pendant drag ou click-to-place |
| `Molette` seule | Zoom (ortho ET persp) |
| `Ctrl + Z` | Undo (place / remove / rotate) |
| `Ctrl + Y` ou `Ctrl + Shift + Z` | Redo |
| `Delete` / `Backspace` | Supprime la pièce sélectionnée |
| `V` | Bascule caméra ortho ↔ perspective |
| `Escape` | Annule le mode click-to-place ou désélectionne |
| Clic dans la sidebar | Active la pièce pour pose au clic (toggle on/off) |
| Clic sur une pièce posée | Sélection ; **re-clic au même endroit** → pièce occultée derrière (clic-pour-traverser) |
| Clic droit canvas | Annule le mode click-to-place |
| Drag depuis la sidebar | Glisser-déposer (utilise le même moteur sockets que le click-to-place) |
| `T` | Bascule **vue solide** (active par défaut) |
| Onglets d'étage / `?` | Choix de l'étage de pose · bouton **?** = aide intégrée (fonctions + raccourcis) |

#### Reprise dans une nouvelle session — checklist
1. Relancer le pipeline si FModel a été ré-extrait : `cd j:\Download\Fmodel && node import_building_data.js`
2. Vérifier que `base_pieces_v3.json` (~780 KB) est bien déployé sur le serveur
3. Le HTML porte des inline scripts pour les modales (save/plans/share) — fonctionnels visuellement mais l'appel API n'existe pas encore (prévu session 8)
4. `base_placeables_data.json` est référencé dans le code mais **n'existe pas encore** — prévu session 7
5. Les `placement_rules.ignore_groups` sont exploitées (matrice de compatibilité opérationnelle)
6. Three.js et OrbitControls sont chargés via importmap depuis `unpkg.com`

---

### Optimiseur de Stuff (`optimiseur.html`)
Outil de **composition et comparaison de builds** — armes, armures, augments **et capacités/techniques** — avec stats cumulées, **DPS optimisé** et recettes. Permet de tester des combinaisons d'équipement et de s'optimiser. Tout en **français**.

- **Mode Simple / Expert** (toggle en haut de page, à côté de « Partager le build ») — revue d'ergonomie 2026-07-03 : la page dense (16 barres de mitigation/EHP empilées, 3 réglages mélangés dans une seule ligne, 979 caractères de texte formule toujours visibles) rebutait un débutant. **Mode Simple** (par défaut) : loadout + 5 métriques bandeau + DPS/TTK essentiels par arme + recette + capacités — l'essentiel pour équiper et comparer sans se noyer. **Mode Expert** : tout l'existant (réglages Perso/Cible/Résistances, détail mitigations/EHP, grille de stats complète par arme, rolls/qualité/pièce des augments). Préférence **stockée en `localStorage`** séparément du build (`optim_uimode`), donc **non partagée** par le lien « Partager le build ». Correctifs universels (les deux modes) : la note d'explication des formules est passée d'un bloc de texte toujours visible à une **icône ⓘ** cliquable à côté du titre « Stats cumulées » ; les 8 barres de % de mitigation et les 8 barres de PV effectifs (EHP) sont désormais dans **2 onglets** au lieu d'être empilées (16 barres → 8 à la fois).
- **Loadout** (colonne gauche) : 10 emplacements — *Arme principale / secondaire*, *Tête / Torse / Mains / Jambes / Pieds* (armure légère, lourde, stillsuit ou combinaison utilitaire selon la partie du corps), *Augment 1-3*. Clic sur un emplacement → **picker** (recherche par nom, tri *meilleure stat / tier / nom*, rareté + tier + sous-catégorie affichés). **Comparateur instantané** (roadmap Phase 1 ①) : chaque candidat affiche sa **métrique « comme équipé »** (DPS optimisé pour une arme, valeur d'armure pour une pièce — toutes deux **à grade max**, selon tes capacités/options) et, si le slot est déjà occupé, le **Δ vert/rouge** face à l'objet équipé (badge « équipé » + surlignage sur la ligne en place) — pour comparer **sans équiper**. Cohérent par construction (mêmes calculs que le bilan). Augments : pas de Δ (aucune stat chiffrée, cf. Phase 0). Un bandeau d'aide rappelle la métrique et l'objet de référence. **Couleurs sémantiques + meilleur en évidence** (roadmap Phase 1 ②) : la valeur de chaque candidat est colorée sur une **échelle calibrée** (vert excellent → or → terne) avec une **mini-barre heatmap**, et le **meilleur objet de sa catégorie** porte un badge **« ★ Meilleur »** + surlignage. Dans le loadout, chaque arme/pièce équipée affiche un repère **★** (meilleur de sa catégorie pour l'emplacement) ou **▲ +X** (un meilleur de la même catégorie existe, gain au potentiel max). **Comparaison « ce qui est comparable » (theorycrafting)** : la « meilleure valeur » (★ / barre) est **normalisée par catégorie**, jamais globalement — un laser (arme lourde) ne se compare pas à un pistolet, une combinaison antiradiations pas à un plastron. Le picker **regroupe les candidats par catégorie** avec en-têtes : pour les **armes** → *Fusils, Armes de poing, Fusils à dispersion, Armes lourdes, Lames* (toutes les lames longues + courtes ensemble) ; pour les **armures** → *Armure légère, Armure lourde, Distilles, **Combinaisons** (antiradiations/utilitaires, traitées à part car usage spécifique full-body), Tenues sociales*. Le **Δ** reste un **écart absolu** vs l'objet équipé (vrai impact sur le build). La base de comparaison est **expliquée dans le bandeau** du picker. **Filtres** (roadmap Phase 1 ③) : 3 menus *Tier / Rareté / Sous-type* dans la barre du picker, **peuplés dynamiquement** avec les seules valeurs présentes pour le slot (sous-types en français : Fusils, Armes de poing, Lames longues, Armure légère, Distille…), **cumulables** avec la recherche et le tri ; masqués dans le picker de capacités/techniques. **Sélecteur de grade/qualité** par arme (Base → Grade 5) : le DPS scale fortement avec le grade (~2,4× au grade 5), défaut au grade max ; dég/tir, DPS brut/effectif et dég. bouclier suivent. Calculé en local depuis les **multiplicateurs dataminés** des courbes `CF_*PerQuality` (Q_DAMAGE/Q_SHIELD/Q_ARMOR dans `optimiseur.html`) — courbes globales, donc valable sans donnée par-arme. **Armure** aussi : sélecteur de grade sur chaque pièce → la valeur d'armure scale (×1,69 au grade 5) et le % de réduction se recalcule ; les mitigations restent fixes (conforme au jeu : seule `ArmorValue` scale). **Infobulle au survol** (objet du picker ou équipé) → toutes les stats détaillées, pour ne pas choisir à l'aveugle. Pour les **augments** : description FR (`desc`, **dataminée** — `tools/build_descriptions_from_datamine.js` lit `CDT_BaseItems` exporté de FModel en Français → LongDesc = effet détaillé avec compromis ; couverture 100 %, plus de dépendance Cloudflare) **et** effets chiffrés (au potentiel max Q5/roll 100 %, fourchette min…max si rollé) — l'infobulle et un résumé compact directement dans la ligne du picker (ex. « +48 % Dégâts ») évitent de devoir équiper pour connaître l'effet. Build **persisté en `localStorage`** et **partageable par lien** (bouton « Partager le build » → URL avec `#b=` base64url encodant tout le build, copiée au presse-papier ; ouvrir le lien recharge le build complet). Lien **`#objet=<id>`** (posé par les fiches objets Discord) : ouvre le sélecteur sur la catégorie de l'objet, objet mis en évidence, sans modifier le build. ⚠ **Icônes** : `icon_base` finit par `/images` et les chemins d'icônes commencent aussi par `/images` ; le CDN ne sert plus que l'adresse à un seul `/images` (le double renvoie 404) — `iconUrl()` retire le doublon (2026-10-23, toutes les icônes étaient masquées).
- **Capacités & Techniques** (panneau bas) : sélection multiple parmi les **113 capacités/techniques/attributs** du jeu (`skills.d.json`), avec **sélecteur de niveau** (1→max) par skill. Leurs **bonus de dégâts** (`WeaponDamageBonus`, `RangedDamageBonus`, type-spécifiques `Rifle/Pistol/Scattergun/Lmg/Lasgun/…`, `Melee/Blade`) sont **détectés selon l'arme équipée** et **cumulés dans le « DPS optimisé »** = DPS effectif × (1 + Σ bonus applicables). Les bonus **conditionnels** (tête/corps/dans-le-dos/attaque surprise) sont listés à part, non inclus dans le chiffre principal pour ne pas le gonfler.
- **Stats cumulées** (colonne droite) : bilan défensif **additionné sur les pièces d'armure** (armure totale, durabilité, et mitigations *lame / dard léger / dard lourd / concussion / énergie / feu / radiation / poison* en barres ; les **malus** ressortent en rouge) + stats offensives **par arme** (principale ET secondaire, chacune avec son **DPS optimisé propre** — les bonus de capacités/techniques applicables diffèrent selon le type d'arme : un bonus « fusil » ne booste pas une lame) + bloc **« Apports des capacités & techniques »** (effets non-DPS agrégés : résistances, survie, endurance…). **Augments d'armure équipés** (Phase 0 v2) : les **mitigations** (Add, réduc. par type) sont **additionnées** aux barres ci-dessus quelle que soit la pièce (flat, comme les pièces d'armure) ; le **bonus d'armure** (%, Multiply) ne s'applique **qu'à la pièce choisie** par l'utilisateur dans le détail de l'augment équipé (sélecteur « Bonus d'armure appliqué sur… », auto-sélection si une seule pièce compatible équipée) — un augment est serti sur une seule pièce alors que les 3 emplacements du build sont globaux, donc jamais deviné/appliqué aux 5 pièces (éviterait de gonfler le total). **EHP / Survie** (roadmap Phase 2.1) : bloc **« PV effectifs par type de dégâts »** sous les barres de mitigation — PV max (métrique bandeau, éditable via **PV de base** communautaire dans la barre d'options + bonus **Vitalité** dataminé du skill) divisé par ((1−réduc. armure)×(1−mitigation du type)), profil par type (pas de score unique), barre heatmap calibrée sur le max des 8. Cinq métriques en bandeau : **DPS optimisé, DPS arme (effectif), Armure totale, PV max, Durabilité**.
- **Barre d'options** (modèles communautaires, repris de dune.naguya.tech, affichés comme tels — pas officiels Funcom, **non dataminés**) : **Armure → % de réduction** (`armure/(armure+500)`, plafond 95 %, rendements décroissants) ; **toggle PvE/PvP** (dégâts ×0,4 en PvP) ; **Tirs à la tête** (multiplicateur éditable × bonus tête des skills → « DPS tête » par arme à distance) ; **Perso** → **PV de base** éditable (défaut 150, communautaire) pour le calcul d'EHP ; **Cible** (PV + armure adverse) → ligne **« Tirs/coups pour tuer la cible »** par arme, recalculée avec le grade, les bonus, le mode PvP et la réduction d'armure de la cible (même pipeline que le DPS → chiffres cohérents entre eux). **Résistances de la cible** (bouton « Résistances ▾ ») : grille des 8 types de mitigation, % éditable par type, appliquée en plus de l'armure de la cible (`(1−réduc. armure)×(1−résistance du type)`) — le type de dégâts de l'arme est détecté automatiquement (stat `damageType`) et mappé sur la bonne résistance ; note de transparence sous chaque TTK (« dont X % réduc. armure + Y % résist. [Type] »), à saisir manuellement selon la cible visée (pas de préréglages inventés).
- **Recette & composants** : au choix d'une arme ou d'une pièce, affiche la **recette de craft** (ingrédients + quantités, icônes) et le prix vendeur — répond au *« où trouver les composants »*. **Emplacements de loot** (2026-07-03, `stuff_loot.json`) : pour les objets uniques trouvables à un **lieu nommé** (5 stations expérimentales à thème élémentaire Feu/Électricité/Poison/Obscurité/Radiations + le donjon *The Old Quarry*), section « Se trouve aussi » avec le **% de chance** d'apparition en ouvrant le conteneur Ultra Rare du lieu (calculé depuis les tables de loot dataminées, tirages indépendants + tirage pondéré imbriqués — voir `tools/build_loot_locations_from_datamine.js`). 189 objets couverts. Les conteneurs génériques (Rare/Basic/UltraRare « ordinaires », trouvables n'importe où) utilisent un système de filtrage par tags bien plus complexe — **volontairement non traité** (résultat fiable sur les lieux nommés plutôt qu'approximatif partout).
- **Source des données = HYBRIDE gaming.tools (snapshot) + datamine FModel**, de plus en plus dataminée au fil des sessions (armes / armures / augments / utilitaires, ~691 items). Format liste « flatted » `.d.json` (même que `dd_proxy.php`).
  - ⚠ **Cloudflare bloque l'IP datacenter du serveur** sur gaming.tools (403 « Just a moment… », challenge JS) — un curl serveur ne peut pas le résoudre. **Le proxy live n'est donc pas fiable en prod** (ça affecte aussi `dd_proxy.php` / la carte Deep Desert) : en pratique `stuff_proxy.php` sert **toujours le snapshot**, jamais le live. On génère donc les données depuis une **machine non bloquée** (IP résidentielle) et on déploie les fichiers statiques (`stuff_data.json`, `stuff_recipes.json`, `stuff_skills.json`, `stuff_augments.json`).
  - **Toujours gaming.tools (scrapé, pas live)** : liste d'items (noms, icônes, tier/rareté), stats brutes d'**armes** (DPS, dégâts, cadence…) — `DT_ItemTableWeapons.json`/`DT_MeleeWeaponItemTable.json` ne contiennent que des références vers des **Blueprints** (`HandheldRef`), pas les chiffres réels ; impraticable à dataminer sans exporter les Blueprints (non tenté). Capacités/techniques (`skills.d.json` → `stuff_skills.json`, 113 entrées).
  - **Datamine FModel, remplace gaming.tools** :
    - **Recettes** : `tools/build_recipes_from_datamine.js` ← `Systems/Crafting/DT_ItemsCraftingRecipes` (usmap Dumper-7 + `mapstructtypes.json`) → `stuff_recipes.json` (1440 recettes, ~98 % couverture), **recettes par grade comprises** (champ `grades`, voir « Recettes par grade » plus bas).
    - **Descriptions FR** : `tools/build_descriptions_from_datamine.js` ← `CDT_BaseItems.json` (4154 items, FModel en Français, champ `LongDesc`) → injecte `desc` dans `stuff_data.json`.
    - ⚠ **Traductions : un StringTable ne donne QUE l'anglais.** `ST_Localization_*` stocke les chaînes SOURCE ; le réexporter avec FModel réglé en français ne change rien. Les `.locres` ne s'appliquent qu'aux propriétés `FText` des **DataTables**. La bonne source pour un nom traduit est donc `CDT_BaseItems`, dont chaque ligne porte `StaticData.Name.{Key, SourceString, LocalizedString}` — les deux langues d'un coup, sans dépendre du réglage de FModel.
    - **Augments** (effets chiffrés + rolls) : `tools/build_augments_from_datamine.js` ← `Systems/Items/Upgrades/DA_AUGMENT_*` → `stuff_augments.json` (104/104 augments).
    - **Armures** (`ArmorValue` + 8 mitigations) : `tools/build_armor_stats_from_datamine.js` ← `Systems/Items/DT_ArmorItemTable.json` (560 items, stats en clair — contrairement aux armes) → écrase les valeurs gaming.tools dans `stuff_data.json` (271/271 garments appariés, valeurs déjà identiques lors du premier passage 2026-07-03, confirme la fiabilité du scrape gaming.tools historique). Ce fichier a **plus de types de mitigation** que gaming.tools/l'outil (Froid, Coriolis, Explosifs, Récolte, Réparation, Tempête de sable ×3, Soins) — **non exposés** (choix : garder les 8 types existants, ne pas complexifier). ⚠ Piège découvert : le stat brut `PhysicalDamageMitigationArmor` EST la mitigation « Commotion » de gaming.tools (`concussiveMitigation`), pas un bonus généraliste distinct.
    - **Lieux de drop des plans uniques** : `tools/build_plan_locations_from_maps.js` ← `Maps/Biomes/<Région>/CB/**` → `plan_locations.json`, injecté en `g` dans `plans_index.json`. **L'acteur à chercher s'appelle `TemporaryLootSpawner` et porte la table dans `m_LootConfig.LootTable`** — c'est LE terme qui débloque tout ; chercher « container » ou `DT_LootTable` dans les niveaux ne donne rien, et aucun fichier de `Systems/` ne contient le lien emplacement → pool (recensement complet : seuls 6 fichiers de tout l'export citent un `Unique_T*`). Chaîne : coffre posé → `DT_LootTable_Unique_Tx_y_Main` (**répartiteur** par palier) → `LootWeightedTable` → `DT_LootTable_Unique_Tx_y` → le plan. ⚠ Deux pièges : (1) suivre `LootWeightedTable` autant que `LootTable`, les pools Unique n'utilisent QUE le premier ; (2) ne marquer « unique » que le pool **terminal**, pas le `_Main` — une de ses lignes renvoie vers un pool générique et contaminerait tout le butin commun. Sous-dossiers `Meshes/`/`LOD/` à ne pas exporter (art). Positions **locales au bloc** : l'assemblage du monde est procédural, pas de coordonnées monde dans ces fichiers.
    - **Courbes de grade** (`Q_DAMAGE`/`Q_SHIELD`/`Q_ARMOR` dans `optimiseur.html`) ← courbes `CF_*PerQuality` (Funcom), globales.
    - Pont d'ID commun à tous les scripts : clé de ligne FModel (EItemTemplateID) `.toLowerCase()` = id gaming.tools.
  - `stuff_proxy.php` reste **hybride** côté code (tente le live, retombe sur le snapshot) même si le live n'aboutit jamais en prod ; il copie le snapshot en cache 24 h. Endpoint `?id=xxx` = recette (live → repli `stuff_recipes.json`). `?skills=1` = capacités/techniques. `?debug=1` = diagnostic.
  - **Langue FR** : gaming.tools sert les données traduites via la locale d'URL (`/dune/data/fr/…`) ; `STUFF_LOCALE`/`LOCALE` = **`fr`**. Les `id` et slugs de catégorie restent en anglais (identifiants internes).
  - **Régénération — liste + capacités** : `node tools/build_stuff_snapshot.js` (fetch FR, 1 requête chacun). ⚠ **IP partagée** : le terminal local (Node) tourne sur l'IP de la machine ; des requêtes trop rapprochées (ou plusieurs `node.exe` en parallèle) font flaguer Cloudflare quelques minutes. Tuer les zombies : `taskkill /F /IM node.exe`.
  - Icônes servies directement depuis le CDN gaming.tools (`cdn-hosted.gaming.tools/dune/images…`) — chargeables en `<img>` sans blocage (pas de hotlink-protection).
- **Limite connue** : les emplacements de loot ne sont couverts que pour les **lieux nommés** (voir ci-dessus) — pas de coordonnées GPS précises, et les conteneurs génériques (grottes/épaves quelconques) restent non couverts (système de tags trop complexe).
- **À déployer (WinSCP)** : `optimiseur.html`, `stuff_proxy.php`, `stuff_data.json`, `stuff_recipes.json`, `stuff_skills.json`, `stuff_augments.json` (effets d'augments dataminés), `stuff_loot.json` (emplacements de loot dataminés), `pages.js` (tuile « Optimiseur de Stuff »), `optimiseur.jpg` (vignette — fallback auto vers `intro.jpg` si absente). Le proxy crée `stuff_cache_list.json` + `stuff_cache_skills.json` + `stuff_cache/` (runtime, gitignorés) → PHP doit pouvoir y écrire.
- **Après un patch du jeu** : tout passe par `tools/update_datamine.js`, qui détecte seul qu'un patch est sorti et dit quoi ré-exporter. Voir la section dédiée [« Mettre à jour les données après un patch du jeu »](#mettre-à-jour-les-données-après-un-patch-du-jeu).

#### Recettes par grade et valeur d'armure en G5 (2026-12-12)
- **La recette change avec le grade, et le jeu la donne** : même table que la recette de base (`DT_ItemsCraftingRecipes`), champ `Recipe.IngredientsPerQuality` = **6 entrées, index = grade 0 à 5**. Seuls les objets gradés en ont six : 307 lignes (72 armures et 64 armes uniques, 161 augments). Les autres n'en ont qu'une, leur recette ne change pas avec le grade. Le script n'en lisait que la première.
  - Le grade change aussi la **nature** des ingrédients : le Plastron d'auditeur demande lingots de chromium et mousse cryo-isolée en G0, puis plastanium et Deutérium en G1 à G5.
  - **Vérifié** : le set Auditeur (polaire, marchand d'armures du Landsraad) en G5 redonne au composant près les totaux de dune.gaming.tools réglé en grade 5 (174 Deutérium, 158 Thermotissu, 380 lingots de plastanium, 140 poudres de plastanium insufflée d'épice, 106 plaques d'armure composite, 92 composants de Regis, 485 mélange, 12 000 d'eau). Tables identiques au build 27266222 du 10/12.
  - ⚠ **Sentinelle 9999** : un grade NON fabricable est rempli par le jeu avec la quantité 9999 (vérifié : colle à la qualité minimale de 110 augments sur 130). Elle sortait telle quelle dans la recette « de base » de 161 augments (« Lingot de plastanium ×9999 »). Désormais `grades[N] = null`, et `recipes[0]` = plus bas grade fabricable, indiqué par `minGrade`. 9999 pile seulement : 10 000 (Sable épicé) et 15 000 (Solari) sont de vraies quantités.
  - **Format de `stuff_recipes.json`** : `recipes[0].ingredients` inchangé pour les anciens lecteurs ; `grades[0..5]` ajouté aux objets gradés ; `minGrade` quand il vaut plus que 0. `stuff_proxy.php` le renvoie tel quel (et sa branche « live » remplit `grades` depuis les `qualityLevels` de gaming.tools). Le fichier passe de 1,2 à 3,3 Mo (25 ms de décodage PHP par appel `?id=`).
  - **Optimiseur** : la recette d'une pièce s'affiche **au grade choisi** et suit le changement de grade ; le coût total du build compte chaque pièce à son grade **et les augments sertis à leur qualité** (ils ont leur propre recette, contrairement à ce que disait le commentaire du code).
  - **Pipeline** : rien à brancher en plus, l'étape `recipes` relit la même table à chaque patch. Le script **refuse d'écrire** s'il ne trouve aucune recette par grade (export amputé par un `.usmap` en retard), au lieu de perdre les grades sans rien dire.
- **`Q_ARMOR` est juste, ce sont les augments** : `CF_ArmorBoostPerQuality` vaut bien 1,6857 en G5, la même pour tous les types de pièce. Les captures en jeu à ×1,84 et ×2,16 la base s'expliquent par les augments, que l'Optimiseur comptait déjà :
  - « Calicot anti-aiguilles » : aiguilles +4,25 à 5,5 % **et** armure ×1,085 à 1,10, au **même jet**. Le jet lu sur la mitigation affichée redonne l'armure à l'unité près (jambières 357, gantelets 483).
  - « Renfort pour vêtement » (armure ×1,17 à 1,20) sur le casque et le harnais : 418 et 1 138 tombent dans la fourchette de l'Optimiseur.
  - Reste ouvert : bonus d'armure de deux augments **additionnés** (choix de l'Optimiseur) ou **multipliés** ? Les deux tiennent dans les fourchettes. Pour trancher, si le jeu affiche l'effet de l'augment serti : lire le % d'armure du Renfort posé sur le casque (+18,6 à +19 % s'ils s'additionnent, +17 à +17,4 % s'ils se multiplient).
  - ⚠ L'effet `ArmorValue,Volume ×1,5` (courbe `CV_Global_VolumePenalty`) du Calicot est bien du bruit : appliqué, il donnerait 520 aux jambières au lieu de 357. Le filtre `isArmorValueBoost` a raison.
- **Test** : `node tools/optimiseur_grades.test.cjs` exécute les vraies fonctions de `optimiseur.html` (extraites, rien de recopié) contre les courbes dataminées, les cinq captures en jeu et les totaux Auditeur G5. À lancer après toute modification des grades, des augments d'armure ou du script de recettes.
- **Fiches /objet** : la recette sort aussi dans les fiches Discord (cf. « Fiches objets sur Discord », recette au grade le plus haut fabricable).
- **À déployer** : `optimiseur.html`, `stuff_proxy.php`, `stuff_recipes.json`, `discord_objet.php` — en /v2 pour l'optimiseur, mais **à la racine** pour que le bot les voie (il lit les fichiers de la racine).

#### Capacités et stats d'armes — à jour de la 1.5.3 (2026-10-23)
- **Capacités, techniques, attributs : pris dans le jeu** (`tools/build_skills_from_datamine.js`, étape `skills`). Le snapshot gaming.tools du 27/06 précédait la refonte de la 1.5.3.0 : Déflection notée « 1 niveau, cycle 12 s » alors qu'elle a 3 niveaux (8 → 6 → 4 s), et de même Contrainte, Stop, Subterfuge, Étourdisseur, Attaque handicapante (3 niveaux, 15 d'endurance, recharges dégressives).
  - Chaîne : `Systems/Progression/DT_TrainingModules` (146 lignes : arbre, niveau max, nom/description FR, icône) → capacité : `AbilityExtraStatsUIData[]` = ligne de `GadgetsAbilities/CT_AbilityTuning` + libellé ; technique : `Perks[niveau]` → `DT_Perks` → GameplayEffect ; attribut : GameplayEffect direct. Un GameplayEffect porte `Modifiers[]` (attribut, opération, `ScalableFloat` = valeur × courbe au temps = niveau) et `DuneGameplayEffectUIData` les libellés FR.
  - ⚠ **Modificateurs d'affichage** : le jeu pose une valeur à MONTRER sur un attribut de PNJ sans effet (`NPCToNPCDamageMultiplier`, courbe `CT_AbilityStatDisplay`). Sortie en `UI_…` : l'Optimiseur les affiche et ne les additionne jamais (sinon un faux « bonus » serait compté).
  - ⚠ **Libellés** : `DescriptionShort[i]` n'est aligné sur `Modifiers[i]` que s'ils sont aussi nombreux ; sinon le premier vaut pour tous (effet réel + son modificateur d'affichage).
  - **Identifiants gaming.tools conservés** (`skills-<famille>-<tag>`, les builds sauvegardés les référencent). Le Tag d'abord, jamais l'identifiant d'une autre compétence encore présente : « Cartographie » existe deux fois (Explorer1 et Explorer6), le rapprochement par nom leur donnait le même.
  - Deux techniques (Danse des lames, Fente téméraire) codent leur effet dans une capacité accordée (`GrantedAbilities`) : aucun chiffre lisible. Leurs chiffres restent ceux du snapshot, marqués `stats_src`, et l'infobulle le dit. Placeholders « XX_ » écartés.
  - **Validation croisée** avec gaming.tools du 2026-10-23 (à jour 1.5.3.7) : **112 compétences sur 113 identiques**. Seul écart : gaming.tools ajoute à Déflection une « perte d'endurance 2,5/s » que l'interface du jeu n'affiche pas (la ligne existe dans `CT_AbilityTuning`, rien ne la référence) — on reste fidèle au jeu.
- **Stats d'armes : à jour, aucune n'avait changé.** Les 176 armes sont identiques aux données actuelles de gaming.tools. Contre-vérification par le jeu : la carcasse d'une arme (`DT_ItemTableWeapons` → blueprint → `m_DefaultModID_Frame` → `Weapons/CDT_WeaponsAndMods`) porte dégâts, cadence (`m_FireRate` s/tir), chargeur, rechargement, portée (cm) : 63 armes sur 110 retombent exactement sur le snapshot, et les 47 autres ne diffèrent que par les **conventions** de gaming.tools (cadence arrondie à l'inférieur ; dégâts × `m_AmmoPerShot` pour les fusils à dispersion ×12, doubles tirs ×2, triple tir ×3 — mais PAS pour le fusil d'assaut unique, `m_AmmoPerShot` = 3 aussi : le fichier ne dit pas si c'est un coût en munitions ou des projectiles). Les stats d'armes restent donc celles de gaming.tools ; « précision » et « stabilité » sont des indices calculés par lui.
- **Jets d'augments en courbe en cloche** (1.5.3.0) : le curseur de jet part du **maximum** (potentiel), c'est-à-dire du cas que la courbe en cloche rend le plus rare (valeurs du milieu les plus fréquentes, maximum aussi rare qu'avant). Pas de changement de valeur par défaut (les builds existants seraient modifiés), mais l'infobulle du curseur (`AUG_ROLL_TIP`) et la note ⓘ le disent. Aucune probabilité affichée : le jeu ne les publie pas.
- **2 armes ajoutées** : Caresse d'Aramsham (épée Sardaukar) et Vipère taligari (pistolet). Les autres uniques du chapitre 4 (`B1C4_Unique_*`, 13 dans les fichiers) ne sont pas listés par gaming.tools : sans doute pas encore en jeu, pas ajoutés.
- **42 armures corrigées** sur leurs effets d'unique : gaming.tools a corrigé ses valeurs depuis juin (gants d'escalade « −115 % » → −15 %, collecteur de rosée « −90 % » → +10 %). Valeur d'armure et mitigations restent dataminées (étape `armor`).
- **Récupération par navigateur** (Node bloqué par Cloudflare) : `node tools/recepteur_snapshot.cjs <dossier>`, ouvrir `http://127.0.0.1:8790/`, « Récupérer » (identifiants d'objets nouveaux pour leurs grades), puis `node tools/build_stuff_snapshot.js --from=<dossier>`, puis `node tools/update_datamine.js` (armures et descriptions repassent en cascade). ⚠ Une page de gaming.tools ne peut pas appeler 127.0.0.1 (Chrome bloque l'accès au réseau local depuis un site public) : c'est la page LOCALE qui lit le CDN (`Access-Control-Allow-Origin: *`). Le snapshot conserve désormais `desc` et `scaled` existants et n'écrit plus `stuff_skills.json`.

#### Roadmap Optimiseur (synthèse reviews ChatGPT + Gemini — passer de calculateur à *assistant*)
Principes : **déterministe** (pas de LLM dans l'optimiseur), **pas de score global unique** (profil par axe à la place), **échelles calibrées** (sinon barres/heatmap incohérentes), contributions à la **vraie formule** (DPS multiplicatif).
- **Phase 0 — fondation** : **augments numériques** — ✅ **fait (v1 + v2)**. Effets **dataminés** (`tools/build_augments_from_datamine.js` → `stuff_augments.json`, 104/104 augments) depuis les DataAssets `AugmentStatsPerQualityDataAsset` (`Systems/Items/Upgrades/`). Chaque effet a une **fourchette [min,max] par qualité** (le craft tire un nombre dedans : `Multiply`=facteur, `Add`=delta). UI : sous chaque slot augment, **sélecteur de qualité** (0→5) + **un curseur de roll par effet** (slider + **champ % éditable**, synchronisés, défaut max ; mise à jour visuelle en direct pendant le drag, recalcul complet au relâchement pour ne pas casser le slider). **Câblage moteur** : les augments de **dégâts compatibles** (selon les tags `ApplicableItems` ↔ type d'arme) sont **repliés dans le DPS** de l'arme concernée (×Damage/×Cadence ; ex. +48 à +70 % au Q5) et le TTK ; badge violet « aug +X% ». **v2 (agrégation armure)** : les **mitigations** (Add) sont **additionnées** aux totaux (flat, indépendant de la pièce) ; le **bonus d'armure** (%, Multiply) est appliqué à la **pièce choisie** par l'utilisateur (sélecteur dans le détail de l'augment, auto-sélection si une seule pièce compatible équipée — jamais deviné, pour ne pas gonfler le total en l'appliquant aux 5 pièces). RESTE : effets hors-DPS (recul/précision/recharge/munitions…) une fois ces métriques modélisées (Phase 2).
- **Phase 1 — lisibilité** : ① **comparateur instantané** dans le picker (Δ vert/rouge vs équipé, sans équiper) — ✅ **fait** (métrique « comme équipé » à grade max + Δ par candidat, armes & armures) ; ② couleurs sémantiques + meilleure valeur mise en avant — ✅ **fait** (échelle calibrée + heatmap dans le picker, badge « ★ Meilleur », repère ★/▲ par slot du loadout) ; ③ filtres picker (tier/rareté/sous-type) — ✅ **fait** (3 menus peuplés dynamiquement selon le slot, sous-types en FR, cumulables, masqués pour le picker de capacités). **→ Phase 1 complète.**
- **Phase 2 — analyse** : ④ **EHP / survie par type de dégâts** — ✅ **fait**. PV max = PV de base (éditable, communautaire) + bonus **Vitalité** (skill dataminé) ; bloc « PV effectifs par type de dégâts » = PV max / ((1−réduc. armure)×(1−mitigation du type)), 8 valeurs (profil par type, pas de score unique), barre heatmap calibrée sur le max des 8. ⑤ **profil par axe** (DPS / survie / résistances / mobilité) + mode objectif (PvP/PvE/Tank/DPS) ; ⑥ **arbre des contributions** par stat — restent à faire.
- **Phase 3 — assistant** : ⑦ suggestions déterministes (caps gaspillés, meilleur swap) ; ⑧ Δ par grade ; ⑨ coût total du build (somme recettes + regroupement ressources).
- **Hors roadmap numérotée (retours joueur 2026-07-03)** : **résistances de la cible par type de dégâts** dans la barre d'options (voir *Barre d'options* ci-dessus) — répond au besoin « combattant avec réduction aiguilles, etc. » pour un TTK réaliste en PvP.

#### Cabine d'essayage 3D et liste de loot (2026-12-14)

Demande de la guilde : « comme l'addon Pawn de WoW, essayer équipements et armes en set ou pièce par pièce,
puis se faire une liste de loot avec les emplacements ». Choix de l'utilisateur : dans l'optimiseur,
Fosse Polaire d'abord, **sans teintures** pour cette première version. Puis (même jour) : **toutes les tenues du jeu, DLC
compris, et les teintures de maison**, cherchées dans les fichiers du jeu (voir « Toutes les tenues et teintures » plus bas).
Puis : **toutes les armes en 3D et la teinture pièce par pièce** (voir « Toutes les armes, teinture par pièce » plus bas).

- **Où** : panneau « Cabine d'essayage » en tête de la colonne centrale de `optimiseur.html` (repliable),
  et panneau « Liste de loot » sous « Dégâts / Recette ».
- **Fichiers** :
  - `optimiseur-cabine.js` : module Three.js, la scène seule (socle, poussière, armes, fantômes, étiquettes, photo).
    API `window.Cabine` décrite en tête du fichier. Chargé par `<script type="module" src="optimiseur-cabine.js?v=9">` :
    **bumper ce `?v=`** à chaque modification du module (même piège que le planner).
  - `optimiseur_cabine.json` : généré par `node tools/build_cabine.js`, **à relancer après chaque régénération de
    `polarcap/data.json`**. Il contient la table objet → modèle, les 9 tenues, les recettes, les lieux de butin et les points de la carte.
  - Les `.glb` des tenues et des armes sont dans `cabine/models/` (gitignoré comme tout dossier `models/`) ; seules les
    silhouettes fantômes viennent encore de `polarcap/models/`.
    `planner_mesh.js` est partagé avec la page Fosse Polaire ; la cabine le charge en `?v=lot62penta` (teintes exposées,
    matériaux propres à chaque pièce, reliefs et verre ; sans effet sur le planner, dont les modèles n'en portent pas).
- **Ce qu'on voit** :
  - Le build en 3D sur un socle, avec une étiquette par pièce (icône, nom, armure/froid ou DPS) reliée par un trait.
  - Les armes debout de part et d'autre des jambes.
  - Un bilan en pastilles (armure, réduction, froid, chaleur, DPS).
- **Essai façon Pawn** : survoler une ligne de l'arsenal, une tenue complète ou une arme de la bande « Essayer ».
  L'objet apparaît sur le mannequin (effet de scan), et un bandeau en haut donne les écarts : armure, réduction, ❄, ☀ ou DPS.
  Le calcul passe par `cabAvecEssai()` : grade max, sans les augments de l'objet remplacé, et le build est restauré ensuite.
  Clic = équiper. Une tenue complète équipée propose « Annuler » pendant 6 s.
- **Clic sur une pièce en 3D** (ou sur son étiquette) : zoom dessus, et l'arsenal s'ouvre sur cet emplacement. Double-clic : recentrer.
- **Objets sans modèle 3D** (tout ce qui n'est pas de la Fosse Polaire) : silhouette hologramme de leur classe
  (lourde / légère / distille, d'après `cat`), teintée de leur rareté, mention « sans 3D ».
  Un emplacement vide = hologramme bleu pâle. Pas de jambes fantômes sous une combinaison de distille (elle les couvre).
- **Outils** : rotation auto, étiquettes, recentrer, photo, plein écran, replier. Les réglages sont dans `localStorage.optim_cab`.
- **Plein écran** (2026-12-14) : c'est toute la cabine qui passe en plein écran, pas seulement la scène. Tenues complètes,
  armes et teintures restent en bas ; cliquer une pièce (sur le modèle ou son étiquette) ouvre à droite l'**arsenal** de
  la page, filtré sur cet emplacement, pour la remplacer sans quitter le plein écran (✕ pour le refermer). Le navigateur
  n'affiche que l'élément en plein écran : l'arsenal, les infobulles (`#tip`, `#dune-tip`), la notification et la fenêtre
  de détail sont donc déplacés dans la cabine à l'entrée et rendus à la page à la sortie (`fullscreenchange`). Non
  testable en vrai plein écran par le navigateur piloté (Chrome refuse le plein écran sans geste de l'utilisateur) :
  vérifié en simulant l'état.
  Place laissée au personnage (retour joueur, « trop réduit ») : en plein écran les cartes de tenue se réduisent à
  icônes + nom, le bas entier se masque (« ▾ Masquer », mémorisé dans `optim_cab.basCache`), et la caméra se rapproche
  (`Cabine.option('plein', true)` : personnage + socle sur la hauteur, recul seulement si la largeur manque pour les
  socles d'armes) ; cadrage normal rétabli à la sortie.
  La photo est un PNG : la scène plus les étiquettes redessinées sur une toile 2D, sans les icônes (gaming.tools est un autre domaine :
  elles « saliraient » la toile). Elle part dans le presse-papiers pour un Ctrl+V sur Discord, sinon en téléchargement.
- **Liste de loot** : une ligne par objet équipé, avec :
  - plan requis ;
  - fabrication (stations, composants en infobulle) ;
  - lieux de butin, avec la rareté du coffre et la carte de la Fosse Polaire en fenêtre (🗺) ;
  - lieux nommés de `stuff_loot.json` avec leur %. Ils sont fusionnés avec le butin quand c'est le même lieu (`CAB_LIEU_FR`).
  Chaque ligne est cochable « obtenu » (`localStorage.optim_loot_ok`). Le bouton « Copier pour Discord » copie la liste en texte.
- **Limites assumées** :
  - (Dépassé le jour même : toutes les tenues ont leur modèle et les uniques leur teinture par défaut, voir plus bas.)
    Première version : 3 silhouettes d'armure (lourde, éclaireur, distille isolé), uniques au rendu de leur set de base. C'est la suite logique (voir
    « Teintures des maisons » plus haut : la correspondance couleur → couche est à caler armure par armure ; le shader
    de `planner_mesh.js` a déjà une teinte par couche, `uTeinte`).
  - (Dépassé : toutes les armes ont leur modèle, voir plus bas.) Première version : 11 armes en 3D. LMG1, Kindjal1 et Sword1 ont un modèle mais ne sont pas dans la base de l'optimiseur. Le découpeur « Spécialiste »
    est un outil, pas une arme.
  - La plupart du butin polaire est « Coffres uniques », sans position dans les fichiers du jeu : pas de carte pour ceux-là.
- **Pièges rencontrés** :
  - `Matrix4.makeBasis(a, b, c)` avec un déterminant de −1 (un miroir) donne un quaternion faux : les armes sortaient couchées.
    Garder une base directe (commentaire dans `placerArme`).
  - Les étiquettes occupent les côtés de la scène : des armes posées loin du mannequin finissaient dessous.
    Elles sont maintenant au bord du socle, le long des jambes.
  - `cabSync()` est appelée par `renderAll()` : elle est enveloppée dans un `try/catch`. Une erreur de la cabine (vue avec
    une arme sans catégorie, `classLabel(null)`) bloquait sinon TOUT l'optimiseur, et l'onglet mémorisé la rejouait à chaque visite.
  - Les gardes d'accès empêchent le test en local : copie jetable sans `auth-guard.js` ni `page-guard.js`, servie par `php -S`,
    et vue dans Claude in Chrome (le canvas y rend vraiment). Une console `Cabine._etat` donne l'état de la scène.
  - **Chemins absolus obligatoires** (`/polarcap/models/`, `/polarcap/img/…`) : en `/v2/` il n'y a pas de dossier `polarcap/`, un chemin
    relatif donnait des 404 sur tous les `.glb` et un socle vide (vu au premier déploiement /v2). Si les modèles ne répondent pas,
    la scène affiche maintenant « Modèles 3D introuvables » au lieu de rester muette.
- **Déployer** : `optimiseur.html`, `optimiseur-cabine.js`, `optimiseur_cabine.json`, `planner_mesh.js` et le dossier
  **`cabine/models/`** entier (gitignoré, ~93 Mo : 196 `.glb` dont 66 armes + `couches/` + `couches_n/` + `reliefs/` + `couches.json`), à la RACINE du
  site (chemin absolu `/cabine/models/`, valable aussi depuis /v2). Les silhouettes fantômes restent dans `polarcap/models/`, déjà en prod.

##### Toutes les tenues et teintures (2026-12-14, suite)

Demande : « l'ensemble des sets du jeu y compris ceux liés à des DLC », et les teintures « forcément dans le code ».

- **Chaîne** : `node tools/build_cabine_modeles.js` puis `node tools/build_cabine.js`.
  1. Export du jeu (DuneExtract) : `CDT_Items_Wearables` (objet → ligne Mutable), `CDT_BaseItems` (teinture par défaut de
     chaque objet), `Systems/Customization/` (packs de teinture, nuanciers, noms en jeu).
  2. Export des meshes « corps entier » listés dans **`tools/cabine_tenues.json`** (LOD1 : moitié moins de sommets, invisible à
     cette taille ; le LOD0 pesait ~4 Mo par tenue), dans `J:/Download/dune_extract/cabine/brut` (hors dépôt, `--brut=`).
  3. Découpage par matériau, une pièce par emplacement (`build_apercu_composites.js`) → `CAB_<set>_<emplacement>`.
  4. Coloration à couches (`build_colored_models.js --surcharges --teinte-brute --reliefs`) dans `cabine/models/`, avec la catégorie de teinture
     de chaque couche. Index écrit dans `tools/cabine_modeles.json` (généré, commité : `build_cabine.js` le lit).
- **Résultat** : les 313 vêtements de l'optimiseur ont un modèle 3D (30 meshes, 130 pièces), 55 tenues complètes dans la bande
  « Essayer », filtrables Lourdes / Légères / Distilles.
- **Lien objet → mesh** : il n'est PAS lisible dans le client. Il est compilé dans le programme Mutable
  (`Characters/Player/MutableDev/CharacterCustomizer_RigUpdate`), que CUE4Parse ne décode pas pour cette version du moteur
  (« Read size is smaller than zero » dans `FState.ReadFString`). Les `Customization/Clothing/MeshVariants/*_MeshData`
  ne renvoient qu'à la ligne Mutable. D'où la table `tools/cabine_tenues.json`, choisie par le nom et **vérifiée à l'œil contre
  les icônes**. Piège : « ScavengerRags02 » n'est PAS `Scavenger_Kit2` (chapeau large) mais `Smug_ScavengerSuit` (capuche,
  masque, chiffon rouge). Une entrée `"meme"` reprend le mesh d'une autre (lignes `_Footwear`, `_Tier3`, `_Mask`…).
- **Teintures, mécanisme du jeu** (tout vient des fichiers) :
  - Pack : `DyePacks/*/DA_DyePack_*`, `m_Dyes` = 5 couleurs (linéaires + hex).
  - Chaque matériau à couches porte `StaticParametersRuntime.StaticLayerData[0].LayerCategories` : une valeur par couche,
    enum `ETransmogPerLayerCategory` (0 = pas de teinture, 1..4 = TransmogLayer1..4). **La couleur n du pack va sur les couches
    de catégorie n** (paramètre `Transmog Override - ColorTint`). Contrôle : les surcharges par défaut du matériau tombent
    juste (cat. 1 = rouge, 2 = blanc, 3 = brun, 4 = bleu sur WaterS). La 5e couleur des packs n'a pas de catégorie.
  - Teinture par défaut d'un objet : `CDT_BaseItems.DefaultCustomization.DyePack` (198 vêtements sur 313). C'est elle qui donne
    leur couleur aux uniques sur le même mesh que la version commune (Exécuteur = pack Kirab, bleu-noir ; Auditeur = PolarGuards ;
    serviteur du palais = BloodLine_Reward, vert). Sans elle, le rendu ne correspondait pas aux icônes.
  - Nuanciers en vente : `Clothing/Swatches/DA_Swatch_Cloth_<Maison>_<ArmorHeavy|ArmorLight|Stillsuit>_01`, **même pack pour les
    trois classes**. 51 teintures de vêtements proposées (38 maisons et factions, 13 autres), dédupliquées par pack, nom en jeu
    (« Skin de la Maison Atréides » → « Maison Atréides »). Les fichiers montrent un PNJ `Landsraad_CosmVendor_Arrakeen`
    (marchand de cosmétiques du Landsraad à Arrakeen) : prix et conditions de vente non cherchés.
  - Rendu : `build_colored_models.js` ajoute à chaque couche `k` (catégorie).
    `planner_mesh.js` garde sur le matériau `userData.couches` + `userData.teintes` (les Vector3 de l'uniform), et
    la teinture remplace la teinte de la couche : texture × couleur (voir « Couleurs fidèles au jeu » plus bas ;
    la division par `l`, luminance de la texture, des premières versions est abandonnée).
    Choix « ∅ Origine » = la teinture par défaut de chaque objet. (Première version : une teinture pour toute la tenue,
    armes non teintes ; remplacé par la teinture pièce par pièce, voir ci-dessous.)
- **Limites** :
  - Mesh masculin seulement.
  - Certaines textures de couche manquent à l'extraction (`T_MLS_Neut_Ceramic_Glazed_01_D`) : couleur moyenne à la place.
  - Les objets dont le mesh n'existe que dans un pak de DLC non monté resteraient en silhouette : aucun pour l'instant.

##### Toutes les armes, teinture par pièce (2026-12-14, suite)

Retour joueur : « erreur sur l'arme secondaire » (l'Archet de Halleck, une rapière, s'affichait en fusil fantôme : toute arme hors
Fosse Polaire prenait le fantôme du fusil Harkonnen), et « affecter une teinture sur une pièce, c'est possible dans le jeu ».

- **Toutes les armes en 3D, d'après le jeu** (rien n'est choisi à la main, contrairement aux tenues) : objet →
  `DT_ItemTableWeapons.WeaponStats.HandheldRef` (blueprint) → `m_DefaultModID_*` du `Default__` (carcasse, canon, chargeur,
  viseur…) → `Weapons/CDT_WeaponsAndMods` → meshes. Carcasse (SK) + modules posés sur leurs os `wpn_mod_<module>`, comme la
  page Fosse Polaire. **Les armes de mêlée passent par le même chemin** (carcasse seule, `Unique_Rapier_Frame_3`…) ;
  `DT_MeleeWeaponDataTable.m_MeleeWeaponMesh` donne le même mesh. Résultat : 194 armes sur 195, 66 modèles (107 meshes,
  ~26 Mo en LOD1), nommés `CABW_<carcasse>_<empreinte>` ou le mesh seul. La seule sans blueprint (épée de contrat
  `ContractSeronVarlinDamaSteelSword`) prend le modèle d'une arme de sa catégorie en fantôme (`fm`).
- **Les uniques partagent le modèle de leur arme de base** : 124 armes ont une teinture par défaut
  (`CDT_BaseItems.DefaultCustomization.DyePack`), qui les distingue (Chœur de Melena = Thorvald, doré comme son icône ;
  Archet de Halleck = CHOM).
- **Les armes se teignent avec les mêmes packs** : nuanciers `DA_Swatch_Wpn_<Maison>_<Melee|Ranged>_01` → même `DA_DyePack`
  que les vêtements de la maison. Une seule liste de teintures sert donc partout.
- **Teinture pièce par pièce** : barre « Teinture » = cibles *Tout · Tête · Torse · Mains · Jambes · Pieds · Arme 1 · Arme 2*
  (pastille de la teinture en cours sur chacune), puis la palette. « Tout » repeint tout et efface les choix par pièce ; une pièce
  garde son choix propre (« ∅ » = couleurs d'origine de l'objet). Cliquer une pièce sur le mannequin la prend pour cible.
  État `{tout, slots}` dans `localStorage.optim_cab_teintes` (l'ancien `optim_cab_teinte` est repris). La page résout la
  teinture de chaque emplacement et la passe dans l'entrée (`d`) ; changer de teinture rappelle `Cabine.equiper()` sans recharger
  la pièce. `Cabine.teindre()` n'existe plus.
- **Piège : matériaux partagés.** `planner_mesh.js` range un matériau par géométrie, partagé par toutes les copies : deux rapières
  identiques dans les deux mains prenaient la même teinture. `couleursDesSommets(obj, opacité, propre)` crée maintenant des
  matériaux à soi quand `propre` est vrai (cabine seulement ; le planner et la Fosse Polaire gardent le partage).
- **Onglet Armes** : filtre par classe (Fusils, Armes de poing, Fusils à dispersion, Armes lourdes, Lames), liste défilante.
- **Vérifié** (Claude in Chrome, copie locale) : rapière réelle à la place du fusil fantôme ; torse Harkonnen + arme 2 Atréides,
  le reste d'origine ; deux rapières identiques de deux teintures (matériaux distincts) ; « Tout » Ordos qui efface les choix ;
  laser et lance-flammes (réservoir) bien assemblés ; aucune erreur console.

##### Bulles qui tremblent (2026-12-14, suite)

Retour joueur : « des tremblements sur les bulles d'information des objets, quand je zoome ou quand elles se chevauchent ».
Mesuré image par image (Claude in Chrome) avant correction : en rotation et au zoom, les cartes de la cabine changeaient de
colonne d'un coup, échangeaient leurs places et sautaient de plus de 20 px en une image.

- **Côté avec hystérésis** (`majEtiquettes`, objet `PLACE` mémorisé d'une image à l'autre) : tête et torse sont ancrés pile au
  milieu de l'écran, leur carte basculait de colonne à chaque image pendant un zoom. Une carte ne change plus de colonne que si
  son ancre a passé le milieu de plus de 8 % de la largeur ; une ancre neuve dans la zone neutre va dans la colonne la moins
  remplie, et une carte de la zone neutre change de colonne si l'écart atteint 3 (il retombe à 1, pas de va-et-vient).
- **Rang avec hystérésis** : deux ancres à la même hauteur s'échangeaient la place en boucle quand les cartes se chevauchaient.
  On garde l'ordre précédent ; deux voisines ne s'échangent que si leurs ancres sont inversées de plus de 14 px.
- **Glissement** : la carte rejoint sa place en ~70 ms (`majEtiquettes(dt)`) au lieu d'y sauter.
- **Ancre fixe des armes** : l'étiquette suivait le flottement de l'arme (±2 px) et poussait ses voisines ; elle vise maintenant
  la hauteur du support.
- **Bulle de stats** (`#tip`, page entière) : elle était reconstruite à chaque mouvement de souris, image comprise ; sa hauteur
  passait par 0 le temps de l'image et elle sautait. Elle n'est refaite que si l'objet survolé change, se place à gauche ou
  au-dessus du curseur faute de place, et se masque à la molette (l'objet bouge sans mouvement de souris).
- **Vérifié** : plus aucun saut ni échange en zoom sur chaque pièce, en rotation (14 s, colonnes à 3/4) et en zoom molette ;
  la bulle garde le même contenu sur le même objet et se reconstruit sur un autre ; aucune erreur console.

##### Cabine dépliée à la première visite, puis mémorisée (2026-12-14, suite)

Essayée repliée à chaque arrivée, puis demande inverse retenue : **dépliée à la première visite, puis dans l'état où le joueur
l'a laissée** (`CAB_OPTS.repliee`, `localStorage.optim_cab`). On la déplie avec ▸ ou en cliquant son titre. **Repliée, la scène
3D n'est pas montée** (`cabMonter()` attend, appelé depuis `cabReplier()` au premier dépliage) : aucun modèle `.glb` téléchargé
pour qui la garde repliée ; le message « La 3D n'a pas pu se charger » part lui aussi du dépliage. Vérifié : première visite
dépliée (7 étiquettes) ; repliée puis rechargée = repliée, 0 modèle chargé ; dépliée puis rechargée = dépliée ; aucune erreur.

##### Combinaisons qui occupent plusieurs emplacements (2026-12-14, suite)

Retour joueur : « sur les distilles, j'ai l'impression que c'est souvent le même pantalon ». C'était le pantalon du build,
resté sous la combinaison : un set de distille n'a que 4 pièces (pas de jambes), l'essai laissait donc celles du build.

- **La règle du jeu** : `CDT_Items_Wearables.EquipableStats.EquipLocation` est un **masque de bits** (1 tête, 2 torse,
  4 jambes, 8 mains, 16 pieds). Toutes les combinaisons de distille valent **6 = torse + jambes** (24 objets), les
  combinaisons antiradiations **31 = les cinq** (4 objets) ; tous les autres vêtements n'occupent que leur emplacement.
  `build_cabine_modeles.js` exporte ces masques (`emplacements` de `tools/cabine_modeles.json`), `build_cabine.js` les
  écrit en `couvre` (autres emplacements occupés) sur les objets de `optimiseur_cabine.json`.
- **Cabine** : un emplacement couvert n'a plus de modèle ; sa carte, en retrait, dit « couvert par » et le nom de
  la pièce qui le couvre. Une pièce essayée l'emporte sur celle du build qu'elle chevauche (essayer un pantalon sur une
  distille équipée montre le pantalon sans la combinaison), comme en jeu où la dernière pièce équipée reste.
- **Optimiseur** (`appliquerCouverture()`) : l'armure du pantalon s'ajoutait à celle de la combinaison, impossible en jeu.
  Équiper une combinaison retire désormais les pièces qu'elle couvre, équiper une de ces pièces retire la combinaison
  (message « Retiré : … »), au sélecteur comme depuis la cabine (essai « et si » compris). Un build enregistré ou partagé
  qui avait les deux garde la combinaison. Dans les builds de la guilde, la variante combinaison antiradiations de
  « Labos & donjons » vide donc les quatre autres emplacements ; revenir à un autre torse rend les pièces de la référence.
- **Audit des 55 tenues affichées contre le jeu** : chaque pièce vient de la ligne Mutable que le jeu donne à l'objet. Les
  sets qui partagent un mesh (Auditeur, Rik et Convoyeurs d'eau ; Exécuteur et CHOM…) le partagent **en jeu** : ce sont des
  uniques sur le modèle d'un set de base, distingués par leur teinture par défaut. Les 313 vêtements ont un modèle ; les
  seuls matériaux de mesh non attribués sont des variantes qu'aucun objet n'utilise (paliers 1-2 de Mentat, Ginaz et
  Sœurs, variante Maas Kharet du mercenaire lourd, morceaux « _Slot » du pilleur d'épaves).
- **Vérifié** (Claude in Chrome, copie locale) : essai de la Distille de Saturnin sur un CHOM lourd = jambes « couvert par »,
  écart d'armure annoncé (−1 204) égal à l'écart réel une fois équipée (2 529 → 1 325, grèves retirées avec message) ;
  pantalon essayé puis équipé sur la distille = combinaison retirée (1 325 → 1 168, comme annoncé) ; variante
  antiradiations de « Labos & donjons » = quatre emplacements couverts (2 897 → 2 877), retour = référence et augments
  rendus ; ancien build combinaison + pantalon rechargé = pantalon retiré ; Distille isolé montre ses propres jambes ; aucune
  erreur console.

##### Le sélecteur garde sa place (2026-12-14, suite)

Retour joueur : « quand on met une tenue complète, le sélecteur revient tout au début ». Équiper redessine le sélecteur
(`renderAll` → `renderCabStrip`), et sa liste défilante repartait de zéro. `renderCabStrip()` mémorise maintenant la
position de chaque vue (onglet + filtre, `CAB_DEFIL`) et la rend après rendu ; un autre filtre a sa propre position. Même
chose pour la palette de teintures (`renderCabTeintes`). Vérifié : tenue équipée à 1 504 px de défilement = toujours 1 504 ;
liste des armes à 600 px après une arme équipée = 600 ; palette à 400 px après une teinture = 400 ; aucune erreur.

##### Couleurs fidèles au jeu (2026-12-14, suite)

Retour joueur : bleus bien plus clairs, rouges qui tirent sur l'orange, trop de rouge sur la distille de Shadrath, du rouge
sur les Convoyeurs d'eau et sur la distille de Maraqeb. Comparaison avec la vérité terrain : **les icônes du jeu**, extraites
des paks (`DuneExtract --textures`, chemins exacts lus dans `CDT_BaseItems`).
- **L'affectation des couleurs était juste.** Catégorie de couche n → couleur n du pack (enum `ETransmogPerLayerCategory`,
  1..4). Les icônes le confirment : bandeau rouge du masque de Maraqeb, liserés bordeaux des Convoyeurs, tout est dans le jeu.
- **Ce qui était faux, c'est le rendu de ces couleurs** (deux causes, mesurées) :
  1. Couches teintes divisées par la luminance moyenne de leur texture (0,17 à 0,46 pour les textures « Neut ») : elles
     sortaient 2 à 6 fois plus claires que leurs voisines non teintes, qui suivent la règle du jeu texture × teinte. D'où les
     bleus délavés. Désormais **texture × couleur pour toutes les couches** (option `--teinte-brute`, cabine seulement ; le
     planner et la Fosse Polaire gardent leur règle).
  2. Tone mapping ACES filmique (gain interne ×1,67, décale les rouges saturés vers l'orange) et lumières colorées (clé
     ambrée, contre-jour cyan, latérale orangée). Désormais tone mapping **neutre** (Khronos PBR Neutral, garde la teinte) et
     lumières **blanches**, intensités calées sur les icônes.
- **Mesure** : moyenne RVB des pixels du torse seul (fond transparent, vue de face) contre celle de l'icône du torse :

  | Tenue | Icône du jeu | Avant | Après |
  |---|---|---|---|
  | Convoyeurs d'eau | 112,114,121 | 134,126,128 | 124,123,129 |
  | Plastron achéronien | 86,83,88 | 79,65,72 | 79,71,79 |
  | Distille de Maraqeb | 82,75,68 | 108,90,71 | 77,65,52 |
  | Distille de Shadrath | 78,61,62 | 107,57,54 | 77,47,46 |
  | Distille d'autochtone | 51,45,41 | 129,112,101 | 85,76,72 |

  Luminosité désormais à ±10 % (avant : jusqu'à +150 %), teinte conservée. Arme vérifiée de même (Rite du Misr, pack CHOM :
  cuivre, coiffe orange, détails violets comme l'icône).
- **Reste** (non modélisé) : saleté, usure et motifs des matériaux (`Surface Dirt/Wear`, masques à part). La distille
  d'autochtone sort encore trop claire : son matériau porte une saleté par défaut très marquée (« Surface Dirt Override »
  noir à 80 % sur le tricot, brun sombre à 70-80 % ailleurs). Les rouges (Shadrath) restent un peu plus francs que l'icône,
  où l'usure éclaircit les arêtes. Une désaturation globale a été essayée et écartée : elle ne rapprochait pas les mesures.


##### Reliefs et verre (2026-12-14, suite)

Retour joueur, capture de la tenue Auditeur en jeu à l'appui : « c'est tout lisse, on s'y retrouve pas ». Les couleurs
étaient justes, mais rien ne dessinait les formes. Le jeu les porte dans trois textures que la cabine ignorait :
- **Relief propre de chaque pièce** (« Mesh Normal » du matériau, `T_SK_…_N`) : plis, coutures, biseaux des plaques,
  côtes du plastron. Format du jeu : relief X/Y en rouge/vert (Z à reconstruire, le bleu n'est PAS la profondeur, ≈ 127 à
  plat) et **occlusion ambiante en alpha**. Nouveau mode `DuneExtract --reliefs` : JPEG R = X, V = Y, B = occlusion,
  1024 px pour les tenues, 512 px pour les armes, dans `cabine/models/reliefs/`. Le modèle garde ses UV propres en
  `TEXCOORD_1` et le nom de sa carte (`extras.relief`) ; `planner_mesh.js` reconstruit Z et lit l'occlusion en bleu.
- **Relief des matières** (« Layer Normal » par couche : grain du cuir, tissage, caoutchouc), et « Surface Edge - Normal »
  là où le matériau lui donne une force : c'est le **matelassage en losanges** du pantalon des Convoyeurs d'eau / Auditeur
  (`T_MLS_Fabic_Neut_Quilt_Pattern_02_N`, force 2). 256 px, dans `cabine/models/couches_n/`, listés dans `couches.json`
  (`normales`) ; forces « Layer Normal Strength » du jeu (`ns`). Repère tangent tiré des dérivées (pas de tangentes).
- **Verre** : couches au préréglage `MLP_Glass_*` (visières), marquées `v` ; rendues sombres et lisses, comme le verre
  teinté du jeu (la visière de l'Auditeur était blanche, elle est noire sur l'icône).
- Vérifié dans Claude in Chrome sur l'Auditeur : matelassage visible et à l'échelle (≈ 7 losanges sur la cuisse, 5-6 en jeu ;
  « Surface Edge - Tiling Bias » 0,9 non appliqué), biseaux éclairés du bon côté, visière noire, aucune erreur.
- Les bleus clairs du jeu sont justes : les icônes de l'Auditeur (teinture Kenola) ont les mêmes ; l'écran de personnage du
  jeu est simplement plus sombre.
- Poids : 19 Mo de reliefs de pièce (148 tenues, 10 armes) + 0,7 Mo de reliefs de matière ; chargés pièce par pièce, seulement pour
  ce qui est affiché (~1 Mo pour une tenue complète). Les armes ont rarement un « Mesh Normal » dans le jeu (vide sur la
  plupart) : elles gardent le relief des matières. Chemins du jeu à la casse fausse (« textures » au lieu de « Textures »,
  distilles CHOAM et Convoyeurs) retrouvés sans tenir compte de la casse.
---

### Retours de Soirée — Épice (`epice/debrief.html`)
Outil de **préparation, débrief et analyse** des sorties de récolte d'épice en zone PvP (doctrine 100 % aérienne, « personne au sol »). Quatre onglets : **Organisation**, **Manuel de combat**, **Retour joueur**, **Admin**.

- **Organisation** (tout membre connecté) : menu déroulant des raids (page vide par défaut, auto-affichage du raid en préparation s'il existe) → composition en **lecture seule**. Distingue **« sur le terrain »** (rôles + placement) et **« groupes en jeu »** (groupes de **max 4** = ce que chacun voit sur la carte). Boussole cardinale pour la Défense, badges CS/CDR/CP. Un raid clôturé n'apparaît plus comme actif mais reste consultable.
- **Manuel de combat** : briefing de guilde basé sur le script lu par le CS avant chaque sortie (doctrine récolte, checklist matériel, chaîne de commandement, callouts, scénarios JAUNE/ORANGE/ROUGE, protocole d'urgence). Bloc **« Ce soir »** en tête de page : CS/CDR/CP et consignes particulières affichés **en direct** depuis la compo de la sortie active (remplis dans Admin → Assignation, pas de double saisie). **Page éditable directement** (organisateurs) : bouton « ✎ Modifier cette page » → texte modifiable en place (`contenteditable`), « 💾 Enregistrer » (persisté serveur, visible de tous) / « ✕ Annuler » / « ↺ Réinitialiser » (revient au contenu par défaut livré dans le code).
- **Retour joueur** : le joueur **choisit son pseudo** dans la liste des participants, note la soirée (cristaux + 4 axes) et coche points positifs / points noirs. **Un seul retour par pseudo, modifiable tant que la soirée n'est pas clôturée.**
- **Admin (organisateurs)** : composition d'équipes (commandement + **briefing du soir** en texte libre, récolte, défense cardinale, groupe à distance non plafonné, **groupes en jeu** pré-remplissables), cycle de vie de la sortie (créer / clôturer / supprimer / réinitialiser la compo), synthèse des retours (moyennes par axe, points forts/faibles) et **analyse IA** (proxy `api-gemini.php` → Gemini) au format structuré, **sauvegardée et consultable** dans l'historique.
- **Rôle Défenseur CAC retiré** (plus rentable de mettre un CAC dans le transporteur) et **Formation Faucon désactivée** (mécanique de montage à deux sur un orni retirée du jeu, liée à un exploit qui pourrait revenir — code gardé derrière `FAUCON_MODE_ENABLED = false` dans `debrief.html`, y compris côté bot Discord `discord_sortie.php` où le poste reste listé pour l'affichage mais n'est plus proposé à l'inscription). Les anciens raids qui portaient ces rôles restent lisibles tels quels dans Organisation / Historique.
- **Rôle Pilote Ornithoptère + CaC** (patrouille uniquement) : option supplémentaire à côté de « Patrouilleur » dans le select Retour joueur, toggle « ⚔ CaC » par pilote dans le builder d'assignation (Groupe à distance), affiché en lecture seule dans Organisation/Historique. Coexiste avec « Patrouilleur » (ne le remplace pas). Poste équivalent ajouté au menu d'inscription du bot Discord (`discord_sortie.php`, `pilote_orni_cac`).
- **CaC en Défense Rapprochée** (2026-07) : chaque cardinal (Nord/Sud/Est/Ouest) a aussi un bouton `⚔ CaC` identique à celui de la patrouille — même bascule « Pilote Ornithoptère + CaC ». Affiché dans le builder ET la vue Organisation (badge ⚔ sur la boussole).
- **Seconde escouade de Défense Rapprochée** (2026-07) : le modèle `defense` passe d'un objet fixe à 4 cardinaux à un **tableau d'escouades** de 4. Bouton **« + Ajouter une escouade Défense Rapprochée »** désactivé (avec infobulle) tant qu'il n'y a pas 2 groupes Récolte — actif dès qu'une 2e récolte est présente, c'est ce qui justifie une 2e vague de défenseurs. Chaque escouade a sa propre boussole dans Organisation, est retirable indépendamment, et alimente un groupe distinct dans « Groupes en jeu ». **Rétrocompat** : les anciennes sorties (`defense` en objet unique, sans `cac`) sont migrées automatiquement à la lecture, côté JS (`normalizeCompo`) comme côté PHP (`roster_from_assign`). La condition « formation minimale réunie » ne regarde que la 1re escouade — la 2e reste optionnelle.
- **Orni Assaut Défense Transporteur + Orni Scout** (2026-07-28) : deux nouveaux rôles orni. **Assaut** (`orni_assaut`) — pilotes attribués par le CDR pour verrouiller l'espace autour du transporteur en vol, distribué **uniquement côté admin** (jamais dans le menu Discord, cf. `POSTES_SELECTABLE` sans lui) ; sous-bloc `assauts[]` dans chaque escouade Défense Rapprochée, sous-titre vert distinctif dans la vue Organisation. **Scout** (`orni_scout`) — reconnaissance/diversion poussée plus loin que la patrouille, **sélectionnable sur Discord ET côté admin** ; nouveau bloc « 👁️ Repérage — Scouts » entre le groupe à distance et les groupes en jeu. **Groupes en jeu** : le prefill regroupe le transporteur avec Assauts > Scouts > Moiss (ordre de priorité, cap à 4) ; si Assauts+Scouts saturent, la Moiss part **isolée en fin de liste**. Chaque groupe porte un `label` (« Groupe transporteur », « Défense rapprochée », « Patrouille », « Repérage »…) affiché sous « Groupe N » en vue joueur, à côté du numéro en admin. La vue Organisation ordonne les blocs du plus près au plus loin (Défense → Patrouille → Scouts).
- **Édition Manuel de combat — sections indépendantes + toolbar de mise en forme** (2026-07-28) : chaque enfant direct de `#sop-editable` devient individuellement `contenteditable` (au lieu du conteneur global) → plus de fusion accidentelle en supprimant une ligne, les puces CSS `▸` restent stables tant que la structure `<ul><li>` n'est pas cassée. Toolbar sticky avec Gras / Italique / Titre / Sous-titre / ¶ Texte / Liste + **6 couleurs du thème** (doré, blanc, rouge, vert, jaune vif, marron doré) et bouton « ✕ Format » qui nettoie tout d'un clic. Utilise `document.execCommand('styleWithCSS'+'foreColor')` → produit du `<span style="color:…">` propre. Les attributs `contenteditable` sont retirés avant `save_sop_content` pour ne pas polluer le fichier persisté.
- **Briefing du soir — paste Discord intelligent + rendu Markdown** (2026-07-28) : le collage depuis Discord lit maintenant en priorité `clipboardData.getData('text/html')` et reconvertit la structure (`<h2>`, `<ul><li>`, `<strong>`, `<img alt="🛡️">`…) en Markdown propre. Les émojis Discord (remplacés par des `<img>` Twemoji dans le HTML de la clipboard, même pour les émojis Unicode standards) sont récupérés via l'attribut `alt`. Fallback plain : strippe le « > » de blockquote et normalise les NBSP. Rendu côté « Ce soir » du Manuel de combat via `mdToHtml()` (déjà utilisé par l'analyse IA) : titres en accent doré + border-bottom, puces `▸` du thème, gras coloré. CSS `.sop-live-notes-body`.
- **Robustesse « Ce soir »** (2026-07-28) : `get_assign` a un **fallback** sur la sortie la plus récente encore ouverte quand `soiree_active` est null (arrivait après une suppression de la sortie vedette — corrigé aussi dans `delete_sortie` qui promeut désormais la plus récente ouverte, comme `close_soiree` le fait déjà). Le Manuel de combat affiche le titre + un message d'attente même si la compo n'est pas encore attribuée, au lieu de renvoyer « Aucune sortie en préparation » alors qu'il y a bien une sortie ouverte.
- **Multi-sorties en parallèle** : plusieurs sorties peuvent être **ouvertes en même temps** (la création n'archive plus les autres). L'onglet **Assignation** a un **sélecteur de sortie** (`open_sorties`) : l'**admin** voit/assigne **toutes** les sorties ouvertes, un **organisateur** uniquement **les siennes**. `list` / `save_assign` / `close_soiree` ciblent une sortie par `sid` (vérif ouverture + créateur côté serveur). Clôture **par sortie** (bouton « Clôturer cette sortie » dans l'Assignation ; le bouton d'en-tête clôture la sortie « vedette » = `soiree_active`). **Réouverture** (`reopen_sortie`) : bouton **« ↻ Rouvrir »** sur une sortie archivée de l'Historique → elle redevient *ouverte* et *vedette* (assignation + retours de nouveau possibles), admin = toutes, organisateur = les siennes — évite toute édition manuelle de `debriefs.json`. Le **Retour joueur** reste sur la sortie vedette (la plus récente non clôturée).
- **Rôles** (auth serveur par session — voir *Authentification*) : *consultation* = membre connecté ; *organiser* = **admin OU organisateur** (pseudo listé dans `epice/data/organizers.json`, géré par les admins via le sous-onglet « Organisateurs » — **sélecteur de comptes connus**, plus de saisie libre) ; un organisateur ne peut **assigner / clôturer / supprimer** que **ses propres** sorties.
- Stockage JSON (`epice/data/debriefs.json`) ; clé Gemini hors Git (`epice/config.php`) ; protection compo : édition possible uniquement si une soirée est ouverte.

#### Base avancée et assaut cardinal (2026-09-13)

- **Inscription Discord épice** : poste `base_avancee` « Équipe Base avancée — Génie et appui lourd ». L’encart et la description du choix précisent : **1 constructeur pilote de buggy + 1 pilote de buggy. 2 buggys roquettes à fournir.** Le sous-fief disponible est rappelé séparément dans l’encart. Ce poste commun recueille les volontaires, l’organisateur distribue les deux fonctions sur le site. Les autres activités restent inchangées.
- **Assignation** : bloc optionnel `base_avancee` (`active`, `constructeur`, `buggy`, `sous_fief`, `patrouilleurs[2]`). Les deux patrouilleurs sont sélectionnés parmi ceux du groupe à distance et conservent leur rôle tactique ; ils rejoignent les deux buggys dans un même groupe en jeu. Le **Chef de base (CB)** (`commandement.cb`) est un membre de ce groupe, peut cumuler un autre commandement et apparaît dans Organisation, Historique et « Ce soir ». Il est traité **exactement comme CS/CDR/CP** : son pseudo compte comme déjà posé (il n'est plus reproposé dans les autres rôles), et les champs Commandement comme les Groupes en jeu continuent de proposer des joueurs déjà affectés — c'est le principe même du cumul.
- **DR** : `assaut` est une propriété de chacun des quatre cardinaux, indépendante et cumulable avec `cac`. Au moins un assaut est demandé. Il intervient au retrait suite à une attaque pour s’interposer entre les tirs et le transporteur. Les anciens `defense[].assauts[]` restent lisibles et modifiables mais aucun nouveau pilote séparé n’est ajouté par l’interface.
- **Groupes en jeu** : `raid-groups.js` préremplit Récolte = Transporteur + Moissonneur + Scout + un Assaut cardinal ; Base = Constructeur/pilote + second pilote buggy + deux patrouilleurs désignés. Les trois autres cardinaux restent dans un groupe DR. Une personne est placée une seule fois en jeu, tous les renforts sont conservés et répartis par quatre. Avec plusieurs récoltes, assauts et scouts sont pris dans l’ordre d’assignation ; les groupes restent ajustables à la main. Aucun plafond de dix joueurs.
- **Préparation** : le bandeau distingue les postes Récolte/DR manquants des autres points à vérifier ; une alerte Base avancée ne présente plus la Récolte/DR comme incomplète. Signalements du sous-fief non confirmé, du chef de base manquant, de patrouilleurs absents/dupliqués et des groupes incomplets ou incohérents. **Tant qu'aucun groupe en jeu n'est pré-rempli** — l'état normal en cours de préparation — une seule ligne le dit ; une fois les groupes commencés, les joueurs restés dehors sont listés **sur une ligne unique**, pseudo tel qu'il est saisi. Sans cela la vue Organisation, que tout le monde lit, se couvrait d'une alerte rouge par personne. Une compo en cours peut être sauvegardée. Les anciennes compositions n’appliquent pas rétroactivement ces exigences ; une nouvelle sauvegarde inscrit `tactical_version: 2`.
- **Manuel personnalisé préservé** : le bloc Base avancée est ajouté **après** le contenu enregistré, jamais à sa place. Marqueur `data-sop-block="base-avancee"` pour éviter les doublons ; le bloc reste éditable/sauvegardable avec le mécanisme existant, sans écriture automatique dans `sop_content.json`. Le reste du manuel, les axes du questionnaire et le prompt IA sont conservés. Deux rôles Base avancée sont ajoutés au choix du retour joueur ; leurs membres sont inclus dans le roster serveur.
- **Déploiement ciblé `/v2` d’abord** : `epice/debrief.html`, `epice/raid-groups.js`, `epice/data-api.php`, `epice/discord_sortie.php`. Charger le nouveau JS avant la page HTML, puis Ctrl+F5. Ne jamais envoyer `epice/data/` ni les configurations. Pas de réenregistrement de la commande : le menu est construit à chaque rendu d’encart. Un ancien post reçoit le nouveau choix lors de sa prochaine interaction (ou Modifier puis Enregistrer). Aucun envoi Discord n’a été effectué par les tests locaux.
- **Vérification** : `node --test epice/raid-groups.test.cjs`, syntaxe des scripts de page, `php -l` sur les deux fichiers PHP ; contrôle local du préremplissage et des sauvegardes composition/manuel. Le HTML public a été comparé au dépôt avant modification ; le manuel personnalisé a été lu dans le navigateur connecté.

#### Bot Sorties Discord (`epice/discord_sortie.php`)

##### Rally — inscription par créneaux (2026-09-19) — ✅ EN PROD

> ⚠ **Le menu ne répondait pas, et le handler n'y était pour rien.** `discord_interactions.php` route les interactions vers les handlers via une **liste blanche de préfixes de `custom_id`** ; `creneaux:` n'y figurait pas, donc le dispatcher répondait **400** et `epice/discord_sortie.php` n'était jamais inclus. Symptôme trompeur : Discord affiche « n'a pas répondu à temps » et **le journal du handler reste vide**, ce qui envoie chercher un plantage là où aucun code n'a tourné. Deux corrections : le préfixe ajouté, et un **filet** qui route vers `sortie` tout `custom_id` finissant par un id de sortie (`/:sortie_\d+$/`), pour qu'un futur composant ne retombe jamais dans ce piège. Le diagnostic a coûté trois allers-retours parce que le `custom_id` n'était journalisé que pour les modals (type 5) — il l'est désormais pour les composants (type 3) avec les valeurs choisies.


Né d'un besoin concret : organiser une récolte d'épice de **8 h à 16 h** et savoir *avant* le jour J si c'est tenable. La coche ✅/❌ d'un message classique dit **combien** de monde vient, jamais **quand** — or personne ne tient huit heures d'affilée et tout le monde tourne.

- **Rien à saisir de plus.** Trois durées longues s'ajoutent au formulaire (`6`, `8`, `10` h). Dès que la durée atteint **`RALLY_SEUIL_H` = 6 h**, `creneaux_sortie()` découpe la sortie en blocs de **`RALLY_BLOC_H` = 2 h** à partir de l'heure de début. Sous ce seuil, **rien ne change** : ni menu, ni tableau. Heure ou durée illisible → aucun créneau, la sortie reste une sortie classique.
- **Le choix d'un poste ouvre un MODAL qui réclame les créneaux** (`sortie_creneaux_modal()`), obligatoires (`required: true`, `min_values` 1). C'est le seul moyen de **garantir** qu'un inscrit d'un rally a déclaré ses disponibilités : deux composants d'un message sont des interactions **indépendantes**, Discord ne sait pas « valider l'un seulement quand l'autre est saisi ». Un modal se soumet d'un bloc, et poste + créneaux sont enregistrés ensemble.
  - **Bénéfice secondaire décisif** : un modal est construit **pour un joueur**, pas pour le message — ses créneaux déjà cochés y sont donc **pré-sélectionnés** (`default: true`). Un menu d'encart, partagé par tout le monde, en est incapable. Pour modifier ses créneaux, on re-choisit son poste et le modal se rouvre pré-coché.
  - `custom_id` = `creneauxmodal:<poste>:<id de sortie>` : il **finit par l'id de sortie**, donc le filet de routage de `discord_interactions.php` le reconnaît sans qu'on ait à lui ajouter un préfixe (c'est exactement ce pour quoi ce filet a été posé). Le poste ne contient jamais de `:`, le découpage est donc sans ambiguïté.
  - **`modal_values()` ne renvoie que la PREMIÈRE valeur** d'un composant — suffisant pour les listes simples du formulaire de sortie, mais ça perdrait trois créneaux sur quatre. D'où `modal_values_multi()`.
  - Le menu « Mes créneaux » **a été retiré de l'encart** : il permettait de s'inscrire à un poste sans jamais déclarer ses disponibilités, soit exactement ce qu'on veut empêcher. `handle_creneaux()` reste en place pour les encarts **déjà publiés**, qui portent encore l'ancien menu. L'encart redescend à **3 rangées de composants** sur les 5 autorisées.
- **Tableau de couverture en tête de l'encart**, avant les listes de noms, en bloc de code pour rester aligné :

  > ✅ **08–10** · 7 présents — complet
  > ⚠ **10–12** · 6 présents — manque 2 pilotes
  > ⚠ **12–14** · 4 présents — manque moissonneur, 3 pilotes
  > ✖ **14–16** · 1 présent (+1 ?) — manque transporteur, moissonneur, 3 pilotes

  ⚠ **Ne pas remettre ça dans un bloc de code.** Trois essais perdus à vouloir aligner des colonnes en chasse fixe : trop long (68 caractères, ça passait à la ligne et l'alignement s'effondrait), puis trop cryptique (`manque M·3P`, illisible sans légende), puis encore trop long (45 caractères). La largeur utile d'un champ d'encart tourne autour de **41 caractères** sur un client de bureau et bien moins sur téléphone — c'est un combat perdu d'avance. En **texte courant**, une ligne trop longue se replie proprement : il n'y a plus de colonnes à casser, les noms de rôles tiennent en toutes lettres, et le symbole de tête (✅ complet / ⚠ il manque peu / ✖ moins de la moitié de l'effectif) suffit à balayer les créneaux du regard.

  ⚠ **Un champ d'encart Discord est ÉTROIT.** Le premier jet écrivait « manque transporteur, moissonneur, 4 pilotes » en toutes lettres avec une barre de progression : au-delà d'une trentaine de caractères la ligne passe à la ligne et l'alignement du bloc de code s'effondre — illisible, surtout sur mobile. D'où les initiales et le format `présents/minimum`, qui tiennent en **30 caractères au pire**. Le titre du champ résume : « ⏱️ Couverture — 1 créneau complet sur 4 ». Tout le monde voit le trou de midi **avant** samedi et quelqu'un peut décaler sa pause.
- **Chacun relit ses propres créneaux dans l'encart**, **derrière son nom** dans les colonnes de postes : `• Abarrach · 08–12`. **Arbitrage de la cheffe de guilde**, qui lit cet encart plus souvent que quiconque : la couverture répond à *« est-ce que ça tient »*, les colonnes répondent à *« qui est là »* — mélanger les deux brouillait les deux. C'est le **seul endroit possible** — un menu déroulant Discord appartient au message, pas au lecteur, donc il ne peut pas être pré-coché différemment pour chaque personne. Sans ça on coche et on ne sait plus ensuite ce qu'on a mis.

  > ⚠ **08–10** · 5 présents — manque 1 pilote
  > *Abarrach, Lorhelyne, Bahlor, Desta, Merlin*
  > ⚠ **12–14** · 3 présents — manque transporteur, moissonneur, 1 pilote
  > *Bahlor, Neuroch, Merlin*
  >
  > 🚚 **Transporteur (1)** · 🦅 **Pilote Ornithoptère (4)**
  > • Abarrach · 08–12 · • Bahlor · 08–16 · • Desta · 08–10, 14–16 · • Merlin

  **Les deux lectures coexistent**, et la redondance est assumée : le verdict répond à *« est-ce que ça tient »*, les présents juste en dessous à *« qui est là »*, et la plage derrière chaque nom à *« qu'est-ce que j'avais coché »*. Trois questions posées à trois moments différents — et l'organisateur ne veut pas dérouler l'encart pour savoir qui couvre midi. **Garde-fou de longueur** : un champ d'encart plafonne à 1024 caractères et un message rejeté l'est *en entier*, donc le budget de noms par créneau est **adaptatif** (`900 / nb_créneaux − 80`), tronqué en « … +N » au-delà. Mesuré à 25 inscrits partout : 823 octets sur 4 créneaux, 789 sur 5, 755 sur 6. ⚠ `strlen()` et **jamais `mb_strlen()`** — pas de mbstring sur ce serveur.

  **Trois formes essayées avant d'en arriver là**, et chaque échec vaut d'être noté :
  1. *Plage derrière chaque nom* — jugée trop chargée à l'essai : ces colonnes sont `inline`, donc larges d'un tiers d'encart, et une plage non contiguë y passe à la ligne. **On ne peut pas élargir un encart** (la largeur appartient au client Discord) ; le seul levier est `inline`.
  2. *Champ pleine largeur groupé par plage* (`08–12 · Abarrach, Desta`). Plus court dans les cas favorables mais **non borné** : avec quatre blocs il existe **quinze combinaisons**, donc douze inscrits pouvaient produire douze lignes.
  3. *Présents listés sous chaque ligne de couverture.* Borné, mais mélangeait deux questions dans un même champ.

  **Forme retenue : 1 + 3 ensemble**, sur arbitrage de la cheffe de guilde puis de l'organisateur. La forme 1 est chargée dans l'absolu, mais `creneaux_resume()` fusionne les blocs consécutifs et le cas courant (« je suis là le matin ») tient en sept caractères : `· 08–12`. Le vrai enseignement est ailleurs — **ce sont les gens qui lisent l'encart tous les jours qui tranchent une question de lisibilité**, pas le raisonnement sur la largeur des colonnes. Les blocs consécutifs sont **fusionnés en plages** (`creneaux_resume()`) parce que les gens pensent en tranches continues (« je suis là le matin »), pas en blocs de deux heures : `[0,1]` → `08–12`, `[0,1,2,3]` → `08–16`, `[0,3]` → `08–10, 14–16`. Un index hors plage (durée raccourcie depuis) est ignoré silencieusement. Rien d'affiché quand rien n'est déclaré — l'absence vaut « disponible partout », inutile de l'écrire sous chaque nom.
- **Règle de viabilité** : celle de la formation minimale du site — **1 transporteur + 1 moissonneur + 4 pilotes d'ornithoptère**. Volontairement simple ; l'organisateur arbitre avec les inscrits. Un « Présent (poste à définir) » compte dans l'effectif mais **ne comble aucun poste**.
- **Une inscription sans créneau déclaré compte dans TOUS les blocs.** Un joueur qui ne précise rien est réputé disponible : le faire disparaître des colonnes donnerait une couverture faussement catastrophique, et ça rend la fonction rétrocompatible avec les inscriptions existantes.
- ⚠ **Les créneaux sont stockés en INDEX** (`signup.creneaux = [0,2,3]`), pas en horaires absolus. Conséquence à connaître : si l'organisateur **modifie l'heure de début** après des inscriptions, les blocs se décalent avec la sortie et chacun garde « le 1ᵉʳ bloc, le 3ᵉ… » plutôt que « 8 h–10 h ». Si la durée **raccourcit**, les index hors plage sont simplement ignorés. C'est le comportement le moins surprenant dans le cas courant (décalage global d'une sortie), mais il faut le savoir avant de déplacer un rally de 8 h à 10 h.
- Vérifié sur banc : découpage (8 h → 4 blocs, 7 h 30 → dernier bloc tronqué à 14–15, passage de minuit 22–00/00–02), cas limites (heure vide, durée vide, durée courte → 0 créneau), et rendu du tableau sur un jeu d'inscriptions réaliste.

##### Grille joueurs × créneaux, côté site (`epice/debrief.html`, onglet Assignation)

- **En tête du builder d'assignation**, avant le Commandement : sur un rally, « qui est là à quelle heure » conditionne toutes les affectations en dessous. **Chaîne vide hors rally** — une sortie de 4 h n'affiche rien, aucune case à décocher, aucun réglage.
- **Une ligne par inscrit, une colonne par bloc de 2 h.** L'encart Discord répond à *« est-ce que ça tient »* ; la grille sert à préparer les **relèves**, donc il faut le tableau entier d'un coup d'œil — qui part à midi, qui arrive à 14 h. Deux lignes de pied reprennent l'**effectif** et le **verdict** avec les seuils exacts de l'encart, pour que les deux ne se contredisent jamais sur la même sortie.
- **Lecture** : `✓` créneau coché · `·` pas disponible · `○` aucun créneau déclaré (compté partout, cas des inscriptions antérieures au mode rally) · ligne grisée en italique = « peut-être » · les absents ne figurent pas. Tri par poste (l'ordre des clés de `POSTE_SHORT`) puis par pseudo, pour que transporteur et moissonneur — les deux postes qui bloquent un créneau — soient toujours les deux premières lignes.
- ⚠ **`creneauxSortie()` / `creneauCouverture()` sont un MIROIR JS de `discord_sortie.php`**, et c'est signalé dans le code. `data-api.php` ne peut pas inclure `discord_sortie.php` : c'est un endpoint qui **s'exécute au chargement**. Si le découpage change côté Discord — `RALLY_SEUIL_H`, `RALLY_BLOC_H`, `RALLY_MINIMUM`, la formation minimale — il faut le changer **aux deux endroits**, sinon l'encart et la grille disent deux choses différentes sur la même sortie, ce qui est pire que pas de grille du tout.

  **Garde-fou : `node epice/creneaux_parite.test.cjs`.** Il confronte les deux implémentations sur **154 cas** (14 horaires × 11 tablées) et compare les sorties JSON. Trois choix de conception valent d'être expliqués :
  - **Il ne contrôle pas « les deux fichiers ont-ils été modifiés »** mais « répondent-ils la même chose ». Un contrôle de co-modification hurlerait à chaque virgule déplacée et finirait désactivé ; celui-ci ne rougit que sur une vraie divergence de comportement.
  - **Il relit les constantes `RALLY_*` DANS `discord_sortie.php`** au lieu de les redéfinir. Un bouchon qui impose ses propres valeurs resterait vert en mentant pendant qu'on change `RALLY_BLOC_H` en production.
  - **Sans `php` dans le PATH, il échoue** au lieu de passer en silence. Un garde-fou qu'on ne voit pas s'éteindre ne garde rien. Le bouchon PHP est écrit dans le dossier temporaire, **jamais déposé dans `epice/`** : un fichier qui évalue du code extrait n'a rien à faire dans un répertoire servi par nginx.

  **Vérifié par mutation** : huit sabotages (les trois constantes d'un côté puis de l'autre, la formation minimale des deux côtés, un `manques.push` supprimé, une fonction PHP renommée, le repère d'extraction JS déplacé) font tous rougir le test ; l'arbre intact le laisse vert.

  **Il a trouvé un vrai écart dès le premier lancement** : `cr.map(Number)` côté JS contre `array_map('intval', …)` côté PHP. Sur un index illisible, PHP rend `0` (donc « présent au premier créneau ») et `2` sur `« 2x »`, là où `Number()` rend `NaN` et fait disparaître la personne de la grille. Corrigé côté JS — le PHP fait foi, c'est lui qui écrit les données. Inatteignable depuis Discord, qui n'envoie que des index propres, mais c'est exactement le genre d'écart de lecture qu'on ne trouve pas à la relecture.
- **Aucun changement d'API** : `data-api.php` renvoyait déjà la sortie entière (`signups[].creneaux` compris) ; seul `loadAssignSortie()` la retenait à moitié. Un `currentSortie` global suffisait.
- **`POSTE_SHORT` a été hissé** hors de la fermeture `rosterPop` pour servir aux deux. Un catalogue en deux exemplaires finit toujours par diverger — celui des jeux en comptait cinq, et trois pannes silencieuses.
- Vérifié sur banc (22 assertions) : découpage, couverture, tri, absents exclus, « peut-être » marqués, `○` partout pour un inscrit sans créneau, hors-rally vide, aucun inscrit. Rendu réel contrôlé au navigateur en 4 et 5 colonnes, et à 375 px de large (le tableau défile horizontalement dans `.cren-wrap` au lieu de casser la page).

##### Une compo PAR CRÉNEAU (2026-09-19) — ✅ EN PROD

Une journée de 8 h n'a pas une composition, elle en a quatre : c'est le sens même d'une relève. **On clique une tranche, on obtient la compo de cette tranche.**

- **La tranche EST le sélecteur.** Pas d'onglets en plus : les en-têtes de colonnes de la grille de disponibilités deviennent cliquables, la colonne active est teintée et un `•` signale les créneaux déjà composés. On voit donc *qui est disponible* et *quelle relève on est en train d'écrire* au même endroit. Une barre sous la grille rappelle le créneau affiché — sans elle on édite 14–16 en croyant travailler sur le matin.
- **Un créneau jamais ouvert REPREND le dernier créneau composé** (`basculerCreneau`), par copie profonde et jamais par référence. Une relève se règle en changeant deux ou trois noms ; ressaisir quatre compos complètes pour une journée aurait condamné la fonction. Un bouton `⟲ Recopier <créneau précédent>` permet de resynchroniser après coup, avec confirmation puisqu'il écrase.
- **Un seul enregistrement pour tous les créneaux.** `saveAssign()` envoie la carte entière. Enregistrer créneau par créneau perdrait le travail de celui qu'on vient de quitter, et sur une journée on passe son temps à les comparer.
- ⚠ **Stockage volontairement ASYMÉTRIQUE.** Le créneau 0 — et toute sortie qui n'est pas un rally — reste dans `sortie.assignation` ; les suivants vont dans `sortie.assignations` (`{"1": compo, "3": compo}`). Deux raisons, et il ne faut pas « ranger » ça plus tard : les lecteurs historiques (Manuel de combat, historique, `a_compo`, participants) n'ont **rien** à apprendre sur les rallys, et chaque compo n'est stockée **qu'à un endroit**. Recopier le créneau 0 des deux côtés pour faire symétrique rouvrirait exactement la classe de divergence qu'on traque partout ailleurs.
- **Les participants sont l'union des créneaux** (`roster_from_sortie`). Sans ça, quelqu'un qui n'a joué que de 14 h à 16 h serait absent de la liste déroulante et ne pourrait pas déposer son retour.
- ⚠ **Un client d'avant le déploiement ne détruit pas les relèves.** Une page laissée ouverte depuis la veille n'envoie que `assignation` ; `apply_compos()` met alors à jour le créneau 0 **sans toucher** à `assignations`. Sinon un onglet oublié effacerait la journée d'un organisateur.
- **Côté joueur** (onglet Organisation) : une rangée de boutons de tranches, et un créneau non composé **hérite** du dernier composé avec la mention « Même disposition qu'à 08–10 » plutôt qu'un « non défini » trompeur. La **grille de disponibilités reste côté admin** — un joueur n'a pas à savoir qui a coché quelles heures (cf. la doctrine « pas de flicage »).
- Vérifié sur banc : `node epice/compos_creneaux.test.cjs` — 9 assertions couvrant le rangement, la disparition des relèves retirées, le créneau vide non persisté, le vieux client inoffensif, la lecture par créneau, l'union des participants, la copie vers l'avant (et son indépendance : modifier la relève ne remonte pas sur l'original) et l'héritage côté joueur.
##### Relevé de présence et partage de la récolte (2026-09-25) — ✅ EN PROD

> **Première vraie journée : le rally du 2026-09-26, 10 h → 20 h, 9 récoltants, 1 902 253 de sable partagés.**
> Trois pannes, toutes de PERMISSIONS Discord, toutes réglées en cours de route :
> - **Le salon écouté était le mauvais** (Général au lieu de DD farm) **et le bot n'y avait pas accès** — 403 journalisés toutes les 30 min depuis 01:02, découverts à 10:38. Deux demi-heures perdues, rattrapées à la main. Le relevé vérifie désormais le salon au démarrage et nomme la cause ; avant, les trois erreurs possibles (identifiant erroné, salon textuel, autre serveur) donnaient le même « 0 présent » muet.
> - **La publication a échoué** sur *activités-discussion* : le bot ne voyait pas le salon (« Missing Access »). Le message d'erreur reprend maintenant ce que Discord répond.
> - **Un trou de 12:30 à 13:30** qui n'en était pas un : le salon était vide à l'heure du déjeuner, et une demi-heure sans personne n'est pas écrite. C'est voulu — la remplir donnerait des points pour du temps que personne n'a passé. L'outil de rattrapage pose la question au lieu de crier à la panne.
>
> **Ce que la journée a appris** : une panne qui ne se signale que dans un fichier journal n'est pas signalée. L'alerte Discord en cas d'échec du relevé reste à faire, et elle aurait fait gagner huit heures.

Sur une sortie longue (**6 h et plus** ; une soirée ordinaire reste à parts égales, cf. « Partage de la soirée épice »), la récolte ne se partage plus à parts égales : **un relevé toutes les 30 minutes dans le salon vocal, présent = 1 point**, et la récolte se divise par le total des points. La valeur d'un point est donc indifférente au nombre de participants — propriété nécessaire quand l'effectif change à chaque demi-heure, et c'est elle qu'on a promise à la guilde.

- **`epice/rally_presence.php`** — cron toutes les 30 min. Pour chaque sortie **ouverte dont la fenêtre horaire couvre l'instant**, il note qui est dans le salon vocal et enregistre un tick (`presence.ticks["2026-09-26T08:30"] = [ids]`).
- ⚠ **Pourquoi c'est si contourné** : notre bot est un endpoint HTTP d'interactions, **pas** un bot connecté à la gateway — aucun événement temps réel, donc impossible d'« écouter » les entrées/sorties du salon. Et Discord n'expose en REST que l'état vocal d'**un** utilisateur (`GET /guilds/{g}/voice-states/{u}`), jamais la liste des occupants d'un salon. Il faut donc une liste de candidats et les interroger un par un.
- **Candidats** : les membres de la guilde (`GET /guilds/{g}/members`), ce qui couvre les **visiteurs** non inscrits — mais cela demande l'intent privilégié **« Server Members »**, à activer dans le portail développeur. À défaut, repli sur les inscrits de la sortie, et **l'échec est journalisé** : sinon on croirait relever tout le monde en ne voyant que les inscrits.
- **Le fichier est relu SOUS VERROU** avant écriture : `debriefs.json` est partagé avec le site et le bot, réécrire la copie chargée trente secondes plus tôt effacerait une inscription arrivée entre-temps.
- **Écran d'admin** (onglet Assignation, sous la grille des créneaux) : grille joueurs × demi-heures, **cliquable pour corriger**, bouton ✕ pour retirer un visiteur, saisie du volume, calcul, puis publication Discord. Colonne Points en 2ᵉ position et colonne Joueur en `position:sticky` — avec 16 demi-heures le tableau défile, et ce sont les deux colonnes qu'on ne doit jamais perdre.
- ⚠ **Le navigateur ne calcule JAMAIS les parts.** Il envoie la grille corrigée, le serveur renvoie les parts (`parts_presence()` dans `data-api.php`). C'est le seul chiffre du portail qui se traduit en ressources dans une poche : il n'existe qu'à un endroit, et l'écran comme le message Discord le lisent de là. Un miroir JS aurait été le troisième du lot, après celui des créneaux.
- **Aucun reste** (2026-12-24) : la récolte est distribuée à l'unité près. L'ancien arrondi à la centaine, avec reliquat au pot commun, est supprimé.
- **Aucun prélèvement** : ornis, roquettes et buggys restent à la charge de la guilde, par dons ou sorties dédiées. Décision de l'organisateur.

**Vérifié sur banc** — `php epice/parts_presence.test.php`, 25 assertions. Deux défauts trouvés là et invisibles à la relecture :
- **Un joueur listé deux fois dans le même tick comptait double.** Le relevé et la sauvegarde dédoublonnent déjà, mais la fonction qui distribue des ressources ne doit dépendre de la propreté de personne.
- **Le message Discord dépassait les 2000 caractères** avec 40 pseudos longs — et un message trop long est rejeté **en entier**. Première correction : plafond à 40 lignes (insuffisant). Deuxième : budget fixe de 1750 (insuffisant aussi, il ignorait le poids de l'en-tête et des caractères multi-octets, `─` et `…` pesant 3 octets). **Le budget se mesure, il ne s'estime pas** : `1900 - strlen(en-tête) - strlen(pied)`.

La fenêtre horaire et le découpage en demi-heures sont vérifiés à part (12 assertions) : une journée de 8 h donne exactement 16 ticks, `08:29` tombe dans le tick `08:00`, une durée `6h30` finit à 02:30 le lendemain, et une date en texte libre (ancien format « Dimanche 28/06/26 21h ») rend `null` sans rien casser.

- **Une sortie qui déborde s'allonge APRÈS coup**, pas à la déclaration : le bouton
  « ＋ Une demi-heure de plus » ajoute une colonne à la fin en reprenant les présents de la
  précédente, puis on décoche ceux qui étaient partis. Une colonne entièrement décochée
  disparaît à l'enregistrement, ce qui annule un ajout de trop.
  ⚠ Des durées de 12 et 14 h ont été ajoutées puis **retirées** : déclarer une sortie à
  rallonge par précaution allonge la grille des créneaux et les compos pour tout le monde,
  alors que le débordement est l'exception. Le radio group de la durée retrouve donc ses
  9 options — il plafonne à 10, et c'est ce plafond qui avait imposé un passage en liste
  déroulante, désormais inutile.
  ⚠ L'arithmétique de la demi-heure suivante se fait **en UTC** alors que les clés sont des
  heures locales : on ne manipule qu'une étiquette, et passer par l'heure locale du
  navigateur ferait intervenir son fuseau et ses changements d'heure dans un calcul qui n'en
  a que faire. Vérifié sur les passages de minuit, de mois, d'année et d'heure d'hiver.

- **Alerte en MESSAGE PRIVÉ quand le relevé tombe en panne pendant une sortie**
  (`alerte_user_id`). En MP et à une seule personne, sur décision de l'organisateur : les
  autres ne peuvent rien y faire, et une alerte technique dans un salon de guilde n'y
  produit que du bruit. **Une alerte par panne, pas une par passage** — un rappel toutes
  les 30 min serait ignoré aussi sûrement qu'un fichier journal, ce qui est exactement
  l'erreur qu'on corrige. Un marqueur (`data/rally_alerte.json`) retient la dernière cause,
  resignale au bout de 6 h, et disparaît dès qu'un relevé réussit.
  ⚠ La vérification du salon a été **déplacée après** le tri des sorties : hors fenêtre il
  n'y a rien à relever, donc rien à vérifier — et surtout rien à signaler pour une panne
  qui ne fait perdre aucun point. Économise aussi un appel Discord toutes les 30 min la nuit.
  `php epice/rally_presence.php --alerte-test` envoie un MP de contrôle : **une alerte
  qu'on n'a jamais vue arriver n'est pas une alerte.**
- **`epice/apercu_partage.php`** lit le message de partage tel que Discord le recevrait,
  sans rien envoyer. Né d'un vrai coût : faute de pouvoir relire le message, un déploiement
  a été retardé par prudence. Il extrait les fonctions du fichier **déployé** plutôt que
  d'inclure `data-api.php`, qui démarre une session et exige une authentification.

**Mise en service** — trois préalables, dont deux hors du code :
1. `rally_voice_channel_id` **et** `guild_id` renseignés dans `epice/discord_sortie_config.php` (`guild_id` était jusqu'ici facultatif : il ne l'est plus).
2. L'intent **« Server Members »** activé dans le portail développeur, sans quoi seuls les inscrits sont vus.
3. Le bot doit pouvoir **voir et rejoindre** le salon vocal (Discord exige la permission de connexion pour lire l'état vocal d'autrui).

```bash
php /srv/dune-map/epice/rally_presence.php --test   # n'écrit rien, affiche qui serait compté
```

```
*/30 * * * *  php /srv/dune-map/epice/rally_presence.php >> /srv/dune-map/epice/data/rally_presence.log 2>&1
```

##### Proposition automatique d'organisation (2026-09-20) — ✅ EN PROD

Composer une journée à la main, c'est quatre fois le même travail avec trois noms qui changent. Le bouton **✨ Proposition automatique** remplit **tous les créneaux d'un coup**, chacun avec les gens disponibles à cette heure-là. Moteur isolé et testable : `epice/raid-auto.js`.

- **Trois sources, dans cet ordre de légitimité** : (1) le **poste choisi sur Discord** — c'est le choix de la personne pour cette sortie-là, il prime sur tout ; (2) l'**habitude**, tirée des compos passées ; (3) le remplissage. À légitimité égale, le plus expérimenté dans le rôle, puis le plus assidu, puis l'ordre alphabétique — pour que deux exécutions donnent le même résultat (testé en inversant la liste d'entrée).
- ⚠ **Le moteur ne comble JAMAIS un poste critique par défaut.** Sans transporteur déclaré ni transporteur habituel dans le créneau, la case reste **vide**. Un outil qui promeut d'office un pilote ferait passer un créneau intenable pour un créneau complet — exactement l'inverse du service rendu. Même règle pour le moissonneur et le Chef de Sortie (un chef ne s'improvise pas ; CDR et CP, eux, ont un repli structurel, il faut bien que quelqu'un mène l'escouade et la patrouille).
- **Un « peut-être » ne fonde pas une organisation** : il n'est pas placé, il est listé en renfort. Un absent n'apparaît nulle part.
- **La base avancée ne s'active qu'à partir de DEUX volontaires** — un constructeur seul n'est pas une base avancée, c'est un joueur isolé sur un îlot. `sous_fief` reste **faux** : personne ne peut le deviner, et l'avertissement est là pour qu'on aille le demander.
- **Pas de cumul de commandements** tant qu'une autre personne est disponible — cumuler CS et CDR prive l'escouade de son interlocuteur. Le garde-fou cède quand il n'y a littéralement personne d'autre (testé à deux joueurs).
- **`action=role_stats` (POST, organisateur)** calcule les habitudes **côté serveur** et les renvoie sous les pseudos **exactement tels que le client les a envoyés**. C'est ce qui permet de rapprocher `Lorhelyne✨` (Discord) de `Lorhelyne` (tapé à la main dans une vieille compo) sans garder deux normalisations d'accord : `pseudo_key()` ne conserve que `[a-z0-9]`, ce qui retire emojis, accents et ponctuation **en travaillant sur les octets** — donc sans mbstring, absente du serveur. Appliquée des deux côtés, la perte d'un accent est sans effet (`Sté` → `st` partout).
- La sortie en cours est **exclue** du calcul (`sauf`) : se recommander soi-même ferait passer un brouillon à moitié rempli pour une habitude établie.
- **Le vocabulaire des habitudes est plus fin que celui des postes Discord** : `cardinal` et `patrouille` sont deux métiers, là où Discord ne connaît que « pilote d'ornithoptère ». C'est précisément là que l'historique sert — il **départage** des gens qui ont tous coché le même poste.
- **Rien n'est enregistré.** Le bouton produit un brouillon, la confirmation le dit, la note finale le répète. Les consignes du soir (`briefing_notes`) sont préservées : elles sont écrites à la main et n'ont rien à voir avec la répartition des rôles.
- ⚠ **`.btn` sans variante sortait BLANC.** La classe déclarait `border:1px solid` sans couleur ni fond : le navigateur appliquait son style natif, soit un bouton blanc au milieu d'une charte ocre sur noir. `.btn` a désormais une apparence par défaut tenable (fond transparent, bordure `--border`, texte `--text-muted`), et une variante `.btn-outline` (bordure `--accent-dim`, texte `--accent`) sert aux actions offertes — moins que l'or plein d'« Enregistrer », plus qu'un `btn-ghost`. Le correctif vaut pour tout bouton futur, pas seulement celui-ci.
- **Le bouton se masque si `raid-auto.js` manque** (`typeof RaidAuto === 'undefined'`) — leçon de `raid-groups.js`, dont l'absence tuait la page entière.
- Vérifié sur banc : `node epice/raid-auto.test.cjs` — 15 assertions. Et **en bout en bout sur le jeu d'essai** (15 inscrits, 4 créneaux, vrai historique des 6 sorties passées) : les quatre compos sortent cohérentes, sans doublon, le créneau 14–16 laisse le transporteur vide et signale le manque, et `RaidGroups.issues()` ne renvoie plus que l'avertissement de sous-fief — qui est un fait, pas un défaut.
- ⚠ Deux défauts que seul l'essai grandeur nature a montrés, invisibles en lecture : le CS se retrouvait aussi CDR (d'où la règle de non-cumul), et le compteur du rapport annonçait « 0 d'après l'historique » alors que l'historique classait bel et bien les cardinaux — il ne comptait que la branche de repli. Il compte désormais les affectations **appuyées sur un précédent**, toutes branches confondues.

- ⚠ Piège attrapé au vol : `renderAssignBuilder()` figeait `const c = currentCompo` **avant** d'appeler la grille, qui peut rebasculer le créneau courant quand la durée a été raccourcie — le builder aurait rendu la compo qu'on venait de quitter pendant que la grille en surlignait une autre. Le recadrage se fait désormais en tout premier.


> **État au 2026-08-13 — ✅ EN PRODUCTION.** Le **catalogue à trois niveaux** (34 activités) et le **formulaire refondu** ont été testés sur `/v2` via l'app « DuneMap Dev », puis déployés à la racine.
>
> **Procédure de déploiement** (pour les prochaines évolutions) : téléverser `epice/discord_sortie.php`, `discord_interactions.php`, `account.html`, `epice/discord_register.php` — les deux premiers **ensemble** (le dispatcher route les préfixes `newsub:`/`newpick:` que le handler produit) — puis ouvrir `https://.../epice/discord_register.php` **dans cet ordre** : l'inverse afficherait `/sortie panneau` aux joueurs pendant que l'ancien code répond « Commande inconnue ». Ne **jamais** téléverser `epice/discord_sortie_config.php` (gitignoré, `bot_token` de prod).
>
> **Deux préalables nouveaux** : `epice/data/` doit être inscriptible par `www-data` (sinon aucun log, le bot devient muet en cas d'erreur), et le bot doit avoir **« Envoyer des messages »** dans le canal des sorties — il poste désormais l'encart lui-même au lieu de répondre à l'interaction.
>
> **Vérification qui compte le plus** : cliquer ✅ Présent et ✏️ Modifier sur une sortie **déjà ouverte**. Les préfixes de boutons n'ont pas changé, ça doit fonctionner — c'est le seul test qui porte sur les données vivantes. Aucune migration n'est en jeu : le repli consiste à remettre les quatre fichiers et relancer le register.

Créer une sortie épice **directement depuis Discord** et gérer les inscriptions par poste, synchronisées avec l'outil ci-dessus (même `debriefs.json`).
- **Architecture** : endpoint HTTP d'**interactions Discord** en pur PHP (aucun démon/bot permanent). Discord POST sur `discord_interactions.php` (**dispatcher racine**, unique endpoint enregistré côté Discord — cette contrainte est imposée par Discord : *une* URL d'interactions par application), signature **Ed25519 vérifiée** (`sodium`) une fois, puis routage : `/sortie` + composants → `epice/discord_sortie.php` ; `/commande` + composants `cmd_*` → `discord_commande.php` (lot 3+). Le fichier `epice/discord_sortie.php` reste fonctionnel en accès direct (rétrocompat pendant la transition d'URL). Le bot apparaît « hors ligne » dans Discord, c'est normal (pas de connexion gateway).
- **Catalogue à trois niveaux** (2026-08) : **34 activités**, rangées en **5 familles** (`SORTIE_CATEGORIES`) → **15 sous-catégories** (`SORTIE_SOUS_CATEGORIES`) → **activités** (`SORTIE_TYPES`), toutes dans `discord_sortie.php`. Une activité déclare sa `sub` ; sa famille s'en déduit (`sortie_cat()`). Regroupement **purement visuel** : ni le stockage, ni les inscriptions, ni le site n'en dépendent.
  - **Familles** : 🎲 **Ludique** (courses & pilotage, adresse & précision, cache-cache, énigmes & culture, concours chronométrés) · ⚔️ **PvP** (entraînement, chasse & embuscade) · 🔁 **Farm** (épice, donjons & labos, ressources, collection) · 🏛️ **Guilde** (construction, Landsraad, progression) · 🛡️ **Autre**.
  - L'ancienne famille **« Divers » est devenue « Guilde »** : elle décrit ce qu'elle contient au lieu de nommer le reste. **Landsraad** a suivi, de Farm vers Guilde — c'est un objectif collectif hebdomadaire plus qu'une sortie de récolte. Le fourre-tout, lui, est remonté en **famille de plein droit** (« Autre ») : c'est l'échappatoire quand rien ne colle, elle doit se voir dès le premier écran plutôt que d'être enfouie sous Guilde.
  - Les boutons de navigation portent le **décompte des activités** entre parenthèses (`Ludique (19)`, `Cache-cache (3)`) : on sait avant de cliquer si une piste est fournie ou quasi vide. Le libellé est tronqué **avant** l'ajout du nombre, pour que la troncature n'ampute jamais le décompte.
  - **Une famille à sous-catégorie unique saute l'écran 2** (`ecran_2_utile()`), dans les deux sens de la navigation : il n'offrirait qu'un bouton. C'est le cas d'« Autre ». ⚠ Le test porte sur « exactement 1 » et non sur `ecran_2_utile()` dans `handle_new_cat`, car une famille **vide** doit aller vers `build_sub_picker` — `array_keys([])[0]` lèverait une erreur.
  - ⚠ Les **9 activités d'origine gardent leur identifiant** (`epice`, `labo`, `farm`, `landsraad`, `pvp_train`, `pvp_hunt`, `base_dd`, `guilde`, `course_dd`) : ils sont stockés dans chaque sortie et relus par le site. **Ne jamais renommer une clé**, seulement en ajouter.
  - **`/sortie creer` n'a aucune option** : Entrée ouvre un **sélecteur éphémère en Components V2**. Écran 1 = un bouton par famille ; écran 2 = un bouton par sous-catégorie ; écran 3 = les activités **affichées à plat** (une *Section* par activité : nom, sous-titre, bouton « Choisir ») → formulaire. Boutons de navigation aux deux premiers écrans (c'est de la navigation), *Sections* au troisième (c'est la feuille, elle détaille). Le **↩️ Retour** de l'écran 3 renvoie à l'écran 2 **de sa famille** (`newbackcat:<cat>`), pas à l'écran 1 : remonter d'un cran à la fois est le seul comportement qui ne surprenne pas.
  - ⚠ Dans le routage des composants, **`newbackcat:` doit être testé AVANT `newback`** — le second est un préfixe du premier, et l'ordre inverse enverrait tous les retours d'écran 3 vers l'écran 1.
  - **Repli automatique en menu déroulant au-delà de 8 activités** dans une même sous-catégorie (mur de texte, et plafond de 40 composants par message : une *Section* en coûte 3). Aucune ne dépasse 5 aujourd'hui.
  - **Miroir côté site** : `account.html` porte `ACT_TYPE_LABEL_PLAYER` (les 34 libellés) pour le rapport d'activité. Une clé absente retombe sur l'identifiant brut — pas de casse, mais un affichage moche. La seconde table `ACT_TYPE_LABEL` en est désormais un **alias**, la duplication ayant déjà produit une divergence.
  - **Deux approches essayées puis abandonnées**, à ne pas refaire :
    1. **`choices` statiques** — plafonnent à **25 entrées** *et* n'offrent aucun filtrage ; le catalogue d'activités devenait illisible bien avant ce plafond.
    2. **Option `type` en autocomplétion** (interaction type 4 → réponse type 8, 25 choix max ; `choices` et `autocomplete` sont **mutuellement exclusifs**) — filtrage à la frappe et catalogue illimité, mais ⚠ **Discord ne relance PAS l'autocomplétion après un clic sur une suggestion** (constaté en test) : la sélection clôt la session. Choisir une catégorie remplissait donc le champ **sans rien dérouler**, et il fallait une seconde Entrée. Un menu qui ne mène nulle part est pire que pas de menu — d'où le retrait complet de l'option. Le sélecteur V2, lui, n'a aucune limite de 25.
  - **`/sortie panneau`** (staff) poste le même sélecteur en **message public permanent, à épingler** dans le canal des sorties : créer une activité sans taper de commande. Depuis ce panneau, le clic de catégorie ouvre un **éphémère personnel** (répondre en `UPDATE_MESSAGE` modifierait le message commun pour tout le serveur) — d'où l'origine `e`/`p` encodée dans le `custom_id` `newcat:<cat>:<origine>`.
  - **Pourquoi pas tout dans le formulaire** : un modal accepte **5 composants de premier niveau maximum** et les 5 sont déjà pris (titre / date / zone / durée / description). Le type doit donc être choisi **avant** son ouverture. Une interaction de composant a le droit de répondre par un modal ; une soumission de modal, non.
  - **Ajouter une activité** = une ligne dans `SORTIE_TYPES` avec sa `sub`, son `icon` et son `desc`, plus son libellé dans `ACT_TYPE_LABEL_PLAYER` (`account.html`). **Aucun re-`register`** : la définition de la commande ne dépend pas de la liste des activités.
  - **Variantes non listées** (cache dans la base de Galatea, Terminator, Escape Room, quizz par univers, modalités de course) : elles se précisent dans les consignes de la sortie. En faire des activités doublerait le catalogue pour des différences de règles. **Épice** et **Entraînement PvP air/sol** utilisent l'inscription **par poste**, chacun avec **son propre jeu de rôles** (les postes d'une récolte n'ont rien à voir avec ceux d'un entraînement de combat) ; les autres types un **RSVP simple** (Présent / Peut-être / Absent) pour jauger l'intérêt.
- **Formulaire de création/modification** (2026-08) : 5 champs, chacun enveloppé dans un **`Label`** (type 18) qui porte un **sous-titre explicatif** sans consommer de composant — c'est aussi la structure que Discord recommande désormais pour les champs texte.
  - **Titre** (texte) · **Jour** (liste des 21 prochains jours, `Aujourd'hui — mar. 11 août`) · **Heure de début** (liste des **24 heures pleines**) · **Durée prévue** (**`Radio Group`** type 21 : 1 h / 1 h 30 / 2 h / 2 h 30 / 3 h / Soirée entière) · **Consignes** (texte long).
  - ⚠ **Pas de demi-heures à la création** : une journée entière par pas de 30 min ferait 48 entrées, une liste Discord en accepte **25**. Couvrir la journée complète *et* garder les `:30` est impossible dans un seul menu — la journée complète a été choisie. Une heure héritée hors liste (ancienne sortie à 21:30) est réinjectée **en tête** de la liste, sinon la simple ouverture du formulaire de modification la déplacerait ; on est alors à 25 options pile.
  - **Pourquoi des listes** : le champ libre `25-06-2026 21:00` laissait passer une date **sans heure**, et une sortie sans heure exploitable n'est **jamais purgée** (`discord_sortie_cleanup.php` l'ignore pour toujours). La liste supprime la classe d'erreur entière. Idem pour la durée, qui était du texte libre à rattraper au parsing.
  - ⚠ **Plus de champ Zone** : un modal accepte **5 composants de premier niveau maximum**, et jour + heure séparés en consomment un de plus que l'ancien champ combiné. La zone **reste dans les données** (sorties existantes, affichage de l'encart, outil site) — d'où l'**écriture conditionnelle** dans `handle_edit_save` : une affectation inconditionnelle effacerait la zone de toutes les sorties à la première modification. Même garde pour une durée héritée hors options.
  - ⚠ **`modal_values()` parcourt désormais l'arbre récursivement** : un `Label` porte son champ dans `component` (au **singulier**), et une liste ou un radio renvoient **`values` (tableau)** là où un champ texte renvoie `value`. Le parcours gère encore les `Action Row` — un modal ouvert avant le déploiement et soumis après arrive sous l'ancienne forme. Sans ça, tous les champs reviennent vides et la sortie se crée sans titre ni date.
  - **Fuseau `Europe/Paris`** pour générer la liste des jours, le même que le script de purge : sinon « Aujourd'hui » désigne le mauvais jour dès que le serveur tourne en UTC après minuit. Ni `strftime` (supprimé en PHP 8.1) ni `IntlDateFormatter` (extension `intl` non garantie, comme `mbstring`) — noms de jours et de mois en dur.
  - **Limites Discord à connaître** : 25 options par liste (d'où 21 jours et une plage horaire 14:00→01:00 — **une sortie du matin n'est pas saisissable**, élargir `heure_options()` si le cas se présente) ; **2 à 10 options** pour un radio group ; et **aucune propriété de disposition** — les options s'empilent verticalement, une par ligne, il n'existe pas de rendu en colonnes.
- **Rôles de l'Entraînement PvP air/sol** (2026-07) : **🛡️ Tank CaC**, **⚔️ DPS moyenne portée**, **🛠️ Polyvalent CaC/DPS**, **🪄 Support DISTANCE**, **🦅 Orni Assaut**, **👁️ Orni Éclaireur**, plus **✅ Présent** pour ceux qui viennent sans rôle arrêté. Tous librement choisis (aucun rôle réservé admin, contrairement à l'épice). Libellé volontairement **« Présent » tout court ici**, alors que l'épice affiche « Présent (poste à définir) » : sur un entraînement les rôles sont annoncés optionnels, venir sans rôle n'est donc pas un poste restant à attribuer. Les inscrits **RSVP** d'avant ce changement (sans poste) sont regroupés sous « Présent » au lieu de disparaître de l'encart.
- **Flux** : `/sortie creer` (ou le panneau épinglé) → catégorie → activité (cf. ci-dessus) → formulaire (titre, jour, heure, durée, consignes — cf. ci-dessous) → encart doré (bannière par type). Inscription épice via **menu déroulant de postes** (Moissonneur, Transporteur, **👁️ Orni Scout repérage**, Pilote Ornithoptère, Pilote Ornithoptère + CaC, Présent — Défenseur CaC **retiré du menu 2026-07**, plus rentable de placer un CaC dans le transporteur ; la colonne du même nom n'apparaît plus dans l'encart si personne n'est dessus, mais reste visible sur les anciennes sorties qui portaient ce rôle. **Orni Assaut Défense Transporteur** existe côté site mais est absent du menu Discord — distribué uniquement en admin, cf. section rôles ci-dessus) + boutons **❓ Peut-être / ✖️ Absent / Me désinscrire / 🎖️ Chef de section**. Le roster se met à jour en direct (`UPDATE_MESSAGE`). Le compteur `X inscrits` ne compte que les présents ; la durée s'affiche dans l'encart (`⏱️`).
- **Chef de section** (2026-07) : bouton bascule 🎖️ ajouté à la ligne d'actions — un membre déjà inscrit à un poste candidate pour être Chef de section (drapeau `chef_section` indépendant du poste, ne le remplace pas). Reclic = retire la candidature. Un membre non encore inscrit reçoit un message éphémère lui demandant de choisir un poste d'abord. Les candidats apparaissent avec un badge 🎖️ à côté de leur nom dans leur colonne de poste, avec rappel discret en footer (« 🎖️ = candidat Chef de section »). Discord n'ayant pas de vraie case à cocher dans un message, un bouton toggle sert exactement le même usage.
- **Gestion** : boutons **✏️ Modifier** (rouvre le formulaire pré-rempli → met à jour l'encart) et **🗑️ Supprimer**, **réservés au créateur ET au staff** (Administrateur / Gérer le serveur / Gérer les messages / Expulser / Bannir / Modérer les membres). Les boutons sont visibles par tous (Discord ne sait pas masquer par utilisateur) mais un membre sans droit reçoit un refus privé. **Suppression différenciée** : pour une sortie **épice** (liée au site), 🗑️ retire **uniquement le post Discord** et **conserve les données du raid** (retours, compo, analyse, historique) — la suppression réelle se fait depuis le site ; pour les **autres types** (store Discord séparé), la fiche est supprimée entièrement.
- **Notification MP en cas de changement de date/heure** : si une modification change la **date et/ou l'heure**, le bot prévient **par message privé** tous les inscrits, avec un texte **différencié selon le statut** (présent / peut-être / absent). L'**auteur** de la modif n'est pas notifié (admins/modos peuvent aussi éditer). Les MP partent **en arrière-plan** (`fastcgi_finish_request` après la réponse Discord, pour rester sous la limite de 3 s) via l'API REST du bot (`POST /users/@me/channels` puis message) ; un échec (MP fermés, blocage) est silencieux et journalisé. Aucun re-`register` nécessaire (changement de comportement, pas de structure).
- **Suppression automatique du post** (`discord_sortie_cleanup.php`, **cron**) : pour désencombrer le canal, le message d'une sortie est supprimé **4h après la fin** (`fin = date+heure + durée` ; durée absente → 4h présumées), **pour tous les types y compris épice** (le nettoyage ne retire que le post, jamais les données — voir ci-dessus). Le bot stocke le `message_id` de l'encart (récupéré à la création via `…/@original`, et au 1er clic d'inscription pour les sorties existantes). Script **CLI uniquement** (`--dry` pour simuler), lancé par cron toutes les ~15 min. Une sortie sans heure exploitable n'est jamais auto-supprimée. Idempotent (flag `discord.cleaned`).
- **Données** : une sortie **épice** est ajoutée à `debriefs.json` (`source='discord'`, `type='epice'`, `signups[]` = `{id,name,poste,statut,ts}`) et devient la soirée active. Les **autres types** vont dans `epice/data/discord_sorties.json` (store séparé, gitignoré) et **ne touchent pas** au débrief. Côté `debrief.html`, l'Assignation propose les inscrits Discord via un **menu déroulant maison** (aux couleurs du site, filtrage à la frappe + navigation clavier) sur tous les champs de rôle ; un joueur **déjà placé n'est plus proposé ailleurs** (anti-doublon) ; saisie manuelle toujours possible. Les inscrits **« ❓ Peut-être »** sont affichés **en orange + badge** (pour ne pas les affecter comme s'ils étaient sûrs) ; les **« absents »** ne sont pas proposés. L'interface `debrief.html` est habillée façon **Dune Awakening** (cadres à équerres dorées, en-tête orné + devise, séparateurs en losange, titres Cinzel, champs à accent doré).
- **Nom de l'activité en tête d'encart** (`author` de l'embed) : il ne vivait que dans le pied de page, en petit et noyé entre l'organisateur et l'appel à s'inscrire — on lisait le titre libre de la sortie (« test ») sans savoir de quelle activité il s'agissait. L'*author line* est le seul emplacement au-dessus du titre ; le libellé a été retiré du pied de page pour ne pas le répéter.
- **L'éphémère du sélecteur disparaît à la création** (2026-08) : quand le formulaire a été ouvert depuis le sélecteur (donc depuis un composant), la soumission répond en **`UPDATE_MESSAGE` (type 7)** avec un accusé « ✅ Activité créée » ; l'encart public est posté par le **bot via l'API REST** (`discord_post_message_api`) ; puis l'éphémère est **supprimé** (`delete_interaction_original`, `DELETE /webhooks/{app}/{token}/messages/@original` — authentifié par le **token d'interaction**, un éphémère n'étant pas supprimable via l'API de canal). ⚠ **L'ordre compte** : accusé d'abord, suppression ensuite. Si la suppression échoue, l'utilisateur voit « ✅ Activité créée », un état correct ; un type 6 (accusé muet) suivi du même échec laisserait l'ancien sélecteur à l'écran, comme si rien ne s'était passé. Sans ça, l'écran de choix restait affiché derrière la sortie fraîchement créée, comme si rien n'avait été validé. Répondre à un `MODAL_SUBMIT` par un type 7 n'est possible que parce que le modal vient d'un composant — l'interaction porte alors le message qui l'a déclenché. **Repli sur l'ancien type 4** si le formulaire vient d'une slash command ou si `bot_token` manque : mieux vaut un éphémère résiduel qu'une sortie enregistrée dont l'encart n'est jamais posté. Effet de bord bienvenu : l'API REST renvoie directement le `message_id`, là où la réponse d'interaction obligeait à le redemander (`fetch_original_message_id`, toujours utilisé par la voie de repli).
- **Bannière de l'encart**, dans l'ordre : `banners[<type>]` → **la bannière d'« Activité Guilde »** (`BANNIERE_DEFAUT_TYPE`, le fourre-tout : son image convient à n'importe quelle sortie) → `banner_url` → **`BANNIERE_DEFAUT_FICHIER`** (`/epice/img/sortieactdivers.jpg`, résolu avec `site_url`). Une activité a donc **toujours** une illustration, config vierge comprise ; le seul cas sans image est un fichier par défaut absent du serveur. ⚠ `site_url` renseigné sur `.../v2` fait chercher le fichier dans `/v2/epice/img/` — il doit alors y être déposé ; laissé vide, il pointe sur la racine et reste visible depuis `/v2`. ⚠ Le repli teste la valeur **vide**, pas seulement la clé absente : avec `??`, une entrée présente mais vide — ce que produit le gabarit de config pour les 9 types historiques — bloquait le repli, si bien que ces types n'affichaient aucune bannière alors qu'un défaut était configuré, tandis que les activités sans entrée du tout l'obtenaient. Deux comportements pour la même intention ; corrigé 2026-08.
- **Config** : `epice/discord_sortie_config.php` (**gitignoré** — `bot_token` secret ; `app_id`/`public_key` publics ; `guild_id` optionnel). Gabarit = `discord_sortie_config.example.php`.
- **Mise en place** : `discord_register.php` (déclare la commande `/sortie` et ses sous-commandes `creer` / `panneau`, à lancer à chaque changement de commande — gardé sur le serveur volontairement, pratique en cas de future modification). ⚠ **Le passage aux catégories exige un re-`register`** : c'est un changement de définition de commande (retrait de l'option `type`, ajout de la sous-commande `panneau`). Sans lui, les clients continuent d'afficher le champ `type` et `/sortie panneau` n'existe pas. Par tolérance, le handler accepte encore un `type` valide envoyé par un client resté sur l'ancienne définition pendant la propagation. ⚠ **Les deux scripts d'enregistrement doivent POSTer, jamais PUTer** : `PUT /applications/{id}/commands` **remplace la totalité** des commandes de l'application. Chaque script ne déclarant que la sienne, un PUT efface silencieusement l'autre — c'est arrivé, `/commande` a disparu du serveur après une simple mise à jour du libellé d'un type de sortie. `POST` crée ou met à jour uniquement la commande nommée. Corollaire : **rien ne supprime plus une commande devenue obsolète**, il faut la retirer à la main via l'API (`DELETE .../commands/{command_id}`). `discord_probe.php` (sonde de diagnostic ponctuelle) a été retiré du serveur après usage. Nécessite **HTTPS** sur le domaine (Let's Encrypt) car Discord refuse les URL `http`. URL d'interactions à déclarer dans le portail Discord (General Information → Interactions Endpoint URL) → **`https://.../discord_interactions.php`** (dispatcher racine). Journal du dispatcher : `epice/data/discord_interactions.log` (niveau routage) ; celui du handler sortie reste `epice/data/discord_sortie.log`.

---

### Situation de la soirée épice, postée 1 heure avant (2026-12-23)

Demande : éviter de chercher « qui fait quoi » en début de soirée. Le bot poste dans un salon l'image de la
vue « Sortie » de l'Activité (chefs, dispositif, couleurs de groupe), puis la retire à la fin.
**`epice/situation_sortie.php`** (cron, 5 min) décide et envoie ; **`epice/situation_image.php`** lit la compo et dessine (GD).

- **Quand** : de 1 h avant le départ (`SIT_AVANCE`) jusqu'à la fin, pour les sorties épice ouvertes. **Compo vide = rien n'est
  posté** ; le message part au passage qui suit son enregistrement, même en retard (un chef seul ne fait pas une compo).
- **Retrait** : clôture sur le site, 🗑️ de l'encart, sortie supprimée ou déplacée, sinon **heure de fin prévue, sans
  marge** (départ + durée, 4 h si la durée manque). Choix de l'utilisateur.
- **Changement** (compo, couleurs, consignes, titre, heure, zone) : un message neuf, puis l'ancien est supprimé. Jamais
  d'édition : changer l'image d'un message la faisait disparaître chez Discord (carte Deep Desert). Une simple
  inscription ne change rien. Rally : la compo du créneau en cours.
- **Rien de privé** : ni absents, ni « peut-être », ni mention, ni MP aux joueurs. Seul MP : `alerte_user_id`, une fois par panne.
- **Texte de repli** si GD, la police ou le dossier d'images manquent, ou si un pseudo sort de l'alphabet latin.

Règles à ne pas casser :
- `debriefs.json` est lu **sous verrou** : le site le vide avant de le réécrire. Lu à ce moment-là, il ferait croire
  toutes les sorties supprimées, et le bot retirerait les messages. Illisible = on ne touche à rien.
- Un seul message par sortie : état dans `epice/data/situations.json` (testé inscriptible **avant** l'envoi), verrou
  entre deux crons, `nonce` Discord si la réponse se perd. Ce fichier abîmé, le script s'arrête au lieu de reposter.
- **Le schéma existe deux fois** : SVG dans `activite/fiche.js` (`dispositif()`), GD dans `situation_image.php`. À changer ensemble.
- GD ne lit pas le woff2 et n'écrit pas les emojis : polices dans `epice/fonts/*.ttf` (Inter, licence OFL, tirées de
  `activite/fonts/inter-latin.woff2` avec fonttools), pictogrammes dessinés.

**Mise en route** (en `/v2` d'abord) : déposer `epice/situation_sortie.php`, `epice/situation_image.php` et `epice/fonts/` ;
ajouter `situation_channel_id` à `epice/discord_sortie_config.php` ; droits du bot dans ce salon : voir, envoyer, intégrer des
liens. `epice/situations/` (images, publiques, nom au hasard) est créé par le script et vidé avec les messages. Crontab de `dune` :

```
*/5 * * * * /usr/bin/php /srv/dune-map/epice/situation_sortie.php >> /home/dune/data/situation_sortie.log 2>&1
```

Options : `--fenetres` (ce qu'il voit), `--dry`, `--apercu=x.png` (image dans un fichier), `--essai` (poste tout de suite la
prochaine sortie composée ; le passage suivant la retire). **Vérifié** : `php tools/test_situation_sortie.php` (41, faux Discord local).

---

### Partage de la soirée épice : sable, mélange ou don (2026-12-23)

Dix minutes avant la fin prévue, le cron `epice/situation_sortie.php` poste dans `situation_channel_id`
un sondage à trois boutons : **sable épicé**, **mélange**, **je donne ma part**. Il faut au moins un
relevé de présence (`rally_presence.php`). Sous chaque choix, le message liste **les noms** (demande de l'utilisateur, 2026-12-24) : Discord n'a pas
d'infobulle sur les boutons, et rien au survol sur téléphone. Le cron remet le message à jour s'il a changé.
Il est retiré une fois le partage publié, au plus tard 24 h après la fin.

- **Boutons et non sondage Discord** : un sondage natif dure au moins 1 h et oblige à relire ses votants.
  Le bouton `part:<choix>:sortie_<n>` passe par le filet `:sortie_<n>` de `discord_interactions.php`.
- **Réponses** : `epice/data/partage_choix.json` (`partage_sondage.php`), sous verrou de lecture et
  d'écriture. Pas dans `debriefs.json` : des clics simultanés s'y effaceraient entre eux.
- **Correction** : page Activité Guilde, Admin, Assignation. La grille de présence du rally gagne la
  colonne « Part en », l'ajout d'un inscrit absent du relevé, et la saisie du sable total, même déjà raffiné.
  Les corrections vont dans `presence.choix` et l'emportent sur le sondage. Un joueur qui n'a pas voté affiche
  « ❔ Pas répondu (sable) » en pointillés, tant qu'on ne choisit pas pour lui.
- **Calcul** (`parts_presence()`, toujours le seul endroit) : **parts égales** (2026-12-24, choix de
  l'utilisateur : arriver en cours de soirée compte autant). Seul un rally (6 h et plus, `part_egal()`) se partage aux points, sans reste. À parts égales, les quelques sables de l'arrondi sont ignorés, sans en parler. Part en mélange, par **lots de 7 500 sable** (10 000 avec 25 % de bonus) : 200 mélange
  + 30 % de l'artisan = **260 par lot**. **Lot entamé** (2026-12-26, `part_lots()`) : compté entier à partir de **0,4**,
  sinon abandonné, sans sable rendu. Exemple : 81 262 sable = 10,8 lots → 11 → 2 860 mélange. Réglage
  `partage_seuil_melange` de `discord_sortie_config.php` (point décimal ; 0 = toujours au-dessus ; **1 = lots entiers
  seulement, le surplus rendu en sable**, à remettre si personne ne complète). Une part sous le premier seuil reste en sable. Sans réponse : sable. Une part donnée est répartie entre les autres.
- **Message publié** (`part_annonce()`) : un paragraphe par forme de part, avec les noms, les piles, le volume et le
  véhicule conseillé ; ni points, ni détail du calcul. Un rally garde son tableau à points.
- **Transport** (`part_transport()`, chiffres du jeu : `CDT_BaseItems`, `DT_*_Modules`) : sable par piles de 2 500
  à 0,15 de volume l'unité, mélange par 500 à 0,2. Orni éclaireur avec soute Mk 4 : 500 ; orni d'assaut avec soute
  Mk 5 ou 6 : 2 000 ; conteneur d'orni de transport : 15 000. Les constantes `PART_*` sont à revoir après un patch.
- **Précisions** : champ libre de 400 caractères (`presence.precisions`), joint au message, sans mention possible. **Deux images** au plus
  (`presence.images`, bouton ou Ctrl+V) : réduites à 1 280 px par le navigateur, écrites dans `uploads/partage_*`, passées
  à Discord par leur adresse publique (`site_url`). Le bot doit avoir « Intégrer des liens » dans le salon du partage.
- **Corriger après publication** (2026-12-24) : le message publié est retenu (`presence.post`, salon et identifiant) et le
  bouton devient « Mettre à jour le post Discord ». `part_publier()` corrige ce message, texte et images ; s'il a été
  supprimé sur Discord, un nouveau part. « Enregistrer et calculer » seul ne touche pas à Discord.
- **Volontaire du partage** : l'organisateur désigne un inscrit ou un présent (« Qui fait le partage ? »,
  dans Assignation, champ `partage_par`, identifiant Discord). Ce joueur voit un onglet « Partage » sur la
  même page : présence, récolte, publication, pour cette sortie seulement. Le serveur vérifie le droit
  (`partage_droit()`) ; ni compo, ni retours, ni absents, ni clôture. Être organisateur n'y change rien : Admin → Assignation
  ne montre que ses propres sorties (un bouton y renvoie vers le partage confié). L'onglet se met à jour au retour sur la page ;
  une connexion par mot de passe est reconnue par le `discord_id` du compte, et la désignation prévient si aucun compte n'est relié.
- **Ne pas clôturer la sortie avant d'avoir publié** : une sortie clôturée n'est plus dans Assignation.
  Le volontaire, lui, la garde dans son onglet tant que le partage n'est pas publié, puis 7 jours pour corriger.
- **À la main** : `php epice/situation_sortie.php --sondage` poste le sondage sans attendre l'heure.
- **Tests** : `php epice/parts_presence.test.php` et `php tools/test_situation_sortie.php` (faux Discord).

### Tournois PvP (`epice/tournois.html`) — ✅ EN PROD (2026-10-04)

Organisation de tournois en duel façon **Challonge**, entièrement sur le site. Trois activités ajoutées au bot Sorties, dans une nouvelle sous-catégorie **PvP › Tournois** : `tournoi_deb` (🌱 Débutants), `tournoi_int` (⚔️ Intermédiaires), `tournoi_exp` (🔥 Vétérans — clé `expert` conservée, seul le libellé affiché a été adouci). Inscription par RSVP simple (Présent / Peut-être / Absent) ; l'encart porte un **bouton-lien « 🏆 Suivre le tournoi et parier »** (ex-« Arbre du tournoi ») vers `tournois.html?sortie=<id>`.

- **Sortie liée** : le formulaire de création ne propose QUE les sorties des trois activités « Tournoi PvP » des 3 dernières semaines (les autres types en second choix noyaient la liste ; un tournoi improvisé se monte sans sortie).
- **Parcours** : sortie « Tournoi PvP » sur Discord → les joueurs cliquent Présent → l'organisateur ouvre l'arbre (bouton de l'encart ou « Nouveau tournoi ») → les présents sont importés (« peut-être » en option) → ajouts **à la main** des non-inscrits, ordre des têtes de série (▲▼ ou tirage au sort) → **Lancer** (liste figée) → saisie des scores au clic sur un match → bandeau « dernier match joué » → **Clôturer** (podium figé) → **Publier les vainqueurs sur Discord**. « Annoncer sur Discord » poste les matchs à jouer maintenant et le lien vers l'arbre.
- **Formats** : **double élimination** (tableau des perdants, grande finale avec **revanche** si le finaliste des perdants gagne — ou finale unique, au choix) et **simple élimination** (petite finale pour la 3ᵉ place, optionnelle). Manches par match : 1, BO3, BO5 (indicatif, le score saisi = manches gagnées). Nombre de joueurs quelconque (2 à 128) : les **exemptions** tombent sur les meilleures têtes de série, placement standard 1-8 / 4-5 / 2-7 / 3-6.
- **Onglets du tournoi** : Arbre (survol d'un joueur = tout son parcours s'allume), Joueurs, Classement (rang, V/D ; **ex æquo assumés** pour les éliminés d'un même tour — rien ne les départage, on n'invente pas d'ordre), Journal (qui a saisi quoi, quand). Onglets de la page : Tournois (en cours / en préparation / derniers résultats), **Historique** (filtrable par niveau), **Palmarès / Hall of Fame** (médailles de toujours, **un tableau par niveau** : la vue « Tous niveaux » juxtapose les trois classements au lieu de les additionner — l'ancienne version mélangée plaçait deux victoires chez les débutants devant deux victoires chez les vétérans ; identité des joueurs comme pour la saison).
- **Ajouter n'importe quel membre du Discord**, même un ancien qui n'a jamais touché au site ni au bot : le champ d'ajout de l'onglet Joueurs propose **tous les membres du serveur** pendant la frappe (surnom de serveur, sinon nom Discord ; recherche insensible aux accents, sur le nom comme sur le `@pseudo`). Un nom tapé librement reste possible pour un invité hors Discord. Trois origines affichées : *Inscrit à la sortie*, *Membre Discord*, *Ajouté à la main*. Action `membres` de l'API : `GET /guilds/{g}/members` par le bot Sorties, serveur = `membres_guild_id` du bot s'il est renseigné (**à régler sur `/v2`** : le bot de dev n'est pas sur la vraie guilde, Discord répond 404 « Unknown Guild »), sinon `guild_id` de **`discord_oauth_config.php`** (la vraie guilde, par construction — **ne jamais le changer pour ça**, la connexion au site en dépend), sinon ceux du bot ; cache d'une heure (`epice/data/tournois_membres_cache.json`, gitignoré, lien « Actualiser » sous le champ). ⚠ **Demande l'intent privilégié « Server Members »** (portail développeur → Bot → Privileged Gateway Intents), le même que le relevé de présence : sans lui Discord répond 403, et la page **le dit sous le champ** au lieu d'afficher une liste vide trompeuse.
- **Qui passe le 1ᵉʳ tour sans jouer** (remarque de Bahlor : sans 4, 8 ou 16 joueurs, des têtes de série sont qualifiées d'office) : ni contrainte sur le nombre de joueurs (personne ne reste sur le banc parce qu'on est 6), ni remplissage avec des absents (forfaits). Avant le lancement, l'onglet Joueurs **nomme** les exemptés — toujours les premières têtes de série (`nbExemptes()`) — et chaque joueur porte une coche **« passe le 1ᵉʳ tour »** : cocher l'échange avec le dernier exempté, décocher avec le premier non exempté (le nombre reste juste). **« 🏅 Classer selon les résultats »** (`ordreParResultats()`) range les têtes de série d'après les points de la saison, les titres puis les médailles de toujours au même niveau : les meilleurs passent le 1ᵉʳ tour et sont répartis dans l'arbre, les autres jouent un match de plus. **« Compléter à 8 »** reste en option secondaire, pour des retardataires bien présents : il propose les « peut-être » de la sortie (cochés) et les habitués du niveau (à cocher), sans rien ajouter seul.
- **Lots** pour les 3 premières places : saisis à la création ou après, affichés sur le podium et dans l'annonce Discord.
- **Droits** : consultation = tout membre connecté ; création, scores, publication = **organisateurs** (`epice_can_organize()`, même liste que l'Activité Guilde) ; suppression = admin ou créateur.
- **Droits PAR TOURNOI (2026-10)** : **qui crée un tournoi le gère**, sans être organisateur. Cas réel : Neuroch a créé une sortie « Tournoi PvP » sur Discord et restait bloqué devant son tournoi, l'admin a dû lui donner le rôle. Gèrent un tournoi (`t_peut_gerer()`) : un organisateur, son créateur sur le site (`cree_par`), ou le créateur de la sortie Discord rattachée (`epice_is_creator()`, par pseudo ou compte Discord). Un membre **monte le tournoi de SA sortie** (le formulaire ne lui propose que ses sorties ; un tournoi sans sortie reste aux organisateurs) — depuis le bouton de l'encart, la page lui ouvre directement le formulaire (`droits_sortie`). Ensuite il fait tout sur ce tournoi-là : joueurs, équipes, lancement, scores, annonces Discord, et il en est le **banquier** des paris. Il n'a aucun droit sur les tournois des autres. Seul le classement de saison (`publish_saison`, tous tournois confondus) reste réservé aux organisateurs. Une sortie ne porte qu'un tournoi (la création d'un second est refusée). Côté API, les actions de gestion ne demandent plus que la connexion à l'entrée ; le droit se vérifie sur le tournoi visé (`t_exige_gerer()`). Côté page, `EST_ORGA` (rôle) est distinct de `PEUT_GERER` (droit sur le tournoi ouvert).
- **Ce que voit un membre (2026-10)** : les onglets **Joueurs** (composition, forces F/M/N) et **Journal** sont réservés à ceux qui gèrent le tournoi. Le **serveur** ne les envoie d'ailleurs pas (`t_vue_membre()` dans `get` : ni journal ni forces ; la liste `list` retire aussi les forces à qui ne gère aucun tournoi) — masquer dans la page ne suffisait pas, le JSON se lit dans le navigateur. **Arbre caché pendant la préparation** tant que l'orga ne l'a pas dévoilé (bouton « 👁 Dévoiler l'arbre aux membres » / « 🙈 Cacher », champ `devoile`, faux par défaut) : il peut essayer plusieurs compositions sans rien révéler. Caché, un membre ne reçoit ni les équipes ni l'ordre des têtes de série (joueurs rangés par nom, sans rang, `masque: true`) et l'onglet Arbre affiche un cadenas. Le lancement le rend visible de toute façon ; un **retour en préparation le recache**. Les **paris sur le vainqueur n'ouvrent qu'une fois l'arbre dévoilé** (on ne parie pas sur ce qu'on ne voit pas), et on ne peut plus le recacher dès qu'un tel pari existe.
- **Aperçu « vue joueur » des admins** : `auth-guard.js` ne fait que changer le rôle lu dans le navigateur (`previewPlayer`), le serveur répond toujours en admin. La page des tournois coupe donc elle-même les droits venus du serveur en aperçu (`APERCU`) ; sans ça, l'aperçu montrait toute la barre d'orga. Toute page qui tient ses droits du serveur doit faire pareil.
- **Pas de tuile dans le menu** (choix de l'utilisateur, pour ne pas multiplier les tuiles) : la page est un sous-menu d'**Activité Guilde** — onglet-lien « 🏆 Tournois PvP » dans `epice/debrief.html`, retour « ← Activité Guilde » côté tournois — et elle **suit sa visibilité** (`page-guard.js` avec la clé `debrief`). Description de la tuile Activité Guilde élargie aux tournois. L'entrée principale reste le bouton de l'encart Discord.

**Architecture — le moteur est UNIQUE et côté navigateur.** `epice/tournoi-engine.js` (module pur, sans DOM) déduit l'arbre du nombre de joueurs, du format et des options ; **l'arbre ne se stocke pas**. Seuls les résultats sont stockés, chacun avec les **deux joueurs qu'il opposait** : si une correction en amont change l'affiche d'un match, son ancien résultat ne correspond plus et tombe tout seul — aucun effacement en cascade à écrire, donc aucun à rater. `epice/tournois-api.php` **ne recalcule rien** : il stocke joueurs, résultats et le podium envoyé par la page à la clôture, et c'est ce podium que l'annonce publie. Pas de miroir PHP, volontairement (cf. le double découpage des rallys et son test de parité). Banc d'essai : **`node epice/tournoi-engine.test.cjs`** — rejoue le tournoi « Veteran » de Challonge (8 joueurs, double élimination) et doit retrouver son podium exact (Fenros 4-0, Neuroch 4-2, Bahlor 2-2), puis mène au bout tous les effectifs de 2 à 17 dans les deux formats.

- **Stockage** : `epice/data/tournois.json` (**gitignoré**, protégé par le `deny` nginx de `epice/data/`). Écriture en **lecture-modification-écriture sous un seul verrou**, plus un **numéro de version** : deux organisateurs saisissant en même temps ne s'écrasent pas, le second est invité à recharger.
- **Garde-fous serveur** : liste des joueurs figée après le lancement (renommer reste possible), format modifiable seulement en préparation, retour en préparation = résultats effacés (l'arbre va changer), clôture refusée sans podium.
- **Les inscrits sont COPIÉS dans le tournoi** à l'import : la sortie Discord peut être supprimée ou purgée ensuite, le tournoi garde ses joueurs. Corollaire : « Importer les nouveaux inscrits » ne marche que tant que la sortie existe.
- **Publication** : par le bot Sorties (`bot_token` de `epice/discord_sortie_config.php`), dans `tournoi_channel_id` → `partage_channel_id` → salon de la sortie rattachée. Le motif de refus Discord est relayé tel quel (« Missing Access » ≠ « Missing Permissions »).
- **Bouton-lien sur l'encart** : un bouton de style 5 (URL) n'émet **aucune interaction**, donc rien à ajouter à la liste blanche de `discord_interactions.php`. Pas de re-`register` non plus : la commande `/sortie` n'a pas d'option, le sélecteur lit `SORTIE_TYPES`.

- **Exemptions reconnues dès le départ** : un match dont une case est vide pour de bon (exempt) n'aura jamais lieu, même si l'autre joueur n'est pas encore connu — le moteur le marque tout de suite. Avec 6 joueurs, tout le premier tour des perdants n'est fait que d'exemptions : il est **masqué et les tours renumérotés**, comme sur Challonge (`toursPerdants()`), au lieu d'afficher une colonne de cases « Exempt ».
- **Reprise des tournois Challonge** : `php epice/importer_challonge.php` (ligne de commande, **une seule fois**) ajoute à l'historique les deux tournois joués avant la page — « Veteran » (8 joueurs, Fenros / Neuroch / Bahlor) et le « Tournoi des nouveaux » (6 joueurs, Shean / Frya / Militarus). Relançable sans doublon. Les résultats ont été produits par le moteur à partir des arbres relevés ; ce que Challonge n'affichait pas n'est **pas inventé** (pas de score là où il montrait 0-0, pas de date ni d'organisateur pour le tournoi des nouveaux — à compléter par ✎ Modifier). Niveaux choisis à l'import : Veteran = Vétérans, nouveaux = Débutants. Le script remet le fichier en 664 (lancé par `dune`, il naîtrait en 644 et la page ne pourrait plus écrire).

- **Points et saisons** (décisions de l'utilisateur après discussion avec les joueurs, 2026-10) : chaque tournoi clôturé rapporte des points selon la **place finale** — barème fixe `1ᵉʳ 5 · 2ᵉ 4 · 3ᵉ 3 · 4ᵉ 2 · les autres 1`, les ex æquo prennent les points de leur rang. **Jamais selon les matchs gagnés** : en double élimination le rescapé des perdants gagne autant de matchs que le champion (Veteran : Neuroch 4 victoires = Fenros 4 victoires, 2ᵉ et 1ᵉʳ) — c'est la remarque de Bahlor qui a tranché. Onglet **Saison** : classement **par niveau** (aucun mélange), saisons de **deux mois calées sur les mois pairs** (oct.–nov., déc.–janv., févr.–mars…) pour que la première démarre au lancement au lieu de s'arrêter quatre semaines plus tard ; appartenance lue sur la **date du tournoi** (un tournoi sans date n'entre dans aucune saison). Seuls les **3 meilleurs résultats** d'un joueur comptent (sinon on finit premier en étant présent partout) ; égalité départagée par les titres puis les podiums, au-delà rang partagé. Un vainqueur de tournoi peut donc ne pas mener la saison — voulu, d'où la colonne *Titres*. Identité d'un joueur d'un tournoi à l'autre : son identifiant Discord, sinon son nom sans casse ni accents. **Correction manuelle** des points dans l'onglet Classement d'un tournoi clôturé : raison obligatoire, affichée au survol avec le calcul d'origine, inscrite au Journal ; champ vidé = retour au calcul. **Conseil de montée** (badge au survol) : les joueurs choisissent leur niveau, ce n'est qu'un avis, toujours positif, lu sur leurs 3 derniers tournois à ce niveau — une victoire ou deux podiums : « prêt à monter », un podium : « en progression ». Publication du classement sur Discord (`publish_saison`, lien direct vers le niveau). Tout le calcul est dans le moteur (`classementSaison`, `pointsTournoi`, `conseilMontee`) ; la liste de l'API emporte l'arbre complet des tournois terminés pour ça. Barème, nombre de résultats retenus et seuils du conseil : constantes en tête de la section POINTS ET SAISONS de `tournoi-engine.js`.
- **Entraînements par niveau** (demande de la GM, 2026-10) : la sous-catégorie PvP › Entraînement propose désormais `pvp_train_deb` / `pvp_train_int` / `pvp_train_vet` (Débutants, Intermédiaires, Vétérans — mêmes rôles de combat que l'ancien, mêmes icônes que les tournois). L'ancien `pvp_train` n'est **pas renommé** (sa clé est stockée dans les sorties passées) : il est marqué **`'retire' => true`**, nouveau drapeau de `SORTIE_TYPES` qui le cache du sélecteur (`sortie_proposee()`) tout en le gardant pour les encarts publiés et l'historique. C'est désormais **la** façon de remplacer une activité. Le champ **`'banniere'`** désigne l'activité dont reprendre l'image à défaut de la sienne : les trois niveaux reprennent celle de `pvp_train` (`sortietrainpvp.jpg`).
- **Tournois par équipes** (demande de Neuroch, 2026-10 : « un 2v2 avec équipes aléatoires parmi les inscrits », équilibrées, « que Bahlor et Fenros ne soient pas dans la même équipe ») — **pas encore déployé**. Réglage **Combats** du formulaire : en duel, ou par équipes de **2, 3 ou 4** (`options.equipe`, figé au lancement comme le format). Rien ne change côté bot : les inscriptions passent par les mêmes sorties « Tournoi PvP ». **Le site propose, l'organisateur dispose** :
  - **Force de chaque joueur** : **F** Fort · **M** Moyen · **N** Novice (3 / 2 / 1 pour le calcul). Proposée (en pointillé, justification au survol) d'après, dans l'ordre : le **dernier choix d'un organisateur** à un tournoi par équipes clôturé (un jugement humain l'emporte sur la formule), sinon les **résultats en duel** — podium Vétérans ou victoire Intermédiaires : Fort ; a joué Vétérans/Intermédiaires ou gagné chez les Débutants : Moyen ; Débutants seulement : Novice. **Sans aucun résultat : « ? »**, on n'invente pas — compté comme Moyen tant que l'organisateur n'a pas tranché, et la page le signale. Un clic sur une lettre la fixe (`joueurs[].force`, **seul un choix humain est stocké**), un second clic rend la main à la proposition.
  - **⚖ Composer des équipes équilibrées** (`composerEquipes()` du moteur) : coût lexicographique — 1) deux Forts ensemble alors qu'on pouvait les séparer, 2) écart de force entre la meilleure et la moins bonne équipe, 3) Novices regroupés, 4) variance ; départs aléatoires + échanges deux à deux, puis **tirage au hasard parmi les meilleures compositions** — **🎲 Autre tirage** en donne une autre aussi équilibrée. Équipes rangées de la plus forte à la plus faible (les premières passent le 1ᵉʳ tour s'il y a des places vides, comme en duel ; ▲▼ pour changer). Nom par défaut = les membres (« Bahlor & Neuroch »), renommable (✎, `nom_libre`, membres alors ajoutés aux annonces Discord).
  - **Échanges d'un clic** : un joueur puis un autre (entre deux équipes, ou avec un remplaçant), une place libre ou la zone des remplaçants pour déplacer. **Après le lancement**, seul un remplaçant peut entrer à la place d'un membre (l'équipe garde son identifiant, l'arbre ne bouge pas).
  - ⚠ **Le banc ne dépend JAMAIS de la force** : laissé à l'équilibrage, il envoyait un Fort sur le banc — **Fenros, le champion**, constaté au banc d'essai — parce que ça rendait les quatre équipes parfaitement égales. Remplaçants = ceux déjà désignés par l'organisateur s'ils sont en bon nombre (« Autre tirage »), sinon les **derniers inscrits** (« Recomposer » repart de zéro).
  - **Modèle** : `joueurs` reste la liste des INDIVIDUS (import Discord, recherche de membres, retrait… inchangés) ; `equipes = [{id, nom, nom_libre, membres:[idJoueur]}]` ; le moteur fait s'affronter des **participants** (`participants()` : joueurs en duel, équipes sinon). Résultats, podium et corrections de points portent donc l'**identifiant d'équipe** — l'API les valide contre les équipes (`t_clean_equipes`, équipes complètes exigées au lancement, ordre figé ensuite).
  - **Aucun point de saison** pour un tournoi par équipes (`pointsTournoi()` rend `[]`, conseil de montée et têtes de série les ignorent) : une victoire portée par un coéquipier fort ne se compare pas à une victoire en duel. Au **Palmarès**, un tableau « 👥 par équipes » à part, par niveau, où **chaque membre** de l'équipe médaillée reçoit la médaille.
  - Banc d'essai : 6 tests de plus dans `node epice/tournoi-engine.test.cjs` (Forts séparés sur 30 tirages, banc indépendant de la force, autre tirage différent sans perte d'équilibre, forces proposées sur des tournois type Challonge, arbre entre équipes sans points de saison). Composition : ~25 ms pour 16 joueurs, ~150 ms pour 128.

#### Paris sur les tournois (onglet 🎲 Paris) — 2026-10

Idée de Fenros, cadrée avec Lorhelyne et l'utilisateur sur Discord : **toute la guilde** parie, pas seulement les inscrits. Règles décidées par l'utilisateur :

- **Option PAR TOURNOI, désactivée par défaut** (champ `paris` du tournoi, case « 🎲 Ouvrir les paris » du formulaire de création / ✎ Modifier). Un tournoi existant sans ce champ a ses paris fermés. Activable et désactivable **à tout moment** : éteints, l'API refuse tout nouveau pari (`parier`), l'onglet Paris disparaît s'il n'y a aucun pari, sinon il reste en **lecture seule** avec un bandeau (les paris déjà posés restent à régler, le banquier garde « Combat lancé », Annuler et Réglé). Pastille « 🎲 Paris » sur la carte du tournoi dans la liste. Côté Discord, l'encart de la sortie ne dit « Suivre le tournoi **et parier** » (et la phrase sur les paris) que si son tournoi a les paris ouverts (`sortie_tournoi_paris()`, lecture de `tournois.json`) ; l'annonce de lancement pareil. L'encart ne se met à jour qu'à sa prochaine modification (une inscription par exemple).

- **De vrais Solaris du jeu.** Le site ne tient que le **carnet** : aucun argent ne transite par lui. Le **banquier est l'organisateur du tournoi** (`cree_par`). Un pari **compte dès qu'il est posé** : rien à payer d'avance, tout se règle à la fin (les perdants envoient leur mise en jeu au banquier, qui verse ensuite les gains).
- **Deux sortes de paris.** **Vainqueur du tournoi** : ouvert pendant la préparation, **un seul par membre et définitif**, fermé au lancement. **Chaque combat** : ouvert dès que les deux combattants sont connus, **modifiable ou retirable** pendant une **fenêtre de pari** (2 min par défaut, `fenetre_paris` réglable par tournoi de 1 à 30 min), compte à rebours visible de tous ; à zéro, paris fermés (marqué ⚔ dans l'arbre). Saisir un résultat ferme aussi les paris du match (verrou posé discrètement) : sans ça, effacer ensuite le résultat rouvrirait un combat déjà vu.
- **Refonte « soirée » (2026-10-11, après deux tournois réels)** : les orgas devaient manier l'outil tout en gérant le tournoi en jeu. Historique des essais, dans l'ordre : bouton « Combat lancé » caché dans la fenêtre de score et l'onglet Paris (personne ne s'en servait) → bandeau « Top départ » dans l'arbre → 1ᵉʳ clic « Lancer le combat » puis clic de saisie → **minuteur automatique** (retenu). Principe : **l'orga n'a plus rien à faire pour les paris**, il ne saisit que les vainqueurs.
  - **Fenêtres** : stockées dans `paris.json` (`ouvertures` : `{idMatch: {a, b, le, fin}}`, secondes epoch). Le serveur ne connaît pas l'arbre : c'est la **page de l'orga** qui envoie les combats devenus prêts (`paris_ouvrir`, au lancement, après chaque résultat, à chaque relecture) ; une fenêtre déjà ouverte pour la même affiche n'est jamais réinitialisée. Le serveur refuse tout pari après `fin`. L'orga peut **⏹ Fermer** (verrou + `fin` = maintenant), **+1 min** (`paris_prolonger`, rouvre si besoin, 30 min max devant) ou **🔓 Rouvrir** (nouvelle fenêtre complète). Un retour en préparation efface fenêtres et verrous (sinon, au relancement, elles seraient déjà écoulées). La page corrige l'horloge du navigateur avec l'heure du serveur (`maintenant` renvoyé par `paris`), le module `tournoi-paris.js` reçoit `ouvertures` + `maintenant` et ferme la cagnotte à l'heure.
  - **Console de soirée** (onglet « 🎮 Console », gestionnaires, tournoi en cours, onglet par défaut de l'orga) : rien que les combats à jouer, deux gros boutons « Vainqueur » par combat (un toucher = résultat enregistré, barre « ↩ Annuler » 10 s), compte à rebours, Fermer / +1 min / Rouvrir, « Détail » (saisie complète), derniers résultats avec « Corriger ». **Sur téléphone** (≤ 760 px, l'orga pilote d'une main en arbitrant en jeu), le mode console ne garde que le nom du tournoi, les onglets sur une ligne qui défile (collés en haut), les combats à saisir et l'arbre en lecture : barre de navigation, retour, infos, lots, barre d'organisation et texte d'explication disparaissent ; « Clôturer le tournoi » apparaît dans la console quand le dernier combat est joué. **Sur ordinateur**, rien n'est masqué (en-tête complet, barre d'organisation). La saisie par clic dans l'arbre reste possible. Retours du test sur /v2 (2026-10-11) : on y arrive aussi juste après « ▶ Lancer le tournoi » ; **pas de vainqueur pendant que les paris sont ouverts** (un combat qui a un vainqueur s'est joué pendant qu'on pouvait encore parier) — boutons « Vainqueur » grisés jusqu'à la fin du compte à rebours, « ⏹ Fermer » les débloque, et la saisie complète demande confirmation (`parisEnCours()`) ; **avancement** (« N combats joués sur M ») et **arbre complet** sous la console (copie de l'onglet Arbre, cliquable), pour savoir où on en est sans changer d'onglet.
  - **Co-organisateurs** (`coorgas`, 4 au plus, `{nom, discord_id}`) : ils gèrent le tournoi comme son créateur (`t_peut_gerer()`), typiquement un non-joueur qui tient la console pendant que l'orga arbitre en jeu. **Banquier** distinct (`banquier`, vide = le créateur) : il voit le carnet et note les règlements (`t_exige_banque()` pour `paris_regle` / `paris_annuler`, `peut_banque` côté page) sans gérer le tournoi. Saisis dans le formulaire avec la liste des membres Discord (le compte Discord fait foi pour les droits, sinon le nom).
- **Parier depuis Discord** (2026-10-11, demande de l'utilisateur après la refonte soirée) : le bot poste **un message de paris par tournoi** dans le salon des tournois (`tournoi_channel_id`, sinon `partage_channel_id`, sinon celui de la sortie) dès qu'on peut parier — **arbre dévoilé** en préparation, ou **lancement** — puis le **réédite à chaque événement** (fenêtre ouverte, pari posé d'où que ce soit, Fermer / +1 min / Rouvrir, résultat, clôture, paris désactivés). Contenu : vainqueur (cagnotte, 5 favoris avec cote) en préparation ; en cours, les **combats ouverts** avec compte à rebours Discord (`<t:fin:R>`, vivant sans réédition) et mises par camp avec cote, les combats lancés, les 3 derniers résultats ; à la fin, le podium. Anonyme comme la page (montants par camp, jamais de noms). Boutons : « 🎲 Match N » par combat ouvert / « 🏆 Parier sur le vainqueur » → **formulaire** « Sur qui ? » (menu) + « Mise » (`2000`, `2 000`, `2k`, `2,5k` acceptés ; 0 = retirer) ; « 📋 Mes paris » (ses paris et leur état, en privé) ; « Voir sur le site ». Toutes les réponses sont **éphémères**.
  - **Une seule copie des règles** : `p_parier()` dans `tournois-api.php`, appelée par l'action `parier` du site ET par `epice/discord_paris.php`, qui inclut l'API en **mode bibliothèque** (`define('TOURNOIS_LIB')` : pas d'en-tête ni de switch, `tout()` lève une exception). Le parieur Discord = son **pseudo du site** retrouvé par son compte Discord (`users_SECURE_9x.json`), sinon son nom Discord ; un pari est reconnu par compte Discord sinon par nom, donc **posé sur le site, modifiable depuis Discord** et inversement. Jamais contre soi : un combattant ne voit que son camp dans le menu.
  - **Numéro et tour des combats** (« Match 3 · Demi-finales ») : le serveur ne calcule pas l'arbre, la page de l'orga les envoie avec chaque fenêtre (`repereCombat()` → `num`, `tour` dans `ouvertures`, conservés par Rouvrir / +1 min, `p_ouverture()`).
  - **Jamais bloquant** : l'envoi part **après** la réponse à la page (`p_discord_plus_tard()` : `register_shutdown_function` + `session_write_close` + `fastcgi_finish_request`). Pas de bot configuré = pas de message, le site marche pareil. Message supprimé à la main → reposté au prochain événement (404) ; tournoi supprimé → message supprimé. Premier envoi réservé sous verrou (deux requêtes simultanées ne postent pas deux messages) ; une mise à jour qui tombe pendant ce premier envoi **attend son id** (6 s au plus) puis réédite — sans ça, au lancement, l'ouverture des premiers combats (une fraction de seconde après) était perdue et le message restait sur « aucun pari ouvert » (premier test /v2). Journal des réponses de Discord : `epice/data/paris_discord.log` (gitignoré). Un 429 court est retenté une fois. Adresse du message dans `paris.json` (`discord` : `{canal, message}`).
  - **Retours du premier test /v2 (2026-10-11)** : un compte à rebours écoulé restait affiché « ferme il y a 29 secondes » (Discord ne réédite rien seul) → la **page de l'orga**, qui voit le compte arriver à 0, appelle `paris_discord` (réédition, réservée aux gestionnaires) et le combat passe en « lancés ». Discord n'affiche le relatif qu'à la minute près au-delà d'une minute → on ajoute l'**heure exacte** (`<t:fin:T>`, à la seconde). Paris de la revanche absents du message alors qu'ils étaient sur le site → après chaque édition, l'état est relu (`p_empreinte()`) et le message réédité s'il a bougé entre-temps (3 fois au plus) ; les 429 sont retentés 3 fois. Le message restait aussi là où il était né (au dévoilement), noyé au-dessus des annonces : l'orga ne voyait que l'annonce de lancement → au **lancement** et après chaque **« 📣 Annoncer »**, il est effacé et **reposté en bas du salon**, juste sous l'annonce (`p_discord_plus_tard($tid, true)` → `p_discord_descendre()`). **Lancement = deux posts, dans l'ordre** (demande de l'utilisateur) : « ▶ Lancer » publie automatiquement l'annonce (plus de question « Annoncer maintenant ? »), puis le message des paris arrive juste en dessous. Le serveur retient toute mise à jour du message tant que l'annonce de CE lancement n'est pas partie (`lance_le` posé au lancement, `p_attend_annonce()`, filet de 90 s si le bot est en panne) : sinon l'ouverture des premiers combats, envoyée par la page au même moment, postait les paris avant l'annonce. **Numéros des combats** : la numérotation du moteur n'est pas figée (un combat est numéroté quand ses deux camps sont connus), le numéro retenu à l'ouverture pouvait donc doubler celui d'un autre (deux « Match 5 ») → la page renvoie par `paris_ouvrir` les combats dont le numéro a bougé, le serveur met à jour `num`/`tour` sans toucher à la fenêtre. **Filet anti-message en retard** : `discord.vu` = empreinte du dernier contenu ACCEPTÉ par Discord (`p_vu()`, sans l'heure) ; `p_discord_maj()` ne fait rien si le contenu n'a pas changé, réédite sinon (échec → nouvel essai 1,5 s plus tard, 4 fois au plus), et la page de l'orga appelle `paris_discord` à chaque relecture (20 s) : un message en retard se répare tout seul, sans aucun appel à Discord quand il est à jour. Banquier présenté « (l'organisateur du tournoi) » ou « (désigné par l'organisateur) » (`p_role_banquier()`), et les comptes disent ce qu'il encaisse et verse (la banque s'équilibre) ; son MP aussi.
  - **Comptes de fin** : à « Publier les vainqueurs », la page (seule à calculer le bilan, `tournoi-paris.js`) envoie `paris_soldes` (`[{qui, net}]`) avec `paris_lots`. Le serveur les range dans `paris.json` (`comptes`, `p_comptes()`), le message final affiche les **totaux** (à encaisser, à verser, lots du podium) — **pas les noms** : qui doit quoi reste privé comme sur le site — et le bot envoie **un MP à chaque parieur relié à Discord** (son solde, à qui le régler) et **le carnet complet au banquier** (`p_discord_mp()`). Un solde déjà envoyé n'est pas renvoyé ; republier après une correction n'envoie qu'aux soldes changés, marqués « Correction » (`mp` dans `paris.json`). « 📋 Mes paris » redonne son solde. MP refusé (MP fermés) = noté dans le journal, rien d'autre.
  - ⚠ Routage : préfixes `tpari:` / `tparim:` / `tparimes:` déclarés dans `detect_route()` de `discord_interactions.php` → route `paris`. **Ne jamais les retirer** : les messages déjà postés gardent leurs boutons. Aucune commande slash à enregistrer.
- **Page tenue à jour pendant le tournoi** (bug du premier vrai tournoi, 2026-10-10) : la page ne se rechargeait jamais et « Actualiser » ne relisait que les paris. Un membre qui gardait l'onglet ouvert pariait sur un arbre en retard → « Ce match est déjà joué », d'où « on n'arrive pas à parier avant la finale ». Désormais `rafraichir()` relit tournoi + paris : toutes les 20 s pendant un tournoi en cours (pas si une fenêtre de saisie est ouverte ni si l'onglet est caché), dès qu'on revient sur la page (`visibilitychange` — sur téléphone on passe sans cesse de Discord au site), après un pari refusé, et sur « Actualiser ».
- **Plafond : 10 000 Solaris par pari** (`PLAFOND_PARI` dans l'API, `PLAFOND` dans `tournoi-paris.js` : les deux à changer ensemble).
- **Cagnotte partagée (pari mutuel)** : toutes les mises d'un pari sont mises en commun, ceux qui ont vu juste se les partagent **au prorata de leur mise**. Les cotes affichées (×2,40…) en découlent et bougent avec les mises. Le banquier ne gagne ni ne perd rien. **Une cagnotte sans aucun gagnant va aux lots du tournoi**, ainsi que les quelques Solaris d'arrondi (chaque gain est arrondi à l'unité inférieure) : la banque tombe toujours juste (`encaissé = versé + lots`, vérifié par le banc d'essai).
- **Répartition des lots des paris sur le podium : 50 % au vainqueur, 30 % au 2ᵉ, 20 % au 3ᵉ** (`REPARTITION_LOTS` dans `tournoi-paris.js`, `repartirLots()`). Deux 3ᵉ ex æquo (simple élimination sans petite finale) se partagent les 20 %. La part d'une place vide (tournoi à deux joueurs) et les Solaris d'arrondi reviennent au vainqueur : tout est distribué. La part de chacun s'affiche dans l'onglet Paris (le lauréat la voit dans son encart), dans le carnet du banquier avec sa case « Réglé » (clé de règlement `lot:<id joueur>`), et sous chaque place dans l'annonce Discord des résultats (la page envoie `paris_lots = {idJoueur: Solaris}`).
- **Les participants parient, mais jamais contre eux-mêmes** (règle révisée en 2026-10 : la première version leur interdisait leurs combats et le vainqueur, « trop compliqué » dans un tournoi ouvert à tous où presque tout le monde joue). Dans **leur propre combat**, seulement sur **leur camp** (eux en duel, leur équipe sinon) ; partout ailleurs, **y compris le vainqueur du tournoi**, comme tout le monde (le vainqueur a d'abord été limité à son équipe, jugé trop strict à l'usage : Lorhelyne ne pouvait miser que sur elle). Personne n'a ainsi intérêt à perdre. `p_contre_soi()` côté API (refus au dépôt + champ `contre_soi` recalculé à chaque lecture : un joueur changé d'équipe après coup voit son pari annulé s'il vise désormais l'adversaire). Retirer son pari reste toujours possible. Le rapprochement parieur ↔ joueur se fait par compte Discord, sinon par nom. Dans la page, seuls les boutons autorisés sont cliquables (son côté de son propre combat).
- **Tournois par équipes** (2v2, 3v3, 4v4) : on parie sur les **équipes**, participants de l'arbre (`p_participants()` côté API, `res.joueurs` côté module). Le camp d'un joueur est son équipe (`p_camp()`) ; un remplaçant sans équipe n'a pas de camp et parie librement. Les lots des paris vont à l'équipe : le banquier verse sa part, les membres se la partagent.
- **Qui voit quoi** : un membre voit les cagnottes (montants et nombre de parieurs par combattant), ses propres paris et son solde ; **qui a misé quoi** reste aux organisateurs. L'orga a le **carnet du banquier** : solde de chaque parieur (« te doit » / « à lui verser »), case **Réglé** (le montant réglé est retenu, et un écart est signalé si une correction de score change le solde ensuite), liste de tous les paris avec **Annuler** (erreur de saisie), journal des paris.

**Architecture** : même doctrine que l'arbre. `epice/tournoi-paris.js` (module pur) calcule **tout** le bilan à partir des paris bruts et de l'arbre résolu ; **rien n'est stocké d'autre que les paris**, chacun avec l'affiche qu'il visait. Une correction de score qui change l'affiche d'un match annule d'elle-même les paris posés sur l'ancienne ; une correction du vainqueur retourne le bilan ; un retour en préparation annule les paris de match. Banc d'essai : **`node epice/tournoi-paris.test.cjs`** (21 tests : prorata, cagnotte orpheline, arrondis, corrections, combattants, fenêtre de pari, 2v2, répartition des lots…). L'API (`paris`, `parier`, `paris_ouvrir`, `paris_verrou`, `paris_prolonger`, `paris_annuler`, `paris_regle`) ne fait que vérifier les règles de dépôt.

- **Stockage à part** : `epice/data/paris.json` (gitignoré), **pas** dans `tournois.json`. Chaque pari ferait sinon monter le numéro de version du tournoi, et l'orga en train de saisir un score se verrait refuser sa sauvegarde (« modifié entre-temps ») à chaque mise d'un membre. Même verrou lecture-modification-écriture (`t_mutate(…, 'paris.json')`). Supprimer un tournoi supprime ses paris.
- **Le serveur ne connaît pas l'arbre** : il ne peut pas vérifier qu'une affiche envoyée est celle du moment. Sans gravité : une affiche inventée ne correspond à aucun match réel, et le bilan l'annule.
- **Anonymat — piège évité** : la page a besoin de savoir si un parieur combat dans ce qu'il vise. La première version envoyait l'id du combattant (`joueur: "j1"`) sur chaque pari, y compris les paris anonymisés des autres : ça trahissait **qui** avait parié. Le serveur envoie désormais un simple booléen (`contre_soi`), calculé contre l'affiche du pari (équivalent, puisqu'un pari dont l'affiche diffère du match réel est de toute façon annulé).
- Fichier créé par PHP → `t_mutate` le passe en **664** à sa création (cf. piège n° 6 d'AGENTS.md).

**Guide des paris** : `epice/paris-aide.html`, page statique avec 8 captures réelles (`epice/img/paris/*.png`, dont le message du bot sur Discord, prises sur un tournoi de test aux noms fictifs, en Chrome headless au banc d'essai). Liée depuis l'onglet « 🎲 Comment parier » de la barre de `tournois.html` et depuis l'encadré des règles de l'onglet Paris. Même clé d'accès (`debrief`) que la page des tournois. À refaire si l'onglet Paris change d'aspect.

**Guide de l'organisateur** : `epice/orga-aide.html` (+ 4 captures `epice/img/orga/*.png`, dont la console), lié par le bouton « 📖 Guide de l'orga » de la barre d'organisation (visible des seuls gestionnaires). Né du premier vrai tournoi : l'orga enchaînait les combats en jeu et saisissait les scores à la fin, si bien que les combats suivants restaient « Vainqueur du match … » et que **personne ne pouvait parier**. Le guide est construit autour de cette **règle d'or** (un combat fini = son résultat saisi tout de suite, avant de lancer un combat qui en dépend) et de la boucle d'un combat : prêt → on parie → ⏱ lancer (1ᵉʳ clic) → résultat (clic suivant) → 📣 annoncer les suivants.

**Déploiement des paris** : `epice/tournoi-paris.js` **avant** `epice/tournois.html` (dépendance dure : sans le module, la vue d'un tournoi ne s'affiche plus), puis `epice/tournois-api.php` (paris + droits du créateur + message Discord), `epice/discord_paris.php` **puis** `discord_interactions.php` à la racine (parier depuis Discord : le routeur seul enverrait vers un fichier absent), `epice/discord_sortie.php` (libellé du bouton et phrase de l'encart), `epice/paris-aide.html`, `epice/orga-aide.html` et les dossiers `epice/img/paris/` et `epice/img/orga/`. `epice/tournoi-engine.js` est déjà en prod (équipes), identique. Un encart déjà posté garde l'ancien libellé jusqu'à sa prochaine mise à jour (une inscription, par exemple). ⚠ La page suit la visibilité d'**Activité Guilde** (clé `debrief`) : pour que toute la guilde puisse parier, cette page doit être visible de tous les membres.

**Déploiement** (dans `/v2` d'abord) : `epice/tournoi-engine.js` **avant** `epice/tournois.html` (la page meurt sans le moteur), `epice/tournois-api.php`, `epice/discord_sortie.php`, `epice/debrief.html` (onglet-lien), `pages.js` (description de la tuile Activité Guilde), `account.html` (libellés des 3 activités). Vérifier que `epice/data/` est inscriptible par `www-data`. Optionnel : `tournoi_channel_id` dans la config. **Bannière** : `epice/img/sortietournoispvp.jpg`, à envoyer avec le reste — déclarée dans le code (champ `'image'` des trois activités Tournoi, résolu avec `site_url`), donc **rien à mettre dans la config** ; une entrée `banners[tournoi_*]` reste prioritaire. Elle illustre aussi les annonces de lancement et de résultats.

**Déploiement des tournois par équipes** : trois fichiers seulement, `epice/tournoi-engine.js` (**d'abord**, la page appelle `E.estEquipes` dès le chargement) puis `epice/tournois.html` (`?v=tournois-4`) et `epice/tournois-api.php`. Aucune config, aucun changement côté bot. Les tournois existants n'ont pas `options.equipe` : ils restent en duel.

---

### Registre des plans de la guilde (`plans_api.php`) — ✅ EN LIGNE SUR `/v2`, PAS EN PROD

> **État au 2026-08-10** — lots 1 et 2 livrés, déployés sur `/v2` et **testés fonctionnels** (page de partage + commande Discord `/plan` sur le serveur de test, via l'app « DuneMap Dev »). **Rien n'est en production.**
>
> **Pour reprendre** : lot 3 (vues site), les augmentations, et la mise en production. Détail en fin de section.

Répond à deux questions qu'aucun outil ne tranche : **qui peut me crafter tel plan**, et **que manque-t-il à la guilde entière**. Conçu **Discord-first** : le site sert à la saisie (rare, 30 s), Discord à la consultation (fréquente) — c'est là que vit la guilde.

- **Ce qu'on stocke** : la liste des plans **manquants** de chaque membre, telle que l'addon la produit ; le possédé se déduit (`plans_uniques.json` moins les manquants). Stocker les manquants évite une conversion à l'écriture et colle à ce que le joueur colle réellement.
- **`plans_uniques.json`** (`tools/build_plans_uniques.js`) est l'**univers** des plans uniques apprenables — 350 reconnus sur 366. Sans lui, « possédé » serait indéterminable : l'absence d'un plan d'une liste voudrait dire soit « il l'a », soit « ce plan n'existe pas ». Il règle aussi le cas d'un plan que *tous* possèdent, absent de toutes les listes de manquants et donc invisible sans univers. Les 16 non reconnus sont les 5 sets d'armure (pas des objets individuels) et des variantes de nommage — limite connue et documentée.
- **Partage volontaire.** Un membre qui n'a jamais cliqué « Partager » n'existe pas dans le fichier ; « Me retirer » **supprime réellement** son entrée. Le registre *sert* la personne listée — on la sollicite pour ce qu'elle sait faire — ce qui le distingue du suivi d'activité resté admin-only. Conséquences assumées : **ni classement** (ça transformerait un service en compétition), **ni annonce automatique** quand quelqu'un apprend un plan (bruit + surveillance déguisée).
- ⚠ **Dédoublonnage obligatoire côté page** avant l'envoi : l'index est multilingue, le libellé français et l'anglais du même plan retombent sur le même identifiant. Sans ça on envoie plus d'entrées qu'il n'existe de plans et le décompte des possédés passe en négatif (constaté au test).
- **Fraîcheur affichée, jamais masquée** : la date de dernier partage accompagne chaque nom. Mieux vaut un « probablement à jour » assumé qu'une fausse certitude qui envoie demander un craft à quelqu'un qui ne peut plus le faire.
- `plans_guilde.json` est **gitignoré** (donnée vivante, à ne jamais écraser au déploiement), en `664`.

#### Commande Discord `/plan` (`discord_plan.php`) — lot 2

C'est **ici** qu'atterrit la valeur : le site sert à la saisie, Discord à la consultation.

- **`/plan qui-a <nom>`** — qui peut crafter, **à quel rang**, avec **combien de charges**. `nom` est en **autocomplétion** (interaction **type 4**, réponse **type 8**, **25 choix maximum**, `autocomplete` **incompatible avec `choices`**) : impossible de lister 350 plans en choix figés. Sans saisie, on propose d'abord ce que la guilde possède — plus utile qu'un ordre alphabétique, et ça montre que le registre est vivant. Les plans déjà détenus portent un ✅ dans la liste.
- **`/plan manque`** — angles morts : ce que **personne** n'a (cibles de farm), ce qu'**une seule** personne détient (fragilité). Champs tronqués proprement à ~900 caractères, la limite d'un champ d'encart étant 1024.
- **Réponse publique, pas éphémère** : une réponse éphémère fait reposer la même question la semaine suivante ; une réponse visible devient de la connaissance partagée.
- **Information partielle affichée comme telle** — un membre venu de l'ancien export apparaît « possédé (rang et charges inconnus) », jamais avec un zéro trompeur.
- ⚠ **Les noms doivent être en FRANÇAIS** dans `plans_uniques.json`, sinon l'autocomplétion est inutilisable (on tape « casque », l'index contient « Wayfinder Helm »). `build_plans_uniques.js` va donc chercher `StaticData.Name.LocalizedString` dans `CDT_BaseItems` — même piège que celui documenté plus haut : un StringTable ne donne que l'anglais.
- **Enregistrement : `discord_register_plan.php`, en POST** (jamais PUT, cf. l'incident `/commande`). Le dispatcher racine route `plan`, et son `detect_route` gère désormais **le type 4 comme le type 2** — sans ça l'autocomplétion ne serait jamais routée.

#### Où reprendre

**1. Lot 3 — les vues site.** Le registre complet et surtout les **angles morts** sur écran large : ce que personne ne possède (cibles de farm), ce qu'une seule personne détient (fragilité), croisés avec les lieux de drop dataminés. `plans_api.php` expose déjà l'action `angles_morts`, il n'y a que l'affichage à écrire.

**2. Les augmentations.** L'analyseur les traite **déjà sans modification** (même grammaire, seuls les types changent : `melee`, `ranged`, `generic`). Ce qui manque, c'est un index de noms : `plans_index.json` ne couvre que les schématiques. Il faudra le tirer de `stuff_augments.json` (104 augmentations, 359 niveaux de qualité).

**3. La mise en production.** Fichiers à déployer à la racine :
```
plans.html  plans_api.php  plans_companion.js  plans_uniques.json  plans_index.json
discord_plan.php  discord_register_plan.php  discord_interactions.php
```
Puis ouvrir `discord_register_plan.php` dans le navigateur (en POST, il n'efface pas `/sortie` ni `/commande`), et vérifier que `plans_guilde.json` est inscriptible par `www-data`. Ne **jamais** téléverser `plans_guilde.json` lui-même : c'est PHP qui le crée.

**4. Le point non technique, et le plus décisif.** `plans.html` reste **non documentée** — absente de `menu.html` et de `pages.js`, accessible par URL seulement. Tant qu'elle le reste, seul son auteur alimentera le registre et `/plan qui-a` ne renverra qu'un seul pseudo. Pour que l'outil serve, il faudra soit l'exposer dans le menu, soit diffuser le lien dans le salon Discord.

**Limite connue** : sur les 366 plans uniques, 359 sont indexés. Des 7 restants, 5 sont les **sets d'armure** (Bene Gesserit, Mentat, Planétologue, Maître d'armes, Soldat), qui ne sont pas des objets craftables individuels — c'est normal. Il ne subsiste qu'un vrai trou, « Pseudo Pulse-Sword ». Les trous d'index ne se voient **qu'à l'usage** : c'est une recherche « Laser » restée sans réponse qui a révélé le troisième motif de clé manquant.

### Plans uniques manquants (`plans.html`) — ⏸️ EN PAUSE, NON DÉPLOYÉE

Carnet personnel des plans uniques restant à apprendre. **Page volontairement non documentée côté site** : absente de `menu.html` et de `pages.js`, accessible par URL seulement. **En pause depuis 2026-08-09 : elle reste en l'état, complète et fonctionnelle, mais n'est pas déployée.**

- **Fonctionnement** : on colle l'export de l'addon en jeu, la page liste les plans manquants par tier et catégorie, affiche le lieu quand il est connu, et permet de marquer « appris ». **Stockage 100 % local** (`localStorage`), aucune donnée serveur — la liste évolue et se recolle régulièrement, un plan qui réapparaît ressort de l'historique. La **détection des plans appris au recollage est automatique**, sans confirmation (choix explicite de l'utilisateur).
- **Trois niveaux d'information, jamais mélangés** — c'est la règle qui structure toute la page : le **lieu posé** (★ doré, `g` — un coffre réel dans un niveau, tirant dans un pool Unique : dit où *aller*), le **lieu nommé avec probabilité** (◆ vert, `l`, depuis `stuff_loot.json`), et la **source** sans probabilité (▸ ocre, `s` — grotte, épave, Désert Profond : dit dans quel *type de conteneur* chercher). La **note saisie par l'utilisateur** reste prioritaire et n'est jamais écrasée : le dataminé est affiché comme information dérivée, jamais écrit dans ses données, pour qu'une future extraction n'entre pas en conflit avec ses notes.
- **Aucune probabilité sur les sources ni sur les lieux posés** : elle dépend du pool éligible au tirage, l'afficher serait un faux chiffre.
- **Couverture** : **70 % des 366 plans uniques** ont au moins une piste (13 % à l'origine → 31 → 45 → 55 → 70). 150 plans ont un lieu posé, dont 91 n'avaient aucune autre piste. **Index multilingue** : la reconnaissance des noms marche en français comme en anglais, l'addon ayant changé de langue en cours de route (cf. le piège `CDT_BaseItems` plus haut).
- **Reste ouvert si le sujet est relancé** : 92 emplacements `TO_00`/`TO_02`/`SB_TO` dont la nature n'a pas pu être établie (niveau réduit à un coffre et des décalcomanies, aucun alias lisible dans les collections) — volontairement laissés sans libellé plutôt qu'approximés. Une table de butin non exportée, `DT_LootTable_Rare_Base_Schematics`.
- ⚠ **Piège CSS** : `style.css` impose `html,body{height:100%}` + `body{overflow:hidden}` pour les pages plein écran → toute page longue doit surcharger en `height:auto; overflow:auto` (même contournement que `jeux/hub.html`). C'est ce qui avait causé un bug « la page ne défile pas ».

### Hub Jeux (`jeux/hub.html`)
Mini-jeux de guilde entre membres, avec records et classements. Tuile dédiée dans le menu.
- **Sortie vers le hub, la même partout (2026-12-30)** — un seul fichier, `jeux/retour_hub.js`, porte la présentation et le comportement ; chaque jeu le charge juste après `auth-guard.js`.
  - **Règle** : « ← Hub Jeux » en haut à gauche dans tous les jeux (`a.hub-lien`). Les jeux plein écran et Sandstorm utilisent `.hub-lien--coin`, caché pendant l'action quand `body[data-etat=jeu]`. Quand le jeu a un vrai panneau de pause ou de fin, un bouton « Retour au hub » (`.hub-lien--bouton`) est posé à côté de Reprendre / Rejouer. **Un nouveau jeu doit suivre la même règle.**
  - **Ce que ça corrige** : Spice Runner 3D n'avait aucune sortie dans la pause ; Worm Rider 3D aucune en fin de course (il fallait relancer, Échap, quitter, puis sortir) ; dans Sandstorm Memory le lien existait mais restait **sous** les écrans de début, de niveau et de fin (`.overlay` en `z-index:50`), donc impossible à cliquer.
  - **Score** : le lien attend la fin de l'envoi en cours (« Envoi du score… », 4 s au plus) avant de quitter la page. Il surveille les `POST` vers `scores_api.php` en enveloppant `fetch` : un jeu qui appellerait l'API autrement ne serait pas couvert.
  - Ce sont de vrais liens : si `retour_hub.js` manque sur le serveur, on sort quand même, sans habillage. **Bumper `?v=`** dans les neuf pages si on le modifie.
  - Quitter en pleine partie n'enregistre pas le score (inchangé) ; les pauses le disent maintenant.
- **Bonus de précision : un tir à cheval sur deux vagues (2026-09-19)** — ⚠️ **bug trouvé en relecture croisée, reproduit avant correction.** Un tir lâché en fin de vague explose souvent pendant la suivante. Le TIR était compté dans le dénominateur de la vague N (à l'appui sur la détente) et son UTILITÉ dans le numérateur de la vague N+1 (à l'explosion) : le taux pouvait donc **dépasser 100 %**. Reproduit à **200 %, soit 1 600 points de bonus pour un plafond prévu à 400** — et exploitable en rafale de fin de vague suivie d'un silence, pour ~10 000 points par vague. Plafonner le taux à 1 aurait masqué le problème sans le corriger (la vague N perdait toujours une utilité qui lui revenait).
  - Correction à la racine : **un tir est rattaché à la vague où sa CHAÎNE S'ACHÈVE**, jamais à celle où on a appuyé. Un tir entre dans la comptabilité quand sa **dernière** explosion s'éteint (`chain.compte`, vérifié en s'assurant qu'aucune autre explosion vivante ne partage la chaîne) — numérateur et dénominateur sont alors toujours dans la même vague, et le taux est **borné par construction**, pas par un `min()`. Une chaîne de trois victimes reste **un** tir au dénominateur. Les compteurs `waveShots`/`waveUseful` sont remplacés par `tirsResolus`/`tirsUtilesResolus`.
  - Deux tests de régression ajoutés (22 au total). L'équilibrage est inchangé — les quatre profils simulés bougent de moins de dix points —, ce qui confirme que c'était un cas de bord exploitable et non une inflation générale.
- **Catalogue des jeux : un fichier à lui seul (2026-09-19)** — `jeux/games_catalog.php` ne fait que `return [...]`. Il n'inclut rien, ne démarre aucune session, ne dépend d'aucune configuration. C'est ce qui permet au cron de reset de le lire **sans traîner derrière lui `discord_oauth.php` et son `session_start()`** : la première version faisait `require_once scores_api.php`, ce qui marchait (c'est déjà ce que fait `add_score_admin.php`) mais donnait à un cron une dépendance à l'authentification dont il n'a aucun besoin — et un point de panne de plus pour un script dont la panne est silencieuse une semaine sur une. `scores_api.php` le charge par `define('GAMES', require …)` : `const` ne peut pas être initialisée par un `require`. Vérifié que `isset(GAMES[...])`, `score_ceiling()` et `add_score_admin.php` fonctionnent à l'identique.

- **Catalogue des jeux : les DEUX dernières copies en dur supprimées (2026-09-19)** — la tuile de Dernier Rempart restait à « — » au lieu d'afficher son record. Cause : `jeux/hub.html` avait **une quatrième copie** de la liste des jeux dans `loadRecords()`, oubliée lors de l'ajout du jeu (elle contenait encore `sandwalk`). Elle est désormais **dérivée du DOM** — `document.querySelectorAll('.record-line[id^="record-"]')` — donc ajouter une tuile suffit, il n'y a plus rien à tenir à jour. Et `account.html` en avait **une cinquième** (`GAME_LABEL`) : un score de Dernier Rempart s'affichait comme `dernier_rempart` dans « Mes records ». Elle est maintenant remplie depuis l'API (`action=games`) au chargement, avec repli sur l'identifiant brut si l'appel échoue.
  - **Bilan du chantier** : le catalogue existait en **cinq exemplaires** (`scores_api.php`, `weekly_reset.php`, deux dans `hub.html`, un dans `account.html`). Il n'en reste qu'un, `GAMES` dans `scores_api.php` ; les autres le lisent ou le dérivent. Les deux listes restantes dans `hub.html` (`GAME_NAMES` et les onglets) sont des libellés d'affichage, à vérifier si un jeu est ajouté — c'est le seul endroit où il faut encore penser.

- **Reset hebdo : une seule liste de jeux (2026-09-19)** — ⚠️ **trou trouvé en intégrant Dernier Rempart.** `jeux/weekly_reset.php` tenait **sa propre copie en dur** du catalogue (`const GAMES = ['orni_flap' => …]`), distincte de celle de `jeux/scores_api.php`. Conséquence : un jeu ajouté à l'API rejoignait le classement, les records et les annonces de podium, **mais jamais l'annonce hebdomadaire** — son champion de la semaine était balayé par le reset du mardi sans avoir jamais été nommé, ni dans « Champions de la semaine », ni dans « Hall of Fame ». Exactement la même classe de disparition silencieuse que le plafond `max_score`, et invisible jusqu'au mardi suivant. `weekly_reset.php` fait désormais `require_once scores_api.php` et lit `GAMES` : **une seule source**. Un jeu déclaré mais sans aucun score s'exclut tout seul (`if ($best)`), donc déclarer un jeu en avance ne pollue rien, et le jour où il est livré il est déjà câblé. L'ordre de `GAMES` étant celui de l'annonce et de l'action `games`, le dernier jeu arrivé est placé en dernier pour suivre l'ordre des tuiles du hub.
  - Vérifié en `--dry` avec un magasin de scores simulé : Dernier Rempart apparaît dans les deux blocs de l'annonce. Vérifié aussi que `add_score_admin.php dernier_rempart …` fonctionne, que le lien construit pour Discord est bien `…/jeux/dernier_rempart.html` et que `score_ceiling()` répond pour ce jeu.
  - **Pour tester le webhook sans truquer un record** : `php scores_api.php --test-discord dernier_rempart` poste quatre fausses annonces (rang 1/2/3 + meneur de la semaine). ⚠️ Elles partent sur le **vrai** canal si `data/discord_webhook.txt` est présent.

- **Dernier Rempart — vignette et tuile du hub (2026-09-19)** : `jeux/img/thumb_dernier_rempart.jpg` (731 × 487, 225 Ko), générée par l'utilisateur dans **le style des cinq autres vignettes** — caricature à l'encre en camaïeu d'ocre, pas le concept art réaliste du décor de jeu. La distinction compte : la carte du hub pointait jusque-là sur `rempart_arrakis.webp`, c'est-à-dire la plaque de fond photoréaliste, et détonnait au milieu de cinq dessins humoristiques. **La vignette est commitée**, pas seulement déposée sur le serveur (cf. le piège de déploiement des images Sandstorm Memory plus bas). Le hub compte désormais six tuiles et six onglets de classement.
  - `sandwalk` reste dans `GAME_NAMES` sans carte ni onglet : c'est volontaire. La Marche du Désert a été retirée (2026-10-24), mais garder son nom dans la table évite d'afficher un identifiant brut si un score de test traîne.

- **Dernier Rempart — carte de démarrage et scintillement (2026-09-19)** — ✅ EN PROD : le panneau latéral détaillait les quatre menaces avec leurs valeurs en points et trois paragraphes de règles — **trop précis, et ce n'est pas ce qu'on voit dans un jeu**. Il est ramené au seul **classement de guilde**, comme l'encart « Cette semaine » des cinq autres jeux. Les règles passent dans une **carte de démarrage** à l'intérieur de la scène, sur le modèle d'Orni Flap / Spice Runner / Muad'Dib Rescue : titre, une phrase de consigne, les quatre silhouettes de menaces avec leur seul nom (aucun chiffre), le bouton, et une ligne d'aide portant le record personnel. Les icônes sont les **mêmes canvas** qu'avant (`[data-munition]`, rendues par `RempartView.munition()`), simplement déplacées — donc aucune divergence possible entre la légende et le moteur de rendu. Grille à 4 colonnes et **pas** de `flex-wrap` : en flex la rangée se réorganisait en 3+1 dès que le panneau se resserrait. La ligne d'aide n'est plus masquée sous 550 px puisqu'elle porte maintenant le record. Les deux paragraphes de règles sous la scène sont remplacés par la seule ligne de commandes, comme ailleurs dans le hub.
  - **Grains de sable scintillants** : 330 particules au lieu de 70, en deux populations — le sable ordinaire, et **30 % d'« éclats »** pris dans la lumière rasante. Chaque grain a sa **phase et sa fréquence propres** : le scintillement est un battement individuel, jamais un clignotement global (sinon tout l'écran pulse ensemble et ça se lit comme un défaut d'affichage). Un facteur `rasance` fait accrocher davantage les grains proches de l'horizon, là où le soleil couchant est bas. **Pas de halo, et des grains sous le pixel** : une première version dessinait chaque éclat en deux disques (auréole + cœur clair) de 1,4 à 2,6 px — le retour utilisateur a été immédiat et juste, « on dirait des lucioles ». C'est l'auréole qui fait la bestiole : un grain de sable dans la lumière rasante est un **éclat sec**, pas une source lumineuse. Version retenue : un simple `fillRect` de 0,55 à 1,25 px, **allongé dans le sens du vent** (`lx ≈ taille × 1,7-2,9`, `ly = taille × 0,75`) pour la traînée, et le scintillement porté uniquement par le battement d'opacité. Le battement des éclats est en **puissance 3** : en puissance 6 le glint était juste mais si bref que presque aucun grain n'était allumé à un instant donné, et le ciel redevenait vide — le réglage se joue entre « luciole » et « désert mort ». **Attention en réglant** : le banc d'aperçu réduit le canvas de 960 px à ~760 px, alors qu'en jeu il est *agrandi* vers 1 200 px. Les grains y paraissent donc plus petits qu'ils ne le seront — ne pas surcompenser sur la capture.

- **Dernier Rempart — refonte du barème (2026-09-19)** — ✅ EN PROD : audit chiffré (8 parties simulées par profil de joueur, quatre politiques de tir) avant de toucher quoi que ce soit. Constat : **le score était à 66-79 % un simple compteur de destructions**, le bonus de chaîne pesait 10-17 %, la survie 6-9 %. Trois incohérences dont deux inversions franches :
  - le **multiplicateur ×6 annoncé à l'écran d'accueil exigeait seize victimes d'une seule explosion**, alors que les meilleures parties plafonnent vers cinq — une promesse inatteignable ;
  - **`fast` payait 100, comme `normal`**, en allant 48 % plus vite : la cible la plus dure payait comme la plus facile. **`armored` payait 150 pour DEUX tirs**, soit 75/tir contre 100/tir pour un normal — la cible la plus impressionnante était le pire rendement du jeu, et elle est en plus **plus lente** (×0,82), donc pas difficile, juste épaisse ;
  - **une ogive laissée se séparer rapportait plus que la même ogive interceptée** (200, voire 300 avec les sauvetages, contre 125) alors que la légende du jeu dit « interceptez avant la séparation ». Le barème payait l'inverse de la consigne, et récompensait le joueur de prendre le risque qu'on lui dit d'éviter (les deux enfants visent **deux bâtiments différents**).
  - Enfin le **« % utiles » affiché dans le HUD n'entrait jamais dans le score** : deux joueurs à 28 000 pouvaient avoir 50 % et 79 % de tirs utiles sans que le classement les sépare.

  Barème retenu : `VALEUR = {normal 100, fast 150, split 250, armored 200}` + `VALEUR_DEBRIS = 60` (un enfant d'ogive est un débris, pas une cible neuve → intercepter vaut 250 contre 120) ; chaîne `1 + ⌊(n−1)/2⌋` plafonnée à **×4**, calée sur l'atteignable, et l'écran d'accueil annonce enfin la vraie valeur ; sauvetage `+50 × multi` au lieu de `+50` fixe (à plat il devenait du bruit dès que la chaîne montait, alors que c'est l'interception la plus risquée) ; fin de vague scindée en **deux lignes annoncées séparément** — `tenue = bâtiments debout × 75 × vague` (à 150 fixe, survivre à la vague 11 et ses 62 missiles payait comme la vague 1 et ses 22) et `précision = 400 × (tirs utiles de la vague / tirs de la vague)²`. Le carré est volontaire : 90 % → 324, 60 % → 144, 40 % → 64, il récompense la maîtrise et non la moyenne.

  Effet mesuré sur les mêmes 8 graines : l'écart entre le joueur pressé (50 % de tirs utiles) et le joueur discipliné (79 %) passe de **×1,83 à ×2,06**, et la précision devient une ligne visible toutes les 15 s dans le bandeau de vague — en rouge sous 50 %, en or au-dessus de 75 %. **Point resté ouvert et assumé** : le profil « très patient » (meilleures chaînes, 5,1 de moyenne) marque toujours moins que le profil discipliné, parce qu'attendre les groupes coûte plus de destructions que le bonus n'en rapporte. C'est défendable — l'attente oisive doit perdre — mais si on veut que la patience gagne, c'est le palier de chaîne qu'il faudra descendre encore, pas les valeurs de base. **Aucun score n'a jamais été enregistré pour ce jeu**, donc aucune rétrocompatibilité de classement à préserver. Quatre tests ajoutés (20 au total) : valeur par type, interception d'ogive strictement gagnante, sauvetage suivant le multiplicateur, et les deux lignes de fin de vague. Ressources JS en `?v=7`.

- **Dernier Rempart — passe direction artistique (2026-09-19)** — ✅ EN PROD : le prototype arrivait avec sa propre identité (bleu glacier `#93e5ee`, gris ardoise, Georgia) qui ne ressemblait à aucun des cinq autres jeux. Reprise sur la palette commune du hub (`--bg:#0a0402`, `--gold:#cda434`, `--text:#f5deb3`, `--muted:#7c5e2a`, titre `'Cinzel', Georgia, serif`), **le bleu froid n'étant plus qu'une couleur de jeu réservée à l'impulsion Holtzman** — c'est le seul élément à l'écran qui n'est ni poussière ni feu, et le garder unique le rend lisible au premier coup d'œil. Couleurs de munitions réchauffées (`#ff7a55` / `#ffc94f` / `#e08ad0` / `#d8cbb4`) en gardant quatre teintes distinctes : la légende de l'aside suit les mêmes valeurs que le moteur de rendu, à ne pas laisser diverger.
  - **Le fond est devenu animé.** La plaque peinte `rempart_arrakis.webp` est conservée mais réchauffée en `soft-light` (un aplat `source-over` écrase le modelé du rocher), puis surmontée de couches procédurales dans l'esprit du `drawSky()` de Worm Rider : étoiles scintillantes cantonnées au ciel dégagé (jamais sur les falaises latérales), halo de lune en respiration lente, nappes de poussière haute en **dégradé radial** — un dégradé linéaire horizontal laisse les bords haut/bas francs et neuf ellipses de ce type lisent comme des bandes de balayage —, brume d'horizon, crêtes de sable et 70 grains en suspension. Le vent est la somme de deux sinus déphasés avec des rafales en puissance cubique : aucun défilement mécanique, aucune boucle perceptible.
  - **La tempête raconte la difficulté** : `tempete = (vague / 8) ^ 0,55` fait monter quatre rideaux de poussière depuis l'horizon et assombrit le haut du ciel via un **dégradé** vertical. La courbe est calée sur les parties **réelles**, pas sur la vague maximale théorique : un premier jet linéaire `(vague − 2) / 9` ne devenait spectaculaire qu'en vague 11, que presque personne n'atteint — l'immense majorité des parties se jouait donc dans un décor vide. Avec la racine, l'ambiance est déjà installée en vague 1 (0,32), l'essentiel du changement visible se joue entre 1 et 5 (0,32 → 0,77) et la saturation n'arrive qu'en vague 8. Règle à retenir pour les autres jeux : **une progression visuelle doit être calée sur la partie médiane, pas sur le record**. Premier essai en aplat plein écran : tout le relief des falaises disparaissait en bouillie ocre — à ne pas refaire. Le décor est entièrement figé sous `prefers-reduced-motion`, et les nappes hors champ ne paient pas leur dégradé.
  - **Vérifié à l'image**, pas au jugé : le pane navigateur n'exécute jamais `requestAnimationFrame` sur un onglet caché, donc un jeu canvas ne s'y teste pas en l'état (cf. AGENTS.md). Contournement retenu : une page jetable qui instancie moteur + vue, avance la partie à la main (`g.step`/`v.advance`, base rendue invulnérable pour atteindre la vague voulue) et appelle `v.draw()` **une seule fois** depuis `img.onload`. Captures comparées en vague 1, 6 et 11, en 960 px et en 375 px.

- **Dernier Rempart — édition guilde 1.0 (2026-09-19)** — ✅ EN PROD : chauffe abaissée de 22 à 19 par tir (~14 %), soit six tirs rapides depuis froid au lieu de cinq avant blocage, refroidissement inchangé. Le reste de l'équilibrage V2 est conservé. Architecture industrielle minérale illustrée via jeux/img/rempart_buildings.png (atlas transparent original ImageGen, 3 cases, 1,84 Mo), habillage laiton/pierre, écran de bilan en six indicateurs et classement accessible sur mobile. Le rendu procédural reste le repli si l'atlas manque. Les scores refusés restent renvoyables après une relance, en mémoire pour la session de page (pas après fermeture). Version JS ?v=3. Sons de synthèse existants conservés, aucun enregistrement officiel extrait. **Guide de livraison : jeux/DERNIER_REMPART_LIVRAISON.md**, à lire avant remplacement de hub/API. Ne pas confondre « édition 1.0 » et validation réelle du classement authentifié, qui reste à faire dans /v2.
  - Tests : 20 tests moteur, tests interface (dont renvoi après relance), lint JS/PHP. Résultats sur 24 graines : balayage 17 s, tirs dirigés 42 s, anticipation espacée 82 s. Vérification du rendu de l'atlas dans le navigateur. Les paragraphes V1/V2 ci-dessous sont l'historique, pas les paramètres de la version 1.0. Le serveur d'aperçu sert maintenant six fichiers ; port optionnel : node tools/preview_rempart.cjs 8769.
- **Dernier Rempart — passe maîtrise V2 (non déployée)** : le retour humain sur V1 (« cliquer partout suffit ») a invalidé le test de hasard pur comme seul critère. Ajout de politiques de balayage continu et d'arrosage dirigé. Chauffe +22 par tir, refroidissement 48/s après 0,12 s sans tir, blocage à 100 jusqu'à 30 (~1,6 s), sans supprimer l'impulsion de secours. Tir espacé de 0,62 s soutenable sans surchauffe. Explosion initiale rayon 44 / durée 0,48 s (V1 : 70 / 0,95), propagation 42 / 0,5 s ; suppression du remboursement d'énergie par victime. Bonus supplémentaire par chaîne issue du même tir : +50 à la deuxième victime, puis +50 de plus par victime jusqu'à +250 ; cinq missiles normaux en une chaîne valent 1 200 contre 500 par cinq tirs isolés, hors sauvetages. Un tir qui brise seulement un blindage compte comme utile. Jauge de température/blocage visible, taux de tirs utiles, surchauffes et bonus dans le bilan. Les scores V1/V2 ne sont pas comparables ; aucun score live n'a été envoyé pour ces prototypes. Ressources JS passées en `?v=2`.
  - **Validation V2** : 20 tests moteur + tests interface, 120 simulations sur 24 graines par politique, limite 180 s sans utiliser l'impulsion. Moyennes : inaction 14 s ; hasard et balayage 16 s ; arrosage dirigé 40 s ; anticipation avec tirs espacés 82 s. Ce sont des stratégies automatisées, pas une estimation de la durée d'une partie humaine. Vérifier le ressenti avec l'utilisateur : pas d'accélération des ennemis dans cette passe. Les réglages historiques V1 ci-dessous sont conservés pour comprendre l'itération, les valeurs de ce paragraphe les remplacent.
- **Dernier Rempart — prototype isolé, NON DÉPLOYÉ (2026-09-18)** : nouveau jeu de défense arcade inspiré de [Missile Command: Recharged](https://atari.com/products/missile-command-recharged), branche `codex/dernier-rempart`. Souris/tactile : viser devant les missiles, clic ou maintien pour tirer ; Espace/bouton : impulsion de secours ; P/Échap : pause. Trois bâtiments de 3 PV, trois lanceurs automatiques, 12 intercepteurs avec recharge de 3,1/s. Les explosions propagent des chaînes (multiplicateur plafonné à ×6), les sauvetages près du sol donnent +50, les interceptions rechargent l'impulsion. Aucun avantage permanent ni attente entre parties. La Marche du Désert reste conservée mais sa carte et son onglet de classement sont remplacés dans cette branche ; aucune suppression de son code ou de ses scores.
  - **Tourelles articulées (2026-09-19, non déployé)** : socle fixe issu du bas du sprite, tête blindée et deux tubes dessinés en canvas, rotation amortie vers la souris/le doigt, recul et éclair au tir (effets réduits selon préférence). Tourelle centrale décalée à x=385 pour ne plus masquer la vie/le nom Énergie. Positions partagées par le moteur et le rendu ; tirs émis à la bouche du canon et orientation synchronisée au tir. Cela modifie légèrement les temps de trajet, pas la chauffe ni la cadence. Test dédié jeux/tests/dernier_rempart_turrets.test.cjs à 30/60/120 Hz. Cache JS ?v=5, aucun nouvel asset à envoyer.
  - **Habillage des armes (2026-09-19, non déployé)** : sprite original ImageGen dans jeux/img/rempart_battery.png. Remplacement des flèches par roquettes, dards rapides, ogives à sous-munitions et obus blindés ; silhouettes canvas identiques dans le ciel et dans la légende. Blindage indiqué par deux plaques latérales, pas un bouclier énergétique. Adaptations arcade, pas des objets officiels extraits. Ajouter impérativement le PNG à la livraison. Sources et prompt dans jeux/img/rempart_art.md.
  - **Cadence / variété** : premières menaces à 0,25 s, vagues initiales de 18 s sans interruption de la simulation. Dards rapides dès la vague 2, charges se divisant dès la 3, blindés demandant deux explosions DISTINCTES dès la 4. Éventail, tirs croisés, siège ciblé ; chaque cinquième vague comporte 8 menaces supplémentaires. Après la quatrième vague, intervalle progressivement réduit jusqu'à 12 s. Un point réparé par vague sur le bâtiment vivant le plus endommagé, jamais de résurrection.
  - **Architecture / pièges** : simulation indépendante du DOM (`dernier_rempart_engine.js`), rendu (`dernier_rempart_view.js`), interface/audio/scores (`dernier_rempart.js`), page HTML. Sous-pas 120 Hz et collision balayée ; chaque explosion mémorise les cibles déjà touchées, sinon le blindage serait consommé en deux images. L'impulsion ne se recharge pas avec ses propres victimes. Limites de particules et de menaces, pause automatique sur perte de focus/onglet masqué ; le temps de pause ne compte pas dans la durée soumise. Sons synthétisés distincts, volume modéré, pas de sons extraits du jeu officiel. Effets sans secousse de visée, réduction des effets selon la préférence système.
  - **Scores** : ajout à `GAMES` uniquement, plafond dynamique existant conservé. Le record personnel affiché provient du serveur, pas d'un score local non accepté. Refus et panne réseau visibles, bouton de nouvelle tentative. Mode local sans aucun appel à l'API. L'intégration réelle avec session Discord et classement doit encore être validée par l'humain dans `/v2` (ne pas envoyer de scores de test en production).
  - **Vérifications** : `node jeux/tests/dernier_rempart.test.cjs` (15 tests et 72 simulations de 180 s maximum), `node jeux/tests/dernier_rempart_ui.test.cjs` (DOM/canvas simulés, contrôles et réponses API acceptée/refusée/hors réseau), `C:\php\php.exe -l jeux/scores_api.php`. Sur 24 graines : inaction ~14 s, tir aléatoire ~43 s ; la visée anticipée est nettement supérieure. Ce banc d'essai ne mesure PAS le plaisir humain ni la difficulté ressentie. Aperçu navigateur vérifié au bureau et en portrait 390 px, pause et relance vérifiées.
  - **Essai / livraison** : `node tools/preview_rempart.cjs` puis `http://127.0.0.1:8768/jeux/dernier_rempart.html`. Le serveur est lié exclusivement à 127.0.0.1, avec liste blanche de cinq fichiers ; garde retirée de la réponse locale en mémoire, jamais du fichier livré. Pour `/v2`, envoyer les **trois JS, le HTML et `jeux/img/rempart_arrakis.webp`**, puis `jeux/scores_api.php` et `jeux/hub.html` pour le classement/l'accès. Vérifier les différences de hub/API avec la version réellement en ligne avant remplacement (main ≠ prod), préserver `jeux/data/`, puis Ctrl+F5. Pas de déploiement effectué. Fond original généré via ImageGen, ~100 Ko, prompt et provenance : `jeux/img/rempart_art.md`.
- **7 mini-jeux** : Orni Flap, Sandstorm Memory, Spice Runner et Worm Rider (en 3D, plus leurs versions classiques), Muad'Dib Rescue, Dernier Rempart, Brise-Glace. La Marche du Désert, jamais déployée, a été retirée le 2026-10-24 — cf. plus bas.
- **Scores** : sauvegarde automatique par joueur (`jeux/scores_api.php`), un score soumis alimente **deux classements en parallèle** : `jeux/data/scores.json` (**Hall of Fame**, all-time, jamais remis à zéro) et `jeux/data/scores_weekly.json` (**classement hebdomadaire**, semaine en cours). Anti-triche (hash + cooldown) tranché **une seule fois** sur le store all-time, pour ne pas pouvoir contourner le cooldown juste après un reset hebdo.
  - **Piste d'amélioration, pas construite (2026-12-28) — signaler les scores douteux, sans jamais les refuser.** Aujourd'hui la signature d'un score est calculée côté navigateur et la durée annoncée n'est pas recoupée : un score inventé peut passer. Idée retenue :
    - ticket à usage unique donné par le serveur au début de la partie ; à l'arrivée, vérifier qu'il s'est écoulé **au moins** la durée annoncée et que le score est plausible pour cette durée ;
    - **enregistrer le score dans tous les cas** (ticket absent, page en cache, coupure réseau, panne du contrôle) et tenir seulement une liste de signalements **réservée aux admins** : un refus a déjà mangé deux vrais records (Neuroch, Bahlor). Les refus actuels ne changent pas ;
    - commencer par Spice Runner 3D et Worm Rider 3D. Repère Spice Runner 3D : le robot du moteur marque 254 à 276 points/s sur une course de 168 358 points.
- **Remise à zéro hebdomadaire** (2026-07-14) : `jeux/weekly_reset.php`, lancé par CRON **chaque mardi 05:00 UTC** (= 7h Paris été, 6h Paris hiver — le serveur tourne en UTC et on n'y touche pas, les resets carte/DD sont calés dessus ; le hub affiche « à l'aube » plutôt qu'une heure fixe pour ne pas se contredire avec la tempête in-game). Sous prétexte lore qu'**une tempête de Coriolis vient de balayer Arrakis**, calcule le champion de la semaine par jeu, poste l'annonce dans Discord (webhook `jeux/data/discord_webhook.txt`, même fichier que les records) avec **deux blocs séparés** (`fields` Discord) : « 🏆 Champions de la semaine » (frais, remis à zéro) et « 🏛️ Hall of Fame — le score à détrôner » (repère all-time, lecture seule de `scores.json`, jamais modifié par ce script — donne un objectif à viser plutôt qu'un classement froid). Archive l'état sortant dans `jeux/data/weekly_archive/<année>-W<semaine>.json` (jamais écrasé), puis vide `scores_weekly.json`. `--dry` pour tester sans rien écrire/poster. **Contrôle avant vol** (ajouté après la panne silencieuse du 21/07/2026) : refuse de poster l'annonce si le fichier n'est pas inscriptible, cf. droits ci-dessous.
> [!WARNING]
> **Un plafond `max_score` trop bas fait disparaître un record en silence** — constaté en vrai le
> **2026-09-08** : un score de **142 640** sur *Worm Rider* n'est jamais apparu ni au classement ni
> sur Discord, alors que des scores plus faibles du même joueur (6 510, 7 789) avaient bien été
> annoncés. Cause : `max_score` valait **99 999**, et `submit` fait `exit` sur `invalid_score`
> **avant** tout enregistrement et toute notification. Le jeu affichait pourtant « MEILLEUR SCORE
> 142 640 » : ce chiffre vient du `localStorage`, écrit **avant** l'appel serveur et sans tenir
> compte de sa réponse — l'affichage et le classement peuvent donc diverger sans que rien ne le dise.
> Ces jeux sont **tous sans fin** : tout plafond finira par être dépassé un jour. Trois mesures :
> 1. `worm_rider` passé à **300 000** (le score = distance × multiplicateur, et le multiplicateur
>    monte de +5 % par épice **sans plafond** — à 40 épices on tourne à ~157 pts/s, soit ~142 000
>    en un quart d'heure : l'ancien plafond était sous une partie humaine ordinaire pour un bon joueur).
> 2. **Tout refus est désormais journalisé** dans `jeux/data/scores_rejected.log`
>    (`log_rejected_score()`), avec le plafond en cause. Un record perdu laisse enfin une trace.
> 3. `submit` renvoie `max` dans la réponse d'erreur, pour qu'un jour l'interface puisse dire au
>    joueur pourquoi son score a sauté au lieu de le perdre sans un mot (côté client : toujours un
>    simple `console.warn`, à reprendre).
> ⚠ À noter : le secret anti-triche est **servi au client** (`action: 'token'`), donc le hash ne
> protège de rien face à quelqu'un de déterminé — c'est le plafond qui fait le vrai garde-fou.
> Le relever a un coût, ne pas le relever aussi ; l'arbitrage se documente ici.
>
> **2026-09-17 — deuxième fois, donc on arrête d'écrire des chiffres à la main.** Le 361 704 de
> Bahlor sur *Worm Rider* a sauté exactement comme le 142 640 de Neuroch, contre le plafond de
> 300 000 posé neuf jours plus tôt — et pendant ce temps un score inférieur (284 390) était annoncé
> 1ᵉʳ sur Discord. Relever le nombre n'aurait fait que fixer la date de la troisième fois.
> Désormais `max_score` de `GAMES` n'est plus qu'un **plancher** — il ne vaut que tant que
> personne n'a marqué — et au-delà la barre **suit la communauté** : `score_ceiling($jeu)` =
> `max(plancher, record all-time × SCORE_CEILING_FACTOR)`, facteur **3**. Un joueur qui progresse
> n'est plus jamais refusé ; un score forgé à 10× le record l'est toujours. La règle vaut pour
> **tous** les jeux d'un coup, y compris ceux dont le plancher n'a jamais été revu.
> `add_score_admin.php` applique la même barre : pour inscrire un score très au-dessus du record,
> inscrire d'abord le score intermédiaire, ou relever le plancher — jamais contourner le contrôle.
> Reste ouvert : côté client, un refus est **toujours** un simple `console.warn`, donc le joueur
> continue de voir son record à l'écran sans savoir qu'il n'est pas parti.

- **Ajout manuel d'un score** : `jeux/add_score_admin.php` (CLI uniquement, à lancer en tant que
  `dune`). Réutilise les fonctions de `scores_api.php` — mêmes verrous, mêmes sauvegardes, mêmes
  droits 664, mêmes annonces Discord —, alimente les **deux** classements, refuse un score au-dessus
  du plafond **calculé** `score_ceiling()` (sinon on rouvre à la main le trou qu'on vient de boucher), et n'écrase jamais un
  meilleur score existant. `--dry` simule, `--annonce` poste sur Discord.
  ```
  php add_score_admin.php worm_rider Neuroch 142640 --annonce
  ```
  Le nom du joueur est celui de `$_SESSION['user']` (compte du site), pas le pseudo Discord.
  **`--annonce` ne poste qu'UN message**, comme une soumission normale (chaîne `if/elseif` de
  l'API : le record all-time prime sur le meneur de la semaine) — sinon un rattrapage manuel se
  reconnaît à ce qu'il fait le double de bruit d'un vrai record.
- **`--reannonce`** : reposte l'annonce de record d'un score **déjà enregistré**, sans toucher à
  aucun classement. Sert quand l'annonce s'est perdue, ou quand un rattrapage remet le récit du
  canal dans l'ordre (réannoncer le tenant, puis inscrire celui qui le détrône). N'invente rien :
  l'« ancien record » affiché est le **second du podium**, exactement ce qu'aurait dit l'annonce
  d'origine. Refuse si le joueur n'est pas 1ᵉʳ ou si le score ne correspond pas à ce qui est
  enregistré — on reposte un fait, pas une version arrangée.
  ```
  php add_score_admin.php worm_rider Lorhelyne 284390 --reannonce
  ```

- **Notif Discord « meneur de la semaine »** (2026-07-14) : en plus du message all-time existant (record battu → embed doré), un **second message distinct** (embed bleu Discord, `notify_discord_weekly_record` dans `scores_api.php`) se déclenche quand un score dépasse le **meneur hebdomadaire** en cours — sans ça, personne ne sait qu'un défi de la semaine est en jeu et personne ne le relève (principe d'interaction demandé). Ne se déclenche que si aucune notif podium (rank 1/2/3 all-time) ne part pour la même soumission (pas de double post).
- **Hub** (`hub.html`) : panneau classement avec bascule **🗓️ Cette semaine** (défaut) / **🏆 Hall of Fame**, note explicative avec compte à rebours avant le prochain reset (calculé en UTC → juste toute l'année). Les badges « record » sur les cartes de jeux restent **toujours all-time** (valeur de prestige stable). Le mini-classement **dans chaque jeu** (`orni_flap.html` etc., panneau « 🗓️ Cette semaine ») est lui aussi passé en **hebdomadaire** (`scope=weekly`) — sinon un nouveau joueur ne s'y voit jamais, écrasé par les scores historiques.
- **Refonte graphique 2026-07** (Codex) : 4 des 5 jeux (Orni Flap, Spice Runner, Worm Rider, Muad'Dib Rescue) ont un habillage sprite premium à la place du dessin procédural (`jeux/img/*.png`, ~900 Ko commités dans le repo). Toujours **fallback procédural intégré** si un sprite n'est pas chargé : le jeu reste jouable même avec une image manquante côté serveur. Sandstorm Memory a suivi fin juillet (voir ci-dessous) — les 5 jeux sont désormais illustrés.
- **Sandstorm Memory — cartes illustrées, popouts et Prescience** (2026-07-29, Codex, en prod) : le dernier jeu encore en dessin canvas pur passe aux visuels. **3 planches de cartes** (`sandstorm_cards_{vehicles,arrakis,sietch}.webp`) découpées en `background-position`, chaque carte portant son nom et son type (Véhicule, Lieu, Survie, Menace…). **18 illustrations « popout »** (`popout_*.webp`) : à chaque paire trouvée, le sujet jaillit en plein écran avec une animation CSS dédiée par famille (worm, orni, ride, titan, relic, fauna, bloom, vortex, celestial, diorama, vision, tech) et une légende. Nouvelle mécanique **Prescience** : 3 paires enchaînées la chargent, elle révèle les cartes restantes 1,25 s, **une fois par niveau** (remise à zéro dans `buildBoard`). La logique de jeu est inchangée (niveaux, barème, mélange de tempête) — c'est de la présentation, plus Prescience. Poids : +4,2 Mo de `.webp`, **préchargés à l'ouverture** ; premier chargement plus lourd mais aucun accroc pendant la partie, ce qui est le bon compromis quand un popout doit être instantané.
  - **Piège de déploiement à connaître** : ces images ont d'abord été livrées sur le serveur **sans être commitées** — donc invisibles du dépôt et perdues au premier déploiement propre. Même classe de problème que les sprites Worm Rider. Après toute livraison Codex, vérifier `git status` avant de considérer le chantier terminé.
  - **Limite préexistante mise en lumière** : `max_score = 50000` dans `scores_api.php` alors que le jeu est **sans fin** (au-delà du niveau 6, `getLevelConfig()` génère des plateaux de 18 paires indéfiniment). Un score supérieur est **rejeté sec** (`invalid_score`) sans être plafonné, et le joueur n'en est pas averti. Ni le barème ni le mode sans fin ne datent de cette refonte — à traiter séparément.
- **Worm Rider** (2026-07) : refonte physique (chaîne trail-based, rotation par tangente, tête sprite découpée en 4 tranches articulées, stretch dynamique pour éviter les gaps en piqué/montée), et **économie de score revue** : la récolte d'épice passe de flat +5 à **multiplicateur × 1.05/unité** (×2.75 max) sur le score de distance — ramasser reste rentable, ne rien ramasser aussi (choix stratégique plutôt qu'EV négatif). Le combo close-call reste inchangé (+8 par frôlement, ×5 max, fenêtre ~1.67 s).
- **Worm Rider — retouche graphique sans toucher au gameplay** (2026-12-04, demande : « améliorer les graphismes sans fausser les scores ») :
  - **Ce qui change, à l'écran seulement** : toile tracée à la densité réelle de l'écran (`DPR`, plafonnée à 2 ; nette sur Windows à 125-150 % et sur téléphone) ; dunes modelées (dégradé crête → pied au lieu d'un aplat) avec liseré de crête éclairé côté soleil ; arête des mesas prise par le soleil ; brume d'horizon ; rayons de soleil qui ondulent ; **ombre portée du ver sur le sable**, de plus en plus nette en approchant du sol ; **calque de lumière** (épice, ver en boost, œil rouge des thoptères, étincelles) qui n'éclaire que le sable et la roche via un masque retracé à chaque image avec les mêmes contours que le décor (falaises rentrées de 6 px : la lumière ne déborde jamais d'un obstacle, la zone qui tue garde sa silhouette à l'œil).
  - **Pourquoi c'est sans effet sur les scores** : la partie est calculée dans `tick()` à 60 pas/s fixes, `draw()` ne fait que lire l'état (seuls des compteurs décoratifs — phase des ailes, scintillement, particules — y avancent). Aucune forme ni hitbox d'obstacle n'a bougé.
  - **La preuve est un test** : `node jeux/tests/worm_rider_partie.test.cjs` (12 tests) rejoue 4 graines × (partie normale + partie de 20 000 pas invincible qui traverse thoptères, vitesse max et crépuscule) et compare leur **empreinte** à celle mesurée sur la version d'avant les retouches ; il vérifie aussi que `draw()` à la densité ×2, avec son propre hasard, ne décale pas la partie d'un pas. Contrôle de sensibilité : passer `BOOST_DRAIN` de 1,3 à 1,31 fait échouer 7 tests sur 12. **Toute future retouche doit le relancer** ; s'il échoue, c'est que le gameplay a changé (remesurer avec `--mesure` seulement si c'est voulu, et prévenir les joueurs).
  - Coût mesuré : même cadence d'affichage qu'avant (160 contre 165 images/s dans le navigateur de test) — le calque de lumière est au quart de la résolution.
  - **Défaut déjà présent, NON corrigé** (décision utilisateur en attente) : dans *Orni Flap*, le ver de sable dangereux avance dans `drawWorm()` (au rythme de l'affichage, pas des pas de jeu) — il va ~2,4× plus vite sur un écran 144 Hz que sur un 60 Hz. Le corriger change sa vitesse pour une partie des joueurs.
- **Dernier Rempart — retouche graphique sans toucher au gameplay** (2026-12-04, même demande que Worm Rider) :
  - **Ce qui change, à l'écran seulement** (`jeux/dernier_rempart_view.js`, cache `?v=9`) : **calque de lumière** — explosions, réacteurs des missiles, intercepteurs, bouches à feu des batteries, éclair d'impact et bâtiment en feu éclairent les falaises, le plateau, les bâtiments et les batteries, **jamais le ciel** (un halo dans le ciel élargirait à l'œil la portée réelle d'une explosion) ; masque = silhouettes des falaises/plateau relevées à la main sur `rempart_arrakis.webp` (constante `SURFACES`, la détection automatique confondait nuages orangés et roche) + alpha des sprites de bâtiments, flouté, au quart de résolution, recalculé seulement quand un bâtiment tombe ; **feu des explosions** additif à cœur blanc qui refroidit vers l'orange, strictement **à l'intérieur** du cercle (l'anneau qui montre la portée est inchangé) ; **flamme de réacteur** derrière chaque munition et traînée qui se dissipe au lieu de s'arrêter net ; tête incandescente des intercepteurs ; étincelles additives ; **fumée** gris-brun au-dessus des bâtiments touchés (plus dense à 1 point de vie, absente en mouvement réduit), basse et couchée par le vent pour ne pas masquer les missiles.
  - **Pourquoi c'est sans effet sur les scores** : la partie vit dans `dernier_rempart_engine.js` (pas de 1/120 s, hasard à graine propre), que la retouche ne touche pas, pas plus que `dernier_rempart.js` ; la vue ne fait que lire l'état. Elle reçoit une 5ᵉ option `makeCanvas` (toiles annexes) — sans elle, pas de lumière, la vue reste utilisable en test Node et pour les icônes de légende.
  - **La preuve est un test** : `node jeux/tests/dernier_rempart_partie.test.cjs` (15 tests, ~20 s) — un tireur scripté (vise devant le missile le plus bas, impulsion quand le ciel se charge) joue 5 graines × (partie normale jusqu'à la défaite + partie de 5 min à bâtiments indestructibles, vague 19, tempête et saturation) ; empreintes figées sur la version **d'avant** ; puis la même partie longue avec la vue complète (événements, animation, dessin ×2, lumières, avec son propre hasard) doit donner la même empreinte, et l'état du jeu est comparé avant/après chaque dessin. Sabotages vérifiés : rayon d'explosion +1 % → 10 échecs sur 15 ; vue qui déplace un missile de 0,001 px → échec.
  - Coût mesuré : ~2,2 ms par image contre ~1,3 ms avant (scène vague 6, 11 missiles, fumées), largement sous le budget d'une image à 144 Hz. Le panneau de navigateur intégré est bridé quand il n'est pas au premier plan : y mesurer des images/s ne veut rien dire, et lire des pixels à chaque image bascule le canvas en rendu logiciel.
- **Orni Flap — passage « jus » / game feel** (2026-07-29, en prod) : le jeu était mécaniquement riche mais sans retour sensoriel. Ajouts : **hitstop** (gèle simulation, particules et débris 2-9 frames selon l'événement — mais PAS les effets, le shake et le flash jouent *pendant* le gel sinon ça ressemble à un bug), **squash & stretch** de l'orni au coup d'aile (modulé par la vitesse encaissée juste avant), **flash plein écran**, **débris de crash orientés** selon la trajectoire d'impact qui rebondissent une fois et **restent au sol** (permanence), **textes flottants** de gain, **pulse du compteur de combo** et **jauge de la fenêtre de combo** (le `comboTimer` existait mais était invisible, donc injouable).
  - **Le frôlement était mathématiquement injouable.** `CLOSE_CALL_MARGIN` (10) se mesurait depuis le **centre** de l'orni alors que `collides()` se déclenche au **bord** de la hitbox, 8,5 px plus loin : la bande réellement occupable valait `10 − 8,5 = 1,5 px`, soit 1,8 % de la hauteur de vol utile — et comme un coup d'aile déplace de 7,2 px en une frame, on la franchissait sans jamais l'occuper. Mesuré en frames de tolérance : **0,1 à 0,8 frame**, donc sous la frame — hors d'atteinte, pas seulement difficile. Remplacé par `CLOSE_CALL_CLEARANCE = 14` exprimé en **dégagement depuis le bord de la hitbox** (même référentiel que la collision, et reste juste si la hitbox change) → 2 à 7 frames de tolérance en piquant sur la lèvre basse, 18 frames en plaçant le sommet de l'arc sous la lèvre haute. `CLOSE_CALL_REACH` sépare la fenêtre horizontale, qui est un autre sujet.
  - **Détection balayée** : la trajectoire étant une parabole, l'orni ne tient jamais une altitude, il *traverse* la bande. Au-delà de ~12 px/frame il pouvait la franchir **entre deux images** sans être échantillonné (geste réussi, non crédité → bonus perçu comme capricieux). On teste désormais le dégagement minimal sur le segment parcouru (`bird.prevY`).
  - **Doctrine du tremblement d'écran** : il DÉPLACE l'image, donc dégrade la lecture de la position. Il n'est autorisé **que lorsque la précision n'a plus d'importance** — dégât (suivi de 25 frames d'invulnérabilité) et crash. Première version : tout événement positif secouait, frôlement compris ; or la secousse durait 9-11 frames = **33 à 43 % des 26 frames de traversée du pilier**, et son amplitude croissait avec le combo, donc chaque frôlement réussi rendait le suivant plus dur à placer. Le jus s'était mis à combattre le jeu. Les événements en plein vol ont désormais un retour **non déplaçant** : la lèvre frôlée s'illumine (halo local + trait, intensité selon la série), étincelles, texte flottant, pulse du combo.
  - **Calibrage en pixels, jamais à l'intuition** : l'amplitude vaut `trauma² × 13`, donc le carré écrase les petites valeurs — 0,15 de trauma ne déplace l'image que de 0,3 px, soit rien. Tout palier sous ~0,30 est invisible et inutile.
- **La Marche du Désert** (6ᵉ jeu, rythme à une touche, 2026-07-29) — ❌ **RETIRÉE le 2026-10-24.** Jamais déployée, jugée « pas top » (la boucle ne donnait pas envie de relancer : game design, pas technique). Page, entrée du catalogue des scores et refonte Codex (sons, images) supprimées ; le code reste dans l'historique git (commit `ede9b12`) si l'idée revient un jour. Seul son nom reste dans `GAME_NAMES` du hub, pour afficher proprement un éventuel score de test.
- **Spice Runner (version 3D)** (2026-12-28) — ✅ **EN PROD depuis le 2026-12-28**. Course à pied dans un canyon, trois couloirs, contre les Harkonnens. Un seul fichier `jeux/spice_runner_3d.html` (7 Mo, Three.js embarqué), vignette `jeux/img/thumb_spice_runner_3d.jpg` (ChatGPT, recadrée en 16:9).
  - **Remplace l'ancien dans le hub** comme Worm Rider : une tuile, un lien « Version classique ». `spice_runner_3d` s'affiche « Spice Runner », `spice_runner` « Spice Runner classique ». Ne pas fusionner les scores ni retirer l'ancien du catalogue.
  - **Déployer** : `jeux/spice_runner_3d.html`, `jeux/img/thumb_spice_runner_3d.jpg`, `jeux/games_catalog.php`, `jeux/hub.html`, `jeux/spice_runner.html`. Le catalogue AVANT le hub, sinon les scores du 3D sont refusés (`unknown_game`).
  - **Jeu** : sauter, glisser, ruée au krys ; lame LENTE (maintenue) contre les boucliers, qui vibrent avant de céder ; parois à chevrons ; suspenseurs relançables en plein vol ; sietchs = refuges. Le ver se chasse en attaques variées (gueule, feinte, onde à sauter, sillage, final où seule la paroi sauve) ; deuxième choc pendant la chasse = mort.
  - **Personnage, animations, tapis, bas-reliefs et globes** viennent des fichiers de Dune Awakening. Fabrication : `tools/coureur_3d/` (`vue5.py`, `charge6.py`, `integre7.py`, puis `monte_cou.py`).
  - ⚠ **Écran d'attente et fluidité** : tout est compilé avant le menu (`prechauffe()`). Une lampe dans un groupe qu'on masque, ou `castShadow` coupé en route, recompile TOUS les matériaux (jusqu'à 0,8 s de blocage mesuré). Contrôle : `rendu.info.programs.length` ne bouge plus après le menu.
  - **Raccourcis `?zone=` et `?voir=`** : banc d'essai seulement, inactifs dans la page livrée (ils fausseraient le classement).
  - **Tests** : `node jeux/tests/spice_runner_3d.test.cjs`.
- **Worm Rider (version 3D)** — ✅ **EN PROD depuis le 2026-12-27**. Vraie 3D (Three.js r170, réduit et embarqué dans la page : aucun appel à un CDN), un seul fichier `jeux/worm_rider_3d.html` (6,6 Mo), vignette `jeux/img/thumb_worm_rider_3d.jpg` (ChatGPT, déjà recadrée en 16:9 : la capuche touche le haut de l'original et serait coupée par le recadrage centré du hub).
  - **Remplace l'ancien dans le hub** : une seule tuile « Worm Rider » (toujours 7 tuiles), avec dessous un lien « Version classique » vers `jeux/worm_rider.html`. Identifiants **séparés** : `worm_rider_3d` s'affiche « Worm Rider », `worm_rider` s'affiche « Worm Rider classique ». Scores non comparables : ne pas les fusionner, et ne pas retirer `worm_rider` du catalogue (ses records sortiraient des annonces du mardi).
  - **Score refusé = message à l'écran de fin** (`refuse()`, `#fserveur`) : session expirée, plafond, serveur muet. L'ancien ne le dit que dans la console.
  - **Déployer** : `jeux/worm_rider_3d.html`, `jeux/img/thumb_worm_rider_3d.jpg`, `jeux/games_catalog.php`, `jeux/hub.html`, `jeux/worm_rider.html`. Le catalogue AVANT le hub, sinon les scores du 3D sont refusés (`unknown_game`).
  - **Tester au navigateur intégré** : l'affichage y est bridé (~1 image/s), n'en rien conclure sur la fluidité ; remplacer `requestAnimationFrame` et avancer l'horloge à la main. Mesuré ainsi : ~5 ms par image sur une RX 7900 GRE ; petites machines et téléphones restent à essayer.
  - **Jeu** : diriger + un seul bouton (maintenir = plonger, relâcher = bondir, plus on a plongé plus on saute haut). Roches = éviter, échines = bondir, faisceaux = passer dessous, moissonneuses et ornithoptères = avaler. 45 épices = transe (8 s invincible, score × 2, lueur VIOLETTE : demande de l'utilisateur, ne pas revenir au bleu). Gueule du ver ronde à couronnes de dents, pas de mâchoires en pétales. 3 crochets = 3 vies.
  - **Architecture** : bloc `Moteur` (pur, 60 pas/s, hasard à graine), puis la vue. ⚠ Le relief est écrit DEUX FOIS, `sol()` dans le moteur et `hauteur()` dans le shader : changer l'un = changer l'autre, sinon le ver flotte ou s'enterre.
  - **Images peintes (ChatGPT, 2026-12-27)** : peau du ver, roche, chair de la gueule, cavalier de dos (corps SANS cape) et de face, embarquées en WebP dans `window.WR3D_IMG`. Le cavalier est un plan qui pivote vers la caméra, plié en continu par des ressorts (`plie()` dans le shader = `plieJS()`, à changer ensemble) ; sa cape est un tissu simulé (`simuleCape()`). Ne pas revenir à des poses échangées : jugé trop mécanique ; la roche est projetée dans l'espace (pas de coordonnées de texture à entretenir).
  - **Machines** : images peintes plaquées sur du volume. Moissonneuse (`MOI`) = coque fuselée + 4 trains de chenilles + bras à roue (pas un bloc carré) ; ornithoptère SANS queue (« on dirait une libellule »). **2026-12-28 (en prod)** : l'ornithoptère est désormais le modèle du jeu (Atréides moyen, allégé, `window.WR3D_ORNI`, fabriqué par `tools/ornithoptere_3d/`). Violet au ras des chenilles seulement, fumée de cheminée neutre. Zones de contact du moteur inchangées.
  - **Effets** : `explosion()`, `fracas()` (roche), `lanceDebris()` ; tempête = brume + rideaux de sable à l'écran + mur à l'horizon (`uTempete`, `uMur`). Aucun trait de vitesse : demande de l'utilisateur.
  - ⚠ `hash2()` du shader travaille sur des ENTIERS : une version à virgule perd sa précision avec la distance et transforme les grains en traits.
  - **Bombes** : le souffle traverse le sable, s'enterrer ne protège pas (testé).
  - **Son** : `window.WR3D_SONS`, 26 MP3 embarqués (effets, ambiances, musique en 4 couches synchrones). Prises générées avec AudioFly (iFLYTEK, Apache 2.0), puis découpées, calées et mixées ; musique, transe, eau, faisceau et sifflet synthétisés. Boucles : 0,3 s de marge de chaque côté, lues par `loopStart`/`loopEnd`. Épice = sable + note de bois, PAS de tintement métallique (demande de l'utilisateur).
  - **Cape** : garde-fou « cerf-volant » dans `simuleCape()` (`yE`, `capeHaut`) ; sans lui, le vent la bloque au-dessus de la tête à grande vitesse.
  - **Fluidité** : la définition baisse toute seule si l'appareil peine (`QUAL`, puis `dprF`).
  - **Écran de chargement** (2026-12-28, en prod) : barre + messages dans l'esprit de Dune, tout est compilé et les sons décodés avant le menu (`tools/worm_rider_3d/charge.py`). Baisser la qualité ne coupe plus l'ombre (elle est refaite une image sur deux) : la couper recompilait toutes les matières en pleine course.
  - **Vies** (réglage du 2026-12-27, demande : « moins facile ») : 3 crochets maximum (`VIES_MAX`). Une eau de vie tous les 2 km environ au début, puis l'écart grandit (environ 6 km vers 12 km) ; avant, une tous les 1,5 km en moyenne sur toute la course. Trois crochets déjà en main = des points, et le message ne dit plus « +1 crochet ».
  - **Souris capturée** pendant la course (`capture()` / `libere()`, comme Brise-Glace) : elle ne sort plus de l'écran et la course démarre au centre (le bouton du menu est à gauche, le ver partait de ce côté). Échap libère et met en pause. Le navigateur intégré de Claude refuse la capture : le jeu retombe alors sur la position du curseur.
  - **Conduite à la souris** (2026-12-27, retour : « trop de latence, inégal, une dérive sur les grands mouvements ») : la souris déplace un cap invisible, que le ver rejoint bien moins vite que la main. Sans limite, il glissait encore 1,5 s après un geste de 700 px (2,5 s en saut) et ignorait les petits retours en arrière. `Moteur.deplaceCap()` garde le cap à 14 m du ver au plus (`LAISSE`) et efface l'avance deux fois plus vite au demi-tour ; `Moteur.suitCap()` rejoint le cap sans le dépasser. Vitesse latérale, clavier et tactile inchangés, donc même difficulté. Pour traverser toute la piste, il faut continuer le geste.
  - **Première course saccadée, corrigé** : 15 programmes graphiques étaient préparés EN COURSE, à la première apparition de chaque matière (jusqu'à 58 ms par image sur une RX 7900 GRE), et les sons décodés au clic (46 ms). `prechauffe()` dessine tout une fois derrière l'écran d'attente, `Son.prepare()` décode dès le menu. ⚠ Tout nouvel objet de `FAB` est à ajouter à la liste de `prechauffe()`.
  - **Scores à doubler (2026-12-30)** — pendant une course libre, sous le score : « Azrod : encore 800 » avec une jauge, puis « Tu doubles Azrod ! ». Cibles = les 10 premiers de la semaine (sans soi), son propre record, le record de la guilde. L'écran de fin dit qui on a doublé et combien il manquait pour le suivant. Fonctionne avec les scores existants.
  - **Défis et fantômes (2026-12-30)** — bouton « Défier un fantôme » (accueil et fin de course) : on rejoue **le parcours** d'un autre joueur avec son ver en transparence à côté du sien. Un défi **ne compte ni au classement ni dans le record personnel** (on peut le rejouer jusqu'à connaître le parcours par cœur).
    - **Depuis le classement du hub** : bouton « Défier » à côté de chaque joueur qui a un fantôme (`JEUX_DEFI` dans `hub.html`), qui ouvre `worm_rider_3d.html?defi=<joueur>&periode=weekly|alltime`. Si sa course fantôme est plus modeste que le score affiché, le bouton l'indique.
    - **Un fantôme n'existe que pour les courses jouées depuis cette version** : les anciens records n'ont pas de trajectoire.
    - ⚠ **Le parcours ne doit dépendre QUE de la graine.** Les bombes du bombardier tiraient leur hasard dans le même générateur que le décor : après ~2,6 km, deux joueurs n'avaient plus le même parcours. Elles ont maintenant le leur (`rndB`). Ne jamais appeler `e.rnd()` ailleurs que dans le semis ; un test le vérifie.
    - **Si le semis change** (motifs, écarts, probabilités), augmenter `PARCOURS` dans la page **et** `parcours` dans `games_catalog.php` : sinon les anciens fantômes traverseraient les rochers.
    - On enregistre la **trajectoire** (10 points/s, 5 octets par point, ~4 Ko/min), pas les commandes : `Math.sin` n'est pas identique au bit près d'un navigateur à l'autre, une partie rejouée finirait par dériver. Au-delà de 30 min de course, pas de fantôme.
    - Les machines mobiles (moissonneuses, ornithoptères, tornades) peuvent être à quelques mètres de là où le fantôme les a croisées : elles avancent avec le temps, pas avec la distance.
    - **Serveur** : actions `trace`, `defis`, `defi` de `scores_api.php` (session obligatoire), fichiers dans `jeux/data/fantomes/` (créé par PHP, gitignoré). Pour chaque joueur, on garde sa meilleure course de la semaine et sa meilleure course tout court, **parmi celles qui ont une trajectoire** : un vieux record sans fantôme n'empêche donc pas d'en laisser un. Le fantôme de la semaine se périme seul le mardi 05:00 UTC (date du fichier), sans rien changer à `weekly_reset.php`. Seule la course que `submit` vient d'accepter dans la même session peut être déposée ; un score retiré du classement retire aussi son fantôme.
    - **Déployer** : `jeux/games_catalog.php`, `jeux/scores_api.php`, `jeux/worm_rider_3d.html`, puis `jeux/hub.html` (et `jeux/retour_hub.js` s'il n'y est pas encore).
  - **Course de la semaine (2026-12-30)** — bouton à l'accueil du jeu, lien sur la tuile du hub (`worm_rider_3d.html?semaine`) et onglet dans son classement. **Un seul parcours pour toute la guilde**, essais illimités, meilleur score gardé. L'apprendre par cœur est permis puisque tout le monde a le même ; c'est ce qui la distingue d'un défi, qui ne compte pas.
    - Au catalogue : `worm_rider_3d_semaine`, avec `hebdo` = **classement hebdomadaire uniquement** (ni Hall of Fame, ni notification de record : deux parcours différents ne se comparent pas). `max_score` plus haut que la course libre, pour la même raison.
    - Le parcours est tiré **par le serveur** à partir de la date du dernier mardi 05:00 UTC (`graine_semaine()`) : rien à stocker ni à lancer. Une course commencée avant le changement et finie après est refusée (`semaine_finie`).
    - Le fantôme affiché est celui du **joueur juste devant** (sinon son propre meilleur essai) ; il est choisi de nouveau à chaque essai.
    - **Annonce Discord à part**, le mardi juste après l'annonce générale (`weekly_reset.php`, même salon) : podium de la course écoulée et lien vers la nouvelle. Le vainqueur ne figure donc plus dans la liste générale des champions, mais il est archivé avec eux dans `weekly_archive/`. Pour un lancement : `php weekly_reset.php --annonce-course` poste cette annonce seule, **sans remise à zéro** (`--dry` pour voir le texte sans l'envoyer).
    - **Déployer** : `games_catalog.php`, `scores_api.php`, `weekly_reset.php`, `worm_rider_3d.html`, `hub.html` (et `add_score_admin.php`, qui refuse désormais ce jeu).
  - **Tests** : `node jeux/tests/worm_rider_3d.test.cjs` (20) et `node jeux/tests/fantomes_api.test.cjs` (28, API réelle sur une copie isolée, sans Discord).
- **Brise-Glace** (7ᵉ jeu, casse-briques de la Fosse Polaire, 2026-12-04) — ✅ **EN PROD depuis le 2026-12-04** (infobulles des bonus le même jour ; souris capturée et éboulement de la roche montés le 2026-12-05). Fiche de livraison : `jeux/BRISE_GLACE_LIVRAISON.md` ; provenance, prompts et contraintes de cadrage des images : `jeux/img/brise_glace_art.md`.
  - **Concept** : Breakout/Arkanoid retourné en jeu de survie. Le buggy renvoie une **charge thermique** contre un **glacier qui descend sans arrêt** ; la partie s'arrête quand la glace atteint la ligne de forage ou quand on n'a plus de charge. Pas de niveaux : de nouvelles rangées naissent en haut, par **strates** (Givre de surface → Glace compacte → Glace ancienne → Veines de chromium → Poches d'isotopes → Cœur du glacier), chaque strate valant +15 % de points. Thème : ressources et objets de la Fosse Polaire (glace traitée, chromium, isotopes, tailleray, couche thermique, système Froidvif), **sans aucun élément de récit** (cf. règle « pas de spoil »).
  - **Blocs** : givre (1 coup), glace (2), glace ancienne (3), chromium (2, lâche des débris à attraper), isotope (1, **explose** et casse ses 8 voisins, en chaîne), roche (dès la strate 4 ; la charge rebondit dessus, même incandescente, et le tailleray ne la coupe pas : **seule l'explosion d'une poche d'isotopes voisine** — l'une des 8 cases autour — la brise). **Éboulement (2026-12-05)** : une roche sans isotope voisin était une défaite certaine (elle comptait pour la ligne de forage sans pouvoir être cassée). Désormais la roche est **exclue de la ligne de forage et de la jauge d'avancée** et **s'éboule** en atteignant la ligne : sans points, sans volée, sans bonus de glacier dégagé (`eboulerRoches()`, stat `eboulements`, événement `eboulement` → débris + « ÉBOULEMENT » + grondement). Effet mesuré sur les joueurs simulés : l'expert passe de 272 à 298 s médianes, de 20 000 à 27 400 points médians et de 27 900 à 89 300 au maximum (les autres profils, qui n'atteignent pas la strate 4, sont inchangés). La carte d'intro présente maintenant la Roche (« seule une explosion »). Cache : moteur et rendu `?v=2`, `brise_glace.js?v=4`. 7,5 % des blocs (8,5 % dès la strate 3) portent un objet : multi-charges, charge incandescente (traverse), buggy élargi, tirs de tailleray, barrière thermique (un sauvetage), charge ralentie, +1 charge.
  - **Barème (doctrine « récompenser le difficile »)** : valeur du bloc × **volée** (enchaîner sans retoucher le buggy, jusqu'à ×3) × strate ; **Percée** (passer la charge derrière le glacier) 150 × strate, une fois par renvoi ; débris attrapés ; mur dégagé +1 000. Les tirs du tailleray ne font pas monter la volée (sinon le bonus payerait comme l'adresse). Composition mesurée chez le joueur simulé expert : blocs 65 %, volée 16 %, percées 9 %, débris 8 %, bonus 3 %.
  - **Équilibrage mesuré, pas estimé** : joueurs simulés sur 12 graines. Médianes : inactif 15 s / 30 pts ; faible 124 s / 2 359 ; moyen 133 s / 5 326 ; expert 272 s / 20 012 (strate 5, max ~40 000). L'expert tient ~2,2× plus longtemps et marque ~8× plus que le faible. Vitesse du glacier `GLACIER = {base 1.8, accel 0.02, max 8}` px/s, ×5 quand le mur est presque vide (pas d'attente morte), **figé pendant que la charge est sur le buggy** (le lancement auto à 3 s empêche d'en abuser).
  - **Plafond serveur** : `max_score` 300 000 dans `games_catalog.php` (150 000 avant l'éboulement de la roche : le meilleur joueur simulé est passé de ~28 000 à ~90 000) = **plancher** seulement ; `score_ceiling()` suit ensuite 3 × le record réel.
  - **Architecture (calquée sur Dernier Rempart)** : `brise_glace_engine.js` (moteur pur, déterministe, graine, pas fixe 1/120 s, sous-pas de r/2 contre l'effet tunnel), `brise_glace_view.js` (rendu canvas : images peintes pour le buggy et le fond, tout le reste — blocs, glacier, fissures, particules, lueurs — dessiné par le code ; caches reconstruits au changement d'échelle), `brise_glace.js` (DOM, sons synthétisés, API de scores, entrées), `brise_glace.html`. Icônes : `jeux/img/brise_glace/*.webp` (icônes du jeu réduites à 96 px, ~30 Ko). En localhost aucun appel à l'API.
  - **Commandes** : souris n'importe où sur la page / doigt sur la scène / ← → (ou Q/D, A/D) ; clic, Espace ou ↑ lance ; P/Échap pause ; pause automatique si la fenêtre perd le focus.
  - **Tests** (`node jeux/tests/brise_glace.test.cjs` → 25, `node jeux/tests/brise_glace_ui.test.cjs` → 10) : déterminisme, aucune traversée de glace sur 470 trajectoires (47 angles × 5 décalages, vitesse de la strate 1 et de la strate 6), angles bornés, anti-boucle, chaîne d'isotopes, bonus, profils d'équilibrage, plafond, performance, rendu complet sur canvas simulé, buggy peint en 5 tranches jointives aux deux largeurs, masque des lueurs (seules les parois renvoient la lumière, le vide reste lisse) ; interface : pause/reprise, clavier, souris, focus, fin locale sans envoi, **empreinte du score identique à la formule PHP**, refus serveur et panne réseau avec bouton de renvoi. **API réelle vérifiée** sur une copie isolée de `scores_api.php` (session simulée, aucun webhook) : jeu listé, score accepté, hash faux refusé, plafond 150 000 appliqué, classements Hall of Fame et Semaine alimentés.
  - **Bugs attrapés par les tests avant toute partie humaine** : champ `type` de l'événement écrasé par le type de bloc (renommé `bloc`) ; rangée calculée par `floor` au lieu de `ceil` → la charge entrait de 7 px dans la glace par en dessous ; jointure entre deux blocs résolue sur un seul contact → charge coincée dans le voisin (jusqu'à 3 contacts par sous-pas, seul le premier abîme) ; vitesse de la charge en retard d'un pas sur l'état du jeu.
  - **Souris en mouvement relatif** (demande utilisateur : « quand la souris sort de l'écran, on ne contrôle plus le buggy ») : pendant la partie, le pointeur est **capturé** (Pointer Lock, demandé au clic sur « Lancer le forage », à la reprise et au clic sur le jeu) et seuls ses déplacements gauche/droite (`movementX`) bougent le buggy, à la même échelle qu'avant (1 px de souris = 1 px affiché). La cible reste bornée à la course du buggy (pas de zone morte contre les parois) ; un clic capturé lance sans téléporter le buggy. **Échap libère la souris et met en pause** (Échap ne relance plus jamais la partie, sinon le navigateur et le jeu se renverraient la balle) ; la pause, la fin de partie rendent la souris ; la reprise la recapture. Doigt : toujours en position absolue. Navigateur sans capture, ou capture refusée (c'est le cas du panneau de navigateur intégré de Claude) : repli sur l'ancien suivi absolu. Le moteur reçoit toujours une cible : la partie elle-même ne change pas. Test : `souris capturée…` dans `jeux/tests/brise_glace_ui.test.cjs`. Cache `brise_glace.js?v=3`.
  - **Infobulles des bonus** (carte d'intro) : au survol de chaque icône, nom, effet et durée, via `../dune-tip.js` (thème du site). Les durées et plafonds sont lus dans le moteur (`DUREE`, `MAX_BALLS`, `MAX_LIVES`, `PW_LARGE`) : un réglage change le texte tout seul.
  - **Images peintes (ChatGPT, 2026-12-04)** : vignette du hub `img/thumb_brise_glace.jpg` (style maison ocre), et dans `img/brise_glace/` le buggy (`buggy.webp`, 640 × 172) et la caverne (`fond.webp`). **Toutes facultatives** : une image absente fait retomber le rendu sur sa version codée, conservée en entier. Choix faits en les intégrant :
    - **Buggy en 5 tranches** : le bonus Chenilles fait passer le buggy de 124 à 186 px ; étirer l'image entière ovalisait la vitre et les feux. Seuls les deux panneaux gris s'étirent, chenilles, feux, vitre et grille gardent leurs proportions. La carrosserie est posée **exactement** sur la ligne de renvoi (seuls les pots dépassent) : la charge rebondit là où on la voit. Feux qui pulsent, vitre qui rougeoie en chauffe, stries de chenilles qui défilent, vapeur et canons du tailleray sortant des pots : tout est calé sur des coordonnées mesurées dans l'image (`BUGGY` dans le rendu) — **une image régénérée avec un autre cadrage oblige à les remesurer**.
    - **Blocs peints essayés puis écartés le soir même** (retour utilisateur) : une planche de 6 blocs à cadre or avait été intégrée ; les tuiles codées font plus « Arkanoid », plus nettes. Retour au dessin codé, fichier retiré de la livraison.
    - **Fond peint retenu plutôt que la crevasse codée** : la plaque sombre fait ressortir la glace et la caverne a du relief. La crevasse codée reste le repli ; le fond est reconstruit quand l'image arrive après le premier dessin.
    - **Lueurs de la charge sur les parois** (demande utilisateur : « comme si le tracé de la balle se reflétait sur les parois ») : un calque de lumière chaude — la charge, trois points de sa traînée, une lumière large et faible pour que les parois captent même une charge au centre, et les explosions/impacts en cours — est **masqué par le relief du décor** puis ajouté en `lighter` **sous** les blocs (qui restent nets). Le masque est la luminosité de la caverne seule, au quart de la résolution. Deux pièges rencontrés : (1) calculé sur le décor *composé*, la lumière de l'ouverture et le vignettage **inversaient** l'effet — le vide central sortait plus « réfléchissant » que les parois ; (2) avec un plancher à la médiane, les **blocs de compression** de l'image (invisibles à l'œil dans le noir) ressortaient en marches d'escalier dans la lueur — plancher remonté au 80e centile + léger flou, le vide ne garde que la lumière de base, lisse. Réglages : `RELIEF` en tête du rendu. Coût : calque au quart de résolution, 3 à 5 dégradés par charge ; la page tourne toujours à la fréquence de l'écran.
 le HUD posé SUR le canvas mangeait les premières rangées de glace dès que la fenêtre rétrécit (tailles CSS fixes, canvas mis à l'échelle). Il est devenu un bandeau au-dessus de la scène. Sur téléphone la scène ne fait que ~240 px de haut : les cartes d'intro/fin y masquent le décoratif pour garder le bouton visible.
- Chaque jeu est une page HTML autonome (`jeux/<jeu>.html`) protégée par `../auth-guard.js`.

---

### Havres Gris Stories — BD de guilde (`bd/aventures.html`) — ❌ PAS DÉPLOYÉ
Nos soirées racontées en planches de BD (générées par IA), ajoutées au fil de l'eau et lues dans
un lecteur intégré. Tuile « Havres Gris Stories » (clé `aventures`) dans `pages.js` (donc pilotable depuis Mon Compte > Gestion
des pages : la mettre « en travaux » le temps de poser le premier épisode).

- **Une histoire** = titre, sous-titre, date de la soirée, personnages (servent de filtre), récit
  (le post Discord d'origine, affiché à côté des planches) et ses planches dans l'ordre de lecture.
  La première planche sert de couverture, l'auteur est crédité (« Racontée par … »). Numérotation
  « Épisode N » calculée sur les seules histoires **publiées**, dans l'ordre des dates de soirée :
  une histoire en cours ne décale jamais ce que voient les joueurs.
- **Tout joueur raconte, seuls les admins valident** (décidé avec l'utilisateur le 2026-10-17 :
  pas de liste de modérateurs, admins uniquement). Circuit :
  `brouillon` (privé, auteur seul) → **Soumettre** → `soumis` (auteur + admins, texte verrouillé ;
  l'auteur peut **annuler la soumission**) → admin **Publier** → `publie`. L'admin peut aussi
  **Renvoyer avec un motif obligatoire** : retour en brouillon, motif affiché à l'auteur dans
  « Mes histoires » et en tête de l'éditeur ; il s'efface à la soumission suivante. Depuis
  `publie`, le même bouton s'appelle « Dépublier… ».
  - Une histoire **publiée est verrouillée pour son auteur** (ni texte, ni planches, ni
    suppression) : seuls les admins la retouchent. L'auteur supprime librement tant qu'elle
    n'est pas publiée.
  - Un admin **ne voit pas les brouillons des autres** (seulement les soumis) : une histoire
    renvoyée disparaît donc de sa vue jusqu'à la nouvelle soumission. C'est voulu — un brouillon
    est privé.
  - **3 histoires en cours** maximum par joueur (brouillon ou en attente), admins exemptés :
    tout le monde peut désormais envoyer des fichiers sur le serveur.
  - Retour à l'auteur **uniquement sur le site** (statut + motif) : jamais de message privé
    Discord (doctrine guilde).
  - Les transitions ont chacune leur action (`soumettre`, `retirer`, `publier`, `renvoyer`) ;
    `save` ne touche **jamais** au statut. Les droits sont vérifiés côté serveur sur la session
    (`$_SESSION['role']`), jamais sur un champ envoyé par la page.
- **Onglets** : Bibliothèque (BD publiées, filtre par personnage), **⚡ Flash** (voir plus bas),
  **Mes histoires** (BD et flash de l'auteur avec leur statut : Brouillon / À revoir / En attente /
  Épisode N / ⚡ Flash), **À valider** (admins, la plus ancienne soumission en premier, « Examiner »).
- **Histoires flash** (ajoutées le 2026-10-17) : **1 image = 1 histoire**, pour un moment de soirée
  sans monter une BD. Même fichier et même API que les BD (`type: "flash"`, une seule entrée dans
  `pages`), mais des règles à part, décidées avec l'utilisateur :
  - **Fiche complète obligatoire** : image, titre, description, date du moment, lieu/activité.
    Personnages facultatifs (un paysage sans joueur existe). Pas de longueur minimale pour la
    description. Le bouton « Publier » reste grisé et une liste ✔/✖ dit ce qui manque ; **le
    serveur refait la vérification** (`flash_save`) et répond « Fiche incomplète : il manque … ».
  - **Publication directe**, sans validation. Un admin peut **dépublier avec un motif**
    (bouton dans la visionneuse, même action `renvoyer` que les BD) ; l'auteur voit « À revoir »
    dans Mes histoires et republie après correction, sans avoir à renvoyer l'image.
  - L'auteur garde la main sur sa flash (modifier, remplacer l'image — l'ancienne est effacée du
    disque —, supprimer). Une flash **ne compte ni dans la numérotation des épisodes**, ni dans
    la limite de 3 histoires en cours, ni dans « À valider ».
  - **Une seule voie d'écriture** : `flash_save` (multipart : titre, description, date, lieu,
    personnages « a, b », page + thumb). Les actions BD (`save`, `upload`, `soumettre`…)
    refusent une flash, pour qu'aucune ne se retrouve sans image ou en attente d'une validation
    qui n'existe pas.
  - **Lieux** = constante `BD_LIEUX` de `bd_api.php`, renvoyée par `list` : la page ne garde
    aucune copie de la liste. Ajouter un lieu = une ligne côté PHP.
  - **Galerie** en mosaïque (colonnes CSS, image entière ; hauteur plancher de 160 px recadrée
    pour les panoramas extrêmes), filtres par lieu et par personnage. **Visionneuse** : image en
    grand + fiche, ← → / balayage, « Copier le lien » (`bd/aventures.html#flash=<id>`, à coller
    sur Discord). Vignettes de 640 px de large (contre 360 pour les planches BD).
- **Alerte des admins** : action `a_valider` → `{count}` (0 pour un non-admin). Elle alimente le
  compteur de l'onglet ET une **pastille rouge sur la tuile du menu**, via un mécanisme générique :
  champ facultatif `badge` d'une entrée de `pages.js` (URL renvoyant `{ok, count}`), lu par
  `menu.html` pour les admins seulement. Une erreur sur cet appel ne casse jamais le menu.
- **Flux d'écriture** : « Nouvelle histoire » → « Créer le brouillon » → glisser les planches
  (plusieurs à la fois, triées par nom de fichier en ordre naturel : `page2` avant `page10`) →
  réordonner (glisser-déposer ou ◀ ▶) → « Soumettre à validation » (un admin publie
  directement). Le serveur refuse de soumettre ou publier une histoire sans planche, et de
  retirer la dernière planche d'une histoire publiée ou soumise.
- **Séries** (2026-10-17) — structure : la **Saga des Havres Gris** (tout ce qui est publié,
  numérotation globale « Épisode N ») contient des **séries** (arcs : « Le Sable Rose »…) dont
  les histoires sont des **parties**. Décisions de l'utilisateur : tout joueur peut lancer une
  série ET écrire la suite de n'importe quelle série ; bibliothèque restée chronologique avec
  **badge** « 📚 Série · Partie N » et **filtre par série** ; **pas de thèmes** pour l'instant.
  - Registre `series` dans `albums.json` (`{id, nom, cree_par, cree_le}`), l'histoire pointe par
    `serie`. Choix dans l'éditeur BD et la fiche flash : Aucune / série existante / « ＋ Nouvelle
    série… » (nom libre, 80 car.).
  - **Partie N = rang parmi les BD publiées de la série, par date de soirée**, calculé à la
    lecture (`bd_view`), jamais stocké : une suite racontée en retard se range seule, un
    brouillon ne décale rien. Une flash rattachée est « coulisses » (pas de numéro de partie).
  - **Anti-doublon** : un nom identique à casse et espaces près REJOINT la série existante.
    ⚠ Les **accents ne sont pas neutralisés** (pas de mbstring/intl sur le serveur) :
    « Operation » et « Opération » font deux séries → c'est le rôle de « Fusionner ».
  - **Visibilité** : un joueur ne voit une série qu'à travers une histoire qu'il voit (publiée,
    ou la sienne) — le nom tapé dans le brouillon d'un autre reste privé, et un id forcé est
    refusé (« Série introuvable »). Les **admins voient toutes les séries** : sans ça, ils ne
    pouvaient pas ranger l'histoire qu'ils valident dans une série qui n'existait encore que
    dans des brouillons (trouvé en test). En aperçu joueur, l'admin retombe sur la vue joueur.
  - **Admins** : barre sous les filtres quand une série est sélectionnée → Renommer (refusé si
    le nom appartient à une autre série : il faut fusionner) / Fusionner dans… (`serie_fusionner`
    déplace les histoires et supprime la source).
  - **Lecteur** : filtre série = ordre de lecture (partie 1 d'abord) ; carte de fin « Suite ·
    Série · Partie N+1 » proposée AVANT l'épisode suivant de la saga ; récit « Partie 1 sur 3 ».
    **Annonce Discord** : « 📖 Nouvel épisode — Épisode 5 · Le Sable Rose, partie 2 » /
    « ⚡ Nouvelle histoire flash · Le Sable Rose (coulisses) ».
- **Annonce Discord à la publication** (2026-10-17) : chaque BD **validée** par un admin et
  chaque flash **publiée** est annoncée par le bot Sorties — encart avec titre (« 📖 Nouvel
  épisode — Épisode N » / « ⚡ Nouvelle histoire flash »), début du récit coupé sur un mot,
  auteur, date, lieu, personnages, **image en grand** (couverture ou image flash, PAR URL
  publique) et lien direct `#ep=` / `#flash=`. Décisions : **une seule annonce par histoire**
  (drapeau `annonce_le` : corriger, dépublier puis republier ne repostent rien), **aucun ping**
  (`allowed_mentions: parse []`), BD **et** flash annoncées.
  - Code dans `bd/bd_discord.php` (fonctions seules, aucun effet à l'inclusion) : l'embed se
    construit et se vérifie en CLI sans rien envoyer à Discord.
  - Salon : `stories_channel_id` dans `epice/discord_sortie_config.php`, repli sur
    `partage_channel_id`. L'URL du site vient de `site_url` (donc `/v2` en test).
  - **Un refus de Discord ne bloque jamais la publication** : l'API renvoie `annonce_erreur`, la
    page l'affiche (« ⚠ Annonce Discord non envoyée : … », avec l'aide « Missing Access » /
    « Missing Permissions » reprise des tournois).
  - Bouton admin **« 📣 Annoncer sur Discord »** (éditeur BD + visionneuse flash) tant qu'une
    histoire publiée n'a jamais été annoncée : rattrapage d'un échec, et annonce des histoires
    publiées AVANT cette fonction (le Sable Rose au lancement).
- **Lecteur** : page par page (clic sur les bords, ← →, balayage au doigt), **zoom** à la largeur
  pour lire les bulles (Z — marche aussi en lecture continue : 1 100 px → pleine largeur, 200 %
  sur téléphone, en gardant la planche en cours sous les yeux), **lecture continue** façon webtoon (C, choix mémorisé), panneau du
  **récit** (R), plein écran (F), bande de vignettes, carte de fin avec l'épisode suivant.
  Progression mémorisée par lecteur (`localStorage`, badge « Reprendre p. 2 » / « Lu ✓ » /
  « Nouveau » 14 jours). **Liens directs** `bd/aventures.html#ep=<id>&p=<page>` : à coller sur
  Discord pour envoyer quelqu'un sur une planche précise.
- **Taille des planches — le piège nginx** : sans directive, nginx plafonne le corps d'une requête
  à **1 Mo** (`client_max_body_size`) et répond 413 **avant** PHP, donc sans rien dans les journaux
  PHP. Le navigateur envoie donc **une planche par requête** et réduit toute image de plus de 880 Ko
  (WebP, JPEG si le navigateur ne sait pas encoder le WebP ; côté long ≤ 2 600 px). Mesuré : un PNG de
  25,7 Mo en 3183×4500 part en WebP 1839×2600 de 682 Ko + vignette de 59 Ko. Une planche déjà
  légère (les pages IA de ~450 Ko en 1061×1500) part **telle quelle**, sans recompression. Si un
  413 apparaît quand même, la page l'affiche en clair : relever `client_max_body_size` (ex. `8m`).
- **Sécurité des envois** : type vérifié par la signature réelle (`getimagesize`), pas par
  l'extension ni le type déclaré ; JPEG / PNG / WebP uniquement ; 12 Mo max ; noms de fichiers et
  identifiants générés par le serveur (un id d'épisode hors `[a-z0-9_]` est refusé avant tout chemin).
- **Stockage** : `bd/data/albums.json` (écriture sous un seul verrou, même motif que
  `tournois-api.php`) et `bd/pages/<épisode>/<id>.<ext>` + `<id>_t.<ext>` (vignette). Les planches
  sont servies en statique et donc **publiques par URL** (noms aléatoires) : c'est voulu, une future
  annonce Discord devra pouvoir les afficher (doctrine « images par URL »).

> [!IMPORTANT]
> **Déploiement** : envoyer `bd/aventures.html`, `bd/bd_api.php`, `bd/bd_discord.php`,
> `bd/aventures.jpg`, `pages.js` et `menu.html` (pastille des admins). **`bd_discord.php` est une
> dépendance dure** : absent, `bd_api.php` meurt au `require_once` et toute la page tombe.
> Annonces : ajouter `'stories_channel_id' => '<id du salon>'` dans
> `epice/discord_sortie_config.php` (fichier du serveur, gitignoré) ; sans lui, repli sur
> `partage_channel_id`.
>
> **Piège « aperçu joueur »** : le bouton 👁 d'`auth-guard.js` ne change que le rôle AFFICHÉ
> (`localStorage.role = "user"`, `previewPlayer = "1"`) ; la session PHP reste admin. Une page qui
> demande ses droits au serveur (ici `est_admin`, `peut_modifier`) montre donc l'interface admin
> en plein aperçu — l'onglet « À valider » apparaissait. Remède : la page appelle
> `list&apercu=1` quand `previewPlayer` vaut 1, et l'API calcule CETTE lecture comme pour un joueur
> (`$BD_APERCU`, lu par `bd_admin()`). Seule `list` le pose : aucune écriture n'est affectée.
> À reproduire sur toute future page dont l'affichage dépend d'une réponse serveur.
>
> **Piège CSS rencontré** : un bloc stylé `display: grid` (le panneau « Dépublier » des admins)
> restait visible malgré l'attribut `hidden` — l'auteur d'une règle CSS l'emporte sur le style par
> défaut du navigateur. La page force donc `[hidden] { display: none !important; }`. Ne pas
> retirer cette règle : sans elle, des boutons d'admin s'affichent chez les joueurs.
> `bd/bd_api.php` a besoin de `epice/auth_epice.php`, déjà en prod. Puis créer les deux dossiers de
> données, inscriptibles par PHP **et** par le compte `dune` :
> ```
> mkdir -p bd/data bd/pages && sudo chown dune:www-data bd/data bd/pages && sudo chmod 2775 bd/data bd/pages
> ```
> Le `umask(0002)` de l'API donne ensuite des fichiers 664 / dossiers 775 qui héritent du groupe.
> Recommandé (pas indispensable, rien de secret dedans) : ajouter `location ^~ /bd/data/ { deny all; }`
> (et `/v2/bd/data/`) à côté de ceux d'`epice/data/`. **Ne jamais écraser `bd/data/` ni `bd/pages/`**
> lors d'un redéploiement : ce sont les épisodes de la guilde.

---

### Mon Compte (`account.html`)
- **Widget compte joueur** présent dans toutes les pages : cercle avatar + pseudo, clic → page compte
- Avatar personnalisable : grille de presets + upload personnel (redimensionné 200×200 px côté serveur via PHP GD, crop centré automatique)
- Les avatars uploadés sont privés : chaque joueur ne voit que les siens dans le sélecteur
- Changement de mot de passe : affiché uniquement pour un compte **sans** lien Discord (comptes liés OAuth : rien à faire, ce champ est masqué)
- **Stats** : bases placées, destinations signalées, rang
- **Historique commandes** : tuiles dépliantes « Commandes passées » (avec statut : en attente / en cours / terminé) et « Services rendus » (demandes fulfillées par le joueur)
- **Gestion des utilisateurs (admin uniquement)** : liste de tous les comptes, boutons Promouvoir/Rétrograder et Supprimer (`save.php`, actions `updateRole`/`deleteUser`, validation admin **côté serveur** via la session PHP réelle). Le responsable du site et le chef de guilde n'ont pas ces boutons (protégés, voir plus bas). Remplace l'ancien panneau « Gérer Utilisateurs » de la carte (retiré).
- **Vérification Discord à la demande** : bouton « 🔄 Vérifier Discord » dans l'en-tête de la Gestion des utilisateurs — **déclenchement manuel uniquement** (rien au chargement de la page, trop lent/sensible au rate-limit Discord pour tourner automatiquement). Interroge l'API Discord pour tous les comptes liés (`save.php` action `checkDiscordMembership` → `discord_oauth.php` `dco_guild_members_check()`, lots de 4 en parallèle avec retry sur 429/Retry-After). Les comptes confirmés absents de la guilde affichent un badge rouge « ⚠ Hors Discord » ; un compte jamais vérifié ou en erreur transitoire n'a pas de badge (pas de faux positif).
- **Gestion des pages (admin uniquement)** : section listant toutes les tuiles du registre `pages.js`, chacune réglable sur *Active* / *Pas active* / *En travaux* (tant qu'aucun admin n'a choisi, l'état vaut le champ `defaut` de l'entrée, *Active* sinon). L'état est stocké dans `settings.json` (`pages.<clé>`) via `save.php` (action `updatePage`, validation admin côté serveur). Chaque page applique son état à l'accès direct par URL grâce à `page-guard.js` (les joueurs sont bloqués sur une page *pas active* ou *en travaux*, les admins jamais)
- **Accès nominatif par page** : bouton « 👤 Accès » sur chaque ligne de la gestion des pages → menu déroulant à cases à cocher pour donner l'accès à une page *pas active*/*en travaux* à un ou plusieurs joueurs précis, sans changer son statut global (la tuile reste invisible dans le menu, seul le lien direct fonctionne pour eux). Stocké dans `settings.json` (`pages_access.<clé>`), action `save.php` `updatePageAccess`. Les joueurs **nouvellement** cochés reçoivent automatiquement un **MP Discord** avec le lien de la page (bot, réutilise le `bot_token` de la connexion Discord).

---

## Mettre à jour les données après un patch du jeu

Une grande partie du site sert des données **extraites du jeu** (recettes, armures, augments,
butin, plans, catalogue du planner). Funcom patche, ces données se périment en silence : rien
dans le site ne s'en aperçoit, et on ne le découvre qu'en voyant une valeur fausse.

`tools/update_datamine.js` répond à cette question-là. Il ne devine rien : chaque verdict vient
d'une date de fichier réelle.

### La chaîne, en trois maillons

| Maillon | Qui le fait | Ce que l'outil en sait |
|---|---|---|
| **Le jeu** | Steam télécharge des `.pak` | Lit le manifeste Steam (`buildid`, `LastUpdated`) et la date de **chaque pak** — seul signal fiable qu'un patch est sorti, le jeu n'écrivant aucun fichier de version |
| **L'export** | `tools/extract` (.NET/CUE4Parse) | Monte les paks, applique le `.usmap` et la table des types, charge le français, et écrit **aux mêmes chemins que FModel**. FModel n'est plus nécessaire |
| **Les sorties** | `tools/build_*.js` | Les lance dans l'ordre des dépendances, puis affiche un **diff sémantique** (quoi a été ajouté / retiré / modifié), pas un simple « le fichier a changé » |

**L'export ne passe plus par FModel** (depuis le 2026-10-20). FModel n'a pas de ligne de
commande, mais il n'est qu'une interface au-dessus de **CUE4Parse**, qui est une
bibliothèque : `tools/extract` fait le même travail en une commande.

Le choix structurant est d'écrire **aux chemins exacts de FModel**, dans la même forme
(un tableau d'objets exportés). Du coup aucun `tools/build_*.js` ne change, et
`update_datamine.js` voit simplement des dates d'export fraîches sans rien savoir de
l'extracteur. On a remplacé la main-d'œuvre, pas le format.

```bash
dotnet build tools/extract -c Release      # une fois
```

Équivalence vérifiée contre l'export FModel de juin, sur le build du 19/10 : même forme
(`Type=DataTable`, mêmes champs), 1 442 recettes des deux côtés, `FText` sérialisé à
l'octet près (`LocalizedString` comprise), 2 892 lignes traduites en français, et les
`TMap` remplies. Les écarts sont de vraies nouveautés du patch : **563 armures contre
560**, **4 227 objets contre 4 154**.

FModel reste utile pour explorer à la main et pour exporter les `.glb` du planner.

⚠ **CUE4Parse vit hors du dépôt** (grosse bibliothèque tierce, sources complètes dans
`J:\Download\dune_extract\CUE4Parse`). Chemin surchargeable :
`dotnet build tools/extract -c Release -p:Cue4ParsePath=<...>\CUE4Parse.csproj`.

### En pratique

```bash
# 1. « Est-ce qu'un patch a périmé quelque chose ? » — n'écrit rien.
node tools/update_datamine.js --check      # ou double-clic sur tools/verifier_datamine.cmd
# Code de sortie : 0 = tout à jour, 2 = du travail attend, 1 = erreur.

# 2. Ré-exporter dans FModel UNIQUEMENT les chemins que --check a listés.

# 3. Régénérer ce qui est périmé (rien d'autre).
node tools/update_datamine.js

# Variantes utiles
node tools/update_datamine.js --dry-run            # montre les commandes, n'exécute rien
node tools/update_datamine.js --only=loot --force  # une seule étape, même si elle semble à jour
node tools/update_datamine.js --all                # + snapshot réseau, univers des plans,
                                                   #   base_pieces_v3 externe, meshes .glb
node tools/update_datamine.js --report=maj.md      # garde le compte rendu
```

Les chemins (export FModel, dossier `Paks` du jeu, `.usmap`) sont **lus dans les réglages FModel**
(`%APPDATA%\FModel\AppSettings.json`) : plus rien n'est codé en dur, et `--export=` / `--game=`
permettent de forcer sur une autre machine.

**Être prévenu sans y penser** — tâche planifiée hebdomadaire, à créer une fois :

```bash
schtasks /create /tn "DuneMap - verif datamine" /sc weekly /d WED /st 10:00 /tr "tools\verifier_datamine.cmd /nopause"
```

⚠ Le `/nopause` est obligatoire dans une tâche planifiée : sans lui, le script attend une touche
que personne ne tapera. (Donner le chemin complet du `.cmd` dans `/tr`.)

### Les 20 étapes couvertes

| id | Sortie | Source |
|---|---|---|
| `export` | les DataTables, dans l'arborescence d'export | **les paks du jeu** — remplace les clics dans FModel |
| `mapstructtypes` | `tools/mapstructtypes.json` | le `.usmap` — sans elle, toutes les `TMap` sortent vides |
| `snapshot` | `stuff_data.json`, `stuff_names.json` | gaming.tools (réseau, opt-in `--with-snapshot` ; ou fichiers déposés par un navigateur, `--from`) |
| `recipes` | `stuff_recipes.json` | `Systems/Crafting/DT_ItemsCraftingRecipes` |
| `descriptions` | `desc` dans `stuff_data.json` | `Systems/Items/CDT_BaseItems` |
| `armor` | stats d'armure dans `stuff_data.json` | `Systems/Items/DT_ArmorItemTable` |
| `augments` | `stuff_augments.json` | `Systems/Items/DT_ItemTable_Augments` + `Upgrades/` |
| `loot` | `stuff_loot.json` | `Systems/LootTables/Loot_DifficultyScaled`, `Systems/Looting` |
| `plan_sources` | `plan_sources.json` | `Systems/LootTables` + `CDT_BaseItems.ItemTags` |
| `plan_locations` | `plan_locations.json` | `Maps/Biomes/**/CB/**` (acteurs `TemporaryLootSpawner`) |
| `plans_index` | `plans_index.json` | `Localization/ST_Localization_Items` + `CDT_BaseItems` |
| `skills` | `stuff_skills.json` | `Systems/Progression` (DT_TrainingModules, DT_Perks, GASEffects) + `GadgetsAbilities/CT_AbilityTuning`, `CT_AbilityStatDisplay` |
| `metiers` | `metiers.json` | `Systems/Specialization` + `Systems/Landsraad/DT_LandsraadContractsDailyBonus` |
| `landsraad` | `landsraad_data.json` | `Systems/Landsraad/VotingBlock` + `JourneyCards/LandsraadContracts` + `Maps/DT_MapsInfo` |
| `plans_univers` | `plans_uniques.json` | export de l'addon en jeu (`.txt`, opt-in `--with-univers`) |
| `base_pieces_v3` | `base_pieces_v3.json` | `Systems/Building/Data`, `Systems/Vehicles` — script **externe** (opt-in `--run-planner-import`) |
| `sockets` | `dune_socket_profiles.json`, `dune_group_config.json`, `dune_pieces_sockets.json` | `DT_DuneSocketSetupData` + `CDT_BuildableGroupData` |
| `costs` | `planner_costs.json` (clés `by_piece` et `by_placeable`) | `CDT_BuildableGroupData` + `DT_BuildingData_*` + `CDT_PlaceableData` |
| `planner_pieces` | `planner_pieces.json` | 100 % local (fusion v3 + sockets + utilitaires) |
| `meshes` | `models/*.glb` | **les paks** via `DuneExtract --meshes` (glTF), ou `flatten_glb` depuis un export FModel. `models/` n'est pas versionné |

`tools/datamine_state.json` (versionné) garde la trace de **quel build du jeu** a produit les
données du site, et de la date de chaque étape. Sans lui, plus rien ne le dit.

### Le `.usmap` et la table des types — la seule dépendance qui restait

Un `.usmap` décrit les propriétés du jeu, mais pour une `TMap` il ne dit **pas** quel type
de struct vit dans la clé et dans la valeur. Sans cette information, FModel comme
CUE4Parse sortent les maps **vides** — c'est ce qui nous avait fait conclure à tort que
les recettes de craft étaient « server-side ». Elles sont dans le client ; il manquait la
table des types.

Cette table venait d'Adain (dune.gaming.tools) en juin 2026. `tools/build_mapstructtypes.js`
la **reconstruit depuis le `.usmap`**, en Node pur (zstd est intégré depuis Node 22.15) :

```bash
node tools/build_mapstructtypes.js [fichier.usmap]   # sans argument : le plus récent trouvé
```

Validation : relancé sur le dump de septembre, il produit **581 entrées strictement
identiques** au fichier obtenu ce jour-là par une autre voie — contre 541 chez Adain.

Pièges rencontrés, tous coûteux :

- **Format version 4 = `ExplicitEnumValues`** : chaque entrée d'enum passe de 4 à
  12 octets (valeur `u64` + index de nom). Supposer l'ancien format ne plante pas tout de
  suite — le décodage déraille des milliers d'octets plus loin, dans la section des
  structs, c'est-à-dire **loin de la vraie cause**.
- **Régénérer depuis un `.usmap` plus ANCIEN ne plante pas non plus** : ça annule en
  silence les corrections du dump récent (3 types redeviennent faux). Les outils prennent
  donc le `.usmap` le plus récent du dossier, jamais « celui que FModel a en
  configuration ».
- **FModel reste souvent réglé sur un ancien `.usmap`** alors qu'un dump plus récent dort
  à côté : ses exports sortent alors incomplets sans aucun message. `--check` le signale
  désormais en tête d'écran.
- **13 noms ambigus** : la table est indexée par le seul nom de propriété, qui peut porter
  des types différents selon la classe. Limite du format, pas du script (le fichier
  d'Adain a le même défaut) ; on garde le choix précédent pour rester stable.

**Et le `.usmap` lui-même ?** Il se dumpe depuis le jeu en cours d'exécution (Dumper-7),
ce qui est la seule étape de toute la chaîne qui touche au processus du jeu, avec le
risque d'anti-triche que ça implique. Ce n'est **pas** une étape de routine : celui de
juin lisait encore correctement le build d'octobre. On ne le refait que lorsqu'une
DataTable sort vide ou fausse.

### Meshes `.glb` — exportés depuis les paks aussi

Les meshes du planner venaient d'un export glTF fait à la main dans FModel, puis d'une
recopie par `tools/flatten_glb.js`. `CUE4Parse-Conversion` sait écrire du glTF 2.0 binaire :

```bash
DuneExtract --meshes                      # tous les meshes manquants du catalogue
DuneExtract --meshes --mesh-filter Sard   # un seul set
DuneExtract --meshes --mesh-force         # réécrit ceux déjà présents
```

**Base locale UNIQUE des modèles (2026-10-24)** : `J:/Download/Serveur/Carte Dune OK/DuneMap/models/`
(checkout principal, gitignorée, ~785 Mo), réglée dans `meshes.out` de `tools/extract/extract.config.json`
et lue par `tools/models_dir.js` (donc aussi par `flatten_glb.js` et `build_planner_standalone.js`).
Avant, un chemin relatif faisait écrire chaque export dans le `models/` du worktree courant : les 82
meshes Sardaukar du 19/10 étaient restés dans un worktree et aucune copie locale n'était complète.
Constituée le 2026-10-24 (copie de juin + export du 20/10 + 8 meshes CHOAM `SM_MTX_Env_PB_Choam_*`
exportés ce jour-là, **absents du serveur** jusque-là). L'étape `meshes` d'`update_datamine.js` est
désormais **automatique** (plus besoin de `--with-meshes`) : après un patch qui touche les paks de
structures, elle exporte les meshes du catalogue absents de la base, et seulement ceux-là. Les `.glb`
nouveaux s'envoient ensuite au serveur (`/srv/dune-map/models/`) par WinSCP.

Le nom de sortie est le nom d'asset (`SM_Player_PB_Sard_Column.glb`), c'est-à-dire
exactement ce que `planner_pieces.json` référence dans son champ `mesh`.

⚠ **Le mesh d'une pièce sans sockets** : `build_planner_pieces.js` forçait `mesh` à `null`
dès qu'une pièce n'avait pas d'entrée dans `dune_pieces_sockets.json`. Un set ajouté par un
patch serait donc resté en volumes gris **alors que ses meshes venaient d'être extraits**.
Le catalogue connaît pourtant le chemin : `mesh_path` finit par le nom d'asset. On le dérive
désormais dans ce cas. Sans danger : un `.glb` absent retombe sur la boîte (le `GLTFLoader`
a un callback d'erreur), et le câblage explicite des machines/véhicules (`MV_MESH`) passe
après et continue de gagner.

Ce qui reste manuel pour un nouveau set : **les sockets** (aucun générateur pour
`dune_pieces_sockets.json`), donc pose en mode « cellule » sans accroche, et les **coûts**
tant que tcno.co n'a pas le set. Piste repérée : `ExporterOptions` expose un
`ESocketFormat` — les sockets pourraient sortir avec les meshes.

### Les sockets — comment la chaîne d'accroche se datamine

Ces trois fichiers ont longtemps été **le seul angle mort** du pipeline : issus d'un reverse
engineering manuel (dune.layout.tools + FModel) de juin 2026. Le coût s'est vu avec le set
Sardaukar du 19/10 : arrivé sans aucune accroche, posé en mode « cellule ».

Tout était pourtant dans les DataTables, à condition d'avoir la table des types de `TMap` :

| Source | Ce qu'elle donne |
|---|---|
| `DT_DuneSocketSetupData` | 71 profils, en **deux tableaux parallèles** : `m_SocketInstances[i]` = le transform du socket, `m_PerInstanceStaticSocketData[i]` = ses types et son coût |
| `CDT_BuildableGroupData` | par groupe : le profil (`m_SocketSetup`), la rotation d'accroche, la forme des coins |
| `base_pieces_v3.json` | quelle pièce appartient à quel groupe |

La chaîne est donc **pièce → groupe → profil → sockets**.

```bash
node tools/build_sockets_from_datamine.js --check   # compare aux fichiers en place, n'écrit rien
node tools/build_sockets_from_datamine.js           # écrit les 3 fichiers
```

**Validation** — c'est `--check` qui a servi de preuve : 551 pièces sur 551 résolvent
exactement le même profil que le fichier fait à la main, et 67 profils sur 71 sont
identiques. Sur le catalogue : 593 pièces inchangées, **186 qui gagnent des sockets**,
**0 qui en perd**. Couverture 552 → 737 pièces, 92 → 279 groupes.

Deux pièges à connaître :

- **Les arrondis.** Le quaternion redonne `160.528785` là où le fichier historique notait
  `160.53`, et `147.80167` pour `147.8`. Garder la précision brute ferait ressortir 16
  profils comme « modifiés » à chaque régénération, pour deux millièmes de centimètre — et
  ce bruit masquerait un vrai changement. D'où l'arrondi au dixième (position) et au
  centième (angle).
- **4 profils divergent vraiment** (`Door_Wide`, `Door_Frame_Garage`, `Door_Garage`,
  `Arch`), ce qui touche 7 pièces. Le profil `Door`, lui, est identique : la transcription
  manuelle était donc fidèle, et ces écarts sont selon toute vraisemblance des changements
  du jeu depuis juin. Le jeu fait foi. **Si une porte de garage se place mal, c'est là.**

`size` et `hasGlb` ne sont pas dans les DataTables (boîte englobante du `.glb` et présence
du fichier) : ils sont repris du fichier existant quand il les connaît, plutôt qu'inventés.

### Les coûts de construction — et une fausse conclusion qui a coûté des mois

Ce README affirmait que les coûts n'étaient **pas dataminables** (« les recettes de
structures sont des `InstancedStruct` »). C'était faux, et cette phrase a dissuadé de
rouvrir le sujet. `CDT_BuildableGroupData` porte `m_BuildableTierData[].m_PlacementCosts`,
soit les coûts par palier **en clair**. Ce qui bloquait réellement était la table des types
de `TMap` : sans elle la map sortait vide, d'où la mauvaise conclusion.

```bash
node tools/build_costs_from_datamine.js --check   # confronte à tcno, n'écrit rien
node tools/build_costs_from_datamine.js           # ajoute la clé by_piece
```

**Le modèle réel du jeu** : le coût ne dépend pas du « set » (notion de tcno) mais du couple
**groupe × palier** — une Fondation coûte 12 pierres en Tier0 et 15 en Tier1. Et le palier
est porté par la **pièce**, pas par la faction : les Atréides ont 85 pièces en Tier2 et 8 en
Tier0. D'où une indexation par identifiant de pièce, qui supprime le pont
faction → set → nom anglais.

**Confrontation avec tcno** (c'est la validation) : sur 272 pièces comparables,
**zéro écart de quantité**. 198 valeurs strictement identiques, et 74 où seul le *matériau*
diffère — exactement les cas où une pièce a un palier différent de celui dominant son set,
que l'approximation « un matériau par set » de tcno ne pouvait pas voir. **465 pièces
gagnent un coût que tcno n'avait pas**, dont tout le set Sardaukar. Couverture 272 → 753.

Deux précautions :

- **Les noms de matériaux viennent de `Name.SourceString`** (`Stone` → « Granite Stone »),
  c'est-à-dire exactement les noms de tcno. Prendre le nom français ici couperait chaque
  matériau en deux lignes dans la synthèse.
- **L'ordre de résolution compte** dans `resolvePieceCost` : machines et utilitaires
  d'abord, car eux seuls portent énergie et production d'eau. Les mettre après le datamine
  ferait silencieusement tomber le bilan énergie à zéro.

Les clés tcno sont conservées et le planner s'en sert en repli.

**Les machines aussi (2026-10-22, clé `by_placeable`).** Une machine est une ligne de
`CDT_PlaceableData` qui porte le même couple groupe × palier qu'une pièce, plus l'énergie
(`m_PowerProduction − m_PowerConsumption`) et l'eau passive
(`m_WaterGenerationAmountPerUpdate × 3600 / m_WaterGenerationRateInSecs`). 41 machines sur 49
sont chiffrées ; les 8 véhicules n'ont de coût nulle part. Le relevé tcno était d'**avant la
1.5.3.0** : 16 machines sur 35 comparables différaient, dont les 4 fabricateurs avancés et la
raffinerie chimique moyenne qui exigeaient encore de l'épice, et tous les coûts d'avant la baisse
de 10 à 25 %. `resolvePieceCost` lit donc `by_placeable` **en premier**, tcno ne sert plus que de repli.

⚠ **L'eau de tcno était fausse deux fois** : les deux pièges à vent **inversés** (1,75 pour le petit,
1,4 pour le grand) et en unités **par seconde**, alors que la synthèse affichait « eau/h » — un
piège à vent apparaissait à « 1,75 eau/h ». Le jeu donne 6 unités / 8 s et 14 unités / 8 s, soit
**2 700/h et 6 300/h**, exactement ce qu'affiche le planner de gaming.tools (vérifié le 2026-10-22).
Distilles et purificateurs ont **0** d'eau passive : ils ne produisent qu'en traitant corps ou sang.
Ils ne comptent donc pas dans le bilan, et la synthèse le dit sur une ligne à part au lieu d'inventer
un débit.

### Dataminer le client de test (PTC) et inventorier un patch

Funcom publie les gros patchs sur un **Public Test Client** avant le jeu live : une appli Steam à
part (`2995470`, « Dune: Awakening Public Test Client »), installée dans **sa propre
bibliothèque** — chez nous `C:\SteamLibrary\steamapps\common\Dune Awakening Playtest\`, pas sur
`D:` avec le jeu live. Ses paks se lisent exactement comme ceux du live (même chiffrement, même
`.usmap` : à la build de test Polar Cap 26941537, l'usmap du 19/10 lisait toutes les tables sans
une erreur). On les extrait **à côté**, jamais dans l'export qui alimente le site — le contenu de
test change encore avant la sortie (noms `PH_… NAME` non traduits, équilibrage) :

```
DuneExtract --config tools/extract/extract.config.json --paks "<paks du PTC>" --out <dossier à part>
DuneExtract --config … --paks "<paks>" --index index.txt     # liste de TOUS les fichiers montés
node tools/inventaire_patch.js --avant <export live> --apres <export PTC> --out inventaire.md --json inventaire.json
```

- **`--index`** (nouveau) écrit la liste triée des ~290 000 chemins montés puis s'arrête (une
  minute). Comparer l'index du test à celui du live (`comm`) donne l'inventaire **exhaustif**, y
  compris ce qu'aucune cible d'extraction ne lit : c'est ainsi qu'on a vu la carte
  `Maps/Arrakis/PolarCap_1`, les talents `Specialization/Keystones`, l'arbre `TechKnowledge`.
- **`tools/inventaire_patch.js`** (nouveau) compare deux exports : pour chaque DataTable, lignes
  ajoutées / retirées / modifiées avec le **nom français du jeu** (objet, recette → objet produit,
  nœud d'arbre → recette → objet) ; pour le reste, les assets nouveaux par dossier avec leur
  libellé. Il **ignore** les clés de localisation et les GUID de `Location`, régénérés à chaque
  build : sans ce filtre, 3 500 objets sur 4 700 ressortaient « modifiés » pour rien.
- **Comparer au live ACTUEL, pas à l'export du site.** L'export du site peut avoir un patch de
  retard (au 27/11 : données du 22/10, live du 11/11) ; le comparer au PTC mélangerait les deux
  patchs. Extraire aussi le live (mêmes cibles) dans un dossier voisin.
- Pour les domaines hors pipeline, une config complémentaire suffit (mêmes clés que
  `extract.config.json`, chemins absolus) : `Systems/TechKnowledge/`, `Systems/StaticMarkers/`,
  `Systems/FullscreenMap/`, `Systems/Contracts/`, `Systems/Cartography/`, `Maps/DT_`…

**Polar Cap (PTC 26941537, 2026-11-27)** — exports et rapport dans `J:\Download\dune_extract\ptc_26941537\`
(hors dépôt). Contre le live 26592269 : 319 tables touchées, +3 131 lignes, 813 assets nouveaux.
Nouvelle carte `PolarCap_1` (70 lieux, 57 entrées de légende, 109 types de ressources), palier 7
de véhicules « chromium », générateurs « démarrage à froid », 12 talents de métiers, 517 objets
(tenues isolées/cryo, armes uniques B1C6), 101 recettes, 45 armures, 56 augments dont véhicules,
donjons The Facility et The Pit, faction Water-Shippers, 5 décrets Landsraad.

### Mise à jour anticipée du site en 1.6 depuis le client de test (2026-11-30)

Le PTC (build 26980192) a ouvert deux jours avant la sortie de la 1.6 : tout le site a été régénéré
**depuis lui, la veille de la sortie**, pour être à jour le jour J. Le pipeline accepte un autre export
et un autre dossier de paks ; on lance chaque étape à part, **sans l'étape `export`** (elle relirait les
paks du live dans l'export FModel) :

```bash
E="J:/Download/dune_extract/ptc_26980192/export/DuneSandbox/Content/Dune"
G="C:/SteamLibrary/steamapps/common/Dune Awakening Playtest/DuneSandbox/Content/Paks"
for s in recipes descriptions armor augments loot plan_sources plans_index skills metiers landsraad decrets sockets costs planner_pieces; do
  node tools/update_datamine.js --only=$s --force --export="$E" --game="$G"; done
```

`plan_locations` reste bloquée (`Maps/Biomes` n'est pas dans l'export du PTC) : `plan_locations.json`
garde les coffres du live. **Le lendemain de la sortie, relancer le pipeline normal sur le live** :
`datamine_state.json` porte la date du 30/11, les paks du patch seront plus récents, `--check` le verra.

**Les nouveaux objets (Optimiseur, /objet)** viennent de gaming.tools, déjà passé en 1.6 : récepteur
navigateur (`tools/recepteur_snapshot.cjs`, le navigateur intégré suffit), puis
`build_stuff_snapshot.js --from=…`, puis `armor` et `descriptions` à nouveau. 693 → **825 objets**
(42 tenues isolées/cryo, 23 armes et outils uniques B1C4/B1C6, 55 augments dont 24 de véhicules et
8 de boucliers/cellules, consommables thermiques). Le snapshot écarte désormais les ids `*_schematic`
(gaming.tools y range deux SCHÉMAS d'utilitaires, catégorie nue `utility`). **Validation croisée** :
armure et 9 résistances des 313 tenues, datamine du PTC contre gaming.tools 1.6 : 3 126 valeurs sur
3 130 identiques, les 4 autres à 0,1 % près (arrondi). Le PTC est donc bien la 1.6.

Ce que la 1.6 change, et ce qui a dû suivre dans le code :

- **9ᵉ type de dégâts, le froid** (`ColdDamageMitigationArmor`, « Cryo » côté armes) : ajouté à
  `build_armor_stats_from_datamine.js` et à l'Optimiseur (`MITIG`, `AUG_MIT_TO_KEY`,
  `DMG_TYPE_TO_MITIG`). 127 tenues existantes gagnent une réduction au froid, 271 une **protection
  contre le froid** : l'Optimiseur affiche désormais la protection chaleur/froid du build (somme des
  pièces + augments `ColdProtectionValue`). ⚠ L'EHP moyen se divise maintenant par 9 types.
- Armes modifiées : lance-roquettes unique à tête chercheuse (cadence 84 → 37, DPS 1 295 → 575),
  fusil de précision B1C4 (dégâts 326 → 236), 2 précisions ; 2 renommages (Vipère → Dénudeur taligari,
  Contrôleur → Accélérateur pour Vulcan GAU-92).
- **Métiers** : 30 paliers ajoutés (Survie dans le froid, Art de la négociation, rendement de glace…).
  Le script leur donnait des clés `nouveau_<piste>_<niveau>`, qui ne s'additionnent pas entre paliers :
  clés posées à la main dans `metiers.json` (conservées aux régénérations) + libellés dans
  `statConfig` (skills.js). **Mission Landsraad = 150 XP** (125 avant) : `MISSIONS_CUMUL` recalculé,
  vérifié conforme par `build_metiers_from_datamine.js --check`.
  **Où sont-ils ?** Sur les 5 pistes HABITUELLES (mêmes `DA_*Track`, à des niveaux jusque-là vides,
  sans condition d'accès) : le jeu n'a pas de piste « Fosse Polaire ». La page les signale : badge
  « 1.6 » (« ❄ 1.6 » pour les 12 paliers froid/glace : Survie dans le froid, rendement et raffinage de
  glace) et bouton « ❄ Nouveautés 1.6 » qui les met en avant. Marques `nouveau`/`polaire` posées dans
  `metiers.json`, conservées par le script. `skills.css`/`skills.js` portent désormais `?v=16`.
- **Missions** : +8 (dont 4 sur la Fosse Polaire). Les nouvelles cartes sont dans une table à part,
  `Maps/DT_MapsInfo_PolarCap` : le script lit maintenant aussi les `DT_MapsInfo_<Nom>` (sinon
  « PolarCap_1 » et « FacilityDungeon » s'affichaient en brut ; FR : Fosse Polaire, Complexe).
- **Décrets** : +4 (14 au total, sous la limite de 25 options du menu /decret), résumés dans `COURT`.
- **Constructeur** : 12 posables de la 1.6 en Utilitaires (générateur isotopique, raffineries rapide
  et de glace, refroidissement industriel, fabricateur polaire, château d'eau, 6 coffres spécialisés),
  dans `planner_utilities.json` avec les dimensions réelles de l'aperçu. Modèles colorés repris de
  `polarcap/models/` vers `models_planner/` (+ 15 textures de couches) et bruts vers `models/` du
  checkout principal. 14 matériaux nouveaux traduits dans `MATERIAL_FR` ; espace finale retirée des
  noms anglais (« Industrial Thermocore »). Cache `?v=lot54polaire`.
  ⚠ **Envoyer les modèles de `models_planner/`, PAS ceux de `models/`** (vécu le 30/11 sur /v2 : les
  12 machines s'affichaient toutes blanches). `models/` du checkout principal est la base BRUTE (2 Mo,
  générateur SharpGLTF, sans couleurs) ; le serveur attend les versions colorées et allégées (≈ 0,7 Mo,
  générateur « DuneMap tools/build_colored_models.js ») + `couches.json` et `couches/*.jpg`.
  Contrôle rapide : la taille du `.glb` servi doit être celle de `models_planner/`.
- **Bot Discord** : `/decret` et `/objet` lisent les fichiers de la RACINE (l'URL d'interactions
  enregistrée chez Discord est unique) — un déploiement dans `/v2` seul ne les met pas à jour.

**Sortie de la 1.6 (2026-12-01), build live 26983797, comparée au PTC 26980192** : **identique pour tout ce que lit le site.**
- **Fichiers** : 288 618 des deux côtés. Les seules différences de liste sont les données compilées de l'éditeur de personnage
  (`MutableDev/*.mut`, hachages recompilés) et la casse d'un mesh (`SM_Env_PB_Choam_Shelter_Wall_03` / `wall_03`).
- **Contenu** : `tools/inventaire_patch.js` ne trouve aucune ligne de DataTable ajoutée, retirée ou modifiée.
  Sur 5 491 fichiers exportés en commun, 32 diffèrent, et seulement par des identifiants techniques :
  `m_BackendUniqueId` des contrats et quêtes, numéro d'objet interne d'un effet Niagara.
  Exports et rapports : `J:\Download\dune_extract\live_26983797\`.
- **Pipeline relancé sur le live** : toutes les étapes, plus `Maps/Biomes` (cible différée, ~13 000 assets, dernier export en août).
  Aucun fichier de données ne change, hormis les dates de génération.
  Exception : `plans_index.json` gagne 15 plans (14 plans de tenues uniques de la 1.6, plus les « pièces de lame en diamodine »).
  Le passage d'hier sur le PTC les avait manqués, parce qu'il avait tourné avant l'instantané gaming.tools 1.6.
  Leurs noms sont encore des textes provisoires de Funcom (« Schematic for Unique Exploration Suit T6 Boots NAME »…).
- **Page Fosse Polaire** régénérée sur le live, contenu identique : textes « client de test / veille de la sortie » retirés.
  Trois armes sortent avec un nom provisoire : « LMG1 », « Kindjal1 », « Sword1 » (nom à venir).
- **Instances de la Fosse Polaire** (textes d'interface du live, `ST_Localization_UI`, extraits en anglais : les tables de chaînes
  ne portent pas le français) :
  - `PolarCap_1` est la seule carte avec `bAllowDimensionSelection`.
  - Au voyage, une fenêtre « SELECT INSTANCE – Choose an instance of {MapName} to join » propose des entrées
    « Instance {Number} » ou `{InstanceName} ({PopulationDensity})`, de population Low/Medium/High/Full.
    Elles sont rangées par onglets Guild / Friends / Other, avec les étiquettes Recommended et Recent.
    Les étiquettes PvE/PvP et l'en-tête « Kanly » sont partagés avec le Désert profond.
  - À ne pas confondre avec les SERVEURS (« dimensions » du monde) : 40 noms de sietch dans `DA_DimensionNames`,
    de Sietch Abbir à Sietch Tuono, plus « Return to home server ».
  - Voyages suivants : `Travel_RequirementFailedReason_PolarCap` exige d'avoir avancé dans « Blood and Ice »
    ET un ornithoptère équipé d'un bloc d'alimentation polaire.
  - Départ : `DialoguePopup_TravelToPolarCap_Desc` conseille le duraluminium, prévient qu'on peut ne pas revenir à Hagga avant un moment,
    et précise que Clairby attend au Carrefour.
  - Limite de sous-fiefs par carte : message « Maximum number of Sub-fief Consoles reached in this map ».
  - Aucune zone de sécurité JcE/JcJ n'apparaît dans les niveaux exportés : réglage probablement côté serveur.
  - Ajouté au guide (◆). Exports : `J:\Download\dune_extract\live_26983797\instances\`.
  - Reste à confirmer en jeu : la fenêtre affiche-t-elle « Instance N » ou un nom de sietch ? La carte des bases (`map.html`) demande un sietch.
- **Piège corrigé** : l'étape `couleurs` du pipeline recolorait les 12 posables de la 1.6 SANS la peinture par défaut,
  ce qui les rendait gris/blancs dans `models_planner/` (même effet que le 30/11 sur /v2).
  `build_colored_models.js` applique désormais « Layer Override - ColorTint » aux matériaux des modèles
  qui ont un `since` dans `planner_utilities.json`, sans option à passer.

Non fait (à reprendre après la sortie) : augments sur boucliers/cellules d'énergie et sur véhicules
dans l'Optimiseur (le jeu les autorise désormais), positions réelles des nouveaux coffres de plans
(`plan_locations`), sockets des nouveaux posables (pose en cellule, sans accroche).

**Correctif du 3 décembre (build live 27097626), datamine le 2026-12-08** : presque rien pour le site.
- **Fichiers du jeu** : mêmes 288 618 chemins, seule la casse d'un dossier d'IA change (`Npc_MarksmanBase` → `NPC_MarksmanBase`).
- **Contenu** : DuneExtract réécrit 31 tables. `tools/inventaire_patch.js`, restreint à ces 31 fichiers, ne trouve que 4 lignes modifiées,
  toutes pour la même pièce. Le « Insulated Carrier Ornithopter **Side** Hull Mk6 » devient « **Main** Hull », avec une nouvelle icône
  (`OrnithopterTransportHullFront_Insulated_6`). Le libellé français du jeu dit toujours « fuselage latéral ».
  Les autres fichiers ne diffèrent que par des identifiants techniques (contrats Landsraad, effet de point faible du bouclier).
  `Maps/Biomes` est réexporté sans aucun changement (0 asset réécrit sur 12 920).
- **Site** : seul `plans_index.json` change (le nom du plan ci-dessus). Les autres sorties régénérées ne diffèrent que par leur date de génération,
  et ont été remises à leur version commitée. Pas de nouveau modèle 3D. Le snapshot gaming.tools n'est pas à refaire : aucun objet n'est ajouté.
- **Bug corrigé dans `update_datamine.js`** : la reprise après export ne savait pas encore que l'export couvrait la build actuelle.
  Cet état n'était écrit qu'en fin de passage. Toute étape lisant aussi une table inchangée restait donc « à ré-exporter » :
  `landsraad`, `plan_sources` et `costs` étaient sautés, et il fallait relancer la commande. L'état est désormais mis à jour en mémoire
  avant la reprise. Exports et rapports : `J:Downloaddune_extractlive_27097626`.

### Page d'aperçu Polar Cap (`polarcap.html`) — 2026-11-27, PAS ENCORE DÉPLOYÉE

Présentation à la guilde, **derrière une alerte spoil** (il faut écrire « oui » en toutes
lettres pour entrer ; l'accord ne vaut que pour l'onglet en cours, `sessionStorage.polarcap_spoil_oui`,
donc chaque nouvelle visite redemande), des nouveautés du client de test : carte avec 60 lieux
positionnés, 12 talents de métiers (avec leurs rangs), ~100 pièces et augments de véhicule,
armes uniques, tenues, augments, machines et pièces de construction, ressources, butin des
donjons et boss élites, décrets et 25 contrats. Fiche détaillée par objet : description du jeu,
stats, recette (station, durée, eau, ingrédients), déblocage en points d'intel, lieux de butin.
**Arbre de progression** des métiers en tête de la rubrique Talents : encadré « Comment lire »,
**frise 1 → 100 par métier** (trait ocre = talent actuel, point bleu = nouveau, cliquable ; nouveaux
talents listés dessous, regroupés par nom avec leurs rangs), puis le détail : les cinq pistes comme
sur la page Métiers (mêmes noms, même ordre), TOUS les paliers du client de test, les nouveaux
en bleu glace (cliquables → fiche), option « Replier les talents actuels » (cochée par défaut), bilan par piste
(paliers et épice totale avant → après) et XP de piste par mission du Landsraad (live → test).
Constat du PTC 26941537 : les 205 paliers actuels sont inchangés (vérifiés contre
`metiers.json`), les 30 nouveaux occupent des niveaux encore vides ; une mission du Landsraad
passe de 125 à 150 XP, plus des variantes courte (125) et longue (175).
Augments : **effets chiffrés** (`statsAugment`, même lecture que `build_augments_from_datamine.js`, libellés de
l'Optimiseur) — fourchette min–max à la première qualité fabricable et à la qualité 5, bonus en vert / malus en rouge,
objets visés ; rangement de la rubrique d'après les étiquettes du jeu. Boucliers et batteries : stat illisible dans
cette build (tableau vide), nommée par sa **courbe** (`…PowerpackRegen_Bonus…`, Bonus/Penalty = bonus/malus). Pièges :
« Volume » co-listé sur une autre courbe = bruit ; recettes des qualités 0-3 des augments de palier 6 = **9999** de
chaque ingrédient (factice) → `recette()` prend la première qualité réelle et l'affiche ; recette d'un **schéma** =
celle de l'objet sans `_Schematic`. Dossier `Systems/Items/Upgrades/Utility` à extraire en plus pour boucliers et batteries.
Machines : **fonctionnement et production** (`productionDe`) — recettes de la machine (entrée → sortie, durée, eau,
débit par heure ; raffinerie rapide comparée à la raffinerie classique la plus rapide puis la plus économe),
combustible (`m_SupportedFuelTypes` du blueprint × `DT_ItemTableSolidFuel.BurnTime` : carburant à isotopes = 2 h,
glace traitée = 2,5 s), effet du refroidisseur (`m_RefiningSpeedBoost` 25 % sur 5 familles de raffineries), résumé
par type pour le fabricateur polaire (104 recettes). Arbre des talents **déplié** par défaut (demande de l'utilisateur).
**Liens et liste de préparation (2026-11-28)** — idées retenues par l'utilisateur :
- **Liens partageables** : chaque fiche, lieu ou liste a son adresse (`polarcap.html#fiche=<id>`,
  `#lieu=<nom>@<case>`, `#liste=<id>*<qté>,…`), reportée dans la barre d'adresse quand la fenêtre est ouverte
  (et par « ← Retour »), bouton « 🔗 Copier le lien ». Un lien ouvre la page sur la bonne fiche **derrière**
  l'alerte spoil, qui reste demandée. Repli `prompt()` si le presse-papiers est refusé (page non HTTPS).
- **Liste de préparation** (« panier de craft ») : « ＋ Ajouter à ma liste » sur toute fiche qui a une recette,
  bouton « 🧰 Ma liste » dans la barre des onglets. La page additionne les recettes **jusqu'aux ressources brutes**
  (tri topologique, lancements entiers arrondis sur le besoin total), avec l'eau consommée, les étapes à
  fabriquer dans l'ordre (station, lancements, durée), « Déjà en stock » pour ne pas fabriquer un intermédiaire,
  choix de la **taille de raffinerie** (petite, moyenne, grande, rapide ; la plus proche si absente), copie
  pour Discord et lien de partage (la liste reçue se reprend : remplacer ou ajouter). Gardée en `localStorage`
  (`polarcap_liste`). Données : `data.atelier` (275 objets dont 225 avec recette, live compris : lingots,
  composants…), clé `fab` sur chaque fiche. Sous-produits (résidu d'épice) non déduits, dit dans la page.
- **Quantités factices** : Funcom met **exactement 9999** dans les qualités non fabricables. Le test était `>= 9999`
  et écartait la recette de la grande raffinerie d'épice (10 000 sable → 200 Mélange). Corrigé en `=== 9999` ;
  aucune fiche n'a changé.
- `polarcap.html` avait déjà une fonction `liste()` (texte des recettes de machine), renommée `listeQ()`.
- **Pas de récit de la quête, volontairement** (décision de l'utilisateur, 2026-11-28) : une rubrique « Récit »
  (chapitres de la quête, cinématiques, bobines shigawire, missions) a été construite puis **retirée** : trop de
  spoil, la fin de l'histoire pouvait être lue par mégarde. L'alerte spoil le dit (« l'histoire de la quête n'y
  est pas racontée »). Ne pas la refaire. Pour mémoire, les textes sont dans `MnemonicRecall/…/JourneyCards`
  (quête `DA_SQ_WaterWars`) et dans les `Subtitles` des événements audio (`LoreContent/Generated/DA_ShigawireReel_*`).

Images ajoutées (62, `img/` passe à 4,8 Mo) : icônes des matériaux de la liste (256 px). **Le client de test
est passé en build 26980192** : la page y est régénérée le 2026-11-29 (export `J:Downloaddune_extractptc_26980192export`, `export_live` inchangé), contenu quasi identique (seule la taille du silo à sable bouge).
Machines et rangements : **place au sol l × L × H en blocs** (boîte de pose `m_PlacementCheckBox`,
règle du Constructeur : fondation 5,12 m, niveau 3,84 m ; contrôlé sur la grande raffinerie de minerai
2 × 3 = 6 cases), dimensions réelles, capacité d'eau et volume de stockage.
**Visionneuse 3D texturée** pour 87 modèles (machines, posables, pièces, modules de véhicule),
avec la fabrique du Constructeur de base (`planner_mesh.js`, textures des couches du jeu).

Tuile `polarcap` dans `pages.js` avec **`defaut: "wip"`** (nouveau champ facultatif, lu par
`menu.html`, `account.html` et `page-guard.js` via `data-defaut`) : sans lui, une page neuve
naît **ouverte à tous** dès son déploiement, avant qu'un admin ait pu la régler. Ici elle naît
« en travaux » ; l'ouvrir aux joueurs = Mon Compte > Gestion des pages > Active.
**2026-11-30 (sortie de la 1.6)** : la description de la tuile ne parle plus de spoilers ni de
serveur de test. `pages.js` est désormais chargé avec `?v=` dans `menu.html` et `account.html`
(il ne l'était pas : une description modifiée restait en cache chez les joueurs).
**L'alerte spoil (« écrivez oui ») est RETIRÉE** de `polarcap.html` (fenêtre, styles, script,
`body.verrou`, `#contenu hidden`) : la mise à jour est sortie, la page s'ouvre directement, liens
partagés compris. En-tête : « Mise à jour 1.6 — données du jeu » ; la ligne des builds dit
toujours d'où viennent les chiffres (client de test, la veille de la sortie). Ce qui précède sur
l'alerte décrit l'état d'avant la sortie. La règle « pas d'histoire de quête » reste valable.

**Régénérer** (nouvelle build de test : mêmes commandes, autre dossier) :

```
DuneExtract --config tools/extract/extract.config.json --paks "<paks PTC>" --out <D>/export
DuneExtract --config tools/extract/apercu.config.json  --paks "<paks PTC>" --out <D>/export
(idem sur les paks du LIVE vers <D>/export_live — c'est la référence « avant »)
node tools/build_apercu_polarcap.js --ptc <D>/export --live <D>/export_live --build-ptc N --build-live M
DuneExtract --config polarcap/blueprints.config.json --paks "<paks PTC>" --out <D>/export   (blueprints des posables)
node tools/build_apercu_polarcap.js …   (2e passe : vrai mesh des posables lu dans leur blueprint)
DuneExtract … --paks "<paks PTC>" --textures @polarcap/textures.txt --models <D>/img_brut   → WebP dans polarcap/img/
DuneExtract … --catalogue planner_pieces.json --out <D>/probe --paks "<paks PTC>" --only none --meshes --mesh-liste polarcap/meshes.txt --models <D>/models_brut --lod 1
node tools/build_apercu_composites.js --recettes=polarcap/composites.json --brut=<D>/models_brut   (armes, pièces de tenue)
node tools/build_colored_models.js --source=<D>/models_brut --sortie=polarcap/models --liste=<noms> --paks="<paks PTC>" --travail=<D>/couleurs --surcharges
```

**Tout en 3D (2026-11-30)** : 104 → **151 modèles**. Ajout d'armes, de tenues, de décorations et de pièces de véhicule.
Passe « Modèles 3D » en fin de `build_apercu_polarcap.js` :
- **Pièces de véhicule** : leur mesh à squelette `SK_…`, dans sa pose de repos. Avant, seuls les `SM_` étaient pris.
- **Brevets de décoration** (`MTX_…_Patent`) : leurs posables, lus dans `DT_BuildableUnlockableSetsData`.
  La fiche porte `modeles: [{nom, modele}]` et la page affiche un bouton 3D par objet du pack.
  Quatre brevets n'ont pas de ligne de set : ils sont rapprochés par le nom (table `ALIAS`).
  - Autel votif noir = Xbox, Temple blanc = PS5 (vu sur les icônes).
  - Packs de flèches = sculptures `RoofSpirePack_*_001/002` des 3 factions.
- **Armes** : objet → blueprint (`HandheldRef`) → `m_DefaultModID_*` → lignes de `CDT_WeaponsAndMods`.
  - La carcasse est un `SK_` ; canon, chargeur et viseur sont des `SM_` modélisés dans le repère de l'os `wpn_mod_<module>`.
  - `tools/build_apercu_composites.js` pose chaque module à la matrice de son os.
  - Contrôle : le bout du canon tombe sur `wpn_muzzle`.
  - Les armes de mêlée n'ont qu'une carcasse, prise telle quelle.
  - Les blueprints d'armes doivent être dans l'export : ils sont ajoutés à `blueprints.config.json`.
- **Tenues** : `CDT_Items_Wearables.MutableRowName` donne le set (`Top_Combat_WaterS_HeavyArmour_Top`).
  - Le lien set → mesh est compilé par Mutable, illisible dans le client.
  - Table `TENUES` choisie en comparant les meshes candidats aux icônes :
    - HeavyArmour = `Watershipper_Heavy_Male_mb` ;
    - RusherArmour = `WaterS_Rusher_Male` ;
    - Warmsuit = `WaterS_StillSuit_Male`.
  - Chaque pièce est le morceau du mesh « corps entier » dont le nom de matériau la désigne (`_Top|_Suit|_Cape`, `_Gloves`…).
  - Les uniques (teintures DyePack) ont le modèle de leur version de base.
  - La peinture personnalisable reste dans sa couleur de base, comme ailleurs.
- **Restent sans 3D** :
  - les objets sans mesh dans le jeu (pièces de contrat, consommables, clés) ;
  - les ailes et chenilles de véhicule : leur module ne cite aucun mesh ;
  - les tenues cosmétiques (distilles DLC, houppelande) et les variantes d'armes de la boutique (autre système, `MeshVariants`) ;
  - le trône de Paul et l'extension « observateur » : pas encore de set dans le client.
- **Pièges** :
  - `build_colored_models.js --liste` **réécrivait `couches.json`** avec les seules textures des nouveaux modèles : les anciens perdaient les leurs.
    Corrigé : la liste se complète, et une texture d'une passe précédente déjà présente dans la sortie est gardée.
  - Filtre de collisions : `SK_COL_Cockpit` n'en est pas une (COL = CHOAM Ornithopter Light).
    Seul un `_COL_` placé après le code du véhicule en désigne une.
  - `data.json` se charge désormais avec `?v=` dans `polarcap.html` : **le changer à chaque régénération**, sinon le navigateur garde l'ancien.
- **Feuillages et posables à plusieurs meshes (2026-11-30, retour utilisateur « je n'ai jamais les feuillages »)** :
  `meshPosable` ne prenait que le premier mesh du blueprint.
  - Un jardin solido de Kaitain, c'est un bac plus un HOLOGRAMME de végétation (`SM_MTX_Env_Prop_Neut_Kaitain_*_Hologram`, matériau blockout gris).
    Son apparence vient du matériau d'hologramme posé par le blueprint (`MI_VFX_Hologram_MTX_Kaitan_Plants|Flowers`),
    dont la texture « Mesh Mask (Diffuse) » `T_MTX_Env_Props_KaitanVeg2_Holograms_D` est une planche de feuillage à transparence.
  - `poseMultiple()` garde tous les `StaticMeshComponent` utiles, chacun avec sa chaîne de transformations.
    La hiérarchie `SCS_Node` est suivie : la toile de la peinture murale est enfant du cadre tourné.
  - Recette `pose` dans `composites.json`. Repère : glTF = (X, Z, Y) × 0,01 d'Unreal ; rotation = `FRotationMatrix`.
  - Les pièces `feuillage` sont ajoutées APRÈS la coloration :
    `build_apercu_composites.js --feuillages --sortie=polarcap/models --textures=<PNG 512 px>`.
    Elles deviennent un primitive glTF standard texturé (PNG externe partagé, `alphaMode MASK`, double face).
  - `planner_mesh.js` : `couleursDesSommets` ne repeint plus un morceau qui a sa propre texture (`material.map`).
    Le planner n'en a pas : rien ne change pour lui. Import de la page en `?v=lot55feuillage`.
  - Texture : `DuneExtract --textures "DuneSandbox/Content/DLC/MTX/.../T_MTX_Env_Props_KaitanVeg2_Holograms_D"`.
    Le chemin commence par `DuneSandbox/Content`, pas `/Game` (que Git Bash convertit), puis l'image est réduite à 512 px.
  - Limite : la peinture murale garde une toile unie, son image n'est pas dans ses couches.
- **Icônes « TMP »** : bouche-trous de Funcom écartés en fin de génération, sur les fiches comme dans l'atelier.
- **Encart « Où tombe » (2026-12-01, demande de l'utilisateur)** : il imite celui du Désert profond, en haut de l'onglet Carte.
  - Une liste de 141 objets (armes, plans, armures, composants). En choisir un ouvre une fenêtre avec ses sources,
    la rareté du coffre (courant, rare, ★ ultra-rare) et une mini-carte des lieux concernés (anneau doré = ultra-rare).
  - `data.ouTombe` = `{ id: [[lieu, rareté 1-3, plan?], …] }`. Il est calculé dans `build_apercu_polarcap.js`
    par le même parcours récursif des tables de lieu que `sources`.
  - La rareté vient du nom de la sous-table traversée : `…_UltraRare_…` = 3, `…_Rare_…` = 2, sinon 1.
    Un schéma compte pour son objet, marqué « Plan ».
  - Limite assumée : le jeu ne donne le butin que PAR TYPE de lieu (toutes les grottes…).
    La position exacte n'est connue que pour le donjon, le gouffre et les boss.
    Contrairement au Désert profond, il n'y a pas de position par coffre.
- **Teintures des maisons (test du 2026-12-01, pour la future cabine d'essayage)** :
  - `Customization/DyePacks/DyePacks_Factions/DA_DyePack_<Maison>_01` : 5 couleurs (`m_Dyes`).
  - `Customization/Clothing/Swatches/DA_Swatch_Cloth_<Maison>_<ArmorHeavy|ArmorLight|Stillsuit>_01` : nuancier → teinture,
    par classe d'armure (37 maisons).
  - Teinture par défaut d'un objet : `CDT_BaseItems.DefaultCustomization.DyePack`.
    Exemples : `DA_DyePack_PolarGuards` pour la version de base, `Kenola` / `Tsei` / `Maask`… pour les uniques.
  - ~~Ce qui manque : quelle couleur va sur quelle couche~~ **Trouvé le 2026-12-14** : `LayerCategories` des matériaux
    (voir « Toutes les tenues et teintures » dans la section Optimiseur / cabine d'essayage).
  - `T_UI_Crafting_Icon_Modifier_Default_D`, `T_UI_PlaceholderIcon_D`, badge WIP.
  - L'icône de petite citerne sur les brevets `MTX_`/`Event_`/`Console_`.
  - 36 fiches concernées : la page rend leur vignette depuis le modèle 3D.

**Guide rapide (2026-11-30)**, 1er onglet de la page (`rendreGuide()`, lien `#guide`), en infographie :
- les 6 étapes d'accès ;
- le sac à préparer ;
- l'alerte véhicules ;
- 3 objectifs : base alimentée, fabricateur polaire, tenue isolée ;
- la survie au froid.

Les étapes et objectifs reprennent les textes FR du parcours « Sang et glace » (`MnemonicRecall/.../DA_SQ_WaterWars`).
Seuls l'accès et la survie sont repris, jamais l'histoire (Port-Glace = « Breakers Yard », Carrefour = « Crossroads »).

Les coûts sont lus dans `DATA.atelier` et les sources dans `DATA.sources` : ils suivent les régénérations.
La liste du sac vient du guide method.gg (crédité), recoupé avec nos données.
Ajouts du datamine : pas de fer, d'aluminium, de titane, de stravidium ni de jasmium sur place.
Le jeu dit aussi qu'aucun véhicule ne roule sur la calotte sans son « bloc d'alimentation polaire ».

Les boutons « Zones interdites » et « Calque chaleur » ouvrent la carte, calque allumé.

**Plan de progression (2026-12-03, demande de l'utilisateur, une fois installé sur la zone)** : nouveau bloc du guide,
rédigé à partir de recherches web (guides method.gg, parus avant la sortie) recoupées avec le datamine.
- Quatre phases : 1. tenue et farm de la toundra ; 2. quête principale ; 3. froid de la calotte ; 4. glace, Xingow, haut de gamme.
  S'y ajoute un tableau de ce qui coûte des points d'intel.
- Quête principale : 7 missions aux noms FR du jeu (`DA_SQ_WaterWars`), décrites en gameplay seulement, sans aucune histoire.
- Coûts en intel vérifiés dans `Systems/TechKnowledge` (live), sur 131 recherches de la 1.6 :
  - 114 à 0 point, débloquées par la progression, les schémas ou les brevets ;
  - 40 points pour les blocs polaires de véhicule, le tailleray à glace de buggy, chaque pièce du distille isolé,
    la raffinerie de glace, le générateur isotopique, le château d'eau et la moto en chromium ;
  - 60 points pour le buggy en chromium.
- Ce qui vient des guides web reste marqué ⓜ : lieux de farm, bobines chauffantes à la Demeure de Bewt, valeurs de protection, Xingow.

**Guide revu contre le datamine (2026-11-30, à la demande de l'utilisateur)** : chaque affirmation porte sa source.
◆ veut dire lu dans le jeu, ⓜ veut dire d'après method.gg seul.

Vérifié et confirmé :
- la condition d'accès `m_TargetIntelPointsSpent` = 1200 (`DA_SQ_WaterWars`) ;
- le fabricateur polaire, dans l'arbre technologique avec `m_IntelPointsCost` = 0 (`DA_BLD_C4PolarFabricator_Placeable`) ;
- les étapes, le sous-fief unique, le pourcentage de zones interdites et le nombre d'abris et de feux (ces deux derniers lus dans `DATA`) ;
- le chromium, les thermocœurs, Xingow, la thermocapsule (avec l'accoutumance que décrit le jeu) et le bloc d'alimentation polaire.

Corrigé :
- **Tenues** : le guide ne chiffrait que la veste d'éclaireur (5 fibres), ce qui était trompeur.
  Il montre maintenant 3 tableaux pièce par pièce avec le total du set : éclaireur 74 lingots / 19 thermotissus / 19 fibres ;
  lourde 83 / 24 / 19 ; distille isolé 81 / 17 / 17, plus 102 blocs de silicone et 32 fourrures de Bjondax.
  Par pièce, la fibre va de 3 à 7.
- **Talent « Survie dans le froid »** : 5 rangs de +5, soit +25 (et non +5).
- **Fer et aluminium** : aucun gisement, mais leurs débris se trouvent en butin et se recyclent.
  Ce n'est pas le cas du titane, du stravidium ni du jasmium.
- **Retiré** car non vérifiable dans le jeu : « branche Plastanium », « pièce à côté du bar », « près de Mysa Tarril ».
  Le retour depuis Port-Glace et le sac restent, marqués ⓜ.

**Retours d'un joueur du serveur de test (2026-11-30)** :
- **« The Pit » n'est pas un donjon** : c'est une zone ouverte façon Ville sentinelle, en bien plus petit, un gouffre nommé.
  Il devient « Gouffre « La Crevasse » (The Pit) », catégorie `gouffre` sur la carte (légende « Gouffres »), avec un « Butin du gouffre ».
- **Le fuselage latéral isolé de l'ornithoptère de transport Mk 6** est une erreur de Funcom : la pièce n'existera pas.
  Il est écarté par l'ensemble `RETIRES` de `build_apercu_polarcap.js` (à compléter de la même façon si d'autres cas remontent).
- **Stats d'armure complétées** (même joueur, capture des bottes d'éclaireur en jeu à l'appui) : la page n'avait que l'armure et les réductions.
  Elle affiche maintenant ce que montre l'infobulle du jeu, dans le même ordre et avec les mêmes libellés.
  - **Coût de la ruée** (et autres effets d'équipement) : `CDT_Items_Wearables.GameplayEffectOnEquip`.
    Il mène à `GE_ApparelStamina_<Light|Heavy>_<pièce>`, un modificateur multiplicatif : ×0,97 sur `DashStaminaCost` = −3 %.
  - **Protection contre le froid** : `DLC/B1C4/Systems/Coldness/DT_ClothingColdnessItemTable` (`ColdProtectionValue`).
    Cette table manquait à l'export : elle est ajoutée à `apercu.config.json` (cible `froid`), avec les blueprints d'armes (cible `armes_bp`).
  - **Protection contre la chaleur** : la valeur affichée n'est dans aucune table du client.
    La capture d'humidité × 6 l'approche, sans en être la règle. Elle est donc reprise de gaming.tools 1.6 (`stuff_data.json`).
  - Recoupement avec gaming.tools : 114 valeurs identiques (armure, froid, ruée).
    Seul écart : le bouclier « Égide vacillante » (−10 % de ruée, lu dans son effet d'équipement), que gaming.tools n'affiche pas.

**Carte HD en relief** (fond de la carte, `polarcap/img/carte.jpg`) : le jeu n'a pas d'image de
sa carte (la carte plein écran est une scène 3D), mais il a le terrain. `DuneExtract --terrain
Dune/Maps/Arrakis/PolarCap_1/heightmap/ --models <D>/terrain` sort l'élévation des 100 tuiles
(PNG, hauteur 16 bits = R×256+G) et la disposition de leurs composants ; `node tools/build_carte_relief.js
--terrain <D>/terrain --masque <D>/img/T_Polarcap_RGBMask_D.png --out carte.png` les recolle (5 081 px,
~80 cm/px), ombre le relief (lumière nord-ouest) et le colore par le masque de biomes. Chemin en
`Dune/…` et non `/Game/…` sous Git Bash, qui convertit sinon le chemin en chemin Windows. Même
méthode applicable aux autres cartes (Hagga, Désert profond) si besoin.
**Vue 3D du relief** (bouton « Vue 3D » de l'onglet Carte) : `--hauteurs polarcap/img/relief.png --grille 513`
ajouté à la commande ci-dessus écrit une grille d'altitude légère (513², 430 Ko, R×256+G sur 16 bits — un PNG 16 bits
serait ramené à 8 bits par le canvas) et `relief.png.json` (altitudes min/max, côté). La page en fait un terrain Three.js
texturé par `carte.jpg`, lieux plantés dessus (survol = nom), curseur d'exagération ×1 à ×5. Piège : `img.decode()`
restait parfois en attente pour toujours au premier affichage (Chrome) → chargement par `onload`.
**La carte s'ouvre en 3D** (2026-11-28, demande de l'utilisateur ; la 2D reste à un clic) : caméra de départ
`CAM_DEPART` (module du terrain), vue depuis le **nord du repère** (z négatif) pour avoir la calotte au fond et le
désert devant, légèrement rasante (~24°), terrain cadré sur toute la largeur. Calée par comparaison avec une capture
de l'utilisateur (positions des pastilles des lieux) ; la garder si on régénère le relief.
**Zones interdites à la construction** (2026-11-28, bouton activable de l'onglet Carte, 2D et 3D) : le générateur lit
les 201 `DuneBlockBuildablesVolume` des sous-niveaux de `PolarCap_1` → `data.carte.zones_interdites` (emprise au sol de
chaque volume, enveloppe convexe en coordonnées 0-1, +13 Ko) et `part_interdite` (≈ 61 %, grille 400²). Emprise = sommets
du `BodySetup` du volume (cube ±100 en général) × `RelativeScale3D`, tournés du lacet, posés à `RelativeLocation`. Piège :
les composants s'appellent tous `BrushComponent0` → prendre celui dont l'`Outer` finit par `.<nom du volume>'`. Dessin en
**un seul tracé** (SVG `<path>` en 2D, `CanvasTexture` 2048² sur une copie du maillage du terrain en 3D) : sinon les
chevauchements foncent. Aucune donnée de hauteur n'est filtrée (l'altitude de `relief.png` n'est pas calée sur le Z du
monde) : quelques zones de grotte sont souterraines, la note le dit. Côté console : `DT_DuneTotemData` identique au live
(rayon 26,9 m, 6 niveaux de hauteur), 1 console par joueur sur Polar Cap ; le nombre d'extensions horizontales est réglé
par les serveurs, absent du client.
**Comparaison avec gaming.tools et ajouts (2026-11-29)** — leur carte « Polar Sink » (1.6) a les mêmes données que nous
(coûts, recettes) ; ce qu'elle montrait en plus et qu'on a repris **depuis nos propres données** :
- **Nom officiel** : « Polar Sink », en français **« Fosse Polaire »** (`UI/Travel_MapName_PolarCap`) ; « Calotte polaire »
  n'est que la région la plus froide (Ice Cap). Titre, menu (`pages.js`), bouton de `map.html` et textes passés au vrai
  nom ; fichiers et clés restent `polarcap`. Zones sans « (est)/(ouest) » : la Concession de Shakkad est à GAUCHE de notre
  carte (densités de chromium et de plastique), l'orientation boussole reste à confirmer.
- **Marchand Xingow à Port-Glace** (`data.marchands`, lieu `cat: 'comptoir'`) : `Systems/Trading/DT_VendorTable` ligne
  `B1C4_PolarCap_Ice_Vendor` — 10 matériaux polaires (masse de chromium 50, stock 200 ; thermocœur 50 ; … bobine
  chauffante 200, stock 50), 23 schémas uniques (générateurs « démarrage à froid », distilles isolés d'Hannivar et
  de Clairby), 8 brevets (coffres 8 000, raffinerie rapide 35 000, refroidisseur industriel 50 000). **Payé en glace
  traitée** : monnaie « Ice » de `Systems/Currency/DT_Currencies` = objet `ProcessedIce` (gaming.tools n'affiche pas la
  monnaie). Pour une monnaie-objet, `PercentToApplyOnBaseItemPrice` est la quantité ; pour les Solaris c'est un multiple
  du prix de base (table `B1C4_PolarCap_Vendor_Default`, non affichée). Lien PNJ → table tenu dans `MARCHANDS` du
  générateur : le PNJ `vp7ek` (« Chingo », posé par `BP_AiSpawnLocation` dans `PolarCap_1_Tundra_TradePost_Gameplay`)
  s'appelle Xingow dans ses dialogues (`DIALOGUE/CHAT_NAME_PWNEV`) ; sa table passe par son dialogue, pas par sa config.
  Port-Glace = `DuneStaticMarkerActor` à configuration `StaticMarker_TadingPost` (sic), sans GUID, donc absent de
  `DT_StaticLocationData` : ajouté à part, marchands à moins de 60 m rattachés. Dans la page : ligne « 🛒 Vendu par »
  des origines, fenêtre du marchand (`#marchand=Xingow`), « Sert de monnaie » sur la glace traitée.
- **Calque 🔥 Chaleur** (`data.carte.chaleur`) : 194 `HeatSourceVolume` (abris : intérieurs du manoir de Bewt, bases
  des convoyeurs, grottes ; emprise comme les zones interdites) + 107 feux `BP_FireZone_*` (position du composant racine).
- **Cartes de densité** (`data.carte.densites`, `img/densite/*.png` 512², 76 Ko en tout) : le client n'a pas la position
  des gisements (tirée par le serveur au démarrage du monde ; gaming.tools a 26 805 points réels mais son API n'est pas
  publique et ses conditions interdisent la copie en masse), mais il a `Tools/HeatmapTool/Baking/PolarCap_1_*`
  (`HeatMapData` 1024², cadrage = celui de la carte, vérifié). **Format** : `m_PaletteColors` + indices de
  `m_PaletteBitDepth` bits rangés par **mots de 32 bits** (32 / profondeur indices par mot, poids faible d'abord — pas un
  flux continu). Titane, stravidium, jasmium, carbone : cartes vides ; fer et aluminium : tout à zéro. Calque **❄ Froid**
  (`Coldness`) et liste « ⛏ Ressource » (cuivre, granit, basalte, érythrite, ferraille, carburant, plastique, chromium,
  fibre végétale, rosée, trésors enfouis). En 3D, tous les calques sont peints sur une seule toile (`poserCalques`).
  Dans « Quoi farmer », « 🗺 voir où » ouvre la carte sur la densité ; la **fibre végétale** (buissons, sans marqueur de
  carte) apparaît enfin comme récoltable (`sources[id].d`).
- Piste écartée : le serveur de test Steam (appli 3104830) est une build de mai 2026 **sans la carte** (voir mémoire).
- Ajouts à `tools/extract/apercu.config.json` : `heatmaps`, `trading`, `currency`, `npc_configs`, `npc_configs_cdt`.
**Quoi farmer** (2026-11-29, demande de la guilde : « savoir ce qu'il faut farmer, où le loot et quelle machine utiliser ») :
champ de recherche en tête de l'onglet Filière (objet, machine ou matériau, sans accents, flèches + Entrée), bouton
« ⛏ Quoi farmer » sur chaque fiche, clic sur une ressource ou une machine du schéma, lien `polarcap.html#farm=<id>`.
La fenêtre donne, pour N exemplaires et la taille de raffinerie choisie : ① les ressources brutes à réunir (même calcul
que la liste de préparation, `calculer()`) avec **leur origine sur la calotte**, ② les machines à faire tourner dans
l'ordre, puis « Sert à fabriquer » et, pour un débris, « Au recycleur, il donne ». Chaque lieu de butin est cliquable :
mini-carte de ses points + tout ce qu'on y trouve (`ouvrirTypeLieu`, aussi utilisé par les cases « lieu » du schéma).
La liste de préparation affiche la même origine sous chaque ressource brute. Données : `data.sources` (≈ 8 Ko), par objet :
- `g` gisements de Polar Cap par zone : `DT_CachedResourceDensities_PolarCap_1` (nombre de points de récolte par
  région : Calotte polaire, Toundra polaire = ouest, Concession de Shakkad = est ; noms FR lus dans `DA_SQ_PolarCap`).
  Marqueur → objet en dur, **vérifié dans `Harvesting/Node_*` (`m_ResourceIdentifier`)** : piège, le marqueur
  « Débris de chromium » (`IrradiatedParts`) donne de la **masse** de chromium (`BP_CoreFragment_*`), pas des débris ;
  `FuelCellPart` (sans nom) = cellule de carburant. Pas de fer, d'aluminium, de titane, de stravidium ni de jasmium sur la
  calotte : `a` donne alors Hagga / Désert profond (mêmes tables de densité). Les champs d'épice n'y sont pas : le sable
  épicé sort « non localisé », sans affirmer qu'il n'y en a pas.
- `b` butin par type de lieu : tables `Loot_Experience/B1C4/<dossier>/*Main*`, `Loot_Misc/B1C4` (ennemis, boss élites),
  `Loot_DifficultyScaled/B1C4_Dungeon_*`, **résolues récursivement** (`LootTable` et `LootWeightedTable` des lignes).
  Le donjon The Pit s'affiche « L'ancienne carrière » (`DT_MapsInfo`, `PitDungeon`) : ses tables sont sous `ThePit` ET
  `TheOldQuarry`, réunies. Trésors enfouis : tables partagées avec le live, on n'y garde que les objets de la calotte.
- `r` recyclage : `DA_CraftingItemRecycleCostData` (étiquette `Items.Recyclables.N` → table) ; les débris porteurs de
  l'étiquette sont ajoutés à `data.atelier` (nom + image) pour avoir leur propre fenêtre.
**Coût des posables** (même date) : machines, rangements et décorations n'ont pas de recette d'objet ; le générateur leur
donne leur coût de pose (`CDT_PlaceableData` groupe × palier → `CDT_BuildableGroupData.m_PlacementCosts`, comme
`tools/build_costs_from_datamine.js` pour le planner) dans `data.atelier`, station « Outil de construction », et pose `fab`
sur leur fiche : 45 posables chiffrés (générateur isotopique, raffinerie de glace, refroidisseur industriel…), qu'on peut
donc aussi ajouter à la liste de préparation.
**Onglet « Filière du froid »** (`data.filiere`, calculé par le générateur) : graphe des 17 ressources propres à
Polar Cap, de leurs **lieux** (tables de butin ramenées aux types de lieux de la carte ; glace brute = gisements du
monde `BP_GlacialIce_*_Spawner`) à leurs **transformations** (recettes de raffinerie, recyclage
`Recycling_Weighted_<débris>`, combustible des machines trouvé dans leur blueprint) et à leurs **usages** (recettes
qui les consomment, regroupées par rubrique ; armes uniques des donjons remises avec les armes ; objets « XX_CUT »
écartés). Colonnes par profondeur, ordre par barycentre ; survol = chaîne amont/aval, clic = fiche, carte filtrée
sur ce type de lieu, ou liste des objets. Piège : le retracé des liens (au chargement, au redimensionnement) efface
les classes → la surbrillance est réappliquée après chaque tracé. Les **stations** (toutes : le lingot de chromium sort de 4
raffineries) et les ingrédients d'appoint (cellule de carburant) sont écrits **dans la case d'arrivée** : posés sur
les liens, ils passaient sous les cases voisines (retour de l'utilisateur). Le **circuit survolé reste allumé** en quittant la case (bandeau
« Circuit affiché : … ✕ Effacer », ou clic dans le vide), et les clics ouvrent des **fenêtres** par-dessus la filière
(lieu : mini-carte + liste ; usage : liste d'objets) au lieu de changer d'onglet. Fenêtre à pile (`montrerFenetre`) :
une fiche ouverte depuis une fenêtre affiche « ← Retour » vers la précédente — vaut pour toute la page.

**Lieux enrichis** : chaque point porte l'**icône de carte du jeu** (acteur → `m_ConfigurationAsset` →
`m_MarkerTypeDisplayed` → `CDT_FullscreenMapMarkers.m_IconTexture`, glyphe blanc posé sur la pastille de couleur, en 2D
comme en 3D), une **case de grille du site** (A-J × 1-10, cases de ~400 m, propre au site et non au jeu) et, au clic,
une **fiche de lieu** : type, case, altitude, illustration quand le jeu en a une (The Facility ; vignettes 140 px,
liste `polarcap/illustrations.txt`) et **butin du donjon** repris de la rubrique Donjons & butin (The Facility, The Pit).
Pas d'image pour les autres lieux : le jeu n'en a pas. Ennemis et contrats par lieu non faits (rattachement peu fiable).

Ajouts d'outillage faits pour elle : `DuneExtract` accepte des **jokers** dans les chemins de
cibles (`*` = un segment) et une extension par cible (`"ext": ".umap"`, pour lire les niveaux),
`--textures @fichier`, `--mesh-liste <fichier>` ; `build_colored_models.js` accepte
`--source/--sortie/--liste/--paks/--travail` (sans eux, rien ne change pour le planner).

**Ce qui a coûté du temps (à savoir pour la prochaine fois)** :
- **Pièces sans vignette** : l'icône d'une pièce de construction est `m_BuildableIcon` (pas `m_Icon`).
  Funcom met parfois un badge « WIP » (`T_UI_WIPBadge_D`) à la place : écarté, la page rend alors
  une vignette depuis le modèle 3D (`window.vignette3D`). Nouvelles icônes : `DuneExtract --textures
  @<liste>` puis conversion WebP 256 px.
- **Mauvais modèle 3D** : `CDT_PlaceableData.m_StaticMesh` n'est pas toujours l'objet posé (le buste de
  Lingar Bewt et les artefacts PS5/Xbox y pointent sur le bloc de glace « récompense »). Le blueprint
  `m_Placeable` porte le vrai mesh : le script le préfère (hors collision, vitres, pentashield).
- **Modèles blancs** : les nouveaux posables et pièces tiennent leur peinture par défaut de
  « Layer Override - ColorTint » (alpha 1 = actif), comme les véhicules. D'où `--surcharges` ; sans,
  raffinerie rapide et refroidisseur sortaient blancs. Vérifié contre les icônes (Temple Blanc blanc,
  Autel votif noir noir, fontaine de Kaitain laiton). Restent en couleur unie les matériaux sans couches
  (buste en « verre givré », tapis, reliefs muraux). Visionneuse : `environmentIntensity = 0.5`, comme le
  Constructeur, sinon les peintures claires saturent.
- **Objets « dormants »** : les pièces de véhicule chromium (palier 7) sont DÉJÀ dans les
  fichiers du live, recettes comprises, mais sans nœud d'arbre technologique pour les débloquer.
  Comparer les seules tables d'objets les fait passer pour anciennes ; un objet dont le nœud de
  déblocage est nouveau est donc compté comme nouveau.
- **Positions des lieux** : `DT_StaticLocationData_PolarCap` ne donne qu'un acteur
  (`…/SubLevels/<niveau>:PersistentLevel.DuneStaticMarkerActor_N`) ; la position est le
  `RelativeLocation` de son `RootComponent`, dans le `.umap` du sous-niveau, et le nom FR est son
  `m_DisplayName`. 3 lignes sur 70 pointent un acteur qui n'existe plus (doublons) : écartées.
- **Fond de carte** : la carte du jeu est dessinée en 3D, sans image toute faite ;
  `Cartography/PolarCap/Textures/T_Polarcap_RGBMask_D` (masque de biomes) sert de fond. Calage
  monde → image : `u = (X + 203200) / 406400`, `v = (Y + 203200) / 406400`, vérifié par les
  lieux (carrières dans la glace, The Facility sur le complexe visible). Le nord du jeu reste à
  confirmer en jeu.
- **Posables** : nom, icône et description sont dans `CDT_PlaceableData` (`m_DisplayName`,
  `m_BuildableIcon`) ; l'objet qui les débloque est un **brevet** `<racine>_Patent`.
- Les **réservoirs d'eau** de véhicule sont dans la table d'**armes** du jeu (`DT_ItemTableWeapons`).
- Stats d'arme : ligne `<arme>_Frame` de `Weapons/CDT_WeaponsAndMods` (cadence = 60 / `m_FireRate`).
- Textes encore provisoires chez Funcom (`PH_… NAME`, `…_SHORTDESC`) : signalés « Provisoire »,
  jamais maquillés.
- La peinture personnalisable des modèles reste dans sa couleur de base (blanche), sans la
  teinture de faction : c'est la limite connue de `build_colored_models.js` hors véhicules.
- **À déployer** : `polarcap.html`, `polarcap/` entier (`data.json`, `img/` 4,8 Mo,
  `models/` 43 Mo dont `couches/` depuis le « tout en 3D » du 30/11), `pages.js`, `menu.html`, `account.html`, `page-guard.js`.
  `polarcap/textures.txt` et `meshes.txt` sont des listes de travail, inutiles en ligne.

### Pièges de ce pipeline

- **Paks chunkés (automne 2026)** : le jeu est passé de paks nommés par domaine
  (`Systems.pak`, `Maps_Biomes_Graben.pak`) à des chunks numérotés
  (`pakchunk170-Windows.ucas`, IoStore). Le numéro ne dit rien du contenu — savoir quel
  chunk porte `Systems/` demanderait de lire le `.utoc`. L'outil retombe donc sur la date du
  conteneur le plus récent et déclare **tout** l'export antérieur au patch à ré-exporter :
  on perd le « ce patch ne touche que l'art », on ne perd pas l'alerte. Le `buildid` Steam,
  lui, reste un signal exact. ⚠ Les `.pak` résiduels peuvent faire 379 octets et ne plus être
  réécrits : dater un patch dessus donnerait une fausse fraîcheur, d'où la prise en compte
  des `.ucas`/`.utoc`.
- **La mtime d'un dossier ne bouge pas** quand on ré-exporte par-dessus des fichiers existants
  (elle ne change qu'à l'ajout/suppression d'une entrée) : l'outil descend de deux niveaux, avec
  un budget d'entrées — `Maps/Biomes` en contient des dizaines de milliers.
- **`build_recipes_from_datamine.js` dégrade sans échouer.** Si `stuff_names.json` est absent
  (il est **gitignoré**) et que gaming.tools répond 403, il réécrit les 1 271 recettes avec des
  noms dérivés des templates, en n'affichant qu'un `⚠` noyé dans sa sortie. L'orchestrateur
  **écarte l'étape** dans ce cas ; le remède est de récupérer le fichier depuis la prod
  (`curl -O https://havresgris.ddns.net/stuff_names.json`) ou de lancer `--with-snapshot`.
- **Un patch qui ne touche à rien laisse l'outil en alerte** (constaté le 2026-10-22, hotfix
  1.5.15.2) : l'extracteur relit les 1 906 tables, n'en réécrit **aucune** (contenu identique), donc
  leurs dates ne bougent pas et `--check` continue de les déclarer plus anciennes que les paks. Le
  « 0 écrit(s) · 1906 inchangé(s) » de l'export EST la réponse : rien à refaire. Pour régénérer
  quand même une étape (ici les recettes, jamais passées par l'outil), `--only=<id> --force`.
- **Régénérer sur un export périmé ne sert à rien** : l'outil saute ces étapes plutôt que de
  refabriquer l'ancien contenu avec une date neuve.
- **Le diff ignore `generated_at`** : sans ça, chaque exécution afficherait un changement pour un
  fichier rigoureusement identique (c'est le seul écart d'un `planner_pieces.json` régénéré).
- **Cascade** : régénérer `stuff_loot.json` entraîne `plans_index.json`, `base_pieces_v3.json`
  entraîne `planner_pieces.json`. Sans ça, les fichiers restent incohérents entre eux jusqu'au
  passage suivant.

### Données dataminées SANS pipeline automatisé

`--check` les rappelle à chaque passage — c'est le seul moyen de ne pas les oublier après un patch.

- **`planner_utilities.json`** : extrait à la main de `DT_PlaceableData_Functional` + bbox des `.glb`.
- Plus aucun : `landsraad_data.json` (2026-10-22) et `metiers.json` (2026-10-23) sont dataminés.
- **`base_pieces_v2.json`** : plus lu par aucune page — ne pas perdre de temps à le régénérer.

---

## Authentification et Rôles

### Connexion via Discord (OAuth2) — méthode principale

L'accès au portail se fait en **« Se connecter avec Discord »** : pas de mot de passe à gérer, et l'accès est **réservé aux membres de la guilde** (sortie de la guilde = accès perdu). On réutilise l'application Discord du bot *Sorties* (`epice/`).

- **Flux** (`discord_login.php` → `discord_callback.php`, lib partagée `discord_oauth.php`) : redirection vers Discord (scope `identify`, `state` anti-CSRF, `prompt=none` pour ne montrer l'écran d'autorisation qu'**une fois** par membre) → retour → vérification de l'appartenance à la guilde **via le bot** (`GET /guilds/{id}/members/{uid}`) → session PHP + `localStorage`.
- **Filtrage par rôle Discord** (`access_role_ids`) : seuls les porteurs des rôles autorisés (ex. *Dune*, *Dune Pause*) entrent ; les invités / membres d'un autre jeu sont refusés.
- **Admin dérivé d'un rôle Discord** (`admin_role_ids`, ex. *Admins* / *Modos*) : recalculé à chaque connexion. `Abarrach` reste admin en dur. Un rôle admin donne aussi l'accès. **Override manuel persistant** : un joueur promu admin depuis Mon Compte (« Gestion des utilisateurs ») reste admin même sans le rôle Discord requis — ce rôle stocké dans `users_SECURE_9x.json` est désormais consulté par `dco_compute_role()` en plus du rôle Discord (avant ce fix, la revérification périodique l'écrasait silencieusement).
- **Enforcement continu** (`session_check.php`, appelé par `auth-guard.js`) : à chaque navigation, si la dernière vérif date de plus de `recheck_seconds` (~15 min), le serveur revérifie l'appartenance + le rôle. **Quitter la guilde ou perdre le rôle = session détruite immédiatement**, même session ouverte. C'est aussi une vraie protection **serveur** (le `localStorage` seul était falsifiable).
- **Mapping pseudo** (`import_discord_map.php`, outil admin) : un CSV `id_discord ; pseudo_site` pré-lie chaque ID Discord à un compte existant (champ `discord_id` dans `users_SECURE_9x.json`) → chacun se connecte avec Discord **sans perdre ses données** (bases, avatar, demandes…). Un membre absent du CSV se voit créer un compte neuf à sa 1re connexion.
- **Config** : `discord_oauth_config.php` (**gitignoré** : `client_secret` + `bot_token`) ; gabarit = `discord_oauth_config.example.php`. Nécessite **HTTPS** + la Redirect URI déclarée dans le portail Discord.

### Accès par mot de passe (page cachée, repli)

- `sietch-tabr.html` (non liée depuis l'accueil, nom volontairement discret) reste fonctionnelle via `auth.php` : comptes à mot de passe dans `users_SECURE_9x.json` (sessions sans `discord_id`, non revérifiées par Discord). Sert notamment à l'amorçage admin (`Abarrach`) avant l'import du mapping.
- **Pas d'auto-inscription** : la création de compte mot de passe (`register.html`, action `save.php` `addUser`) a été retirée. Un compte mot de passe se crée désormais **manuellement**, en ajoutant l'entrée dans `users_SECURE_9x.json`.

### Communs

- Deux niveaux d'accès : **Joueur** et **Administrateur**.
- **Comptes protégés** (ni rétrogradables ni supprimables par un autre admin, vérifié côté serveur dans `save.php`) : `Abarrach` (responsable technique du site, protégé par pseudo) et le **chef de guilde** (protégé par `discord_id`, pas par pseudo — immunise contre une faute de frappe ou un renommage).
- **Toutes les pages** sont protégées par `auth-guard.js` (garde client instantané + validation serveur via `session_check.php`).
- **Auth serveur (épice)** : les endpoints de *Retours de Soirée* vérifient la session PHP **côté serveur** (`epice/auth_epice.php`). Rôle **organisateur** = admin OU pseudo dans `epice/data/organizers.json`.
- La déconnexion efface la session `localStorage` et redirige vers la page de connexion (ne révoque pas l'autorisation Discord).

---

## Activité Discord — la carte du Désert profond DANS Discord (essai, 2026-12-16)

Une **Activité** Discord est une page web que Discord ouvre dans un salon (panneau ou plein écran,
ordinateur comme téléphone), le membre étant reconnu par son compte. Premier essai : la carte de la
semaine, telle qu'envoyée par le bouton « Envoyer la carte sur Discord ».

**Ce que fait la page** (`activite/index.html`) :
- carte de la semaine zoomable (molette, glisser, pincer au doigt) ;
- onglet **Ressources** : épice, titane, stravidium, labos, grottes, par case ; un titre surligne toutes ses cases ;
- onglet **Schémas** : recherche d'un schéma unique, sites et chances PvE/PvP (mêmes règles que `/carte plan`) ;
- onglet **Case** : toucher une case de la carte affiche tout ce qu'elle contient ;
- les avatars des membres présents dans l'Activité, mis à jour en direct.

**Données** : uniquement le dernier relevé publié (`dd_cartes/releve.json` + son image), relu par
`activite/releve.php`. Rien n'est écrit, rien ne passe par gaming.tools (Cloudflare bloquerait le
proxy de Discord comme il bloque le serveur). Tant que la carte de la semaine n'est pas envoyée,
l'Activité montre la précédente avec un bandeau d'avertissement.

**Fichiers** (dossier `activite/`, autonome) :
- `index.html` : la coquille (barre, sept vues : « Accueil », « Carte DD », « Nouvelle activité », « Commandes », « Objets », « Décrets », « Sortie ») ;
- `accueil.js` + `accueil.css` : l'accueil (raccourcis, sorties à venir — voir « `/havres` » plus bas) ;
- `carte.js` : la vue carte ; `sortie.js` + `sortie.css` : la vue de création ; `fiche.js` + `fiche.css` : une sortie ; `discord.js` : connexion au SDK ;
- `sortie_api.php` : catalogue, bannières relayées, contexte du lancement, sorties à venir, création (voir plus bas) ;
- `commandes.js` + `commandes.css` + `commandes_api.php` : les commandes de craft (voir « Commandes de craft dans l'Activité » plus bas) ;
- `objets.js` + `objets.css` + `objets_api.php` : les fiches objets ; `decrets.js` + `decrets.css` + `decrets_api.php` : le sondage des décrets (voir « Fiches objets et Décrets dans l'Activité » plus bas) ;
- `releve.php` : le relevé en JSON, `?img=1` pour l'image ;
- `token.php` : échange du code Discord contre un jeton (lit `discord_oauth_config.php`, le client_secret reste serveur) ;
- `discord-sdk.js` : le SDK officiel `@discord/embedded-app-sdk` 2.5.0 (MIT), empaqueté en un seul fichier ESM ;
- `fonts/` : Syncopate et Inter, copies de `fonts/`.
- `img/accueil-carte.webp`, `accueil-commandes.webp`, `accueil-objets.webp`, `accueil-decrets.webp`, `accueil-farm.webp` : images des tuiles de l'accueil, **facultatives** (absente = dégradé de couleur seul ; 800 × 450 px, webp, moins de 150 Ko conseillés ; un voile sombre est posé dessus pour le texte). La tuile « Nouvelle activité » garde la bannière du bot (`epice/img/sortie.jpg`).

**Pourquoi tout est dans `activite/`** : Discord sert la page par son proxy
(`https://<app_id>.discordsays.com/`) avec ce dossier pour racine ; la page ne voit rien au-dessus
et la politique de sécurité de Discord interdit tout autre site (sauf les avatars de cdn.discordapp.com).
D'où les polices copiées et le SDK local au lieu d'un CDN.

**Hors Discord**, la même adresse (`/v2/activite/`) s'ouvre dans un navigateur en « Aperçu hors
Discord », sans identification : c'est la façon de la vérifier.

**Mise en route (portail développeur, application du bot, une seule fois)** :
1. *Activities → Settings* : cocher **Enable Activities**. Discord crée tout seul la commande d'entrée « Lancer ».
2. *Activities → URL Mappings* : **Root Mapping** `/` → `havresgris.ddns.net/v2/activite` (sans `https://`).
   Pour la racine plus tard : `havresgris.ddns.net/activite`.
3. *OAuth2* : une Redirect doit exister (celle de la connexion au site suffit).
   Activité sur une **autre application** que le bot (ex. appli de test « DuneMap Dev ») : renseigner
   `activite_client_id` et `activite_client_secret` dans `discord_oauth_config.php` (serveur), et
   l'**installer sur le serveur Discord** de test.
   ⚠ L'application doit avoir **au moins une** Redirect OAuth2 (`https://127.0.0.1` suffit, elle ne sert
   jamais). Sans aucune, Discord refuse l'autorisation : « OAuth2 Error: invalid_request: Missing
   "redirect_uri" in request » (vécu le 2026-12-16 sur DuneMap Dev, qui n'en avait aucune).
   L'ordre compte : le Root Mapping d'abord, sinon « Activer les Activités » reste grisé (« Condition manquante »).
   Cocher aussi iOS et Android dans *Plateformes prises en charge* pour le téléphone.
4. On la lance depuis un salon vocal ou textuel (icône Activités, la fusée), par la commande « Lancer »,
   ou par le bot (/havres, /sortie creer, /commande creer, /decret). **Tous les membres** peuvent l'ouvrir,
   même hors de l'équipe développeur (vérifié le 2026-12-21 sur DuneMap Dev).

**Passage en prod (racine), dans cet ordre** — l'interrupteur en dernier, sinon `/sortie creer`,
`/commande creer` et `/decret` répondraient « ouvrir l'Activité » sur une application qui n'en a pas :
1. Déposer `activite/` (tout le dossier) et, à la racine, `discord_aide.php`, `discord_commande.php`,
   `discord_decret.php`, `discord_havres.php`, `discord_helper.php`, `discord_interactions.php`,
   `discord_objet.php`, `discord_register_havres.php`, plus `epice/discord_sortie.php`. Droits 664
   dune:www-data ; `epice/data/` doit rester inscriptible (lancements, dossier `icones/` créé par PHP).
   `tools/` ne se déploie pas (`tools/sortie_demo.php` = /v2 seulement).
2. Portail de l'application **du bot de prod** : Root Mapping `/` → `havresgris.ddns.net/activite`, puis
   Enable Activities, iOS et Android cochés. La Redirect OAuth2 de la connexion au site suffit.
3. `discord_oauth_config.php` de la racine : **pas** de `activite_client_id` / `activite_client_secret`
   (ils ne servent qu'à l'appli de test de /v2 ; vides = l'application du bot).
4. Ouvrir une fois `https://havresgris.ddns.net/discord_register_havres.php` (POST de `/havres`,
   les autres commandes ne bougent pas).
5. Essayer : icône Activités dans un salon → l'accueil s'ouvre. Puis seulement, mettre
   `'activite_sorties' => true` dans `epice/discord_sortie_config.php` de la racine.
   Salons de publication (mêmes clés que le bot, à vérifier) : `sortie_channel_id`, `decret_channel_id`,
   `commandes_channel_id`, et `objet_channel_id` pour les fiches objets.
6. Retour arrière : `'activite_sorties' => false` rend aux commandes leur comportement d'avant
   (menus et formulaires du bot), sans rien redéployer.

### Vue « Nouvelle activité » : créer une sortie depuis Discord (2026-12-16)

`/sortie creer` ouvre l'interface (si `'activite_sorties' => true` dans
`epice/discord_sortie_config.php`) au lieu du sélecteur à menus et du formulaire à 5 champs :
- **tout le catalogue d'un coup d'œil**, en tuiles illustrées et **cliquables** (impossible dans un
  message Discord, d'où l'abandon du sélecteur en tuiles), filtre par famille et recherche ;
- **jour** : pastilles des deux semaines à venir + calendrier jusqu'à 60 jours ;
  **heure** : créneaux du soir en un clic ou n'importe quelle heure au quart près (le bot était limité aux heures pleines) ;
- **durée** (les mêmes options, rally compris), **zone** (de retour : le formulaire du bot n'avait plus la place),
  **consignes** avec compteur ;
- **aperçu de l'encart** tel qu'il sera posté.

La création passe par `activite/sortie_api.php`, qui inclut `epice/discord_sortie.php` comme
**bibliothèque** (constante `DUNE_SORTIE_LIB` : le fichier s'arrête avant de lire la requête et de
router). Même catalogue, mêmes fichiers (`debriefs.json` pour l'épice, qui devient la sortie vedette,
`discord_sorties.json` pour le reste), **même encart posté par le bot** : une sortie créée ici est
indiscernable d'une sortie créée par menus, inscriptions comprises. Si le bot n'arrive pas à poster
l'encart, la sortie est retirée (et la vedette précédente rétablie) : rien n'existe sans encart.

**Lancement** : Discord ne transmet aucun paramètre à une Activité. `/sortie creer` note donc
« qui, depuis quel salon, pour quoi » dans `epice/data/activite_lancements.json` (purgé après 1 h)
avant de répondre LAUNCH_ACTIVITY (type 12) ; l'Activité le relit (`action=contexte`) pour ouvrir
la bonne vue et poster dans le bon salon. Ordre du salon : `sortie_channel_id`, puis celui de la
commande, puis celui où tourne l'Activité (vérifié auprès de Discord).

**Sécurité** : le jeton Discord de l'Activité est vérifié par le serveur (`users/@me`), puis
l'appartenance à la guilde par le bot (`guild_id` de la config) ; résultat gardé 10 min dans
`epice/data/activite_jetons.json` (empreinte du jeton, jamais le jeton). Doublon (même auteur,
titre et créneau en 2 min) refusé comme côté bot. Créneau passé refusé.

**Ce qui n'a pas changé** : `/sortie panneau` et ses boutons (sélecteur à menus), l'encart et ses
boutons d'inscription, la modification et la suppression. Remettre `activite_sorties` à `false`
rend `/sortie creer` à l'ancien sélecteur.

Test : `php tools/test_sortie_activite.php` (mode bibliothèque, bannières, encart).

**Fond d'écran** : `activite/fond.webp` (paysage, ~2560×1440) et `activite/fond_mobile.webp` (portrait,
~1080×1920, pris quand l'écran est plus haut que large), sous un voile léger (les images sont déjà
sombres). Absents = fond uni. WebP en qualité 88 au moins (règle des images du site).

**Après publication**, l'interface se ferme seule au bout de 4 s (« Rester ouvert » ou « Créer une
autre activité » l'en empêchent).

Catalogue : catégories **repliées**, avec le nombre d'activités entre parenthèses ; une recherche
ouvre celles qui correspondent, celle de l'activité choisie reste ouverte. Fermées, elles ont toutes la
largeur de la plus longue ; ouverte, une catégorie prend toute la largeur pour ses tuiles.

⚠ **Cache de Discord** : Discord garde les fichiers de l'Activité en mémoire, un déploiement ne se
voit pas sans changer leur adresse. `index.html` les appelle avec `?v=N` (scripts, `sortie.css`,
fonds) : **augmenter N** à chaque déploiement qui les touche, le même N partout (`sortie.js` importe
aussi `discord.js?v=N` ; deux adresses différentes = deux exemplaires du module).

### Vue « Sortie » : ouvrir une sortie existante, composer l'épice dans Discord (2026-12-16)

Bouton **🧭 Ouvrir** sur chaque encart (si `activite_sorties` est vrai) : lance l'Activité sur
cette sortie (`ouvrir:<id>`, routé par le filet `:sortie_\d+` de discord_interactions.php, sans
liste blanche ; le lancement note `sortie_id` dans `activite_lancements.json`). L'idée : ramener
sur Discord ce qui se faisait sur le site, **sans toucher au site** (mêmes données, même format).

- **Inscrits** avec leurs avatars (récupérés par le bot, gardés 6 h dans
  `epice/data/activite_avatars.json`), par poste, puis peut-être / absents.
- **Ma réponse** : poste, créneaux d'un rally (au moins un exigé, comme le formulaire du bot),
  candidature Chef de section (épice), peut-être, absent, désinscription. L'encart du salon est
  réécrit par le bot à chaque réponse (`discord_edit_message_api` / `sortie_maj_encart`).
- **Composition de l'épice** (organisateur de la sortie + admins du site ; les autres la lisent) :
  glisser-déposer à la souris, ou toucher un nom puis une case (au doigt, le geste sert au défilement).
  Commandement, Récolte, Défense rapprochée (🛡 Assaut, ⚔ CaC), Patrouille, Repérage, Base avancée,
  **groupes en jeu** par quatre, consignes du soir. **✨ Proposer** et **👥 Former les groupes** sont
  ceux du site : `epice/raid-auto.js` et `epice/raid-groups.js`, relayés par
  `sortie_api.php?action=module` (l'Activité ne voit que son dossier) — une seule source. La
  proposition faite ici ne s'appuie pas sur l'historique des rôles (calculé par `data-api.php`,
  qui exige la session du site) : seulement sur les postes déclarés.
  Les alertes (rôle en double, groupe incomplet…) viennent de `RaidGroups.issues`, comme sur le site.
- **Enregistrer** écrit dans `debriefs.json` exactement comme `save_assign` du site : créneau 0 dans
  `assignation`, relèves d'un rally dans `assignations[k]`. La page Débrief relit la même compo.
- **Encart** : un champ **🧭 Organisation** (commandement + groupes en jeu du premier créneau)
  s'ajoute à l'encart épice dès que la compo n'est pas vide.

Droits : admin = un rôle de `admin_role_ids` (discord_oauth_config.php) ou un compte promu admin
dans `users_SECURE_9x.json` (lié par discord_id) — mêmes règles que `dco_compute_role`, relues sans
inclure `discord_oauth.php` (il ouvre une session). Les fenêtres `confirm()` étant bloquées dans
Discord, les confirmations sont des fenêtres maison.

**Défense en croix et schéma du dispositif** : dans l'éditeur, les quatre cardinaux sont posés comme la
boussole du site (N en haut, O / E sur les côtés, S en bas, le champ 🌀 au centre ; liste simple sur mobile).
Un schéma « 🗺️ Dispositif » (éditeur et vue membre) montre le champ et la récolte au centre, la défense en
croix autour (lettre N / S / E / O devant chaque nom, 🛡 / ⚔), la patrouille groupée sur l'anneau des
≈ 3000 m (elle vole ensemble : points serrés, noms en colonne) et les scouts sur celui des ≈ 5000 m, placés
à l'écart de la patrouille, du titre et de la base ; les
anneaux sont à l'échelle entre eux, la défense est agrandie pour rester lisible. Le membre voit ainsi qui
tient chaque cardinal.

**Couleurs de groupe et consignes** : un panneau à côté du schéma donne la couleur de chaque équipage —
chaque groupe Récolte, chaque escouade de Défense rapprochée, la Patrouille, la Base avancée si prévue — et
les consignes du soir en évidence. L'organisateur touche une ligne pour choisir une ou deux couleurs parmi 9 (souvent deux par orni) ;
dès qu'une couleur est choisie, un petit commentaire se saisit dessous (quelle couleur de maison, où va chacune des deux). Le schéma
reprend aussitôt ces couleurs (la 2e en anneau autour des points). Stockées dans la compo (`couleurs` :
`recolte[]`, `defense[]`, `patrouille`, `base` ; chaque valeur est `'jaune'` (une couleur sans commentaire) ou
`{premiere, seconde, note}`), champ que le site conserve sans l'afficher. Les lettres N / S / E / O du schéma sont en doré.
L'**encart Discord** les reprend aussi : dans le champ « 🧭 Organisation », chaque groupe en jeu est précédé de ses
pastilles (🟡🟠🔴🩷🟣🔵🩵🟢⚪) et suivi du commentaire en italique (`sortie_couleur_groupe()` de
`epice/discord_sortie.php`, qui reconnaît l'équipage au libellé du groupe : Récolte — n, Défense rapprochée — n,
Patrouille, Base avancée ; le Repérage n'a pas de couleur).

**Chaque chef règle la couleur de son groupe** : un membre nommé au commandement d'un créneau déjà composé
voit, dans son résumé Organisation, la ligne de SON groupe modifiable (couleurs + commentaire), avec son bouton
Enregistrer — CDR la Défense rapprochée, CP la Patrouille, CB la Base avancée, CS toutes les couleurs (il dirige
la sortie ; la Récolte n'a pas de chef à elle). Ni rôles ni consignes du soir : ceux-là restent à l'organisateur
et aux admins. Le serveur applique la même règle (action `parametres` de `sortie_api.php`, table
`API_CHEF_GROUPES`, jumelle de `CHEF_GROUPES` dans fiche.js) : il ne fusionne que les couleurs permises,
relues sous verrou, et ignore les consignes venant d'un chef ; `voir` renvoie `chef_de` (créneau → groupes).
Quand l'organisateur enregistre sans avoir touché aux couleurs ni aux consignes, le serveur garde celles enregistrées
(`garder_parametres`) : il n'écrase pas le réglage fait par un chef entre-temps. « Proposer » et « Vider »
conservent aussi les couleurs.

**Voir comme un membre / comme un chef** : boutons de la barre de composition ; la page s'affiche telle qu'un membre
la voit (résumé Organisation au lieu des cases), avec la compo en cours, ou telle qu'un chef la voit (le même
résumé, la ligne de son groupe modifiable ; le bandeau choisit le poste : CS, CDR, CP, CB). « Revenir à
l'édition » en haut. Utile quand on est admin :
se nommer chef ne change rien à ce qu'on voit, l'admin garde l'éditeur complet.

Les **groupes en jeu** (encart Discord, résumé Organisation) ne suivent pas les rôles tout seuls : après
un changement de rôle, « 👥 Former les groupes » les recalcule (sinon l'alerte « Sans groupe en jeu : … »
le signale). La Patrouille n'y garde que les pilotes qui ne sont pas déjà patrouilleurs de la base avancée.

**Sortie de démonstration** (`tools/sortie_demo.php`, en ligne de commande, **/v2 seulement**) : crée une
sortie épice remplie — 16 inscrits fictifs sur tous les postes, chefs, base avancée, défense, groupes en jeu —
et fait poster son encart par le bot, pour voir l'encart et l'interface comme un soir de grosse sortie.

    php tools/sortie_demo.php --salon=<id du salon>   # crée et poste
    php tools/sortie_demo.php --supprimer             # retire l'encart et les données

Refuse de tourner hors d'un dossier `/v2/`, une seule démo à la fois, ne devient pas la sortie « vedette ».
Inscrits fictifs : initiales en guise d'avatar ; les boutons de l'encart marchent pour les vrais comptes.

**Infobulles** (`activite/infobulle.js`, chargé par `index.html`) : la version courte de dune-tip.js pour
l'Activité (qui ne voit pas `/js`) — tout `[data-tip]`, plusieurs lignes, appui long au doigt, nom
accessible prêté aux boutons qui n'affichent qu'une icône. Textes d'aide des rôles, groupes et postes
dans `fiche.js` (AIDE_ROLE, AIDE_GROUPE, AIDE_POSTE), repris du site et du bot, rien d'inventé.

Fichiers : `activite/fiche.js`, `activite/fiche.css` (+ `index.html`, `sortie_api.php`,
`epice/discord_sortie.php`). Banc d'essai local : `?vue=fiche&id=<sortie>&essai_jeton=<jeton>`,
accepté seulement sur localhost (le jeton doit figurer dans `activite_jetons.json`).

**Identification** : en cas d'échec, la barre du haut affiche l'étape fautive : « autorisation »
(portail Discord : Activités, Redirect OAuth2), « jeton » (token.php : `activite_client_secret`,
mauvaise application), « authentification ». Sans identité, l'Activité ne sait ni qu'elle a été
lancée par `/sortie` (elle ouvre alors la carte) ni publier.
⚠ `token.php` et `sortie_api.php` ne renvoient jamais de 5xx : le proxy de Discord remplace le corps
d'une réponse 5xx par sa page HTML (« Unexpected token '<', "<!DOCTYPE"… is not valid JSON »).
Les pannes partent en 424 avec le message en JSON. « secret refusé » (401 de Discord) = le
`activite_client_secret` ne va pas avec `activite_client_id`.

**Pièges** :
- si l'identification échoue (Activités non activées, client_secret absent), la carte reste
  utilisable et un bandeau orange dit pourquoi ;
- le SDK se régénère par `npm install @discord/embedded-app-sdk esbuild` dans un dossier jetable, puis
  `npx esbuild entree.js --bundle --format=esm --minify --target=es2020 --outfile=activite/discord-sdk.js`
  avec `entree.js` = `export { DiscordSDK } from '@discord/embedded-app-sdk';` (remettre l'en-tête de licence) ;
- Phoenix, le nouveau client Discord en Rust (accès anticipé Nitro, décembre 2026) : support des Activités non vérifié.

### `/havres` : tout le bot derrière une seule commande, et l'accueil de l'Activité (2026-12-21)

Demande de l'utilisateur : « une commande avec une interface pour tous les bots ». Il n'y a déjà
qu'**un** bot (une application Discord, un seul point d'entrée `discord_interactions.php`) ; ce
qui manquait, c'était une porte d'entrée unique pour les membres, qui ne retiennent pas sept
commandes et deux clics droits.

**`/havres`** (`discord_havres.php`, enregistrée par `discord_register_havres.php`) répond un
**menu privé** en boutons :
- **🧭 Ouvrir l'interface** (bleu, seulement si `activite_sorties` est activé) : lance l'Activité
  sur son **Accueil** (lancement noté en mode `accueil` dans `activite_lancements.json`) ;
- 🌐 Le site ;
- 📅 Nouvelle sortie · 🛠️ Commandes de craft · 🏜️ Carte DD · 🔎 Fiche objet · 🏛️ Décrets · ❓ Aide.

Choix de l'utilisateur : **le menu d'abord**, l'Activité à un clic (et pas `/havres` qui ouvrirait
directement l'Activité). Les commandes habituelles restent. Depuis, chaque famille a reçu sa vue
(Commandes, puis Fiches objets et Décrets, voir plus bas) : quand `activite_sorties` est actif, les
boutons 🛠️ 🏜️ 🔎 🏛️ ouvrent l'Activité sur la vue de leur famille ; seul ❓ Aide reste une réponse.

**Les boutons REJOUENT les commandes existantes**, rien n'est recopié : `havres_rejouer()` réécrit
l'interaction du bouton en interaction de commande (type 2, `data.name`, sous-commande, options)
en gardant id, jeton, membre, salon ; puis le handler de la commande est inclus par la table
**`$DISPATCH_FICHIERS`** du dispatcher (même table pour le routage normal) et `detect_route()`.
Même code, mêmes droits, même réponse que la commande tapée. Discord accepte d'un bouton les
réponses 4, 5, 9 et 12 ; seule limite : un formulaire ne peut pas répondre par un formulaire,
d'où **Fiche objet** qui demande le nom d'abord (`havres_saisie:objet`) puis rejoue `/objet nom:…`.
Une famille de plus = une ligne dans `havres_familles()`.
⚠ Les handlers lisent `$body`, `$raw` (le bot des sorties redécode `$raw`) et `$type` dans le
scope du dispatcher : la réécriture les remplace TOUS LES TROIS, et l'inclusion se fait au niveau
du fichier, jamais dans une fonction.

**Accueil de l'Activité** (`activite/accueil.js` + `accueil.css`, nouvel onglet 🏠) : écran par
défaut quand l'Activité n'est pas lancée par `/sortie creer` ou un bouton « Ouvrir » (donc aussi
depuis le lanceur d'Activités de Discord, qui ouvrait avant la carte). Deux raccourcis (Carte du
Désert profond, Nouvelle activité) et les **sorties à venir ou en cours** (`sortie_api.php?action=sorties`,
les deux stores, fin = même règle que la purge : durée ou 4 h, sans heure = journée ; les encarts
déjà purgés exclus ; 30 au plus). Une tuile ouvre la vue « Sortie » ; une autre tuile remonte la vue
sur l'autre sortie (`demarrerFiche` remet son état à zéro). Doctrine respectée : pour chaque sortie,
seulement ce que l'encart montre déjà à tous (activité, date, nombres d'inscrits) et la réponse de
la personne elle-même, jamais de noms.

**Vérifié** : `php -d extension=sodium tools/test_havres.php` (26 vérifications) monte une copie
des handlers, lance le serveur intégré de PHP et lui envoie des interactions **signées** comme
Discord : menu, chaque bouton = la réponse de sa commande, Fiche objet en deux temps, Activité
coupée (pas de bouton d'interface, sélecteur du bot pour Nouvelle sortie). L'extension sodium
n'est pas chargée par défaut dans `C:\php` : d'où le `-d extension=sodium`. Accueil vu au banc
local (`?essai_jeton=`, sorties fictives : en cours, à venir, passée et purgée exclues ; bureau et
téléphone) ; un compte HORS de l'équipe de l'application a bien pu ouvrir l'Activité sur le Discord
de test (essai de l'utilisateur, 2026-12-21) : elle est donc utilisable par tous les membres.

**Mise en route** : déposer les fichiers, puis ouvrir une fois `discord_register_havres.php` dans
le navigateur (POST, n'efface rien) ; `Ctrl+R` dans Discord pour voir `/havres`.

### Commandes de craft dans l'Activité (2026-12-21)

La vue **🛠️ Commandes** de l'Activité (`activite/commandes.js` + `commandes.css`, API
`activite/commandes_api.php`) met les commandes de craft dans Discord, en grand : c'est la
fonction la plus utilisée de la guilde, d'où sa place avant les fiches objets. Mise en page
reprise de la page Commandes du site (`commandes.html`, branche de la refonte Métiers) :
compteurs « À prendre · Je fabrique · J'attends », **nouvelle demande** (mêmes types que le site,
au mot près puisqu'ils partent tels quels sur Discord ; 400 caractères ; **jusqu'à 4 captures**
collées par Ctrl+V, déposées ou choisies, réduites à 1280 px en JPEG comme sur le site), tableau
**À prendre · En cours · Terminées** (les 8 plus récentes, « voir les plus anciennes »), filtre
« Les miennes ». La saisie survit aux rechargements de la liste.

**Ouverture** : `/commande creer` et le bouton 🛠️ du menu `/havres` ouvrent la vue (lancement
noté en mode `commandes`, comme `/sortie creer` ouvre « Nouvelle activité »), et une tuile de
l'accueil y mène avec le nombre de demandes à prendre (`?action=resume`). Même interrupteur que
les sorties : `activite_sorties` à `false` rend à `/commande creer` son formulaire texte.

**Mêmes données, mêmes droits** : `requetes.json` (forme du site : `player`, `type`, `notes`,
`image`/`images`, `status`, `crafterAssigned`, `crafterDiscordId`, `discordMsgId/Via`, `siteUrl`,
`source: 'discord'`, `creatorDiscordId`), captures dans `uploads/` et **relayées** par l'API
(`?action=image`, l'Activité ne voit que son dossier). Les boutons suivent ceux de l'encart du
bot : ✋ prendre (tout membre), ✅ terminée (fabricant, demandeur, admin), ↩️ laisser (fabricant,
admin), 🗑️ supprimer (demandeur, admin ; jamais une commande livrée, comme sur le site),
📎 captures (demandeur, admin, 4 au total). Le demandeur est reconnu par l'id Discord noté à la
création, ou par son pseudo du site (compte lié) / nom Discord pour les demandes d'avant ; on
signe avec le pseudo du site si le compte est lié. Chaque geste tient l'encart du salon à jour
par le bot (`discord_post_request`, `discord_edit_message`, `discord_complete_message`,
`discord_delete_message`). Une prise simultanée est arbitrée sous verrou (409 « Quelqu'un vient
de la prendre »).

**Code partagé** : l'accès à `requetes.json` (`req_file_path`, `req_toutes`, `find_req`,
`mutate_req`, `remove_req`, `prepend_req`, verrou `req_verrou`) et l'écriture des captures
(`req_enregistrer_images`, qui écarte ce qui n'est pas une image) sont passés de
`discord_commande.php` à **`discord_helper.php`** : le bot et l'Activité écrivent par le même
code. Le verrou s'appelait `try_lock()`, nom déjà pris par `epice/discord_sortie.php` (que
l'Activité charge aussi) : renommé. `sortie_api.php` sert de bibliothèque à `commandes_api.php`
(`DUNE_ACTIVITE_API_LIB` : identification, réponses, `$CFG`). ⚠ `save.php` (le site) écrit
toujours le même fichier par `writeJson()`, sans ce verrou.

**Barre de navigation** : cinq onglets ne tenaient plus sur un téléphone (la page débordait de
l'écran) ; sous 560 px, les onglets non actifs ne gardent que leur icône, et la barre défile.

**Vérifié** : `php -d extension=sodium tools/test_commandes_activite.php` (39 vérifications :
serveur intégré, quatre identités, droits de chaque bouton, prise déjà faite, forme écrite dans
`requetes.json`, captures écartées/plafonnées/relayées, pas de sortie d'`uploads/`, demandes
d'avant l'Activité reconnues au pseudo) ; `tools/test_havres.php` (27 : `/commande` ouvre la vue,
Activité coupée = formulaire du bot) ; banc local (`?essai_jeton=`) : création avec capture
collée, prendre → terminée → supprimer (confirmation maison), filtre, bureau et téléphone.

### Fiches objets et Décrets dans l'Activité (2026-12-21)

Après les commandes de craft, les deux dernières familles du bot ont leur vue dans l'Activité :
**toutes les familles du menu `/havres` s'ouvrent maintenant en grand dans Discord**, sauf
l'aide (`/aide`), qui reste une réponse du bot. La barre compte sept onglets : sous 1180 px, les
onglets non actifs ne gardent que leur icône, et leur nom passe en infobulle (`data-tip` posé par
`bullesOnglets()` seulement quand le nom est caché).

**🔎 Fiches objets** (`activite/objets.js` + `objets.css`, API `activite/objets_api.php`) :
recherche instantanée sur tous les objets (accents et espaces ignorés, « mk 6 » = « Mk6 »),
familles Armes · Tenues · Outils · Augments, puis catégorie (« Fusils de combat », « Armure
lourde · torse »…), 150 résultats au plus avec leur icône. La fiche affichée est **exactement
celle du bot** : l'API charge `discord_objet.php` en bibliothèque (`DUNE_OBJET_LIB`) et rend
`do_fiches()` (stats, classement dans la catégorie, où le trouver, recette, liens gaming.tools et
optimiseur), mise en page à partir de l'embed ; liens ouverts par le SDK
(`openExternalLink`, nouvelle fonction `ouvrirLien()` de `discord.js`). **📢 Publier dans le
salon** : le bot poste la fiche (« @membre partage cette fiche ») dans le salon d'où l'Activité
a été lancée. Les **icônes** viennent de cdn-hosted.gaming.tools, interdit dans Discord :
l'API les relaie (`?action=icone&p=…`, chemin vérifié, `..` refusé) et les garde dans
`epice/data/icones/` (dossier créé par PHP, échec mémorisé 6 h dans un `.ko`). Si le serveur
n'atteint pas le CDN, la liste s'affiche sans icônes, rien d'autre ne casse. Les icônes d'armes
du jeu sont des silhouettes gris foncé : vignettes sur fond clair et liseré clair.
Ouverture : bouton 🔎 du menu `/havres`, tuile de l'accueil ; `/objet` et le clic droit
« Fiches objets » restent des réponses du bot (rapides, privées, c'est ce qu'on veut sur un
message).

**🏛️ Décrets** (`activite/decrets.js` + `decrets.css`, API `activite/decrets_api.php`) : le
sondage de la semaine s'il existe (qui l'a lancé, quand, ses décrets, les **votes** relus par le
bot avec leurs barres, lien vers le message), puis le formulaire : les 14 décrets en cartes à
cocher (2 ou 3) et l'**aperçu du message** tel qu'il partira, sondage compris. Le bouton
« Publier » est au-dessus de l'aperçu. Remplacer un sondage déjà lancé = **son auteur ou un
admin** ; les autres membres voient qui prévenir. (Le bot accepte en plus « gérer les messages »,
permission que l'Activité ne voit pas.) Revérifié au moment de publier (409 si quelqu'un vient de
le lancer). **`/decret` ouvre cette vue** quand `activite_sorties` est actif (lancement en mode
`decrets`), comme le bouton 🏛️ de `/havres` ; sinon, le menu du bot comme avant. La tuile de
l'accueil dit « ✅ Lancé » ou « À lancer ».
Pour partager le code, `discord_decret.php` a été découpé : `decret_message()` (le texte posté),
`decret_publier()` (supprime l'ancien, poste, écrit `decret_semaine.json`) et
`decret_resultats()` (lecture des votes) servent au bot ET à l'Activité (`DUNE_DECRET_LIB`).

**🏜️ Carte DD** : le bouton du menu `/havres` ouvre l'Activité sur la carte (mode `carte`) ;
`/carte` reste la réponse privée du bot.

**Interrupteur** : `activite_sorties` à `false` rend tout comme avant (menu de `/decret`, saisie
du nom pour la fiche objet, embeds de `/carte`).

**Vérifié** : `php -d extension=sodium tools/test_objets_decrets_activite.php` (31 vérifications,
serveur intégré, sans réseau : index complet et catégories, fiche = celle du bot, objet inconnu,
icône servie du cache, chemins douteux refusés ; décrets : catalogue, 2 ou 3 décrets exigés,
décret inventé ignoré, droits de remplacement auteur/admin/autre, sondage d'une semaine passée
ignoré) ; `tools/test_havres.php` (31 : chaque bouton ouvre sa vue, `/decret` aussi, et Activité
coupée = réponses du bot) ; `tools/test_discord_objet.php` (75, inchangé). Banc local : recherche,
fiche, icônes relayées depuis le vrai CDN, aperçu et sélection des décrets, bureau et téléphone.

### Partage de farm dans l'Activité (2026-12-27)

✅ En prod depuis le 2026-12-29 (racine), sans les énigmes. Idée de Sazarin.

Pour les farms **ponctuels** : épice, stravidium et titane, ou les deux dans la même sortie. Le partage des soirées
épice de guilde ne change pas. Onglet « ⚖️ Farm » et tuile de l'accueil, ouverts à tout membre.

- **Deux affichages, mêmes partages** (2026-12-29) : le **parcours guidé** (`farm_guide.js` + `farm_guide.css`, images
  du jeu dans `activite/img/farm/`) et la **page classique** tout en un (`farm.js`). `FARM_PAGE` dans
  `activite/index.html` choisit : `'guide'` ou `'classique'`. **Revenir en arrière = changer ce mot et redéposer
  `index.html`** ; rien à convertir, le serveur est le même. À l'essai, `&farm=classique` force l'un ou l'autre.
  Tant que les deux existent, une correction d'affichage est à faire dans les deux ; une fois le choix arrêté, supprimer l'autre
  (`farm.css` sert aux deux).
- **Parcours guidé** : Présents, Récolte, Raffinage, Parts, Publier, une question par écran. On revient sur toute étape
  déjà vue. Publié, on arrive sur le suivi des parts récupérées, avec un accès direct à chaque étape pour corriger et un
  rappel tant que le message Discord n'est pas mis à jour (le temps de la session). Un joueur voit sa part, sans parcours.
  Deux rappels avant d'avancer (`RAPPELS`) : la cuve en quittant la récolte (s'il y a une moissonneuse), les raffineries et bonus avant
  les parts. « Ne plus afficher » est gardé par appareil, un rappel à la fois. Rien pendant une correction après publication.
- **Déroulé** : on crée un partage, on ajoute les présents (membres du Discord, ou un nom libre),
  on saisit la récolte (brute). Tout s'enregistre au fil de la saisie.
- **Aide « Comment faire »** (2026-12-29, page classique) : les étapes du partage ouvert, dans `etapes()` de `farm.js`. Elles changent
  selon la récolte, la production cochée, l'avancement et la personne (créateur ou délégué, participant). Ouverte la première fois,
  puis comme on l'a laissée. **Un changement du déroulé se répercute là.**
- **Récolte en contenants** (2026-12-28) : nombre de moissonneuses et de conteneurs d'orni de transport pleins, plus le
  vrac. `farm_plein()` en donne la contenance (sable : 50 000 et 100 000 ; 75 000 pour la moissonneuse avec la
  grande cuve de Regis, choisie par partage : `FARM_CUVES`, `cuve`, prise aussi en compte dans le transport), le serveur fait le total (`stock`) et garde
  le détail (`contenants`), repris dans le message et l'archive.
- **Production à partager** (2026-12-28) : si tout a été raffiné avant le partage, une case ouvre la saisie du
  mélange, des fibres et des lingots obtenus. `farm_produire()` les **sort** de la récolte (recette et cases cochées) :
  tout le monde reçoit la même part de production et de ce qui reste ; on peut seulement la donner. Si la récolte ne permet
  pas d'en faire autant, la page le signale sans bloquer (le bonus des artisans est une chance). Sans récolte saisie, la
  production est partagée telle quelle.
- **Note « Comment c'est calculé »** (2026-12-29) : règles et recettes, visibles par tous sur l'accueil et sous chaque
  partage. Écrite par `farm_note()` d'après les constantes ; seule la date des données est à changer après un patch.
- **Choix du minerai** : avec stravidium ET titane, les libellés nomment les deux (« Tout brut », « Fibres et titane »). **« Tout raffiné »** (`tout`) fait le plus de lingots possible et passe
  le stravidium restant en fibres ; « Lingots de plastanium » laisse ce restant brut. Le titane en trop reste brut dans les deux cas.
- **Part récupérée** (2026-12-29) : bouton « J'ai récupéré ma part » sous le message publié (`farm:recup:<id>`), ou case
  « Récupéré » de la page ; l'un met l'autre à jour (la page relit toutes les 15 s). Le message est refait depuis la version
  figée (`farm_message_publie()`) : une correction pas encore republiée n'y passe pas. Seul le responsable décoche.
- **Sortie mixte** (2026-12-28) : épice et minerai sont deux filières calculées à part. Chacun choisit pour
  l'une et pour l'autre (donner l'épice et garder son minerai, par exemple) ; le sondage a une rangée de boutons
  par filière. Une filière sans rien de saisi ne s'affiche pas. Choix rangés par personne puis par filière.
- **Règle** : une part égale par présent, quel que soit le temps passé. Une part donnée va aux autres.
- **Choix de chacun** : épice = sable, mélange ou don ; stravidium et titane = brut, fibres (titane
  laissé brut), lingots de plastanium ou don. Seuls les choix possibles avec la récolte sont proposés ;
  sans choix, brut. La page montre côte à côte ce que donne une part dans chaque cas, avec son eau. Le responsable les règle lui-même ou
  poste un sondage. Un vote reçu après sa correction la remplace.
- **Eau** : une seule ligne à la fin (page et message), en litres et en cadavres pour un distille de mort
  (masculin, comme dans le jeu) : élaboré 45 L, simple 25 L.
- **Message** : parts, puis transport à part (volume, puis voyages en orni
  d'assaut 2 000, moissonneuse Mk 6 7 500, orni de transport 15 000), eau, précisions et deux images (bouton ou Ctrl+V). Une correction ne
  touche Discord que si l'on clique sur la mise à jour, qui modifie le même message.
- **Droits** : modifient, publient et archivent le créateur et ses délégués (5 au plus, que lui seul choisit).
  Un admin consulte et supprime, sans modifier. Un partage non publié est supprimable par son créateur, un partage
  publié seulement par un admin. Un participant consulte ; les autres ne voient que les archives, ouvertes à tous.
- **Archives** (2026-12-28), en cas de réclamation : chaque publication fige sa version (`fige` : chiffres,
  précisions, images, auteur), qu'un changement de recette ne touche pas. Le partage s'archive au clic du responsable
  ou d'office après 30 jours (`FARM_ARCHIVE_JOURS`), en lecture seule. Recherche par titre, participant ou date.
  « Récupéré » garde la date et le nom de qui l'a noté. On peut rouvrir pour corriger, puis republier.

**Fichiers** : `epice/farm_partage.php` (recettes, calcul, textes, données ; le seul endroit qui
calcule), `activite/farm_api.php`, `activite/farm_guide.js`, `activite/farm.js` et leurs CSS, `discord_farm.php`
(boutons `farm:`). Données : `epice/data/farm_partages.json`, créé au premier partage. La liste des
membres reprend le cache des tournois (`tournois_membres_cache.json`, une heure) et la même
configuration (`membres_guild_id` sur /v2, intent « Server Members »).

**Salon** : `farm_channel_id` s'il est renseigné, sinon celui où l'interface est ouverte, sinon
`partage_channel_id`.

**Chiffres du jeu** (export du 2026-12-01, à revérifier après un patch) : 1 lingot = 4 titane +
1 fibre + 1,25 L d'eau en grande raffinerie (6 titane en moyenne) ; 1 fibre = 3 stravidium + 0,1 L ;
10 000 sable = 200 mélange + 1 000 résidu, 75 L. Lots de 7 500 pendant la semaine à −25 % :
constaté par la guilde. Le décret multiplie chaque ingrédient par 0,75 (`m_CraftingCostMultiplier`)
et arrondit au-dessus : 3 titane par lingot au lieu de 4, mais toujours 3 stravidium par fibre.

**Ce qui change le raffinage** (`FARM_CASES`, une case à cocher chacun) : décret −25 %,
artisan épice, chimie ou minerai (+30 %, talents « Toujours plus de… » de `metiers.json` ; le
jeu parle d'une chance, on compte +30 % comme aux soirées de guilde). La raffinerie se choisit à part.

**Arrondis** : stravidium et titane se raffinent part par part, à l'unité près, et ce qui ne sert pas
revient brut. L'épice se raffine par gros lots, parts en commun. Le reste (quelques unités) va à
l'organisation, chiffre donné sur la page et dans le message.

**Vérifié** : `php -d extension=sodium tools/test_farm_partage.php` (142 vérifications, faux
Discord local). Avec `--garder`, le site d'essai reste ouvert pour le navigateur.

## Stack Technique

| Couche | Technologies |
|--------|-------------|
| Frontend | HTML5, CSS3, JavaScript (ES6+ modules), Leaflet.js, Three.js r170 (Base Planner) |
| Backend | PHP 7+, API REST, stockage JSON |
| Outillage | Node.js (scripts de génération de données, ex. enrichissement FModel → JSON) |
| Style | CSS personnalisé, Tailwind CSS (actualités) |
| Médias | Images haute résolution, icônes PNG |

---

## Structure du Projet

```
DuneMap/
├── index.html            # Écran d'introduction (bandeau guilde, bouton Entrer, modale login flottante)
├── menu.html             # Hub de navigation principal
├── map.html              # Carte des territoires
├── 404.html              # Page d'erreur 404 thématisée Dune
├── account.html          # Page compte joueur (avatar, Discord, stats, historique)
├── skills.html           # Métiers : simulateur des cinq pistes (frise + bilan)
├── commandes.html        # Commandes de craft (tableau À prendre / En cours / Terminées)
├── planner.html          # Planificateur Landsraad
├── migration.html        # Coordinateur de migration vers Icarus
├── dune_analytics.html   # Télémétrie des mondes (stats population)
├── rapport_regroupement.html # Synthèse guilde : regroupement serveurs EU (mai 2026)
├── dune_chronologie.html # Chronologie de l'univers
├── news.html             # Actualités du jeu
├── base_planner.html     # Constructeur de Base 3D (Three.js, moteur sockets v2) — LIVRÉ en prod
│
├── script.js             # Logique cartographique (Leaflet, marqueurs, Désert Profond)
├── skills.js             # Simulateur Métiers
├── commandes.js          # Commandes de craft (save.php + bot Discord)
├── planner.js            # Planificateur d'événements
├── migration.js          # Logique de migration (validation, refus, Discord)
├── base_planner.js       # Logique 3D du Constructeur de Base (Three.js, moteur sockets, ~6150 lignes)
├── planner-standalone/   # Édition publique autonome du constructeur — GÉNÉRÉE par tools/build_planner_standalone.js
├── auth-guard.js         # Protection des pages (garde client + validation serveur session_check.php)
├── pages.js              # Registre central des tuiles du menu (clé, lien, image, icône, titre) — source unique
├── page-guard.js         # Garde d'accès par page (bloque hidden/wip pour les joueurs ; admin = accès total)
│
├── save.php              # API principale (bases, utilisateurs, craft, commandes)
├── auth.php              # Authentification par mot de passe (page cachée sietch-tabr.html)
├── discord_oauth.php     # Lib partagée OAuth2 Discord (config, API, mapping, session)
├── discord_login.php     # Départ « Se connecter avec Discord » (state CSRF, prompt=none)
├── discord_callback.php  # Retour Discord → vérif guilde/rôle → session → menu
├── session_check.php     # Revérif périodique d'appartenance (appelé par auth-guard.js)
├── import_discord_map.php # Outil admin : pré-charge le mapping CSV id_discord↔pseudo_site
├── discord_oauth_config.example.php # Gabarit OAuth — discord_oauth_config.php hors Git
├── api.php               # Données de groupe
├── account_api.php       # API compte joueur (avatar, profil, stats, historique)
├── migration_api.php     # Réservations de migration (validation, refus, entraide)
├── dd_seed.php           # Détection du seed Deep Desert actif (page gaming.tools) — partagé
├── dd_map_update.php     # Composition de deep_desert.jpg depuis les tuiles CDN gaming.tools
├── dd_proxy.php          # Proxy serveur : épice (L/M/S) + filons + POI (grottes/labos/épaves)
├── dd_publish.php        # Bouton de la carte (membres 1×/semaine, admins ensuite) : reçoit image + relevé, poste dans le salon DD
├── dd_discord.php        # Lib (sans effet à l'inclusion) : message de la semaine, manques, envoi bot
├── discord_carte.php     # Commande /carte (+ autocomplétion plan) — relit dd_cartes/releve.json
├── discord_register_carte.php # Déclare /carte (POST, à lancer une fois)
├── discord_objet.php     # Fiches objets : clic droit « Fiches objets » + /objet (classement par catégorie)
├── discord_register_objet.php # Déclare « Fiches objets » et /objet (POST, à lancer une fois)
├── discord_decret.php    # /decret : sondage des décrets du Landsraad de la semaine
├── discord_register_decret.php # Déclare /decret (POST, à lancer une fois)
├── discord_aide.php      # /aide : tout ce que sait faire le bot, commandes cliquables
├── discord_register_aide.php # Déclare /aide (POST, à lancer une fois)
├── discord_havres.php    # /havres : le menu de tout le bot (boutons qui rejouent les commandes) + Activité
├── discord_register_havres.php # Déclare /havres (POST, à lancer une fois)
├── landsraad_decrets.json # Décrets du Landsraad dataminés (tools/build_landsraad_decrets.js)
│
# Collecte & archivage (sur le serveur, hors DuneMap/)
# /home/dune/dune_logger_all.py   # Scrape gaming.tools toutes les heures → /srv/dune-map/dune_counts.csv
# /home/dune/dune_archiver.py     # Archive hebdomadaire : fenêtre 30j + moyennes journalières
│
├── bases.json            # Bases des territoires
├── requetes.json         # Demandes de craft
├── profiles_data.json    # Profils joueurs (avatar, Discord)
├── landsraad_data.json   # Quêtes disponibles
├── metiers.json          # Définitions des talents
├── base_pieces_v3.json   # Catalogue dataminé des pièces du Constructeur de Base (670 pièces, ~820 KB)
├── base_placeables_data.json  # Catalogue des placeables Dune Awakening (469 objets)
├── last_wipe.txt         # Horodatage du dernier wipe hebdomadaire du Désert Profond
│
├── tools/                # Scripts d'outillage (génération de données, Node.js)
│   └── build_enriched_pieces.js  # Génère base_pieces_v2.json à partir des exports FModel
│
├── epice/                # Outil « Retours de Soirée »
│   ├── debrief.html      # UI (Organisation / Manuel de combat / Retour joueur / Admin)
│   ├── data-api.php      # CRUD sorties / retours / compo / analyse (stockage JSON)
│   ├── api-gemini.php    # Proxy IA (analyse) → Gemini
│   ├── auth_epice.php    # Auth serveur partagée (session + rôle organisateur)
│   ├── config.example.php # Modèle de config (clé Gemini) — config.php hors Git
│   ├── discord_sortie.php # Bot Sorties : endpoint interactions Discord (Ed25519)
│   ├── discord_register.php # Déclare la commande /sortie (à lancer une fois)
│   ├── discord_probe.php  # Sonde diagnostic (sodium/cURL/config) — à supprimer après
│   ├── discord_sortie_config.example.php # Gabarit (bot_token) — config hors Git
│   └── data/             # debriefs.json + organizers.json (runtime, hors Git)
│
├── bd/                   # « Havres Gris Stories » — BD de guilde
│   ├── aventures.html    # Bibliothèque + éditeur des planches + lecteur BD
│   ├── bd_api.php        # Épisodes et planches (droits = ceux des organisateurs épice)
│   ├── aventures.jpg     # Vignette de la tuile du menu
│   ├── data/             # albums.json (runtime, hors Git)
│   └── pages/            # Planches envoyées depuis le site (runtime, hors Git)
│
├── avatars/              # Avatars presets + uploads joueurs (préfixe u_pseudo_)
├── uploads/              # Images des demandes de craft
├── images/               # Ressources statiques (404_bg.jpg, etc.)
├── map.jpg               # Carte Bassin de Hagga
├── deep_desert.jpg       # Carte Désert Profond (regénérée chaque semaine)
└── icons/                # Icônes de marqueurs
```

---

## Déploiement

Le projet nécessite un serveur PHP (Apache/Nginx) avec les droits d'écriture sur les fichiers JSON et le dossier `uploads/`.

```bash
# Cloner le dépôt
git clone <url-du-repo>

# Placer dans le répertoire web du serveur
# et s'assurer que PHP peut écrire dans :
chmod 664 *.json last_wipe.txt
chmod 775 avatars/ uploads/
```

### Œil du Mentat — l'archive se charge au démarrage (corrigé le 2026-09-05)

`dune_analytics.html` ne chargeait `dune_counts_archive.csv` **que sur clic** d'un bouton de plage.
Or la vue par défaut est « Max », activée sans passer par `applyZoom` : la page s'ouvrait donc sur la
seule fenêtre chaude (30 j) avec un trou béant à la place des mois archivés — tout en affichant, elle,
la panne reconstruite de `dune_counts_estimated.csv`, chargée d'emblée. On montrait une estimation et
on cachait les vraies données. « Max » doit vouloir dire « tout », pas « tout ce qui est déjà en mémoire ».
Le coût est devenu négligeable depuis que nginx gzippe les CSV (7,2 Mo → ~0,6 Mo sur le réseau).

⚠ **Le tableau de bord s'affiche AVANT que l'archive soit là.** La fenêtre chaude (~80 Mo,
1,7 M de lignes) est parsée en premier, puis l'archive arrive **~6 s plus tard** (mesuré sur les
fichiers de prod). Pendant ces 6 s la page a l'air terminée, graphe compris, et on croit à un trou
dans les données — c'est exactement le diagnostic erroné qu'on a failli poser. Un témoin
`#archive-status` (« ⏳ chargement de l'historique archivé… ») est affiché à côté de la ligne
PÉRIODE pendant l'attente. Ne pas le retirer sans avoir d'abord supprimé l'attente elle-même.
Piste pour (d) : les deux fichiers ne peuvent pas être chargés en parallèle en l'état, parce que
`processRawData` fait `rawData = []` en entrée et écraserait l'archive si elle arrivait la première.

**Le vrai coupable du « trou » (trouvé le 2026-09-05, après deux fausses pistes).** `insertGapBreaks`
insérait un point `null` — qui casse le tracé — dès que deux relevés étaient espacés de plus de
**1,5 h fixe**. Ce seuil suppose la cadence horaire de la fenêtre chaude. Appliqué à l'archive, qui
est à **UN point par jour**, il coupait la ligne entre *chaque* paire de points : la zone archivée
n'affichait donc aucune courbe, seulement le remplissage sous des points isolés — la dentelure
sombre qu'on prenait pour une absence de données. Le seuil est désormais **local** : chaque
intervalle est comparé à la cadence médiane de son voisinage (fenêtre de ±12 intervalles,
facteur 1,5, plancher 1,5 h). 24 h entre deux points journaliers = résolution normale ; 2 h entre
deux relevés horaires = vraie panne. Résultat sur les données de prod : de 176 points dont 87
fausses coupures, à 818 points et **2 coupures, toutes deux réelles** (la panne de 6 jours du
25-30 juin, et l'unique heure manquée du 25/08 19:00).
⚠ Toute modification de la cadence de collecte ou d'archivage doit repasser par cette fonction.

Corollaire sur la **carte Tendance** : elle compare la fenêtre active à la période précédente de même
durée. Sur « Max » cette période ne peut par construction pas exister, la carte affichait donc « — »
en permanence. Repli ajouté : quand rien ne précède la fenêtre, on compare sa seconde moitié à la
première. Le libellé distingue les deux cas (« 89j préc. » = vraie période précédente,
« 62j préc. » = repli par moitiés).

### Œil du Mentat — chargement par paliers (2026-09-05)

La page ne télécharge plus les ~80 Mo de `dune_counts.csv` à l'ouverture. Trois paliers :

| Palier | Fichier | Poids (gzippé) | Quand |
|---|---|---|---|
| Vue d'ensemble | `dune_counts_daily.csv` | ~1,1 Mo | au démarrage |
| Pics exacts | `dune_counts_hourly_total.csv` | ~8 Ko | au démarrage |
| Courbe d'un monde | `dune_counts_hourly_world.csv` | ~0,75 Mo | à la 1re sélection d'un monde |
| Détail horaire par sietch | `dune_counts.csv` / `history/*.csv.gz` | 0,1 à 5,8 Mo | **au zoom seulement** |

`dune_counts_daily.csv` (produit par `dunelogger/build_daily_summary.py`, cron `10 * * * *`) contient
une ligne par (jour, serveur, sietch) sur TOUT l'historique, avec moy/min/max. Comme il est **par
sietch**, toutes les vues de la page fonctionnent telles quelles, simplement en résolution
journalière. Le détail horaire n'est chargé que lorsqu'on zoome sous 40 jours — bouton de plage ou
zoom souris (`plotly_relayout`) — et seulement pour le ou les mois visés. Les `.csv.gz` sont
décompressés côté navigateur par `DecompressionStream` : rien à changer côté nginx.

⚠ **Pourquoi `dune_counts_hourly_total.csv` existe** : une moyenne de journée n'est PAS le pic de la
journée. Sans lui, la carte « pic 3 derniers jours » affichait 1 053 au lieu de 2 263. Il donne la
série exacte des totaux horaires (2 526 lignes, 67 Ko) et rend les cartes de pic **indépendantes de
ce qui est chargé** — sinon un KPI changerait selon les zooms déjà faits, ce qui est inacceptable.
Le pic *par monde*, lui, utilise la colonne `max` du résumé : sur une journée sans horaire chargé
c'est la somme des max par sietch, donc une **borne supérieure** et non la valeur exacte.

**La courbe mondiale ne vient PAS de `rawData`** : en vue « Galaxie entière » sans isolement, elle
est tracée directement depuis `dune_counts_hourly_total.csv`. Deux raisons. D'abord la cohérence :
avant, elle était dense là où on avait zoomé et lisse ailleurs — ce qui se lisait comme des données
manquantes (« pas de données avant le 31 mai »), alors que c'était juste une résolution mixte.
Ensuite la vitesse : on broyait des millions de lignes pour dessiner 2 500 points.

**Même traitement pour un monde isolé.** Dès qu'on filtre sur un serveur, la courbe repassait par
`rawData` et redevenait journalière partout sauf sur la fenêtre zoomée — l'utilisateur lit ça comme
« ça ne se met pas à jour ». `dune_counts_hourly_world.csv` (177 549 lignes, 0,75 Mo gzippé) est
chargé **paresseusement à la première sélection d'un monde** : la plupart des visites restent en vue
globale et ne le paient jamais. Ensuite, changer de monde coûte ~160 ms. Repli sur `rawData`
uniquement si un SIETCH est isolé, cas où la série par monde ne suffit plus.

**L'horaire gardé en mémoire est borné** (`HOURLY_KEEP_DAYS = 7`, `rebuildRawData`). `rawData` est
RECONSTRUIT à chaque zoom depuis `dailyBase` + l'horaire de la fenêtre regardée, jamais empilé.
Sans ce garde-fou, chaque zoom ajoutait un mois d'horaire : mesuré **4,77 millions de lignes,
1,7 Go de mémoire et 7 s par changement de filtre**.

| Mesure (données de prod) | Avant | Après |
|---|---|---|
| Changement de filtre, vue globale | 7 044 ms | **475 ms** |
| Changement de filtre, monde isolé | ~7 000 ms | **144 ms** |
| Idem après un zoom | 7 044 ms | **960 ms** |
| Mémoire JS | 1 705 Mo | **105 à 546 Mo** |
| `rawData` | 4,77 M lignes | 224 k à 608 k |

⚠ Ne jamais fusionner de l'horaire sans retirer le point journalier du même jour, sinon le point de
12:00 s'ajoute aux 24 points de la journée. Vérifié : aucun jour à 25 points.
⚠ `_allRunsCache` s'invalide sur la LONGUEUR de `rawData` : `rebuildRawData` doit le remettre à
`null` explicitement, deux fenêtres différentes pouvant donner le même nombre de lignes.

⚠ **`beginAtZero` est une clé Chart.js, IGNORÉE par Plotly** — elle traînait sur l'axe Y du
comparateur et du graphe par serveur/sietch. Conséquence mesurée : l'axe descendait à −4,3 au lieu
de partir de 0. Remplacée par `rangemode: 'tozero'` (2026-09-06). Ne pas réintroduire : le reste du
fichier est en Plotly, aucune option Chart.js n'y a d'effet, et elles échouent SILENCIEUSEMENT.

⚠ **L'axe Y ne suit PAS le curseur de plage — il faut le recalculer soi-même** (2026-09-06).
Symptôme signalé : « quand je fais glisser le curseur, le graphique remonte au fur et à mesure
pour finir tout en haut, avec de mauvais chiffres en ordonnée ». Ce n'était ni les données ni le
rendu : Plotly garde sur Y la graduation calculée pour l'historique entier quand on resserre X.
En zoomant sur les premières semaines d'un monde (population haute), la courbe se plaque donc en
haut d'un axe dimensionné pour autre chose. `rescaleYToWindow(chartId)` recalcule les bornes sur
la fenêtre visible. Trois pièges, tous mesurés :
- `yaxis.autorange: true` **ne suffit pas** : Plotly autorange sur TOUS les points, sans tenir
  compte de la plage X — l'axe ne bouge pas d'un pixel.
- Un `Plotly.relayout` appelé **depuis** un gestionnaire `plotly_relayout` est **ignoré** (Plotly
  est encore en train d'émettre). D'où le `setTimeout(0)`. Sans lui, ça marchait au glissement
  souris mais pas sur les boutons de plage — même symptôme, à moitié corrigé.
- Notre propre relayout réémet l'événement : il faut un **test d'égalité** sur la plage cible pour
  couper la récursion. Un drapeau « occupé » ne convient pas, il avale aussi la 1re application.
Le rattrapage en fin d'`applyGlobalFilters` est indispensable : le chargement horaire est
asynchrone et redessine APRÈS le zoom, ce qui rebasculait l'axe en autorange (2 boutons ratés
sur 8 sans lui). Validé : 10 clics de plage et 5 glissements réels, marge constante à 8 %.

⚠ **Plotly fige la taille du graphe au moment du tracé** (2026-09-06). Retour suivant du même
utilisateur : « l'échelle reste bonne mais il se rétrécit toujours en haut ». Mesuré en local :
conteneur `chart-timeline` de **1 494 px de large, Plotly en croyait 250**, et dessinait un tracé
de **64 px** tassé en haut à gauche ; le curseur de plage du comparateur faisait 180 px pour un
graphe de 732. Cause : au moment du `newPlot`, le conteneur n'a pas encore sa largeur définitive
(grille non résolue) — Plotly retombe sur une valeur par défaut et n'en bouge plus jamais.
Correctifs cumulés, chacun couvrant un cas que les autres ne voient pas :
- `responsive: true` sur les 5 `newPlot` → suit le redimensionnement de la FENÊTRE (vérifié :
  528/528 et 1087/1087 après un vrai événement `resize`).
- `resizeChartsIfStale()` appelé en fin d'`applyGlobalFilters` et après le tableau du
  comparateur → couvre le cas où c'est la COLONNE qui change de largeur, sans `resize` de
  fenêtre (vérifié : écart de −188 px ramené à 0 au rendu suivant).
- `observeChartSize()` (ResizeObserver) en filet de sécurité. **Non vérifiable dans le banc
  d'essai** : les callbacks de ResizeObserver ne sont pas livrés dans un onglet non peint.
Contrôle final : 8 plages × 2 graphes + 4 glissements réels → écart de largeur 0 partout,
`xLen`/`yLen` constants, marge 8 %.

### Vérifier que la production correspond au dépôt

Le déploiement est **manuel** (WinSCP, pas de git sur le serveur) : la prod dérive donc silencieusement, dans les deux sens. Audit complet fait le **2026-08-09** — prod et `main` alignés à cette date, à l'exception des fichiers listés ci-dessous comme normalement divergents.

Méthode : récupérer une copie du site (`J:/Download/Serveur/Save/dune-map`) et comparer les fichiers suivis par empreinte, **en normalisant les fins de ligne**. Sans cette normalisation, une vingtaine de fichiers ressortent « modifiés » pour rien — le dépôt est en CRLF côté poste Windows, la prod en LF — et le vrai signal se perd dans le bruit.

Trois classes de dérive à chercher, la deuxième étant la plus dangereuse :

1. **Le dépôt est en avance** → fonctionnalité codée jamais déployée. Le déploiement manuel ne supprime jamais non plus les fichiers retirés du dépôt : penser à les effacer explicitement côté serveur.
2. **Des fichiers n'existent QU'EN PROD** → un redéploiement complet les efface. Déjà arrivé deux fois : les 5 vignettes `jeux/img/thumb_*.jpg` du Hub Jeux et la bannière `epice/img/sortiecoursedd.jpg`, déposées à la main sur le serveur et absentes du dépôt. **Après tout ajout d'image directement sur le serveur, la rapatrier dans le dépôt.**
3. **Des orphelins traînent en prod** → pages retirées du dépôt mais toujours servies. Le risque n'est pas l'encombrement : `demandes-craft.html` restait *fonctionnelle* et postait encore sur `save.php`, donc une demande créée par cette porte n'aurait jamais rejoint le flux Discord de `skills.html`. Nettoyés le 2026-08-09 (`demandes-craft.html`, `debrief-serveur.html` — version autonome d'avant l'intégration des Retours de soirée, jamais dans le dépôt — et le doublon `api-gemini.php` de la racine, cassé et sans appelant).

Divergences **normales**, à ne pas corriger : `settings.json` (donnée vivante, gitignorée), les `*config.php` (secrets), `deep_desert.jpg` (recomposée chaque semaine par `dd_map_update.php`), `last_wipe.txt`, `epice/data/`, `jeux/data/`, `uploads/`, `avatars/`, `models/`.

> [!IMPORTANT]
> Le fichier `bases.json` doit être déployé manuellement depuis la copie locale après chaque migration de données. PHP doit pouvoir écrire dessus — si une erreur `write_error` apparaît, vérifier les permissions : `chmod 664 bases.json`.

> [!IMPORTANT]
> Le dossier `avatars/` doit exister et être accessible en écriture par PHP (`chmod 775`, propriétaire `www-data`) pour permettre l'upload d'avatars personnalisés.

> [!IMPORTANT]
> `settings.json` est **gitignoré** (gabarit `settings.example.json`) — ne jamais l'envoyer au déploiement, il porte les réglages de visibilité et d'accès faits par les admins. Il doit être en `664` pour que PHP puisse y écrire ; `save.php` le recrée vide s'il manque. Si l'erreur `write_error` apparaît lors du basculement du toggle, corriger avec `chmod 664 settings.json`.

> [!IMPORTANT]
> `dune_counts.csv` et `dune_counts_archive.csv` sont dans `/srv/dune-map/` (propriétaire `dune`, groupe `www-data`, droits `664`). Le logger et l'archiver tournent sous l'utilisateur `dune` ; nginx/php-fpm sous `www-data` peut lire les fichiers. Crons à configurer dans `crontab -e` (utilisateur `dune`) :
> ```
> # Scraper joueurs (toutes les heures) — xvfb-run est INDISPENSABLE : Playwright a besoin d'un affichage
> 0 * * * *   cd /home/dune && xvfb-run -a /home/dune/.venvs/dune_logger_env/bin/python dune_logger_all.py >> /home/dune/data/cron.log 2>&1
> # Archivage hebdo (lundi 3h UTC)
> 0 3 * * 1   cd /home/dune && /home/dune/.venvs/dune_logger_env/bin/python dune_archiver.py >> /home/dune/data/archiver.log 2>&1
> # Résumé journalier + totaux horaires — à :10, pour laisser finir le scraper de :00
> 10 * * * *  cd /home/dune && /home/dune/.venvs/dune_logger_env/bin/python build_daily_summary.py >> /home/dune/data/daily_summary.log 2>&1
> ```
> Relevé sur la prod le 2026-09-06 (`crontab -l`, utilisateur `dune`) — les deux premières lignes
> étaient documentées ici sans `cd`, sans `xvfb-run` et avec le mauvais nom de journal.

### `dunelogger/` — les scripts du pipeline

Versionnés le **2026-09-13**. Jusque-là ils ne vivaient QUE sur le serveur et sur le PC : du code en
production sans aucune sauvegarde. Le dossier ne contient **que les scripts** ; les données (CSV,
archives, `data/`) et la clé API restent dehors (`dunelogger/.gitignore`).

| Script | Rôle | Où il tourne |
|---|---|---|
| `dune_logger_all.py` | scrape l'API awoo.tools et alimente `dune_counts.csv` | serveur, cron `0 * * * *` |
| `dune_archiver.py` | déplace les vieilles lignes vers `history/*.csv.gz` | serveur, cron `0 3 * * 1` |
| `build_daily_summary.py` | produit les 3 fichiers agrégés lus par la page | serveur, cron `10 * * * *` |
| `recover_history.py` | récupération **ponctuelle** du 2026-09-05, déjà passée | **PC uniquement, jamais le serveur** |
| `diag_couverture.py` | sonde : combien de joueurs le collecteur ne voit pas | serveur, **à la main** |

#### ⚠ Deux angles morts du collecteur, tous deux SILENCIEUX

Constatés le **2026-09-21**, en comparant la page à SteamDB : le compte mondial de Steam a été
multiplié par ~4 sur la semaine (patch du 17-18 septembre), la courbe de la page par ~1,6 seulement.

1. **La whitelist `OFFICIAL_SERVERS` est figée** (extraite le 2026-05-14, revérifiée le 2026-07-05).
   Le filtre `matched = [b for b in battlegroups if b['displayName'] in OFFICIAL_SERVERS]` **n'alerte
   que dans un sens** : il prévient quand un serveur de la liste a disparu de l'API, jamais quand
   l'API renvoie un serveur que la liste ignore — celui-là est écarté sans un mot. Or un afflux de
   joueurs pousse l'éditeur à **rouvrir des mondes**, qui tombent alors dans ce trou : la courbe
   s'aplatit au moment précis où elle devrait monter. Même motif que le catalogue des jeux — une
   liste tenue à l'écart du code qui la remplit.
2. **`REGION_ID = "Europe"` est en dur**, sur **sept régions** existantes. L'Amérique du Nord en
   occupe trois à elle seule (US East / West / Central, ~40 mondes). Corollaire à ne pas oublier au
   moment de comparer : le pic 24 h de SteamDB est un pic **mondial**, atteint en soirée américaine,
   quand le pic de la page est **européen** — deux maxima qui ne tombent pas à la même heure.

Et une différence de nature, celle-là irréductible : **SteamDB compte les clients Steam qui ont le
jeu lancé** (menus, création de personnage, chargement, file d'attente), là où le collecteur lit
`activePlayers`, soit les joueurs **placés dans un sietch**. L'écart s'élargit mécaniquement pendant
un afflux, puisque les files d'attente grossissent. Ordre de grandeur relevé le 2026-09-21 :
dunestatus annonçait 4 131 joueurs en monde toutes régions confondues quand SteamDB affichait
7 103 clients — deux relevés non simultanés, à prendre comme un ordre de grandeur.

**Historique du ratio, lu dans le journal le 2026-09-21** — il raconte l'histoire mieux qu'un
raisonnement :

```
2026-06-24  87/227     avant : l'API renvoyait TOUT (officiels + privés + dev)
2026-07-05  87/94      serviceHostFilter=Official posé ce jour-là — pas une perte
2026-07-30  87/95
2026-09-01  87/96
2026-09-19  87/97      une seule entrée nouvelle pendant l'afflux
```

Donc **trois entrées apparues depuis juillet**, pas dix mondes rouverts en catastrophe : les sept
autres sont le dev/QA identifié à l'époque. À ~40 joueurs par monde au pic, le manque vaut **3 à 4 %**
— réel et permanent, mais il n'explique PAS un écart de croissance de 1,6× contre 4×. Une première
estimation à +11 % avait supposé, à tort, que les dix serveurs en trop étaient de vrais mondes.

⚠ **Comparer à un site tiers ne veut rien dire à n'importe quelle heure.** Relevé du 2026-09-21 :
la page affichait 301 joueurs à 05:00 UTC, dunestatus 930 pour l'Europe à 06:05 — sauf qu'à cette
heure-là la courbe remonte de son creux en pente raide (192 à 04:00, 301 à 05:00). Une heure d'écart
vaut un facteur deux. **La comparaison se fait à une heure de plateau (20 h-22 h locales) et à la
minute près**, sinon elle ne prouve rien.

En revanche elle déplace une hypothèse : **dunestatus mesure la même chose que le collecteur** (des
joueurs présents dans des mondes, lus dans le navigateur de serveurs, avec des capacités « 22 / 1500 »),
et non des clients Steam. Si l'écart se confirme à heure stable, ce n'est donc pas une différence de
nature entre les deux métriques — c'est un défaut de couverture.

`diag_couverture.py` répond en chiffres plutôt qu'en hypothèses : nombre de serveurs écartés en
silence, **joueurs qu'ils portent**, part de sous-estimation, et (avec `--regions`) les noms de
régions que l'API accepte. Elle imprime **toujours** le total Europe, même quand la whitelist est à
jour : c'est le seul chiffre comparable à dunestatus à la même minute, et sans lui « 0 perdu » ne
prouverait rien. Elle importe la whitelist et la clé du collecteur au lieu de les recopier,
n'écrit aucun CSV et ne modifie rien.

```bash
cd /home/dune && /home/dune/.venvs/dune_logger_env/bin/python diag_couverture.py --regions
```

⚠ `recover_history.py` ne doit pas être déployé : ses sources sont des chemins Windows locaux
(`J:\Download\Serveur\...`, copies éparpillées de l'ancien `dune_counts.csv`), il écrit dans un
dossier local à vérifier avant téléversement manuel, et le relancer réécrirait des mois d'archives.
Il est ici pour la **trace** de la reconstitution, pas pour resservir tel quel — ses chemins
codés en dur seraient à revoir.

⚠ La clé awoo n'est jamais en dur : `dune_logger_all.py` la lit dans `awoo_api_key.txt`, à créer à
la main à côté du script sur le serveur (gitignoré).

✅ **Vérifié le 2026-10-24 (empreintes md5 de `/home/dune/*.py`)** : les trois scripts lancés par
la crontab — `dune_logger_all.py`, `dune_archiver.py`, `build_daily_summary.py` — sont
**identiques** à ceux du dépôt, ainsi que `diag_couverture.py`. Le dépôt fait donc référence.

Versionnés le même jour, hors crontab : `fix_frozen_data.py` (outil de secours — détecte les
captures gelées d'un scraper banni, retire ces lignes et écrit une estimation à part dans
`dune_counts_estimated.csv` ; `python fix_frozen_data.py dune_counts.csv --dry-run` pour voir sans
écrire ; c'est lui qui a reconstitué la panne du 25 au 30 juin), `dune_logger_multi.py` (ancien
scraper Playwright de gaming.tools, remplacé par l'API awoo) et `analyze_dune.py` (petite analyse
pandas ponctuelle) — ces deux derniers identiques à ceux du serveur.

Présents sur le serveur seulement, hors crontab, jamais versionnés : `dune_logger.py`,
`dune_logger_simple.py`, `dune_logger_simple_v2.py`, `generate_storage.py` (anciennes versions
probables du scraper — à trancher).

> [!IMPORTANT]
> **Où vit la configuration nginx** (l'info manquait, elle a coûté un aller-retour) : la VM sert
> quatre sites. Celui du portail public est **`/etc/nginx/sites-enabled/havresgris`**
> (`server_name havresgris.ddns.net`, `root /srv/dune-map`, 443 + redirection 80, géré par Certbot).
> `/etc/nginx/sites-enabled/dune-map` sert le MÊME dossier sur le port 4040 en accès local ;
> `conf.d/resto.conf` et `sites-enabled/revise-api` sont d'autres projets, à ne pas toucher.
> Pour retrouver tout ça sans deviner : `sudo nginx -T | grep -E "^# configuration file|server_name|root "`.
> Rituel de modification : `sudo cp <fichier> /root/<fichier>.bak-<date>` → éditer →
> **`sudo nginx -t`** (tant qu'il n'est pas `successful`, le site tourne encore sur l'ancienne conf) →
> `sudo systemctl reload nginx` (pas `restart` : aucune coupure).

> [!IMPORTANT]
> **Compression des CSV — en place depuis le 2026-09-05.** `dune_counts.csv` (91,5 Mo) partait en clair
> à chaque ouverture de l'Œil du Mentat. Bloc ajouté dans `sites-enabled/havresgris` (server 443),
> entre `location ~* \.(js|css)$` et `location / ` :
> ```nginx
> location ~* \.csv$ {
>     default_type text/csv;
>     gzip on;
>     gzip_types text/csv;
>     gzip_comp_level 2;
>     gzip_vary on;
> }
> ```
> Mesuré : 91 520 261 → **7 953 610 octets** (11,5×). **`gzip_comp_level 2` et pas le défaut 6** : sur
> ce CSV très répétitif le niveau 2 compresse *mieux* que le 6 (2,56 Mo contre 2,66 sur un échantillon
> de 30 Mo) et 5× plus vite (0,04 s contre 0,20 s). Ne pas mettre `application/octet-stream` dans
> `gzip_types` au niveau global : ça compresserait aussi les 357 Mo de `models/*.glb` à chaque requête.
> Les `location ^~ /epice/data/ { deny all; }` restent prioritaires (préfixe `^~` > expression
> régulière), donc aucun CSV de données n'est exposé. Vérification (vrai GET, pas un HEAD — sur un
> HEAD nginx annonce la taille NON compressée et on croit à un échec) :
> `curl.exe -s -o NUL -D - -H "Accept-Encoding: gzip" https://havresgris.ddns.net/dune_counts.csv`
> ⚠ Ce n'est qu'un pansement réseau : le navigateur décompresse et parse toujours 2 millions de lignes.

> [!IMPORTANT]
> **`dune_archiver.py` ne détruit plus l'historique (réécrit le 2026-09-05).** L'ancienne version
> réécrivait `dune_counts.csv` en ne gardant que 30 jours, **sans sauvegarde** : tout le détail
> horaire par sietch antérieur disparaissait, il n'en restait qu'une moyenne journalière — trois mois
> de mesures y sont passés avant qu'on s'en aperçoive. Désormais l'ancien est **déplacé** dans
> `/srv/dune-map/history/dune_counts_AAAA-MM.csv.gz` (brut, horaire, par sietch, gzip ~11×,
> ~28 Mo pour 4 mois) : l'agrégation journalière n'est plus qu'un **cache recalculable**.
> `dune_counts_archive.csv` gagne deux colonnes **min/max** en 5e et 6e position (la 4e reste la
> moyenne → lignes anciennes et lecteur de la page toujours valides) : sans le max, tout pic de plus
> de 30 jours était mécaniquement sous-évalué dans la carte « pic 3 mois ».
> Le seuil est **arrondi à minuit UTC** : seules des journées COMPLÈTES sont archivées. Sans cet
> arrondi, le jour contenant le seuil partait à moitié (ex. 00:00-08:00) et son résumé était calculé
> sur les seules heures creuses → moyenne artificiellement basse, que le garde-fou anti-doublon
> empêchait ensuite de corriger. Le reliquat du jour attend simplement le passage suivant.
> Garde-fous : fichier d'état `history/.archived_until.json` (une relance après incident ne
> redéplace jamais les mêmes lignes — l'ancienne version faisait un `append` aveugle et dupliquait) ;
> la copie froide est **relue pour vérification avant** que `dune_counts.csv` ne soit touché ;
> réécriture **atomique** par `.tmp` + `os.replace`. Tester avec `--dry-run` (n'écrit rien).
> ⚠ `history/` est sous la racine web : c'est voulu (la future page ira y chercher l'historique
> à la demande), et ce sont des données de jeu publiques.

> [!IMPORTANT]
> **L'historique horaire détruit a été RÉCUPÉRÉ (2026-09-05).** Le détail que l'ancien archiveur
> avait réduit en moyennes journalières survivait dans plusieurs copies faites à d'autres fins :
> `Save/dune-map/` (audit prod du 09/08, couvre 04/07→09/08), `dunelogger/*.bak_20260705` (30/05→05/07)
> et `Carte Dune OK/` (04/05→21/05). `dunelogger/recover_history.py` les recolle, dédoublonne, et
> **écarte les captures GELÉES** (le scraper d'avant awoo rejouait la même page après un ban IP :
> 22 relevés identiques les 20-21/05, 164 du 24/06 au 01/07 — les réinjecter serait pire que le trou).
> Résultat : **1 799 relevés horaires** rendus, contre 88 points journaliers, soit 20× la résolution.
> Restent en moyenne seule : 21-29/05 (aucune sauvegarde) et 25-30/06 (gel, déjà reconstruit dans
> `dune_counts_estimated.csv`). Le résumé journalier est régénéré avec de vrais moy/min/max, en
> **conservant tel quel** les jours non retrouvés. Fichiers prêts dans `J:/Download/Serveur/Save/recovered-history/`.
> ⚠ Toute sauvegarde de `dune_counts.csv` est désormais précieuse : ne pas les supprimer.

> [!IMPORTANT]
> Outil **Retours de Soirée** (`epice/`) : copier `epice/config.example.php` → `epice/config.php` (clé Gemini, hors Git). `epice/data/` doit être inscriptible par PHP (`chmod 664 epice/data/*.json`, dossier `775`, propriétaire `dune:www-data`). Bloquer l'accès web direct au dossier de données dans la conf nginx :
> ```nginx
> location ^~ /epice/data/    { deny all; }
> location ^~ /v2/epice/data/ { deny all; }
> ```
> **Purge des posts de sortie** (`discord_sortie_cleanup.php`) : ajouter un cron (utilisateur `dune`) — supprime le message Discord d'une sortie 4h après sa fin, tous types confondus y compris épice (données conservées). Tester d'abord avec `--dry`. **⚠ Jamais installé en prod à ce jour** (crontab vide, log absent — vérifié le 2026-07-04) : c'est la vraie raison pour laquelle rien ne s'est jamais auto-supprimé, le code lui-même n'a pas de bug de ce côté.
> ```
> */15 * * * * php /srv/dune-map/epice/discord_sortie_cleanup.php >> /home/dune/data/sortie_cleanup.log 2>&1
> ```

> [!IMPORTANT]
> **Reset hebdomadaire du Hub Jeux** (`jeux/weekly_reset.php`) : ajouter un cron (utilisateur `dune`) — chaque mardi **05:00 UTC** (= 7h à Paris l'été, 6h l'hiver : le serveur tourne en UTC et on n'y touche pas, les resets carte/DD sont calés dessus), vide `jeux/data/scores_weekly.json` et poste l'annonce Discord (tempête de Coriolis). Tester d'abord avec `--dry`.
> ```
> 0 5 * * 2 php /srv/dune-map/jeux/weekly_reset.php >> /home/dune/data/weekly_reset.log 2>&1
> ```
> **Droits obligatoires** — `scores.json` ET `scores_weekly.json` doivent être en `664 dune:www-data` : le site (`www-data`) écrit les scores, le cron (`dune`) remet à zéro. Un fichier créé par PHP arrive en `644 www-data` → le cron ne peut plus le vider, et l'annonce Discord part quand même (panne silencieuse du 21/07/2026). Depuis, le script refuse de poster s'il ne peut pas écrire. Correction :
> ```
> sudo chown dune:www-data jeux/data/scores_weekly.json && sudo chmod 664 jeux/data/scores_weekly.json
> sudo chmod g+s jeux/data     # les nouveaux fichiers héritent du groupe www-data
> ```

> [!IMPORTANT]
> **Connexion Discord** (`discord_oauth_config.php`, hors Git) : copier `discord_oauth_config.example.php` → `discord_oauth_config.php` et renseigner `client_secret` + `bot_token` (le même que le bot Sorties). Déclarer la **Redirect URI** dans le portail Discord (OAuth2 → Redirects) à l'identique de `redirect_uri` (ex. `https://havresgris.ddns.net/discord_callback.php`). Le fichier `users_SECURE_9x.json` doit être `dune:www-data` en `664` (PHP écrit le mapping ; WinSCP doit pouvoir l'éditer). Amorçage : se connecter en admin via `sietch-tabr.html` (mot de passe), puis lancer l'import du mapping via `import_discord_map.php` **avant** d'ouvrir l'accès aux membres (sinon comptes-doublons). Procédure complète et bascule `/v2/` → racine : voir `DEPLOY_DISCORD_AUTH.md`.

Accéder ensuite à `index.html` via le navigateur.

---

## Responsive Mobile

Le site est adapté pour une consultation sur téléphone :
- Header fixe sur la carte (reste visible même après interaction avec Leaflet)
- Menu principal : cartes qui s'empilent en 2 colonnes (tablette) puis 1 colonne (mobile)
- Panneaux de la carte repositionnés et redimensionnés selon la largeur d'écran
- Tooltip sietch (Œil du Mentat) confiné dans les limites de l'écran
- Planificateur et colonnes de skills ajustés pour petits écrans

---

## Thème Visuel

Interface entièrement thématisée autour de l'univers de Dune :
- Palette désertique (or `#cda434`, sable `#f5deb3`, brun profond `#1a1007`)
- Fond atmosphérique `menu_bg.png` appliqué globalement via l'élément `html` (non affecté par l'animation `fade-in` du `body`)
- Filigrane semi-transparent du blason de guilde (`images/logoguilde.png`) sur toutes les pages
- Écran d'accueil (`index.html`) : bandeau `guilde.png` + bouton `enter_arrakis.png` avec `mix-blend-mode: screen` (supprime le fond noir sans retouche de l'image)
- Login : modale flottante avec glassmorphism (`backdrop-filter: blur`) et animation `floatIn` ; s'ouvre via URL hash `#login` (redirection `auth-guard.js` quand aucune session)
- Animations : fondu, lueur, vibration
- Design responsive adapté aux différentes tailles d'écran

### Refonte « Sable & Givre » (en cours, par lots)

Refonte graphique du portail en deux climats : **Sable** (Arrakis, or d'épice + bleu Ibad, **défaut**) et **Givre** (Fosse Polaire, glace + braise). Proposition, maquettes et plan des lots : `refonte/index.html` (maquettes `refonte/accueil.html`, `entree.html`, `optimiseur.html`, prompts des illustrations dans `refonte/prompts-images.md`, images dans `refonte/img/`).

**Décisions (2026-12-12)** : Syncopate (titres) / Inter (interface) / JetBrains Mono (chiffres) partout, **Cinzel réservée à la BD et aux chroniques** ; héros = illustrations générées ; thème **mémorisé par navigateur**, bascule en haut à droite, Sable par défaut ; menu en **familles + tuiles de tailles variables** ; encarts de l'accueil branchés sur **toutes les sorties planifiées par le bot** (activité, date, places — jamais de noms) ; le constructeur et le hub jeux suivent le thème, **sans toucher aux jeux ni aux scores**.

**Lot 1 — socle (livré dans le dépôt, aucune page ne l'utilise encore)**

| Fichier | Rôle |
|---|---|
| `hg-design.css` | Jetons des deux thèmes, polices, styles de base, composants `.hg-*` (en-tête, bascule, boutons, panneaux réticule, puces, champs, tuiles stat, palette Ctrl K, apparition au défilement) |
| `hg-design.js` | Thème appliqué avant le premier rendu (`localStorage` `hg-theme`, essai sans mémorisation par `?theme=givre`), bascule animée (View Transitions), touche T, particules sable/neige sur `<canvas id="hg-particles">`, inclinaison `.hg-tilt`, compteurs `[data-count]`, palette Ctrl K (liste `window.HG_PAGES`). Événement `hg:theme` à chaque bascule |
| `fonts/*.woff2` | Polices **auto-hébergées** (≈ 155 Ko, sous-ensemble latin, OFL — `fonts/LICENCES.txt`) : plus d'appel à Google Fonts pour les pages migrées |
| `dune-tip.js` | Lit les jetons `--hg-tip-*` du thème ; **repli sur ses couleurs historiques** quand la page n'a pas le socle |

**Migrer une page** (lots 2 à 6) : dans le `<head>`, `<link rel="stylesheet" href="hg-design.css"><script src="hg-design.js"></script>` (sans `defer`, sinon flash de thème ; `../` depuis un sous-dossier), puis `<body class="hg-page">`, puis réécrire le `<style>` de la page avec les jetons `var(--hg-…)`. La logique de la page ne change pas.

Pièges vérifiés en construisant le socle :
- **Inclure le socle ne change rien tant que la page n'a pas `class="hg-page"`** — vérifié élément par élément sur `menu.html` (77 éléments) et `optimiseur.html` (144) : aucune couleur, taille ou police modifiée. C'est ce qui permettra au lot 2 de poser l'en-tête commun sur des pages pas encore migrées.
- **Tous les jetons sont préfixés `--hg-`** : l'optimiseur et d'autres pages ont déjà leurs propres `--accent`, `--text`, `--surface`, `--line` ; des jetons non préfixés les écrasaient.
- **`color-scheme: dark` est réservé aux pages migrées** : posé sur `:root`, il changeait les couleurs par défaut des pages non migrées (texte noir → blanc, liens bleus).
- **Styles de base à spécificité nulle (`:where(.hg-page) a`)** : sans ça, la règle des liens battait celle des boutons `.hg-btn` (texte or sur bouton or). Et `::before`/`::after` ne sont **pas** permis *dans* `:where()` — la règle entière serait ignorée.
- **Touche T** : le constructeur s'en sert déjà (vue pleine). Une page qui utilise T pose `<html data-hg-keys="off">`.
- Dans le navigateur intégré à panneau masqué, les fondus `.hg-reveal` restent figés à mi-course : ce n'est pas un bug du socle (même cause que le `requestAnimationFrame` qui ne tourne pas).

**Lot 2 — en-tête commun (livré dans le dépôt)**

`hg-header.js` dessine le même en-tête partout : blason (doré ou givré selon le thème, `images/logoguilde_entete.webp` / `images/logoguilde_givre_entete.webp`, 11 Ko chacun), fil d'Ariane « Portail › page » (titre lu dans `pages.js` par la clé `data-page`), recherche rapide Ctrl K, bascule Sable/Givre, avatar vers Mon Compte. Les pages s'enchaînent avec un fondu court, l'en-tête restant en place (View Transitions entre documents ; sans support, changement de page normal).

Intégration (déjà faite sur 13 pages : menu, carte, métiers, Mon Compte, migration, missions, Œil du Mentat, chroniques, optimiseur, Fosse Polaire, constructeur, BD, hub jeux) :
```html
<link rel="stylesheet" href="hg-design.css">
<script src="hg-design.js"></script>
<script src="hg-header.js" data-page="optimiseur" data-sous-titre="…" defer></script>
…
<header data-hg-header> …ancien en-tête, laissé tel quel… </header>
```
- **Greffe dans un Shadow DOM** attaché à l'ancien `<header>` : la page garde la place, la hauteur et les règles mobiles de son en-tête (la carte reste à 50 px, 45 px sur mobile ; son sélecteur Hagga/Deep Desert ne bouge pas), et les styles globaux d'une page (`button {…}`, `a {…}`) n'abîment pas l'en-tête. L'ancien contenu reste dans le document, non affiché : les scripts qui le lisent marchent toujours.
- Un élément de l'ancien en-tête marqué **`data-hg-garder`** reste visible dans la zone d'actions (ex. « Synthèse Regroupement » de l'Œil du Mentat). Les boutons « Retour Menu » disparaissent : le blason et « Portail » y mènent.
- **Palette Ctrl K** : mêmes règles que le menu (admin = tout ; joueur = pages ouvertes ou accordées nominativement, « en travaux » grisées, « pas active » absentes ; `save.php` `getSettings`).
- Le bouton admin « Aperçu joueur » d'`auth-guard.js` est inchangé (en bas à gauche).
- **Familles dans l'en-tête** (comme sur la maquette) : Explorer, Bâtir, La guilde, Détente, chacune avec un menu déroulant de ses pages (icône, titre, description), lues dans `pages.js` par le champ `groupe` — une page ajoutée au registre y apparaît seule, dans le même ordre que sur l'accueil. Mêmes droits que la palette Ctrl K (« en travaux » grisée, « pas active » absente). La famille de la page courante est en couleur d'accent, la page elle-même marquée dans le menu. Ouverture au survol (souris) ou au clic ; clavier : Flèche bas ouvre et parcourt, Échap referme. Place : sous 1 400 px la recherche se réduit à sa loupe et le nom du compte disparaît, entre 1 100 et 1 280 px le fil d'Ariane cède la place aux familles, sous 1 100 px les familles disparaissent (palette Ctrl K et tuiles de l'accueil). Une page qui garde un bouton dans l'en-tête (`data-hg-garder`, analytics) bascule plus tôt (1 500 / 1 240 px). Contrôlé sans débordement sur les 18 pages de 1 110 à 1 920 px.
- **Avatar du compte** : `account_api.php` enregistre un chemin RELATIF (`avatars/u_…jpg` ou un avatar préréglé de `avatars/`), pas une URL. L'en-tête le préfixe de la racine du site (il marche ainsi depuis `jeux/`, `epice/`, `bd/`) ; les URL `https://` passent telles quelles ; tout autre valeur (`..`, guillemets) retombe sur l'initiale. Corrigé le 2026-12-12 : la première version n'acceptait que `https://` et montrait l'initiale à tout le monde.
- Pages **sans** `<header>` (plans, débrief, tournois) : pas encore d'en-tête commun, il sera posé avec leur refonte (lots 4-5) — un en-tête ajouté décalerait leur mise en page.

Pièges du lot 2 :
- **Une règle du socle écrite `[data-theme="givre"] .x` ne traverse pas le Shadow DOM** : l'en-tête recopie l'attribut `data-theme` sur son hôte et la réécrit en `:host([data-theme="givre"]) .x` (pastille de la bascule, blason). Toute nouvelle règle de ce genre utilisée dans l'en-tête doit être doublée.
- **`dune-tip.js` ne voit pas les `data-tip` dans le Shadow DOM** (délégation sur `document`) : l'en-tête met des `aria-label`, pas d'infobulle.
- **Hauteur dictée par le contenu** (BD, hub : `h1` + boutons) : une fois le contenu masqué, l'en-tête s'effondrerait. `hg-header.js` compare la hauteur avant/après et pose un `min-height` seulement dans ce cas (pour ne pas bloquer la règle mobile 45 px de la carte).
- La bascule de thème anime son cercle sous `html.hg-vt-theme` ; sans cette classe, la même View Transition servirait de fondu entre pages.

Fichiers du lot 2 : `hg-header.js` (nouveau), `hg-design.css`, `hg-design.js`, `images/logoguilde_entete.webp`, `images/logoguilde_givre_entete.webp`, et les 13 pages ci-dessus (`bd/aventures.html`, `jeux/hub.html` compris).

**Lot 3 — accueil et écran d'entrée (livré dans le dépôt)**

- **`menu.html` réécrit** sur le modèle de la maquette : héros illustré (une scène par thème, version 9:16 en portrait), trois encarts, tuiles rangées en **familles** (Explorer, Bâtir & s'équiper, La guilde, Détente) avec des **tailles variables**, pied « Le Discord reste notre QG » (Mon compte, Déconnexion). Mêmes règles d'accès que l'ancien menu (admin = tout, état signalé par un badge ; joueur : « en travaux » grisée non cliquable, « pas active » absente), **plus** l'accès nominatif : une page accordée à un joueur depuis Mon Compte lui apparaît ouverte, comme dans `page-guard.js` et la palette Ctrl K. Pastilles « N à valider » (champ `badge`) inchangées.
- **`pages.js`** : deux champs `groupe` (famille) et `taille` (« colonnes x rangées » sur 12, ex. `"7x2"`), documentés en tête du fichier. Une page sans `groupe` tombe dans « Et aussi » en fin d'accueil. L'ordre dans une famille est celui du fichier : choisir les tailles pour que la grille se remplisse. La Fosse Polaire a une vignette plus grande (`images/accueil/tuile_polarcap.webp`, tirée de sa carte).
- **Encarts branchés sur du réel** :
  - *Tempête de Coriolis* : décompte jusqu'au mardi 05:00 UTC (reset du Hub Jeux ; texte « mardi à l'aube », comme le hub).
  - *Prochaine sortie* : `epice/data-api.php?action=agenda` (membre connecté). Toutes les activités ouvertes du bot (épice dans `debriefs.json`, le reste dans `discord_sorties.json`) non terminées (fin = début + durée, 4 h par défaut comme la purge), triées. Renvoie l'activité (libellé + icône), le **titre de l'annonce** (déjà public sur Discord, coupé à 90 caractères par regex UTF-8 — pas de mbstring sur ce serveur), l'horaire, un *nombre* d'inscrits et le **lien vers l'annonce** (`discord.com/channels/guilde/salon/message`, seulement si le bot a posté le message). **Jamais de nom** : ni organisateur, ni inscrits. L'encart montre la plus proche (titre, activité, horaire, inscrits) et devient un lien vers son annonce ; « + N autres sorties prévues » liste les suivantes au survol, une par ligne (`data-tip-large`). Les libellés sont relus dans le bloc `SORTIE_TYPES` de `discord_sortie.php` (le bot ne peut pas être inclus : il traite une requête Discord dès son chargement) ; une activité inconnue garde un libellé générique.
  - *Désert Profond* : semaine en cours + fraîcheur réelle de la carte (date `Last-Modified` de `deep_desert.jpg`) ; l'encart ouvre `map.html?carte=dd`.
- Tuile **Hub Jeux** : bande défilante des vignettes `jeux/img/thumb_<id>.jpg`, liste lue dans `jeux/scores_api.php?action=games` (le catalogue `games_catalog.php` reste la source unique) ; repli sur l'ancienne vignette si l'appel échoue.
- **`index.html` réécrit** : porte du sietch (Sable) / de la Fosse (Givre), blason qui respire, bascule de thème, connexion Discord dans un panneau (`discord_login.php` inchangé, `#login` l'ouvre toujours, Échap/clic dehors la ferme). Le code mort de l'ancienne connexion par mot de passe est retiré (elle vit sur `sietch-tabr.html`). `guilde.png`, `enter_arrakis.png` et `menu_bg.png` ne servent plus à ces deux pages (laissés sur le serveur).
- **Revoir la porte** : en bas de l'accueil, « Revenir au seuil du sietch » (Sable) / « Revenir à la porte des glaces » (Givre), avec le blason du thème, mène à `index.html?porte`. Ce paramètre empêche le renvoi automatique d'un membre connecté vers l'accueil ; « Entrer » le ramène alors droit à l'accueil, sans reconnexion. Sans `?porte`, un membre connecté est toujours renvoyé à l'accueil.
- **`dune-tip.js`** : attribut facultatif `data-tip-large` (infobulle de 480 px au lieu de 320) pour une liste dont chaque ligne doit tenir sur une ligne.
- **Socle** : `HG.scan(conteneur)` dans `hg-design.js` — à appeler après avoir injecté du HTML contenant des `.hg-reveal` / `.hg-tilt` (sinon ces éléments restent invisibles : l'apparition progressive ne voit que ce qui existe au chargement). Bascule de thème pendant le fondu d'arrivée d'une page : promesse interceptée, thème appliqué quand même.

Pièges du lot 3 :
- Contenu rendu après un `fetch` + classe `.hg-reveal` = invisible sans `HG.scan()`.
- Encart en demi-largeur : la valeur en police mono 1,55 rem ne tient qu'une douzaine de caractères (« Dim. 21 h » oui, « Dim. 13 déc. · 21 h » non) — le détail va dans la ligne du dessous.
- Tuiles sur mobile : hauteur fixe + texte long = titre sur l'icône ; elles prennent la hauteur de leur texte sous 620 px.
- Pas d'effet tracé en SVG par-dessus l'illustration du héros s'il doit suivre un relief de l'image : la « trace du ver » de la maquette (trait clair qui glissait sur la crête des dunes) ne collait pas à la vraie crête et se lisait comme un bug ; retirée le 2026-12-12. Les halos et la brume qui dérive, sans forme précise, restent.
- Un effet animé posé sur une illustration doit CONTRASTER avec elle : le halo du soleil (orange sur ciel orange, centre clair sur un disque déjà blanc) et la brume (couleur du sable à 28 %) tournaient bien mais ne se voyaient pas. Halo en `mix-blend-mode: screen` et respiration plus ample (opacité 0,4 ↔ 1, échelle 0,88 ↔ 1, 6 s), brume plus claire (#ffd6a0 à 55 %).
- Brume en boucle sans « saut » : chaque nappe part entièrement hors champ à gauche (x ≤ −1500, flou compris) et ressort entièrement à droite (course de 3 800 unités), avec un fondu à l'entrée et à la sortie. Quatre nappes, deux par niveau décalées d'une demi-période (34 s et 48 s) : il y en a toujours au moins deux à l'écran, la suivante arrive avant que la précédente ait fini de partir.
- Basculer un texte selon le thème sans toucher au `display` de l'élément : `:root:not([data-theme="givre"]) .t-givre, [data-theme="givre"] .t-sable { display:none !important }` (un `display:inline` casserait un bouton `inline-flex`).
- Porte (`index.html`) sur téléphone : sous 620 px, le bloc `.content` s'étire sur toute la largeur et toute la hauteur et, venant après dans le DOM, recouvrait la bascule Sable/Givre (le doigt touchait le texte, pas le bouton). `.top` porte désormais `z-index: 2`. À contrôler par `elementFromPoint` au centre de chaque bouton, pas à l'œil : la bascule restait visible.

Fichiers du lot 3 : `menu.html`, `index.html`, `pages.js`, `hg-design.js`, `dune-tip.js`, `epice/data-api.php`, dossier `images/accueil/` (9 fichiers `.webp`).

**Lot 4 — outils de consultation (livré dans le dépôt)**

Sept pages passent au thème : `optimiseur.html`, `account.html` (Mon Compte), `migration.html`, `dune_chronologie.html` (Chroniques), `skills.html` (Métiers, via `skills.css` et `skills_additions.css`), `polarcap.html` (Fosse Polaire) et `plans.html` (Plans manquants). **Seul le style change** : aucune ligne de logique touchée.

- **Méthode** : chaque page garde ses noms de variables (`--or-vif`, `--brun-bordure`, `--accent`…) — le script s'en sert — mais leurs valeurs pointent désormais sur les jetons `--hg-*` ; les couleurs écrites en dur (or, brun, beige, gris) sont remplacées par les jetons équivalents. `<body class="hg-page">` + `<div class="hg-backdrop">` donnent le fond d'ambiance (sans particules : ce sont des outils).
- **Restent fixes exprès** : couleurs de rareté du jeu (Unique or, Légendaire violet…), légende de la carte de migration (impératif / souhait / refusé), teintes « glace » de la Fosse Polaire (elles disent le froid, pas le thème), couleurs de chapitre des Chroniques, seuils vert/or/rouge calculés par `skills.js`.
- **Polices** : Syncopate remplace Cinzel pour les titres, avec des tailles revues (elle est bien plus large) ; les chiffres passent en mono. **Chroniques : Cinzel gardée** (décision du 2026-12-12, comme la BD). Les boutons d'onglets de Métiers passent en police d'interface, en capitales (en Syncopate, ils s'empilaient sur mobile).
- **Socle** (`hg-design.css`) : une page migrée qui charge encore `style.css` perd la photo de fond, le voile et le filigrane du blason de ce fichier (`body.hg-page::before/::after` neutralisés, corps transparent pour laisser voir `.hg-backdrop`). Le motif de courbes de niveau du fond d'ambiance est retiré (jugé malheureux au défilement) : restent le dégradé et le grain.
- **Plans manquants** reçoit enfin le socle et l'en-tête commun (`<header data-hg-header class="hg-header-cree">`, titre via `data-titre`), à la place de sa barre « ← Portail ».
- Caches : `skills.css?v=17`, `skills_additions.css?v=2`.

Pièges du lot 4 :
- Un fond posé sur `body` se peint **par-dessus** un enfant `position:fixed` en `z-index` négatif : il faut un corps transparent pour voir `.hg-backdrop`.
- `color-mix(in srgb, var(--hg-line-strong) 70%, transparent)` remplace un brun opaque par un liseré qui suit le thème ; ne pas s'en servir comme fond d'un élément collant (`position:sticky`), qui doit rester opaque (`var(--hg-bg-1)`).
- La vue 3D de la Fosse Polaire ne s'anime pas dans le navigateur intégré de l'éditeur (pas de `requestAnimationFrame`) : vérifier en vue 2D ou dans un vrai navigateur.

Fichiers du lot 4 : `optimiseur.html`, `account.html`, `migration.html`, `dune_chronologie.html`, `skills.html`, `skills.css`, `skills_additions.css`, `polarcap.html`, `plans.html`, `hg-design.css`.

**Lot 5 — outils lourds (livré dans le dépôt)**

Même méthode qu'au lot 4 (noms de variables gardés, valeurs sur les jetons `--hg-*`, couleurs en dur remplacées), sur : `epice/debrief.html`, `epice/tournois.html`, `epice/orga-aide.html`, `epice/paris-aide.html`, `bd/aventures.html`, `dune_analytics.html` (Œil du Mentat), `map.html`, `base_planner.html`.

- **Pages épice** : elles reçoivent enfin le socle et l'en-tête commun (créé au-dessus de leur barre). Leur barre `.nav` devient la sous-barre d'onglets, collée sous l'en-tête (`top: var(--hg-header-h)`) ; nom de guilde et titre y sont masqués (le fil d'Ariane les donne), le lien retour reste. Les onglets passent à la ligne sur mobile (avant, ils débordaient de l'écran). L'or, l'argent et le bronze du podium restent fixes.
- **BD** : Cinzel gardée (décision du 2026-12-12), couleurs au thème, l'ancienne photo de fond (`menu_bg.png`) laisse place au fond d'ambiance.
- **Œil du Mentat** : Plotly ne lit pas les `var()` → `hgPeindreGraphes()` recopie les jetons (`getPropertyValue('--hg-…')`) dans `cTheme`, `pLayout` et `steamDbXaxis`, et l'événement `hg:theme` (émis par `hg-design.js` à chaque bascule) redessine les graphiques (`updateDashboard()` + `updateMigrationView()`). Barres par défaut en `--hg-text-2`, mise en avant en `--hg-accent`, carte de chaleur du `--hg-text-3` à l'accent. La palette des serveurs de la vue migration reste fixe (identité des courbes).
- **Carte** : couleurs au thème ; les teintes « glace » de la Fosse Polaire et les marqueurs restent fixes. La carte charge encore `style.css` (feuille commune à d'autres pages, laissée intacte) : ses couleurs en dur (onglets de carte, cadre, panneau admin, liste des joueurs, minuteur de tempête, popups et infobulles Leaflet) sont reprises au thème dans le `<style>` de `map.html`.
- **Constructeur 3D** : toute l'interface (palette, onglets, barres, panneaux) suit le thème. La scène aussi : `SCENE_THEMES` dans `base_planner.js` donne fond, brouillard, sol, grille, bordure du fief, fantôme de pose et lumières pour Sable et Givre ; `appliquerThemeScene()` les repeint à l'événement `hg:theme` et redessine fief et grille. Les couleurs de faction des pièces et de stabilité restent fixes (données du jeu). Cache monté à `base_planner.js?v=lot55theme`. L'édition publique autonome n'a pas de thème : elle reste en Sable.
- **Débrief** : la note en cristaux (formulaire joueur et petites notes de la liste) suit le thème ; les couleurs du texte proposées par l'éditeur du manuel de combat restent fixes (elles sont enregistrées dans le contenu).

Pièges du lot 5 :
- `typeof x === 'undefined'` **lève** une `ReferenceError` sur un `const`/`let` pas encore initialisé (zone morte temporelle) : l'appel de `hgPeindreGraphes()` avant la déclaration de `pLayout` arrêtait tout le script, et la page restait sur « Lecture des archives… ». Garde : `try { pLayout; } catch (e) { return; }`.
- Plotly exige des couleurs littérales : un `color-mix()` calculé par le navigateur revient en `color(srgb …)`, que Plotly ne comprend pas. Ne lui passer que des jetons simples (hex ou rgba).

Fichiers du lot 5 : `epice/debrief.html`, `epice/tournois.html`, `epice/orga-aide.html`, `epice/paris-aide.html`, `bd/aventures.html`, `dune_analytics.html`, `map.html`, `base_planner.html`, `base_planner.js`.

**Lot 6 — hub jeux (livré dans le dépôt)**

`jeux/hub.html` passe sur le socle (`body.hg-page`, fond commun, jetons `--hg-*`) : tête de page « Hub jeux » en Syncopate, grille de jeux en cartes (vignette 16/9, record en pied de carte), classement en panneau avec pastilles Semaine / Hall of Fame et filtres par jeu, scores en police de données. Le fond `menu_bg.png` et son voile ne sont plus utilisés sur cette page.

- Rien ne change dans les jeux, leurs vignettes peintes, les scores ni `scores_api.php` : seule la feuille de la page et trois bouts de gabarit (tête de page, lignes vides du classement, bouton de retour) bougent. Le script du hub est intact.
- Sur mobile, une carte par ligne et la colonne « Jeu » du classement masquée.

Fichier du lot 6 : `jeux/hub.html`.

**Optimiseur « façon maquette » (livré dans le dépôt)**

La mise en page de `optimiseur.html` reprend la maquette `refonte/optimiseur.html` ; le calcul ne change pas (mêmes fonctions, même build enregistré, même lien de partage).

- **Arsenal (colonne de gauche)** : c'est le sélecteur d'objets d'avant, ancré en permanence au lieu de s'ouvrir en fenêtre. Ses pastilles disent quel emplacement il vise (Principale, Secondaire, Tête… Pieds) ; il garde le comparateur Δ, le ★ « meilleur de sa catégorie », les tris et filtres, et gagne des pastilles de catégorie (les mêmes classes que les groupes du comparateur, qui remplacent le filtre « Type »). Cliquer un objet l'équipe dans l'emplacement visé.
- **Fiche d'arme (centre)** : arme principale ou secondaire (onglets), grande icône, rareté, tier, type de dégâts, grade, DPS optimisé / à la tête / tirs pour tuer, six tuiles dont la barre place l'arme parmi celles de sa catégorie au même grade (comparer le comparable), puis ses augments.
- **Tenue** : les cinq pièces en vignettes (armure au grade choisi, ★/▲, grade, augments sertis) ; cliquer une pièce fait viser l'arsenal sur cet emplacement. Les augments de la tenue s'affichent dessous, pièce par pièce.
- **Bilan défensif (droite)** : armure et réduction, protections froid/chaleur, PV max, durabilité, puis les réductions par type en barres empilées pièce par pièce (augments hachurés). Les PV effectifs restent en mode Expert.
- **Réglages de calcul** (PvE/PvP, tirs à la tête, perso, cible) : une barre sous le titre. Détail des dégâts, recette, capacités, profil, suggestions et arbre de contributions passent sous la mise en page principale.
- Les capacités et les augments se choisissent toujours dans une fenêtre : le même sélecteur y est déplacé le temps du choix, puis revient dans l'arsenal (`pickerToOverlay()` / `closePicker()`).
- Les anciens repères `defense-dr`, `m-dpsopt` et `m-dps` restent dans la page, masqués : le script les remplit encore, la fiche d'arme et le bilan les remplacent à l'écran.
- Changer d'objet dans un emplacement (arsenal) vide ses augments : ils appartenaient à l'objet remplacé. Rééquiper le même objet les garde. Seules les variantes d'un build type gardent les augments de tenue du conseil.
- Le panneau « Augments de la tenue » suit la pièce cliquée, même vide (« emplacement vide ») : il ne montre jamais les augments d'une autre pièce à sa place. Le résumé d'un augment (mode Simple) affiche son bénéfice, pas la pénalité listée en premier (volume ×1,5, petite réduction perdue) ; le détail complet reste au survol et en mode Expert.
- Piège : sur mobile, une grille en `1fr` prend la largeur minimale de son contenu (528 px pour un écran de 375) ; il faut `minmax(0,1fr)` et `min-width:0` sur les colonnes.

**Builds de la guilde dans l'optimiseur (livré dans le dépôt)**

Une barre « Builds de la guilde » en haut de l'optimiseur, rangée par onglets (fermés par défaut, la page est déjà chargée) : **Débuter**, **PvE**, **PvP**, **Armes PvP**, **Donjons**, **Tier lists**. Elle sert de point de départ aux débutants.

- **Source** : les conseils du fil Discord « Équipements et builds » (conseils de Galatea) et les deux tier lists PvP de l'Académie (Fenros). Les deux sont crédités dans la page.
- **Données** : `optimiseur_builds.json`, **généré** par `node tools/build_builds_types.js`. Le script écrit les conseils par leur nom tel qu'il apparaît dans le jeu et les relie aux identifiants de `stuff_data.json` / `stuff_skills.json` ; un nom introuvable ou ambigu arrête le script. Quand la méta change : modifier les listes du script, le relancer, envoyer le JSON. Deux noms des tier lists n'ont pas d'équivalent exact (« Dégâts (toutes les armes) », « Maître des airs ») : ils restent affichés en texte, sans lien.
- **Charger un build** pose une référence (`BUILD.ref`, gardée dans le lien de partage). Un bandeau compare alors le build en cours à cette référence : armure, réduction, DPS des deux armes, et les résistances qui ont bougé, avec l'écart entre parenthèses. Les variantes du conseil (autre arme, autre pièce, autre ensemble, autres augments de tenue, autre capacité) se changent en un clic. « Revenir au build type », « Reprendre mon build » (le build personnel est mis de côté avant le chargement, clé `stuffBuildPerso`) et « Fermer » (garder le build sans comparaison).
- Les builds PvP passent le calcul en mode PvP (×0,4), les builds PvE en PvE ; les autres réglages de calcul restent ceux du joueur. Les deux côtés de la comparaison sont calculés avec les mêmes réglages.
- **Armes PvP** : chaque arme conseillée avec ses augments ; « Arme 1 » / « Arme 2 » ne remplace que cette arme. Les augments marqués « (-) » dans le conseil sont en pointillés (optionnels). Les armes d'orni sont listées en texte (hors optimiseur).
- **Donjons** : ce qu'on récupère dans chaque donjon pour s'équiper (mods d'armes, augments de corps à corps et de vêtements). Rien à charger, survol pour le détail.
- **Tier lists** : les quatre colonnes (armes à distance, compétences, techniques, passifs). Les rangs apparaissent aussi en badge dans le sélecteur, à côté des noms.
- **Infobulles** (partout dans l'optimiseur) : l'image de l'objet ou de la capacité en tête (vignette large pour les armes), sa rareté et son tier, et son rang dans la tier list PvP s'il en a un.
- Le build de l'optimiseur n'a que deux armes : pour le build PvP distance (deux armes à distance + des lames), les lames sont citées dans les conseils.
- Quelques augments sont repris d'une arme de la même famille quand le conseil n'en donnait pas (GRDA 44, Éclateur, Fusil à foudre « full dégâts ») ; c'est dit au survol de l'arme.


Déploiement du lot 1 : envoyer `hg-design.css`, `hg-design.js`, `fonts/` (5 fichiers + `LICENCES.txt`) et `dune-tip.js`, dans `/v2` puis à la racine. Les maquettes `refonte/` (avec `refonte/img/*.webp`, sans les `.png`) peuvent suivre dans `/v2/refonte/` pour avis de la guilde.

**Troisième thème « Cendre » (2026-12-16, proposé en patch par une conversation Claude, intégré avec réglages, PAS ENCORE DÉPLOYÉ)**

Ajouté pour la sortie de *Dune : Troisième partie* : l'Empire après la guerre sainte. Dunes de basalte noir, ciel de cendre, soleil blanc os cerclé de cramoisi. Accent **os** (`#d9cfbd`, presque sans couleur), signal **cramoisi** (`#d8243a`, la seule couleur vive), grain plus fort (`--hg-grain: .11`, clin d'œil à la pellicule 65 mm du film). Sable reste le thème par défaut.

- **Socle** : `[data-theme="cendre"]` dans `hg-design.css` (section 3 bis), mêmes jetons que Sable et Givre. `hg-design.js` connaît les trois thèmes (`THEMES`, aussi exposé en `HG.themes`) ; une valeur inconnue dans `localStorage` ou `?theme=` retombe sur Sable. **La touche T fait tourner Sable → Givre → Cendre.** `?theme=cendre` pour un essai sans mémorisation.
- **Particules** : paillettes de cendre qui tombent de biais en vrillant, et ~6 % de braises cramoisies qui montent en vacillant. Densité plus faible que Sable (1 pour 11 000 px²).
- **Bascule** : trois positions. Le curseur prend sa largeur du nombre de boutons (`--n`, mis à 3 par `:has(> :nth-child(3))`) : une bascule restée à deux boutons sur une page oubliée garde un curseur juste. En-tête (`hg-header.js`) : troisième bouton « Cendre » (icône soleil sur l'horizon), règle `:host([data-theme="cendre"])` pour le curseur, blason `images/logoguilde_cendre_entete.webp`.
- **Textes par thème** (`index.html`, `menu.html`) : la règle devient « un élément reste visible s'il porte la classe du thème courant ». Un même élément peut servir à deux thèmes (`class="t-sable t-cendre"` sur le bouton « Ouvrir la carte »). Toute page qui ajoute un `.t-sable` doit penser au `.t-cendre`, sinon le texte disparaît en Cendre.
- **Images** (générées avec ChatGPT, prompts dans la conversation du 2026-12-16, mêmes règles que `refonte/prompts-images.md`) : `images/accueil/hero_cendre.webp` (1914 × 822), `hero_cendre_mobile.webp` (941 × 1672), `entree_cendre.webp` (1983 × 793), `blason_cendre.webp` (480 × 320), `images/logoguilde_cendre_entete.webp` (240 × 160). Lueurs animées calées dans le repère des images : soleil (1631, 322) à l'accueil, (470, 1210) en mobile, porte (1702, 600) à l'entrée.
- **Réglages à l'intégration** (relecture du patch sur le rendu réel) :
  - Luminosité : Cendre n'est PAS plus sombre que Sable, il le paraît faute de couleur. Luminosité moyenne des captures Sable / Cendre : accueil 41,7 / 40,1, porte 42,4 / 38,2, optimiseur 23,4 / 26,9.
  - Contrastes sur `bg-1` : `--hg-text-3` passé de `#6c665f` (3,4:1) à `#78726a` (4,1:1, Sable 3,8) ; `--hg-signal` de `#d8243a` (3,9:1) à `#ef4155` (5,2:1), car le rouge sert aussi de couleur de texte (étiquettes de famille d'arme, « Partager le build », notes B des tier lists).
  - Vignettes en vrai noir et blanc (`grayscale(1)`, sans voile) : `grayscale(.85)` + voile cramoisi donnait un sépia mauve sur les photos des tuiles. Le rouge reste réservé aux signaux, comme sur l'affiche du film.
  - Texte : « L'Empire de Muad'Dib » retiré de l'accueil. Dans Dune Awakening, Paul n'est jamais né : le portail suit le lore du jeu, le film n'apporte que l'ambiance.
  - En-tête : avec trois boutons, la bascule faisait déborder l'en-tête des pages qui gardent un bouton à elles (`data-hg-garder`, l'Œil du Mentat : 36 px à 1 290 px, 91 px à 1 440 px). Ces pages passent la bascule en icônes seules sous 1 600 px. Contrôlé sur 14 pages de 1 110 à 1 920 px (84 cas, aucun débordement).
  - Au passage : le bouton « Synthèse Regroupement » de l'Œil du Mentat avait un fond brun fixe (`#443311`), doré dans tous les thèmes ; il suit maintenant l'accent du thème.
  - Images trop compressées : `hero_cendre`, `hero_cendre_mobile` et `entree_cendre` avaient été encodées vers la qualité 80 (0,1 à 0,2 bit/pixel, contre 0,3 à 0,6 pour Sable et Givre). Sur des images sombres et granuleuses, WebP lisse le grain en premier : le grain « pellicule » disparaissait et le halo rouge faisait des taches. Réencodées depuis les originaux ChatGPT en **qualité 88** (`method=6`) : 44, 29 et 75 Ko, quasi identiques à l'original au zoom. Règle pour les illustrations à grain : qualité 88 au moins, vérifier au zoom ×2. Blasons inchangés (déjà propres).
  - Reste à savoir : l'accent os est presque la couleur du texte (1,3:1, comme Givre, mais sans écart de teinte), un élément sélectionné se distingue moins qu'en Sable. Accepté : c'est l'identité d'un thème presque sans couleur.
- **Non traité** : le constructeur 3D (`SCENE_THEMES` de `base_planner.js`) n'a pas de scène Cendre et retombe sur Sable ; l'ajouter impose de remonter le `?v=lotXX` partout (piège 5 d'`AGENTS.md`). `optimiseur.html` n'a de règle propre qu'au Givre (protection froid), rien à faire.

Déploiement : `hg-design.css`, `hg-design.js`, `hg-header.js`, `index.html`, `menu.html`, les 4 images de `images/accueil/` et `images/logoguilde_cendre_entete.webp`, dans `/v2` d'abord. Ctrl+F5 : les trois scripts du socle sont en cache.

---

## Diagnostiquer les pannes « le bot n'a pas répondu à temps »

Trois sondes, dans `tools/`. Elles **ne modifient rien** : elles mesurent, chacune un
segment différent de la chaîne. Ensemble, elles ne laissent aucun maillon aveugle.
Aucune n'est déployée par git — `tools/` ne part pas sur le serveur, il faut les envoyer
par WinSCP puis `sed -i 's/\r$//' fichier && chmod +x fichier`.

| Sonde | Où l'installer | Ce qu'elle répond |
|---|---|---|
| `surveille_ddns.sh` | la VM, cron `*/2 * * * *` | le nom public pointe-t-il encore vers la box ? |
| `sonde_externe.sh` | une machine **hors** du réseau de la box | le serveur est-il joignable depuis Internet ? |
| `sonde_handshake.sh` | la VM, `sudo nohup … &` | combien de poignées de main TCP échouent, et quand ? |

`surveille_ddns.sh` compare l'IP publique réelle à ce que le nom renvoie **vu d'un
résolveur public** — le cache local répondrait juste même quand le reste du monde a
l'ancienne adresse. Quatre méthodes en cascade (`dig`, `nslookup`, `host`, puis
DNS-over-HTTPS) parce que la VM n'a ni `dig` ni `nslookup`, et que le port 53 sortant
peut être filtré. La méthode retenue est notée entre parenthèses sur chaque ligne `ok`.

`sonde_externe.sh` demande une connexion **neuve** à chaque passage, comme Discord quand
il revient après une pause, et attend un **401** — la bonne réponse du dispatcher à une
requête sans signature, donc un test de bout en bout.

`sonde_handshake.sh` écrit une ligne par minute : `syn=… synack=… retrans=…`. Un SYN-ACK
**retransmis** signifie que notre réponse n'a pas été accusée : poignée de main en échec.
Sur une nuit, on obtient une courbe au lieu d'une anecdote.

**Les journaux Discord sont dans `epice/data/`**, pas à la racine : c'est le seul dossier
dont on soit sûr qu'il est accessible en écriture à www-data. Ils horodatent en **UTC**.
⚠ L'écriture y est préfixée d'un `@` : un défaut de droits rendrait le journal muet
**sans aucun signe**, donc « rien dans le journal » ne prouve rien tant qu'on n'a pas
vérifié que l'écriture passe.

---

## Licence

Voir le fichier [LICENSE](LICENSE).
