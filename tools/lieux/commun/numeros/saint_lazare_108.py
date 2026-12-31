"""108-110, rue Saint-Lazare : les quatre commerces des arcades de l'hôtel (lieu `havre`, T971). `qui_est_la.py` : Grande Pharmacie Bailly et Le Pain Quotidien à dessiner
(OpenStreetMap, 16 oct. 2026) ; Quai 108 et Drinks&Co « à confirmer » (absents d'OpenStreetMap, vus en photo). Photos Panoramax regardées seulement :
23 juil. et 13 août 2025 (pharmacie, Quai 108, Drinks&Co), 18 mai 2018 (Le Pain Quotidien ; celles de 2025 montrent des bannes sombres à cet endroit : à confirmer).
La glace et la salle de l'hôtel restent : on ne dessine que ce qui est devant. `F.arches` : le vide de 3 m de chaque arcade.

pharmacie (photo nette du 2025, 7 m)
  police : « GRANDE PHARMACIE » en capitales bâton blanches, fines et espacées, sur bandeau anthracite
  couleurs : menuiserie anthracite sur pierre claire, croix vert vif
  forme en gros : porte étroite à imposte et croix, montant plein à plaques à droite ; vitrine à affiche de plante dans l'arcade voisine
  enseigne sur la rue : grande croix verte à double trait, en potence entre les deux arcades
  signes distinctifs : les croix vertes

painjour (photos de mai 2018)
  police : « LE BAIN QUOTIDIEN » en capitales grasses à empattements carrés ; deux lignes blanches fines sur le lambrequin (visibles en 2018)
  couleurs : store gris moyen, bois brun presque noir, emblème crème, arbustes vert clair, pots gris
  forme en gros : un long store sur les deux arcades, haute bosse au milieu, panneau du nom dessous
  enseigne sur la rue : aucune
  signes distinctifs : les arbustes en pots, par trois

quai (photos de 2025)
  police : « QUAI 108 » petit, blanc, à empattements, sur le lambrequin seul
  couleurs : stores gris-brun très sombre (presque noirs à l'ombre), nom blanc, montants noirs, bacs gris foncé, buis
  forme en gros : un store en pente par baie, bacs à haie devant
  enseigne sur la rue : aucune
  signes distinctifs : les bacs à buis

verres
  police : « DRINGS&CO » petites capitales bâton blanches sur chaque lambrequin
  couleurs : stores bleu moyen, montants noirs
  forme en gros : un store incliné et saillant par baie
  enseigne sur la rue : enseigne ronde noire en potence
  signes distinctifs : les quatre stores bleus alignés"""
import math

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, glyphe, large

LIEU = 'havre'

NOIR, BOIS, VERT, BLANC, CREME = (22, 22, 24), (44, 32, 27), (22, 190, 92), (240, 240, 236), (232, 222, 192)
CHARBON, GRIS, TAUPE, MARINE = (80, 72, 72), (138, 134, 134), (92, 82, 78), (82, 112, 188)          # le jeu rend un lambrequin vers 0,6 fois la plaque
DESSUS = {'gris': (205, 200, 200), 'taupe': (142, 126, 120), 'marine': (150, 176, 240)}              # le dessus d'une pente sort bien plus sombre encore
UNIS = dict(noir=NOIR, bois=BOIS, vert=VERT, charbon=CHARBON, gris=GRIS, taupe=TAUPE, marine=MARINE, bac=(128, 120, 122), pot=(158, 160, 162), buis=(96, 130, 72), feuille=(168, 208, 112))

def mot(t, x0, x1, z, h, texte, c, e, esp, genre='baton'):
    """`texte` centré entre `x0` et `x1`, pied en `z`, capitales de `h` au plus : il rapetisse sans se déformer."""
    h = min(h, (x1 - x0) / large(texte, esp, e)); x = (x0 + x1 - large(texte, esp, e) * h) / 2
    ecrire(t.d, *t.P(x, z), h * t.k, texte, c, e, esp, genre)


def carre(t, x0, x1, z, h, texte, c, e=0.22, esp=0.26):
    """Capitales grasses à empattements carrés : le bâton, puis une barre pleine au pied et au sommet de chaque jambage."""
    h = min(h, (x1 - x0) / large(texte, esp, e)); x = (x0 + x1 - large(texte, esp, e) * h) / 2
    for ch in texte:
        w, Q = glyphe(ch); ecrire(t.d, *t.P(x, z), h * t.k, ch, c, e, esp)
        for q in Q:
            for a, b in ((q[0], q[1]), (q[-1], q[-2])):
                if abs(b[1] - a[1]) > 0.6 * ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5 and (abs(a[1]) < 0.02 or abs(a[1] - 1) < 0.02):
                    zz = z + min(max(a[1], e / 4), 1 - e / 4) * h; t.rect(x + (a[0] - 0.24) * h, zz - e * h / 3, x + (a[0] + 0.24) * h, zz + e * h / 3, c)
        x += (w + esp + e * 0.8) * h


def croix(t, x, z, r, c):
    t.rect(x - r, z - r / 3, x + r, z + r / 3, c); t.rect(x - r / 3, z - r, x + r / 3, z + r, c)


def images():
    r = {'lazare108-' + n: uni(c) for n, c in UNIS.items()}
    r.update({'lazare108-%s-h' % n: uni(c) for n, c in DESSUS.items()})
    def p(nom, l, h, fond, px=110):
        t = Panneau(l, h, px, fond); r['lazare108-' + nom] = t; return t
    t = p('pharma', 2.9, 0.4, CHARBON); mot(t, 0.22, 2.68, 0.1, 0.19, 'GRANDE PHARMACIE', BLANC, 0.13, 0.42)
    t = p('imposte', 1.2, 0.56, CHARBON, 80); croix(t, 0.6, 0.28, 0.23, VERT)
    t = p('affiche', 1.0, 1.8, (96, 128, 92), 60)                                     # une plante et deux flacons
    for x, z, ray in ((0.2, 0.35, 0.22), (0.75, 0.45, 0.25), (0.5, 0.25, 0.3), (0.3, 1.45, 0.2), (0.72, 1.55, 0.17)): t.d.ellipse([*t.P(x - ray, z + ray), *t.P(x + ray, z - ray)], fill=(58, 112, 52))
    for x in (0.34, 0.54): t.rect(x, 0.55, x + 0.13, 1.15, (236, 236, 228)); t.rect(x + 0.03, 1.15, x + 0.1, 1.25, (236, 236, 228)); t.rect(x, 0.75, x + 0.13, 0.92, (190, 60, 60))
    t = p('plaques', 0.6, 2.48, CHARBON, 60)
    for z in (0.95, 1.2, 1.45): t.rect(0.16, z, 0.44, z + 0.18, (168, 166, 160))
    t = p('croix', 1.0, 1.0, VERT, 60)                                                # le double trait sombre des croix à diodes
    for d in (0.42, 0.58): t.rect(d - 0.025, 0.08, d + 0.025, 0.92, (10, 92, 52)); t.rect(0.08, d - 0.025, 0.92, d + 0.025, (10, 92, 52))
    t = p('lambrequin', 8.6, 0.28, GRIS, 100)
    for a, b, texte in ((0.05, 2.7, 'Pain au Levain Biologique & Restaurant'), (5.9, 8.55, 'Petit-Déjeuner, Brunch, Déjeuner & Dîner')): mot(t, a, b, 0.09, 0.11, texte, BLANC, 0.14, 0.18)
    t = p('pain', 2.7, 0.44, (50, 45, 44)); carre(t, 0.1, 2.6, 0.11, 0.22, 'LE BAIN QUOTIDIEN', BLANC)
    t = p('capot', 3.2, 0.95, GRIS, 80); t.rect(1.36, 0.24, 1.84, 0.74, CREME); t.d.ellipse([*t.P(1.44, 0.6), *t.P(1.76, 0.38)], fill=(150, 100, 50))        # emblème à nous : une miche
    for x in (1.52, 1.6, 1.68): t.d.line([t.P(x - 0.04, 0.45), t.P(x + 0.03, 0.55)], fill=CREME, width=round(0.022 * t.k))
    t = p('quai', 3.1, 0.34, TAUPE); mot(t, 0.1, 3.0, 0.075, 0.2, 'QUAI 108', BLANC, 0.22, 0.3, 'plume')
    t = p('drings', 3.1, 0.3, MARINE); mot(t, 0.1, 3.0, 0.085, 0.135, 'DRINGS&CO', BLANC, 0.2, 0.24)
    t = p('rond', 0.7, 0.7, NOIR, 90); t.d.ellipse([*t.P(0.04, 0.66), *t.P(0.66, 0.04)], outline=BLANC, width=round(0.035 * t.k))
    mot(t, 0.11, 0.59, 0.27, 0.17, 'D&CO', BLANC, 0.2, 0.2)
    return {n: q.fini() if isinstance(q, Panneau) else q for n, q in r.items()}


# ---------------------------------------------------------------- pièces de relief (teintes peintes : un sommet teinté sort bien plus sombre)
def peint(F, points, vers, nom, uv=((0.3, 0.3), (0.7, 0.3), (0.7, 0.7), (0.3, 0.7))):
    """Une face [(s, d, z)] de la teinte d'une plaque, vue du côté `vers` ; `uv` : des points de la plaque, de 0 à 1."""
    F.E._verser(F.E.rasant, [F.q(*q) for q in points], (*vers, 0), None, uv=[F.R.uv(nom, u, u, v, v)[::2] for u, v in uv[:len(points)]])


def banne(F, a, b, toile, face, z_mur=3.55, z_bord=2.9, d=1.15, h=0.3):
    """Banne en pente de `a` à `b` : dessus, dessous, joues, et son lambrequin qui porte la plaque `face`, son ombre au sol."""
    haut = ((a, 0.02, z_mur), (b, 0.02, z_mur), (b, d, z_bord), (a, d, z_bord))
    peint(F, (haut[3], haut[2], haut[1], haut[0]), F.n, toile + '-h')
    peint(F, [(s, d_, z - 0.03) for s, d_, z in haut], (-F.n[0], -F.n[1]), toile)
    F.mur(a, b, z_bord - h, z_bord, d, face)
    for s, g in ((a, -1), (b, 1)): peint(F, ((s, 0.02, z_mur), (s, d, z_bord), (s, 0.02, z_bord)), (F.t[0] * g, F.t[1] * g), toile)
    F.E.couverts.append([F.q(*v, 0)[:2] for v in ((a, 0), (a, d), (b, d), (b, 0))])


def montants(F, m, xs, z1, teinte='lazare108-noir', z0=0.0, l=0.09):
    """Montants devant la glace de l'hôtel (45 cm derrière le nu), à `xs` du milieu `m` de l'arcade."""
    for x in xs: aplat(F, m + x - l / 2, m + x + l / 2, z0, z1, -0.38, teinte)


def solide(F, a, b, d0, d1):
    """Ce qui est posé sur le trottoir arrête le marcheur."""
    F.R.etals.append((*F.q((a + b) / 2, (d0 + d1) / 2, 0)[:2], F.n[0], F.n[1], (b - a) / 2, (d1 - d0) / 2))


def potence(F, s, z, l, h, nom, points, d0=0.12, uv=None):
    """Enseigne perpendiculaire au mur, découpée selon `points` [(u, v)] de sa plaque, la même sur ses deux faces."""
    for g in (1, -1):
        P = [(s + g * 0.03, d0 + l * (1 - u if g > 0 else u), z + h * v) for u, v in points]
        peint(F, P, (F.t[0] * g, F.t[1] * g), nom, uv or points)


# ---------------------------------------------------------------- les quatre devantures
def pharmacie(F, s0, s1, H):
    for k, (a, b) in enumerate(F.arches):
        m = (a + b) / 2
        F.mur(m - 1.45, m + 1.45, 3.04, 3.44, -0.3, 'lazare108-pharma'); aplat(F, a, b, 2.48, 3.04, -0.34, 'lazare108-charbon'); F.mur(m - 0.6, m + 0.6, 2.48, 3.04, -0.32, 'lazare108-imposte')
        montants(F, m, (-1.4,), 2.48, 'lazare108-charbon', l=0.2)
        if k == 0: F.mur(m + 0.85, m + 1.45, 0.0, 2.48, -0.36, 'lazare108-plaques'); montants(F, m, (-0.8, 0.0, 0.8), 2.48, 'lazare108-charbon', l=0.14)
        else:
            montants(F, m, (1.4,), 2.48, 'lazare108-charbon', l=0.2); F.mur(m - 0.75, m + 0.75, 0.5, 2.36, -0.4, 'lazare108-affiche'); aplat(F, a, b, 0.0, 0.5, -0.36, 'lazare108-charbon')
    s = (s0 + s1) / 2; z = 2.75; t = 1.0; c = 0.32                                    # la croix : ses trois barres, sans carré autour
    for x, y, l, h in ((0, c, t, t - 2 * c), (c, 0, t - 2 * c, c), (c, t - c, t - 2 * c, c)):
        potence(F, s, z + y, l, h, 'lazare108-croix', ((0, 0), (1, 0), (1, 1), (0, 1)), 0.14 + x, ((x, y), (x + l, y), (x + l, y + h), (x, y + h)))


def painjour(F, s0, s1, H):
    m = (s0 + s1) / 2
    for a, b in F.arches:
        c = (a + b) / 2; aplat(F, a, b, 2.36, 2.7, -0.34, 'lazare108-bois'); aplat(F, a, b, 0.0, 0.55, -0.36, 'lazare108-bois'); montants(F, c, (-0.55, 0.55), 2.36, 'lazare108-bois', 0.55, 0.13)
    a, b = m - 4.3, m + 4.3; banne(F, a, b, 'lazare108-gris', 'lazare108-lambrequin', 3.45, 2.95, 1.05, 0.28)
    peint(F, [(m + 3.2 * (u - 0.5), 1.08, 2.95 + 0.95 * v) for u, v in BOMBE], F.n, 'lazare108-capot', BOMBE)   # la bosse, puis le panneau du nom pendu dessous
    F.mur(m - 1.35, m + 1.35, 2.5, 2.94, 1.09, 'lazare108-pain')
    for x in (-3.1, 3.1):
        for k in (-1, 0, 1): arbuste(F, m + x + k * 0.6, 1.6 + 0.2 * (k == 0))
        solide(F, m + x - 0.9, m + x + 0.9, 0.2, 0.7)


BOMBE = ((0.0, 0.0), (1.0, 0.0), (0.97, 0.6), (0.8, 0.9), (0.5, 1.0), (0.2, 0.9), (0.03, 0.6))


def arbuste(F, s, z1):
    """Un arbuste touffu dans son pot gris, jusqu'à `z1`."""
    F.mur(s - 0.22, s + 0.22, 0.0, 0.48, 0.66, 'lazare108-pot'); h = z1 - 0.48
    for w, v0, v1 in ((0.3, 0.0, 0.42), (0.22, 0.42, 0.74), (0.11, 0.74, 1.0)):                  # trois gradins de mur : `peint` (lumière rasante) sortirait le vert clair presque noir
        F.mur(s - w, s + w, 0.48 + h * v0, 0.48 + h * v1, 0.66, 'lazare108-feuille')


def quai(F, s0, s1, H):
    for a, b in F.arches:
        m = (a + b) / 2; montants(F, m, (-1.45, 0.0, 1.45), 3.2, l=0.1)
        banne(F, m - 1.55, m + 1.55, 'lazare108-taupe', 'lazare108-quai', 3.55, 2.88, 1.1, 0.34)
        F.mur(m - 1.45, m + 1.45, 0.0, 0.75, 0.3, 'lazare108-bac')
        aplat(F, m - 1.4, m + 1.4, 0.75, 1.12, 0.29, 'lazare108-buis')
        solide(F, m - 1.45, m + 1.45, 0.0, 0.32)


def verres(F, s0, s1, H):
    for a, b in F.arches:
        m = (a + b) / 2; montants(F, m, (-1.45, -0.5, 0.5, 1.45), 3.2, l=0.1); aplat(F, a, b, 0.0, 0.45, -0.36, 'lazare108-noir')
        banne(F, m - 1.55, m + 1.55, 'lazare108-marine', 'lazare108-drings', 3.6, 2.86, 1.2)
    s = (F.arches[0][1] + F.arches[1][0]) / 2; c = math.cos(math.pi / 8) / 2; d = math.sin(math.pi / 8) / 2
    potence(F, s, 3.65, 0.7, 0.7, 'lazare108-rond', [(0.5 + x, 0.5 + y) for x, y in ((-d, -c), (d, -c), (c, -d), (c, d), (d, c), (-d, c), (-c, d), (-c, -d))])


FACADES = {'pharmacie': pharmacie, 'painjour': painjour, 'quai': quai, 'verres': verres}
LOIN = {c: () for c in FACADES}
