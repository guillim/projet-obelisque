"""Feuilles des trois façades propres de la rue de la Paix (T739, `facades_paix.py`) : une travée entière par immeuble, sculptée en hauteurs
et éclairée une fois (`facade_relief.Modele`), portes, vitrines, enseignes, et un nuancier dont chaque case est une face d'un volume (dessus,
face, flanc clair, flanc sombre, dessous). Rien n'y est peint d'après un pixel de photo : le relevé écrit est `docs/details-paix.md`."""
import math

import numpy as np
from PIL import Image, ImageDraw

import facade_relief as FR
from enseignes_rue import ecrire, large
from zones_outils import webp

L, H, LM, HM = 1024, 1280, 128, 160                                              # la feuille, son masque de rugosité et de métal
LF, HB, HV, PAS_FER = 256, 128, 16, 2.0                                          # la feuille du fer : quatre bandes de 1 m, 2 m par tour, puis le verre de la marquise
HF = 4 * HB + HV
MAT = 185                                                                         # rugosité la plus forte (sur 255) : voir `feuille`
PIERRE, VERRE, BOIS, PEINT, FER, GLACE = range(6)
T1, T3, T5 = (232, 225, 205), (214, 197, 172), (200, 174, 139)                    # les trois pierres : presque blanche, blonde, plus dorée
NOIR, TAUPE, BLEU, OR, BRONZE, ARDOISE = (35, 36, 35), (112, 105, 97), (29, 53, 82), (168, 134, 63), (72, 58, 44), (79, 81, 84)
P1, P3, P5 = 21.571 / 7, 16.149 / 7, 16.241 / 6                                   # le pas des travées de chacun (m)
# les percées de chaque travée : (bas, haut, demi-largeur, cintre), en mètres au-dessus du trottoir
NIV1 = [(4.8, 5.85, 0.5, 0), (7.55, 9.8, 0.55, 0), (11.6, 12.55, 0.48, 0), (14.05, 15.95, 0.55, 1)]
NIV3 = [(5.5, 7.0, 0.55, 0), (8.45, 10.85, 0.6, 0), (12.6, 14.45, 0.55, 0), (16.1, 17.8, 0.55, 0)]
NIV5 = [(5.1, 7.05, 0.58, 0), (8.45, 11.3, 0.64, 0), (12.55, 14.55, 0.6, 0), (16.25, 18.35, 0.6, 0)]
# nom : (x, y du coin haut gauche en texels, largeur, hauteur en mètres, texels par mètre, pied en mètres)
PIECES = {'n1a': (4, 4, P1, 13.0, 48, 4.0), 'n1b': (160, 4, P1, 13.0, 48, 4.0), 'n3a': (316, 4, P3, 14.8, 48, 4.7), 'n3b': (435, 4, P3, 14.8, 48, 4.7),
          'n5a': (554, 4, P5, 14.8, 48, 4.7), 'n5b': (693, 4, P5, 14.8, 48, 4.7), 'pierre3': (4, 638, 3.0, 1.5, 48, 0.0), 'pierre5': (156, 638, 3.0, 1.5, 48, 0.0),
          'comble1': (832, 4, P1, 4.2, 40, 17.0), 'arcade1': (832, 262, 1.5, 3.6, 60, 0.0), 'fente1': (930, 262, 0.6, 2.4, 64, 0.8), 'pierre1': (930, 424, 2.0, 4.0, 45, 0.0),
          'statue': (832, 488, 1.0, 2.9, 76, 0.0), 'banne-n': (930, 612, 1.0, 0.3, 90, 0.0), 'banne-b': (930, 647, 1.0, 0.3, 90, 0.0), 'banne-g': (930, 682, 1.0, 0.3, 90, 0.0),
          'porte5': (4, 722, 4.2, 6.8, 72, 0.0), 'porte1': (314, 722, 3.0, 5.6, 70, 0.0), 'porte3': (532, 722, 2.0, 4.7, 70, 0.0),
          'ivc': (4, 1218, 4.0, 0.74, 75, 0.0), 'langue': (314, 1122, 5.1, 0.6, 70, 0.0), 'pan': (314, 1172, 4.0, 0.56, 88, 0.0), 'hotel': (314, 1230, 1.0, 0.44, 100, 0.0), 'haie': (528, 1230, 1.4, 0.44, 100, 0.0),
          'vit-a': (680, 722, 1.9, 3.3, 80, 0.0), 'vit-b': (842, 722, 1.9, 3.3, 80, 0.0), 'vit-l': (680, 998, 1.9, 3.3, 80, 0.0), 'vit-p': (842, 998, 1.9, 3.3, 80, 0.0)}
FACES = ('dessus', 'face', 'clair', 'sombre', 'dessous')
MATIERES = {'p1': T1, 'p3': T3, 'p5': T5, 'noir': NOIR, 'taupe': TAUPE, 'gris': (128, 128, 130), 'bleu': BLEU, 'or': OR, 'bronze': BRONZE, 'ardoise': ARDOISE, 'statue': (232, 226, 214), 'lampe': (250, 232, 196), 'haie': (70, 88, 52), 'bois': (112, 74, 46)}
CASE, NX, NY = 11, 965, 4                                                         # le nuancier : une colonne par face, une ligne par matière
EB = (832, 180, 60, 5)                                                            # l'ébrasement : du jour vers la croisée, une ligne par pierre


def uv(nom, x, z):
    px, py, _, h, e, z0 = PIECES[nom]; return ((px + x * e) / L, 1 - (py + (h - (z - z0)) * e) / H)


def case(mat, face): return ((NX + (FACES.index(face) + 0.5) * CASE) / L, 1 - (NY + (list(MATIERES).index(mat) + 0.5) * CASE) / H)


def ebrasement(mat, t): return ((EB[0] + 3 + t * (EB[2] - 6)) / L, 1 - (EB[1] + (['p1', 'p3', 'p5'].index(mat) * 3 + 0.5) * EB[3]) / H)


class _Toile:
    """Le coin d'une pièce dans la feuille, tel que `Modele` le demande."""
    def __init__(self, img, msk, nom):
        self.img, self.msk = img, msk; self.p = PIECES[nom]

    def X(self, x): return self.p[0] + int(round(x * self.p[4]))

    def Z(self, z): return self.p[1] + int(round((self.p[3] - z) * self.p[4]))


def _modele(img, msk, nom, ton, graine):
    """Le modèle d'une pièce, en mètres au-dessus du trottoir."""
    M = FR.Modele(_Toile(img, msk, nom), 0, 0, PIECES[nom][2], PIECES[nom][3], ton, graine); z0 = PIECES[nom][5]; M.Z = M.Z + z0; M.h = M.h + z0; M.rid = 0.5
    return M


def _poser(M):
    """Une petite pièce sans relief ni ombre portée (`coller` cherche ses ombres à 57 texels) : sa couleur telle quelle."""
    T, b = M.T, M.b; w, h = b[2] - b[0], b[3] - b[1]; T.img.paste(Image.fromarray(np.clip(M.c * M.o[..., None], 0, 255).astype(np.uint8)).resize((w, h), Image.BOX), b[:2]); T.msk.paste(Image.fromarray(np.array(FR.MASQUE, np.uint8)[M.m][1::2, 1::2][:h, :w].copy()), b[:2])


CHAMB = [(0, 0.03), (0.3, 0.035), (0.36, 0.065), (0.7, 0.07), (0.78, 0.09), (1, 0.08)]


def _fenetre(M, x, w, za, zb, arc, ton, carreaux=3):
    M.rid = M.r.rand(); M.cadre(x - w, za, x + w, zb, 0.15, CHAMB); M.croisee(x, w, za, zb, 0.2, carreaux)
    if arc:                                                                      # la tête en plein cintre : les écoinçons redeviennent pierre, l'archivolte les borde
        zs = zb - w; A_ = [(x + w * math.cos(t), zs + w * math.sin(t)) for t in np.linspace(0, math.pi, 17)]
        for s in (0, 1): q = A_[:9] if s == 0 else A_[8:]; c = (x + w, zb) if s == 0 else (x - w, zb); M.forme([*q, c], 0.0, ton, PIERRE, 'pose')
        G = [(x + (w + 0.16) * math.cos(t), zs + (w + 0.16) * math.sin(t)) for t in np.linspace(0, math.pi, 17)]
        for k in range(16): M.forme([A_[k], A_[k + 1], G[k + 1], G[k]], 0.085, ton, PIERRE)
        M.clef(x, zb, 0.26, 0.2, 0.14)
    M.profil(x - w - 0.2, za - 0.15, x + w + 0.2, za, [(0, 0.05), (0.3, 0.09), (0.5, 0.17), (1, 0.18)])


def _bandeau(M, l, z0, z1, k=1.0): M.profil(0, z0, l, z1, [(0, 0.0), (0.2, 0.05 * k), (0.45, 0.08 * k), (0.5, 0.17 * k), (0.88, 0.2 * k), (1, 0.05)])


def _coulures(M, l, za, zb, n=7):
    for _ in range(n): x = M.r.rand() * (l - 0.1); z = za + (zb - za) * M.r.rand(); M.ombre(x, z - 0.4 - 1.0 * M.r.rand(), x + 0.03 + 0.09 * M.r.rand(), z, 1.0, 0.88 + 0.08 * M.r.rand())


def _corniche(M, l, z0, z1, mod, ton):
    """Architrave, modillons ou denticules, larmier."""
    d = z1 - z0; M.c[M.s(0, z0, l, z1)] = ton; M.rect(0, z0, l, z1, 0.0, m=PIERRE); M.profil(0, z0, l, z0 + 0.22 * d, [(0, 0.0), (0.2, 0.04), (0.6, 0.05), (1, 0.09)]); n = int(round(l / mod))
    for i in range(n):
        x = (i + 0.5) * l / n
        if mod > 0.3: M.console(x, z0 + 0.26 * d, z0 + 0.6 * d, 0.19, 0.18)
        else: M.rect(x - mod * 0.3, z0 + 0.36 * d, x + mod * 0.3, z0 + 0.58 * d, 0.12)
    M.profil(0, z0 + 0.6 * d, l, z1, [(0, 0.2), (0.35, 0.22), (0.4, 0.3), (0.75, 0.34), (1, 0.4)]); M.ombre(0, z0, l, z0 + 0.58 * d, 0.84, 0.6)


def _n1(M, milieu):
    l, x = P1, P1 / 2; M.assises(0, 4, l, 17, 0.42, (0.8, 1.3), 0.004, 0.012, 0.012)
    for k, (za, zb, w, arc) in enumerate(NIV1): _fenetre(M, x, w, za, zb, arc, T1, 2 if k in (0, 2) else 3)
    _bandeau(M, l, 6.45, 6.9); M.profil(0, 11.0, l, 11.2, [(0, 0.02), (0.3, 0.06), (0.5, 0.12), (1, 0.13)]); _corniche(M, l, 12.85, 13.4, 0.2, T1); _corniche(M, l, 16.3, 17.0, 0.44, T1)
    if milieu: M.fronton(x, 0.66, 10.05, 0.6, False)
    else: M.profil(x - 0.85, 10.0, x + 0.85, 10.16, [(0, 0.05), (0.4, 0.1), (0.5, 0.17), (1, 0.2)]); M.rect(x - 0.62, 10.24, x + 0.62, 10.8, -0.02)
    for s in (-1, 1): M.rect(x + s * 1.05 - 0.2, 7.7, x + s * 1.05 + 0.2, 10.6, -0.018); M.rect(x + s * 1.05 - 0.2, 14.2, x + s * 1.05 + 0.2, 15.6, -0.018)
    _coulures(M, l, 5, 16.5, 9)


def _n3(M, k):
    l, x = P3, P3 / 2; M.assises(0, 4.7, l, 19.5, 0.36, (0.6, 1.0), 0.006, 0.014, 0.022); M.refends(0, 4.75, l, 7.35, 0.5, 0.045, debout=1.15)
    for i in range(6):
        for s in (-1, 1): M.bosse(x + s * (0.86 + 0.16 * (i % 2)), 5.0 + 0.5 * i, 0.055, 0.055, 0.05, 0.0)      # les petits clous de l'entresol
    for i, (za, zb, w, arc) in enumerate(NIV3): _fenetre(M, x, w, za, zb, arc, T3, 2 if i == 0 else 3)
    M.fronton(x, 0.72, 11.05, 0.62, False); M.clef(x, 14.47, 0.3, 0.22, 0.13)
    for z, h in ((7.95, 0.6), (15.95, 0.75)): M.profil(0, z - 0.14, l, z + 0.02, [(0, 0.05), (0.3, 0.12), (1, 0.16)]); M.ombre(0, z - h, l, z - 0.1, 0.72, 0.45)
    _corniche(M, l, 18.3, 19.5, 0.46, T3); M.profil(0, 15.0, l, 15.14, [(0, 0.02), (0.4, 0.08), (1, 0.09)]); _coulures(M, l, 6, 18, 8)


def _n5(M, milieu):
    l, x = P5, P5 / 2; M.assises(0, 4.7, l, 19.5, 0.4, (0.7, 1.15), 0.007, 0.014, 0.026); M.refends(0, 4.72, l, 7.5, 0.47, 0.05, debout=0.0); M.refends(0, 8.3, 0.42, 15.4, 0.44, 0.035); M.refends(l - 0.42, 8.3, l, 15.4, 0.44, 0.035)
    for i, (za, zb, w, arc) in enumerate(NIV5): _fenetre(M, x, w, za, zb, arc, T5, 3)
    M.clef(x, 7.07, 0.34, 0.26, 0.15); _bandeau(M, l, 7.55, 8.0)
    for zb, g in ((11.32, 0.62), (14.57, 0.5)):                                   # les linteaux sculptés : cartouche entre deux guirlandes, sous une tablette, jamais de fronton
        M.rect(x - 0.86, zb + 0.14, x + 0.86, zb + 0.14 + g * 0.72, 0.025); M.cartouche(x, zb + 0.14 + g * 0.42, 0.13, 0.05); M.guirlande(x - 0.76, x - 0.3, zb + g * 0.82, 0.13, 0.03); M.guirlande(x + 0.3, x + 0.76, zb + g * 0.82, 0.13, 0.03)
        M.profil(x - 0.95, zb + 0.14 + g * 0.76, x + 0.95, zb + 0.18 + g, [(0, 0.05), (0.4, 0.1), (0.5, 0.19), (1, 0.22)])
    if milieu:
        for z in (8.1, 12.4): M.ombre(0, z - 0.55, l, z - 0.02, 0.72, 0.5)
    M.profil(0, 15.95, l, 16.1, [(0, 0.05), (0.3, 0.12), (1, 0.16)]); M.ombre(0, 15.3, l, 15.98, 0.72, 0.45); _corniche(M, l, 18.75, 19.5, 0.3, T5); _coulures(M, l, 6, 18, 9)


def _comble1(M):
    """Attique, chéneau, brisis d'ardoise ; une lucarne cintrée par travée (son devant est posé en avant, ses joues sont en géométrie)."""
    l, x = P1, P1 / 2; M.rect(0, 17, l, 18.9, 0.0, T1, PIERRE); M.assises(0, 17, l, 18.9, 0.4, creux=0.004); M.profil(0, 18.7, l, 19.0, [(0, 0.03), (0.4, 0.1), (1, 0.14)])
    z = 19.0
    while z < 21.2:
        a = 0.0 if int(round((z - 19) / 0.13)) % 2 else -0.11
        while a < l: M.rect(max(0, a), z, min(l, a + 0.21), z + 0.12, 0.02, np.array(ARDOISE) * (0.86 + 0.28 * M.r.rand()), PEINT); a += 0.22
        M.rect(0, z + 0.12, l, z + 0.13, 0.0, np.array(ARDOISE) * 0.6, PEINT); z += 0.13
    M.rect(x - 0.62, 18.95, x + 0.62, 20.9, 0.05, T1, PIERRE); _fenetre(M, x, 0.42, 19.15, 20.6, 1, T1, 2)


def _arc(x, w, zs, n=20): return [(x + w * math.cos(t), zs + w * math.sin(t)) for t in np.linspace(0, math.pi, n + 1)]


def _porche(M, x, w, zs, ton, bagues):
    """Baie en plein cintre : ses `bagues` [(rayon en plus, saillie)] de la plus large à la plus proche, puis le vide."""
    for d, h in bagues: M.forme([(x + w + d, 0), *_arc(x, w + d, zs), (x - w - d, 0)], h, ton, PIERRE, 'pose')


def _panneaux(M, x0, x1, Z, c, m=PEINT):
    """Vantail plein : cadres moulurés l'un au-dessus de l'autre."""
    for za, zb in zip(Z, Z[1:]):
        M.rect(x0 + 0.05, za + 0.06, x1 - 0.05, zb - 0.02, -0.17, np.array(c) * 1.25, m); M.rect(x0 + 0.09, za + 0.1, x1 - 0.09, zb - 0.06, -0.24, np.array(c) * 0.9, m); M.rect(x0 + 0.15, za + 0.16, x1 - 0.15, zb - 0.12, -0.19, np.array(c) * 1.12, m)


def _porte1(M):
    # ses assises sont celles du mur autour : `pierre1` jusqu'à 4 m, `n1b` au-dessus
    x = 1.5; M.assises(0, 0, 3.0, 4.0, 0.5, (0.8, 1.3), 0.005, 0.014, 0.014); M.assises(0, 4.0, 3.0, 5.6, 0.42, (0.8, 1.3), 0.004, 0.012, 0.012); _porche(M, x, 1.2, 4.0, T1, [(0.28, 0.05), (0.22, 0.1), (0.1, 0.06)]); M.forme([(x + 1.2, 0), *_arc(x, 1.2, 4.0), (x - 1.2, 0)], -0.2, BLEU, PEINT, 'pose')
    for s in (-1, 1): a, b = (x - 1.2, x - 0.02) if s < 0 else (x + 0.02, x + 1.2); _panneaux(M, a, b, [0.1, 0.95, 1.35, 3.5], BLEU)
    M.rect(x - 0.02, 0.05, x + 0.02, 3.6, -0.26); M.rect(x - 1.2, 3.55, x + 1.2, 3.78, -0.1, np.array(BLEU) * 1.3, PEINT)
    for s in (-1, 1): M.bosse(x + s * 0.16, 1.2, 0.05, 0.05, 0.07, -0.18); M.c[M.s(x + s * 0.16 - 0.05, 1.15, x + s * 0.16 + 0.05, 1.25)] = OR
    M.forme([(x + 1.02, 3.86), *_arc(x, 1.02, 3.95), (x - 1.02, 3.86)], -0.24, (52, 62, 74), VERRE, 'pose')      # l'imposte vitrée, en éventail
    for t in np.linspace(0, math.pi, 8)[1:-1]: c, s = math.cos(t), math.sin(t); M.forme([(x - 0.02 * s, 3.86 + 0.02 * c), (x + 0.02 * s, 3.86 - 0.02 * c), (x + 1.05 * c + 0.02 * s, 3.9 + 1.02 * s - 0.02 * c), (x + 1.05 * c - 0.02 * s, 3.9 + 1.02 * s + 0.02 * c)], -0.18, np.array(BLEU) * 1.35, PEINT, 'pose')
    M.clef(x, 5.12, 0.42, 0.34, 0.17); M.ombre(0, 0, 3.0, 1.0, 0.8, 1.0)


def _hall(M, x0, z0, x1, z1, bas, haut):
    """Une glace sur un hall éclairé : la lueur monte, le ciel en travers du haut, un reflet en biais."""
    S = M.s(x0, z0, x1, z1); X, Z = M.X[None, S[1]], M.Z[S[0], None]; k = np.clip((Z - z0) / (z1 - z0), 0, 1)
    c = np.array(bas) * (1 - k[..., None]) + np.array(haut) * k[..., None]; pli = 1 + 0.02 * np.sin(X * 31); ciel = (np.clip((k - 0.55 + 0.25 * (X - x0) / (x1 - x0)) / 0.25, 0, 1) * 0.42 + 0.1 * (np.mod(X + Z * 0.5, 2.3) < 0.5))[..., None]
    M.c[S] = c * pli[..., None] * (1 - ciel) + np.array((150, 164, 176)) * ciel; M.m[S] = GLACE


def _porte5(M):
    # assises et refends du mur autour : `pierre5` jusqu'à 4,7 m, `n5b` au-dessus
    x, zs = 2.1, 4.4; M.assises(0, 0, 4.2, 4.7, 0.5, (0.7, 1.1), 0.006, 0.014, 0.024); M.refends(0, 0, 4.2, 4.7, 0.5, 0.045); M.assises(0, 4.7, 4.2, 6.8, 0.4, (0.7, 1.15), 0.007, 0.014, 0.026); M.refends(0, 4.72, 4.2, 6.8, 0.47, 0.05); _porche(M, x, 1.55, zs, T5, [(0.42, 0.06), (0.36, 0.15), (0.24, 0.1), (0.18, 0.16), (0.06, 0.08)])
    M.forme([(x + 1.55, 0), *_arc(x, 1.55, zs), (x - 1.55, 0)], -0.2, BRONZE, PEINT, 'pose')
    for i in range(17):                                                          # l'archivolte : une feuille tous les dix degrés
        t = math.pi * (i + 0.5) / 17; M.bosse(x + 1.7 * math.cos(t), zs + 1.7 * math.sin(t), 0.075, 0.075, 0.05, 0.12)
    for s in (-1, 1):                                                            # deux vantaux vitrés à bas panneaux, bâtis de bronze
        a, b = (x - 1.5, x - 0.03) if s < 0 else (x + 0.03, x + 1.5); _panneaux(M, a, b, [0.05, 0.85], BRONZE)
        for u in (0, 1): c = a + (b - a) * u / 2; M.rect(c + 0.06, 0.95, c + (b - a) / 2 - 0.06, 3.75, -0.24); _hall(M, c + 0.06, 0.95, c + (b - a) / 2 - 0.06, 3.75, (104, 86, 64), (178, 150, 108))
        M.rect(x + s * 0.2 - 0.025, 1.2, x + s * 0.2 + 0.025, 2.3, -0.12, OR, FER)
    M.rect(x - 1.55, 3.85, x + 1.55, 4.3, -0.1, BRONZE, PEINT); M.rect(x - 1.5, 4.24, x + 1.5, 4.28, -0.08, OR, FER)
    M.forme([(x + 1.4, 4.42), *_arc(x, 1.4, 4.42), (x - 1.4, 4.42)], -0.24, (62, 58, 54), VERRE, 'pose')
    for t in np.linspace(0, math.pi, 10)[1:-1]: c, s = math.cos(t), math.sin(t); M.forme([(x + 0.6 * c - 0.025 * s, 5.05 + 0.6 * s + 0.025 * c), (x + 0.6 * c + 0.025 * s, 5.05 + 0.6 * s - 0.025 * c), (x + 1.45 * c + 0.025 * s, 4.42 + 1.42 * s - 0.025 * c), (x + 1.45 * c - 0.025 * s, 4.42 + 1.42 * s + 0.025 * c)], -0.18, BRONZE, PEINT, 'pose')
    R = lambda r: [(x + r * math.cos(t), 5.08 + r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 29)]       # le médaillon rond vitré
    M.forme(R(0.62), -0.12, BRONZE, PEINT, 'pose'); M.forme(R(0.56), -0.08, OR, FER, 'pose'); M.forme(R(0.49), -0.2, (176, 160, 128), VERRE, 'pose')
    for t in (0, math.pi / 4, math.pi / 2, 3 * math.pi / 4): c, s = math.cos(t), math.sin(t); M.forme([(x - 0.5 * c - 0.016 * s, 5.08 - 0.5 * s + 0.016 * c), (x - 0.5 * c + 0.016 * s, 5.08 - 0.5 * s - 0.016 * c), (x + 0.5 * c + 0.016 * s, 5.08 + 0.5 * s - 0.016 * c), (x + 0.5 * c - 0.016 * s, 5.08 + 0.5 * s + 0.016 * c)], -0.14, BRONZE, PEINT, 'pose')
    M.forme([(x + 0.13 * math.cos(t), 5.08 + 0.13 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 15)], -0.1, OR, FER, 'pose'); M.cartouche(x, 6.28, 0.2, 0.14); M.ombre(x - 1.55, 0, x + 1.55, 0.7, 0.8, 1.0)


def _porte3(M):
    bois = MATIERES['bois']; M.rect(0, 0, 2.0, 4.7, 0.0); M.cadre(0.16, 0, 1.84, 4.35, 0.14, CHAMB); M.rect(0.16, 0, 1.84, 4.35, -0.2, bois, PEINT)
    for a, b in ((0.18, 0.99), (1.01, 1.82)): _panneaux(M, a, b, [0.08, 0.9, 1.3, 2.95], bois)
    M.rect(0.16, 3.0, 1.84, 3.2, -0.1, np.array(bois) * 1.2, PEINT); M.rect(0.26, 3.28, 1.74, 4.25, -0.24); M.reflet(0.26, 3.28, 1.74, 4.25)
    for x in (0.63, 1.0, 1.37): M.rect(x - 0.02, 3.28, x + 0.02, 4.25, -0.18, bois, PEINT)
    for s in (-1, 1): M.bosse(1 + s * 0.12, 1.12, 0.045, 0.045, 0.07, -0.18); M.c[M.s(1 + s * 0.12 - 0.05, 1.07, 1 + s * 0.12 + 0.05, 1.17)] = OR
    M.ombre(0, 0, 2.0, 0.6, 0.8, 1.0)


def _arcade1(M):
    x = 0.75; M.assises(0, 0, 1.5, 3.6, 0.42, (0.8, 1.3), 0.004, 0.012, 0.012); _porche(M, x, 0.55, 2.6, T1, [(0.14, 0.07), (0.06, 0.04)]); M.forme([(1.3, 0), *_arc(x, 0.55, 2.6), (0.2, 0)], -0.2, NOIR, PEINT, 'pose')
    _hall(M, 0.27, 0.55, 1.23, 2.55, (74, 72, 68), (128, 128, 124)); M.forme([(1.23, 2.58), *_arc(x, 0.48, 2.6), (0.27, 2.58)], -0.22, (122, 118, 110), VERRE, 'pose'); M.rect(x - 0.02, 0.55, x + 0.02, 3.1, -0.16, NOIR, PEINT); _panneaux(M, 0.22, 1.28, [0.02, 0.5], NOIR); M.clef(x, 3.17, 0.28, 0.2, 0.12); M.ombre(0, 0, 1.5, 0.6, 0.82, 1.0)


def _statue(M):
    """La femme de pierre : la largeur est l'azimut, du flanc gauche au flanc droit ; plis tombants, ceinture, bras croisés, cheveux."""
    c = np.array(MATIERES['statue'], np.float32); M.c[:] = c; X = M.X[None, :]; Z = M.Z[:, None]
    plis = 0.05 * np.abs(np.sin(X * 34 + 0.7 * np.sin(Z * 3.1))) * np.clip((1.75 - Z) / 0.25, 0, 1) + 0.022 * np.abs(np.sin(X * 26 + 7 * np.abs(X - 0.5) * Z)) * ((Z > 1.68) & (Z < 2.2)); M.z += plis.astype(np.float32)
    M.rect(0, 1.62, 1, 1.72, 0.07); M.rect(0, 0, 1, 0.12, 0.05); M.rect(0, 2.66, 1, 2.9, 0.05)
    for s in (-1, 1): M.bosse(0.5 + s * 0.12, 1.96, 0.1, 0.13, 0.035, 0.03)
    M.bosse(0.5, 2.46, 0.035, 0.05, 0.07, 0.0); [M.ombre(0.5 + s * 0.09 - 0.035, 2.49, 0.5 + s * 0.09 + 0.035, 2.52, 0.55, 0.55) for s in (-1, 1)]; M.ombre(0.44, 2.385, 0.56, 2.4, 0.6, 0.6)
    q = np.clip((np.abs(X - 0.5) - 0.2) / 0.05, 0, 1) * ((Z > 2.36) & (Z < 2.68)); M.z += (q * 0.03 * np.abs(np.sin(Z * 70 + X * 30))).astype(np.float32)
    M.o *= (1.12 - 0.62 * np.clip(X - 0.42, 0, 1) ** 1.1 - 0.35 * np.clip(0.18 - X, 0, 1)).astype(np.float32); M.ombre(0, 2.2, 1, 2.36, 0.95, 0.62); M.ombre(0, 0, 1, 1.6, 0.8, 1.0)


def _boutique(M, genre):
    """L'intérieur derrière la glace, assez clair pour se lire à l'ombre, puis le reflet : le ciel en haut, un pan en biais."""
    r = M.r; W, Ht = 1.9, 3.3; X, Z = M.X[None, :], M.Z[:, None]; fond = {'ivc': (176, 160, 138), 'langue': (150, 150, 150), 'pan': (190, 166, 132)}[genre]
    lampe = 0.5 + 0.55 * np.exp(-((Z - 1.9) / 1.0) ** 2) * (0.7 + 0.3 * np.cos(X / W * 4 * math.pi)); M.c[:] = np.array(fond)[None, None, :] * lampe[..., None]; M.z[:] = -0.05; M.m[:] = GLACE
    f = lambda a, b, c, d, t, h=0.0, m=None: M.rect(a, b, c, d, h, np.array(t, float), m)
    f(0, 0, W, 0.62, np.array(fond) * 0.5); f(0, 0.62, W, 0.68, np.array(fond) * 1.25, 0.04)
    def montre(x, z, e, cadran, bracelet):
        f(x - e * 0.42, z - e * 1.5, x + e * 0.42, z + e * 1.5, bracelet, 0.03); M.forme([(x + e * math.cos(t), z + e * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 19)], 0.06, (214, 208, 194), mode='pose')
        M.forme([(x + e * 0.8 * math.cos(t), z + e * 0.8 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 19)], 0.05, cadran, mode='pose'); f(x - 0.012, z, x + 0.012, z + e * 0.6, (244, 240, 230), 0.055); f(x, z - 0.012, x + e * 0.45, z + 0.012, (244, 240, 230), 0.055)
    if genre == 'ivc':
        for x in (0.38, 0.95, 1.52):                                             # trois présentoirs gainés, une montre sur chacun
            h = 0.95 + 0.18 * r.rand(); f(x - 0.19, 0.68, x + 0.19, h, (222, 212, 194), 0.05); f(x - 0.12, h, x + 0.12, h + 0.42, (62, 48, 40), 0.03); montre(x, h + 0.22, 0.085, (34, 42, 62), (96, 62, 40))
        f(0.12, 1.95, 1.78, 2.72, (54, 50, 52), 0.02); f(0.17, 2.0, 1.73, 2.67, (112, 98, 82), 0.01); f(0.17, 2.0, 1.73, 2.2, (78, 70, 64), 0.012); montre(0.95, 2.34, 0.15, (40, 52, 78), (82, 56, 40))
    elif genre == 'langue':
        for k, x in enumerate((0.32, 0.74, 1.16, 1.58)): h = 0.86 + 0.16 * (k % 2); f(x - 0.14, 0.68, x + 0.14, h, (66, 68, 74), 0.05); montre(x, h + 0.16, 0.07, (232, 228, 218), (48, 36, 32))
        f(0.1, 1.5, 1.8, 2.75, (92, 96, 102), 0.0); [f(0.1 + 0.34 * k, 1.5, 0.11 + 0.34 * k, 2.75, (170, 172, 174), 0.01) for k in range(1, 5)]; montre(0.95, 2.1, 0.16, (190, 188, 180), (40, 38, 40))
    else:
        for x in (0.35, 0.95, 1.55): f(x - 0.17, 0.68, x + 0.17, 1.0, (92, 66, 44), 0.05); montre(x, 1.18, 0.1, (30, 34, 32), (128, 80, 44))
        f(0.0, 1.62, W, 1.68, (216, 190, 150), 0.05)
        for x in (0.24, 0.72, 1.2, 1.68): f(x - 0.16, 1.68, x + 0.16, 2.1, (120, 88, 58), 0.03); montre(x, 1.88, 0.075, (34, 40, 40), (150, 104, 62))
    for x in np.linspace(0.2, 1.7, 5): f(x - 0.045, Ht - 0.12, x + 0.045, Ht - 0.06, (255, 246, 224))
    t = 2.35 + 0.16 * np.sign(np.sin(X * 3.1)) + 0.08 * np.sign(np.sin(X * 9)); ciel = np.clip((Z - t) / 0.12, 0, 1) * 0.34; a = np.clip(ciel + (np.mod(X + Z * 0.55, 2.1) < 0.42) * 0.12, 0, 0.5)[..., None]; M.c[:] = M.c * (1 - a) + np.array((172, 184, 194)) * a


def _banne(M, c):
    X, Z = M.X[None, :], M.Z[:, None]; M.c[:] = np.array(c); M.m[:] = PEINT; M.o *= (1.08 - 0.3 * (1 - Z / 0.3) * 0.6 + 0.05 * np.sin(X * 25)).astype(np.float32); M.rect(0, 0, 1.0, 0.05, 0.01, np.array(c) * 0.8)


def _enseigne(img, nom, texte, fond, c, genre, part, esp=0.3, e=0.14):
    px, py, l, h, ech, _ = PIECES[nom]; w, t = int(round(l * ech)), int(round(h * ech)); K = 4; im = Image.new('RGB', (w * K, t * K), fond); d = ImageDraw.Draw(im); k = min(t * K * part, w * K * 0.94 / large(texte, esp, e))
    ecrire(d, (w * K - large(texte, esp, e) * k) / 2, t * K / 2 + k / 2, k, texte, c, e, esp, genre); img.paste(im.resize((w, t), Image.LANCZOS), (px, py))


def feuille():
    """(couleur en webp, masque en octets nus), ligne 0 = pied."""
    img, msk = Image.new('RGB', (L, H), T3), Image.new('RGB', (L, H), FR.MASQUE[PIERRE]); M = lambda nom, ton, g: _modele(img, msk, nom, ton, g)
    for nom, ton, g, f in (('n1a', T1, 11, lambda m: _n1(m, False)), ('n1b', T1, 12, lambda m: _n1(m, True)), ('n3a', T3, 31, lambda m: _n3(m, 0)), ('n3b', T3, 32, lambda m: _n3(m, 1)), ('n5a', T5, 51, lambda m: _n5(m, False)), ('n5b', T5, 52, lambda m: _n5(m, True)),
                           ('comble1', T1, 13, _comble1), ('arcade1', T1, 14, _arcade1), ('porte1', T1, 15, _porte1), ('porte3', T3, 33, _porte3), ('porte5', T5, 53, _porte5), ('statue', T3, 34, _statue),
                           ('vit-a', NOIR, 61, lambda m: _boutique(m, 'ivc')), ('vit-b', NOIR, 62, lambda m: _boutique(m, 'ivc')), ('vit-l', NOIR, 63, lambda m: _boutique(m, 'langue')), ('vit-p', NOIR, 64, lambda m: _boutique(m, 'pan')),
                           ('banne-n', NOIR, 1, lambda m: _banne(m, (52, 49, 52))), ('banne-b', NOIR, 1, lambda m: _banne(m, (228, 224, 214))), ('banne-g', NOIR, 1, lambda m: _banne(m, (134, 136, 140)))):
        m = M(nom, ton, g); f(m); (_poser if nom.startswith('banne') else FR.Modele.coller)(m)
    m = M('fente1', T1, 16); m.cadre(0.14, 1.0, 0.46, 3.0, 0.1, CHAMB); m.rect(0.14, 1.0, 0.46, 3.0, -0.2, NOIR, PEINT); m.reflet(0.17, 1.05, 0.43, 2.95); m.coller()
    m = M('pierre1', T1, 17); m.assises(0, 0, 2.0, 4.0, 0.5, (0.8, 1.3), 0.005, 0.014, 0.014); m.ombre(0, 0, 2.0, 1.0, 0.8, 1.0); m.coller()
    for nom, ton, g, deb in (('pierre3', T3, 35, 1.0), ('pierre5', T5, 54, 0.0)): m = M(nom, ton, g); m.assises(0, 0, 3.0, 1.5, 0.5, (0.7, 1.1), 0.006, 0.014, 0.024); m.refends(0, 0, 3.0, 1.5, 0.5, 0.045, debout=deb); m.coller()
    m = M('haie', MATIERES['haie'], 55); q = FR._moyenne(FR._moyenne(m.r.rand(*m.z.shape).astype(np.float32), 2).T, 2).T; m.c *= np.clip(1 + 4.5 * (q - 0.5), 0.35, 1.7)[..., None]; _poser(m)
    _enseigne(img, 'langue', 'A. LANGUE & SÖHNE', NOIR, (226, 222, 212), 'plume', 0.5, 0.34, 0.13); _enseigne(img, 'ivc', 'IVC', NOIR, (238, 236, 230), 'plume', 0.74, 0.32, 0.16); _enseigne(img, 'pan', 'PANERAIL', TAUPE, (244, 238, 224), 'baton', 0.62, 0.3, 0.2); _enseigne(img, 'hotel', 'PARK HIATT', BRONZE, (226, 196, 130), 'plume', 0.34, 0.24, 0.14)
    d, dm = ImageDraw.Draw(img), ImageDraw.Draw(msk)
    for nom in ('langue', 'ivc', 'pan', 'hotel'): px, py, l, h, e, _ = PIECES[nom]; dm.rectangle([px, py, px + l * e, py + h * e], fill=FR.MASQUE[PEINT])
    for j, (nom, c) in enumerate(MATIERES.items()):
        for i, k in enumerate((1.1, 0.98, 0.94, 0.68, 0.42)):
            b = [NX + i * CASE, NY + j * CASE, NX + (i + 1) * CASE - 1, NY + (j + 1) * CASE - 1]; k = 1.0 if nom == 'lampe' else k; d.rectangle(b, fill=tuple(int(min(255, v * k)) for v in c)); dm.rectangle(b, fill=FR.MASQUE[PIERRE if nom in ('p1', 'p3', 'p5', 'statue', 'haie') else PEINT])
    for j, c in enumerate((T1, T3, T5)):
        for i, k0 in enumerate((0.86, 0.62, 0.42)):                               # flanc clair, flanc sombre, dessous
            for x in range(EB[2]): t = x / (EB[2] - 1); d.line([(EB[0] + x, EB[1] + (3 * j + i) * EB[3]), (EB[0] + x, EB[1] + (3 * j + i + 1) * EB[3] - 1)], fill=tuple(int(v * k0 * (1 - 0.4 * t)) for v in c))
    a = np.asarray(img).copy()
    for nom, (px, py, l, h, e, _) in PIECES.items():                              # deux texels de marge : la réduction ne va pas chercher la pièce d'à côté
        x1, y1 = px + int(round(l * e)), py + int(round(h * e))
        for k in (1, 2): a[py:y1, px - k] = a[py:y1, px]; a[py:y1, min(L - 1, x1 - 1 + k)] = a[py:y1, x1 - 1]
        for k in (1, 2): a[max(0, py - k), px - 2:x1 + 2] = a[py, px - 2:x1 + 2]; a[min(H - 1, y1 - 1 + k), px - 2:x1 + 2] = a[y1 - 1, px - 2:x1 + 2]
    # Le masque est huit fois moins fin que la couleur : au bord d'une vitre, la pierre prend un peu de son métal. Le calcul du métal divise
    # alors par 1 - E·(teinte × `RENVOI`), E étant la lumière perdue par une surface mate (0,6 à 235) : la pierre claire, à 2,3, y passait
    # par zéro (pointillés blancs, roses et verts). À 185, E ne dépasse pas 0,36 et le diviseur reste positif pour toute teinte.
    mm = np.asarray(msk.resize((LM, HM), Image.BOX)).copy(); mm[..., 1] = np.minimum(mm[..., 1], MAT); mm = np.dstack([mm, np.full(mm.shape[:2], 255, np.uint8)]); return np.ascontiguousarray(a[::-1]), np.ascontiguousarray(mm[::-1])


# le fer : bande → rang (1 m de haut chacune, le garde-corps y est étiré à sa hauteur)
BANDES = ('croisillon', 'treillis', 'volutes', 'barreaux')


def feuille_fer():
    """Garde-corps à croisillons (n° 1), treillis noir à rosaces dorées (n° 3), volutes (n° 5), barreaux d'appui ; opacité en octets nus."""
    K, l, h = 4, LF * 4, HB * 4; a = np.zeros((HF, LF, 4), np.uint8); fer, dore = (42, 37, 36, 255), (190, 152, 74, 255)
    for j, nom in enumerate(BANDES):
        im = Image.new('RGBA', (l, h), (42, 37, 36, 0)); d = ImageDraw.Draw(im); m = l / PAS_FER; e = 0.026 * m; T = lambda P, g=e, c=fer: d.line(P, fill=c, width=int(round(g)))
        haut, bas = 0.05 * h, 0.95 * h; [d.rectangle([0, y - 0.02 * m, l, y + 0.02 * m], fill=fer) for y in (haut, bas)]
        if nom == 'croisillon':
            for i in range(4):
                x, w = i * l / 4, l / 4; T([(x, haut), (x, bas)], e * 1.3); T([(x, haut), (x + w, bas)]); T([(x + w, haut), (x, bas)]); r = 0.05 * m; d.ellipse([x + w / 2 - r, h / 2 - r, x + w / 2 + r, h / 2 + r], fill=fer)
            T([(l - 1, haut), (l - 1, bas)], e * 0.7)
        elif nom == 'treillis':
            n = 8; w = l / n; y0, y1 = haut + 0.1 * h, bas - 0.06 * h; T([(0, y0), (l, y0)], e * 0.8); p = (y1 - y0) / 3
            for i in range(-3, n):
                T([(i * w, y0), ((i + 3) * w, y1)], e * 0.75); T([((i + 3) * w, y0), (i * w, y1)], e * 0.75)
            for i in range(n + 1):
                for k in range(3):
                    x, y, r = (i + 0.5) * w, y0 + (k + 0.5) * p, 0.036 * m; d.ellipse([x - r, y - r, x + r, y + r], fill=dore); d.ellipse([x - r * 0.4, y - r * 0.4, x + r * 0.4, y + r * 0.4], fill=(120, 90, 40, 255))
        elif nom == 'volutes':
            for i in range(5):
                x, w = i * l / 5, l / 5; T([(x, haut), (x, bas)]); r = w * 0.21
                for s in (-1, 1):
                    for v in (-1, 1): cx, cy = x + w / 2 + s * r * 1.05, h / 2 + v * h * 0.2; d.arc([cx - r, cy - r, cx + r, cy + r], 0, 360, fill=fer, width=int(e)); d.ellipse([cx - r * 0.4, cy - r * 0.4, cx + r * 0.4, cy + r * 0.4], fill=fer)
                T([(x, haut), (x + w / 2, h / 2), (x, bas)], e * 0.8); T([(x + w, haut), (x + w / 2, h / 2), (x + w, bas)], e * 0.8); r = 0.045 * m; d.ellipse([x + w / 2 - r, h / 2 - r, x + w / 2 + r, h / 2 + r], fill=dore)
        else:
            for i in range(16): T([((i + 0.5) * l / 16, haut), ((i + 0.5) * l / 16, bas)], e * 0.85)
            T([(0, haut + 0.16 * h), (l, haut + 0.16 * h)], e * 0.8); [d.arc([(i + 0.5) * l / 8 - 0.07 * m, 0.4 * h, (i + 0.5) * l / 8 + 0.07 * m, 0.4 * h + 0.14 * m], 0, 360, fill=fer, width=int(e * 0.8)) for i in range(8)]
        q = np.asarray(im, float); al = q[..., 3:]; q = np.concatenate([q[..., :3] * al / 255, al], 2).reshape(HB, K, LF, K, 4).mean((1, 3)); c = np.where(q[..., 3:] > 1, q[..., :3] * 255 / np.maximum(q[..., 3:], 1), (42, 37, 36)); a[j * HB:(j + 1) * HB] = np.clip(np.round(np.concatenate([c, q[..., 3:]], 2)), 0, 255)
    a[4 * HB:] = (176, 200, 198, 62)
    return np.ascontiguousarray(a[::-1])


def textures(q=80):
    a, m = feuille(); return [dict(nom='fronts', l=L, h=H, c=0, data=webp(a, q), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='fronts-m', l=LM, h=HM, c=4, data=m.tobytes(), rep=0, aniso=1), dict(nom='fronts-fer', l=LF, h=HF, c=4, data=feuille_fer().tobytes(), rep=1, aniso=4, srgb=1)]


def mats(renvoi): return [dict(nom='z-fronts', base='t38-vitres', tex={'map': 'fronts', 'roughnessMap': 'fronts-m', 'metalnessMap': 'fronts-m'}, coul=list(renvoi)), dict(nom='z-fronts-fer', base='grille-fer', tex={'map': 'fronts-fer'})]
