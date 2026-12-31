#!/usr/bin/env python3
"""Hauteurs de la butte Montmartre (T1243, T1244), au format `ReliefGrille` de `shared/relief.ts`.

Source : IGN, RGE ALTI 1 m (Licence Ouverte 2.0), service WMS de la Géoplateforme. Le brut (BIL, flottants 32 bits)
est gardé dans `tools/map/data/` (hors Git) ; seules les hauteurs réduites sont versionnées.
Le relevé donne la pente ; les paliers, volées et pieds de murs viennent du plan (`commun/butte_plan.py`), qui les aplanit.

    python3 tools/lieux/butte/relief.py            # fabrique relief.json et terrain.json (retélécharge le brut s'il manque)
    python3 tools/lieux/butte/relief.py --mesures  # écart au relevé, sans rien écrire
"""
import json, math, os, sys, urllib.request

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, '..', '..', '..'))
sys.path.insert(0, os.path.join(RACINE, 'tools', 'map'))
from zones import projection
sys.path.insert(0, os.path.join(RACINE, 'tools', 'lieux', 'commun'))
import butte_plan as BP

BRUT = os.path.join(RACINE, 'tools', 'map', 'data', 'butte-rgealti.bil')
EMPRISE = (2.3400, 48.8830, 2.3465, 48.8880)   # ouest, sud, est, nord
TAILLE = (477, 556)                            # pixels, environ 1 m
SERVICE = ('https://data.geopf.fr/wms-r?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES'
           '&STYLES=&FORMAT=image/x-bil;bits=32&CRS=CRS:84&BBOX=%s&WIDTH=%d&HEIGHT=%d')
ZERO = 71.59                                   # altitude NGF du zéro du lieu
MONTEE = 0.74
PORTEE = 6.0                                   # portée, en mètres, de l'écart qu'une plaque laisse autour d'elle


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


def lisser(z, sigma):
    """Flou gaussien séparable : le relevé garde des arêtes de murs que les plaques redonnent franches."""
    r = int(math.ceil(3 * sigma)); k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2); k /= k.sum()
    for axe in (0, 1): z = np.apply_along_axis(lambda q: np.convolve(np.pad(q, r, mode='edge'), k, 'valid'), axe, z)
    return z


def terrain(lire, zero):
    """Sommets au pas de `BP.GROS` mètres sur tout le sol dessiné, pour ce qui dépasse de la grille du jeu ; plat sous la basilique."""
    jeu, _ = repere(); u0, v0, u1, v1 = BP.DESSIN; p = BP.GROS
    U, V = np.meshgrid(np.arange(u0, u1 + 0.1, p), np.arange(v0, v1 + 2.1, p))
    dq = np.arange(-3.5, 3.6, 1.0); z = sum(lire(*jeu(U + a, V + b)) for a in dq for b in dq) / len(dq) ** 2 - zero
    # la rue remonte au nord de la halle : le trottoir reste sous l'appui de ses baies, le talus reprend au-delà
    z = np.minimum(z, BP.MONUMENTS['halle'][3] + 0.3 + 0.8 * (np.maximum(0, 68 - U) + np.maximum(0, V - 44)))
    a, b, c, d = BP.BASILIQUE; z[(U >= a - 2.1) & (U <= c + 2.1) & (V >= b)] = BP.HAUT
    return U, V, z


def champ(lire, zero, gros):
    """Le relevé lissé, tenu par les plaques du plan ; entre deux plaques, l'écart s'éteint en pente douce (équation de Laplace amortie)."""
    jeu, _ = repere(); u0, v0, u1, v1 = BP.GRILLE; U, V = np.meshgrid(np.arange(u0, u1 + 1.0), np.arange(v0, v1 + 1.0))
    B = lisser(lire(*jeu(U, V)) - zero, 2.0)
    fu, fv = (U - BP.DESSIN[0]) / BP.GROS, (V - BP.DESSIN[1]) / BP.GROS; i, j = np.minimum(fu.astype(int), gros.shape[1] - 2), np.minimum(fv.astype(int), gros.shape[0] - 2); t, w = fu - i, fv - j
    G = (gros[j, i] * (1 - t) + gros[j, i + 1] * t) * (1 - w) + (gros[j + 1, i] * (1 - t) + gros[j + 1, i + 1] * t) * w
    k = np.clip(np.minimum(np.minimum(U - u0, u1 - U), np.minimum(V - v0, v1 - V)) / 5.0, 0, 1); B = G + k * (B - G)
    H, tenu = B.copy(), np.zeros(B.shape, bool); BP.tenir(H, tenu, U, V)
    bord = np.zeros(B.shape, bool); bord[0] = bord[-1] = bord[:, 0] = bord[:, -1] = True; H[bord] = G[bord]; tenu |= bord
    E = np.where(tenu, H - B, 0.0); libre = ~tenu; damier = (np.arange(E.shape[0])[:, None] + np.arange(E.shape[1])) % 2 == 0; f = 4 + 1 / PORTEE ** 2
    for _ in range(600):
        for c in (damier, ~damier):
            S = np.zeros_like(E); S[1:-1, 1:-1] = E[:-2, 1:-1] + E[2:, 1:-1] + E[1:-1, :-2] + E[1:-1, 2:]; q = c & libre; E[q] += 1.7 * (S[q] / f - E[q])
    # une pelouse qui bute sur une plaque ou longe un raidillon : elle est remblayée, pas plus de MONTEE par mètre
    H = B + E; doux = libre & BP.dans_aire(U, V, -1) & ~((U <= -30) & (V > 76) & (V < 112))
    for _ in range(120):
        P = np.pad(H, 1, mode='edge'); v4 = np.stack([P[:-2, 1:-1], P[2:, 1:-1], P[1:-1, :-2], P[1:-1, 2:]])
        H = np.where(doux, np.maximum(H, v4.max(0) - MONTEE), H)
    return U, V, H, tenu


# gares basse et haute du funiculaire (bouts de la voie OSM, repère du jeu) : leur dénivelé juge l'échelle du relevé (réel 36 m, à 1,5 m près)
GARES = ((491.0, 2611.0), (437.0, 2705.0))


def main():
    lire = lecteur(); jeu, cap = repere()
    TU, TV, T = terrain(lire, ZERO); U, V, H, tenu = champ(lire, ZERO, T)
    brut_ = lire(*jeu(U, V)) - ZERO; a = BP.dans_aire(U, V); e = np.abs(H - brut_)[a]
    print('écart au relevé sur le sol praticable : moyenne %.2f m, 90 %% %.2f m, max %.2f m ; %d sommets sur %d tenus' % (e.mean(), np.percentile(e, 90), e.max(), tenu.sum(), tenu.size))
    montee = float(lire(*GARES[1]) - lire(*GARES[0])); print('funiculaire : %.2f m entre les gares au relevé (réel 36 m)' % montee)
    if abs(montee - 36.0) > 1.5: sys.exit('funiculaire hors tolérance')
    if '--mesures' in sys.argv: return
    x0, y0 = jeu(*BP.GRILLE[:2])
    g = {'x0': round(x0, 2), 'y0': round(y0, 2), 'pas': 1, 'nx': H.shape[1], 'ny': H.shape[0], 'cap': cap, 'z': [int(q) for q in np.round(100 * H).astype(int).ravel()]}
    texte = json.dumps(g, separators=(',', ':')); open(os.path.join(ICI, 'relief.json'), 'w', encoding='utf-8').write(texte + '\n')
    open(os.path.join(ICI, 'terrain.json'), 'w', encoding='utf-8').write(json.dumps({'nx': T.shape[1], 'ny': T.shape[0], 'z': [int(q) for q in np.round(100 * T).astype(int).ravel()]}, separators=(',', ':')) + '\n')
    print('grille %d × %d au pas de 1 m, %d octets, de %.2f à %.2f m' % (g['nx'], g['ny'], len(texte), H.min(), H.max()))


if __name__ == '__main__':
    main()
