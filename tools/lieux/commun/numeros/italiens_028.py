"""26-28, boulevard des Italiens (lieu `capucines`, T876) : le restaurant de y 270 à 292, deux clefs d'une même maison.
`qui_est_la.py` (29 déc. 2026) : « Ma! Le Bouillon Chic Italien » (restaurant), OpenStreetMap du 2026-08-15, rien contre lui ; il reste (indépendant, nom réel).
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement. Mètres depuis le bord gauche vu de la rue (l'ouest) et depuis le trottoir.

Long store à l'est du coin de la rue des Italiens (`ita28-restaurant`)
  police : écriture liée rouge brique, pleins et déliés, sur la pierre au-dessus du store (« Le Bouillon  Chic Italien ») et sur le bandeau d'angle crème
  couleurs : toile crème, bords et joues rouge orangé, pierre claire, bandeau d'angle crème sous une corniche vert sombre, bois blond, fond sombre
  mesures (vue redressée du 29 oct.) : nom sur la pierre long de 0,40 fois le store, lettres de 0,3 m, au milieu ; nom du coffre sur la moitié du coffre
  forme en gros : un long store incliné, profond, et ses glaces à poteaux crème et lisses blondes (le coffre d'angle et sa porte : au coin, `italiens_026.py`)
  enseigne sur la rue : aucune
  signes distinctifs : le bord rouge du store

Suite du front (`ita28-restaurant-b`)
  police : signature « Ma! » rouge, fine, au bas du pan vers le bout droit (0,9 × 0,35 m, à 0,6 m du bout) ; « Le Bouillon Chic Italien » fin, brun rouge, sur le lambrequin (2,3 m)
  couleurs : toile crème, joues rouge orangé, poteaux crème, lisses blondes
  forme en gros : un store incliné et profond sur toute la largeur, une joue à chaque bout, glaces basses
  enseigne sur la rue : aucune
  signes distinctifs : la signature « Ma! » sur la toile ; au-dessus, une inscription sombre illisible sur les photos (rendue par un simple trait, 2,6 m)
Vitrine : fond sombre uni (la salle n'est pas à ce dessin ; l'ancienne devanture générique montrait un décor clair que le café sombre ne garde pas)."""
from devantures_outils import Panneau, aplat, uni

LIEU = 'capucines'

CREME, ROUGE, LETTRE, PIERRE = (238, 224, 190), (204, 70, 40), (152, 30, 26), (200, 188, 166)
VERT, BOIS, SOMBRE, POTEAU = (44, 62, 50), (192, 160, 112), (34, 28, 24), (232, 222, 198)

# écriture liée, à nous : capitales et minuscules (hauteur d'x 0,5 ; montantes 1), chaque lettre rejoint la suivante au pied
CURSIF = {
    'L': (0.66, [[(0.52, 0.86), (0.42, 1.0), (0.28, 0.92), (0.26, 0.6), (0.2, 0.2), (0.08, 0.01), (-0.02, 0.07), (0.08, 0.15), (0.3, 0.03), (0.5, 0.0), (0.68, 0.14)]]),
    'B': (0.66, [[(0.2, 0.92), (0.16, 0.5), (0.08, 0.0)], [(-0.02, 0.76), (0.14, 0.97), (0.42, 0.98), (0.5, 0.82), (0.36, 0.62), (0.18, 0.54), (0.4, 0.52), (0.52, 0.34), (0.42, 0.08), (0.22, 0.0), (0.08, 0.06)]]),
    'C': (0.64, [[(0.56, 0.8), (0.46, 0.98), (0.3, 0.97), (0.12, 0.72), (0.04, 0.36), (0.14, 0.05), (0.36, 0.02), (0.58, 0.18)]]),
    'I': (0.46, [[(0.06, 0.82), (0.2, 0.98), (0.38, 0.93), (0.32, 0.6), (0.22, 0.2), (0.1, 0.01), (0.0, 0.08), (0.1, 0.17), (0.28, 0.1), (0.46, 0.14)]]),
    'e': (0.44, [[(0.0, 0.14), (0.14, 0.22), (0.31, 0.36), (0.25, 0.5), (0.13, 0.45), (0.07, 0.24), (0.14, 0.04), (0.29, 0.02), (0.44, 0.14)]]),
    'o': (0.48, [[(0.0, 0.14), (0.1, 0.4), (0.24, 0.51), (0.37, 0.43), (0.38, 0.22), (0.27, 0.03), (0.13, 0.05), (0.08, 0.22), (0.14, 0.42), (0.26, 0.47), (0.36, 0.36), (0.48, 0.4)]]),
    'u': (0.5, [[(0.0, 0.14), (0.1, 0.5), (0.06, 0.14), (0.14, 0.02), (0.28, 0.14), (0.37, 0.5), (0.32, 0.14), (0.4, 0.02), (0.5, 0.14)]]),
    'i': (0.28, [[(0.0, 0.14), (0.12, 0.5), (0.07, 0.12), (0.15, 0.02), (0.28, 0.14)], [(0.14, 0.66), (0.17, 0.74)]]),
    'l': (0.32, [[(0.0, 0.14), (0.2, 0.52), (0.3, 0.86), (0.24, 1.0), (0.16, 0.86), (0.1, 0.4), (0.1, 0.09), (0.18, 0.02), (0.32, 0.14)]]),
    'n': (0.48, [[(0.0, 0.14), (0.1, 0.5), (0.02, 0.0)], [(0.06, 0.26), (0.18, 0.47), (0.3, 0.49), (0.31, 0.32), (0.27, 0.07), (0.35, 0.02), (0.48, 0.14)]]),
    'h': (0.48, [[(0.0, 0.14), (0.2, 0.6), (0.3, 0.92), (0.22, 0.99), (0.15, 0.82), (0.04, 0.0)], [(0.08, 0.25), (0.2, 0.46), (0.32, 0.47), (0.31, 0.3), (0.28, 0.07), (0.36, 0.02), (0.48, 0.14)]]),
    'c': (0.42, [[(0.35, 0.4), (0.28, 0.5), (0.14, 0.45), (0.07, 0.25), (0.13, 0.04), (0.28, 0.02), (0.42, 0.14)]]),
    't': (0.36, [[(0.0, 0.14), (0.14, 0.5), (0.24, 0.84), (0.16, 0.4), (0.11, 0.12), (0.2, 0.02), (0.36, 0.14)], [(0.02, 0.6), (0.34, 0.62)]]),
    'a': (0.52, [[(0.4, 0.4), (0.3, 0.51), (0.13, 0.43), (0.06, 0.18), (0.15, 0.02), (0.3, 0.13), (0.42, 0.5), (0.35, 0.14), (0.41, 0.02), (0.52, 0.14)]]),
    ' ': (0.3, []), '#': (0.6, []),
    # la signature du store : un « M » d'un seul trait à deux pointes, un « a » rond et le point d'exclamation penché
    'M': (1.12, [[(-0.02, 0.0), (0.12, 0.42), (0.3, 1.0), (0.34, 0.62), (0.4, 0.26), (0.56, 0.6), (0.76, 1.0), (0.77, 0.56), (0.8, 0.14), (0.92, 0.02), (1.1, 0.16)]]),
    '!': (0.3, [[(0.24, 1.0), (0.17, 0.66), (0.12, 0.32)], [(0.07, 0.03), (0.09, 0.07)]])}


def ecrit(p, x0, x1, z, h, texte, e=0.15, c=LETTRE):
    p.plume(x0, x1, z, h, texte, c, e, 0.3, CURSIF)


def images():
    r = {'italiens028-creme': uni(CREME), 'italiens028-rouge': uni(ROUGE), 'italiens028-pierre': uni(PIERRE), 'italiens028-vert': uni(VERT),
         'italiens028-bois': uni(BOIS), 'italiens028-lueur': uni((226, 158, 76)), 'italiens028-trait': uni((78, 62, 56)), 'italiens028-sombre': uni(SOMBRE), 'italiens028-poteau': uni(POTEAU)}
    # le nom sur la pierre, d'un seul tenant
    p = Panneau(3.3, 0.38, 62, PIERRE); ecrit(p, 0.08, 3.22, 0.05, 0.29, 'Le Bouillon Chic Italien', 0.14); r['italiens028-pierre-nom'] = p.fini()
    # le bandeau d'angle : nom discret, au milieu
    c = Panneau(2.9, 0.86, 50, CREME); c.rect(0, 0, 2.9, 0.07, ROUGE); c.rect(0, 0.8, 2.9, 0.86, ROUGE); c.rect(0, 0, 0.05, 0.86, ROUGE); c.rect(2.85, 0, 2.9, 0.86, ROUGE); ecrit(c, 0.7, 2.2, 0.32, 0.22, 'Le Bouillon Chic', 0.12); r['italiens028-angle'] = c.fini()
    # la signature au bas de la toile
    m = Panneau(1.1, 1.5, 45, CREME); ecrit(m, 0.08, 1.02, 0.1, 0.46, 'Ma!', 0.09); r['italiens028-ma'] = m.fini()
    v = Panneau(2.4, 0.27, 56, CREME); ecrit(v, 0.06, 2.34, 0.04, 0.19, 'Le Bouillon Chic Italien', 0.11, (128, 76, 62)); r['italiens028-lambrequin'] = v.fini()
    return r


ZM, ZB, D1, ZL = 3.42, 2.55, 1.35, 2.18   # store : au mur, au bord, saillie, bas du lambrequin
ZG = 2.6                                   # haut des glaces


def pente(F, a, b, nom):
    """Toile inclinée, du mur au bord : une seule pièce texturée."""
    u0, u1, v0, v1 = F.R.uv('italiens028-' + nom, 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(a, D1, ZB), F.q(b, D1, ZB), F.q(b, 0.1, ZM), F.q(a, 0.1, ZM)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def store(F, a, b, H):
    """Lambrequin crème bordé de rouge, liseré rouge au mur et joues rouge orangé."""
    aplat(F, a, b, ZM - 0.03, ZM + 0.09, 0.11, 'italiens028-rouge')
    aplat(F, a, b, ZL + 0.02, ZL + 0.07, D1 + 0.005, 'italiens028-rouge'); aplat(F, a, b, ZL + 0.07, ZB, D1, 'italiens028-creme')
    aplat(F, a, b, ZB - 0.035, ZB + 0.012, D1 + 0.008, 'italiens028-rouge')
    for s, g in ((a, -1), (b, 1)):
        F.E.rel([F.q(s, 0.1, ZM + 0.02), F.q(s, D1, ZB), F.q(s, D1, ZL + 0.02), F.q(s, 0.1, ZL + 0.3)], (F.t[0] * g, F.t[1] * g, 0), ROUGE, 1.2)


def lueurs(F, a, b):
    """Quelques lampes chaudes derrière les glaces, à des places inégales."""
    for u, z, l in ((0.11, 1.78, 0.34), (0.19, 1.62, 0.2), (0.46, 1.84, 0.3), (0.71, 1.66, 0.38), (0.87, 1.8, 0.22)):
        s = a + (b - a) * u; aplat(F, s, s + l, z, z + 0.17, -0.11, 'italiens028-lueur')


def glaces(F, a, b, poteaux):
    """Fond sombre uni, glace, soubassement, lisses blondes, poteaux crème."""
    aplat(F, a, b, 0.0, ZG, -0.12, 'italiens028-sombre'); F.verre(a, b, 0.45, ZG, 0.0, False)
    aplat(F, a, b, 0.0, 0.42, 0.05, 'italiens028-bois')
    for z in (0.95, 1.55): aplat(F, a, b, z, z + 0.07, 0.04, 'italiens028-bois')
    for s in poteaux: aplat(F, s - 0.1, s + 0.1, 0.0, ZG, 0.08, 'italiens028-poteau')


def pierre(F, a, b, z0, H):
    aplat(F, a, b, z0, H, 0.03, 'italiens028-pierre')


def restaurant(F, s0, s1, H):
    """Le long store et le nom sur la pierre ; le coffre d'angle est au coin de la rue des Italiens, dessiné par le 26 (`italiens_026.py`, T912)."""
    k = s0 + 3.0
    glaces(F, s0, s1, [s0 + 0.15, k + 0.15, *(k + (s1 - k) * f for f in (1 / 3, 2 / 3)), s1 - 0.1])
    pierre(F, s0, s1, ZM, H); F.mur(k + (s1 - k) * 0.5 - 1.65, k + (s1 - k) * 0.5 + 1.65, ZM + 0.14, ZM + 0.52, 0.06, 'italiens028-pierre-nom')
    # le store, sur toute sa longueur
    g0 = s0 + 0.05; pente(F, g0, g0 + 0.55, 'rouge'); pente(F, g0 + 0.55, s1 - 0.05, 'creme'); store(F, g0, s1 - 0.05, H); lueurs(F, k, s1)


def suite(F, s0, s1, H):
    """Store sur toute la largeur, la grande signature au milieu de la toile, lambrequin au nom."""
    glaces(F, s0, s1, [s0 + 0.15, s0 + (s1 - s0) / 3, s0 + 2 * (s1 - s0) / 3, s1 - 0.15])
    pierre(F, s0, s1, ZM, H)
    a, b = s0 + 0.08, s1 - 0.08; lueurs(F, a, b)
    pente(F, a, b - 1.6, 'creme'); pente(F, b - 1.6, b - 0.5, 'ma'); pente(F, b - 0.5, b, 'creme'); store(F, a, b, H)
    F.mur(b - 4.7, b - 2.3, ZL + 0.06, ZB - 0.04, D1 + 0.025, 'italiens028-lambrequin')
    aplat(F, b - 4.9, b - 2.3, ZM + 0.22, ZM + 0.3, 0.06, 'italiens028-trait')

FACADES = {'ita28-restaurant': restaurant, 'ita28-restaurant-b': suite}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
_loin = ((0.0, ZL, -0.05, SOMBRE), (ZL, ZM, 0.05, (222, 200, 164)), (ZM, None, 0.02, (170, 160, 140)))
LOIN = {'ita28-restaurant': _loin, 'ita28-restaurant-b': _loin}
