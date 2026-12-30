"""Atlas de feuilles fin du mobilier commun (T1070, docs/lieux/moteur.md) : le dessin de `zones_royale_platanes.atlas` deux fois plus fin
(1024 × 512, un texel de 1,3 cm), mêmes touffes, mêmes gerbes aux mêmes places : les cartes d'un paquet ne changent pas. Les feuilles sont
palmées, nervurées, plus petites et plus nombreuses. Téléchargé une fois après le départ, partagé par les lieux de `zones/mobilier.ts`.

    python3 tools/map/feuilles_fines.py        # → client/public/tex/feuilles-1.txt (base64 d'un WebP)
"""
import base64, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
import zones_royale_platanes as PL

F = 2
# demi-feuille palmée (long de la nervure, travers) : pétiole, deux lobes, pointe
LOBES = ((-0.9, 0.0), (-0.62, 0.42), (-0.2, 0.62), (0.05, 1.0), (0.2, 0.52), (0.55, 0.6), (0.62, 0.26), (1.0, 0.0))


def feuilles(l, h, n, taille, tons, graine, dens):
    r = np.random.RandomState(graine); K = 2; n, taille = int(n * 1.9), taille * F * 0.76
    im = Image.new('RGBA', (l * K, h * K), (20, 28, 10, 0)); d = ImageDraw.Draw(im)
    for i in range(n):
        x, y, p = r.rand() * l, r.rand() * h, i / n
        if r.rand() > dens(x, y, p): continue
        a, s, e = r.rand() * 2 * math.pi, taille * (0.65 + 0.7 * r.rand()), 0.55 + 0.4 * r.rand()
        q = min(1.0, max(0.0, p * 0.85 + (r.rand() - 0.5) * 0.6)); c = [u + (v - u) * q for u, v in zip(*tons)]
        if r.rand() < 0.08: c = [c[0] * 1.25 + 16, c[1] * 1.05, c[2] * 0.75]
        ca, sa = math.cos(a), math.sin(a); P = lambda u, v: ((x + s * (u * ca - v * e * sa)) * K, (y + s * (u * sa + v * e * ca)) * K)
        t = lambda k: (*[int(min(255, v * k)) for v in c], 255)
        d.polygon([P(u, v) for u, v in LOBES] + [P(u, -v) for u, v in LOBES[-2:0:-1]], fill=t(1.0))
        d.polygon([P(u, -v) for u, v in LOBES], fill=t(0.84))                      # une moitié dans l'ombre de l'autre
        for a0, b0 in (((-0.9, 0), (0.95, 0)), ((-0.45, 0), (0.0, 0.85)), ((-0.45, 0), (0.0, -0.85))): d.line([P(*a0), P(*b0)], fill=t(1.3), width=1)
    return im.resize((l, h), Image.BOX)


def main():
    tetes = PL._tetes().resize((PL.TETE * F, PL.TETE * F * PL.N_TETES), Image.LANCZOS)
    PL.L_AT, PL.H_AT, PL.CASE, PL.CASE_U = PL.L_AT * F, PL.H_AT * F, PL.CASE * F, PL.CASE_U * F
    PL._feuilles, PL._tetes = feuilles, lambda: tetes
    octets, im = PL.atlas(qualite=int(sys.argv[1]) if len(sys.argv) > 1 else 60)
    ici = os.path.dirname(os.path.abspath(__file__)); sortie = os.path.join(ici, '../../client/public/tex/feuilles-1.txt')
    with open(sortie, 'w') as f: f.write(base64.b64encode(octets).decode())
    print(len(octets), 'octets,', os.path.getsize(sortie), 'en base64', im.size); return im


if __name__ == '__main__':
    im = main()
    if len(sys.argv) > 2: im.save(sys.argv[2])
