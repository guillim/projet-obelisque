"""Place Vendôme (T691) : le grand candélabre noir à cinq lanternes (une en tête, quatre en croix sur deux traverses, 5,9 m), copié sur
`vcFlat-efface` aux points lumineux du relevé, et son modèle de loin (fût à trois pans, traverses réduites à deux faces, mêmes lanternes
aux mêmes places : la silhouette ne change pas à la bascule). Mesures : docs/details-vendome.md, « Sol et mobilier »."""
import math

NOIR, VERRE, ACIER = (30, 28, 27), (236, 228, 200), (150, 154, 158)
HAUT, Z_BRAS, Z_TETE, BRAS = 5.9, 4.05, 5.05, 0.72
LANTERNES = ((BRAS, 0.0, Z_BRAS + 0.08), (-BRAS, 0.0, Z_BRAS + 0.08), (0.0, BRAS, Z_BRAS + 0.08), (0.0, -BRAS, Z_BRAS + 0.08), (0.0, 0.0, Z_TETE))
PORTEE = 45.0


def _lanternes(m):
    for x, y, z in LANTERNES: m.prisme(x, y, 0.13, 0.24, z, z + 0.55, 4, VERRE, rot=math.pi / 4); m.prisme(x, y, 0.3, 0.0, z + 0.55, HAUT - Z_TETE + z, 4, NOIR, rot=math.pi / 4)


def candelabre(m):
    m.prisme(0, 0, 0.34, 0.3, 0, 0.5, 8, NOIR); m.prisme(0, 0, 0.2, 0.13, 0.5, 1.5, 8, NOIR); m.prisme(0, 0, 0.1, 0.07, 1.5, Z_TETE, 6, NOIR)
    m.bloc(-BRAS, -0.035, BRAS, 0.035, Z_BRAS, Z_BRAS + 0.08, NOIR, 'hbsnoe'); m.bloc(-0.035, -BRAS, 0.035, BRAS, Z_BRAS, Z_BRAS + 0.08, NOIR, 'hbsnoe')
    _lanternes(m)


def candelabre_loin(m):
    m.prisme(0, 0, 0.14, 0.07, 0, Z_TETE, 3, NOIR); m.bloc(-BRAS, -0.035, BRAS, 0.035, Z_BRAS, Z_BRAS + 0.08, NOIR, 'sn'); m.bloc(-0.035, -BRAS, 0.035, BRAS, Z_BRAS, Z_BRAS + 0.08, NOIR, 'oe')
    _lanternes(m)
