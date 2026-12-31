"""T779 (docs/lieux/devantures-hd.md, « La beauté ») : le dedans des parfumeries, des boutiques de cosmétiques, de savons et de soins, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Deux décors dans un seul atlas : `clair` (laque blanche, rayons éclairés par derrière) et `ancien` (noyer, laiton,
flacons d'apothicaire). Le mur du fond n'est peint que là où il porte des rayons, de 0,95 à 2,45 m : meubles bas et corniche sont en volume (`salle`).
Le verre est peint : un seul dessin (`verre`) sert aux murs et aux images collées sur les flacons en volume. Aucune marque : une étiquette ne porte que des filets."""
import math, random

import numpy as np

import etalages_pres as E
from devanture_pres import Atelier, Palette, Peinture, bruit, flou, lin
from etalages_pres import SOL, teinte

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'beaute', 8.4, 3.0, 2.95, 0.56, (1.1, 1.0, 0.86)      # la boutique modèle
LAMPES = [(s, -1.15, 2.6, 1.05) for s in (0.9, 2.5, 4.1, 5.7, 7.3)] + [(s, -2.0, 2.7, 0.8) for s in (1.6, 4.2, 6.8)] + [(s, -0.3, 2.55, 0.6) for s in (0.9, 2.7, 4.5, 6.3, 7.7)]
MUR, RAYONS = 8.28, (0.95, 2.45)                                                    # largeur peinte du mur du fond (m) ; de quelle hauteur à quelle hauteur il porte des rayons, depuis le sol de la salle
VITRINE, TABLE, COMPTOIR = 0.42, SOL + 0.8, SOL + 0.96                               # dessus du podium de vitrine, d'une table et du comptoir (`z` de la façade)

# un intérieur à part les reprend dans son propre atlas (`{**MATIERES, …}`, `{**COULEURS, …}`, puis `peindre(A)`)
MATIERES = {
    'laiton': ((204, 158, 92), 'brosse', 0.12, 0.34, 0.65, 3), 'noyer': ((92, 54, 34), 'bois', 0.3, 0.6, 0.0, 4), 'laque': ((236, 230, 222), 'peint', 0.03, 0.55, 0.0, 5), 'chene': ((186, 146, 102), 'bois', 0.2, 0.75, 0.0, 6),
    'marbre': ((222, 214, 202), 'pierre', 0.09, 0.45, 0.0, 9), 'velours': ((186, 116, 112), 'toile', 0.08, 0.95, 0.0, 7), 'savon': ((232, 214, 178), 'pierre', 0.1, 0.8, 0.0, 10)}
COULEURS = {'lumiere': (255, 249, 238), 'c-noir': (30, 27, 29, 0.5), 'c-blanc': (246, 243, 238), 'c-rose': (232, 170, 172), 'c-nude': (214, 164, 134), 'c-rouge': (172, 28, 44), 'c-prune': (116, 44, 76), 'c-verre': (206, 218, 218, 0.4),
            'c-sauge': (150, 170, 138), 'c-lavande': (170, 158, 196), 'c-miel': (206, 148, 66), 'c-encre': (44, 58, 78), 'c-feuille': (72, 100, 58), 'c-petale': (246, 214, 208), 'c-papier': (238, 228, 206), 'c-champagne': (222, 196, 156)}
# les verres : ce qu'on voit à travers, et le papier collé dessus
VERRES = {'rose': (238, 158, 164), 'champagne': (240, 204, 138), 'eau': (166, 208, 226), 'ambre': (170, 88, 24), 'emeraude': (62, 124, 88), 'lilas': (190, 168, 222), 'fume': (74, 64, 72), 'cobalt': (36, 62, 138)}


def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, (704, 512), 256, ((512, 256, 704, 512),)); peindre(A); return A


# ---------------------------------------------------------------- la peinture
def metal(t, c):
    """Un bouchon tourné ou une feuille d'or : clair, sombre, clair, comme un cylindre poli."""
    return lin(c) * (0.42 + 1.5 * np.exp(-((t + 0.42) / 0.16) ** 2) + 0.75 * np.exp(-((t - 0.5) / 0.2) ** 2) + 0.35 * (1 - t * t))[..., None]
BOUCHONS = {'or': (206, 156, 78), 'argent': (178, 182, 188), 'noir': (34, 31, 34), 'blanc': (214, 210, 204), 'bois': (142, 96, 58), 'rose': (206, 132, 128)}


def verre(p, x, y, l, h, c, forme='cube', bouchon='or', papier=None, corps=0.7, plein=0.86, jour=1.35, fonce=1.0, e=0.05):
    """Un flacon de verre peint sur `p`, pied en (x, y) : la lumière passe au milieu, le bord réfracte (sombre, puis un filet clair), le fond est épais, le parfum
    s'arrête à `plein`, deux reflets de fenêtre sur la gauche et la droite. `jour` : la lumière derrière lui ; `corps` : la part du verre dans la hauteur."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + h)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / h; w = np.clip(v / corps, 0, 1.0001)
    r = {'cube': 1 - 0.06 * (w > 0.97), 'rond': np.sqrt(np.clip(1 - (w * 1.94 - 0.94) ** 2, 0.03, 1)), 'epaule': np.where(w > 0.72, 1 - 0.68 * np.clip((w - 0.72) / 0.28, 0, 1) ** 1.5, 1.0),
         'galbe': 0.72 + 0.28 * np.cos((w - 0.22) * 5.2), 'cone': 1 - 0.55 * w, 'evase': 0.62 + 0.38 * w}[forme]
    d = v <= corps; t = np.clip(u / r, -1.2, 1.2); a = np.abs(t); m = d & (a <= 1); T = lin(c); J = jour * (0.82 + 0.3 * w)
    liq = T * (J * (0.66 + 0.62 * (1 - t * t)))[..., None]; vide = (0.35 * T + 0.62) * (J * 0.86)[..., None]; col = np.where((w < plein)[..., None], liq, vide)
    col = np.where((np.abs(w - plein) < 0.018)[..., None], col * 0.55, col)                                           # la surface du parfum
    col *= np.where(a > 0.74, 0.5, 1.0)[..., None]; col = np.where(((a > 0.87) & (a < 0.96))[..., None], (0.4 * T + 0.6) * (0.95 * J)[..., None], col)
    fond_ = w < 0.13; col = np.where(fond_[..., None], (0.55 * T + 0.45) * (J * (0.62 + 0.9 * (w < 0.075)))[..., None], col); col = np.where((np.abs(w - 0.13) < 0.016)[..., None], col * 0.4, col)
    if papier is not None:
        P = lin(papier); q = (a < 0.56) & (w > 0.26) & (w < 0.62); g = (0.9 + 0.35 * (1 - t * t)) * 0.95; col = np.where(q[..., None], P * g[..., None], col); encre = lin((70, 50, 42)) if np.mean(papier) > 120 else lin((226, 190, 120))
        for s0, s1, k in ((0.515, 0.55, 0.34), (0.43, 0.45, 0.22), (0.37, 0.385, 0.28)): col = np.where((q & (w > s0) & (w < s1) & (a < k))[..., None], encre * 0.95, col)
        col = np.where((q & ((a > 0.5) | (w < 0.29) | (w > 0.59)))[..., None], col * 0.72 + encre * 0.12, col)
    col *= fonce
    for t0, s, f, w0, w1 in ((-0.6, 0.07, 1.7, 0.16, 0.93), (-0.42, 0.03, 0.8, 0.3, 0.9), (0.66, 0.045, 0.75, 0.2, 0.86)): col += (f * np.exp(-((t - t0) / s) ** 2) * (w > w0) * (w < w1))[..., None]
    if corps < 1:
        b = BOUCHONS.get(bouchon); k = np.clip((v - corps) / (1 - corps), 0, 1); col_ = 0.34 if forme in ('rond', 'epaule', 'cone', 'galbe') else 0.5; rb = np.where(k < 0.16, col_ * 0.55, col_)
        if bouchon == 'boule': rb = np.where(k < 0.2, 0.16, 0.36 * np.sqrt(np.clip(1 - ((k - 0.6) / 0.4) ** 2, 0, 1)))
        n = (v > corps) & (np.abs(u) < rb); q = np.clip(u / np.maximum(rb, 1e-3), -1, 1)
        cb = metal(q, b) if b is not None else (0.5 * T + 0.5) * (jour * (0.55 + 0.5 * (1 - q * q) + 1.2 * np.exp(-((q + 0.4) / 0.2) ** 2 - ((k - 0.72) / 0.12) ** 2)))[..., None]
        cb = cb * np.where(k < 0.16, 1.15, 1.0)[..., None]; col = np.where((n & ~m)[..., None], cb, col); m = m | n
    p._poser(z, m, np.full(X.shape, e), np.clip(col, 0, 2.55), 1.0001)


def tube(p, x, y, l, h, c, bouchon, jour=1.2):
    """Un tube de crème debout sur son bouchon : pincé en haut."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + h)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / h; r = np.where(v < 0.2, 0.7, 0.8 + 0.2 * v); t = u / r; g = jour * (0.55 + 0.5 * (1 - t * t) + 0.5 * np.exp(-((t + 0.45) / 0.14) ** 2)); col = lin(c) * g[..., None]
    col = np.where((v < 0.2)[..., None], metal(t, BOUCHONS[bouchon]), col); col = np.where(((v > 0.94) | (np.abs(v - 0.2) < 0.02))[..., None], col * 0.7, col); col = np.where(((np.abs(v - 0.62) < 0.035) & (np.abs(t) < 0.5) | (np.abs(v - 0.52) < 0.015) & (np.abs(t) < 0.35))[..., None], lin((96, 74, 66)), col); p._poser(z, np.abs(t) <= 1, np.full(X.shape, 0.04), np.clip(col, 0, 2.5), 1.0001)
def pot(p, x, y, l, h, c, bouchon, jour=1.2):
    """Un pot de crème et son couvercle."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + h)
    if X is None: return
    u, v = (X - x) / (l / 2), (Y - y) / h; g = jour * (0.5 + 0.5 * (1 - u * u) + 0.6 * np.exp(-((u + 0.5) / 0.12) ** 2)); col = np.where((v > 0.62)[..., None], metal(u, BOUCHONS[bouchon]), lin(c) * g[..., None]); col = np.where((np.abs(v - 0.62) < 0.04)[..., None], col * 0.4, col); p._poser(z, np.abs(u) <= 1, np.full(X.shape, 0.04), np.clip(col, 0, 2.5), 1.0001)
def coffret(p, x, y, l, h, c, ruban, jour=1.1):
    """L'étui de carton à côté de son flacon : filet, étiquette, arête éclairée."""
    z, X, Y = p._zone(x - l / 2, x + l / 2, y, y + h)
    if X is None: return
    u, v = (X - x) / l + 0.5, (Y - y) / h; col = lin(c) * (jour * (0.75 + 0.35 * v))[..., None]; col = np.where((u > 0.86)[..., None], col * 0.55, col)
    b = (np.minimum(u, 0.86 - u) < 0.12) | (np.minimum(v, 1 - v) < 0.07); col = np.where((b & (np.minimum(u, 0.86 - u) > 0.07) & (np.minimum(v, 1 - v) > 0.04))[..., None], lin(ruban) * jour, col); col = np.where(((np.abs(v - 0.58) < 0.03) & (np.abs(u - 0.43) < 0.2) | (np.abs(v - 0.48) < 0.015) & (np.abs(u - 0.43) < 0.13))[..., None], lin(ruban) * jour, col); p._poser(z, (u >= 0) & (u <= 1), np.full(X.shape, 0.05), col, 1.0001)
def ombre(p, x0, x1, y, h=0.03):
    """Le pied d'un groupe, posé sur sa tablette."""
    z, X, Y = p._zone(x0, x1, y, y + h)
    if X is not None: p.c[z] *= (0.45 + 0.55 * np.clip((Y - y) / h, 0, 1))[..., None]
def lueur(p, x0, x1, y0, y1, c, haut, bas, milieu, e=0.0):
    """Un fond de rayon éclairé : `haut` sous la tablette du dessus, `bas` au ras de l'autre."""
    z, X, Y = p._zone(x0, x1, y0, y1); v = (Y - y0) / (y1 - y0); b = np.minimum(X - x0, x1 - X); g = milieu + (haut - milieu) * np.clip((v - 0.35) / 0.65, 0, 1) ** 2.2 + (bas - milieu) * np.clip(1 - v / 0.3, 0, 1) ** 2; g *= 0.72 + 0.28 * np.clip(b / 0.1, 0, 1); p.e[z] = e; p.c[z] = lin(c) * g[..., None]; p.g[z] = 1.0001


def groupe(p, R, x, fin, y, h, jour, tons, papiers, bouchons, formes, fonce=1.0, etui=0.45):
    """Une ligne de parfum : le même flacon en trois ou quatre tailles, parfois son étui. Rend où elle finit."""
    c, f, b, pa = teinte(R, R.choice(tons), 0.08), R.choice(formes), R.choice(bouchons), R.choice(papiers); H = h * R.uniform(0.58, 0.88); l = H * R.uniform(0.38, 0.62); x0 = x
    for k in range(R.randint(2, 5)):
        q = 1 - 0.13 * (k % 3)
        if x + l * q > fin: break
        verre(p, x + l * q / 2, y, l * q, H * q, c, f, b, pa, 0.7 if f != 'epaule' else 0.76, R.uniform(0.7, 0.9), jour * R.uniform(0.92, 1.06), fonce); x += l * q + R.uniform(0.006, 0.018)
    if R.random() < etui and x + l * 0.95 < fin: coffret(p, x + l * 0.45, y, l * 0.85, H * 0.86, [0.35 * v + 0.65 * w for v, w in zip(c, (238, 230, 222))] if R.random() < 0.6 else c, BOUCHONS['or'], jour * 0.8); x += l * 0.95
    ombre(p, x0, x, y); return x + R.uniform(0.025, 0.07)


def _mur_clair():
    """Le mur éclairé : des travées de laque blanche inégales, chacune sa maison et sa couleur ; le maquillage, les soins et une image entre elles."""
    p = Peinture(MUR, RAYONS[1] - RAYONS[0], (704, 128), (236, 230, 222)); R = random.Random(17); Y = (0.03, 0.39, 0.75, 1.11, 1.47)
    travees = [(0.0, 1.22, 'parfum', ('rose', 'champagne')), (1.22, 2.24, 'maquillage', ()), (2.24, 3.42, 'parfum', ('eau', 'lilas')), (3.42, 4.16, 'image', ()), (4.16, 5.34, 'soin', ()), (5.34, 6.5, 'parfum', ('champagne', 'ambre', 'fume')), (6.5, 7.3, 'soin', ()), (7.3, 8.28, 'parfum', ('emeraude', 'eau', 'champagne'))]
    for a, b, genre, tons in travees:
        x0, x1 = a + 0.03, b - 0.03
        if genre == 'image': z, X, V = p._zone(x0, x1, 0.03, 1.47); p.c[z] = _petales((X - x0) / (x1 - x0), (V - 0.03) / 1.44) * 1.45; p.g[z] = 1.0001; verre(p, (a + b) / 2, 0.2, 0.3, 0.62, VERRES['rose'], 'cube', 'or', (246, 238, 230), 0.72, 0.84, 1.5); ombre(p, x0, x1, 0.03, 0.2); continue
        for i, (y, y1) in enumerate(zip(Y, Y[1:])):
            h = y1 - y - 0.022; lueur(p, x0, x1, y, y + h, {'parfum': (252, 236, 220), 'maquillage': (250, 226, 218), 'soin': (244, 242, 230)}[genre], 1.6, 0.95, 0.86); x = x0 + 0.03 + R.uniform(0, 0.03)
            if genre == 'parfum':
                while x < x1 - 0.09: x = groupe(p, R, x, x1 - 0.02, y, h, 1.35, [VERRES[t] for t in tons], ((250, 246, 238), None, None, (40, 34, 36)), ('or', 'argent', 'noir', 'noir', 'blanc'), ('cube', 'cube', 'rond', 'epaule', 'evase', 'galbe'))
            elif genre == 'soin':
                while x < x1 - 0.1:
                    c = R.choice(((244, 240, 230), (206, 222, 196), (238, 214, 204), (214, 224, 232), (240, 226, 180))); bo = R.choice(('blanc', 'or', 'bois', 'argent')); g = R.randint(0, 3); s = x; H = h * R.uniform(0.5, 0.85)
                    for _ in range(R.randint(3, 5)):
                        l = {0: H * 0.34, 1: 0.095, 2: H * 0.34, 3: H * 0.42}[g]
                        if x + l > x1 - 0.02: break
                        (tube(p, x + l / 2, y, l, H, teinte(R, c, 0.03), bo) if g == 0 else pot(p, x + l / 2, y, l, 0.075, c, bo) if g == 1 else verre(p, x + l / 2, y, l, H, (176, 96, 34) if R.random() < 0.9 else c, 'epaule', 'noir', (244, 238, 222), 0.76, 0.8, 1.15) if g == 2 else coffret(p, x + l / 2, y, l, H, c, (120, 100, 80))); x += l + 0.012
                    if g == 1 and R.random() < 0.7: [pot(p, s + 0.1 + 0.107 * k, y + 0.075, 0.095, 0.075, c, bo) for k in range(2)]
                    ombre(p, s, x, y); x += R.uniform(0.03, 0.06)
            else:                                                                   # le maquillage : fonds de teint du clair au foncé, rouges, poudriers ouverts
                n = 0
                while x < x1 - 0.06:
                    if i in (1, 3): c = np.array((246, 214, 188)) * (1 - 0.62 * n / 17) if i == 3 else np.array([(214, 60, 80), (178, 24, 44), (226, 120, 124), (140, 34, 62), (238, 150, 130), (196, 44, 40)][n % 6]); (tube if i == 1 else lambda *q: verre(*q[:6], 'cube', 'noir', None, 0.7, 0.95, 1.05))(p, x + 0.022, y, 0.042, h * (0.62 if i == 3 else 0.5) * R.uniform(0.96, 1.03), tuple(c), 'or'); x += 0.052
                    else:
                        p.boite(x, x + 0.2, y, y + 0.24, 0.04, (46, 38, 42), 0.35)
                        for q in range(12): xx, yy = x + 0.015 + 0.0445 * (q % 4), y + 0.018 + 0.072 * (q // 4); p.boite(xx, xx + 0.037, yy, yy + 0.06, 0.05, teinte(R, ((236, 178, 160), (214, 128, 120), (170, 92, 80), (240, 206, 176), (150, 70, 90), (206, 160, 120))[(q + n + i) % 6], 0.12), 1.15)
                        x += 0.235
                    n += 1
            p.boite(x0, x1, y1 - 0.022, y1, 0.06, (255, 250, 242), 1.9)                                   # le chant lumineux de la tablette
        for x in (a, b): p.boite(max(0, x - 0.03), min(MUR, x + 0.03), 0, 1.5, 0.07, (240, 233, 224))
    p.boite(0, MUR, 0, 0.03, 0.07, (214, 200, 180)); v = p.finir(lambda X, Y: np.full(X.shape, 1.12)); return v


def _petales(u, v):
    """Une grande fleur floue, très près : ce que montre une image de parfum, sans visage ni nom."""
    c = np.ones((*u.shape, 3)) * lin((240, 206, 198)) * (0.75 + 0.5 * v[..., None]); R = random.Random(6)
    for k in range(26):
        a = 2.4 * k; q = 0.52 - 0.018 * k; x, y, r = 0.55 + q * math.cos(a) * 0.9, 0.62 + q * math.sin(a) * 0.62, 0.36 - 0.007 * k; w = ((u - x) * math.cos(a) + (v - y) * 1.5 * math.sin(a)) / r; s = (-(u - x) * math.sin(a) + (v - y) * 1.5 * math.cos(a)) / (r * 0.85); d = w * w + s * s; m = np.clip((1 - d) * 9, 0, 1)[..., None]
        p = lin(teinte(R, ((238, 150, 158), (246, 196, 190), (222, 112, 130), (250, 222, 212))[k % 4], 0.05)) * (0.62 + 0.62 * np.clip(0.5 + 0.5 * w, 0, 1))[..., None]; c = c * (1 - m) + p * m
    return c


def _mur_ancien():
    """Les armoires de noyer d'un vieux parfumeur : montants cannelés, filets d'or, bocaux d'ambre et de cobalt, tiroirs à boutons, une glace fanée."""
    p = Peinture(MUR, RAYONS[1] - RAYONS[0], (704, 128), (84, 48, 30)); R = random.Random(29); p.c *= (1 + 0.3 * bruit(p.h, p.w, (90, 4), 5))[..., None]
    travees = [(0.0, 1.16, 'ambre'), (1.16, 2.02, 'tiroirs'), (2.02, 3.2, 'cobalt'), (3.2, 4.14, 'glace'), (4.14, 5.32, 'ambre'), (5.32, 6.3, 'coffrets'), (6.3, 7.2, 'emeraude'), (7.2, 8.28, 'ambre')]
    for a, b, genre in travees:
        x0, x1 = a + 0.06, b - 0.06; m = (x0 + x1) / 2
        if genre == 'glace':
            z, X, V = p._zone(x0 + 0.03, x1 - 0.03, 0.06, 1.34); u, v = (X - x0) / (x1 - x0), V / 1.4; g = lin((150, 132, 104)) * (0.45 + 0.5 * v[..., None]); f = (u > 0.2) & (u < 0.72) & (v > 0.3) & (v < 0.86); g[f] = lin((214, 214, 204)) * 1.15; g[f & (np.abs(u - 0.46) < 0.02) | f & (np.abs(v - 0.66) < 0.014)] = lin((74, 48, 34)); g = np.stack([flou(g[..., k], 5) for k in range(3)], -1)
            g += (0.55 * np.clip(1 - np.abs(u - 0.15 - 0.4 * v) / 0.07, 0, 1) ** 0.5)[..., None] * 0.6; p.c[z] = g; p.g[z] = 1.0001; n = 0
            for x, h in ((0.14, 0.34), (0.3, 0.26), (0.47, 0.4), (0.66, 0.28)): verre(p, x0 + x, 0.07, h * 0.52, h, (VERRES['champagne'], VERRES['ambre'], VERRES['rose'], VERRES['cobalt'])[n], ('rond', 'galbe', 'cone', 'epaule')[n], 'boule', None, 0.68, 0.7, 1.1); n += 1
            p.boite(x0, x1, 0.02, 0.06, 0.1, (196, 150, 82))
        elif genre == 'tiroirs':
            for i in range(5):
                for k in range(4): w = (x1 - x0) / 4; xx, yy = x0 + w * k, 0.05 + 0.262 * i; p.boite(xx + 0.008, xx + w - 0.008, yy, yy + 0.246, 0.03, teinte(R, (124, 74, 44), 0.12)); p.boite(xx + 0.022, xx + w - 0.022, yy + 0.018, yy + 0.228, 0.015, teinte(R, (108, 62, 37), 0.1)); p.boite(xx + w * 0.24, xx + w * 0.76, yy + 0.14, yy + 0.19, 0.03, (228, 214, 180), 1.05); p.boite(xx + w * 0.33, xx + w * 0.67, yy + 0.16, yy + 0.168, 0.031, (90, 60, 44), 0.8); p.boule(xx + w / 2, yy + 0.085, 0.017, 0.017, 0.03, (236, 182, 96))
        else:
            for i, y in enumerate((0.05, 0.49, 0.93)):
                h = (0.42, 0.42, 0.4)[i]; lueur(p, x0, x1, y, y + h, (206, 142, 84), 1.35, 0.5, 0.55); x = x0 + 0.02 + R.uniform(0, 0.03); T = VERRES.get(genre)
                while x < x1 - 0.1:
                    if genre == 'coffrets' and i != 1:
                        l = R.uniform(0.11, 0.17); c = R.choice(((222, 206, 176), (168, 92, 88), (90, 112, 96), (204, 164, 150), (62, 72, 98))); yy = y
                        for _ in range(R.randint(1, 3)): q = R.uniform(0.07, 0.11); coffret(p, x + l / 2, yy, l, q, teinte(R, c, 0.1), BOUCHONS['or'], 1.0); yy += q
                        ombre(p, x, x + l, y); x += l + 0.02; continue
                    f = R.choice(('epaule', 'epaule', 'epaule', 'rond', 'galbe')); H = h * R.uniform(0.6, 0.86); l = H * R.uniform(0.38, 0.5); c = teinte(R, T or VERRES['champagne'], 0.18); s = x; j = R.uniform(1.1, 1.4) * (1.5 if genre in ('cobalt', 'emeraude') else 1.15); bo = R.choice(('boule', 'boule', 'or', 'bois')); pa = (236, 220, 180) if R.random() < 0.85 else None
                    for k in range(R.randint(2, 5)):
                        if x + l > x1 - 0.01: break
                        verre(p, x + l / 2, y, l, H * (1 + 0.03 * (k % 2)), c, f, bo, pa, 0.76, R.uniform(0.55, 0.92), j, 0.95); x += l + 0.01
                    ombre(p, s, x, y); x += R.uniform(0.015, 0.05)
                p.boite(x0, x1, y - 0.03, y, 0.1, (142, 88, 52)); p.boite(x0, x1, y - 0.018, y - 0.01, 0.101, (222, 172, 96), 1.2)
        for x in (a, b):
            p.boite(max(0, x - 0.06), min(MUR, x + 0.06), 0, 1.5, 0.12, (112, 66, 40)); [p.boite(x + q - 0.006, x + q + 0.006, 0.06, 1.3, 0.1, (58, 32, 21), 0.35) for q in (-0.03, 0, 0.03)]; p.boite(max(0, x - 0.065), min(MUR, x + 0.065), 1.32, 1.36, 0.14, (222, 170, 92))
        p.boite(x0, x1, 1.36, 1.5, 0.12, (100, 58, 36)); p.boite(x0 + 0.04, x1 - 0.04, 1.39, 1.47, 0.09, (122, 74, 46)); p.boite(x0 + 0.05, x1 - 0.05, 1.398, 1.408, 0.11, (222, 170, 92)); p.boite(x0 + 0.05, x1 - 0.05, 1.452, 1.462, 0.11, (222, 170, 92)); p.boule(m, 1.43, 0.05, 0.025, 0.1, (222, 170, 92))
    p.boite(0, MUR, 0, 0.022, 0.14, (142, 88, 52)); return p.finir(lambda X, Y: 1.0 + 0.45 * np.exp(-((Y - 1.35) / 0.5) ** 2))


def peindre(A):
    """Les images du métier, dans une palette ou un atelier : les deux murs l'un sous l'autre, puis les verres et les petites images."""
    A.fond(np.concatenate([_mur_clair(), _mur_ancien()]) * np.array((1.05, 1.0, 0.92)))
    def corps(l, h, texels, c, papier, plein, jour=1.35, fond=(236, 226, 214)): p = Peinture(l, h, texels, fond); verre(p, l / 2, 0, l, h, c, 'cube', papier=papier, corps=1.0, plein=plein, jour=jour); return p.finir()
    for i, (n, c) in enumerate(VERRES.items()): A.tuile('v-' + n, corps(0.09, 0.12, (24, 32), c, (240, 226, 190) if n in ('ambre', 'cobalt', 'emeraude') else (250, 246, 240) if i % 2 == 0 else None, 0.84, 1.9 if n in ('ambre', 'cobalt', 'emeraude', 'fume') else 1.35), 0.3)
    for n, c, pa, j in (('grand-rose', VERRES['rose'], (250, 244, 238), 1.4), ('grand-or', (244, 196, 112), None, 1.45), ('grand-ambre', (176, 92, 26), (240, 226, 190), 1.7)): A.tuile(n, corps(0.27, 0.36, (48, 64), c, pa, 0.88, j), 0.3)
    p = Peinture(0.5, 0.66, (48, 64), (206, 202, 196)); z, X, Y = p._zone(0, 0.5, 0, 0.66); u, v = X / 0.5, Y / 0.66; g = lin((196, 188, 178)) * (0.75 + 0.5 * v[..., None]); f = (u > 0.3) & (u < 0.86) & (v > 0.28) & (v < 0.8); g[f] = lin((224, 230, 232)) * 1.5; g[f & ((np.abs(u - 0.56) < 0.02) | (np.abs(v - 0.64) < 0.014))] = lin((96, 86, 80)); g[(v < 0.24) & (u > 0.12) & (u < 0.6)] = lin((190, 128, 122)); g = np.stack([flou(g[..., k], 4) for k in range(3)], -1); g += (0.7 * np.clip(1 - np.abs(u - 0.1 - 0.5 * v) / 0.09, 0, 1) ** 0.5)[..., None] * 0.7; p.c[z] = g; p.g[:] = 1.0001; A.tuile('miroir', p.finir(), 0.25)
    V, U = np.meshgrid(1 - (np.arange(192) + 0.5) / 192, (np.arange(128) + 0.5) / 128, indexing='ij'); p = Peinture(0.6, 0.9, (64, 96)); p.c[:] = _petales(U, V) * 1.5; p.g[:] = 1.0001; verre(p, 0.3, 0.1, 0.2, 0.4, VERRES['champagne'], 'cube', 'or', (250, 246, 240), 0.7, 0.85, 1.7); A.tuile('image-fleur', p.finir(), 0.6)
    p = Peinture(0.6, 0.9, (64, 96), (232, 214, 172)); p.c *= (1 + 0.1 * bruit(192, 128, (30, 30), 3))[..., None]; [p.boite(*q, 0.0, (150, 112, 66)) for q in ((0.03, 0.57, 0.03, 0.04), (0.03, 0.57, 0.86, 0.87), (0.03, 0.04, 0.03, 0.87), (0.56, 0.57, 0.03, 0.87))]; R = random.Random(2)      # une planche de botanique : la rose, sa tige, son fruit
    for y in np.arange(0.16, 0.62, 0.008): p.boule(0.3 + 0.03 * math.sin(y * 7), y, 0.007, 0.007, 0.0, (74, 96, 52))
    for x, y, a in ((0.2, 0.3, 2.5), (0.42, 0.36, 0.6), (0.17, 0.46, 2.6), (0.44, 0.52, 0.5), (0.24, 0.2, 2.8)): p.boule(x, y, 0.085, 0.034, 0.0, teinte(R, (92, 120, 66)), a, 0.3); p.boule(x, y, 0.08, 0.003, 0.03, (150, 164, 104), a, 0.3)
    for k in range(18): a, q = 2.4 * k, 0.105 - 0.0056 * k; p.boule(0.31 + q * math.cos(a), 0.68 + q * math.sin(a), 0.06 - 0.0018 * k, 0.045, 0.002 * k, teinte(R, ((214, 112, 116), (232, 150, 146), (190, 78, 92))[k % 3]), a, 0.4)
    p.boite(0.2, 0.4, 0.09, 0.095, 0.0, (110, 80, 60)); p.boite(0.24, 0.36, 0.07, 0.073, 0.0, (110, 80, 60)); A.tuile('image-rose', p.finir() * 1.15, 0.8)
    p = Peinture(0.64, 0.48, (64, 48), (44, 38, 42)); n = ((250, 214, 188), (238, 188, 154), (214, 154, 116), (170, 108, 74), (118, 70, 48), (236, 130, 130), (206, 60, 80), (150, 26, 48), (240, 170, 150), (188, 96, 110), (120, 60, 90), (232, 200, 150))      # le nuancier : quatre rangs de godets, un peu usés
    for r in range(4):
        for k in range(6): x, y = 0.03 + 0.1 * k, 0.03 + 0.11 * r; p.boite(x, x + 0.084, y, y + 0.092, 0.004, teinte(R, n[(k + r * 6 + (r > 1) * 2) % 12], 0.06), 1.12); p.boule(x + 0.042 + R.uniform(-0.01, 0.01), y + 0.045, 0.022, 0.016, 0.004, teinte(R, n[(k + r * 6 + (r > 1) * 2) % 12], 0.14), R.uniform(0, 3), 0.3, 1.3)
    A.tuile('nuancier', p.finir() * 1.05, 0.5)
    p = Peinture(0.64, 0.48, (64, 48), (246, 240, 230)); [(p.boite(0.03 + 0.2 * k, 0.21 + 0.2 * k, 0.04, 0.44, 0.003, c), p.boite(0.06 + 0.2 * k, 0.18 + 0.2 * k, 0.17, 0.33, 0.005, (250, 244, 232)), p.boite(0.085 + 0.2 * k, 0.155 + 0.2 * k, 0.26, 0.275, 0.006, (96, 74, 62)), p.boite(0.1 + 0.2 * k, 0.14 + 0.2 * k, 0.22, 0.228, 0.006, (96, 74, 62))) for k, c in enumerate(((168, 186, 154), (222, 172, 164), (178, 166, 200)))]; A.tuile('papiers', p.finir() * 1.1, 0.8)


# ---------------------------------------------------------------- les pièces, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support ; peintes devant comme derrière, elles se tournent
def bouchon(A, s, d, z, r, h, mat, n=6): A.tour(s, d, z, [(r * 0.62, 0), (r * 0.62, h * 0.14), (r, h * 0.14), (r, h * 0.94), (0, h)], mat, n)
def carre(A, s, d, z, l, p, h, v, mat='laiton', a=0.0, rond_=False, haut=0.36):
    """Un flacon carré : quatre faces de verre peint, l'épaule claire, le bouchon."""
    c, q = math.cos(a), math.sin(a); C = [(s + x * c - y * q, d + x * q + y * c) for x, y in ((-l / 2, p / 2), (l / 2, p / 2), (l / 2, -p / 2), (-l / 2, -p / 2))]; k = h * (1 - haut); N = [(-q, c), (c, q), (q, -c), (-c, -q)]
    for i in range(4): u, w = C[i], C[(i + 1) % 4]; A.face([(*u, z), (*w, z), (*w, z + k), (*u, z + k)], ('v-' + v if 'v-' + v in A.tuiles else v, (0, 0, 1, 1) if i % 2 == 0 else (0, 0, 0.22, 1)), (*N[i], 0))
    A.face([(*x, z + k) for x in C], 'c-verre', (0, 0, 1)); b = l * 0.27
    if rond_: bouchon(A, s, d, z + k, b, h * haut, mat)
    else:
        B = [(s + x * c - y * q, d + x * q + y * c) for x, y in ((-b, b * 0.8), (b, b * 0.8), (b, -b * 0.8), (-b, -b * 0.8))]; [A.face([(*B[i], z + k), (*B[(i + 1) % 4], z + k), (*B[(i + 1) % 4], z + h), (*B[i], z + h)], mat, (*N[i], 0)) for i in range(4)]; A.face([(*x, z + h) for x in B], mat, (0, 0, 1))
def tourne(A, s, d, z, profil, v, n=8):
    """Du verre peint sur un objet tourné : [(rayon, hauteur)] ; le reflet reste face à la rue, l'image se lit d'un bord à l'autre, sans son dernier filet, qui s'étirerait vu de biais."""
    H = profil[-1][1]; v = 'v-' + v if 'v-' + v in A.tuiles else v
    for (r0, h0), (r1, h1) in zip(profil, profil[1:]):
        for i in range(n): a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; f = lambda x: 0.5 + 0.42 * math.cos(x); A.face([(s + r * math.cos(x), d + r * math.sin(x), z + h) for x, r, h in ((a, r0, h0), (b, r0, h0), (b, r1, h1), (a, r1, h1))], (v, (f(a), h0 / H, f(b), h1 / H)), (math.cos((a + b) / 2), math.sin((a + b) / 2), 0.3 * (r0 - r1) / (abs(h1 - h0) + 1e-6)))
def fiole(A, s, d, z, r, h, v, mat='laiton', n=8, bulle=False):
    """Un flacon rond à épaule ; `bulle` : un bouchon de verre en boule."""
    tourne(A, s, d, z, [(r * 0.94, 0), (r, h * 0.5), (r * 0.34, h * 0.68)], v, n)
    if bulle: A.tour(s, d, z + h * 0.68, [(r * 0.3, 0), (r * 0.46, h * 0.12), (r * 0.5, h * 0.2), (r * 0.3, h * 0.3), (0, h * 0.32)], mat, 6)
    else: bouchon(A, s, d, z + h * 0.68, r * 0.44, h * 0.32, mat)
def bandelettes(A, s, d, z, a, n=4):
    """Les languettes de papier à sentir, en éventail."""
    for k in range(n): t = a + 0.22 * k; c, q = math.cos(t), math.sin(t); P = [(0, -0.006), (0.13, -0.007), (0.13, 0.007), (0, 0.006)]; A.face([(s + x * c - y * q, d + x * q + y * c, z + 0.003 + 0.0015 * k) for x, y in P], 'c-blanc' if k % 2 else 'c-petale', (0, 0, 1))
def plateau(liste, fond, graine):
    """Un plateau d'essai cerclé de laiton : des flacons de tailles et de verres différents, les languettes devant."""
    def f(A):
        R = random.Random(graine); w, q = 0.27, 0.15; A.bloc(-w, w, -q, q, 0, 0.012, 'laiton', 'fgda'); A.plat(-w, w, -q, q, 0.012, fond)
        for i, (g, x, y, l, h, v, m) in enumerate(liste): x += R.uniform(-0.006, 0.006); y += R.uniform(-0.006, 0.006); carre(A, x, y, 0.013, l, l * R.uniform(0.5, 0.75), h, v, m, R.uniform(-0.3, 0.3)) if g else fiole(A, x, y, 0.013, l / 2, h, v, m, 8, g is None)
        bandelettes(A, 0.09, 0.09, 0.013, -0.4 + 0.2 * (graine % 3))
    return f
def geant_cube(v, mat):
    """Le flacon de démonstration, 42 cm : un bloc de verre biseauté, les arêtes claires, un gros bouchon laqué."""
    def f(A):
        l, p, h, b = 0.135, 0.06, 0.3, 0.018
        for g in (1, -1): A.face([(-l + b, g * p, b), (l - b, g * p, b), (l - b, g * p, h - b), (-l + b, g * p, h - b)], (v, (0, 0, 1, 1)), (0, g, 0)); [A.face([(x * (l - b), g * p, z0), (x * l, g * (p - b), z0 - b if z0 < 0.1 else z0), (x * l, g * (p - b), z1 + b), (x * (l - b), g * p, z1)], 'c-verre', (x, g, 0)) for x in (-1, 1) for z0, z1 in ((b, h - b),)]; A.face([(-l + b, g * p, h - b), (l - b, g * p, h - b), (l, g * (p - b), h), (-l, g * (p - b), h)], 'c-verre', (0, g, 1)); A.face([(-l + b, g * p, b), (l - b, g * p, b), (l, g * (p - b), 0), (-l, g * (p - b), 0)], 'c-verre', (0, g, -0.3)); A.joue(g * l, -p + b, p - b, 0, h, (v, (0, 0, 0.2, 1)), g)
        A.plat(-l, l, -p + b, p - b, h, 'c-verre'); A.tour(0, 0, h, [(0.045, 0), (0.045, 0.02)], 'laiton', 10); A.bloc(-0.062, 0.062, -0.045, 0.045, h + 0.02, h + 0.125, mat, 'fagdh')
    return f
def geant_rond(A):
    """Une grande goutte de verre doré sous une sphère de laiton."""
    tourne(A, 0, 0, 0, [(0.075, 0), (0.125, 0.05), (0.148, 0.13), (0.125, 0.21), (0.05, 0.275), (0.036, 0.3)], 'grand-or', 14); A.tour(0, 0, 0.3, [(0.05, 0), (0.05, 0.02), (0.02, 0.025)], 'laiton', 10); A.tour(0, 0, 0.325, [(0.02, 0), (0.05, 0.02), (0.06, 0.055), (0.045, 0.095), (0, 0.112)], 'laiton', 10)
def bonbonne(A):
    """La bonbonne d'ambre d'un vieux parfumeur, 46 cm : étiquette crème, bouchon à l'émeri."""
    tourne(A, 0, 0, 0, [(0.12, 0), (0.135, 0.03), (0.135, 0.24), (0.1, 0.3), (0.042, 0.335)], 'grand-ambre', 14); tourne(A, 0, 0, 0.335, [(0.04, 0), (0.05, 0.03), (0.045, 0.035)], 'ambre', 10); A.tour(0, 0, 0.36, [(0.035, 0), (0.03, 0.025), (0.058, 0.05), (0.052, 0.085), (0, 0.1)], 'c-miel', 9)
def vaporisateur(v, mat):
    """Le vaporisateur à poire : flacon rond, tube de laiton, poire de soie et son gland."""
    def f(A):
        tourne(A, 0, 0, 0, [(0.036, 0), (0.06, 0.03), (0.062, 0.06), (0.024, 0.105)], v, 10); A.tour(0, 0, 0.105, [(0.026, 0), (0.026, 0.025), (0.013, 0.03), (0.013, 0.055), (0, 0.06)], 'laiton', 8); A.fuseau((0.01, 0, 0.147), (0.075, 0.01, 0.142), 0.005, 'laiton', 4, 1, 1, 1); A.fuseau((0.07, 0.01, 0.142), (0.155, 0.03, 0.115), 0.029, mat, 7, 4, 0.95, 0.3); A.tour(0.163, 0.032, 0.03, [(0.013, 0), (0.007, 0.055), (0.003, 0.085)], mat, 5); A.fuseau((-0.01, 0, 0.147), (-0.035, 0, 0.147), 0.006, 'laiton', 4, 1, 1, 1)
    return f
def gradin(mat, chant, ancien):
    """Trois marches de flacons, jamais deux fois la même suite."""
    def f(A):
        R = random.Random(7 + ancien); T = ('ambre', 'cobalt', 'ambre', 'emeraude', 'champagne') if ancien else ('rose', 'eau', 'champagne', 'lilas', 'fume')
        for k, (z, d) in enumerate(((0.0, 0.1), (0.09, -0.03), (0.18, -0.16))):
            A.bloc(-0.42, 0.42, d - 0.13 if k < 2 else d - 0.1, d + 0.07, z, z + 0.09, mat, 'fgdh'); k == 2 and A.pan(-0.42, 0.42, 0, z + 0.09, d - 0.1, 'noyer' if ancien else 'chene', dos=True); A.pan(-0.42, 0.42, z + 0.078, z + 0.09, d + 0.072, chant); x, i = -0.38, 0
            while x < 0.36:
                l, h, v = R.uniform(0.055, 0.075), R.uniform(0.11, 0.155) * (1 + 0.12 * k), T[(i // 2 + k) % 5]; m = R.choice(('laiton', 'c-noir', 'laiton', 'c-blanc') if not ancien else ('laiton', 'c-miel', 'c-verre'))
                if x + l > 0.4: break
                (carre(A, x + l / 2, d + R.uniform(-0.01, 0.01), z + 0.09, l, l * 0.6, h, v, m, R.uniform(-0.12, 0.12)) if (i // 2 + ancien * 1) % 3 != 1 and not ancien else fiole(A, x + l / 2, d, z + 0.09, l / 2, h * 1.05, v, m, 7, i % 2 == 0)); x += l + R.uniform(0.02, 0.05); i += 1
    return f
def maquillage(A):
    """Le présentoir de maquillage : le nuancier sur un pupitre, une rangée de rouges ouverts devant, deux pinceaux dans leur pot."""
    A.face([(-0.26, 0.06, 0.05), (0.26, 0.06, 0.05), (0.26, -0.13, 0.32), (-0.26, -0.13, 0.32)], ('nuancier', (0, 0, 1, 1)), (0, 1, 0.7)); A.bloc(-0.28, 0.28, -0.16, 0.17, 0, 0.03, 'laque', 'fgdha'); A.pan(-0.26, 0.26, 0.03, 0.05, 0.06, 'laiton'); R = random.Random(3)
    for g in (-1, 1): A.face([(g * 0.26, 0.06, 0.03), (g * 0.26, -0.15, 0.03), (g * 0.26, -0.15, 0.32), (g * 0.26, -0.13, 0.32)], 'laque', (g, 0, 0))
    A.pan(-0.26, 0.26, 0.03, 0.32, -0.15, 'chene', dos=True)
    for i, c in enumerate(('c-rouge', 'c-rose', 'c-prune', 'c-nude', 'c-rouge', 'c-prune', 'c-rose')): x, h = -0.225 + 0.062 * i, R.uniform(0.035, 0.055); A.tour(x, 0.12, 0.03, [(0.0125, 0), (0.0125, 0.035)], 'c-noir', 6); A.tour(x, 0.12, 0.065, [(0.0105, 0), (0.0105, 0.018), (0.009, 0.018), (0.009, 0.02 + h * 0.6), (0, 0.02 + h)], c, 6)
    A.tour(0.22, 0.12, 0.03, [(0.026, 0), (0.03, 0.08), (0, 0.075)], 'c-verre', 8); [(A.fuseau((0.22, 0.12, 0.05), (0.22 + a, 0.12 + b, 0.17), 0.004, 'c-noir', 4, 1, 1, 1), A.fuseau((0.22 + a, 0.12 + b, 0.165), (0.22 + a * 1.3, 0.12 + b * 1.3, 0.215), 0.014, 'c-nude', 5, 2, 1, 0.5)) for a, b in ((-0.02, 0.01), (0.018, -0.012))]
def disque(A, r, z, d, mat, g, n=14):
    """Un rond debout, tourné vers `g` : des tranches, pour qu'une image s'y lise."""
    q = math.pi / 2 - 0.16; B = [-q + 2 * q * k / (n // 2) for k in range(n // 2 + 1)]                     # les deux pôles restent plats : pas de triangle réduit à rien
    for a, b in zip(B, B[1:]):
        P = [(-r * math.cos(a), d, z + r * math.sin(a)), (r * math.cos(a), d, z + r * math.sin(a)), (r * math.cos(b), d, z + r * math.sin(b)), (-r * math.cos(b), d, z + r * math.sin(b))]; P = P if g > 0 else P[::-1]
        A.face(P, (mat, (0.0, 0.5 + 0.5 * math.sin(a), 1.0, 0.5 + 0.5 * math.sin(b))) if mat in A.tuiles else mat, (0, g, 0))
def anneau(A, r0, r1, z, d0, d1, n=18):
    """Le cercle de lumière d'un miroir et sa tranche de laiton."""
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; f = lambda r, x, d: (r * math.cos(x), d, z + r * math.sin(x)); v = (math.cos((a + b) / 2), 0, math.sin((a + b) / 2)); A.face([f(r0, a, d1), f(r0, b, d1), f(r1, b, d1), f(r1, a, d1)], 'lumiere', (0, 1, 0), k=2.5); A.face([f(r1, a, d0), f(r1, b, d0), f(r1, b, d1), f(r1, a, d1)], 'laiton', v)
def miroir(r, pied):
    """Le miroir rond éclairé : sur son pied de laiton, ou pendu au mur (`d` = 0 : le mur)."""
    def f(A):
        z = r + 0.1 if pied else 0.0; anneau(A, r * 0.86, r, z, 0.0, 0.03); disque(A, r * 0.87, z, 0.024, 'miroir', 1)
        if pied: disque(A, r, z, 0.0, 'laiton', -1); A.tour(0, 0.0, 0, [(0.085, 0), (0.085, 0.01), (0.012, 0.02), (0.01, 0.105)], 'laiton', 10)
    return f
def tabouret(A):
    """Le tabouret de velours du maquilleur : coussin rond, colonne et socle de laiton."""
    A.tour(0, 0, 0, [(0.17, 0), (0.165, 0.015), (0.03, 0.03), (0.022, 0.45), (0.1, 0.47)], 'laiton', 12); A.tour(0, 0, 0.47, [(0.175, 0), (0.19, 0.02), (0.19, 0.06), (0.17, 0.085), (0, 0.095)], 'velours', 14)
def ruban(A, l, p, z, h, mat):
    """Le ruban en croix d'un coffret et son nœud à deux boucles."""
    e = 0.002; w = 0.013; A.pan(-w, w, z, z + h, p / 2 + e, mat); A.pan(-w, w, z, z + h, -p / 2 - e, mat, dos=True); A.plat(-w, w, -p / 2, p / 2, z + h + e, mat); A.plat(-l / 2, l / 2, -w, w, z + h + e, mat); [A.joue(g * (l / 2 + e), -w, w, z, z + h, mat, g) for g in (-1, 1)]
def noeud(A, z, r, mat):
    for g in (-1, 1):
        P = [(0, 0, z + 0.004), (g * r * 0.55, 0.018, z + r * 0.72), (g * r, 0.0, z + r * 0.34), (g * r * 0.5, 0.0, z + 0.006)]
        for y in (0.014, -0.014): A.face([(a, b + y, c) for a, b, c in P], mat, (0, 1 if y > 0 else -1, 0.4))
        A.face([(P[1][0], 0.032, P[1][2]), (P[2][0], 0.014, P[2][2]), (P[2][0], -0.014, P[2][2]), (P[1][0], 0.004, P[1][2])], mat, (g, 0, 1)); A.face([(0, 0.01, z + 0.006), (g * 0.012, 0.0, z + 0.006), (g * r * 0.95, 0.06, z + 0.004), (g * r * 0.7, 0.07, z + 0.004)], mat, (0, 0, 1))
def coffrets(boites, rub):
    """Des coffrets empilés un peu de travers, le dernier noué."""
    def f(A):
        z = 0.0
        for i, (l, p, h, m, a) in enumerate(boites):
            c, q = math.cos(a), math.sin(a); n = len(A.F); A.bloc(-l / 2, l / 2, -p / 2, p / 2, z, z + h, m, 'fgdha'); A.bloc(-l / 2 - 0.004, l / 2 + 0.004, -p / 2 - 0.004, p / 2 + 0.004, z + h * 0.66, z + h + 0.002, m, 'fgdh'); ruban(A, l + 0.008, p + 0.008, z, h + 0.002, rub); i == len(boites) - 1 and noeud(A, z + h, 0.075, rub); z += h + 0.004
    return f
def fleurs(A):
    """Un bouquet de pivoines dans un vase de faïence : chaque fleur a ses pétales, sa taille, son inclinaison ; du feuillage entre elles."""
    R = random.Random(14); A.tour(0, 0, 0, [(0.05, 0), (0.066, 0.06), (0.05, 0.15), (0.06, 0.19)], 'c-blanc', 10)
    for i in range(11):
        t = 2.4 * i; q = 0.02 + 0.027 * math.sqrt(i); x, y, z = q * math.cos(t) * 1.15, q * math.sin(t), 0.33 - 0.5 * q + R.uniform(-0.015, 0.02); r = R.uniform(0.046, 0.062); n = np.array((x * 3.5, y * 3.5 + 0.2, 0.75)); n /= np.linalg.norm(n); a = np.cross(n, (0.3, 1, 0.1)); a /= np.linalg.norm(a); b = np.cross(n, a); o = np.array((x, y, z)); m = ('c-petale', 'c-rose', 'c-petale', 'c-blanc', 'c-rose')[i % 5]
        for e, (k, rr, h) in enumerate(((5, r, 0.35), (3, r * 0.62, 0.8))):
            for j in range(k):
                u = 2 * math.pi * (j + 0.4 * e) / k + R.uniform(-0.2, 0.2); w = (6.6 if e == 0 else 5.4) / k; v = lambda x_, g: a * math.cos(x_) * g + b * math.sin(x_) * g; g = R.uniform(0.88, 1.12)
                A.face([o - n * 0.01, o + v(u - w * 0.5, rr * g) + n * rr * h * 0.7, o + v(u, rr * g * 1.12) + n * rr * h, o + v(u + w * 0.5, rr * g) + n * rr * h * 0.7], m if e == 0 else 'c-rose', n + v(u, 0.6))
    for i in range(9): t = 2.4 * i + 1; c, q = math.cos(t), math.sin(t); r, h = R.uniform(0.11, 0.17), R.uniform(0.2, 0.36); A.face([(0.03 * c, 0.03 * q, 0.19), (r * 0.6 * c - 0.022 * q, r * 0.6 * q + 0.022 * c, h * 0.95), (r * c, r * q, h), (r * 0.6 * c + 0.022 * q, r * 0.6 * q - 0.022 * c, h * 0.9)], 'c-feuille', (c * 0.3, q * 0.3 + 0.3, 1))
def savons(A):
    """Des pains de savon coupés à la main, empilés en quinconce sur une planche : chacun sa teinte, sa longueur et son angle ; une ficelle sur trois."""
    R = random.Random(21); A.bloc(-0.3, 0.3, -0.13, 0.13, 0, 0.02, 'chene', 'fgdha')
    for r in range(4):
        n = 5 - r
        for k in range(n):
            x = (k - (n - 1) / 2) * 0.112 + R.uniform(-0.006, 0.006); z = 0.02 + 0.05 * r; m = ('savon', 'c-sauge', 'c-lavande', 'c-petale', 'savon', 'c-miel')[(k + 2 * r) % 6]; l, p, h, a = R.uniform(0.088, 0.1), R.uniform(0.17, 0.2), 0.049, R.uniform(-0.07, 0.07); c, q = math.cos(a), math.sin(a); C = [(x + u * c - v * q, u * q + v * c) for u, v in ((-l / 2, p / 2), (l / 2, p / 2), (l / 2, -p / 2), (-l / 2, -p / 2))]
            for i, N in enumerate(((0, 1), (1, 0), (0, -1), (-1, 0))): j = (i + 1) % 4; A.face([(*C[i], z), (*C[j], z), (*C[j], z + h), (*C[i], z + h)], m, (*N, 0))
            A.face([(*v, z + h) for v in C], m, (0, 0, 1)); (k + r) % 3 == 0 and A.pan(x - 0.004, x + 0.004, z, z + h, p / 2 + 0.008, 'c-papier')
def boites_savon(A):
    """Des savons emballés, debout dans une caissette de chêne : trois papiers, une étiquette."""
    A.bloc(-0.27, 0.27, -0.09, 0.1, 0, 0.07, 'chene', 'fgdha')
    for k, x in enumerate((-0.17, 0.0, 0.17)):
        for y, z in ((0.05, 0.11 + 0.02 * (k % 2)), (-0.03, 0.17 + 0.015 * (k == 1))): r = ((k + (y < 0)) % 3) / 3; [A.pan(x - 0.075, x + 0.075, 0.05, 0.05 + z, y + (0 if g > 0 else -0.06), ('papiers', (r + 0.04, 0.08, r + 0.32, 0.92)), dos=g < 0) for g in (1, -1)]; [A.joue(x + g * 0.075, y - 0.06, y, 0.05, 0.05 + z, ('c-sauge', 'c-rose', 'c-lavande')[round(r * 3)], g) for g in (-1, 1)]; A.plat(x - 0.075, x + 0.075, y - 0.06, y, 0.05 + z, 'c-papier')
def soins(A):
    """Les soins au naturel : flacons d'ambre à pompe, du grand au petit, deux pots empilés, un galet de bois dessous."""
    A.bloc(-0.32, 0.32, -0.09, 0.1, 0, 0.022, 'chene', 'fgdha'); R = random.Random(8)
    for i, (x, h) in enumerate(((-0.25, 0.2), (-0.145, 0.175), (-0.05, 0.15), (0.035, 0.125))): r = 0.04 - 0.004 * i; tourne(A, x, R.uniform(-0.015, 0.02), 0.022, [(r, 0), (r, h * 0.66), (r * 0.4, h * 0.78)], 'ambre', 9); y = 0; A.tour(x, y, 0.022 + h * 0.78, [(r * 0.42, 0), (r * 0.42, h * 0.1), (0.005, h * 0.1), (0.005, h * 0.24), (0.014, h * 0.25), (0, h * 0.3)], 'c-noir', 6); A.bloc(x - 0.005, x + 0.045 - 0.01 * (i % 2), y - 0.005, y + 0.005, 0.022 + h * 1.02, 0.022 + h * 1.07, 'c-noir', 'fadh')
    for x, y, z in ((0.14, 0.01, 0.022), (0.25, -0.01, 0.022), (0.2, 0.0, 0.084)): A.tour(x, y, z, [(0.044, 0), (0.046, 0.034)], 'c-blanc', 10); A.tour(x, y, z + 0.034, [(0.047, 0), (0.047, 0.026), (0, 0.027)], 'laiton' if z > 0.05 else 'chene', 10)
def socle(l, h, mat):
    """Un cube de présentation, filet de laiton au pied."""
    def f(A): A.bloc(-l / 2, l / 2, -l / 2, l / 2, 0.012, h, mat, 'fgdha'); A.bloc(-l / 2 - 0.003, l / 2 + 0.003, -l / 2 - 0.003, l / 2 + 0.003, 0, 0.012, 'laiton', 'fgda')
    return f
def table(dessus, corps, pied):
    """La table d'essai, 1,2 m : dessus épais, tablette basse où dorment des coffrets, quatre pieds."""
    def f(A):
        h = TABLE - SOL; A.bloc(-0.6, 0.6, -0.28, 0.28, h - 0.04, h, dessus, 'fgdha'); A.bloc(-0.57, 0.57, -0.25, 0.25, h - 0.13, h - 0.04, corps, 'fgda'); A.pan(-0.57, 0.57, h - 0.09, h - 0.08, 0.252, 'laiton'); A.bloc(-0.56, 0.56, -0.24, 0.24, 0.2, 0.225, corps, 'fgdha'); R = random.Random(4)
        for x in (-0.55, 0.55): [A.bloc(x - 0.02, x + 0.02, y - 0.02, y + 0.02, 0, h - 0.13, pied, 'fgda') for y in (-0.23, 0.23)]
        for i, (x, l, z, m) in enumerate(((-0.4, 0.2, 0.12, 'c-petale'), (-0.17, 0.15, 0.19, 'c-champagne'), (0.03, 0.18, 0.1, 'c-blanc'), (0.27, 0.22, 0.15, 'c-rose'))): y = R.uniform(-0.03, 0.05); A.bloc(x - l / 2, x + l / 2, y - 0.09, y + 0.09, 0.225, 0.225 + z, m, 'fgdha'); A.pan(x - 0.01, x + 0.01, 0.225, 0.225 + z, y + 0.092, 'laiton')
    return f
def image(nom, mat):
    """Une image encadrée, la même des deux côtés : au mur, ou pendue dans la vitrine."""
    def f(A):
        w, h = 0.3, 0.45; [A.face([(g * -w, g * 0.014, -h), (g * w, g * 0.014, -h), (g * w, g * 0.014, h), (g * -w, g * 0.014, h)], (nom, (0, 0, 1, 1)), (0, g, 0)) for g in (1, -1)]; e = 0.022
        for a, b, c, d in ((-w - e, w + e, -h - e, -h), (-w - e, w + e, h, h + e), (-w - e, -w, -h, h), (w, w + e, -h, h)): A.bloc(a, b, -0.02, 0.022, c, d, mat, 'fa' + ('b' if d < 0 and b - a > 0.1 else 'h' if c > 0 else 'g' if a < 0 else 'd'))
    return f
def caisse(A): A.bloc(-0.1, 0.1, -0.08, 0.08, 0, 0.02, 'laiton', 'fgdha'); A.bloc(-0.012, 0.012, -0.03, -0.01, 0.02, 0.16, 'laiton', 'fgda'); A.face([(-0.14, 0.03, 0.1), (0.14, 0.03, 0.1), (0.14, -0.05, 0.29), (-0.14, -0.05, 0.29)], 'c-noir', (0, 1, 0.4)); A.face([(-0.14, 0.02, 0.1), (0.14, 0.02, 0.1), (0.14, -0.06, 0.29), (-0.14, -0.06, 0.29)], 'c-blanc', (0, -1, -0.4))
def sac(mat, anse):
    def f(A): E.sac(A, 0, 0, 0, 0.22, 0.25, mat, anse, 0.1); [A.face([(-0.05, y, 0.1), (0.05, y, 0.1), (0.05, y * 0.9, 0.16), (-0.05, y * 0.9, 0.16)], 'laiton', (0, y, 0)) for y in (0.054, -0.054)]
    return f
def lustre(A):
    """Une suspension de laiton à trois tulipes ; posée à z = 2,3, sa tige finit au plafond de 2,95."""
    A.tour(0, 0, 0.1, [(0.007, 0), (0.007, HAUT - 2.3 - 0.1)], 'laiton', 4); A.tour(0, 0, 0, [(0, -0.02), (0.035, 0.02), (0.03, 0.07), (0.01, 0.11)], 'laiton', 8)
    for k in range(3): t = 2 * math.pi * k / 3 + 0.5; c, q = math.cos(t), math.sin(t); A.fuseau((0.02 * c, 0.02 * q, 0.04), (0.17 * c, 0.17 * q, 0.02), 0.009, 'laiton', 4, 2, 1, 0.8); A.tour(0.18 * c, 0.18 * q, 0.02, [(0.025, 0), (0.055, 0.03), (0.075, 0.1)], 'lumiere', 8, k=2.4); A.tour(0.18 * c, 0.18 * q, 0.02, [(0.075, 0.1), (0, 0.05)], 'lumiere', 8, k=2.6)


PIECES = {
    'flacon-geant-rose': geant_cube('grand-rose', 'laiton'), 'flacon-geant-noir': geant_cube('grand-or', 'c-noir'), 'flacon-geant-goutte': geant_rond, 'bonbonne': bonbonne,
    'plateau-clair': plateau(((1, -0.2, -0.05, 0.075, 0.15, 'rose', 'laiton'), (1, -0.1, 0.03, 0.06, 0.115, 'champagne', 'c-noir'), (0, 0.0, -0.06, 0.07, 0.17, 'eau', 'laiton'), (1, 0.1, -0.04, 0.085, 0.13, 'fume', 'laiton'), (0, 0.2, -0.05, 0.06, 0.145, 'lilas', 'c-blanc')), 'marbre', 1),
    'plateau-ancien': plateau(((None, -0.19, -0.03, 0.085, 0.17, 'ambre', 'c-miel'), (None, -0.08, -0.07, 0.07, 0.2, 'champagne', 'c-verre'), (0, 0.03, -0.03, 0.08, 0.15, 'cobalt', 'laiton'), (None, 0.16, -0.05, 0.09, 0.18, 'emeraude', 'c-verre')), 'velours', 2),
    'vaporisateur-1': vaporisateur('rose', 'velours'), 'vaporisateur-2': vaporisateur('cobalt', 'c-prune'), 'gradin-clair': gradin('laque', 'laiton', 0), 'gradin-ancien': gradin('noyer', 'laiton', 1),
    'maquillage': maquillage, 'miroir': miroir(0.17, True), 'miroir-mural': miroir(0.34, False), 'tabouret': tabouret,
    'coffrets-1': coffrets(((0.3, 0.22, 0.12, 'c-petale', 0), (0.23, 0.17, 0.1, 'c-blanc', 0)), 'c-rouge'), 'coffrets-2': coffrets(((0.26, 0.2, 0.15, 'c-encre', 0), (0.18, 0.15, 0.08, 'c-champagne', 0)), 'laiton'),
    'bouquet': fleurs, 'savons': savons, 'savons-emballes': boites_savon, 'soins': soins, 'socle-bas': socle(0.3, 0.14, 'marbre'), 'socle-haut': socle(0.3, 0.32, 'laque'), 'socle-noyer': socle(0.3, 0.2, 'noyer'),
    'table-claire': table('marbre', 'chene', 'laiton'), 'table-noyer': table('noyer', 'noyer', 'noyer'), 'image-fleur': image('image-fleur', 'laiton'), 'image-rose': image('image-rose', 'noyer'),
    'caisse': caisse, 'sac-clair': sac('c-petale', 'c-rouge'), 'sac-sombre': sac('c-encre', 'laiton'), 'suspension': lambda A: E.suspension(A, 0, 0, 0, HAUT - 2.4, 0.1, 'lumiere', 'laiton'), 'lustre': lustre}


# ---------------------------------------------------------------- l'adresse
def salle(A, style='clair', vitrines=(), comptoir=None, depart=0.0, meuble=None, caisson=None, sol=None, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes, `clair` ou `ancien`. `vitrines` : [(s0, s1)], les podiums au ras des glaces ; `comptoir` : (s0, s1) ; `depart` : où commence le mur
    peint (8,28 m, repris du début au-delà : il commence et finit par un montant). Les murs de côté portent les mêmes rayons, pris ailleurs sur le mur ; les meubles bas et la corniche sont en volume. `meuble`, `caisson` (le comptoir) et `sol` : d'autres matières que celles du décor, pour que deux adresses diffèrent."""
    if style not in ('clair', 'ancien'): raise SystemExit('%s : décor inconnu : %s' % (A.cle, style))
    if haut > HAUT + 1e-9: raise SystemExit('%s : plafond à %.2f m, les suspensions finissent à %.2f' % (A.cle, haut, HAUT))
    clair = style == 'clair'; bois, dessus, sol = ('laque' if clair else 'noyer'), 'marbre', sol or 'chene'; meuble, caisson = meuble or ('chene' if clair else 'noyer'), caisson or ('velours' if clair else 'noyer'); v0, v1 = (0.5025, 0.9975) if clair else (0.0025, 0.4975); s0, s1 = 0.06, A.L - 0.06; z0, z1 = SOL + RAYONS[0], SOL + RAYONS[1]
    def rayons(a, b, depuis, pose):
        """Le mur peint de `a` à `b` mètres, lu depuis `depuis` ; `pose(x, z)` met un point en place."""
        while a < b - 1e-6: v = (depuis + 1e-9) % MUR; l = min(MUR - v, b - a); x0, x1 = v / MUR, (v + l) / MUR; P, n = pose(a, a + l); A.face(P, ('fond', (x0, v0, x1, v1)), n); a += l; depuis += l
    with A.dedans():
        A.part = 'sol'; n = round((prof - 0.07) / 0.24) if sol == 'chene' else 5
        for k in range(n): a, b = -prof + (prof - 0.07) * k / n, -prof + (prof - 0.07) * (k + 1) / n; A.part = 'sol%d' % k; A.plat(s0, s1, a, b, SOL, sol, True, 1.4)
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'laque', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'laque', 1.5, dos=True)
        rayons(s0, s1, depart, lambda a, b: ([(a, -prof, z0), (b, -prof, z0), (b, -prof, z1), (a, -prof, z1)], (0, 1, 0)))
        f = -prof + 0.3; c = z1; n = max(1, round((s1 - s0) / 0.7)); w = (s1 - s0) / n; A.part = 'bas'                                # le meuble bas, ses portes, son dessus
        A.pan(s0, s1, SOL, SOL + 0.09, f - 0.03, 'c-noir'); A.plat(s0, s1, -prof, f + 0.02, z0, dessus); A.pan(s0, s1, z0 - 0.03, z0, f + 0.02, dessus, 1.4); A.pan(s0, s1, SOL + 0.09, z0 - 0.03, f, meuble, 1.4)
        for k in range(n): E.panneau(A, s0 + w * k + 0.02, s0 + w * (k + 1) - 0.02, SOL + 0.11, z0 - 0.06, f + 0.012, meuble, 0.012, 0.05) if not clair else A.pan(s0 + w * k + 0.012, s0 + w * (k + 1) - 0.012, SOL + 0.5, SOL + 0.51, f + 0.004, 'laiton'); A.tour(s0 + w * (k + 0.5), f + 0.02, SOL + 0.62, [(0.014, 0), (0.016, 0.02), (0, 0.03)], 'laiton', 5) if not clair else A.pan(s0 + w * k - 0.004, s0 + w * k + 0.004, SOL + 0.09, z0 - 0.03, f + 0.003, 'c-champagne')
        A.part = 'haut'; g = -prof + 0.2                                             # la corniche et sa gorge éclairée
        A.moulure(s0, s1, [(-prof, c), (g - 0.02, c), (g, c + 0.03), (g, haut - 0.12), (g + 0.08, haut)] if clair else [(-prof, c), (g - 0.06, c), (g - 0.03, c + 0.05), (g - 0.03, c + 0.16), (g + 0.05, c + 0.24), (g + 0.05, c + 0.29), (g + 0.13, haut)], bois, fin=1.4); A.plat(s0, s1, -prof + 0.03, g - 0.06, c - 0.004, 'lumiere', False, k=2.5); A.pan(s0, s1, c + 0.05, c + 0.062, g + 0.003 if clair else g - 0.027, 'laiton')
        for x, q in ((s0, 1), (s1, -1)):
            d1 = -1.05; A.joue(x, -prof, -0.07, SOL, z0, meuble, q, 1.0); A.joue(x, d1, -0.07, z0, z1, 'laque' if clair else 'velours', q, 1.0); A.joue(x, -prof, -0.07, z1, haut, bois, q, 1.0)
            rayons(0, prof + d1, depart + (5.3 if q > 0 else 2.2), lambda a, b: ([(x, -prof + a, z0), (x, -prof + b, z0), (x, -prof + b, z1), (x, -prof + a, z1)] if q < 0 else [(x, d1 - a, z0), (x, d1 - b, z0), (x, d1 - b, z1), (x, d1 - a, z1)], (q, 0, 0)))
            i, j = min(x, x + q * 0.05), max(x, x + q * 0.05); A.bloc(i, j, d1 - 0.03, d1 + 0.05, SOL, haut, bois, 'fgd', 1.2); [A.bloc(i, j, -prof, d1, z - 0.035, z, bois if z > 2 else dessus, 'gdhb') for z in (z0, z1 + 0.035)]
        if clair: [A.plat(s - 0.07, s + 0.07, d - 0.07, d + 0.07, haut - 0.006, 'lumiere', False, k=2.6) for d in (-0.75, -1.75) for s in np.arange(s0 + 0.7, s1 - 0.3, 1.25)]
        if comptoir:
            a, b = comptoir; A.part = 'comptoir'; q = COMPTOIR; A.bloc(a, b, -2.2, -1.62, SOL + 0.06, q - 0.05, caisson, 'fgd', 0.7); A.bloc(a + 0.03, b - 0.03, -2.2, -1.66, SOL, SOL + 0.06, 'laiton', 'fgd'); A.bloc(a - 0.04, b + 0.04, -2.24, -1.57, q - 0.05, q, dessus, 'fgdh', 0.7); n = max(1, round((b - a) / 0.62)); w = (b - a) / n
            if clair: [A.moulure(SOL + 0.06, q - 0.05, [(a + 0.075 * k, -1.62), (a + 0.075 * k + 0.02, -1.6), (a + 0.075 * k + 0.055, -1.6), (a + 0.075 * k + 0.075, -1.62)], caisson, 'z') for k in range(int((b - a) / 0.075))]          # des cannelures
            else: [E.panneau(A, a + w * k + 0.03, a + w * (k + 1) - 0.03, SOL + 0.12, q - 0.09, -1.6, caisson, 0.022, 0.06) for k in range(n)]; A.pan(a, b, q - 0.075, q - 0.06, -1.595, 'laiton')
        for a, b in vitrines: A.part = 'vitrine'; A.bloc(a, b, -0.85, -0.06, VITRINE - 0.05, VITRINE, 'chene' if clair else 'noyer', 'ha', 0.7); A.pan(a, b, SOL, VITRINE - 0.05, -0.83, meuble, 0.9, dos=True); clair or A.plat(a + 0.06, b - 0.06, -0.79, -0.12, VITRINE + 0.004, 'velours', True, 0.7)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)


def sur(s, d, z, pieces): return [(n, s + a, d + b, z + c, *r) for n, a, b, c, *r in pieces]
V, T, C = VITRINE, TABLE, COMPTOIR
SALLE = dict(style='clair', vitrines=((0.2, 5.44), (6.95, 8.2)), comptoir=(4.6, 7.4))
# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'tabouret': None}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
MURALES = ('miroir-mural', 'image-fleur', 'image-rose')  # la sonde : le dos au mur
MODELE = [
    ('socle-bas', 0.55, -0.45, V), ('flacon-geant-rose', 0.55, -0.45, V + 0.14), ('socle-haut', 1.05, -0.5, V), ('flacon-geant-noir', 1.05, -0.5, V + 0.32), ('socle-noyer', 1.55, -0.45, V), ('flacon-geant-goutte', 1.55, -0.45, V + 0.2), ('bonbonne', 1.95, -0.5, V), ('coffrets-1', 2.35, -0.4, V), ('coffrets-2', 2.75, -0.42, V),
    ('vaporisateur-1', 3.05, -0.35, V), ('vaporisateur-2', 3.35, -0.4, V), ('gradin-clair', 3.95, -0.45, V), ('gradin-ancien', 4.88, -0.45, V), ('savons', 7.3, -0.42, V), ('savons-emballes', 7.88, -0.42, V),
    ('table-claire', 1.3, -1.5, SOL), ('plateau-clair', 1.0, -1.45, T), ('maquillage', 1.6, -1.5, T), ('table-noyer', 3.2, -1.5, SOL), ('plateau-ancien', 2.9, -1.45, T), ('soins', 3.5, -1.48, T), ('miroir', 6.9, -1.9, C), ('bouquet', 5.0, -1.9, C), ('caisse', 5.5, -1.9, C), ('sac-clair', 6.0, -1.85, C), ('sac-sombre', 6.35, -1.85, C), ('tabouret', 2.25, -1.4, SOL),
    ('miroir-mural', 0.08, -0.75, 1.65, 90), ('image-fleur', L - 0.09, -0.6, 1.7, -90), ('image-rose', 0.5, -2.97, 1.9), ('suspension', 5.4, -1.3, 2.4), ('suspension', 6.6, -1.3, 2.4), ('lustre', 2.2, -1.4, 2.3)]


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.45), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.45, 'noyer', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'noyer', 'fab')
        for a, b in ((0.0, 0.27), (2.79, 2.86), (5.38, 5.64), (6.76, 7.02), (8.13, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'noyer', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'noyer', 'fbh'); A.face([(0, 0.15, 3.31), (L, 0.15, 3.31), (L, 1.2, 3.19), (0, 1.2, 3.19)], 'noyer', (0, 0, 1)); A.pan(0, L, 2.77, 3.19, 1.2, 'noyer')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc : un vieux parfumeur étroit, une grande parfumerie claire ; `modele()` ne les lit pas
DEMOS = {
    'etroite': dict(largeur=4.5, porte=(3.2, 4.3), salle=dict(style='ancien', vitrines=((0.2, 3.0),), comptoir=(0.7, 2.9), depart=0.0), lampes=[(s, -1.2, 2.35, 1.3) for s in (0.9, 2.3, 3.7)] + [(s, -0.3, 2.55, 0.6) for s in (0.8, 2.2)] + [(s, -2.0, 2.6, 0.9) for s in (1.5, 3.4)], pieces=[
        ('socle-noyer', 0.5, -0.5, V, 12), ('bonbonne', 0.5, -0.5, V + 0.2), ('vaporisateur-1', 0.88, -0.32, V, -10), ('gradin-ancien', 1.5, -0.48, V), ('flacon-geant-goutte', 2.2, -0.45, V), ('coffrets-2', 2.62, -0.45, V, 14), ('vaporisateur-2', 2.45, -0.2, V, 30),
        ('plateau-ancien', 1.2, -1.85, C), ('bouquet', 2.55, -1.9, C), ('caisse', 1.9, -1.9, C), ('lustre', 1.0, -1.3, 2.3), ('lustre', 2.9, -1.3, 2.3, 40), ('image-rose', 0.09, -0.6, 1.72, 90)]),
    'large': dict(largeur=11.0, porte=(5.0, 6.2), salle=dict(style='clair', vitrines=((0.2, 4.8), (6.4, 10.8)), comptoir=(7.6, 9.9), depart=0.0),
        lampes=[*LAMPES, (9.0, -1.15, 2.6, 1.05), (10.3, -1.15, 2.6, 1.05), (9.6, -2.0, 2.7, 0.8), (10.0, -0.3, 2.55, 0.6)], pieces=[
        ('socle-haut', 0.75, -0.5, V), ('flacon-geant-rose', 0.75, -0.5, V + 0.32, 8), ('socle-bas', 1.15, -0.4, V), ('coffrets-1', 1.62, -0.42, V, -8), ('gradin-clair', 2.6, -0.48, V), ('socle-bas', 3.55, -0.45, V), ('flacon-geant-noir', 3.55, -0.45, V + 0.14, -10), ('bouquet', 4.2, -0.45, V),
        ('maquillage', 7.0, -0.42, V), ('miroir', 7.55, -0.45, V), ('soins', 8.35, -0.42, V), ('savons', 9.35, -0.45, V), ('socle-bas', 10.1, -0.5, V), ('flacon-geant-goutte', 10.1, -0.5, V + 0.14),
        ('table-claire', 2.6, -1.55, SOL), ('plateau-clair', 2.35, -1.5, T), ('sac-clair', 3.0, -1.5, T), ('caisse', 8.2, -1.9, C), ('sac-clair', 8.8, -1.85, C, 10), ('suspension', 8.1, -1.4, 2.4), ('suspension', 9.4, -1.4, 2.4), ('miroir-mural', 0.08, -0.65, 1.65, 90), ('image-fleur', 10.92, -0.6, 1.7, -90)]),
}
