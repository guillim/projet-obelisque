"""Siège historique d'une grande banque, boulevard Haussmann (T569, docs/lieux/opera.md, cotes dans docs/details-haussmann.md section 8) : trois traits, relevés sur
photos libres. Le pavillon central et ses trois portails, son grand fronton sculpté sous un haut comble d'ardoise ; les deux rotondes d'angle ; le rez-de-chaussée
tout en arcades à refends, fer noir. Relief à couleurs de sommet et carreaux peints ici, rangés dans la feuille des commerces de l'est (`boutiques_est.py`).
Nom et emblème inventés (docs/lieux/enseignes.md)."""
import functools
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import atlas_magasins as AM
import enseignes_rue as ER
from silhouettes import teinte
from zones_outils import VERS_SOLEIL

SUR = AM.SUR
CLAIRE, BLONDE, SOCLE, ARDOISE, FER, OR = (222, 213, 194), (214, 201, 170), (214, 203, 188), (108, 112, 124), (34, 35, 40), (196, 156, 70)      # relief ; la feuille est peinte à K, son matériau la remonte
K, VERRE = 0.872, (0, 90, 200)                                                    # éclat de la feuille ; ce qui marque le verre dans le masque
RAY, NAISSANCE = 0.95, 5.35                                                       # demi-largeur et naissance de l'arc, les mêmes pour les baies et les portails : un seul carreau
CEL, Z_SOCLE, Z_BAS, Z_BALCON, Z_CORPS, Z_ENTAB, Z_CORNICHE, Z_ATTIQUE, Z_COMBLE, Z_FAITE = 3.1, 2.25, 7.75, 8.35, 8.5, 17.25, 18.1, 21.6, 21.95, 25.0
FEN2, FEN3, LF = (8.75, 12.2), (13.45, 16.15), 0.66                               # croisées des deux étages : bas et haut, demi-largeur
ROUGE, NOIR, BLANC = (212, 30, 46), (18, 17, 19), (248, 246, 242)

ER.RUE.update({'sg-nom': ER.E('SOCIÉTÉ GÉNÉREUSE', teinte(BLONDE, K), (92, 74, 48), 'plume', 0.17, 0.34, part=0.62), 'sg-plaque': ER.E('Société Généreuse', (22, 21, 23), BLANC, 'baton', 0.18, 0.18, part=0.6)})


class Dalle(AM.Carreau):
    """Un carreau de `w` × `h` texels pour `L` × `Z` mètres, dont le pied est à `z0`."""
    def __init__(self, w, h, L, Z, fond, z0=0.0):
        self.w, self.h, self.L, self.Z, self.z0 = w, h, L, Z, z0; self.k = w * SUR / L, h * SUR / Z; self.im, self.ms = Image.new('RGB', (w * SUR, h * SUR), fond), Image.new('RGB', (w * SUR, h * SUR), AM.MAT); self.d, self.dm = ImageDraw.Draw(self.im), ImageDraw.Draw(self.ms)

    def p(self, x, z): return x * self.k[0], (self.Z - z + self.z0) * self.k[1]
    def ligne(self, Q, c, e): self.d.line([self.p(*q) for q in Q], fill=c, width=max(1, round(e * self.k[0])), joint='curve')

    def pierre(self, c, graine, n=60, f=0.03):
        """Tons de pierre inégaux et coulures sous les saillies."""
        r = np.random.RandomState(graine); a = np.asarray(self.im).astype(float); h, w, _ = a.shape; g = np.asarray(Image.fromarray((r.rand(max(2, h // n), max(2, w // n)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255 - 0.5
        v = np.asarray(Image.fromarray((r.rand(3, max(2, w // 14)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(float) / 255 - 0.5; self.im = Image.fromarray(np.clip(a * (1 + f * 2 * g + f * v)[..., None], 0, 255).astype(np.uint8)); self.d = ImageDraw.Draw(self.im)

    def fini(self): a = lambda i: np.asarray(i.resize((self.w, self.h), Image.LANCZOS)); return a(self.im), a(self.ms)[..., 2] > 120, self.L, self.Z


def refends(t, c, pas=0.46):
    """Assises à refends : joint sombre, arête claire dessous, ton d'une assise à l'autre."""
    z, i = t.z0, 0
    while z < t.z0 + t.Z: t.r(0, z, t.L, z + pas, teinte(c, (1.0, 0.97, 1.02, 0.985)[i % 4])); z += pas; i += 1
    t.pierre(c, 5); z = t.z0
    while z < t.z0 + t.Z: t.r(0, z, t.L, z + 0.055, teinte(c, 0.52)); t.r(0, z + 0.055, t.L, z + 0.09, teinte(c, 1.1)); z += pas


def voussoirs(t, c, x, zs, ray, clef=0.5):
    """L'arc et ses claveaux rayonnants, clef saillante."""
    R = ray + 0.62; t.poly([(x + R * math.cos(math.pi * i / 24), zs + R * math.sin(math.pi * i / 24)) for i in range(25)], teinte(c, 1.03))
    for i in range(12): a = math.pi * i / 11; t.ligne([(x + ray * math.cos(a), zs + ray * math.sin(a)), (x + R * math.cos(a), zs + R * math.sin(a))], teinte(c, 0.55), 0.05)
    t.poly([(x - 0.16, zs + ray - 0.05), (x + 0.16, zs + ray - 0.05), (x + 0.25, zs + ray + clef + 0.3), (x - 0.25, zs + ray + clef + 0.3)], teinte(c, 1.1)); t.ligne([(x - 0.17, zs + ray), (x - 0.26, zs + ray + clef + 0.3)], teinte(c, 0.6), 0.04); t.ligne([(x + 0.17, zs + ray), (x + 0.26, zs + ray + clef + 0.3)], teinte(c, 0.5), 0.05)


def soubassement(t):
    """Trois assises de grands blocs lisses, joints fins, pied sali par le trottoir."""
    c = teinte(SOCLE, K); h = Z_SOCLE / 3
    for j in range(3):
        for i in range(-1, 3): x = CEL / 2 * (i + 0.5 * (j % 2)); t.r(x, h * j, x + CEL / 2, h * (j + 1), teinte(c, (1.0, 0.965, 1.02, 0.985)[(i + 1 + j * 2) % 4]))
        t.r(0, h * j - 0.012, CEL, h * j + 0.012, teinte(c, 0.68)); t.r(0, h * j - 0.034, CEL, h * j - 0.012, teinte(c, 1.05))
        for i in range(3): x = CEL / 2 * (i + 0.5 * (j % 2)); t.r(x - 0.01, h * j, x + 0.01, h * (j + 1), teinte(c, 0.72))
    for i in range(6): t.r(0, 0.05 * i, CEL, 0.05 * (i + 1), teinte(c, 0.66 + 0.055 * i))
    t.pierre(c, 11, 40, 0.035)


def carreau_bas():
    c = teinte(CLAIRE, K); t = Dalle(136, 236, CEL, Z_BAS - Z_SOCLE, c, Z_SOCLE); refends(t, c); voussoirs(t, c, CEL / 2, NAISSANCE, RAY); return t


def verriere(t, x, z0, zs, ray, logo=True):
    """Vitrage noir d'une arcade : glace qui prend le ciel, montants et arc de fer, l'emblème gravé en gris."""
    t.arc(x, z0, zs, ray, (30, 34, 42), VERRE)
    for i in range(8): z = z0 + (zs + ray - z0) * i / 8; l = ray if z < zs else math.sqrt(max(0.0, ray * ray - (z - zs) ** 2)); t.r(x - l, z, x + l, z + (zs + ray - z0) / 8, tuple(int(a + (b - a) * i / 7) for a, b in zip((20, 21, 25), (44, 50, 59))), VERRE)
    t.poly([(x - ray * 0.7, z0), (x - ray * 0.2, z0), (x + ray * 0.6, zs), (x + ray * 0.25, zs)], (46, 52, 61), VERRE)
    for u in (-0.36, 0.36): t.r(x + u * ray - 0.035, z0, x + u * ray + 0.035, zs + ray * 0.86, FER, AM.MAT)
    for z in (z0 + 1.35, zs - 0.05): t.r(x - ray, z, x + ray, z + 0.08, FER, AM.MAT)
    if logo: emblem(t, x, zs + ray * 0.36, 0.34, (116, 124, 134), (78, 86, 96), (40, 46, 54))
    b = [(x + ray * math.cos(math.pi * i / 24), zs + ray * math.sin(math.pi * i / 24)) for i in range(25)]; t.ligne([(x + ray, z0), *b, (x - ray, z0)], FER, 0.13)


def emblem(t, x, z, l, haut=ROUGE, bas=NOIR, trait=BLANC):
    """L'emblème : un carré partagé en biais, un trait blanc entre les deux. Ni les bandes ni le trait couché du vrai."""
    a = l / 2; t.poly([(x - a, z - a), (x - a, z + a), (x + a, z + a)], haut); t.poly([(x - a, z - a), (x + a, z - a), (x + a, z + a)], bas); t.ligne([(x - a, z - a), (x + a, z + a)], trait, l * 0.13)


def balustre(t):
    """Fer forgé d'un balcon, vu devant sa pierre : rinceaux, montants, main courante."""
    f = (30, 31, 35); L, Z = t.L, t.Z; t.r(0, 0, L, 0.09, f); t.r(0, Z - 0.1, L, Z, f); t.r(0, 0.19, L, 0.23, f); t.r(0, Z - 0.24, L, Z - 0.2, f); n = 6; p = L / n
    for k in range(n):
        x = p * (k + 0.5); m = Z * 0.5
        for g in (-1, 1):
            t.ligne([(x + g * p * (0.44 - 0.36 * math.cos(a)) * (1 if a < 3 else 0.6), m + g * 0.26 * math.sin(a)) for a in np.linspace(0, 4.6, 14)], f, 0.045); t.ligne([(x + g * p * 0.08, 0.22), (x + g * p * 0.36, m), (x + g * p * 0.08, Z - 0.22)], f, 0.045)
        t.rond(x, m, 0.075, 0.075, f); t.r(p * k - 0.02, 0, p * k + 0.02, Z, f)
    t.r(L - 0.02, 0, L, Z, f)


def croisee(t, x, z0, z1, l, claire=False):
    """Croisée derrière le tableau : châssis gris clair, petits bois, voilage, reflet."""
    t.r(x - l, z0, x + l, z1, (66, 62, 56)); g = l - 0.07
    for i in range(6): a, b = z0 + 0.05 + (z1 - z0 - 0.1) * i / 6, z0 + 0.05 + (z1 - z0 - 0.1) * (i + 1) / 6; t.r(x - g, a, x + g, b, tuple(int(p + (q - p) * i / 5) for p, q in zip((40, 43, 48), (88, 97, 108))), VERRE)
    for s in (-1, 1): t.poly([(x + s * g, z0 + 0.05), (x + s * g, z1 - 0.1), (x + s * g * 0.72, z1 - 0.1), (x + s * g * 0.84, z0 + 0.05)], (150, 146, 134), AM.PEINT)
    c = (150, 146, 134); t.r(x - 0.045, z0, x + 0.045, z1, c, AM.PEINT); t.r(x - l, z1 - 0.95, x + l, z1 - 0.87, c, AM.PEINT)
    for s in (-1, 1): t.r(x + s * (l - 0.035) - 0.035, z0, x + s * (l - 0.035) + 0.035, z1, c, AM.PEINT)
    t.r(x - l, z1 - 0.16, x + l, z1, (54, 50, 46))


def chambranle(t, c, x, z0, z1, l, corniche=True):
    t.r(x - l - 0.17, z0, x + l + 0.17, z1 + 0.17, teinte(c, 1.08)); t.r(x - l - 0.19, z0, x - l - 0.16, z1 + 0.17, teinte(c, 0.7)); t.r(x + l + 0.16, z0, x + l + 0.2, z1 + 0.17, teinte(c, 0.62))
    if corniche: t.r(x - l - 0.3, z1 + 0.3, x + l + 0.3, z1 + 0.44, teinte(c, 1.12)); t.r(x - l - 0.3, z1 + 0.22, x + l + 0.3, z1 + 0.3, teinte(c, 0.58)); t.r(x - l - 0.24, z1 + 0.17, x + l + 0.24, z1 + 0.22, teinte(c, 0.86))


def corps(t):
    c = teinte(BLONDE, K); x = CEL / 2; t.pierre(c, 7)
    for i in range(int((Z_ENTAB - Z_CORPS) / 0.55)): z = Z_CORPS + 0.55 * i; t.r(0, z, CEL, z + 0.018, teinte(c, 0.88))
    chambranle(t, c, x, *FEN2, LF); chambranle(t, c, x, *FEN3, LF, False); t.r(x - LF - 0.1, FEN2[1] + 0.62, x + LF + 0.1, FEN3[0] - 0.42, teinte(c, 0.93)); t.r(x - LF - 0.1, FEN3[0] - 0.46, x + LF + 0.1, FEN3[0] - 0.42, teinte(c, 0.66))
    t.degrade(0, Z_ENTAB - 0.7, CEL, Z_ENTAB, 1.0, 0.62); [croisee(t, x, *z, LF) for z in (FEN2, FEN3)]


def attique(t):
    c = teinte(BLONDE, K); x = CEL / 2; t.pierre(c, 9); chambranle(t, c, x, 19.1, 20.7, 0.56, False); croisee(t, x, 19.1, 20.7, 0.56); t.r(0, 21.1, CEL, 21.16, teinte(c, 0.6)); t.r(0, 21.16, CEL, 21.3, teinte(c, 1.1)); t.degrade(0, 21.2, CEL, Z_ATTIQUE, 1.0, 0.7)


def comble(t):
    c = teinte(ARDOISE, K); r = np.random.RandomState(4)
    for i in range(int(t.Z / 0.16) + 1):
        for j in range(int(t.L / 0.22) + 2): x = 0.22 * j - 0.11 * (i % 2); t.r(max(0, x), t.z0 + 0.16 * i, min(t.L, x + 0.21), t.z0 + 0.16 * i + 0.145, teinte(c, 0.9 + 0.22 * r.rand()))
    t.r(0, t.z0 + t.Z - 0.22, t.L, t.z0 + t.Z, teinte((128, 134, 140), K))


def lucarne(t):
    c = teinte((158, 154, 146), K); t.im.paste(c, (0, 0, *t.im.size)); croisee(t, t.L / 2, 0.12, 1.95, 0.42); t.r(0, 1.98, t.L, 2.02, teinte(c, 0.5)); t.r(0, 2.02, t.L, 2.16, teinte(c, 1.15)); [t.r(x, 0.0, x + 0.03, 1.98, teinte(c, 0.7)) for x in (0.06, t.L - 0.09)]


def feston(t, c, x, z, l):
    for i in range(9): a = i / 8; t.rond(x - l + 2 * l * a, z - 0.3 * math.sin(math.pi * a), 0.1, 0.1, teinte(c, 1.1 if i % 2 else 0.8))


def modele(t, F, c, flou=0.05):
    """Un bas-relief : `F(d, k)` dessine les figures en clair sur noir, épaisseur en gris ; lumière du haut à gauche, creux sombres."""
    h = Image.new('L', t.im.size, 0); F(ImageDraw.Draw(h), t); q = t.k[0]; z = sum(np.asarray(h.filter(ImageFilter.GaussianBlur(q * f))).astype(float) * w for f, w in ((flou * 0.5, 0.5), (flou * 1.6, 0.5))) / 255; d = int(q * 0.045) or 1
    g = np.roll(np.roll(z, d, 1), d, 0) - z; o = np.asarray(h.filter(ImageFilter.GaussianBlur(q * 0.16))).astype(float) / 255; a = np.asarray(t.im).astype(float) * np.clip(1.0 - 2.1 * np.roll(np.roll(g, -1, 0), 0, 1) * 1.1 - 0.42 * np.clip(o - z, 0, 1) + 0.14 * z, 0.38, 1.35)[..., None]
    t.im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)


def figure(d, t, x, z, h, pose=0, g=1):
    """Figure drapée en relief : tête, torse, drapé, bras. `pose` 0 debout, 1 assise tournée vers `g`, 2 étendue vers `g`."""
    P = lambda Q: [t.p(x + g * u * h, z + v * h) for u, v in Q]; e = lambda u, v, r, k, s=1.0: d.ellipse([*t.p(x + (g * u - r) * h, z + (v + r * s) * h), *t.p(x + (g * u + r) * h, z + (v - r * s) * h)], fill=k)
    ligne = lambda Q, k, l: d.line(P(Q), fill=k, width=max(2, int(l * h * t.k[0])), joint='curve')
    if pose == 0:
        d.polygon(P([(-0.13, 0.0), (0.14, 0.0), (0.12, 0.45), (0.13, 0.8), (-0.12, 0.8), (-0.1, 0.5)]), fill=190); [ligne([(u, 0.02), (u * 0.6 + 0.02, 0.5)], 245, 0.022) for u in (-0.09, -0.03, 0.04, 0.1)]
        ligne([(-0.11, 0.77), (-0.21, 0.9), (-0.17, 1.02)], 225, 0.055); ligne([(0.11, 0.77), (0.2, 0.62), (0.07, 0.55)], 225, 0.055); e(0.0, 0.91, 0.072, 250, 1.2)
    elif pose == 1:
        d.polygon(P([(-0.2, 0.0), (0.42, 0.0), (0.44, 0.1), (0.36, 0.42), (0.1, 0.5), (0.13, 0.84), (-0.14, 0.84), (-0.2, 0.4)]), fill=200); [ligne([(0.0 + 0.1 * i, 0.45), (0.12 + 0.09 * i, 0.04)], 245, 0.026) for i in range(4)]
        ligne([(0.1, 0.8), (0.3, 0.66), (0.42, 0.76)], 230, 0.06); ligne([(-0.12, 0.8), (-0.24, 0.56), (-0.12, 0.44)], 225, 0.06); e(0.02, 0.96, 0.085, 250, 1.2)
    else:
        d.polygon(P([(-0.3, 0.0), (1.0, 0.0), (1.04, 0.08), (0.66, 0.24), (0.3, 0.3), (0.1, 0.62), (-0.16, 0.6), (-0.3, 0.3)]), fill=200); [ligne([(0.2 + 0.16 * i, 0.27 - 0.03 * i), (0.36 + 0.17 * i, 0.04)], 245, 0.026) for i in range(4)]
        ligne([(-0.14, 0.56), (-0.3, 0.34), (-0.36, 0.06)], 230, 0.06); ligne([(0.08, 0.58), (0.26, 0.46), (0.4, 0.4)], 230, 0.055); e(-0.02, 0.74, 0.088, 250, 1.2)


def tympan(t):
    """Fronton : la figure assise au milieu, un caducée et une ruche pour attributs, deux compagnes assises, deux étendues, des gerbes aux angles."""
    c = teinte(BLONDE, K * 0.93); t.im.paste(c, (0, 0, *t.im.size)); m = t.L / 2
    def F(d, t):
        d.rectangle([*t.p(m - 0.8, 0.55), *t.p(m + 0.8, 0.05)], fill=130); figure(d, t, m, 0.45, 2.5, 0)
        for g in (-1, 1):
            figure(d, t, m + g * 1.55, 0.06, 2.3, 1, -g); figure(d, t, m + g * 3.0, 0.05, 1.75, 1, g); figure(d, t, m + g * 4.2, 0.05, 1.15, 2, g)
            d.polygon([t.p(m + g * u, z) for u, z in ((0.5, 0.55), (0.98, 0.55), (0.9, 1.15), (0.72, 1.32), (0.54, 1.15))], fill=210); d.polygon([t.p(m + g * u, z) for u, z in ((1.9, 0.05), (2.5, 0.05), (2.42, 0.62), (1.98, 0.62))], fill=170)
            [d.line([t.p(m + g * (5.3 + 0.1 * i), 0.05), t.p(m + g * (5.25 + 0.16 * i), 0.62 - 0.1 * i)], fill=220, width=max(2, int(0.07 * t.k[0]))) for i in range(4)]
    modele(t, F, c)


def cariatides(t):
    """Attique du pavillon : deux figures debout sous une guirlande, entre deux pilastres nus."""
    c = teinte(BLONDE, K); t.pierre(c, 13); modele(t, lambda d, t: [figure(d, t, x, 0.75, 3.1, 0, g) for x, g in ((t.L * 0.27, 1), (t.L * 0.73, -1))] + [d.rectangle([*t.p(0.12, 0.7), *t.p(t.L - 0.12, 0.42)], fill=150)], c)
    t.r(0, 4.5, t.L, 4.56, teinte(c, 0.6)); t.r(0, 4.56, t.L, 4.72, teinte(c, 1.1)); feston(t, c, t.L / 2, 4.42, t.L * 0.34)


def baie_haute(t):
    """Attique du pavillon entre les figures : petite croisée, cartouche au-dessus."""
    c = teinte(BLONDE, K); t.pierre(c, 15); x = t.L / 2; chambranle(t, c, x, 0.7, 2.75, 0.56); croisee(t, x, 0.7, 2.75, 0.56); modele(t, lambda d, t: (d.ellipse([*t.p(x - 0.42, 4.3), *t.p(x + 0.42, 3.35)], fill=200), d.ellipse([*t.p(x - 0.28, 4.18), *t.p(x + 0.28, 3.48)], fill=110)), c)
    t.r(0, 4.5, t.L, 4.56, teinte(c, 0.6)); t.r(0, 4.56, t.L, 4.72, teinte(c, 1.1))


def chapiteau(t):
    c = teinte(BLONDE, K * 1.04); t.im.paste(c, (0, 0, *t.im.size)); l = t.L; h = t.Z
    def F(d, t):
        d.rectangle([*t.p(0.0, h), *t.p(l, h - 0.12)], fill=230)
        for g in (0, 1): x = 0.12 + g * (l - 0.24); d.ellipse([*t.p(x - 0.13, h - 0.12), *t.p(x + 0.13, h - 0.4)], fill=250); d.ellipse([*t.p(x - 0.05, h - 0.2), *t.p(x + 0.05, h - 0.31)], fill=40)
        for n, z0, z1 in ((4, 0.05, 0.5), (3, 0.3, 0.8)):
            for i in range(n): x = l * (i + 0.5) / n; d.polygon([t.p(x - 0.11, z0), t.p(x + 0.11, z0), t.p(x + 0.13, z1 - 0.12), t.p(x, z1), t.p(x - 0.13, z1 - 0.12)], fill=160 + 40 * (n == 3)); d.line([t.p(x, z0), t.p(x, z1 - 0.05)], fill=250, width=3)
        d.rectangle([*t.p(0.0, 0.07), *t.p(l, 0.0)], fill=220)
    modele(t, F, c, 0.03)


def entablement(t):
    c = teinte(BLONDE, K); t.r(0, 0, t.L, 0.85, c); t.r(0, 0.2, t.L, 0.23, teinte(c, 0.6)); t.r(0, 0.23, t.L, 0.3, teinte(c, 1.1)); t.r(0, 0.52, t.L, 0.85, teinte(c, 0.6)); n = 16
    for k in range(n): x = t.L * k / n; t.r(x + 0.03, 0.56, x + 0.03 + t.L / n * 0.6, 0.76, teinte(c, 1.08))


def consoles(t):
    c = teinte(BLONDE, K); t.r(0, 0, t.L, t.Z, teinte(c, 0.62)); n = 5
    for k in range(n): x = t.L * (k + 0.5) / n; t.r(x - 0.12, 0.05, x + 0.12, t.Z, teinte(c, 1.05)); t.r(x + 0.07, 0.05, x + 0.12, t.Z, teinte(c, 0.7)); t.r(x - 0.12, 0.05, x + 0.12, 0.14, teinte(c, 0.8))


def portail(t, ouvert):
    """Porte de fer noir à médaillons de bronze, sous un arc vitré ; celle du milieu est ouverte sur le hall."""
    x = t.L / 2; ray = RAY; zs = NAISSANCE; verriere(t, x, 4.55, zs, ray, False); t.r(x - ray, 4.35, x + ray, 4.6, (44, 42, 44)); emblem(t, x, 5.45, 0.62)
    if ouvert: t.r(x - ray, 0, x + ray, 4.35, (84, 66, 44)); t.poly([(x - ray, 0), (x + ray, 0), (x + 0.6, 1.0), (x - 0.6, 1.0)], (150, 132, 104)); t.r(x - 0.6, 1.0, x + 0.6, 3.6, (206, 170, 108)); t.r(x - 0.42, 1.0, x + 0.42, 3.0, (244, 222, 170)); [t.r(x + u - 0.05, 0, x + u + 0.05, 4.35, FER) for u in (-0.97, -0.5, 0.5, 0.97)]; t.r(x - ray, 3.55, x + ray, 3.68, FER); t.rond(x, 3.25, 0.2, 0.14, (255, 244, 214)); return
    t.r(x - ray, 0, x + ray, 4.35, (30, 30, 34), AM.METAL)
    for g in (-1, 1):
        a, b = sorted((x + g * 0.05, x + g * 0.96)); t.r(a, 0.15, b, 4.25, (46, 46, 52), AM.METAL); m = (a + b) / 2
        for z0, z1 in ((0.3, 1.1), (1.25, 2.9), (3.05, 4.1)): t.r(a + 0.08, z0, b - 0.08, z1, (26, 26, 30), AM.METAL); t.r(a + 0.14, z0 + 0.06, b - 0.14, z1 - 0.06, (38, 38, 43), AM.METAL)
        t.rond(m, 2.1, 0.27, 0.27, OR, AM.METAL); t.rond(m, 2.1, 0.19, 0.19, (120, 90, 44), AM.METAL); t.rond(m, 2.12, 0.1, 0.13, (214, 176, 92), AM.METAL); [t.r(m - 0.02, z, m + 0.02, z + 0.9, (150, 116, 56), AM.METAL) for z in (3.1,)]
    t.r(x - 0.03, 0, x + 0.03, 4.35, (16, 16, 18))


def distributeur(t):
    """Porte étroite et guichet automatique, sous l'arc de fer."""
    x = t.L / 2; t.r(0, 0, t.L, t.Z, (28, 28, 32)); verriere(t, x, 4.7, NAISSANCE, RAY, False); emblem(t, x, 5.5, 0.5); t.r(0, 4.5, t.L, 4.72, teinte(CLAIRE, K)); t.r(0, 2.7, t.L, 4.5, (104, 92, 62)); [t.r(0.1 + 0.17 * i, 2.7, 0.14 + 0.17 * i, 4.5, (40, 38, 38)) for i in range(10)]
    t.r(0.08, 0.1, t.L - 0.08, 2.62, (52, 52, 58), AM.METAL); t.r(x - 0.42, 0.9, x + 0.42, 2.0, (150, 154, 158), AM.METAL); t.r(x - 0.3, 1.45, x + 0.3, 1.9, (70, 150, 200)); t.r(x - 0.24, 1.2, x + 0.1, 1.38, (60, 62, 66)); emblem(t, x, 2.32, 0.34)


@functools.lru_cache(None)
def _dalles():
    D = {}; bl, cl = teinte(BLONDE, K), teinte(CLAIRE, K)
    def une(nom, w, h, L, Z, f, fond=bl, z0=0.0, *a): t = Dalle(w, h, L, Z, fond, z0); f(t, *a); D[nom] = t.fini()
    D['sg-bas'] = carreau_bas().fini(); H = NAISSANCE + RAY
    une('sg-socle', 136, 98, CEL, Z_SOCLE, soubassement, teinte(SOCLE, K)); une('sg-nu', 52, 236, 1.18, Z_BAS - Z_SOCLE, lambda t: refends(t, cl), cl, Z_SOCLE); une('sg-vitre', 80, 172, 2 * RAY, H - Z_SOCLE, lambda t: verriere(t, RAY, Z_SOCLE, NAISSANCE, RAY), FER, Z_SOCLE)
    une('sg-corps', 136, 376, CEL, Z_ENTAB - Z_CORPS, corps, bl, Z_CORPS); une('sg-attique', 136, 152, CEL, Z_ATTIQUE - Z_CORNICHE, attique, bl, Z_CORNICHE); une('sg-comble', 120, 120, CEL, 3.1, comble); une('sg-lucarne', 56, 104, 1.2, 2.2, lucarne)
    une('sg-garde', 200, 64, CEL, 1.0, balustre, teinte(BLONDE, 0.5)); une('sg-tympan', 440, 128, 12.4, 3.6, tympan); une('sg-figures', 104, 236, 2.35, 5.2, cariatides); une('sg-haute', 124, 208, CEL, 5.2, baie_haute)
    une('sg-chap', 40, 60, 0.82, 1.2, chapiteau); une('sg-entab', 128, 36, CEL, 0.85, entablement); une('sg-console', 128, 28, CEL, 0.6, consoles); une('sg-porte', 84, 272, 2 * RAY, H, portail, FER, 0.0, False); une('sg-hall', 84, 272, 2 * RAY, H, portail, FER, 0.0, True); une('sg-dab', 72, 236, 2 * RAY, H, distributeur)
    une('sg-emblem', 48, 48, 1.0, 1.0, lambda t: emblem(t, 0.5, 0.5, 1.0))
    # le long de la rue de côté, l'arcade et l'étage d'une travée d'un seul tenant, à mi-finesse
    b = Dalle(68, 118, CEL, Z_BAS - Z_SOCLE, cl, Z_SOCLE); g = carreau_bas(); verriere(g, CEL / 2, Z_SOCLE, NAISSANCE, RAY); b.im, b.ms = (i.resize(b.im.size, Image.LANCZOS) for i in (g.im, g.ms)); D['sg-loin'] = b.fini()
    return D


def carreaux():
    """{nom: (image, largeur, hauteur, None)} pour la feuille de `boutiques.py`."""
    r = {n: (a, l, h, None) for n, (a, _, l, h) in _dalles().items()}; r['ens-sg-nom'] = np.asarray(ER.peindre('sg-nom', 30, 400)), 1, 1, None; r['ens-sg-plaque'] = np.asarray(ER.peindre('sg-plaque', 26)), 1, 1, None; return r


def masques(): return {n: m for n, (_, m, _, _) in _dalles().items() if m.any()}


# ------------------------------------------------------------------ le relief

def hors_soleil(n):
    """T729 : la normale d'une face à l'ombre portée, couchée jusqu'à ne plus rien prendre du soleil. Le matériau de l'ombre est monté pour des murs qui lui
    tournent le dos ; un mur tourné vers lui recevait en plus le vrai soleil : pierre saturée, joints effacés, une travée sur deux rue Gluck."""
    k = sum(a * b for a, b in zip(n, VERS_SOLEIL)); p = [a - k * b for a, b in zip(n, VERS_SOLEIL)]; l = math.hypot(*p) or 1.0; return tuple(v / l for v in p)


class Nu:
    """Un mur vu de dehors, droit ou courbe : `s` le long de la ligne `P`, `d` vers la rue, `z`. Sur une courbe, tout se plie à ses sommets et l'ombrage est lisse."""
    def __init__(self, E, R, P, courbe=False):
        self.E, self.R, self.P, self.courbe = E, R, P, courbe; self.S = [0.0]; [self.S.append(self.S[-1] + math.dist(a, b)) for a, b in zip(P, P[1:])]; self.L = self.S[-1]
        self.N = [((b[1] - a[1]) / math.dist(a, b), -(b[0] - a[0]) / math.dist(a, b)) for a, b in zip(P, P[1:])]

    def lieu(self, s):
        i = next((i for i in range(len(self.N)) if s <= self.S[i + 1]), len(self.N) - 1); k = (s - self.S[i]) / (self.S[i + 1] - self.S[i]); a, b = self.P[i], self.P[i + 1]; n = self.N[i]
        if self.courbe:
            u, w = [self.N[max(0, min(len(self.N) - 1, j))] for j in ((i, i + 1) if k > 0.5 else (i - 1, i))]; t = k - 0.5 if k > 0.5 else k + 0.5; n = [p + (q - p) * t for p, q in zip(u, w)]; l = math.hypot(*n); n = n[0] / l, n[1] / l
        return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k), n

    def q(self, s, d, z): p, n = self.lieu(s); return p[0] + n[0] * d, p[1] + n[1] * d, z
    def coupes(self, a, b): return [a, *[s for s in self.S[1:-1] if a + 0.02 < s < b - 0.02], b] if self.courbe else [a, b]

    def face(self, Q, nom=None, uv=None, c=None, k=1.0, vers=None):
        """Q : [(s, d, z)] ; un carreau de la feuille, `uv` en parts, ou une couleur ; `vers` : (le long, dehors, haut), sinon de face."""
        P = [self.q(*v) for v in Q]; p, n = self.lieu(sum(v[0] for v in Q) / len(Q)); w = vers or (0, 1, 0); t = (-n[1], n[0]); w = (n[0] * w[1] + t[0] * w[0], n[1] * w[1] + t[1] * w[0], w[2]); lisse = [(*self.lieu(v[0])[1], 0) for v in Q] if self.courbe and not vers else None
        if c: self.E.rel(P, w, c, k, lisse); return
        N = self.E._normale(P, w); nl, om = self.E.eclat(N, [sum(p[i] for p in P) / len(P) for i in range(3)]); a, b, e, f = self.R.uv(nom, 0, 1, 0, 1)
        if om: N = hors_soleil(N); lisse = lisse and [hors_soleil(v) for v in lisse]
        self.E._verser(self.E.soleil if nl > 0.2 and not om else self.E.rasant, P, N, lisse, uv=[(a + (b - a) * u, e + (f - e) * v) for u, v in uv])

    def pan(self, s0, s1, z0, z1, d, x, u=(0, 1), v=(0, 1), k=1.0):
        """Rectangle : `x` un nom de carreau ou une couleur."""
        C = self.coupes(s0, s1); U = lambda s: u[0] + (u[1] - u[0]) * (s - s0) / (s1 - s0)
        for a, b in zip(C, C[1:]): Q = [(a, d, z0), (b, d, z0), (b, d, z1), (a, d, z1)]; self.face(Q, x, [(U(a), v[0]), (U(b), v[0]), (U(b), v[1]), (U(a), v[1])]) if isinstance(x, str) else self.face(Q, c=x, k=k)

    def plat(self, s0, s1, d0, d1, z, c, haut=True, z1=None, k=1.0):
        C = self.coupes(s0, s1); [self.face([(a, d0, z), (b, d0, z), (b, d1, z if z1 is None else z1), (a, d1, z if z1 is None else z1)], c=c, k=k, vers=(0, 0, 1 if haut else -1)) for a, b in zip(C, C[1:])]

    def joue(self, s, d0, d1, z0, z1, c, g, k=1.0): self.face([(s, d0, z0), (s, d1, z0), (s, d1, z1), (s, d0, z1)], c=c, k=k, vers=(g, 0, 0))

    def moulure(self, s0, s1, d0, d1, z0, z1, c, bouts=False, dessous=0.8):
        if c is SOCLE: self.socle(s0, s1, d1)
        else: self.pan(s0, s1, z0, z1, d1, c); self.plat(s0, s1, d0, d1, z0, c, False, k=dessous)
        self.plat(s0, s1, d0, d1, z1, c)
        if bouts: self.joue(s0, d0, d1, z0, z1, c, -1); self.joue(s1, d0, d1, z0, z1, c, 1)

    def socle(self, s0, s1, d):
        """Le soubassement, à hauteur d'yeux : le même carreau de grands blocs, coupé tous les 3,1 m."""
        n = max(1, math.ceil((s1 - s0) / CEL - 0.05)); w = (s1 - s0) / n; [self.pan(s0 + w * i, s0 + w * (i + 1), 0.0, Z_SOCLE, d, 'sg-socle', (0, min(1, w / CEL))) for i in range(n)]

    def arcade(self, s0, s1, z0, z1, m, ray, zs, zb, nom, creux, prof, bas=0.0):
        """Mur `nom` de s0 à s1, z0 à z1, percé d'une baie en plein cintre (milieu m, naissance zs, pied zb) ; au fond de l'embrasure, `creux`."""
        n = 8; u = lambda s: (s - s0) / (s1 - s0); v = lambda z: (z - z0) / (z1 - z0); T = lambda Q: self.face([(s, 0.0, z) for s, z in Q], nom, [(u(s), v(z)) for s, z in Q])
        A = [(m - ray * math.cos(math.pi * i / n), zs + ray * math.sin(math.pi * i / n)) for i in range(n + 1)]; T([(s0, z0), (m - ray, z0), (m - ray, z1), (s0, z1)]); T([(m + ray, z0), (s1, z0), (s1, z1), (m + ray, z1)])
        for (a, za), (b, zb_) in zip(A, A[1:]): T([(a, za), (b, zb_), (b, z1), (a, z1)])
        H = zs + ray - bas; U = lambda s, z: ((s - m + ray) / (2 * ray), (z - bas) / H); G = [(m + ray, zb), (m + ray, zs), *A[::-1][1:-1], (m - ray, zs), (m - ray, zb)]
        self.face([(m - ray, -prof, zb), (m + ray, -prof, zb), (m + ray, -prof, zs), (m - ray, -prof, zs)], creux, [U(m - ray, zb), U(m + ray, zb), U(m + ray, zs), U(m - ray, zs)])
        for (a, za), (b, zb_) in zip(A, A[1:]): self.face([(m, -prof, zs), (b, -prof, zb_), (a, -prof, za)], creux, [U(m, zs), U(b, zb_), U(a, za)])
        for (a, za), (b, zb_) in zip(G, G[1:]): w = (m - (a + b) / 2, 0, (zs - (za + zb_) / 2) if min(za, zb_) >= zs - 1e-6 else 0); self.face([(a, 0.0, za), (b, 0.0, zb_), (b, -prof, zb_), (a, -prof, za)], c=CLAIRE, k=0.82, vers=w)

    def etages(self, s0, s1, z0, z1, F):
        """Le mur des deux étages, percé de ses croisées en retrait de 28 cm."""
        m = (s0 + s1) / 2; u = lambda s: 0.5 + (s - m) / CEL; v = lambda z: (z - z0) / (z1 - z0); P = lambda a, b, y, z, d=0.0: self.pan(a, b, y, z, d, 'sg-corps', (u(a), u(b)), (v(y), v(z))); a, b = m - LF, m + LF
        P(s0, a, z0, z1); P(b, s1, z0, z1); z = z0
        for y, w in F: P(a, b, z, y); P(a, b, y, w, -0.28); self.joue(a, -0.28, 0.0, y, w, BLONDE, 1, 0.8); self.joue(b, -0.28, 0.0, y, w, BLONDE, -1, 0.8); self.plat(a, b, -0.28, 0.0, w, BLONDE, False, k=0.7); z = w
        P(a, b, z, z1)

    def pilastre(self, s, l=0.72, d=0.15, z0=Z_CORPS + 1.0, z1=Z_ENTAB):
        a, b = max(0.0, s - l / 2), min(self.L, s + l / 2); self.pan(a, b, z0, z1 - 1.2, d, BLONDE, k=1.04); self.joue(a, 0.0, d, z0, z1, BLONDE, -1, 0.9); self.joue(b, 0.0, d, z0, z1, BLONDE, 1, 0.8)
        self.pan(a - 0.04, b + 0.04, z1 - 1.2, z1, d + 0.1, 'sg-chap'); self.plat(a - 0.04, b + 0.04, 0.0, d + 0.1, z1 - 1.2, BLONDE, False, k=0.7)

    def garde(self, s0, s1, z, d, h=1.0):
        p = max(1, round((s1 - s0) / CEL)); w = (s1 - s0) / p; [self.pan(s0 + w * i, s0 + w * (i + 1), z, z + h, d, 'sg-garde') for i in range(p)]; self.pan(s0, s1, z + h, z + h + 0.05, d + 0.03, FER); self.plat(s0, s1, d - 0.08, d + 0.03, z + h + 0.05, FER)

    def travee(self, s0, s1, genre='arche'):
        """Une travée courante : socle, arcade, balcon, deux étages, entablement et second balcon, attique, comble et sa lucarne."""
        m = (s0 + s1) / 2; dab = genre == 'dab'
        for a, b in ((s0, m - RAY), (m + RAY, s1)) if dab else ((s0, s1),): self.moulure(a, b, 0.0, 0.1, 0.0, Z_SOCLE, SOCLE)
        if genre == 'nu':                                                          # la travée sans arcade, à côté de chaque rotonde : une porte de service et son jour
            [self.pan(s0 + (s1 - s0) * i / 3, s0 + (s1 - s0) * (i + 1) / 3, Z_SOCLE, Z_BAS, 0.0, 'sg-nu') for i in range(3)]; self.pan(m - 0.42, m + 0.42, 2.55, 4.9, 0.02, FER); self.pan(m - 0.42, m + 0.42, 5.5, 6.2, 0.02, FER); self.emblem(m + 1.0, 4.35)
        else:
            self.arcade(s0, s1, Z_SOCLE, Z_BAS, m, RAY, NAISSANCE, 0.0 if dab else Z_SOCLE, 'sg-bas', 'sg-dab' if dab else 'sg-vitre', 0.42, 0.0 if dab else Z_SOCLE)
            if dab: [self.joue(x, -0.42, 0.1, 0.0, Z_SOCLE, SOCLE, g) for x, g in ((m - RAY, 1), (m + RAY, -1))]; self.plat(m - RAY, m + RAY, -0.42, 0.1, 0.06, SOCLE)
        self.pan(s0, s1, Z_BAS, Z_BALCON - 0.18, 0.3, 'sg-console'); self.plat(s0, s1, 0.0, 0.3, Z_BAS, BLONDE, False, k=0.6); self.moulure(s0, s1, 0.3, 0.98, Z_BALCON - 0.18, Z_CORPS, BLONDE, dessous=0.62); self.garde(s0, s1, Z_CORPS, 0.92)
        self.etages(s0, s1, Z_CORPS, Z_ENTAB, (FEN2, FEN3)); self.moulure(m - 0.85, m + 0.85, 0.0, 0.3, FEN3[0] - 0.24, FEN3[0] - 0.08, BLONDE, True); self.pan(m - 0.8, m + 0.8, FEN3[0] - 0.08, FEN3[0] + 0.72, 0.27, 'sg-garde', (0, 0.5)); [self.joue(x, 0.0, 0.27, FEN3[0] - 0.08, FEN3[0] + 0.72, FER, g) for x, g in ((m - 0.8, -1), (m + 0.8, 1))]
        self.couronne(s0, s1); self.garde(s0, s1, Z_CORNICHE + 0.22, 0.72, 0.95); self.pan(s0, s1, Z_CORNICHE + 0.2, Z_ATTIQUE, 0.0, 'sg-attique', (0.5 - (s1 - s0) / 2 / CEL, 0.5 + (s1 - s0) / 2 / CEL), (0.06, 1)); self.moulure(s0, s1, 0.0, 0.45, Z_ATTIQUE, Z_COMBLE, BLONDE, dessous=0.7)
        C = self.coupes(s0, s1)
        for a, b in zip(C, C[1:]): u, w = (a - s0) / CEL, (b - s0) / CEL; self.face([(a, 0.1, Z_COMBLE), (b, 0.1, Z_COMBLE), (b, -1.35, Z_FAITE), (a, -1.35, Z_FAITE)], 'sg-comble', [(u, 0), (w, 0), (w, 1), (u, 1)], vers=(0, 1, 0.45)); self.face([(a, -1.3, Z_FAITE), (b, -1.3, Z_FAITE), (b, -1.3, Z_FAITE + 0.28), (a, -1.3, Z_FAITE + 0.28)], c=(112, 116, 120))
        a, b, h = m - 0.6, m + 0.6, Z_COMBLE + 2.2; self.pan(a, b, Z_COMBLE, h, 0.12, 'sg-lucarne'); fond = lambda z: 0.1 - 1.45 * (z - Z_COMBLE) / (Z_FAITE - Z_COMBLE)
        for x, g in ((a, -1), (b, 1)): self.face([(x, 0.12, Z_COMBLE), (x, 0.12, h), (x, fond(h), h)], c=ARDOISE, vers=(g, 0, 0)); self.face([(x + 0.1 * g, 0.2, h), (m, 0.2, h + 0.42), (m, fond(h + 0.42), h + 0.42), (x + 0.1 * g, fond(h), h)], c=ARDOISE, k=1.15, vers=(g * 0.5, 0, 1))
        self.face([(a - 0.1, 0.2, h), (b + 0.1, 0.2, h), (m, 0.2, h + 0.42)], c=(168, 164, 156))

    def couronne(self, s0, s1, bouts=False):
        self.pan(s0, s1, Z_ENTAB, Z_CORNICHE, 0.2, 'sg-entab'); self.plat(s0, s1, 0.0, 0.2, Z_ENTAB, BLONDE, False, k=0.7); self.moulure(s0, s1, 0.0, 0.8, Z_CORNICHE, Z_CORNICHE + 0.22, BLONDE, bouts, 0.66)

    def emblem(self, s, z, d0=0.12, c=0.62):
        """L'emblème en drapeau, à lire des deux côtés du trottoir."""
        for g in (1, -1): a, b = (d0 + c, d0) if g > 0 else (d0, d0 + c); x = s + g * 0.04; self.face([(x, a, z), (x, b, z), (x, b, z + c), (x, a, z + c)], 'sg-emblem', [(0, 0), (1, 0), (1, 1), (0, 1)], vers=(g, 0, 0))
        self.pan(s - 0.04, s + 0.04, z, z + c, d0 + c, FER); self.plat(s - 0.04, s + 0.04, 0.0, d0 + c, z, FER, False); self.plat(s - 0.04, s + 0.04, 0.0, d0 + c, z + c, FER)


def pavillon(N):
    """Le pavillon du milieu : trois portails, étage noble entre pilastres jumeaux, attique à figures, fronton, haut comble carré."""
    L = N.L; f = 2.35; p = (L - 2 * f) / 3; C = [(f + p * i, f + p * (i + 1)) for i in range(3)]; dedans = 3.2
    for a, b in ((0.0, f), (L - f, L)):
        N.moulure(a, b, 0.0, 0.1, 0.0, Z_SOCLE, SOCLE, True); [N.pan(u, u + f / 2, Z_SOCLE, Z_BAS, 0.0, 'sg-nu') for u in (a, a + f / 2)]; N.etages(a, b, Z_CORPS, Z_ENTAB, ()); m = (a + b) / 2; [N.pilastre(m + g * 0.56) for g in (-1, 1)]; N.pan(a, b, Z_CORNICHE + 0.2, 23.6, 0.0, 'sg-figures')
        N.pan(m - 0.95, m + 0.95, 3.42, 3.86, 0.05, 'ens-sg-plaque'); N.moulure(m - 0.95, m + 0.95, 0.0, 0.045, 3.4, 3.88, FER, True); N.pan(m - 0.24, m + 0.24, 2.6, 3.08, 0.04, 'sg-emblem')
    for i, (a, b) in enumerate(C):
        m = (a + b) / 2; N.arcade(a, b, Z_SOCLE, Z_BAS, m, RAY, NAISSANCE, 0.0, 'sg-bas', 'sg-hall' if i == 1 else 'sg-porte', 0.75); [N.socle(u, v, 0.0) for u, v in ((a, m - RAY), (m + RAY, b))]; N.plat(m - RAY, m + RAY, -0.75, 0.5, 0.1, SOCLE); N.pan(m - 1.3, m + 1.3, 0.0, 0.1, 0.5, SOCLE); N.plat(m - 1.3, m + 1.3, 0.0, 0.5, 0.1, SOCLE)
        N.etages(a, b, Z_CORPS, Z_ENTAB, (FEN2, FEN3)); N.moulure(m - 1.1, m + 1.1, 0.2, 0.75, Z_BALCON - 0.12, Z_CORPS, BLONDE, True); N.pan(m - 1.05, m + 1.05, Z_CORPS, Z_CORPS + 1.0, 0.7, 'sg-garde', (0, 0.66)); [N.joue(x, 0.0, 0.7, Z_CORPS, Z_CORPS + 1.0, FER, g) for x, g in ((m - 1.05, -1), (m + 1.05, 1))]
        N.pan(m - 0.8, m + 0.8, FEN3[0] - 0.08, FEN3[0] + 0.72, 0.27, 'sg-garde', (0, 0.5)); N.pan(a, b, Z_CORNICHE + 0.2, 23.6, 0.0, 'sg-haute'); N.moulure(m - 0.8, m + 0.8, 0.0, 0.3, 18.86, 19.0, BLONDE, True); N.pan(m - 0.76, m + 0.76, 19.0, 19.7, 0.26, 'sg-garde', (0, 0.5)); N.emblem(a, 3.6) if i else None
    [N.pilastre(a) for a, _ in C[1:]]
    N.pan(0.0, L, Z_BAS - 0.3, 8.2, 0.1, BLONDE); N.plat(0.0, L, 0.0, 0.1, Z_BAS - 0.3, BLONDE, False, k=0.7); N.pan(L / 2 - 4.9, L / 2 + 4.9, Z_BAS - 0.27, 8.17, 0.115, 'ens-sg-nom'); N.moulure(0.0, L, 0.0, 0.3, 8.2, Z_CORPS, BLONDE, True); N.couronne(0.0, L, True)
    N.moulure(-0.0, L, 0.0, 0.7, 23.6, 24.15, BLONDE, True, 0.62); N.pan(0.8, L - 0.8, 23.1, 23.6, 0.25, 'sg-entab', (0, 1)); zf, zp = 24.15, 28.2; m = L / 2
    # fronton : tympan en retrait, deux corniches rampantes, leur toit
    N.face([(0.7, 0.12, zf), (L - 0.7, 0.12, zf), (m, 0.12, zp - 0.35)], 'sg-tympan', [(0, 0), (1, 0), (0.5, 1)])
    for x, g in ((0.0, -1), (L, 1)):
        w = (g * 0.28, 0, 1); N.face([(x, 0.75, zf), (m, 0.75, zp), (m, 0.75, zp - 0.45), (x + 0.0 - g * 1.4, 0.75, zf)], c=BLONDE); N.face([(x - g * 1.4, 0.75, zf), (m, 0.75, zp - 0.45), (m, 0.12, zp - 0.45), (x - g * 1.4, 0.12, zf)], c=BLONDE, k=0.6, vers=(0, 0, -1)); N.face([(x, 0.75, zf), (m, 0.75, zp), (m, -dedans, zp), (x, -dedans, zf)], c=ARDOISE, vers=w)
        N.joue(x, -dedans, 0.0, Z_CORNICHE, zf, BLONDE, g, 0.9); N.joue(x, -0.9, 0.0, 0.0, Z_CORNICHE, CLAIRE, g, 0.9)
    # comble carré à terrasson : deux pans par face, le bas plus raide
    G = lambda e, d, z: [(e, -d, z), (L - e, -d, z), (L - e, -d - 11 + 2 * e, z), (e, -d - 11 + 2 * e, z)]; Z = [G(0.9, 1.6, 23.9), G(2.0, 2.7, 29.5), G(2.7, 3.4, 34.2)]
    for A, B, v in ((Z[0], Z[1], (0.0, 1.0)), (Z[1], Z[2], (0.1, 1.0))):
        for i, w in ((0, (0, 1, 0.2)), (1, (1, 0, 0.2)), (3, (-1, 0, 0.2))):
            j = (i + 1) % 4; n = 4 if i == 0 else 3; X = lambda q, r, k: tuple(a + (b - a) * k for a, b in zip(q, r))
            for k in range(n): N.face([X(A[i], A[j], k / n), X(A[i], A[j], (k + 1) / n), X(B[i], B[j], (k + 1) / n), X(B[i], B[j], k / n)], 'sg-comble', [(0, 0), (1, 0), (1, 0.92), (0, 0.92)], vers=w)
    a, b = Z[2][0], Z[2][1]; N.moulure(a[0] - 0.2, b[0] + 0.2, a[1] - 0.3, a[1] + 0.25, 34.1, 34.55, (120, 126, 132), True); [N.joue(x, a[1] - 5.6, a[1] + 0.25, 34.1, 34.55, (120, 126, 132), g) for x, g in ((a[0] - 0.2, -1), (b[0] + 0.2, 1))]
    N.face([(m - 1.0, -1.42, 29.0 - 2.2), (m + 1.0, -1.42, 26.8), (m + 1.0, -1.42, 29.6), (m - 1.0, -1.42, 29.6)], 'sg-lucarne', [(0, 0), (1, 0), (1, 1), (0, 1)])


def arc(c, r, a0, a1, n): return [(c[0] - r * math.sin(math.radians(a0 + (a1 - a0) * i / n)), c[1] + r * math.cos(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


JOUR_OUEST, JOUR_COTE = 0.7, 0.33                                               # T960 : ce qui séparait la rotonde de l'Opéra de chacune de ses deux ailes, deux fentes sur le ciel ; l'aile y va jusqu'à l'arc, ses autres travées restent où elles étaient


def batir(E, R):
    """Tout le siège, de la rotonde de l'est à celle de l'Opéra ; rend les murs qui ferment le trottoir."""
    est = Nu(E, R, arc((18.9, 443.3), 4.95, -38, 90, 12), True); murs = []
    for i in range(4): w = est.L / 4; est.travee(w * i, w * (i + 1))
    ailes = [Nu(E, R, [(13.95, 443.3), (13.6, 412.9)]), Nu(E, R, [(13.4, 398.9), (13.08, 369.6)])]
    for k, A in enumerate(ailes):
        G = ['nu'] + ['arche'] * 9 if k == 0 else ['arche'] * 4 + ['dab'] + ['arche'] * 3 + ['nu']; w = A.L / len(G); n = len(G) - 1; [A.travee(w * i, w * (i + 1) + (JOUR_OUEST if k and i == n else 0.0), g) for i, g in enumerate(G)]; [A.pilastre(w * i) for i in range(len(G) + 1)]
    P = Nu(E, R, [(12.62, 412.9), (12.52, 398.9)]); pavillon(P)
    ouest = Nu(E, R, arc((18.9, 368.7), 5.82, 88, 262, 18), True); w = ouest.L / 6; [ouest.travee(w * i, w * (i + 1)) for i in range(6)]
    for O, n in ((est, 4), (ouest, 6)): [O.pilastre(O.L * i / n) for i in range(n + 1)]
    cote = Nu(E, R, [(24.75, 368.2), (62.9, 434.4)]); n = round(cote.L / CEL); w = cote.L / n; d = -JOUR_COTE; cote.moulure(d, cote.L, 0.0, 0.1, 0.0, Z_SOCLE, SOCLE); cote.moulure(d, cote.L, 0.0, 0.9, Z_BAS + 0.3, Z_CORPS, BLONDE); cote.couronne(d, cote.L); cote.moulure(d, cote.L, 0.0, 0.45, Z_ATTIQUE, Z_COMBLE, BLONDE)
    for i in range(n):
        a, b = w * i if i else d, w * (i + 1); cote.pan(a, b, Z_SOCLE, Z_BAS, 0.0, 'sg-loin'); cote.pan(a, b, Z_BAS, Z_BAS + 0.35, 0.01, BLONDE); cote.pan(a, b, Z_CORPS, Z_ENTAB, 0.0, 'sg-corps'); cote.pan(a, b, Z_CORNICHE, Z_ATTIQUE, 0.0, 'sg-attique'); cote.pan(a, b, Z_CORPS, Z_CORPS + 1.0, 0.85, 'sg-garde'); cote.pan(a, b, Z_CORNICHE + 0.22, Z_CORNICHE + 1.1, 0.7, 'sg-garde')
        cote.face([(a, 0.1, Z_COMBLE), (b, 0.1, Z_COMBLE), (b, -1.35, Z_FAITE), (a, -1.35, Z_FAITE)], 'sg-comble', [(0, 0), (1, 0), (1, 1), (0, 1)], vers=(0, 1, 0.45)); m = (a + b) / 2; cote.pan(m - 0.6, m + 0.6, Z_COMBLE, Z_COMBLE + 2.2, 0.05, 'sg-lucarne'); cote.pan(a, a + 0.6, Z_CORPS + 1, Z_ENTAB, 0.12, BLONDE)
    for N in (est, *ailes, P, ouest, cote):
        pas = 3 if N.courbe else 1; Q = [*N.P[::pas], *([N.P[-1]] if (len(N.P) - 1) % pas else [])]
        for a, b in zip(Q, Q[1:]): l = math.dist(a, b); murs.append((*a, *b, (b[1] - a[1]) / l, -(b[0] - a[0]) / l))
    return murs
