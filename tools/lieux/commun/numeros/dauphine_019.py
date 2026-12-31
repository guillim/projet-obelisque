"""19, place Dauphine (lieu `pontneuf`, T824) : Le Caveau du Palais, sur les deux fronts qui encadrent la porte de l'immeuble.
Vu sur les photos Panoramax du 1er juillet 2025, regardées seulement. Mètres depuis le bord gauche vu de la rue (le sud-est) et depuis le trottoir.

Le Caveau du Palais, deux arcades (`dauphine-27`)
  police : capitales à empattements, pleins et déliés, brun-noir : « LE CAVEAU DU PALAIS » à gauche, « RESTAURANT - CAFE » un peu plus grand à droite (élargis tous deux : écrasés, ils ne se lisaient pas ; le premier, cerné de brun sur les photos, est en lettres pleines : le contour l'empâtait)
  couleurs : store blanc cassé, pierre blonde, menuiseries brun-noir, vitres presque noires ; jardinières grises à fleurs rouges
  forme en gros : deux baies vitrées à petits carreaux entre piles de pierre ; un long store blanc sur toute la largeur ; au-dessus, deux arcades en demi-lune à vitres
  enseigne sur la rue : aucune potence vue ; le nom est sur le store
  signes distinctifs : les deux demi-lunes fleuries ; la plaque bleue « 19 » à droite, près de la porte

Le Caveau du Palais, une arcade (`dauphine-28`)
  police : la même, un seul nom « LE CAVEAU DU PALAIS », grand et centré
  couleurs : store blanc cassé, bois brun-noir, affiches blanches, grande demi-lune à vitres bleutées
  forme en gros : devanture de bois sombre plein, panneau d'affiches à gauche, porte vitrée à droite ; le store ; une grande arcade à petits bois
  enseigne sur la rue : aucune
  signes distinctifs : le panneau d'affiches ; l'arcade unique

Les tables, les chaises et les poubelles du trottoir ne sont pas dessinées."""
import math
import random

from devantures_outils import Panneau

LIEU = 'pontneuf'
BOIS, BOIS2, VITRE, PIERRE, JOINT, TOILE, ENCRE = (38, 29, 24), (66, 50, 40), (16, 17, 19), (212, 190, 150), (150, 130, 100), (236, 232, 222), (58, 40, 34)
CIEL, CADRE_A = (128, 152, 168), (70, 58, 48)
BLONDE = (224, 192, 132)     # pierre des arcs
L_J = 3.2                               # largeur du jour dans la fiche
H_F, Z_S0, Z_S1 = 2.38, 2.38, 2.94      # haut de la devanture basse, puis le store
DEBORD = 0.24                           # le store déborde le jour de chaque côté
L_S = L_J + 2 * DEBORD
Z_A, ANNEAU = 2.98, 0.21                # naissance des arcades, épaisseur de leur archivolte
ARCS = {'dauphine-27': ((0.77, 0.62, 0.74), (2.43, 0.62, 0.74)), 'dauphine-28': ((1.6, 1.28, 0.9),)}      # (milieu, demi-largeur, flèche) des vitres

# capitales à empattements, à nous : (avance, traits) ; un trait = (points, plein)
_C = lambda cx, cy, rx, ry, a, b, n=10: [(cx + rx * math.cos(math.radians(a + (b - a) * k / n)), cy + ry * math.sin(math.radians(a + (b - a) * k / n))) for k in range(n + 1)]
SERIF = {
    'A': (0.76, [([(0.04, 0), (0.37, 1)], False), ([(0.37, 1), (0.72, 0)], True), ([(0.18, 0.34), (0.58, 0.34)], False)]),
    'C': (0.72, [(_C(0.4, 0.5, 0.34, 0.49, 45, 110), False), (_C(0.4, 0.5, 0.34, 0.49, 110, 250), True), (_C(0.4, 0.5, 0.34, 0.49, 250, 318), False)]),
    'D': (0.76, [([(0.12, 0), (0.12, 1)], True), ([(0.12, 1), (0.3, 1)], False), ([(0.12, 0), (0.3, 0)], False), (_C(0.28, 0.5, 0.4, 0.5, -90, 90), True)]),
    'E': (0.62, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.54, 1), (0.54, 0.84)], False), ([(0.14, 0.52), (0.42, 0.52)], False), ([(0.14, 0), (0.56, 0), (0.56, 0.18)], False)]),
    'F': (0.58, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.54, 1), (0.54, 0.84)], False), ([(0.14, 0.52), (0.42, 0.52)], False)]),
    'I': (0.34, [([(0.17, 0), (0.17, 1)], True)]),
    'L': (0.6, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 0), (0.54, 0), (0.54, 0.22)], False)]),
    'N': (0.8, [([(0.12, 0), (0.12, 1)], False), ([(0.12, 1), (0.68, 0)], True), ([(0.68, 0), (0.68, 1)], False)]),
    'P': (0.62, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.34, 1)], False), ([(0.14, 0.48), (0.34, 0.48)], False), (_C(0.32, 0.74, 0.24, 0.26, -90, 90), True)]),
    'R': (0.72, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.34, 1)], False), ([(0.14, 0.5), (0.34, 0.5)], False), (_C(0.32, 0.75, 0.25, 0.25, -90, 90), True), ([(0.34, 0.5), (0.64, 0)], True)]),
    'S': (0.56, [(_C(0.29, 0.745, 0.21, 0.245, 20, 100) + _C(0.29, 0.745, 0.21, 0.245, 100, 180)[1:], False), ([(0.085, 0.74), (0.14, 0.58), (0.29, 0.51), (0.43, 0.43), (0.49, 0.29)], True), (_C(0.28, 0.255, 0.22, 0.255, 10, -160), False)]),
    'T': (0.66, [([(0.33, 0), (0.33, 1)], True), ([(0.03, 0.82), (0.03, 1), (0.63, 1), (0.63, 0.82)], False)]),
    'U': (0.76, [([(0.14, 1), (0.14, 0.3)] + _C(0.4, 0.3, 0.26, 0.3, 180, 270)[1:], True), (_C(0.4, 0.3, 0.26, 0.3, 270, 360) + [(0.66, 1)], False)]),
    'V': (0.74, [([(0.04, 1), (0.37, 0)], True), ([(0.37, 0), (0.7, 1)], False)]),
    '-': (0.36, [([(0.06, 0.4), (0.3, 0.4)], True)]),
    ' ': (0.34, [])}
# pieds et têtes à empattement : lettre → points où poser la petite barre
PIEDS = {'A': [(0.04, 0), (0.72, 0)], 'D': [(0.12, 0), (0.12, 1)], 'E': [(0.14, 0), (0.14, 1)], 'F': [(0.14, 0), (0.14, 1)], 'I': [(0.17, 0), (0.17, 1)], 'L': [(0.14, 0), (0.14, 1)],
         'N': [(0.12, 0), (0.12, 1), (0.68, 1)], 'P': [(0.14, 0), (0.14, 1)], 'R': [(0.14, 0), (0.14, 1), (0.64, 0)], 'T': [(0.33, 0)], 'U': [(0.14, 1), (0.66, 1)], 'V': [(0.04, 1), (0.7, 1)]}


def serif(p, x0, x1, z, h, texte, c, esp=0.07):
    """`texte` en capitales à empattements de `x0` à `x1`, pied en `z`, de haut `h`, sur la plaque `p`."""
    L = sum(SERIF[q][0] for q in texte) + esp * (len(texte) - 1); kx = (x1 - x0) / L / h; x = x0
    for q in texte:
        w, traits = SERIF[q]; P = lambda u, v: p.P(x + u * h * kx, z + v * h)
        for pts, gras in traits:
            e = max(1, round(0.095 * (1 if gras else 0.5) * h * p.k)); p.d.line([P(*a) for a in pts], fill=c, width=e, joint='curve')
        for u, v in PIEDS.get(q, ()):
            a, b = P(u, v); d = 0.11 * h * kx * p.k; haut = 0.05 * h * p.k
            p.d.rectangle([a - d, b - (haut if v == 0 else 0), a + d, b + (0 if v == 0 else haut)], fill=c)
        x += (w + esp) * h * kx


def store(noms):
    """Le store blanc sous sa tringle brune ; chaque nom : (début, fin en part de la largeur, haut des lettres, texte, interlettrage)."""
    p = Panneau(L_S, Z_S1 - Z_S0, 150, TOILE); h = Z_S1 - Z_S0
    p.rect(0, h - 0.06, L_S, h, BOIS2); p.rect(0, 0, L_S, 0.025, (196, 190, 178))
    for u0, u1, hl, t, esp in noms:
        serif(p, u0 * L_S, u1 * L_S, (h - 0.06 - hl) / 2, hl, t, ENCRE, esp)
    return p.fini()


def carreaux(p, x0, x1, z0, z1, nx, nz, e=0.045):
    p.rect(x0, z0, x1, z1, BOIS2); p.rect(x0 + 0.07, z0 + 0.07, x1 - 0.07, z1 - 0.07, VITRE)
    for k in range(1, nx): x = x0 + (x1 - x0) * k / nx; p.rect(x - e / 2, z0, x + e / 2, z1, BOIS2)
    for k in range(1, nz): z = z0 + (z1 - z0) * k / nz; p.rect(x0, z - e / 2, x1, z + e / 2, BOIS2)


def arcade(demi, fleche, fleurs):
    """La demi-lune : archivolte de claveaux, menuiserie, vitres ; des jardinières pour les petites."""
    L, H = 2 * (demi + ANNEAU), fleche + ANNEAU; p = Panneau(L, H, 60, BLONDE); c = L / 2
    ov = lambda rx, rz, n=40: [p.P(c + rx * math.cos(math.pi * k / n), rz * math.sin(math.pi * k / n)) for k in range(n + 1)]
    for k in range(1, 7): a = math.pi * k / 7; p.d.line([p.P(c + demi * math.cos(a), fleche * math.sin(a)), p.P(c + (demi + ANNEAU) * math.cos(a), (fleche + ANNEAU) * math.sin(a))], fill=JOINT, width=round(0.032 * p.k))
    p.d.line(ov(demi + ANNEAU - 0.008, H - 0.008), fill=JOINT, width=round(0.032 * p.k))
    p.d.polygon(ov(demi, fleche), fill=CADRE_A); vitre = VITRE if fleurs else CIEL
    p.d.polygon(ov(demi - 0.07, fleche - 0.07), fill=vitre)
    for k in range(1, 4 if fleurs else 5):
        x = c - demi + 2 * demi * k / (4 if fleurs else 5); z = fleche * math.sqrt(max(0.0, 1 - ((x - c) / demi) ** 2)); p.rect(x - 0.028, 0, x + 0.028, z - 0.03, CADRE_A)
    p.rect(c - demi * 0.9, fleche * 0.46, c + demi * 0.9, fleche * 0.46 + 0.045, CADRE_A); p.rect(c - demi, 0, c + demi, 0.05, CADRE_A)
    if fleurs:
        p.rect(c - demi * 0.92, 0.04, c - 0.03, 0.24, (150, 152, 154)); p.rect(c + 0.03, 0.04, c + demi * 0.92, 0.24, (150, 152, 154))
        alea = random.Random(19)                                 # feuillage en désordre, quelques fleurs
        for i in range(130):
            x = c + demi * alea.uniform(-0.9, 0.9); z = 0.22 + 0.2 * alea.random() ** 1.5; r = alea.uniform(0.02, 0.045)
            col = (228, 48, 56) if i % 4 == 0 else alea.choice(((70, 112, 48), (102, 148, 62), (132, 176, 78)))
            p.d.ellipse([*p.P(x - r, z + r * alea.uniform(0.6, 1.2)), *p.P(x + r * alea.uniform(0.8, 1.5), z - r)], fill=col)
    return p.fini()


def devanture_double():
    """Pierre blonde et deux baies à petits carreaux."""
    p = Panneau(L_J, H_F, 60, BLONDE)
    for k in range(1, 6): p.rect(0, k * 0.4, L_J, k * 0.4 + 0.016, JOINT)
    for x0, x1 in ((0.12, 1.42), (1.78, 3.08)):
        p.rect(x0 - 0.05, 0, x1 + 0.05, H_F, BOIS)
        m = (x0 + x1) / 2
        for a, b in ((x0, m), (m, x1)): carreaux(p, a, b, 0.34, 2.14, 2, 4); p.rect(a + 0.07, 0.07, b - 0.07, 0.27, BOIS2)
        p.rect(x0, 2.18, x1, 2.36, VITRE); p.rect(m - 0.07, 1.0, m - 0.05, 1.32, (196, 170, 110)); p.rect(m + 0.05, 1.0, m + 0.07, 1.32, (196, 170, 110))
    p.rect(0.48, 1.18, 0.66, 1.46, (222, 228, 218))             # la petite affiche sur une porte
    return p.fini()


def devanture_simple():
    """Bois brun-noir : le panneau d'affiches à gauche, la porte vitrée à droite."""
    p = Panneau(L_J, H_F, 60, BOIS)
    p.rect(0.0, 0, 0.09, H_F, BOIS2); p.rect(L_J - 0.09, 0, L_J, H_F, BOIS2); p.rect(0, 0, L_J, 0.1, (28, 22, 20))
    p.rect(0.3, 0.62, 1.34, 2.14, BOIS2); p.rect(0.35, 0.67, 1.29, 2.09, (208, 206, 200))
    for i in range(3):
        for j in range(3):
            a, z = 0.38 + 0.3 * i, 0.72 + 0.45 * j
            p.rect(a, z, a + 0.27, z + 0.4, ((236, 234, 228), (214, 220, 232), (240, 232, 214))[(i + j) % 3]); p.rect(a + 0.03, z + 0.14 + 0.06 * (j % 2), a + 0.24, z + 0.34, ((170, 62, 52), (52, 82, 130), (90, 92, 70), (60, 60, 66))[(2 * i + j) % 4])
            p.rect(a + 0.04, z + 0.05, a + 0.22, z + 0.08, (90, 86, 82))
    for x0, x1 in ((0.3, 1.34), (1.55, 2.95)): p.rect(x0, 0.16, x1, 0.52, BOIS2); p.rect(x0 + 0.08, 0.22, x1 - 0.08, 0.46, BOIS)
    carreaux(p, 1.6, 2.9, 0.6, 2.2, 2, 1, 0.07); p.rect(2.18, 1.0, 2.21, 1.5, (196, 170, 110))
    p.rect(1.74, 1.2, 2.12, 1.66, (30, 34, 36)); p.rect(1.8, 1.55, 2.06, 1.6, (214, 214, 208))
    return p.fini()


def plaque_19():
    p = Panneau(0.34, 0.25, 120, (232, 232, 228)); p.rect(0.015, 0.015, 0.325, 0.235, (26, 52, 112)); p.baton(0.075, 0.265, 0.055, 0.14, '19', (244, 244, 240), 0.2, 0.0, 0.25); return p.fini()


NOM, H_UNE = 'LE CAVEAU DU PALAIS', 0.205
L_UNE = (sum(SERIF[q][0] for q in NOM) + 0.14 * (len(NOM) - 1)) * H_UNE / L_S    # la chasse normale


def images():
    r = {'dauphine019-devant2': devanture_double(), 'dauphine019-devant1': devanture_simple(), 'dauphine019-plaque': plaque_19(),
         'dauphine019-store2': store(((0.025, 0.465, 0.14, NOM, 0.12), (0.515, 0.975, 0.155, 'RESTAURANT - CAFE', 0.09))),
         'dauphine019-store1': store(((0.5 - L_UNE / 2, 0.5 + L_UNE / 2, H_UNE, NOM, 0.14),)),
         'dauphine019-arc2': arcade(0.62, 0.74, True), 'dauphine019-arc1': arcade(1.28, 0.9, False)}
    return r


def lune(F, s, demi, fleche, nom):
    """La demi-lune posée sur le mur, au milieu `s` : trois quadrilatères en éventail, découpés dans la plaque `nom`."""
    R, H = demi + ANNEAU, fleche + ANNEAU; a, b, c, e = F.R.uv(nom, 0, 1, 0, 1)
    P = [(s - R * math.cos(math.pi * k / 6), Z_A + H * math.sin(math.pi * k / 6), 0.5 - 0.5 * math.cos(math.pi * k / 6), math.sin(math.pi * k / 6)) for k in range(7)]
    for k in (0, 2, 4):
        Q = [(s, Z_A, 0.5, 0.0), *P[k:k + 3]]
        F.E._verser(F.E.rasant, [F.q(x, 0.015, z) for x, z, _, _ in Q], (*F.jour, 0), None, uv=[(a + (b - a) * u, c + (e - c) * v) for _, _, u, v in Q])


def caveau(F, s0, s1, H, cle, devant, nom_store, nom_arc):
    k = (s1 - s0) / L_J; X = lambda m: s0 + m * k; a, b = s0 - DEBORD, s1 + DEBORD
    F.mur(s0, s1, 0.0, H_F, 0.02, devant)
    F.mur(a, b, Z_S0, Z_S1, 0.34, nom_store)
    F.plat(a, b, 0.0, 0.34, Z_S1 + 0.06, BOIS2, True, z1=Z_S1)
    for s, g in ((a, -1), (b, 1)): F.joue(s, 0.0, 0.34, Z_S0, Z_S1, (246, 242, 232), g)
    for m, demi, fleche in ARCS[cle]: lune(F, X(m), demi * k, fleche, nom_arc)


def deux_arcades(F, s0, s1, H):
    caveau(F, s0, s1, H, 'dauphine-27', 'dauphine019-devant2', 'dauphine019-store2', 'dauphine019-arc2')
    F.mur(s1 + 0.24, s1 + 0.58, 3.02, 3.27, 0.025, 'dauphine019-plaque')


def une_arcade(F, s0, s1, H):
    caveau(F, s0, s1, H, 'dauphine-28', 'dauphine019-devant1', 'dauphine019-store1', 'dauphine019-arc1')


FACADES = {'dauphine-27': deux_arcades, 'dauphine-28': une_arcade}
# vue d'un lieu voisin : (bas, haut, saillie, teinte)
LOIN = {c: ((0.0, H_F, 0.02, BOIS), (Z_S0, Z_S1, 0.06, TOILE), (Z_S1, None, 0.02, CADRE_A)) for c in FACADES}
