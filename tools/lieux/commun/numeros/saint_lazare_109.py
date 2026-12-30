"""109, rue Saint-Lazare et 14, place du Havre (lieu `havre`, T971). Vu sur les photos Panoramax du 15 octobre 2026, regardées seulement.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Fnak, le pan coupé (`frenac`) : deux baies à affiches
  police : « fnak » en bas de casse grasses, rondes, blanches, au milieu de chaque bandeau, un tiers de sa largeur
  couleurs : bandeau noir, pierre beige, verrière vert d'eau, grande affiche bleu ciel à droite, vitre sombre à affiche rouge à gauche
  forme en gros : deux baies larges séparées par un pilier de pierre ; bandeau haut de 0,70 m ; glace jusqu'au sol
  enseigne sur la rue : aucune
  signes distinctifs : la marquise de verre au-dessus de chaque bandeau et ses tirants

Fnak, rue Saint-Lazare (`frenac2`) : l'entrée
  police : la même ; au-dessus de l'entrée, les quatre lettres en grand, blanches, à même la pierre
  couleurs : noir, pierre beige, blanc, verrière vert d'eau
  forme en gros : trois baies ; au milieu les portes de verre de l'entrée ; piliers de pierre
  enseigne sur la rue : aucune
  signes distinctifs : le grand nom sur la façade

Tamarin, au bout de la rue du Havre (`tamarin`, ajoutée), entre la pierre d'angle et le passage
  police : « Tamarin » blanc, droit et gras, sans lien entre les lettres (à nous)
  couleurs : bandeau et cadre noirs, montants blancs derrière la glace non repris, imposte vert très pâle sur la porte
  forme en gros : bandeau sur toute la largeur ; glace, porte au milieu, glace
  enseigne sur la rue : petite, carrée, noire, à son bout gauche
  signes distinctifs : l'imposte claire

Néox, rue Saint-Lazare (`geodix`), à côté du passage (photo Panoramax du 23 juillet 2025)
  police : « NÉOX » en capitales blanches larges et grasses, au milieu
  couleurs : bandeau noir, pierre beige, coffre gris clair sur la porte
  forme en gros : bandeau sur toute la largeur ; glace à gauche, porte, glace étroite
  enseigne sur la rue : aucune
  signes distinctifs : le coffre gris au-dessus de la porte"""
from devantures_outils import Panneau, aplat, boite, creux, drapeau, uni
from enseignes import arc
from zones_outils import SLAB_H

LIEU = 'havre'
LIGNES = {'tamarin': dict(place=[[8.98, 112.55], 4.1], metier='chaussures', rang='T')}

NOIR, BLANC, CADRE, VERRIERE = (24, 22, 24), (244, 244, 242), (30, 30, 32), (132, 168, 158)
PIERRE, GRIS, FOND = (196, 178, 150), (150, 150, 146), (24, 24, 26)
ZH, ZF = 2.85, 3.55                                                                 # haut des glaces, haut du bandeau noir


def images():
    r = {n: uni(c) for n, c in (('stl109-blanc', BLANC), ('stl109-noir', NOIR), ('stl109-ombre', (84, 76, 66)), ('stl109-metal', (150, 154, 154)))}
    # la pierre des piliers, à refends comme le mur
    p = Panneau(0.6, 3.6, 24, (214, 196, 166))
    for k in range(9): p.rect(0, 0.4 * k, 0.6, 0.4 * k + 0.035, (150, 134, 110))
    r['stl109-pierre'] = p.fini()
    # le nom : un tiers d'un bandeau de 5 m sur 0,70 ; le noir autour est une teinte unie
    b = Panneau(2.2, 0.7, 56, NOIR); b.baton(0.23, 1.97, 0.09, 0.53, 'fnak', BLANC, 0.21, 0.0, 0.2); r['stl109-bandeau'] = b.fini()
    # affiche bleu ciel : une silhouette sombre, un titre en traits, aucun vrai texte
    a = Panneau(3.0, 2.4, 20, (148, 204, 224))
    for x0, x1 in ((0.55, 0.95), (1.02, 1.18), (1.27, 2.0), (2.08, 2.45)): a.rect(x0, 2.0, x1, 2.14, (30, 44, 62))
    a.d.ellipse([*a.P(1.2, 1.88), *a.P(1.82, 1.1)], fill=(30, 40, 54)); a.d.polygon([a.P(*q) for q in ((1.36, 1.2), (1.68, 1.2), (1.72, 0.98), (2.4, 0.7), (2.6, 0.0), (0.45, 0.0), (0.65, 0.7), (1.32, 0.98))], fill=(30, 40, 54))
    r['stl109-affiche-bleue'] = a.fini()
    g = Panneau(3.0, 2.4, 12, (52, 98, 96)); g.rect(0.25, 0.3, 1.35, 1.95, (196, 46, 52))
    for k, c in enumerate(((240, 236, 230), (240, 236, 230), (232, 190, 70))): g.rect(0.36, 1.55 - 0.32 * k, 1.22 - 0.1 * k, 1.72 - 0.32 * k, c)
    r['stl109-affiche-rouge'] = g.fini()
    # Tamarin : lettres droites, posées sans lien (l'écriture liée au feutre copiait de trop près l'enseigne vue)
    t = Panneau(2.8, 0.7, 60, NOIR); t.baton(0.2, 2.6, 0.15, 0.4, 'Tamarin', BLANC, 0.13, 0.0, 0.22)
    r['stl109-tamarin'] = t.fini()
    # Néox : capitales blanches larges et grasses, au milieu d'un bandeau noir
    n = Panneau(2.8, 0.7, 56, NOIR); n.baton(0.15, 2.65, 0.11, 0.42, 'NÉOX', BLANC, 0.21, 0.0, 0.22); r['stl109-neox'] = n.fini()
    # Tamarin, une vitrine : présentoir blanc haut sur fond chaud, souliers sombres, socle blanc
    v = Panneau(1.27, 2.65, 26, (158, 130, 104)); SOMBRE, MAT = (46, 32, 26), (240, 240, 232)

    def soulier(Q, x, z, l=0.25, c=SOMBRE): Q.rect(x, z, x + l, z + 0.07, c); Q.rect(x, z, x + l * 0.45, z + 0.17, c)

    for x in (0.2, 0.55, 0.9): v.d.ellipse([*v.P(x, 2.52), *v.P(x + 0.17, 2.38)], fill=(255, 240, 196))
    for x in (0.36, 0.86): v.rect(x, 2.05, x + 0.05, 2.65, MAT)
    v.rect(0.12, 0.55, 1.15, 2.08, MAT); v.rect(0.21, 0.63, 1.06, 2.0, (196, 170, 140))
    for k, z in enumerate((0.68, 1.02, 1.36, 1.7)):
        v.rect(0.21, z - 0.06, 1.06, z, MAT); soulier(v, 0.27 + 0.05 * (k % 2), z); soulier(v, 0.68 + 0.05 * (k % 2), z)
    v.rect(0, 0, 1.27, 0.5, (214, 236, 228)); soulier(v, 0.2, 0.5); soulier(v, 0.75, 0.5)
    r['stl109-vitrine'] = v.fini()
    # la porte ouverte : le fond de la boutique, éclairé chaud
    o = Panneau(1.1, 2.25, 22, (210, 170, 120)); o.rect(0, 0, 1.1, 0.4, (128, 98, 74))
    for z in (0.65, 1.0, 1.35):
        o.rect(0.04, z - 0.05, 1.06, z, MAT)
        for x in (0.1, 0.44, 0.78): soulier(o, x, z, 0.2)
    for x in (0.15, 0.48, 0.81): o.d.ellipse([*o.P(x, 2.08), *o.P(x + 0.14, 1.94)], fill=(255, 244, 210))
    r['stl109-porte'] = o.fini()
    # Néox, la baie gauche : mur d'alvéoles grises et blanches, affiche orangée, petites tables blanches
    g = Panneau(3.1, 2.55, 22, (214, 208, 198))
    for i in range(6):
        for k in range(6):
            x, z = 0.2 + 0.34 * i + 0.17 * (k % 2), 0.18 + 0.29 * k
            if x < 2.0 - 0.12 * k: g.d.polygon([g.P(x + 0.19 * a, z + 0.19 * b) for a, b in ((1, 0), (.5, .87), (-.5, .87), (-1, 0), (-.5, -.87), (.5, -.87))], fill=((104, 102, 104), (168, 166, 166), (246, 246, 242))[(i + 2 * k) % 3])
    g.rect(2.15, 0.65, 2.95, 2.0, (222, 126, 56)); g.d.ellipse([*g.P(2.42, 1.82), *g.P(2.66, 1.56)], fill=(92, 52, 40)); g.d.polygon([g.P(*q) for q in ((2.35, 1.55), (2.72, 1.52), (2.8, 0.7), (2.25, 0.7))], fill=(244, 232, 210))
    for x, z in ((0.3, 0.62), (1.2, 0.48), (2.1, 0.55)):
        g.rect(x, z - 0.05, x + 0.6, z, (250, 250, 248)); g.rect(x + 0.06, 0, x + 0.1, z, (250, 250, 248)); g.rect(x + 0.5, 0, x + 0.54, z, (250, 250, 248)); soulier(g, x + 0.17, z, 0.27, (70, 66, 66))
    r['stl109-alveoles'] = g.fini()
    d = Panneau(0.6, 0.6, 48, NOIR); d.baton(0.06, 0.54, 0.22, 0.18, 'Tamarin', BLANC, 0.19, 0.0, 0.18); r['stl109-drapeau'] = d.fini()
    return r


def P(F, a, b, z0, z1, d, nom='stl109-noir'): aplat(F, a, b, z0, z1, d, nom)


def peinte(F, a, b, z0, z1, prof, nom):
    """Une baie en retrait dont le fond est peint : ce qui se voit derrière la glace, sans les pièces de série."""
    creux(F, a, b, z0, z1, prof, CADRE, (60, 50, 44)); F.mur(a, b, z0, z1, 0.01 - prof, nom)


def pierre(F, a, b, H): F.mur(a, b, 0.0, H, 0.1, 'stl109-pierre', (0.0, min(1.0, (b - a) / 0.6)))


def marquise(F, a, b):
    """La verrière vert d'eau et ses tirants."""
    F.plat(a, b, 0.1, 0.85, ZF + 0.1, VERRIERE, False, 1.6); F.pan(a, b, ZF + 0.02, ZF + 0.12, 0.85, VERRIERE)
    for x in (a + 0.45, b - 0.45): F.joue(x, 0.1, 0.5, ZF + 0.12, ZF + 0.34, (170, 172, 170), 1)


def bandeau(F, a, b):
    """Le nom au milieu d'un bandeau noir."""
    m = (a + b) / 2; F.mur(m - 1.1, m + 1.1, ZH, ZF, 0.12, 'stl109-bandeau'); P(F, a, m - 1.1, ZH, ZF, 0.12); P(F, m + 1.1, b, ZH, ZF, 0.12)
    F.plat(a, b, 0.0, 0.12, ZH, CADRE, False)


def vitrine(F, a, b, z0, cle):
    """La glace et la pièce déjà en place derrière elle (`boutiques.garnir`) ; les montants sont devant."""
    import boutiques as BO
    q = BO.BOUTIQUES[cle]; fond, sol, mur, pieces = BO.garnir(q); prof = BO.PROF[q['rang']]
    F.boite(a, b, z0, ZH, prof, fond, sol, mur); F.etaler(a, b, z0, prof, pieces, q['rang'], 0); F.verre(a, b, z0, ZH, 0.0, False, prof)
    F.pan(a, b, 0.0, z0, 0.06, CADRE)
    for x, y in ((a, a + 0.07), (b - 0.07, b)): P(F, x, y, z0, ZH, 0.05)


def angle(F, s0, s1, H):
    """Le pan coupé : deux baies à grande affiche, un pilier de pierre entre elles."""
    L = s1 - s0; X = lambda m: s0 + m * L / 12.6
    for a, b in ((0.0, 0.65), (5.85, 6.75), (11.95, 12.6)): pierre(F, X(a), X(b), H)
    for a, b, nom, g, d in ((0.65, 5.85, 'stl109-affiche-rouge', 0.3, 2.9), (6.75, 11.95, 'stl109-affiche-bleue', 0.55, 4.85)):
        a, b = X(a), X(b); vitrine(F, a, b, 0.12, 'frenac'); F.mur(a + g, a + d, 0.3, ZH - 0.15, 0.03, nom); P(F, (a + b) / 2 - 0.03, (a + b) / 2 + 0.03, 0.12, ZH, 0.045)
        bandeau(F, a, b); pierre_haute(F, a, b, H); marquise(F, a, b)


def pierre_haute(F, a, b, H): F.mur(a, b, ZF, H, 0.09, 'stl109-pierre', (0.0, 1.0), (0.93, 0.93 + 0.001))


# le grand nom, à même la façade : traits droits, case de 1 de haut
GRAND = (([(0.34, 0.98), (0.2, 1.0), (0.11, 0.9), (0.11, 0.0)], [(0.0, 0.62), (0.3, 0.62)]),
         ([(0.55, 0.62), (0.55, 0.0)], [(0.55, 0.46), (0.68, 0.62), (0.84, 0.62), (0.96, 0.46), (0.96, 0.0)]),
         ([(1.2, 0.55), (1.4, 0.63), (1.55, 0.54), (1.58, 0.0)], [(1.58, 0.36), (1.3, 0.33), (1.17, 0.2), (1.25, 0.03), (1.42, 0.0), (1.58, 0.12)]),
         ([(1.82, 1.0), (1.82, 0.0)], [(2.18, 0.62), (1.82, 0.27)], [(1.95, 0.4), (2.22, 0.0)]))


def grand_nom(F, m, z, h):
    """Quatre lettres blanches sans plaque, cernées de sombre : chaque trait est un rectangle penché peint d'une teinte unie de la feuille."""
    for nom, W, d in (('stl109-ombre', 0.29 * h, 0.13), ('stl109-blanc', 0.14 * h, 0.16)):
        a, b, c, e = F.R.uv(nom, 0.3, 0.7, 0.3, 0.7); uv = [(a, c), (b, c), (b, e), (a, e)]
        for lettre in GRAND:
            for Q in lettre:
                for (x0, y0), (x1, y1) in zip(Q, Q[1:]):
                    p, q = (m + (x0 - 1.11) * h, z + y0 * h), (m + (x1 - 1.11) * h, z + y1 * h); l = ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2) ** 0.5; u, v = (q[0] - p[0]) / l * W / 2, (q[1] - p[1]) / l * W / 2
                    F.E._verser(F.E.rasant, [F.q(p[0] - u + v, d, p[1] - v - u), F.q(q[0] + u + v, d, q[1] + v - u), F.q(q[0] + u - v, d, q[1] + v + u), F.q(p[0] - u - v, d, p[1] - v + u)], (*F.jour, 0), None, uv=uv)


def entree(F, s0, s1, H):
    """Rue Saint-Lazare : une baie, l'entrée aux portes de verre sous le grand nom, une baie."""
    L = s1 - s0; X = lambda m: s0 + m * L / 15.4
    for a, b in ((0.0, 0.4), (4.9, 5.5), (10.1, 10.7), (15.0, 15.4)): pierre(F, X(a), X(b), H)
    for a, b in ((0.4, 4.9), (10.7, 15.0)):
        a, b = X(a), X(b); vitrine(F, a, b, 0.35, 'frenac2'); P(F, (a + b) / 2 - 0.035, (a + b) / 2 + 0.035, 0.35, ZH, 0.045); bandeau(F, a, b); pierre_haute(F, a, b, H); marquise(F, a, b)
    a, b = X(5.5), X(10.1); creux(F, a, b, SLAB_H, ZH, 0.6, CADRE, FOND); F.verre(a, b, SLAB_H, ZH, -0.05, False)
    for x in (a, a + 1.05, (a + b) / 2 - 0.04, b - 1.15, b - 0.08): P(F, x, x + 0.08, SLAB_H, 2.45, -0.03, 'stl109-metal')
    P(F, a, b, 2.4, 2.52, -0.02, 'stl109-metal'); bandeau(F, a, b); pierre_haute(F, a, b, H); marquise(F, a, b)
    F.mur(X(10.95), X(13.85), 0.4, ZH - 0.1, 0.03, 'stl109-affiche-bleue')
    grand_nom(F, (a + b) / 2, H + 0.1, 1.1)


def tamarin(F, s0, s1, H):
    """Bandeau noir au nom rond, porte ouverte et éclairée entre deux vitrines à présentoirs, imposte pâle."""
    m = (s0 + s1) / 2; L = s1 - s0; zh, zf = 2.75, 3.45
    P(F, s0, s0 + 0.16, 0.0, zh, 0.1); P(F, s1 - 0.16, s1, 0.0, zh, 0.1)
    F.mur(m - 1.4, m + 1.4, zh, zf, 0.12, 'stl109-tamarin'); P(F, s0, m - 1.4, zh, zf, 0.12); P(F, m + 1.4, s1, zh, zf, 0.12); F.plat(s0, s1, 0.0, 0.12, zh, CADRE, False); pierre_haute(F, s0, s1, H) if H > zf else None
    a, b = s0 + 0.16, s1 - 0.16
    for x, y in ((a, m - 0.62), (m + 0.62, b)):
        peinte(F, x, y, SLAB_H, zh, 0.58, 'stl109-vitrine'); F.verre(x, y, SLAB_H, zh, 0.0, False)
    peinte(F, m - 0.55, m + 0.55, SLAB_H, 2.25, 0.55, 'stl109-porte')
    for x in (m - 0.62, m + 0.55): P(F, x, x + 0.07, SLAB_H, zh, 0.04)
    F.pan(m - 0.55, m + 0.55, 2.25, zh - 0.05, 0.02, (204, 236, 222))
    drapeau(F, s0 + 0.08, ZF, 'stl109-drapeau', 0.5, 0.5, NOIR, 0.2, NOIR)


def neox(F, s0, s1, H):
    """Bandeau noir au nom blanc sur toute la largeur ; vitrine à alvéoles à gauche, entrée sombre sous son linteau clair, glace sombre à droite."""
    L = s1 - s0; X = lambda m: s0 + m * L / 9.0
    pierre(F, s0, X(0.35), H); pierre(F, X(8.65), s1, H)
    a, b = X(0.35), X(8.65)
    peinte(F, X(0.35), X(3.45), 0.3, ZH, 0.55, 'stl109-alveoles'); F.verre(X(0.35), X(3.45), 0.3, ZH, 0.0, False)
    creux(F, X(3.57), X(6.55), SLAB_H, ZH, 0.6, CADRE, (40, 36, 34))                   # l'entrée, ouverte et sombre
    F.pan(X(3.57), X(6.55), 2.12, ZH, 0.055, (196, 196, 198))                          # son grand linteau clair
    creux(F, X(6.67), b, 0.3, ZH, 0.55, CADRE, (30, 34, 38)); F.verre(X(6.67), b, 0.3, ZH, 0.0, False)
    for x, y in ((0.35, 3.45), (6.67, 8.65)): F.pan(X(x), X(y), 0.0, 0.3, 0.05, (92, 90, 92))
    for x, y in ((3.45, 3.57), (6.55, 6.67)): P(F, X(x), X(y), 0.0, ZH, 0.05)
    m = (a + b) / 2; F.mur(m - 1.4, m + 1.4, ZH, ZF, 0.12, 'stl109-neox'); P(F, a, m - 1.4, ZH, ZF, 0.12); P(F, m + 1.4, b, ZH, ZF, 0.12)
    F.plat(a, b, 0.0, 0.12, ZH, CADRE, False); pierre_haute(F, a, b, H)


FACADES = {'frenac': angle, 'frenac2': entree, 'tamarin': tamarin, 'geodix': neox}
LOIN = {c: () for c in FACADES}
