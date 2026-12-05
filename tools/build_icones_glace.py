#!/usr/bin/env python3
"""build_icones_glace.py — Écussons de base en version « glace » pour la Fosse Polaire (2026-12-03).

Recolore les icônes dorées (icons/*.png) : la luminance de chaque pixel est remise dans un
dégradé givré (bleu nuit → bleu glace → blanc), la transparence est gardée telle quelle.
Sortie : icons/glace/<nom>.png. Usage : python tools/build_icones_glace.py
"""
from PIL import Image

STOPS = [(0.0, (16, 40, 56)), (0.45, (61, 107, 133)), (0.75, (159, 211, 238)), (1.0, (240, 251, 255))]

def degrade(t):
    for (a, ca), (b, cb) in zip(STOPS, STOPS[1:]):
        if t <= b:
            f = (t - a) / (b - a) if b > a else 0
            return tuple(round(ca[k] + (cb[k] - ca[k]) * f) for k in range(3))
    return STOPS[-1][1]

for nom in ('joueur', 'guilde', 'landsraad', 'ressource'):
    im = Image.open(f'icons/{nom}.png').convert('RGBA')
    px = im.load()
    w, h = im.size
    lum = [0.299 * r + 0.587 * g + 0.114 * b for (r, g, b, a) in (px[x, y] for y in range(h) for x in range(w)) if a > 20]
    lo, hi = min(lum), max(lum)
    out = Image.new('RGBA', im.size)
    po = out.load()
    for y in range(im.size[1]):
        for x in range(im.size[0]):
            r, g, b, a = px[x, y]
            t = ((0.299 * r + 0.587 * g + 0.114 * b) - lo) / (hi - lo or 1)
            po[x, y] = degrade(max(0.0, min(1.0, t))) + (a,)
    out.save(f'icons/glace/{nom}.png', optimize=True)
    print('icons/glace/' + nom + '.png')
