"""Pièces d'un jardin (sorties des Tuileries en T363) : volumes de pierre et de bois, murs de terrasse à balustres, plates-bandes, bassins
à margelle et jet, buvettes. Le dessin et le solide se posent ensemble. `T` : pierre, `F` : bois et fonte (`Volumes`), `G` : feuillage
découpé (`zones_tuileries_feuil.Feuillage`)."""
import math

import numpy as np
from PIL import Image, ImageDraw

from zones_tuileries_feuil import PAV, PAV_FOND, PAV_FOND_A, PAV_H, PAV_L, PAV_LA, uv
from repere import aire_s, bandes, net
from zones_outils import SH, VERS_SOLEIL, Maille, Relief, lin

PIERRE, PIERRE_B, SOCLE, BALUSTRE = (200, 197, 186), (210, 207, 197), (180, 177, 166), (170, 166, 154)
MARBRE, GRAVIER, TERRE, HERBE = (214, 208, 196), (240, 226, 184), (224, 198, 150), (172, 190, 98)
PAVE, FONTE, VERT, VERT_B = (176, 177, 174), (59, 74, 71), (124, 172, 62), (70, 100, 62)
HAIE, ZINC, VITRE, BOIS, KIOSQUE = (72, 94, 46), (150, 148, 142), (44, 52, 58), (104, 90, 72), (66, 98, 78)

H_PAR = 0.9                                         # parapet à balustres
# gain d'une face verticale à l'ombre (T271) : le gravier clair lui renvoie une lumière chaude ; `RENVOI_TOURNE` : le même, modéré, pour
# un modèle d'instances, dont chaque copie est tournée autrement et dont on ne sait donc pas quelle face est à l'ombre
RENVOI, RENVOI_TOURNE = (2.35, 1.72, 0.95), (1.3, 1.1, 0.85)


class Volumes(Relief):
    """Volumes du jardin : pas d'ombre portée cuite sur eux (leurs occulteurs en bandes les ombreraient eux-mêmes). Une face
    verticale qui tourne le dos au soleil est réchauffée et éclaircie : le gravier clair lui renvoie sa lumière, et sans cela
    la pierre à l'ombre tirait sur l'ardoise."""
    def __init__(self, local=False, rv=RENVOI): super().__init__(None); self.local, self.rv = local, rv         # local : couleurs brutes, le renvoi est posé par `cuire` une fois la pose connue

    def plan(self, pts, c, vers=None, k=1.0):
        a, b, d = pts[0], pts[1], pts[2]
        u = [b[i] - a[i] for i in range(3)]; v = [d[i] - a[i] for i in range(3)]
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); m = math.sqrt(sum(q * q for q in n)) or 1.0
        if vers is not None and sum(n[i] * vers[i] for i in range(3)) < 0: m = -m
        nl = sum(n[i] / m * VERS_SOLEIL[i] for i in range(3))
        if not self.local and nl < 0.05 and abs(n[2] / m) < 0.5:
            c = [x * f * k for x, f in zip(lin(c) if not isinstance(c, list) else c, self.rv)]; k = 1.0
        super().plan(pts, c, vers, k)


def mur_balustre(T, G, a, b, n, za, zb, parapet=True):
    """Mur de a à b (normale n vers le jardin), haut de za en a et zb en b ; socle, corps, parapet à panneaux."""
    L = math.dist(a, b)
    if L < 0.05: return
    Pt = lambda s, z, dn=0.0: (a[0] + (b[0] - a[0]) * s / L + n[0] * dn, a[1] + (b[1] - a[1]) * s / L + n[1] * dn, z)
    Z = lambda s: za + (zb - za) * s / L
    G.mur(a, b, n, za, zb)
    if min(za, zb) > 1.5:                                                     # pilastres plats tous les 9 m, en relief
        t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        for i in range(1, int(L / 9.0) + 1 if L > 12 else 0):
            s0 = L * i / (int(L / 9.0) + 1); h = Z(s0) - 0.06
            T.plan([Pt(s0 - 0.32, 0, 0.09), Pt(s0 + 0.32, 0, 0.09), Pt(s0 + 0.32, h, 0.09), Pt(s0 - 0.32, h, 0.09)], PIERRE_B, n, 0.97)
            for e in (-1, 1): T.plan([Pt(s0 + 0.32 * e, 0, 0), Pt(s0 + 0.32 * e, 0, 0.09), Pt(s0 + 0.32 * e, h, 0.09), Pt(s0 + 0.32 * e, h, 0)], PIERRE_B, (t[0] * e, t[1] * e, 0), 0.9)
    if min(za, zb) > 0.6:                                                     # cordon sous la balustrade
        T.plan([Pt(0, za - 0.16), Pt(L, zb - 0.16), Pt(L, zb - 0.04, 0.11), Pt(0, za - 0.04, 0.11)], PIERRE_B, (n[0], n[1], -1), 0.8)
        T.plan([Pt(0, za - 0.04, 0.11), Pt(L, zb - 0.04, 0.11), Pt(L, zb + 0.05, 0.11), Pt(0, za + 0.05, 0.11)], PIERRE_B, n, 1.03)
        T.plan([Pt(0, za + 0.05, 0.11), Pt(L, zb + 0.05, 0.11), Pt(L, zb + 0.05, 0), Pt(0, za + 0.05, 0)], PIERRE_B, (0, 0, 1))
    if not parapet: return
    T.plan([Pt(0, za + H_PAR - 0.16, 0.08), Pt(L, zb + H_PAR - 0.16, 0.08), Pt(L, zb + H_PAR, 0.08), Pt(0, za + H_PAR, 0.08)], PIERRE_B, n)
    T.plan([Pt(0, za + H_PAR, 0.08), Pt(L, zb + H_PAR, 0.08), Pt(L, zb + H_PAR, -0.3), Pt(0, za + H_PAR, -0.3)], PIERRE_B, (0, 0, 1))


def buis(G, a, b, e, h, bouts=''):
    G.haie(a, b, e, h); L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (u[1], -u[0])
    for p, sg, c in ((a, -1, 'a'), (b, 1, 'b')):
        if c in bouts: G.bande((p[0] + n[0] * e, p[1] + n[1] * e), (p[0] - n[0] * e, p[1] - n[1] * e), 0, h, 'haie', [0.8, 0.8, 0.7], (u[0] * sg, u[1] * sg, 0))


class Bassins:
    """Plans d'eau : margelle dans `T` (pierre), eau et jet dans deux mailles. `bords` : contours extérieurs, `plans` : (contour, centre, niveau)
    de chaque plan d'eau, sous lequel le sol est percé (sol_jardin.py)."""
    def __init__(self, T, solide):
        self.T, self.solide, self.eau, self.jet, self.bords, self.plans = T, solide, Maille({'position': 3, 'normal': 3, 'uv': 2}), Maille({'position': 3, 'uv': 2}), [], []

    def bassin(self, poly, h, large, creux):
        """Margelle moulurée (socle, bandeau, dessus, nez, paroi mouillée) et plan d'eau à `creux` m sous le dessus. Rend le contour
        extérieur et le niveau de l'eau. Une bande plus sombre le long du bord (le reflet des arbres), essayée en dents puis en ligne
        ondulée sur un second matériau, se lisait comme une marche : le matériau de l'eau n'a pas de couleur par sommet pour un dégradé."""
        poly = net(poly); cx, cy = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
        dec = lambda e: [(cx + (x - cx) * (1 + e / math.dist((x, y), (cx, cy))), cy + (y - cy) * (1 + e / math.dist((x, y), (cx, cy)))) for x, y in poly]
        # profil du dehors vers l'eau : (retrait, hauteur), puis par face (teinte, éclat, sens radial de la normale, part verticale)
        prof = [(large + 0.07, 0.0), (large + 0.07, h * 0.4), (large, h * 0.48), (large, h - 0.035), (large - 0.05, h), (0.1, h), (0.0, h - 0.05), (0.0, h - creux)]
        faces = [(SOCLE, 1.0, 1, 0), (PIERRE, 1.0, 1, 1), (PIERRE_B, 0.96, 1, 0), (PIERRE_B, 1.04, 1, 1), (PIERRE_B, 1.0, 0, 1), (PIERRE_B, 0.92, -1, 1), ((104, 104, 90), 1.0, -1, 0)]
        ann = [dec(e) for e, _ in prof]; ext = ann[0]; zw = h - creux + 0.01; uv = lambda p: (p[0] / 9.7, p[1] / 9.7)
        for i in range(len(poly)):
            j = (i + 1) % len(poly); nx, ny = (ext[i][0] + ext[j][0]) / 2 - cx, (ext[i][1] + ext[j][1]) / 2 - cy
            for k, (c, e, sr, sz) in enumerate(faces):
                z0, z1 = prof[k][1], prof[k + 1][1]
                self.T.plan([(*ann[k][i], z0), (*ann[k][j], z0), (*ann[k + 1][j], z1), (*ann[k + 1][i], z1)], c, (nx * sr, ny * sr, sz * math.hypot(nx, ny)), e)
        for a, b in zip(poly, poly[1:] + poly[:1]): self.eau.face([(cx, cy, zw), (*a, zw), (*b, zw)], (0, 0, 1), uv=[uv((cx, cy)), uv(a), uv(b)])
        self.bords.append(ext); self.plans.append((poly, (cx, cy), zw))
        return ext, (cx, cy, zw)
    def jet_eau(self, cx, cy, zw, haut):
        """Jet du grand bassin, sur le matériau des nappes des fontaines (texture de filets qui défile) : colonne qui monte, gerbe
        qui retombe en cloche, couronne d'écume au pied. Sommets à la main : ce matériau n'a ni normale ni couleur."""
        def anneau(rayon, z, n): return [(cx + rayon * math.cos(2 * math.pi * q / n), cy + rayon * math.sin(2 * math.pi * q / n), z) for q in range(n + 1)]
        def ruban(A, B, va, vb, u1):
            n = len(A) - 1; k = self.jet.n()
            for q in range(n + 1):
                for p, v in ((A[q], va), (B[q], vb)): self.jet.a['position'] += [p[0], p[2], -p[1]]; self.jet.a['uv'] += [u1 * q / n, v]
            for q in range(n): self.jet.idx += [k + 2 * q, k + 2 * q + 2, k + 2 * q + 3, k + 2 * q, k + 2 * q + 3, k + 2 * q + 1]
        # la colonne monte (v croît vers le haut), la cloche retombe (v croît vers le bas : le sens des nappes des fontaines)
        ruban(anneau(0.11, zw, 6), anneau(0.2, haut * 0.82, 6), zw / 2.6, haut * 0.82 / 2.6, 0.23); ruban(anneau(0.2, haut * 0.82, 6), anneau(0.55, haut, 6), haut * 0.82 / 2.6, haut / 2.6, 0.23)
        prof = [(0.55, haut), (1.0, haut * 0.9), (1.4, haut * 0.62), (1.7, haut * 0.3), (1.9, zw)]
        for (ra, za), (rb, zb) in zip(prof, prof[1:]): ruban(anneau(ra, za, 8), anneau(rb, zb, 8), (haut - za) / 2.6, (haut - zb) / 2.6, 0.67)
        ruban(anneau(1.3, zw + 0.02, 8), anneau(3.0, zw + 0.02, 8), 0.0, 0.6, 0.67)

    def clore(self, ext, z, prof):
        """Solides d'un bassin, au contour extérieur de sa margelle (T283) : une boîte tournée par pan, posée contre lui vers le dedans,
        et des bandes droites pour le cœur. Trois boîtes droites laissaient 252 m² d'eau de l'octogone à portée de pied."""
        s = 1 if aire_s(ext) > 0 else -1
        for a, b in zip(ext, ext[1:] + ext[:1]):
            L = math.dist(a, b)
            if L < 0.05: continue
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nx, ny = -uy * s, ux * s
            self.solide((a[0] + b[0]) / 2 + nx * prof / 2, (a[1] + b[1]) / 2 + ny * prof / 2, L / 2, prof / 2, 'zone-bassin', z, ux, uy)
        for xm, u, v in bandes(ext, 2.0, min(p[0] for p in ext) + prof - 0.2, max(p[0] for p in ext) - prof + 0.2):
            if v - u > 2 * prof: self.solide(xm, (u + v) / 2, 1.0, (v - u) / 2 - prof + 0.2, 'zone-bassin', z)


def buvette(F, solide, x0, y0, x1, y1, vers, raye=False, libre=None):
    """Pavillon de bois vert : soubassement, poteaux d'angle, couvre-joints, corniche, toit de zinc débordant à lanterneau,
    comptoir sous son auvent ; devant une buvette (`raye` faux), trois parasols et leurs tables, là où `libre(x, y)`. Rend les ombres au sol et les places prises par les tables."""
    ombres, places = [], []
    xm, ym = (x0 + x1) / 2, (y0 + y1) / 2; clair, fonce = (92, 128, 102), (48, 74, 60)
    F.bloc(x0 - 0.06, y0 - 0.06, x1 + 0.06, y1 + 0.06, 0, 0.35, fonce, 'hsnoe'); F.bloc(x0, y0, x1, y1, 0.35, 2.55, KIOSQUE, 'snoe')
    F.bloc(x0 - 0.12, y0 - 0.12, x1 + 0.12, y1 + 0.12, 2.55, 2.8, clair, 'bsnoe')
    for x, y in ((x0, y0), (x0, y1), (x1, y0), (x1, y1)): F.bloc(x - 0.1, y - 0.1, x + 0.1, y + 0.1, 0.35, 2.55, clair, 'snoe')
    nx, ny = max(1, round((x1 - x0) / 1.25)), max(1, round((y1 - y0) / 1.25))
    for i in range(1, nx):                                                    # couvre-joints verticaux sur les quatre faces
        x = x0 + (x1 - x0) * i / nx
        F.bloc(x - 0.04, y0 - 0.035, x + 0.04, y0, 0.35, 2.55, clair, 's'); F.bloc(x - 0.04, y1, x + 0.04, y1 + 0.035, 0.35, 2.55, clair, 'n')
    for i in range(1, ny):
        y = y0 + (y1 - y0) * i / ny
        F.bloc(x0 - 0.035, y - 0.04, x0, y + 0.04, 0.35, 2.55, clair, 'o'); F.bloc(x1, y - 0.04, x1 + 0.035, y + 0.04, 0.35, 2.55, clair, 'e')
    rk = np.random.RandomState(abs(round(x0 * 10)))                                # un tirage à part : le semis des chaises ne dépend pas des volets
    # entre les couvre-joints : panneau plein en bas, volet à lames ou vitre en haut, chacun avec l'ombre de son cadre
    for (ax, ay), (bx, by), nb_, (n0_, n1_) in (((x0, y0), (x1, y0), nx, (0, -1)), ((x1, y0), (x1, y1), ny, (1, 0)), ((x1, y1), (x0, y1), nx, (0, 1)), ((x0, y1), (x0, y0), ny, (-1, 0))):
        pt = lambda t, z: (ax + (bx - ax) * t + n0_ * 0.012, ay + (by - ay) * t + n1_ * 0.012, z); m_ = 0.13 / nb_
        rect = lambda ta, tb, za, zb, c, k=1.0: F.plan([tuple(v + (0.01 * w if zb - za < 0.1 else 0) for v, w in zip(pt(t, z), (n0_, n1_, 0))) for t, z in ((ta, za), (tb, za), (tb, zb), (ta, zb))], c, (n0_, n1_, 0), k)
        for i in range(nb_):
            ta, tb = i / nb_ + m_, (i + 1) / nb_ - m_; rect(ta, tb, 0.5, 1.14, (80, 114, 90), 0.94 + 0.12 * rk.rand())
            if i % 3 == 1: rect(ta, tb, 1.3, 2.4, (70, 84, 92), 0.9 + 0.3 * rk.rand()); rect(ta, tb, 1.84, 1.88, clair)
            else:
                rect(ta, tb, 1.3, 2.4, (84, 120, 96), 0.94 + 0.12 * rk.rand())
                for q in range(3): rect(ta, tb, 1.52 + q * 0.29, 1.61 + q * 0.29, (40, 60, 48))
    # toit : dalle débordante, quatre pans, lanterneau
    d0, zt = 0.75, 2.8; e = min(x1 - x0, y1 - y0) / 2 + d0 - 0.35
    F.bloc(x0 - d0, y0 - d0, x1 + d0, y1 + d0, zt, zt + 0.09, ZINC, 'bsnoe', 0.92)
    A = [(x0 - d0, y0 - d0), (x1 + d0, y0 - d0), (x1 + d0, y1 + d0), (x0 - d0, y1 + d0)]; B = [(x0 - d0 + e, y0 - d0 + e), (x1 + d0 - e, y0 - d0 + e), (x1 + d0 - e, y1 + d0 - e), (x0 - d0 + e, y1 + d0 - e)]
    hz = min(1.3, e * 0.55)
    for i, n in enumerate(((0, -1, 1.2), (1, 0, 1.2), (0, 1, 1.2), (-1, 0, 1.2))):
        j = (i + 1) % 4; F.plan([(*A[i], zt + 0.09), (*A[j], zt + 0.09), (*B[j], zt + 0.09 + hz), (*B[i], zt + 0.09 + hz)], ZINC, n, 1.0 + 0.05 * (i % 2))
    F.bloc(B[0][0] - 0.02, B[0][1] - 0.02, B[2][0] + 0.02, B[2][1] + 0.02, zt + 0.09 + hz, zt + 0.3 + hz, fonce, 'snoe'); F.bloc(B[0][0] - 0.12, B[0][1] - 0.12, B[2][0] + 0.12, B[2][1] + 0.12, zt + 0.3 + hz, zt + 0.36 + hz, ZINC, 'hbsnoe')
    # comptoir : ouverture sombre, tablette, auvent rayé (dessus et dessous) et son lambrequin
    ya = y1 if vers > 0 else y0; xa, xb = x0 + 0.45, x1 - 0.45
    F.plan([(xa, ya + vers * 0.02, 1.08), (xb, ya + vers * 0.02, 1.08), (xb, ya + vers * 0.02, 2.25), (xa, ya + vers * 0.02, 2.25)], (26, 30, 30), (0, vers, 0))
    F.bloc(xa - 0.1, min(ya, ya + vers * 0.34), xb + 0.1, max(ya, ya + vers * 0.34), 1.0, 1.07, clair, 'hbsnoe')
    nb = max(4, round((x1 - x0) / 0.55)); toiles = ((226, 222, 208), (74, 112, 86)) if raye else ((150, 46, 40), (168, 56, 46))
    for i in range(nb):
        ua, ub = x0 + (x1 - x0) * i / nb, x0 + (x1 - x0) * (i + 1) / nb; c = toiles[i % 2]; yb = ya + vers * 1.15
        F.plan([(ua, ya, 2.62), (ub, ya, 2.62), (ub, yb, 2.2), (ua, yb, 2.2)], c, (0, vers, 2))
        F.plan([(ua, ya, 2.6), (ub, ya, 2.6), (ub, yb, 2.18), (ua, yb, 2.18)], c, (0, -vers, -2), 0.6)
        F.plan([(ua, yb, 2.2), (ub, yb, 2.2), (ub, yb, 2.03), (ua, yb, 2.03)], c, (0, vers, 0), 0.9)
    # T287 : le solide prend la tablette du comptoir (34 cm à 1 m du sol : un marcheur appuyé au kiosque l'avait dans le ventre)
    solide(xm, ym + vers * 0.17, (x1 - x0) / 2, (y1 - y0) / 2 + 0.17, 'zone-kiosque', 3.0); ombres.append(('b', xm, ym, (x1 - x0) / 2 + 0.7, (y1 - y0) / 2 + 0.7, 2.9, 0.88))
    if raye: return ombres, places
    for k, dx in enumerate((-2.5, 0.0, 2.5)):
        x, y = xm + dx, ya + vers * 3.0
        if libre and not libre(x, y): continue
        c = ((176, 50, 44), (232, 226, 212))[k % 2]
        F.prisme(x, y, 0.03, 0.03, 0, 2.5, 3, FONTE); F.prisme(x, y, 1.35, 0.0, 2.12, 2.55, 8, c, rot=0.39); F.prisme(x, y, 0.0, 1.35, 2.11, 2.12, 8, c)
        F.prisme(x, y, 0.42, 0.42, 0.71, 0.74, 6, (72, 104, 82), True); F.prisme(x, y, 0.2, 0.03, 0, 0.71, 3, FONTE)
        solide(x, y, 0.42, 0.42, 'zone-table', 0.75); places.append((x, y, 0.5)); ombres.append(('d', x + SH[0] * SH[2] * 2.2, y + SH[1] * SH[2] * 2.2, 1.3, 0.75))
    return ombres, places


def haie_basse(G, solide, segs, ferme, e=0.45, h=0.8):
    """Haie basse le long de segments jointifs (`ferme` : le dernier rejoint le premier), un solide tourné par segment."""
    # T283 : un solide par segment, les courts compris et un peu allongés (les contours courbes du parterre nord, en segments
    # de moins de 1,5 m, n'en avaient pas : on entrait dans le massif). Chaque flanc est prolongé jusqu'à l'onglet avec son voisin :
    # coupés d'équerre, deux segments qui tournent laissaient voir le gravier par une fente claire du côté extérieur.
    segs = [q for q in segs if math.dist(*q) > 0.05]; dirs = [((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)) for a, b in segs]
    def onglet(i, j):
        if not (ferme or (0 <= i and j < len(segs))): return 0.0
        u, v = dirs[i % len(segs)], dirs[j % len(segs)]; t = math.acos(max(-1.0, min(1.0, u[0] * v[0] + u[1] * v[1])))
        return min(e, e * math.tan(t / 2))
    for i, (a, b) in enumerate(segs):
        L = math.dist(a, b); u = dirs[i]; ea, eb = onglet(i - 1, i), onglet(i, i + 1)
        solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2 + (0.3 if L <= 1.5 else 0.0), e, 'zone-haie', h, u[0], u[1])
        G.haie((a[0] - u[0] * ea, a[1] - u[1] * ea), (b[0] + u[0] * eb, b[1] + u[1] * eb), e, h)


ARC_L, ARC_H, ARC_M = 256, 64, 1.25                                             # feuille des arceaux : largeur et hauteur en pixels, quatre arceaux


def feuille_arceaux():
    """B909 : les arceaux seuls, en octets nus, pour la matière mélangée `grille-fer`. Sur la feuille des feuillages (un pixel par centimètre, coupée à
    0,5), leur tube de 2,6 cm crénelait, puis tombait en tirets : dès 6 m quand la finesse baisse, vers 25 m sinon. Tube de 3 cm ici : fondu, il pâlit au loin. Bords haut et bas vides : la répétition ne tire pas de voile au-dessus."""
    K = 6; vert = (62, 92, 60); im = Image.new('RGBA', (ARC_L * K, ARC_H * K), (*vert, 0)); d = ImageDraw.Draw(im); pas = ARC_L / 4; e = 6
    for i in range(-2, 5): d.arc([i * pas * K, 3 * K, (i + 1.5) * pas * K, ARC_H * 1.9 * K], 180, 360, fill=(*vert, 255), width=e * K)
    d.rectangle([0, (ARC_H - 18) * K, ARC_L * K, (ARC_H - 14) * K], fill=(*vert, 255)); d.rectangle([0, (ARC_H - 2) * K, ARC_L * K, ARC_H * K], fill=(*vert, 0))
    a = np.asarray(im.resize((ARC_L, ARC_H), Image.BOX)).copy(); a[..., :3] = vert; return a.tobytes()


class Arceaux(Maille):
    """Arceaux des pelouses : position, normale, uv, comme la grille du jardin de la place (le ton est dans la feuille), deux faces."""
    def __init__(self): super().__init__({'position': 3, 'normal': 3, 'uv': 2})

    def pan(self, a, b, h, n, u0):
        L = math.dist(a, b); U = [(u0 / ARC_M, 1), ((u0 + L) / ARC_M, 1), ((u0 + L) / ARC_M, 0), (u0 / ARC_M, 0)]
        for s in (1, -1): self.face([(*a, 0), (*b, 0), (*b, h), (*a, h)], (n[0] * s, n[1] * s, 0), uv=U)


def arceaux(G, solide, g, porte=3.0, fer=None):
    """Pelouse bordée d'arceaux de fonte verte, ouverts sur `porte` m au milieu des grands côtés ; `fer` : un maillage `Arceaux`, sinon le feuillage découpé."""
    for a, b in G.bordure(g, 'arceaux', 0.32, 0.05, [1.1, 1.15, 1.0], porte=porte, pose=fer and fer.pan):
        L = math.dist(a, b)
        if L > 0.8: solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.04, 'zone-arceaux', 0.32, (b[0] - a[0]) / L, (b[1] - a[1]) / L)


def massif_solide(solide, g):
    """Solide d'un massif de fleurs posé hors d'une pelouse close : son emprise, par bandes d'un mètre au plus."""
    xa, xb = min(p[0] for p in g), max(p[0] for p in g); pas = (xb - xa) / math.ceil(xb - xa)
    for xm, u, v in bandes(g, pas, xa, xb - 1e-6): solide(xm, (u + v) / 2, pas / 2, (v - u) / 2, 'zone-massif', 0.6)


def pan(G, a, b, za, zb, tuile, t0, t1, n, g):
    nl = max(0.0, n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1]); p0, p1 = PAV[tuile]
    c = [g * (0.74 + 0.3 * nl)] * 3 if tuile in ('vitre', 'verriere') else [g * v for v in (0.5 + 0.62 * nl, 0.485 + 0.6 * nl, 0.45 + 0.55 * nl)]
    U = [uv('pavillon', p0 + 1.5, t0), uv('pavillon', p1 - 1.5, t0), uv('pavillon', p1 - 1.5, t1), uv('pavillon', p0 + 1.5, t1)]
    G.face([(*a, za), (*b, za), (*b, zb), (*a, zb)], (*n, 0), uv=U, color=[c] * 4)


def pavillon(T, G, x0, y0, x1, y1, z0=0.0, aveugle=()):
    """Pavillon de pierre (Jeu de Paume, Orangerie), long côté en x, posé à `z0` : 7 m de murs, toit à deux pans jusqu'à 10,8 m.
    T287 : les murs sont des pans de l'atlas découpé (bande `pavillon`, zones_tuileries_feuil.py) : chaque baie est un trou dans le pan de
    façade, et son vitrage un second pan 45 cm derrière, si bien que l'embrasure a une vraie profondeur quand on se déplace. En volumes :
    corniche débordante et son dessous, portiques des petits côtés (poutre, deux paires de colonnes sur leurs dés), frontons à rampants,
    toit de zinc à deux pans et sa verrière. `aveugle` : longs côtés (-1 sud, 1 nord) en arcade pleine."""
    ym, av = (y0 + y1) / 2, 1.25; rb = np.random.RandomState(abs(round(x0))); zm = z0 + PAV_H
    nb = round((x1 - x0 - 1.2) / PAV_L); pas = (x1 - x0 - 1.2) / nb
    for y, sy in ((y0, -1), (y1, 1)):                                         # longs côtés : une travée par baie, pierre nue aux angles
        n = (0, sy); plein = sy in aveugle; yf = y - sy * 0.45
        for xa, xb in ((x0, x0 + 0.6), (x1 - 0.6, x1)): pan(G, (xa, y), (xb, y), z0, zm, 'pierre', 0, 1, n, 1.0)
        for i in range(nb):
            xa = x0 + 0.6 + i * pas; xb = xa + pas; g = 0.96 + 0.08 * rb.rand()
            pan(G, (xa, y), (xb, y), z0, zm, 'travee', 0, 1, n, g)
            if plein: pan(G, (xa, yf), (xb, yf), z0 + PAV_FOND[0], z0 + PAV_FOND[1], 'pierre', PAV_FOND[0] / PAV_H, PAV_FOND[1] / PAV_H, n, 0.7)
            else: pan(G, (xa, yf), (xb, yf), z0 + PAV_FOND[0], z0 + PAV_FOND[1], 'vitre', 0, 1, n, g)
    for x, sx in ((x0, -1), (x1, 1)):                                         # petits côtés : grande arcade vitrée sous un portique
        n = (sx, 0); xf, xe, cote = x - sx * 0.55, x + sx * av, 'o' if sx < 0 else 'e'; ya, yb = ym - PAV_LA / 2, ym + PAV_LA / 2
        pan(G, (x, y0), (x, ya), z0, zm, 'pierre', 0, 1, n, 0.86); pan(G, (x, yb), (x, y1), z0, zm, 'pierre', 0, 1, n, 0.86); pan(G, (x, ya), (x, yb), z0, zm, 'arche', 0, 1, n, 0.86)
        pan(G, (xf, ya), (xf, yb), z0 + PAV_FOND_A[0], z0 + PAV_FOND_A[1], 'verriere', 0, 1, n, 0.95)
        T.bloc(min(x, xe), y0, max(x, xe), y1, z0 + 6.2, zm, PIERRE_B, 'bsn' + cote)
        for s in (-1, 1):
            yc = ym + s * 3.4; xp = sorted((x + sx * 0.3, xe)); T.bloc(xp[0], yc - 1.1, xp[1], yc + 1.1, z0, z0 + 1.2, PIERRE, 'hsn' + cote)
            for dy in (-0.65, 0.65):
                T.prisme(x + sx * 0.78, yc + dy, 0.37, 0.31, z0 + 1.2, z0 + 5.9, 6, PIERRE_B); T.prisme(x + sx * 0.78, yc + dy, 0.31, 0.46, z0 + 5.9, z0 + 6.2, 4, PIERRE_B, rot=math.pi / 4)
        # fronton : tympan, rampants (dessus, face, dessous)
        zb, zh, xr = z0 + 7.35, z0 + 10.75, xe + sx * 0.4; k = (zh - zb) / (ym - y0 + 0.4)
        T.plan([(xe, y0 - 0.4, zb), (xe, y1 + 0.4, zb), (xe, ym, zh)], PIERRE, (sx, 0, 0), 0.96)
        T.plan([(xe + sx * 0.03, y0 + 1.6, zb + 0.32), (xe + sx * 0.03, y1 - 1.6, zb + 0.32), (xe + sx * 0.03, ym, zh - 0.75)], PIERRE, (sx, 0, 0), 0.84)   # creux du tympan
        for s in (-1, 1):
            yr = y0 - 0.4 if s < 0 else y1 + 0.4; yi = yr - s * 0.35 / k
            T.plan([(xe, yr, zb), (xr, yr, zb), (xr, ym, zh), (xe, ym, zh)], PIERRE_B, (0, s, 2.2))
            T.plan([(xr, yr, zb), (xr, ym, zh), (xr, ym, zh - 0.35), (xr, yi, zb)], PIERRE_B, (sx, 0, 0), 1.04)
            T.plan([(xr, yi, zb), (xr, ym, zh - 0.35), (xe, ym, zh - 0.35), (xe, yi, zb)], PIERRE_B, (0, -s, -2.2), 0.8)
    # corniche et son dessous, toit de zinc à deux pans juste sous la ligne des frontons, plat du faîte, verrière
    T.bloc(x0 - av - 0.4, y0 - 0.4, x1 + av + 0.4, y1 + 0.4, zm, z0 + 7.35, PIERRE_B, 'hbsnoe')
    k = 3.4 / (ym - y0 + 0.4); zf = z0 + 10.63 - 1.2 * k
    for s in (-1, 1):
        yr = y0 - 0.4 if s < 0 else y1 + 0.4
        T.plan([(x0 - av, yr, z0 + 7.23), (x1 + av, yr, z0 + 7.23), (x1 + av, ym + s * 1.2, zf), (x0 - av, ym + s * 1.2, zf)], ZINC, (0, s, 2.2), 1.0 if s < 0 else 0.94)
    T.plan([(x0 - av, ym - 1.2, zf), (x1 + av, ym - 1.2, zf), (x1 + av, ym + 1.2, zf), (x0 - av, ym + 1.2, zf)], ZINC, (0, 0, 1), 1.05)
    T.bloc(x0 + 4, ym - 0.95, x1 - 4, ym + 0.95, zf, zf + 0.4, (150, 170, 182), 'hsnoe')
