"""T822, `style.facade_seine` : les façades d'un bord de Seine, écrites dans la fiche en mètres du jeu (docs/lieux/fiche.md, « Fleuve »). Le palais du Louvre
reprend la travée, la pierre et les images de `galerie` (`facade_quais.py`, `atlas_quais.py`) pour que la couture ne se voie pas ; l'aile sud de la cour Carrée
a sa travée ici ; les maisons de l'autre rive celles de `rive_gauche.py`. Tout tient dans deux appels, le mur au soleil et le mur à l'ombre ; la grille du
jardin va dans le relief du brouillon (`vcFlat`), sans appel de plus. Le dehors d'un front est à droite de la marche."""
import math

import numpy as np

import atlas_quais as AQ
import atlas_rivoli as AR
import facade_quais as FQ
import rive_gauche as RG
import rivoli as RI
import rue_arcades as RU
from atlas_rivoli import CLAIR, PIERRE, Champ
from repere import Repere
from zones_outils import SLAB_H

U, ZN, ZC = FQ.U, FQ.ZN, FQ.ZC
T, Z = 4.6, 21.4                                                             # travée de l'aile sud de la cour Carrée, dessus de sa balustrade
SUD = ((2.05, 3.65, 1.5, 4.9), (2.05, 3.65, 7.9, 11.9), (2.1, 3.6, 13.5, 16.3))      # ses baies : x0, x1, bas, haut (photos et parti de la Colonnade ; supposé)
RETRAIT = 0.38
HAUTEUR = 832                                                                 # de la feuille : 1024 x 832 et ses mips, 4,3 Mio
VERT, OR = (44, 50, 46), (186, 150, 74)


def cour():
    """Travée de l'aile sud : soubassement à refends et baie en segment d'arc, ordre colossal d'un pilastre par travée sur deux étages, entablement, balustrade."""
    c = Champ('cour', 822, PIERRE); c.mur(0.46, 1.2, 1.0, 0.3); m = 2.85; b = c.y < 5.9; c.met(b, 5, PIERRE * 0.97); c.met(b & ((c.y / 0.53) % 1 < 0.12), -2, PIERRE * 0.62); c.pan(0, 0, T, 0.9, 9, PIERRE * 0.84)
    for k, (x0, x1, y0, y1) in enumerate(SUD):
        c.cadre(x0, y0, x1, y1, 0.24, 8, CLAIR); c.croisee(x0, y0, x1, y1, 2, (4, 5, 3)[k], clair=(0.9, 1.05, 1.0)[k]); c.pan(x0 - 0.35, y0 - 0.24, x1 + 0.35, y0, 11, CLAIR)
        if k: c.pan(x0 - 0.36, y1 + 0.36, x1 + 0.36, y1 + 0.54, 13, CLAIR); c.pan(x0 - 0.3, y1 + 0.24, x1 + 0.3, y1 + 0.36, -2, PIERRE * 0.6)
        else: c.pan(m - 0.2, y1, m + 0.2, y1 + 0.55, 13, CLAIR); c.tete(m, y1 + 0.28, 0.16, 9)
    c.moulures(((5.9, 6.1, 8), (6.1, 6.5, 14))); c.guirlande((x0, 13.0), (x1, 13.0), 0.04, 0.1, 5)
    # pilastre corinthien, base, cannelures, feuilles d'acanthe
    c.pan(0.2, 6.5, 1.2, 17.4, 7, CLAIR); [c.pan(0.31 + 0.16 * k, 7.6, 0.37 + 0.16 * k, 15.9, 2, PIERRE * 0.74) for k in range(5)]; c.pan(0.08, 6.5, 1.32, 7.1, 12, CLAIR); c.pan(0.1, 17.1, 1.3, 17.4, 13, CLAIR); [c.acanthe(0.35 + 0.175 * k, 16.1, 0.5, math.pi / 2, 9) for k in range(5)]
    c.moulures(((17.4, 17.62, 8), (17.62, 17.8, 5), (17.8, 17.92, 10))); [c.rinceau(0.4 + 0.76 * i, 18.25, 0.24, 1 if i % 2 else -1, 4) for i in range(6)]; c.pan(0, 18.62, T, 18.86, -3, PIERRE * 0.55); [c.pan(0.07 + 0.46 * k, 18.64, 0.3 + 0.46 * k, 18.86, 8, CLAIR) for k in range(10)]; c.moulures(((18.86, 19.1, 10), (19.1, 19.5, 15)))
    # balustrade : socle, balustres clairs sur fond d'ombre, tablette ; un dé au droit du pilastre
    c.pan(0, 19.5, T, 19.95, 6, CLAIR); c.pan(0, 19.95, T, 21.05, -6, PIERRE * 0.42); [c.pan(1.42 + 0.29 * k, 19.95, 1.57 + 0.29 * k, 21.05, 5, CLAIR) for k in range(11)]; c.pan(0.12, 19.95, 1.28, 21.05, 8, CLAIR); c.pan(0, 21.05, T, Z, 11, CLAIR)
    c.usure(0.1); c.coulures(17.4, 10, 0.13); c.coulures(5.9, 8, 0.1); return c.fin()


AR.FAB['cour'] = cour
PIECES = {**{n: AQ.MORCEAUX['galerie'][n] for n in ('gbas', 'ghaut', 'tympan', 'tympan2')}, 'nu': (3.6, 3.6, 24), 'ardoise': (5, 4, 24), 'porte': (4.0, 6.0, 14), 'lucarne': (1.7, 2.3, 50), 'cour': (T, Z, 27),
          **{n: RG.MORCEAUX[n] for n in ('r_quai1', 'r_quai2', 'r_quai3', 'r_quai6', 'r_comble', 'r_dome')}}


class Palais(FQ.Palais):
    COUPES = 0                                                               # l'ombre d'un platane à 25 m ne vaut pas quatre fois plus de faces

    def travee(self, F, s, w):
        """Une travée de l'aile sud : trois baies en vrai tableau, le pilastre colossal en saillie, bandeau et corniche."""
        k = w / T; Q = lambda a, za, b, zb, d=0.0: self.lame(F, s + a * k, s + b * k, za, d, zb, d, 'cour', (a / T, za / Z, b / T, zb / Z)); x0, x1 = SUD[0][:2]; Q(0, 0, x0, 19.5); Q(x1, 0, T, 19.5); z = 0.0
        for _, _, y0, y1 in SUD:
            Q(x0, z, x1, y0); Q(x0, y0, x1, y1, -RETRAIT); z = y1; [self.flanc(F, s + v * k, 0, -RETRAIT, y0, y1, q, 'nu', (0, 0, 0.1, 0.9)) for v, q in ((x0, 1), (x1, -1))]; self.plat(F, s + x0 * k, s + x1 * k, -RETRAIT, 0, y0, 1, 'nu', (0, 0, 0.4, 0.1))
        Q(x0, z, x1, 19.5); Q(0.2, 6.5, 1.2, 17.4, 0.26); [self.flanc(F, s + v * k, 0.26, 0, 6.5, 17.4, q, 'nu', (0, 0, 0.07, 1)) for v, q in ((0.2, -1), (1.2, 1))]
        for za, zb, d in ((5.9, 6.5, 0.2), (18.86, 19.5, 0.6)): self.lame(F, s, s + w, za, d, zb, d, 'cour', (0, za / Z, 1, zb / Z)); self.lame(F, s, s + w, za, 0, za + 0.001, d, 'nu', (0, 0, 1, 0.05), lum='ombre', vers=(0, 0, -1)); self.lame(F, s, s + w, zb, d, zb + 0.001, -0.1, 'nu', (0, 0, 1, 0.2), vers=(0, 0, 1))
        self.lame(F, s, s + w, 19.5, 0.1, Z, 0.1, 'cour', (0, 19.5 / Z, 1, 1))

    def carree(self, points, fronton=None):
        """Aile sud de la cour Carrée : fronts de point en point, balustrade au ciel ; `fronton` : rang du front de l'avant-corps du milieu."""
        for i, F in enumerate(RU.chaine(points)):
            n = round(F.L / T)
            if n < 1: [self.lame(F, 0, F.L, za, 0, zb, 0, 'cour', (0.27, za / Z, 0.27 + 0.03 * F.L, zb / Z)) for za, zb in ((0, 6.5), (6.5, 17.4), (17.4, Z))]; continue
            [self.travee(F, F.L * j / n, F.L / n) for j in range(n)]
            if i == fronton: self.fronton(F, F.L / 2, F.L, 19.5, False, 0.7, 3.9)

    def pavillon(self, q, attique=5.4, comble=6.5):
        """Pavillon de la Grande Galerie : ses deux étages, un attique à croisées et un haut comble d'ardoise ; `q` : ses faces, d'ouest en est."""
        H = ZC - ZN; h = ZC + attique
        for F in q:
            if F.L < 4: [self.lame(F, 0, F.L, za, 0, zb, 0, c, (0.02, 0, 0.02 + F.L / U, 1)) for za, zb, c in ((0, ZN, 'gbas'), (ZN, ZC, 'ghaut'))]
            else: self.galerie(F, toit=False)
            n = max(1, round(F.L / 4.8)); w = F.L / n
            for i in range(n):
                s = i * w; self.lame(F, s, s + w, ZC, 0, h, 0, 'ghaut', (0, 0.10, 0.5, 0.78)); self.lame(F, s, s + w, h - 0.55, 0.5, h, 0.5, 'ghaut', (0, 0.93, 0.5, 1)); self.lame(F, s, s + w, h - 0.55, 0, h - 0.549, 0.5, 'nu', (0, 0, 1, 0.05), lum='ombre', vers=(0, 0, -1)); self.lame(F, s, s + w, h, 0.5, h + 0.2, -0.6, 'nu', (0, 0, 1, 0.2)); self.lame(F, s, s + w, h + 0.1, -0.6, h + comble, -2.6, 'ardoise', (0, 0, 1, 1))
            self.lame(F, 0, F.L, h + comble, -2.6, h + comble + 0.4, -2.8, 'nu', (0, 0, 1, 0.1))

    def maisons(self, F, egout, graine):
        """Rangée de maisons vue de l'autre rive : une image par travée, corniche en saillie, comble, pignons et souches."""
        r = np.random.RandomState(graine); n = max(1, round(F.L / 15.0)); w = F.L / n
        for i in range(n):
            a, b = i * w, (i + 1) * w; k = 'r_quai%d' % (1, 2, 3, 6)[r.randint(4)]; e = egout[0] + (egout[1] - egout[0]) * r.rand(); v = min(NIV_HAUT, key=lambda z: abs(z - e)); m = max(1, round(w / 6.6)); l = w / m
            [self.pan(F, a + l * j, 0, a + l * (j + 1), e, 0, k, (0, 0, 1, v / 23.2)) for j in range(m)]; self.pan(F, a, e - 0.4, b, e + 0.05, 0.45, 'nu', (0, 0.2, 1, 0.3)); self.plat(F, a, b, 0, 0.45, e - 0.4, -1, lum='ombre'); RG.toit(self, F, a, b, e, 2.8 + 1.4 * r.rand())


NIV_HAUT = [z1 + 0.95 for _, z1 in RG.NIV[2:]]                                # une maison s'arrête au-dessus d'un rang de croisées, jamais en travers


def grille(B, ligne, haut, bahut, pas):
    """Grille du jardin de l'Infante : bahut de pierre à tablette, montants à boule d'or tous les 9 barreaux, barreaux à pointe dorée, deux lisses."""
    M = B.V; z = SLAB_H; n0 = 0
    for a, b in zip(ligne, ligne[1:]):
        l = math.dist(a, b); R = Repere(M, *a, math.atan2(b[1] - a[1], b[0] - a[0])); R.bloc(0, -0.24, l, 0.24, 0.0, z + bahut - 0.14, FQ.PIERRE, 'sn'); R.bloc(-0.05, -0.31, l + 0.05, 0.31, z + bahut - 0.14, z + bahut, FQ.PALE, 'hsnoe')
        for y in (z + bahut + 0.14, z + haut - 0.42): R.bloc(0, -0.03, l, 0.03, y, y + 0.06, VERT, 'hsn')
        n = max(1, round(l / pas))
        for i in range(n):
            s = l * i / n; gros = (n0 + i) % 9 == 0; e = 0.055 if gros else 0.017; y = z + haut + (0.18 if gros else 0.0)
            if gros: R.bloc(s - e, -e, s + e, e, z + bahut, y, VERT, 'snoe'); R.bloc(s - 0.085, -0.085, s + 0.085, 0.085, y, y + 0.17, OR, 'hsnoe')
            else:
                for k in (-1, 1): R.plan([(s - e, 0.02 * k, z + bahut), (s + e, 0.02 * k, z + bahut), (s + e, 0.02 * k, y - 0.2), (s - e, 0.02 * k, y - 0.2)], VERT, (0, k, 0)); R.plan([(s - 0.045, 0.02 * k, y - 0.2), (s + 0.045, 0.02 * k, y - 0.2), (s, 0.02 * k, y)], OR, (0, k, 0))
        n0 += n


class Seine:
    def __init__(self, B, c):
        """Solides, bords et ombres tout de suite : la clôture et le sol les lisent ; les volumes à l'écriture, quand les arbres portent ombre."""
        self.B, self.c = B, c; self.l = lambda p: B.rl.lieu(*p); F = B.FL
        for L, haut in [(f['ligne'], ZC) for f in c['galerie']] + [(q, ZC + 5) for q in c['pavillons']] + [(c['carree']['ligne'], Z)]:
            L = [self.l(p) for p in L]
            for a, b in zip(L, L[1:]):
                t = math.dist(a, b); n = ((b[1] - a[1]) / t, (a[0] - b[0]) / t); mur = [(p[0] - n[0] * 0.3, p[1] - n[1] * 0.3) for p in (a, b)]; B.ombre_poly([a, b, *[(p[0] - n[0] * 13, p[1] - n[1] * 13) for p in (b, a)]], haut)
                if F.pres_aire(a, b, 1.5): F.cloison(*mur, 0.3, 'zone-facade', haut)
                else: F.bords.append((*a, *b))
        for g in c['grilles']:
            L = [self.l(p) for p in g['ligne']]
            for a, b in zip(L, L[1:]):
                if F.pres_aire(a, b): F.cloison(a, b, 0.25, 'zone-grille', 2.6)
            grille(B, L, g.get('haut', 2.7), g.get('bahut', 0.75), g['pas'])

    def rendre(self, nom):
        """(mailles, textures, matières) : le mur au soleil, le mur à l'ombre."""
        AR.H = HAUTEUR; AR.preparer(nom, PIECES); P = Palais(self.B.O); c = self.c; l = self.l
        for f in c['galerie']:
            for F in RU.chaine([l(p) for p in f['ligne']]): P.galerie(F, relief=lambda p, r=f.get('relief', 0): bool(r), graine=1)
        for q in c['pavillons']: P.pavillon(RU.chaine([l(p) for p in q]))
        P.carree([l(p) for p in c['carree']['ligne']], c['carree'].get('fronton'))
        for i, m in enumerate(c['maisons']):
            for F in RU.chaine([l(p) for p in m['ligne']]): P.maisons(F, m['egout'], 31 + i)
        return [dict(nom=nom + '-mur', mat='z-rue', m=P.soleil), dict(nom=nom + '-mur-dos', mat='z-rue-dos', m=RI.souder(P.dos, P.ombre))], AR.textures(), RU.mats()[:2]
