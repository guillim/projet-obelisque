"""Mobilier de rue (bibliothèque des lieux, T362) : sorti tel quel de la construction de la rue Royale. Chaque pièce dessine dans
`F` (relief coloré), pose son solide et, quand la vie de la zone la lit, sa ligne de mobilier : le dessin et le solide ne
peuvent pas se contredire."""
import math
from types import SimpleNamespace

import numpy as np

FONTE = (40, 46, 42)
VERT, VERT_C, BLANC_F = (40, 84, 66), (62, 112, 88), (226, 222, 210)
GRIS, NOIR = (120, 124, 126), (34, 34, 38)


def poseur(solides):
    """`solide(x, y, demi_largeur, demi_hauteur, marque, sommet)` : la boîte pleine d'une pièce."""
    def solide(x, y, hw, hh, tag, z): solides.append({'x': round(x, 2), 'y': round(y, 2), 'hw': round(hw, 2), 'hh': round(hh, 2), 'tag': tag, 'z': z})
    return solide


def rue(F, solide, mobilier):
    """Candélabre, borne, jardinière, corbeille, kiosque, colonne, banc, feu, potelet, cône."""
    def reverbere(x, y, le_long_de_y=True, jouable=True):
        """Candélabre de fonte à trois lanternes, 5,5 m : deux en console le long de la rue, une en tête."""
        F.prisme(x, y, 0.22, 0.17, 0, 0.3, 8, FONTE); F.prisme(x, y, 0.14, 0.1, 0.3, 1.1, 8, FONTE); F.prisme(x, y, 0.08, 0.055, 1.1, 4.7, 6, FONTE)
        ax, ay = (0.0, 0.62) if le_long_de_y else (0.62, 0.0)
        F.bloc(x - ax - 0.03, y - ay - 0.03, x + ax + 0.03, y + ay + 0.03, 3.93, 4.01, FONTE, 'hbsnoe')
        for lx, ly, z in ((x - ax, y - ay, 4.01), (x + ax, y + ay, 4.01), (x, y, 4.7)):
            F.prisme(lx, ly, 0.12, 0.23, z, z + 0.5, 4, (236, 228, 200), rot=math.pi / 4); F.prisme(lx, ly, 0.28, 0.0, z + 0.5, z + 0.76, 4, FONTE, rot=math.pi / 4)
        if jouable: solide(x, y, 0.18, 0.18, 'zone-reverbere', 5.4); mobilier.append(['reverbere', round(x, 2), round(y, 2), 0])
    def mat(x, y, vers=1.0):
        """Mât moderne d'acier à huit pans, 7 m, tête plate à diodes tournée vers la chaussée (`vers` : signe en x)."""
        k = 1 if vers > 0 else -1
        F.prisme(x, y, 0.16, 0.12, 0, 0.5, 8, (96, 102, 106)); F.prisme(x, y, 0.1, 0.06, 0.5, 6.9, 8, (112, 118, 122))
        F.bloc(min(x, x + k * 0.75), y - 0.14, max(x, x + k * 0.75), y + 0.14, 6.88, 7.0, (84, 88, 92), 'hbsnoe')
        F.bloc(min(x + k * 0.35, x + k * 0.72), y - 0.1, max(x + k * 0.35, x + k * 0.72), y + 0.1, 6.85, 6.88, (236, 228, 204), 'b')
        solide(x, y, 0.16, 0.16, 'zone-reverbere', 7.0); mobilier.append(['reverbere', round(x, 2), round(y, 2), 0])
    def borne(x, y):
        """Borne basse de pierre grise coiffée d'une boule noire, au bord des trottoirs."""
        F.prisme(x, y, 0.2, 0.17, 0, 0.5, 8, (170, 166, 156)); F.prisme(x, y, 0.11, 0.11, 0.5, 0.58, 6, (40, 40, 44)); F.prisme(x, y, 0.11, 0.0, 0.58, 0.68, 6, (40, 40, 44))
        solide(x, y, 0.2, 0.2, 'zone-borne', 0.6); mobilier.append(['borne', round(x, 2), round(y, 2), 0])
    def jardiniere(x, y):
        """Bac de pierre de 3 m planté d'arbustes : ceux qui ferment une rue aux voitures."""
        F.bloc(x - 0.45, y - 1.5, x + 0.45, y + 1.5, 0, 0.72, (186, 180, 168), 'hsnoe'); F.bloc(x - 0.33, y - 1.38, x + 0.33, y + 1.38, 0.72, 0.76, (74, 60, 46), 'h')
        for k, (dy, hz) in enumerate(((-0.95, 1.5), (-0.3, 1.25), (0.4, 1.6), (1.0, 1.3))):
            F.prisme(x, y + dy, 0.36, 0.2, 0.74, hz, 6, (62, 92, 52) if k % 2 else (74, 104, 58), rot=k * 0.5)
        solide(x, y, 0.45, 1.5, 'zone-jardiniere', 1.5); mobilier.append(['jardiniere', round(x, 2), round(y, 2), 0])
    def corbeille(x, y):
        """Corbeille de ville : cercle et sac translucide sur un pied de fonte."""
        F.prisme(x, y, 0.2, 0.24, 0.2, 0.86, 8, (150, 176, 140)); F.prisme(x, y, 0.27, 0.27, 0.84, 0.92, 8, VERT, True); F.prisme(x + 0.26, y, 0.04, 0.04, 0, 1.05, 4, VERT)
        solide(x, y, 0.26, 0.26, 'zone-corbeille', 1.0); mobilier.append(['corbeille', round(x, 2), round(y, 2), 0])
    def kiosque(x, y):
        """Kiosque à journaux vert à huit pans : soubassement à panneaux, vitrines closes sans titre ni affiche, marquise à festons, dôme à côtes et épi."""
        q = math.pi / 8
        F.prisme(x, y, 1.45, 1.45, 0, 0.9, 8, VERT, rot=q); F.prisme(x, y, 1.36, 1.36, 0.9, 2.3, 8, (112, 122, 118), rot=q); F.prisme(x, y, 1.45, 1.45, 2.3, 2.55, 8, VERT_C, rot=q)
        for k in range(8):
            a = q + k * math.pi / 4; F.prisme(x + 1.42 * math.cos(a), y + 1.42 * math.sin(a), 0.09, 0.09, 0, 2.55, 4, VERT_C, rot=a); b = a + math.pi / 8
            cx, cy, tx, ty = x + 1.37 * math.cos(b), y + 1.37 * math.sin(b), -math.sin(b), math.cos(b)
            F.plan([(cx - tx * 0.36, cy - ty * 0.36, 0.2), (cx + tx * 0.36, cy + ty * 0.36, 0.2), (cx + tx * 0.36, cy + ty * 0.36, 0.75), (cx - tx * 0.36, cy - ty * 0.36, 0.75)], VERT_C, (math.cos(b), math.sin(b), 0))
        F.prisme(x, y, 1.95, 1.75, 2.5, 2.68, 8, VERT_C, rot=q); F.prisme(x, y, 1.75, 1.35, 2.68, 3.05, 8, (60, 92, 80), rot=q); F.prisme(x, y, 1.35, 0.5, 3.05, 3.5, 8, (70, 104, 90), rot=q); F.prisme(x, y, 0.5, 0.42, 3.5, 3.72, 8, VERT, rot=q); F.prisme(x, y, 0.42, 0.0, 3.72, 4.3, 8, VERT_C, rot=q)
        F.prisme(x, y, 1.95, 1.95, 2.3, 2.5, 8, VERT, rot=q)
        solide(x, y, 1.4, 1.4, 'zone-kiosque', 3.3); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def colonne(x, y):
        """Colonne d'affichage vert sombre, sans affiche lisible : fût, marquise, dôme."""
        F.prisme(x, y, 0.7, 0.7, 0, 0.35, 10, VERT); F.prisme(x, y, 0.62, 0.62, 0.35, 2.7, 10, (196, 188, 170)); F.prisme(x, y, 0.95, 0.8, 2.7, 2.9, 10, VERT)
        F.prisme(x, y, 0.72, 0.2, 2.9, 3.5, 10, (44, 70, 58)); F.prisme(x, y, 0.12, 0.0, 3.5, 3.9, 5, VERT)
        solide(x, y, 0.7, 0.7, 'zone-kiosque', 3.5); mobilier.append(['kiosque', round(x, 2), round(y, 2), 0])
    def banc(x, y, lg, lattes=VERT_C, pied=BLANC_F):
        """Long banc double à lattes vert bouteille sur piètements de fonte blanche à volutes."""
        a, b = y - lg / 2, y + lg / 2
        for s_ in (-1, 1):
            for d in (0.14, 0.3, 0.46): F.bloc(*sorted((x + s_ * d, x + s_ * (d + 0.12)))[:1], a, max(x + s_ * d, x + s_ * (d + 0.12)), b, 0.42, 0.46, lattes, 'hsnoe')
            for z in (0.58, 0.76): F.bloc(min(x + s_ * 0.06, x + s_ * 0.09), a, max(x + s_ * 0.06, x + s_ * 0.09), b, z, z + 0.12, lattes, 'hsnoe')
        for yy in np.linspace(a + 0.15, b - 0.15, max(2, int(lg / 1.9))):
            yy = float(yy); F.bloc(x - 0.05, yy - 0.03, x + 0.05, yy + 0.03, 0, 0.98, pied, 'hsnoe'); F.prisme(x, yy, 0.08, 0.08, 0.98, 1.1, 5, pied, True)
            for s_ in (-1, 1): F.plan([(x, yy, 0.42), (x + s_ * 0.6, yy, 0.42), (x + s_ * 0.5, yy, 0.0), (x + s_ * 0.36, yy, 0.0), (x + s_ * 0.3, yy, 0.26)], pied, (0, -1, 0)); F.plan([(x, yy + 0.02, 0.42), (x + s_ * 0.6, yy + 0.02, 0.42), (x + s_ * 0.5, yy + 0.02, 0.0), (x + s_ * 0.36, yy + 0.02, 0.0), (x + s_ * 0.3, yy + 0.02, 0.26)], pied, (0, 1, 0))
        solide(x, y, 0.55, lg / 2, 'zone-banc', 0.9); mobilier.append(['banc', round(x, 2), round(y, 2), 0])
    def feu(x, y, sy):
        F.prisme(x, y, 0.09, 0.06, 0, 3.4, 6, (52, 54, 52)); F.bloc(x - 0.16, y - 0.13, x + 0.16, y + 0.13, 2.45, 3.4, (30, 32, 30), 'hbsnoe')
        yf = y + sy * 0.135
        for z, c in ((3.1, (96, 26, 22)), (2.82, (110, 84, 24)), (2.54, (70, 226, 128))): F.plan([(x - 0.09, yf, z - 0.09), (x + 0.09, yf, z - 0.09), (x + 0.09, yf, z + 0.09), (x - 0.09, yf, z + 0.09)], c, (0, sy, 0))
        solide(x, y, 0.1, 0.1, 'zone-feu', 3.4); mobilier.append(['feu', round(x, 2), round(y, 2), sy])
    def potelet(x, y):
        F.prisme(x, y, 0.06, 0.06, 0, 0.95, 6, (58, 44, 34)); F.prisme(x, y, 0.075, 0.0, 0.95, 1.06, 6, (58, 44, 34))
        solide(x, y, 0.07, 0.07, 'zone-potelet', 1.0); mobilier.append(['potelet', round(x, 2), round(y, 2), 0])
    def cone(x, y): F.prisme(x, y, 0.19, 0.06, 0, 0.74, 5, (232, 230, 222), True, rot=0.3)
    return SimpleNamespace(reverbere=reverbere, mat=mat, borne=borne, jardiniere=jardiniere, corbeille=corbeille, kiosque=kiosque, colonne=colonne, banc=banc, feu=feu, potelet=potelet, cone=cone)


def deux_roues(F):
    """Arceau, vélo et scooter garés (`en_y` : rangés le long de y). Leurs solides sont posés par groupe, chez l'appelant."""
    def repere(x, y, en_y): return (lambda u, v: (x + v, y + u)) if en_y else (lambda u, v: (x + u, y + v))
    def boite(T, u0, v0, u1, v1, z0, z1, c, faces='hsnoe'):
        (xa, ya), (xb, yb) = T(u0, v0), T(u1, v1); F.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, faces)
    def lame(T, pts, c, ep=0.02):
        """Plaque mince debout dans le plan de l'axe (points (u, z)), deux faces."""
        nv = tuple(b - a for a, b in zip(T(0, 0), T(0, 1))) + (0,)
        F.plan([T(u, 0) + (z,) for u, z in pts], c, nv); F.plan([T(u, -ep) + (z,) for u, z in pts], c, tuple(-v for v in nv))
    def tube(T, a, b, w, c):
        d = math.hypot(b[0] - a[0], b[1] - a[1]); nu, nz = -(b[1] - a[1]) / d * w, (b[0] - a[0]) / d * w
        lame(T, [(a[0] - nu, a[1] - nz), (b[0] - nu, b[1] - nz), (b[0] + nu, b[1] + nz), (a[0] + nu, a[1] + nz)], c)
    def roue(T, u, ray, n=12, pneu=0.13, rayons=3):
        """T442 : pneu en couronne et rayons fins, le jour passe entre eux (un hexagone plein avant)."""
        q = lambda a, r: (u + r * math.cos(a), ray + r * math.sin(a)); i = ray * (1 - pneu)
        for k in range(n): a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n; lame(T, [q(a, ray), q(b, ray), q(b, i), q(a, i)], NOIR)
        for k in range(rayons): a = math.pi * (k + 0.5) / rayons; tube(T, q(a, i), q(a + math.pi, i), 0.006, GRIS)
    def arceau(x, y, en_y):
        """Arceau à vélos : deux montants et une barre, 0,8 m."""
        T = repere(x, y, en_y)
        for u in (-0.35, 0.35): q = T(u, 0); F.prisme(q[0], q[1], 0.03, 0.03, 0, 0.8, 3, GRIS)
        boite(T, -0.38, -0.03, 0.38, 0.03, 0.78, 0.84, GRIS, 'hbsnoe')
    def velo(x, y, en_y, c):
        """Vélo attaché à un arceau : roues à rayons, cadre en tubes, selle, guidon."""
        T = repere(x, y, en_y); roue(T, -0.52, 0.33); roue(T, 0.52, 0.33)
        for a, b in (((-0.18, 0.84), (0.38, 0.86)), ((0.38, 0.86), (0.0, 0.3)), ((-0.18, 0.84), (0.0, 0.3)), ((-0.52, 0.33), (-0.18, 0.84)), ((0.52, 0.33), (0.36, 1.0))): tube(T, a, b, 0.022, c)
        boite(T, -0.3, -0.07, -0.06, 0.07, 0.86, 0.92, NOIR); boite(T, 0.33, -0.25, 0.39, 0.25, 0.98, 1.03, NOIR)
    def scooter(x, y, en_y, c):
        """Scooter garé : petites roues, caisse, selle, tablier, guidon. Ni marque ni plaque lisible."""
        T = repere(x, y, en_y); roue(T, -0.6, 0.22, 10, 0.45, 2); roue(T, 0.62, 0.22, 10, 0.45, 2)
        boite(T, -0.78, -0.16, 0.08, 0.16, 0.26, 0.6, c); boite(T, -0.7, -0.14, 0.0, 0.14, 0.6, 0.76, NOIR); boite(T, 0.08, -0.15, 0.5, 0.15, 0.2, 0.3, NOIR, 'hsn' if not en_y else 'hoe')
        boite(T, 0.46, -0.17, 0.56, 0.17, 0.25, 1.0, c); boite(T, 0.5, -0.3, 0.58, 0.3, 1.0, 1.06, NOIR, 'hbsnoe')
    return SimpleNamespace(arceau=arceau, velo=velo, scooter=scooter)
