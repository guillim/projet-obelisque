"""Les devantures en haute définition de `georgev` (docs/lieux/devantures-hd.md) : une faite à la main, les autres posées par `pres_auto.py`.

T1396 : le McDonard's des Champs-Élysées, 18,7 m, au soleil. La pose automatique s'arrête à 14 m, et demande 330 triangles par mètre : ici, plus que la borne d'une devanture.
Son dedans est celui de la chaîne, rangé par `chaine_rapide.disposer_large` ; son dehors, celui de la devanture simple, à ses cotes (`devantures.json`, `macadamsg`)."""
import numpy as np

import chaine_rapide as CH
import etalages_pres as E
import metier_mcdonard as MD
from devanture_pres import GAIN, KM, Atelier
from etalages_pres import SOL

PROF, HAUT = 3.0, 2.95
GAIN_ICI = (2.43, 2.38, 2.36)                                                       # le soleil rase cette façade : le gain de l'ombre y donnait une pierre orange ; celui-ci rend le crème de la simple, mesuré en jeu
L = 18.7
Z, V, H, CORNICHE = 0.42, 3.9, 4.58, 4.67                                           # le bas et le haut des glaces, le haut du bandeau, le dessus de la corniche
PORTE, BAIES, PILES = (3.6, 4.9), ((0.2, 3.5), (5.0, 18.5)), ((0.0, 0.2), (18.5, L))
PIERRE = -0.03                                                                      # B1108 : la pierre affleure ici la façade, les retours y entrent de 3 cm
NOMS = (L / 4, 3 * L / 4)                                                           # le nom est écrit deux fois, comme sur la simple
DEDANS = CH.disposer_large(MD, L, PORTE, sans=('tablette', 'plateau-burger', 'gobelets'))      # 6 000 triangles pour 18,7 m : les sept tables, les bornes et la vitrine à desserts d'abord


def macadamsg(a, b):
    """Piles et soubassement crème, châssis noirs, porte vitrée, bandeau blanc et son nom deux fois ; derrière, la chaîne."""
    A = Atelier('macadamsg', a, b, {'blanc': ((244, 226, 206), 'peint', 0.06, 0.45, 0.0, 0), 'bois': ((174, 172, 169), 'peint', 0.08, 0.45, 0.0, 1), 'cadre': ((24, 23, 25), 'peint', 0.2, 0.45, 0.0, 2), 'use': ((158, 156, 152), 'peint', 0.3, 0.7, 0.0, 3), 'laiton': ((154, 118, 66), 'brosse', 0.12, 0.45, 0.5, 4), 'seuil': ((118, 113, 107), 'pierre', 0.16, 0.9, 0.0, 8)},
        {'c-lettre': (19, 17, 19), 'c-tranche': (52, 50, 52)}, DEDANS['lampes'], MD.AMBIANCE, MD.CHAUD, metier=MD.palette(), taille=(592, 232), y0=0, libres=((512, 0, 592, 232),))
    E.horaires(A, (246, 243, 234), (38, 36, 38)); E.voiles(A, ciel=(100, 92, 88), fenetre=(168, 160, 148)); MD.salle(A, **DEDANS['salle']); MD.poser(A, DEDANS['pieces'])
    with A.dedans():                                                                # la salle finit à 2,95 m, la glace à 3,9 : une retombée de lames et son filet cachent le chant du plafond
        A.part = 'retombee'
        for x0, x1 in BAIES: A.pan(x0 - 0.05, x1 + 0.05, HAUT - 0.03, V + 0.01, -0.075, 'lames', 1.0); A.pan(x0 - 0.05, x1 + 0.05, HAUT - 0.03, HAUT + 0.02, -0.071, 'c-accent', k=1.1)
        A.bloc(PORTE[0] - 0.05, PORTE[1] + 0.05, -0.145, -0.06, HAUT - 0.03, V + 0.01, 'lames', 'fb')
    # --- la menuiserie
    A.part = 'menuiserie'
    for x0, x1, n in ((*BAIES[0], 2), (*BAIES[1], 5)): E.soubassement(A, x0, x1, Z, 'bois', 0.08, 0, 'cadre', 'use'); E.cadre(A, x0, x1, Z, V, 'cadre', n)
    for (x0, x1), g in zip(PILES, (-1, 1)):
        x, y = (x0, x1) if g < 0 else (x1, x0); A.pan(x0, x1, SOL - 0.02, V, 0.1, 'bois', 0.9); A.joue(x, PIERRE, 0.1, SOL - 0.02, V, 'bois', g, 0.9); A.joue(y, -0.09, 0.1, SOL - 0.02, V, 'bois', -g, 0.9)
        A.bloc(x0 - 0.01 * (g > 0), x1 + 0.01 * (g < 0), 0.1, 0.12, SOL - 0.02, 0.24, 'use', 'fgdh')
    for x0, x1 in ((PORTE[0] - 0.1, PORTE[0]), (PORTE[1], PORTE[1] + 0.1)): A.bloc(x0, x1, -0.07, 0.1, SOL - 0.02, V, 'bois', 'fgd', 0.9)
    E.porte(A, *PORTE, V, 'bois', 'laiton', vantaux=2)
    # --- le bandeau d'un bout à l'autre, sa corniche, ses retours
    A.part = 'bandeau'; A.pan(0, L, V, H, 0.14, 'blanc', 3.2, k=1.12); A.plat(0, L, -0.07, 0.14, V, 'bois', False, 3.2); A.moulure(0, L, [(0.14, H - 0.03), (0.17, H - 0.025), (0.19, H), (0.24, H + 0.015), (0.24, CORNICHE), (PIERRE, CORNICHE)], 'bois', fin=3.2)
    for x, g in ((0, -1), (L, 1)):                                                  # B1108 : le bout de la corniche est fermé
        A.joue(x, PIERRE, 0.14, V, CORNICHE, 'bois', g)
        for P in (((0.14, H - 0.03), (0.19, H), (0.24, H + 0.015), (0.24, CORNICHE)), ((0.14, H - 0.03), (0.24, CORNICHE), (0.14, CORNICHE))): A.face([(x, d, z) for d, z in P], 'bois', (g, 0, 0), u=[0.1 * i for i in range(len(P))])
    A.part, n = 'nom', len(A.F); [A.lettres("MCDONARD'S", s, (V + H) / 2 - 0.2175, 0.14, 0.435, 'c-lettre', 'c-tranche', 0.26, 0.16, 'baton', 0.035) for s in NOMS]
    vues = [i for i, q in enumerate(A.F) if i < n or q[2] != 'c-tranche' or q[1][0][2] <= 0.3]; A.F, A.de = [A.F[i] for i in vues], [A.de[i] for i in vues]      # le dessus des lettres, à plus de 4 m : personne ne le voit
    E.pied(A, 0, L)
    # --- B1087 : le soleil rase cette façade. La salle et ses pièces, cuites comme à l'ombre, lui tournent le dos ; le bandeau et son nom aussi, comme ceux de la simple, qui restent d'un blanc froid
    peindre, mailler = A.textures, A.mailles
    def textures(): X, M = peindre(); M[0]['coul'] = [round(c * GAIN * KM, 4) for c in GAIN_ICI]; return X, M
    def mailles():
        X = mailler(); nf = np.array((A.n[0], 0.0, -A.n[1]))
        for m, bas, haut in ((X[1], -9, 9), (X[0], V + 0.005, H - 0.04)):
            P, n = np.asarray(m['position']), m['normal']; d = (P - (A.a[0], 0, -A.a[1])) @ nf; vues = (abs(n - nf).max(1) < 1e-6) & (P[:, 1] >= bas - 0.01) & (P[:, 1] <= haut + 0.05) & ((d > 0.13) & (d < 0.185) | (bas < 0)); n[vues] *= -1
        A.poses = [(*q[:5], -1) for q in A.poses]; return X
    A.textures, A.mailles = textures, mailles
    return A


RECETTES = {'macadamsg': (macadamsg, HAUT)}                                         # la recette et le plafond de sa pièce
