#!/usr/bin/env python3
"""build_carte_jeu.py — Fond de carte de la Fosse Polaire « façon jeu » (2026-12-03).

Le jeu n'a pas d'image de sa carte : il la dessine en temps réel avec le matériau
M_UIMap_Polarcap_Landscape (Systems/Cartography/PolarCap). Ce matériau mélange quatre sols,
chacun une texture répétée à l'échelle du monde, répartis par le masque T_PolarCapLandscape_M :
    rouge = mousse (toundra brune et violacée), vert = roche/gravier, bleu = givre/glace OU
    sable : le bleu couvre aussi le désert du nord, que le masque coloré T_Polarcap_RGBMask_D
    distingue (orangé = sable, bleuté = glace).
Paramètres lus dans MI_UIMap_Polarcap_Landscape (live 26983797) : taille de répétition
(« World Size ») Gravel 46,7 · Ice 91,4 · Moss 378,3 · Sand 162,3 (pris en mètres) ; gravier
désaturé (Desaturation 1), mousse un peu ravivée (−0,1), glace teintée blanc.

On recompose ce mélange en 2D, puis on éclaire avec l'ombrage du relief et on trace des
courbes de niveau (tools/build_carte_ombrage.js), plus lisibles que le relief seul. Les
rochers « en paliers » et les maquettes de lieux de la carte du jeu (maillages 3D) ne sont
pas repris.

Usage :
  python tools/build_carte_jeu.py --tex <dossier des PNG DuneExtract --textures>
      --ombrage <préfixe build_carte_ombrage.js> --out <fichier.jpg> [--taille 8192] [--cote 4064]
Dépendance : Pillow.
"""
import argparse
from PIL import Image, ImageChops, ImageEnhance, ImageFilter, ImageOps

Image.MAX_IMAGE_PIXELS = None
ap = argparse.ArgumentParser()
ap.add_argument('--tex', required=True)
ap.add_argument('--ombrage', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--taille', type=int, default=8192)
ap.add_argument('--cote', type=float, default=4064.0)
ap.add_argument('--qualite', type=int, default=85)
a = ap.parse_args()
N = a.taille
m_par_px = a.cote / N
T = a.tex.rstrip('/\\') + '/'

def tuile(nom, monde_m, gris=False, couleur=1.0, lumiere=1.0, contraste=1.0):
    """Texture répétée sur toute la carte, une répétition = monde_m mètres."""
    t = Image.open(T + nom).convert('RGB')
    if gris:
        t = ImageOps.grayscale(t).convert('RGB')
    if couleur != 1.0:
        t = ImageEnhance.Color(t).enhance(couleur)
    if lumiere != 1.0:
        t = ImageEnhance.Brightness(t).enhance(lumiere)
    if contraste != 1.0:
        t = ImageEnhance.Contrast(t).enhance(contraste)
    px = max(8, round(monde_m / m_par_px))
    t = t.resize((px, px), Image.BOX)   # BOX : pas de liseré aux raccords des tuiles
    out = Image.new('RGB', (N, N))
    for y in range(0, N, px):
        for x in range(0, N, px):
            out.paste(t, (x, y))
    return out

masque = Image.open(T + 'T_PolarCapLandscape_M.png').convert('RGB').resize((N, N), Image.BILINEAR)
mR, mG, mB = masque.split()

base = tuile('T_Dunes_Soft_1_D.png', 162.27)
base = Image.composite(tuile('T_Lib_Bio_Tundra_Moss_02_D.png', 378.32, couleur=1.1), base, mR)
base = Image.composite(tuile('T_Lib_Bio_Tundra_Bedrock_02_D.png', 93.42, gris=True, lumiere=1.3, contraste=0.6), base, mG)
base = Image.composite(tuile('T_Lib_Bio_Tundra_Frost_01_D.png', 91.39), base, mB)
# Sable : là où le masque coloré est chaud (rouge nettement au-dessus du bleu), dans la zone « bleue ».
rgb = Image.open(T + 'T_Polarcap_RGBMask_D.png').convert('RGB').resize((N, N), Image.BILINEAR)
r, _, b = rgb.split()
chaud = ImageChops.subtract(r, b).point(lambda v: max(0, min(255, (v - 25) * 6)))
sable = ImageChops.multiply(chaud, mB)
base = Image.composite(tuile('T_Dunes_Soft_1_D.png', 162.27), base, sable)

# Éclairage : ombre (128 = sol plat) → facteur ; on garde le sol plat à ~90 % de sa couleur.
ombre = Image.open(a.ombrage + '_ombre.png').convert('L').resize((N, N), Image.BILINEAR)
# Pente à l'ombre → 45 %, sol plat → 100 %, pente au soleil → jusqu'à 155 % (le relief doit se lire).
facteur = ombre.point(lambda v: max(0, min(255, round((0.45 + 0.55 * v / 128) * 255 / 1.8))))
eclaire = ImageChops.multiply(base, Image.merge('RGB', (facteur,) * 3))
eclaire = ImageEnhance.Brightness(eclaire).enhance(1.8)

# Courbes de niveau, brun sombre, opacité donnée par le calque (fines / maîtresses).
courbes = Image.open(a.ombrage + '_courbes.png').convert('L').resize((N, N), Image.NEAREST)
courbes = courbes.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.6))   # épaissies puis lissées
courbes = courbes.point(lambda v: round(v * 0.6))
encre = Image.new('RGB', (N, N), (40, 28, 22))
final = Image.composite(encre, eclaire, courbes)

final.save(a.out, quality=a.qualite, optimize=True, progressive=True)
print(f'{N} x {N} px ({m_par_px:.2f} m/px) -> {a.out}')
