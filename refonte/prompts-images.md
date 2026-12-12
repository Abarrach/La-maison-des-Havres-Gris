# Refonte « Sable & Givre » — prompts pour générer les images

Ce dont la refonte a besoin, par ordre d'utilité. Les **icônes** et les **motifs** (courbes de niveau,
grain, réticules) restent en SVG/CSS faits main : une IA d'image ne sait pas produire un jeu d'icônes
cohérent et net, et le vectoriel ne pèse rien.

Règles communes à toutes les images :
- **aucun texte, aucun logo, aucun personnage reconnaissable** (ni acteur des films, ni personnage du jeu) ;
- **rien qui raconte l'histoire** (pas de scène de quête, pas de lieu-clé du scénario de la 1.6) ;
- garder une **zone sombre et calme à gauche** (≈ 55 % de la largeur) : le titre et les boutons s'y posent ;
- export **WebP**, qualité 80, viser **moins de 400 Ko** ; je m'occupe des recadrages et de l'intégration.

Dépose les fichiers dans `refonte/img/` avec les noms indiqués.

---

## 1. Héros Sable — `hero_sable.webp` (prioritaire)

Format 21:9, 2560 × 1100 px. Variante mobile 9:16 (1080 × 1920) : `hero_sable_mobile.webp`.

```
Cinematic wide establishing shot of an endless desert planet at dusk, inspired by the
visual language of Denis Villeneuve's science-fiction films: monumental scale, minimalism,
heavy atmosphere. Low burning sun sitting just above the horizon on the right third of the
frame, huge soft glow, airborne sand haze catching the light. Layered sand dunes with sharp
wind-carved crests lit by raking orange light, deep brown-black shadows in the foreground.
Two pale moons small in the upper right sky. A very faint ripple of moving sand far on the
horizon, as if something enormous travels beneath. Left half of the image kept dark, empty
and calm (negative space for a website title). Color palette: near-black, burnt umber,
spice orange, warm gold highlights. Photorealistic matte painting, anamorphic lens, fine
film grain, high dynamic range, no people, no vehicles, no text, no logo, no watermark.
```

## 2. Héros Givre — `hero_givre.webp` (prioritaire)

Mêmes formats ; variante mobile `hero_givre_mobile.webp`.

```
Cinematic wide establishing shot of the frozen polar region of a desert planet at night:
a deep glacial basin surrounded by jagged ice cliffs and wind-blasted frozen rock, the
edges of the cliffs rim-lit in pale cyan. Thin curtains of aurora (teal, cyan, faint violet)
across a starry sky. A cold pale moon low on the right third with a soft halo. Fine snow
drifting in the air. Far away in the basin, a single tiny warm orange glow (a heat source,
a small camp light) contrasting with the blue cold, the only warm color in the image.
Left half of the image kept dark, empty and calm (negative space for a website title).
Color palette: blue-black, deep navy, glacier blue, ice white, one small ember-orange accent.
Photorealistic matte painting, Denis Villeneuve-like minimalism and scale, anamorphic lens,
fine film grain, high dynamic range, no people, no text, no logo, no watermark.
```

## 3. Blason givré — `logoguilde_givre.png` (souhaitable)

À faire en **image à image** à partir de `images/logoguilde.png` (fond transparent conservé,
même cadrage, même taille 1536 × 1024). Aujourd'hui la maquette recolore le blason par un filtre
CSS, ce qui le rend un peu terne.

```
Keep exactly the same emblem, same shape, same composition, same banner and lettering.
Turn the gold metal into frosted silver-blue metal covered with a thin layer of hoarfrost
and small ice crystals on the edges and spikes; the sand pouring from the bottom becomes
fine drifting snow powder. The inner painted scene keeps its composition but becomes a cold
moonlit night in blue and silver tones. Transparent background, no new elements, no
additional text.
```

## 4. Écran d'entrée — `entree_sable.webp` / `entree_givre.webp` (facultatif)

Pour `index.html` (l'écran « Entrer sur Arrakis »). 16:9, 2560 × 1440. Peut aussi être une simple
variante recadrée des héros 1 et 2 : à décider après les avoir vus.

```
Same scene and palette as the hero image, but framed as a monumental gateway: a colossal
carved stone portal half-buried in [sand dunes | ice and snow], seen from far away, small
in the frame, warm light coming from inside the passage. Center of the frame kept clear
for a button. Photorealistic matte painting, Villeneuve-like minimalism, no people,
no text, no logo.
```

## 5. Vignettes du menu en version Givre (facultatif, plus tard)

Pas nécessaire : la maquette recolore les douze vignettes existantes par une surimpression de
couleur, et le résultat tient. Si l'on veut mieux, refaire chaque vignette en image à image :

```
Keep the same composition, characters' poses and framing. Move the scene to a frozen polar
environment at night: snow on surfaces, frost on metal, cold blue moonlight, breath vapor,
one warm orange light source. Same painterly style as the original. No text.
```

---

### Ce que je ferai à la réception

- intégration dans les deux scènes du héros (l'illustration en fond, mes calques animés
  par-dessus : particules, aurore, sillage du ver, parallaxe) ;
- recadrage mobile, compression, `srcset` ;
- contrôle du contraste titre/fond dans les deux thèmes.

---

## 6. Versions mobile 9:16 des héros — `hero_sable_mobile.webp`, `hero_givre_mobile.webp`

Ajouté le 2026-12-12, après intégration : sur téléphone l'en-tête est très haut, l'image 21:9 est
agrandie environ 4 fois et devient floue. Format **1080 × 1920**.

Sur mobile, le texte occupe toute la largeur : titre et boutons dans la **moitié haute**, panneaux
(tempête, sortie, Désert Profond) dans le **tiers bas**. Il faut donc un **ciel sombre et calme au
centre**, et le sujet lumineux **tout en haut** ou **tout en bas**. Le mieux est de joindre l'image
de bureau (`img/hero_sable.png` / `img/hero_givre.png`) comme référence, pour garder la même lumière.

### Sable

```
Use the attached image as the style and lighting reference, same scene, same palette, same
painterly photorealism. Recompose it as a vertical 9:16 portrait image (1080x1920).
Top 15%: dark dusty sky with the two small pale moons near the upper right corner.
Middle 50%: very dark, calm, almost empty sky with soft warm haze (space for a website
title and buttons). Bottom 35%: the huge low sun half-set behind the dune line, its glow
spreading upward, and layered sand dunes with wind-carved crests lit by raking orange light,
darkest at the very bottom edge. No people, no vehicles, no text, no logo, no watermark.
```

### Givre

```
Use the attached image as the style and lighting reference, same scene, same palette, same
painterly photorealism. Recompose it as a vertical 9:16 portrait image (1080x1920).
Top 25%: aurora curtains (teal, cyan, faint violet) and the pale moon with its soft halo
near the upper right. Middle 45%: very dark, calm, starry blue-black sky with a little
drifting snow (space for a website title and buttons). Bottom 30%: the glacial basin between
jagged ice cliffs rim-lit in pale cyan, and far away in the basin one tiny warm orange glow
(a small camp light), the only warm color in the image; darkest at the very bottom edge.
No people, no text, no logo, no watermark.
```

## 7. Écran d'entrée Givre, en bleu — `entree_givre.webp` (à refaire)

La version actuelle garde un ciel et une grande lune dorés, qui jurent avec l'interface bleue du
thème Givre. À faire en **image à image** à partir de `img/entree_givre.png` (même cadrage,
1983 × 793 ou plus grand en gardant le rapport).

```
Keep exactly the same composition, framing, fortress, gate, cliffs and snow. Change only the
color grading and the sky: a cold night with a blue-black and steel-blue sky, the giant
moon becomes pale silver-blue with a soft cold halo, clouds in dark blue and silver, snow
and ice lit in pale cyan. Keep the warm orange-gold light glowing inside the gate passage
and its reflection on the ice: it must be the only warm color in the image. Left part of
the image stays dark and empty. No people, no text, no logo, no watermark.
```
