"""Église de la Madeleine (T260) : notre dessin d'après le relevé OpenStreetMap (`docs/details-royale-tuileries.md`, § 2.4).
Elle enveloppe le temple du lointain de la place (`temple`, client/src/lointain.ts), qui reste dessiné pendant que la zone
est ouverte : mêmes axes de colonnes, et chaque face d'ici passe devant la sienne. Changer une cote ici sans la changer
là-bas fait ressortir le temple lointain à travers l'église.
"""
import math

# plan : axe x = 0 ; entablement de W × D centré en CY ; colonnes à EC de son bord (±19,5 ; y 513,1 et 610,3)
CY, W, D, EC = 561.7, 42.4, 100.6, 1.7
SOCLE, COL, H_CORNICHE, H_FAITE = 4.4, 19.8, 27.8, 36.2
PODIUM_X, PODIUM_Y0, PODIUM_Y1 = 21.84, 510.16, 613.24          # le socle du lointain s'arrête à ±21,7 et 510,9 – 612,5
MARCHES_Y0, PALIER = 497.5, (502.4, 505.6)                      # deux volées de 14 marches et un palier, entre deux massifs
MARCHES_X = 18.3
CELLA_X, CELLA_Y0, CELLA_Y1 = 15.8, 523.0, 606.0
NF, NC = 8, 16                                                  # colonnes de face ; de flanc entre les colonnes d'angle
PIERRE, CLAIRE, MUR, BRONZE, ZINC = (226, 221, 208), (236, 232, 221), (168, 162, 152), (44, 52, 46), (126, 132, 136)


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


def eglise(P, solide):
    """Pose l'église dans le relief `P` (vcFlatP) et ses solides."""
    so, he = SOCLE + 0.03, SOCLE + COL
    # --- podium mouluré, massifs et emmarchements des deux bouts
    P.bloc(-PODIUM_X, PODIUM_Y0, PODIUM_X, PODIUM_Y1, 0, so, PIERRE, 'hoe')
    for y0, y1, f in ((PODIUM_Y0 - 0.12, PODIUM_Y1 + 0.12, 'oe'),):
        P.bloc(-PODIUM_X - 0.14, y0, PODIUM_X + 0.14, y1, 0, 0.75, PIERRE, 'h' + f, 0.92); P.bloc(-PODIUM_X - 0.12, y0, PODIUM_X + 0.12, y1, so - 0.42, so, CLAIRE, 'b' + f)
    n = 14; h = SOCLE / 2 / n
    for sy in (-1, 1):                                             # sy = −1 : devant (sud) ; +1 : derrière, en miroir
        Y = lambda y: y if sy < 0 else 2 * CY - y
        face = (0, sy, 0)
        for s in (-1, 1):
            xa, xb = min(s * MARCHES_X, s * (PODIUM_X + 0.02)), max(s * MARCHES_X, s * (PODIUM_X + 0.02))
            ya, yb = sorted((Y(MARCHES_Y0), Y(PODIUM_Y0)))
            P.bloc(xa, ya, xb, yb, 0, so, PIERRE, 'h' + ('s' if sy < 0 else 'n') + 'oe'); P.bloc(xa - 0.1, ya - 0.1, xb + 0.1, yb + 0.1, so - 0.42, so + 0.02, CLAIRE, 'hb' + ('s' if sy < 0 else 'n') + 'oe')
        for vol, (ydeb, yfin, z0) in enumerate(((MARCHES_Y0, PALIER[0], 0.0), (PALIER[1], PODIUM_Y0 + 0.02, SOCLE / 2))):
            g = (yfin - ydeb) / n
            for i in range(n):
                ya, za = ydeb + i * g, z0 + i * h
                P.plan([(-MARCHES_X, Y(ya), za), (MARCHES_X, Y(ya), za), (MARCHES_X, Y(ya), za + h), (-MARCHES_X, Y(ya), za + h)], PIERRE, face, 0.84)
                P.plan([(-MARCHES_X, Y(ya), za + h), (MARCHES_X, Y(ya), za + h), (MARCHES_X, Y(ya + g), za + h), (-MARCHES_X, Y(ya + g), za + h)], CLAIRE, (0, 0, 1))
        P.plan([(-MARCHES_X, Y(PALIER[0]), SOCLE / 2), (MARCHES_X, Y(PALIER[0]), SOCLE / 2), (MARCHES_X, Y(PALIER[1]), SOCLE / 2), (-MARCHES_X, Y(PALIER[1]), SOCLE / 2)], CLAIRE, (0, 0, 1))
    # --- cella : mur de face par panneaux (le soleil de l'après-midi entre de biais sous le porche), flanc ouest rayé par
    # l'ombre des colonnes, haut des murs dans l'ombre de l'entablement ; porte de bronze dans son chambranle
    cols = colonnes(); ys = sorted({y for x, y in cols if x < -W / 2 + EC + 0.1})
    zb = [so, so + 6.5, so + 13.0, he - 3.4, he]
    for za, zc in zip(zb, zb[1:]):
        for k in range(6):
            xa, xb = -CELLA_X + k * CELLA_X / 3, -CELLA_X + (k + 1) * CELLA_X / 3
            P.plan([(xa, CELLA_Y0, za), (xb, CELLA_Y0, za), (xb, CELLA_Y0, zc), (xa, CELLA_Y0, zc)], MUR, (0, -1, 0))
        coupes = [CELLA_Y0]
        for y in ys:
            for c in (y + 1.57 - 0.95, y + 1.57 + 0.95):
                if CELLA_Y0 + 0.3 < c < CELLA_Y1 - 0.3: coupes.append(c)
        coupes.append(CELLA_Y1)
        for ya, yb in zip(coupes, coupes[1:]): P.plan([(-CELLA_X, ya, za), (-CELLA_X, yb, za), (-CELLA_X, yb, zc), (-CELLA_X, ya, zc)], MUR, (-1, 0, 0))
    P.bloc(-CELLA_X, CELLA_Y0, CELLA_X, CELLA_Y1, so, he, MUR, 'ne')
    P.bloc(-3.3, CELLA_Y0 - 0.16, 3.3, CELLA_Y0, so, so + 11.4, CLAIRE, 'hsoe'); P.bloc(-3.7, CELLA_Y0 - 0.3, 3.7, CELLA_Y0, so + 11.4, so + 12.0, CLAIRE, 'hbsoe')
    P.bloc(-2.5, CELLA_Y0 - 0.22, 2.5, CELLA_Y0 - 0.16, so, so + 10.4, BRONZE, 's')
    for i in range(4):
        for s in (-1, 1): P.bloc(min(s * 0.2, s * 2.25), CELLA_Y0 - 0.27, max(s * 0.2, s * 2.25), CELLA_Y0 - 0.22, so + 0.45 + i * 2.5, so + 2.6 + i * 2.5, (62, 72, 60), 'hbsoe')
    # --- colonnes corinthiennes : plinthe carrée, tore, fût à 24 pans dont un sur deux dans l'ombre de sa cannelure, corbeille
    # à deux rangs de feuilles, tailloir
    for x, y in cols:
        P.bloc(x - 1.12, y - 1.12, x + 1.12, y + 1.12, so, so + 0.4, PIERRE, 'hsnoe'); P.prisme(x, y, 1.14, 1.0, so + 0.4, so + 0.75, 12, CLAIRE)
        z0, z1, r0, r1, nf = so + 0.75, he - 2.2, 0.95, 0.825, 24
        Q = lambda r, i, z: (x + r * math.cos(2 * math.pi * i / nf), y + r * math.sin(2 * math.pi * i / nf), z)
        for i in range(nf):
            am = 2 * math.pi * (i + 0.5) / nf
            P.plan([Q(r0, i, z0), Q(r0, i + 1, z0), Q(r1, i + 1, z1), Q(r1, i, z1)], CLAIRE, (math.cos(am), math.sin(am), 0), 1.0 if i % 2 else 0.8)
        P.prisme(x, y, 0.86, 1.08, he - 2.2, he - 1.3, 8, PIERRE, rot=math.pi / 8); P.prisme(x, y, 0.94, 1.4, he - 1.3, he - 0.36, 8, CLAIRE)
        P.bloc(x - 1.18, y - 1.18, x + 1.18, y + 1.18, he - 0.36, he, CLAIRE, 'bsnoe')
        for vx in (-1, 1):                                             # volutes d'angle sous le tailloir
            for vy in (-1, 1): P.bloc(x + vx * 0.98 - 0.17, y + vy * 0.98 - 0.17, x + vx * 0.98 + 0.17, y + vy * 0.98 + 0.17, he - 0.86, he - 0.36, PIERRE, 'bsnoe')
    # --- entablement : architrave nue, frise, corniche profonde ; frontons à rampants saillants, tympan en retrait et sombre où se
    # détachent des figures claires (en blocs pour l'instant) ; toit de métal
    a, x0, x1, y0, y1 = 0.06, -W / 2, W / 2, CY - D / 2, CY + D / 2
    P.bloc(x0 - a, y0 - a, x1 + a, y1 + a, he - 0.03, he + 1.3, CLAIRE, 'snoe'); P.bloc(x0 - a, y0 - a, x1 + a, y1 + a, he - 0.03, he, PIERRE, 'b', 0.8)
    P.bloc(x0 - a, y0 - a, x1 + a, y1 + a, he + 1.3, he + 2.5, PIERRE, 'snoe', 0.93)
    P.bloc(x0 - 0.9, y0 - 0.9, x1 + 0.9, y1 + 0.9, he + 2.5, H_CORNICHE, CLAIRE, 'bsnoe')
    xc, ht, hf = W / 2 + 0.9, H_CORNICHE, H_FAITE
    for sy, yf in ((-1, y0 - 0.1), (1, y1 + 0.1)):
        P.plan([(-xc + 1.2, yf, ht), (xc - 1.2, yf, ht), (0, yf, hf - 0.9)], (192, 186, 173), (0, sy, 0))            # tympan
        yb = yf + sy * 0.8
        for s in (-1, 1):                                              # rampant : dessus, face, sous-face
            P.plan([(s * xc, yf, ht), (0, yf, hf), (0, yb, hf), (s * xc, yb, ht)], CLAIRE, (s * 0.3, 0, 1))
            P.plan([(s * xc, yb, ht - 0.05), (0, yb, hf - 0.05), (0, yb, hf - 1.0), (s * (xc - 2.6), yb, ht - 0.05)], CLAIRE, (0, sy, 0))
            P.plan([(s * (xc - 2.6), yf, ht - 0.05), (0, yf, hf - 1.0), (0, yb, hf - 1.0), (s * (xc - 2.6), yb, ht - 0.05)], PIERRE, (-s * 0.3, 0, -1), 0.8)
        if sy < 0:
            for k in range(-5, 6):                                     # figures du tympan : la plus haute au milieu
                hx = (hf - ht - 1.0) * (1 - abs(k) * 3.3 / (xc - 1.2)) - 0.7
                if hx > 0.6:                                       # corps, épaules et tête
                    top = ht + 0.1 + hx * (0.74 + 0.2 * ((k * 37) % 5) / 5); lg = 0.55 if hx > 2.2 else 0.8
                    P.bloc(k * 3.3 - lg, yf - 0.4, k * 3.3 + lg, yf, ht + 0.1, top - 0.5, CLAIRE, 'hsoe'); P.bloc(k * 3.3 - lg - 0.3, yf - 0.34, k * 3.3 + lg + 0.3, yf, top - 1.2, top - 0.75, CLAIRE, 'hbsoe')
                    P.prisme(k * 3.3, yf - 0.2, 0.24, 0.2, top - 0.5, top, 6, CLAIRE)
    for s in (-1, 1): P.plan([(s * xc, y0 - 0.9, ht + 0.02), (0, y0 - 0.9, hf + 0.02), (0, y1 + 0.9, hf + 0.02), (s * xc, y1 + 0.9, ht + 0.02)], ZINC, (s * 0.3, 0, 1))
    # --- candélabres de bronze sur les quatre massifs qui encadrent les marches
    for sy in (-1, 1):
        for s in (-1, 1):
            x, y = s * (MARCHES_X + PODIUM_X) / 2, (MARCHES_Y0 + 1.3 if sy < 0 else 2 * CY - MARCHES_Y0 - 1.3)
            P.prisme(x, y, 0.55, 0.32, so, so + 1.3, 6, BRONZE); P.prisme(x, y, 0.16, 0.1, so + 1.3, so + 4.4, 6, BRONZE); P.prisme(x, y, 0.5, 0.5, so + 4.4, so + 4.5, 6, BRONZE)
            for dx, dy, z in ((-0.42, 0, 4.5), (0.42, 0, 4.5), (0, 0, 5.0)): P.prisme(x + dx, y + dy, 0.17, 0.2, so + z, so + z + 0.42, 6, (236, 230, 208))
    # --- solides : les marches de devant d'abord (les essais les cherchent par leur nom), le corps, les marches de derrière
    dm = (PODIUM_Y0 - MARCHES_Y0) / 2
    solide(0.0, MARCHES_Y0 + dm, PODIUM_X, dm, 'zone-marches', 4); solide(0.0, CY, PODIUM_X, (PODIUM_Y1 - PODIUM_Y0) / 2, 'zone-eglise', 30)
    solide(0.0, 2 * CY - MARCHES_Y0 - dm, PODIUM_X, dm, 'zone-marches', 4)


GRILLE_X, GRILLE_Y0, GRILLE_Y1, PORTAIL = 26.8, 492.0, 631.0, 5.0
FER, MURET = (30, 31, 35), (198, 192, 180)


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
