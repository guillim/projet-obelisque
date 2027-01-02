"""T1399 : les devantures en haute définition de la rue de Rivoli, des Pyramides à la place du Palais-Royal (docs/lieux/devantures-hd.md, « Sous les arcades : macadams »).

Le McDonard's du bout de l'îlot : quatre travées de `galerie_rivoli.py`, une seule salle derrière. Son dedans est celui de la chaîne, rangé par
`chaine_rapide.disposer_large` ; son dehors, celui de la simple, cote pour cote. Les piles et les pilastres de pierre, la voûte et l'arcade sont au lieu et y restent."""
import numpy as np
from PIL import Image

import chaine_rapide as CH
import etalages_pres as E
import facade_main as FM
import galerie_rivoli as GR
import metier_mcdonard as MD
from devanture_pres import Atelier
from devantures_outils import Panneau
from etalages_pres import SOL

PROF = MD.PROF
TRAVEES, L = 4, 14.29
W = L / TRAVEES                                                                     # une travée, d'un axe de pilastre à l'autre
S0, PORTE, BAIE, S1 = 0.42, (0.76, 1.69), (1.79, 2.82), 3.16                         # dans une travée : le bandeau commence, la porte, la glace, le bandeau finit
Z, V, H, CORNICHE = 0.2, 2.58, 3.26, 3.35                                           # le bas et le haut des glaces, le haut du bandeau, le dessus de sa corniche
FOND_PORTE = -0.24                                                                  # la porte est au fond de son embrasure
VRAIE = 1                                                                           # la travée dont la porte fait face aux bornes
ENSEIGNE, VITRINE = GR.C['macadams']
NOM, PIERRE, BLANC = ENSEIGNE[:3] if isinstance(ENSEIGNE, tuple) else (ENSEIGNE['nom'], ENSEIGNE['fond'], ENSEIGNE['c'])
DEDANS = CH.disposer_large(MD, L, tuple(W * VRAIE + s for s in PORTE))


def bandeau():
    """Le bandeau de pierre claire et son nom en blanc, le dessin de la simple en plus fin : l'ombre portée des lettres et un grain en plus, sur une pierre un ton plus sourde : blanc sur crème, le nom se perdait. Peint : en relief, les quatre noms prenaient 2 640 triangles."""
    l, h = S1 - S0, H - V; fond = tuple(round(v * 0.85) for v in PIERRE); p = Panneau(l, h, 190, fond); e, esp = ENSEIGNE[4:6]; c = 0.27; w = 0.76 * l; x, z = (l - w) / 2, (h - c) / 2
    for d, q in ((0.026, 0.84), (0.015, 0.56)): p.baton(x + 0.6 * d, x + w + 0.6 * d, z - d, c, NOM, tuple(round(v * q) for v in fond), e=e, esp=esp)
    p.baton(x, x + w, z, c, NOM, BLANC, e=e, esp=esp); v = np.asarray(p.fini()[0])[..., :3].astype(float); r = np.random.default_rng(1399)
    return np.clip(v * (1 + 0.018 * r.standard_normal(v.shape[:2])[..., None]), 0, 255).astype(np.uint8)


def travee(A, o):
    """Le dehors d'une travée, entre ses piles de pierre : la porte en retrait, le montant, la glace, le bandeau et son nom."""
    p0, p1, b0, b1 = (o + s for s in (*PORTE, *BAIE)); a, b = o + S0, o + S1
    A.part = 'embrasures'                                                           # la pierre tourne dans la baie de la glace ; dans celle de la porte, c'est le dormant (`porte`)
    A.pan(p1, b0, SOL - 0.02, V, 0.02, 'pierre', 1.2); A.joue(b0, -0.3, 0.02, SOL, V, 'pierre', 1); A.joue(b1, -0.3, 0.021, SOL - 0.02, V, 'pierre', -1)
    A.part = 'menuiserie'; E.soubassement(A, b0, b1, Z, 'pierre', 0.0, 0, 'pierre'); E.cadre(A, b0, b1, Z, V, 'cadre', 1, 0.045, -0.07, 0.045)
    E.porte(A, p0, p1, V - 0.003, 'cadre', 'laiton', d=FOND_PORTE, soub=0.27, imposte=2.3, horaires=True)
    A.part = 'bandeau'; FM.mot(A, 'nom', a, V, S1 - S0, H - V, 0.14, 0.004); A.plat(a, b, -0.02, 0.14, V, 'pierre', False)
    for x, g in ((a, -1), (b, 1)): A.joue(x, -0.02, 0.14, V, H, 'pierre', g); A.joue(x, -0.02, 0.24, H, CORNICHE, 'pierre', g)
    A.moulure(a, b, [(0.14, H), (0.225, H), (0.24, H + 0.015), (0.24, CORNICHE - 0.012), (0.23, CORNICHE), (-0.02, CORNICHE)], 'pierre')


def macadams(a, b):
    A = Atelier('macadams', a, b, {'pierre': ((150, 138, 116), 'pierre', 0.1, 0.9, 0.0, 0), 'ombre': ((72, 68, 62), 'pierre', 0.1, 0.9, 0.0, 1), 'cadre': (VITRINE['cadre'], 'peint', 0.14, 0.45, 0.0, 2), 'laiton': ((154, 118, 66), 'brosse', 0.12, 0.45, 0.5, 3), 'seuil': ((118, 113, 107), 'pierre', 0.16, 0.9, 0.0, 8)},
        {}, DEDANS['lampes'], MD.AMBIANCE, MD.CHAUD, metier=MD.palette(), taille=(592, 368), y0=0, libres=((0, 232, 592, 368), (512, 0, 592, 232)))
    A.tuile('nom', A.image(Image.fromarray(bandeau())))
    E.horaires(A, (246, 243, 234), (38, 36, 38)); E.voiles(A, ciel=(120, 124, 130), fenetre=(150, 146, 138)); FM.salle(A, MD, DEDANS)
    for k in range(TRAVEES): travee(A, W * k)
    with A.dedans():                                                                # le dos des piles et des allèges : de biais, par la glace d'à côté, on voyait la rue à travers elles
        A.part = 'dos'; bords = [0.06, *(W * k + s for k in range(TRAVEES) for s in (PORTE[0], PORTE[1], BAIE[0], BAIE[1])), L - 0.06]
        for s0, s1 in zip(bords[::2], bords[1::2]): A.pan(s0, s1, SOL, 2.64, -0.3, 'c-fond', 0.9, dos=True)
    A.part = 'joints'; bords = [0.0, *(W * k + s for k in range(TRAVEES) for s in (PORTE[0], BAIE[1])), L]      # la pile avance de 2 cm sur la pierre du lieu : de biais, la salle claire passait par ce joint
    for s0, s1 in zip(bords[::2], bords[1::2]): A.pan(s0, s1, SOL - 0.02, V, -0.015, 'ombre', 1.3)
    for x, g in ((0.0, -1), (L, 1)): A.joue(x, -0.34, 0.02, SOL - 0.02, CORNICHE, 'ombre', g, 1.2)      # les deux bouts entrent dans la pierre, sous le pilastre (B1108)
    for k in range(TRAVEES): E.pied(A, W * k + BAIE[0], W * k + BAIE[1], 0.03, 0.3)
    return A


RECETTES = {'macadams': (macadams, MD.HAUT)}
