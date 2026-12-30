"""T900, T901, T931 : les devantures en haute définition de la rue Tronchet (docs/lieux/devantures-hd.md). Trottoir ouest, à l'ombre : Café Madeleine (12 m), Michel Croizel (8,8 m), Saint Jamais (9 m), Centrale
d'Optique (4,3 m), Kuiten et Cosy (devantures de pierre) ; trottoir est, au soleil (`au_soleil`) : Pierre Cuvex (8,8 m), Caramel (6,8 m), Village Madeleine (store rayé, terrasse). Leur dehors est la façade simple refaite au propre, aux cotes et aux teintes de `boutiques.py` (docs/details-tronchet.md) ; leur dedans vient de leur métier, tel quel.
Une adresse de plus : sa palette, son nom, sa salle garnie, puis `facade` et `store` à ses cotes. Repère : `s` vers la droite vu de la rue (vers le nord à l'ouest, vers le sud à l'est), `d` vers la rue, `z` vers le haut."""
import json, math, os, random

from PIL import Image, ImageDraw
import numpy as np

import enseignes_rue as ER
import etalages_pres as E
import metier_bijoux as BI
import metier_cafe as CA
import metier_chaussures as SO
import metier_chocolatier as CH
import metier_opticien as OP
import metier_vetements as VE
from devanture_pres import Atelier, GAIN, KM, bruit
from etalages_pres import SOL, feuille, mot

HAUTS = {p['cle']: p['haut'] for p in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fiche.json')))['paquet']['pres']}      # jusqu'où la coupe ôte la devanture simple : la HD la referme jusque-là
REFLET = (176, 172, 164)                                                            # les fenêtres d'en face dans la glace : à la teinte commune, des taches carrées sur les murs pâles (relecture de T900)
PROF, HAUT = 3.0, 2.95                                                              # la pièce derrière la glace, la même pour tous les métiers
LARGE = dict(taille=(768, 288), y0=0, libres=((0, 192, 768, 288), (512, 0, 768, 192)))      # six bandes de matière, puis le nom et les papiers


# ---------------------------------------------------------------- le dehors, aux cotes de l'adresse
def matieres(bois, toile, use, metal=(196, 150, 84), grain='peint'):
    return {'bois': (bois, grain, 0.2, 0.4, 0.0, 0), 'use': (use, 'peint', 0.4, 0.7, 0.0, 1), 'toile': (toile, 'toile', 0.16, 0.95, 0.0, 2), 'metal': (metal, 'brosse', 0.12, 0.36, 0.65, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)}
def nom(A, cle, toile, h=0.44, pas=146):
    """L'enseigne de la devanture simple (`enseignes_rue.RUE`), même tracé, même corps, même place, sur la toile de la banne. Rend sa largeur en mètres."""
    texte, _, c, genre, e, esp, pente, part, *_ = ER.RUE[cle]; l = ER.prop(cle) * h; w = round(l * pas); H = round(h * pas)
    def traits(d, l_, h_):
        k = h_ * part; x = (l_ - ER.large(texte, esp, e) * k) / 2; ER.ecrire(d, x, h_ / 2 + k * (0.8 if set(texte) & set('pqgyj') else 1.0) / 2, k, texte, c, e, esp, genre, pente)
    A.tuile('nom', feuille(w, H, toile, traits) * (1 + 0.08 * bruit(H, w, (3, 9), 5))[..., None]); return l
def facade(A, baies, porte, Z, V, corniche, caissons=3, meneaux=2, imposte=2.25, vantaux=1, poignee='barre', bout=0.2):
    """Soubassement à caissons, glaces dans leurs châssis, pilastres des deux bouts, porte, bandeau et corniche fermés aux bouts (B1108). `c-bandeau` : le bois, mat ; verni, il reflétait le ciel que le store lui cache. `corniche` : (dessous, dessus)."""
    L = A.L; A.part = 'menuiserie'; z0, z1 = corniche; haut = HAUTS[A.cle]; p0, p1 = porte
    for a, b in baies:
        E.soubassement(A, a, b, Z, 'bois', 0.08, caissons, use='use'); E.cadre(A, a, b, Z, V, 'bois', meneaux, filet='metal')
    for x0, x1 in ((0.0, bout), (L - bout, L)):
        g = x0 == 0; A.bloc(x0, x1, -0.03, 0.1, SOL, V, 'bois', 'gd', 0.9); m = V - 0.2
        for a, b in ((0.24, 0.78), (0.8, m)): E.panneau(A, x0, x1, a, b, 0.1, 'bois', 0.015, 0.045)
        A.pan(x0, x1, m, V, 0.1, 'bois'); A.pan(x0, x1, 0.78, 0.8, 0.1, 'bois'); A.bloc(x0 - 0.01 * (not g), x1 + 0.01 * g, 0.1, 0.125, SOL - 0.02, 0.24, 'use', 'fgdh'); A.bloc(x0 - 0.01 * (not g), x1 + 0.01 * g, 0.1, 0.13, m, m + 0.05, 'bois', 'fgdhb')
    for a, b in ((max(b for _, b in baies if b <= p0 + 1e-6), p0), (p1, min(a for a, _ in baies if a >= p1 - 1e-6))): A.bloc(a, b, -0.06, 0.1, SOL, V, 'bois', 'fgd', 0.9); A.bloc(a, b, 0.1, 0.12, SOL - 0.02, 0.24, 'use', 'fgdh')
    E.porte(A, p0, p1, V, 'bois', 'metal', imposte=imposte, vantaux=vantaux, poignee=poignee)
    if V > HAUT: [A.pan(a, b, HAUT - 0.04, V, d, 'bois') for a, b, d in (*((a, b, -0.075) for a, b in baies), (p0, p1, -0.145))]      # le jour au-dessus du plafond de la pièce : on y voyait le ciel
    A.pan(0, L, V, z0 + 0.02, 0.14, 'c-bandeau', 1.4); A.plat(0, L, -0.06, 0.14, V, 'c-bandeau', False, 1.4); [A.joue(x, -0.03, 0.14, V, z1, 'bois', g) for x, g in ((0, -1), (L, 1))]
    A.moulure(0, L, [(0.14, V + 0.03), (0.155, V + 0.035), (0.155, V + 0.055), (0.14, V + 0.06)], 'metal')
    P = [(0.14, z0), (0.19, z0 + 0.02), (0.24, z0 + 0.035), (0.24, z1 - 0.03), (0.05, z1), (0.02, haut)]; A.moulure(0, L, P, 'bois', fin=1.4); [A.face([(x, *P[i]) for i in (0, 2, 3)] + [(x, 0.14, z1 - 0.014)], 'bois', (g, 0, 0)) for x, g in ((0, -1), (L, 1))]
    [A.face([(x, -0.03, z1), (x, 0.05, z1), (x, 0.02, haut), (x, -0.03, haut)], 'bois', (g, 0, 0)) for x, g in ((0, -1), (L, 1))]      # la pierre ne commence qu'à 2 à 4 cm sous `haut` : la corniche s'arrêtait plus bas, on voyait le ciel par-dessus (T901)
def facade_pierre(A, baies, porte, Z, V, corniche, meneaux=1, imposte=2.12, bout=0.34, assise=0.325, pied=0.19):
    """T931 : pas de bois ; deux piles de pierre à bossages, dans le prolongement des assises du mur de la maison (la première finit à `pied`), un linteau de pierre plat et des châssis d'acier fins d'un bout à l'autre. Mêmes fermetures que `facade`. 'bois' est la pierre, 'use' celle du pied, 'metal' l'acier."""
    L = A.L; z0, z1 = corniche; haut = HAUTS[A.cle]; p0, p1 = porte; A.part = 'pierre'; j = 0.028
    for x0, x1 in ((0.0, bout), (L - bout, L)):
        A.pan(x0, x1, SOL, V, 0.035, 'c-joint', 1.0); [A.joue(x, -0.09, 0.035, SOL, V, 'bois', q, 1.0) for x, q in ((x0, -1), (x1, 1))]; k = 0; z = pied - assise
        while z < V - 0.02:
            a, b = max(SOL - 0.02, z + j / 2), min(V, z + assise - j / 2); mat = 'use' if k == 0 else 'bois'; z += assise
            if b - a > 0.03: e = 0.012; Q = [(x0, a), (x1, a), (x1, b), (x0, b)]; R_ = [(x0 + e, a + e), (x1 - e, a + e), (x1 - e, b - e), (x0 + e, b - e)]; A.pan(x0 + e, x1 - e, a + e, b - e, 0.07, mat); [A.face([(*Q[i][:1], 0.035, Q[i][1]), (Q[n][0], 0.035, Q[n][1]), (R_[n][0], 0.07, R_[n][1]), (R_[i][0], 0.07, R_[i][1])], mat, o) for i, n, o in ((0, 1, (0, 0.5, -1)), (1, 2, (1, 0.5, 0)), (2, 3, (0, 0.5, 1)), (3, 0, (-1, 0.5, 0)))]
            if z < V - 0.02: g = x0 == 0; A.joue(x0 if g else x1, 0.035, 0.07, b - 0.012, z + j / 2 + 0.012, 'c-joint', 1 if g else -1, 1.0)      # le bout du joint, contre le mur de la maison : ouvert de 2 cm (B1108)
            k += 1
    A.part = 'menuiserie'
    for a, b in baies: A.bloc(a - 0.01, b + 0.01, -0.08, 0.055, SOL - 0.02, Z, 'use', 'fh', 0.9); E.cadre(A, a, b, Z, V, 'metal', meneaux, 0.055, d0=-0.06, d1=0.035)
    for a, b in ((max(b for _, b in baies if b <= p0 + 1e-6), p0), (p1, min(a for a, _ in baies if a >= p1 - 1e-6))): gauche = b == p0; A.bloc(a, b, -0.16, 0.06, SOL - 0.02, V, 'bois', 'fg' if gauche else 'fd', 0.7); A.joue(b if gauche else a, 0.05, 0.06, SOL - 0.02, V, 'bois', 1 if gauche else -1, 0.7)
    # Côté porte, `porte` pose sa joue d'acier dans le plan de la pile, et son plafond dans celui du linteau : la pierre s'arrête à leur bord, sinon les deux clignotent en triangles sombres (T931).
    E.porte(A, p0, p1, V, 'metal', 'c-laiton', imposte=imposte, soub=0.16)
    # le linteau en trois hauteurs : d'un seul pan, l'ombre de la corniche descendait jusqu'en bas et le noircissait (T934)
    A.part = 'linteau'; [A.pan(0, L, a, b, 0.14, 'c-pierre') for a, b in ((V, z0 - 0.2), (z0 - 0.2, z0 - 0.1), (z0 - 0.1, z0 + 0.02))]; [A.plat(a, b, c, 0.14, V, 'c-pierre', False, 1.2) for a, b, c in ((0, p0, -0.16), (p0, p1, 0.05), (p1, L, -0.16))]; [A.joue(x, -0.03, 0.14, V, z1, 'c-pierre', g) for x, g in ((0, -1), (L, 1))]
    P = [(0.14, z0), (0.2, z0 + 0.012), (0.24, z0 + 0.03), (0.24, z1 - 0.01), (0.05, z1), (0.02, haut)]; A.moulure(0, L, P, 'c-pierre', fin=1.2); [A.face([(x, *P[i]) for i in (0, 2, 3)] + [(x, 0.14, z1 - 0.004)], 'c-pierre', (g, 0, 0)) for x, g in ((0, -1), (L, 1))]
    [A.face([(x, -0.03, z1), (x, 0.05, z1), (x, 0.02, haut), (x, -0.03, haut)], 'c-pierre', (g, 0, 0)) for x, g in ((0, -1), (L, 1))]
def estrade(A, a, b, Z, mat, k=0.7):
    """Le plancher d'une vitrine basse, à la hauteur du seuil de la glace : l'estrade du métier est à 36 cm, trop haute ici."""
    with A.dedans(): A.part = 'estrade'; A.bloc(a, b, -0.98, -0.06, SOL, Z - 0.004, mat, 'h', 0.6); A.pan(a, b, SOL, Z - 0.004, -0.98, mat, dos=True)
def teintes(A, liste):
    """Des pièces du métier dans d'autres teintes : [(nom, s, d, z, angle, {matière: autre matière})]. Même forme ; elles sont cuites dans la salle de l'adresse, la pièce partagée ne change pas. Une matière en `+` est prise dans la palette de l'adresse."""
    for nom_, s, d, z, a, quoi in liste:
        i0 = len(A.F)
        with A.dedans(nom_, (s, d, z, a)): VE.PIECES[nom_](A)
        A.poses.pop()
        for i in range(i0, len(A.F)):
            P, N, mat, *r = A.F[i]; neuf = quoi.get(mat, mat) if isinstance(mat, str) else mat; ici = isinstance(neuf, str) and neuf[0] == '+'; A.F[i] = (P, N, neuf[1:] if ici else neuf, *r); A.de[i] = (0 if ici else A.de[i][0], None)
def debout(garni):
    """Les meubles posés au sol montent avec lui (`salle`), et ce qui est posé sur leurs tables aussi : sinon leurs pieds y entrent de 12 mm."""
    au_sol = lambda d, z: abs(z - SOL) < 1e-6 and d < 0; tables = [(s, d) for n, s, d, z, *_ in garni if au_sol(d, z) and n.startswith('table')]
    monte = lambda s, d, z: au_sol(d, z) or d < 0 and 0.6 < z - SOL < 0.85 and any(abs(s - a) < 0.75 and abs(d - b) < 0.45 for a, b in tables)
    return [(n, s, d, z + 0.012 if monte(s, d, z) else z, *r) for n, s, d, z, *r in garni]


def salle(A, f, *a, **o):
    """La pièce du métier, son sol 12 mm au-dessus du trottoir : celui de la rue passe sous les immeubles à la même hauteur, et ses dalles se mêlaient au parquet."""
    plat = A.plat; A.plat = lambda s0, s1, d0, d1, z, *b, **c: plat(s0, s1, d0, d1, z + (0.012 if SOL - 1e-6 < z < SOL + 0.02 else 0), *b, **c)
    face = A.face; A.face = lambda P, *b, **c: face([(s, d, z + 0.012) for s, d, z in P] if all(abs(q[2] - SOL) < 1e-6 for q in P) else P, *b, **c)     # le parquet du café est posé lame par lame, sans `plat`
    try: f(A, *a, **o)
    finally: del A.plat, A.face


def store(A, d1, z0, z1, h, bras, n, large, d0=0.15, bord=0.05, lampes=(), raye=None):
    """La toile tendue entre ses bras, son lambrequin droit ourlé au nom, son dessous qui suit la pente et son dos fermé (B1108). `large` : largeur du nom.
    `raye` (T931) : (matière des bandes noires, bandes de `boutiques.rayures`) ; les autres sont en 'toile', les deux bouts et ce qui est derrière le nom restent noirs."""
    A.part = 'store'; x0, x1 = bord, A.L - bord; w = (x1 - x0) / n; m = (d0 + d1) / 2, (z0 + z1) / 2
    onde = lambda i: 0.011 * math.sin(i * 2.4) + 0.007 * math.sin(i * 1.1); creux = lambda i: (0.016 + 0.01 * math.sin(i * 1.9)) * (0 < i < n); noir, N, i0, i1 = raye if raye else ('toile', 1, 0, 1)
    for i in range(n):
        q = i * N // n; bande = noir if q % 2 == 0 else 'toile'; chute = noir if i0 <= q < i1 else bande
        a, b = x0 + w * i, x0 + w * (i + 1); q, r = onde(i), onde(i + 1); u, v = creux(i), creux(i + 1); g = -(r - q) / w * 6
        A.face([(a, d0, z0), (b, d0, z0), (b, m[0], m[1] - v), (a, m[0], m[1] - u)], bande, (g, 1, 0.4)); A.face([(a, m[0], m[1] - u), (b, m[0], m[1] - v), (b, d1 + r, z1), (a, d1 + q, z1)], bande, (g, 1, 0.4))
        A.face([(a, d1 + q * 1.6, z1 - h), (b, d1 + r * 1.6, z1 - h), (b, d1 + r, z1), (a, d1 + q, z1)], chute, (g, 1, 0)); A.face([(a, d1 + q * 1.6 + 0.004, z1 - h), (b, d1 + r * 1.6 + 0.004, z1 - h), (b, d1 + r * 1.6 + 0.004, z1 - h + 0.022), (a, d1 + q * 1.6 + 0.004, z1 - h + 0.022)], 'c-ourlet', (0, 1, 0))
    A.face([(x0, d0, z0 - 0.03), (x1, d0, z0 - 0.03), (x1, d1 - 0.02, z1 - 0.03), (x0, d1 - 0.02, z1 - 0.03)], 'c-dessous', (0, -0.2, -1), 2.0); A.face([(x0, d1 - 0.02, z1 - h), (x1, d1 - 0.02, z1 - h), (x1, d1 - 0.02, z1 - 0.03), (x0, d1 - 0.02, z1 - 0.03)], noir, (0, -1, 0))
    [A.face([(s, d0, z0), (s, d1, z1), (s, d1, z1 - h)], noir, (g, 0, 0), u=[0, d1 - d0, d1 - d0]) for s, g in ((x0, -1), (x1, 1))]
    pente = (z1 - z0) / (d1 - d0); sous = lambda d: z0 + pente * (d - d0) - 0.04
    for s in bras: b_ = sous(0.12) - 0.55; A.face([(s - 0.015, 0.1, b_), (s + 0.015, 0.1, b_), (s + 0.015, d1 - 0.04, sous(d1 - 0.04)), (s - 0.015, d1 - 0.04, sous(d1 - 0.04))], 'use', (0, 0, -1)); [A.face([(s + g * 0.015, 0.1, b_), (s + g * 0.015, d1 - 0.04, sous(d1 - 0.04)), (s + g * 0.015, d1 - 0.04, sous(d1 - 0.04) + 0.03), (s + g * 0.015, 0.1, b_ + 0.03)], 'use', (g, 0, 0)) for g in (-1, 1)]
    for s in lampes: d = d1 - 0.3; A.tour(s, d, sous(d) - 0.05, [(0.045, 0), (0.05, 0.05)], 'metal', 6); A.plat(s - 0.035, s + 0.035, d - 0.035, d + 0.035, sous(d) - 0.049, 'c-lampe', False, k=2.6)
    A.part = 'nom'; x = (A.L - large) / 2; E.affiche(A, 'nom', x, z1 - h, large, h, d1 + 0.03); A.pan(x, x + large, z1 - h, z1 - h + 0.022, d1 + 0.034, 'c-ourlet')      # l'ourlet ne s'arrête pas au nom
def enseigne(A, cle, k, V, d=0.14, francs=''):
    """Le nom en relief sur un bandeau sans store, capitales de `k` au milieu de ses 68 cm, à la largeur qu'il a sur la devanture simple."""
    texte, _, _, genre, e, esp, *_ = ER.RUE[cle]; A.part = 'nom'; A.lettres(texte, A.L / 2, V + 0.34 - k / 2, d, k, 'c-lettre', 'c-tranche', e, esp, genre, 0.022, francs=francs)
def drapeau(A, cle, s, z=3.06, h=0.6):
    """L'enseigne en drapeau de la devanture simple, à lire du trottoir : panneau de tôle peint des deux côtés, sa potence de fer."""
    f, fond, c = ER.DRAPEAUX[cle]; A.part = 'drapeau'; d0, d1 = 0.24, 0.24 + h
    def traits(d, l, h_): d.rectangle([l * 0.05, h_ * 0.05, l * 0.95, h_ * 0.95], outline=c, width=round(l * 0.03)); f(d, l / 2, h_ / 2, l * 0.78, c, fond)
    A.tuile('drapeau', feuille(96, 96, fond, traits))
    for g in (-1, 1): A.face([(s + g * 0.03, d0, z), (s + g * 0.03, d1, z), (s + g * 0.03, d1, z + h), (s + g * 0.03, d0, z + h)], ('drapeau', (0, 0, 1, 1)), (g, 0, 0))
    A.pan(s - 0.03, s + 0.03, z, z + h, d1, 'c-fer'); A.pan(s - 0.03, s + 0.03, z, z + h, d0, 'c-fer', dos=True); A.plat(s - 0.03, s + 0.03, d0, d1, z, 'c-fer', False); A.bloc(s - 0.02, s + 0.02, 0.1, d1, z + h, z + h + 0.04, 'c-fer', 'fgdhb'); A.bloc(s - 0.045, s + 0.045, 0.1, 0.118, z + h - 0.05, z + h + 0.09, 'c-fer', 'fgdhb')


SOLEIL = (0.62, 0.61, 0.58)                                                         # `boutiques.SOLEIL` : la matière des vitrines du côté au soleil
def au_soleil(A):
    """B1087, pour tout métier : le dehors prend le gain de la boutique simple au soleil. Les pièces du dedans passent dans la maille de la salle, à la place et à la lumière exactes de l'adresse, et toute la salle
    tourne ses normales vers le fond : cuite comme à l'ombre, elle ne reçoit pas le soleil de la rue. La cuisson compte la lumière du ciel seul (0,68 sur un mur dégagé) : le soleil la complète, un mur dégagé
    vaut 1, un creux ou le dessous d'un store garde son ombre, adoucie. Rien n'est tourné ni ôté ; le métier donne toujours ses formes et ses images, seul le paquet grossit."""
    A.de = [(p, None) for p, _ in A.de]; A.poses = []; peindre, mailler = A.textures, A.mailles
    def textures(): T, M = peindre(); M[0]['coul'] = [round(c * GAIN * KM, 4) for c in SOLEIL]; return T, M
    def mailles():
        k = A.k; A.k = {i: np.asarray(v) if A.de[i][0] else (np.asarray(v) / 0.68) ** 0.6 for i, v in k.items()}; L = mailler(); A.k = k; n = L[1]['normal']; murs = abs(n - (A.n[0], 0.0, -A.n[1])).max(1) < 1e-6; n[murs] *= -1; return L
    A.textures, A.mailles = textures, mailles; return A


# ---------------------------------------------------------------- Café Madeleine
ROUGE, OR = (186, 46, 40), (250, 214, 120)
LAMPES_CAFE = [(s, d, 1.88, 0.85) for s, d in ((1.4, -0.95), (3.6, -0.95), (8.2, -1.0), (10.4, -1.0))] + [(s, -1.35, 2.35, 0.85) for s in (0.9, 2.6, 4.4, 6.0, 7.6, 9.3, 11.0)] + [(s, -2.45, 2.6, 0.8) for s in (1.4, 3.6, 6.0, 8.2, 10.4)] + [(s, 1.1, 2.95, 0.4) for s in (1.5, 4.5, 7.5, 10.5)]
T, C = CA.T, CA.C
GARNI_CAFE = [
    ('globe', 1.4, -0.95, 1.95), ('globe', 3.6, -0.95, 1.95), ('globe', 8.2, -1.0, 1.95), ('globe', 10.4, -1.0, 1.95),
    ('table-chene', 1.4, -1.95, SOL), ('journal', 1.45, -1.95, T, 15), ('table-chene', 3.3, -1.95, SOL), ('journal', 3.2, -1.9, T, -20),
    ('percolateur', 8.3, -1.93, C), ('vitrine-viennoiseries', 10.4, -1.85, C), ('carte', 6.0, CA.PLAT, 2.0)]
RANGS = [0.7 + 10.6 * (i + 0.5) / 5 for i in range(5)]                              # les tables de la terrasse simple (`Commerces.terrasse`) : son solide ne bouge pas


def cannage(rgb, creme=(232, 220, 190)):
    """Le rotin tressé : chevrons de deux tons, l'ombre entre les brins."""
    y, x = np.mgrid[0:64, 0:64]; u, v = x // 4, y // 4; d = ((u + v * (1 - 2 * ((u // 4) % 2))) % 4) < 2; o = 0.72 + 0.28 * np.minimum(1, np.minimum(x % 4, y % 4) / 1.2 + 0.25); im = np.where(d[..., None], rgb, creme) * o[..., None]
    im[:4] = im[-4:] = im[:, :4] = im[:, -4:] = np.array((150, 104, 60)); return Atelier.image(Image.fromarray(np.uint8(np.clip(im, 0, 255))))
def feuillage(l=160, h=96):
    """Une haie taillée vue de près : des feuilles de trois verts, le noir du dedans entre elles."""
    R = random.Random(9); im = Image.new('RGB', (l * 3, h * 3), (18, 30, 16)); d = ImageDraw.Draw(im)
    for k in range(2300):
        x, y, r, a = R.uniform(0, l * 3), R.uniform(0, h * 3), R.uniform(6, 12), R.uniform(0, 6.28); f = 0.45 + 0.75 * k / 2300 + R.uniform(-0.1, 0.1); c = tuple(int(v * f) for v in R.choice(((74, 112, 54), (58, 96, 46), (92, 124, 60)))); u, v = math.cos(a) * r, math.sin(a) * r
        d.polygon([(x - u, y - v), (x - v * 0.45, y + u * 0.45), (x + u, y + v), (x + v * 0.45, y - u * 0.45)], fill=c); d.line([(x - u, y - v), (x + u, y + v)], fill=tuple(int(q * 0.8) for q in c), width=1)
    return Atelier.image(im.resize((l, h), Image.LANCZOS))
def chaise(A, s, d, g, toile, biais=0.0):
    """Une chaise de terrasse en rotin, dossier du côté `g`, assise vers la table : siège à coins ronds, dossier cintré et penché, pieds évasés."""
    c, q = math.cos(biais), math.sin(biais); pt = lambda u, v, z: (s + g * (u * c - v * q), d + u * q + v * c, SOL + z)
    vers = lambda u, v, z: (g * (u * c - v * q), u * q + v * c, z)
    O = [(-0.2, -0.13), (-0.13, -0.2), (0.13, -0.2), (0.2, -0.13), (0.2, 0.13), (0.13, 0.2), (-0.13, 0.2), (-0.2, 0.13)]; uv = lambda i: (0.5 + O[i][0] * 2.4, 0.5 + O[i][1] * 2.4)
    for i, j, k, l in ((0, 1, 6, 7), (1, 2, 5, 6), (2, 3, 4, 5)): a, b = uv(i)[0], uv(j)[0]; A.face([pt(*O[m], 0.47) for m in (i, j, k, l)], (toile, (a, 0.02, max(b, a + 0.01), 0.98)), (0, 0, 1))
    for i in range(8): (a, b), (e, f) = O[i], O[(i + 1) % 8]; A.face([pt(a, b, 0.43), pt(e, f, 0.43), pt(e, f, 0.47), pt(a, b, 0.47)], 'c-rotin', vers(a + e, b + f, 0))
    B = [(0.15, -0.2, 0.80), (0.2, -0.11, 0.87), (0.215, 0.0, 0.89), (0.2, 0.11, 0.87), (0.15, 0.2, 0.80)]
    for i in range(4):
        (u0, v0, h0), (u1, v1, h1) = B[i], B[i + 1]; r = 0.07; P = [pt(u0, v0, 0.5), pt(u1, v1, 0.5), pt(u1 + r, v1, h1), pt(u0 + r, v0, h0)]; x = (u0 - u1) / 0.11
        A.face(P, (toile, (i / 4, 0, (i + 1) / 4, 1)), vers(-1, x * 0.5, 0.15)); A.face([p for p in P], (toile, (i / 4, 0, (i + 1) / 4, 1)), vers(1, -x * 0.5, -0.15))
        A.face([pt(u0 + r - 0.012, v0, h0), pt(u1 + r - 0.012, v1, h1), pt(u1 + r + 0.012, v1, h1 + 0.006), pt(u0 + r + 0.012, v0, h0 + 0.006)], 'c-rotin', (0, 0, 1))
    for u, v in ((-0.15, -0.15), (-0.15, 0.15), (0.16, -0.16), (0.16, 0.16)):
        x, y = u * 1.25, v * 1.2; e = 0.013
        for i in range(3): t0, t1 = 2.094 * i, 2.094 * (i + 1); a, b, a1, b1 = math.cos(t0) * e, math.sin(t0) * e, math.cos(t1) * e, math.sin(t1) * e; A.face([pt(x + a, y + b, 0), pt(x + a1, y + b1, 0), pt(u + a1, v + b1, 0.44), pt(u + a, v + b, 0.44)], 'c-rotin', vers(a + a1, b + b1, 0))
def gueridon(A, s, d, n=9):
    """Une table ronde de terrasse : marbre cerclé de laiton, fût et pied de fonte."""
    A.tour(s, d, SOL + 0.72, [(0.33, 0), (0.335, 0.03)], 'metal', 14); A.tour(s, d, SOL + 0.75, [(0.335, 0), (0, 0.002)], 'c-marbre', 14); A.tour(s, d, SOL + 0.08, [(0.03, 0), (0.022, 0.64)], 'c-fonte', 6); A.tour(s, d, SOL, [(0.21, 0), (0.19, 0.025), (0.035, 0.09)], 'c-fonte', n)
def haie(A, s, d0, d1, sel):
    """Un bac de bois peint et sa haie taillée, irrégulière, des rameaux qui dépassent."""
    R = random.Random(sel); w = 0.22; z0, z1 = SOL + 0.04, 0.54; A.bloc(s - w, s + w, d0, d1, z0, z1, 'c-bac', 'fagd', 0.7); [A.bloc(s - w - 0.015, s + w + 0.015, d0 - 0.015, d1 + 0.015, a, b, 'c-bac', 'fagdh') for a, b in ((z1 - 0.05, z1), (z0, z0 + 0.05))]
    n, m = 6 * max(1, round((d1 - d0) / 1.2)), 3; S = [-1, -0.35, 0.35, 1]; G = lambda: R.uniform(-0.022, 0.022); zt = 1.13
    top = [[(s + (w - 0.03) * S[j] + G(), d0 + 0.04 + (d1 - d0 - 0.08) * i / n + G(), zt + (0.045 if j in (1, 2) else -0.02) + 1.4 * G()) for j in range(4)] for i in range(n + 1)]
    mi = [[(s + (w + 0.0) * g + G(), d0 + 0.03 + (d1 - d0 - 0.06) * i / n + G(), 0.85 + G()) for g in (-1, 1)] for i in range(n + 1)]; f = lambda i, v0, v1: ('haie', (i % 6 / 6, v0, (i % 6 + 1) / 6, v1))
    for i in range(n):
        for j in range(m): A.face([top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]], ('haie', (i % 6 / 6, j / 3, (i % 6 + 1) / 6, (j + 1) / 3)), (0, 0, 1))
        for k, g in ((0, -1), (1, 1)):
            t = 3 * k; bas = [(s + g * (w - 0.03), mi[q][k][1], 0.53) for q in (i, i + 1)]; A.face([bas[0], bas[1], mi[i + 1][k], mi[i][k]], f(i, 0, 0.5), (g, 0, 0)); A.face([mi[i][k], mi[i + 1][k], top[i + 1][t], top[i][t]], f(i, 0.5, 1), (g, 0, 0.3))
    for i, g in ((0, -1), (n, 1)): b = [(s + x * (w - 0.03), mi[i][0][1], 0.53) for x in (-1, 1)]; A.face([b[0], b[1], mi[i][1], mi[i][0]], ('haie', (0.1, 0, 0.45, 0.5)), (0, g, 0)); A.face([mi[i][0], mi[i][1], top[i][3], top[i][0]], ('haie', (0.1, 0.5, 0.45, 1)), (0, g, 0.2)); A.face([top[i][0], top[i][1], top[i][2], top[i][3]], ('haie', (0.1, 0.8, 0.45, 1)), (0, g, 0.2))
    for _ in range(10 * n // 6):
        x, y = s + R.uniform(-w, w) * 0.85, R.uniform(d0 + 0.08, d1 - 0.08); a, l, h = R.uniform(0, 6.28), R.uniform(0.035, 0.055), R.uniform(0.05, 0.1); q = R.uniform(0, 0.8)
        for u, v in ((math.cos(a) * l, math.sin(a) * l), (-math.sin(a) * l, math.cos(a) * l)): e, k = x + G(), y + G(); A.face([(x - u, y - v, zt - 0.02), (x + u, y + v, zt - 0.02), (e + u * 0.3, k + v * 0.3, zt + h), (e - u * 0.3, k - v * 0.3, zt + h * 0.9)], ('haie', (q, 0.3, q + 0.12, 0.6)), (-v, u, 0.3 * l))


def madeleine(a, b):
    """Bois brun-rouge, deux grandes glaces de part et d'autre de la porte, le grand store rouge au nom doré, et sa terrasse serrée entre deux haies."""
    A = Atelier('madeleine', a, b, matieres((96, 48, 36), ROUGE, (74, 44, 36)), {'c-bandeau': (96, 48, 36, 0.95), 'c-ourlet': (140, 32, 28), 'c-dessous': (166, 48, 16), 'c-lampe': (255, 236, 200), 'c-rotin': (156, 112, 66), 'c-marbre': (214, 208, 196, 0.35), 'c-fonte': (44, 46, 48, 0.55), 'c-bac': (40, 66, 48, 0.6)}, LAMPES_CAFE, CA.AMBIANCE, CA.CHAUD, metier=CA.palette(), **LARGE)
    l = nom(A, 'colonnade', ROUGE); A.tuile('haie', feuillage()); A.tuile('rouge', cannage((178, 48, 40))); A.tuile('paille', cannage((186, 146, 84))); E.horaires(A, encre=(120, 34, 30))
    def carte(d, l_, h):
        d.rectangle([l_ * 0.05, h * 0.035, l_ * 0.95, h * 0.965], outline=(150, 40, 36), width=4); mot(d, l_ / 2, h * 0.17, h * 0.085, 'PLATS', (130, 32, 30), 0.16)
        for i, t in enumerate(('SOUPE', 'CROQUE', 'OMELETTE', 'SALADE', 'QUICHE', 'TARTE')): mot(d, l_ / 2, h * (0.31 + 0.115 * i), h * 0.052, t, (60, 46, 40), 0.14)
    A.tuile('carte', feuille(80, 88, (242, 234, 214), carte)); E.voiles(A, fenetre=REFLET)
    salle(A, CA.salle, comptoir=(7.0, 11.7), murs=((0.06, 5.2, 'zinc'), (6.8, 11.94, 'zinc', 1.0)), ton='c-creme', lambris=('c-vin', 1.05), sol='chene', banquettes=((0.3, 5.0),), coussins=()); CA.poser(A, debout(GARNI_CAFE))
    facade(A, ((0.2, 5.25), (6.75, 11.8)), (5.35, 6.65), 0.42, 3.05, (3.73, 3.82))
    store(A, 1.5, 3.69, 3.19, 0.44, (0.1, 2.75, 5.3, 6.7, 9.25, 11.9), 22, l, lampes=(1.2, 3.1, 5.05, 6.95, 8.9, 10.8))
    A.part = 'terrasse'; J = random.Random(4)
    for i, s in enumerate(RANGS):
        gueridon(A, s, 0.75)
        for g in (-1, 1): chaise(A, s + g * (0.62 + J.uniform(-0.03, 0.04)), 0.75 + J.uniform(-0.04, 0.04), g, 'paille' if i % 2 else 'rouge', J.uniform(-0.16, 0.16))
    for s, k in ((0.35, 3), (11.65, 8)): haie(A, s, 0.12, 1.28, k)
    CA.poser(A, [('flat-white', RANGS[1] - 0.12, 0.8, SOL + 0.755, 20), ('journal', RANGS[1] + 0.12, 0.72, SOL + 0.755, 12), ('journal', RANGS[3] - 0.08, 0.78, SOL + 0.755, -20)])
    A.part = 'papiers'; E.affiche(A, 'carte', 4.78, 1.3, 0.36, 0.396); E.pied(A, 0, A.L)
    return A


# ---------------------------------------------------------------- Michel Croizel
SAPIN = (24, 38, 33)
V, M, TC, CC = CH.VITRINE, CH.MARCHE, CH.TABLE, CH.COMPTOIR
LAMPES_CROIZEL = [(s, -0.35, 2.5, 0.8) for s in (0.9, 2.7, 6.0, 7.8)] + [(s, -1.15, 2.6, 1.0) for s in (0.9, 2.6, 4.4, 6.2, 7.9)] + [(s, -2.0, 2.7, 0.85) for s in (1.6, 4.4, 7.2)]
GARNI_CROIZEL = [
    ('coffrets-2', 0.72, -0.5, V, 12), ('coffret-ouvert-brun', 1.2, -0.32, V, 6), ('socle-haut', 1.75, -0.55, V), ('ballotins-bruns', 1.75, -0.55, V + 0.3), ('macarons-roses', 2.4, -0.42, V), ('coffret-ouvert-rouge', 2.85, -0.3, V, -8), ('tablettes-1', 3.25, -0.62, V, -12),
    ('macarons-verts', 5.6, -0.42, V), ('plateau-ganaches', 6.1, -0.3, V, 5), ('socle-bas', 6.6, -0.58, V), ('coffrets-1', 6.6, -0.58, V + 0.12, -8), ('bonbons-noirs', 7.15, -0.32, V, -5), ('socle-haut', 7.65, -0.55, V), ('cabosse', 7.65, -0.55, V + 0.3), ('coffrets-3', 8.2, -0.45, V, -14),
    ('table-brune', 2.1, -1.6, SOL), ('ballotins-pastel', 1.9, -1.6, TC), ('sac-brun', 2.45, -1.6, TC), ('caisse', 5.95, -1.85, CC), ('suspension', 5.9, -1.35, 2.4), ('suspension', 7.4, -1.35, 2.4), ('image-cacao', 8.71, -0.62, 1.7, -90)]


def croizel(a, b):
    """Vert presque noir du sol à la corniche, filets de laiton, la porte au milieu, un store de la même teinte au nom d'or pâle."""
    A = Atelier('croizel', a, b, matieres((25, 39, 25), SAPIN, (44, 56, 44), (206, 168, 96)), {'c-bandeau': (25, 39, 25, 0.95), 'c-ourlet': (112, 104, 76), 'c-dessous': (24, 38, 20)}, LAMPES_CROIZEL, CH.AMBIANCE, CH.CHAUD, metier=CH.palette(), **LARGE)
    l = nom(A, 'cluzeraie', SAPIN)
    def maison(d, l_, h): d.rectangle([l_ * 0.05, h * 0.04, l_ * 0.95, h * 0.96], outline=(206, 168, 96), width=4); [mot(d, l_ / 2, h * y, h * q, t, (236, 214, 164), 0.15) for t, y, q in (('CHOCOLATS', 0.3, 0.095), ('PRALINÉS', 0.52, 0.075), ('GANACHES', 0.68, 0.075), ('MACARONS', 0.84, 0.075))]
    A.tuile('maison', feuille(96, 88, (28, 44, 38), maison)); E.horaires(A, (240, 236, 222), (30, 46, 40)); E.voiles(A, fenetre=REFLET)
    salle(A, CH.salle, style='maison', vitrines=((0.2, 3.65), (5.15, 8.6)), comptoir=(5.4, 8.3), depart=2.2); CH.poser(A, debout(GARNI_CROIZEL))
    facade(A, ((0.2, 3.65), (5.15, 8.6)), (3.75, 5.05), 0.42, 2.55, (3.21, 3.3), imposte=2.12)
    store(A, 1.2, 3.31, 3.19, 0.44, (0.1, 1.95, 3.7, 5.1, 6.9, 8.7), 18, l)
    A.part = 'papiers'; E.affiche(A, 'maison', 4.42, 1.22, 0.42, 0.385, -0.035); E.pied(A, 0, A.L)
    return A


# ---------------------------------------------------------------- Saint Jamais
NUIT = (38, 40, 72)
VV, TV, CV = VE.VITRINE, VE.TABLE, VE.COMPTOIR
LAMPES_JAMAIS = [(s, -0.3, 2.6, 0.9) for s in (0.9, 2.6, 6.2, 8.0)] + [(s, -1.5, 2.6, 1.15) for s in (1.2, 3.2, 5.2, 7.6)] + [(s, -2.35, 2.7, 0.9) for s in (0.9, 2.7, 4.5, 6.3, 8.1)]
GARNI_JAMAIS = [
    ('mannequin-jean', 0.85, -0.5, VV, 10), ('gradin-chene', 1.85, -0.42, VV), ('pile-mailles', 1.85, -0.42, VV + 0.42, 6), ('tennis', 1.38, -0.22, VV, 20), ('buste-maille', 3.05, -0.52, VV, -12),
    ('mannequin-maille', 5.85, -0.52, VV, 14), ('cube-blanc', 6.7, -0.42, VV), ('pile-sombre', 6.7, -0.42, VV + 0.2, -8), ('mannequin-manteau', 8.05, -0.5, VV, -12),
    ('portant-couleurs', 2.1, -1.7, SOL, 8), ('table-chene', 7.9, -1.75, SOL), ('pile-mailles', 7.6, -1.7, TV, -6), ('pile-vive', 8.15, -1.75, TV, 8), ('caisse', 5.9, -1.95, CV), ('miroir', 0.55, -2.55, SOL, 8), ('portant-vestes', 3.75, -2.3, SOL, -14), ('suspension-laiton', 5.5, -1.5, 2.15), ('suspension-laiton', 6.5, -1.5, 2.15),
    ('spots', 1.9, -0.95, HAUT - 0.01), ('spots', 6.9, -0.95, HAUT - 0.01)]


def voilier(A, s, d, z, l=0.62, g=1):
    """Le petit voilier de la vitrine : coque rouge et blanche creusée, mât, deux voiles gonflées, sur son ber."""
    N = 6; X = [l * (i / N - 0.5) for i in range(N + 1)]; W = [0.012 + 0.075 * math.sin(math.pi * min(1, 0.12 + 0.88 * (1 - i / N) ** 0.8)) for i in range(N + 1)]; H = [0.15 + 0.035 * (abs(i / N - 0.45) * 2) ** 2 for i in range(N + 1)]
    q = lambda i, k, h: (s + g * X[i], d + k * W[i] * (0.45 + 0.55 * h / 0.15), z + 0.05 + h * H[i] / 0.15); A.bloc(s - 0.1, s + 0.1, d - 0.05, d + 0.05, z, z + 0.06, 'bois', 'fgdh')
    for i in range(N):
        for k in (-1, 1): A.face([q(i, k, 0.0), q(i + 1, k, 0.0), q(i + 1, k, 0.1), q(i, k, 0.1)], 'c-coque', (0, k, -0.4)); A.face([q(i, k, 0.1), q(i + 1, k, 0.1), q(i + 1, k, 0.15), q(i, k, 0.15)], 'c-voile', (0, k, 0))
        A.face([q(i, -1, 0.143), q(i + 1, -1, 0.143), q(i + 1, 1, 0.143), q(i, 1, 0.143)], 'bois', (0, 0, 1))
    m = s + g * 0.06 * l; A.tour(m, d, z + 0.16, [(0.007, 0), (0.005, 0.86 * l / 0.62)], 'bois', 5); h = l / 0.62
    for x0, x1, zb, zt, c in ((-0.02, -0.3, 0.24, 0.98, 'c-voile'), (0.03, 0.27, 0.24, 0.84, 'c-ocre')):
        P = lambda a, b: (m + g * h * (x0 + (x1 - x0) * a * (1 - b)), d + 0.05 * math.sin(math.pi * a * 0.8) * (1 - b * 0.7), z + h * (zb + (zt - zb) * b))
        for b0, b1 in ((0, 0.5), (0.5, 0.97)):
            for a0, a1 in ((0, 0.5), (0.5, 1)): Q = [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)]; A.face(Q, c, (0, 1, 0.05)); A.face(Q, c, (0, -1, 0.05))
def jamais(a, b):
    """Bois brun ciré, store bleu nuit au nom blanc, la porte au milieu ; marinières, mailles et vareuses en vitrine."""
    A = Atelier('jamais', a, b, matieres((92, 62, 42), NUIT, (76, 58, 46), grain='bois'), {'c-bandeau': (92, 62, 42, 0.95), 'c-ourlet': (222, 220, 212), 'c-dessous': NUIT, 'c-coque': (176, 34, 34, 0.45), 'c-voile': (238, 234, 222), 'c-ocre': (222, 174, 92)}, LAMPES_JAMAIS, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    l = nom(A, 'saintcorentin', NUIT)
    def papier(d, l_, h):
        for i in range(5): d.rectangle([0, h * (0.06 + 0.075 * i), l_, h * (0.095 + 0.075 * i)], fill=(38, 44, 84))
        [mot(d, l_ / 2, h * y, h * q, t, (38, 44, 84), 0.16) for t, y, q in (('MARINE', 0.62, 0.11), ('ET', 0.74, 0.06), ('MAILLE', 0.91, 0.11))]
    A.tuile('papier', feuille(80, 88, (244, 240, 228), papier)); E.horaires(A, encre=(38, 44, 84)); E.voiles(A, fenetre=REFLET)
    salle(A, VE.salle, ('niches', 'couleurs', None, 'costumes', 'robes~'), estrades=((0.2, 3.75), (5.25, 8.8)), comptoir=(5.3, 6.7), mur='c-ivoire', tapis=(1.0, 3.6, -2.5, -1.1, 'c-marine')); VE.poser(A, debout(GARNI_JAMAIS))
    A.part = 'voiliers'; voilier(A, 2.42, -0.36, VV); voilier(A, 7.32, -0.4, VV, 0.7, -1)                                    # le bateau de la vitrine simple, qui dit la mer
    facade(A, ((0.2, 3.75), (5.25, 8.8)), (3.85, 5.15), 0.42, 3.04, (3.72, 3.81))
    store(A, 1.2, 3.68, 3.232, 0.442, (0.1, 2.0, 3.8, 5.2, 7.0, 8.9), 18, l)
    A.part = 'papiers'; E.affiche(A, 'papier', 4.6, 1.22, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return A



# ---------------------------------------------------------------- Centrale d'Optique
ACAJOU, OR_PALE = (86, 56, 38), (240, 200, 116)
EO = OP.ETAL
LAMPES_CENTRALE = [(s, -0.3, 2.55, 1.0) for s in (0.8, 3.5)] + [(s, -1.4, 2.5, 1.1) for s in (0.9, 2.15, 3.4)] + [(s, -2.35, 2.75, 0.9) for s in (0.8, 2.15, 3.5)]
GARNI_CENTRALE = [
    ('geante-ecaille', 0.8, -0.3, 2.05), ('gradin-velours', 0.62, -0.42, EO), *OP.rangee(('vue-ronde-or', 'sol-papillon-ecaille', 'vue-panto-miel'), 0.4, 0.22, -0.175, EO + 0.08), *OP.rangee(('vue-ronde-ecaille', 'vue-papillon-rouge'), 0.47, 0.28, -0.345, EO + 0.16), *OP.rangee(('sol-ronde-bleue', 'vue-panto-verte'), 0.5, 0.24, -0.515, EO + 0.24),
    *OP.totem_garni('bois', 1.21, -0.42, EO, ('vue-hexa-argent', 'sol-aviateur-feu', 'vue-carree-noire', 'vue-ronde-or'), -6),
    *OP.totem_garni('bois', 3.12, -0.45, EO, ('sol-large-rouge', 'vue-carree-noire', 'sol-aviateur-or', 'vue-fine-bleue'), 7), ('socle-bois-2', 3.58, -0.52, EO), ('tete-ivoire', 3.58, -0.52, EO + 0.24, -8), ('etui-ouvert-2', 3.5, -0.22, EO, -8), *OP.portee('vue-panto-miel', 'moyen', 3.9, -0.4, EO, -5), ('boite-essais', 3.86, -0.2, EO, 6),
    ('bureau', 3.0, -2.05, SOL), ('fauteuil', 2.8, -1.42, SOL, 14), ('miroir', 3.35, -2.1, SOL + 0.773, 8), ('suspension', 3.0, -2.0, 2.1), ('plante', 1.0, -2.74, OP.MEUBLE), ('tete-bleue', 2.02, -2.83, OP.MEUBLE, 10)]


def centrale(a, b):
    """Acajou du sol à la corniche, filets et lettres d'or, deux glaces étroites de part et d'autre de la porte, les besicles en drapeau."""
    A = Atelier('centrale', a, b, matieres((96, 64, 44), ACAJOU, (72, 50, 36), (196, 156, 88), 'bois'), {'c-bandeau': (*ACAJOU, 0.95), 'c-lettre': OR_PALE, 'c-tranche': (150, 112, 54), 'c-fer': (70, 58, 46)}, LAMPES_CENTRALE, OP.AMBIANCE, OP.CHAUD, metier=OP.palette(), **LARGE)
    def papier(d, l, h): d.rectangle([l * 0.05, h * 0.04, l * 0.95, h * 0.96], outline=OR_PALE, width=4); ER.besicles(d, l / 2, h * 0.27, h * 0.42, OR_PALE, ACAJOU); [mot(d, l / 2, h * y, h * 0.085, t, OR_PALE, 0.15) for t, y in (('EXAMEN', 0.58), ('DE VUE', 0.72), ('MONTURES', 0.86))]
    A.tuile('papier', feuille(88, 88, ACAJOU, papier)); E.horaires(A, (240, 232, 214), ACAJOU); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 1.4), (2.9, 4.1)), (1.5, 2.8)
    salle(A, OP.salle, etals=baies, style='lunetier', depart=0.6); OP.poser(A, debout(GARNI_CENTRALE))
    facade(A, baies, porte, 0.42, 3.04, (3.72, 3.81), caissons=1, meneaux=1); enseigne(A, 'belleroche', 0.19, 3.04); drapeau(A, 'dr-besicles', 0.32)
    A.part = 'papiers'; E.affiche(A, 'papier', 2.18, 1.22, 0.4, 0.4, -0.035); E.pied(A, 0, A.L)
    return A


# ---------------------------------------------------------------- Pierre Cuvex
CRAIE, ENCRE = (226, 218, 206), (58, 54, 54)
EB = BI.ETAL
LAMPES_CUVEX = [(s, -0.3, 2.55, 1.0) for s in (0.7, 1.9, 3.1, 5.7, 6.9, 8.1)] + [(s, -1.5, 2.5, 1.0) for s in (1.2, 3.2, 4.4, 5.6, 7.6)] + [(s, -2.4, 2.75, 0.8) for s in (0.9, 2.6, 4.4, 6.2, 7.9)]
def buste(nom, s, n, d=-0.48): return [('socle-clair-%d' % n, s, d, EB), (nom, s, d, EB + {1: 0.09, 2: 0.19, 3: 0.3}[n])]
GARNI_CUVEX = [
    *buste('buste-or', 0.62, 3), ('plateau-bagues', 1.05, -0.28, EB, 5), *buste('buste-emeraude', 1.48, 1), ('ecrin-bleu', 1.88, -0.24, EB, -10), *buste('buste-perles', 2.35, 3), ('plateau-joncs', 2.8, -0.28, EB, -4), *buste('buste-rubis', 3.25, 2),
    ('gradin-velours', 5.68, -0.42, EB), *BI.rangee(('montre-cuir', 'montre-doree', 'montre-sport'), 5.44, 0.24, -0.3, EB + 0.08), *BI.rangee(('montre-acier', 'montre-rose'), 5.56, 0.25, -0.55, EB + 0.24), *buste('buste-emeraude', 6.45, 2), ('plateau-pendentifs', 6.9, -0.28, EB, 4), *buste('buste-or', 7.35, 3), ('ecrin-rouge', 7.72, -0.22, EB, 8), *buste('buste-perles', 8.2, 1),
    ('suspension', 4.4, -1.75, 2.1)]


def cuvex(a, b):
    """Bois craie sur une allège haute, lettres d'encre au bandeau, fonds de velours nuit derrière les bustes, la bague en drapeau."""
    A = Atelier('cuvex', a, b, matieres((222, 214, 202), CRAIE, (186, 178, 166), (206, 204, 198)), {'c-bandeau': (*CRAIE, 0.95), 'c-lettre': ENCRE, 'c-tranche': (92, 86, 82), 'c-fer': (70, 58, 46)}, LAMPES_CUVEX, BI.AMBIANCE, BI.CHAUD, metier=BI.palette(), **LARGE)
    def papier(d, l, h): d.rectangle([l * 0.05, h * 0.04, l * 0.95, h * 0.96], outline=ENCRE, width=3); ER.bague(d, l / 2, h * 0.3, h * 0.36, ENCRE, (244, 240, 230)); [mot(d, l / 2, h * y, h * 0.075, t, ENCRE, 0.15) for t, y in (('JOAILLERIE', 0.62), ('ALLIANCES', 0.75), ('MONTRES', 0.88))]
    A.tuile('papier', feuille(88, 88, (244, 240, 230), papier)); E.horaires(A, encre=ENCRE); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 3.65), (5.15, 8.6)), (3.75, 5.05)
    salle(A, BI.salle, etals=baies, dossiers=[(x + 0.02, y - 0.02, 1.95) for x, y in baies], comptoirs=((3.5, 5.6),), style='clair', depart=0.6); BI.poser(A, debout(GARNI_CUVEX))
    for i, (P, N, mat, *reste) in enumerate(A.F):                                    # les bustes de la vitrine simple sont blancs : ceux de velours nuit se perdaient sur le fond nuit
        p = A.de[i][1]
        if p is not None and A.poses[p][0] in ('buste-or', 'buste-emeraude') and mat in ('c-marine', 'velours'): A.F[i] = (P, N, 'c-ivoire', *reste)
    facade(A, baies, porte, 0.75, 2.73, (3.41, 3.5), imposte=2.2); enseigne(A, 'vaudelin', 0.435, 2.73); drapeau(A, 'dr-bague', 8.48)
    A.part = 'papiers'; E.affiche(A, 'papier', 4.43, 1.22, 0.4, 0.4, -0.035); E.pied(A, 0, A.L)
    return au_soleil(A)


# ---------------------------------------------------------------- Caramel
SAUMON, BRUN = (222, 144, 118), (84, 46, 34)
VS, V1, V2, V3 = SO.VITRINE, SO.V1, SO.V2, SO.V3
LAMPES_CARAMEL = [(s, -0.3, 2.6, 0.95) for s in (0.8, 2.1, 4.7, 6.0)] + [(s, -1.5, 2.6, 1.15) for s in (0.9, 2.6, 4.2, 5.9)] + [(s, -2.35, 2.7, 0.9) for s in (0.8, 2.5, 4.3, 6.0)]
GARNI_CARAMEL = [
    ('gradins-blancs', 0.85, -0.55, VS), ('escarpin', 0.62, -0.35, V1, 14), ('babies', 1.08, -0.35, V1, -10), ('mocassin', 0.86, -0.55, V2, 6), ('bottine', 0.62, -0.75, V3, 12), ('chelsea', 1.06, -0.75, V3, -6), ('podium-blanc', 1.75, -0.5, VS), ('presentoir-escarpin', 1.75, -0.5, VS + 0.1, -10), ('babies', 1.5, -0.2, VS, 16), ('cube-corail', 2.32, -0.5, VS, 10), ('bottine', 2.32, -0.5, VS + 0.3, -14),
    ('cube-corail', 4.5, -0.45, VS, -8), ('chelsea', 4.5, -0.45, VS + 0.3, 12), ('podium-haut', 5.1, -0.55, VS), ('presentoir-escarpin', 5.1, -0.55, VS + 0.34, 12), ('mocassin', 4.98, -0.2, VS, -14), ('gradins-blancs', 5.95, -0.55, VS), ('babies', 5.72, -0.35, V1, 10), ('escarpin', 6.2, -0.35, V1, -12), ('escarpin', 5.95, -0.55, V2, 8), ('bottine', 6.18, -0.75, V3, -8), ('chelsea', 5.74, -0.75, V3, 12), ('boite-maison', 5.45, -0.2, VS, -12),
    ('cadre-patron', 0.06, -1.45, 1.45, 90), ('cadre-patron', 6.74, -1.45, 1.45, -90), ('boites-crues', 0.4, -1.75, SOL, 14), ('fauteuil-vert', 1.5, -1.85, SOL, 30), ('miroir-pied', 2.6, -2.3, SOL, -14), ('caisse', 5.3, -1.92, SO.COMPTOIR), ('sacs-papier', 4.9, -1.9, SO.COMPTOIR, 8), ('cadre-patron', 3.4, -PROF, 1.6), ('suspension-laiton', 3.4, -1.5, 2.15), ('spots', 1.4, -0.95, HAUT - 0.01), ('spots', 5.4, -0.95, HAUT - 0.01)]


def caramel(a, b):
    """Bois de sable, banne saumon au nom brun, la porte au milieu ; souliers et bottines sur des gradins blancs et des cubes de corail."""
    A = Atelier('caramel', a, b, matieres((214, 196, 168), SAUMON, (178, 160, 134), (206, 172, 112)), {'c-bandeau': (214, 196, 168, 0.95), 'c-ourlet': (188, 106, 84), 'c-dessous': (176, 112, 92)}, LAMPES_CARAMEL, SO.AMBIANCE, SO.CHAUD, metier=SO.palette(), taille=(704, 288), y0=0, libres=((0, 192, 704, 288), (512, 0, 704, 192)))      # l'atlas du métier est plus grand que les autres : rien que du vide en moins
    l = nom(A, 'carelise', SAUMON)
    def papier(d, l_, h): ER.soulier(d, l_ / 2, h * 0.3, h * 0.5, (252, 240, 226), SAUMON); [mot(d, l_ / 2, h * y, h * 0.085, t, (252, 240, 226), 0.16) for t, y in (('ESCARPINS', 0.66), ('BOTTINES', 0.8), ('BABIES', 0.94))]
    A.tuile('papier', feuille(80, 88, (150, 74, 56), papier)); E.horaires(A, encre=BRUN); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 2.65), (4.15, 6.6)), (2.75, 4.05)
    salle(A, SO.salle, ('cartons', 'souliers', None, 'bottes', 'souliers~', 'cartons~'), estrades=baies, comptoir=(4.6, 5.9), meuble='bouleau', estrade='c-laque', tapis=(0.7, 2.9, -2.45, -1.15, 'c-corail')); SO.poser(A, debout(GARNI_CARAMEL))
    facade(A, baies, porte, 0.42, 3.01, (3.69, 3.78)); store(A, 1.2, 3.65, 3.2, 0.44, (0.1, 1.42, 2.7, 4.1, 5.38, 6.7), 14, l)
    A.part = 'papiers'; E.affiche(A, 'papier', 3.45, 1.22, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return au_soleil(A)


# ---------------------------------------------------------------- Kuiten
PIERRE_K, NOIR = (188, 178, 158), (24, 22, 24)
ZK = 0.2
LAMPES_KUITEN = [(s, -0.3, 2.45, 0.95) for s in (1.05, 3.95)] + [(s, -1.4, 2.6, 1.15) for s in (0.9, 2.5, 4.1)] + [(s, -2.35, 2.7, 0.95) for s in (0.9, 2.5, 4.1)]
TEINTES_KUITEN = [
    ('mannequin-jupe', 0.78, -0.5, ZK, 10, {'coton': 'maille', 'c-vert': 'c-terre', 'c-cuir': 'c-camel'}), ('mannequin-jupe', 4.2, -0.5, ZK, -12, {'coton': '+toile', 'c-vert': 'c-marine', 'c-cuir': 'c-noir'}),
    ('mannequin-maille', 1.62, -1.55, SOL + 0.012, 14, {'c-canard': 'c-moutarde', 'c-camel': 'c-gris'})]
GARNI_KUITEN = [
    ('gradin-chene', 1.42, -0.42, ZK), ('pile-mailles', 1.42, -0.42, ZK + 0.42, 6), ('gradin-chene', 3.58, -0.42, ZK), ('pile-vive', 3.58, -0.42, ZK + 0.42, -6), ('chapeau-feutre', 2.95, -1.42, TV + 0.2, 20),
    ('etagere-claire', 0.07, -1.35, SOL, 90), ('etagere-claire', 0.07, -2.4, SOL, 90), ('etagere-noyer', 4.93, -1.35, SOL, -90), ('etagere-noyer', 4.93, -2.4, SOL, -90),
    ('table-chene', 2.5, -1.55, SOL), ('pile-mailles', 2.2, -1.5, TV, -6), ('pile-sombre', 2.55, -1.6, TV, 8), ('pile-vive', 2.88, -1.5, TV, -4),
    ('suspension-laiton', 2.5, -1.5, 2.15), ('suspension-laiton', 1.15, -0.72, 2.15, 15), ('suspension-laiton', 3.95, -0.62, 2.15)]      # la première à 10 cm du milieu de sa glace : au milieu, l'abat-jour renvoyait le soleil droit dans l'œil (17 ; t743 arrête à 12)


def taillee(c):
    """La teinte claire des piles : le linteau et la corniche sont de la même pierre (T934)."""
    r, g, b = c; return int(r * 1.13), int(g * 1.12), int(b * 1.11)


def pierre_acier(teinte_, acier=(72, 76, 80), autre=(150, 34, 36), tissu='tresse'):
    """La palette d'une façade de pierre à châssis d'acier : 'toile' y est libre (pas de store), prise par une étoffe que le métier n'a pas."""
    r, g, b = teinte_; return {**matieres(teinte_, autre, (int(r * 0.84), int(g * 0.84), int(b * 0.85))), 'bois': (taillee(teinte_), 'pierre', 0.16, 0.95, 0.0, 0), 'use': ((int(r * 0.84), int(g * 0.84), int(b * 0.85)), 'pierre', 0.3, 0.95, 0.0, 1), 'toile': (autre, tissu, 0.14, 0.95, 0.0, 2), 'metal': (acier, 'brosse', 0.1, 0.55, 0.3, 3)}


def kuiten(a, b):
    """Pierre à bossages, capitales noires sur le linteau, deux glaces étroites : une maille chacune, l'écrue sur jupe rouille, la rouge sur jupe marine, et des murs de lainages pliés."""
    A = Atelier('kuiten', a, b, pierre_acier(PIERRE_K), {'c-pierre': (*taillee(PIERRE_K), 0.95), 'c-joint': (128, 119, 104, 0.95), 'c-lettre': NOIR, 'c-tranche': (52, 48, 48), 'c-laiton': (196, 156, 88, 0.4)}, LAMPES_KUITEN, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    def papier(d, l, h):
        for i in range(9): x = l * (0.14 + 0.09 * i); [d.line([(x - l * 0.04, h * y), (x, h * (y + 0.04)), (x + l * 0.04, h * y)], fill=(150, 34, 36), width=3) for y in (0.1, 0.17, 0.24, 0.31)]
        [mot(d, l / 2, h * y, h * q, t, NOIR, 0.15) for t, y, q in (('LAINES', 0.55, 0.1), ('CACHEMIRES', 0.7, 0.07), ('MÉRINOS', 0.84, 0.07))]
    A.tuile('papier', feuille(80, 88, (244, 240, 230), papier)); E.horaires(A, encre=NOIR); E.voiles(A, fenetre=REFLET); baies, porte = ((0.34, 1.75), (3.25, 4.66)), (1.85, 3.15)
    salle(A, VE.salle, ('chemises', 'niches'), sol='chene', mur='c-sable', meuble='chene'); [estrade(A, x - 0.28 * (x < 1), y + 0.28 * (y > 4), ZK, 'chene') for x, y in baies]; teintes(A, TEINTES_KUITEN); VE.poser(A, debout(GARNI_KUITEN))
    facade_pierre(A, baies, porte, ZK, 2.54, (3.22, 3.31)); enseigne(A, 'kujtali', 0.435, 2.54, francs='N')
    A.part = 'papiers'; E.affiche(A, 'papier', 2.52, 1.2, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return A


# ---------------------------------------------------------------- Cosy
PIERRE_C = (188, 178, 158)
ZC = 0.12
LAMPES_COSY = [(s, -0.3, 2.75, 0.95) for s in (1.1, 2.5, 3.9, 6.7, 8.1, 9.5)] + [(s, -1.5, 2.7, 1.1) for s in (1.0, 2.8, 4.6, 6.0, 7.8, 9.6)] + [(s, -2.4, 2.75, 0.95) for s in (0.9, 2.7, 4.5, 6.3, 8.1, 9.8)]
MANTEAU = lambda laine, echarpe, bas='c-noir', pull='maille': {'c-camel': laine, 'c-bordeaux': echarpe, 'maille': pull, 'c-noir': bas}
TEINTES_COSY = [
    ('mannequin-manteau', 0.95, -0.52, ZC, 8, MANTEAU('c-ivoire', 'c-sable', 'c-gris', 'c-blanc')), ('mannequin-manteau', 3.55, -0.5, ZC, -10, MANTEAU('c-marine', 'c-gris')),
    ('mannequin-manteau', 7.05, -0.5, ZC, 10, MANTEAU('c-vert', 'c-sable', 'c-noir', 'c-ivoire')), ('mannequin-costume', 9.55, -0.52, ZC, -10, {'c-bordeaux': 'c-noir', 'c-cuir': 'c-noir', 'drap': 'c-gris'}),
    ('mannequin-jupe', 2.05, -0.62, ZC, -6, {'c-vert': 'c-noir', 'c-cuir': 'c-noir', 'coton': 'c-gris'})]
GARNI_COSY = [
    ('cube-blanc', 2.8, -0.5, ZC), ('sac-noir', 2.8, -0.5, ZC + 0.3, 12), ('cube-blanc', 8.25, -0.48, ZC, 6), ('escarpins', 8.25, -0.46, ZC + 0.3, -14),
    ('portant-vestes', 2.4, -2.2, SOL, 6), ('table-blanche', 7.9, -1.95, SOL), ('pile-sombre', 7.65, -1.9, TV, 6), ('pile-mailles', 8.2, -1.95, TV, -10), ('sac-noir', 7.95, -1.75, TV, 14),
    ('suspension-noire', 5.95, -1.6, 2.15), ('suspension-noire', 6.75, -1.6, 2.15), ('spots', 2.4, -0.95, HAUT - 0.01), ('spots', 8.2, -0.95, HAUT - 0.01)]


def cosy(a, b):
    """Pierre et grande glace à montants d'acier fins, plancher presque au trottoir ; une salle blanche et vide, cinq silhouettes longues : ivoire, gris, marine, vert, gris de flanelle."""
    A = Atelier('cosy', a, b, pierre_acier(PIERRE_C), {'c-pierre': (*taillee(PIERRE_C), 0.95), 'c-joint': (128, 119, 104, 0.95), 'c-lettre': NOIR, 'c-tranche': (52, 48, 48), 'c-laiton': (196, 156, 88, 0.4)}, LAMPES_COSY, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    def papier(d, l, h): d.rectangle([l * 0.05, h * 0.04, l * 0.95, h * 0.96], outline=NOIR, width=2); [mot(d, l / 2, h * y, h * q, t, NOIR, 0.13) for t, y, q in (('HIVER', 0.36, 0.12), ('MANTEAUX', 0.56, 0.07), ('ET LAINES', 0.7, 0.07))]
    A.tuile('papier', feuille(80, 88, (246, 244, 238), papier)); E.horaires(A, encre=NOIR); E.voiles(A, fenetre=REFLET); baies, porte = ((0.34, 4.55), (6.05, 10.26)), (4.65, 5.95)
    salle(A, VE.salle, (None, None, 'costumes', None, 'robes'), sol='c-sable', mur='c-laque', meuble='c-laque'); [estrade(A, x - 0.28 * (x < 1), y + 0.28 * (y > 9), ZC, 'c-gris') for x, y in baies]; teintes(A, TEINTES_COSY); VE.poser(A, debout(GARNI_COSY))
    facade_pierre(A, baies, porte, ZC, 2.94, (3.62, 3.71), meneaux=2, imposte=2.2); enseigne(A, 'kozeme', 0.408, 2.94)
    A.part = 'papiers'; E.affiche(A, 'papier', 5.32, 1.2, 0.32, 0.352, -0.035); E.pied(A, 0, A.L)
    return A


# ---------------------------------------------------------------- Village Madeleine
CHARBON, ECRU, OR_CLAIR = (30, 28, 28), (204, 188, 158), (246, 226, 180)
RANGS_VILLAGE, LIGNES = (1.717, 3.75, 5.783), (0.75, 2.05)                          # les tables de la terrasse simple
LAMPES_VILLAGE = [(s, d, 1.95, 0.95) for s, d in ((1.75, -1.1), (5.35, -1.5), (6.55, -1.5))] + [(s, -1.5, 2.4, 0.9) for s in (0.9, 2.4, 3.75, 5.2, 6.7)] + [(s, -2.45, 2.6, 0.85) for s in (1.0, 2.9, 4.7, 6.5)] + [(s, 1.6, 2.8, 0.4) for s in (1.5, 3.75, 6.0)]
GARNI_VILLAGE = [
    ('cone', 1.75, -1.1, 1.95), ('cone', 5.35, -1.5, 2.05), ('cone', 6.55, -1.5, 2.05),
    ('table-chene', 1.05, -0.95, SOL), ('fauteuil', 0.6, -1.45, SOL, 30), ('gouter', 1.1, -0.95, T, 10), ('table-chene', 2.4, -1.0, SOL), ('journal', 2.4, -1.0, T, -14),
    ('vitrine-gateaux', 5.2, -1.85, C), ('machine-cafe', 6.65, -1.95, C)]


def village(a, b):
    """Bois charbon et filets de laiton, le grand store rayé noir et écru, sa guirlande d'ampoules, deux rangs de tables entre des haies ; un salon de thé dedans, comptoir de carreaux blancs."""
    from boutiques import ampoules, rayures
    A = Atelier('village', a, b, {**matieres((44, 40, 37), ECRU, (62, 57, 52), (178, 150, 108))}, {'c-bandeau': (40, 36, 34, 0.95), 'c-ourlet': (92, 84, 70), 'c-dessous': (38, 34, 31), 'c-noire': (34, 32, 32, 0.95), 'c-lampe': (255, 236, 200), 'c-rotin': (52, 46, 42), 'c-marbre': (214, 208, 196, 0.35), 'c-fonte': (44, 46, 48, 0.55), 'c-bac': (40, 66, 48, 0.6)}, LAMPES_VILLAGE, CA.AMBIANCE, CA.CHAUD, metier=CA.palette(), **LARGE)
    l = nom(A, 'temple', (34, 32, 32)); A.tuile('haie', feuillage()); A.tuile('noire', cannage((44, 42, 42), (150, 140, 122))); A.tuile('ecrue', cannage((206, 190, 158), (238, 230, 210))); E.horaires(A, encre=CHARBON)
    def carte(d, l_, h):
        d.rectangle([l_ * 0.05, h * 0.035, l_ * 0.95, h * 0.965], outline=(178, 150, 108), width=4); mot(d, l_ / 2, h * 0.18, h * 0.085, 'THÉS', OR_CLAIR, 0.16)
        for i, t in enumerate(('CAFÉS', 'TARTES', 'BRIOCHES', 'SALADES', 'GAUFRES')): mot(d, l_ / 2, h * (0.35 + 0.13 * i), h * 0.055, t, (236, 228, 208), 0.14)
    A.tuile('carte', feuille(80, 88, (40, 37, 36), carte)); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 3.0), (4.5, 7.3)), (3.1, 4.4)
    salle(A, CA.salle, comptoir=(4.6, 7.2), facade='metro', dessus='c-marbre', murs=((0.06, 2.74, 'salon'), (4.68, 7.44, 'coffee')), ton='c-sauge', lambris=('c-creme', 1.05), sol='carreau', coussins=()); CA.poser(A, debout(GARNI_VILLAGE))
    facade(A, baies, porte, 0.42, 2.53, (3.21, 3.3), imposte=2.12, meneaux=1)
    N, i0, i1, *_ = rayures(A.L - 0.1, l); store(A, 2.8, 3.31, 3.19, 0.44, (0.1, 1.9, 3.75, 5.6, 7.4), 2 * N, l, raye=('c-noire', N, i0, i1))
    A.part = 'guirlande'; G = [(0.05 + s, 2.75 - z) for s, z in ampoules(A.L - 0.1)]; d = 2.84
    for (s, z), (t, y) in zip([(0.05, 2.75), *G], [*G, (A.L - 0.05, 2.75)]): A.face([(s, d, z - 0.004), (t, d, y - 0.004), (t, d, y + 0.004), (s, d, z + 0.004)], 'c-noire', (0, 1, 0))
    for s, z in G: A.tour(s, d, z - 0.012, [(0.014, -0.012), (0.014, 0.02)], 'c-noire', 3); A.tour(s, d, z - 0.075, [(0.0, 0.0), (0.03, 0.022), (0.014, 0.055)], 'c-lampe', 5, k=2.6)
    A.part = 'terrasse'; J = random.Random(6)
    for i, s in enumerate(RANGS_VILLAGE):
        for y in LIGNES:
            gueridon(A, s, y, 8); [chaise(A, s + g * (0.62 + J.uniform(-0.03, 0.04)), y + J.uniform(-0.04, 0.04), g, 'ecrue' if i % 2 else 'noire', J.uniform(-0.16, 0.16)) for g in (-1, 1)]
    for s, k in ((0.35, 5), (7.15, 9)): haie(A, s, 0.12, 2.58, k)
    CA.poser(A, [('journal', RANGS_VILLAGE[1] + 0.1, 0.72, SOL + 0.755, 12), ('flat-white', RANGS_VILLAGE[2] + 0.08, 2.0, SOL + 0.755, -20), ('journal', RANGS_VILLAGE[2] - 0.08, 0.78, SOL + 0.755, -16)])
    A.part = 'papiers'; E.affiche(A, 'carte', 3.76, 1.2, 0.4, 0.44, -0.035); E.pied(A, 0, A.L)
    return au_soleil(A)


RECETTES = {'madeleine': (madeleine, HAUT), 'croizel': (croizel, HAUT), 'jamais': (jamais, HAUT), 'centrale': (centrale, HAUT), 'cuvex': (cuvex, HAUT), 'caramel': (caramel, HAUT),
            'kuiten': (kuiten, HAUT), 'cosy': (cosy, HAUT), 'village': (village, HAUT)}      # la recette et le plafond de sa pièce
