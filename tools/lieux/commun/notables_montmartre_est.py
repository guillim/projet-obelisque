"""T927 : quatre édifices notables du lieu `montmartre`, à la place des maisons ordinaires, sans toucher aux commerces de leur pied : l'hôtel de
Mercy-Argenteau (16 bd Montmartre), les bureaux du 3-5 bd des Italiens, le grand immeuble blanc à deux rotondes du 2 bd Haussmann et les côtés de
l'Opéra-Comique, rues de Marivaux et Favart. Largeurs et hauteurs lues sur des vues Panoramax redressées, puis mises à l'échelle de la corniche du
relevé (docs/details-montmartre.md, « Quatre édifices de T927 »). Aucune matière, texture ni image de plus : murs et reliefs en couleurs de sommet,
croisées, refends et garde-corps de l'atlas du lieu. Repère d'une pièce : `s` de la gauche à la droite vue de la rue, `a` l'avancée, `z` la hauteur."""
import math

import zones_royale_facades as A
import hauteurs as HA
from notables_capucines import Ruban as Mur
from notables_montmartre_sud import evider
from zones_outils import VERS_SOLEIL
from facades import DOS, H_VIT

MERCY, BUREAUX, HAUT_MERCY = (264.0, 303.0), (118.4, 158.8), 21.0                                      # y de marche : des bornes de `MAISONS` ; corniche de l'hôtel lue sur la photo : le relevé donne 25 m à tout le front, l'hôtel est plus bas que ses voisines
RIVES = {'MN': (-11.2, 215.4), 'IS': (17.5, 180.8), 'HN': (-37.8, 162.2)}               # début des trois fronts touchés (repère du lieu)
ROTONDES = ((-42.6, 161.6, 4.5, 222.0, 360.0), (-24.5, 198.4, 4.4, -47.0, 82.0))      # centre, rayon et arc hors des murs (degrés), sur l'arrondi du relevé
COIN = (0.7, 3.12)                                                                         # front du 2 bd Haussmann : prolongé jusqu'à la rotonde de l'ouest, arrêté à celle de l'est au-dessus des commerces (m)
OPERA = {'marivaux': ((18.8, 20.5), 2.74, 56.6, 12), 'favart': ((83.0, 18.1), 12.4, 54.0, 8)}   # début du front, part de l'opéra (m), travées
CALCAIRE, CALCAIRE_C, CALCAIRE_O = (232, 224, 204), (242, 236, 220), (204, 194, 172)
BLANC, BLANC_C, BLANC_O = (240, 237, 228), (250, 248, 242), (214, 210, 198)
BETON, DALLE, ACIER = (206, 202, 194), (214, 192, 164), (74, 82, 88)
GRES, GRES_C, GRES_O = (222, 206, 174), (236, 222, 194), (190, 172, 140)
ZINC, NOIR, BOIS, VERRE = (146, 152, 158), (36, 37, 39), (92, 60, 40), ((106, 120, 128), (196, 216, 230))


# --------------------------------------------------------------- outils
class Ruban(Mur):
    """Un mur nu y est posé par pans de moins de 11 m² : `pignons.degager` prend un triangle nu de plus de 6 m² devant des croisées pour un pignon et le troue."""
    def bande(self, a, b, z0, z1, a0, c, a1=None, k=1.0, dz=0.0):
        n = 1 if dz or z1 < 8 else max(1, math.ceil((b - a) * (z1 - z0) / 11.0))
        for j in range(n): super().bande(a + (b - a) * j / n, a + (b - a) * (j + 1) / n, z0, z1, a0, c, a1, k, dz)


def glace(R, a, b, z0, z1, av, k=1.0):
    """Vitre plate, sombre au pied et claire en haut comme le reflet du ciel : un dégradé posé aux sommets."""
    R.bande(a, b, z0, z1, av, VERRE[0], k=k); C = R.V.a['color']; n = len(C) - 12; P = R.V.a['position'][-12:]; bas = C[n:n + 3]
    # le même rapport que `VERRE`, en lumière linéaire
    haut = [c * (h / b) ** 2.2 for c, h, b in zip(bas, VERRE[1], VERRE[0])]
    for i in range(4):
        if P[3 * i + 1] > (z0 + z1) / 2: C[n + 3 * i:n + 3 * i + 3] = haut


def garde(R, a, b, z, h, av):
    """Garde-corps de fer de l'atlas, celui des balcons du lieu."""
    for u, w, i in R.morceaux(a, b):
        n = R.n[i]; M = R.FA.soleil if n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1] > DOS else R.FA.dos; k = max(1, math.ceil((w - u) / 10.0)); d = (w - u) / k
        for j in range(k):
            s, e = u + d * j, u + d * (j + 1); M.face([R.P(s, av, z, i), R.P(e, av, z, i), R.P(e, av, z + h, i), R.P(s, av, z + h, i)], (*n, 0), uv=[(x / A.AL, y / A.AH) for x, y in ((0, A.Z_FER + 0.02), (d, A.Z_FER + 0.02), (d, A.Z_FER + 0.97), (0, A.Z_FER + 0.97))])


def etage(R, a, b, z0, z1, C, l, zb, zt, c, r=0.26, g=0, refend=False):
    """Un étage : le mur de `z0` à `z1` percé, au droit des centres `C`, de croisées de 2 `l` entre `zb` et `zt`, à `r` derrière le mur (sans tableau si `r` est nul)."""
    mur = (lambda s, e, u, w: R.pierre(s, e, u, w)) if refend else (lambda s, e, u, w: R.bande(s, e, u, w, 0.0, c))
    if zb - z0 > 0.02: mur(a, b, z0, zb)
    if z1 - zt > 0.02: mur(a, b, zt, z1)
    s = a
    for j, m in enumerate(C):
        mur(s, m - l, zb, zt); s = m + l; R.creux(m - l, m + l, zb, zt, r, c) if r > 0.05 else None
        R.croisee(m - l, m + l, zb, zt, r, g + j * 5)
    mur(s, b, zb, zt)


def cadres(R, C, l, zb, zt, c, chapeau=0.0, appui=True):
    """Montants plats, linteau et appui en saillie de chaque baie."""
    for m in C:
        for u in (m - l - 0.17, m + l): R.bande(u, u + 0.17, zb, zt + 0.17, 0.05, c)
        if not chapeau: R.bande(m - l, m + l, zt, zt + 0.17, 0.05, c)
        else: R.bloc(m - l - 0.3, m + l + 0.3, zt + 0.17, zt + 0.17 + chapeau, 0.24, c)
        if appui: R.bloc(m - l - 0.2, m + l + 0.2, zb - 0.14, zb, 0.14, c, 'h')


def corniche(R, a, b, z, h, av, c, o, pas=0.0):
    """Corniche à deux ressauts, sur modillons tous les `pas` mètres."""
    R.bloc(a, b, z, z + h * 0.45, av * 0.45, o, 'bj'); R.bloc(a, b, z + h * 0.45, z + h, av, c, 'bhj')
    if pas:
        n = max(1, round((b - a) / pas)); w = (b - a) / n
        for j in range(n): m = a + w * (j + 0.5); R.bande(m - 0.13, m + 0.13, z + h * 0.1, z + h * 0.45, av * 0.86, c); R.joue(m - 0.13, -1, av * 0.45, av * 0.86, z + h * 0.1, z + h * 0.45, o)


def balcon(R, a, b, z, av, C, c, o, fer=0.95):
    """Dalle filante sur consoles au droit de `C`, garde-corps de fer."""
    R.bloc(a, b, z - 0.24, z, av, c, 'bhj')
    for m in C:
        for v, k in ((-0.13, -1), (0.13, 1)): N = R.n[R.seg(m)]; R.V.plan([R.P(m + v, 0.0, z - 1.0), R.P(m + v, 0.14, z - 0.95), R.P(m + v, av - 0.12, z - 0.24), R.P(m + v, 0.0, z - 0.24)], o, (-N[1] * k, N[0] * k, 0), 0.85)
        R.bande(m - 0.13, m + 0.13, z - 0.95, z - 0.24, 0.14, c, av - 0.12, 0.9)
    if fer: garde(R, a + 0.03, b - 0.03, z, fer, av - 0.05)


def lucarne(R, m, l, z, h, c, o, ronde, av=-0.15, prof=2.4):
    """Lucarne de pierre au ras du mur, à fronton rond ou droit, son flanc jusque dans le comble."""
    B = R.bande; B(m - l, m + l, z, z + h, av, c); [R.joue(m + v * l, v, av - prof, av, z, z + h, o) for v in (-1, 1)]
    R.croisee(m - l * 0.55, m + l * 0.55, z + 0.25, z + h - 0.12, -0.02, int(m * 3) % 17, av)
    if ronde:
        n = 5; q = [(m - (l + 0.14) * math.cos(math.pi * j / n), z + h + (l * 0.62) * math.sin(math.pi * j / n)) for j in range(n + 1)]; R.forme(q, av + 0.16, c); N = R.n[R.seg(m)]
        for (u, y), (w, x) in zip(q, q[1:]): e = (u + w) / 2 - m; R.V.plan([R.P(u, av + 0.16, y), R.P(w, av + 0.16, x), R.P(w, av - prof, x), R.P(u, av - prof, y)], ZINC, (-N[1] * e, N[0] * e, 0.8), 1.0)
        R.bande(m - l - 0.14, m + l + 0.14, z + h, z + h, av, o, av + 0.16, 0.6, -1)
    else: R.bloc(m - l - 0.14, m + l + 0.14, z + h, z + h + 0.24, av + 0.18, c, 'bhj', fond=av - prof)


# --------------------------------------------------------------- les pièces
def mercy(R, H, libre, haut):
    """Un hôtel long et bas : pied à refends et portail au milieu, balcon filant, très hautes portes-fenêtres, deux étages sobres, attique, lucarnes rondes.
    `libre`, `haut` : la place et le haut de la devanture gardée ; le mur reprend juste au-dessus (B1423)."""
    L = R.L; n = 13; w = L / n; C = [w * (j + 0.5) for j in range(n)]; c, k, o = CALCAIRE, CALCAIRE_C, CALCAIRE_O; e = H / 21.0; zb = 5.3; P = 5
    # --- pied : une porte de bois à gauche, des baies rectangulaires, le portail ; rien devant le commerce
    a, b = libre
    for u, v in ((0.0, a), (b, L)):
        D = [m for m in C if u + 0.75 < m < v - 0.75]
        s = u
        for m in D:
            l = 0.95 if m in (C[0], C[P]) else 0.72; z0, z1 = (0.0, 3.9) if m in (C[0], C[P]) else (0.75, 3.75)
            R.pierre(s, m - l, 0.0, zb); R.pierre(m - l, m + l, z1, zb); R.creux(m - l, m + l, z0, z1, 0.34, c, appui=z0 > 0)
            if z0: R.pierre(m - l, m + l, 0.0, z0); R.croisee(m - l, m + l, z0, z1, 0.34, 2 + int(m)); R.bloc(m - l - 0.08, m + l + 0.08, z0 - 0.12, z0, 0.1, k, 'h')
            else:
                R.bande(m - l, m + l, 0.0, z1, -0.34, BOIS); R.bande(m - 0.02, m + 0.02, 0.0, 3.0, -0.32, NOIR); R.bande(m - l, m + l, 3.0, 3.12, -0.3, NOIR)
                for x in (m - l * 0.52, m + l * 0.52):
                    for y0, y1 in ((0.35, 1.25), (1.5, 2.8)): R.bande(x - 0.33, x + 0.33, y0, y1, -0.31, (112, 76, 52))
            s = m + l
        R.pierre(s, v, 0.0, zb); R.bloc(u, v, 0.0, 0.5, 0.07, o, 'hj'); R.bloc(u, v, zb - 0.5, zb - 0.3, 0.08, k)
    R.pierre(a, b, haut, zb); m = C[P]
    for v in (-1.45, 1.05): R.bloc(m + v, m + v + 0.4, 0.0, 4.3, 0.3, k, 'j'); R.bloc(m + v - 0.05, m + v + 0.45, 4.0, 4.3, 0.38, k, 'bj')
    R.bloc(m - 1.5, m + 1.5, 4.3, zb - 0.24, 0.42, c, 'bj')
    # --- balcon, portes-fenêtres
    z = lambda q: zb + (q - 5.3) * (H - zb) / (21.0 - 5.3); balcon(R, 0.0, L, zb + 0.05, 0.75, [w * j for j in range(1, n)], k, o)
    etage(R, 0.0, L, zb, z(10.7), C, 0.66, zb + 0.08, z(9.2), c, 0.3); cadres(R, C, 0.66, zb + 0.08, z(9.2), k, 0.2, False)
    etage(R, 0.0, L, z(10.7), z(13.9), C, 0.56, z(11.3), z(13.1), c, 0.26, 3); cadres(R, C, 0.56, z(11.3), z(13.1), k); corniche(R, 0.0, L, z(13.9), 0.55, 0.42, k, o, 1.18)
    etage(R, 0.0, L, z(13.9) + 0.55, z(17.6), C, 0.56, z(15.0), z(16.85), c, 0.26, 7); cadres(R, C, 0.56, z(15.0), z(16.85), k); corniche(R, 0.0, L, z(17.6), 0.6, 0.6, k, o); garde(R, 0.03, L - 0.03, z(17.6) + 0.6, 0.7, 0.5)
    etage(R, 0.0, L, z(17.6) + 0.6, H - 0.02, C, 0.5, z(18.75), z(20.2), c, 0.0, 1); R.bloc(0.0, L, H - 0.3, H + 0.02, 0.3, k, 'bhj')
    for m in C[::2]: lucarne(R, m, 0.95, H, 1.5, k, o, True)
    # --- comble de zinc entre les deux voisines, assez haut pour cacher le volume plein du relevé, et ses souches
    R.bande(0.0, L, H, H, -0.4, k, 0.3, 1.0, 1)
    for j in range(8): N = R.n[0]; u, v = L * j / 8, L * (j + 1) / 8; R.V.plan([R.P(u, -0.4, H), R.P(v, -0.4, H), R.P(v, -4.6, H + 4.4), R.P(u, -4.6, H + 4.4)], ZINC, (N[0], N[1], 1.0))
    R.bande(0.0, L, H + 4.4, H + 4.4, -12.0, ZINC, -4.6, 0.9, 1)
    for s in (L * 0.24, L * 0.7): R.bande(s - 1.1, s + 1.1, H + 3.6, H + 6.0, -4.4, o); [R.joue(s + v * 1.1, v, -5.2, -4.4, H + 3.6, H + 6.0, o) for v in (-1, 1)]


def bureaux(R, H):
    """Façade de 2003 : cadre de béton clair, dalles de pierre beige, grandes vitres décalées d'une travée à l'autre, dernier étage de verre en retrait."""
    L = R.L; n = 4; w = L / n; B = R.bande; r = 0.34; zt = H - 2.5; T = (5.3, 10.0, 14.7, zt - 0.5)
    B(0.0, L, H_VIT, T[0], 0.0, BETON)
    # par étage : les vitres d'une travée, en fractions, un dessin pour les travées paires, un pour les impaires
    J = (((0.5, 0.96), (0.42, 0.9)), ((0.1, 0.27), (0.45, 0.62), (0.79, 0.94)), ((0.06, 0.4), (0.56, 0.94)))
    for j in range(n):
        a = w * j
        for q, (z0, z1) in enumerate(zip(T, T[1:])):
            u, v = z0 + 0.42, z1; F = [J[0][j % 2]] if q == 0 else [(1 - y, 1 - x) for x, y in reversed(J[q])] if j % 2 else J[q]; s = a; B(a, a + w, z0, u, 0.1, BETON)
            for x, y in F:
                x, y = a + w * x, a + w * y; B(s, x, u, v, 0.0, DALLE, k=(1.0, 0.95, 1.03)[(j + q) % 3]); R.creux(x, y, u, v, r, BETON); glace(R, x, y, u, v, -r, (1.0, 0.9, 1.1)[(j * 2 + q) % 3]); s = y
                m = max(1, round((y - x) / 1.6)); B(x, y, u + 1.05, u + 1.12, 0.06 - r, ACIER)
                for i in range(1, m): g = x + (y - x) * i / m; B(g - 0.035, g + 0.035, u, v, 0.06 - r, ACIER)
            B(s, a + w, u, v, 0.0, DALLE)
            # joints des dalles : deux traits par étage
            for y in (0.36, 0.68): B(a, a + w * F[0][0], u + (v - u) * y, u + (v - u) * y + 0.025, 0.012, (176, 154, 128))
    for j in range(n + 1): s = min(L - 0.22, max(0.22, w * j)); R.bloc(s - 0.22, s + 0.22, H_VIT, zt, 0.16, BETON, 'j')
    for z in T[:3]: R.bloc(0.0, L, z, z + 0.42, 0.16, BETON, 'bh')
    # --- terrasse, étage de verre en retrait et dalle de toit
    R.bloc(0.0, L, T[3], zt, 0.2, BETON, 'bj'); B(0.0, L, zt, zt, -1.5, BETON, 0.2, 1.0, 1); d = L / 12; B(0.02, L - 0.02, zt + 0.95, zt + 1.0, 0.05, ACIER); R.bloc(0.0, L, H - 0.3, H, -0.7, BETON, 'bj', fond=-1.5); B(0.0, L, H, H, -12.0, ZINC, -0.7, 1.0, 1)
    for j in range(12): glace(R, d * j, d * (j + 1), zt, H - 0.3, -1.5, 1.05 if j % 3 else 0.9); B(d * j - 0.04 if j else 0.0, d * j + 0.04, zt, H - 0.3, -1.44, ACIER); B(d * j + 0.02, d * j + 0.06, zt, zt + 0.95, 0.05, ACIER)
    glace(R, 0.02, L - 0.02, zt + 0.06, zt + 0.95, 0.03, 1.0)


def haussmann(R, H, libre, bas):
    """Le grand immeuble blanc du carrefour : deux niveaux vitrés entre des piles, entresol à arcs, trois étages, corniche à modillons, attique, lucarnes alternées."""
    L = R.L; n = 10; w = L / n; C = [w * (j + 0.5) for j in range(n)]; c, k, o = BLANC, BLANC_C, BLANC_O; zv = 6.9; z = lambda q: zv + 0.75 + (q - 7.65) * (H - zv - 0.75) / (26.5 - 7.65); m0 = n // 2 - 2
    for j, m in enumerate(C):
        a, b = m - w / 2 + 0.42, m + w / 2 - 0.42; pris = m + w / 2 > libre[0] + 0.1 and m - w / 2 < libre[1] - 0.1; v = lambda u, t, y0, y1, r: (glace(R, u, t, y0, y1, -r), [R.bande(x - 0.03, x + 0.03, y0, y1, 0.05 - r, NOIR) for x in (u + (t - u) / 3, u + (t - u) * 2 / 3)])
        # vitres du premier, au-dessus du commerce comme des autres
        R.creux(a, b, 4.75, zv, 0.3, c); v(a, b, 4.75, zv, 0.3)
        if pris:
            for u, y in ((m - w / 2, min(libre[0], m + w / 2)), (max(libre[1], m - w / 2), m + w / 2)):
                if y - u > 0.02: R.bande(u, y, 0.0, H_VIT, 0.0, c)
            continue
        R.bande(m - w / 2, a, 0.0, zv, 0.0, c); R.bande(b, m + w / 2, 0.0, zv, 0.0, c); R.bande(a, b, H_VIT - 0.3, 4.75, -0.06, NOIR if j != m0 else BOIS); R.creux(a, b, 0.0, H_VIT - 0.3, 0.36, c, appui=False)
        if j == m0:
            R.bande(a, b, 0.0, H_VIT - 0.3, -0.36, BOIS); R.bande(m - 0.03, m + 0.03, 0.0, 3.0, -0.33, NOIR); R.bande(a, b, 3.0, 3.14, -0.32, NOIR)
            for x in (m - 0.64, m + 0.64): glace(R, x - 0.42, x + 0.42, 1.1, 2.8, -0.33)
        else: R.bande(a, b, 0.0, 0.45, -0.3, NOIR); v(a, b, 0.45, H_VIT - 0.3, 0.34)
    for j, m in enumerate(C):
        if m + w / 2 > libre[0] + 0.1 and m - w / 2 < libre[1] - 0.1: R.bande(m - w / 2, m - w / 2 + 0.42, bas, zv, 0.0, c); R.bande(m + w / 2 - 0.42, m + w / 2, bas, zv, 0.0, c); R.bande(m - w / 2 + 0.42, m + w / 2 - 0.42, bas, 4.75, 0.0, c)
    corniche(R, 0.0, L, zv, 0.75, 0.5, k, o); y = zv + 0.75
    # entresol à petits arcs
    etage(R, 0.0, L, y, z(10.6), C, 0.55, z(8.3), z(9.6), c, 0.24, 2)
    for m in C: R.forme([(m + 0.55 * math.cos(q * math.pi / 6), z(9.6) + 0.34 * math.sin(q * math.pi / 6)) for q in range(7)], 0.03, (70, 80, 90)); R.arc(m, z(9.6), 0.55, 0.72, 0.06, k, n=4)
    R.bloc(0.0, L, z(10.6), z(10.6) + 0.22, 0.16, k)
    for q, (z0, zb, zt, z1) in enumerate(((10.6, 11.4, 14.0, 14.9), (14.9, 15.4, 17.9, 18.8), (18.8, 19.3, 21.7, 23.0))):
        etage(R, 0.0, L, z(z0), z(z1), C, 0.68, z(zb), z(zt), c, 0.28, q * 4); cadres(R, C, 0.68, z(zb), z(zt), k, 0.2 if q < 2 else 0.0)
        for m in C if q < 2 else (): garde(R, m - 0.66, m + 0.66, z(zb), 0.85, 0.1)
    for j in range(1, n): R.bande(w * j - 0.3, w * j + 0.3, z(10.9), z(23.0), 0.09, k)
    corniche(R, 0.0, L, z(23.0), 0.7, 0.75, k, o, 1.1); garde(R, 0.03, L - 0.03, z(23.0) + 0.7, 0.8, 0.62)
    etage(R, 0.0, L, z(23.0) + 0.7, H - 0.02, C, 0.52, z(24.2), z(25.7), c, 0.0, 5); R.bloc(0.0, L, H - 0.28, H + 0.02, 0.3, k, 'bhj')
    for j, m in enumerate(C): lucarne(R, m, 1.05 if j % 2 else 0.9, H, 1.9 if j % 2 else 1.35, k, o, j % 2 == 1)


def rotonde(V, FA, x, y, r, debut, fin, H):
    """Un des deux coins ronds : cylindre percé de cinq travées sur les commerces, corniche, tambour à œils-de-bœuf, terrasse ronde et mât."""
    n = 6; c, k, o = BLANC, BLANC_C, BLANC_O; R = Ruban(V, FA, [(x + r * math.cos(q), y + r * math.sin(q)) for q in (debut + (fin - debut) * j / n for j in range(n + 1))]); L = R.L; e = (H - 7.65) / (26.5 - 7.65); z = lambda q: 7.65 + (q - 7.65) * e if q > 7 else q; w = L / n; C = [w * (j + 0.5) for j in range(n)]
    for z0, zb, zt, z1 in ((H_VIT, 4.9, 6.6, 6.9), (7.65, 8.3, 9.8, 10.8), (10.8, 11.4, 14.0, 14.9), (14.9, 15.4, 17.9, 18.8), (18.8, 19.3, 21.7, 23.0), (23.7, 24.3, 25.7, 26.2)):
        etage(R, 0.0, L, z(z0), z(z1), C, 0.6, z(zb), z(zt), c, 0.22 if zb < 20 else 0.0, int(zb))
        if 11 < zb < 19: [garde(R, m - 0.6, m + 0.6, z(zb), 0.85, 0.08) for m in C]; R.bande(0.0, L, z(z1) - 0.2, z(z1), 0.12, k); R.bande(0.0, L, z(z1), z(z1), 0.0, k, 0.12, 1.0, 1)
    R.bande(0.0, L, H_VIT, H_VIT, -1.2, o, 0.0, 0.7, -1); R.bloc(0.0, L, 6.9, 7.65, 0.42, k, 'bh'); R.bloc(0.0, L, z(23.0), z(23.7), 0.75, k, 'bh'); garde(R, 0.0, L, z(23.7), 0.8, 0.68); R.bloc(0.0, L, z(26.2), H + 0.1, 0.4, k, 'bh')
    # --- tambour tout rond au-dessus du toit, terrasse et mât
    m, q0, z0, z1 = 10, r - 0.9, H + 0.1, H + 3.6; T = [-2 * math.pi * j / m for j in range(m + 1)]; tour = lambda q: Ruban(V, FA, [(x + q * math.cos(t), y + q * math.sin(t)) for t in T]); D = tour(q0); s = D.l[0]
    D.bande(0.0, D.L, z0, z1, 0.0, c); D.bloc(0.0, D.L, z1, z1 + 0.4, 0.4, k, 'b'); D.bande(0.0, D.L, z0, z0, 0.0, o, 0.95, 1.0, 1)
    for j in range(0, m, 2): D.disque(s * (j + 0.5), z0 + 1.7, 0.46, 0.05, o, 8); D.disque(s * (j + 0.5), z0 + 1.7, 0.31, 0.07, (66, 78, 90), 8)
    V.plan([(*(x + (q0 + 0.4) * math.cos(t), y + (q0 + 0.4) * math.sin(t)), z1 + 0.4) for t in T[:-1]], ZINC, (0, 0, 1)); h = tour(1.7); h.bande(0.0, h.L, z1 + 0.4, z1 + 1.5, 0.0, k)
    V.plan([(*(x + 1.7 * math.cos(t), y + 1.7 * math.sin(t)), z1 + 1.5) for t in T[:-1]], ZINC, (0, 0, 1))
    for u, v in ((1, 0), (0, 1)): a, b = (x - 0.06 * u, y - 0.06 * v), (x + 0.06 * u, y + 0.06 * v); t = (b[1] - a[1], a[0] - b[0]); [V.plan([(*a, z1 + 1.5), (*b, z1 + 1.5), (*b, z1 + 8.0), (*a, z1 + 8.0)], BLANC_C, (t[0] * i, t[1] * i, 0)) for i in (-1, 1)]


def opera(R, H, n, riche):
    """Un long côté de théâtre : pied à refends, balcon de pierre sur doubles consoles, grandes baies en arc entre des pilastres, étage bas, forte corniche, attique."""
    L = R.L; w = L / n; C = [w * (j + 0.5) for j in range(n)]; c, k, o = GRES, GRES_C, GRES_O; e = H / 24.0; zb = 6.4; s = 0.0; F = R.bloc
    for j, m in enumerate(C):
        porte = j % 4 == 1; l, z0, z1 = (0.95, 0.0, 3.6) if porte else (0.7, 1.3, 3.7); R.pierre(s, m - l, 0.0, zb); R.pierre(m - l, m + l, z1, zb); R.creux(m - l, m + l, z0, z1, 0.36, c, appui=not porte)
        if porte: R.bande(m - l, m + l, 0.0, z1, -0.36, BOIS); R.bande(m - 0.03, m + 0.03, 0.0, 2.8, -0.33, NOIR); R.bande(m - l, m + l, 2.8, 2.94, -0.33, NOIR); F(m - l - 0.25, m + l + 0.25, z1 + 0.12, z1 + 0.4, 0.3, k)
        else: R.pierre(m - l, m + l, 0.0, z0); R.croisee(m - l, m + l, z0, z1, 0.36, j * 3); F(m - l - 0.12, m + l + 0.12, z0 - 0.16, z0, 0.12, k, 'h')
        s = m + l
    R.pierre(s, L, 0.0, zb); F(0.0, L, 0.0, 0.7, 0.1, o, 'hj'); balcon(R, 0.0, L, zb + 0.24, 1.0, [w * j + v for j in range(1, n) for v in ((-0.42, 0.42) if riche else (0.0,))], k, o, 0)
    # --- balustrade de pierre : dés au droit des pilastres, balustres plats
    z = zb + 0.24; F(0.0, L, z + 0.78, z + 0.94, 0.95, k, 'bh', fond=0.68)
    for j in range(n + 1): s = min(L - 0.3, max(0.3, w * j)); F(s - 0.3, s + 0.3, z, z + 0.78, 0.92, c, 'j', fond=0.7)
    for j in range(n):
        q = 5 if riche else 0
        for i in range(q): s = w * j + 0.3 + (w - 0.6) * (i + 0.5) / q; R.bande(s - 0.1, s + 0.1, z, z + 0.78, 0.84, k)
        if not q: R.bande(w * j + 0.3, w * (j + 1) - 0.3, z, z + 0.78, 0.84, o)
    # --- étage noble : baies de 2,3 m à arc, pilastres
    zs, r = 10.9 * e, 1.15; zh = 13.6 * e; etage(R, 0.0, L, zb, zs, C, r, z, zs, c, 0.4, 1); s = 0.0
    for m in C:
        # le mur au-dessus de la naissance suit l'arc
        q = [(m - r * math.cos(math.pi * i / 6), zs + r * math.sin(math.pi * i / 6)) for i in range(7)]; R.bande(s, m - r, zs, zh, 0.0, c); s = m + r; R.forme(q, -0.38, (78, 88, 98))
        for (a, y0), (b, y1) in zip(q, q[1:]): R.forme([(a, y0), (b, y1), (b, zh), (a, zh)], 0.0, c)
        R.arc(m, zs, r, r + 0.24, 0.07, k, n=6, r0=0.45 if riche else 0.0); F(m - 0.2, m + 0.2, zs + r - 0.05, zs + r + 0.55, 0.2, k, 'bj'); R.bande(m - 0.05, m + 0.05, zs, zs + r, -0.34, k)
    R.bande(s, L, zs, zh, 0.0, c)
    for j in range(n + 1): s = min(L - 0.42, max(0.42, w * j)); F(s - 0.42, s + 0.42, z, zh - 0.5, 0.2, k, 'j'); F(s - 0.52, s + 0.52, zh - 0.5, zh, 0.3, k)
    F(0.0, L, zh, zh + 0.35, 0.24, k); R.bande(0.0, L, zh + 0.35, zh + 0.95, 0.05, c); corniche(R, 0.0, L, zh + 0.95, 0.6, 0.7, k, o); y = zh + 1.55
    etage(R, 0.0, L, y, 18.9 * e, C, 0.75, y + 0.75, 18.0 * e, c, 0.26 if riche else 0.0, 6); cadres(R, C, 0.75, y + 0.75, 18.0 * e, k, appui=False) if riche else None; corniche(R, 0.0, L, 18.9 * e, 0.8, 1.0, k, o)
    etage(R, 0.0, L, 18.9 * e + 0.8, H - 0.02, C, 0.6, 20.8 * e, 22.6 * e, c, 0.0, 9); F(0.0, L, H - 0.4, H + 0.02, 0.4, k, 'bhj')


class Est:
    """Les quatre édifices. Un front des boulevards est repris dès qu'il est dessiné (`front`), une rue de côté après sa mise à la hauteur du relevé (`cote`)."""
    def __init__(self, B): self.B, self.vus = B, set()

    def poser(self, nom, f, g, avant, a, b, bas, haut, fond=30.0):
        """Ôte la maison ordinaire entre `a` et `b`, de `bas` à `haut` et sur `fond` mètres, puis dessine `f` à sa place."""
        FA, V = self.B.FA, self.B.V; l = math.dist(g[:2], g[2:4]); P = lambda s: (g[0] + (g[2] - g[0]) * s / l, g[1] + (g[3] - g[1]) * s / l); tri = lambda: V.tri() + sum(m.tri() for m in HA.mailles(FA))
        n = tri(); evider(FA, avant, g, a, b, haut, bas, fond); m = tri(); f(Ruban(V, FA, [P(a), P(b)])); self.vus.add(nom); print('notables_montmartre_est : %s, %d triangles, %d ôtés' % (nom, tri() - m, n - m))

    def front(self, g, avant, y, m, commerces):
        """`y` : l'y de marche du début du front ; `m` : ses maisons ; `commerces` : les places gardées."""
        haut = lambda s: next(q[2] for q in m if q[0] <= s <= q[1]); libre = lambda a, b: next(((max(u - a, 0.0), min(v - a, b - a)) for u, v, *_ in commerces if a < (u + v) / 2 < b), (0.0, 0.0)); ici = lambda k: math.dist(g[:2], RIVES[k]) < 0.2
        if ici('MN'): a, b = MERCY[0] - y, MERCY[1] - y; bas = next(h for u, v, h, _ in self.B.FA.vides if a < (u + v) / 2 < b); self.poser('hôtel de Mercy-Argenteau', lambda R: mercy(R, HAUT_MERCY, libre(a, b), bas), g, avant, a, b, 0.0, 99.0)
        elif ici('IS'): a, b = y - BUREAUX[1], y - BUREAUX[0]; self.poser('bureaux des Italiens', lambda R: bureaux(R, haut((a + b) / 2)), g, avant, a, b, H_VIT, 99.0)
        elif ici('HN'):
            u, fin = -COIN[0], math.dist(g[:2], g[2:4]); L = fin - COIN[1]; H = haut(L / 2); bas = next(h for a, b, h, _ in self.B.FA.vides if u < (a + b) / 2 < L); evider(self.B.FA, avant, g, L, fin, H + 0.05, H_VIT, 8.0); self.poser('2 boulevard Haussmann', lambda R: haussmann(R, H, libre(u, L), bas), g, avant, u, L, 0.0, H + 0.05, 8.0)
            tri = lambda: self.B.V.tri() + sum(m.tri() for m in HA.mailles(self.B.FA)); n = tri(); [rotonde(self.B.V, self.B.FA, *q[:3], math.radians(q[3]), math.radians(q[4]), H) for q in ROTONDES]; print('notables_montmartre_est : rotondes, %d triangles' % (tri() - n))

    def cote(self, g, avant, haut):
        """Un mur de rue de côté : un flanc de l'opéra, ou la part d'un mur que couvre une rotonde."""
        L = math.dist(g[:2], g[2:4]); t = ((g[2] - g[0]) / L, (g[3] - g[1]) / L)
        for nom, (p, a, b, n) in OPERA.items():
            if math.dist(g[:2], p) < 0.2: H = haut((a + b) / 2); self.poser('Opéra-Comique, rue ' + nom, lambda R: opera(R, H, n, nom == 'marivaux'), g, avant, a, b, 0.0, H + 0.05, 8.0)
        for x, y, r, *_ in ROTONDES:
            s = (x - g[0]) * t[0] + (y - g[1]) * t[1]; d = abs((x - g[0]) * t[1] - (y - g[1]) * t[0]); q = math.sqrt(max(0.0, (r - 0.1) ** 2 - d * d))
            if min(L, s + q) - max(0.0, s - q) > 0.05: evider(self.B.FA, avant, g, max(0.0, s - q), min(L, s + q), 99.0, H_VIT, 5.0, True)

    def verifier(self):
        if len(self.vus) != 5: raise SystemExit('notables_montmartre_est : un front est introuvable au relevé ; dessinés : ' + ', '.join(sorted(self.vus)))
