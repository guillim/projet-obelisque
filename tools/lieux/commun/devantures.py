"""Rez-de-chaussée des grands magasins (T530) : vitrines profondes en « théâtre de papier » (une vraie boîte, un fond peint, des silhouettes
opaques à trois profondeurs, quelques volumes, une glace), laque ou granit entre elles, portes, stores de toile, auvents, bannières, fleurs géantes.
Tout se lit dans `atlas_magasins.py` et se verse dans un `Etal` (grand_magasin.py) : aucun programme de plus. Fiche : `volumes[].devanture`."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from silhouettes import IVOIRE, OR
from zones_outils import webp

Z_BAS, Z_HAUT, FOND = 0.6, 2.9, 1.45                                              # appui, linteau et profondeur d'une vitrine
Z_LAQUE = 4.4                                                                    # haut de la devanture, sous la marquise ou l'auvent
LAQUE, FILET, LAITON, GRANIT, TOILE = (30, 26, 28), (206, 194, 168), (196, 156, 88), (112, 84, 74), (98, 84, 76)
CREME, SOUS_FACE, SILLON = (232, 220, 196), (214, 214, 214), (96, 86, 74)
MATIERE = dict(nom='z-vitrine', base='nappe-eau', tex={'map': 'vitrine'}, coul=[1, 1, 1])
BLANC = (255, 246, 226)


def texture():
    """La glace : en haut de l'image deux éclats en biais ; en bas le trottoir d'en face, presque effacé, pour le plan qui glisse derrière elle."""
    y, x = np.mgrid[0:128, 0:256] / np.array([128 / 2.3, 256 / 3.6])[:, None, None]; y = 2.3 - y; g = lambda d, c, w: np.exp(-((d - c) / w) ** 2); d = x + 0.55 * y
    a = 6 + 16 * np.clip((y - 1.5) / 0.8, 0, 1) + 38 * g(d, 1.2, 0.13) + 22 * g(d, 1.52, 0.06) + 32 * g(d, 3.75, 0.2); haut = np.dstack([np.full_like(a, 214), np.full_like(a, 226), np.full_like(a, 232), a])
    r = np.random.RandomState(1); im = Image.new('RGBA', (256, 128), (206, 222, 236, 18)); D = ImageDraw.Draw(im); D.rectangle([0, 17, 256, 128], fill=(222, 208, 184, 22))
    for k in range(7): [D.rectangle([k * 40 + 12, 27 + j * 25, k * 40 + 26, 43 + j * 25], fill=(90, 104, 120, 30)) for j in range(3)]; D.rectangle([k * 40 + 4, 101, k * 40 + 34, 128], fill=(70, 64, 60, 30))
    for k in range(4): x0 = 30 + 62 * k; [D.ellipse([x0 + u - 11, 34 + v - 9, x0 + u + 11, 34 + v + 9], fill=(110, 140, 84, 28)) for u, v in r.randn(12, 2) * (14, 11)]; D.rectangle([x0 - 2, 46, x0 + 2, 128], fill=(110, 98, 82, 34))
    t = np.vstack([haut, np.asarray(im.filter(ImageFilter.GaussianBlur(1.4)), float)]).clip(0, 255).astype(np.uint8)
    return dict(nom='vitrine', l=256, h=256, c=0, data=webp(np.ascontiguousarray(t[::-1]), 90), rep=0, aniso=4, srgb=1, type='image/webp')


# ------------------------------------------------------------------ une vitrine
def boite(F, s, l, fond, sol, mur, toit, prof=FOND):
    """La pièce : fond peint, sol plus clair devant, plafond à rampe lumineuse, joues. Le cadre est à d = 0,06."""
    a, b, p, d = s - l / 2, s + l / 2, -prof, 0.06; q = F.q
    F.mur(a, b, Z_BAS, Z_HAUT, p, fond); F.E.rel([q(a, p, Z_BAS), q(b, p, Z_BAS), q(b, d, Z_BAS), q(a, d, Z_BAS)], (0, 0, 1), sol, (0.72, 0.72, 1.05, 1.05), lampe=True); F.plat(a, b, p, d, Z_HAUT, toit, False, 1.15, lampe=True)
    for x, g in ((a, 1), (b, -1)): F.E.rel([q(x, p, Z_BAS), q(x, d, Z_BAS), q(x, d, Z_HAUT), q(x, p, Z_HAUT)], (F.t[0] * g, F.t[1] * g, 0), mur, (0.58, 0.95, 0.95, 0.58), lampe=True)
    F.plat(a + l * 0.1, b - l * 0.1, p * 0.36, p * 0.36 + 0.08, Z_HAUT - 0.02, BLANC, False, 5.0, lampe=True)


def glace(F, s, l, prof=FOND):
    """Une vitre à deux nappes : le trottoir d'en face, 75 cm derrière elle, qui glisse sur le décor quand on marche ; puis les éclats."""
    a, b = s - l / 2, s + l / 2; u = (s * 0.31) % 0.5
    for d, z0, z1, uv in ((max(-0.75, -prof + 0.1), Z_BAS, Z_HAUT, (u, u + 0.5, 0.02, 0.48)), (0.0, Z_BAS, Z_HAUT, (0.01, 0.99, 0.51, 0.99))): F.E.verre.face([F.q(a, d, z0), F.q(b, d, z0), F.q(b, d, z1), F.q(a, d, z1)], (*F.n, 0), uv=[(uv[0], uv[2]), (uv[1], uv[2]), (uv[1], uv[3]), (uv[0], uv[3])])


def volume(F, s, d, prof, n, c, k=0.85, rayures=None):
    """Solide tourné éclairé par la vitrine ; `rayures` : seconde couleur, un pan sur deux."""
    F.E.tourne(F.repere(s, d, Z_BAS), prof, n, c, F.n, k=k, lampe=True, rayures=rayures)


def manege(F, s):
    d = -0.72; volume(F, s, d, [(0.0, 0.86), (0.1, 0.86, (240, 214, 160)), (0.101, 0.0)], 12, (188, 60, 62)); volume(F, s, d, [(1.68, 0.86), (1.84, 0.88)], 12, OR); volume(F, s, d, [(1.84, 0.88), (2.16, 0.12), (2.26, 0.03)], 12, (214, 66, 62), rayures=IVOIRE); volume(F, s, d, [(0.1, 0.1), (1.7, 0.1)], 6, OR, rayures=IVOIRE)
    for nom, x, y, z, e, m in (('cheval3', -0.38, -1.03, 0.36, 0.8, -1), ('cheval2', 0.42, -0.97, 0.52, 0.82, -1), ('cheval1', -0.28, -0.35, 0.3, 0.92, 1), ('cheval2', 0.5, -0.28, 0.46, 0.9, 1)): F.pan(s + x - 0.014, s + x + 0.014, Z_BAS + 0.1, Z_BAS + 1.7, y - 0.02, OR, 1.0, True); F.carte(nom, s + x, y, Z_BAS + z, e, m)
    F.carte('ours2', s - 1.32, -0.36, Z_BAS, 0.84); F.carte('ours1', s + 1.34, -0.5, Z_BAS, 0.82, -1)


def train(F, s):
    F.carte('colline', s, -1.2, Z_BAS, 1.02); F.carte('ballon1', s - 1.05, -0.95, Z_BAS + 0.6, 0.86); F.carte('ballon2', s + 1.1, -0.76, Z_BAS + 0.42, 0.92); F.bloc(s - 1.8, s + 1.8, -0.62, -0.24, Z_BAS, Z_BAS + 0.1, (176, 120, 78), 'fh', 0.8, True)
    F.carte('ours1', s - 0.32, -0.46, Z_BAS + 0.36, 0.52); F.carte('ours2', s - 1.14, -0.46, Z_BAS + 0.36, 0.52); F.carte('loco', s + 0.72, -0.36, Z_BAS + 0.1, 0.78); F.carte('wagon1', s - 0.32, -0.38, Z_BAS + 0.1, 0.78); F.carte('wagon2', s - 1.14, -0.38, Z_BAS + 0.1, 0.78)
    F.carte('fleur1', s + 1.5, -0.12, Z_BAS - 0.1, 0.5); F.carte('fleur2', s - 1.55, -0.1, Z_BAS - 0.12, 0.52)


def mode(F, s):
    for nom, x, d, z, e in (('fleur2', -1.1, -1.25, 1.0, 1.15), ('fleur1', 0.25, -1.15, 1.12, 1.1), ('fleur2', 1.3, -1.0, 0.62, 0.95)): F.carte(nom, s + x, d, Z_BAS + z, e)
    F.carte('robe3', s + 1.2, -0.82, Z_BAS, 1.0, -1); F.carte('robe1', s - 0.72, -0.62, Z_BAS + 0.12, 1.04); F.carte('robe2', s + 0.3, -0.42, Z_BAS, 1.06); volume(F, s - 0.72, -0.62, [(0.0, 0.42), (0.12, 0.42), (0.121, 0.0)], 10, IVOIRE)
    F.carte('fleur1', s - 1.45, -0.3, Z_BAS - 0.08, 0.66); F.carte('flacons', s + 1.32, -0.24, Z_BAS, 0.55)


def mer(F, s):
    F.carte('cabine1', s - 1.16, -1.0, Z_BAS + 0.1, 0.98); F.carte('cabine2', s - 0.34, -1.16, Z_BAS + 0.16, 0.92); F.carte('voilier', s + 0.95, -1.0, Z_BAS + 0.32, 0.95); F.carte('vagues', s, -0.86, Z_BAS + 0.06, 1.02); F.carte('ours1', s - 1.2, -0.55, Z_BAS, 0.66)
    F.carte('poisson1', s + 0.25, -0.7, Z_BAS + 1.15, 0.7); F.carte('poisson2', s + 1.12, -0.42, Z_BAS + 1.35, 0.6, -1); F.carte('poisson1', s - 0.6, -0.36, Z_BAS + 1.62, 0.5); F.carte('vagues', s, -0.3, Z_BAS - 0.14, 1.02, -1); F.carte('ours2', s + 0.62, -0.18, Z_BAS, 0.6)


def orchestre(F, s):
    for k, (d, r) in enumerate(((-0.98, 1.5), (-0.5, 1.7))): F.bloc(s - r, s + r, -FOND, d + 0.18, Z_BAS, Z_BAS + 0.32 - 0.18 * k, (150, 84, 60), 'fh', 0.8, True); F.pan(s - r, s + r, Z_BAS + 0.28 - 0.18 * k, Z_BAS + 0.32 - 0.18 * k, d + 0.185, OR, 0.9, True)
    F.carte('chat2', s - 0.62, -0.95, Z_BAS + 0.32, 0.94); F.carte('chat1', s + 0.66, -0.95, Z_BAS + 0.32, 0.94, -1); F.carte('chat3', s + 0.02, -0.5, Z_BAS + 0.14, 1.06); F.carte('chat1', s - 1.28, -0.42, Z_BAS + 0.14, 0.78); F.carte('chat2', s + 1.3, -0.42, Z_BAS + 0.14, 0.78, -1)
    for x in (-1.0, 0.98): F.carte('fleur1', s + x, -0.1, Z_BAS - 0.14, 0.42)


def atelier(F, s):
    F.bloc(s - 1.8, s + 1.8, -1.0, -0.62, Z_BAS, Z_BAS + 0.42, (178, 116, 70), 'fh', 0.85, True); F.carte('cubes', s - 1.1, -0.8, Z_BAS + 0.42, 0.86); F.carte('robot', s + 0.05, -0.8, Z_BAS + 0.42, 0.98); F.carte('diable', s + 1.12, -0.8, Z_BAS + 0.42, 0.98)
    F.carte('wagon1', s - 1.3, -0.36, Z_BAS, 0.62); F.carte('loco', s - 0.38, -0.34, Z_BAS, 0.62); F.carte('ours1', s + 0.62, -0.3, Z_BAS, 0.62); F.carte('cheval1', s + 1.28, -0.22, Z_BAS, 0.62, -1); F.carte('ballon2', s - 0.55, -0.72, Z_BAS + 1.3, 0.5)


# décor : (scène, fond, sol, murs, plafond)
BELLES = {'manege': (manege, 'f-manege', (226, 190, 150), (40, 128, 134), (250, 236, 214)), 'train': (train, 'f-ciel', (120, 168, 116), (250, 188, 162), (255, 236, 214)), 'mode': (mode, 'f-clair', (236, 214, 190), (246, 204, 182), (255, 240, 220)),
          'mer': (mer, 'f-mer', (238, 214, 164), (128, 200, 212), (236, 246, 244)), 'orchestre': (orchestre, 'f-theatre', (120, 70, 62), (120, 34, 44), (232, 196, 170)), 'atelier': (atelier, 'f-atelier', (214, 170, 116), (240, 206, 150), (255, 240, 214))}
# vitrines simples : (fond, sol, murs, [(pièce, part de la largeur, profondeur, hauteur sur le sol, échelle, sens)]). T551 : douze au lieu de six, la robe rouge dans une seule
SIMPLES = [('f-clair', (236, 214, 190), (246, 204, 182), (('robe1', -0.24, -0.5, 0, 1.08, 1), ('sacs', 0.22, -0.3, 0, 0.9, 1))), ('f-manege', (96, 142, 146), (40, 128, 134), (('fleur1', 0.24, -0.6, 0, 1.1, 1), ('robe3', -0.18, -0.36, 0, 1.06, 1))),
           ('f-ciel', (214, 178, 150), (250, 188, 162), (('ballon2', 0.24, -0.6, 0, 0.9, 1), ('ours2', -0.24, -0.3, 0, 0.86, 1))), ('f-theatre', (120, 70, 62), (120, 34, 44), (('chat3', -0.2, -0.5, 0, 1.12, 1), ('fleur1', 0.26, -0.3, 0, 0.8, 1))),
           ('f-clair', (206, 196, 214), (214, 196, 222), (('fleur2', -0.26, -0.6, 0, 1.2, 1), ('robe2', 0.16, -0.36, 0, 1.08, -1))), ('f-mer', (238, 214, 164), (128, 200, 212), (('cabine2', -0.26, -0.6, 0, 1.0, 1), ('voilier', 0.2, -0.4, 0, 0.95, 1), ('poisson1', 0.0, -0.3, 1.45, 0.62, 1))),
           ('f-theatre', (120, 70, 62), (120, 34, 44), (('robe3', 0.24, -0.5, 0, 1.06, -1), ('chapeaux', -0.18, -0.3, 0, 0.95, 1))), ('f-atelier', (214, 170, 116), (240, 206, 150), (('cubes', -0.24, -0.4, 0, 1.0, 1), ('robot', 0.24, -0.36, 0, 1.0, 1))),
           ('f-ciel', (196, 206, 190), (172, 208, 200), (('robe2', -0.24, -0.5, 0, 1.08, 1), ('sacs', 0.2, -0.3, 0, 0.9, -1))), ('f-manege', (96, 142, 146), (40, 128, 134), (('cheval2', -0.16, -0.5, 0.12, 1.1, 1), ('ours1', 0.28, -0.3, 0, 0.8, 1))),
           ('f-clair', (236, 220, 180), (244, 214, 150), (('chapeaux', 0.0, -0.6, 0.62, 1.1, -1), ('sacs', 0.0, -0.3, 0, 1.0, 1))), ('f-atelier', (214, 170, 116), (240, 206, 150), (('diable', -0.26, -0.5, 0, 1.0, 1), ('loco', 0.16, -0.3, 0, 0.92, 1)))]


def cadre(F, a, b, c, coins=0.0):
    """Encadrement mince autour d'une glace, appui de laiton ; `coins` : angles du haut abattus."""
    e = 0.07
    for x0, x1, z0, z1, t in ((a - e, a, Z_BAS, Z_HAUT + e, c), (b, b + e, Z_BAS, Z_HAUT + e, c), (a, b, Z_HAUT, Z_HAUT + e, c), (a - e, b + e, Z_BAS - 0.08, Z_BAS, LAITON)): F.pan(x0, x1, z0, z1, 0.09, t)
    if coins:
        for x, g in ((a, 1), (b, -1)): F.E.rel([F.q(x, 0.075, Z_HAUT), F.q(x + g * coins, 0.075, Z_HAUT), F.q(x, 0.075, Z_HAUT - coins)], (*F.n, 0), GRANIT); F.E.rel([F.q(x, 0.08, Z_HAUT - coins), F.q(x + g * coins, 0.08, Z_HAUT), F.q(x + g * (coins + 0.07), 0.08, Z_HAUT), F.q(x, 0.08, Z_HAUT - coins - 0.07)], (*F.n, 0), c)


def porte(F, a, b, enseigne):
    """Entrée : vantaux de bronze et de glace au fond d'un porche éclairé, le nom au-dessus, plus petit et au ras du linteau sous un store (T551 : son
    lambrequin coupait les lettres)."""
    sous_store = enseigne == 'ens-porte'
    n = max(2, round((b - a) / 1.0)); w = (b - a) / n; p = -0.25
    for k in range(n): F.mur(a + w * k, a + w * (k + 1), 0.06, Z_HAUT + 0.15, p, 'porte', (0, 1) if k % 2 else (1, 0))
    F.plat(a, b, p, 0.06, 0.06, (172, 164, 150)); F.plat(a, b, p, 0.06, Z_HAUT + 0.15, BLANC, False, 1.5, lampe=True)
    for x, g in ((a, 1), (b, -1)): F.joue(x, p, 0.06, 0, Z_HAUT + 0.15, (112, 88, 58), g)
    m, z = (a + b) / 2, 3.08 if sous_store else 3.3; l = 1.55 if sous_store else min(2.4, (b - a) / 2 + 0.7); F.mur(m - l, m + l, z, z + l * 0.25, 0.085, enseigne)


def remplir(s0, s1, fixes, larg=3.0, vide=1.0):
    """[(centre, largeur, genre)] : les baies tenues par la fiche, et des vitrines simples (genre = rang) dans ce qui reste entre elles."""
    r, e, i = [], s0, 0
    for s, l, g in [*sorted(fixes), (s1 + larg / 2, larg, None)]:
        place = s - l / 2 - e; n = int((place - vide) / (larg - 0.4 + vide))
        if n > 0:
            w = min(larg, (place - vide * (n + 1)) / n); v = (place - n * w) / (n + 1)
            for k in range(n): r.append((e + v * (k + 1) + w * (k + 0.5), w, i)); i += 1
        if g is not None: r.append((s, l, g)); e = s + l / 2
    return r


def rez(F, s0, s1, fixes, tuile, enseigne, haut=Z_LAQUE, i0=0):
    """Tout le pied d'un front entre s0 et s1 : `fixes` [(centre, largeur, décor ou 'porte')]."""
    e = s0; granit = tuile == 'granit'; pas = 2.4 if granit else 1.8
    def pile(a, b):
        n = max(1, round((b - a) / pas))
        if b - a > 0.02: [F.mur(a + (b - a) * k / n, a + (b - a) * (k + 1) / n, 0, haut, 0.06, tuile) for k in range(n)]
    V = remplir(s0, s1, fixes); fond = lambda g: BELLES[g][1] if g in BELLES else SIMPLES[g][0] if isinstance(g, int) else None; k = i0
    for j, (s, l, g) in enumerate(V):                                              # T551 : une vitrine simple saute les décors dont le fond est celui d'une voisine
        if isinstance(g, int):
            while fond(k % len(SIMPLES)) in {fond(V[n][2]) for n in (j - 1, j + 1) if 0 <= n < len(V) and (n < j or isinstance(V[n][2], str))}: k += 1
            V[j] = (s, l, k % len(SIMPLES)); k += 1
    for s, l, g in V:
        a, b = s - l / 2, s + l / 2; pile(e, a); e = b; h = Z_HAUT + (0.15 if g == 'porte' else 0.0); F.mur(a, b, h, haut, 0.06, tuile, (0, 1), (h / 4.4, 1))
        if g == 'porte': porte(F, a, b, enseigne); continue
        F.mur(a, b, 0, Z_BAS, 0.06, tuile, (0, 1), (0, Z_BAS / 4.4)); cadre(F, a, b, (240, 226, 196) if granit else FILET, 0.32 if granit else 0.0)
        if isinstance(g, str): scene, *q = BELLES[g]; boite(F, s, l, *q); scene(F, s); glace(F, s, l)
        else:
            fond, sol, mur, P = SIMPLES[g]; boite(F, s, l, fond, sol, mur, BLANC, 0.85); [F.carte(n, s + l * x, d, Z_BAS + z, k, m) for n, x, d, z, k, m in P]; glace(F, s, l, 0.85)
    pile(e, s1)


# ------------------------------------------------------------------ au-dessus du trottoir
def store(F, s0, s1, d0=2.3, d1=3.9, z0=4.62, z1=3.72):
    """Store de toile sombre en pente, du bord de la marquise à 3,2 m du sol ; son lambrequin porte le nom tous les 10 m ; petites lampes dessous."""
    F.plat(s0, s1, d0, d1, z0, TOILE, z1=z1); F.plat(s0, s1, d0, d1, z0 - 0.03, (120, 104, 94), False, 0.8, z1=z1 - 0.03); F.E.rel([F.q(s0, d1 - 0.02, z1 - 0.475), F.q(s1, d1 - 0.02, z1 - 0.475), F.q(s1, d1 - 0.02, z1), F.q(s0, d1 - 0.02, z1)], (-F.n[0], -F.n[1], 0), TOILE)
    F.E.couverts.append([F.q(*v, 0)[:2] for v in ((s0, 0), (s0, d1), (s1, d1), (s1, 0))]); n = max(1, round((s1 - s0) / 10)); p = (s1 - s0) / n
    for k in range(n): a = s0 + p * k; m = a + p / 2; [F.mur(x, y, z1 - 0.475, z1, d1, 'ens-toile', u) for x, y, u in ((a, m - 1.9, (0.03, 0.09)), (m - 1.9, m + 1.9, (0, 1)), (m + 1.9, a + p, (0.91, 0.97)))]
    for s, g in ((s0, -1), (s1, 1)): F.E.rel([F.q(s, d0, z0), F.q(s, d1, z1), F.q(s, d1, z1 - 0.475)], (F.t[0] * g, F.t[1] * g, 0), TOILE)
    n = round((s1 - s0) / 2.4)
    for k in range(n):
        s = s0 + (s1 - s0) * (k + 0.5) / n; [F.plat(s + x - 0.05, s + x + 0.05, d - 0.05, d + 0.05, z0 + (z1 - z0) * (d - d0) / (d1 - d0) - 0.07, BLANC, False, 4.0, lampe=True) for x, d in ((0.0, 2.7 + 0.7 * (k % 2)),)]


def auvent(E, fronts, rouge):
    """Auvent continu des magasins récents, sur des fronts qui se suivent [(Front, s0, s1, avancée)] : dessous clair qui monte vers la rue, lampes,
    quatre nervures crème, et le lambrequin rouge au nom du magasin (`rouge`)."""
    def bord(plus):
        """Points du bord extérieur, avancé de `plus` : d'équerre aux deux bouts, en onglet entre deux fronts."""
        L = [(F.q(a, d + plus, 0), F.q(b, d + plus, 0), F.t) for F, a, b, d in fronts]; r = [L[0][0]]
        for (_, q, t), (p, _, u) in zip(L, L[1:]): k = ((p[0] - q[0]) * u[1] - (p[1] - q[1]) * u[0]) / (t[0] * u[1] - t[1] * u[0]); r.append((q[0] + t[0] * k, q[1] + t[1] * k, 0))
        return [*r, L[-1][1]]
    def ruban(plus, z0, z1, c, envers=False):
        B = bord(plus)
        for (F, *_), p, q in zip(fronts, B, B[1:]): g = -1 if envers else 1; E.rel([(*p[:2], z0), (*q[:2], z0), (*q[:2], z1), (*p[:2], z1)], (F.n[0] * g, F.n[1] * g, 0), c)
    B = bord(0.0); z0, z1 = 4.3, 4.72
    for (F, a, b, d), p, q in zip(fronts, B, B[1:]):
        u, v = F.q(a, 0, 0), F.q(b, 0, 0); E.rel([(*u[:2], z0), (*v[:2], z0), (*q[:2], z1), (*p[:2], z1)], (0, 0, -1), SOUS_FACE, 1.55, lampe=True); E.rel([(*u[:2], 6.12), (*v[:2], 6.12), (*q[:2], 6.12), (*p[:2], 6.12)], (0, 0, 1), (176, 170, 158))
        E.couverts.append([tuple(w[:2]) for w in (u, p, q, v)]); n = max(1, round((b - a) / 4.8))
        for k in range(n):
            s = a + (b - a) * (k + 0.5) / n; F.pan(s - 0.02, s + 0.02, z0 - 0.002, z0, 0.1, SILLON)
            for x in (0.34, 0.74): y = d * x; F.plat(s - 0.1, s + 0.1, y - 0.1, y + 0.1, z0 + (z1 - z0) * x - 0.03, BLANC, False, 5.0, lampe=True)
        for k in range(1, 3): y = d * k / 3; F.plat(a, b, y - 0.025, y + 0.025, z0 + (z1 - z0) * k / 3 - 0.012, SILLON, False, 1.0, lampe=True)
    for k in range(4): z = 5.05 + 0.26 * k; ruban(0.05 * k + 0.05, z, z + 0.17, CREME); ruban(0.05 * k - 0.02, z + 0.17, z + 0.26, SILLON)
    for (F, a, _, d), s in ((fronts[0], -1), (fronts[-1], 1)):
        x = a if s < 0 else fronts[-1][2]; F.joue(x, 0, d, 4.5, 6.12, CREME, s)
    if not rouge: ruban(0.0, 4.6, 5.05, LAQUE); ruban(-0.03, 4.6, 5.05, LAQUE, True); return
    B = bord(0.06); ruban(0.03, 4.17, 5.05, (178, 44, 48), True)
    for (F, *_), p, q in zip(fronts, B, B[1:]):
        L = math.dist(p, q); n = max(1, round(L / 13)) if L > 9.5 else 0; w = L / n if n else L; P = lambda s: (p[0] + (q[0] - p[0]) * s / L, p[1] + (q[1] - p[1]) * s / L)
        for a, b, u in [t for k in range(n) for t in ((w * k, w * (k + 0.5) - 4.5, (0.03, 0.1)), (w * (k + 0.5) - 4.5, w * (k + 0.5) + 4.5, (0, 1)), (w * (k + 0.5) + 4.5, w * (k + 1), (0.9, 0.97)))] or [(0, L, (0.03, 0.1))]:
            E.tex([(*P(a), 4.17), (*P(b), 4.17), (*P(b), 5.05), (*P(a), 5.05)], (*F.n, 0), 'ens-rouge', u)


def banniere(F, s, z, nom, d0=0.3, d1=1.4, h=4.4):
    """Bannière verticale en drapeau, qui se lit des deux côtés, et sa hampe."""
    for g in (1, -1): a, b = (d0, d1) if g < 0 else (d1, d0); F.E.tex([F.q(s + g * 0.01, a, z), F.q(s + g * 0.01, b, z), F.q(s + g * 0.01, b, z + h), F.q(s + g * 0.01, a, z + h)], (F.t[0] * g, F.t[1] * g, 0), nom, rasant=True)
    F.bloc(s - 0.03, s + 0.03, 0.0, d1 + 0.08, z + h, z + h + 0.06, LAITON, 'gdb')


def bouquet(F, s, z, i):
    """Fleurs de papier géantes au-dessus d'une travée : deux fleurs, une tige à feuilles."""
    a, b = ('fleur1', 'fleur2') if i % 2 else ('fleur2', 'fleur1'); g = 1 if i % 2 else -1
    F.carte('tige', s + g * 0.9, 0.36, z - 2.6, 2.3, g); F.carte(a, s + g * 0.95, 0.42, z, 2.1); F.carte(b, s - g * 0.35, 0.4, z - 1.55, 1.55)
