"""Poteaux de rue (B1082, `pieces` genre « poteaux ») : `liste` [[x, y, degrés de la face, genre]]. « zone » : poteau brun et petit carré bleu ; « mat » :
lampadaire à crosse de 7,8 m qui porte un carré de stationnement, une plaque blanche et une flèche blanche à croix, sans un mot ; « ecran » : mât gris et grand
panneau vitré à deux faces, sans affiche. `files` [[x0, y0, x1, y1, n]] : files de potelets. D'après photos (docs/lieux/maubeuge3.md)."""
import math

from repere import Repere

BLEU, BLANC, ROUGE, GRIS, MAT, BRUN, CADRE = (24, 92, 168), (232, 232, 226), (186, 36, 34), (142, 146, 148), (112, 108, 100), (104, 60, 48), (58, 62, 62)


def _carre(R, u, z, l, h, c, sens=1):
    R.plan([(u, -l / 2, z - h / 2), (u, l / 2, z - h / 2), (u, l / 2, z + h / 2), (u, -l / 2, z + h / 2)], c, (sens, 0, 0))


def _disque(R, u, z, r, c, sens=1, n=10):
    R.plan([(u, r * math.cos(i * 2 * math.pi / n), z + r * math.sin(i * 2 * math.pi / n)) for i in range(n)], c, (sens, 0, 0))


def _zone(R):
    R.prisme(0, 0, 0.045, 0.04, 0, 2.75, 5, BRUN); _carre(R, 0.05, 2.45, 0.6, 0.6, BLANC); _carre(R, 0.056, 2.45, 0.54, 0.54, BLEU); _disque(R, 0.062, 2.32, 0.1, ROUGE, n=8); _carre(R, 0.062, 2.56, 0.26, 0.12, BLANC); _carre(R, 0.045, 2.45, 0.6, 0.6, GRIS, -1)


def _mat(R):
    R.prisme(0, 0, 0.13, 0.11, 0, 0.7, 7, MAT); R.prisme(0, 0, 0.1, 0.06, 0.7, 7.3, 6, MAT)
    for a, b, z0, z1 in ((0.0, 0.5, 7.28, 7.5), (0.4, 1.0, 7.5, 7.68), (0.9, 2.1, 7.68, 7.78)): R.bloc(-0.05, a, 0.05, b, z0, z1, MAT, 'hbsnoe')
    R.bloc(-0.17, 1.55, 0.17, 2.25, 7.6, 7.68, CADRE, 'hbsnoe')
    _carre(R, 0.1, 3.55, 0.62, 0.62, BLANC); _carre(R, 0.106, 3.55, 0.55, 0.55, BLEU)
    for y0, y1, z0, z1 in ((-0.12, -0.05, 3.36, 3.74), (-0.05, 0.12, 3.67, 3.74), (-0.05, 0.12, 3.5, 3.57), (0.06, 0.12, 3.57, 3.67)): R.plan([(0.112, y0, z0), (0.112, y1, z0), (0.112, y1, z1), (0.112, y0, z1)], BLANC, (1, 0, 0))
    _carre(R, 0.1, 2.98, 0.62, 0.42, BLANC); _carre(R, 0.09, 3.33, 0.62, 1.1, GRIS, -1)
    for s in (1, -1): R.plan([(0.11 * s, -0.5, 2.3), (0.11 * s, 0.55, 2.3), (0.11 * s, 0.75, 2.47), (0.11 * s, 0.55, 2.64), (0.11 * s, -0.5, 2.64)], BLANC if s > 0 else GRIS, (s, 0, 0))
    R.plan([(0.116, -0.44, 2.35), (0.116, -0.2, 2.35), (0.116, -0.2, 2.59), (0.116, -0.44, 2.59)], ROUGE, (1, 0, 0)); R.plan([(0.122, -0.39, 2.45), (0.122, -0.25, 2.45), (0.122, -0.25, 2.49), (0.122, -0.39, 2.49)], BLANC, (1, 0, 0)); R.plan([(0.122, -0.34, 2.4), (0.122, -0.3, 2.4), (0.122, -0.3, 2.54), (0.122, -0.34, 2.54)], BLANC, (1, 0, 0))
    for z in (2.41, 2.53): R.plan([(0.116, -0.12, z - 0.02), (0.116, 0.42, z - 0.02), (0.116, 0.42, z + 0.02), (0.116, -0.12, z + 0.02)], CADRE, (1, 0, 0))


def _ecran(R):
    R.prisme(0, 0, 0.2, 0.2, 0, 3.0, 8, GRIS); R.bloc(-0.17, -0.5, 0.17, 1.9, 3.0, 6.2, CADRE, 'hbsnoe')
    for s in (1, -1):
        for z0, z1, c in ((3.12, 4.2, (150, 164, 170)), (4.2, 6.08, (206, 210, 204))): R.plan([(0.175 * s, -0.38, z0), (0.175 * s, 1.78, z0), (0.175 * s, 1.78, z1), (0.175 * s, -0.38, z1)], c, (s, 0, 0))


GENRES = {'zone': (_zone, 0.05, 2.75), 'mat': (_mat, 0.13, 7.8), 'ecran': (_ecran, 0.2, 6.2)}


def poser(B, q):
    for x, y, cap, genre in q['liste']:
        dessin, r, h = GENRES[genre]
        if B.p.lire(B.p.chaussee, x, y) or not B.ok(x, y, 0.2): print('poteau refusé', x, y); continue
        dessin(Repere(B.F, x, y, math.radians(cap))); B.solide(x, y, r, r, 'zone-potelet', h); B.prendre(x, y, 0.35); B.ombre(x, y, r, r, h, 0.5)
    for x0, y0, x1, y1, n in q.get('files', []):
        for i in range(n):
            x, y = x0 + (x1 - x0) * i / (n - 1), y0 + (y1 - y0) * i / (n - 1)
            if not B.ok(x, y, 0.1): print('potelet refusé', round(x, 2), round(y, 2)); continue
            B.poses.setdefault('potelet', []).extend([round(x, 2), 0.0, round(-y, 2), 0.0, 1.0]); B.solide(x, y, 0.07, 0.07, 'zone-potelet', 1.05); B.prendre(x, y, 0.12)
