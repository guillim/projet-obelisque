"""T900, T901, T931, T962, T971, T991 : les devantures en haute définition de la rue Tronchet (docs/lieux/devantures-hd.md). Trottoir ouest, à l'ombre : Café Madeleine (12 m), Michel Croizel (8,8 m), Saint Jamais (9 m), Centrale
d'Optique (4,3 m), Kuiten et Cosy (devantures de pierre), Petit Gâteau (9,3 m), Kikks Junior (10 m), Jacadit (6,4 m), Le Week-end (store et terrasse), Rubber D (2,6 m), Arthus (7,8 m), Étame (6,7 m), Aubaine (5,8 m), Sophie-flore (longue banne) ; trottoir est, au soleil (`au_soleil`) : Pierre Cuvex (8,8 m), Caramel (6,8 m), Village Madeleine (store rayé, terrasse). Leur dehors est la façade simple refaite au propre, aux cotes et aux teintes de `boutiques.py` (docs/details-tronchet.md) ; leur dedans vient de leur métier, tel quel.
Une adresse de plus : sa palette, son nom, sa salle garnie, puis `facade` et `store` à ses cotes. Repère : `s` vers la droite vu de la rue (vers le nord à l'ouest, vers le sud à l'est), `d` vers la rue, `z` vers le haut."""
import json, math, os, random

from PIL import Image, ImageDraw
import numpy as np

import caches as CACHES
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
from zones_outils import VERS_SOLEIL

HAUTS = {p['cle']: p['haut'] for p in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fiche.json')))['paquet']['pres']}      # jusqu'où la coupe ôte la devanture simple : la HD la referme jusque-là
REFLET = (176, 172, 164)                                                            # les fenêtres d'en face dans la glace : à la teinte commune, des taches carrées sur les murs pâles (relecture de T900)
PROF, HAUT = 3.0, 2.95                                                              # la pièce derrière la glace, la même pour tous les métiers
LARGE = dict(taille=(768, 288), y0=0, libres=((0, 192, 768, 288), (512, 0, 768, 192)))      # six bandes de matière, puis le nom et les papiers


# ---------------------------------------------------------------- le dehors, aux cotes de l'adresse
def matieres(bois, toile, use, metal=(196, 150, 84), grain='peint'):
    return {'bois': (bois, grain, 0.2, 0.4, 0.0, 0), 'use': (use, 'peint', 0.4, 0.7, 0.0, 1), 'toile': (toile, 'toile', 0.16, 0.95, 0.0, 2), 'metal': (metal, 'brosse', 0.12, 0.36, 0.65, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)}
def nom(A, cle, toile, h=0.44, pas=146, grain=0.08):
    """L'enseigne de la devanture simple (`enseignes_rue.RUE`), même tracé, même corps, même place, sur la toile de la banne. Rend sa largeur en mètres."""
    texte, _, c, genre, e, esp, pente, part, *_ = ER.RUE[cle]; l = ER.prop(cle) * h; w = round(l * pas); H = round(h * pas)
    def traits(d, l_, h_):
        k = h_ * part; x = (l_ - ER.large(texte, esp, e) * k) / 2; ER.ecrire(d, x, h_ / 2 + k * (0.8 if set(texte) & set('pqgyj') else 1.0) / 2, k, texte, c, e, esp, genre, pente)
    A.tuile('nom', feuille(w, H, toile, traits) * (1 + grain * bruit(H, w, (3, 9), 5))[..., None]); return l
def facade(A, baies, porte, Z, V, corniche, caissons=3, meneaux=2, imposte=2.25, vantaux=1, poignee='barre', bout=0.2, clair=0.0):
    """Soubassement à caissons, glaces dans leurs châssis, pilastres des deux bouts, porte, bandeau et corniche fermés aux bouts (B1108). `c-bandeau` : le bois, mat ; verni, il reflétait le ciel que le store lui cache. `corniche` : (dessous, dessus). `clair` (T962) : le bandeau se coupe à cette distance sous la corniche, dont l'ombre s'arrête là au lieu de le griser jusqu'en bas (comme la pierre, T934)."""
    L = A.L; A.part = 'menuiserie'; z0, z1 = corniche; haut = HAUTS[A.cle]; p0, p1 = porte
    for a, b in baies:
        E.soubassement(A, a, b, Z, 'bois', 0.08, caissons, use='use'); E.cadre(A, a, b, Z, V, 'bois', meneaux, filet='metal')
    for x0, x1 in ((0.0, bout), (L - bout, L)):
        g = x0 == 0; A.bloc(x0, x1, -0.03, 0.1, SOL, V, 'bois', 'gd', 0.9); m = V - 0.2
        for a, b in ((0.24, 0.78), (0.8, m)): E.panneau(A, x0, x1, a, b, 0.1, 'bois', 0.015, 0.045)
        A.pan(x0, x1, m, V, 0.1, 'bois'); A.pan(x0, x1, 0.78, 0.8, 0.1, 'bois'); A.bloc(x0 - 0.01 * (not g), x1 + 0.01 * g, 0.1, 0.125, SOL - 0.02, 0.24, 'use', 'fgdh'); A.bloc(x0 - 0.01 * (not g), x1 + 0.01 * g, 0.1, 0.13, m, m + 0.05, 'bois', 'fgdhb')
    for a, b in ((max((b for _, b in baies if b <= p0 + 1e-6), default=bout), p0), (p1, min((a for a, _ in baies if a >= p1 - 1e-6), default=L - bout))):
        if b - a > 1e-6: A.bloc(a, b, -0.06, 0.1, SOL, V, 'bois', 'fgd', 0.9); A.bloc(a, b, 0.1, 0.12, SOL - 0.02, 0.24, 'use', 'fgdh')      # une porte contre le pilastre du bout (T971) n'a pas de montant de ce côté
    E.porte(A, p0, p1, V, 'bois', 'metal', imposte=imposte, vantaux=vantaux, poignee=poignee)
    if V > HAUT: [A.pan(a, b, HAUT - 0.04, V, d, 'bois') for a, b, d in (*((a, b, -0.075) for a, b in baies), (p0, p1, -0.14))]      # le jour au-dessus du plafond de la pièce : on y voyait le ciel ; à la porte, au ras de l'embrasure de `E.porte` : 5 mm derrière, le ciel passait entre les deux (T1010)
    [A.pan(0, L, a, b, 0.14, 'c-bandeau', 1.4) for a, b in ((V, z0 + 0.02),) if not clair]; [A.pan(0, L, a, b, 0.14, 'c-bandeau', 1.4) for a, b in ((V, z0 - 2.4 * clair), (z0 - 2.4 * clair, z0 - clair), (z0 - clair, z0 + 0.02)) if clair]; A.plat(0, L, -0.06, 0.14, V, 'c-bandeau', False, 1.4); [A.joue(x, -0.03, 0.14, V, z1, 'bois', g) for x, g in ((0, -1), (L, 1))]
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
def teintes(A, liste, PIECES=VE.PIECES):
    """Des pièces du métier dans d'autres teintes : [(nom, s, d, z, angle, {matière: autre matière})]. Même forme ; elles sont cuites dans la salle de l'adresse, la pièce partagée ne change pas. Une matière en `+` est prise dans la palette de l'adresse."""
    for nom_, s, d, z, a, quoi in liste:
        i0 = len(A.F)
        with A.dedans(nom_, (s, d, z, a)): PIECES[nom_](A)
        A.poses.pop()
        for i in range(i0, len(A.F)):
            P, N, mat, *r = A.F[i]; neuf = quoi.get(mat, mat) if isinstance(mat, str) else mat; ici = isinstance(neuf, str) and neuf[0] == '+'; A.F[i] = (P, N, neuf[1:] if ici else neuf, *r); A.de[i] = (0 if ici else A.de[i][0], None)
        fil(A, i0)
def fil(A, i0):
    """Un aplat devenu une matière à grain (denim, laiton) n'a pas de fil : il prend celui de sa largeur."""
    for i in range(i0, len(A.F)):
        P, N, mat, k, part, u = A.F[i]
        if u is None and isinstance(mat, str) and A.palettes[A.de[i][0]].mat[mat][3]: A.F[i] = (P, N, mat, k, part, [float(p[0] + 0.3 * p[2]) for p in P])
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
def drapeau(A, cle, s, z=3.06, h=0.6, sens=0):
    """L'enseigne en drapeau de la devanture simple, à lire du trottoir : panneau de tôle peint des deux côtés, sa potence de fer. `sens=1` : un dessin qui a un sens (la lune) se lit pareil des deux côtés."""
    f, fond, c = ER.DRAPEAUX[cle]; A.part = 'drapeau'; d0, d1 = 0.24, 0.24 + h
    def traits(d, l, h_): d.rectangle([l * 0.05, h_ * 0.05, l * 0.95, h_ * 0.95], outline=c, width=round(l * 0.03)); f(d, l / 2, h_ / 2, l * 0.78, c, fond)
    A.tuile('drapeau', feuille(96, 96, fond, traits))
    for g in (-1, 1): A.face([(s + g * 0.03, d0, z), (s + g * 0.03, d1, z), (s + g * 0.03, d1, z + h), (s + g * 0.03, d0, z + h)], ('drapeau', (1, 0, 0, 1) if sens and g > 0 else (0, 0, 1, 1)), (g, 0, 0))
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
def a_lombre(A):
    """T971, une devanture qui tourne le dos au soleil : le métal et la laque (tout bois `peint` a cette laque) gardent leur vraie normale pour renvoyer la rue, et l'atelier ne sait pas que la maison leur fait de l'ombre :
    les flancs des montants, tournés vers le bout de la rue, prenaient le plein soleil, crème sur un bois gris, même sous le store. Ce qui verrait le soleil est couché juste hors de ses rayons ; le reste de la normale, donc du reflet, ne change pas."""
    mailler = A.mailles; S = np.array([VERS_SOLEIL[0], VERS_SOLEIL[2], -VERS_SOLEIL[1]]); S = S / np.linalg.norm(S)
    def mailles():
        L = mailler()
        for m in L:
            if 'normal' not in m: continue
            n = np.asarray(m['normal'], float); g = n @ S; v = n - np.maximum(g, 0)[:, None] * 1.02 * S; l = np.linalg.norm(v, axis=1); m['normal'] = np.where((g > 0)[:, None], np.where((l > 0.05)[:, None], v / np.maximum(l, 1e-9)[:, None], (A.n[0], 0.0, -A.n[1])), n)
        return L
    A.mailles = mailles; return A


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
def spot(A, s, d, z):
    """Une lampe encastrée sous la toile : sa platine d'acier et son verre allumé, à fleur du dessous comme dans la devanture simple (T971)."""
    A.part = 'store'; [A.plat(s - r, s + r, d - r, d + r, z - e, mat, False, k=k) for r, e, mat, k in ((0.062, 0.001, 'metal', 1.0), (0.046, 0.005, 'c-lampe', 2.6))]


def derriere_banquette(A):
    """Les faces du lambris que la banquette du Week-end cache en entier (moulures du bas, dessous de la cimaise) : vérifié depuis 516 points de la rue et de la terrasse. Elles paient les lampes du store."""
    def cachee(P, mat, part):
        s, d, z = (sum(p[i] for p in P) / len(P) for i in range(3)); return part == 'piece' and mat == 'c-bleu' and d < -2.98 and 4.4 < s < 7.2 and (s > 5.5 and z < 0.32 or 1.0 < z < 1.02)
    garde = [i for i, (P, N, mat, k, part, u) in enumerate(A.F) if not cachee(P, mat, part)]; A.F[:] = [A.F[i] for i in garde]; A.de[:] = [A.de[i] for i in garde]


def haie(A, s, d0, d1, sel):
    """Un bac de bois peint et sa haie taillée, irrégulière, des rameaux qui dépassent."""
    R = random.Random(sel); w = 0.22; z0, z1 = SOL + 0.04, 0.54; A.bloc(s - w, s + w, d0, d1, z0, z1, 'c-bac', 'fagd', 0.7); [A.bloc(s - w - 0.015, s + w + 0.015, d0 - 0.015, d1 + 0.015, a, b, 'c-bac', 'fagdh') for a, b in ((z1 - 0.05, z1), (z0, z0 + 0.05))]
    n, m = 6 * max(1, round((d1 - d0) / 1.2)), 3; S = [-1, -0.35, 0.35, 1]; G = lambda: R.uniform(-0.022, 0.022); zt = 1.13
    top = [[(s + (w - 0.03) * S[j] + G(), d0 + 0.04 + (d1 - d0 - 0.08) * i / n + G(), zt + (0.045 if j in (1, 2) else -0.02) + 1.4 * G()) for j in range(4)] for i in range(n + 1)]
    mi = [[(s + (w + 0.0) * g + G(), d0 + 0.03 + (d1 - d0 - 0.06) * i / n + G(), 0.85 + G()) for g in (-1, 1)] for i in range(n + 1)]; U = lambda i: 0.04 + 0.92 * (i % 6 if i // 6 % 2 == 0 else 6 - i % 6) / 6      # une fois sur deux à l'envers, et jamais jusqu'au bord de la tuile : la reprise lisait sa voisine, un fil rouge au milieu de la haie (T991)
    H = lambda v: 0.03 + 0.94 * v; f = lambda i, v0, v1: ('haie', (U(i), H(v0), U(i + 1), H(v1)))
    for i in range(n):
        for j in range(m): A.face([top[i][j], top[i + 1][j], top[i + 1][j + 1], top[i][j + 1]], f(i, j / 3, (j + 1) / 3), (0, 0, 1))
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
    return a_lombre(A)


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
    return a_lombre(A)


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
    return a_lombre(A)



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
    return a_lombre(A)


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
    return a_lombre(A)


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
    return a_lombre(A)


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


# ---------------------------------------------------------------- T962 : trois boutiques d'enfants, et ce que chacune montre que les autres n'ont pas
def ici(A, f, s, d, z, a=0, *q, **o):
    """Un objet propre à l'adresse, dessiné autour de (0, 0, 0) avec les matières du métier et cuit dans sa salle ; `a` : tourné vers la droite, en degrés."""
    i0 = len(A.F)
    with A.dedans('objet', (s, d, z, a)): f(A, *q, **o)
    A.poses.pop()
    for i in range(i0, len(A.F)): A.de[i] = (A.de[i][0], None)
    fil(A, i0)
def deux(A, P, mat, n):
    """Une feuille mince, vue des deux côtés."""
    A.face(P, mat, n); A.face(P, mat, [-x for x in n])
def coque(A, l=0.7, coque_='c-corail', voile='c-blanc', foc='c-moutarde', pont='chene'):
    """Un voilier de bois sur son ber : la coque creusée en deux bordés, le liston, le pont, le mât et sa bôme, deux voiles gonflées."""
    N = 8; X = [l * (i / N - 0.5) for i in range(N + 1)]; W = [l * (0.012 + 0.13 * math.sin(math.pi * min(1, 0.1 + 0.9 * (1 - i / N) ** 0.75))) for i in range(N + 1)]; H = [l * (0.2 + 0.07 * (abs(i / N - 0.42) * 1.9) ** 2) for i in range(N + 1)]; z0 = 0.05
    q = lambda i, k, h: (X[i] * (0.86 + 0.14 * h), k * W[i] * (0.3 + 0.7 * h ** 0.6), z0 + H[i] * h); A.bloc(-0.13 * l, 0.13 * l, -0.07 * l, 0.07 * l, 0, 0.075, 'c-noyer', 'fgdh')
    for i in range(N):
        for k in (-1, 1): [A.face([q(i, k, a), q(i + 1, k, a), q(i + 1, k, b), q(i, k, b)], m, (0, k, v)) for a, b, m, v in ((0.0, 0.42, coque_, -0.8), (0.42, 0.78, coque_, -0.25), (0.78, 1.0, voile, 0))]
        A.face([q(i, -1, 0.95), q(i + 1, -1, 0.95), q(i + 1, 1, 0.95), q(i, 1, 0.95)], pont, (0, 0, 1))
    m, b = 0.05 * l, z0 + 0.2 * l; A.tour(m, 0, b, [(0.008, 0), (0.005, 1.36 * l)], pont, 6); VE.membre(A, [(m, 0, b + 0.13 * l), (m - 0.46 * l, 0.02, b + 0.12 * l)], 0.005, pont, 4)
    for x0, x1, zb, zt, c in ((-0.02, -0.45, 0.16, 1.32, voile), (0.05, 0.43, 0.12, 1.1, foc)):
        P = lambda u, v: (m + l * (x0 + (x1 - x0) * u * (1 - v)), 0.09 * l * math.sin(math.pi * u * 0.8) * (1 - v * 0.7), b + l * (zb + (zt - zb) * v)); G = (0, 0.5, 1)
        [deux(A, [P(G[i], h0), P(G[i + 1], h0), P(G[i + 1], h1), P(G[i], h1)], c, (0.3 * (0.5 - i), 1, 0.05)) for h0, h1 in ((0, 0.33), (0.33, 0.66), (0.66, 0.97)) for i in (0, 1)]
def phare(A, h=1.3):
    """Le phare de la vitrine simple, en bois tourné : cinq anneaux rouges et blancs sur son rocher, la galerie et sa rambarde, la lanterne allumée."""
    r = lambda k: 0.17 - 0.07 * k; H = h * 0.74; R = random.Random(4); A.tour(0, 0, 0, [(0.27, 0), (0.25, 0.05), (0.19, 0.09), (0, 0.1)], 'c-gris', 9)
    [A.tour(0, 0, 0.07 + H * k / 5, [(r(k / 5), 0), (r((k + 1) / 5), H / 5)], 'c-blanc' if k % 2 else 'c-corail', 12) for k in range(5)]; z = 0.07 + H
    A.tour(0, 0, z, [(0.1, 0), (0.145, 0.025), (0.145, 0.045), (0.06, 0.046)], 'c-marine', 12); A.tour(0, 0, z + 0.045, [(0.068, 0), (0.068, 0.13)], 'lumiere', 8, k=1.9); A.tour(0, 0, z + 0.175, [(0.1, 0), (0.085, 0.03), (0.03, 0.09), (0.012, 0.1), (0.012, 0.15), (0, 0.155)], 'c-marine', 8)
    T = [2 * math.pi * k / 8 for k in range(9)]; c = [(0.138 * math.cos(t), 0.138 * math.sin(t)) for t in T]; [VE.membre(A, [(*p, z + 0.04), (*p, z + 0.13)], 0.004, 'c-marine', 3) for p in c[:-1]]; VE.membre(A, [(*p, z + 0.13) for p in c], 0.005, 'c-marine', 3)
    A.bloc(-0.04, 0.04, 0.1, 0.172, 0.08, 0.24, 'c-marine', 'fgdh'); [A.pan(-0.02, 0.02, 0.07 + H * q, 0.07 + H * q + 0.055, r(q) + 0.004, 'c-marine') for q in (0.47, 0.86)]
def vagues(A, l, h, mat, graine):
    """Une planche de bois découpée en vagues inégales, qui déferlent d'un côté, sur sa tranche claire."""
    R = random.Random(graine); x = 0.0; P = [(0.0, 0.5 * h)]
    while x < l - 0.12:
        w = min(R.uniform(0.34, 0.47), l - x); c = h * R.uniform(0.82, 1.0); P += [(x + w * a, h * 0.42 + (c - h * 0.42) * b) for a, b in ((0.36, 0.16), (0.62, 0.55), (0.84, 1.0), (0.9, 0.62), (1.0, 0.04))]; x += w
    P[-1] = (l, P[-1][1])
    for (a, u), (b, v) in zip(P, P[1:]): A.face([(a, 0.01, 0), (b, 0.01, 0), (b, 0.01, v), (a, 0.01, u)], mat, (0, 1, 0)); A.face([(a, 0.01, u), (b, 0.01, v), (b, -0.01, v), (a, -0.01, u)], 'c-blanc', (u - v, 0, b - a))
def mouette(A, e=0.42, fil=0.5):
    """Une mouette de bois pendue à son fil : le corps fuselé, le bec, deux ailes cassées au coude, leurs bouts noirs."""
    A.fuseau((0, -0.12, 0.0), (0, 0.13, 0.02), 0.036, 'c-blanc', 6, 3, 0.9, 0.2); A.fuseau((0, 0.12, 0.02), (0, 0.165, 0.012), 0.009, 'c-moutarde', 4, 2); A.pan(-0.0015, 0.0015, 0.03, fil, 0, 'c-gris')
    for g in (-1, 1):
        q = [((0.02, 0.05, 0.015), (0.02, -0.05, 0.015)), ((0.42 * e, 0.075, 0.09), (0.42 * e, -0.035, 0.085)), ((0.8 * e, 0.03, 0.05), (0.8 * e, -0.055, 0.045)), ((e, -0.05, 0.015), (e, -0.075, 0.013))]
        [deux(A, [(g * x, y, z) for x, y, z in (a[0], b[0], b[1], a[1])], m, (0, 0, 1)) for a, b, m in zip(q, q[1:], ('c-blanc', 'c-blanc', 'c-noir'))]
def planche(A, dessous='c-corail', bande='c-blanc', roues='c-semelle'):
    """Une planche à roulettes debout, son dessous peint vers la rue : le plateau relevé aux deux bouts, sa tranche de bois, deux essieux et quatre roues."""
    Y = (0, 0.03, 0.08, 0.16, 0.3, 0.48, 0.62, 0.7, 0.75, 0.78); W = (0.035, 0.075, 0.098, 0.103, 0.103, 0.103, 0.103, 0.098, 0.075, 0.035); D = (-0.055, -0.04, -0.018, 0, 0, 0, 0, -0.018, -0.04, -0.055)
    for i in range(9):
        P = [(g * W[j], D[j], Y[j]) for g, j in ((-1, i), (1, i), (1, i + 1), (-1, i + 1))]; n = (0, 1, 0.8 * (-1 if i < 3 else 1 if i > 5 else 0) * -1)
        A.face(P, bande if i in (4,) else dessous, n); A.face([(x, y - 0.012, z) for x, y, z in P], 'c-noir', (0, -1, 0)); [A.face([P[a], P[b], (P[b][0], P[b][1] - 0.012, P[b][2]), (P[a][0], P[a][1] - 0.012, P[a][2])], 'c-camel', (g, 0, 0)) for a, b, g in ((0, 3, -1), (1, 2, 1))]
    for z in (0.17, 0.61):
        A.bloc(-0.03, 0.03, 0, 0.035, z - 0.03, z + 0.03, 'c-gris', 'fgdhb'); VE.membre(A, [(-0.09, 0.045, z), (0.09, 0.045, z)], 0.008, 'c-gris', 5)
        for g in (-1, 1): VE.membre(A, [(g * 0.07, 0.045, z), (g * 0.105, 0.045, z)], 0.028, roues, 7); A.face([(g * 0.105, 0.045 + 0.028 * math.cos(t), z + 0.028 * math.sin(t)) for t in (0.45, 2.25, 4.04, 5.83)], roues, (g, 0, 0)); A.face([(g * 0.1056, 0.045 + 0.014 * math.cos(t), z + 0.014 * math.sin(t)) for t in (0.8, 2.37, 3.94, 5.5)], 'c-noir', (g, 0, 0))
def ballon(A, r=0.12):
    """Un ballon de basket : la sphère, trois coutures noires."""
    A.tour(0, 0, 0, [(r * math.sin(math.pi * k / 8), r * (1 - math.cos(math.pi * k / 8))) for k in range(9)], 'c-terre', 13); T = [2 * math.pi * k / 16 for k in range(17)]; q = r * 1.012
    for u, v in (((1, 0, 0), (0, 1, 0)), ((0.5, 0.866, 0), (0, 0, 1)), ((0.866, -0.5, 0), (0, 0, 1))):
        u, v = np.array(u), np.array(v); w = np.cross(u, v) * 0.003; P = [(u * math.cos(t) + v * math.sin(t)) * q + (0, 0, r) for t in T]
        [A.face([a - w, b - w, b + w, a + w], 'c-noir', a + b - (0, 0, 2 * r)) for a, b in zip(P, P[1:])]
def cheval(A):
    """Le cheval à bascule : corps, encolure et tête arrondis de bois clair, crinière et queue de laine, selle, quatre jambes sur deux patins cintrés que tiennent leurs barreaux."""
    bois, fonce = 'c-ivoire', 'c-noyer'; A.fuseau((-0.25, 0, 0.47), (0.22, 0, 0.485), 0.1, bois, 10, 6, 1.12, 0.55); VE.membre(A, [(0.16, 0, 0.49), (0.245, 0, 0.6), (0.3, 0, 0.71), (0.315, 0, 0.755)], (0.085, 0.066, 0.052, 0.045), bois, 9)
    VE.membre(A, [(0.265, 0, 0.775), (0.31, 0, 0.765), (0.385, 0, 0.715), (0.435, 0, 0.675), (0.45, 0, 0.665)], (0.03, 0.052, 0.042, 0.032, 0.02), bois, 8); [A.face([(0.29, g * 0.03, 0.8), (0.315, g * 0.045, 0.795), (0.292, g * 0.04, 0.86)], bois, (0.4, g, 0.2)) or A.tour(0.352, g * 0.043, 0.745, [(0.0085, 0), (0.0085, 0.012), (0, 0.016)], 'c-noir', 5) for g in (-1, 1)]
    R = random.Random(8)
    for k in range(9): t = k / 8; x, z = 0.3 - 0.17 * t - 0.02, 0.81 - 0.27 * t; [VE.membre(A, [(x + 0.012, 0, z + 0.012), (x - 0.035, g * 0.045, z - 0.005), (x - 0.045 + R.uniform(-0.01, 0.01), g * 0.07, z - R.uniform(0.07, 0.1))], (0.012, 0.016, 0.004), 'c-camel', 4) for g in (-1, 1)]
    [VE.membre(A, [(-0.24, y / 3, 0.52), (-0.32, y, 0.5), (-0.35 + R.uniform(-0.02, 0.02), y * 1.6, 0.38), (-0.33, y * 1.4, 0.27)], (0.018, 0.022, 0.018, 0.004), 'c-camel', 5) for y in (-0.018, 0.0, 0.018)]
    A.fuseau((-0.1, 0, 0.565), (0.08, 0, 0.57), 0.075, 'c-bordeaux', 9, 4, 0.55, 0.6); [A.face([(-0.06, g * 0.1, 0.56), (0.05, g * 0.1, 0.56), (0.04, g * 0.112, 0.42), (-0.05, g * 0.112, 0.42)], 'c-bordeaux', (0, g, 0)) for g in (-1, 1)]; VE.membre(A, [(0.4, -0.036, 0.7), (0.41, 0, 0.735), (0.4, 0.036, 0.7)], 0.006, 'c-bordeaux', 4); [VE.membre(A, [(0.4, g * 0.038, 0.7), (0.26, g * 0.075, 0.63), (0.1, g * 0.05, 0.6)], 0.005, 'c-bordeaux', 4) for g in (-1, 1)]
    arc = lambda t: (0.52 * math.sin(t) / math.sin(0.62), 0.052 + 0.9 * (1 - math.cos(t)))
    for g in (-1, 1):
        [VE.membre(A, [(a, g * 0.06, 0.45), (b, g * 0.1, 0.26), (c, g * 0.13, 0.085 + 0.02 * (abs(c) > 0.27))], (0.044, 0.026, 0.021), bois, 7) for a, b, c in ((0.15, 0.23, 0.26), (-0.17, -0.2, -0.27))]
        T = [arc(-0.62 + 1.24 * k / 12) for k in range(13)]
        for (x0, z0), (x1, z1) in zip(T, T[1:]): P = lambda y, h: [(x0, y, z0 + h), (x1, y, z1 + h)]; i, e = g * 0.112, g * 0.148; [A.face([*P(y, -0.025), *P(y, 0.03)[::-1]], 'c-canard', (0, v, 0)) for y, v in ((i, -g), (e, g))]; A.face([*P(i, 0.03), *P(e, 0.03)[::-1]], 'c-canard', (0, 0, 1))
    [VE.membre(A, [(x, -0.12, z), (x, 0.12, z)], 0.011, fonce, 5) for x, z in ((0.4, 0.17), (-0.4, 0.17), (0.0, 0.075))]
def etoile(A, r, mat='laiton'):
    """Branches bombées, pente douce : trop raides, une facette sortait dans l'angle du miroir du soleil et passait la borne de `t743` (12,2 pour 12)."""
    q = [(r * (1 if k % 2 == 0 else 0.44) * math.sin(math.pi * k / 5), r * (1 if k % 2 == 0 else 0.44) * math.cos(math.pi * k / 5)) for k in range(10)]
    for (a, b), (c, d) in zip(q, q[1:] + q[:1]): n = ((a + c) * 1.1, r, (b + d) * 1.1); A.face([(0, 0.02, 0), (a, 0, b), (c, 0, d)], mat, n); A.face([(0, -0.02, 0), (a, 0, b), (c, 0, d)], mat, (n[0], -r, n[2]))
def mobile_lune(A, haut_, etoiles):
    """Le croissant de l'enseigne en drapeau, bombé, et ses étoiles, pendus au plafond à des hauteurs inégales. `etoiles` : [(s, z, rayon)] autour du croissant."""
    r = 0.17; T = [math.radians(-128 + 256 * k / 14) for k in range(15)]; o = [(-r * math.cos(t), r * math.sin(t)) for t in T]; w = [0.62 * max(0.0, math.cos(t * 0.7)) ** 0.8 for t in T]; i = [(x * (1 - k) + 0.02 * k, z * (1 - k * 0.55)) for (x, z), k in zip(o, w)]; i[0], i[-1] = o[0], o[-1]; m = [((a + c) / 2, (b + d) / 2) for (a, b), (c, d) in zip(o, i)]
    for a in range(14):
        for g in (-1, 1): [A.face([(P[a][0], u, P[a][1]), (P[a + 1][0], u, P[a + 1][1]), (Q[a + 1][0], v, Q[a + 1][1]), (Q[a][0], v, Q[a][1])], 'laiton', (n * (P[a][0] - Q[a][0]) * 6, g, 0)) for P, Q, u, v, n in ((o, m, 0, g * 0.03, 1), (i, m, 0, g * 0.03, 1))]
    A.pan(-0.0015, 0.0015, 0.1, haut_, 0, 'c-gris')
    for s, z, e in etoiles: i0 = len(A.F); etoile(A, e); A.F[i0:] = [(P + np.array(A.tourner((s, 0, z))), *q) for P, *q in A.F[i0:]]; A.pan(s - 0.0015, s + 0.0015, z + e, haut_, 0, 'c-gris')


# ---------------------------------------------------------------- Petit Gâteau
BLANC_CASSE, MARINE = (240, 238, 230), (32, 48, 100)
LAMPES_GATEAU = [(s, -0.3, 2.45, 0.95) for s in (0.9, 2.1, 3.2, 6.1, 7.3, 8.4)] + [(s, -1.5, 2.6, 1.15) for s in (1.0, 2.8, 4.65, 6.5, 8.3)] + [(s, -2.35, 2.7, 0.95) for s in (0.9, 2.8, 4.65, 6.5, 8.4)]
TEINTES_GATEAU = [
    ('buste-enfant-robe', 3.3, -0.58, VV, -12, {'c-corail': 'c-marine'}), ('buste-enfant-cire', 7.2, -0.56, VV, 8, {'c-moutarde': 'c-corail', 'c-noir': 'c-blanc'}), ('buste-enfant-salopette', 7.92, -0.6, VV, -8, {'raye': 'c-blanc', 'denim': 'raye', 'c-corail': 'c-marine'})]
GARNI_GATEAU = [
    ('buste-enfant-cire', 1.88, -0.56, VV, 10), ('buste-enfant-salopette', 2.58, -0.6, VV, -4),
    ('table-blanche', 2.4, -1.85, SOL, 8), ('pile-mailles', 2.4, -1.85, TV, 10), ('table-blanche', 7.9, -1.8, SOL), ('pile-vive', 7.6, -1.75, TV, 6), ('bottines-enfant', 8.05, -1.7, TV, -16), ('caisse', 6.0, -1.95, CV),
    ('suspension-laiton', 6.3, -1.55, 2.15), ('spots', 2.05, -0.95, HAUT - 0.01), ('spots', 7.25, -0.95, HAUT - 0.01)]


def marine_peinte():
    """Le tableau du mur du fond, le phare et les voiles de la vitrine simple : ciel pommelé, soleil, trois rangs de houle, l'îlot."""
    def f(d, w, h):
        R = random.Random(12); [d.ellipse([w * x - w * q, h * y - h * q * 0.3, w * x + w * q, h * y + h * q * 0.3], fill=(236, 240, 238)) for x, y, q in ((0.16, 0.2, 0.09), (0.23, 0.17, 0.07), (0.6, 0.13, 0.08), (0.67, 0.16, 0.1), (0.9, 0.3, 0.07))]; d.ellipse([w * 0.36, h * 0.16, w * 0.46, h * 0.32], fill=(246, 206, 110))
        for y, c in ((0.56, (104, 156, 186)), (0.68, (62, 116, 158)), (0.82, (38, 74, 126))):
            P = [(0, h)]; x = 0.0
            while x < w: l = R.uniform(0.07, 0.11) * w; P += [(x + l * k / 6, h * (y - 0.022 * math.sin(math.pi * k / 6))) for k in range(6)]; x += l
            d.polygon([*P, (w, h * y), (w, h)], fill=c)
            for _ in range(9): a, b = R.uniform(0, w * 0.94), h * (y + R.uniform(0.03, 0.1)); d.line([(a, b), (a + w * R.uniform(0.02, 0.05), b)], fill=tuple(int(v + (255 - v) * 0.35) for v in c), width=3)
        d.ellipse([w * 0.68, h * 0.62, w * 0.94, h * 0.8], fill=(112, 104, 96)); r = lambda k: w * (0.042 - 0.014 * k)
        for k in range(5): a, b = h * (0.66 - 0.086 * k), h * (0.66 - 0.086 * (k + 1)); d.polygon([(w * 0.81 - r(k / 5), a), (w * 0.81 + r(k / 5), a), (w * 0.81 + r((k + 1) / 5), b), (w * 0.81 - r((k + 1) / 5), b)], fill=(206, 62, 52) if k % 2 == 0 else (240, 236, 226))
        d.rectangle([w * 0.775, h * 0.215, w * 0.845, h * 0.232], fill=MARINE); d.rectangle([w * 0.793, h * 0.15, w * 0.827, h * 0.215], fill=(252, 226, 140)); d.polygon([(w * 0.785, h * 0.15), (w * 0.835, h * 0.15), (w * 0.81, h * 0.09)], fill=MARINE)
        for x, y, q, c in ((0.24, 0.66, 0.16, (206, 62, 52)), (0.52, 0.6, 0.09, (240, 238, 230))): a, b, t = w * x, h * y, h * q; d.polygon([(a - t * 0.6, b - t * 0.2), (a + t * 0.7, b - t * 0.2), (a + t * 0.45, b + t * 0.12), (a - t * 0.45, b + t * 0.12)], fill=c); d.polygon([(a - t * 0.03, b - t * 0.28), (a - t * 0.03, b - t * 1.7), (a - t * 0.7, b - t * 0.28)], fill=(250, 248, 240)); d.polygon([(a + t * 0.05, b - t * 0.28), (a + t * 0.05, b - t * 1.45), (a + t * 0.62, b - t * 0.28)], fill=(226, 172, 66))
    return feuille(248, 160, (168, 204, 220), f)
def gateau(a, b):
    """Bois blanc cassé, capitales et gâteau bleu marine en relief ; en vitrine, des vagues de bois où passent des voiliers, un phare, des cirés et des marinières."""
    A = Atelier('baleine', a, b, matieres((228, 224, 212), MARINE, (192, 188, 176), (204, 200, 190)), {'c-bandeau': (255, 253, 246, 0.95), 'c-lettre': MARINE, 'c-tranche': (22, 32, 66), 'c-fer': (70, 58, 46), 'c-cadre': (250, 248, 240)}, LAMPES_GATEAU, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    def papier(d, l, h):
        for i in range(4): d.rectangle([0, h * (0.05 + 0.08 * i), l, h * (0.09 + 0.08 * i)], fill=MARINE)
        [mot(d, l / 2, h * y, h * q, t, MARINE, 0.15) for t, y, q in (('CIRÉS', 0.57, 0.11), ('MARINIÈRES', 0.74, 0.07), ('BONNETS', 0.88, 0.07))]
    A.tuile('papier', feuille(80, 88, (246, 244, 236), papier)); A.tuile('marine', marine_peinte()); E.horaires(A, encre=MARINE); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 3.9), (5.4, 9.1)), (4.0, 5.3)
    salle(A, VE.salle, ('couleurs', None, None, None, 'niches'), estrades=baies, comptoir=(5.6, 7.0), sol='chene', mur='c-ciel', meuble='c-laque', tapis=(0.9, 3.9, -2.5, -1.2, 'c-marine')); teintes(A, TEINTES_GATEAU); VE.poser(A, debout(GARNI_GATEAU))
    A.part = 'marine'; A.bloc(3.46, 5.9, -2.99, -2.96, 1.02, 2.62, 'c-cadre', 'fgdhb'); E.affiche(A, 'marine', 3.51, 1.07, 2.34, 1.5, -2.955)
    ici(A, coque, 0.95, -0.56, VV, 6, 0.86); ici(A, phare, 6.3, -0.55, VV, 0, 1.34); ici(A, coque, 8.62, -0.52, VV, 170, 0.62, 'c-marine', 'c-blanc', 'c-corail')
    for x, y in baies: ici(A, vagues, x + 0.04, -0.17, VV, 0, y - x - 0.08, 0.17, 'c-ciel', int(x * 10)); ici(A, vagues, x + 0.04, -0.29, VV, 0, y - x - 0.08, 0.25, 'c-canard', int(x * 10) + 1)
    for s, d, z, t in ((1.3, -0.5, 2.05, 24), (2.95, -0.75, 1.9, -18), (7.6, -0.6, 2.05, 30)): ici(A, mouette, s, d, z, t, 0.3, HAUT - z)
    facade(A, baies, porte, 0.42, 2.5, (3.18, 3.27), imposte=2.12, clair=0.1); drapeau(A, 'dr-baleine', 0.32, 2.95)
    A.part = 'nom'; k = 0.435; m = A.L / 2; A.lettres('PETIT GÂTEAU', m + 0.327, 2.84 - k / 2, 0.14, k, 'c-lettre', 'c-tranche', 0.2, 0.22, 'baton', 0.022); t, x, z = 0.503, m - 2.436, 2.84      # le gâteau d'`enseignes_rue.gateau`, à sa place
    for x0, x1, z0, z1 in ((-0.46, 0.46, -0.44, -0.225), (-0.46, 0.46, -0.175, -0.1), (-0.3, 0.3, -0.1, 0.2)): A.bloc(x + t * x0, x + t * x1, 0.14, 0.162, z + t * z0, z + t * z1, 'c-tranche', 'gdhb', devant='c-lettre'); A.pan(x + t * x0, x + t * x1, z + t * z0, z + t * z1, 0.162, 'c-lettre')
    C = [(x + t * 0.11 * math.cos(math.pi * i / 7), z + t * (0.31 + 0.11 * math.sin(math.pi * i / 7))) for i in range(14)]
    for i in range(14): p, q = C[i], C[(i + 1) % 14]; A.face([(x, 0.162, z + t * 0.31), (p[0], 0.162, p[1]), (q[0], 0.162, q[1])], 'c-lettre', (0, 1, 0)); A.face([(p[0], 0.14, p[1]), (q[0], 0.14, q[1]), (q[0], 0.162, q[1]), (p[0], 0.162, p[1])], 'c-tranche', (p[0] - x, 0, p[1] - z - t * 0.31))
    A.part = 'papiers'; E.affiche(A, 'papier', 4.47, 1.2, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return a_lombre(A)


# ---------------------------------------------------------------- Kikks Junior
GRIS_CLAIR, ANTHRACITE = (230, 228, 222), (44, 44, 48)
LAMPES_KIKKS = [(s, -0.3, 2.65, 0.95) for s in (0.9, 2.2, 3.5, 6.5, 7.8, 9.1)] + [(s, -1.5, 2.6, 1.15) for s in (1.0, 3.0, 5.0, 7.0, 9.0)] + [(s, -2.35, 2.7, 0.95) for s in (0.9, 3.0, 5.0, 7.0, 9.1)]
TEINTES_KIKKS = [
    ('portant-enfant', 1.1, -0.55, VV, 7, {'c-blanc': 'c-noir', 'c-corail': 'c-bordeaux', 'c-moutarde': 'c-gris', 'c-rose': 'denim', 'c-canard': 'c-nuit', 'c-lilas': 'c-gris', 'c-ciel': 'c-blanc'}),
    ('buste-enfant-salopette', 2.2, -0.55, VV, 10, {'raye': 'c-gris', 'denim': 'c-noir', 'c-corail': 'c-moutarde'}), ('buste-enfant-cire', 3.75, -0.55, VV, -12, {'c-moutarde': 'c-vert', 'denim': 'c-noir', 'c-noir': 'laiton', 'c-blanc': 'c-camel'}),
    ('buste-enfant-robe', 6.3, -0.55, VV, 12, {'c-corail': 'denim', 'c-blanc': 'c-camel'}), ('buste-enfant-cire', 7.75, -0.55, VV, 6, {'c-moutarde': 'c-noir', 'c-noir': 'laiton', 'c-blanc': 'c-gris'}), ('cube-canard', 7.05, -0.5, VV, 12, {'c-canard': 'c-noir'})]
GARNI_KIKKS = [
    ('cube-blanc', 3.1, -0.42, VV, -6), ('tennis', 3.1, -0.4, VV + 0.2, 18), ('gradin-chene', 9.25, -0.5, VV), ('pile-jeans', 9.25, -0.5, VV + 0.42, -6), ('tennis', 8.45, -0.3, VV, -24),
    ('etagere-noyer', 0.07, -1.6, SOL, 90), ('table-chene', 2.3, -1.85, SOL, -8), ('pile-mailles', 2.3, -1.85, TV, 8), ('table-chene', 6.6, -1.35, SOL), ('pile-jeans', 6.3, -1.3, TV, 6), ('pile-sombre', 6.95, -1.35, TV, -8), ('caisse', 8.6, -1.95, CV),
    ('suspension-noire', 8.0, -1.55, 2.15), ('suspension-noire', 8.9, -1.55, 2.15), ('spots', 2.2, -0.95, HAUT - 0.01), ('spots', 7.8, -0.95, HAUT - 0.01)]
PLANCHES_KIKKS = [('c-corail', 'c-blanc'), ('c-noir', 'c-moutarde'), ('c-canard', 'c-blanc'), ('c-blanc', 'c-noir')]


def kikks(a, b):
    """Bois gris très clair, store blanc au nom anthracite ; une salle moutarde aux meubles noirs, denim et kaki en vitrine, des planches à roulettes au mur."""
    A = Atelier('iksolo', a, b, {**matieres((214, 212, 206), GRIS_CLAIR, (178, 176, 170), (120, 122, 126)), 'toile': (GRIS_CLAIR, 'toile', 0.03, 0.95, 0.0, 2)}, {'c-lambrequin': (234, 235, 231, 0.95), 'c-bandeau': (214, 212, 206, 0.95), 'c-ourlet': (196, 194, 188), 'c-dessous': (206, 204, 198)}, LAMPES_KIKKS, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    l = nom(A, 'iksolo', GRIS_CLAIR, grain=0.0)      # sans grain, et le lambrequin relevé de l'écart mesuré à l'écran (201, 195, 201 contre 195, 186, 189) : la carte se voyait autour du nom (T991)
    def papier(d, l_, h): d.rectangle([0, h * 0.06, l_, h * 0.4], fill=(222, 164, 52)); [mot(d, l_ / 2, h * y, h * q, t, c, 0.17) for t, y, q, c in (('DENIM', 0.285, 0.13, ANTHRACITE), ('BLOUSONS', 0.58, 0.08, BLANC_CASSE), ('SWEATS', 0.74, 0.08, BLANC_CASSE), ('BASKETS', 0.9, 0.08, BLANC_CASSE))]
    A.tuile('papier', feuille(80, 88, ANTHRACITE, papier)); E.horaires(A, encre=ANTHRACITE); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 4.25), (5.75, 9.8)), (4.35, 5.65)
    salle(A, VE.salle, (None, 'chemises', None, None, 'costumes'), estrades=baies, comptoir=(7.6, 9.4), sol='c-gris', mur='c-moutarde', meuble='c-noyer', estrade='c-gris'); teintes(A, TEINTES_KIKKS); VE.poser(A, debout(GARNI_KIKKS))
    for i, q in enumerate(PLANCHES_KIKKS): ici(A, planche, 4.3 + 0.46 * i, -PROF + 0.07, 1.32 + 0.05 * (i % 2), 0, *q)
    ici(A, planche, 2.7, -0.74, VV + 0.01, -10, 'c-canard', 'c-moutarde'); ici(A, planche, 8.6, -0.68, VV + 0.01, 8, 'c-corail', 'c-noir'); ici(A, ballon, 7.05, -0.5, VV + 0.44)
    facade(A, baies, porte, 0.42, 2.87, (3.55, 3.64), imposte=2.2); store(A, 1.2, 3.51, 3.19, 0.44, (0.1, 2.2, 4.3, 5.7, 7.8, 9.9), 20, l)
    for i, f in enumerate(A.F):      # lambrequin clair (T962) : le ton de la carte du nom, qui n'est pas cuite (lumière 1), et des plis adoucis, sinon la carte se lit comme une étiquette collée
        n = np.array(f[1], float).reshape(-1, 3) * (0.3, 1, 1)
        if f[4] == 'store' and isinstance(f[2], str) and f[2] == 'toile' and f[0][:, 2].max() < 3.195 and n[:, 1].min() > 0.8 and abs(n[:, 2]).max() < 0.01: A.F[i] = (f[0], n / np.linalg.norm(n, axis=1)[:, None], 'c-lambrequin', 1.0 - 0.25 * float(n[:, 0].mean()), *f[4:])
    A.part = 'papiers'; E.affiche(A, 'papier', 4.82, 1.2, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return a_lombre(A)


# ---------------------------------------------------------------- Jacadit
ARDOISE, ARDOISE_NOM, BLANC_NOM = (76, 92, 106), (62, 76, 90), (246, 246, 242)
LAMPES_JACADIT = [(s, -0.3, 2.65, 0.95) for s in (0.75, 1.9, 4.5, 5.65)] + [(s, -1.5, 2.6, 1.15) for s in (0.9, 2.4, 4.0, 5.5)] + [(s, -2.35, 2.7, 0.95) for s in (0.8, 2.4, 4.0, 5.6)]
TEINTES_JACADIT = [
    ('buste-enfant-robe', 0.6, -0.52, VV, 12, {'c-corail': 'c-bordeaux'}), ('buste-enfant-robe', 4.4, -0.52, VV, 10, {'c-corail': 'c-ciel'}), ('buste-enfant-cire', 5.72, -0.54, VV, -12, {'c-moutarde': 'c-marine', 'denim': 'c-gris', 'c-noir': 'c-marine', 'c-blanc': 'laiton'}),
    ('bottines-enfant', 5.35, -0.2, VV, 14, {'c-moutarde': 'c-bordeaux'}), ('bottines-enfant', 0.95, -0.2, VV, -18, {'c-moutarde': 'c-blanc', 'c-semelle': 'c-camel'})]
GARNI_JACADIT = [
    ('gradin-chene', 5.05, -0.5, VV), ('pile-mailles', 5.05, -0.5, VV + 0.42, 6), ('chapeau-paille', 5.05, -0.5, VV + 0.64, -12),
    ('etagere-claire', 6.33, -1.5, SOL, -90), ('table-chene', 1.6, -1.75, SOL), ('pile-mailles', 1.3, -1.7, TV, -6), ('chemises-blanches', 1.85, -1.72, TV, 6), ('cabine-sable', 2.75, -PROF + 0.02, SOL), ('caisse', 4.6, -1.95, CV), ('suspension-laiton', 1.75, -1.7, 2.15), ('suspension-laiton', 4.7, -1.6, 2.15),
    ('spots', 1.35, -0.95, HAUT - 0.01), ('spots', 5.05, -0.95, HAUT - 0.01)]


def jacadit(a, b):
    """Bois ardoise, nom blanc penché en relief, la lune en drapeau ; dans la vitrine un cheval à bascule, des robes à col blanc, un caban, la lune et ses étoiles au plafond."""
    A = Atelier('jacadabra', a, b, matieres(ARDOISE, ARDOISE_NOM, (62, 74, 86), (150, 156, 160)), {'c-bandeau': (*ARDOISE_NOM, 0.95), 'c-lettre': BLANC_NOM, 'c-tranche': (168, 176, 184), 'c-fer': (70, 58, 46)}, LAMPES_JACADIT, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    def papier(d, l, h): ER.lune(d, l * 0.5, h * 0.24, h * 0.3, (222, 178, 92), (246, 242, 232)); [mot(d, l / 2, h * y, h * q, t, ARDOISE_NOM, 0.14) for t, y, q in (('NAISSANCE', 0.56, 0.075), ('ROBES', 0.71, 0.075), ('ET CABANS', 0.86, 0.075))]
    A.tuile('papier', feuille(80, 88, (246, 242, 232), papier)); E.horaires(A, encre=ARDOISE_NOM); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 2.45), (3.95, 6.2)), (2.55, 3.85)
    salle(A, VE.salle, ('niches', None, None), estrades=baies, comptoir=(4.1, 5.5), sol='chene', mur='c-rose', meuble='mur', tapis=(0.7, 2.5, -2.4, -1.15, 'c-ivoire')); teintes(A, TEINTES_JACADIT); VE.poser(A, debout(GARNI_JACADIT))
    ici(A, cheval, 1.55, -0.55, VV, 14); ici(A, mobile_lune, 1.3, -0.5, 2.18, 8, HAUT - 2.18, ((-0.42, 0.12, 0.06), (0.34, -0.1, 0.075), (0.62, 0.2, 0.05))); ici(A, mobile_lune, 5.0, -0.55, 2.26, -10, HAUT - 2.26, ((-0.5, -0.12, 0.07), (0.4, 0.06, 0.055), (0.72, -0.16, 0.07)))
    facade(A, baies, porte, 0.42, 2.87, (3.55, 3.64), caissons=2, meneaux=1, imposte=2.2, clair=0.1); drapeau(A, 'dr-lune', 0.32, 2.95, sens=1)
    i0, k, base = len(A.F), 0.462, 3.21 - 0.231; A.part = 'nom'; A.lettres('Jacadit', A.L / 2 - 0.06 * k, base, 0.14, k, 'c-lettre', 'c-tranche', 0.17, 0.14, 'main', 0.022)
    A.F[i0:] = [(P + np.outer(P[:, 2] - base, (0.24, 0, 0)), *q) for P, *q in A.F[i0:]]      # la pente de l'enseigne peinte
    A.part = 'papiers'; E.affiche(A, 'papier', 3.02, 1.2, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return a_lombre(A)


# ---------------------------------------------------------------- T971 : trois voisines d'affilée, un café, des montres, des caleçons
def chez(A, f, s, d, z, a=0, *q, **o):
    """Comme `ici`, avec les matières et les images de l'adresse : ce qu'aucune autre boutique du métier ne montre."""
    i0 = len(A.F)
    with A.dedans('objet', (s, d, z, a)): A.pal = 0; f(A, *q, **o)
    A.poses.pop()
    for i in range(i0, len(A.F)): A.de[i] = (0, None)
    fil(A, i0)
def nappe(A, P, mat, fin=1.0, part=(0, 0, 1, 1), dos=None):
    """Une étoffe tendue sur une grille de points `P[rang][colonne]`, la lumière lissée d'une maille à l'autre ; `mat` : une image (lue dans `part`) ou une couleur ; `dos` : la couleur de l'envers."""
    P = np.asarray(P, float); n, m = P.shape[0] - 1, P.shape[1] - 1; u = np.gradient(P, axis=1); v = np.gradient(P, axis=0); N = np.cross(u, v); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9; x0, y0, x1, y1 = part
    for i in range(n):
        for j in range(m):
            Q = [P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]]; k = [N[i][j], N[i][j + 1], N[i + 1][j + 1], N[i + 1][j]]; c = mat
            if mat[:2] != 'c-': X = lambda q: x0 + (x1 - x0) * q / m; Y = lambda q: y1 + (y0 - y1) * q / n; c = (mat, (X(j), Y(i + 1), X(j + 1), Y(i))); Q, k = [Q[3], Q[2], Q[1], Q[0]], [k[3], k[2], k[1], k[0]]
            A.face(Q, c, sum(k) / 4, normales=k)
            if dos: A.face([q - np.array((0, 0.004, 0)) for q in Q], dos, -sum(k) / 4)


# ---------------------------------------------------------------- Le Week-end
BRIQUE = (158, 52, 40)
RANGS_WEEK = (1.75, 3.85, 5.95)                                                     # les tables de la terrasse simple
LAMPES_WEEK = [(s, d, 1.88, 0.95) for s, d in ((1.35, -1.4), (5.75, -1.1))] + [(s, -1.5, 2.4, 0.95) for s in (0.9, 2.4, 3.85, 5.3, 6.8)] + [(s, -2.45, 2.6, 0.85) for s in (1.0, 2.9, 4.8, 6.6)] + [(s, 1.6, 2.8, 0.4) for s in (1.5, 3.85, 6.2)]
GARNI_WEEK = [
    ('cloche', 0.7, -1.85, C), ('tireuse', 1.5, -1.9, C), ('bouquet', 2.05, -1.85, C), ('bocaux', 2.55, -1.9, C), ('table-chene', 5.3, -1.3, SOL), ('gouter', 5.35, -1.3, T, 5),
    ('abat-jour', 1.35, -1.4, 1.95), ('abat-jour', 5.75, -1.1, 1.95), ('cadre', 4.9, CA.PLAT, 1.95), ('cadre', 5.75, CA.PLAT, 2.05), ('cadre', 6.6, CA.PLAT, 1.95)]


def weekend(a, b):
    """Bois rouge sombre, la longue banne brique au nom cursif, trois rangs de tables entre deux haies ; dedans, le grand comptoir de chêne à gauche, la banquette et ses cadres à droite."""
    A = Atelier('dimanche', a, b, matieres((112, 40, 32), BRIQUE, (82, 38, 32), (200, 154, 86)), {'c-bandeau': (112, 40, 32, 0.95), 'c-ourlet': (138, 44, 34), 'c-lampe': (255, 236, 200), 'c-dessous': (150, 46, 30), 'c-rotin': (150, 106, 62), 'c-marbre': (214, 208, 196, 0.35), 'c-fonte': (44, 46, 48, 0.55), 'c-bac': (40, 66, 48, 0.6)}, LAMPES_WEEK, CA.AMBIANCE, CA.CHAUD, metier=CA.palette(), **LARGE)
    l = nom(A, 'dimanche', BRIQUE); A.tuile('haie', feuillage()); A.tuile('brique', cannage((166, 54, 40), (240, 224, 196))); A.tuile('miel', cannage((206, 164, 96), (238, 222, 184))); E.horaires(A, encre=(120, 34, 30))
    def carte(d, l_, h):
        d.rectangle([l_ * 0.05, h * 0.035, l_ * 0.95, h * 0.965], outline=(246, 234, 210), width=4); mot(d, l_ / 2, h * 0.19, h * 0.1, 'BRUNCH', (250, 214, 130), 0.16); d.line([(l_ * 0.3, h * 0.27), (l_ * 0.7, h * 0.27)], fill=(250, 214, 130), width=3)
        for i, t in enumerate(('OEUFS', 'CRÊPES', 'TARTINES', 'JUS FRAIS')): mot(d, l_ / 2, h * (0.42 + 0.145 * i), h * 0.06, t, (246, 234, 210), 0.14)
    A.tuile('carte', feuille(80, 88, (74, 30, 26), carte)); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 3.1), (4.6, 7.5)), (3.2, 4.5)
    salle(A, CA.salle, comptoir=(0.35, 2.95), facade='chene', dessus='c-marbre', murs=((0.06, 3.3, 'coffee'),), ton='c-citron', lambris=('c-bleu', 1.05), sol='chene', banquettes=((4.4, 7.2),), coussins=('c-rouge', 'c-creme', 'c-bleu')); derriere_banquette(A); CA.poser(A, debout(GARNI_WEEK))
    facade(A, baies, porte, 0.42, 2.78, (3.46, 3.55), meneaux=1)
    store(A, 2.8, 3.41, 3.19, 0.44, (0.1, 1.95, 3.85, 5.75, 7.6), 16, l)
    for i in range(5): spot(A, 0.81 + 1.52 * i, 2.5, 3.41 - 0.22 * 2.35 / 2.65 - 0.04)      # les cinq lampes de la simple, aux mêmes places
    A.part = 'terrasse'; J = random.Random(11)
    for i, s in enumerate(RANGS_WEEK):
        for y in LIGNES: gueridon(A, s, y, 8); [chaise(A, s + g * (0.62 + J.uniform(-0.03, 0.04)), y + J.uniform(-0.04, 0.04), g, 'brique' if (i + (y > 1)) % 2 else 'miel', J.uniform(-0.16, 0.16)) for g in (-1, 1)]
    for s, k in ((0.35, 12), (7.35, 15)): haie(A, s, 0.12, 2.58, k)
    CA.poser(A, [('creme', RANGS_WEEK[0] + 0.05, 2.0, SOL + 0.755, 15), ('journal', RANGS_WEEK[1] - 0.06, 0.75, SOL + 0.755, -14)])
    A.part = 'papiers'; E.affiche(A, 'carte', 3.86, 1.2, 0.4, 0.44, -0.035); E.pied(A, 0, A.L)
    return a_lombre(A)


# ---------------------------------------------------------------- Rubber D
SUIE = (30, 29, 31)
VIVES = ('c-orange', 'c-turquoise', 'c-jaune', 'c-rouge', 'c-violet', 'c-vert')
LAMPES_RUBBER = [(s, -0.3, 2.55, 1.1) for s in (0.5, 1.15, 1.95)] + [(s, -1.4, 2.5, 1.1) for s in (0.7, 1.9)] + [(s, -2.35, 2.7, 0.9) for s in (0.7, 1.9)]
TEINTES_RUBBER = [('montre-sport', 0.52 + 0.2 * i, -0.3, EB + 0.08, 6 - 4 * i, {'c-marine': '+' + c}) for i, c in enumerate(VIVES[:4])] + [('montre-sport', 0.62 + 0.24 * i, -0.55, EB + 0.24, 5 - 4 * i, {'c-marine': '+' + c}) for i, c in enumerate(('c-vert', 'c-blanc', 'c-violet'))]
GARNI_RUBBER = [
    ('gradin-suede', 0.83, -0.42, EB), *BI.rangee(('montre-sobre', 'montre-verte', 'montre-claire', 'montre-acier'), 0.53, 0.2, -0.42, EB + 0.16), ('potence-1', 0.5, -1.87, BI.COMPTOIR), ('potence-2', 0.88, -1.87, BI.COMPTOIR, 6), ('pendule-3', 2.535, -1.25, 1.95, -90), ('pendule-1', 2.535, -1.95, 2.1, -90), ('orchidee', 1.25, -1.85, BI.COMPTOIR), ('suspension', 0.8, -1.8, 2.1)]


def montre_geante(A, bracelet='c-orange', h=0.98):
    """L'enseigne de la vitrine : une montre de sport haute d'un mètre, pendue de face : le bracelet de caoutchouc à godrons qui se cintre vers le fond, ses trous, son passant, la boîte et sa lunette crantée, trois poussoirs, les aiguilles en relief."""
    r, w = 0.17, 0.092; ar = lambda z: -0.16 * (abs(z) / (h / 2)) ** 2.4; la = lambda z: w * (1 - 0.22 * max(0, abs(z) - r) / (h / 2 - r))
    for g in (-1, 1):
        Z = [g * (r * 0.8 + (h / 2 - r * 0.8) * i / 9) for i in range(10)]
        nappe(A, [[(x * la(z), ar(z) - 0.012 * abs(x), z) for x in ((1, 0.55, -0.55, -1) if g > 0 else (-1, -0.55, 0.55, 1))] for z in Z], bracelet)
        for x in (-1, 1): [A.face([(x * la(p), ar(p) - 0.012, p), (x * la(q), ar(q) - 0.012, q), (x * la(q), ar(q) - 0.04, q), (x * la(p), ar(p) - 0.04, p)], bracelet, (x, 0, 0), k=0.8) for p, q in zip(Z, Z[1:])]
        for i in range(4 if g > 0 else 7):
            z = g * (r + 0.055 + 0.042 * i)
            if g > 0: d = ar(z) + 0.003; A.face([(-la(z) * 0.8, d - 0.008, z - 0.008), (la(z) * 0.8, d - 0.008, z - 0.008), (la(z) * 0.8, d - 0.008, z + 0.008), (-la(z) * 0.8, d - 0.008, z + 0.008)], 'c-noir', (0, 1, 0.1))
            else: d = ar(z - 0.004) + 0.004; A.face([(-0.026, d, z - 0.006), (0.026, d, z - 0.006), (0.026, d, z + 0.006), (-0.026, d, z + 0.006)], 'c-noir', (0, 1, -0.2))
    z = h / 2 - 0.05; A.bloc(-0.09, 0.09, ar(z) - 0.03, ar(z) + 0.014, z - 0.016, z + 0.016, 'c-acier', 'fgdhb'); [A.bloc(x - 0.002, x + 0.002, ar(z) - 0.002, ar(z) + 0.002, z, HAUT - 1.98, 'c-acier', 'fgd') for x in (-0.07, 0.07)]      # deux câbles jusqu'au plafond
    n = 24; T = [2 * math.pi * i / n for i in range(n + 1)]; P = [(r * 0.96, -0.02), (r * 1.06, 0.004), (r * 1.06, 0.03), (r * 0.98, 0.044), (r * 0.8, 0.036)]; M = ('c-acier', 'c-acier', 'c-noir', 'c-noir')
    for (a0, d0), (a1, d1), m in zip(P, P[1:], M): [A.face([(q * math.cos(x), d, q * math.sin(x)) for q, d, x in ((a0, d0, t), (a0, d0, v), (a1, d1, v), (a1, d1, t))], m, (math.cos((t + v) / 2) * (d1 - d0), a0 - a1, math.sin((t + v) / 2) * (d1 - d0))) for t, v in zip(T, T[1:])]
    for i in range(12): t = math.pi * i / 6; q, y = math.cos(t), math.sin(t); A.face([(r * (a * q - b * y), 0.0445, r * (a * y + b * q)) for a, b in ((0.86, -0.02), (0.96, -0.02), (0.96, 0.02), (0.86, 0.02))], bracelet if i % 3 == 0 else 'c-blanc', (0, 1, 0))
    e = 0.127; A.face([(-e, 0.033, -e), (e, 0.033, -e), (e, 0.033, e), (-e, 0.033, e)], ('cadran', (0, 0, 1, 1)), (0, 1, 0)); [A.face([(0, 0.031, 0), *((r * 0.82 * math.cos(x), 0.031, r * 0.82 * math.sin(x)) for x in (t, v))], 'c-noir', (0, 1, 0)) for t, v in zip(T[::2], T[2::2])]
    for t, l0, l1, ep, m in ((math.pi / 2 - 2 * math.pi * 10.15 / 12, 0.02, 0.5, 0.011, 'c-blanc'), (math.pi / 2 - 2 * math.pi * 9 / 60, 0.02, 0.72, 0.008, 'c-blanc'), (math.pi / 2 - 2 * math.pi * 36 / 60, -0.16, 0.74, 0.003, bracelet)):
        u, v = np.array((math.cos(t), math.sin(t))), np.array((-math.sin(t), math.cos(t))); q = [u * l0 * r - v * ep, u * l1 * r - v * ep * 0.6, u * l1 * r + v * ep * 0.6, u * l0 * r + v * ep]; A.face([(x, 0.04, y) for x, y in q], m, (0, 1, 0))
    for y, l in ((0.0, 0.028), (0.075, 0.02), (-0.075, 0.02)): x = math.sqrt((r * 1.05) ** 2 - y * y); A.bloc(x - 0.004, x + l, 0.004, 0.028, y - 0.016, y + 0.016, 'c-acier', 'fdhb')


def bracelets(A, teintes_, graine=1, haut=2.0, pas=0.052):
    """Les bracelets de caoutchouc à changer, à cheval sur une tringle d'acier que tiennent deux câbles : le brin percé devant, l'autre et sa boucle derrière, jamais deux pendus pareil. (0, 0, 0) : le milieu de la tringle."""
    R = random.Random(graine); n = len(teintes_); l = n * pas / 2 + 0.012; A.bloc(-l, l, -0.006, 0.006, -0.006, 0.006, 'c-acier', 'fgdhb'); [A.bloc(x - 0.0015, x + 0.0015, -0.0015, 0.0015, 0.006, HAUT - haut, 'c-acier', 'fgd') for x in (-l + 0.004, l - 0.004)]
    for i, c in enumerate(teintes_):
        x = (i - (n - 1) / 2) * pas + R.uniform(-0.004, 0.004); w = R.choice((0.015, 0.017, 0.018)); h = R.uniform(0.15, 0.19); o = R.uniform(-0.007, 0.007); a = R.uniform(0.008, 0.02)
        D = [(0.0, 0.009, 1), (0.007, 0.006, 1), (0.012 + a * 0.3, -0.05, 0.97), (0.012 + a, -h * 0.62, 0.9), (0.012 + a * 0.6, -h, 0.82)]; nappe(A, [[(x + o * -z / h + g * w * k, y, z) for g in (-1, 1)] for y, z, k in D], c)
        nappe(A, [[(x - g * w * k, -y, z * 0.8) for g in (-1, 1)] for y, z, k in D], c); A.face([(x + o - w * 0.82, 0.012 + a * 0.6, -h), (x + o + w * 0.82, 0.012 + a * 0.6, -h), (x + o + w * 0.4, 0.012 + a * 0.5, -h - 0.013), (x + o - w * 0.4, 0.012 + a * 0.5, -h - 0.013)], c, (0, 1, 0))
        for k in range(4): z = -h * (0.5 + 0.12 * k); y = np.interp(-z, (0.05, h * 0.62, h), (0.012 + a * 0.3, 0.012 + a, 0.012 + a * 0.6)) + 0.002; q = x + o * -z / h; A.face([(q - 0.004, y, z - 0.004), (q + 0.004, y, z - 0.004), (q + 0.004, y, z + 0.004), (q - 0.004, y, z + 0.004)], 'c-noir', (0, 1, 0))
        z = -h * 0.8; A.bloc(x - w * 1.15, x + w * 1.15, -0.03, -0.012, z - 0.022, z, 'c-acier', 'fgdb')


def rubber(a, b):
    """Tout noir, capitales blanches, une seule glace et la porte contre le bout ; la montre géante orange pendue au milieu, des montres de sport à bracelets vifs sur leurs gradins, une boutique blanche derrière."""
    A = Atelier('tourmaline', a, b, matieres(SUIE, SUIE, (46, 45, 48), (188, 190, 194)), {'c-bandeau': (*SUIE, 0.95), 'c-lettre': (246, 246, 242), 'c-tranche': (120, 120, 122), 'c-fer': (52, 50, 52), 'c-noir': (30, 30, 33, 0.6), 'c-blanc': (244, 244, 240), 'c-acier': (196, 200, 206, 0.3), 'c-orange': (240, 112, 24, 0.7), 'c-turquoise': (24, 168, 176, 0.7), 'c-jaune': (246, 198, 32, 0.7), 'c-rouge': (206, 34, 40, 0.7), 'c-violet': (112, 62, 158, 0.7), 'c-vert': (62, 156, 66, 0.7)}, LAMPES_RUBBER, BI.AMBIANCE, BI.CHAUD, metier=BI.palette(), **LARGE)
    def papier(d, l, h): d.rectangle([l * 0.05, h * 0.04, l * 0.95, h * 0.96], outline=(246, 246, 242), width=3); ER.cadran(d, l / 2, h * 0.3, h * 0.4, (246, 246, 242), SUIE); [mot(d, l / 2, h * y, h * q, t, c, 0.15) for t, y, q, c in (('BRACELETS', 0.63, 0.075, (246, 246, 242)), ('CAOUTCHOUC', 0.75, 0.075, (240, 132, 50)), ('PILES', 0.88, 0.075, (246, 246, 242)))]
    A.tuile('cadran', BI.cadran(2, 96)); A.tuile('papier', feuille(88, 88, SUIE, papier)); E.horaires(A, (240, 240, 236), SUIE); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 1.416),), (1.516, 2.4)
    salle(A, BI.salle, etals=baies, comptoirs=((0.25, 1.5),), style='clair', depart=2.2, cotes=False); BI.poser(A, debout(GARNI_RUBBER)); teintes(A, TEINTES_RUBBER, BI.PIECES); chez(A, montre_geante, 0.81, -0.36, 1.98)
    for i, (s, z, t) in enumerate(((0.42, 2.02, 'orange turquoise noir jaune rouge'), (1.2, 2.02, 'vert blanc violet orange noir'), (0.42, 1.52, 'rouge violet blanc vert turquoise'), (1.2, 1.52, 'jaune noir turquoise rouge orange'))): chez(A, bracelets, s, -0.44 - 0.03 * (i % 2), z, 3 * (-1) ** i, ['c-' + q for q in t.split()], 11 + i, z)
    facade(A, baies, porte, 0.7, 2.78, (3.46, 3.55), caissons=2, meneaux=1); enseigne(A, 'tourmaline', 0.2, 2.78); drapeau(A, 'dr-cadran', 0.32, 2.95, sens=1)
    A.part = 'papiers'; E.affiche(A, 'papier', 1.99, 1.22, 0.3, 0.3, -0.035); E.pied(A, 0, A.L)
    return a_lombre(A)


# ---------------------------------------------------------------- Arthus
GRENAT, CREME = (126, 34, 34), (246, 234, 210)
VV, TV, CV = VE.VITRINE, VE.TABLE, VE.COMPTOIR
MOTIFS = ('ancres', 'pois', 'raies', 'carreaux', 'coeurs', 'citrons', 'voiliers', 'etoiles')
LAMPES_ARTHUS = [(s, -0.3, 2.6, 1.0) for s in (0.58, 3.2, 4.6, 6.0, 7.2)] + [(s, -1.5, 2.6, 1.1) for s in (1.2, 3.0, 4.8, 6.6)] + [(s, -2.35, 2.7, 0.95) for s in (0.9, 2.7, 4.6, 6.6)]
GARNI_ARTHUS = [
    ('cube-blanc', 3.85, -0.5, VV, 6), ('cube-blanc', 5.75, -0.52, VV, -5), ('table-blanche', 5.0, -1.75, SOL, 4), ('cabine-corail', 6.95, -2.98, SOL), ('pouf-terre', 6.1, -2.1, SOL), ('caisse', 3.4, -1.95, CV), ('sacs-papier', 2.75, -1.92, CV, 8), ('miroir', 0.5, -2.6, SOL, 10),
    ('suspension-corail', 2.9, -1.6, 2.15), ('suspension-corail', 5.0, -1.6, 2.15), ('spots', 3.6, -0.95, HAUT - 0.01), ('spots', 6.2, -0.95, HAUT - 0.01)]


def motif(nom_, n=96):
    """Un coton imprimé, 45 cm de côté : un dessin repris en quinconce, chaque fois un peu tourné, sur un fond qui n'est jamais tout à fait uni."""
    fond, c, c2 = {'ancres': ((34, 54, 104), (244, 236, 216), None), 'pois': ((190, 34, 40), (250, 244, 232), None), 'raies': ((240, 236, 224), (52, 98, 168), (196, 44, 46)), 'carreaux': ((40, 104, 78), (24, 48, 60), (232, 200, 92)),
                   'coeurs': ((242, 190, 196), (196, 32, 56), None), 'citrons': ((34, 134, 142), (250, 212, 60), (78, 152, 66)), 'voiliers': ((150, 194, 222), (250, 248, 240), (196, 44, 46)), 'etoiles': ((36, 34, 46), (246, 200, 70), None)}[nom_]
    q = n * 4; im = Image.new('RGB', (q, q), fond); d = ImageDraw.Draw(im); R = random.Random(len(nom_) + ord(nom_[0]))
    if nom_ == 'raies':
        for i in range(12): x = q * i / 12; d.rectangle([x, 0, x + q * 0.036, q], fill=c); d.rectangle([x + q * 0.054, 0, x + q * 0.062, q], fill=c2)
    elif nom_ == 'carreaux':
        v = np.asarray(im, float).copy(); x = np.arange(q) * 6 / q % 1; b = (x < 0.42).astype(float); f = ((x > 0.68) & (x < 0.74)).astype(float); t = (b[:, None] + b[None]) / 2; v = v * (1 - 0.75 * t[..., None]) + np.array(c) * 0.75 * t[..., None]; t = np.maximum(f[:, None], f[None]) * 0.8; v = v * (1 - t[..., None]) + np.array(c2) * t[..., None]; im = Image.fromarray(np.uint8(v))
    else:
        p = q / 5
        for i in range(-1, 7):
            for j in range(-1, 7):
                x, y, a, r = (i + 0.5 * (j % 2)) * p + R.uniform(-3, 3), j * p * 0.9 + R.uniform(-3, 3), R.uniform(-0.35, 0.35), p * 0.34; k, s = math.cos(a), math.sin(a); T = lambda *P: [(x + r * (u * k - v * s), y + r * (u * s + v * k)) for u, v in P]; e = max(3, round(r * 0.24))
                if nom_ == 'pois': d.ellipse([x - r * 0.62, y - r * 0.62, x + r * 0.62, y + r * 0.62], fill=c)
                elif nom_ == 'ancres': d.line(T((0, -0.7), (0, 0.9)), fill=c, width=e); d.line(T((-0.45, -0.35), (0.45, -0.35)), fill=c, width=e); d.line(T((-0.8, 0.25), (-0.5, 0.75), (0, 0.95), (0.5, 0.75), (0.8, 0.25)), fill=c, width=e, joint='curve'); u, v = T((0, -0.85))[0]; d.ellipse([u - r * 0.24, v - r * 0.24, u + r * 0.24, v + r * 0.24], outline=c, width=e // 2 + 1)
                elif nom_ == 'coeurs': d.polygon(T((0, 0.85), (-0.8, -0.05), (-0.75, -0.55), (-0.38, -0.7), (0, -0.35), (0.38, -0.7), (0.75, -0.55), (0.8, -0.05)), fill=c)
                elif nom_ == 'citrons': d.polygon(T((-0.95, 0), (-0.6, -0.45), (0, -0.6), (0.6, -0.45), (0.95, 0), (0.6, 0.45), (0, 0.6), (-0.6, 0.45)), fill=c); d.polygon(T((0.2, -0.6), (0.55, -1.1), (0.95, -0.85), (0.6, -0.5)), fill=c2)
                elif nom_ == 'voiliers': d.polygon(T((-0.8, 0.45), (0.8, 0.45), (0.5, 0.85), (-0.5, 0.85)), fill=c2); d.polygon(T((-0.05, -0.95), (-0.05, 0.3), (-0.7, 0.3)), fill=c); d.polygon(T((0.1, -0.7), (0.1, 0.3), (0.65, 0.3)), fill=c)
                else: d.polygon(T(*[(m * math.cos(math.pi * (g / 5 - 0.5)), m * math.sin(math.pi * (g / 5 - 0.5))) for g in range(10) for m in ((0.95, 0.42)[g % 2],)]), fill=c)
    v = Atelier.image(im.resize((n, n), Image.LANCZOS)); return v * (1 + 0.07 * bruit(n, n, (4, 9), 3))[..., None]
def calecon(A, tissu, ceinture='c-creme', graine=1, pinces=True):
    """Un caleçon de coton pendu par la taille, 41 cm : ceinture froncée, ventre bombé, plis qui tombent dans les deux jambes, la patte et ses boutons, l'envers dans l'ombre. (0, 0, 0) : le milieu de la ceinture."""
    R = random.Random(graine); f0, f1 = R.uniform(0, 6), R.uniform(0, 6); U = np.linspace(-1, 1, 9); pli = lambda u, z: 0.012 * min(1, -z / 0.2) * math.sin(7 * u + f0) + 0.005 * math.sin(13 * u + f1)
    def pt(u, z, w, p): return (w * math.sin(u * 1.25) / math.sin(1.25), p * math.cos(u * math.pi / 2) + pli(u, z), z)
    H = [pt(u, 0.0, 0.158, 0.05) for u in U]; B = [pt(u, -0.034, 0.163, 0.056) for u in U]; C1 = [pt(u, -0.13, 0.186, 0.074) for u in U]; C2 = [pt(u, -0.225, 0.202, 0.072) for u in U]; y = lambda z: 1 + z / 0.42
    nappe(A, [H, B], ceinture); nappe(A, [B, C1, C2], tissu, part=(0, y(-0.225), 1, y(-0.034)))
    for g, I in ((-1, range(0, 5)), (1, range(4, 9))):
        o = R.uniform(-0.008, 0.008); bas = lambda q, z, x0, x1, p: (g * (x0 + (x1 - x0) * (q if g > 0 else 1 - q)) + o * (z < -0.4), p * math.sin(math.pi * (0.12 + 0.76 * q)) + 0.008 * math.sin(9 * q + f1), z + (0.006 * math.sin(6 * q + f0) if z < -0.4 else 0))
        nappe(A, [[C2[i] for i in I], [bas(k / 4, -0.32, 0.016, 0.214, 0.066) for k in range(5)], [bas(k / 4, -0.41, 0.03, 0.226, 0.06) for k in range(5)]], tissu, part=(0 if g < 0 else 0.5, 0, 0.5 if g < 0 else 1, y(-0.225)))
        A.face([(g * 0.0, -0.01, -0.225), (g * 0.202, -0.01, -0.225), (g * 0.226, -0.004, -0.41), (g * 0.03, -0.004, -0.41)], (tissu, (0, 0, 0.5, 0.45)), (0, -1, 0)); A.face([(g * 0.0, -0.008, -0.225), (g * 0.202, -0.008, -0.225), (g * 0.226, -0.002, -0.41), (g * 0.03, -0.002, -0.41)], 'c-envers', (0, 1, 0))
    A.face([(-0.202, -0.01, -0.225), (0.202, -0.01, -0.225), (0.158, -0.004, 0), (-0.158, -0.004, 0)], (tissu, (0, 0.45, 1, 1)), (0, -1, 0)); A.face([(-0.17, -0.007, -0.07), (0.17, -0.007, -0.07), (0.158, -0.002, 0), (-0.158, -0.002, 0)], 'c-envers', (0, 1, 0))
    p = lambda z, k: (0.012 + 0.012 * k, np.interp(z, (-0.225, -0.13, -0.034), (0.072, 0.074, 0.056)) + pli(0, z) + 0.004, z); A.face([p(-0.2, -1), p(-0.2, 1), p(-0.04, 1), p(-0.04, -1)], (tissu, (0.3, 0.3, 0.36, 0.7)), (0.3, 1, 0)); [A.face([(0.012 + a, p(z, 0)[1] + 0.003, z + b) for a, b in ((-0.007, -0.007), (0.007, -0.007), (0.007, 0.007), (-0.007, 0.007))], 'c-creme', (0, 1, 0)) for z in (-0.08, -0.14)]
    if pinces: [A.bloc(g * 0.115 - 0.006, g * 0.115 + 0.006, 0.008, 0.042, -0.035, 0.045, 'c-bois', 'fgdh') for g in (-1, 1)]
def bassin(A, tissu, ceinture='c-creme'):
    """Une demi-silhouette sur son pied de laiton, de la taille aux cuisses, son caleçon enfilé."""
    def anneau(z, w, p, x=0.0, y=0.0, n=12, f=0.0): return [(x + w * math.sin(t), y - p * math.cos(t) * (1 + f * math.sin(5 * t)), z) for t in (2 * math.pi * i / n for i in range(n + 1))]
    def etoffe(S, mat, moitie=True):
        n = (len(S[0]) - 1) // 2
        for k in (0, 1): nappe(A, [r[::-1][n * k:n * k + n + 1] for r in S], mat)
    A.tour(0, 0, 0, [(0.13, 0), (0.125, 0.014), (0.012, 0.022)], 'metal', 12); A.tour(0, 0, 0.02, [(0.011, 0), (0.011, 0.42)], 'metal', 6)
    etoffe([anneau(0.9, 0.128, 0.088), anneau(0.8, 0.13, 0.092), anneau(0.71, 0.142, 0.1)], 'c-peau'); A.face([(-0.1, -0.06, 0.9), (0.1, -0.06, 0.9), (0.1, 0.06, 0.9), (-0.1, 0.06, 0.9)], 'c-peau', (0, 0, 1))
    etoffe([anneau(0.74, 0.147, 0.106), anneau(0.705, 0.15, 0.108)], ceinture); etoffe([anneau(0.705, 0.15, 0.108), anneau(0.6, 0.18, 0.128, f=0.02), anneau(0.49, 0.192, 0.13, f=0.03)], tissu)
    for g in (-1, 1): etoffe([anneau(0.52, 0.098, 0.112, g * 0.094, n=10), anneau(0.4, 0.105, 0.112, g * 0.106, n=10, f=0.05), anneau(0.31, 0.112, 0.115, g * 0.112, n=10, f=0.08)], tissu); etoffe([anneau(0.33, 0.08, 0.082, g * 0.108, n=8), anneau(0.2, 0.07, 0.074, g * 0.108, n=8)], 'c-peau')
def plies(A, tissus, graine=1):
    """Des caleçons pliés en pile, de travers, le pli rond vers la rue."""
    R = random.Random(graine); z = 0.0
    for t in tissus:
        h, w, q, a, x = R.uniform(0.026, 0.036), R.uniform(0.112, 0.124), R.uniform(0.09, 0.102), R.uniform(-0.12, 0.12), R.uniform(-0.01, 0.01); c, s = math.cos(a), math.sin(a); T = lambda u, v, k: (x + u * c - v * s, u * s + v * c, z + k); o = R.uniform(0, 0.4)
        V = [(-q, h), (q - 0.018, h + 0.002), (q + 0.004, h * 0.7), (q + 0.004, h * 0.3), (q - 0.01, 0.0)]; Y = (1.0, 0.5, 0.42, 0.36, 0.3)
        for i in range(4): nappe(A, [[T(-w, *V[i]), T(w, *V[i])], [T(-w, *V[i + 1]), T(w, *V[i + 1])]], t, part=(o, Y[i + 1], o + 0.55, Y[i]))
        for g in (-1, 1): A.face([T(g * w, -q, 0), T(g * w, q - 0.01, 0), T(g * w, q - 0.01, h), T(g * w, -q, h)], (t, (o, 0.3, o + 0.45, 0.38)), (g, 0, 0))
        z += h
def corde(A, a, b, z, d, liste, creux=0.05, graine=1):
    """Une corde à linge entre deux poteaux, qui plie sous ce qu'elle porte : [(s, tissu, ceinture)]."""
    R = random.Random(graine); f = lambda s: z - creux * (1 - ((s - (a + b) / 2) / ((b - a) / 2)) ** 2); S = [a + (b - a) * i / 14 for i in range(15)]; A.part = 'corde'
    for s, t in zip(S, S[1:]): A.face([(s, d, f(s) - 0.005), (t, d, f(t) - 0.005), (t, d, f(t) + 0.005), (s, d, f(s) + 0.005)], 'c-corde', (0, 1, 0)); A.face([(s, d - 0.005, f(s) + 0.004), (t, d - 0.005, f(t) + 0.004), (t, d + 0.005, f(t) + 0.004), (s, d + 0.005, f(s) + 0.004)], 'c-corde', (0, 0, 1))
    for i, (s, t, c) in enumerate(liste): chez(A, calecon, s, d - 0.02, f(s) - 0.005, R.uniform(-9, 9), t, c, graine * 20 + i)


def arthus(a, b):
    """Bois grenat du sol à la corniche, grandes capitales crème, la porte entre une petite glace et une très grande ; une corde à linge de caleçons imprimés d'un bout à l'autre, des demi-silhouettes et des piles dessous."""
    A = Atelier('artus', a, b, matieres(GRENAT, GRENAT, (92, 30, 30), (206, 172, 112)), {'c-bandeau': (*GRENAT, 0.95), 'c-lettre': CREME, 'c-tranche': (170, 140, 100), 'c-fer': (70, 40, 38), 'c-creme': (244, 236, 218), 'c-rouge': (190, 36, 42), 'c-nuit': (34, 50, 92), 'c-envers': (150, 140, 128), 'c-peau': (226, 214, 196, 0.6), 'c-bois': (206, 164, 108), 'c-corde': (222, 204, 166)}, LAMPES_ARTHUS, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    def papier(d, l, h): d.rectangle([l * 0.05, h * 0.04, l * 0.95, h * 0.96], outline=GRENAT, width=3); [mot(d, l / 2, h * y, h * q, t, GRENAT, 0.15) for t, y, q in (('CALEÇONS', 0.3, 0.1), ('PYJAMAS', 0.52, 0.09), ('ET ROBES', 0.7, 0.07), ('DE CHAMBRE', 0.84, 0.07))]
    for m in MOTIFS: A.tuile(m, motif(m))
    A.tuile('papier', feuille(80, 88, (246, 238, 222), papier)); E.horaires(A, encre=GRENAT); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 0.954), (2.454, 7.6)), (1.054, 2.354)
    salle(A, VE.salle, ('niches', 'chemises', None, None), estrades=baies, comptoir=(2.5, 4.1), sol='chene', mur='c-ivoire', meuble='c-noyer', tapis=(4.4, 7.4, -2.5, -1.1, 'c-bordeaux')); VE.poser(A, debout(GARNI_ARTHUS))
    A.part = 'poteaux'; [A.tour(s, -0.62, VV, [(0.024, 0), (0.02, 1.86)], 'bois', 8) for s in (2.56, 7.5, 0.26, 0.9)]
    K = (('ancres', 'c-creme'), ('coeurs', 'c-rouge'), ('carreaux', 'c-creme'), ('citrons', 'c-nuit'), ('pois', 'c-creme'), ('voiliers', 'c-rouge'), ('raies', 'c-nuit'), ('etoiles', 'c-rouge'), ('coeurs', 'c-creme'))
    corde(A, 2.56, 7.5, 2.14, -0.62, [(2.98 + 0.512 * i + 0.02 * (-1) ** i, *k) for i, k in enumerate(K)], 0.09, 1); corde(A, 0.26, 0.9, 2.1, -0.62, [(0.58, 'pois', 'c-nuit')], 0.02, 2)
    for s, d, t, c, g in ((3.05, -0.42, 'raies', 'c-rouge', 12), (4.75, -0.44, 'pois', 'c-creme', -8), (6.75, -0.42, 'ancres', 'c-rouge', -14), (0.56, -0.42, 'citrons', 'c-creme', 10)): chez(A, bassin, s, d, VV, g, t, c)
    for s, d, z, a_, t, g in ((3.72, -0.44, VV + 0.2, 8, ('etoiles', 'voiliers', 'pois', 'carreaux'), 3), (4.0, -0.5, VV + 0.2, -10, ('coeurs', 'raies', 'ancres'), 4), (5.62, -0.46, VV + 0.2, 6, ('citrons', 'ancres', 'coeurs'), 5), (5.9, -0.52, VV + 0.2, -8, ('raies', 'carreaux', 'etoiles', 'voiliers'), 6),
                             (3.6, -0.2, VV, 14, ('carreaux', 'citrons'), 7), (5.35, -0.2, VV, -12, ('voiliers', 'etoiles'), 8), (7.25, -0.35, VV, -10, ('coeurs', 'pois', 'raies'), 9), (4.75, -1.72, TV + 0.012, 6, ('ancres', 'pois', 'citrons', 'coeurs'), 10), (5.1, -1.75, TV + 0.012, -6, ('carreaux', 'voiliers', 'raies'), 11)): chez(A, plies, s, d, z, a_, t, g)
    facade(A, baies, porte, 0.42, 2.69, (3.37, 3.46), caissons=3, meneaux=2); enseigne(A, 'artus', 0.435, 2.69); drapeau(A, 'dr-artus', 0.32, 2.95, sens=1)
    A.part = 'papiers'; E.affiche(A, 'papier', 1.5, 1.22, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return a_lombre(A)


# ---------------------------------------------------------------- T991 : trois voisines qui habillent, chacune la sienne : la nuit rose, la soie noire, les fleurs
def tissu(A, P, mat, q=4, r=3, u0=0, v0=0, dos=None):
    """`nappe` pour un imprimé qui se répète (sa tuile est périodique) : une tuile couvre `q` colonnes et `r` rangs. Il se resserre où l'étoffe se fronce et ne montre aucun raccord."""
    if mat[:2] == 'c-': return nappe(A, P, mat, dos=dos)
    P = np.asarray(P, float); N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    for i in range(P.shape[0] - 1):
        for j in range(P.shape[1] - 1):
            I = ((i + 1, j), (i + 1, j + 1), (i, j + 1), (i, j)); u, v = (j + u0) % q, (i + v0) % r; k = [N[a] for a in I]; A.face([P[a] for a in I], (mat, (u / q, 1 - (v + 1) / r, (u + 1) / q, 1 - v / r)), sum(k) / 4, normales=k)
            if dos: A.face([P[a] - 0.004 * N[a] for a in I], dos, -sum(k) / 4)
def tuyau(pts, rayons, n=8, plat=1.0):
    """La grille d'une manche ou d'un pli rond autour d'un tracé, à tendre par `tissu`."""
    P = [np.array(p, float) for p in pts]; m = len(P); a = None; S = []
    for i in range(m):
        w = P[min(m - 1, i + 1)] - P[max(0, i - 1)]; w /= np.linalg.norm(w); a = np.cross(w, (0, 1, 0)) if a is None else a - w * (a @ w); a = a / np.linalg.norm(a); b = np.cross(w, a); r = rayons if np.isscalar(rayons) else rayons[i]
        S.append([P[i] + r * (a * math.cos(t) + b * plat * math.sin(t)) for t in (2 * math.pi * j / n for j in range(n + 1))])
    return S
def jamais_vues(A):
    """Ôte des objets de l'adresse les faces qu'aucun œil de la rue ne voit (`commun/caches.c`, comme les places) : le dos des robes et des bustes, l'envers des boîtes, ce qu'un pli recouvre. Aucune face vue n'est touchée."""
    import tempfile
    a_nous = {i for i, (F, (pal, pose)) in enumerate(zip(A.F, A.de)) if pal == 0 and F[4] in ('objet', 'guirlande')}
    T, de = [], []
    for i, F in enumerate(A.F): P = F[0]; q = [P[[0, 1, 2]]] + ([P[[0, 2, 3]]] if len(P) == 4 else []); T += q; de += [i] * len(q)
    yeux = [(s, d, z) for d, pas in ((0.4, 0.35), (0.9, 0.5), (1.8, 0.9), (3.5, 1.4), (8.0, 2.5)) for s in np.arange(-1.6 * d - 1, A.L + 1.6 * d + 1.01, pas) for z in (0.6, 1.25, 1.9, 2.8, 4.2)]
    with tempfile.TemporaryDirectory() as d: vu = CACHES.dessiner(d, 'caches', np.array(T, '<f4'), np.array(yeux, '<f4'), np.array([i not in a_nous for i in de]), ('-DPOINTS', '-DR=640'))
    vus = {de[k] for k in np.nonzero(vu)[0]}; return a_nous - vus
def allege(A):
    """La boutique sans ses faces `jamais_vues` ; la lumière est cuite avant, avec les objets entiers : l'image est la même."""
    solide = A.solide; ote = []
    def sans(faces, *q):
        if not ote: ote.append(jamais_vues(A) | {i for i, F in enumerate(A.F) if F[0][:, 1].min() > -0.1 and F[0][:, 1].max() < -0.06 and F[0][:, 2].min() > 2.6 and np.ptp(F[0][:, 1]) < 1e-3 and F[1][0][1] < 0})      # l'envers seul (T1010 : le panneau de `facade` contre le ciel, au même endroit, regarde la rue) ; l'envers du mur au-dessus des glaces ne regarde que la pièce : le jeu ne le montre jamais, la photo de la devanture simple le prenait pour un linteau
        return solide([i for i in faces if i not in ote[0]], *q)
    A.solide = sans; return A
CORPS = np.array([(1.5, 0.056, 0.056), (1.462, 0.1, 0.066), (1.42, 0.168, 0.084), (1.36, 0.176, 0.102), (1.27, 0.166, 0.122), (1.2, 0.148, 0.11), (1.08, 0.12, 0.09), (0.98, 0.15, 0.112), (0.88, 0.178, 0.13), (0.78, 0.182, 0.132)])[::-1]      # un buste de femme : (hauteur, demi-largeur, demi-épaisseur)
def peau_corps(t, z, o=0.0):
    """Le point du buste à l'angle `t` (0 : devant) et à la hauteur `z`, `o` au-dessus de la peau."""
    x, y = (np.interp(z, CORPS[:, 0], CORPS[:, i]) + o for i in (1, 2)); s, c = math.sin(t), math.cos(t); return (x * math.copysign(abs(s) ** 0.86, s), y * math.copysign(abs(c) ** 0.86, c) + (0.012 if z > 1.1 else 0) * max(0, c), z)
def TOUR(n):
    """Le tour d'un corps en `n` pans, serrés devant et sur les flancs, plus larges dans le dos (100 degrés tournés vers la pièce) : -pi au milieu du dos, 0 devant."""
    k = max(1, round(n / 12)); f = 2.27; return [-math.pi + (math.pi - f) * j / k for j in range(k)] + [-f + 2 * f * j / (n - 2 * k) for j in range(n - 2 * k + 1)] + [f + (math.pi - f) * (j + 1) / k for j in range(k)]
def sur_corps(x, z, o=0.0):
    """Le point du devant du buste à l'abscisse `x` et à la hauteur `z`, `o` au-dessus de la peau : ce qu'on y pose ne s'enfonce pas (T1010)."""
    return peau_corps(math.asin(min(1.0, abs(x) / (np.interp(z, CORPS[:, 0], CORPS[:, 1]) + o)) ** (1 / 0.86)) * (1 if x >= 0 else -1), z, o)[1]
def ruban_corps(A, P, w, mat, o):
    """Un ruban large de `w` qui suit le tracé `P` [(x, z)] sur le devant du buste, ses deux bords posés sur le tissu."""
    P = [np.array(p, float) for p in P]; L = []
    for i in range(len(P)): v = P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]; c = np.array((v[1], -v[0])) / np.linalg.norm(v) * w / 2; L.append([(x, sur_corps(x, z, o), z) for x, z in (P[i] - c, P[i] + c)])
    nappe(A, L[::-1] if P[0][1] < P[-1][1] else [q[::-1] for q in L], mat)
def ceinture(A, mat, z0, z1, o, jupe_, n=14, e=0.008):
    """Une ceinture qui épouse la taille : en haut le corsage posé à `o` du corps, en bas la jupe, dont `jupe_` donne les deux premiers rangs. Ronde sur un corps ovale, elle flottait devant et s'enfonçait en dents sur les côtés (T1010)."""
    (za, xa, ya), (zb, xb, yb) = (q[:3] for q in jupe_); k = (za - z0) / (za - zb); x, y = xa + (xb - xa) * k + e, ya + (yb - ya) * k + e
    nappe(A, [[peau_corps(t, z1, o + e) for t in TOUR(n)], [(x * math.copysign(abs(math.sin(t)) ** 0.86, math.sin(t)), y * math.copysign(abs(math.cos(t)) ** 0.86, math.cos(t)) + 0.012 * max(0, math.cos(t)), z0) for t in TOUR(n)]], mat)
def torse(A, mat='c-peau', bas=1.2, cou=True, vetu=False):
    """Le buste nu d'une couturière, d'un seul ton, sans tête : ce que l'encolure laisse voir. `vetu` : rentré là où un corsage le couvre, épaules et buste ; l'étoffe, tendue plus droit que lui, le laissait percer (T1010)."""
    k = lambda z, t: 1.0 if not vetu else {1.42: 0.7, 1.36: 0.9}.get(z, 1.0) if z > 1.3 and abs(math.sin(t)) > 0.7 else 0.95 if z < 1.3 else 1.0
    Z = [z for z in (1.5, 1.462, 1.42, 1.36, 1.27, 1.2) if z >= bas]; nappe(A, [[(x * k(z, t), y * k(z, t), z) for t in TOUR(10) for x, y, _ in (peau_corps(t, z),)] for z in Z], mat)
    if cou: A.tour(0, 0, 1.5, [(0.054, 0), (0.05, 0.05), (0.052, 0.056), (0.0, 0.062)], 'c-bois', 10)
def haut_robe(A, mat, col=1.42, creux=0.12, dos=1.4, taille=1.08, n=14, q=4, r=3, o=0.007, serre=1.4, aisselle=0.0):
    """Le corsage : son encolure plonge devant de `creux` (d'autant plus étroite que `serre` est grand), le reste suit le buste jusqu'à la taille."""
    haut = lambda t: (col if math.cos(t) > 0 else dos) - creux * max(0.0, math.cos(t)) ** serre - aisselle * abs(math.sin(t)) ** 4
    tissu(A, [[peau_corps(t, haut(t) * (1 - i / 3) + taille * i / 3, o + 0.004 * (i == 1)) for t in TOUR(n)] for i in range(4)], mat, q, r); return haut
def jupe(A, mat, rangs, n=20, q=4, r=1, graine=1, dos=None, v0=0):
    """Une jupe : `rangs` [(hauteur, demi-largeur, demi-épaisseur, plis, ourlet qui danse)] ; les plis, inégaux, s'ouvrent vers le bas."""
    R = random.Random(graine); F = [(1 if j % 2 else -1) * R.uniform(0.5, 1.3) for j in range(n)]; f = [R.uniform(-1, 1) for _ in range(n)]; P = []
    for z, x, y, p, o in rangs: P.append([(x * (1 + p * F[j % n]) * math.sin(t), y * (1 + p * F[j % n]) * math.cos(t), z + o * f[j % n]) for j, t in enumerate(TOUR(n))])
    tissu(A, P, mat, q, r, v0=v0, dos=dos)
def bande(A, P, w, mat, n=(0, 1, 0)):
    """Un ruban plat qui suit un tracé, large de `w`, posé dans le plan de l'étoffe."""
    P = [np.array(p, float) for p in P]; L = []
    for i in range(len(P)): v = P[min(len(P) - 1, i + 1)] - P[max(0, i - 1)]; c = np.cross(v, n); c /= np.linalg.norm(c) + 1e-9; L.append((P[i] - c * w / 2, P[i] + c * w / 2))
    for (a, b), (c, d) in zip(L, L[1:]): A.face([a, b, d, c], mat, n)
def noeud(A, w, mat, fonce, h=None, queue=0.55, m=10, n=7, graine=1, coeur=None):
    """Un nœud de satin large de `w` : deux coques bombées qui reviennent derrière, des plis qui rayonnent du cœur, deux pans fendus qui ondulent. (0, 0, 0) : le cœur."""
    R = random.Random(graine); L = w / 2; h = h or w * 0.27; D = w * 0.12; V = np.linspace(-1, 1, n + 1)
    for g in (-1, 1):
        f0, k = R.uniform(0, 6), R.uniform(0.93, 1.05); G = []
        for i in range(m + 1):
            p = 2 * i / m; x = L * k * (1 - math.cos(math.pi * p)) / 2; e = min(1.0, max(0.0, x / L)); y = D * math.sin(math.pi * p) * (1 if p < 1 else 0.7); H = w * 0.055 + (h - w * 0.055) * e ** 0.75
            G.append([(g * (x - 0.05 * L * v * v * e), y * (1 - 0.35 * v * v) + w * 0.017 * math.sin(5.2 * v + f0) * (1 - e) ** 0.6 * (y > 0), H * v * (1 if v > 0 else 1.12) - 0.07 * w * e * e + w * 0.012 * math.sin(3 * v + f0) * e) for v in V[::g]])
        nappe(A, G[:m // 2 + 1], mat); nappe(A, G[m // 2:], mat); nappe(A, [r[::-1] for r in G[m // 2:]], fonce)
        b, o = R.uniform(0.32, 0.42) * w * 0.5, R.uniform(0, 6); l = queue * w * R.uniform(0.92, 1.08); ww = w * 0.075; Q = []
        for i in range(m // 2 + 1):
            t = i / (m // 2); Q.append([(g * (0.02 * w + b * t ** 0.8) + (ww * (0.6 + 0.9 * t)) * v, -0.02 * w + 0.028 * w * math.sin(5 * t + o) + 0.012 * w * math.sin(4 * v + o), -l * t + (w * 0.06 * (1 - 1.6 * abs(v)) if t == 1 else 0)) for v in (-1, -0.5, 0, 0.5, 1)])
        nappe(A, Q, mat, dos=fonce if w > 0.5 else None)
    c = w * 0.055; nappe(A, [[(c * 1.15 * math.sin(t), D * 0.75 + c * 0.9 * math.cos(t) * (1 - 0.25 * z * z) - c * 0.4, z * c * 1.3) for t in np.linspace(-1.75, 1.75, max(4, n))] for z in ((1, 0.5, -0.5, -1) if w > 0.5 else (1, -1))], coeur or mat)
def pied_laiton(A, h, r=0.14):
    """Le pied rond d'un buste et sa tige."""
    A.tour(0, 0, 0, [(r, 0), (r * 0.97, 0.012), (0.016, 0.024)], 'metal', 12); A.tour(0, 0, 0.02, [(0.011, 0), (0.011, h)], 'metal', 6)
def bretelles(A, mat, haut, t=0.62, w=0.011):
    """Deux bretelles fines, de l'encolure au dos, posées sur l'épaule."""
    for g in (-1, 1):
        x0, _, z0 = peau_corps(g * t, haut(g * t)); x = g * 0.1; Z = [z for z in (1.36, 1.42, 1.442, 1.455) if z > z0 + 0.02]; f = lambda z: x0 + (x - x0) * min(1, (z - z0) / (1.42 - z0))
        D = [[(f(z) + q * w / 2, sur_corps(f(z) + q * w / 2, z, 0.012 if z == z0 else 0.007), z) for q in (-1, 1)] for z in (z0, *Z)]; crete = [(x + q * w / 2, 0.0, 1.474) for q in (-1, 1)]
        nappe(A, [[(X, -0.95 * Y, z) for X, Y, z in D[k]] for k in (-3, -1)] + [crete] + D[::-1], mat)
def nuisette(A, satin, dentelle, bas=0.62, graine=1, creux=0.1, laine=None):
    """Une chemise de nuit de satin sur un buste de couturière et son pied de laiton : bretelles fines, haut et ourlet de dentelle, plis tombants ; `laine` : le ton du gilet jeté sur les épaules."""
    pied_laiton(A, 0.8); torse(A); h = haut_robe(A, satin, 1.335, creux, 1.26, 1.06, serre=1.0, aisselle=0.03); bretelles(A, satin, h)
    tissu(A, [[peau_corps(t, h(t) + 0.012 * (j % 2) - k, 0.011) for j, t in enumerate(TOUR(14))] for k in (0.0, 0.062)], dentelle, 4, 1)
    e = lambda z: (1.06 - z); jupe(A, satin, [(1.065, 0.13, 0.1, 0.0, 0), (0.92, 0.18, 0.137, 0.015, 0), (0.78, 0.2, 0.152, 0.05, 0), (bas + 0.055, 0.2 + 0.1 * e(bas), 0.152 + 0.1 * e(bas), 0.1, 0.004)], 20, graine=graine); jupe(A, dentelle, [(bas + 0.06, 0.203 + 0.1 * e(bas), 0.155 + 0.1 * e(bas), 0.1, 0.004), (bas, 0.21 + 0.11 * e(bas), 0.16 + 0.11 * e(bas), 0.115, 0.006)], 20, 4, 1, graine=graine)
    if laine: [tissu(A, tuyau([(g * 0.03, -0.075, 1.5), (g * 0.13, -0.02, 1.47), (g * 0.205, 0.01, 1.36), (g * 0.235, 0.03, 1.16), (g * 0.215, 0.075, 0.96)], (0.03, 0.05, 0.062, 0.058, 0.05), 8), laine) for g in (-1, 1)]
def peignoir(A, satin, revers, manche='c-peau', bas=0.42, graine=1):
    """Un déshabillé de satin croisé sur son buste : col châle d'un autre ton, ceinture nouée, manches larges qui tombent."""
    J = [(1.065, 0.137, 0.107, 0.0, 0), (0.92, 0.19, 0.146, 0.02, 0)]; pied_laiton(A, 0.8); torse(A, vetu=True); haut_robe(A, satin, 1.47, 0.26, 1.48, 1.06, serre=5, n=18, o=0.014); jupe(A, satin, [*J, (0.72, 0.215, 0.165, 0.05, 0), (bas, 0.262, 0.21, 0.1, 0.008)], 20, graine=graine)
    P = [(-0.096, 1.468), (-0.1, 1.43), (-0.092, 1.38), (-0.076, 1.33), (-0.054, 1.27), (-0.03, 1.22), (0.004, 1.145), (0.034, 1.075)]; [ruban_corps(A, [(g * x, z) for x, z in P], 0.058, revers, 0.024 + 0.004 * (g > 0)) for g in (1, -1)]; bande(A, [(0.045, 0.117, 1.05), (0.075, 0.17, 0.86), (0.09, 0.205, 0.62), (0.1, 0.232, bas + 0.005)], 0.045, revers)
    ceinture(A, revers, 1.045, 1.09, 0.018, J); [bande(A, [(0.05 + 0.012 * k, 0.12, 1.06), (0.06 + 0.03 * k, 0.17, 0.94), (0.052 + 0.055 * k, 0.185, 0.78 - 0.06 * k)], 0.03, revers) for k in (0, 1)]
    for g in (-1, 1): T = tuyau([(g * 0.1, 0, 1.44), (g * 0.185, 0, 1.38), (g * 0.255, 0.015, 1.2), (g * 0.265, 0.07, 1.0)], (0.045, 0.072, 0.075, 0.092), 8); tissu(A, T, satin); tissu(A, tuyau([(g * 0.264, 0.066, 1.02), (g * 0.266, 0.085, 0.955)], (0.095, 0.1), 8), revers)
def cintre_pyjama(A, tissu_, passe, graine=1, court=False):
    """Un pyjama sur son cintre, de face : la veste à col ouvert, son passepoil et ses boutons, le pantalon dessous. (0, 0, 0) : le crochet, sur la tringle."""
    R = random.Random(graine); f = R.uniform(0, 6); w = 0.21; U = np.linspace(-1, 1, 9); r = lambda z, k, p, m=9: [(w * k * u, 0.045 * math.cos(u * 1.45) + p * math.sin(6 * u + f), z - (0.055 * abs(u) if z > -0.12 else 0)) for u in np.linspace(-1, 1, m)]
    A.bloc(-0.003, 0.003, -0.003, 0.003, -0.08, 0.02, 'metal', 'fgd'); tissu(A, [r(-0.085, 0.92, 0), r(-0.24, 0.93, 0.004), r(-0.44, 0.9, 0.009), r(-0.66, 0.98, 0.014)], tissu_, 4, 1, dos='c-envers')
    A.face([(-0.045, 0.03, -0.084), (0.045, 0.03, -0.084), (0.0, 0.055, -0.22)], 'c-envers', (0, 1, 0.1), normales=[(0, 1, 0.1)] * 3)
    for g in (-1, 1): A.face([(g * 0.04, 0.034, -0.075), (g * 0.085, 0.048, -0.105), (g * 0.075, 0.06, -0.2), (0.0, 0.058, -0.235)], passe, (g * 0.2, 1, 0.3)); tissu(A, tuyau([(g * 0.165, 0, -0.14), (g * 0.198, 0.014, -0.32), (g * 0.192, 0.035, -0.56)], (0.045, 0.046, 0.042), 6), tissu_, 3, 1); tissu(A, tuyau([(g * 0.192, 0.034, -0.55), (g * 0.191, 0.037, -0.575)], 0.045, 6), passe)
    bande(A, [(0.0, 0.056, -0.235), (0.0, 0.054, -0.45), (0.0, 0.056, -0.655)], 0.008, passe); [A.face([(0.012 + a, 0.0595, z + b) for a, b in ((-0.007, -0.007), (0.007, -0.007), (0.007, 0.007), (-0.007, 0.007))], 'c-creme', (0, 1, 0)) for z in (-0.28, -0.39, -0.5, -0.6)]
    if not court: [tissu(A, [[(g * 0.09 + 0.088 * k * u, 0.03 * math.cos(u * 1.5) + 0.006 * math.sin(5 * u + f + g), z) for u in np.linspace(-1, 1, 5)] for z, k in ((-0.62, 0.95), (-0.84, 0.95), (-1.06, 1.0), (-1.26, 1.06))], tissu_, 4, 1) for g in (-1, 1)]; [tissu(A, [[(g * 0.09 + 0.094 * u, 0.034 * math.cos(u * 1.5) + 0.006 * math.sin(5 * u + f + g), z) for u in np.linspace(-1, 1, 5)] for z in (-1.25, -1.275)], passe) for g in (-1, 1)]
def coffret(A, l, p, h, mat, ruban, graine=1):
    """Une boîte et son couvercle qui déborde, un ruban croisé et son petit nœud."""
    A.bloc(-l / 2, l / 2, -p / 2, p / 2, 0, h * 0.7, mat, 'fgd'); e = 0.006; A.bloc(-l / 2 - e, l / 2 + e, -p / 2 - e, p / 2 + e, h * 0.7, h, mat, 'fgdhb'); w = 0.014; A.bloc(-w, w, -p / 2, p / 2 + e + 0.002, 0, h + 0.002, ruban, 'fh'); A.plat(-l / 2, l / 2, -w, w, h + 0.0018, ruban); [A.joue(g * (l / 2 + e + 0.001), -w, w, 0, h, ruban, g) for g in (-1, 1)]
    i0 = len(A.F); noeud(A, l * 0.62, ruban, ruban, l * 0.17, 0.42, 4, 2, graine); c = np.array((0, 0.012, h + l * 0.11)); t = A.tourner(c)
    for i in range(i0, len(A.F)): A.F[i] = (A.F[i][0] + t, *A.F[i][1:])
def mule(A, x, y, a, mat, pompon):
    """Une mule de satin : semelle, talon bobine, la bride et son pompon."""
    c, s = math.cos(a), math.sin(a); T = lambda u, v, z: (x + u * c + v * s, y - u * s + v * c, z); S = [(-0.11, 0.024, 0.05), (-0.05, 0.026, 0.046), (0.03, 0.036, 0.018), (0.09, 0.036, 0.012), (0.125, 0.014, 0.012)]
    for (v, w, z), (v1, w1, z1) in zip(S, S[1:]): A.face([T(-w, v, z), T(w, v, z), T(w1, v1, z1), T(-w1, v1, z1)], 'c-creme', (0, 0.2, 1)); [A.face([T(g * w, v, z), T(g * w1, v1, z1), T(g * w1, v1, z1 - 0.012), T(g * w, v, z - 0.012)], mat, (g * c, -g * s, 0)) for g in (-1, 1)]
    A.tour(*T(0, -0.09, 0)[:2], 0, [(0.018, 0), (0.011, 0.02), (0.02, 0.042)], mat, 6); nappe(A, [[T(0.04 * math.sin(t), v, z0 + 0.046 * k * math.cos(t)) for t in np.linspace(1.5, -1.5, 6)] for v, z0, k in ((0.02, 0.02, 1.0), (0.055, 0.014, 0.95), (0.092, 0.012, 0.7))], mat); p = T(0, 0.075, 0.056); A.fuseau((p[0] - 0.018, p[1], p[2]), (p[0] + 0.018, p[1], p[2]), 0.02, pompon, 6, 3, 1.0, 0.4)


# ---------------------------------------------------------------- Étame
SATIN_NOIR = (22, 21, 24)
ZE = 0.25
LAMPES_ETAME = [(s, -0.3, 2.62, 1.05) for s in (0.6, 1.8, 3.0, 4.3)] + [(s, -1.4, 2.6, 1.15) for s in (0.9, 2.6, 4.3, 5.9)] + [(s, -2.35, 2.7, 1.0) for s in (0.9, 2.6, 4.3, 5.9)]
TEINTES_ETAME = [
    ('etagere-claire', 0.07, -1.7, SOL + 0.012, 90, {'maille': '+c-creme', 'c-camel': '+c-rose', 'c-sable': '+c-perle', 'c-blanc': '+c-ciel', 'c-gris': '+c-nuit', 'c-sauge': '+c-satin', 'c-vert': '+c-prune', 'c-bordeaux': '+c-prune', 'c-terre': '+c-rose', 'coton': '+c-creme'})]
GARNI_ETAME = [('cabine-corail', 5.75, -2.98, SOL), ('pouf-terre', 4.75, -2.3, SOL), ('caisse', 3.65, -1.95, CV), ('suspension-laiton', 1.88, -1.72, 2.15), ('suspension-laiton', 4.4, -1.6, 2.15), ('spots', 1.45, -0.95, HAUT - 0.01), ('spots', 4.0, -0.95, HAUT - 0.01)]


def imprime(nom_, n=96):
    """Une tuile de tissu, périodique dans les deux sens : dentelle, satin à pois, à raies fines, à étoiles, et les fleurs de Sophie-flore."""
    q = n * 4; R = random.Random(sum(map(ord, nom_))); V = {'dentelle': ((236, 178, 186), (252, 244, 238)), 'noire': ((30, 27, 32), (232, 224, 214)), 'pois': ((44, 46, 92), (246, 226, 214)), 'raies': ((244, 226, 222), (198, 92, 116)), 'plumetis': ((244, 236, 224), (206, 120, 138)),
        'coquelicots': ((198, 40, 38), (252, 240, 224)), 'marguerites': ((24, 92, 74), (250, 246, 234)), 'mimosas': ((238, 184, 56), (250, 244, 226)), 'pivoines': ((40, 62, 128), (244, 158, 172)), 'liberty': ((248, 238, 220), (208, 72, 72))}
    fond, c = V[nom_]; im = Image.new('RGB', (q, q), fond); d = ImageDraw.Draw(im); tr = lambda f: [f(x, y) for x in (-q, 0, q) for y in (-q, 0, q)]
    if nom_ in ('dentelle', 'noire'):
        for i in range(24): x = q * i / 24; tr(lambda X, Y: (d.line([(X + x, Y), (X + x + q, Y + q)], fill=tuple(int(a * 0.72 + b * 0.28) for a, b in zip(fond, c)), width=2), d.line([(X + x, Y + q), (X + x + q, Y)], fill=tuple(int(a * 0.72 + b * 0.28) for a, b in zip(fond, c)), width=2)))
        for k in range(4):
            x, y = q * (k + 0.5) / 4, q * 0.4; [d.ellipse([x + math.cos(a) * q * 0.062 - q * 0.036, y + math.sin(a) * q * 0.13 - q * 0.075, x + math.cos(a) * q * 0.062 + q * 0.036, y + math.sin(a) * q * 0.13 + q * 0.075], outline=c, width=7, fill=tuple(int(a_ * 0.45 + b * 0.55) for a_, b in zip(fond, c))) for a in (math.pi * j / 3 for j in range(6))]; d.ellipse([x - q * 0.024, y - q * 0.05, x + q * 0.024, y + q * 0.05], fill=c)
            tr(lambda X, Y: d.line([(X + x + q * 0.125 + q * 0.03 * math.sin(t), q * t / 12.6) for t in np.arange(0, 12.6, 0.4)], fill=c, width=6)); tr(lambda X, Y: d.arc([X + x - q * 0.125, q * 0.72, X + x + q * 0.125, q * 1.16], 180, 360, fill=c, width=14))
        d.rectangle([0, 0, q, q * 0.05], fill=c); d.rectangle([0, q * 0.955, q, q], fill=c)
    elif nom_ == 'raies': [d.rectangle([q * i / 12, 0, q * i / 12 + q * (0.03 if i % 2 else 0.012), q], fill=c) for i in range(12)]
    elif nom_ in ('pois', 'plumetis'):
        for i in range(6):
            for j in range(6): x, y, r = q * (i + 0.5 * (j % 2)) / 6, q * (j + 0.5) / 6, q * (0.028 if nom_ == 'pois' else 0.018); tr(lambda X, Y: d.ellipse([X + x - r, Y + y - r, X + x + r, Y + y + r], fill=c))
    else:
        def feuille_(x, y, a, r, f): tr(lambda X, Y: d.polygon([(X + x + r * u * math.cos(a) - r * v * math.sin(a), Y + y + r * u * math.sin(a) + r * v * math.cos(a)) for u, v in ((0, 0), (0.45, 0.26), (1, 0), (0.45, -0.26))], fill=f))
        def corolle(x, y, r, n_, f, coeur, large=0.42, a0=0.0):
            for k in range(n_):
                a = a0 + 2 * math.pi * k / n_; u, v, w = x + math.cos(a) * r * 0.58, y + math.sin(a) * r * 0.58, r * large; f_ = tuple(int(min(255, i * (0.9 + 0.1 * (k % 2)))) for i in f); tr(lambda X, Y: d.polygon([(X + u + math.cos(a) * 0.5 * r * math.cos(t) - math.sin(a) * w * math.sin(t), Y + v + math.sin(a) * 0.5 * r * math.cos(t) + math.cos(a) * w * math.sin(t)) for t in (math.pi * j / 6 for j in range(12))], fill=f_))
            tr(lambda X, Y: d.ellipse([X + x - r * 0.26, Y + y - r * 0.26, X + x + r * 0.26, Y + y + r * 0.26], fill=coeur))
        G = {'coquelicots': (4, 0.105, 5, 0.5, (44, 30, 34), (112, 22, 30)), 'marguerites': (5, 0.1, 11, 0.16, (240, 188, 52), (96, 156, 96)), 'mimosas': (4, 0.105, 6, 0.36, (196, 88, 40), (96, 130, 58)), 'pivoines': (4, 0.118, 8, 0.4, (250, 222, 210), (112, 158, 150)), 'liberty': (7, 0.07, 5, 0.42, (240, 190, 70), (84, 124, 86))}[nom_]; m, r, n_, large, coeur, vert = G
        for i in range(m):
            for j in range(m):
                x, y = q * (i + 0.5 * (j % 2) + R.uniform(-0.12, 0.12)) / m, q * (j + 0.5 + R.uniform(-0.12, 0.12)) / m; a = R.uniform(0, 6.28); [feuille_(x, y, a + b, q * r * 1.55, vert) for b in (0.0, 2.3)]; corolle(x, y, q * r * R.uniform(0.82, 1.12), n_, c if (i + 2 * j) % 5 or nom_ != 'liberty' else (70, 104, 170), coeur, large, a)
                u, v = x + q * 0.5 / m, y + q * 0.06; s = q * r * 0.3; f = c if R.random() < 0.6 else vert; tr(lambda X, Y: d.ellipse([X + u - s, Y + v - s, X + u + s, Y + v + s], fill=f))
    return Atelier.image(im.resize((n, n), Image.LANCZOS))


def etame(a, b):
    """Bois noir, nom cursif en relief, le nœud rose en drapeau ; derrière une très grande glace basse, un nœud de satin d'un mètre trente pendu au plafond, des chemises de nuit bordées de dentelle, un déshabillé, des pyjamas à passepoil, des boîtes à ruban dans une pièce rose."""
    A = Atelier('etamine', a, b, matieres(SATIN_NOIR, SATIN_NOIR, (40, 38, 42), (200, 164, 104)), {'c-bandeau': (*SATIN_NOIR, 0.95), 'c-lettre': (246, 242, 238), 'c-tranche': (150, 140, 140), 'c-fer': (52, 50, 52), 'c-peau': (232, 214, 196, 0.6), 'c-bois': (120, 78, 50, 0.4), 'c-creme': (246, 236, 224, 0.45), 'c-satin': (232, 132, 150, 0.36), 'c-ombre': (150, 66, 88, 0.6), 'c-perle': (226, 214, 208, 0.36), 'c-prune': (112, 34, 62, 0.4), 'c-nuit': (42, 48, 92, 0.42), 'c-rose': (244, 190, 198, 0.45), 'c-ciel': (178, 200, 220, 0.42), 'c-envers': (170, 128, 134)}, LAMPES_ETAME, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    def papier(d, l, h): d.rectangle([l * 0.05, h * 0.04, l * 0.95, h * 0.96], outline=(198, 92, 116), width=3); ER.noeud(d, l / 2, h * 0.27, h * 0.34, (198, 92, 116), (250, 236, 236)); [mot(d, l / 2, h * y, h * q, t, (92, 40, 58), 0.15) for t, y, q in (('NUIT', 0.6, 0.11), ('SATIN', 0.74, 0.08), ('DENTELLE', 0.87, 0.07))]
    for m in ('dentelle', 'pois', 'raies', 'plumetis'): A.tuile(m, imprime(m), 0.62)
    A.tuile('papier', feuille(80, 88, (250, 236, 236), papier)); E.horaires(A, encre=(92, 40, 58)); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 5.1),), (5.2, 6.5)
    salle(A, VE.salle, ('niches', None, None), comptoir=(2.95, 4.35), sol='c-sable', mur='c-rose', meuble='c-laque', tapis=(0.8, 2.9, -2.4, -1.2, 'c-blanc')); estrade(A, 0.06, 5.1, ZE, 'c-blanc'); teintes(A, TEINTES_ETAME); VE.poser(A, debout(GARNI_ETAME))
    chez(A, noeud, 1.42, -0.5, 2.2, 0, 1.3, 'c-satin', 'c-ombre', None, 0.42, 12, 7, 3); A.part = 'cables'; [A.bloc(1.42 + g * 0.3 - 0.0015, 1.42 + g * 0.3 + 0.0015, -0.5, -0.497, 2.32, HAUT, 'metal', 'fgd') for g in (-1, 1)]
    chez(A, nuisette, 0.62, -0.5, ZE, 14, 'c-perle', 'dentelle', 0.5, 4); chez(A, peignoir, 2.18, -0.55, ZE, -10, 'c-rose', 'c-prune', bas=0.34, graine=7); chez(A, nuisette, 4.62, -0.48, ZE, -14, 'c-prune', 'dentelle', 0.68, 9, 0.12)
    A.part = 'tringle'; A.bloc(2.7, 4.28, -0.606, -0.594, 1.96, 1.972, 'metal', 'fgdhb'); [A.bloc(s - 0.0015, s + 0.0015, -0.6, -0.597, 1.97, HAUT, 'metal', 'fgd') for s in (2.75, 4.23)]
    for i, (s, t, p, c) in enumerate(((2.99, 'raies', 'c-prune', False), (3.49, 'pois', 'c-satin', False), (3.99, 'plumetis', 'c-nuit', False))): chez(A, cintre_pyjama, s, -0.6, 1.95, (6, -4, 8)[i], t, p, 3 + i, c)
    for s, d, z, g, l, p, h, m, r, k in ((1.36, -0.46, ZE, 8, 0.46, 0.36, 0.17, 'c-creme', 'c-satin', 1), (1.4, -0.48, ZE + 0.17, -7, 0.34, 0.28, 0.14, 'c-satin', 'c-creme', 2), (1.37, -0.47, ZE + 0.31, 12, 0.22, 0.2, 0.11, 'c-nuit', 'c-rose', 3), (3.2, -0.34, ZE, -12, 0.38, 0.3, 0.13, 'c-prune', 'c-rose', 4), (3.24, -0.35, ZE + 0.13, 9, 0.25, 0.22, 0.1, 'c-perle', 'c-prune', 5)): chez(A, coffret, s, d, z, g, l, p, h, m, r, k)
    chez(A, lambda A: (mule(A, -0.06, 0, -0.15, 'c-satin', 'c-creme'), mule(A, 0.06, 0.03, 0.3, 'c-satin', 'c-creme')), 0.98, -0.24, ZE, 8); chez(A, lambda A: (mule(A, -0.06, 0, -0.3, 'c-nuit', 'c-rose'), mule(A, 0.06, 0.02, 0.2, 'c-nuit', 'c-rose')), 3.78, -0.28, ZE, -8)
    facade(A, baies, porte, ZE, 2.69, (3.37, 3.46), caissons=0, meneaux=2); cursive(A, 'etamine', 0.42, 2.69); drapeau(A, 'dr-noeud', 0.32, 2.95)
    A.part = 'papiers'; E.affiche(A, 'papier', 5.66, 1.22, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return a_lombre(allege(A))


# ---------------------------------------------------------------- Aubaine
NOIR_AUBAINE = (24, 22, 25)
ZA = 0.3
LAMPES_AUBAINE = [(s, -0.35, 2.7, 1.25) for s in (2.0, 2.9, 3.6, 4.3, 5.2)] + [(s, -1.5, 2.6, 1.1) for s in (0.9, 2.6, 4.4)] + [(s, -2.4, 2.7, 1.0) for s in (0.9, 2.6, 4.4)]
TEINTES_AUBAINE = [
    ('portant-robes', 1.0, -2.45, SOL + 0.012, 8, {'bayadere': '+c-perle', 'c-rose': '+c-soie', 'coton': '+c-perle', 'c-vert': '+c-soie', 'c-sable': '+c-creme', 'maille': '+c-creme', 'c-bordeaux': '+c-grenat', 'c-noir': '+c-soie'}),
    ('table-chene', 3.4, -1.95, SOL + 0.012, 0, {'chene': '+c-soie', 'c-noir': '+metal'})]
GARNI_AUBAINE = [('pouf-terre', 1.9, -1.6, SOL), ('caisse', 4.9, -1.95, CV), ('miroir', 2.35, -2.6, SOL, 6), ('suspension-noire', 0.85, -1.5, 2.15), ('suspension-noire', 3.4, -1.9, 2.15)]


def drapes(l, h, graine=1):
    """Une photo de soie en noir et blanc, d'un seul calcul : de longs plis qui se croisent, leurs arêtes brillantes et leurs creux noirs. Aucune personne."""
    Y, X = np.mgrid[0:h * 2, 0:l * 2] / (2.0 * l); R = random.Random(graine); z = np.zeros_like(X); a = R.uniform(0.25, 0.45)
    X = X + 0.10 * np.sin(2.1 * Y + graine) + 0.05 * np.sin(5.3 * Y + 2.0 * X)
    for k in range(7):
        t = a + R.uniform(-0.3, 0.3); f = R.uniform(1.6, 4.6); p = (X * math.cos(t) + Y * math.sin(t)) * f + R.uniform(0, 1) + 0.16 * np.sin(2.4 * (Y * math.cos(t) - X * math.sin(t)) + k); z += (1 - np.abs(2 * (p % 1) - 1) ** R.uniform(1.4, 2.4)) / f * R.uniform(0.35, 0.7)
    gy, gx = np.gradient(z, 1 / (2.0 * l)); n = np.sqrt(1 + 2.2 * (gx ** 2 + gy ** 2)); lum = np.clip((0.55 * -gx * 1.48 + 0.38 * -gy * 1.48 + 0.62) / n, 0, 1); v = 0.03 + 0.62 * lum ** 1.7 + 0.5 * np.clip(lum - 0.72, 0, 1) ** 1.2 * 2; v *= 0.45 + 0.55 * np.clip((z - z.min()) / np.ptp(z) * 1.5, 0, 1)
    im = Image.fromarray(np.uint8(np.clip(v * 255, 0, 255))).resize((l, h), Image.LANCZOS); return Atelier.image(Image.merge('RGB', [im.point(lambda q, k=k: int(q * k)) for k in (1.0, 0.985, 0.96)]))
def agrandie(l, h):
    """Une dentelle photographiée de tout près, ivoire sur noir : réseau de losanges, une grande fleur et ses feuilles, un feston sur le côté."""
    q = 3; w, H = l * q, h * q; im = Image.new('L', (w, H), 16); d = ImageDraw.Draw(im); R = random.Random(5); p = w / 15
    for i in range(-24, 40): d.line([(i * p, 0), (i * p + H * 0.62, H)], fill=82, width=3); d.line([(i * p, 0), (i * p - H * 0.62, H)], fill=82, width=3)
    def petale(x, y, a, r, e, f=150):
        P = [(x + r * u * math.cos(a) - r * v * math.sin(a), y + r * u * math.sin(a) + r * v * math.cos(a)) for u, v in [(0.5 - 0.5 * math.cos(t), e * math.sin(t) * (0.75 + 0.25 * math.cos(t * 0.5))) for t in (math.pi * k / 14 for k in range(29))]]; d.polygon(P, fill=f); d.line(P + P[:2], fill=244, width=8, joint='curve'); [d.line([(x + r * 0.12 * math.cos(a), y + r * 0.12 * math.sin(a)), (x + r * 0.8 * math.cos(a + g), y + r * 0.8 * math.sin(a + g))], fill=214, width=3) for g in (-0.16, 0, 0.16)]
    def rose(x, y, r, n):
        [petale(x, y, 2 * math.pi * k / n + 0.2, r, 0.3, 128) for k in range(n)]; [petale(x, y, 2 * math.pi * (k + 0.5) / n + 0.2, r * 0.62, 0.32, 176) for k in range(n)]; [d.ellipse([x + r * 0.13 * math.cos(t) - 9, y + r * 0.13 * math.sin(t) - 9, x + r * 0.13 * math.cos(t) + 9, y + r * 0.13 * math.sin(t) + 9], fill=250) for t in (0.785 * k for k in range(8))]
    T = [(w * (0.5 + 0.2 * math.sin(t * 1.15)), H * t / 6) for t in np.arange(0, 6.05, 0.1)]; d.line(T, fill=236, width=10, joint='curve')
    for t, g in ((0.35, 1), (0.8, -1), (2.75, 1), (3.15, -1), (3.5, 1), (5.4, -1), (5.75, 1)): x, y = w * (0.5 + 0.2 * math.sin(t * 1.15)), H * t / 6; petale(x, y, math.pi / 2 - g * R.uniform(0.9, 1.4), w * R.uniform(0.24, 0.32), 0.22, 118)
    rose(w * 0.6, H * 0.3, w * 0.36, 7); rose(w * 0.36, H * 0.74, w * 0.3, 6)
    for k in range(9): y = H * (k + 0.5) / 9; r = H / 17; d.pieslice([w - r * 1.1, y - r, w + r * 1.1, y + r], 90, 270, fill=120); d.arc([w - r * 1.1, y - r, w + r * 1.1, y + r], 90, 270, fill=246, width=12); d.ellipse([w - r * 0.55, y - 8, w - r * 0.55 + 16, y + 8], fill=16)
    im = im.resize((l, h), Image.LANCZOS); return Atelier.image(Image.merge('RGB', [im.point(lambda v, k=k: int(v * k)) for k in (1.0, 0.97, 0.92)]))
def brodee(l=112, h=200):
    """Un kimono de soie grenat : une branche en fleurs, perle et or, qui monte de l'ourlet."""
    q = 4; w, H = l * q, h * q; im = Image.new('RGB', (w, H), (142, 24, 42)); d = ImageDraw.Draw(im); R = random.Random(8); B = [(w * (0.1 + 0.62 * t + 0.09 * math.sin(6 * t)), H * (1 - 0.86 * t)) for t in np.linspace(0, 1, 24)]
    for k, (p, r) in enumerate(zip(B, B[1:])): d.line([p, r], fill=(196, 152, 88), width=int(17 - 0.55 * k))
    for i in (5, 9, 12, 16, 19): x, y = B[i]; g = 1 if i % 2 else -1; e = (x + g * w * R.uniform(0.16, 0.28), y - H * R.uniform(0.04, 0.1)); d.line([(x, y), ((x + e[0]) / 2, (y + e[1]) / 2 + 12), e], fill=(196, 152, 88), width=7, joint='curve'); B.append(e)
    for x, y in B[3::2] + B[24:]:
        x += R.uniform(-14, 14); y += R.uniform(-14, 14); r = w * R.uniform(0.045, 0.08); a0 = R.uniform(0, 6)
        for k in range(5): a = a0 + 1.2566 * k; u, v = x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.62; d.ellipse([u - r * 0.5, v - r * 0.5, u + r * 0.5, v + r * 0.5], fill=((240, 232, 222), (224, 206, 204))[k % 2])
        d.ellipse([x - r * 0.22, y - r * 0.22, x + r * 0.22, y + r * 0.22], fill=(206, 160, 84))
    return Atelier.image(im.resize((l, h), Image.LANCZOS))
def kimono(A, image, doublure, bord):
    """Un kimono de soie étalé, bras ouverts, sur une potence de laiton : on voit la broderie d'un pan à l'autre, la doublure claire dans l'ouverture, les manches carrées et leur revers."""
    z1 = 1.52; pied_laiton(A, z1 + 0.05, 0.17); A.bloc(-0.72, 0.72, -0.012, 0.012, z1 - 0.012, z1 + 0.012, 'metal', 'fgdhb'); [A.tour(g * 0.735, 0, z1 - 0.022, [(0.0, 0), (0.022, 0.012), (0.022, 0.032), (0, 0.044)], 'metal', 6) for g in (-1, 1)]
    Z = (z1 + 0.012, 1.3, 1.0, 0.7, 0.3); f = lambda s, z: 0.035 + (z1 - z) * 0.02 + (0.016 * math.sin(19 * s + 1.3) + 0.008 * math.sin(33 * s)) * min(1, (z1 + 0.05 - z) * 1.6)
    ouv = lambda z: 0.035 + 0.075 * max(0, (1.2 - z)) / 0.9 if z < 1.2 else 0.035 + 0.05 * max(0, (z - 1.3)) / 0.24
    for g in (-1, 1):
        bord_ = [(0.36 + 0.02 * (z1 - z)) for z in Z]; n = 6; P = [[(g * (ouv(z) + (b - ouv(z)) * u), f(g * (ouv(z) + (b - ouv(z)) * u), z), z) for u in np.linspace(0, 1, n + 1)[::g]] for z, b in zip(Z, bord_)]
        X = lambda s: 0.5 + s / 0.8; Y = lambda z: max(0.0, (z - 0.3) / 1.25); P = np.asarray(P); N = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0)); N /= np.linalg.norm(N, axis=2, keepdims=True)
        for i in range(len(Z) - 1):
            for j in range(n):
                I = ((i + 1, j), (i + 1, j + 1), (i, j + 1), (i, j)); k = [N[a] for a in I]; A.face([P[a] for a in I], (image, (X(P[i][j][0]), Y(Z[i + 1]), X(P[i][j + 1][0]), min(1.0, Y(Z[i])))), sum(k) / 4, normales=k)
        S = lambda z, o: [(g * s, 0.03 + o * math.sin(17 * s + 2 * g) + (z1 - z) * 0.05, z - 0.012 * (s - 0.36) / 0.3) for s in np.linspace(0.365, 0.665, 6)[::g]]; c = 0.09 if g > 0 else 0.62
        nappe(A, [S(z1 + 0.012, 0.0), S(1.34, 0.012), S(1.1, 0.02), S(0.93, 0.024)], image, part=(c, 0.42, c + 0.3, 0.9) if g > 0 else (0.56, 0.5, 0.98, 1.0)); nappe(A, [[(g * s, 0.036 + 0.016 * math.sin(17 * s + 2 * g) + (z1 - z) * 0.05, z - 0.012 * (s - 0.36) / 0.3) for s in np.linspace(0.6, 0.668, 3)[::g]] for z in (z1 + 0.008, 1.2, 0.93)], bord)
        bande(A, [(g * (ouv(z) + 0.028), f(g * ouv(z), z) + 0.012, z) for z in (z1 + 0.03, 1.36, 1.2, 0.95, 0.62, 0.3)], 0.066, bord)
    nappe(A, [[(s, 0.019 + 0.006 * math.sin(20 * s), z) for s in np.linspace(-0.24, 0.24, 7)] for z in (z1, 0.95, 0.36)], doublure); bande(A, [(-0.2, 0.052, 1.5), (0, 0.04, 1.49), (0.2, 0.052, 1.5)], 0.05, bord, (0, 1, 0.3))
def eventail(A, r, image, bois, ouvert=2.5, n=16):
    """Un grand éventail ouvert dans son plan : la feuille plissée, un pli sur deux dans l'ombre, les brins, le rivet. (0, 0, 0) : le rivet."""
    T = [math.pi / 2 + ouvert / 2 - ouvert * i / n for i in range(n + 1)]; y = lambda i, k: (0.012 if i % 2 else -0.012) * k; p = lambda i, k: (r * k * math.cos(T[i]), y(i, k), r * k * math.sin(T[i]))
    for i in range(n):
        q = [p(i, 0.5), p(i + 1, 0.5), p(i + 1, 1.0), p(i, 1.0)]; c = np.cross(np.subtract(q[1], q[0]), np.subtract(q[3], q[0])); u = (i % 4) / 4; A.face(q, (image, (u, 0, u + 0.25, 1)), -c if c[1] < 0 else c); m = (T[i] + T[i + 1]) / 2; w = r * 0.022
        P = np.array((math.cos(m), 0, math.sin(m))); o = np.array((-math.sin(m), 0, math.cos(m))) * w; A.face([P * r * 0.03 - o * 0.7, P * r * 0.52 - o, P * r * 0.52 + o, P * r * 0.03 + o * 0.7], bois, (0, 1, 0))
    for i, s in ((0, 1), (n, -1)): P = np.array((math.cos(T[i]), 0, math.sin(T[i]))); o = np.array((-math.sin(T[i]), 0, math.cos(T[i]))) * r * 0.03; h = np.array((0, 0.016, 0)); A.face([h - o - P * 0.03, h + P * r * 1.0 - o * 0.7, h + P * r * 1.0 + o * 0.7, h + o - P * 0.03], bois, (0, 1, 0))
    A.face([(0.013 * math.cos(t), 0.02, 0.013 * math.sin(t)) for t in (math.pi / 2 * k for k in range(4))], 'metal', (0, 1, 0))
def carres(A, tons, graine=1, l=0.27, p=0.2):
    """Des soies pliées en carrés sur un socle : chaque pli rond vers la rue, de travers."""
    R = random.Random(graine); z = 0.0
    for m in tons:
        h, w, q, a = R.uniform(0.018, 0.028), l / 2 * R.uniform(0.92, 1.04), p / 2 * R.uniform(0.94, 1.04), R.uniform(-0.16, 0.16); c, s = math.cos(a), math.sin(a); T = lambda u, v, k: (u * c - v * s, u * s + v * c, z + k); V = [(-q, h), (0, h * 1.08), (q - 0.012, h), (q + 0.004, h * 0.5), (q - 0.01, 0.0)]
        nappe(A, [[T(u * w, v, k) for u in (-1, 0, 1)] for v, k in V], m); [A.face([T(g * w, -q, 0), T(g * w, q - 0.01, 0), T(g * w, q - 0.012, h), T(g * w, -q, h)], m, (g * c, g * s, 0)) for g in (-1, 1)]; z += h


def cursive(A, cle, k, V):
    """`enseigne` pour un nom penché : le relief prend la pente du nom peint sur la devanture simple."""
    i0 = len(A.F); base = V + 0.34 - k / 2; enseigne(A, cle, k, V); p = ER.RUE[cle][6]; A.F[i0:] = [(P + np.outer(P[:, 2] - base - k / 2, (p, 0, 0)), *q) for P, *q in A.F[i0:]]


def aubaine(a, b):
    """Bois noir jusqu'à la pierre, nom cursif crème, la porte à gauche ; une pièce noire : deux grandes photos de soie et de dentelle derrière deux chemises de satin, la courte et la longue ; à droite un kimono grenat brodé, bras ouverts sous un éventail de dentelle noire ; des carrés pliés sur des socles noirs."""
    A = Atelier('serenade', a, b, matieres(NOIR_AUBAINE, NOIR_AUBAINE, (42, 40, 44), (196, 156, 92)), {'c-bandeau': (*NOIR_AUBAINE, 0.95), 'c-lettre': (246, 240, 232), 'c-tranche': (156, 146, 132), 'c-peau': (206, 182, 160, 0.6), 'c-bois': (60, 42, 34, 0.4), 'c-creme': (240, 230, 214, 0.42), 'c-perle': (222, 214, 206, 0.34), 'c-soie': (40, 36, 44, 0.32), 'c-grenat': (126, 26, 44, 0.36), 'c-socle': (52, 48, 54, 0.5), 'c-champagne': (214, 180, 134, 0.34), 'c-envers': (120, 110, 104), 'c-mur': (46, 42, 48)}, LAMPES_AUBAINE, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), taille=(512, 480), y0=0, libres=((0, 192, 336, 480), (336, 192, 448, 392), (448, 192, 512, 392), (336, 392, 512, 480)))
    def papier(d, l, h): d.rectangle([l * 0.05, h * 0.04, l * 0.95, h * 0.96], outline=(200, 160, 96), width=3); [mot(d, l / 2, h * y, h * q, t, (244, 236, 224), 0.15) for t, y, q in (('SOIE', 0.3, 0.13), ('DENTELLE', 0.52, 0.075), ('KIMONOS', 0.68, 0.075), ('NUIT', 0.84, 0.075))]
    A.tuile('drapes', drapes(168, 288, 3)); A.tuile('agrandie', agrandie(168, 288)); A.tuile('brodee', brodee(), 0.5); A.tuile('noire', imprime('noire', 64), 0.7); A.tuile('dentelle', imprime('dentelle', 64).mean(2, keepdims=True) * (1.02, 0.97, 0.88), 0.62)
    A.tuile('papier', feuille(80, 88, NOIR_AUBAINE, papier)); E.horaires(A, (240, 232, 220), NOIR_AUBAINE); E.voiles(A, fenetre=REFLET); baies, porte = ((1.6, 5.6),), (0.2, 1.5)
    salle(A, VE.salle, (None, None, None), comptoir=(4.1, 5.5), sol='c-gris', mur='c-noir', meuble='c-noyer', tapis=(2.5, 4.3, -2.4, -1.4, 'c-bordeaux')); estrade(A, 1.6, A.L - 0.06, ZA, 'c-noir'); teintes(A, TEINTES_AUBAINE); VE.poser(A, debout(GARNI_AUBAINE))
    for s, m in ((2.2, 'drapes'), (3.3, 'agrandie')):      # chacune sur son châssis noir, éclairée d'en haut
        A.part = 'photo-' + m; w, z0, d = 0.53, ZA + 0.16, -0.9; A.bloc(s - w - 0.025, s + w + 0.025, d - 0.03, d - 0.004, z0 - 0.025, z0 + 1.755, 'c-bois', 'fgdhb'); A.face([(s - w, d, z0), (s + w, d, z0), (s + w, d, z0 + 1.73), (s - w, d, z0 + 1.73)], (m, (0, 0, 1, 1)), (0, 1, 0), 0.5)
        [A.bloc(s + g * 0.4 - 0.002, s + g * 0.4 + 0.002, d - 0.02, d - 0.016, z0 + 1.755, HAUT, 'metal', 'fgd') for g in (-1, 1)]
    chez(A, kimono, 4.62, -0.55, ZA + 0.06, -3, 'brodee', 'c-perle', 'c-creme')
    chez(A, nuisette, 2.05, -0.46, ZA, 12, 'c-perle', 'noire', 0.6, 4); chez(A, nuisette, 3.12, -0.48, ZA, -8, 'c-champagne', 'dentelle', 0.24, 9, 0.13)
    for s, d, l, h in ((2.58, -0.34, 0.34, 0.24), (5.3, -0.32, 0.34, 0.34)): A.part = 'socle-noir'; A.bloc(s - l / 2, s + l / 2, d - 0.16, d + 0.16, ZA, ZA + h, 'c-socle', 'fgdh', 0.5)
    chez(A, carres, 2.58, -0.34, ZA + 0.24, 6, ('c-soie', 'c-grenat', 'c-perle', 'c-champagne'), 3); chez(A, carres, 5.3, -0.33, ZA + 0.34, -8, ('c-creme', 'c-grenat', 'c-perle'), 5, 0.24, 0.18)
    chez(A, eventail, 1.84, -0.2, ZA + 0.05, 10, 0.26, 'noire', 'c-bois', 2.4); chez(A, eventail, 4.0, -0.2, ZA + 0.05, 8, 0.29, 'dentelle', 'c-creme', 2.5); chez(A, eventail, 4.62, -0.5, 2.2, 0, 0.44, 'noire', 'c-bois', 2.7, 20)
    A.part = 'cables'; [A.bloc(4.62 + g * 0.3 - 0.0015, 4.62 + g * 0.3 + 0.0015, -0.512, -0.509, 2.42, HAUT, 'metal', 'fgd') for g in (-1, 1)]
    chez(A, carres, 3.15, -1.85, TV + 0.012, 10, ('c-perle', 'c-grenat', 'c-soie'), 8); chez(A, carres, 3.65, -1.95, TV + 0.012, -12, ('c-creme', 'c-perle', 'c-soie', 'c-creme'), 9)
    facade(A, baies, porte, ZA, 3.1, (3.78, 3.87), caissons=0, meneaux=2); cursive(A, 'serenade', 0.449, 3.1)
    A.F[:] = [(f[0], f[1], 'c-bandeau', *f[3:]) if isinstance(f[2], str) and f[2] == 'bois' and f[0][:, 2].min() > 3.8 and abs(np.array(f[1], float).reshape(-1, 3)[:, 0]).max() < 0.5 else f for f in A.F]      # l'attique au-dessus de la corniche : verni, il reflétait le ciel en bleu (T991)
    A.part = 'papiers'; E.affiche(A, 'papier', 0.66, 1.22, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return a_lombre(allege(A))


# ---------------------------------------------------------------- Sophie-flore
VERT_FLORE = (46, 84, 62)
ZF = 0.42
LAMPES_FLORE = [(s, -0.3, 2.65, 1.0) for s in (0.55, 1.6, 4.0, 5.05)] + [(s, -1.45, 2.6, 1.15) for s in (0.9, 2.8, 4.7)] + [(s, -2.35, 2.7, 1.0) for s in (0.9, 2.8, 4.7)]
TEINTES_FLORE = [('table-chene', 2.75, -1.75, SOL + 0.012, 0, {'c-noir': 'c-laque'})]
GARNI_FLORE = [('etagere-claire', 5.53, -1.55, SOL, -90), ('caisse', 3.95, -1.95, CV), ('suspension-laiton', 1.28, -1.82, 2.15), ('suspension-laiton', 4.6, -1.5, 2.15)]


def fleur(A, p, r, petales, coeur='c-mimosa', n=6, vers=(0, 1, 0.1), graine=1):
    """Une fleur de papier crépon : `n` pétales creusés autour du cœur, tournée vers `vers`."""
    R = random.Random(graine); w = np.array(vers, float); w /= np.linalg.norm(w); a = np.cross(w, (0, 0, 1.0)); a /= np.linalg.norm(a); b = np.cross(a, w); p = np.array(p, float); o = R.uniform(0, 6)
    for k in range(n):
        t = o + 2 * math.pi * k / n; e = a * math.cos(t) + b * math.sin(t); f = -a * math.sin(t) + b * math.cos(t); q = r * R.uniform(0.9, 1.1); h = w * r * (0.32 if k % 2 else 0.2); l = q * (0.62 if n < 8 else 0.42); A.face([p + e * q * 0.1, p + e * q * 0.66 - f * l + h, p + e * q + h * 0.75, p + e * q * 0.66 + f * l + h], petales, w - e * 0.3)
    A.face([p + w * r * 0.2 + (a * math.cos(t) + b * math.sin(t)) * r * 0.24 for t in (math.pi * k / 3 for k in range(6))], coeur, w) if n > 5 else A.face([p + w * r * 0.2 + (a * math.cos(t) + b * math.sin(t)) * r * 0.26 for t in (math.pi / 2 * k for k in range(4))], coeur, w)
def feuille_papier(A, p, e, l, w, mat):
    """Une feuille pliée sur sa nervure, qui part de `p` vers `e`."""
    p, e = np.array(p, float), np.array(e, float); e /= np.linalg.norm(e); s = np.cross(e, (0, 1, 0)); s /= np.linalg.norm(s) + 1e-9; m = p + e * l * 0.45; [A.face([p, m + s * g * w + (0, 0.012, 0), p + e * l], mat, (g * 0.45 * s[0], 1, g * 0.45 * s[2] + 0.1)) for g in (-1, 1)]
def guirlande(A, a, b, z, d, graine=1, creux=0.1, pas=0.185):
    """Une guirlande de fleurs de papier et de feuilles d'un bout à l'autre d'une glace, avec des tiges qui pendent, jamais deux fleurs pareilles côte à côte."""
    R = random.Random(graine); C = ['c-coquelicot', 'c-creme', 'c-rose', 'c-mimosa', 'c-bleu']; f = lambda s: z - creux * (1 - ((s - (a + b) / 2) / ((b - a) / 2)) ** 2); S = np.linspace(a, b, 9); A.part = 'guirlande'
    for s, t in zip(S, S[1:]): A.face([(s, d, f(s) - 0.007), (t, d, f(t) - 0.007), (t, d, f(t) + 0.007), (s, d, f(s) + 0.007)], 'c-feuille', (0, 1, 0))
    n = round((b - a) / pas); k = graine
    for i in range(n):
        s = a + (b - a) * (i + 0.5) / n + R.uniform(-0.02, 0.02); k += R.choice((1, 2)); r = R.uniform(0.058, 0.092); y = f(s) + R.uniform(-0.03, 0.03); m = C[k % 5]; fleur(A, (s, d + 0.03, y), r, m, 'c-mimosa' if m != 'c-mimosa' else 'c-coquelicot', 6 if i % 3 else 9, (R.uniform(-0.4, 0.4), 1, R.uniform(-0.45, 0.1)), graine * 40 + i)
        for g in (-1, 1): feuille_papier(A, (s + g * 0.03, d + 0.01, y), (g * R.uniform(0.5, 1), 0.1, R.uniform(-0.9, 0.8)), R.uniform(0.11, 0.16), 0.026, 'c-feuille' if (i + g) % 3 else 'c-tendre')
        if i % 3 == 1:
            l = R.uniform(0.22, 0.42); A.face([(s - 0.0025, d, y - l), (s + 0.0025, d, y - l), (s + 0.0025, d, y), (s - 0.0025, d, y)], 'c-feuille', (0, 1, 0)); [feuille_papier(A, (s, d, y - l * q), (g * 0.8, 0.2, -0.6), 0.075, 0.018, 'c-tendre') for q, g in ((0.4, 1), (0.6, -1))]; fleur(A, (s, d + 0.01, y - l), R.uniform(0.036, 0.05), C[(k + 2) % 5], 'c-creme', 5, (0, 1, -0.4), i)
def seau(A, h, tons, graine=1, n=9):
    """Un seau de zinc et son bouquet serré : fleurs tournées de tous côtés, feuilles qui débordent."""
    R = random.Random(graine); r = h * 0.36; A.tour(0, 0, 0, [(r * 0.78, 0), (r * 0.98, h * 0.93), (r * 1.06, h * 0.96), (r * 0.98, h)], 'metal', 11); A.tour(0, 0, h * 0.45, [(r * 0.89, 0), (r * 0.92, 0.014)], 'metal', 11)
    for i in range(n):
        t = 2.4 * i + R.uniform(-0.3, 0.3); q = r * 1.25 * math.sqrt((i + 0.4) / n); p = (q * math.cos(t), q * math.sin(t) * 0.9, h + r * (1.25 - 0.75 * (q / r / 1.25) ** 2) + R.uniform(-0.02, 0.03)); fleur(A, p, R.uniform(0.045, 0.068), tons[i % len(tons)], 'c-mimosa' if tons[i % len(tons)] != 'c-mimosa' else 'c-bois', 6 if i % 2 else 8, (math.cos(t) * q / r, 0.6 + math.sin(t) * 0.5, 0.75), graine * 9 + i)
    [feuille_papier(A, (r * 0.7 * math.cos(t), r * 0.7 * math.sin(t), h), (math.cos(t), math.sin(t) * 0.6, R.uniform(0.1, 0.9)), R.uniform(0.12, 0.18), 0.03, 'c-feuille' if k % 2 else 'c-tendre') for k, t in enumerate(math.pi * j / 4.5 + 0.2 for j in range(9))]
def paille(A, r=0.17, ruban='c-coquelicot'):
    """Un chapeau de paille à large bord un peu gondolé, son ruban et une fleur."""
    T = TOUR(14); nappe(A, [[(q * r * math.sin(t), q * r * math.cos(t), z + w * math.sin(3 * t + 1)) for t in T] for q, z, w in ((0.5, 0.03, 0), (1.0, 0.012, 0.014))], 'c-paille', dos='c-paille')
    A.tour(0, 0, 0, [(0.505 * r, 0.026), (0.5 * r, 0.062)], ruban, 14); A.tour(0, 0, 0, [(0.5 * r, 0.062), (0.44 * r, 0.115), (0.3 * r, 0.132), (0, 0.128)], 'c-paille', 14); fleur(A, (0.45 * r, 0.42 * r, 0.05), 0.035, 'c-creme', 'c-mimosa', 5, (0.6, 0.8, 0.4))
def robe_fleurie(A, imprime_, style, graine=1):
    """Une femme de vitrine en robe imprimée. `style` : 'corolle' (ceinturée, jupe ronde, manches ballon), 'longue' (volant jusqu'aux chevilles, manches longues), 'chemise' (droite, col et boutons), 'bretelles' (dos nu, grand volant d'épaules, chapeau de paille)."""
    R = random.Random(graine); P = ((-0.085, 0.04), (0.08, -0.02)) if graine % 2 else ((-0.075, -0.02), (0.09, 0.05)); A.tour(0, 0, 0, [(0.17, 0), (0.17, 0.012), (0, 0.014)], 'c-bois', 12); mat = imprime_; peau = 'c-peau'; torse(A, cou=False, vetu=style != 'bretelles')
    VE.tete(A, 1.545, peau, 0.012, 0.05 * (-1) ** graine); [VE.soulier(A, x, y, 0.014, a, {'corolle': 'c-coquelicot', 'longue': 'c-paille', 'chemise': 'c-bois', 'bretelles': 'c-paille'}[style], 0.235, 0.05, 'c-bois') for (x, y), a in zip(P, (-0.25, 0.3))]
    if style != 'longue': VE.jambes(A, 0.6, P, peau)
    if style == 'corolle':
        haut_robe(A, mat, 1.45, 0.17, 1.44, 1.08, serre=3); jupe(A, mat, [(1.07, 0.128, 0.098, 0, 0), (0.95, 0.205, 0.16, 0.05, 0), (0.74, 0.305, 0.25, 0.1, 0.002), (0.52, 0.37, 0.305, 0.115, 0.012)], 24, 4, 1, graine); ceinture(A, 'c-creme', 1.045, 1.095, 0.007, [(1.07, 0.128, 0.098), (0.95, 0.205, 0.16)])
        i0 = len(A.F); noeud(A, 0.2, 'c-creme', 'c-creme', 0.045, 1.3, 4, 2, 2); t = A.tourner(np.array((0.07, 0.122, 1.07))); A.F[i0:] = [(q + t, *u) for q, *u in A.F[i0:]]
        for g in (-1, 1): tissu(A, tuyau([(g * 0.125, 0, 1.45), (g * 0.18, 0, 1.42), (g * 0.232, 0, 1.345), (g * 0.25, -0.005, 1.27)], (0.05, 0.084, 0.09, 0.05), 7), mat, 4, 3); VE.bras(A, g, (0.19, 0, 1.39), (0.27, -0.05, 1.14), ((0.17, 0.09, 1.04) if g < 0 else (0.27, 0.05, 0.9)), peau, (0.043, 0.036, 0.025), peau, n=6)
    elif style == 'longue':
        haut_robe(A, mat, 1.47, 0.1, 1.47, 1.1, serre=3); jupe(A, mat, [(1.105, 0.132, 0.102, 0, 0), (0.92, 0.19, 0.15, 0.03, 0), (0.68, 0.222, 0.182, 0.065, 0), (0.42, 0.255, 0.215, 0.08, 0.004)], 20, 4, 1, graine); jupe(A, mat, [(0.45, 0.262, 0.222, 0.05, 0.003), (0.29, 0.315, 0.272, 0.12, 0), (0.12, 0.35, 0.3, 0.15, 0.01)], 24, 4, 1, graine + 1); ceinture(A, 'c-bois', 1.08, 1.114, 0.007, [(1.105, 0.132, 0.102), (0.92, 0.19, 0.15)])
        for g in (-1, 1): e, c, p = ((g * 0.12, 0, 1.445), (g * 0.25, -0.03, 1.16), (g * 0.24, 0.06, 0.93) if g > 0 else (-0.2, 0.12, 1.02)); tissu(A, tuyau([e, (g * 0.19, 0, 1.38), c, p], (0.045, 0.062, 0.062, 0.07), 7), mat, 4, 3); q = np.array(p) - c; q /= np.linalg.norm(q); tissu(A, tuyau([np.array(p) - q * 0.01, np.array(p) + q * 0.035], (0.036, 0.034), 6), 'c-bois'); VE.main_(A, np.array(p) + q * 0.03, np.array(p) + q * 0.17, peau)
    elif style == 'chemise':
        haut_robe(A, mat, 1.48, 0.12, 1.485, 1.08, serre=5, o=0.012); jupe(A, mat, [(1.085, 0.136, 0.106, 0, 0), (0.92, 0.19, 0.147, 0.025, 0), (0.68, 0.216, 0.168, 0.045, 0), (0.42, 0.236, 0.19, 0.07, 0.006)], 20, 4, 1, graine)
        for g in (-1, 1): ruban_corps(A, [(g * 0.022, 1.352), (g * 0.058, 1.388), (g * 0.086, 1.43), (g * 0.094, 1.462)], 0.046, 'c-creme', 0.022); tissu(A, tuyau([(g * 0.12, 0, 1.445), (g * 0.19, 0, 1.38), (g * 0.262, -0.03, 1.17)], (0.045, 0.066, 0.062), 7), mat, 4, 3); tissu(A, tuyau([(g * 0.258, -0.028, 1.185), (g * 0.268, -0.033, 1.145)], (0.067, 0.067), 7), 'c-creme'); VE.bras(A, g, (0.19, 0, 1.39), (0.27, -0.035, 1.14), ((0.24, 0.09, 0.93) if g > 0 else (0.17, 0.13, 1.05)), peau, (0.043, 0.036, 0.025), peau, n=6)
        B = [(1.36, 0.122), (1.26, 0.147), (1.14, 0.128)] + [(0.96, 0.152), (0.82, 0.17), (0.66, 0.182), (0.5, 0.196)]; [A.face([(0.004 + r * math.cos(t), y + 0.004, z + r * math.sin(t)) for t in (math.pi / 2 * k + 0.785 for k in range(4))], 'c-creme', (0, 1, 0)) for z, y in B for r in (0.013,)]; ceinture(A, 'c-bois', 1.05, 1.092, 0.012, [(1.085, 0.136, 0.106), (0.92, 0.19, 0.147)])
    else:
        h = haut_robe(A, mat, 1.38, 0.07, 1.3, 1.08, serre=1.2, aisselle=0.05); bretelles(A, 'c-coquelicot', h, 0.7, 0.02); tissu(A, [[(np.array(peau_corps(t, max(1.2, h(t) + 0.012 - 0.115 * k), 0.014 + 0.034 * k + (0.016 * k if j % 2 else -0.006 * k)))) for j, t in enumerate(TOUR(18))] for k in (0, 0.5, 1)], mat, 4, 3)
        jupe(A, mat, [(1.085, 0.13, 0.1, 0, 0), (0.92, 0.2, 0.156, 0.05, 0), (0.66, 0.27, 0.22, 0.095, 0), (0.38, 0.32, 0.268, 0.115, 0.012)], 24, 4, 1, graine); ceinture(A, 'c-coquelicot', 1.055, 1.087, 0.007, [(1.085, 0.13, 0.1), (0.92, 0.2, 0.156)])
        for g in (-1, 1): VE.bras(A, g, (0.185, 0, 1.4), (0.255, -0.03, 1.15), ((0.255, 0.05, 0.9) if g < 0 else (0.2, 0.12, 1.0)), peau, (0.043, 0.036, 0.025), peau, n=6)
        i0 = len(A.F); paille(A, 0.19); t = A.tourner(np.array((0, -0.01, 1.655))); A.F[i0:] = [(q + t, *u) for q, *u in A.F[i0:]]


def sophie_flore(a, b):
    """Bois vert, longue banne sapin aux lettres crème à empattements, la porte au milieu ; dans chaque glace deux femmes en robe fleurie, jamais la même coupe ni le même imprimé, une guirlande de fleurs de papier au-dessus, des seaux de zinc pleins de bouquets."""
    A = Atelier('florine', a, b, matieres((58, 92, 70), VERT_FLORE, (44, 72, 54), (176, 180, 182)), {'c-bandeau': (58, 92, 70, 0.95), 'c-ourlet': (38, 70, 52), 'c-dessous': (54, 92, 70), 'c-peau': (238, 226, 206, 0.55), 'c-bois': (134, 88, 52, 0.45), 'c-creme': (248, 240, 222), 'c-coquelicot': (208, 48, 42), 'c-rose': (242, 160, 170), 'c-mimosa': (244, 192, 60), 'c-bleu': (74, 104, 176), 'c-feuille': (62, 112, 66), 'c-tendre': (134, 168, 92), 'c-paille': (222, 188, 126), 'c-ombre': (110, 84, 72)}, LAMPES_FLORE, VE.AMBIANCE, VE.CHAUD, metier=VE.palette(), **LARGE)
    l = nom(A, 'florine', VERT_FLORE)
    def papier(d, l_, h):
        d.rectangle([l_ * 0.05, h * 0.04, l_ * 0.95, h * 0.96], outline=VERT_FLORE, width=3); x, y = l_ / 2, h * 0.25
        for k in range(6): t = math.pi * k / 3; u, v, r = x + math.cos(t) * h * 0.08, y + math.sin(t) * h * 0.08, h * 0.062; d.ellipse([u - r, v - r, u + r, v + r], fill=(208, 48, 42))
        d.ellipse([x - h * 0.05, y - h * 0.05, x + h * 0.05, y + h * 0.05], fill=(244, 192, 60)); [mot(d, l_ / 2, h * y, h * q, t, VERT_FLORE, 0.15) for t, y, q in (('ROBES', 0.58, 0.11), ('FLEURIES', 0.73, 0.08), ('ET JUPES', 0.87, 0.07))]
    for m in ('coquelicots', 'marguerites', 'mimosas', 'pivoines'): A.tuile(m, imprime(m))
    A.tuile('papier', feuille(80, 88, (248, 240, 222), papier)); E.horaires(A, encre=VERT_FLORE); E.voiles(A, fenetre=REFLET); baies, porte = ((0.2, 2.05), (3.55, 5.4)), (2.15, 3.45)
    salle(A, VE.salle, ('robes', None, 'couleurs'), comptoir=(3.3, 4.6), sol='chene', mur='c-ivoire', meuble='c-vert', tapis=(1.9, 3.7, -2.3, -1.1, 'c-corail')); [estrade(A, max(0.06, x - 0.28 * (x < 1)), min(A.L - 0.06, y + 0.28 * (y > 5)), ZF, 'chene') for x, y in baies]; teintes(A, TEINTES_FLORE); VE.poser(A, debout(GARNI_FLORE))
    for s, d, g, m, t, k in ((0.68, -0.5, 14, 'coquelicots', 'corolle', 1), (1.52, -0.58, 4, 'marguerites', 'longue', 2), (4.08, -0.56, -6, 'mimosas', 'chemise', 3), (4.93, -0.5, -14, 'pivoines', 'bretelles', 4)): chez(A, robe_fleurie, s, d, ZF, g, m, t, k)
    for x, y, g in ((0.27, 1.98, 1), (3.62, 5.33, 2)): guirlande(A, x, y, 2.86, -0.3, g)
    chez(A, seau, 1.12, -0.26, ZF, 0, 0.2, ('c-coquelicot', 'c-creme', 'c-mimosa'), 1, 7); chez(A, seau, 4.52, -0.25, ZF, 0, 0.21, ('c-bleu', 'c-creme', 'c-rose'), 3, 7); chez(A, paille, 1.84, -0.26, ZF, 10, 0.16, 'c-bleu')
    chez(A, seau, 2.75, -1.75, TV + 0.012, 0, 0.18, ('c-mimosa', 'c-creme', 'c-coquelicot'), 4, 7)
    facade(A, baies, porte, ZF, 3.1, (3.78, 3.87), caissons=1, meneaux=1); store(A, 1.2, 3.74, 3.29, 0.44, (0.1, 2.1, 3.5, 5.5), 12, l)
    A.part = 'papiers'; E.affiche(A, 'papier', 2.62, 1.22, 0.36, 0.396, -0.035); E.pied(A, 0, A.L)
    return a_lombre(allege(A))


RECETTES = {'etamine': (etame, HAUT), 'serenade': (aubaine, HAUT), 'florine': (sophie_flore, HAUT), 'dimanche': (weekend, HAUT), 'tourmaline': (rubber, HAUT), 'artus': (arthus, HAUT), 'madeleine': (madeleine, HAUT), 'croizel': (croizel, HAUT), 'jamais': (jamais, HAUT), 'centrale': (centrale, HAUT), 'cuvex': (cuvex, HAUT), 'caramel': (caramel, HAUT),
            'kuiten': (kuiten, HAUT), 'cosy': (cosy, HAUT), 'village': (village, HAUT), 'baleine': (gateau, HAUT), 'iksolo': (kikks, HAUT), 'jacadabra': (jacadit, HAUT)}      # la recette et le plafond de sa pièce
