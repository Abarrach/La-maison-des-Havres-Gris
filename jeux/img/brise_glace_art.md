# Brise-Glace — visuels

Images générées par l'utilisateur avec ChatGPT le 2026-12-04, à partir des prompts ci-dessous, puis
préparées pour le web (rognage, réduction, WebP). Créations originales, aucun asset Funcom extrait.
Seules les icônes d'objets (`brise_glace/multi.webp` … `isotope.webp`) viennent du jeu (© Funcom,
réduites à 96 px depuis `polarcap/img/`).

**Toutes les images peintes sont facultatives** : si l'une manque ou ne charge pas, le rendu retombe
sur la version dessinée par le code (buggy, blocs, crevasse). Aucune image ne peut casser une partie.

| Fichier | Taille | Poids | Source ChatGPT | Préparation |
|---|---|---|---|---|
| `thumb_brise_glace.jpg` | 731 × 487 | 125 Ko | 781 × 520 | réduit, JPEG q86 |
| `brise_glace/buggy.webp` | 640 × 172 | 32 Ko | 2000 × 667, alpha | rogné au contenu, réduit |
| `brise_glace/fond.webp` | 1536 × 1024 | 27 Ko | 1536 × 1024 | WebP q84 |

## Comment le code s'en sert (à respecter si on régénère une image)

- **Blocs : restent dessinés par le code.** Une planche peinte (6 blocs à cadre or) a été générée et
  intégrée le 2026-12-04, puis **écartée le soir même** : les tuiles codées font plus « Arkanoid »,
  plus nettes. Le fichier n'est plus livré ; le prompt est gardé ci-dessous pour mémoire.
- **Buggy** (`BUGGY`) : 640 × 172. La carrosserie (sans les pots) va de y = 24,8 à 170,7 et est posée
  exactement sur la ligne de renvoi ; seuls les pots dépassent (~4 px). Découpe en **5 tranches** aux
  x = 187,6 / 263,5 / 375,8 / 451,8 : chenilles + feux, vitre + grille gardent leurs proportions, seuls
  les deux panneaux gris s'étirent quand le bonus Chenilles élargit le buggy. Les feux, la vitre, les
  pots (vapeur, canons du tailleray) et les stries des chenilles sont placés d'après ces coordonnées :
  **une image régénérée avec un autre cadrage demande de remesurer `BUGGY`.**
- **Fond** : plaqué sur toute la scène (même cadrage 3:2) ; le code ajoute la lumière de l'ouverture,
  un liseré de neige sous le buggy, les parois latérales du terrain et le vignettage.
- **Lueurs** : la charge éclaire les parois. Le code tire de cette image un masque de relief
  (luminosité, au quart de la résolution, plancher au 80e centile pour que le vide et ses blocs de
  compression restent lisses) : une image régénérée fonctionne sans retouche, tant que les parois
  restent plus claires que le vide central.
- Les images peintes sont chargées avec `?v=1` (`brise_glace.js`) : incrémenter après une régénération.

## Prompts utilisés

### Vignette du hub

Joindre `thumb_worm_rider.jpg` ou `thumb_dernier_rempart.jpg` comme référence de style.

> Use the attached image only as a STYLE reference (same hand-inked caricature look, same warm sepia-ochre
> monochrome palette, same crosshatching and paper texture, same humor). Create a NEW illustration, 3:2
> landscape, for a fan arcade game called "Brise-Glace" set in the frozen polar region of a desert planet
> (Dune Awakening inspired, no logos, no official characters).
> Scene: inside a deep ice crevasse, a small goofy desert scavenger with huge round brass goggles, big
> bulging eyes, wide manic grin, hood and scarf flapping, drives a tiny boxy tracked buggy (rear-mounted
> exhaust pipes, two small cutter cannons) at full speed along the snowy floor. Above him, a massive wall
> of ice blocks descends from the top of the frame like a ceiling about to crush him, with cracks
> spreading. A glowing white-hot round energy charge ricochets off the ice wall, shattering blocks into
> flying shards; some blocks contain tiny embedded objects (a canister, a gear). Motion lines, flying ice
> shards, puffs of snow.
> Palette: keep the warm sepia-ochre ink monochrome as the dominant tone for the whole image; ONLY the ice
> wall and shards get a restrained pale icy blue tint, and the energy charge is a warm white-gold glow.
> Exaggerated cartoon proportions, dynamic low camera angle, strong readable silhouette at small size.
> No text, no title, no logo, no UI, no watermark, no border.

### Buggy

> Transparent PNG game sprite, rear view of a small boxy tracked utility buggy for a Dune Awakening
> inspired frozen polar fan game. Wide low silhouette (about 3.5:1), two tread units on the sides,
> chromium-grey armored body with tarnished gold trim, small lit amber rear window, two short exhaust
> stacks, warm red tail lights, frost on the edges. Orthographic rear view, centered, 6 percent padding,
> genuine transparent background, no ground, no shadow outside the object, no text, no logo.
> Readable at 124 pixels wide.

### Blocs — ÉCARTÉS (gardé pour mémoire)

> Same art style as the buggy you just made (thick dark outline, painted cartoon game art, frost on edges).
> Transparent PNG sprite sheet: EXACTLY 6 separate rectangular ice-breaker game blocks, arranged in a grid
> of 3 columns × 2 rows of equal cells, each block 2.7:1 wide rectangle, centered in its cell with 8 percent
> padding, same size and same lighting for all. Top row: 1) thin white frost block, powdery, almost
> translucent; 2) solid clear blue ice block; 3) ancient deep-blue compressed ice, dense, with trapped air
> bubbles. Bottom row: 4) ice block with a thick shiny chromium metal vein running through it; 5) ice block
> with an embedded glowing teal-green isotope canister, faint glow; 6) dark grey rock block, rough,
> unbreakable look. No cracks (cracks are added by the game), no text, no numbers, no background, genuine
> transparency, no shadow outside the blocks. Readable at 76 pixels wide.

### Fond

> Wide 3:2 background plate for a 2D brick-breaker arcade game, Dune Awakening inspired frozen polar
> region, fan game. View: looking straight into a deep narrow ice crevasse at night. Dark blue-black
> icy walls on the far left and right, jagged and layered, faint cold rim light from above, a few soft
> light shafts, snow-covered flat floor at the very bottom 8 percent with tread tracks. CRITICAL: the
> central 80 percent of the frame must stay DARK, LOW-CONTRAST and EMPTY (the game draws bright ice
> blocks and a glowing ball there). No ice blocks, no vehicles, no characters, no text, no logos, no UI.
> Muted desaturated blues, restrained highlights, painterly realistic game environment.
