#!/usr/bin/env python3
"""T212 — écrans opaques derrière les images d'arbres (`client/src/decor/arbres-loin.ts`).

Derrière chaque image d'arbre, un petit polygone opaque et sombre : il cache les images des rangs suivants (des fragments
tramés que le GPU d'un téléphone ne sait pas éliminer) et ferme les trous du feuillage sur du feuillage à l'ombre. Il ne doit
jamais dépasser de la découpe : ce script lit l'atlas dans `arbres-loin-data.ts` (écrit par `cartes.py`), bouche les trous de
chaque découpe, la rogne de MARGE mètres, et y inscrit le plus grand polygone étoilé autour du centre de l'image (N sommets,
angles réguliers, rayons poussés un à un tant que le polygone reste dans la découpe rognée).

Usage : python3 tools/arbres/ecrans.py   → remplace la ligne ECRANS de client/src/decor/arbres-loin-data.ts
À relancer après `cartes.py`. Dépendances : numpy, Pillow, scipy.
"""
import base64, io, math, os, re, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

N = int(sys.argv[1]) if len(sys.argv) > 1 else 16
MARGE = float(sys.argv[2]) if len(sys.argv) > 2 else 0.12    # m : la découpe est rognée d'autant (bord de feuilles, vent, réduction de l'image au loin)

def main():
    ici = os.path.dirname(os.path.abspath(__file__)); cible = os.path.join(ici, '..', '..', 'client', 'src', 'decor', 'arbres-loin-data.ts')
    src = open(cible, encoding='utf8').read()
    cadre = {k: float(v) for k, v in re.findall(r'(\w+): ([-\d.]+)', re.search(r'CADRE = \{([^}]+)\}', src).group(1))}
    im = Image.open(io.BytesIO(base64.b64decode(re.search(r"ATLAS = 'data:image/webp;base64,([^']+)'", src).group(1)))).convert('RGBA')
    cote = im.size[0] // 2; ppm = cote / cadre['cote']; al = np.array(im)[:, :, 3] > 127
    px = lambda x, y: ((x - cadre['x0']) * ppm, (cadre['y0'] + cadre['cote'] - y) * ppm)
    polys = []
    for q in range(4):
        cx, cy = q % 2, q // 2
        m = al[2 * cote - (cy + 1) * cote:2 * cote - cy * cote, cx * cote:(cx + 1) * cote]
        plein = ndimage.binary_erosion(ndimage.binary_fill_holes(m), iterations=round(MARGE * ppm))
        def dedans(pts):
            g = Image.new('1', (cote, cote)); ImageDraw.Draw(g).polygon([px(0, cadre['cy'])] and [px(x, y) for x, y in pts], fill=1)
            return not (np.array(g, bool) & ~plein).any()
        meilleur = (0, None)
        for dec in range(4):
            ang = [2 * math.pi * (k + dec / 4) / N for k in range(N)]; r = [0.4] * N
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
        print(f'arbre {q} : découpe {m.sum() / ppm ** 2:.1f} m², écran {meilleur[0]:.1f} m²')
        polys.append(meilleur[1])
    ligne = ('/** T212 (`tools/arbres/ecrans.py`) — écran opaque derrière chaque image : ' + str(N) + ' sommets autour du centre, dans la découpe rognée de '
             + str(MARGE).replace('.', ',') + ' m. */\nexport const ECRANS: readonly (readonly number[])[] = [\n'
             + ''.join('  [' + ', '.join(f'{v:.2f}' for xy in p for v in xy) + '],\n' for p in polys) + '];\n')
    src = re.sub(r'/\*\* T212 \(`tools/arbres/ecrans\.py`\).*?\];\n', '', src, flags=re.S)
    i = src.index('export const ATLAS'); open(cible, 'w', encoding='utf8').write(src[:i] + ligne + src[i:])

main()
