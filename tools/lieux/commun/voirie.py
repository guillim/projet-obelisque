"""Pièces de voirie (sorties de la rue Royale en T363) : bouche de métro, édicule, trémie de parc souterrain, cônes à chaînes. Pièces droites :
ailleurs, les dessiner dans un `Repere` (repere.py)."""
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
    """Édicule d'ascenseur vitré, 1,6 m de côté."""
    F.bloc(x - 0.8, y - 0.8, x + 0.8, y + 0.8, 0, 2.5, (126, 146, 152), 'snoe'); F.bloc(x - 0.9, y - 0.9, x + 0.9, y + 0.9, 2.5, 2.62, (58, 62, 64), 'hbsnoe')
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
