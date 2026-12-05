# Brise-Glace — édition guilde 1.0 — livraison /v2

Préparé le 2026-12-04 dans le worktree `datamine-game-update-b8d94f`. **Rien n'est commité, rien
n'est déployé.** Main et production non modifiés.

## Fichiers à envoyer sur /v2 (avec leur arborescence)

Nouveaux fichiers, sans risque (personne ne les utilise encore) :

- `jeux/brise_glace_engine.js`
- `jeux/brise_glace_view.js`
- `jeux/brise_glace.js`
- `jeux/img/brise_glace/` — tout le dossier : 10 icônes `.webp` (multi, chauffe, large, tailleray, thermique, froidvif, vie, glace, chromium, isotope) **et les 2 images peintes** `buggy.webp`, `fond.webp` (~59 Ko à elles deux). Si un `blocs.webp` traîne d'un envoi précédent, il n'est plus utilisé
- `jeux/img/thumb_brise_glace.jpg` — vignette du hub (125 Ko)
- `jeux/brise_glace.html` — **en dernier**, après les JS et les icônes

Fichiers partagés, à **comparer avant de remplacer** (ils viennent du dépôt, pas d'une copie de /v2) :

- `jeux/games_catalog.php` — seul ajout : l'entrée `brise_glace` en fin de tableau
  (`name` Brise-Glace, `max_score` 150000 = plancher, `cooldown` 2). Si le fichier de /v2 a évolué,
  reporter uniquement ces lignes.
- `jeux/hub.html` — trois ajouts : la carte (après Dernier Rempart), `brise_glace: 'Brise-Glace'` dans
  `GAME_NAMES`, et `{ id: 'brise_glace', name: 'Brise-Glace' }` dans la liste des onglets.

Rien d'autre. **Ne jamais toucher `jeux/data/`** (scores, secret, webhook), ni `scores_api.php`,
`weekly_reset.php` ou `account.html` : ils lisent le catalogue et prennent le nouveau jeu tout seuls.

Les images peintes sont facultatives pour le code : si l'une manque, le jeu retombe sur son dessin
codé (et la carte du hub sur 🧊). Provenance, prompts et contraintes de cadrage :
`jeux/img/brise_glace_art.md`.

## Recette sur /v2 (dans cet ordre)

1. Ctrl+F5 sur le hub : la 7ᵉ carte « Brise-Glace » apparaît, l'onglet « Brise-Glace » existe dans le
   classement, aucune 404 dans la console (F12).
2. Ouvrir le jeu : carte d'intro avec 4 blocs et 7 icônes ; « Lancer le forage ».
   En jeu : buggy peint et caverne peinte, blocs dessinés (style Arkanoid). Si on voit un buggy
   blanc-gris dessiné ou une crevasse en aplats, une image n'a pas été envoyée (onglet Réseau, F12).
   Les parois de la caverne doivent se teinter de lumière chaude quand la charge passe près d'elles.
   Attraper le bonus « Chenilles de buggy » : le buggy s'allonge, vitre et chenilles gardent leur forme.
3. Partie souris : le buggy suit la souris partout sur la page, le clic lance la charge.
   Partie clavier : ← → / Q D, Espace lance. P met en pause ; changer d'onglet met en pause tout seul.
4. Partie sur téléphone : le doigt glisse sur la scène, le bouton reste visible sur la carte d'intro et
   sur l'écran de fin.
5. Fin de partie connecté via Discord : « Score enregistré », puis le score apparaît dans **Semaine** et
   **Hall of Fame**. Une partie moins bonne ne doit pas remplacer la meilleure.
6. ⚠️ **Annonces Discord** : si `/v2/jeux/data/discord_webhook.txt` pointe vers le salon de prod, le
   premier score enregistré sur /v2 sera un **record (rang 1)** et partira dans le salon. Pour tester sans
   bruit : retirer/renommer temporairement le webhook de /v2, ou prévenir la guilde.
7. Promotion à la racine seulement après cette recette (mêmes fichiers, même ordre).

## Tests reproductibles (sur le PC, sans contact avec le serveur)

```
node jeux/tests/brise_glace.test.cjs       → 24 tests (moteur, équilibrage, rendu, images peintes, lueurs)
node jeux/tests/brise_glace_ui.test.cjs    → 9 tests (interface, API simulée, empreinte du score)
C:\php\php.exe -l jeux/games_catalog.php
```

Vérifié en plus le 2026-12-04 contre une **copie isolée** de `scores_api.php` (session simulée, aucun
webhook) : jeu listé par `action=games`, score accepté, hash faux refusé, score au-dessus de 150 000
refusé avec `max`, classements Hall of Fame et Semaine alimentés.

## Commandes

Souris (n'importe où sur la page), doigt (sur la scène) ou ← → / Q D / A D : déplacer le buggy.
Clic, Espace ou ↑ : lancer la charge (lancement automatique au bout de 3 s).
P ou Échap : pause.

## Réglages pour ce soir (si le fond est à revoir, pas la technique)

Tout est dans `brise_glace_engine.js`, en tête de fichier :

- Vitesse du glacier : `GLACIER = { base: 1.8, accel: 0.02, max: 8, glisse: 5 }` (px/s, +px/s par
  seconde, plafond, accélération quand le mur est presque vide).
- Valeur des blocs : `VALEUR`, solidité : `PV`, fréquence des objets : 7,5 % (8,5 % dès la strate 3) dans `genRow`, poids des
  bonus : `BONUS`, durées : `DUREE`.
- Charges au départ : 3 (`MAX_LIVES` = 5 avec la glace traitée).
- Lueurs sur les parois : `RELIEF = { rayon, force, fond, gamma }` en tête de `brise_glace_view.js`
  (portée de la lumière, intensité, part de lueur gardée dans le vide, contraste du relief).

Après tout réglage : relancer les deux fichiers de tests (le test « profils » vérifie que l'adresse
reste payée en durée et en score, le test « plafond » que 150 000 reste hors d'atteinte).

## Crédits

Création de fan inspirée des casse-briques (Breakout, Arkanoid) et de la Fosse Polaire de
Dune: Awakening. Non affiliée à Funcom, Atari ou Taito. Icônes d'objets issues de Dune: Awakening
© Funcom ; décor et buggy : illustrations originales générées par IA pour la guilde (ChatGPT) ;
glace, lueurs et effets dessinés par le jeu ; sons synthétisés.
