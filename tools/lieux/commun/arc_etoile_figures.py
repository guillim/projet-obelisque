"""Sculptures de l'Arc de triomphe de l'Étoile (T617), composées par le code : aucun scan de l'Arc ni photo. Les quatre groupes du pied des piles,
la frise, les bas-reliefs et les Renommées des écoinçons sont des assemblages des figures et scans libres déjà rangés (`figures/`, `scans/`,
crédits : `scans/LICENCES.md`), posés d'après le souvenir des œuvres (domaine public) : ils ressemblent par la masse, la pose et la matière, pas
trait pour trait.

    python3 -I tools/lieux/commun/arc_etoile_figures.py

Écrit figures/arc-etoile-relief.webp, un gris à la mise en page de l'atlas (`ZONES`) qui dit combien de lumière chaque point reçoit de plus ou de
moins qu'un mur nu (1 vaut `NEUTRE`), et figures/arc-etoile-groupes.png, la saillie des quatre groupes (255 vaut `SAILLIE` m) : `arc_etoile.py`
en tire un maillage en relief, à vraie profondeur, que l'atlas habille. Un groupe est donc une nappe sans dessous ni dos : rien de caché n'est
dessiné, et il n'y a ni niveau qui saute ni appel de dessin en plus."""
import math
import os
import sys

import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import scans                                                                  # noqa: E402
from figures import tours                                                     # noqa: E402

FICHIER = os.path.join(ICI, 'figures', 'arc-etoile-relief.webp')
L, H, NEUTRE = 1024, 1024, 150
GROUPES_PNG = os.path.join(ICI, 'figures', 'arc-etoile-groupes.png')
SAILLIE, G_L, G_H = 1.85, 6.4, 11.8                                             # saillie, largeur et hauteur d'un groupe (m)
# morceau : (x, y du haut, largeur, hauteur) en texels ; METRES : ce qu'il couvre (largeur, hauteur)
ZONES = {'g-depart': (0, 0, 192, 352), 'g-triomphe': (192, 0, 192, 352), 'g-resistance': (384, 0, 192, 352), 'g-paix': (576, 0, 192, 352), 'renommee': (768, 0, 256, 244), 'corniche': (768, 244, 256, 24),
         'modillons': (768, 268, 256, 32), 'moulure': (768, 300, 256, 24), 'architrave': (768, 324, 256, 28), 'frise': (0, 352, 1024, 96), 'relief-a': (0, 448, 448, 196), 'relief-b': (448, 448, 448, 196),
         'bouclier': (896, 448, 128, 196), 'pierre': (0, 644, 320, 320), 'couronne': (0, 964, 256, 60), 'socle': (320, 644, 384, 192), 'haut': (320, 836, 384, 188), 'caisson': (704, 644, 192, 192),
         'noms': (704, 836, 192, 188), 'creux': (896, 644, 128, 128)}
METRES = {'pierre': (6.0, 6.0), 'haut': (6.0, 3.0), 'socle': (3.0, 1.5), 'relief-a': (9.0, 3.94), 'relief-b': (9.0, 3.94), 'frise': (22.4, 2.1), 'renommee': (10.5, 10.0), 'bouclier': (4.4, 7.0),
          'caisson': (2.6, 2.6), 'noms': (6.0, 5.65), 'corniche': (6.0, 0.8), 'modillons': (6.0, 1.1), 'couronne': (6.0, 0.7), 'moulure': (6.0, 1.0), 'architrave': (6.0, 1.4), 'creux': (3.0, 3.0),
          'g-depart': (G_L, G_H), 'g-triomphe': (G_L, G_H), 'g-resistance': (G_L, G_H), 'g-paix': (G_L, G_H)}

# figure : (nom, échelle, cap, (avancée, côté, hauteur), penchée en avant, penchée de côté) ; repère du groupe : x sort du mur, z monte
GROUPES = {
    # Le Départ des volontaires (Rude) : le Génie de la guerre, ailé, crie au-dessus des volontaires en marche
    'depart': [('genie', 1.25, 0, (0.7, 0.3, 4.9), 24, -22), ('alexandre', 2.2, 12, (0.9, -0.3, 0)), ('spartacus', 1.9, -20, (1.1, 1.8, 0)), ('retour-de-chasse', 2.0, 25, (1.0, -2.0, 0)),
                   ('soldat-cuirassier', 2.25, -10, (0.25, 2.5, 0.4)), ('pericles', 2.2, 30, (0.25, -1.2, 0.7)), ('cain', 2.1, 0, (0.25, 0.9, 0.9))],
    # Le Triomphe de 1810 (Cortot) : l'Empereur drapé, la Victoire le couronne, l'Histoire écrit, une ville à genoux, la Renommée au-dessus
    'triomphe': [('schiller', 1.8, 0, (1.0, 0.2, 0)), ('nymphe-chasse', 2.5, -25, (0.45, 1.7, 1.6)), ('mediterranee', 2.6, 40, (1.2, -2.0, 0)), ('cassandre', 1.3, -60, (1.2, 2.3, 0)),
                     ('france', 1.05, 0, (0.55, 0, 6.5), 12, 0), ('pomone-drapee', 2.6, 15, (0.25, -1.1, 1.2)), ('soldat-sapeur', 2.0, 10, (0.2, -2.6, 0.5))],
    # La Résistance de 1814 (Étex) : le jeune guerrier, son père à ses pieds, sa femme et l'enfant, un cavalier qui tombe, le Génie de l'avenir
    'resistance': [('action-enchainee', 2.6, 0, (1.0, 0, 0)), ('douleur', 2.2, 30, (1.2, -1.9, 0)), ('medee', 2.0, -20, (0.8, 2.0, 0)), ('louis-xiv', 1.2, 90, (0.3, 0.2, 3.9)),
                       ('genie', 0.95, 0, (0.6, 0, 6.2), 14, 8), ('cain', 2.0, 20, (0.25, -0.9, 0.7))],
    # La Paix de 1815 (Étex) : le soldat rengaine, la mère et l'enfant, le laboureur, Minerve au-dessus
    'paix': [('cincinnatus', 2.35, 0, (1.0, 0, 0)), ('abondance', 1.15, -30, (1.1, 2.0, 0)), ('misere', 1.8, 25, (0.8, -2.0, 0)), ('soldat-carabinier', 2.0, -8, (0.2, 1.2, 0.8)),
                 ('pomone-drapee', 2.7, 0, (0.45, 0, 5.9)), ('lion', 1.6, 70, (0.3, -1.3, 2.7))]}


def piece(nom, k=1.0, cap=0, d=(0, 0, 0), avant=0, cote=0):
    V, _, _, T = scans.charger(nom, 0); V = V - [0, 0, V[:, 2].min()]; return V * k @ tours(cap, avant, cote).T + np.asarray(d, float), T


def empreinte(P, l, h, larg, haut, plat=0.4, sort=0.62):
    """Profondeur (m) d'une suite de figures vues de face, aplaties de `plat`, dont `sort` de l'épaisseur dépasse du fond (`sort` None : x tel quel,
    le mur à 0). P : [(V, T)], y de 0 à `larg`."""
    D = np.zeros(h * l); k = l / larg
    for V, T in P:
        x = V[:, 0] * plat; V = np.stack([x if sort is None else x - x.min() - (1 - sort) * np.ptp(x), V[:, 1], V[:, 2]], 1); S = scans.semer(V, T, 400000)[0]
        u, v = np.floor(S[:, 1] * k).astype(int), np.floor(h - S[:, 2] * h / haut).astype(int); ok = (u >= 0) & (u < l) & (v >= 0) & (v < h); np.maximum.at(D, (v * l + u)[ok], S[ok, 0])
    D = D.reshape(h, l); B = np.pad(D, 1); return np.max([B[i:i + h, j:j + l] for i in range(3) for j in range(3)], 0) * 0.5 + D * 0.5


def flou(a, r):
    im = Image.fromarray(a.astype('f4')); return np.asarray(im.resize((max(1, im.width // r), max(1, im.height // r)), Image.BOX).resize(im.size, Image.BICUBIC), float)


def ombrer(D, k, force=1.0):
    """Gain d'un relief de profondeur D (m, k texels par mètre) : lumière du haut à gauche, creux assombris."""
    gy, gx = np.gradient(D * k); n = np.stack([-gx, gy, np.ones_like(D)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); s = np.array([-0.36, 0.62, 0.7]); s /= np.linalg.norm(s)
    lum = np.clip(n @ s, 0, None) / s[2]; occ = np.clip(sum(np.clip((flou(D, q) - D) / e, 0, 1) * w for q, e, w in ((3, 0.04, 0.4), (8, 0.12, 0.4), (24, 0.4, 0.3))), 0, 0.85)
    return np.clip((0.42 + 0.58 * lum) * (1 - 0.62 * force * occ), 0.25, 1.45)


def rang(noms, taille, larg, pas, z=0.0, cap=80, recul=0.0, graine=1, depart=None):
    """Figures debout en file, de `taille` m, tous les `pas` m ; les cavaliers et l'attelage prennent leur longueur."""
    r = np.random.RandomState(graine); P = []; y = pas * 0.5 if depart is None else depart; i = 0
    while y < larg - pas * 0.3:
        nom = noms[i % len(noms)]; i += 1; V, _, _, T = scans.charger(nom, 0); long = nom in ('louis-xiv', 'quadrige'); k = taille * (1.12 if long else 1.0) / np.ptp(V[:, 2])
        c = (90 if long else cap + r.uniform(-25, 25)); V, T = piece(nom, k, c); e = np.ptp(V[:, 1]); y += e / 2 if long else 0; P.append((V + [-recul, y, z], T)); y += (e / 2 + pas * 0.3) if long else pas * r.uniform(0.85, 1.15)
    return P


SOLDATS = ['soldat-grenadier', 'soldat-dragon', 'soldat-sapeur', 'soldat-cuirassier', 'soldat-canonnier', 'soldat-chasseur', 'soldat-carabinier', 'soldat-carabinier-ligne']
CIVILS = ['pericles', 'pomone-drapee', 'schiller', 'medee', 'goethe', 'rude', 'montaigne', 'diane', 'cincinnatus', 'spartacus']


def grille(nom):
    """Coordonnées en mètres du morceau : X de gauche à droite, Z de bas en haut."""
    _, _, l, h = ZONES[nom]; w, t = METRES[nom]; Y, X = np.mgrid[0:h, 0:l]; return (X + 0.5) * w / l, t - (Y + 0.5) * t / h, l / w


def cadre(D, e, h=0.07):
    D = D.copy(); D[:e] = D[-e:] = h; D[:, :e] = D[:, -e:] = h; return D


def fabriquer_relief():
    im = np.full((H, L), 1.0)
    def pose(nom, g): x, y, l, h = ZONES[nom]; im[y:y + h, x:x + l] = g if g.shape == (h, l) else np.asarray(Image.fromarray(g.astype('f4')).resize((l, h), Image.LANCZOS), float)
    def taille(nom): return ZONES[nom][2], ZONES[nom][3], *METRES[nom]
    # frise : le départ et le retour des armées, en file
    l, h, w, t = taille('frise'); F = [SOLDATS[i // 2 % 8] if i % 2 else CIVILS[i // 2 % 10] for i in range(40)]; F[5] = F[17] = F[29] = 'louis-xiv'; F[11] = 'quadrige'; F[23] = 'louis-xiv'
    D = empreinte(rang(F, 1.78, w, 0.82, 0.12, graine=3), l, h, w, t, 0.3); D[:5] = 0.09; D[-5:] = 0.09; pose('frise', ombrer(D, l / w, 1.2))
    # bas-relief A : une bataille (cavaliers, fantassins sur deux rangs, tombés au premier plan)
    l, h, w, t = taille('relief-a'); P = rang(SOLDATS[::-1], 2.5, w, 1.0, 0.75, cap=60, recul=0.5, graine=5) + rang(['louis-xiv', SOLDATS[1], 'retour-de-chasse', 'louis-xiv', SOLDATS[4], 'alexandre', 'louis-xiv', SOLDATS[6]], 2.75, w, 0.9, 0.3, cap=70, graine=6)
    P += [(piece('riviere', 1.15, 90)[0] + [0.3, 3.9, 0.12], piece('riviere')[1]), (piece('jeune-fille', 1.4, -90)[0] + [0.3, 7.4, 0.12], piece('jeune-fille')[1])]
    pose('relief-a', ombrer(cadre(empreinte(P, l, h, w, t, 0.34), 6), l / w, 1.15))
    # bas-relief B : des funérailles (le corps porté au milieu, le cortège debout)
    l, h, w, t = taille('relief-b'); P = rang(CIVILS, 2.6, w, 0.95, 0.7, cap=40, recul=0.5, graine=8) + rang([SOLDATS[0], 'schiller', SOLDATS[3], 'pericles', 'douleur', 'goethe', SOLDATS[5], 'medee', SOLDATS[7], 'rude'], 2.7, w, 0.98, 0.3, cap=65, graine=9)
    P += [(piece('hommage-cezanne', 1.45, 90)[0] + [0.35, 4.5, 1.15], piece('hommage-cezanne')[1])]
    pose('relief-b', ombrer(cadre(empreinte(P, l, h, w, t, 0.34), 6), l / w, 1.15))
    # Renommée de l'écoinçon droit : ailée, couchée le long de l'archivolte, la tête vers la clef (le gauche est son miroir)
    l, h, w, t = taille('renommee'); V, T = piece('genie', 1.36, 20, (0, 0, 0), 0, -47); P = [(V + [0, 10.6, 2.9], T)]
    pose('renommee', ombrer(empreinte(P, l, h, w, t, 0.3, 0.7), l / w, 1.25))
    # travée de l'attique : pilastres, bouclier rond bombé, cartouche gravé
    X, Z, k = grille('bouclier'); x = X - 2.2; D = np.where(np.abs(x) > 1.72, 0.1, 0.0); D = np.where((np.abs(x) > 1.86) & (np.abs(x) < 2.06) & (Z > 0.95) & (Z < 6.05), 0.05, D); D = np.where((Z < 0.6) | (Z > 6.45), 0.13, D)
    ro = np.hypot(x, Z - 3.85) / 1.08; D = np.where(ro < 1, 0.09 + 0.24 * np.sqrt(np.clip(1 - ro * ro, 0, 1)) + 0.05 * (ro > 0.84), D); D = np.where((np.abs(x) < 1.05) & (Z > 1.25) & (Z < 2.05), 0.05, D)
    g = ombrer(D, k, 1.2); g *= np.where((np.abs(x) < 0.85) & (np.abs(Z - 1.65) < 0.07), 0.8, 1.0); pose('bouclier', g)
    # caisson : cadre à deux ressauts, fond en creux, rosace à huit pétales
    X, Z, k = grille('caisson'); u, v = X / 1.3 - 1, Z / 1.3 - 1; c = np.maximum(np.abs(u), np.abs(v)); ro = np.hypot(u, v); an = np.arctan2(v, u)
    D = np.where(c > 0.84, 0.0, np.where(c > 0.7, -0.12, -0.3)); D = np.where(ro < 0.52, -0.3 + 0.24 * np.sqrt(np.clip(1 - (ro / 0.52) ** 2, 0, 1)) * (0.72 + 0.28 * np.cos(an * 8)), D); pose('caisson', ombrer(D, k, 1.3))
    # corniche : bandeau à deux filets ; son dessous : modillons ; couronnement : têtes et palmettes ; moulure et architrave : filets
    X, Z, k = grille('corniche'); pose('corniche', ombrer(0.05 * (Z > 0.56) + 0.04 * (Z > 0.2), k))
    X, Z, k = grille('modillons'); m = (np.abs((X % 0.75) - 0.375) < 0.19) & (Z > 0.12) & (Z < 0.95); pose('modillons', ombrer(np.where(m, 0.22, 0.0) + 0.06 * (Z < 0.1), k, 1.4) * 0.86)
    X, Z, k = grille('couronne'); u, v = (X % 1.5) - 0.375, Z - 0.35; ro, an = np.hypot(u, v), np.arctan2(v, u)      # tous les 1,5 m une rosace et une tête de lion, entre deux filets
    D = 0.05 * (Z > 0.64) + 0.05 * (Z < 0.06) + np.where(ro < 0.27, 0.05 + 0.07 * (ro < 0.09) + 0.06 * np.abs(np.cos(an * 4)) * (ro > 0.09), 0.0)
    u = (X % 1.5) - 1.125; ro, an = np.hypot(u, v), np.arctan2(v, u); D = np.where(ro < 0.29, 0.07 + 0.03 * np.cos(an * 9) * (ro > 0.17) + 0.1 * np.sqrt(np.clip(1 - (ro / 0.2) ** 2, 0, 1)), D); D = np.where((np.hypot(np.abs(u) - 0.075, v - 0.05) < 0.032) | (np.abs(u) < 0.06) & (np.abs(v + 0.1) < 0.025), 0.02, D); pose('couronne', ombrer(D, 60.0, 1.1))
    X, Z, k = grille('moulure'); pose('moulure', ombrer(0.05 * (Z > 0.72) + 0.04 * (Z > 0.4) + 0.03 * (Z < 0.14), k))
    X, Z, k = grille('architrave'); pose('architrave', ombrer(0.04 * (Z > 0.45) + 0.04 * (Z > 0.9) + 0.05 * (Z > 1.24), k))
    # noms gravés : des colonnes de traits de longueurs inégales, sans lettre
    X, Z, k = grille('noms'); _, _, l, h = ZONES['noms']; r = np.random.RandomState(1836); g = np.ones((h, l)); ligne = np.floor((Z - 0.45) / 0.17).astype(int); dans = (Z > 0.45) & (Z < 5.2) & (np.abs((Z - 0.45) % 0.17 - 0.085) < 0.04)
    for col in range(4):
        x0 = 0.35 + col * 1.4; longs = 0.45 + 0.75 * r.rand(64); coupe = 0.2 + 0.5 * r.rand(64); d = X - x0
        m = dans & (d > 0) & (d < longs[np.clip(ligne, 0, 63)]) & (np.abs(d - coupe[np.clip(ligne, 0, 63)]) > 0.035) & (np.sin(d * 60 + ligne * 7.0) > -0.72); g[m] = 0.74
    g = cadre(g, 3, 0.86); pose('noms', g)
    # les quatre groupes : saillie vraie (aplatie aux deux tiers, bornée à SAILLIE), un fond bas qui lie les figures, bords fondus dans le mur
    G = np.zeros((384, 1024))
    for i, (nom, F) in enumerate(GROUPES.items()):
        P = []
        for q in F: V, T = piece(*q); c = q[3][0]; V[:, 0] = c + (V[:, 0] - c) * 0.62; P.append((V + [0, G_L / 2, 0], T))
        D = empreinte(P, 256, 384, G_L, G_H, 1.0, None); D = SAILLIE * np.tanh(np.clip(D, 0, None) / SAILLIE); fond = np.clip(flou((D > 0.08).astype(float), 18) * 1.7 - 0.28, 0, 1) * 0.34 + 0.06 * np.clip(flou(D, 6), 0, 1)
        D = np.maximum(D, fond); Z, X = np.mgrid[0:384, 0:256]; X, Z = (X + 0.5) * G_L / 256, G_H - (Z + 0.5) * G_H / 384; bord = np.clip(np.minimum(np.minimum(X, G_L - X), G_H - Z) / 0.35, 0, 1); D = D * bord * bord * (3 - 2 * bord)
        pose('g-' + nom, ombrer(D, 384 / G_H, 1.2)); G[:, i * 256:(i + 1) * 256] = D
    Image.fromarray(np.clip(G / SAILLIE * 255, 0, 255).astype(np.uint8)).save(GROUPES_PNG, optimize=True); print(GROUPES_PNG, os.path.getsize(GROUPES_PNG))
    Image.fromarray(np.clip(im * NEUTRE, 0, 255).astype(np.uint8)).save(FICHIER, 'WEBP', quality=88, method=6); print(FICHIER, os.path.getsize(FICHIER))


if __name__ == '__main__': fabriquer_relief()
