"""Pièces de voirie (sorties de la rue Royale en T363) : bouche de métro, édicule, trémie de parc souterrain, cônes à chaînes. Pièces droites :
ailleurs, les dessiner dans un `Repere` (repere.py)."""
import math

from mobilier_rue import VERT
from zones_outils import SLAB_H


def bouche_metro(F, solide, bx, by):
    """Bouche de métro : trémie sombre, marches qui descendent vers le sud, garde-corps de fonte sur trois côtés, mât à globe sans inscription."""
    F.plan([(bx - 0.8, by - 1.9, SLAB_H + 0.02), (bx + 0.8, by - 1.9, SLAB_H + 0.02), (bx + 0.8, by + 1.9, SLAB_H + 0.02), (bx - 0.8, by + 1.9, SLAB_H + 0.02)], (22, 22, 24), (0, 0, 1))
    for j in range(4): ya = by + 1.9 - 0.42 * (j + 1); F.plan([(bx - 0.8, ya, SLAB_H + 0.03), (bx + 0.8, ya, SLAB_H + 0.03), (bx + 0.8, ya + 0.3, SLAB_H + 0.03), (bx - 0.8, ya + 0.3, SLAB_H + 0.03)], tuple(int(150 - 34 * j) for _ in range(3)), (0, 0, 1))
    for xa, ya, xb, yb in ((bx - 0.9, by - 1.95, bx - 0.8, by + 1.95), (bx + 0.8, by - 1.95, bx + 0.9, by + 1.95), (bx - 0.9, by - 2.05, bx + 0.9, by - 1.95)):
        F.bloc(xa, ya, xb, yb, 0, SLAB_H + 0.22, (176, 170, 158), 'hsnoe'); F.bloc(xa + 0.02, ya + 0.02, xb - 0.02, yb - 0.02, 1.0, 1.07, VERT, 'hbsnoe')
    for xx in (bx - 0.85, bx + 0.85):
        for yy in (by - 2.0, by - 0.7, by + 0.6, by + 1.9): F.prisme(xx, yy, 0.035, 0.035, SLAB_H + 0.2, 1.0, 3, VERT)
    F.prisme(bx - 1.0, by + 2.2, 0.06, 0.05, 0, 3.0, 4, VERT); F.prisme(bx - 1.0, by + 2.2, 0.2, 0.2, 3.0, 3.34, 5, (236, 228, 200), True)
    solide(bx, by - 0.05, 0.9, 2.0, 'zone-borne', 1.1); solide(bx - 1.0, by + 2.2, 0.08, 0.08, 'zone-potelet', 3.0)


def edicule(F, solide, x, y):
    """Édicule d'ascenseur, 1,6 m de côté (T571 ; c'était une boîte grise nue) : soubassement et montants d'acier sombre, panneaux de verre fumé qui
    prennent le ciel en haut, portes d'acier à deux vantaux vers le sud et l'ouest, bouton d'appel, toit mince à liseré."""
    A, S, V_ = (62, 68, 72), (44, 48, 52), ((74, 98, 108), (112, 142, 152), (164, 190, 198)); F.bloc(x - 0.8, y - 0.8, x + 0.8, y + 0.8, 0, 0.22, S, 'snoeh'); F.bloc(x - 0.92, y - 0.92, x + 0.92, y + 0.92, 2.5, 2.6, S, 'hbsnoe'); F.bloc(x - 0.86, y - 0.86, x + 0.86, y + 0.86, 2.4, 2.5, (176, 182, 184), 'snoe')
    for u in (-1, 1):
        for v in (-1, 1): F.bloc(x + u * 0.75 - 0.06, y + v * 0.75 - 0.06, x + u * 0.75 + 0.06, y + v * 0.75 + 0.06, 0.22, 2.4, A, 'snoe')
    for nx, ny in ((0, -1), (-1, 0), (0, 1), (1, 0)):
        P = lambda s, d, z: (x + nx * d - ny * s, y + ny * d + nx * s, z); pan = lambda a, b, z0, z1, d, c: F.plan([P(a, d, z0), P(b, d, z0), P(b, d, z1), P(a, d, z1)], c, (nx, ny, 0))
        for z0, z1, c in zip((0.22, 0.95, 1.7), (0.95, 1.7, 2.4), V_): pan(-0.69, 0.69, z0, z1, 0.74, c)
        F.plan([P(-0.5, 0.745, 0.3), P(-0.2, 0.745, 0.3), P(0.45, 0.745, 2.35), P(0.15, 0.745, 2.35)], (178, 202, 208), (nx, ny, 0))
        if nx + ny < 0:
            for a, b in ((-0.44, -0.012), (0.012, 0.44)): pan(a, b, 0.22, 2.12, 0.77, (150, 156, 158)); pan(a + 0.1, b - 0.1, 0.8, 1.95, 0.775, V_[1])
            pan(-0.52, 0.52, 2.12, 2.22, 0.78, S); pan(0.55, 0.65, 1.0, 1.2, 0.78, (232, 196, 90))
        else: pan(-0.69, 0.69, 1.3, 1.36, 0.76, A)
    solide(x, y, 0.9, 0.9, 'zone-kiosque', 2.6)


# T302 (B651) : voie de service du parc souterrain (relevé : x = -43, y 614,5 à 658 ; `RAMPE`). Le monde est plat : la descente est une
# trémie entre trois parapets de pierre, son sol s'assombrit vers une dalle de couverture sous laquelle il disparaît (bouche
# noire), une lisse rayée la ferme. Un seul solide, haut : on n'y entre pas et on ne monte pas sur ce qui n'a pas de fond.
def rampe(F, solide, rx0, rx1, ry0, ry1, ryc, pierre=(186, 180, 168)):
    for xa, ya, xb, yb in ((rx0, ry0, rx0 + 0.25, ry1), (rx1 - 0.25, ry0, rx1, ry1), (rx0 + 0.25, ry0, rx1 - 0.25, ry0 + 0.25)):
        F.bloc(xa, ya, xb, yb, 0, 1.0, pierre, 'hsnoe'); F.bloc(xa - 0.03, ya - 0.03, xb + 0.03, yb + 0.03, 1.0, 1.07, (206, 200, 188), 'hsnoe')
    for j, gris in enumerate((58, 40, 26, 16)):
        ya, yb = ry1 - (ry1 - ryc) * (j + 1) / 4, ry1 - (ry1 - ryc) * j / 4
        F.plan([(rx0 + 0.25, ya, SLAB_H + 0.02), (rx1 - 0.25, ya, SLAB_H + 0.02), (rx1 - 0.25, yb, SLAB_H + 0.02), (rx0 + 0.25, yb, SLAB_H + 0.02)], (gris, gris, gris + 3), (0, 0, 1))
    F.bloc(rx0 + 0.25, ry0 + 0.25, rx1 - 0.25, ryc, 0.8, 1.0, pierre, 'hn'); F.plan([(rx0 + 0.25, ryc - 0.02, SLAB_H), (rx1 - 0.25, ryc - 0.02, SLAB_H), (rx1 - 0.25, ryc - 0.02, 0.8), (rx0 + 0.25, ryc - 0.02, 0.8)], (9, 9, 11), (0, 1, 0))
    F.prisme(rx1 - 0.5, ry1 - 0.4, 0.09, 0.09, 0, 1.1, 4, (60, 62, 66), True)
    for j in range(4):
        xa, xb = rx1 - 0.5 - 0.68 * (j + 1), rx1 - 0.5 - 0.68 * j
        F.bloc(xa, ry1 - 0.45, xb, ry1 - 0.35, 0.92, 1.02, (196, 44, 40) if j % 2 == 0 else (236, 234, 226), 'hbsn')
    solide((rx0 + rx1) / 2, (ry0 + ry1) / 2, (rx1 - rx0) / 2, (ry1 - ry0) / 2, 'zone-kiosque', 2.6)



def bateau(F, x0, x1, y, z, saillie=0.7, aile=0.5, granit=(172, 168, 158)):
    """T1022 (B651) : bordure abaissée devant une voie de service : un plan de granit de la dalle (hauteur `z`, bord en `y`) à la chaussée, au nord, et ses deux ailes."""
    F.plan([(x0, y, z), (x1, y, z), (x1, y + saillie, 0.015), (x0, y + saillie, 0.015)], granit, (0, z / math.hypot(z, saillie), saillie / math.hypot(z, saillie)))
    for x, s in ((x0, -1), (x1, 1)): F.plan([(x, y, z), (x, y + saillie, 0.015), (x + s * aile, y, 0.015)], granit, (s * 0.25, 0.2, 0.95), 0.94)

def chaines(F, solide, cone, x, y0, y1, pas=3.0, passage=5.0):
    """T282 : cônes de béton blanc reliés par des chaînes le long de x, de y0 à y1 : par groupes de quatre, un solide par groupe (la chaîne
    ne se traverse pas), des passages de `passage` m entre les groupes."""
    y = y0
    while y + 3 * pas < y1:
        for k in range(4):
            ya = y + k * pas; cone(x, ya)
            if k < 3:
                for (ya_, z0), (yb_, z1) in (((ya, 0.62), (ya + pas / 2, 0.42)), ((ya + pas / 2, 0.42), (ya + pas, 0.62))):
                    for v in (-1, 1): F.plan([(x, ya_, z0), (x, yb_, z1), (x, yb_, z1 + 0.045), (x, ya_, z0 + 0.045)], (38, 38, 42), (v, 0, 0))
        solide(x, y + 1.5 * pas, 0.2, 1.5 * pas + 0.2, 'zone-borne', 0.74)
        y += 3 * pas + passage
