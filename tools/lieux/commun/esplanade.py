"""Esplanade des Invalides. T784 : le brouillon commun sur le relevé. T785, étape 1 : volumes, lumière, sol. Tout est dans le repère du lieu :
x vers l'ouest (rue Fabert), y vers le dôme. Cotes et choix : docs/details-esplanade.md."""
import json, math, os

import numpy as np
from PIL import Image, ImageFilter

import bourbon as BB
import bourbon_decor as DC
import boutiques_esplanade as BE
import brouillon as B
import esplanade_decor as DE
import etoile as ET
import facade_aerogare as FA
import notables_esplanade as NE
import facades as FC
import gare as GA
import plan_lieu as PLN
import raccord as RA
import sol_lieu as SL
import sol_rue as SR
import volumes as VO
from repere import Repere, aire_s, dedans, net, oreilles
from sol_jardin import GRAIN_SABLE, sol_perce
from zones_outils import Maille, ReliefRenvoi, trancher

PAS_BARRIERE = 8.0                 # m
PRES_PORTE = 45.0                  # m : autour de la porte de `bourbon`, ce qui ferme l'aire se voit des deux côtés
FONTE = (58, 66, 62)
PORTEE = 80                        # m : au-delà, ni les encadrements des rez-de-chaussée d'une rue, ni les joints et menuiseries de l'aérogare et du pavillon
COUPE_RUE, COUPE_GARE = 265.0, 46.0   # m : les reliefs fins d'une rue, ou de l'aérogare, en deux bouts ; d'un seul tenant, la boîte (droite dans le repère du jeu) atteindrait l'autre rue
PROCHE = 10.5                      # m : les voisins qui ferment un houppier
ECART_ARBRES = 6.9                 # m : entre deux arbres hors des quinconces ; les tilleuls des mails y sont tous (`esplanade_decor.py`)
# un point de chaque bâtiment dessiné ici : (point, dessin). Les hauteurs sans égout relevé sont des estimes
EDIFICES = [((-98.0, 80.0), 'aerogare'), ((-85.0, 100.0), None), ((-140.0, 20.0), 'pavillon'), ((-145.0, 100.0), 'ministere'), ((90.0, 68.0), 'terrasse'), ((90.0, 99.0), 'commissariat'),
            ((-24.0, -27.0), None), ((24.0, -22.5), None), ((-9.5, 515.5), 'poste'), ((9.5, 515.5), 'poste'),
            ((140.0, 90.0), 'finlande'), ((140.0, 176.0), 'autriche'), ((-140.0, 246.0), 'canada'), ((-140.0, 340.0), 'strategie'), ((-140.0, 357.0), 'justice')]
# les édifices notables à façade sur rue : (faîte, forme et hauteur du comble, sens de la rue sur x) ; l'égout est celui du relevé, sauf l'Autriche (photo)
HOTELS = {'finlande': (24.5, 'flat', 0, -1), 'autriche': (16.3, 'mansard', 4.2, -1), 'canada': (20.7, 'mansard', 3.2, 1), 'strategie': (16.5, 'mansard', 3.0, 1), 'justice': (15.8, 'mansard', 2.8, 1)}
# les fronts de la rue latérale, prolongés de l'arrêt des façades du relevé à l'écran du fond (x = −169,7) : (de, à, corniche)
RUE_LATERALE = [((-164.4, 305.62), (-170.2, 305.16), 14.5), ((-170.2, 314.04), (-164.7, 314.32), 13.0)]
GUERITE = (113.6, 110.4)
# deux petits corps accolés à l'aérogare, trop petits pour les immeubles du plan (relevé, égout 7 m)
ANNEXE = [(-79.4, 122.9), (-66.6, 122.9), (-66.6, 126.5), (-68.3, 126.5), (-68.3, 129.7), (-79.4, 129.7)]
QUAI = 2.0                         # y où s'arrête le pavillon bas : devant, c'est le quai praticable de `bourbon` (T715)
# les deux descentes vers les sous-sols, de la rue Fabert (x = 117) à leur bouche (x = 91) : (axe, demi-largeur) ; fond estimé (16 % sur 26 m)
RAMPES, HAUT_R, BOUCHE, FOND = [(86.0, 2.4), (117.0, 3.2)], 117.0, 91.0, -4.2
# teintes finales du sol (la clarté du lieu est déjà dedans)
GRAVIER, TERRE, BITUME, PARVIS = (232, 220, 188), (216, 196, 156), (184, 180, 168), (214, 206, 184)
TON = (0.86, 0.84, 0.79)           # la pierre de l'aérogare est plus soutenue que celle du palais (photo : c0b997)
BORDURE_H, BORDURE_L = 0.27, 0.34
CENTRE = 472.0                     # y du refuge ovale du rond-point du Bleuet
SORTIE = 499.0                     # y où l'aire touche la porte d'`invalides`
PORTE = 499.9                      # y de cette porte
AXE = 14.6                         # bord des pelouses sur l'avenue


def couper(c, k, v, cote):
    """Le contour coupé à la coordonnée `k` = v ; `cote` 1 garde au-delà, -1 en deçà."""
    r = []
    for a, b in zip(c, c[1:] + c[:1]):
        A, Z = (a[k] - v) * cote, (b[k] - v) * cote
        if A >= 0: r.append(tuple(a))
        if A * Z < 0: t = A / (A - Z); r.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return r


RECUL_NU = 0.1                                                                   # T1060 : un mur nu habillé, derrière l'alignement des façades (m)


class FeuilleDroite(SL.FeuilleLieu):
    """Feuille d'un seul tenant : repliée en deux colonnes, elle peignait 2 222 m de long pour 596 utiles (1,1 m par texel, grain étiré)."""
    def _droite(self, cadre, fond, taille):
        x0, x1, y0, y1 = cadre; self.pliee = self.tourne = False; self.W, self.H = taille; self.pli = (y0 + y1) / 2
        self.ech = max((x1 - x0 + 6) / SL.LX, (y1 - y0 + 6) / SL.LY); self.LX, self.LY, self.X0, self.Y0 = SL.LX * self.ech, SL.LY * self.ech, x0 - 3.0, y0 - 3.0
        self.x, self.y = np.meshgrid(self.X0 + (np.arange(self.W) + 0.5) / self.W * self.LX, self.Y0 + (np.arange(self.H) + 0.5) / self.H * self.LY)
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond; self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 1] = 255; self.ombre = np.zeros((self.H, self.W))
        c = [self.monde(x, y) for x in (x0, x1) for y in (y0, y1)]; self.origine = (min(q[0] for q in c), min(q[1] for q in c))

    def uv(self, x, y): return self.local(x, y)

    def rendre(self): plein, demi, masque = self.plans(); self.plein, self.masq = plein, masque; return self._cartes(plein, demi, masque, self.W, self.H)


class Bordures:
    """Bordures de pierre basse des pelouses, dans la forme que `rendre_sol` lit d'un profil de rue."""
    traits = ()

    def __init__(self, polys):
        self.bordurettes = []
        for c in polys:
            c = c if aire_s(c) > 0 else c[::-1]; d = VO.retrait(c, BORDURE_L); F, G = c + c[:1], d + d[:1]
            for a, b, e, f in zip(F, F[1:], G, G[1:]):
                L = math.dist(a, b); n = (b[1] - a[1]) / L, (a[0] - b[0]) / L
                self.bordurettes += [(*a, *b, *n, BORDURE_H, BORDURE_L), (*f, *e, -n[0], -n[1], BORDURE_H, 0.01)]


class Esplanade(B.Brouillon):
    FEUILLE = FeuilleDroite
    murer, dessus, bloc, cacher, masse = BB.Bourbon.murer, BB.Bourbon.dessus, BB.Bourbon.bloc, BB.Bourbon.cacher, BB.Bourbon.masse

    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, d); p = self.p
        self.pelouses = [self.simple(q) for q in (net(q['s']) for q in p.d['pelouses'] if len(q.get('s', ())) >= 3) if self.des_parterres(q)]
        # rond-point du Bleuet : un anneau autour du refuge ovale (relevé), que les files du relevé laissaient en demi-lune
        X, Y = p.X[None, :], p.Y[:, None]; tour = (np.abs(X) < 30) & (Y > 455) & (Y < 492); p.chaussee = (p.chaussee | tour) & ~self.ovale(X, Y, 23.5, 15.5)
        self.pelouses.append([(18.5 * math.cos(a), CENTRE + 10.5 * math.sin(a)) for a in np.arange(24) * math.pi / 12])
        p.bati |= p.masque([ANNEXE]); p.libre &= ~p.bati; p.herbe = p.masque(self.pelouses) & ~p.bati
        self.tremies = [[(BOUCHE, y - e), (HAUT_R, y - e), (HAUT_R, y + e), (BOUCHE, y + e)] for y, e in RAMPES]
        self.trou = p.masque(self.tremies); p.chaussee &= ~p.elargir(self.trou, 0.5)
        self.edifices = [(i, c, k) for i, (c, _) in enumerate(p.immeubles) for q, k in EDIFICES if dedans(c, *q)]
        if len(self.edifices) != len(EDIFICES): raise SystemExit('esplanade : édifices absents du relevé : %s' % [q for q, _ in EDIFICES if not any(dedans(c, *q) for _, c, _ in self.edifices)])
        p.exclus |= {i for i, *_ in self.edifices}; self.rangs = p.rangees()
        self.Q, self.nu, self.fin_gare, self.fin_min = (ReliefRenvoi(self.O, TON, FC.RENVOI, 0.4) for _ in range(4)); self.fin = self.FA.fin = ReliefRenvoi(self.O, FC.PIERRE_SOLEIL, FC.RENVOI, 0.4)

    @staticmethod
    def ovale(X, Y, a, b): return (X / a) ** 2 + ((Y - CENTRE) / b) ** 2 < 1

    @staticmethod
    def des_parterres(c):
        x, y = (sum(q[k] for q in c) / len(c) for k in (0, 1)); return abs(x) < 70 and 40 < y < 500 and aire_s(c) ** 2 > 400 ** 2

    @staticmethod
    def simple(c):
        """Le contour sans ses sommets à moins de 25 cm de la corde ni ses côtés de moins de 60 cm."""
        c = [tuple(q) for q in c]; k = 0
        while k < len(c) and len(c) > 4:
            a, b, e = c[k - 1], c[k], c[(k + 1) % len(c)]
            if B.dist(b, a, e) < 0.25 or math.dist(a, b) < 0.6: c.pop(k); k = max(0, k - 1)
            else: k += 1
        return c

    # --------------------------------------------------------------- arrêts, arbres
    def fermer_rue(self, u, w):
        """Barrières de ville à travées larges, d'une seule face : le bord de l'aire fait plus d'un kilomètre. Au bout du passage vers
        `invalides`, rien de fixe : `porte-invalides` y ferme, et 6 m restent libres devant."""
        if min(u[1], w[1]) > SORTIE: return
        L = math.dist(u, w); x, y, nx, ny = self.porte[:4]; d = [(q[0] - x) * nx + (q[1] - y) * ny for q in (u, w)]; e = min(d)
        if 1.2 < e < 6 and abs(d[1] - d[0]) > 4 and L < 60:                       # T789 : de la porte à la première travée, le bord de l'aire arrêtait sans rien montrer
            k = (e - 1.2) / abs(d[1] - d[0]); v = ((w[0] - u[0]) * k, (w[1] - u[1]) * k); u, w = ((u[0] - v[0], u[1] - v[1]), w) if d[0] < d[1] else (u, (w[0] + v[0], w[1] + v[1])); L = math.dist(u, w)
        R = Repere(self.F, *u, math.atan2(w[1] - u[1], w[0] - u[0]), self.solide); n = max(1, round(L / (PAS_BARRIERE / 2 if L > 80 else PAS_BARRIERE)))     # T789 : la longue lisse de l'aérogare, suivie de près, a un poteau tous les 4 m
        t = max(0.0, min(L, (x - u[0]) * R.c + (y - u[1]) * R.s)); pres = math.dist((x, y), (u[0] + R.c * t, u[1] + R.s * t)) < PRES_PORTE
        if pres and L < 60:
            # T789 : autour de la porte de `bourbon`, la caméra passe derrière la barrière, qui n'a qu'une face : il en restait un trait vert au sol. Une haie en bac, comme au bout du quai
            R.bloc(0, -0.32, L, 0.32, 0, 0.45, (186, 180, 168), 'hsnoe'); R.bloc(0.08, -0.25, L - 0.08, 0.25, 0.45, 1.05, (70, 104, 54), 'hsnoe'); R.solide(L / 2, 0, L / 2, 0.32, 'zone-borne', 1.0); return
        # T789 : `u` vers `w` laisse l'aire du côté 'n' ; peintes au 's', elles ne montraient au marcheur que leur dessus, un trait noir posé sur le dallage
        dos = 's' if pres else ''
        for i in range(n + 1): x = i * L / n; R.bloc(x - 0.05, -0.05, x + 0.05, 0.05, 0, 1.05, FONTE, 'n' + dos)
        for z, faces in ((0.22, 'n' + dos), (0.92, 'hn' + dos)): R.bloc(0, -0.03, L, 0.03, z, z + 0.07, FONTE, faces)
        R.solide(L / 2, 0, L / 2, 0.1, 'zone-borne', 1.0)

    points = staticmethod(lambda a: PLN.points(a)[0])

    def meubler_rue(self): DE.meubler(self); self.joueurs = DE.petanque(self)

    def arbres_releve(self, x0, x1, y0, y1):
        gardes, tous = [], self.d['ville']['arbres']; mail = sorted((a for a in tous if DE.du_mail(a)), key=lambda a: (a['p'][1], a['p'][0]))
        for a in sorted((a for a in tous if not DE.du_mail(a)), key=lambda a: (round(a['p'][1]), a['p'][0])):
            if all(math.dist(a['p'], b['p']) >= ECART_ARBRES for b in gardes) and not self.p.lire(self.p.elargir(self.trou, 2.0), *a['p']): gardes.append(a)
        self.d = {**self.d, 'ville': {**self.d['ville'], 'arbres': gardes}}
        super().arbres_releve(x0, x1, y0, y1); self.alleger_houppiers(); DE.mails(self, mail)
        NE.feuillages(self.H, [((113.7, 62.2), (113.7, 75.6), (1, 0), 1.7), ((113.7, 75.6), (67.0, 74.9), (0, 1), 1.7), ((70.95, 61.6), (113.7, 62.2), (0, -1), 1.7), ((66.95, 74.9), (66.95, 47.8), (-1, 0), 1.7),
                               ((70.7, 107.1), (70.7, 91.7), (-1, 0), 1.8), ((136.0, 196.0), (136.0, 184.8), (-1, 0), 3.4)])
        self.vertes = [c for c, _ in self.p.contours(self.p.herbe, 0.5, 25.0)]
        # l'aire ne s'arrête que sur ses bords : un bâtiment pris dedans se traverserait
        for c, _ in self.p.immeubles:
            x0, x1, y0, y1 = (f(q[i] for q in c) for i in (0, 1) for f in (min, max))
            x, y = (x0 + x1) / 2, (y0 + y1) / 2
            # une boîte à la boîte englobante (les emprises sont dans l'axe), leurs murs débordent les bandes de `remplir`
            if any(PLN.dans_boite(b, x, y, -3) for b in self.aire): self.solide(x, y, (x1 - x0) / 2 + 0.2, (y1 - y0) / 2 + 0.2, 'zone-pavillon', 3.0 if any(c is q and k in ('commissariat', 'terrasse') for _, q, k in self.edifices) else 8.0)

    def alleger_houppiers(self):
        """Le dessus de la nappe basse, que personne ne voit d'en dessous, s'en va partout ; la carte du coeur, dès deux voisins à moins de `PROCHE` ; une charpentière
        aussi, dès quatre. Les tirages, eux, sont déjà faits : les autres cartes ne bougent pas."""
        H, P = self.H, [q[:2] for q in self.troncs]; n = 60
        if H.n() != n * len(P): raise SystemExit('esplanade : %d sommets de houppiers pour %d arbres' % (H.n(), len(P)))
        ote = lambda v: {4 * f + k for f in (12,) + (10, 11) * (v > 1) + (2, 3) * (v > 3) for k in range(4)}; A = {q: [] for q in H.a}; o = 0; I = []
        for i, p in enumerate(P):
            x = ote(sum(math.dist(p, q) < PROCHE for q in P) - 1); S = [k for k in range(n) if k not in x]; m = {i * n + k: o + j for j, k in enumerate(S)}; o += len(S)
            for q, c in H.attrs.items():
                for k in S: A[q] += H.a[q][(i * n + k) * c:(i * n + k + 1) * c]
            I += [m[k] for k in H.idx[i * 90:(i + 1) * 90] if k in m]
        H.a, H.idx = A, I

    # --------------------------------------------------------------- volumes
    def acrotere(self, c, z, h=0.9):
        """Garde-corps plein au bord d'un toit plat (la balustrade vient avec les façades)."""
        c = c if aire_s(c) > 0 else c[::-1]; a, b = VO.retrait(c, 0.05), VO.retrait(c, 0.4); F, G = a + a[:1], b + b[:1]
        for i in range(len(a)):
            L = math.dist(F[i], F[i + 1])
            if L < 0.05: continue
            n = (F[i + 1][1] - F[i][1]) / L, (F[i][0] - F[i + 1][0]) / L
            self.nu.plan([(*F[i], z), (*F[i + 1], z), (*F[i + 1], z + h), (*F[i], z + h)], BB.PALE, (*n, 0))
            self.nu.plan([(*F[i], z + h), (*F[i + 1], z + h), (*G[i + 1], z + h), (*G[i], z + h)], BB.PALE, (0, 0, 1))

    def aerogare(self, c):
        """L'emprise relevée dit ses quatre côtés à 60 cm près ; ses façades sont dans `facade_aerogare.py`."""
        x0, x1, y0, y1 = min(v[0] for v in c), max(v[0] for v in c), min(v[1] for v in c), max(v[1] for v in c); self.gare = (x0 + 0.6, x1 - 0.5, y0, y1)
        FA.aerogare(self.nu, *self.gare, self.fin_gare); self.cacher([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], 0, FA.HAUT)
        for k in range(3): self.bloc(-95.8, 29.9 + 0.2 * k, 4.8 - 0.35 * k, 1.5 - 0.2 * k, 0.15 * k, 0.15 * (k + 1), BB.PALE)

    def rampe(self, y, e):
        """Descente entre deux murets bas de béton clair, jusqu'à une bouche sombre ; rien n'y passe : la barrière de la rue le montre."""
        Q, c, f = self.nu, (196, 192, 182), (104, 100, 94)
        Q.plan([(HAUT_R, y - e, 0), (HAUT_R, y + e, 0), (BOUCHE, y + e, FOND), (BOUCHE, y - e, FOND)], f, (FOND / (BOUCHE - HAUT_R) * -1, 0, 1))
        for s in (-1, 1):
            q = y + s * e; Q.plan([(BOUCHE, q, FOND), (HAUT_R, q, 0), (HAUT_R, q, 0.1), (BOUCHE, q, 0.1)], (150, 145, 134), (0, -s, 0))
            self.murer([(BOUCHE, q + s * 0.15), (HAUT_R, q + s * 0.15)], 0.15, 0.1, 0.95, c); self.murer([(BOUCHE, q + s * 0.15), (HAUT_R, q + s * 0.15)], -0.15, 0.1, 0.95, c)
            self.dessus([(BOUCHE, q + s * 0.15), (HAUT_R, q + s * 0.15)], -0.18, 0.18, 0.95, BB.PALE); self.bloc(HAUT_R + 0.25, q + s * 0.15, 0.25, 0.25, 0, 1.1, BB.PALE)
        Q.plan([(BOUCHE, y - e, FOND), (BOUCHE, y + e, FOND), (BOUCHE, y + e, -0.7), (BOUCHE, y - e, -0.7)], (22, 22, 24), (1, 0, 0))
        Q.plan([(BOUCHE, y - e, -0.7), (BOUCHE, y + e, -0.7), (BOUCHE, y + e, 0.1), (BOUCHE, y - e, 0.1)], c, (1, 0, 0)); self.bloc(BOUCHE - 0.15, y, 0.15, e + 0.3, 0.1, 0.95, c)
        self.ombres_poly.append(([(BOUCHE - 0.3, y - e - 0.3), (HAUT_R + 0.5, y - e - 0.3), (HAUT_R + 0.5, y + e + 0.3), (BOUCHE - 0.3, y + e + 0.3)], 0.95))
        # toute la trémie arrête, murets compris : on n'y tombe pas en les enjambant
        self.solide((BOUCHE - 0.3 + HAUT_R + 0.5) / 2, y, (HAUT_R - BOUCHE + 0.8) / 2, e + 0.3, 'zone-pavillon', 3.0)
        if y > 100: GA.barriere(Repere(self.F, HAUT_R + 0.35, y - e, math.pi / 2, lambda *a: None), 2 * e, pas=2.2)

    def ministere(self, a, b, n, L, e):
        """Les deux côtés qu'on voit ; on ne marche le long du mur qu'au sud de y = 130."""
        if n[0] < 0.9 and n[1] > -0.9 or L < 3 or a[0] < -170: return False
        FA.ministere(self.nu, a, b, e, 130 - a[1] if n[0] > 0.9 else 1e9, self.fin_min); return True

    def hotel(self, c, nom):
        """Un notable à façade sur rue ; ses mitoyens restent nus, les côtés libres (la cour et le jardin d'Autriche, l'angle de Finlande) ont des croisées à fleur."""
        z, toit, hr, rue = HOTELS[nom]
        def habit(a, b, n, L, e):
            if n[0] * rue > 0.9 and abs(a[0]) < 137: getattr(NE, nom)(self.nu, a, b, e, self.fin_min); return True
            if L < 2 or nom not in ('finlande', 'autriche') or a[0] > 165.5 and n[0] > 0: return False
            if nom == 'finlande': NE.finlande(self.nu, a, b, e, self.fin_min, False)
            else: NE.flanc(FA.Mur(self.nu, a, b, self.fin_min), e, NE.NIVEAUX_AUTRICHE)
            return True
        self.masse(self.simple(c), 0, z, toit, hr, habit=habit)

    nu_mini = 2                                                                  # T1060 : le plus petit mur nu habillé (m)

    def pan_nu(self, a, b, z, h, n):
        """T1060 : un mur du noyau vu de l'aire et long de plus de `nu_mini` m reçoit façade et toit, comme place de l'Étoile (T702), mais 10 cm derrière
        l'alignement : là où une façade couvre déjà une part du mur, deux dessins dans le même plan scintilleraient."""
        fait = ET.Etoile.pan_nu(self, a, b, z, h, n)
        if fait: x0, y0, x1, y1, *r = self.nus[-1]; self.nus[-1] = (x0 - n[0] * RECUL_NU, y0 - n[1] * RECUL_NU, x1 - n[0] * RECUL_NU, y1 - n[1] * RECUL_NU, *r)
        return fait

    def immeubles_pierre(self):
        FA_, tout, vide = self.FA, self.FA.poser_rez_plat, ReliefRenvoi(None)
        def rez_plat(m, p, N, G, sa, sb, *k):
            """Un mur à plus de 28 m de l'aire ferme une cour ou une rue : ses croisées, sans leurs appuis."""
            x, y, _ = p((sa + sb) / 2, 0, 0); loin = not any(PLN.dans_boite(q, x, y, -28) for q in self.aire); P = FA_.P; FA_.P = vide if loin else self.fin
            tout(m, p, N, G, sa, sb, *k); FA_.P = P
        FA_.poser_rez_plat = rez_plat
        for i, c, k in self.edifices:
            if k == 'aerogare': self.aerogare(c)
            elif k == 'ministere': self.masse(c, 0, 14.2, 'mansard', 3.2, habit=self.ministere)
            elif k == 'pavillon': self.masse(net(couper(c, 1, QUAI, 1)), 0, 5.0, habit=lambda a, b, n, L, e: FA.pavillon(self.nu, a, b, e, self.fin_gare) if n[0] > 0.9 or n[1] < -0.9 else False)
            elif k == 'poste': NE.poste(self, math.copysign(9.0, c[0][0]), 515.5)
            elif k == 'commissariat': NE.commissariat(self, self.simple(c)); NE.guerite(self, *GUERITE)
            elif k == 'terrasse': NE.terrasse(self, self.simple(c))
            elif k in HOTELS: self.hotel(c, k)
        NE.annexe(self, ANNEXE); NE.cloture(self, 136.0, 148.6, 167.0, 184.7, 196.0)
        for a, b, h in RUE_LATERALE: NE.cote_de_rue(self.nu, a, b, h, self.fin_min)
        self.solide(-73.0, 124.7, 6.6, 2.0, 'zone-pavillon', 7.0); self.solide(-73.85, 128.2, 5.75, 1.7, 'zone-pavillon', 7.0)
        for y, e in RAMPES: self.rampe(y, e)
        self.nus = []; super().immeubles_pierre(); F = self.FA; garde = F.vitrines, F.coin, F.isole, F.nu; F.vitrines, F.coin, F.isole, F.nu = [], False, False, None
        for k, (x0, y0, x1, y1, nx, ny, h) in enumerate(self.nus):                    # T1060 : les murs de cour que le relevé laissait nus (`pan_nu`)
            L = math.dist((x0, y0), (x1, y1)); F.rangee(x0, y0, x1, y1, nx, ny, 'N', 0, 200 + k, (0, 0), maisons=[(0.0, L, h, k % 3)], toit=min(9.0, L))
        F.vitrines, F.coin, F.isole, F.nu = garde

    # --------------------------------------------------------------- sol
    def hors_chaussee(self): return ~self.p.chaussee & ~self.trou

    def mailler_sol(self):
        """Sol percé aux deux descentes, d'un seul tenant : la feuille n'est pas repliée."""
        p, Fe = self.p, self.Fe; sol = Maille({'position': 3, 'normal': 3, 'uv': 2}); x0, x1, y0, y1 = p.cadre
        m = sum(y for y, _ in RAMPES) / 2; sol_perce(sol, Fe.uv, [x0, x1], [(y0, m), (m, y1)], self.tremies)
        for ext, trous in self.dalle: SL.dalles(sol, Fe, [PLN.ponter(ext, trous)], oreilles)
        return sol

    def peindre_sol(self):
        super().peindre_sol(); p, Fe = self.p, self.Fe; L = lambda m: Fe.lire(p, m); ch, herbe = L(p.chaussee), L(p.herbe); sol = ~ch & ~herbe & ~L(p.bati); X, Y = Fe.x, Fe.y; ax = np.abs(X)
        flou = lambda m, r: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float) / 255
        g = np.random.RandomState(785); nap = lambda m: np.asarray(Image.fromarray((g.rand(int(Fe.LY / m), int(Fe.LX / m)) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255
        gros, moyen, fin = nap(14.0), nap(4.5), nap(1.3); bord = L(p.elargir(p.chaussee, 3.0)); larges = L(p.elargir(p.chaussee, 1.0))
        mail = sol & (ax > 65.5) & (ax < 119) & (Y > np.where(X < 0, 152, 134)) & (Y < 497) & ~bord
        allee = sol & (ax <= 65.5) & (ax > AXE) & (Y > 57) & (Y < 492) & ~bord & ~((ax > 44) & (Y < 150))
        allee |= sol & self.ovale(X, Y, 21.5, 13.5)
        trottoir = sol & ((Y > 134) | (ax > 112) & (Y > 45) | bord) & ~mail & ~allee
        parvis = sol & ~mail & ~allee & ~trottoir
        asphalte = ch & (Fe.masque[..., 0] == 0); Fe.rgb[asphalte] *= 1.13
        def poser(m, c, grain, k=1.0):
            """La matière, son usure et la chaleur de l'ombre que `ombre_chaude` donnait à la dalle repeinte."""
            chaud = 1 + (flou(Fe.ombre, 1.5) * self.seuil(Fe))[..., None] * np.array(self.st['ombre_chaude']); u = 1 + k * ((gros - 0.5) * 0.10 + (moyen - 0.5) * 0.10 + (fin - 0.5) * 0.045)
            Fe.rgb[m] = (np.asarray(c, float) * u[..., None] * chaud)[m]; Fe.masque[m] = grain
        poser(parvis, PARVIS, (0, 255, 0, 0), 0.4); poser(trottoir, BITUME, (0, 0, 255, 0)); poser(allee, GRAVIER, (0, 0, GRAIN_SABLE, 0)); poser(mail, TERRE, (0, 0, GRAIN_SABLE, 0))
        # la rive de granit des trottoirs, plus claire que le bitume
        rive = trottoir & larges; Fe.rgb[rive] = Fe.rgb[rive] * 0.45 + np.array(SR.DALLE) * 1.1 * 0.55
        # terre tassée et foncée au pied des arbres, passages clairs entre les rangs, feuilles
        pied = np.zeros((Fe.H, Fe.W))
        for x, y, _ in self.troncs:
            u, v = Fe.px(x, y); a, b = max(0, int(u) - 7), max(0, int(v) - 8); q = np.s_[b:int(v) + 9, a:int(u) + 8]; pied[q] = np.maximum(pied[q], np.clip(1.25 - np.hypot(X[q] - x, Y[q] - y) / 2.4, 0, 1))
        libre = mail | allee; Fe.rgb *= 1 - (pied * libre * (0.6 + 0.6 * moyen))[..., None] * np.array([0.20, 0.25, 0.33])
        Fe.rgb *= 1 + (np.clip(gros - 0.55, 0, 1) * mail)[..., None] * np.array([0.22, 0.2, 0.16]); Fe.rgb[mail & (g.rand(Fe.H, Fe.W) > 0.988)] *= (0.86, 0.80, 0.68)
        # pelouse : bandes de tonte (déjà peintes), plaques jaunies, lisière fatiguée le long de l'avenue et aux angles
        lisiere = np.clip(1 - np.abs(flou(herbe, 5.0) - 0.5) * 2, 0, 1) * herbe; use = np.clip((gros * 0.6 + moyen * 0.4 - 0.52) * 3.2, 0, 1) * herbe
        Fe.rgb += (np.array((178, 172, 92)) - Fe.rgb) * (0.30 * use + 0.38 * lisiere * (0.4 + moyen))[..., None]
        # sous les bâtiments et derrière les fronts, personne ne voit le grain : à plat, il ne pèse rien
        cache = L(p.bati & ~p.elargir(~p.bati, 1.0)) | (ax > 146) & ~ch; Fe.rgb[cache] = PARVIS
        # ombre de contact le long des bordures des pelouses
        tour = flou(L(p.masque(self.pelouses)), 1.1); Fe.ombre = np.maximum(Fe.ombre, np.round(np.clip(tour * ~herbe * 0.55, 0, 0.3) * 24) / 24); self.profil = Bordures(self.pelouses)

    def _matieres(self, mailles, textures, mats, copies):
        self.BO.verser(BB.BR.VS.joindre, self.fin, self.V)
        super()._matieres(mailles, textures, mats, copies); BB.BR.VS.joindre(self.nu, self.Q); DC.effacables(mailles, copies)
        mailles += [dict(nom=k, mat='bois-arbre', m=m, modele=True) for k, m in DE.bois()]; copies.append(dict(nom='tilleuls', modele='tilleul', mat='bois-arbre', niveaux=DE.NIVEAUX, poses=self.poses['tilleul']))
        mailles.append(dict(nom=self.nom + '-edifices', mat='vcFlatP', m=self.nu))      # T789 : d'une pièce, un appel de moins (la coupe au sud a payé l'eau de la vue de `bourbon`)
        BB.BR.VS.joindre(self.fin, self.fin_min); rues = trancher(self.fin, 'x', 0.0)
        fins = [(k + bout, q) for k, m, v in (('gare', self.fin_gare, COUPE_GARE), ('constantine', rues[0], COUPE_RUE), ('fabert', rues[1], COUPE_RUE)) for bout, q in zip('12', trancher(m, 'y', v))]
        for k, m in fins: mailles.append(dict(nom='%s-fin-%s' % (self.nom, k), mat='vcFlatP', m=m, portee=PORTEE))
        # la barrière que le jeu lève et couche à la porte d'`invalides`, sans solide : elle dessine ce qui arrête au bout du passage
        P = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4); RA.barriere(Repere(P, 0.0, PORTE, 0.0), -7.4, 7.0, 0.0, False, 4.8); mailles.append(dict(nom='porte-invalides', mat='vcFlat', m=P))


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    if fiche['paquet']['style']['commerces'] != BE.places(): raise SystemExit('la fiche ne suit plus la liste des commerces : python3 tools/lieux/commun/boutiques_esplanade.py, puis relancer')
    d = json.load(open(f, encoding='utf-8'))
    # largeurs entre bordures lues sur le relevé : le nombre de files les donnait trop étroites
    for r in d['chaussees']:
        if r.get('name') in LARGEURS: r['width'] = LARGEURS[r['name']]
    E = Esplanade(nom, fiche, d); sim, vie, mailles, *reste = E.rendre(); vie['gens'] = [[*(round(v, 2) for v in E.rl.jeu(x, y)), round(h + E.rl.a, 3)] for x, y, h in E.joueurs]
    return (sim, vie, B.CA.retirer(nom, mailles), *reste)


LARGEURS = {'Avenue du Maréchal Gallieni': 20.0}
