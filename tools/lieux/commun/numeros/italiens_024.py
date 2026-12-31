"""24, boulevard des Italiens (lieu `capucines`, T881) : le bar à l'angle de la rue Taitbout.
`qui_est_la.py` (29 déc. 2026) : « La Citadelle des Grands Boulevards » (bar), OpenStreetMap du 2026-08-16, rien contre lui (indépendant, nom réel).
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement, redressées sur le plan de la façade (90 texels par mètre ; longueurs à 10 % près).

Long bar (`ita24-bar`)
  police : au coin, néon turquoise « Citadelle » seul, tubes épais, tracé libre étalé en largeur (3,2 × 1 m), cerné de sombre. Le « La » n'est pas
    confirmé par les vues (une tache turquoise plus terne, illisible, à gauche) : retiré. Aucun texte sur le lambrequin : les petits traits rouges sont illisibles
  couleurs : store rayé pêche et crème, raies fines ; lambrequin vert-gris sombre, rampes rouge-rose ; globes orange ; bois presque noir ; pierre claire
  forme en gros : un store incliné, profond, sur toute la longueur (21 m vus, 9,6 m dans le jeu) ; dessous, un creux noir à montants inégaux et paravents bas
  enseigne sur la rue : le néon, au-dessus du store, au bout droit (l'angle)
  signes distinctifs : cinq rampes de lampes rouge-rose sur le lambrequin, les globes orange allumés dessous
Vitrine : fond brun très sombre, lueurs chaudes inégales (l'intérieur n'est pas à ce dessin ; le décor clair de la devanture ordinaire est retiré)."""
from devantures_outils import Panneau, aplat, uni

LIEU = 'capucines'

CREME, PECHE, LAMBR = (250, 222, 180), (238, 156, 104), (48, 56, 52)
BOIS, BAS, FOND, NOIR_, PIERRE, RAIL = (54, 46, 40), (36, 32, 31), (27, 21, 18), (9, 8, 8), (200, 188, 166), (38, 40, 36)
CERNE, TUBE = (4, 40, 48), (30, 232, 214)

# « Citadelle » au néon : tracé à nous, hauteur 1 (petites lettres 0,6) ; (avance, traits)
NEON = {
    'C': (0.76, [[(0.7, 0.86), (0.42, 1.0), (0.1, 0.62), (0.08, 0.2), (0.36, 0.0), (0.72, 0.16)]]),
    'i': (0.3, [[(0.14, 0.58), (0.08, 0.06), (0.28, 0.12)], [(0.14, 0.76), (0.18, 0.88)]]),
    't': (0.4, [[(0.24, 0.88), (0.1, 0.06), (0.36, 0.14)], [(0.02, 0.6), (0.38, 0.62)]]),
    'a': (0.54, [[(0.42, 0.56), (0.08, 0.3), (0.16, 0.02), (0.42, 0.56), (0.36, 0.04)]]),
    'd': (0.56, [[(0.4, 0.5), (0.08, 0.3), (0.16, 0.02), (0.4, 0.3)], [(0.56, 0.94), (0.36, 0.08), (0.52, 0.1)]]),
    'e': (0.48, [[(0.08, 0.28), (0.42, 0.42), (0.26, 0.6), (0.06, 0.2), (0.46, 0.08)]]),
    'l': (0.34, [[(0.1, 0.36), (0.32, 0.94), (0.08, 0.06), (0.32, 0.12)]])}


def images():
    r = {'italiens024-' + n: uni(c) for n, c in (('lambr', LAMBR), ('bois', BOIS), ('bas', BAS), ('fond', FOND), ('noir', NOIR_), ('pierre', PIERRE), ('rail', RAIL))}
    s = Panneau(9.6, 0.2, 20, CREME)                              # raies fines, à pas de 0,4 m
    for k in range(24): s.rect(k * 0.4, 0, k * 0.4 + 0.2, 0.2, PECHE)
    r['italiens024-raies'] = s.fini()
    m = Panneau(0.85, 0.17, 48, LAMBR)                            # une rampe : la barre rose-rouge et ses cinq ampoules
    k, h = m.im.width / 0.85, m.im.height
    m.d.rounded_rectangle([0, h * 0.08, m.im.width, h * 0.92], radius=h * 0.4, fill=(255, 30, 80))
    for i in range(5): x = (0.105 + i * 0.16) * k; m.d.ellipse([x - 0.055 * k, h * 0.2, x + 0.055 * k, h * 0.8], fill=(255, 184, 120))
    r['italiens024-lampe'] = m.fini()
    return r


def neon(F, a, z0, l, h, d):
    """Le nom en tubes : un cerne sombre derrière, le tube allumé devant ; chaque trait est un quadrilatère."""
    kx = l / sum(NEON[q][0] for q in 'Citadelle'); traits = []; x = a
    for q in 'Citadelle':
        for chemin in NEON[q][1]:
            P = [(x + u * kx, z0 + v * h) for u, v in chemin]; traits += list(zip(P, P[1:]))
        x += NEON[q][0] * kx
    for e, c, dd, k in ((0.175, CERNE, d, 1.0), (0.1, TUBE, d + 0.02, 1.5)):
        for (xa, za), (xb, zb) in traits:
            n = ((xb - xa) ** 2 + (zb - za) ** 2) ** 0.5; ux, uz = (xb - xa) / n * e / 2, (zb - za) / n * e / 2
            F.E.rel([F.q(xa - ux + uz, dd, za - uz - ux), F.q(xb + ux + uz, dd, zb + uz - ux), F.q(xb + ux - uz, dd, zb + uz + ux), F.q(xa - ux - uz, dd, za - uz + ux)], (*F.n, 0), c, k, lampe=True)


ZM, ZB, ZL, D1 = 3.55, 2.9, 2.45, 1.5   # store : au mur, au bord, bas du lambrequin, saillie
ZG = 2.75


def pente(F, a, b):
    u0, u1, v0, v1 = F.R.uv('italiens024-raies', 0, 1, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(a, D1, ZB), F.q(b, D1, ZB), F.q(b, 0.12, ZM), F.q(a, 0.12, ZM)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def bar(F, s0, s1, H):
    w = s1 - s0
    # le creux : fond noir brun, des trous plus noirs, des lueurs rondes inégales
    aplat(F, s0, s1, 0.0, ZG, -0.12, 'italiens024-fond')
    for u, z, l, h in ((0.02, 1.0, 1.1, 1.0), (0.45, 1.0, 0.7, 1.35), (0.74, 1.0, 1.5, 0.85)):
        aplat(F, s0 + w * u, s0 + w * u + l, z, z + h, -0.11, 'italiens024-noir')
    for u, z, r in ((0.17, 2.1, 0.17), (0.36, 1.6, 0.1), (0.59, 2.12, 0.15), (0.92, 1.95, 0.12)):     # quatre globes, en deux moitiés d'hexagone
        for h in (0.87 * r, -0.87 * r):
            F.E.rel([F.q(s0 + w * u - r, -0.09, z), F.q(s0 + w * u + r, -0.09, z), F.q(s0 + w * u + r / 2, -0.09, z + h), F.q(s0 + w * u - r / 2, -0.09, z + h)], (*F.n, 0), (255, 150, 52), 1.3, lampe=True)
    # les montants inégaux, les paravents bas
    for s, e, haut in ((0.05, 0.1, ZG), (1.45, 0.05, 2.2), (3.55, 0.12, ZG), (4.9, 0.05, ZG), (6.7, 0.09, ZG), (w - 0.05, 0.1, ZG)):
        aplat(F, s0 + s - e / 2, s0 + s + e / 2, 0.0, haut, 0.06, 'italiens024-bois')
    for a, b, z in ((0.0, 3.4, 1.05), (4.95, w, 0.9)):
        aplat(F, s0 + a, s0 + b, 0.0, z, 0.075, 'italiens024-bas')
    # la pierre et le rail du store
    aplat(F, s0, s1, ZG, H, 0.03, 'italiens024-pierre')
    aplat(F, s0, s1, ZM - 0.02, ZM + 0.11, 0.14, 'italiens024-rail')
    # le store : la toile rayée, les joues, le lambrequin
    a, b = s0 + 0.05, s1 - 0.05
    pente(F, a, b); aplat(F, a, b, ZL, ZB, D1, 'italiens024-lambr')
    for s, g in ((a, -1), (b, 1)):
        F.E.rel([F.q(s, 0.1, ZM), F.q(s, D1, ZB), F.q(s, D1, ZL), F.q(s, 0.1, ZL + 0.4)], (F.t[0] * g, F.t[1] * g, 0), PECHE, 1.2)
    # cinq rampes : rose vif, les ampoules au milieu
    for k in range(5):
        s = a + k * (b - a - 0.85) / 4
        F.mur(s, s + 0.85, ZB - 0.19, ZB - 0.02, D1 + 0.02, 'italiens024-lampe')
    # le néon de l'angle
    neon(F, s1 - 3.45, ZM + 0.2, 3.3, 1.05, 0.5)                  # devant l'entablement, plus haut que le rez-de-chaussée (3,73 m)


FACADES = {'ita24-bar': bar}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita24-bar': ((0.0, ZL, -0.05, BAS), (ZL, ZB, 0.3, LAMBR), (ZB, ZM, 0.1, (220, 170, 136)), (ZM, None, 0.02, (170, 160, 140)))}
