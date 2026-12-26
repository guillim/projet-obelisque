"""Église de la Madeleine (T260) : notre dessin d'après le relevé OpenStreetMap (`docs/details-royale-tuileries.md`, § 2.4).
Elle enveloppe le temple du lointain de la place (`temple`, client/src/lointain.ts), qui reste dessiné pendant que la zone
est ouverte : mêmes axes de colonnes, et chaque face d'ici passe devant la sienne. Changer une cote ici sans la changer
là-bas fait ressortir le temple lointain à travers l'église.
"""
import math
from zones_outils import Maille, VERS_SOLEIL
import zones_royale_sculpture as U

# plan : axe x = 0 ; entablement de W × D centré en CY ; colonnes à EC de son bord (±19,5 ; y 513,1 et 610,3)
CY, W, D, EC = 561.7, 42.4, 100.6, 1.7
SOCLE, COL, H_CORNICHE, H_FAITE = 4.4, 19.8, 27.8, 36.2
PODIUM_X, PODIUM_Y0, PODIUM_Y1 = 21.84, 510.16, 613.24          # le socle du lointain s'arrête à ±21,7 et 510,9 – 612,5
MARCHES_Y0, PALIER = 497.5, (502.4, 505.6)                      # deux volées de 14 marches et un palier, entre deux massifs
MARCHES_X = 18.3
CELLA_X, CELLA_Y0, CELLA_Y1 = 15.8, 523.0, 606.0
NF, NC = 8, 16                                                  # colonnes de face ; de flanc entre les colonnes d'angle
BRONZE = (44, 52, 46)


def colonnes():
    """Axes des 54 colonnes : 8 de face, 8 de dos, 16 par flanc, 6 au second rang du porche."""
    xs = [-W / 2 + EC + k * (W - 2 * EC) / (NF - 1) for k in range(NF)]
    ys = [CY - D / 2 + EC + k * (D - 2 * EC) / (NC + 1) for k in range(NC + 2)]
    c = [(x, ys[0]) for x in xs] + [(x, ys[-1]) for x in xs]
    for y in ys[1:-1]: c += [(xs[0], y), (xs[-1], y)]
    return c + [(x, ys[1]) for x in xs[1:-1]]


def occulteurs(O):
    he = SOCLE + COL
    O.boite(-PODIUM_X, PODIUM_Y0, PODIUM_X, PODIUM_Y1, 0, SOCLE)
    for y0, y1 in ((MARCHES_Y0, PODIUM_Y0), (PODIUM_Y1, 2 * CY - MARCHES_Y0)):
        O.boite(-PODIUM_X, y0, PODIUM_X, y1, 0, 1.6)
        for s in (-1, 1): O.boite(s * MARCHES_X, y0, s * PODIUM_X, y1, 0, SOCLE)
    O.boite(-CELLA_X, CELLA_Y0, CELLA_X, CELLA_Y1, SOCLE, he)
    O.boite(-W / 2 - 0.6, CY - D / 2 - 0.6, W / 2 + 0.6, CY + D / 2 + 0.6, he, H_CORNICHE)
    O.boite(-W / 4, CY - D / 2, W / 4, CY + D / 2, H_CORNICHE, (H_CORNICHE + H_FAITE) / 2)
    for x, y in colonnes(): O.boite(x - 0.9, y - 0.9, x + 0.9, y + 0.9, SOCLE, he)


class Sculpte:
    """Église texturée (T271) : deux maillages sur l'atlas de `zones_royale_sculpture.py` (matériau des murs vitrés de la place), au
    soleil et à l'ombre. Le second matériau a le gain de renvoi des murs dos au soleil ; une face à l'ombre portée y entre avec une
    normale détournée du soleil : elle ne reçoit plus que l'ambiance, sans troisième matériau."""
    uv = staticmethod(U.uv)                                        # l'atlas ; `monuments.py` (T470) y met le sien
    def __init__(self, O, att, fixes): self.O, self.soleil, self.dos = O, Maille(att, fixes), Maille(att, fixes)

    def face(self, pts, n, nom, ab, lisse=None, ombre=None, marge=0.05):
        """`marge` : recul du point d'où part le rayon (une colonne est une boîte dans les occulteurs : il en sort). `ab` : fractions du morceau `nom` par sommet ; `lisse` : normales par sommet ; `ombre` : force (True, False) ou suit le calcul."""
        c = [sum(q[i] for q in pts) / len(pts) + n[i] * marge for i in range(3)]; nl = sum(a * b for a, b in zip(n, VERS_SOLEIL))
        if ombre is None: ombre = nl > 0.02 and bool(self.O.a_l_ombre(*c))
        m = self.dos if ombre or nl <= 0.02 else self.soleil; k = m.n(); m.face(pts, n, uv=[self.uv(nom, a, b) for a, b in ab])
        for i, v in enumerate(lisse or [n] * len(pts)):
            d = sum(a * b for a, b in zip(v, VERS_SOLEIL))
            # au soleil jamais moins de 0,15 (raccord avec les pans à l'ombre, au même niveau) ; à l'ombre jamais plus de zéro
            e = max(0.0, 0.15 - d) if m is self.soleil else min(0.0, -0.02 - d)
            v = [a + e * b for a, b in zip(v, VERS_SOLEIL)]; q = math.sqrt(sum(a * a for a in v)); m.a['normal'][(k + i) * 3:(k + i) * 3 + 3] = [v[0] / q, v[2] / q, -v[1] / q]

    def mur(self, xa, ya, xb, yb, z0, z1, n, nom, a0=0.0, a1=1.0, b0=0.0, b1=1.0, ombre=None):
        """Quadrilatère vertical de (xa, ya) à (xb, yb), lu de a0 à a1 en largeur et de b0 à b1 en hauteur."""
        self.face([(xa, ya, z0), (xb, yb, z0), (xb, yb, z1), (xa, ya, z1)], n, nom, [(a0, b0), (a1, b0), (a1, b1), (a0, b1)], ombre=ombre)

    def plat(self, x0, y0, x1, y1, z, nom='pierre', n=(0, 0, 1), ombre=None): self.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], n, nom, [(0, 0), (1, 0), (1, 1), (0, 1)], ombre=ombre)

    def bloc(self, x0, y0, x1, y1, z0, z1, faces, nom='pierre'):
        if 'h' in faces: self.plat(x0, y0, x1, y1, z1, nom)
        if 'b' in faces: self.plat(x0, y0, x1, y1, z0, nom, (0, 0, -1))
        for f, q, n in (('s', (x0, y0, x1, y0), (0, -1, 0)), ('n', (x0, y1, x1, y1), (0, 1, 0)), ('o', (x0, y0, x0, y1), (-1, 0, 0)), ('e', (x1, y0, x1, y1), (1, 0, 0))):
            if f in faces: self.mur(*q, z0, z1, n, nom)

    def tour(self, x, y, r0, r1, z0, z1, n, nom, a0=0.0, tours=1.0, b0=0.0, b1=1.0, evase=0.0):
        """Tronc de cône à n pans et normales lisses ; `tours` : combien de fois le morceau fait le tour."""
        P = lambda r, t, z: (x + r * math.cos(t), y + r * math.sin(t), z); N = lambda t: (math.cos(t), math.sin(t), evase)
        for i in range(n):
            t0, t1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; u0 = round((a0 + tours * i / n) % 1.0, 6) % 1.0; u1 = u0 + tours / n
            self.face([P(r0, t0, z0), P(r0, t1, z0), P(r1, t1, z1), P(r1, t0, z1)], N((t0 + t1) / 2), nom, [(u0, b0), (u1, b0), (u1, b1), (u0, b1)], lisse=[N(t0), N(t1), N(t1), N(t0)], marge=0.5)


def eglise(T, F, solide, parterre):
    """Pose l'église dans `T` (Sculpte), ses candélabres et ses jardinières dans `F` (vcFlat), et ses solides."""
    so, he = SOCLE + 0.03, SOCLE + COL
    # --- podium de grands blocs mouluré, massifs et emmarchements des deux bouts
    T.plat(-PODIUM_X, PODIUM_Y0, PODIUM_X, PODIUM_Y1, so); LS, nb = 13.7, 8
    for s in (-1, 1):
        for k in range(nb):
            ya, yb = (PODIUM_Y0 + (PODIUM_Y1 - PODIUM_Y0) * (k + q) / nb for q in (0, 1)); fl = 'o' if s < 0 else 'e'
            T.mur(s * PODIUM_X, ya, s * PODIUM_X, yb, 0, so, (s, 0, 0), 'socle')
            x0, x1 = sorted((s * PODIUM_X, s * (PODIUM_X + 0.14))); T.bloc(x0, ya, x1, yb, 0, 0.7, 'h' + fl); T.bloc(x0, ya, x1, yb, so - 0.42, so + 0.01, 'hb' + fl)
    n = 14; h = SOCLE / 2 / n
    for sy in (-1, 1):                                             # sy = −1 : devant (sud) ; +1 : derrière, en miroir
        Y = lambda y: y if sy < 0 else 2 * CY - y
        face, f = (0, sy, 0), 's' if sy < 0 else 'n'
        for s in (-1, 1):
            xa, xb = sorted((s * MARCHES_X, s * (PODIUM_X + 0.02))); ya, yb = sorted((Y(MARCHES_Y0), Y(PODIUM_Y0))); yf = ya if sy < 0 else yb
            T.mur(xa, yf, xb, yf, 0, so, face, 'socle', 0.1, 0.1 + (xb - xa) / LS)
            for x, nx in ((xa, -1), (xb, 1)): T.mur(x, ya, x, yb, 0, so, (nx, 0, 0), 'socle', 0.02, 0.94)
            T.plat(xa, ya, xb, yb, so); T.bloc(xa - 0.1, ya - 0.1, xb + 0.1, yb + 0.1, so - 0.42, so + 0.02, 'hb' + f + 'oe')
        for ydeb, yfin, z0 in ((MARCHES_Y0, PALIER[0], 0.0), (PALIER[1], PODIUM_Y0 + 0.02, SOCLE / 2)):
            g = (yfin - ydeb) / n
            for i in range(n):
                ya, za = ydeb + i * g, z0 + i * h
                for q in range(2):
                    xa, xb = -MARCHES_X + q * MARCHES_X, q * MARCHES_X
                    T.mur(xa, Y(ya), xb, Y(ya), za, za + h, face, 'marche', 0, 1, 0.05, 0.12, ombre=True); T.plat(xa, Y(ya), xb, Y(ya + g), za + h, 'marche')
        T.plat(-MARCHES_X, Y(PALIER[0]), MARCHES_X, Y(PALIER[1]), SOCLE / 2, 'marche')
    # --- cella : fond du porche noirci (le soleil de l'après-midi y entre de biais), porte de bronze ; flancs d'une niche à statue par
    # entrecolonnement, celui de l'ouest rayé par l'ombre des colonnes
    cols = colonnes(); ys = sorted({y for x, y in cols if x < -W / 2 + EC + 0.1}); hc = he - so
    for za, zc in ((so, so + 6.5), (so + 6.5, so + 13.0), (so + 13.0, he - 3.4), (he - 3.4, he)):
        for k in range(6): T.mur(-CELLA_X + k * CELLA_X / 3, CELLA_Y0, -CELLA_X + (k + 1) * CELLA_X / 3, CELLA_Y0, za, zc, (0, -1, 0), 'porche', 0, 1, (za - so) / hc, (zc - so) / hc)
    pas = ys[1] - ys[0]
    for s in (-1, 1):
        for y0 in ys[1:-1]:                                        # travée de l'axe d'une colonne à l'autre, bornée au mur
            for ga, gb in ((0.0, 0.11), (0.11, 0.44), (0.44, 1.0)) if s < 0 else ((0.0, 1.0),):
                ya, yb = max(CELLA_Y0, y0 + ga * pas), min(CELLA_Y1, y0 + gb * pas)
                if yb - ya < 0.05: continue
                for za, zc in ((so, he - 3.4), (he - 3.4, he)): T.mur(s * CELLA_X, ya, s * CELLA_X, yb, za, zc, (s, 0, 0), 'niche', (ya - y0) / pas, (yb - y0) / pas, (za - so) / hc, (zc - so) / hc)
    for k in range(6): T.mur(-CELLA_X + k * CELLA_X / 3, CELLA_Y1, -CELLA_X + (k + 1) * CELLA_X / 3, CELLA_Y1, so, he, (0, 1, 0), 'mur')
    T.bloc(-3.3, CELLA_Y0 - 0.25, 3.3, CELLA_Y0, so, so + 12.0, 'oe'); T.mur(-3.3, CELLA_Y0 - 0.25, 3.3, CELLA_Y0 - 0.25, so, so + 12.0, (0, -1, 0), 'porte')
    T.bloc(-3.8, CELLA_Y0 - 0.6, 3.8, CELLA_Y0, so + 12.0, so + 12.6, 'hbsoe')
    # --- colonnes corinthiennes : plinthe, base, fût cannelé (un tour d'atlas), corbeille à feuilles, tailloir
    for k, (x, y) in enumerate(cols):
        T.bloc(x - 1.12, y - 1.12, x + 1.12, y + 1.12, so, so + 0.4, 'hsnoe'); T.tour(x, y, 1.12, 0.97, so + 0.4, so + 0.75, 12, 'pierre', evase=0.5)
        T.tour(x, y, 0.95, 0.825, so + 0.75, he - 2.2, 12, 'fut', (k * 5 % 12) / 12)
        T.tour(x, y, 0.84, 0.98, he - 2.2, he - 1.1, 8, 'chapiteau', 0, 2.0, 0, 0.5, -0.15); T.tour(x, y, 0.98, 1.42, he - 1.1, he - 0.34, 8, 'chapiteau', 0, 2.0, 0.5, 0.88, -0.5)
        T.bloc(x - 1.18, y - 1.18, x + 1.18, y + 1.18, he - 0.34, he, 'bsnoe')
    # --- entablement : architrave et frise sculptées, corniche profonde, plafond à caissons du porche et des galeries
    x0, x1, y0, y1 = -W / 2 - 0.06, W / 2 + 0.06, CY - D / 2 - 0.06, CY + D / 2 + 0.06; zf = he + 2.5
    T.mur(x0, y0, x1, y0, he, zf, (0, -1, 0), 'frise'); T.mur(x1, y1, x0, y1, he, zf, (0, 1, 0), 'frise')
    for s, x in ((-1, x0), (1, x1)):
        xa, xb = sorted((x, s * CELLA_X))
        for k in range(4): T.mur(x, y0 + (y1 - y0) * k / 4, x, y0 + (y1 - y0) * (k + 1) / 4, he, zf, (s, 0, 0), 'guirlande')
        for k in range(8): T.plat(xa, CELLA_Y0 + (CELLA_Y1 - CELLA_Y0) * k / 8, xb, CELLA_Y0 + (CELLA_Y1 - CELLA_Y0) * (k + 1) / 8, he, 'caisson', (0, 0, -1))
    for k in range(4):
        xa, xb = x0 + (x1 - x0) * k / 4, x0 + (x1 - x0) * (k + 1) / 4; T.plat(xa, y0, xb, CELLA_Y0, he, 'caisson', (0, 0, -1)); T.plat(xa, CELLA_Y1, xb, y1, he, 'caisson', (0, 0, -1))
    T.bloc(x0 - 0.45, y0 - 0.45, x1 + 0.45, y1 + 0.45, zf, zf + 0.35, 'bsnoe'); T.bloc(x0 - 0.84, y0 - 0.84, x1 + 0.84, y1 + 0.84, zf + 0.35, H_CORNICHE, 'bsnoe')
    # --- frontons : grand relief de figures devant, nu derrière ; rampants saillants ; toit de métal
    xc, ht, hf, Q = W / 2 + 0.9, H_CORNICHE, H_FAITE, [(0, 0), (1, 0), (1, 1), (0, 1)]
    for sy, yf in ((-1, CY - D / 2 - 0.1), (1, CY + D / 2 + 0.1)):
        clair = False if sy < 0 else None; yb = yf + sy * 0.8
        T.face([(-20.6, yf, ht), (20.6, yf, ht), (0, yf, ht + 7.55)], (0, sy, 0), 'fronton' if sy < 0 else 'pierre', [(0, 0), (1, 0), (0.5, 0.98)], ombre=clair)
        for s in (-1, 1):                                          # rampant : dessus, face, sous-face
            T.face([(s * xc, yf, ht), (0, yf, hf), (0, yb, hf), (s * xc, yb, ht)], (s * 0.29, 0, 0.957), 'pierre', Q)
            T.face([(s * xc, yb, ht - 0.05), (0, yb, hf - 0.05), (0, yb, hf - 1.0), (s * (xc - 2.6), yb, ht - 0.05)], (0, sy, 0), 'pierre', Q, ombre=clair)
            T.face([(s * (xc - 2.6), yf, ht - 0.05), (0, yf, hf - 1.0), (0, yb, hf - 1.0), (s * (xc - 2.6), yb, ht - 0.05)], (-s * 0.29, 0, -0.957), 'mur', Q)
    for s in (-1, 1): T.face([(s * xc, y0 - 0.84, ht + 0.02), (0, y0 - 0.84, hf + 0.02), (0, y1 + 0.84, hf + 0.02), (s * xc, y1 + 0.84, ht + 0.02)], (s * 0.29, 0, 0.957), 'mur', [(0, 0), (1, 0), (1, 0.2), (0, 0.2)])
    # --- candélabres de bronze sur les quatre massifs qui encadrent les marches
    for sy in (-1, 1):
        for s in (-1, 1):
            x, y = s * (MARCHES_X + PODIUM_X) / 2, (MARCHES_Y0 + 1.3 if sy < 0 else 2 * CY - MARCHES_Y0 - 1.3)
            F.prisme(x, y, 0.55, 0.32, so, so + 1.3, 6, BRONZE); F.prisme(x, y, 0.16, 0.1, so + 1.3, so + 4.4, 6, BRONZE); F.prisme(x, y, 0.5, 0.5, so + 4.4, so + 4.5, 6, BRONZE)
            for dx, dy, z in ((-0.42, 0, 4.5), (0.42, 0, 4.5), (0, 0, 5.0)): F.prisme(x + dx, y + dy, 0.17, 0.2, so + z, so + z + 0.42, 6, (236, 230, 208))
    # --- parterres fleuris du palier, de part et d'autre de l'axe (l'été, sur les photos)
    for s in (-1, 1):
        for i in range(8):
            xa, xb = sorted((s * (3.2 + i * 1.75), s * (4.85 + i * 1.75))); ya, z = PALIER[0] + 1.7, SOCLE / 2
            F.bloc(xa, ya, xb, ya + 1.1, z, z + 0.42, (206, 200, 186), 'soe'); F.bloc(xa + 0.05, ya + 0.05, xb - 0.05, ya + 1.05, z + 0.4, z + 0.56, (70, 104, 52), 'hsoe')
            for j in range(3): parterre(xa + 0.3 + j * 0.52, ya + 0.55, z + 0.5, i * 3 + j, (1, 3, 0, 1, 2)[(i + j) % 5])
    # --- solides : les marches de devant d'abord (les essais les cherchent par leur nom), le corps, les marches de derrière
    dm = (PODIUM_Y0 - MARCHES_Y0) / 2
    solide(0.0, MARCHES_Y0 + dm, PODIUM_X, dm, 'zone-marches', 4); solide(0.0, CY, PODIUM_X, (PODIUM_Y1 - PODIUM_Y0) / 2, 'zone-eglise', 30)
    solide(0.0, 2 * CY - MARCHES_Y0 - dm, PODIUM_X, dm, 'zone-marches', 4)


GRILLE_X, GRILLE_Y0, GRILLE_Y1, PORTAIL = 26.8, 492.0, 631.0, 5.0
FER, MURET = (30, 31, 35), (198, 188, 168)


def grille(F, solide):
    """Grille de l'enclos : muret de pierre, barreaux de fer entre deux lisses, piliers aux angles et aux deux portails (ouverts,
    10 m dans l'axe, devant et derrière)."""
    def pilier(x, y):
        F.bloc(x - 0.4, y - 0.4, x + 0.4, y + 0.4, 0, 2.6, MURET, 'snoe'); F.bloc(x - 0.5, y - 0.5, x + 0.5, y + 0.5, 2.6, 2.8, MURET, 'hbsnoe'); F.prisme(x, y, 0.3, 0.0, 2.8, 3.2, 4, MURET, rot=math.pi / 4)
    def travee(xa, ya, xb, yb):
        lg = math.hypot(xb - xa, yb - ya); tx, ty = (xb - xa) / lg, (yb - ya) / lg; x0, x1, y0, y1 = min(xa, xb), max(xa, xb), min(ya, yb), max(ya, yb)
        F.bloc(x0 - 0.2, y0 - 0.2, x1 + 0.2, y1 + 0.2, 0, 0.5, MURET, 'hsnoe')
        for z in (0.62, 2.05): F.bloc(x0 - 0.025, y0 - 0.025, x1 + 0.025, y1 + 0.025, z, z + 0.05, FER, 'hbsnoe')
        n = int(lg / 0.8)
        for i in range(1, n):
            x, y = xa + tx * lg * i / n, ya + ty * lg * i / n; F.prisme(x, y, 0.03, 0.03, 0.5, 2.2, 3, FER); F.prisme(x, y, 0.05, 0.0, 2.2, 2.38, 3, FER)
        solide((xa + xb) / 2, (ya + yb) / 2, (x1 - x0) / 2 + 0.2, (y1 - y0) / 2 + 0.2, 'zone-grille', 2.2)
    for s in (-1, 1):
        travee(s * GRILLE_X, GRILLE_Y0, s * GRILLE_X, GRILLE_Y1)
        for y in (GRILLE_Y0, GRILLE_Y1): travee(s * PORTAIL, y, s * GRILLE_X, y); pilier(s * PORTAIL, y); pilier(s * GRILLE_X, y)
