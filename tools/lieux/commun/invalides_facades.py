"""Façades d'`invalides` (T787, étapes 2 et 3) : la façade nord, la cour d'honneur et ses portails, et ce qui sert à toutes, baies vraiment creusées,
encadrements en relief, lucarnes sculptées, arcades. Un mur est (origine `o`, direction `t`, normale `n`) ; `t` va vers la droite de qui le regarde.
Proportions à l'estime d'après photo (docs/details-invalides.md). Les vitres, le bois et les sculptures plates sont des carreaux d'`invalides_atlas`, la pierre nue des
murs (`PIERRE`) prend ses assises."""
import math

import invalides_atlas as AT
import zones_outils as ZO
from repere import oreilles
from zones_outils import Maille

PIERRE, PALE, SALE = (208, 196, 170), (224, 214, 192), (182, 169, 144)
ARDOISE, PLOMB, OR, BRONZE, BOIS = (88, 90, 95), (98, 99, 101), (226, 178, 66), (74, 86, 70), (86, 64, 46)
OCRE, QUAI = (208, 190, 156), (181, 168, 143)
# aile nord : nu de la façade, fond, égout ; porche : demi-passage, demi-pavillon
NORD, FOND, EGOUT, PORCHE, PAVILLON = 150.0, 170.0, 16.0, 3.2, 10.3
# cour d'honneur : demi-largeur, nu sud ; pavillon d'angle carré et sa pile ; demi-largeur des portails ; travée des longs côtés, travée des avant-corps
COUR, SUD, ANGLE, PILE, PORTAIL = 31.8, 269.6, 4.8, 1.25, 7.6
# biais des bouts de l'avant-corps, dans la galerie : cosinus et sinus de l'angle avec le mur (B1262)
BIAIS = 0.8, 0.6
AVANT = 13.0; TRAVEE_COUR = (SUD - FOND - 2 * ANGLE - AVANT) / 20
# devant les piles, jamais devant une arcade ni l'avant-corps : on entre dans la galerie sans buter
CANONS_COUR = [(-29.2, y) for y in (182.5, 190.2, 197.9, 205.6, 230.15, 237.85)]
# clarté du mur du fond des galeries, bas et haut
GALERIE = [0.95, 0.95, 0.6, 0.6]
# au-dessus : hors de portée, une pièce y perd les faces que personne ne voit d'en bas
HAUT = 4.5
# contours des deux lucarnes sculptées, en mètres depuis l'axe et l'appui
ARMURE = [(-1.0, 0), (1.0, 0), (1.2, 1.9), (0.6, 2.35), (0.42, 3.3), (0, 3.42), (-0.42, 3.3), (-0.6, 2.35), (-1.2, 1.9)]
CARTOUCHE = [(-1.3, 0), (1.3, 0), (1.15, 1.25), (0.3, 2.36), (-0.3, 2.36), (-1.15, 1.25)]


class Feuille(Maille):
    """Faces texturées sous `t38-vitres` : ni couleur de sommet ni ombre portée, c'est la normale, penchée vers le soleil ou à l'opposé, qui règle la clarté."""
    def __init__(self, ombres): super().__init__({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}); self.o = ombres

    def poser(self, pts, uvs, n, ks):
        S = ZO.VERS_SOLEIL; l = math.sqrt(sum(v * v for v in n)); n = [v / l for v in n]; nl = sum(p * q for p, q in zip(n, S)); m = [sum(p[i] for p in pts) / len(pts) + n[i] * 0.04 for i in range(3)]
        plein = 0.12 if nl <= ZO.DOS or bool(self.o.a_l_ombre(*m)) else min(max(nl, 0.12), 0.46); i = len(self.a['normal']); self.face(pts, n, uv=uvs); p = [v - nl * s for v, s in zip(n, S)]; q = math.sqrt(sum(v * v for v in p)) or 1.0
        for j, k in enumerate(ks): v = min(0.6, max(-0.6, plein + 0.45 * (k - 1))); e = [a / q * math.sqrt(1 - v * v) + s * v for a, s in zip(p, S)]; self.a['normal'][i + 3 * j:i + 3 * j + 3] = [e[0], e[2], -e[1]]


class Facades:
    # --------------------------------------------------------------- briques
    def carreau(self, nom, o, t, n, pts, cadre, d=0.0, k=1.0, ks=None):
        """Un polygone (le long du mur, hauteur) découpé dans un carreau étiré sur `cadre` = (a, z0, b, z1)."""
        a, z0, b, z1 = cadre; self.Q.poser('baies', [(o[0] + t[0] * s + n[0] * d, o[1] + t[1] * s + n[1] * d, z) for s, z in pts], [AT.uv(nom, (s - a) / (b - a), (z - z0) / (z1 - z0)) for s, z in pts], (*n, 0), ks or [k] * len(pts))

    def rect(self, nom, o, t, n, a, z0, b, z1, d=0.0, k=1.0): self.carreau(nom, o, t, n, [(a, z0), (b, z0), (b, z1), (a, z1)], (a, z0, b, z1), d, k)

    def frise(self, nom, o, t, n, a, b, z0, z1, d, pas=4.0, k=1.0):
        """Un carreau répété le long d'une corniche."""
        c = max(1, round((b - a) / pas))
        for i in range(c): self.rect(nom, o, t, n, a + (b - a) * i / c, z0, a + (b - a) * (i + 1) / c, z1, d, k)

    def disque(self, nom, o, t, n, s, z, r, d, seg=12, anneau=0.2, c=PALE):
        """Un œil rond et son anneau de pierre en saillie."""
        W = [2 * math.pi * i / seg for i in range(seg + 1)]; e = lambda r_, w: (s + r_ * math.cos(w), z + r_ * math.sin(w)); P = lambda q, f: (o[0] + t[0] * q[0] + n[0] * f, o[1] + t[1] * q[0] + n[1] * f, q[1])
        self.carreau(nom, o, t, n, [e(r, w) for w in W[:-1]], (s - r, z - r, s + r, z + r), d)
        for u, v in zip(W, W[1:]) if anneau else []:
            m = (u + v) / 2; w = (t[0] * math.cos(m), t[1] * math.cos(m), math.sin(m)); q = 1.0 + 0.1 * math.sin(m); R = r + anneau
            self.Q.plan([P(e(r, u), d + 0.1), P(e(R, u), d + 0.1), P(e(R, v), d + 0.1), P(e(r, v), d + 0.1)], c, (*n, 0), q); self.Q.plan([P(e(R, u), d + 0.1), P(e(R, u), d - 0.1), P(e(R, v), d - 0.1), P(e(R, v), d + 0.1)], c, w, 0.85)

    @staticmethod
    def arc(m, l, zn, fl, seg): return [(m - l * math.cos(math.pi * j / seg), zn + fl * math.sin(math.pi * j / seg)) for j in range(seg + 1)] if fl else [(m - l, zn), (m + l, zn)]

    def cadre(self, o, t, n, m, l, zb, zn, fl, d, seg, e=0.17, s=0.09, cle=False, chants=True):
        """L'encadrement en relief : piédroits, linteau ou archivolte, `s` en avant du nu ; une clef au milieu ; `chants` : ses faces de côté."""
        chants = chants and zb < HAUT
        A = self.arc(m, l, zn, fl, seg); B = [(m + (u - m) * (l + e) / l, zn + (z - zn) * (fl + e) / fl) for u, z in A] if fl else [(m - l - e, zn + e), (m + l + e, zn + e)]; P = lambda q, f: (o[0] + t[0] * q[0] + n[0] * (d + f), o[1] + t[1] * q[0] + n[1] * (d + f), q[1])
        for v, w in ((-1, 0), (1, -1)): a, b = sorted((m + v * l, m + v * (l + e))); self.boite_mur(o, t, n, a, zb, b, B[w][1] if not fl else zn, d, d + s, PALE, 'f' + ('' if not chants else 'g' if v < 0 else 'd'))
        for i in range(len(A) - 1):
            self.Q.plan([P(A[i], s), P(A[i + 1], s), P(B[i + 1], s), P(B[i], s)], PALE, (*n, 0), 1.03); x, z = B[i + 1][0] - B[i][0], B[i + 1][1] - B[i][1]
            # un chant tourné vers le ciel ne se voit jamais d'en bas
            if chants and abs(z) > abs(x): self.Q.plan([P(B[i], s), P(B[i + 1], s), P(B[i + 1], 0), P(B[i], 0)], PALE, (-t[0] * z, -t[1] * z, x), 1.0)
        if cle: h = zn + fl; self.boite_mur(o, t, n, m - 0.16, h - 0.04, m + 0.16, h + e + 0.12, d, d + s + 0.1, PALE, 'fgd' if zb < HAUT else 'f')

    def percer(self, o, t, n, a, b, z0, z1, baies, c=PIERRE, d=0.0, prof=0.35, seg=5, bas=1.0, haut=0.92, cadre=0.17, av=0.09, cle=False, appui=0.12, k=0.8):
        """Une bande de mur percée pour de vrai, de `a` à `b` : `baies` = [(centre, demi-largeur, bas, naissance, flèche, carreau)] ; tableaux et cintres rentrés de
        `prof`, encadrement en relief, appui saillant, et au fond le carreau (None : la baie reste ouverte)."""
        Q = self.Q; P = lambda s, z, e=0.0: (o[0] + t[0] * s + n[0] * (d - e), o[1] + t[1] * s + n[1] * (d - e), z); N = (*n, 0); s0 = a; g = -av if cadre else 0.0
        for m, l, zb, zn, fl, nom in sorted(baies, key=lambda q: q[0]):
            if m - l > s0 + 1e-6: self.pan(o, t, n, s0, z0, m - l, z1, c, d, bas, haut)
            s0 = m + l; A = self.arc(m, l, zn, fl, seg)
            if zb > z0 + 1e-6: self.face(o, t, n, m - l, z0, m + l, zb, c, d); _ = zb < HAUT and Q.plan([P(m - l, zb, g), P(m + l, zb, g), P(m + l, zb, prof), P(m - l, zb, prof)], PALE, (0, 0, 1), 0.9)
            if fl and seg % 2 == 0: Q.plan([P(m, zn + fl), P(m + l, z1), P(m - l, z1)], c, N, ks=[1.0, haut, haut])
            for (u, zu), (v, zv) in zip(A, A[1:]):
                # l'écoinçon en éventail depuis le coin du haut : moitié moins de triangles
                x = m - l if u + v < 2 * m - 1e-6 else m + l; Q.plan([P(u, zu), P(v, zv), P(x, z1)] + ([P(m - l, z1)] if abs(u + v - 2 * m) < 1e-6 else []), c, N, ks=[1.0, 1.0, haut] + ([haut] if abs(u + v - 2 * m) < 1e-6 else [])); _ = prof and Q.plan([P(u, zu, g), P(v, zv, g), P(v, zv, prof), P(u, zu, prof)], SALE, (t[0] * (m - (u + v) / 2), t[1] * (m - (u + v) / 2), -l), ks=[0.72, 0.72, 0.5, 0.5])
            for s, e in ((m - l, 1), (m + l, -1)) if prof else (): Q.plan([P(s, zb, g), P(s, zb, prof), P(s, zn, prof), P(s, zn, g)], SALE, (t[0] * e, t[1] * e, 0), ks=[0.86, 0.6, 0.6, 0.86])
            if nom: A_ = [(m - l, zb), (m + l, zb)] + A[::-1]; self.carreau(nom, o, t, n, A_, (m - l, zb, m + l, zn + fl), d - prof, ks=[k + 0.1] * 2 + [k - 0.12] * len(A))
            if cadre: self.cadre(o, t, n, m, l, zb, zn, fl, d, seg, cadre, av, cle, av > 0.06)
            if appui and zb > z0 + 0.3: self.boite_mur(o, t, n, m - l - 0.28, zb - 0.2, m + l + 0.28, zb, d, d + 0.17, PALE, 'fhb' if zb < 9 else 'f')
        if b > s0 + 1e-6: self.pan(o, t, n, s0, z0, b, z1, c, d, bas, haut)

    def travees(self, o, t, n, L, etages, pas, saute=(), seg=3):
        """Fenêtres d'un mur vu d'un peu loin, posées dessus dans leur encadrement en relief : `etages` = [(bas, naissance, flèche, demi-largeur, carreau)]."""
        k = max(1, int(L / pas)); m = (L - k * pas) / 2
        for i in range(k):
            s = m + (i + 0.5) * pas
            if any(a < s < b for a, b in saute): continue
            for zb, zn, fl, l, nom in etages:
                # l'encadrement est une plaque claire plus grande que la fenêtre, six triangles de moins qu'un vrai cadre
                for e, q in ((0.2, 0.03), (0.0, 0.05)):
                    pts = [(s - l - e, zb), (s + l + e, zb)] + self.arc(s, l + e, zn if fl else zn + e, fl + e if fl else 0, seg)[::-1]
                    if e: self.Q.plan([(o[0] + t[0] * u + n[0] * q, o[1] + t[1] * u + n[1] * q, z) for u, z in pts], PALE, (*n, 0))
                    else: self.carreau(nom, o, t, n, pts, (s - l, zb, s + l, zn + fl), q, 0.9)
                self.boite_mur(o, t, n, s - l - 0.3, zb - 0.2, s + l + 0.3, zb, 0, 0.2, PALE, 'fh')

    def sculpture(self, nom, contour, o, t, n, s, z, d, e, recul, h):
        """Une lucarne sculptée : silhouette découpée dans son carreau, épaisse de `e`, et derrière elle le petit toit qui rejoint le comble."""
        L, H = AT.CARREAUX[nom][4:]; Q = self.Q; P = lambda q, f: (o[0] + t[0] * (s + q[0]) + n[0] * f, o[1] + t[1] * (s + q[0]) + n[1] * f, z + q[1])
        for T in oreilles(contour): self.carreau(nom, o, t, n, [(s + contour[i][0], z + contour[i][1]) for i in T], (s - L / 2, z, s + L / 2, z + H), d, 1.08)
        for a, b in zip(contour[1:], contour[2:] + contour[:1]):
            if abs(b[0] - a[0]) < 1.1 * abs(b[1] - a[1]): Q.plan([P(a, d), P(b, d), P(b, d - e), P(a, d - e)], PALE, (t[0] * (b[1] - a[1]), t[1] * (b[1] - a[1]), a[0] - b[0]), 0.86)
        l = 0.8; f, g = d - e, d - recul
        for v in (-1, 1): Q.plan([P((v * l, 0), f), P((v * l, h), f), P((v * l, h), g)], SALE, (t[0] * v, t[1] * v, 0), 0.8); Q.plan([P((v * l, h), f), P((0, h + 0.5), f), P((0, h + 0.5), g), P((v * l, h), g)], ARDOISE, (t[0] * v, t[1] * v, 1.5))

    def pot(self, x, y, z):
        """Un pot à feu sur son dé."""
        self.Q.bloc(x - 0.36, y - 0.36, x + 0.36, y + 0.36, z, z + 0.85, PALE, 'soe'); self.rond(x, y, 0.16, 0.42, z + 0.85, z + 1.5, 4, PALE, 0.92); self.rond(x, y, 0.42, 0.05, z + 1.5, z + 2.6, 4, PALE)

    def chaine(self, o, t, n, s, l, z0, z1, d=0.0):
        """Chaîne d'angle à bossages : une assise longue, une courte."""
        k = round((z1 - z0) / 1.5); h = (z1 - z0) / k; self.boite_mur(o, t, n, s - 0.78 * l, z0, s + 0.78 * l, z1, d, d + 0.05, PALE, 'f', 0.96)
        for i in range(k): self.boite_mur(o, t, n, s - l, z0 + i * h, s + l, z0 + (i + 0.52) * h, d, d + 0.12, PALE, 'fgd', 0.98 + 0.03 * math.sin(5 * i + s))

    # --------------------------------------------------------------- façade nord
    def ordonnance(self, o, t, n, a, b, X, haut, attique):
        """Quatre étages de fenêtres aux abscisses `X` : baies en plein cintre dans leur arcade aveugle, étage noble, étage à arc surbaissé, attique ; bandeaux, corniche à modillons."""
        c = lambda i: 'croisee_b' if (i * 7 + int(X[0])) % 5 in (1, 2) else 'croisee'
        self.percer(o, t, n, a, b, 0, 5.0, [(x, 1.2, 0.9, 3.35, 1.2, None) for x in X], prof=0.22, seg=6, bas=0.8, cadre=0, appui=0)
        for i, x in enumerate(X): self.percer(o, t, n, x - 1.2, x + 1.2, 0.9, 4.6, [(x, 0.62, 1.55, 3.2, 0.62, 'croisee')], d=-0.22, prof=0.3, seg=4, haut=0.85, cadre=0.13, av=0.05)
        self.percer(o, t, n, a, b, 5.0, 8.35, [(x, 0.72, 5.6, 7.95, 0, c(i)) for i, x in enumerate(X)]); self.percer(o, t, n, a, b, 8.35, 12.4, [(x, 0.7, 9.1, 10.8, 0.24, c(i + 3)) for i, x in enumerate(X)], seg=3, cle=True)
        self.percer(o, t, n, a, b, 12.4, haut, [(x, 0.52, 13.4, attique, 0, 'attique') for x in X], cadre=0.13, haut=0.8)
        for z0, z1, d in ((0.0, 0.75, 0.14), (4.95, 5.25, 0.16), (8.3, 8.52, 0.1), (12.9, 13.12, 0.62), (haut - 0.45, haut - 0.2, 0.4)): self.boite_mur(o, t, n, a, z0, b, z1, 0, d, PALE, 'fhb' if z0 else 'fh')
        self.boite_mur(o, t, n, a, 12.28, b, 12.28, 0, 0.3, PALE, 'b'); self.frise('modillons', o, t, n, a, b, 12.28, 12.9, 0.3)

    def facade_nord(self):
        Q = self.Q; T, N = (1, 0), (0, -1)
        for s in (-1, 1):
            a, b = sorted((s * PAVILLON, s * 83.0)); self.masse(a, NORD, b, FOND, EGOUT, 7.2, faces=''); u, v = sorted((s * 39.0, s * 83.0)); self.pan((v, FOND), (-1, 0), (0, 1), 0, 0, v - u, EGOUT, PIERRE)
            a, b = sorted((s * 13.5, s * 83.0)); o = (a, NORD); w = (b - a) / 17; X = [(i + 0.5) * w for i in range(17)]; self.ordonnance(o, T, N, 0, b - a, X, EGOUT - 0.1, 14.55); self.boite_mur(o, T, N, 0, EGOUT - 0.3, b - a, EGOUT, 0, 0.6, PALE, 'fhb')
            for i, x in enumerate(X):
                if i % 2 == 0: self.sculpture('armure', ARMURE, o, T, N, x, EGOUT, 0.25, 0.45, 3.4, 2.1)
                else: self.pot(a + x, NORD + 0.1, EGOUT)
            for i in range(7): self.souche(s * (17 + 10.2 * i), 160.0 + 2.2 * (i % 2), EGOUT + 5.0, 2.6, 1.1, 4.6)
            a, b = sorted((s * 98.2, s * 101.0)); Q.bloc(a, NORD - 0.4, b, NORD + 0.1, 0, 1.2, QUAI, 'hsnoe'); self.murs_dessines.append((a, NORD - 0.4, b, NORD + 0.1))
            # mur courbe entre l'aile et le pavillon central, avec ses bandeaux
            for i in range(5):
                p, q = [(s * (13.5 - 3.2 * math.sin(math.pi / 2 * j / 5)), NORD - 1.6 * (1 - math.cos(math.pi / 2 * j / 5))) for j in (i, i + 1)]; p, q = (p, q) if s < 0 else (q, p); l = math.dist(p, q); t = ((q[0] - p[0]) / l, (q[1] - p[1]) / l); m = (t[1], -t[0])
                self.pan(p, t, m, 0, 0, l, EGOUT, PIERRE); [self.boite_mur(p, t, m, 0, z0, l, z1, 0, d, PALE, 'fhb') for z0, z1, d in ((4.95, 5.25, 0.16), (12.28, 13.12, 0.45), (EGOUT - 0.45, EGOUT, 0.5))]
            self.solide(s * 10.9, NORD - 0.4, 0.6, 0.5, 'zone-pavillon', 8.0)
            # pavillon d'angle, ses chaînes et son fronton
            a, b = sorted((s * 83.0, s * 98.2)); o = (a, NORD - 1.4); H = EGOUT + 2.0; self.masse(a, NORD - 1.4, b, FOND, H, 8.0, faces='oe'); self.ordonnance(o, T, N, 0, b - a, [3.5, 7.6, 11.7], H - 0.4, 15.3)
            self.fronton(o, T, N, 1.6, b - a - 1.6, H, H + 3.4, carreau='tympan'); [self.chaine(o, T, N, u, 0.75, 0.75, H - 0.6) for u in (0.75, b - a - 0.75)]
            self.solide((a + b) / 2, NORD - 0.7, (b - a) / 2, 0.7, 'zone-pavillon', 8.0)
        self.porche()

    def porche(self):
        """Pavillon central : deux piles à pilastres ioniques jumelés, un grand arc à guirlandes au-dessus du faîte des ailes, tympan en retrait percé de trois
        hautes fenêtres. La porte est plus large que la vraie, pour la caméra."""
        Q = self.Q; T, N = (1, 0), (0, -1); y, yt, R, r, zc = NORD - 1.6, NORD - 0.2, 9.9, 7.4, 16.2; o, ot = (0, y), (0, yt); g = PAVILLON
        for s in (-1, 1):
            a, b = sorted((s * r, s * g)); self.pan(o, T, N, a, 0, b, zc - 0.9, PIERRE); self.boite_mur(o, T, N, a - 0.15, 0, b + 0.15, 1.5, 0, 0.45, PALE, 'fgdh')
            for x in (8.12, 9.58):
                self.boite_mur(o, T, N, s * x - 0.5, 1.5, s * x + 0.5, zc - 2.1, 0, 0.3, PALE, 'fgd'); self.boite_mur(o, T, N, s * x - 0.62, 1.5, s * x + 0.62, 1.95, 0, 0.42, PALE, 'fgdh'); self.boite_mur(o, T, N, s * x - 0.55, zc - 2.1, s * x + 0.55, zc - 1.5, 0, 0.36, PALE, 'fgdb', 0.94)
                self.boite_mur(o, T, N, s * x - 0.68, zc - 1.25, s * x + 0.68, zc - 1.0, 0, 0.5, PALE, 'fgdb'); [self.boite_mur(o, T, N, s * x + v * 0.56 - 0.16, zc - 1.65, s * x + v * 0.56 + 0.16, zc - 1.25, 0, 0.46, PALE, 'fgdb') for v in (-1, 1)]
            self.boite_mur(o, T, N, a - 0.3, zc - 1.0, b + 0.3, zc, -1.4, 0.7, PALE); self.rect('denticules', o, T, N, a - 0.3, zc - 0.75, b + 0.3, zc - 0.2, 0.72)
            Q.plan([(s * r, y, 0), (s * r, yt, 0), (s * r, yt, zc - 1), (s * r, y, zc - 1)], SALE, (-s, 0, 0), 0.8); self.boite_mur((s * g, y), (0, 1), (s, 0), 0, 0, NORD - y, zc, -0.5, 0, PIERRE, 'f')
            self.solide(s * (g + r) / 2, NORD - 1.0, (g - r) / 2 + 0.1, 1.0, 'zone-colonne', 8.0); self.murs_dessines.append((a, y, b, FOND))
            self.O.boite(min(s * 3.4, s * 10.0), NORD, max(s * 3.4, s * 10.0), FOND - 0.3, 0, 22.0)
            self.ombres_poly.append(([(a, y), (b, y), (b, FOND), (a, FOND)], 22.0))
        W = [math.pi * i / 16 for i in range(17)]; A = lambda q, w, e: (q * math.cos(w), e, zc + q * math.sin(w)); f = r + 0.35, R - 0.75
        for u, v in zip(W, W[1:]):
            m = (math.cos((u + v) / 2), 0, math.sin((u + v) / 2)); Nn = [(math.cos(w), 0, math.sin(w)) for w in (u, v, v, u)]
            Q.plan([A(r, u, y), A(f[0], u, y), A(f[0], v, y), A(r, v, y)], PALE, (0, -1, 0)); Q.poser('baies', [A(f[1], v, y), A(f[1], u, y), A(f[0], u, y), A(f[0], v, y)], [AT.uv('guirlande', *q) for q in ((0, 1), (1, 1), (1, 0), (0, 0))], (0, -1, 0), [1.0] * 4)
            Q.plan([A(R - 0.75, u, y - 0.45), A(R + 0.25, u, y - 0.45), A(R + 0.25, v, y - 0.45), A(R - 0.75, v, y - 0.45)], PALE, (0, -1, 0))
            Q.plan([A(R - 0.75, u, y - 0.45), A(R - 0.75, u, y), A(R - 0.75, v, y), A(R - 0.75, v, y - 0.45)], SALE, (-m[0], 0, -m[2]), 0.7)
            Q.plan([A(r, u, y), A(r, u, yt), A(r, v, yt), A(r, v, y)], SALE, (-m[0], 0, -m[2]), 0.72)
            Q.plan([A(R + 0.25, u, y - 0.45), A(R + 0.25, u, 166.0), A(R + 0.25, v, 166.0), A(R + 0.25, v, y - 0.45)], PLOMB, m, 1.0, Nn)
            Q.plan([(0, yt, zc), A(r, u, yt), A(r, v, yt)], PIERRE, (0, -1, 0), ks=[1.0, 0.8, 0.8]); Q.plan([(0, 166.0, zc), A(R + 0.25, u, 166.0), A(R + 0.25, v, 166.0)], ARDOISE, (0, 1, 0))
        self.percer(ot, T, N, -r, r, 0, 8.3, [(-5.3, 0.75, 1.7, 4.6, 0, 'croisee'), (0, PORCHE, 0, 4.8, PORCHE, None), (5.3, 0.75, 1.7, 4.6, 0, 'croisee')], prof=0.45, seg=8, bas=0.8, cadre=0.24, av=0.12)
        self.percer(ot, T, N, -r, r, 8.3, zc, [(x, 0.95, 9.5, 13.2, 0.4, 'haute') for x in (-4.7, 0, 4.7)], prof=0.4, seg=4, cadre=0.24, av=0.12, cle=True)
        for x in (-5.3, 5.3): self.disque('oculus', ot, T, N, x, 6.6, 0.72, 0.03, 12, 0.26)
        self.boite_mur(ot, T, N, -r, 8.25, r, 8.7, 0, 0.35, PALE, 'fhb'); self.boite_mur(ot, T, N, -r, 14.95, r, 15.4, 0, 0.55, PALE, 'fhb'); self.frise('modillons', ot, T, N, -r, r, 14.35, 14.95, 0.3, 3.7); self.boite_mur(ot, T, N, -r, 14.35, r, 14.35, 0, 0.3, PALE, 'b')
        # la porte : imposte de bois sculpté, vantaux rabattus contre les joues du passage
        e = 0.42; self.carreau('bas', ot, T, N, [(-PORCHE, 4.8)] + [(PORCHE, 4.8)] + self.arc(0, PORCHE, 4.8, PORCHE, 8)[::-1][1:-1], (-PORCHE, 4.8, PORCHE, 8.0), -e, 0.95); self.boite_mur(ot, T, N, -PORCHE, 4.55, PORCHE, 4.85, -e - 0.2, -e + 0.12, BOIS, 'fbh')
        for s in (-1, 1): self.rect('portail', (s * PORCHE, yt + (0.7 if s > 0 else 3.8)), (0, s), (-s, 0), 0, 0.05, 3.1, 4.5, 0.09, 0.8); self.boite_mur((s * PORCHE, yt + (0.7 if s > 0 else 3.8)), (0, s), (-s, 0), 0, 0.05, 3.1, 4.5, 0, 0.09, BOIS, 'gdh', 0.7)
        self.relief_porche(ot, yt)
        # le passage : joues et berceau, sombres au milieu
        for y0, y1, ka, kb in ((yt, 154.0, 0.8, 0.5), (154.0, 165.0, 0.5, 0.5), (165.0, FOND, 0.5, 0.8)):
            for s in (-1, 1): Q.plan([(s * PORCHE, y0, 0), (s * PORCHE, y1, 0), (s * PORCHE, y1, 4.8), (s * PORCHE, y0, 4.8)], PIERRE, (-s, 0, 0), ks=[ka * 0.85, kb * 0.85, kb, ka])
            for i in range(8):
                u, v = math.pi * i / 8, math.pi * (i + 1) / 8; q = lambda w, e: (PORCHE * math.cos(w), e, 4.8 + PORCHE * math.sin(w)); m = (u + v) / 2
                Q.plan([q(u, y0), q(u, y1), q(v, y1), q(v, y0)], PALE, (-math.cos(m), 0, -math.sin(m)), 0.9, ks=[ka, kb, kb, ka])
        for s in (-1, 1):
            for y0 in (154.0, 160.0, 165.0): Q.bloc(min(s * 2.98, s * PORCHE), y0, max(s * 2.98, s * PORCHE), y0 + 0.9, 0, 4.8, PIERRE, 'sn' + ('e' if s < 0 else 'o'), 0.6)

    # --------------------------------------------------------------- cour d'honneur
    def arcade(self, o, t, n, a, b, z0, z1, X, r, zn, d=0.0, prof=0.8, seg=6, fond=None):
        """Une bande d'arcades : le mur percé, l'archivolte en relief, l'imposte et la clef ; à l'étage un appui à balustres."""
        self.percer(o, t, n, a, b, z0, z1, [(x, r, z0, zn, r, fond) for x in X], d=d, prof=prof, seg=seg, bas=1.0 if z0 else 0.8, cadre=0, appui=0); P = lambda q, f: (o[0] + t[0] * q[0] + n[0] * (d + f), o[1] + t[1] * q[0] + n[1] * (d + f), q[1])
        bords = [a, *[v for x in X for v in (x - r, x + r)], b]
        for u, v in zip(bords[::2], bords[1::2]): self.boite_mur(o, t, n, u, zn - 0.28, v, zn, d, d + 0.12, PALE, 'f' if z0 else 'fb') if v - u > 0.05 else None
        for x in X:
            A, B = self.arc(x, r, zn, r, seg), self.arc(x, r + 0.24, zn, r + 0.24, seg)
            for i in range(seg): self.Q.plan([P(A[i], 0.06), P(A[i + 1], 0.06), P(B[i + 1], 0.06), P(B[i], 0.06)], PALE, (*n, 0), 1.04)
            self.boite_mur(o, t, n, x - 0.17, zn + r - 0.05, x + 0.17, zn + r + 0.42, d, d + 0.1, PALE, 'f')
            if z0 and not fond: self.rect('balustres', o, t, n, x - r, z0, x + r, z0 + 0.86, d - 0.25); self.boite_mur(o, t, n, x - r, z0 + 0.86, x + r, z0 + 1.02, d - 0.4, d - 0.12, PALE, 'fh')

    def fond_galerie(self, o, t, n, a, b, z0, h, X, e=4.0, dedans=0.8, saute=None):
        """Le mur ocre d'une galerie, son plafond et ses portes ; `saute` : la part ouverte sur un passage (elle garde son plafond)."""
        P = lambda s, f, z: (o[0] + t[0] * s - n[0] * f, o[1] + t[1] * s - n[1] * f, z); k = max(1, round((b - a) / 14)); Q = self.Q
        for i in range(k):
            u, v = a + (b - a) * i / k, a + (b - a) * (i + 1) / k; Q.plan([P(u, dedans, h), P(v, dedans, h), P(v, e, h), P(u, e, h)], PALE, (0, 0, -1), 0.7); p, q = (u, v) if not saute else (max(u, saute[1]), v) if saute[0] <= u else (u, min(v, saute[0]))
            # un panneau encadré et sa plaque tous les 5,6 m ; une porte tombe sur le joint de deux panneaux
            bords = [p, *[x for x in sorted(X) if p + 0.5 < x < q - 0.5], q]
            for g, d in zip(bords, bords[1:]) if q > p + 0.01 else []:
                c = max(1, round((d - g) / 5.6)); l = (d - g) / c
                for j in range(c): self.carreau('galerie', o, t, n, [(g + l * j, z0), (g + l * (j + 1), z0), (g + l * (j + 1), h), (g + l * j, h)], (g + l * j, z0, g + l * (j + 1), h), -e, ks=GALERIE)
        for x in X: self.rect('porte', o, t, n, x - 0.85, z0 + 0.02, x + 0.85, z0 + 3.5, 0.04 - e, 0.62)

    def cour_honneur(self):
        """Quatre côtés à deux étages d'arcades (longs côtés 10 + 3 + 10, avant-corps à fronton au milieu), pavillons carrés en saillie dans les quatre angles, comble d'ardoise
        et lucarnes à cartouche ; on passe sous le dernier arc et le pavillon d'angle sud vers les corridors."""
        a, b, L, Q = FOND, SUD, SUD - FOND, self.Q; w = TRAVEE_COUR; g0, g1 = ANGLE + 10 * w, ANGLE + 10 * w + AVANT; r = 0.278 * w; bandes = ((0.0, 7.0, 4.9, 6.75, 6), (7.6, 13.4, 11.2, 13.2, 4))
        for o, t, n, sens in (((-COUR, a), (0, 1), (1, 0), 1), ((COUR, b), (0, -1), (-1, 0), -1)):
            rive = (L - ANGLE - w, L) if sens > 0 else (0, ANGLE + w); y = lambda s: a + s if sens > 0 else b - s
            for z0, z1, zn, h, seg in bandes:
                for u in (ANGLE, g1): X = [u + (i + 0.5) * w for i in range(10)]; self.arcade(o, t, n, u, u + 10 * w, z0, z1, X, r, zn, 0.0, 0.8, seg)
                self.arcade(o, t, n, g0, g1, z0, z1, [g0 + (i + 0.5) * AVANT / 3 for i in range(3)], 1.2, zn, 1.2, 0.8, seg)
                portes = [u + (i + 0.5) * w for u in (ANGLE, g1) for i in range(0 if z0 == 0 else 1, 10, 2)]; portes = [x for x in portes if z0 or not rive[0] - 0.1 < x < rive[1]]
                self.fond_galerie(o, t, n, 0, g0, z0, h, [x for x in portes if x < g0], saute=None if z0 or sens > 0 else rive); self.fond_galerie(o, t, n, g1, L, z0, h, [x for x in portes if x > g1], saute=None if z0 or sens < 0 else rive)
                self.fond_galerie(o, t, n, g0, g1, z0, h, [g0 + AVANT / 2], 2.8, -0.4)
                # la joue du fond : la galerie de l'avant-corps est moins profonde que ses voisines, le ciel passait entre les deux murs
                for s, v in ((g0, -1), (g1, 1)): e = lambda d, z: (o[0] + t[0] * s - n[0] * d, o[1] + t[1] * s - n[1] * d, z); Q.plan([e(2.8, z0), e(4.0, z0), e(4.0, h), e(2.8, h)], OCRE, (t[0] * v, t[1] * v, 0), ks=[0.7, 0.7, 0.45, 0.45])
            for s, e in ((g0, 'g'), (g1, 'd')): self.boite_mur(o, t, n, s, 0, s, 14.6, 0, 1.2, PIERRE, e)
            for u, v, d in ((ANGLE, g0, 0.0), (g1, L - ANGLE, 0.0), (g0, g1, 1.2)): self.bandeaux(o, t, n, u, v, d)
            self.fronton(o, t, n, g0, g1, 14.6, 18.6, 1.2, carreau='tympan')
            # les galeries se marchent : une pile, un solide ; derrière l'avant-corps le mur du fond avance avec lui
            m = w / 2 - r; x = -n[0] * (COUR + 0.4); X = -n[0] * (COUR - 0.8)
            for u in (ANGLE, g1):
                for q in range(11): c, l = (u + m / 2, m / 2) if q == 0 else (u + 10 * w - m / 2, m / 2) if q == 10 else (u + q * w, m); self.solide(x, y(c), 0.4, l, 'zone-colonne', 7.0)
            m = AVANT / 6 - 1.2
            for q in range(4): c, l = (g0 + m / 2, m / 2) if q == 0 else (g1 - m / 2, m / 2) if q == 3 else (g0 + q * AVANT / 3, m); self.solide(X, y(c), 0.4, l, 'zone-colonne', 7.0)
            self.solide(-n[0] * 35.6, y((g0 + g1) / 2), 1.0, AVANT / 2, 'zone-pavillon', 7.0)
            # B1262 : ce mur avance de 1,2 m ; un biais invisible à chaque bout mène devant lui, on y glisse au lieu de buter sur l'angle
            for c, v in ((g0, -1), (g1, 1)): k = v * sens; self.solide(-n[0] * (34.55 + 0.75 * BIAIS[1] + 0.2 * BIAIS[0]), y(c + v * (0.75 * BIAIS[0] - 0.2 * BIAIS[1])), 0.75, 0.2, 'zone-pavillon', 7.0, -n[0] * BIAIS[1], k * BIAIS[0])
            for u in (ANGLE, g1): self.lucarnes_cour(o, t, n, [u + (i + 0.5) * w for i in range(10)])
        # petits côtés : cinq arcades de part et d'autre du portail
        l = (COUR - ANGLE - PORTAIL) / 5; r = 0.278 * l; m = l / 2 - r
        for o, t, n in (((COUR, a), (-1, 0), (0, 1)), ((-COUR, b), (1, 0), (0, -1))):
            for u in (ANGLE, COUR + PORTAIL):
                X = [u + (i + 0.5) * l for i in range(5)]; f = (0, u + 5 * l) if u < COUR else (u, 2 * COUR)
                for z0, z1, zn, h, seg in bandes: self.arcade(o, t, n, u, u + 5 * l, z0, z1, X, r, zn, 0.0, 0.8, seg); self.fond_galerie(o, t, n, *f, z0, h, X[1::2])
                self.bandeaux(o, t, n, u, u + 5 * l, 0.0); self.lucarnes_cour(o, t, n, X)
                for q in range(6): c, d = (u + m / 2, m / 2) if q == 0 else (u + 5 * l - m / 2, m / 2) if q == 5 else (u + q * l, m); self.solide(o[0] + t[0] * c, o[1] - n[1] * 0.4, d, 0.4, 'zone-colonne', 7.0)
        for s in (-1, 1):
            for y, v in ((a, 1), (b, -1)): self.pavillon_angle(s, y, v)
        for o, t, n, l in (((-COUR, a), (0, 1), (1, 0), L), ((COUR, b), (0, -1), (-1, 0), L), ((COUR, a), (-1, 0), (0, 1), 2 * COUR), ((-COUR, b), (1, 0), (0, -1), 2 * COUR)):
            e = lambda s, d, z: (o[0] + t[0] * s - n[0] * d, o[1] + t[1] * s - n[1] * d, z)
            for i in range(8): Q.plan([e(l * i / 8, 0.1, 14.6), e(l * (i + 1) / 8, 0.1, 14.6), e(l * (i + 1) / 8, 6.2, 21.0), e(l * i / 8, 6.2, 21.0)], ARDOISE, (n[0], n[1], 1), ks=[0.86, 0.86, 1.1, 1.1])
            Q.plan([e(0, 6.2, 21.0), e(l, 6.2, 21.0), e(l, 7.4, 21.0), e(0, 7.4, 21.0)], PLOMB, (0, 0, 1))
            for i in (1, 3, 5, 7) if t[0] == 0 else (2, 6): x, y, _ = e(l * i / 8, 6.6, 0); self.souche(x, y, 20.2, *((1.0, 2.2) if t[0] == 0 else (2.2, 1.0)), 3.2)
        for s in (-1, 1):
            x0, x1 = sorted((s * COUR, s * 39.0)); self.masse(x0 + 0.9 * (s > 0), 259.6, x1 - 0.9 * (s < 0), 260.8, 7.0, 0, SALE); self.solide(s * 35.85, 260.2, 3.15, 0.6, 'zone-pavillon', 7.0); u, v = sorted((s * (COUR + 0.8), s * 39.0)); Q.plan([(u, 260.8, 6.9), (v, 260.8, 6.9), (v, SUD, 6.9), (u, SUD, 6.9)], OCRE, (0, 0, -1), 0.7)
            x0, x1 = sorted((s * (COUR + 7.0), s * 50.0)); self.masse(x0, FOND, x1, SUD - 9, 14.2, 6.3, faces='oe'[s > 0]); self.O.boite(min(s * 35.8, s * 50.0), FOND, max(s * 35.8, s * 50.0), SUD - 9, 0, 20.0)
            self.O.boite(min(s * 32.2, s * 39.0), FOND, max(s * 32.2, s * 39.0), SUD, 13.6, 18.0); self.murs_dessines.append((min(s * COUR, s * 40), FOND, max(s * COUR, s * 40), 261.0))
            # les bouts des galeries nord et sud, contre les portails, et les angles nord
            for y0, y1 in ((FOND - 4.0, FOND), (SUD, SUD + 4.0)):
                self.boite_mur((s * PORTAIL, y0), (0, 1), (s, 0), 0, 0, 4.0, 13.4, 0, 0, OCRE, 'f', 0.6); self.solide(s * 7.3, (y0 + y1) / 2, 0.3, 2.0, 'zone-pavillon', 7.0)
                u, v = sorted((s * 7.0, s * 36.0)); self.murs_dessines.append((u, y0 - 0.5, v, y0) if y0 < FOND else (u, y1, v, y1 + 0.5))
            for z in (0.0, 7.6):
                Q.plan([(s * 35.8, FOND - 4, z), (s * 35.8, FOND, z), (s * 35.8, FOND, z + 6), (s * 35.8, FOND - 4, z + 6)], OCRE, (-s, 0, 0), ks=[0.6, 0.6, 0.42, 0.42]); Q.plan([(s * COUR, FOND - 4, z), (s * 35.8, FOND - 4, z), (s * 35.8, FOND - 4, z + 6), (s * COUR, FOND - 4, z + 6)], OCRE, (0, 1, 0), ks=[0.6, 0.6, 0.42, 0.42])
                u, v = sorted((s * COUR, s * 35.8)); Q.plan([(u, FOND - 4, z + 5.6), (v, FOND - 4, z + 5.6), (v, FOND, z + 5.6), (u, FOND, z + 5.6)], PALE, (0, 0, -1), 0.6)
            self.ombres_poly.append(([(s * COUR, FOND), (s * 39.0, FOND), (s * 39.0, SUD), (s * COUR, SUD)], 14.6))
        self.O.boite(-39, 155, 39, FOND - 4.2, 0, 20.0); self.O.boite(-39, SUD + 4.2, 39, SUD + 9, 0, 18.0); self.ombres_poly.append(([(-39, SUD), (39, SUD), (39, SUD + 6), (-39, SUD + 6)], 14.6))
        self.portail_nord(); self.portail_soldats()
        for x, y in CANONS_COUR:
            self.canon(x, y, 1, 0); self.solide(x + 0.1, y, 1.9, 0.5, 'zone-canon', 1.1)

    def bandeaux(self, o, t, n, a, b, d, bouts=''):
        """L'entablement entre les deux étages et la corniche de l'égout, avec leurs denticules."""
        for z0, z1, e in ((7.0, 7.25, 0.12), (7.48, 7.66, 0.34), (13.4, 13.7, 0.12), (14.22, 14.6, 0.7)): self.boite_mur(o, t, n, a, z0, b, z1, d - 0.8, d + e, PALE, 'fhb' + bouts)
        self.pan(o, t, n, a, 13.7, b, 14.22, PIERRE, d, 1.0, 0.85, 20.0); self.frise('denticules', o, t, n, a, b, 13.86, 14.22, d + 0.2); self.frise('denticules', o, t, n, a, b, 7.2, 7.48, d + 0.14)

    def lucarnes_cour(self, o, t, n, X):
        for x in X: self.sculpture('cartouche', CARTOUCHE, o, t, n, x, 14.6, 0.15, 0.4, 2.4, 1.6)

    def pavillon_angle(self, s, y, v):
        """Un pavillon carré en saillie dans l'angle de la cour : un grand arc par face, on passe dessous ; `s` côté, `y` nu de la cour, `v` vers la cour."""
        Q = self.Q; x0, x1 = COUR - ANGLE, COUR; y1 = y + v * ANGLE; m, l = ANGLE / 2, ANGLE / 2 - PILE; ya, yb = sorted((y, y1)); xa, xb = sorted((s * x0, s * x1))
        murs = {}
        for cle, n in (('cour', (-s, 0)), ('milieu', (0, v)), ('galerie', (s, 0)), ('fond', (0, -v))):
            t = (-n[1], n[0]); c = ((xa + xb) / 2 + n[0] * m, (ya + yb) / 2 + n[1] * m); murs[cle] = ((c[0] - t[0] * m, c[1] - t[1] * m), t, n)
        for cle, M in murs.items():
            if cle in ('cour', 'milieu'): self.arcade(*M, 0, ANGLE, 0.0, 7.0, [m], l, 4.7, 0.0, PILE, 6); self.arcade(*M, 0, ANGLE, 7.6, 13.4, [m], l, 11.1, 0.0, 0.8, 6); self.bandeaux(*M, 0, ANGLE, 0.0)
            else: self.percer(*M, 0, ANGLE, 0.0, 6.75, [(m, l, 0.0, 4.7, l, None)], PALE, 0.0, PILE, 6, 0.8, cadre=0, appui=0)
            # le revers de l'arc, vu de dessous
            o, t, n = M; self.percer((o[0] - n[0] * PILE, o[1] - n[1] * PILE), (-t[0], -t[1]), (-n[0], -n[1]), -m - l, -m + l, 0.0, 6.75, [(-m, l, 0.0, 4.7, l, None)], PALE, 0.0, 0.0, 6, cadre=0, appui=0)
        Q.bloc(xa + 0.5, ya + 0.5, xb - 0.5, yb - 0.5, 6.7, 7.62, PALE, 'hb', 0.75)
        # l'étage : une loge ouverte sur la cour, fermée au fond
        for cle in ('galerie', 'fond'): o, t, n = murs[cle]; self.boite_mur((o[0] - n[0] * 0.4, o[1] - n[1] * 0.4), t, (-n[0], -n[1]), 0, 7.6, ANGLE, 13.4, 0, 0, OCRE, 'f', 0.6)
        Q.bloc(xa + 0.5, ya + 0.5, xb - 0.5, yb - 0.5, 13.2, 13.2, PALE, 'b', 0.7)
        for x in (x0 + PILE / 2, x1 - PILE / 2):
            for q in (y + v * PILE / 2, y1 - v * PILE / 2): self.solide(s * x, q, PILE / 2, PILE / 2, 'zone-colonne', 7.0)
        u, w = sorted((s * (x0 - 0.5), s * (COUR + 9.0))); p, q = sorted((y1 + v * 0.5, y - v * 9.0)); Q.bloc(u, p, w, q, 14.6, 15.3, PALE, 'bsnoe'); self.comble(u, p, w, q, 15.3, 8.6, 2.4)
        self.O.boite(xa + 0.3, ya + 0.3, xb - 0.3, yb - 0.3, 7.0, 20.0); self.ombres_poly.append(([(xa, ya), (xb, ya), (xb, yb), (xa, yb)], 15.0))

    def portail_nord(self):
        """Portail nord de la cour : avant-corps de trois arcades, cadrans solaires entre les arcs de l'étage, fronton sculpté. L'arc du passage est plus large que les autres, pour la caméra."""
        o, t, n = (COUR, FOND), (-1, 0), (0, 1); u, v = COUR - PORTAIL, COUR + PORTAIL; d = 0.6; l = 2.4; S = 5.3
        self.percer(o, t, n, u, v, 0, 7.0, [(COUR - S, 1.3, 0, 4.7, 1.3, 'grand'), (COUR, l, 0, 4.2, l, None), (COUR + S, 1.3, 0, 4.7, 1.3, 'grand')], d=d, prof=0.8, seg=8, bas=0.8, cadre=0.3, av=0.1, cle=True)
        self.percer(o, t, n, u, v, 7.6, 13.4, [(COUR - S, 1.25, 7.7, 11.2, 1.25, 'grand'), (COUR, 1.5, 7.7, 11.2, 1.5, 'grand'), (COUR + S, 1.25, 7.7, 11.2, 1.25, 'grand')], d=d, prof=0.6, seg=7, cadre=0.3, av=0.1, cle=True, appui=0); self.bandeaux(o, t, n, u, v, d, 'gd')
        for s in (u, v): self.boite_mur(o, t, n, s, 0, s, 14.6, 0, d, PIERRE, 'g' if s == u else 'd')
        for x in (-2.75, 2.75): self.rect('cadran', o, t, n, COUR + x - 0.7, 10.6, COUR + x + 0.7, 12.0, d + 0.06); self.boite_mur(o, t, n, COUR + x - 0.7, 10.6, COUR + x + 0.7, 12.0, d, d + 0.06, PALE, 'gdhb')
        for x in (-S, 0, S): h = 1.5 if x == 0 else 1.25; self.rect('balustres', o, t, n, COUR + x - h, 7.68, COUR + x + h, 8.5, d - 0.15); self.boite_mur(o, t, n, COUR + x - h, 8.5, COUR + x + h, 8.66, d - 0.3, d - 0.02, PALE, 'fh')
        self.fronton(o, t, n, u, v, 14.6, 18.8, d, carreau='tympan'); Q = self.Q
        for s in (-1, 1): self.solide(s * (l + PORCHE + 0.2) / 2, FOND, (PORCHE + 0.2 - l) / 2, 0.6, 'zone-colonne', 7.0); self.solide(s * S, FOND + 0.2, 2.2, 0.4, 'zone-colonne', 7.0); Q.plan([(s * l, FOND - 0.2, 0), (s * PORCHE, FOND - 0.2, 0), (s * PORCHE, FOND - 0.2, 7.0), (s * l, FOND - 0.2, 7.0)], PALE, (0, -1, 0), 0.5)

    def portail_soldats(self):
        """Portail de l'église des Soldats : deux ordres de quatre paires de colonnes, porte cintrée au milieu, portes droites et yeux ronds sur les côtés, fronton à l'horloge."""
        o, t, n = (-COUR, SUD), (1, 0), (0, -1); Q = self.Q; S = 4.55; d = 0.2; u, v = COUR - PORTAIL, COUR + PORTAIL
        self.percer(o, t, n, u, v, 0, 7.0, [(COUR - S, 0.66, 0.6, 3.7, 0, 'porte'), (COUR, 1.3, 0.3, 4.2, 1.3, 'portail'), (COUR + S, 0.66, 0.6, 3.7, 0, 'porte')], d=d, prof=0.5, seg=8, bas=0.8, cadre=0.24, av=0.1, cle=True, appui=0)
        self.percer(o, t, n, u, v, 7.0, 15.0, [(COUR - S, 0.66, 8.9, 11.2, 0, 'croisee'), (COUR + S, 0.66, 8.9, 11.2, 0, 'croisee'), (COUR, 1.5, 8.4, 11.6, 1.5, None)], d=d, prof=0.45, seg=8, cadre=0.24, av=0.1, cle=True)
        # la niche haute et sa statue
        for s in (-1, 1): Q.plan([(s * 1.5, SUD, 8.4), (s * 1.5, SUD + 2.0, 8.4), (s * 1.5, SUD + 2.0, 13.2), (s * 1.5, SUD, 13.2)], OCRE, (-s, 0, 0), 0.55)
        Q.plan([(-1.5, SUD + 2.0, 8.4), (1.5, SUD + 2.0, 8.4), (1.5, SUD + 2.0, 13.2), (-1.5, SUD + 2.0, 13.2)], OCRE, (0, -1, 0), 0.62); Q.plan([(-1.5, SUD, 13.15), (1.5, SUD, 13.15), (1.5, SUD + 2, 13.15), (-1.5, SUD + 2, 13.15)], OCRE, (0, 0, -1), 0.6)
        Q.bloc(-0.9, SUD + 0.2, 0.9, SUD + 1.6, 8.4, 9.0, PALE, 'hsoe'); self.statue('invalides-capitaine', 0, SUD + 0.95, 9.0, -math.pi / 2, BRONZE)
        for s in (-S, S): self.disque('oculus', o, t, n, COUR + s, 12.75, 0.6, d + 0.03, 12, 0.2)
        for z0, z1 in ((7.0, 8.4), (14.0, 15.6)): self.entablement(o, t, n, COUR - 7.6, COUR + 7.6, z0, z1, 1.3, 0.6); self.frise('denticules', o, t, n, COUR - 7.7, COUR + 7.7, z0 + 0.6 * (z1 - z0), z0 + 0.87 * (z1 - z0), 1.66)
        for s in (-1, 1):
            for x in (2.55, 6.55): a, b = sorted((s * (x - 1.0), s * (x + 1.0))); Q.bloc(a, SUD - 1.55, b, SUD, 0, 0.62, PALE, 'hsoe')
            for x in (2.0, 3.1, 6.0, 7.1):
                for z0, z1 in ((0.62, 7.0), (8.4, 14.0)): self.colonne(s * x, SUD - 0.95, z0, z1, 0.37, 8, base=z0 < 1)
            a, b = sorted((s * 3.55, s * 5.55)); [Q.bloc(a, SUD - 1.5 + 0.45 * i, b, SUD, 0, 0.2 + 0.2 * i, SALE, 'hs') for i in range(3)]
            for x, y in ((3.48, 5.62), (2.38, 2.72), (6.38, 6.72)): a, b = sorted((COUR + s * x, COUR + s * y)); self.rect('balustres', o, t, n, a, 8.4, b, 9.3, 1.0) if y - x > 1 else self.boite_mur(o, t, n, a, 8.4, b, 9.3, 0.9, 1.0, PALE, 'f'); self.boite_mur(o, t, n, a, 9.3, b, 9.45, 0.8, 1.1, PALE, 'fh')
            self.solide(s * 4.575, SUD - 0.85, 3.025, 0.85, 'zone-portique', 8.0)
        self.fronton(o, t, n, COUR - 7.6, COUR + 7.6, 15.6, 20.0, 1.3); self.disque('horloge', o, t, n, COUR, 17.35, 1.05, 1.36, 14, 0.2)
