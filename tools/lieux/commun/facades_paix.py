"""Rue de la Paix, n° 1, 3 et 5 (T739) : trois façades dessinées d'après leur relevé (`docs/details-paix.md`), pièce de `style.facades_propres`
{front: [x, y] du milieu du front, repère du lieu}. Elles prennent les trois premières maisons de ce front ; la
suivante et tout le reste gardent leur dessin. La couleur vient d'une travée peinte par immeuble (`facades_paix_atlas.py`) ; le creux des
fenêtres, les encadrements, frontons, balcons, consoles, corniches, stores, la marquise et les cariatides sont en vraie géométrie.
Deux appels de dessin : la pierre (`t38-vitres`) et le fer (`grille-fer`). Les façades tournent le dos au soleil de l'après-midi : toutes
les faces portent la normale du mur, et c'est le nuancier de la feuille qui dit le dessus, les flancs et le dessous."""
import math

import facades_paix_atlas as AT
from facades_paix_atlas import NIV1, NIV3, NIV5, P1, P3, P5, PIECES
from zones_outils import Maille

CREUX, CREUX_BAS = 0.35, 0.42                                                     # fond des fenêtres, fond des portes et des vitrines (m derrière le nu)
MAISONS = ((0.0, 21.571), (21.571, 37.72), (37.72, 53.961))                       # n° 1, 3, 5, le long du front, du sud au nord


class Pierre(Maille):
    """Le maillage des façades : un point est (long du mur, avancée devant le nu, hauteur)."""
    def __init__(self, g):
        super().__init__({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}); x0, y0, x1, y1, nx, ny = g[:6]; l = math.dist((x0, y0), (x1, y1))
        self.o, self.t, self.N = (x0, y0), ((x1 - x0) / l, (y1 - y0) / l), (nx, ny)

    def p(self, s, a, z): return (self.o[0] + self.t[0] * s + self.N[0] * a, self.o[1] + self.t[1] * s + self.N[1] * a, z)

    def dir(self, s, a, z): return (self.t[0] * s + self.N[0] * a, self.t[1] * s + self.N[1] * a, z)

    def pan(self, Q, vers, uvs):
        """Un polygone convexe tourné vers `vers` ; sa normale est celle du mur."""
        n = self.n(); self.face([self.p(*q) for q in Q], self.dir(*vers), uv=uvs); self.a['normal'][n * 3:] = [self.N[0], 0.0, -self.N[1]] * len(Q)

    def teinte(self, Q, mat, face, vers=None):
        """Un polygone d'une case du nuancier."""
        self.pan(Q, vers or {'dessus': (0, 0, 1), 'face': (0, 1, 0), 'clair': (-1, 0, 0), 'sombre': (1, 0, 0), 'dessous': (0, 0, -1)}[face], [AT.case(mat, face)] * len(Q))

    def morceau(self, nom, x0, pts, a, dx=0.0):
        """Un polygone du mur [(s, z)], à `a` mètres du nu, qui lit la pièce `nom` à sa place (x0 : où elle commence)."""
        self.pan([(s, a, z) for s, z in pts], (0, 1, 0), [AT.uv(nom, s - x0 + dx, z) for s, z in pts])

    def rect(self, nom, x0, sa, sb, za, zb, a=0.0):
        if sb - sa > 1e-3 and zb - za > 1e-3: self.morceau(nom, x0, [(sa, za), (sb, za), (sb, zb), (sa, zb)], a)

    def image(self, nom, sa, sb, za, zb, a, miroir=False):
        """La pièce entière, tendue sur le cadre."""
        _, _, l, h, _, z0 = PIECES[nom]; u, v = (l, 0) if miroir else (0, l); self.pan([(sa, a, za), (sb, a, za), (sb, a, zb), (sa, a, zb)], (0, 1, 0), [AT.uv(nom, x, z) for x, z in ((u, z0), (v, z0), (v, z0 + h), (u, z0 + h))])

    def nappe(self, nom, sa, sb, za, zb, a=0.0):
        """Pierre qui se répète : coupée à chaque tour de sa pièce, dans les deux sens."""
        _, _, l, h, _, _ = PIECES[nom]; couper = lambda u, v, p: sorted({u, v, *[k * p for k in range(int(u // p) + 1, int(v // p) + 1) if u + 1e-3 < k * p < v - 1e-3]})
        if sb - sa < 1e-3: return
        for s, t in zip(couper(sa, sb, l), couper(sa, sb, l)[1:]):
            for y, w in zip(couper(za, zb, h), couper(za, zb, h)[1:]): ds, dz = math.floor((s + t) / 2 / l) * l, math.floor((y + w) / 2 / h) * h; self.pan([(s, a, y), (t, a, y), (t, a, w), (s, a, w)], (0, 1, 0), [AT.uv(nom, u - ds, v - dz) for u, v in ((s, y), (t, y), (t, w), (s, w))])

    def trumeau(self, nom, m, sa, sb, za, zb):
        """Mur plein pris dans une travée : ses deux bords, larges de `m`, à la suite ; les assises tombent en face de celles des voisines."""
        l = PIECES[nom][2]; s, k = sa, 0
        while s < sb - 1e-3: t = min(sb, s + m); self.rect(nom, s - (0 if k % 2 else l - m), s, t, za, zb); s = t; k += 1

    def boite(self, sa, sb, a0, a1, za, zb, mat, faces='dfgeb'):
        """Volume posé sur le mur : d dessus, f face, g flanc clair (sud), e flanc sombre, b dessous ."""
        if 'f' in faces: self.teinte([(sa, a1, za), (sb, a1, za), (sb, a1, zb), (sa, a1, zb)], mat, 'face')
        if 'd' in faces: self.teinte([(sa, a0, zb), (sb, a0, zb), (sb, a1, zb), (sa, a1, zb)], mat, 'dessus')
        if 'b' in faces: self.teinte([(sa, a0, za), (sb, a0, za), (sb, a1, za), (sa, a1, za)], mat, 'dessous')
        for f, s, n in (('g', sa, 'clair'), ('e', sb, 'sombre')):
            if f in faces: self.teinte([(s, a0, za), (s, a1, za), (s, a1, zb), (s, a0, zb)], mat, n)

    def profil(self, sa, sb, P, mat, bouts=(1, 1)):
        """Moulure le long du mur : `P` [(avancée, hauteur)] de bas en haut ; ses bouts fermés jusqu'au nu."""
        for (a, z), (b, w) in zip(P, P[1:]):
            f = 'face' if w - z > abs(b - a) else 'dessous' if b > a else 'dessus'; self.teinte([(sa, a, z), (sb, a, z), (sb, b, w), (sa, b, w)], mat, f, (0, w - z, a - b))
            for s, n, q in ((sa, 'clair', bouts[0]), (sb, 'sombre', bouts[1])):
                if q and w - z > 1e-3 and max(a, b) > 1e-3: self.teinte([(s, 0, z), (s, a, z), (s, b, w), (s, 0, w)] if min(a, b) > 1e-3 else [(s, 0, z), (s, max(a, b), w if b > a else z), (s, 0, w)], mat, n)

    def ebraser(self, pts, a0, a1, mat):
        """Les flancs d'une percée : `pts` [(s, z)] de son bord, dans le sens direct ; clair à droite (il regarde le sud), sombre à gauche."""
        for (s, z), (t, w) in zip(pts, pts[1:]):
            n = (z - w, 0, t - s); l = math.hypot(n[0], n[2]) or 1; k = 2 if n[2] < -0.5 * l else 0 if n[0] < 0 else 1; v0, v1 = AT.ebrasement(mat, 0.0), AT.ebrasement(mat, 1.0)
            y = lambda q: (q[0], q[1] - k * AT.EB[3] / AT.H); self.pan([(s, a0, z), (t, a0, w), (t, a1, w), (s, a1, z)], n, [y(v0), y(v0), y(v1), y(v1)])

    def rond(self, s, a, P, mat, n=6):
        """Pièce tournée devant le mur : `P` [(hauteur, rayon)] ; seules les faces tournées vers la rue."""
        for k in range(n):
            u, v = math.pi * (k / n), math.pi * ((k + 1) / n); m = (u + v) / 2; f = 'sombre' if math.cos(m) > 0.45 else 'clair' if math.cos(m) < -0.45 else 'face'
            for (z, r), (w, q) in zip(P, P[1:]): self.teinte([(s + r * math.cos(u), a + r * math.sin(u), z), (s + r * math.cos(v), a + r * math.sin(v), z), (s + q * math.cos(v), a + q * math.sin(v), w), (s + q * math.cos(u), a + q * math.sin(u), w)], mat, f, (math.cos(m), math.sin(m), 0))


class Fer(Maille):
    """Les garde-corps ajourés, à plat, vus des deux côtés du trottoir : une bande de la feuille par genre."""
    def __init__(self, M): super().__init__({'position': 3, 'normal': 3, 'uv': 2}); self.M = M

    def pan(self, a, b, z0, z1, bande, motif=0.5):
        """De `a` à `b` (long du mur, avancée) ; le motif est resserré pour tomber juste au bout."""
        j = AT.BANDES.index(bande); l = max(1, round(math.dist(a, b) / motif)) * motif / AT.PAS_FER; v = lambda t: 1 - (j + 0.03 + 0.94 * (1 - t)) * AT.HB / AT.HF; q, w = self.M.p(*a, z0), self.M.p(*b, z0)
        n = self.M.dir(0, 1, 0) if abs(b[0] - a[0]) > 0.01 else self.M.dir(-1 if a[0] < self.M.milieu else 1, 0, 0); self.face([q, w, (*w[:2], z1), (*q[:2], z1)], n, uv=[(0, v(0)), (l, v(0)), (l, v(1)), (0, v(1))])

    def verre(self, Q):
        """Une vitre nue, vue du dessus et du dessous."""
        for k in (1, -1): self.face([self.M.p(*q) for q in Q], self.M.dir(0, 0.3 * k, k), uv=[(0.5, AT.HV / 2 / AT.HF)] * len(Q))

    def balcon(self, sa, sb, a, z0, z1, bande, motif=0.5, bouts=(1, 1)):
        self.M.milieu = (sa + sb) / 2; self.pan((sa, a), (sb, a), z0, z1, bande, motif)
        for s, q in ((sa, bouts[0]), (sb, bouts[1])):
            if q: self.pan((s, 0.0), (s, a), z0, z1, bande, motif)


def _tour(sc, w, za, zb, arc, n=8):
    """Le bord d'une baie, du pied droit au pied gauche par le haut."""
    if not arc: return [(sc + w, za), (sc + w, zb), (sc - w, zb), (sc - w, za)]
    return [(sc + w, za), *[(sc + w * math.cos(math.pi * k / n), zb - w + w * math.sin(math.pi * k / n)) for k in range(n + 1)], (sc - w, za)]


def percee(M, nom, x0, sc, w, za, zb, arc, mat, s0, s1, z0, z1, creux=CREUX, fond=None, cadre=0.15, avance=0.075, n=8):
    """Le mur [s0, s1] × [z0, z1] ouvert d'une baie : quatre morceaux de façade, l'encadrement avancé, l'ébrasement, la croisée au fond."""
    zs = zb - w if arc else zb; M.rect(nom, x0, s0, s1, z0, za); M.rect(nom, x0, s0, sc - w, za, zs); M.rect(nom, x0, sc + w, s1, za, zs); T = _tour(sc, w, za, zb, arc, n)
    if arc:
        A_ = T[1:-1]
        for (s, z), (t, y) in zip(A_, A_[1:]): M.morceau(nom, x0, [(s, z), (s, z1), (t, z1), (t, y)], 0.0)
        M.rect(nom, x0, s0, sc - w, zs, z1); M.rect(nom, x0, sc + w, s1, zs, z1)
    else: M.rect(nom, x0, s0, s1, zb, z1)
    M.ebraser(T, avance, -creux, mat); f, dx, mir = fond or (nom, 0.0, False)
    P = [(s, z) for s, z in T]; c = 2 * sc - x0 if mir else 0.0; uvs = [AT.uv(f, (c - s if mir else s - x0) + dx, z) for s, z in P]; M.pan([(s, -creux, z) for s, z in P], (0, 1, 0), uvs)
    if cadre:                                                                    # l'encadrement : sa face relit la façade, son flanc du dehors la referme
        g = w + cadre; E = _tour(sc, g, za, zb + cadre, arc, n)
        for k in range(len(T) - 1):
            Q = [T[k], T[k + 1], E[k + 1], E[k]]; M.morceau(nom, x0, Q, avance); (s, z), (t, y) = E[k], E[k + 1]; v = (y - z, 0, s - t); M.teinte([(s, 0, z), (t, 0, y), (t, avance, y), (s, avance, z)], mat, 'dessus' if v[2] > abs(v[0]) else 'sombre' if v[0] > 0 else 'clair', v)


def console(M, sc, l, za, zb, a, mat):
    """Console galbée sous une dalle : trois pans de face, deux flancs."""
    h = zb - za; P = [(0.0, za), (a * 0.42, za + h * 0.16), (a * 0.6, za + h * 0.55), (a, zb)]; sa, sb = sc - l / 2, sc + l / 2
    for (b, z), (c, w) in zip(P, P[1:]): M.teinte([(sa, b, z), (sb, b, z), (sb, c, w), (sa, c, w)], mat, 'dessous' if b == 0 else 'face', (0, 1, -0.4))
    for s, f in ((sa, 'clair'), (sb, 'sombre')): M.teinte([(s, 0, za), (s, P[1][0], P[1][1]), (s, 0, P[1][1])], mat, f); M.teinte([(s, 0, P[1][1]), (s, *P[1]), (s, *P[2]), (s, 0, P[2][1])], mat, f); M.teinte([(s, 0, P[2][1]), (s, *P[2]), (s, *P[3]), (s, 0, zb)], mat, f)


def fronton(M, sc, w, z, h, mat, piece, x0, a=0.32):
    """Corniche portée par ses deux consoles, tympan en retrait qui relit son cartouche peint, deux rampants."""
    b = w + 0.32; M.boite(sc - b, sc + b, 0, a, z, z + 0.13, mat); M.morceau(piece, x0, [(sc - b + 0.1, z + 0.13), (sc + b - 0.1, z + 0.13), (sc, z + 0.13 + h * 0.86)], 0.12); e = 0.13
    for s in (-1, 1):
        A_, B_ = (sc + s * b, z + 0.13), (sc, z + 0.13 + h); C_, D_ = (sc + s * (b - 0.3), z + 0.13), (sc, z + 0.13 + h - e); Q = [A_, B_, D_, C_]
        M.teinte([(u, a, v) for u, v in Q], mat, 'face'); M.teinte([(A_[0], 0, A_[1]), (A_[0], a, A_[1]), (B_[0], a, B_[1]), (B_[0], 0, B_[1])], mat, 'dessus', (s * 0.4, 0, 1)); M.teinte([(C_[0], 0.12, C_[1]), (C_[0], a, C_[1]), (D_[0], a, D_[1]), (D_[0], 0.12, D_[1])], mat, 'dessous', (-s * 0.4, 0, -1))
        console(M, sc + s * (w + 0.16), 0.15, z - 0.42, z, 0.2, mat)


def etages(M, s0, nb, pas, NIV, pieces, mat, z0, zmax, milieu=(), z_mil=None, sauf=(), rogne={}):
    """Les travées d'un immeuble : la pièce de chacune, ses percées une à une. `milieu` : les travées à la deuxième pièce, `z_mil` : leur pied ;
    `rogne` {travée : où son mur commence au premier rang de fenêtres, une porte en prenant le bord}."""
    for k in range(nb):
        x0 = s0 + k * pas; nom = pieces[1] if k in milieu else pieces[0]; bas = z_mil if z_mil and k in sauf else z0; N = [n for n in NIV if n[0] > bas]; B = [bas, *[(a[1] + b[0]) / 2 + 0.15 for a, b in zip(N, N[1:])], zmax]
        for i, (za, zb, w, arc) in enumerate(N): M_ = (k * 7 + i * 5) % 4; percee(M, nom, x0, x0 + pas / 2, w, za, zb, arc, mat, x0 if i else rogne.get(k, x0), x0 + pas, B[i], B[i + 1], fond=(pieces[M_ % 2], 0.0, M_ > 1), n=6)


def devanture(M, sa, sb, h, mat, vitrines, nom, l_nom, banne, zv, av=0.12, saillie=0.85):
    """Une devanture : piles, soubassement et bandeau peints, vitrines au fond de leurs tableaux, enseigne, un store par vitrine."""
    n = len(vitrines); m = 0.22; w = (sb - sa - (n + 1) * m) / n; zs = 0.42; f = -CREUX_BAS + av
    for k in range(n + 1): a = sa + k * (w + m); M.teinte([(a, av, 0), (a + m, av, 0), (a + m, av, zv), (a, av, zv)], mat, 'face'); M.boite(a + 0.05, a + m - 0.05, av, av + 0.03, zs, zv - 0.1, mat, 'fge')
    for s, q in ((sa, 'clair'), (sb, 'sombre')): M.teinte([(s, 0, 0), (s, av, 0), (s, av, h), (s, 0, h)], mat, q)
    for k, v in enumerate(vitrines):
        a = sa + m + k * (w + m); b = a + w; M.teinte([(a, av - 0.03, 0), (b, av - 0.03, 0), (b, av - 0.03, zs), (a, av - 0.03, zs)], mat, 'face'); M.teinte([(a, f, zs), (b, f, zs), (b, av, zs), (a, av, zs)], mat, 'dessus'); M.teinte([(a, f, zv), (b, f, zv), (b, av, zv), (a, av, zv)], mat, 'dessous')
        M.teinte([(a, f, zs), (a, av, zs), (a, av, zv), (a, f, zv)], mat, 'sombre'); M.teinte([(b, f, zs), (b, av, zs), (b, av, zv), (b, f, zv)], mat, 'clair', (-1, 0, 0)); M.image(v, a, b, zs, zv, f, k % 2 == 1)
        M.boite(a, b, f, f + 0.05, zv - 0.07, zv, mat, 'fb'); M.boite(a, b, f, f + 0.05, zs, zs + 0.06, mat, 'fd')
        for s in (a, b - 0.05): M.boite(s, s + 0.05, f, f + 0.05, zs, zv, mat, 'fge')
        if banne:                                                                # toile tendue, lambrequin, joues
            z1 = zv - 0.05; z0 = z1 - 0.5; p0, p1 = av + 0.02, av + saillie; P = lambda s, a, z: (s, a, z); U = lambda x, z: AT.uv(banne, x, z)
            M.pan([P(a, p0, z1), P(b, p0, z1), P(b, p1, z0), P(a, p1, z0)], (0, 0.5, 1), [U(0, 0.3), U(1, 0.3), U(1, 0.08), U(0, 0.08)]); M.pan([P(a, p0, z1), P(b, p0, z1), P(b, p1, z0), P(a, p1, z0)], (0, -0.5, -1), [U(0, 0.02), U(1, 0.02), U(1, 0.02), U(0, 0.02)])
            M.pan([P(a, p1, z0 - 0.16), P(b, p1, z0 - 0.16), P(b, p1, z0), P(a, p1, z0)], (0, 1, 0), [U(0, 0.01), U(1, 0.01), U(1, 0.09), U(0, 0.09)])
            for s, d in ((a, -1), (b, 1)): M.pan([P(s, p0, z1), P(s, p1, z0), P(s, p1, z0 - 0.16), P(s, p0, z0 - 0.16)], (d, 0, 0), [U(0.1 if d < 0 else 0.6, 0.12)] * 4)
    M.profil(sa, sb, [(av, zv), (av + 0.05, zv + 0.03), (av + 0.05, h - 0.16), (av + 0.2, h - 0.1), (av + 0.2, h), (0.0, h + 0.03)], mat); c = (sa + sb) / 2; t = PIECES[nom]; l = min(l_nom, sb - sa - 0.3); e = l * t[3] / t[2]; z = zv + 0.03 + (h - 0.19 - zv) * 0.55; M.image(nom, c - l / 2, c + l / 2, z - e / 2, z + e / 2, av + 0.065)


def balustrade(M, sa, sb, a, z0, z1, mat):
    """Balustres de pierre entre des dés, sur trois côtés."""
    n = 4
    for k in range(n + 1): s = sa + 0.13 + (sb - sa - 0.26) * k / n; M.boite(s - 0.13, s + 0.13, a - 0.24, a, z0, z1, mat, 'fge')
    M.boite(sa, sb, a - 0.24, a - 0.02, z0, z0 + 0.12, mat, 'dfge'); M.boite(sa - 0.03, sb + 0.03, a - 0.28, a + 0.03, z1 - 0.14, z1, mat); H = [(0, 0.055), (0.12, 0.045), (0.32, 0.088), (0.62, 0.05), (0.85, 0.045), (1, 0.07)]; h = z1 - z0 - 0.26
    for k in range(n):
        u, v = sa + 0.26 + (sb - sa - 0.26) * k / n, sa + (sb - sa - 0.26) * (k + 1) / n; m = max(1, round((v - u) / 0.255))
        for i in range(m): M.rond(u + (v - u) * (i + 0.5) / m, a - 0.13, [(z0 + 0.12 + t * h, r) for t, r in H], mat, 4)
    # un fond sombre juste derrière : sans lui les balustres ont le ton du mur et ne se lisent pas
    b = a - 0.245; u, v = sa + 0.2, sb - 0.2; M.teinte([(sa, b, z0), (sb, b, z0), (sb, b, z1), (sa, b, z1)], 'bronze', 'sombre', (0, 1, 0))
    for s, d in ((u, -1), (v, 1)): M.teinte([(s, 0, z0), (s, b, z0), (s, b, z1), (s, 0, z1)], 'bronze', 'sombre', (d, 0, 0))
    for s, d, f in ((sa, 1, 'clair'), (sb, -1, 'sombre')): u, v = sorted((s, s + d * 0.22)); M.boite(u, v, 0.0, a - 0.24, z1 - 0.14, z1, mat); [M.boite(u + 0.05, v - 0.05, 0.12 + 0.24 * i, 0.22 + 0.24 * i, z0, z1 - 0.14, mat, 'fge') for i in range(int((a - 0.3) / 0.24))]


# hauteur, demi-largeur, demi-épaisseur, avancée de l'axe : la silhouette, du bas de la robe à la coiffe
CORPS = [(0.0, 0.235, 0.17, 0.0), (0.5, 0.2, 0.15, 0.0), (1.05, 0.215, 0.165, 0.01), (1.42, 0.225, 0.17, 0.01), (1.66, 0.165, 0.13, 0.02), (1.78, 0.17, 0.135, 0.02), (1.98, 0.205, 0.17, 0.035), (2.14, 0.235, 0.135, 0.02), (2.22, 0.15, 0.1, 0.015), (2.28, 0.072, 0.07, 0.015), (2.35, 0.075, 0.08, 0.025), (2.43, 0.105, 0.115, 0.03), (2.54, 0.112, 0.125, 0.03), (2.65, 0.095, 0.105, 0.02), (2.7, 0.15, 0.14, 0.01), (2.82, 0.19, 0.17, 0.0), (2.9, 0.22, 0.2, 0.0)]


def cariatide(M, s, a, z0, h):
    """Femme de pierre debout, qui porte le balcon : le corps d'un seul drap, une jambe fléchie, deux bras le long du drapé."""
    n, k = 9, h / 2.9; Q = lambda c, j: (s + c[1] * -math.cos(math.pi * j / n), a + c[3] + c[2] * math.sin(math.pi * j / n) + (0.05 * math.exp(-((c[0] - 0.9) / 0.35) ** 2 - ((j - 6) / 1.3) ** 2)), z0 + c[0] * k)
    for c, d in zip(CORPS, CORPS[1:]):
        for j in range(n): u, v, m = j / n, (j + 1) / n, math.pi * (j + 0.5) / n; M.pan([Q(c, j), Q(c, j + 1), Q(d, j + 1), Q(d, j)], (-math.cos(m), math.sin(m), 0), [AT.uv('statue', x, z) for x, z in ((u, c[0]), (v, c[0]), (v, d[0]), (u, d[0]))])
    for q in (-1, 1):                                                            # l'épaule, le coude un peu écarté, la main ramenée sur la hanche
        E, C_, H_ = (s + q * 0.225, a + 0.02, z0 + 2.12 * k), (s + q * 0.285, a + 0.03, z0 + 1.72 * k), (s + q * 0.2, a + 0.17, z0 + 1.42 * k)
        for A_, B_, r, t in ((E, C_, 0.058, 0.046), (C_, H_, 0.046, 0.036)):
            for i in range(4): u, v = math.pi * i / 4 - 0.2, math.pi * (i + 1) / 4 - 0.2; m = (u + v) / 2; f = 'sombre' if math.cos(m) > 0.4 else 'face'; M.teinte([(A_[0] + r * math.cos(u), A_[1] + r * math.sin(u), A_[2]), (A_[0] + r * math.cos(v), A_[1] + r * math.sin(v), A_[2]), (B_[0] + t * math.cos(v), B_[1] + t * math.sin(v), B_[2]), (B_[0] + t * math.cos(u), B_[1] + t * math.sin(u), B_[2])], 'statue', f, (math.cos(m), math.sin(m), 0.05))


def lanterne(M, s, a, z):
    """Applique de bronze : bras, cage à verre clair, chapeau."""
    M.boite(s - 0.03, s + 0.03, 0.0, a, z + 0.5, z + 0.55, 'bronze'); M.rond(s, a, [(z, 0.09), (z + 0.36, 0.14)], 'lampe', 4); M.rond(s, a, [(z + 0.36, 0.17), (z + 0.5, 0.05), (z + 0.6, 0.02)], 'bronze', 4); M.rond(s, a, [(z - 0.1, 0.02), (z, 0.11)], 'bronze', 4); [M.boite(s + d - 0.012, s + d + 0.012, a + 0.09, a + 0.12, z, z + 0.36, 'bronze', 'fge') for d in (-0.07, 0.07)]


def marquise(M, F, sc, z, w, a):
    """Marquise de verre transparent (dans la feuille du fer) : plan en anse, dix pans entre des fers de bronze qui descendent vers la rue, bandeau de bronze à filet doré, deux tirants."""
    n = 10; P = [(sc - w * math.cos(math.pi * k / n), a * (0.42 + 0.58 * math.sin(math.pi * k / n)) if 0 < k < n else a * 0.42) for k in range(n + 1)]; P = [(sc - w, 0.0), *P, (sc + w, 0.0)]; C_ = (sc, 0.0, z + 0.42)
    for (s, b), (t, c) in zip(P, P[1:]):
        F.verre([C_, (s, b, z + 0.12), (t, c, z + 0.12)]); v = (c - b, 0) if s == t else (b - c, t - s); d = (v[0], v[1] if s != t else 0, 0)
        if s == t: d = (-1 if s < sc else 1, 0, 0)
        for za, zb, e, mat in ((z, z + 0.24, 0.0, 'bronze'), (z + 0.09, z + 0.14, 0.012, 'or')): M.teinte([(s + d[0] * e, b + d[1] * e, za), (t + d[0] * e, c + d[1] * e, za), (t + d[0] * e, c + d[1] * e, zb), (s + d[0] * e, b + d[1] * e, zb)], mat, 'face' if abs(d[1]) > abs(d[0]) else 'clair' if d[0] < 0 else 'sombre', d)
        M.teinte([(s, b, z), (t, c, z), (t, c, z + 0.2), (s, b, z + 0.2)], 'bronze', 'dessous', (-d[0], -d[1], 0))
    for s, b in P[1:-1]:                                                         # les fers, du mur au bandeau
        d = math.hypot(s - sc, b); u, v = 0.018 * b / d, -0.018 * (s - sc) / d; Q = [(sc - u, -v, z + 0.42), (sc + u, v, z + 0.42), (s + u, b + v, z + 0.12), (s - u, b - v, z + 0.12)]
        M.teinte([(x, y + 0.02, h + 0.01) for x, y, h in Q], 'bronze', 'dessus', (0, 0.3, 1)); M.teinte([(x, y + 0.02, h - 0.01) for x, y, h in Q], 'bronze', 'dessous', (0, -0.3, -1))
    for s in (-1, 1): M.boite(sc + s * w * 0.62 - 0.02, sc + s * w * 0.62 + 0.02, 0.0, 0.05, z + 0.3, z + 1.1, 'bronze', 'fge'); M.teinte([(sc + s * w * 0.62 - 0.018, 0.03, z + 1.1), (sc + s * w * 0.62 + 0.018, 0.03, z + 1.1), (sc + s * w * 0.62 + 0.018, a * 0.86, z + 0.2), (sc + s * w * 0.62 - 0.018, a * 0.86, z + 0.2)], 'bronze', 'face', (0, 1, 1))


def entablement(M, s0, nb, pas, mat, z0, zt, a, mod, bouts):
    """La grande corniche : ses modillons en volume, le larmier qui les couvre."""
    l = nb * pas; n = nb * max(1, round(pas / mod)); h = zt - z0
    for i in range(n): console(M, s0 + (i + 0.5) * l / n, 0.18, z0 + 0.22 * h, z0 + 0.6 * h, a * 0.72, mat)
    M.profil(s0, s0 + l, [(0.0, z0 + 0.6 * h), (a * 0.78, z0 + 0.6 * h), (a * 0.82, z0 + 0.76 * h), (a, z0 + 0.8 * h), (a, zt), (-0.9, zt + 0.02)], mat, bouts)


def n1(M, F, s0):
    pas, c, p = P1, s0 + 3.5 * P1, s0 + 11.77; pg, pd = p - 1.5, s0 + 13.2; Z4 = lambda sa, sb, za, zb: M.nappe('pierre1', sa, sb, za, zb)
    # le rez-de-chaussée : pierre lisse, devanture noire, deux fentes, la porte cochère bleue (axe `p`, à 1 m au nord de celui des travées), trois petites arcades
    Z4(s0, s0 + 1.8, 0, 4); devanture(M, s0 + 1.8, s0 + 8.3, 3.8, 'noir', ['vit-l'] * 3, 'langue', 5.1, 'banne-g', 3.02, saillie=0.7); Z4(s0 + 1.8, s0 + 8.3, 3.8, 4)
    for a, b, x in ((s0 + 8.3, pg, s0 + 9.27), (pd, s0 + 16.25, s0 + 14.77)): Z4(a, b, 0, 0.8); Z4(a, x - 0.3, 0.8, 3.2); Z4(x + 0.3, b, 0.8, 3.2); Z4(a, b, 3.2, 4); percee(M, 'fente1', x - 0.3, x, 0.16, 1.0, 3.0, 0, 'p1', x - 0.3, x + 0.3, 0.8, 3.2, cadre=0.08, avance=0.05)
    percee(M, 'porte1', pg, p, 1.2, 0.0, 5.2, 1, 'p1', pg, pd, 0.0, 5.6, CREUX_BAS, cadre=0.26, avance=0.1, n=12); M.boite(p - 0.17, p + 0.17, 0.1, 0.26, 5.12, 5.56, 'p1')
    x = s0 + 16.25
    for k in range(3): percee(M, 'arcade1', x, x + 0.75, 0.55, 0.0, 3.15, 1, 'p1', x, x + 1.5, 0.0, 3.6, cadre=0.13, avance=0.07); Z4(x, x + 1.5, 3.6, 4); Z4(x + 1.5, x + 1.77, 0, 4); x += 1.77
    Z4(x, s0 + 7 * pas, 0, 4)
    x = s0 + 4 * pas; M.trumeau('n1b', 0.68, s0 + 3 * pas, pg, 4, 6.6); M.trumeau('n1b', 0.68, pg, x, 5.6, 6.6); M.trumeau('n1b', 0.68, x, pd, 5.6, 6.85)
    etages(M, s0, 7, pas, NIV1, ('n1a', 'n1b'), 'p1', 4.0, 17.0, (2, 3, 4), 6.6, (3,), {4: pd}); l = 7 * pas
    M.profil(s0, s0 + l, [(0.0, 6.5), (0.1, 6.56), (0.1, 6.74), (0.2, 6.8), (0.2, 6.9), (0, 6.94)], 'p1'); M.profil(s0, s0 + l, [(0.0, 11.05), (0.12, 11.1), (0.12, 11.2), (0, 11.22)], 'p1')
    M.profil(s0, s0 + l, [(0.0, 13.12), (0.17, 13.14), (0.17, 13.22), (0.3, 13.26), (0.3, 13.38), (0, 13.42)], 'p1'); [M.boite(s0 + (i + 0.5) * l / 77 - 0.06, s0 + (i + 0.5) * l / 77 + 0.06, 0.0, 0.13, 13.0, 13.12, 'p1', 'fb') for i in range(77)]      # la corniche à denticules
    entablement(M, s0, 7, pas, 'p1', 16.3, 17.0, 0.5, 0.62, (1, 1)); F.balcon(s0 + 0.1, s0 + l - 0.1, 0.32, 17.0, 18.0, 'croisillon')
    for k in (2, 3, 4): fronton(M, s0 + (k + 0.5) * pas, 0.66, 10.05, 0.6, 'p1', 'n1b', s0 + k * pas)
    sa, sb = c - 4.0, c + 4.0; M.teinte([(sa, 0.01, 6.94), (sb, 0.01, 6.94), (sb, 0.01, 7.12), (sa, 0.01, 7.12)], 'p1', 'sombre', (0, 1, 0)); M.profil(sa, sb, [(0.0, 7.12), (0.9, 7.12), (0.98, 7.2), (0.98, 7.32), (0, 7.32)], 'p1'); [console(M, sa + 0.35 + (sb - sa - 0.7) * k / 5, 0.26, 6.42, 7.12, 0.78, 'p1') for k in range(6)]; balustrade(M, sa + 0.05, sb - 0.05, 0.93, 7.32, 8.5, 'p1')
    for k in (0, 1, 5, 6): F.balcon(s0 + (k + 0.5) * pas - 0.7, s0 + (k + 0.5) * pas + 0.7, 0.16, 7.5, 8.45, 'croisillon')
    for k in range(7): F.balcon(s0 + (k + 0.5) * pas - 0.62, s0 + (k + 0.5) * pas + 0.62, 0.14, 14.05, 14.65, 'croisillon')
    # l'attique en retrait, le brisis d'ardoise et ses lucarnes cintrées, puis le terrasson jusqu'au faîte
    for k in range(7):
        x0, x = s0 + k * pas, s0 + (k + 0.5) * pas; M.rect('comble1', x0, x0, x0 + pas, 17.0, 19.0, -1.0); w = 0.62
        M.pan([(x0, -0.9, 19.0), (x0 + pas, -0.9, 19.0), (x0 + pas, -1.9, 21.2), (x0, -1.9, 21.2)], (0, 1, 0.4), [AT.uv('comble1', u, z) for u, z in ((0, 19.0), (0.9, 19.0), (0.9, 21.1), (0, 21.1))])
        E = [(x + w, 19.0), (x + w, 20.35), (x + 0.44, 20.72), (x, 20.88), (x - 0.44, 20.72), (x - w, 20.35), (x - w, 19.0)]; M.morceau('comble1', x0, E, -0.86)
        for (s, z), (t, y) in zip(E, E[1:]): v = (y - z, 0, s - t); r = lambda z_: -0.9 - (z_ - 19.0) * 1.0 / 2.2; M.teinte([(s, -0.86, z), (t, -0.86, y), (t, r(y) - 0.02, y), (s, r(z) - 0.02, z)], 'ardoise', 'dessus' if v[2] > 0.2 else 'sombre' if v[0] > 0 else 'clair', v)
    M.boite(s0, s0 + l, -1.0, -0.86, 18.88, 19.02, 'p1', 'dfb'); M.teinte([(s0, -1.9, 21.2), (s0 + l, -1.9, 21.2), (s0 + l, -6.0, 22.0), (s0, -6.0, 22.0)], 'ardoise', 'dessus')
    M.teinte([(s0, -0.98, 17.0), (s0, -0.98, 19.0), (s0, -6.0, 19.0), (s0, -6.0, 17.0)], 'p1', 'clair'); M.teinte([(s0, -0.9, 19.0), (s0, -1.9, 21.2), (s0, -6.0, 22.0), (s0, -6.0, 19.0)], 'ardoise', 'clair')
    M.teinte([(s0, -0.98, 17.0), (s0, 0.0, 17.0), (s0, 0.0, 17.02), (s0, -0.98, 17.02)], 'p1', 'clair')


def n3(M, F, s0):
    pas, l = P3, 7 * P3; c = s0 + l / 2; Z = lambda sa, sb, za, zb: M.nappe('pierre3', sa, sb, za, zb)
    a, b, d, e = s0 + 0.2, c - 1.95, c + 1.95, s0 + l - 0.2
    Z(s0, a, 0, 4.7); Z(e, s0 + l, 0, 4.7); Z(b, c - 1, 0, 4.7); Z(c + 1, d, 0, 4.7)
    for u, v in ((a, b), (d, e)): devanture(M, u, v, 4.62, 'noir', ['vit-a', 'vit-b', 'vit-a'], 'ivc', 3.6, 'banne-n', 3.5, saillie=0.9); Z(u, v, 4.62, 4.7)
    percee(M, 'porte3', c - 1, c, 0.84, 0.0, 4.35, 0, 'p3', c - 1, c + 1, 0.0, 4.7, CREUX_BAS, cadre=0.13, avance=0.08); M.profil(s0, s0 + l, [(0.0, 4.62), (0.2, 4.66), (0.2, 4.76), (0.0, 4.8)], 'p3')
    etages(M, s0, 7, pas, NIV3, ('n3a', 'n3b'), 'p3', 4.7, 19.5)
    for k in range(7):
        x = s0 + (k + 0.5) * pas; fronton(M, x, 0.72, 11.05, 0.62, 'p3', 'n3a', x - pas / 2)
        F.balcon(x - 0.55, x + 0.55, 0.1, 5.5, 6.25, 'barreaux'); F.balcon(x - 0.68, x + 0.68, 0.14, 12.6, 13.4, 'barreaux')
        for s in (-1, 1): console(M, x + s * 0.92, 0.2, 7.3, 7.88, 0.62, 'p3') if k != 3 else None; console(M, x + s * 0.88, 0.26, 15.05, 15.85, 0.78, 'p3')
    # le balcon filant du premier : treillis noir à rosaces dorées ; celui du troisième décroche après la deuxième travée
    M.profil(s0 + 0.06, s0 + l - 0.06, [(0.0, 7.86), (0.8, 7.86), (0.9, 7.92), (0.9, 8.05), (0, 8.05)], 'p3'); F.balcon(s0 + 0.1, s0 + l - 0.1, 0.84, 8.05, 9.15, 'treillis', 0.25)
    x = s0 + 2 * pas; M.profil(s0 + 0.06, x, [(0.0, 15.8), (0.62, 15.8), (0.7, 15.88), (0.7, 16.02), (0, 16.02)], 'p3', (1, 0)); M.profil(x, s0 + l - 0.06, [(0.0, 15.8), (0.88, 15.8), (0.96, 15.88), (0.96, 16.02), (0, 16.02)], 'p3')
    F.balcon(s0 + 0.1, x, 0.64, 16.02, 17.0, 'treillis', 0.25, (1, 0)); F.balcon(x + 0.02, s0 + l - 0.1, 0.9, 16.02, 17.0, 'treillis', 0.25)
    for s in (-1, 1): u = c + s * 1.16; M.boite(u - 0.27, u + 0.27, 0.0, 0.52, 4.72, 4.92, 'statue'); console(M, u, 0.36, 4.3, 4.72, 0.42, 'statue'); cariatide(M, u, 0.27, 4.92, 2.72); M.boite(u - 0.28, u + 0.28, 0.0, 0.56, 7.64, 7.86, 'statue')
    entablement(M, s0, 7, pas, 'p3', 18.3, 19.5, 0.72, 0.58, (1, 1)); M.teinte([(s0, 0.0, 16.9), (s0, 0.0, 19.5), (s0, -8.0, 19.5), (s0, -8.0, 16.9)], 'p3', 'clair')
    M.nappe('pierre3', s0, s0 + l, 19.5, 21.6, -3.2); M.teinte([(s0, -3.2, 19.5), (s0, -3.2, 21.6), (s0, -8.0, 21.6), (s0, -8.0, 19.5)], 'p3', 'clair')


def n5(M, F, s0):
    pas, l = P5, 6 * P5; c = s0 + l / 2; Z = lambda sa, sb, za, zb: M.nappe('pierre5', sa, sb, za, zb); a, b, d, e = s0 + 0.1, s0 + 5.1, s0 + 11.1, s0 + l - 0.14
    Z(s0, a, 0, 4.7); Z(b, c - 2.1, 0, 4.7); Z(c + 2.1, d, 0, 4.7); Z(e, s0 + l, 0, 4.7); u, v = s0 + 2 * pas, s0 + 4 * pas; [M.trumeau('n5b', 0.46, *q) for q in ((u, c - 2.1, 4.7, 7.1), (c + 2.1, v, 4.7, 7.1), (c - 2.1, c + 2.1, 6.8, 7.1))]
    devanture(M, a, b, 4.5, 'noir', ['vit-b', 'vit-a'], 'ivc', 3.0, 'banne-n', 3.45, saillie=0.8); devanture(M, d, e, 4.5, 'taupe', ['vit-p', 'vit-p'], 'pan', 3.8, 'banne-b', 3.45, saillie=1.0); Z(a, b, 4.5, 4.7); Z(d, e, 4.5, 4.7)
    percee(M, 'porte5', c - 2.1, c, 1.55, 0.0, 5.95, 1, 'p5', c - 2.1, c + 2.1, 0.0, 6.8, CREUX_BAS + 0.03, cadre=0.4, avance=0.16, n=14); M.boite(c - 0.24, c + 0.24, 0.1, 0.34, 5.98, 6.5, 'p5'); marquise(M, F, c, 4.5, 2.3, 1.5)
    M.boite(c - 1.55, c + 1.55, -0.45, 0.28, 0.0, 0.17, 'p5', 'dfge')                 # la marche de pierre du seuil : c'est elle qu'on voit quand le bord de l'aire arrête, le vantail est à 1,3 m
    for s in (-1, 1): lanterne(M, c + s * 2.38, 0.3, 2.7)
    M.boite(c + 2.2, c + 2.96, 0.0, 0.05, 1.45, 1.8, 'or', 'dfgeb'); M.image('hotel', c + 2.22, c + 2.94, 1.47, 1.78, 0.056)
    etages(M, s0, 6, pas, NIV5, ('n5a', 'n5b'), 'p5', 4.7, 19.5, (2, 3), 7.1, (2, 3)); [M.profil(q, r, [(0.0, 4.58), (0.18, 4.62), (0.18, 4.72), (0, 4.76)], 'p5') for q, r in ((s0, b + 0.3), (d - 0.3, s0 + l))]
    M.profil(s0, s0 + l, [(0.0, 7.62), (0.12, 7.68), (0.12, 7.84), (0.24, 7.9), (0.24, 8.0), (0, 8.04)], 'p5')
    for k in range(6):
        x = s0 + (k + 0.5) * pas
        for zb, g, pr in ((11.32, 0.62, 0.3), (14.57, 0.5, 0.26)): M.boite(x - 0.95, x + 0.95, 0.0, pr, zb + 0.14 + g * 0.78, zb + 0.18 + g, 'p5'); [console(M, x + s * 0.88, 0.13, zb + 0.1, zb + 0.14 + g * 0.78, pr * 0.8, 'p5') for s in (-1, 1)]
        for s in (-1, 1): console(M, x + s * 0.9, 0.24, 15.2, 15.98, 0.66, 'p5')
        F.balcon(x - 0.58, x + 0.58, 0.1, 5.1, 5.75, 'barreaux') if k not in (2, 3) else None
        if k in (2, 3):                                                          # les balcons sur consoles : les deux travées du milieu, au premier et au deuxième
            for z in (8.1, 12.4): M.profil(x - 1.12, x + 1.12, [(0.0, z - 0.16), (0.72, z - 0.16), (0.8, z - 0.1), (0.8, z + 0.02), (0, z + 0.02)], 'p5'); [console(M, x + s * 0.84, 0.22, z - 0.72, z - 0.16, 0.6, 'p5') for s in (-1, 1)]; F.balcon(x - 1.08, x + 1.08, 0.74, z + 0.02, z + 1.02, 'volutes', 0.4)
        else: F.balcon(x - 0.75, x + 0.75, 0.16, 8.45, 9.4, 'volutes', 0.4); F.balcon(x - 0.7, x + 0.7, 0.16, 12.55, 13.45, 'volutes', 0.4)
    M.profil(s0 + 0.06, s0 + l - 0.06, [(0.0, 15.96), (0.74, 15.96), (0.84, 16.02), (0.84, 16.14), (0, 16.14)], 'p5'); F.balcon(s0 + 0.1, s0 + l - 0.1, 0.78, 16.14, 17.12, 'volutes', 0.4)
    entablement(M, s0, 6, pas, 'p5', 18.75, 19.5, 0.62, 0.54, (1, 1)); M.nappe('pierre5', s0, s0 + l, 19.5, 21.9, -2.6); M.teinte([(s0, -2.6, 19.5), (s0, -2.6, 21.9), (s0, -8.0, 21.9), (s0, -8.0, 19.5)], 'p5', 'clair'); M.boite(s0, s0 + l, -2.6, -2.4, 21.8, 22.0, 'p5', 'dfb')
    for k in range(9): x = s0 + 0.9 + 1.8 * k; h = 0.75 + 0.35 * ((k * 5) % 4) / 3; U = [AT.uv('haie', x_, z_) for x_, z_ in ((0, 0), (1.4, 0), (1.25, 0.42), (0.15, 0.42))]; M.pan([(x - 0.75, -0.55, 19.5), (x + 0.75, -0.55, 19.5), (x + 0.55, -0.7, 19.5 + h), (x - 0.55, -0.7, 19.5 + h)], (0, 1, 0.1), U); M.teinte([(x - 0.75, -0.55, 19.5), (x - 0.55, -0.7, 19.5 + h), (x - 0.6, -1.4, 19.5 + h * 0.9), (x - 0.75, -1.5, 19.5)], 'haie', 'clair'); M.teinte([(x - 0.55, -0.7, 19.5 + h), (x + 0.55, -0.7, 19.5 + h), (x + 0.6, -1.4, 19.5 + h * 0.9), (x - 0.6, -1.4, 19.5 + h * 0.9)], 'haie', 'dessus')


def batir(B, G, N):
    """Dessine les trois immeubles ; rend {rang du front: rangs des maisons prises}, que le brouillon ne dessine plus."""
    fx, fy = B.st['facades_propres']['front']; i = min(N, key=lambda i: math.dist((fx, fy), ((G[i][0] + G[i][2]) / 2, (G[i][1] + G[i][3]) / 2))); m = N[i]
    ecart = max(abs(a[k] - b[k]) for a, b in zip(m, MAISONS) for k in (0, 1))
    if ecart > 0.3: raise SystemExit("facades_paix : les maisons du front ont bougé de %.2f m, relire docs/details-paix.md" % ecart)
    B.fronts_p = M = Pierre(G[i]); B.fronts_f = F = Fer(M)
    for f, (a, _) in zip((n1, n3, n5), MAISONS): f(M, F, a)
    return {i: (0, 1, 2)}


def rendre(B, nom, renvoi):
    """(mailles, textures, matières) du paquet."""
    return [dict(nom=nom + '-fronts', mat='z-fronts', m=B.fronts_p), dict(nom=nom + '-fronts-fer', mat='z-fronts-fer', m=B.fronts_f, ordre=1)], AT.textures(), AT.mats(renvoi)
