"""T1482 : la devanture en haute définition du 20, boulevard Montmartre, KFD (docs/lieux/devantures-hd.md, « Une façade refaite par numéro »).
Mêmes cotes et teintes que `numeros/montmartre_boulevard_020.py`, pour que l'échange à 12 m ne change ni contour ni couleur ; le dedans est celui de la chaîne (T1393)."""
import math

import numpy as np
from PIL import Image

import etalages_pres as E
import facade_main as FM
import metier_kfd as M
from devanture_pres import Atelier
from etalages_pres import SOL, feuille, mot
from numeros import montmartre_boulevard_020 as N

PROF = M.PROF
H = 3.98                                                                            # le dessus de la devanture : la pierre commence là
Z = lambda z: z * (H - 0.02) / N.REF                                                # les hauteurs du fichier de numéro
V, BAS, LINTEAU = Z(2.45), Z(0.68), Z(2.1)                                          # haut et bas des glaces de gauche ; la traverse au-dessus de la porte
PORTE = (N.DROITE_KFD[0][1] - 0.06, N.DROITE_KFD[1][0] + 0.06)                      # dormants compris
BANNE = (0.06, Z(3.24), 0.95, Z(2.78))                                              # du mur à la barre ; son lambrequin descend à Z(2.4)


def chassis(A, montants, z0, z1):
    """Les glaces entre les montants de la simple, aux mêmes places."""
    b = 0.014
    for x, y in montants: A.moulure(SOL, z1, [(x, -0.07), (x, 0.06 - b), (x + b, 0.06), (y - b, 0.06), (y, 0.06 - b), (y, -0.07)], 'noir', 'z')
    for (_, x), (y, _) in zip(montants, montants[1:]):
        for z in (z0, z1 - 0.05): A.moulure(x, y, [(-0.07, z), (0.045 - b, z), (0.045, z + b), (0.045, z + 0.05 - b), (0.045 - b, z + 0.05), (-0.07, z + 0.05)], 'noir')
        E.glace(A, x, y, z0 + 0.05, z1 - 0.05, 0.0, x / 5.6)


def reclame(fond, plat, titre):
    """Une affiche à nous : un plat de la chaîne sur un rond clair, son nom commun en français."""
    def f(d, l, h):
        c = (250, 238, 210); r = l * 0.43; d.ellipse([l / 2 - r, h * 0.52 - r, l / 2 + r, h * 0.52 + r], fill=tuple(int(v + (w - v) * 0.45) for v, w in zip(fond, c))); plat(d, l / 2, h * 0.52, l * 0.31)
        mot(d, l / 2, h * 0.17, h * 0.062, titre, c, 0.2, 0.3); d.rectangle([l * 0.06, h * 0.03, l * 0.94, h * 0.97], outline=c, width=max(2, l // 50)); d.rectangle([l * 0.3, h * 0.86, l * 0.7, h * 0.875], fill=c)
    return f


def entresol(A, L):
    """Les baies hautes au-dessus de la banne : verre sombre, montants, et le garde-corps de métal, tout en relief."""
    A.part = 'entresol'; x0, x1, z0, z1 = 0.05, L - 0.05, Z(3.3), Z(4.1); k = (x1 - x0) / 6.0; d = 0.058
    FM.mot(A, 'hautes', x0, z0, x1 - x0, z1 - z0, d)
    for u in (0.0, 1.0, 2.05, 3.0, 4.0, 4.95, 5.9): A.bloc(x0 + u * k, x0 + (u + 0.1) * k, d, d + 0.035, z0, z1, 'noir', 'fgd')
    for i in range(22): s = x0 + (0.16 + i * 0.27) * k; A.bloc(s - 0.012, s + 0.012, d + 0.02, d + 0.05, z0 + 0.03, z0 + 0.32, 'c-barreau', 'fgd')
    for z, h in ((z0 + 0.015, 0.025), (z0 + 0.31, 0.05)): A.bloc(x0, x1, d + 0.015, d + 0.065, z, z + h, 'c-lisse', 'fhb')


def pieces_de_dos(A):
    """`FM.a_lombre` ne couche que les normales du paquet ; les pièces du métier, posées par le moteur, gardent celle de la façade, que le soleil rase ici : la salle assemblée passait pour ensoleillée et restait en matière éclairée (t743).
    Chaque pose que le soleil verrait lui tourne donc le dos (sens -1, B1087), une fois les maillages faits ; une pièce de biais qui le lui tourne déjà (l'affiche du mur gauche) reste telle quelle, sinon elle le prendrait."""
    mailler = A.mailles; (x, y), S = A.n, FM.VERS_SOLEIL
    def sens(angle): q = np.radians(angle); return -1 if (x * np.cos(q) - y * np.sin(q)) * S[0] - (y * np.cos(q) + x * np.sin(q)) * S[2] > 0 else 1      # la normale de la pièce, comme `assembler` (client/src/zones/pres.ts)
    def mailles():
        X = mailler(); A.poses = [(*q[:5], sens(q[4])) for q in A.poses]; return X
    A.mailles = mailles; return A


def kfd20(a, b):
    """Le dehors suit la simple, cote pour cote ; le dedans est celui de la chaîne, rangé pour sa porte, à droite : le comptoir est à gauche. Le soleil rase la façade, la simple est à l'ombre : tout l'est."""
    L = math.dist(a, b); R = M.disposer(L, PORTE); g = L * N.GAUCHE; G, D = N.MONTANTS_KFD, N.DROITE_KFD; p0, p1 = PORTE
    A = Atelier('kfd20', a, b, {'noir': (N.NOIR, 'peint', 0.14, 0.45, 0.0, 0), 'use': ((34, 34, 35), 'peint', 0.35, 0.7, 0.0, 1), 'bois': (N.BOIS, 'peint', 0.12, 0.5, 0.0, 2), 'alu': ((160, 162, 160), 'brosse', 0.12, 0.45, 0.4, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-sombre': (20, 19, 19), 'c-rouge-banne': N.ROUGE, 'c-joue': (150, 22, 24), 'c-dessous': (112, 18, 20), 'c-fer': (34, 35, 36), 'c-barreau': (112, 116, 120), 'c-lisse': (138, 142, 146)}, R['lampes'], M.AMBIANCE, M.CHAUD, metier=M.palette(), taille=(704, 320), y0=0, libres=((0, 192, 704, 320), (512, 0, 704, 192)))
    image = lambda p: A.image(Image.fromarray(np.asarray(p)[..., :3]))
    nom = lambda l, h, fond, cap: image(N.lettres(l, h, 125, 'KFD', fond, cap, 0.12, 0.27, 0.18)[0])
    y, x = np.mgrid[0:44, 0:340]; v = np.array((44, 50, 56)) * (0.8 + 0.5 * (y / 43)[..., None] * 0.4 + 0.16 * (((x + y * 0.8) % 113) < 22)[..., None]); A.tuile('hautes', image(np.clip(v, 0, 255).astype(np.uint8)))
    t = np.linspace(0, 1, 96)[:, None, None]; y, x = np.mgrid[0:96, 0:64]; v = np.array(N.ROUGE) * (0.94 + 0.1 * t) * (1 + 0.03 * ((x + y) % 2) - 0.12 * (x < 1) + 0.03 * np.random.default_rng(7).standard_normal((96, 64)))[..., None]
    A.tuile('toile', image(np.clip(v, 0, 255).astype(np.uint8)))                     # la banne : plus claire vers la barre, une couture au bord du lé
    A.tuile('pilons', feuille(60, 88, (222, 150, 30), reclame((222, 150, 30), M.pilons, 'PILONS'))); A.tuile('mais', feuille(46, 110, (210, 62, 28), reclame((210, 62, 28), M.mais, 'MAÏS')))
    E.horaires(A)
    A.tuile('nom', nom(1.3, Z(0.38), N.ROUGE, 0.32 * Z(1))); A.tuile('nom2', nom(1.2, Z(0.36), N.NOIR, 0.29 * Z(1)))      # en dernier : elles vont dans le coin de droite
    E.voiles(A, fenetre=(176, 172, 164)); FM.salle(A, M, R)
    # --- à gauche, sous la banne : quatre glaces entre des montants noirs, sur un soubassement plein
    A.part = 'menuiserie'; chassis(A, G, BAS, V); E.soubassement(A, 0, g, BAS, 'noir', 0.05, 4, use='use')
    # --- à droite : la porte sombre, puis une baie étroite jusqu'au sol
    A.pan(g, p0, SOL - 0.02, V, 0.03, 'noir'); A.joue(g, 0.03, 0.06, SOL - 0.02, V, 'noir', 1); E.porte(A, p0, p1, V, 'bois', 'alu', d=-0.05, imposte=LINTEAU)
    A.pan(p0, p1, SOL, 0.42, -0.08, 'c-sombre')                                      # derrière le bas du vantail : le sol clair de la salle y traçait un filet blanc
    x0, x1 = D[1][1] - 0.06, D[2][0] + 0.06; A.pan(p1, x0, SOL - 0.02, V, 0.03, 'noir'); A.pan(x1, L, SOL - 0.02, V, 0.03, 'noir'); E.cadre(A, x0, x1, 0.1, V, 'bois', l=0.06, d1=0.03, traverse=LINTEAU)
    A.bloc(x0, x1, -0.07, 0.035, SOL - 0.02, 0.1, 'use', 'fh')
    # --- le bandeau noir, d'un bout à l'autre, jusqu'à la pierre ; son dessous et son dessus
    A.pan(0, L, V, H, 0.04, 'noir', 2.0); A.plat(0, L, -0.08, 0.06, V, 'noir', False, 2.0); A.plat(0, L, -0.02, 0.04, H, 'noir')
    with A.dedans(): A.part = 'retombee'; A.pan(0, L, M.HAUT - 0.04, H, -0.075, 'c-noir', 2.0)
    # les deux bouts entrent dans la pierre (B1108) ; derrière eux, le dos des murs de la salle
    A.part = 'menuiserie'
    for x, n in ((0, -1), (L, 1)): A.joue(x, -0.07, 0.04, SOL - 0.02, H, 'noir', n); A.joue(x, -PROF, -0.07, SOL, H, 'c-sombre', n)
    A.joue(0, 0.04, 0.06, SOL - 0.02, V, 'noir', -1); A.bloc(L - 0.05, L, 0.0, 0.066, SOL - 0.02, 0.53, 'noir', 'fgdh')      # un dé : le socle de la voisine avance de 6 cm jusqu'à 0,50 m
    # --- deux affiches contre la glace ; les deux grandes baies restent ouvertes sur le comptoir
    A.part = 'glaces'
    for n, s0, l, z0, h in (('pilons', G[0][1] + 0.06, 0.52, 0.8, 0.76), ('mais', G[1][1] + 0.045, 0.4, 0.84, 0.96)): A.pan(s0, s0 + l, z0, z0 + h, -0.022, 'c-sombre', dos=True); E.affiche(A, n, s0, z0, l, h, -0.012)
    entresol(A, L)
    # --- la banne rouge et les deux noms
    d0, z0, d1, z1 = BANNE; FM.store(A, 0.02, g, d0, z0, d1, z1, Z(0.38), 6, ('toile',), 'c-rouge-banne', 'c-joue', 'c-dessous', 'c-fer', (0.9, 3.1))
    A.bloc(0.02, g, 0.03, d0 + 0.03, z0 - 0.07, z0 + 0.03, 'c-fer', 'fgdhb')          # le coffre, contre le mur
    A.part = 'noms'; FM.mot(A, 'nom', 0.43 * L - 0.65, Z(2.4), 1.3, Z(0.38), d1 + 0.026); FM.mot(A, 'nom2', 0.85 * L - 0.6, Z(2.62), 1.2, Z(0.36), 0.066)
    A.part = 'papiers'; E.pied(A, 0, L)
    return pieces_de_dos(FM.a_lombre(A, [(*BANNE, 0.02, g)]))


RECETTES = {'kfd20': (kfd20, M.HAUT)}                                                # la recette et le plafond de sa pièce
