"""6, quai du Marché-Neuf (lieu `orfevres`, T825). `qui_est_la.py` : Souvenir factory . Paris (OpenStreetMap, 23 déc. 2026, boutique de souvenirs), rien de plus récent contre lui.
Allure vue sur les photos Panoramax d'avril 2025 (de face, ouverte), juillet 2024 et novembre 2022 (rideau baissé), regardées seulement. Clef `marche-5`.
Mètres depuis le bord gauche vu de la rue (l'ouest) et depuis le trottoir.

Souvenir's Factory . Paris (`marche-5`)
  police : « SOUVENIR'S FACTORY . PARIS » en capitales à empattements bleu roi, le A de FACTORY orangé, sur 0,93 du lambrequin ; sur le store « PHOTO / GIFTS » à gauche
    et « T-SHIRT / GADGETS » à droite, capitales à empattements maigres gris-brun ; sur la joue de gauche « Gifts / Souvenirs / … / Photo » en bleu (troisième ligne illisible)
  couleurs : store et lambrequin crème, panneau du milieu délavé, à peine plus gris, dessin à peine plus clair, piliers et joues gris, cœurs rouges, baie très sombre
  forme en gros : un long store en pente sur toute la boutique, lambrequin droit dessous, deux piliers gris étroits, une large baie ouverte à montants fins
  enseigne sur la rue : aucune potence ; le store avance sur le trottoir, quatre petites lampes au-dessus (non dessinées : budget de triangles)
  signes distinctifs : « PARIS » et son cœur rouge sur chaque pilier, le dessin de Paris (lune, tour Eiffel) au milieu du store, le drapeau tricolore à l'entrée
"""
import math

from devantures_outils import Panneau

LIEU = 'orfevres'

TOILE, OMBRE, GRIS, ENCRE = (222, 214, 196), (176, 170, 156), (146, 146, 150), (48, 48, 54)
BLEU, ORANGE, ROUGE, FOND, BLANC = (30, 62, 150), (214, 96, 36), (198, 38, 48), (30, 28, 30), (236, 234, 228)
CIEL, BOIS = (207, 202, 190), (96, 96, 100)
TAUPE, DESSIN = (132, 116, 100), (228, 224, 212)     # lettres du store ; dessin délavé du panneau du milieu

# capitales à empattements, à nous : (avance, traits) ; un trait = (points, plein)
_C = lambda cx, cy, rx, ry, a, b, n=10: [(cx + rx * math.cos(math.radians(a + (b - a) * k / n)), cy + ry * math.sin(math.radians(a + (b - a) * k / n))) for k in range(n + 1)]
_S = [(_C(0.29, 0.745, 0.21, 0.245, 20, 100) + _C(0.29, 0.745, 0.21, 0.245, 100, 180)[1:], False), ([(0.085, 0.74), (0.14, 0.58), (0.29, 0.51), (0.43, 0.43), (0.49, 0.29)], True), (_C(0.28, 0.255, 0.22, 0.255, 10, -160), False)]
SERIF = {
    'A': (0.76, [([(0.04, 0), (0.37, 1)], False), ([(0.37, 1), (0.72, 0)], True), ([(0.18, 0.34), (0.58, 0.34)], False)]),
    'C': (0.72, [(_C(0.4, 0.5, 0.34, 0.49, 45, 110), False), (_C(0.4, 0.5, 0.34, 0.49, 110, 250), True), (_C(0.4, 0.5, 0.34, 0.49, 250, 318), False)]),
    'D': (0.76, [([(0.12, 0), (0.12, 1)], True), ([(0.12, 1), (0.3, 1)], False), ([(0.12, 0), (0.3, 0)], False), (_C(0.28, 0.5, 0.4, 0.5, -90, 90), True)]),
    'E': (0.62, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.54, 1), (0.54, 0.84)], False), ([(0.14, 0.52), (0.42, 0.52)], False), ([(0.14, 0), (0.56, 0), (0.56, 0.18)], False)]),
    'F': (0.58, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.54, 1), (0.54, 0.84)], False), ([(0.14, 0.52), (0.42, 0.52)], False)]),
    'G': (0.78, [(_C(0.42, 0.5, 0.36, 0.49, 45, 110), False), (_C(0.42, 0.5, 0.36, 0.49, 110, 250), True), (_C(0.42, 0.5, 0.36, 0.49, 250, 325), False), ([(0.71, 0.2), (0.71, 0.45)], True), ([(0.55, 0.45), (0.78, 0.45)], False)]),
    'H': (0.8, [([(0.14, 0), (0.14, 1)], True), ([(0.66, 0), (0.66, 1)], True), ([(0.14, 0.51), (0.66, 0.51)], False)]),
    'I': (0.34, [([(0.17, 0), (0.17, 1)], True)]),
    'N': (0.8, [([(0.12, 0), (0.12, 1)], False), ([(0.12, 1), (0.68, 0)], True), ([(0.68, 0), (0.68, 1)], False)]),
    'O': (0.82, [(_C(0.41, 0.5, 0.36, 0.49, 110, 250), True), (_C(0.41, 0.5, 0.36, 0.49, -70, 70), True), (_C(0.41, 0.5, 0.36, 0.49, 70, 110), False), (_C(0.41, 0.5, 0.36, 0.49, 250, 290), False)]),
    'P': (0.62, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.34, 1)], False), ([(0.14, 0.48), (0.34, 0.48)], False), (_C(0.32, 0.74, 0.24, 0.26, -90, 90), True)]),
    'R': (0.72, [([(0.14, 0), (0.14, 1)], True), ([(0.14, 1), (0.34, 1)], False), ([(0.14, 0.5), (0.34, 0.5)], False), (_C(0.32, 0.75, 0.25, 0.25, -90, 90), True), ([(0.34, 0.5), (0.64, 0)], True)]),
    'S': (0.58, _S),
    'T': (0.66, [([(0.33, 0), (0.33, 1)], True), ([(0.03, 0.82), (0.03, 1), (0.63, 1), (0.63, 0.82)], False)]),
    'U': (0.76, [([(0.14, 1), (0.14, 0.3)] + _C(0.4, 0.3, 0.26, 0.3, 180, 270)[1:], True), (_C(0.4, 0.3, 0.26, 0.3, 270, 360) + [(0.66, 1)], False)]),
    'V': (0.74, [([(0.04, 1), (0.37, 0)], True), ([(0.37, 0), (0.7, 1)], False)]),
    'Y': (0.72, [([(0.05, 1), (0.36, 0.48)], True), ([(0.67, 1), (0.36, 0.48)], False), ([(0.36, 0.48), (0.36, 0)], True)]),
    "'": (0.24, [([(0.12, 1.0), (0.1, 0.72)], True)]),
    '.': (0.3, []),
    '-': (0.38, [([(0.07, 0.4), (0.31, 0.4)], True)]),
    ' ': (0.34, [])}
# pieds et têtes à empattement : lettre → points où poser la petite barre
PIEDS = {'A': [(0.04, 0), (0.72, 0)], 'D': [(0.12, 0), (0.12, 1)], 'E': [(0.14, 0), (0.14, 1)], 'F': [(0.14, 0), (0.14, 1)], 'H': [(0.14, 0), (0.14, 1), (0.66, 0), (0.66, 1)], 'I': [(0.17, 0), (0.17, 1)],
         'N': [(0.12, 0), (0.12, 1), (0.68, 1)], 'P': [(0.14, 0), (0.14, 1)], 'R': [(0.14, 0), (0.14, 1), (0.64, 0)], 'T': [(0.33, 0)], 'U': [(0.14, 1), (0.66, 1)], 'V': [(0.04, 1), (0.7, 1)], 'Y': [(0.05, 1), (0.67, 1), (0.36, 0)]}


def serif(p, x0, x1, z, h, texte, c, gras=0.17, esp=0.09, teintes=None):
    """`texte` de `x0` à `x1`, pied en `z`, de haut `h` ; `teintes` : {rang de la lettre: teinte}."""
    L = sum(SERIF[q][0] for q in texte) + esp * (len(texte) - 1); kx = (x1 - x0) / L / h; x = x0
    for k, q in enumerate(texte):
        w, traits = SERIF[q]; enc = (teintes or {}).get(k, c); P = lambda u, v: p.P(x + u * h * kx, z + v * h)
        for pts, plein in traits:
            p.d.line([P(*a) for a in pts], fill=enc, width=max(1, round(gras * (1 if plein else 0.55) * h * p.k)), joint='curve')
        if q == '.': p.d.ellipse([*P(0.03, 0.2), *P(0.23, 0.0)], fill=enc)
        for u, v in PIEDS.get(q, ()):
            a, b = P(u, v); d = 0.13 * h * kx * p.k; haut = 0.08 * h * p.k
            p.d.rectangle([a - d, b - (haut if v == 0 else 0), a + d, b + (0 if v == 0 else haut)], fill=enc)
        x += (w + esp) * h * kx


L_B, DEB, PIL_L = 3.98, 0.28, 0.38     # largeur dessinée, débord sur le jour à gauche (à droite, le reste : la porte est loin), piliers
NOM = "SOUVENIR'S FACTORY . PARIS"


def store():
    """Le store déplié (3,56 × 1,0 m) : trois panneaux, le dessin de Paris au milieu."""
    p = Panneau(L_B, 1.0, 100, TOILE); a, b = 0.34 * L_B, 0.72 * L_B
    p.rect(a, 0.0, b, 1.0, CIEL)
    X = lambda u: a + u * (b - a)
    p.d.ellipse([*p.P(X(0.08), 0.94), *p.P(X(0.46), 0.58)], fill=DESSIN)                         # la lune
    for k, z in enumerate((0.3, 0.42, 0.26, 0.52, 0.34, 0.24)):                                   # les toits et les tours
        p.rect(X(0.03 + 0.1 * k), 0.06, X(0.11 + 0.1 * k), z, DESSIN)
    for u in (0.34, 0.45): p.rect(X(u), 0.06, X(u + 0.06), 0.7, DESSIN)
    p.d.polygon([p.P(X(0.67), 0.05), p.P(X(0.76), 0.3), p.P(X(0.8), 0.62), p.P(X(0.815), 0.94), p.P(X(0.83), 0.94), p.P(X(0.845), 0.62), p.P(X(0.89), 0.3), p.P(X(0.98), 0.05), p.P(X(0.89), 0.05), p.P(X(0.825), 0.2), p.P(X(0.76), 0.05)], fill=DESSIN)
    p.rect(X(0.755), 0.3, X(0.895), 0.34, DESSIN)
    for x in (a, b): p.rect(x - 0.012, 0, x + 0.012, 1.0, OMBRE)
    for x0, x1, z, h, t in ((0.1, 1.07, 0.5, 0.25, 'PHOTO'), (0.28, 0.98, 0.17, 0.2, 'GIFTS'), (2.66, 3.48, 0.52, 0.22, 'T-SHIRT'), (2.72, 3.44, 0.2, 0.2, 'GADGETS')):
        serif(p, x0 * L_B / 3.56, x1 * L_B / 3.56, z, h, t, TAUPE, gras=0.11)
    p.rect(0, 0.97, L_B, 1.0, OMBRE)
    return p.fini()


def lambrequin():
    p = Panneau(L_B, 0.36, 140, TOILE)
    p.rect(0, 0.345, L_B, 0.36, OMBRE); p.rect(0, 0, L_B, 0.015, OMBRE)
    serif(p, 0.12, L_B - 0.06, 0.04, 0.27, NOM, BLEU, gras=0.135, esp=0.14, teintes={NOM.index('FACTORY') + 1: ORANGE})
    return p.fini()


def pilier(flip=False):
    p = Panneau(PIL_L, 2.3, 90, GRIS)
    serif(p, 0.012, PIL_L - 0.012, 1.63, 0.21, 'PARIS', BLANC, gras=0.17, esp=0.16)
    c, z = PIL_L / 2, 1.38
    for dx in (-0.065, 0.065): p.d.ellipse([*p.P(c + dx - 0.072, z + 0.1), *p.P(c + dx + 0.072, z - 0.05)], fill=ROUGE)
    p.d.polygon([p.P(c - 0.132, z + 0.0), p.P(c + 0.132, z + 0.0), p.P(c, z - 0.19)], fill=ROUGE)
    for u, v in ((-0.06, 0.03), (0.04, 0.05), (-0.01, -0.05), (0.07, -0.02), (-0.08, -0.03)): p.rect(c + u - 0.014, z + v - 0.008, c + u + 0.014, z + v + 0.008, (232, 170, 170))
    return p.fini()


def joue():
    """La joue de gauche : ses lignes bleues, la partie haute près du mur."""
    p = Panneau(0.8, 0.85, 100, GRIS)
    for z, t, x0, x1 in ((0.52, 'GIFTS', 0.12, 0.5), (0.39, 'SOUVENIRS', 0.06, 0.66), (0.13, 'PHOTO', 0.16, 0.58)):
        serif(p, x0, x1, z, 0.085, t, BLEU, gras=0.2)
    for x0, x1 in ((0.1, 0.24), (0.27, 0.33), (0.36, 0.55)): p.rect(x0, 0.27, x1, 0.3, BLEU)          # la troisième ligne, illisible
    return p.fini()


def tshirt(p, x, z, w, c):
    """Un T-shirt pendu : corps et manches courtes, `z` le haut."""
    p.d.polygon([p.P(x + u * w, z - v * w) for u, v in ((0.25, 0), (0.75, 0), (1.0, 0.3), (0.82, 0.45), (0.76, 0.32), (0.76, 1.15), (0.24, 1.15), (0.24, 0.32), (0.18, 0.45), (0.0, 0.3))], fill=c)


def baie():
    """La baie vue de la rue : fond sombre, la marchandise en taches (on s'arrête à la vitre), montants fins, drapeau pendu à l'entrée."""
    l = L_B - 2 * PIL_L; p = Panneau(l, 2.3, 55, FOND)
    jaune, marine, clair = (222, 180, 48), (44, 58, 104), (188, 182, 172)
    for x, z, c in ((0.12, 1.92, ROUGE), (0.52, 1.82, clair), (2.16, 1.9, BLANC), (2.6, 1.82, ROUGE), (0.3, 1.38, BLANC), (2.84, 1.36, clair)): tshirt(p, x, z, 0.38, c)
    p.rect(1.14, 1.12, 1.98, 1.9, BOIS); p.rect(1.18, 1.16, 1.94, 1.86, (126, 164, 190)); p.rect(1.18, 1.16, 1.94, 1.34, (64, 96, 112))          # le tableau : ciel, Seine
    p.rect(1.24, 1.32, 1.86, 1.43, clair); p.rect(1.44, 1.42, 1.56, 1.66, clair); p.rect(1.62, 1.42, 1.72, 1.6, clair)                             # le pont, la cathédrale
    for k in range(7): tshirt(p, 0.66 + 0.19 * k, 0.88, 0.25, (BLANC, BLANC, ROUGE)[k % 3]); p.rect(0.72 + 0.19 * k, 0.68, 0.84 + 0.19 * k, 0.72, (BLEU, ROUGE)[k % 2])
    for k, c in enumerate((BLANC, clair, marine, BLANC, ROUGE)): p.rect(0.06 + 0.1 * k, 0.12, 0.14 + 0.1 * k, 0.86, c)                               # le portant des écharpes
    for r in range(4):
        for k in range(3): p.rect(2.3 + 0.16 * k, 0.2 + 0.2 * r, 2.42 + 0.16 * k, 0.36 + 0.2 * r, (BLANC, (126, 164, 190), jaune)[(r + k) % 3])          # les cartes postales
    tshirt(p, 2.7, 1.02, 0.34, jaune); tshirt(p, 2.82, 0.62, 0.38, marine)
    p.rect(0, 0, l, 0.08, BOIS)
    for u in (0.34, 0.66, 0.83): x = u * (l - 0.05); p.rect(x, 0.08, x + 0.05, 2.3, GRIS)
    x, y = 0.34 * (l - 0.05) - 0.4, 0.0
    for k, (c, w) in enumerate(((BLEU, 0.12), (BLANC, 0.12), (ROUGE, 0.19))):          # le rouge, plus large : la perspective et le pli le mangent
        p.d.polygon([p.P(x + y, 2.2), p.P(x + y + w, 2.2), p.P(x + y + w + 0.02, 1.05 + 0.05 * k), p.P(x + y, 1.0 + 0.05 * k)], fill=c); y += w
    return p.fini()


def images():
    """Les plaques, pour la feuille des boutiques."""
    return {'marche006-store': store(), 'marche006-nom': lambrequin(), 'marche006-pilier': pilier(), 'marche006-joue': joue(), 'marche006-baie': baie()}


def quad(F, P, n, nom, uv):
    u0, u1, v0, v1 = F.R.uv(nom, 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(*q) for q in P], n, None, uv=[(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v) for u, v in uv])


def boutique(F, s0, s1, H):
    """Seize triangles avec la vue lointaine, comme la devanture ordinaire qu'elle remplace : tout le reste est peint."""
    a, b = s0 - DEB, s0 - DEB + L_B; g, d = a + PIL_L, b - PIL_L
    zl, zb, zt = 2.14, 2.5, H; av = 0.85    # le store monte au haut du jour : rien n'est posé au-dessus, le mur commence à H
    F.mur(g, d, 0.0, zl + 0.1, 0.012, 'marche006-baie')
    for x in (a, d): F.mur(x, x + PIL_L, 0.0, zl + 0.1, 0.08, 'marche006-pilier')
    # le store en pente, son lambrequin, ses joues
    quad(F, [(a, av, zb), (b, av, zb), (b, 0.1, zt), (a, 0.1, zt)], (*F.jour, 0), 'marche006-store', [(0, 0), (1, 0), (1, 1), (0, 1)])
    F.mur(a, b, zl, zb, av, 'marche006-nom')
    v = 0.3 / (zt - zl)
    quad(F, [(a, 0.1, zl), (a, av, zl), (a, av, zb), (a, 0.1, zt)], (-F.t[0], -F.t[1], 0), 'marche006-joue', [(0, 0), (1, 0), (1, v), (0, 1)])
    quad(F, [(b, av, zl), (b, 0.1, zl), (b, 0.1, zt), (b, av, zb)], (F.t[0], F.t[1], 0), 'marche006-joue', [(0, 0), (0.03, 0), (0.03, 0.05), (0, 0.05)])


FACADES = {'marche-5': boutique}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'marche-5': ((0.0, None, 0.03, TOILE),)}
