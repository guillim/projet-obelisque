#!/usr/bin/env python3
"""T212 — écrans opaques derrière les images d'arbres (`client/src/decor/arbres-loin.ts`).

Derrière chaque image d'arbre, un petit polygone opaque et sombre : il cache les images des rangs suivants (des fragments
tramés que le GPU d'un téléphone ne sait pas éliminer) et ferme les trous du feuillage sur du feuillage à l'ombre. Il ne doit
jamais dépasser de la découpe : ce script lit l'atlas dans `arbres-loin-data.ts` (écrit par `cartes.py`), bouche les trous de
chaque découpe, la rogne de MARGE mètres, et y inscrit le plus grand polygone étoilé autour du centre de l'image (N sommets,
angles réguliers, rayons poussés un à un tant que le polygone reste dans la découpe rognée). T397 : la fourche peinte au bas de
chaque image et les jours entre ses branches ne sont pas du feuillage ; sous PIED_FEUILLES l'écran les laisse libres (opaque
devant le tronc, il le coupait net, comme scié).

Usage : python3 tools/arbres/ecrans.py   → remplace la ligne ECRANS de client/src/decor/arbres-loin-data.ts
À relancer après `cartes.py`. Dépendances : numpy, Pillow, scipy.
"""
import base64, io, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

N = int(sys.argv[1]) if len(sys.argv) > 1 else 16
MARGE = float(sys.argv[2]) if len(sys.argv) > 2 else 0.12    # m : la découpe est rognée d'autant (bord de feuilles, vent, réduction de l'image au loin)

PIED_FEUILLES = 4.9    # m : au-dessus, les branches peintes sont dans le feuillage et l'écran peut les couvrir

def fourche(t, cote, ppm, cadre):
    """Les branches peintes d'une image (gris sombre, d'un seul tenant avec le pied du tronc) et les jours entre elles, sous PIED_FEUILLES."""
    c = t[:, :, :3].astype(int); w = (c.max(2) < 62) & (c.max(2) - c.min(2) < 16) & (t[:, :, 3] > 127); lab, _ = ndimage.label(w)
    ys, xs = np.nonzero(w & (np.arange(cote)[:, None] > 0.88 * cote) & (abs(np.arange(cote)[None] - cote // 2) < 6))
    bois = lab == lab[ys[0], xs[0]]; vide = t[:, :, 3] <= 127; axe = abs(np.arange(cote)[None] - cote // 2) < 1.2 * ppm
    haut = (cadre['y0'] + cadre['cote'] - PIED_FEUILLES) * ppm
    return ndimage.binary_dilation(bois | vide & axe) & (np.arange(cote)[:, None] > haut)

def main():
    ici = os.path.dirname(os.path.abspath(__file__)); cible = os.path.join(ici, '..', '..', 'client', 'src', 'decor', 'arbres-loin-data.ts')
    src = open(cible, encoding='utf8').read()
    cadre = {k: float(v) for k, v in re.findall(r'(\w+): ([-\d.]+)', re.search(r'CADRE = \{([^}]+)\}', src).group(1))}
    im = Image.open(io.BytesIO(base64.b64decode(re.search(r"ATLAS = 'data:image/webp;base64,([^']+)'", src).group(1)))).convert('RGBA')
    cote = im.size[0] // 2; ppm = cote / cadre['cote']; A = np.array(im); al = A[:, :, 3] > 127
    px = lambda x, y: ((x - cadre['x0']) * ppm, (cadre['y0'] + cadre['cote'] - y) * ppm)
    polys = []
    for q in range(4):
        cx, cy = q % 2, q // 2
        m = al[2 * cote - (cy + 1) * cote:2 * cote - cy * cote, cx * cote:(cx + 1) * cote]
        plein = ndimage.binary_erosion(ndimage.binary_fill_holes(m), iterations=round(MARGE * ppm))
        plein &= ~fourche(A[2 * cote - (cy + 1) * cote:2 * cote - cy * cote, cx * cote:(cx + 1) * cote], cote, ppm, cadre)
        def dedans(pts):
            g = Image.new('1', (cote, cote)); ImageDraw.Draw(g).polygon([px(0, cadre['cy'])] and [px(x, y) for x, y in pts], fill=1)
            return not (np.array(g, bool) & ~plein).any()
        meilleur = (0, None)
        # T397 : 8 départs × 6 tirages d'angles inégaux (graine fixe) au lieu de 4 : la coque regagne la place laissée à la fourche
        alea = np.random.default_rng(397 + q)
        for dec in range(48):
            ang = [2 * math.pi * (k + dec % 8 / 8 + (alea.uniform(-0.36, 0.36) if dec > 7 else 0)) / N for k in range(N)]; r = [0.4] * N
            pts = lambda rr: [(rr[k] * math.cos(ang[k]), cadre['cy'] + rr[k] * math.sin(ang[k])) for k in range(N)]
            assert dedans(pts(r)), 'le centre de l\'image n\'est pas dans la découpe'
            pas = 0.4
            while pas > 0.02:
                bouge = False
                for k in range(N):
                    essai = r[:]; essai[k] += pas
                    if dedans(pts(essai)): r = essai; bouge = True
                if not bouge: pas /= 2
            p = pts(r); aire = abs(sum(p[k][0] * p[(k + 1) % N][1] - p[(k + 1) % N][0] * p[k][1] for k in range(N))) / 2
            if aire > meilleur[0]: meilleur = (aire, p)
        # puis des sommets poussés au hasard, gardés quand le polygone grandit sans sortir ni se replier autour du centre
        aire_de = lambda p: sum(p[k][0] * p[(k + 1) % N][1] - p[(k + 1) % N][0] * p[k][1] for k in range(N)) / 2
        signe = 1 if aire_de(meilleur[1]) > 0 else -1
        def tourne(p): d = [((math.atan2(p[(k + 1) % N][1] - cadre['cy'], p[(k + 1) % N][0]) - math.atan2(p[k][1] - cadre['cy'], p[k][0])) * signe) % (2 * math.pi) for k in range(N)]; return min(d) > 0.06 and max(d) < 1.2
        for essai in range(9000):
            p = list(meilleur[1]); k = int(alea.integers(N)); e = alea.normal(0, 0.25 if essai < 5000 else 0.08, 2); p[k] = (p[k][0] + e[0], p[k][1] + e[1])
            a = abs(aire_de(p))
            if a > meilleur[0] and tourne(p) and dedans(p): meilleur = (a, p)
        print(f'arbre {q} : découpe {m.sum() / ppm ** 2:.1f} m², écran {meilleur[0]:.1f} m²')
        polys.append(meilleur[1])
    ligne = ('/** T212 (`tools/arbres/ecrans.py`) — écran opaque derrière chaque image : ' + str(N) + ' sommets autour du centre, dans la découpe rognée de '
             + str(MARGE).replace('.', ',') + ' m. */\nexport const ECRANS: readonly (readonly number[])[] = [\n'
             + ''.join('  [' + ', '.join(f'{v:.2f}' for xy in p for v in xy) + '],\n' for p in polys) + '];\n')
    src = re.sub(r'/\*\* T212 \(`tools/arbres/ecrans\.py`\).*?\];\n', '', src, flags=re.S)
    i = src.index('export const ATLAS'); open(cible, 'w', encoding='utf8').write(src[:i] + ligne + src[i:])

main()
