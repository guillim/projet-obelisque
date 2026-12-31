#!/usr/bin/env python3
"""Grille de hauteurs de la butte Montmartre (T1243), au format `ReliefGrille` de `shared/relief.ts`.

Source : IGN, RGE ALTI 1 m (Licence Ouverte 2.0), service WMS de la Géoplateforme. Le brut (BIL, flottants 32 bits)
est gardé dans `tools/map/data/` (hors Git) ; seule la grille réduite `relief.json` est versionnée.

    python3 tools/lieux/butte/relief.py            # fabrique relief.json (retélécharge le brut s'il manque)
    python3 tools/lieux/butte/relief.py --mesures  # compare les pas, sans rien écrire
"""
import json, math, os, sys, urllib.request

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
sys.path.insert(0, os.path.join(RACINE, 'tools', 'map'))
from zones import projection

BRUT = os.path.join(RACINE, 'tools', 'map', 'data', 'butte-rgealti.bil')
EMPRISE = (2.3400, 48.8830, 2.3465, 48.8880)   # ouest, sud, est, nord
TAILLE = (477, 556)                            # pixels, environ 1 m
SERVICE = ('https://data.geopf.fr/wms-r?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES'
           '&STYLES=&FORMAT=image/x-bil;bits=32&CRS=CRS:84&BBOX=%s&WIDTH=%d&HEIGHT=%d')
# Grille : origine et axes du repère du lieu (`style.repere` de la fiche), en mètres ; u vers la droite, v vers la basilique.
CADRE = (-66.0, 66.0, -60.0, 184.0)
PAS = 3.0
# Voies marchables du dessin (docs/details-butte.md), [x0, y0, x1, y1] dans le repère du lieu : l'erreur se juge là. Place
# Saint-Pierre, place Suzanne-Valadon, square Louise-Michel, rue Foyatier, rue du Cardinal-Dubois, parvis du Sacré-Cœur.
MARCHE = [[-52, -54, 56, -36], [-60, -44, -34, 0], [-37, -39, 55, 117], [-61, -3, -53, 136], [-60, 112, 45, 150], [-39, 147, 42, 175.5]]


def brut():
    if not os.path.exists(BRUT):
        os.makedirs(os.path.dirname(BRUT), exist_ok=True)
        url = SERVICE % (','.join(map(str, EMPRISE)), *TAILLE)
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'map-survey/1.0'}), timeout=120) as r: octets = r.read()
        if len(octets) != 4 * TAILLE[0] * TAILLE[1]: raise SystemExit('réponse inattendue du service : %d octets' % len(octets))
        open(BRUT, 'wb').write(octets)
    return np.fromfile(BRUT, '<f4').reshape(TAILLE[1], TAILLE[0]).astype(float)


def lecteur():
    """Altitude IGN au point (x, y) du jeu, en mètres, bilinéaire (tableaux acceptés)."""
    z = brut()
    origine = json.load(open(os.path.join(RACINE, 'tools', 'map', 'concorde.json'), encoding='utf-8'))['origin']
    P = projection(); lat0, lon0 = origine
    ex, ny = P((lat0, lon0 + 1e-3)), P((lat0 + 1e-3, lon0)); det = ex[0] * ny[1] - ny[0] * ex[1]

    def lire(x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        lon = lon0 + 1e-3 * (x * ny[1] - ny[0] * y) / det; lat = lat0 + 1e-3 * (ex[0] * y - x * ex[1]) / det
        o, s, e, n = EMPRISE
        c = (lon - o) / (e - o) * TAILLE[0] - 0.5; r = (n - lat) / (n - s) * TAILLE[1] - 0.5
        i, j = np.floor(c).astype(int), np.floor(r).astype(int); t, u = c - i, r - j
        return (z[j, i] * (1 - t) + z[j, i + 1] * t) * (1 - u) + (z[j + 1, i] * (1 - t) + z[j + 1, i + 1] * t) * u
    return lire


def repere():
    x, y, cap = json.load(open(os.path.join(ICI, 'fiche.json'), encoding='utf-8'))['paquet']['style']['repere']
    a = math.radians(cap - 90.0); c, s = math.cos(a), math.sin(a)
    return (lambda u, v: (x + u * c - v * s, y + u * s + v * c)), round(cap - 90.0, 2)


def grille(pas, lire):
    """Moindres carrés : les sommets qui collent au mieux au relevé à 0,5 m (un simple échantillon rabote les murs d'un côté)."""
    jeu, cap = repere(); u0, u1, v0, v1 = CADRE
    nx, ny = int(math.ceil((u1 - u0) / pas)) + 1, int(math.ceil((v1 - v0) / pas)) + 1
    u, v = np.meshgrid(np.arange(0, (nx - 1) * pas + 1e-6, 0.5), np.arange(0, (ny - 1) * pas + 1e-6, 0.5))
    u, v = u.ravel(), v.ravel(); h = lire(*jeu(u0 + u, v0 + v)); bas = h.min()
    i = np.minimum((u / pas).astype(int), nx - 2); j = np.minimum((v / pas).astype(int), ny - 2); t, w = u / pas - i, v / pas - j
    idx = np.stack([j * nx + i, j * nx + i + 1, (j + 1) * nx + i, (j + 1) * nx + i + 1], 1)
    poids = np.stack([(1 - t) * (1 - w), t * (1 - w), (1 - t) * w, t * w], 1)
    A = np.zeros((nx * ny, nx * ny)); b = np.zeros(nx * ny)
    for k in range(4):
        np.add.at(b, idx[:, k], poids[:, k] * (h - bas))
        for q in range(4): np.add.at(A, (idx[:, k], idx[:, q]), poids[:, k] * poids[:, q])
    z = np.linalg.solve(A + 1e-6 * np.eye(nx * ny), b)
    bas += z.min(); z = np.round(100 * (z - z.min())).astype(int)
    x0, y0 = jeu(u0, v0)
    return {'x0': round(x0, 2), 'y0': round(y0, 2), 'pas': pas, 'nx': nx, 'ny': ny, 'cap': cap, 'z': [int(q) for q in z]}, float(bas)


def erreurs(g, bas, lire, aire):
    """Écart |grille - relevé| (m) sur les boîtes marchables `aire` (repère du lieu), tous les 0,5 m."""
    jeu, _ = repere(); u0, _, v0, _ = CADRE; z = np.array(g['z'], float).reshape(g['ny'], g['nx']) * 0.01; res = []
    for x0, y0, x1, y1 in aire:
        u, v = np.meshgrid(np.arange(x0, x1, 0.5), np.arange(y0, y1, 0.5)); u, v = u.ravel(), v.ravel()
        fu, fv = (u - u0) / g['pas'], (v - v0) / g['pas']; i = np.clip(fu.astype(int), 0, g['nx'] - 2); j = np.clip(fv.astype(int), 0, g['ny'] - 2); t, w = fu - i, fv - j
        h = (z[j, i] * (1 - t) + z[j, i + 1] * t) * (1 - w) + (z[j + 1, i] * (1 - t) + z[j + 1, i + 1] * t) * w
        res.append(h + bas - lire(*jeu(u, v)))
    return np.abs(np.concatenate(res))


def dans_grille(g, x, y):
    """Hauteur (m) de la grille au point (x, y) du jeu, comme `shared/relief.ts`."""
    a = math.radians(g['cap']); dx, dy = x - g['x0'], y - g['y0']; z = np.array(g['z'], float).reshape(g['ny'], g['nx']) * 0.01
    fu, fv = (dx * math.cos(a) + dy * math.sin(a)) / g['pas'], (dy * math.cos(a) - dx * math.sin(a)) / g['pas']; i, j = int(fu), int(fv); t, w = fu - i, fv - j
    return (z[j, i] * (1 - t) + z[j, i + 1] * t) * (1 - w) + (z[j + 1, i] * (1 - t) + z[j + 1, i + 1] * t) * w


# gares basse et haute du funiculaire (bouts de la voie OSM, repère du jeu) et dénivelé réel de 36 m, à 1,5 m près
GARES = ((491.0, 2611.0), (437.0, 2705.0))


def main():
    lire = lecteur()
    for pas in ([1.5, 2.0, 3.0, 4.0] if '--mesures' in sys.argv else [PAS]):
        g, bas = grille(pas, lire); e = erreurs(g, bas, lire, MARCHE); texte = json.dumps(g, separators=(',', ':'))
        print('pas %.1f m : %d × %d, %d octets, erreur max %.2f m, 99 %% %.2f m, moyenne %.2f m, zéro à %.2f m NGF, haut %.2f m'
              % (pas, g['nx'], g['ny'], len(texte), e.max(), np.percentile(e, 99), e.mean(), bas, max(g['z']) / 100))
    montee = dans_grille(g, *GARES[1]) - dans_grille(g, *GARES[0])
    print('funiculaire : %.2f m entre les gares (réel 36 m)' % montee)
    if abs(montee - 36.0) > 1.5: sys.exit('funiculaire hors tolérance')
    if '--mesures' not in sys.argv: open(os.path.join(ICI, 'relief.json'), 'w', encoding='utf-8').write(texte + '\n')


if __name__ == '__main__':
    main()
