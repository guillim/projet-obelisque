"""Modèles instanciés d'un jardin (bibliothèque des lieux, T362) : sortis tels quels de la construction des Tuileries. Chaque
fonction dessine son modèle dans `m` (Volumes local), autour de l'origine ; le solide est posé avec la copie par l'appelant."""
import math

PIERRE, PIERRE_B, SOCLE, BALUSTRE = (200, 197, 186), (210, 207, 197), (180, 177, 166), (170, 166, 154)
MARBRE, GRAVIER, TERRE, HERBE = (214, 208, 196), (240, 226, 184), (224, 198, 150), (172, 190, 98)
PLOMB = (150, 156, 162)                                                             # T320 : urnes de plomb
PAVE, FONTE, VERT, VERT_B = (176, 177, 174), (59, 74, 71), (124, 172, 62), (70, 100, 62)
HAIE, ZINC, VITRE, BOIS, KIOSQUE = (72, 94, 46), (150, 148, 142), (44, 52, 58), (104, 90, 72), (66, 98, 78)


def socle(m, l, h, c=PIERRE_B):
    """Piédestal mouluré : base débordante, dé, corniche (demi-côté l, hauteur h)."""
    m.bloc(-l - 0.13, -l - 0.13, l + 0.13, l + 0.13, 0, 0.2, PIERRE, 'hsnoe'); m.bloc(-l, -l, l, l, 0.2, h - 0.16, c, 'snoe')
    m.bloc(-l - 0.1, -l - 0.1, l + 0.1, l + 0.1, h - 0.16, h, c, 'hsnoe', 1.04)


def barre(m, a, b, r0, r1, n, c, k=1.0):
    """Membre à facettes de a à b (bras des statues, pieds des chaises)."""
    ax = [b[i] - a[i] for i in range(3)]; L = math.sqrt(sum(q * q for q in ax)); ax = [q / L for q in ax]; h = math.hypot(ax[0], ax[1])
    u = (ax[1] / h, -ax[0] / h, 0.0) if h > 1e-6 else (1.0, 0.0, 0.0); v = (ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0])
    P = lambda c0, rr, i: tuple(c0[q] + rr * (math.cos(2 * math.pi * i / n) * u[q] + math.sin(2 * math.pi * i / n) * v[q]) for q in range(3))
    for i in range(n):
        t = 2 * math.pi * (i + 0.5) / n
        m.plan([P(a, r0, i), P(a, r0, i + 1), P(b, r1, i + 1), P(b, r1, i)], c, tuple(math.cos(t) * u[q] + math.sin(t) * v[q] for q in range(3)), k)


def fig_couchee(m):
    m.bloc(-1.62, -0.82, 1.62, 0.82, 0, 0.2, PIERRE, 'hsnoe'); m.bloc(-1.5, -0.7, 1.5, 0.7, 0.2, 1.0, PIERRE_B, 'snoe'); m.bloc(-1.62, -0.82, 1.62, 0.82, 1.0, 1.15, PIERRE_B, 'hbsnoe', 1.04)
    m.bloc(-1.2, -0.32, 0.2, 0.32, 1.15, 1.45, MARBRE, 'hsnoe'); m.prisme(0.55, 0, 0.36, 0.28, 1.15, 2.05, 6, MARBRE); m.prisme(0.62, 0, 0.3, 0.1, 2.05, 2.2, 6, MARBRE)
    m.prisme(0.66, 0, 0.13, 0.13, 2.2, 2.42, 5, MARBRE); m.prisme(0.66, 0, 0.13, 0.0, 2.42, 2.55, 5, MARBRE)
    barre(m, (0.4, 0.12, 1.55), (-0.45, 0.16, 1.82), 0.15, 0.11, 5, MARBRE); barre(m, (-0.45, 0.16, 1.82), (-1.15, 0.1, 1.5), 0.11, 0.08, 5, MARBRE)
    barre(m, (0.4, -0.14, 1.5), (-0.9, -0.14, 1.52), 0.14, 0.09, 5, MARBRE); barre(m, (0.7, -0.3, 1.95), (0.25, -0.42, 1.5), 0.07, 0.06, 4, MARBRE)


def vase(m):
    socle(m, 0.42, 1.32)
    m.prisme(0, 0, 0.16, 0.12, 1.32, 1.55, 6, MARBRE); m.prisme(0, 0, 0.12, 0.36, 1.55, 2.0, 8, MARBRE); m.prisme(0, 0, 0.36, 0.3, 2.0, 2.3, 8, MARBRE); m.prisme(0, 0, 0.3, 0.36, 2.3, 2.38, 8, MARBRE, True)
# T320 (B638) : les piédestaux portaient une seule figure debout. Près (moins de `P_STATUE` m), une statue est une figure à normales
# lisses (zones_tuileries_statues.py) sur le bois de la place, dont le relief d'écorce est remplacé par un grain de marbre ; toujours,
# son piédestal et un cœur à pans cuits dans la pierre, plus mince que la figure qui le couvre : de loin on lit une forme pâle debout.


def membre(m, c, pts, r=0.055, n=3):
    """Anse : des barres bout à bout, qui s'affinent."""
    for i in range(len(pts) - 1): barre(m, pts[i], pts[i + 1], r * (1 - 0.18 * i), r * (1 - 0.18 * (i + 1)), n, c)


def urne(m, c=PLOMB):
    """Urne de plomb à couvercle et à anses, sur le piédestal des vases."""
    socle(m, 0.42, 1.32)
    m.prisme(0, 0, 0.2, 0.1, 1.32, 1.5, 6, c); m.prisme(0, 0, 0.1, 0.34, 1.5, 1.78, 8, c); m.prisme(0, 0, 0.34, 0.3, 1.78, 2.2, 8, c); m.prisme(0, 0, 0.3, 0.14, 2.2, 2.34, 8, c)
    m.prisme(0, 0, 0.2, 0.05, 2.34, 2.5, 6, c); m.prisme(0, 0, 0.05, 0.08, 2.5, 2.6, 4, c, True)
    for sg in (-1, 1): membre(m, c, [(0, sg * 0.3, 2.18), (0, sg * 0.47, 2.06), (0, sg * 0.36, 1.8)], 0.03)


def lampe(m):
    m.prisme(0, 0, 0.2, 0.15, 0, 0.3, 6, FONTE); m.prisme(0, 0, 0.11, 0.075, 0.3, 1.0, 5, FONTE); m.prisme(0, 0, 0.06, 0.045, 1.0, 3.6, 4, FONTE)
    m.prisme(0, 0, 0.13, 0.25, 3.6, 4.1, 4, (236, 228, 200), rot=math.pi / 4); m.prisme(0, 0, 0.31, 0.0, 4.1, 4.42, 4, FONTE, rot=math.pi / 4)


def lampe_loin(m):
    """T320 : au-delà de 45 m, le fût d'un réverbère a trois pans et plus de pied (18 triangles au lieu de 42)."""
    m.prisme(0, 0, 0.07, 0.05, 0, 3.6, 3, FONTE); m.prisme(0, 0, 0.13, 0.25, 3.6, 4.1, 4, (236, 228, 200), rot=math.pi / 4); m.prisme(0, 0, 0.31, 0.0, 4.1, 4.42, 4, FONTE, rot=math.pi / 4)


def banc(m):
    m.bloc(-0.25, -0.9, 0.2, 0.9, 0.4, 0.46, VERT_B, 'hsnoe'); m.bloc(-0.3, -0.9, -0.24, 0.9, 0.5, 0.92, VERT_B, 'hoe')
    for y in (-0.8, 0.8): m.bloc(-0.28, y - 0.04, 0.18, y + 0.04, 0, 0.4, FONTE, 'snoe')


def banc_pierre(m): m.bloc(-0.25, -0.9, 0.25, 0.9, 0, 0.45, PIERRE_B, 'hsnoe')


def chaise(m):
    """Chaise droite à accoudoirs : assise, dossier ajouré un peu renversé, quatre pieds de tube évasés."""
    m.bloc(-0.2, -0.21, 0.2, 0.21, 0.41, 0.44, VERT, 'hsnoe')
    for sg in (1, -1): m.plan([(-0.21, -0.2, 0.56), (-0.21, 0.2, 0.56), (-0.27, 0.2, 0.87), (-0.27, -0.2, 0.87)], VERT, (sg, 0, 0.2 * sg), 1.0 if sg > 0 else 0.8)
    for y in (-0.2, 0.2):
        barre(m, (0.21, y * 1.08, 0), (0.18, y, 0.63), 0.016, 0.016, 3, VERT); barre(m, (-0.25, y * 1.08, 0), (-0.22, y, 0.6), 0.016, 0.016, 3, VERT)
        m.bloc(-0.24, y - 0.02, 0.2, y + 0.02, 0.61, 0.635, VERT, 'hb', 0.95)


def chaise_basse(m):
    """Fauteuil bas, renversé, à accoudoirs de bois."""
    for sg in (1, -1):
        if sg > 0: m.plan([(0.27, -0.24, 0.37), (0.27, 0.24, 0.37), (-0.2, 0.24, 0.27), (-0.2, -0.24, 0.27)], VERT, (0, 0, 1))
        m.plan([(-0.2, -0.24, 0.27), (-0.2, 0.24, 0.27), (-0.56, 0.24, 0.8), (-0.56, -0.24, 0.8)], VERT, (sg, 0, 0.6 * sg), 1.0 if sg > 0 else 0.75)
    for y in (-0.25, 0.25):
        barre(m, (0.3, y, 0), (0.24, y, 0.52), 0.016, 0.016, 3, VERT); barre(m, (-0.5, y, 0), (-0.3, y, 0.5), 0.016, 0.016, 3, VERT)
        m.bloc(-0.36, y - 0.03, 0.27, y + 0.03, 0.5, 0.53, (124, 88, 58), 'h')


def corbeille(m):
    """Corbeille de jardin : cerceau sur un piquet, sac clair."""
    m.prisme(0.24, 0, 0.022, 0.022, 0, 1.05, 3, FONTE); m.prisme(0, 0, 0.2, 0.2, 0.93, 0.98, 5, FONTE); m.prisme(0, 0, 0.13, 0.19, 0.3, 0.93, 5, (158, 176, 150))


def garde_arbre(m):
    """T285 : cadre bas de planches autour de la fosse d'un jeune arbre de la Grande Allée (2 m de côté, 0,45 m ; photos). Posé au sol,
    sans piquets : 24 triangles, et le budget de triangles du jardin est plein."""
    bois = (126, 128, 104)
    for sg in (-1, 1):
        m.bloc(-1.02, sg * 0.99 - 0.03, 1.02, sg * 0.99 + 0.03, 0, 0.45, bois, 'hsn'); m.bloc(sg * 0.99 - 0.03, -0.96, sg * 0.99 + 0.03, 0.96, 0, 0.45, bois, 'hoe')


def caisse(m):
    """Caisse de Versailles (panneaux verts, montants à pointe) et le tronc de son oranger ; la tête est le modèle `oranger`."""
    vert, mont, ferr = (86, 124, 84), (58, 92, 62), (40, 52, 46)
    m.bloc(-0.52, -0.52, 0.52, 0.52, 0.08, 1.0, vert, 'snoe'); m.bloc(-0.5, -0.5, 0.5, 0.5, 0.9, 0.94, (74, 60, 46), 'h')
    for z0, z1 in ((0.08, 0.2), (0.88, 1.0)): m.bloc(-0.545, -0.545, 0.545, 0.545, z0, z1, mont, 'snoe')
    for x, y in ((-0.52, -0.52), (-0.52, 0.52), (0.52, -0.52), (0.52, 0.52)):
        m.bloc(x - 0.07, y - 0.07, x + 0.07, y + 0.07, 0, 1.12, mont, 'snoe'); m.prisme(x, y, 0.1, 0.0, 1.12, 1.3, 4, ferr, rot=math.pi / 4)
    m.prisme(0, 0, 0.055, 0.045, 0.94, 1.8, 5, (92, 78, 62))
