"""Atlas de la rue de Rivoli (T502) : notre dessin d'après les photos (docs/lieux/louvre.md), aucun pixel de photo. Comme `atlas_louvre`, chaque morceau est
un champ de hauteur en mètres, éclairé d'en haut à gauche. Les baies peintes ici tombent sur les vrais tableaux de `rivoli.Rue` (`FEN`). `preparer(lieu)` range
les morceaux du lieu : la travée des arcades est commune, l'hôtel d'angle n'est qu'à l'ouest, l'aile du Louvre qu'à l'est."""
import math

import numpy as np
from PIL import Image

import atlas_carree as AC
import atlas_louvre as AL
import figures_carree as FI
from zones_outils import Toile, webp

L, H, SUR = 1024, 1536, AC.SUR
W = 3.6                                                                      # travée des arcades
R_ARC, Z_ARC, Z_CONSOLE, Z_ETAGE, Z_CORNICHE = 1.27, 3.5, 5.3, 6.05, 17.6    # demi-ouverture et naissance de l'arc, bandeau à consoles, balcon, haut des murs
# croisées de la travée : x0, x1, bas, haut (le bas compté du balcon ; les mêmes que dans `etage`)
FEN = ((1.16, 2.44, 0.1, 3.05), (1.16, 2.44, 4.45, 6.95), (1.2, 2.4, 8.3, 10.55))
COMMUN = dict(arc=(W, 5.3, 78), etage=(W, 11.55, 74), etage2=(W, 11.55, 74), console=(W, 0.75, 84), vitrine=(W, 5.3, 70), vitrine2=(W, 5.3, 70), vitrine3=(W, 5.3, 70), nu=(3.6, 3.6, 40), zinc=(2.4, 6.0, 44), lucarne=(1.7, 2.3, 84),
              lucarne2=(1.3, 1.5, 70), souche=(2.2, 3.0, 44), plafond=(3.6, 3.7, 30), sombre=(0.8, 1.0, 20), dehors=(6, 6, 22))
PLUS = {'rivoli': dict(hotel=(4.3, 17.6, 56), chaine=(0.8, 4.0, 44)), 'rohan': dict(aile=(7.1, 17.2, 50), niche=(1.3, 3.5, 60), niche2=(1.3, 3.5, 60), niche0=(1.3, 3.5, 36), rohan=(7.1, 17.2, 30), ardoise=(5, 4, 30), porte=(4.0, 6.0, 26))}
PIERRE, CLAIR, OCRE = np.array([230, 216, 190.0]), np.array([242, 231, 208.0]), np.array([226, 202, 162.0])
VERRE, BLANC, ZINC, ARDOISE = np.array([66, 72, 78.0]), np.array([226, 224, 214.0]), np.array([146, 154, 160.0]), np.array([92, 96, 104.0])
PIECES, ZONES = {}, {}


def preparer(lieu, pieces=None):
    """Étagères à la plus grande échelle qui tient (même méthode que `atlas_louvre.ranger`). `pieces` : les morceaux d'un autre lieu (T503)."""
    PIECES.clear(); PIECES.update(pieces or {**COMMUN, **PLUS.get(lieu, {})})
    for k in range(120):
        e = 1.3 * 0.985 ** k; T = {n: (round(l * p * e / 4) * 4, round(h * p * e / 4) * 4) for n, (l, h, p) in PIECES.items()}; trous, bas, Z = [], 0, {}
        for n in sorted(T, key=lambda n: (-T[n][1], -T[n][0])):
            l, h = T[n]; t = min((t for t in trous if t[2] >= l and t[3] >= h), key=lambda t: (t[3] - h, t[2] - l), default=None)
            if t is None:
                if bas + h > H: break
                t = [0, bas, L, h]; trous.append(t); bas += h
            trous.remove(t); x, y, w, q = t; Z[n] = (x, y, l, h); trous += [[x + l, y, w - l, q], [x, y + h, l, q - h]]
        if len(Z) == len(T): ZONES.clear(); ZONES.update(Z); return e
    raise SystemExit('atlas de Rivoli : les morceaux ne tiennent pas')


def uv(nom, a, b):
    x, y, l, h = ZONES[nom]; return (x + 1 + a * (l - 2)) / L, 1 - (y + h - 1 - b * (h - 2)) / H


class Champ(AL.Champ):
    def __init__(self, nom, graine, teinte=PIERRE):
        l, h, _ = PIECES[nom]; _, _, w, k = ZONES[nom]; self.nom = nom; self.l, self.h = w * SUR, k * SUR; self.r = np.random.RandomState(graine); self.mx, self.mz = self.l / l, self.h / h; self.L, self.HT = l, h
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l)); self.x, self.y = self.X / self.mx, self.Y / self.mz
        self.t = np.ones((self.h, self.l, 1)) * np.asarray(teinte, float); self.v = np.zeros((self.h, self.l), bool); self.q = np.ones((self.h, self.l))

    def croisee(self, x0, y0, x1, y1, cols=2, rangs=3, m=None, clair=1.0, store=0.0):
        """Porte-fenêtre blanche à deux vantaux : reflet du ciel et des arbres, voilage derrière, store de toile baissé de `store`."""
        q = (self.x > x0) & (self.x < x1) & (self.y > y0) & (self.y < y1) if m is None else m; l, h = (x1 - x0) / cols, (y1 - y0) / rangs; u, w = (self.x - x0) / l, (self.y - y0) / h; i, j = np.clip(u.astype(int), 0, 15), np.clip(w.astype(int), 0, 31)
        self.met(q, -7, VERRE); g = np.clip((self.y - y0) / (y1 - y0), 0, 1); self.t[q] *= ((0.72 + 0.4 * self.r.rand(32, 16)[j, i]) * (0.75 + 0.75 * g) * clair)[q][:, None]
        voile = q & (np.abs(self.x - (x0 + x1) / 2) > (x1 - x0) * (0.24 + 0.06 * np.sin(self.y * 2))); self.t[voile] = self.t[voile] * 0.45 + np.array([196, 190, 176.0]) * 0.55 * (0.8 + 0.2 * np.sin(self.x[voile] * 60))[:, None]; self.v |= q
        b = q & ((np.abs((w + 0.5) % 1 - 0.5) * h < 0.028) | (np.abs((u + 0.5) % 1 - 0.5) * l < 0.028) | (np.abs(self.x - (x0 + x1) / 2) < 0.06) | (self.x < x0 + 0.075) | (self.x > x1 - 0.075) | (self.y < y0 + 0.16) | (self.y > y1 - 0.07)); self.met(b, -4, BLANC); self.v &= ~b
        if store > 0: s = q & (self.y > y1 - store * (y1 - y0)); self.met(s, -2, np.array([206, 198, 180.0])); self.t[s] *= (0.93 + 0.07 * np.sin(self.y[s] * 70))[:, None]; self.v &= ~s


def arc():
    """Arcade de Percier et Fontaine : pierre lisse à joints fins, imposte moulurée, arc sans clef."""
    c = Champ('arc', 1); c.mur(0.42, 1.15, 1.0, 0.25); c.pan(0, 0, W, 0.55, 5, PIERRE * 0.9); m = W / 2; r = c.dist(m, Z_ARC); h = c.y >= Z_ARC; a = np.arctan2(c.y - Z_ARC, c.x - m)
    c.met(h & (r >= R_ARC) & (r < R_ARC + 0.42), 3, CLAIR); c.met(h & (r >= R_ARC) & (r < R_ARC + 0.42) & (np.abs((a / math.pi * 13) % 1 - 0.5) > 0.475), 1.2); c.met(h & (r >= R_ARC + 0.36) & (r < R_ARC + 0.44), 6, CLAIR)
    q = np.abs(c.x - m) > R_ARC; [c.met(q & (c.y > y0) & (c.y < y1), z, CLAIR) for y0, y1, z in ((3.14, 3.2, 5), (3.2, 3.36, 8), (3.36, 3.5, 12))]
    c.met((np.abs(c.x - m) < R_ARC) & (c.y < Z_ARC) | (r < R_ARC) & h, -8, PIERRE * 0.5); c.usure(0.1); c.coulures(3.14, 7, 0.10); c.ombrer(5.3, 4.2, 0.42); c.t *= (0.8 + 0.2 * np.clip(c.y / 0.8, 0, 1))[..., None]; return c.fin()


def etage(nom, g, stores):
    """Du balcon à la corniche : étage noble, second étage, corniche à modillons, attique ; chambranles simples, ni fronton ni sculpture."""
    c = Champ(nom, g); c.mur(0.44, 1.2, 1.0, 0.35); m = W / 2
    for (x0, x1, y0, y1), s, r in zip(FEN, stores, (4, 3, 3)):
        c.cadre(x0, y0, x1, y1, 0.1, 5, CLAIR); c.cadre(x0 - 0.1, y0, x1 + 0.1, y1 + 0.1, 0.07, 8, CLAIR); c.croisee(x0, y0, x1, y1, 2, r, store=s)
        if y0 > 0.2: c.pan(x0 - 0.22, y0 - 0.14, x1 + 0.22, y0, 8, CLAIR)
    c.pan(m - 0.98, 3.3, m + 0.98, 3.5, 11, CLAIR); c.pan(m - 0.9, 3.17, m + 0.9, 3.3, 5, CLAIR); c.pan(0, 3.86, W, 4.02, 7, CLAIR); c.pan(m - 0.95, 7.17, m + 0.95, 7.28, 8, CLAIR)
    c.moulures(((7.5, 7.58, 6),)); c.pan(0, 7.58, W, 7.86, -3, PIERRE * 0.72); [c.pan(0.06 + 0.3 * k, 7.6, 0.2 + 0.3 * k, 7.86, 8, CLAIR) for k in range(12)]; c.moulures(((7.86, 7.96, 9), (7.96, 8.14, 14)))
    c.pan(m - 0.86, 10.72, m + 0.86, 10.84, 7, CLAIR); c.moulures(((11.02, 11.1, 5), (11.1, 11.3, 8), (11.3, 11.55, 13))); c.t[c.y < 7.58] = (c.t * (1 - 0.34 * np.clip((c.y - 6.9) / 0.68, 0, 1) ** 1.5)[..., None])[c.y < 7.58]; c.usure(0.1); c.coulures(7.5, 9, 0.12); c.coulures(3.86, 6, 0.08); return c.fin()


def console():
    """Rang serré de consoles sous le balcon filant."""
    c = Champ('console', 5); c.pan(0, 0, W, 0.1, 6, CLAIR); c.pan(0, 0.1, W, 0.52, -7, PIERRE * 0.55)
    for k in range(8): x = 0.12 + 0.45 * k; c.pan(x, 0.12, x + 0.2, 0.52, 7, CLAIR); c.bosse(x + 0.1, 0.2, 0.1, 0.09, 6, 5)
    c.pan(0, 0.52, W, 0.62, 10, CLAIR); c.pan(0, 0.62, W, 0.75, 15, CLAIR); c.usure(0.12); return c.fin()


def vitrine(nom, g, bois, dedans):
    """Fond de galerie : pilastres de pierre, devanture de bois peint sans enseigne, imposte à petits carreaux, croisée de l'entresol sous le plafond."""
    c = Champ(nom, g, PIERRE * 0.94); c.mur(0.42, 1.2, 1.0, 0.2); m = W / 2; bois = np.array(bois, float); x0, x1 = 0.42, W - 0.42
    c.pan(x0, 0, x1, 3.3, 4, bois); c.pan(x0 + 0.1, 0.12, x1 - 0.1, 0.55, 1, bois * 0.85); [c.cadre(x0 + 0.22 + k * 0.9, 0.2, x0 + 0.86 + k * 0.9, 0.46, 0.03, 5, bois * 1.1) for k in range(3)]
    f = np.array(dedans, float); g0 = (c.x > x0 + 0.13) & (c.x < x1 - 0.13) & (c.y > 0.6) & (c.y < 2.55); c.met(g0, -8, f * 0.42); r = np.random.RandomState(g)
    c.t[g0] *= (0.7 + 0.75 * np.exp(-((c.y - 2.2) / 0.7) ** 2))[g0][:, None]                       # lumière du magasin, plus vive en haut
    for k in range(4): z = 0.72 + 0.44 * k; c.pan(x0 + 0.2, z, x1 - 0.2, z + 0.03, -7, f * 0.75, ou=g0)
    for _ in range(46): x, k, w, h = x0 + 0.25 + r.rand() * (x1 - x0 - 0.5), r.randint(4), 0.05 + 0.1 * r.rand(), 0.08 + 0.24 * r.rand(); c.pan(x - w, 0.75 + 0.44 * k, x + w, 0.75 + 0.44 * k + h, -7, f * (0.5 + 0.7 * r.rand()) * np.array([1, 0.9 + 0.2 * r.rand(), 0.8 + 0.4 * r.rand()]), ou=g0)
    c.v |= g0; [c.pan(x - 0.03, 0.55, x + 0.03, 2.6, 2, bois) for x in (x0 + 0.95, x1 - 0.95)]; c.pan(x0, 2.55, x1, 2.68, 6, bois * 1.08); q = (c.x > x0 + 0.13) & (c.x < x1 - 0.13) & (c.y > 2.72) & (c.y < 3.12); c.verre(q, 0.3, 0.41, 0.022, VERRE * 0.8, bois); c.pan(x0 - 0.06, 3.2, x1 + 0.06, 3.38, 9, bois * 1.12)
    c.pan(0, 3.38, W, 3.5, 5, CLAIR)
    # entresol : croisée basse cintrée sous le plafond, volets de bois
    c.croisee(m - 0.72, 3.62, m + 0.72, 4.85, 3, 2, clair=0.8); c.cadre(m - 0.72, 3.62, m + 0.72, 4.85, 0.09, 6, CLAIR * 0.95); c.moulures(((5.0, 5.08, 6), (5.08, 5.3, 11))); c.usure(0.1); c.t *= (0.82 + 0.18 * np.clip(c.y / 0.6, 0, 1))[..., None]; return c.fin()


def nu(): c = Champ('nu', 14); c.mur(0.44, 1.2, 1.0, 0.3); c.usure(0.1); return c.fin()


def zinc():
    """Feuilles de zinc à tasseaux tous les 60 cm, joints en travers tous les deux mètres, teintes inégales."""
    c = Champ('zinc', 20, ZINC); i, j = (c.x / 0.6).astype(int), (c.y / 2.0 + 0.5 * ((c.x / 0.6).astype(int) % 2)).astype(int); c.t *= (0.88 + 0.22 * np.random.RandomState(8).rand(8, 8)[j % 8, i % 8])[..., None]
    [c.boudin((0.6 * k * c.mx, 0), (0.6 * k * c.mx, 6 * c.mz), 3.2, 3.2, 1) for k in range(5)]; c.met(np.abs((c.y / 2.0 + 0.5 * (i % 2)) % 1 - 0.5) > 0.485, 2); c.coulures(6.0, 14, 0.10); return c.fin(ao=(4,))


def lucarne():
    """Lucarne de zinc et de bois à fronton cintré, croisée blanche."""
    c = Champ('lucarne', 10, ZINC * 0.95); m = 0.85; r = np.hypot((c.x - m) / 0.85, (c.y - 1.75) / 0.5); c.met(r > 1, 0); c.met((c.y > 1.75) & (r < 1) & (r > 0.84), 9, ZINC * 1.1); c.pan(0, 1.68, 1.7, 1.8, 11, ZINC * 1.12); c.pan(0.16, 0.05, 1.54, 1.68, 5, CLAIR); c.croisee(0.33, 0.12, 1.37, 1.6, 2, 3); c.pan(0, 0, 1.7, 0.1, 8, ZINC); return c.fin()


def lucarne2(): c = Champ('lucarne2', 11, ZINC * 0.9); c.pan(0.12, 0.05, 1.18, 1.3, 5, BLANC * 0.95); c.croisee(0.24, 0.12, 1.06, 1.2, 2, 2); c.pan(0, 1.3, 1.3, 1.5, 9, ZINC * 1.1); return c.fin()


def souche(): c = Champ('souche', 18, np.array([196, 150, 118.0])); c.assises(0.1, 0.24, 1.0, 1.2, 0.09); c.pan(0, 0, 2.2, 0.25, 5, PIERRE); c.pan(0, 2.55, 2.2, 2.8, 8, PIERRE); c.pan(0, 2.8, 2.2, 3.0, 4, np.array([176, 104, 74.0])); c.usure(0.3); return c.fin()


def plafond():
    """Plafond de la galerie : enduit crème, large moulure au bord des murs, arc doubleau à chaque pilier."""
    c = Champ('plafond', 12, np.array([222, 212, 188.0])); c.pan(0, 0, W, 0.22, 8, CLAIR); c.pan(0, 0.22, W, 0.3, 4, CLAIR); c.pan(0, 3.48, W, 3.7, 8, CLAIR); c.pan(0, 3.4, W, 3.48, 4, CLAIR); c.pan(0, 0, 0.36, 3.7, 6, CLAIR); c.pan(W - 0.36, 0, W, 3.7, 6, CLAIR); c.usure(0.16); return c.fin()


HOTEL = ((1.4, 2.9, 0.95, 2.95), (1.4, 2.9, 4.1, 7.35), (1.4, 2.9, 9.0, 12.3), (1.5, 2.8, 13.95, 15.6))   # baies d'une travée de l'hôtel : x0, x1, bas, haut


def hotel():
    """Hôtel de Saint-Florentin, d'après photo (T506) : fenêtres basses grillées, porte-fenêtres à garde-corps de fer, étage noble à balustres de pierre et tablette, petites
    croisées d'attique, corniche à modillons et balustrade. Ni refends ni arcades ; frontons, grand balcon et chaînes sont en volume (`rue_arcades.hotel`)."""
    c = Champ('hotel', 30); w = 4.3; m = w / 2; c.mur(0.46, 1.3, 0.8, 0.22); c.pan(0, 0, w, 0.85, 6, PIERRE * 0.88); fer = np.array([40, 44, 42.0])
    for (x0, x1, y0, y1), k, s in zip(HOTEL, (2, 4, 4, 2), (0, 0, 0.0, 0.3)): c.cadre(x0, y0, x1, y1, 0.2, 5, CLAIR); c.cadre(x0 - 0.2, y0, x1 + 0.2, y1 + 0.2, 0.05, 8, CLAIR); c.croisee(x0, y0, x1, y1, 2, k, store=s)
    (x0, x1, a, b) = HOTEL[0]; [c.pan(x0 + 0.1 * k - 0.014, a, x0 + 0.1 * k + 0.014, b, 7, fer) for k in range(1, 15)]; [c.pan(x0, z, x1, z + 0.03, 8, fer) for z in (a + 0.2, a + 1.0, b - 0.2)]; c.pan(x0 - 0.3, a - 0.16, x1 + 0.3, a, 9, CLAIR)
    [c.pan(m + d - 0.16, 3.2, m + d + 0.16, 3.85, 9, CLAIR) for d in (-0.8, 0.8)]; c.pan(x0 - 0.35, 3.85, x1 + 0.35, 4.05, 13, CLAIR)            # consoles et tablette du balcon de fer
    a, b = x0 - 0.12, x1 + 0.12; [c.pan(a + (b - a) * k / 18 - 0.013, 4.1, a + (b - a) * k / 18 + 0.013, 5.05, 9, fer) for k in range(19)]; [c.pan(a, z, b, z + 0.045, 10, fer) for z in (4.18, 4.42, 4.86, 5.03)]
    for k in range(6): c.met(np.abs(np.hypot(c.x - a - (b - a) * (k + 0.5) / 6, c.y - 4.64) - 0.1) < 0.018, 9, fer)
    c.moulures(((7.95, 8.1, 6), (8.1, 8.35, 11), (8.35, 8.5, 15)))
    c.pan(m - 1.25, 8.5, m + 1.25, 9.4, -5, PIERRE * 0.55, ou=np.abs(c.x - m) < 1.05); [(c.pan(x - 0.035, 8.6, x + 0.035, 9.25, 3, CLAIR), c.bosse(x, 8.82, 0.08, 0.17, 7)) for x in (m - 0.9 + 0.225 * k for k in range(9))]; c.pan(m - 1.25, 9.25, m + 1.25, 9.42, 11, CLAIR); [c.pan(m + d - 0.13, 8.5, m + d + 0.13, 9.3, 8, CLAIR) for d in (-1.12, 1.12)]
    c.consoles(m, 1.0, 12.75, 0.4); c.pan(m - 1.25, 12.75, m + 1.25, 12.95, 13, CLAIR); c.moulures(((13.3, 13.42, 5),)); c.pan(1.3, 13.78, 3.0, 13.93, 8, CLAIR)
    c.pan(0, 15.95, w, 16.25, -3, PIERRE * 0.7); [c.pan(0.06 + 0.43 * k, 15.98, 0.27 + 0.43 * k, 16.25, 8, CLAIR) for k in range(10)]; c.moulures(((16.25, 16.4, 9), (16.4, 16.65, 15), (16.65, 16.72, 5)))
    c.pan(0, 16.72, w, 17.45, -8, PIERRE * 0.5); [(c.pan(x - 0.04, 16.72, x + 0.04, 17.45, 2, CLAIR), c.bosse(x, 16.96, 0.09, 0.2, 7)) for x in (0.55 + 0.245 * k for k in range(14))]; c.pan(0, 16.72, 0.4, 17.45, 7, CLAIR); c.pan(w - 0.4, 16.72, w, 17.45, 7, CLAIR); c.pan(0, 17.42, w, 17.6, 11, CLAIR)
    c.usure(0.1); c.coulures(15.95, 9, 0.12); c.coulures(8.0, 7, 0.09); return c.fin()


def chaine():
    """Chaîne de pierre à refends d'un avant-corps : quatre assises épaisses."""
    c = Champ('chaine', 31, CLAIR); c.met((c.y / 0.5) % 1 < 0.12, -7, PIERRE * 0.6); c.usure(0.12); return c.fin()


def louvre():
    """Aile du palais sur la rue : soubassement à refends et baies cintrées, ordre colossal de pilastres jumeaux cannelés, deux rangs de croisées."""
    c = Champ('louvre', 40, PIERRE); w = 6.0; m = w / 2; c.mur(0.46, 1.25, 1.1, 0.35); q = c.y < 5.2; c.assises(0.5, 1.6, 3.0, 4, 0.035, ou=q); c.pan(0, 0, w, 0.9, 5, PIERRE * 0.88); r = c.dist(m, 3.5); h = c.y >= 3.5
    c.met(h & (r >= 0.98) & (r < 1.35) & q, 7, CLAIR); c.cintre(m, 0.98, 1.2, 3.5, 2, 3); c.pan(m - 1.25, 1.02, m + 1.25, 1.2, 10, CLAIR); c.met((np.abs(c.x - m) < 0.2) & (c.y > 4.35) & (c.y < 5.1), 11, CLAIR); c.moulures(((5.0, 5.12, 7), (5.12, 5.4, 13)))
    for s in (-1, 1):
        for e in (2.28, 2.86):                                                    # pilastres jumeaux : base, cannelures, chapiteau à feuilles
            x = m + s * e; c.pan(x - 0.25, 5.4, x + 0.25, 14.0, 7, CLAIR); [c.pan(x - 0.17 + 0.115 * k - 0.028, 6.3, x - 0.17 + 0.115 * k + 0.028, 12.9, 3) for k in range(4)]; c.pan(x - 0.31, 5.4, x + 0.31, 5.95, 10, CLAIR); c.pan(x - 0.31, 13.85, x + 0.31, 14.0, 12, CLAIR); [c.acanthe(x + 0.13 * k, 13.0, 0.36, math.pi / 2, 9) for k in (-1, 0, 1)]
    x0, x1 = m - 0.85, m + 0.85; c.cadre(x0, 6.4, x1, 9.9, 0.2, 7, CLAIR); c.croisee(x0, 6.4, x1, 9.9, 2, 4, clair=1.1); c.pan(m - 1.2, 5.42, m + 1.2, 6.2, -2, PIERRE * 0.64); [c.bosse(m - 1.0 + 0.25 * k, 5.8, 0.09, 0.26, 7) for k in range(9)]; c.pan(m - 1.3, 6.2, m + 1.3, 6.36, 10, CLAIR); c.pan(m - 1.35, 10.3, m + 1.35, 10.48, 12, CLAIR); c.guirlande((m - 0.9, 10.2), (m + 0.9, 10.2), 0.03, 0.09, 5)
    c.cadre(m - 0.72, 11.9, m + 0.72, 13.5, 0.16, 7, CLAIR); c.croisee(m - 0.72, 11.9, m + 0.72, 13.5, 2, 2); c.moulures(((14.0, 14.16, 8), (14.16, 14.4, 5), (14.4, 14.5, 9))); [c.rinceau(0.42 + 0.74 * i, 14.95, 0.24, 1 if i % 2 else -1, 3.5) for i in range(8)]
    c.pan(0, 15.4, w, 15.7, -4, PIERRE * 0.66); [c.pan(0.06 + 0.4 * k, 15.42, 0.26 + 0.4 * k, 15.7, 8, CLAIR) for k in range(15)]; c.moulures(((15.7, 15.86, 9), (15.86, 16.2, 15), (16.2, 17.2, 4))); c.usure(0.1); c.coulures(5.0, 8, 0.12); c.coulures(14.0, 10, 0.12); return c.fin()


def louvre2():
    """Fronton de l'aile, triangulaire, aux armes entre deux figures ; la découpe est dans le volume."""
    c = Champ('louvre2', 41, PIERRE * 0.86); c.r = np.random.RandomState(4); [c.gars(3.0 + s * 1.0, 0.18, 1.05, -s, 'assise', 3) for s in (-1, 1)]; c.met(np.hypot((c.x - 3) / 0.42, (c.y - 0.85) / 0.55) < 1, 8, CLAIR); [c.guirlande((3 + s * 1.7, 0.4), (3 + s * 2.4, 0.25), 0.03, 0.12, 3) for s in (-1, 1)]
    c.pan(0, 0, 6, 0.14, 9, CLAIR); c.met(np.abs(c.y - 1.95 + np.abs(c.x - 3) * 0.62) < 0.12, 12, CLAIR); c.t[c.z > 2] = CLAIR; return c.fin()


# aile de Rivoli : travée de 7,1 m, une grande baie cintrée au milieu, une niche entre deux baies (photos de mai 2025). x0, x1, bas, haut
BAIES_LOUVRE = dict(cave=(2.7, 4.4, 1.45, 2.75), rez=(2.3, 4.8, 3.55, 8.6), haut=(2.6, 4.5, 11.25, 15.3), niche=(0.0, 0.65, 4.7, 8.2), niche2=(0.0, 0.65, 11.6, 15.1))


def aile(nom='aile', noir=0.0):
    """Aile de Rivoli, sans ordre ni fronton : soubassement à soupiraux grillés, rez-de-chaussée à refends, mur à petits bossages au-dessus des arcs, étage lisse
    dont les croisées sont prises entre deux gaines à console, entablement à modillons serrés. `noir` : la pierre sombre et vermiculée du pavillon de Rohan."""
    c = Champ(nom, 40, PIERRE * (1 - noir)); clair = CLAIR * (1 - noir); w = 7.1; m = w / 2; Q = BAIES_LOUVRE; c.mur(0.52, 1.4, 1.0, 0.2); z = c.y
    c.assises(0.62, 1.7, 2.0, 2.2, 0.03, ou=(z < 3.1)); c.assises(0.55, 1.8, 2.0, 2.2, 0.035, ou=(z > 3.4) & (z < 8.0)); c.assises(0.32, 0.62, 1.6, 2.6, 0.03, ou=(z > 8.0) & (z < 10.0)); c.pan(0, 0, w, 0.7, 5, PIERRE * 0.84 * (1 - noir))
    c.moulures(((3.1, 3.2, 6), (3.2, 3.42, 12), (7.2, 7.45, 9), (10.0, 10.15, 7), (10.15, 10.5, 4), (10.5, 10.8, 13)))
    x0, x1, y0, y1 = Q['cave']; c.cadre(x0, y0, x1, y1, 0.12, 5, clair); c.pan(x0, y0, x1, y1, -9, np.array([44, 42, 40.0])); [c.pan(x0 + 0.17 * k - 0.02, y0, x0 + 0.17 * k + 0.02, y1, -3, np.array([66, 64, 60.0])) for k in range(1, 10)]
    r = 1.25; ys = y1 = Q['rez'][3] - r; d = c.dist(m, ys); h = z >= ys; c.met(h & (d >= r) & (d < r + 0.42), 7, clair); c.met(h & (d >= r + 0.34) & (d < r + 0.46), 12, clair); c.cintre(m, r, Q['rez'][2], ys, 4, 5); c.pan(m - r - 0.2, 3.35, m + r + 0.2, 3.55, 11, clair)
    x0, x1, y0, y1 = Q['haut']; c.croisee(x0, y0, x1, y1, 2, 3, clair=1.25)
    for x in (x0 - 0.42, x1 + 0.06): c.pan(x, y0 - 0.2, x + 0.36, y1 + 0.1, 8, clair); c.pan(x + 0.09, y0 + 0.2, x + 0.27, y1 - 0.9, 5, clair); c.bosse(x + 0.18, y1 - 0.45, 0.17, 0.4, 9); c.pan(x - 0.05, y1 + 0.02, x + 0.41, y1 + 0.2, 13, clair)
    c.pan(x0 - 0.5, y0 - 0.35, x1 + 0.5, y0 - 0.12, 10, clair); c.moulures(((15.55, 15.7, 6), (15.7, 15.9, 4))); c.pan(0, 15.9, w, 16.45, -4, PIERRE * 0.62 * (1 - noir)); [c.pan(0.05 + 0.444 * k, 15.94, 0.27 + 0.444 * k, 16.45, 9, clair) for k in range(16)]; c.moulures(((16.45, 16.65, 10), (16.65, 16.95, 15), (16.95, 17.2, 7)))
    if noir:                                                                 # gaines à bossages vermiculés entre les travées
        q = ((c.x < 0.75) | (c.x > w - 0.75)) & (z < 15.5) & (z > 0.7); g = np.asarray(Image.fromarray((np.random.RandomState(3).rand(int(c.h / c.mz / 0.085), int(c.l / c.mx / 0.12)) * 255).astype(np.uint8)).resize((c.l, c.h), Image.BICUBIC), float) / 255; c.z[q] = (8 + 4 * (g > 0.5))[q]; c.t[q] = (PIERRE * (1 - noir) * 0.86) * (0.86 + 0.16 * (g > 0.5))[q][:, None]; c.met(q & ((z % 0.78) < 0.06), 1)
    c.usure(0.12); c.coulures(3.1, 6, 0.10); c.coulures(10.0, 8, 0.10); c.coulures(15.5, 10, 0.12); return c.fin(force=1.0)


def niche(nom, garni):
    """Niche cintrée creusée dans l'ombre ; `garni` : un homme de guerre en pied, manteau au dos, épée ou bâton (figures originales)."""
    c = Champ(nom, 44, PIERRE * 0.66); m = 0.65; r = c.dist(m, 2.85); fond = (np.abs(c.x - m) < 0.65) & (c.y < 2.85) | (r < 0.65); c.t *= (0.72 + 0.5 * np.clip(c.x / 1.3, 0, 1))[..., None]; c.met(~fond, 9, CLAIR)
    if not garni: c.usure(0.1); return c.fin()
    c.pan(0.1, 0, 1.2, 0.3, 8, CLAIR * 0.96); a = {**(FI.CROISE if garni == 1 else FI.LEVE)}; objet = (lambda cap: cap((-1.25, 5.0), (-1.5, 0.4), 0.09, 0.07, 0.5, 0.03)) if garni == 1 else (lambda cap: cap((1.0, 7.7), (1.1, 6.6), 0.1, 0.1, 0.5, 0.03))
    s = c.z.copy(); FI.figure(c, m, 0.3, 2.72, a, 1 if garni == 1 else -1, 9, homme=True, robe=(((0.0, 4.95), (0.05, 3.6), (0.02, 2.5)), (0.5, 0.66, 0.8), 6), voiles=[FI.VOILE_DOS, (((0.7, 6.0), (1.2, 3.8), (0.9, 0.9)), (0.2, 0.32, 0.4), 4)], objet=objet); c.t[c.z > s + 0.5] = CLAIR; c.usure(0.1); return c.fin()


def ardoise(): c = Champ('ardoise', 19, ARDOISE); j = (c.y / 0.2).astype(int); u = c.x / 0.25 + 0.5 * (j % 2); i = u.astype(int); c.z = 5 * (1 - (c.y / 0.2) % 1); c.t = c.t * (0.8 + 0.4 * np.random.RandomState(9).rand(24, 24)[j % 24, i % 24])[..., None]; c.z[(u % 1) < 0.07] -= 3; return c.fin(ao=(4,))


def porte(): c = Champ('porte', 42, PIERRE * 0.8); c.mur(0.5, 1.2); c.pan(0, 5.4, 4, 6, 6); [c.pan(x, 0, x + 0.4, 5.4, 6, CLAIR * 0.85) for x in (0, 1.8, 3.6)]; return c.fin()


def sombre(): c = Champ('sombre', 25, np.array([52, 48, 42.0])); return c.fin()


def dehors():
    """Ce qu'on devine au bout d'un passage : cour claire, ciel, façade pâle."""
    c = Champ('dehors', 24, np.array([190, 208, 228.0])); c.pan(0, 0, 6, 3.4, 0, np.array([206, 194, 168.0])); [c.pan(0.2 + 0.75 * i, 1.0 + 1.15 * j, 0.55 + 0.75 * i, 1.75 + 1.15 * j, -3, np.array([120, 116, 108.0])) for i in range(8) for j in range(2)]; c.pan(0, 3.3, 6, 4.1, 0, np.array([120, 128, 140.0])); c.pan(0, 0, 6, 0.6, 0, np.array([178, 172, 156.0])); return c.fin(ao=(4,))


FAB = dict(arc=arc, etage=lambda: etage('etage', 3, (0, 0.35, 0)), etage2=lambda: etage('etage2', 6, (0.3, 0, 0.6)), console=console, vitrine=lambda: vitrine('vitrine', 51, (46, 58, 52), (238, 206, 150)), vitrine2=lambda: vitrine('vitrine2', 52, (92, 40, 36), (232, 214, 184)), vitrine3=lambda: vitrine('vitrine3', 53, (40, 44, 54), (214, 220, 226)),
           nu=nu, zinc=zinc, lucarne=lucarne, lucarne2=lucarne2, souche=souche, plafond=plafond, hotel=hotel, chaine=chaine, louvre=louvre, louvre2=louvre2, aile=aile, rohan=lambda: aile('rohan', 0.3), niche=lambda: niche('niche', 1), niche2=lambda: niche('niche2', 2), niche0=lambda: niche('niche0', 0), ardoise=ardoise, porte=porte, sombre=sombre, dehors=dehors)
MATS = dict(ardoise=Toile.MAT, dehors=Toile.MAT, sombre=Toile.MAT, zinc=Toile.ZINC, lucarne=Toile.MAT, lucarne2=Toile.MAT)


def peindre():
    a, m = np.full((H, L, 3), 128, np.uint8), np.zeros((H, L, 3), np.uint8); m[:] = Toile.PIERRE
    for n, (x, y, l, h) in ZONES.items():
        im, v = FAB[n](); a[y:y + h, x:x + l] = np.asarray(im); f = v[..., None] / 255.0; m[y:y + h, x:x + l] = np.array(MATS.get(n, Toile.PIERRE)) * (1 - f) + np.array((0, 60, 105)) * f
    return a, m


def textures():
    a, m = peindre(); q = (256, 384); m = np.dstack([np.asarray(Image.fromarray(m).resize(q, Image.BOX)), np.full(q[::-1], 255, np.uint8)])
    return [dict(nom='rue', l=L, h=H, c=0, data=webp(np.ascontiguousarray(a[::-1]), 82), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='rue-m', l=q[0], h=q[1], c=4, data=np.ascontiguousarray(m[::-1]).tobytes(), plans=1, rep=0, aniso=1)]


if __name__ == '__main__':
    import sys
    print(preparer(sys.argv[1])); Image.fromarray(peindre()[0]).save(sys.argv[2])
