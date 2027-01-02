"""T1398, T1456 : les devantures en haute définition des boulevards des Capucines et des Italiens (docs/lieux/devantures-hd.md, « Une façade refaite par numéro »).
Mêmes cotes, teintes et dessins que `numeros/`, pour que l'échange à 12 m ne change ni contour ni couleur."""
import math

import numpy as np
from PIL import Image

import chaine_rapide as CR
import etalages_pres as E
import facade_main as FM
import metier_mcdonard as MD
import metier_quik as QK
from devanture_pres import Atelier, simplifier
from devantures_outils import Panneau
from enseignes_rue import glyphe
from etalages_pres import SOL, feuille, mot
from numeros import italiens_027 as N27, italiens_034 as N34

PROF = MD.PROF                                                                      # la pièce derrière la glace


# ---------------------------------------------------------------- 34, boulevard des Italiens : McDonard's
LARGE_34 = 6.6
POTEAUX_34 = [LARGE_34 * f for f in (0.2, 0.44, 0.63, 0.82, 0.985)]                  # l'axe des montants noirs de la simple, qui font 10 cm
PORTE_34 = (POTEAUX_34[1] + 0.05, POTEAUX_34[2] - 0.05)
STORES_34 = [(0.08, 3.5, 1.35, 2.92, 0.17 * LARGE_34, 0.585 * LARGE_34), (0.08, 3.2, 1.185, 2.6, 0.6 * LARGE_34, LARGE_34 - 0.03)]      # (d0, z0, d1, z1, s0, s1) : deux pentes, celle de gauche plus haute


def tete_34():
    """La tête de la borne, le dessin de la simple en plus fin : le nom entier entre deux filets."""
    p = Panneau(0.95, 0.85, 150, N34.VERT); p.baton(0.05, 0.9, 0.25, 0.15, N34.NOM, N34.CREME, e=0.19, esp=0.26)
    for z in (0.14, 0.49): p.rect(0.07, z, 0.88, z + 0.025, N34.CREME)
    return p.fini()[0]
def nom_34(): p = Panneau(1.6, 0.2, 200, N34.BLANC); p.baton(0.1, 1.5, 0.038, 0.128, N34.NOM, N34.ROUGE, e=0.22, esp=0.22); return p.fini()[0]
def carte_34(d, l, h):
    """La carte affichée : où la simple pose cinq taches orange sur le noir, cinq plats, et leur nom à la place des traits blancs."""
    PLATS = {**CR.PLATS, 'gobelet': CR.gobelet(N34.ROUGE), 'cornet': CR.cornet(N34.ROUGE)}; q = lambda nom, x, z, r: PLATS[nom](d, l * x / 0.95, h * (1 - z / 1.2), l * r / 0.95)
    for x, z, r in ((0.38, 0.95, 0.3), (0.27, 0.56, 0.2), (0.68, 0.56, 0.22), (0.5, 0.2, 0.28)): d.ellipse([l * (x - r) / 0.95, h * (1 - (z - 0.28 * r) / 1.2), l * (x + r) / 0.95, h * (1 - (z - 0.92 * r) / 1.2)], fill=(44, 42, 38))      # l'ombre du plat sur le noir
    q('double', 0.38, 0.96, 0.21); q('gobelet', 0.79, 0.97, 0.15); q('croustillants', 0.27, 0.57, 0.16); q('cornet', 0.68, 0.56, 0.17); q('burger', 0.5, 0.215, 0.19)
    for x, z, t in ((0.38, 0.755, 'DOUBLE'), (0.79, 0.775, 'SODA'), (0.27, 0.4, 'CROUSTILLANTS'), (0.68, 0.385, 'FRITES'), (0.5, 0.03, 'LE BURGER')): mot(d, l * x / 0.95, h * (1 - z / 1.2), h * (0.03 if len(t) < 10 else 0.025), t, N34.BLANC, 0.17, 0.24)


def chassis_34(A, L, z0, z1, l=0.1):
    """Les glaces entre des montants posés où la simple a les siens (`L` : leurs bords gauches)."""
    b = 0.014; P = [(-0.07, 0), (0.06 - b, 0), (0.06, b), (0.06, l - b), (0.06 - b, l), (-0.07, l)]
    for a in L: A.moulure(SOL, z1, [(a + y, d) for d, y in P], 'noir', 'z')
    for a, c in zip(L, L[1:]):
        for z, h in ((z0, 0.06), (z1 - 0.06, 0.06)): A.moulure(a + l, c, [(-0.07, z), (0.045 - b, z), (0.045, z + b), (0.045, z + h - b), (0.045 - b, z + h), (-0.07, z + h)], 'noir')
        E.glace(A, a + l, c, z0 + 0.06, z1 - 0.06, 0.0, a / 5.6)


def borne_34(A):
    """La borne noire dressée devant la façade : son socle, son capot, et ses deux plaques tenues dans un cadre."""
    A.part = 'borne'; a, b, d, h = 0.05, 1.1, 0.2, 2.9
    A.bloc(a, b, -0.02, d, SOL - 0.02, h, 'noir', 'gd', 1.2); A.bloc(a - 0.012, b + 0.012, -0.02, d + 0.02, SOL - 0.02, 0.24, 'use', 'fgdh'); A.bloc(a - 0.012, b + 0.012, -0.02, d + 0.02, h - 0.02, h + 0.012, 'noir', 'fgdhb')
    for z0, z1 in ((0.24, 0.5), (1.8, 1.93), (2.88, h)): A.pan(a, b, z0, z1, d, 'noir')
    for nom, z0, z1 in (('carte', 0.55, 1.75), ('tete', 1.98, 2.83)):
        A.pan(a, b, z0 - 0.05, z0, d, 'noir'); A.pan(a, b, z1, z1 + 0.05, d, 'noir'); [A.pan(x, x + 0.05, z0, z1, d, 'noir') for x in (a, b - 0.05)]
        j = 0.013; FM.mot(A, nom, a + 0.05 - j, z0 - j, b - a - 0.1 + 2 * j, z1 - z0 + 2 * j, d + 0.004)      # un centimètre de fond de plus : prise à ras, la photo de loin lisait le cadre et perdait le vert
        e = 0.014; x0, x1, z0, z1 = a + 0.05 - j, b - 0.05 + j, z0 - j, z1 + j
        for s0, s1, y0, y1 in ((x0 - e, x1 + e, z1, z1 + e), (x0 - e, x1 + e, z0 - e, z0), (x0 - e, x0, z0, z1), (x1, x1 + e, z0, z1)): A.bloc(s0, s1, d, d + 0.018, y0, y1, 'alu', 'fgdhb')


def table_34(A, s, d):
    """Une table de la terrasse, où la simple a la sienne : elle se range avec le décor du lieu et cède avec lui ; les chaises restent."""
    A.part = 'terrasse'; A.tour(s, d, SOL, [(0.19, 0.0), (0.18, 0.018), (0.035, 0.045), (0.026, 0.09), (0.026, 0.57), (0.05, 0.6)], 'use', 12)
    A.tour(s, d, SOL, [(0.05, 0.6), (0.3, 0.63), (0.33, 0.638), (0.335, 0.65), (0.325, 0.66)], 'alu', 14); A.tour(s, d, SOL, [(0.325, 0.66), (0.0, 0.6601)], 'plateau', 14)
    A.voile([(s - 0.3, d - 0.3, SOL + 0.014), (s + 0.3, d - 0.3, SOL + 0.014), (s + 0.3, d + 0.3, SOL + 0.014), (s - 0.3, d + 0.3, SOL + 0.014)], 'rond')


def mcdonard34(a, b):
    """Le dehors suit `numeros/italiens_034.py`, cote pour cote ; le dedans est celui de la chaîne (T1390), rangé pour sa porte. Le soleil la rase : tout lui tourne le dos (`dos_au_soleil`)."""
    L = math.dist(a, b); R = MD.disposer(L, PORTE_34); C = N34; V, Z, H = 2.5, 0.42, 3.02
    A = Atelier('mcdonard34', a, b, {'noir': (C.NOIR, 'peint', 0.16, 0.42, 0.0, 0), 'use': ((34, 34, 33), 'peint', 0.35, 0.7, 0.0, 1), 'alu': ((132, 124, 112), 'brosse', 0.12, 0.45, 0.4, 3), 'plateau': ((150, 148, 144), 'pierre', 0.16, 0.6, 0.0, 4), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-sombre': C.SOMBRE, 'c-vert': (115, 141, 116), 'c-dessous': (62, 76, 61), 'c-barre': (150, 166, 146), 'c-fer': (34, 35, 34)}, R['lampes'], MD.AMBIANCE, MD.CHAUD, metier=MD.palette(), taille=(704, 320), y0=0, libres=((0, 192, 704, 320), (512, 0, 704, 192)))
    image = lambda p: A.image(Image.fromarray(np.asarray(p)[..., :3]))
    A.tuile('tete', image(tete_34())); A.tuile('carte', feuille(142, 180, C.NOIR, carte_34)); A.tuile('nom', image(nom_34()))
    # 'c-vert' : le vert de la simple, relevé d'un septième : droite et sous la pente, la retombée sortait plus sombre que la sienne (mesuré à 12,5 m)
    t = np.linspace(0, 1, 96)[:, None, None]; y, x = np.mgrid[0:96, 0:64]
    for nom, c in (('toile', C.VERT), ('toilec', C.VERTC)):                         # la toile passe au soleil et à la pluie : plus claire vers la barre, une couture au bord du lé
        v = np.array(c) * (0.93 + 0.12 * t); A.tuile(nom, E.lin(np.clip(v * (1 + 0.04 * ((x + y) % 2) - 0.12 * (x < 1) + 0.04 * np.random.default_rng(7).standard_normal((96, 64)))[..., None], 0, 255)))
    E.horaires(A); E.voiles(A, fenetre=(176, 172, 164)); FM.salle(A, MD, R); p0, p1 = PORTE_34; m = [x - 0.05 for x in POTEAUX_34]
    # --- la menuiserie noire : un pan plein derrière la borne, une glace, la porte double en métal, deux glaces
    A.part = 'menuiserie'; A.pan(0, m[0] + 0.01, SOL - 0.02, V, 0.03, 'noir', 1.0); A.joue(0, -0.06, 0.03, SOL - 0.02, H, 'noir', -1); A.joue(m[0], -0.3, 0.0, SOL, V, 'noir', 1)
    chassis_34(A, m[:2], Z, V); chassis_34(A, m[2:], Z, V)
    for x0, x1, n in ((m[0], m[1] + 0.1, 2), (m[2], L, 3)): E.soubassement(A, x0, x1, Z, 'noir', 0.065, n, use='use')
    A.bloc(m[4] + 0.1, L, -0.08, 0.03, Z, V, 'noir', 'fd'); A.joue(L, -0.08, 0.065, SOL - 0.02, Z, 'noir', 1)
    E.porte(A, p0, p1, V, 'alu', 'alu', d=0.02, imposte=2.24, vantaux=2)
    A.pan(p0, p1, SOL, 0.44, 0.0, 'noir')                                            # derrière le bas des vantaux : le sol clair de la salle y traçait un filet blanc
    A.pan(0, L, V, H, 0.03, 'c-sombre', 2.0); A.plat(0, L, -0.08, 0.03, V, 'noir', False, 2.0); A.plat(0, L, -0.08, 0.03, H, 'noir'); A.joue(L, -0.08, 0.03, V, H, 'noir', 1)
    # les deux bouts entrent dans la pierre (B1108) : à côté, le socle avance de 6 cm jusqu'à 0,50 m ; au-dessus du bandeau noir, derrière la pierre claire de la simple, qui reste
    A.bloc(0, 0.05, -0.06, 0.066, SOL - 0.02, 0.53, 'noir', 'fgh'); A.joue(L, -0.08, 0.066, Z, 0.53, 'noir', 1); [A.joue(x, -0.08, 0.006, H, 3.3, 'seuil', g) for x, g in ((0, -1), (L, 1))]
    [A.joue(x, -PROF, -0.06, SOL, H, 'c-sombre', g) for x, g in ((0, -1), (L, 1))]      # le dos des murs de la salle : par un jour de la vitrine voisine, de bout, on voyait les menus allumés
    # --- les deux stores, le nom sur la retombée de droite
    for (d0, z0, d1, z1, s0, s1), toile, bras in zip(STORES_34, ('toile', 'toilec'), ((1.5, 3.5), (4.35, 6.15))):
        FM.store(A, s0, s1, d0, z0, d1, z1, 0.38, 6, (toile,), 'c-vert', 'c-vert', 'c-dessous', 'c-barre', bras); A.bloc(s0, s1, -0.06, d0 + 0.03, z0 - 0.09, z0 + 0.03, 'c-fer', 'fgdhb')      # le caisson, contre la pierre : sans lui la toile y laissait un jour
    FM.mot(A, 'nom', 0.645 * L, 2.29, 1.6, 0.2, 1.214); borne_34(A); [table_34(A, s, 0.925) for s in (4.8, 6.0)]
    A.part = 'papiers'; E.pied(A, 0, L)
    return FM.a_lombre(A, STORES_34)


# ---------------------------------------------------------------- 27, boulevard des Italiens : Quik
LARGE_27 = 12.6
AXES_27 = [min(max(LARGE_27 * f, 0.06), LARGE_27 - 0.06) for f in (0, 0.11, 0.22, 0.34, 0.46, 0.57, 0.68, 0.8, 0.91, 1)]      # l'axe des montants bronze de la simple, qui font 12 cm
PORTE_27 = (AXES_27[6] + 0.06, AXES_27[7] - 0.06)                                    # la porte double à droite, son bord sous le nom
Z_27, V_27, W_27, H_27, D_27 = 0.3, 2.43, 2.55, 3.12, 0.95                           # bas des glaces, traverse, tête de la marquise (bas, haut, saillie)
MUR_27 = 3.73                                                                        # où la verrière touche le mur


def dedans_27(L):
    """Le rangement de la chaîne, moins le plateau du comptoir (420 triangles) : 12,6 m de salle et la marquise passaient les 6 000. Celui de la table, contre la glace, reste."""
    R = QK.disposer(L, PORTE_27); i = next(i for i, p in enumerate(R['pieces']) if p[0] == 'plateau-burger' and p[3] > 1); return {**R, 'pieces': R['pieces'][:i] + R['pieces'][i + 1:]}


def traits_27(texte, x0, x1, h, e, esp):
    """Les traits de `Panneau.baton`, le pinceau de la simple : [[(x, z)]] depuis le pied de la ligne. Le point du i se détache de son fût, comme sur la simple."""
    g = [glyphe(c) for c in texte]; kx = (x1 - x0 - e * h) / (sum(w + esp for w, _ in g) - esp); x = x0 + e * h / 2; r = []
    for c, (w, T) in zip(texte, g):
        for Q in T:
            P = [(x + u * kx, e * h / 2 + v * h * (1 - e)) for u, v in Q]
            if c == 'i' and len(P) == 2 and abs(P[0][1] - P[1][1]) > 0.3 * h: z = sorted(q[1] for q in P); P = [(P[0][0], z[0]), (P[0][0], min(z[1], 0.5 * h))]
            r.append(P)
        x += (w + esp) * kx
    return r
def relief_27(A, traits, s, z, d, w, mat, tranche, ep, tol, k=None):
    """Ces traits en relief, sans les points dont l'écart ne se voit pas ; `k` : un tube qui éclaire."""
    face = A.face
    if k: A.face = lambda *a, **c: face(*a, **{**c, 'k': k})
    try:
        for P in traits: FM.trait(A, simplifier([np.array(p, float) for p in P], tol), s, z, d, w, mat, tranche, ep)
    finally:
        if k: del A.face


def affiche_27(d, l, h):
    """L'affiche jaune et rouge de la simple : le burger de la chaîne à la place de ses quatre bandes."""
    d.rectangle([0, 0, l, h * 0.255], fill=N27.ROUGE); mot(d, l / 2, h * 0.17, h * 0.07, 'LE BURGER', N27.BLANC, 0.2, 0.2)
    d.ellipse([l * 0.12, h * 0.68, l * 0.88, h * 0.78], fill=(206, 152, 28)); CR.PLATS['burger'](d, l / 2, h * 0.735, l * 0.36); mot(d, l / 2, h * 0.91, h * 0.05, 'MAISON', N27.ROUGE, 0.2, 0.26)


def marquise_27(A, L):
    """La marquise de verre : sa tête bronze moulurée où tiennent les lettres, la pente de verre fumé entre ses chevrons, dessus et dessous, et ses deux bouts."""
    A.part = 'marquise'; a, b = W_27, H_27; D = D_27; n = 14; d0 = 0.03; pente = lambda d: H_27 + (MUR_27 - H_27) * (D - d) / (D - 0.06)
    A.pan(0, L, a + 0.05, b - 0.05, D, 'bandeau', 2.0)
    A.moulure(0, L, [(D - 0.07, a), (D + 0.012, a), (D + 0.022, a + 0.01), (D + 0.022, a + 0.035), (D, a + 0.05)], 'bronze'); A.moulure(0, L, [(D, b - 0.05), (D + 0.018, b - 0.035), (D + 0.018, b), (D - 0.07, b)], 'bronze')
    A.pan(0, L, a, b - 0.02, D - 0.07, 'bandeau', 2.0, dos=True); [A.joue(s, D - 0.07, D, a, b, 'bandeau', g) for s, g in ((0, -1), (L, 1))]
    for haut, n_, e in ((True, 1, 0.0), (False, -1, 0.03)): A.face([(0, D, H_27 - e), (L, D, H_27 - e), (L, d0, pente(d0) - e), (0, d0, pente(d0) - e)], 'fume', (0, 0.55 * n_, n_), 2.0)
    for i in range(n + 1):                                                           # les chevrons, en saillie des deux côtés du verre
        s = min(max(L * i / n, 0.025), L - 0.025); x0, x1 = s - 0.025, s + 0.025
        A.face([(x0, D, H_27 + 0.025), (x1, D, H_27 + 0.025), (x1, d0, pente(d0) + 0.025), (x0, d0, pente(d0) + 0.025)], 'bronze', (0, 0.55, 1)); A.face([(x0, D - 0.07, H_27 - 0.03), (x1, D - 0.07, H_27 - 0.03), (x1, d0, pente(d0) - 0.09), (x0, d0, pente(d0) - 0.09)], 'bronze', (0, -0.55, -1))
        for x, g in ((x0, -1), (x1, 1)):
            A.face([(x, D - 0.07, H_27 - 0.03), (x, D - 0.07, pente(D - 0.07) - 0.03), (x, d0, pente(d0) - 0.03), (x, d0, pente(d0) - 0.09)], 'bronze', (g, 0, 0))
            if 0 < i < n: A.face([(x, D, H_27), (x, D, H_27 + 0.025), (x, d0, pente(d0) + 0.025), (x, d0, pente(d0))], 'bronze', (g, 0, 0))
    [A.face([(s, 0.0, H_27), (s, D, H_27), (s, D, H_27 + 0.025), (s, 0.0, pente(0.0) + 0.025)], 'bronze', (g, 0, 0)) for s, g in ((0, -1), (0, 1), (L, 1), (L, -1))]      # les bouts sont fermés (B1108)
    A.bloc(0, L, -0.03, 0.07, MUR_27 - 0.09, MUR_27 + 0.03, 'bronze', 'fghd')         # le solin, contre la pierre


def drapeau_27(A):
    """L'enseigne rouge en potence, son nom sur ses deux faces."""
    A.part = 'drapeau'; s, z, d0, l, h, e = 0.555 * LARGE_27, MUR_27 + 0.25, 0.25, 0.7, 0.8, 0.05
    for g in (1, -1): x, y = (d0 + l, d0) if g > 0 else (d0, d0 + l); A.face([(s + g * e, x, z), (s + g * e, y, z), (s + g * e, y, z + h), (s + g * e, x, z + h)], ('drapeau', (0.02, 0.02, 0.98, 0.98)), (g, 0, 0))
    A.bloc(s - e, s + e, d0, d0 + l, z, z + h, 'c-chant', 'fahb')
    for y in (z + 0.14, z + h - 0.14): A.bloc(s - 0.02, s + 0.02, 0.0, d0, y - 0.02, y + 0.02, 'c-fer', 'gdhb')
    A.bloc(s - 0.06, s + 0.06, -0.01, 0.02, z + 0.06, z + h - 0.06, 'c-fer', 'fgdhb')


def dos_au_soleil(A):
    """B1087 : le soleil rase cette façade. Tout ce qui regarde la rue lui tourne le dos, la salle, ses pièces et la menuiserie, comme dans la simple : tourné vers lui, le bronze sortait brun et sautait au violet froid de la simple à l'échange."""
    mailler = A.mailles; nf = np.array((A.n[0], 0.0, -A.n[1])); Q = A.palettes[-1]
    def mailles():
        X = mailler()
        for m in X:
            if 'normal' not in m: continue
            n = np.asarray(m['normal'], float); d = (np.asarray(m['position']) - (A.a[0], 0, -A.a[1])) @ nf
            # pas tout le fond de la salle : sa photo de loin passerait dans la maille à l'ombre, deux fois trop sombre ; son sol et ses marbres seulement, qui, face à la rue, renvoyaient le ciel au bout gauche, vus en biais (t743)
            x, y = (np.asarray(m['uv'], float) * Q.taille).T; u0, _, v0 = Q.mat['c-marbre'][:3]; verni = (x < 512) & (y > Q.mat['tuile'][2]) & (y < Q.mat['carreau'][2] + 32) | (x > u0) & (x < u0 + 24) & (y > v0) & (y < v0 + 32)
            m['normal'] = np.where(((n @ nf > 0.97) & ((d > -0.5) | verni))[:, None], -n, n)
        A.poses = [(*q[:5], -1) for q in A.poses]; return X
    A.mailles = mailles; return A


BRONZE_27 = (118, 103, 93)                                                           # le bronze brun de la façade, refroidi : sous le gain chaud des vitrines, il rend le ton de la devanture simple


def quik27(a, b):
    """T1456. Le dehors suit `numeros/italiens_027.py`, cote pour cote ; le dedans est celui de la chaîne (T1391), rangé pour sa porte. Le soleil la rase : tout lui tourne le dos (`dos_au_soleil`)."""
    L = math.dist(a, b); R = dedans_27(L); C = N27; m = [x - 0.06 for x in AXES_27]; p0, p1 = PORTE_27
    A = Atelier('quik27', a, b, {'bandeau': (BRONZE_27, 'peint', 0.1, 0.95, 0.0, 0), 'bronze': (BRONZE_27, 'peint', 0.12, 0.55, 0.0, 1), 'laiton': ((154, 118, 66), 'brosse', 0.12, 0.45, 0.5, 3), 'fume': ((76, 73, 62), 'peint', 0.06, 0.5, 0.0, 4), 'seuil': ((118, 113, 107), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-lettre': C.BLANC_PUR, 'c-tranche': (176, 170, 164), 'c-sombre': C.SOMBRE, 'c-chant': (196, 22, 16), 'c-fer': (30, 31, 31), 'c-neon': C.BLANC}, R['lampes'], QK.AMBIANCE, QK.CHAUD, metier=QK.palette(), taille=(704, 320), y0=0, libres=((0, 192, 704, 320), (512, 0, 704, 192)))
    image = lambda p: A.image(Image.fromarray(np.asarray(p)[..., :3]))
    A.tuile('ligne', image(C.mot(3.2, 0.44, BRONZE_27, C.LIGNE, 3.05, 0.3, 0.19, pied=0.112, esp=0.34, px=110)[0])); A.tuile('affiche', feuille(104, 152, (238, 186, 40), affiche_27))
    A.tuile('carre', feuille(116, 116, C.ROUGE, lambda d, l, h: C.burger(d, l, l / 2, h / 2, 0.82, C.BLANC, 0.09))); A.tuile('drapeau', image(C.mot(0.7, 0.8, C.ROUGE, C.NOM, 0.62, 0.3, 0.22, esp=0.3, px=130)[0]))
    E.horaires(A, (246, 243, 234), (38, 36, 38)); E.voiles(A, ciel=(100, 92, 88), fenetre=(168, 160, 148)); FM.salle(A, QK, R)
    Q = A.palettes[-1]; Q.mat['carreau'] = (*Q.mat['carreau'][:4], False)            # T1454 : le sol suit la règle des matières mates ; sous 0,42 de rugosité il passait pour une laque et prenait le soleil sous son plafond (`t743`)
    # --- la menuiserie bronze : dix montants, une plinthe, une traverse, deux rangs de glaces, la porte double
    A.part = 'menuiserie'; f = 0.014
    for i, x in enumerate(m): A.moulure(SOL - 0.02, H_27, [(x, -0.07), (x, 0.06 - f), (x + f, 0.06), (x + 0.12 - f, 0.06), (x + 0.12, 0.06 - f), (x + 0.12, -0.07)], 'bronze', 'z')
    for i, (x, y) in enumerate(zip([v + 0.12 for v in m], m[1:])):
        if i != 6:
            E.glace(A, x, y, Z_27, V_27, 0.0, i * 0.17); E.glace(A, x, y, W_27, H_27, 0.0, i * 0.17)
            A.moulure(x, y, [(-0.07, V_27), (0.055 - f, V_27), (0.055, V_27 + f), (0.055, W_27 - f), (0.055 - f, W_27), (-0.07, W_27)], 'bronze')
    for x, y in ((0, p0), (p1, L)): E.soubassement(A, x, y, Z_27, 'bronze', 0.05, 0, use='bandeau')      # d'un seul tenant : arrêtée à chaque montant, la plinthe laissait un jour à son pied
    E.porte(A, p0, p1, H_27, 'bronze', 'laiton', d=0.02, imposte=V_27, vantaux=2); A.pan(p0, p1, SOL, 0.4, -0.01, 'c-sombre')      # derrière le bas des vantaux : le sol clair de la salle y traçait un filet blanc
    with A.dedans(): A.part = 'retombee'; A.pan(0, L, QK.HAUT - 0.04, H_27 + 0.03, -0.075, 'c-noir', 2.0); A.plat(0, L, -0.1, -0.075, QK.HAUT - 0.04, 'c-noir', False)
    A.plat(0, L, -0.08, 0.06, H_27, 'bronze', False, 2.0); A.pan(0, L, H_27, MUR_27, 0.005, 'c-sombre', 2.0)      # au-dessus des glaces, sous la verrière
    # les deux bouts entrent dans la pierre (B1108) ; derrière eux, le dos des murs de la salle
    for x, g in ((0, -1), (L, 1)): A.joue(x, -0.06, 0.055, SOL - 0.02, H_27, 'bronze', g); A.joue(x, -PROF, -0.06, SOL, H_27, 'c-sombre', g)
    for x0, x1 in ((0, 0.12), (L - 0.12, L)): A.bloc(x0, x1, 0.0, 0.066, SOL - 0.02, 0.54, 'bronze', 'fgdh')      # un dé au pied des deux montants : le socle des voisines avance de 6 cm jusqu'à 0,50 m
    # --- côté salle : l'affiche et le carré rouge contre la glace, le burger et le cornet au néon pendus 10 cm derrière elle, où la photo de loin les prend
    A.part = 'glaces'; X = lambda u: u * L
    def carton(nom, s0, s1, z0, z1): A.pan(s0, s1, z0, z1, -0.022, 'c-sombre', dos=True); E.affiche(A, nom, s0, z0, s1 - s0, z1 - z0, -0.012)
    carton('affiche', X(0.125), X(0.19), 0.8, 2.0); carton('carre', X(0.355), X(0.43), 0.8, 1.75)
    l, h = X(0.08), 1.05; t = 0.82; o = lambda P: [((0.45 + u * t) * l / 0.9, (0.5 + v * t) * h) for u, v in P]
    relief_27(A, [o(P) for P in BURGER_27], X(0.015), 0.55, -0.11, 0.055, 'c-neon', 'c-neon', 0.02, 1e-3, 1.5)
    relief_27(A, [[(u * X(0.11) / 0.9, v * 1.8) for u, v in CORNET_27]], X(0.462), 0.4, -0.11, 0.07, 'c-neon', 'c-neon', 0.02, 1e-3, 1.5)
    # --- la marquise et les deux noms, la petite ligne à gauche, le nom au-dessus de la porte
    marquise_27(A, L); A.part = 'noms'; FM.mot(A, 'ligne', X(0.3) - 1.6, W_27 + 0.005, 3.2, 0.44, D_27 + 0.004)
    s = X(0.8) - 0.675; w = 0.24 * 0.5; q = 0.4 + 0.3 * w + 0.03
    relief_27(A, traits_27(C.NOM[0], 0, 0.4, 0.5, 0.24, 0.3) + traits_27(C.NOM[1:], q, 1.35, 0.5, 0.24, 0.3), s, H_27 - 0.52, D_27, w, 'c-lettre', 'c-tranche', 0.03, 0.009)
    drapeau_27(A); A.part = 'papiers'; E.pied(A, 0, L)
    return FM.a_lombre(dos_au_soleil(A))                                             # dans cet ordre : une normale couchée juste hors des rayons, retournée ensuite, y rentrerait (t743)


# les tracés de `N27.burger` et de l'image `cornet`, en parts de leur plaque : là-bas des traits peints, ici des tubes
BURGER_27 = [[(-0.46, 0.12), (-0.4, 0.34), (-0.18, 0.46), (0.18, 0.46), (0.4, 0.34), (0.46, 0.12), (-0.46, 0.12)], [(-0.46, -0.06), (-0.22, -0.14), (0.0, -0.05), (0.22, -0.14), (0.46, -0.06)], [(-0.44, -0.27), (0.44, -0.27), (0.36, -0.44), (-0.36, -0.44), (-0.44, -0.27)]]
CORNET_27 = [(0.2, 0.42), (0.45, 0.06), (0.7, 0.42), (0.16, 0.42), (0.14, 0.58), (0.28, 0.6), (0.28, 0.76), (0.44, 0.78), (0.5, 0.94), (0.62, 0.78), (0.72, 0.74), (0.7, 0.6), (0.78, 0.55), (0.74, 0.42)]


RECETTES = {'mcdonard34': (mcdonard34, MD.HAUT), 'quik27': (quik27, QK.HAUT)}      # la recette et le plafond de sa pièce
