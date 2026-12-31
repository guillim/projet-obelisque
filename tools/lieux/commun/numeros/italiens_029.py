"""29, boulevard des Italiens (lieu `capucines`, T878). `qui_est_la.py` (29 déc. 2026) : « Noura » (brasserie) et « Shu Yuan » (restaurant), OpenStreetMap, rien de plus récent contre eux ; noms de marques déformés
(`commerces.md`) : NOURRA et SHU YAN. Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement, redressées face au mur pour les proportions. Parts de la largeur depuis le bord gauche vu de la rue.
L'immeuble et sa porte rouge ne sont pas dessinés. Idéogrammes à nous (« 川味火锅 », fondue du Sichuan), pas ceux de l'enseigne.

Brasserie (`ita29-brasserie`, à gauche)
  police : « NOURRA » en capitales sans empattement, fines, géométriques, crème à liseré brun, posées au-dessus du store sur la pierre, vers 0,43 de la largeur (un peu à gauche) ; haut d'environ 0,65 m, mot d'un quart de la largeur
  couleurs : store et lambrequin blanc cassé à créneaux rouge brique, pierre crème, salle sombre et chaude, verdure, ampoules rosées
  forme en gros : long store blanc peu incliné à lambrequin, baies sombres à plantes hautes ; au bout à droite un petit store gris plus haut et plus avancé, sur la porte
  enseigne sur la rue : une enseigne verticale crème à lettres brunes rouges empilées, vers 0,73, au-dessus des lettres
  signes distinctifs : les créneaux rouges du lambrequin, la guirlande d'ampoules, les jardinières blanches de la terrasse

Restaurant (`ita29-restaurant`, à droite, à l'angle)
  police : bandeau noir aux petites lettres : idéogrammes blancs, sceau rouge, idéogrammes rouges, « FONDUE CHINOISE » blanc à empattements au bout droit ; panneau « SHU YAN » blanc à empattements sur brun violacé, au-dessus de la porte
  couleurs : noir, gris bleu sombre du store, pierre crème du pilier, rouge des lanternes, lumière chaude des salles
  forme en gros : deux tiers à gauche : store gris bleu profond, tringle claire, baies à fins montants ; puis pilier de pierre, porte noire ; au-dessus, casquette noire et corniche crème à ligne de lumière
  enseigne sur la rue : aucune
  signes distinctifs : les lanternes rouges par paires, les grands idéogrammes blancs à l'étage de l'angle
Les vitrines sont un fond sombre uni à lueurs (B1242), sans salle. La terrasse vitrée n'est pas en volume (B1226)."""
import grand_magasin as GM
from devantures_outils import Panneau, aplat, uni, drapeau
from enseignes_rue import ecrire, large

LIEU = 'capucines'

PIERRE, CREME, ROUGE = (206, 184, 150), (232, 226, 212), (168, 48, 40)
TOILE = (212, 200, 178)
ARDOISE, NOIR, LANTERNE, LUMIERE = (118, 116, 112), (16, 14, 14), (172, 30, 36), (250, 196, 112)
GRIS, BLANC = (142, 138, 132), (224, 220, 212)

# idéogrammes à nous, case de 1 × 1 : des traits
IDEO = {
    '川': [[(0.18, 1.0), (0.15, 0.4), (0.02, 0.0)], [(0.5, 0.92), (0.5, 0.08)], [(0.86, 1.0), (0.86, 0.0)]],
    '味': [[(0.02, 0.74), (0.3, 0.74), (0.3, 0.3), (0.02, 0.3), (0.02, 0.74)], [(0.44, 0.74), (0.94, 0.74)], [(0.38, 0.5), (1.0, 0.5)], [(0.68, 1.0), (0.68, 0.0)], [(0.66, 0.46), (0.4, 0.1)], [(0.7, 0.46), (0.98, 0.1)]],
    '火': [[(0.14, 0.76), (0.28, 0.54)], [(0.86, 0.76), (0.7, 0.54)], [(0.5, 1.0), (0.5, 0.56), (0.32, 0.22), (0.02, 0.0)], [(0.5, 0.56), (0.72, 0.2), (0.98, 0.0)]],
    '锅': [[(0.22, 1.0), (0.02, 0.7)], [(0.12, 0.8), (0.36, 0.8)], [(0.06, 0.54), (0.36, 0.54)], [(0.2, 0.74), (0.2, 0.04), (0.38, 0.18)], [(0.5, 0.96), (0.94, 0.96), (0.94, 0.66), (0.5, 0.66), (0.5, 0.96)],
          [(0.47, 0.0), (0.47, 0.48), (0.98, 0.48), (0.98, 0.0)], [(0.62, 0.34), (0.84, 0.08)], [(0.82, 0.34), (0.62, 0.08)]],
}


def ideos(t, x, z, h, texte, c, e=0.13, pas=1.18):
    """Des idéogrammes de `h` mètres à la file, pied en (`x`, `z`), au pinceau."""
    for i, q in enumerate(texte):
        for trait in IDEO[q]:
            P = [t.P(x + (i * pas + u) * h, z + v * h) for u, v in trait]; g = e * h * t.k
            t.d.line(P, fill=c, width=round(g), joint='curve'); [t.d.ellipse([a - g / 2, b - g / 2, a + g / 2, b + g / 2], fill=c) for a, b in (P[0], P[-1])]


def mot(t, x, z, h, texte, c, e, esp=0.16, genre='baton', l=None, ombre=None):
    """`texte` centré sur `x`, pied en `z`, capitales de `h` ; serré à `l` mètres au plus. `ombre` : un liseré décalé."""
    w = large(texte, esp, e) * h; k = min(1.0, l / w) if l else 1.0; h *= k; w *= k
    for d, col in (((0.06, -0.07), ombre),) if ombre else ():
        ecrire(t.d, *t.P(x - w / 2 + d[0] * h, z + d[1] * h), h * t.k, texte, col, e * 1.35, esp, genre)
    ecrire(t.d, *t.P(x - w / 2, z), h * t.k, texte, c, e, esp, genre)


def creneau(t, x, h, c=ROUGE, f=BLANC):
    """Le motif rouge du lambrequin : une arche sur toute sa hauteur `h`, fendue par le bas."""
    t.rect(x - 0.2, 0, x + 0.2, h - 0.2, c); t.d.ellipse([*t.P(x - 0.2, h), *t.P(x + 0.2, h - 0.4)], fill=c); t.rect(x - 0.07, 0, x + 0.07, h - 0.27, f); t.d.ellipse([*t.P(x - 0.07, h - 0.2), *t.P(x + 0.07, h - 0.34)], fill=f)


def images():
    r = {'italiens029-' + n: uni(c) for n, c in (('pierre', PIERRE), ('store', TOILE), ('ardoise', ARDOISE), ('noir', NOIR), ('lanterne', LANTERNE), ('lumiere', LUMIERE), ('orange', (255, 156, 52)), ('rose', (255, 176, 168)), ('assise', (150, 132, 108)), ('gris', GRIS), ('tringle', (222, 216, 200)), ('bois', (58, 40, 34)))}
    # la brasserie : le nom, fin, sur la pierre
    t = Panneau(3.5, 0.82, 34, PIERRE); mot(t, 1.75, 0.09, 0.66, 'NOURRA', (244, 226, 190), 0.12, 0.2, l=3.4, ombre=(96, 62, 46)); r['italiens029-nom'] = t.fini()
    # le lambrequin : blanc à arches et liseré rouges, petits mots gris (12,8 m × 0,84 de la largeur)
    t = Panneau(10.8, 0.54, 20, BLANC); t.rect(0, 0, 10.8, 0.06, ROUGE); t.rect(0, 0.49, 10.8, 0.54, ROUGE)
    for x in (0.2, 1.95, 3.75, 5.55, 7.3, 9.0, 10.6): creneau(t, x, 0.54)
    for x, m in ((1.08, 'BRASSERIE'), (2.85, 'LIBANAISE'), (4.65, 'NOURRA'), (8.15, 'SALON')): mot(t, x, 0.18, 0.19, m, (88, 78, 72), 0.12, l=1.25)
    r['italiens029-lambrequin'] = t.fini()
    # la salle : sombre, chaude, des lueurs inégales, des colonnes de verdure, les cartes blanches à la porte
    t = Panneau(12.8, 2.4, 4.5, (26, 17, 12))
    for x, z, a, c in ((0.9, 1.5, 0.55, (104, 62, 28)), (2.6, 1.1, 0.3, (190, 126, 58)), (4.4, 1.65, 0.8, (78, 46, 24)), (4.7, 0.9, 0.25, (232, 172, 92)), (6.9, 1.4, 0.45, (132, 80, 36)), (8.4, 1.8, 0.22, (255, 200, 120)), (9.6, 0.7, 0.6, (70, 44, 26)), (11.9, 1.5, 0.3, (160, 100, 44))):
        t.d.ellipse([*t.P(x - a / 2, z + a / 3), *t.P(x + a / 2, z - a / 3)], fill=c)
    # la verdure : quatre colonnes sombres et déchiquetées, là où la photo les montre
    for x, w in ((0.6, 1.1), (3.3, 0.9), (7.0, 1.0), (10.3, 1.1)):
        for k in range(46):
            u, v = x + w * ((k * 37 % 19) / 19 - 0.5) * (0.6 + 0.8 * (k * 11 % 7) / 7), 0.3 + 2.0 * ((k * 29 % 46) / 46); a = 0.08 + 0.03 * (k * 5 % 4)
            t.d.ellipse([*t.P(u - a, v + a), *t.P(u + a, v - a)], fill=((70, 116, 40), (110, 150, 56), (38, 70, 26), (88, 134, 46))[k % 4])
    for x in (11.0, 12.1): t.rect(x, 0.45, x + 0.45, 1.45, (206, 200, 188)); [t.rect(x + 0.1, z, x + 0.35, z + 0.04, (96, 84, 76)) for z in (0.75, 0.95, 1.15)]
    r['italiens029-salon'] = t.fini()
    # l'enseigne verticale : crème, lettres brun rouge empilées
    t = Panneau(0.62, 2.1, 30, (240, 214, 176)); t.d.rectangle([*t.P(0.03, 2.07), *t.P(0.59, 0.03)], outline=(176, 140, 104), width=round(0.025 * t.k))
    for i, q in enumerate('NOURRA'): mot(t, 0.31, 1.73 - 0.32 * i, 0.25, q, (134, 52, 40), 0.14)
    r['italiens029-vertical'] = t.fini()
    # le petit store gris de la porte : nom allumé, lambrequin blanc à bouts rouges
    t = Panneau(1.7, 0.68, 28, GRIS); mot(t, 0.85, 0.33, 0.25, 'NOURRA', (255, 214, 120), 0.17, l=1.2)
    t.rect(0, 0, 1.7, 0.22, BLANC); [t.rect(x, 0, x + 0.11, 0.22, ROUGE) for x in (0.0, 1.59)]; mot(t, 0.85, 0.06, 0.11, 'BRASSERIE LIBANAISE', (80, 70, 66), 0.13, l=1.4); r['italiens029-porche'] = t.fini()
    # le restaurant : bandeau noir
    t = Panneau(8.7, 0.46, 28, NOIR)
    ideos(t, 1.05, 0.11, 0.25, '川味火锅', (232, 228, 220))
    t.d.ellipse([*t.P(2.35, 0.4), *t.P(3.0, 0.06)], fill=(196, 44, 40)); ideos(t, 2.45, 0.15, 0.15, '川味火', (240, 232, 220), 0.14, 1.1)
    ideos(t, 3.9, 0.1, 0.27, '川味火锅川味火', (222, 52, 44), 0.14, 1.12)
    mot(t, 7.4, 0.1, 0.25, 'FONDUE CHINOISE', (236, 232, 224), 0.15, 0.16, 'plume', l=2.45); r['italiens029-bandeau'] = t.fini()
    t = Panneau(1.75, 0.5, 40, (66, 46, 62)); t.d.rectangle([*t.P(0.03, 0.47), *t.P(1.72, 0.03)], outline=(196, 176, 150), width=round(0.025 * t.k))
    ideos(t, 0.08, 0.12, 0.26, '川', (244, 240, 232), 0.17); mot(t, 1.1, 0.1, 0.31, 'SHU YAN', (255, 250, 240), 0.19, 0.1, 'plume', l=1.2); r['italiens029-panneau'] = t.fini()
    t = Panneau(2.1, 0.62, 30, (38, 46, 62)); ideos(t, 0.07, 0.07, 0.47, '川味火锅', (240, 240, 236), 0.12, 1.12); r['italiens029-hauts'] = t.fini()
    # la salle du soir : sombre, lueurs chaudes et rouges ; la carte rétroéclairée
    t = Panneau(9.0, 2.6, 4.5, (20, 17, 15))
    for x, z, a, c in ((0.8, 1.7, 0.35, (150, 100, 46)), (1.9, 1.1, 0.5, (72, 50, 30)), (3.3, 1.9, 0.2, (255, 206, 128)), (3.9, 0.9, 0.3, (172, 40, 32)), (5.1, 1.5, 0.7, (58, 46, 34)), (6.2, 2.0, 0.25, (220, 156, 76)), (6.6, 1.0, 0.35, (108, 70, 36)), (8.1, 1.8, 0.4, (132, 36, 28))):
        t.d.ellipse([*t.P(x - a / 2, z + a / 3), *t.P(x + a / 2, z - a / 3)], fill=c)
    for x in (0.4, 2.5, 4.4, 7.3): t.rect(x, 0.2, x + 0.3, 0.95, (44, 38, 32))
    r['italiens029-soir'] = t.fini()
    # l'enseigne lumineuse du bas : rose en haut, bleue en bas
    t = Panneau(0.66, 1.2, 20, (28, 24, 40)); t.rect(0.07, 0.62, 0.59, 1.13, (246, 112, 170)); t.rect(0.07, 0.07, 0.59, 0.56, (72, 150, 240))
    for z in (0.95, 0.76, 0.38, 0.2): t.rect(0.14, z, 0.52, z + 0.07, (250, 240, 246))
    r['italiens029-carte'] = t.fini()
    return r


def pente(F, a, b, zm, zb, d1, nom):
    """Toile inclinée, du mur (`zm`) au bord (`zb`, saillie `d1`)."""
    u0, u1, v0, v1 = F.R.uv(nom, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(a, d1, zb), F.q(b, d1, zb), F.q(b, 0.1, zm), F.q(a, 0.1, zm)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def flancs(F, a, b, zm, zb, d1, c, h):
    for s, g in ((a, -1), (b, 1)): F.E.rel([F.q(s, 0.1, zm), F.q(s, d1, zb), F.q(s, d1, zb - h)], (F.t[0] * g, F.t[1] * g, 0), c)


def brasserie(F, s0, s1, H):
    L = s1 - s0; X = lambda f: s0 + f * L
    F.mur(s0, s1, 0.05, 2.45, -0.14, 'italiens029-salon'); F.verre(s0, s1, 0.25, 2.45, 0.0, False)
    aplat(F, s0, s1, 0.0, 0.25, 0.08, 'italiens029-bois')
    for f in (0.0, 0.14, 0.32, 0.42, 0.6, 0.73, 0.84, 0.91, 0.992): aplat(F, X(f), X(f) + 0.09, 0.25, 2.45, 0.05, 'italiens029-bois')
    aplat(F, s0, s1, 2.45, H, 0.04, 'italiens029-pierre'); F.plat(s0, s1, -0.14, 0.04, 2.45, (60, 46, 40), False)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.1, 0.0, H, PIERRE, g)
    a = X(0.43) - 1.75; F.mur(a, a + 3.5, 2.98, 3.8, 0.07, 'italiens029-nom')
    # le long store blanc et son lambrequin
    g0, g1 = X(0.005), X(0.845); pente(F, g0, g1, 3.0, 2.48, 1.35, 'italiens029-store'); flancs(F, g0, g1, 3.0, 2.48, 1.35, TOILE, 0.54)
    F.mur(g0, g1, 1.94, 2.48, 1.35, 'italiens029-lambrequin')
    # la guirlande : de petites lampes chaudes pendues au bord, inégales
    for k in range(14):
        x = g0 + 0.3 + (g1 - g0 - 0.6) * k / 13 + 0.06 * (k * 7 % 3 - 1); z = 1.73 + 0.035 * (k * 5 % 3)
        aplat(F, x - 0.1, x + 0.1, z, z + 0.18, 1.36, 'italiens029-rose' if k % 3 else 'italiens029-lumiere')
    # le petit store gris de la porte, plus haut et plus avancé
    p0, p1 = X(0.855), X(0.99); pente(F, p0, p1, 3.3, 2.88, 1.3, 'italiens029-gris'); flancs(F, p0, p1, 3.3, 2.88, 1.3, GRIS, 0.68); F.mur(p0, p1, 2.2, 2.88, 1.3, 'italiens029-porche')
    drapeau(F, X(0.73), 3.25, 'italiens029-vertical', 0.66, 2.2, (214, 180, 140), d0=0.25)

def lanterne(F, s, z):
    aplat(F, s - 0.17, s + 0.17, z, z + 0.4, 0.36, 'italiens029-lanterne')
    for x, g in ((s - 0.17, -1), (s + 0.17, 1)): F.joue(x, 0.1, 0.36, z, z + 0.4, LANTERNE, g, 0.8)
    aplat(F, s - 0.1, s + 0.1, z + 0.4, z + 0.47, 0.34, 'italiens029-noir'); aplat(F, s - 0.1, s + 0.1, z - 0.07, z, 0.34, 'italiens029-noir')


def restaurant(F, s0, s1, H):
    L = s1 - s0; X = lambda f: s0 + f * L
    # à gauche : les baies à fins montants derrière le store gris bleu
    m = X(0.67); F.mur(s0, m, 0.05, 2.75, -0.14, 'italiens029-soir'); F.verre(s0, m, 0.3, 2.75, 0.0, False)
    aplat(F, s0, m, 0.0, 0.3, 0.07, 'italiens029-noir')
    for k in range(8): x = s0 + (m - s0 - 0.08) * k / 7; aplat(F, x, x + 0.08, 0.3, 2.75, 0.04, 'italiens029-noir')
    aplat(F, s0, m, 2.75, 3.15, 0.04, 'italiens029-noir')
    pente(F, s0 + 0.1, m, 3.12, 2.45, 1.6, 'italiens029-ardoise'); flancs(F, s0 + 0.1, m, 3.12, 2.45, 1.6, ARDOISE, 0.16)
    aplat(F, s0 + 0.1, m, 2.29, 2.45, 1.6, 'italiens029-ardoise'); aplat(F, s0 + 0.1, m, 2.29, 2.34, 1.61, 'italiens029-tringle')
    F.mur(s0, m, 3.13, 3.6, 0.12, 'italiens029-bandeau')
    # à droite : pilier de pierre, porte noire, pilier
    p0, p1, p2 = X(0.67), X(0.825), X(0.93)
    aplat(F, p0, p1, 0.0, 3.6, 0.1, 'italiens029-pierre'); F.joue(p0, -0.14, 0.1, 0.0, 3.6, PIERRE, -1); F.joue(p1, -0.3, 0.1, 0.0, 3.0, PIERRE, 1)
    F.mur(X(0.715), X(0.715) + 0.66, 0.55, 1.75, 0.12, 'italiens029-carte')
    F.mur(p1, p2, 0.05, 3.0, -0.3, 'italiens029-soir', (0.3, 0.45), (0, 1)); aplat(F, p1, p1 + 0.1, 0.05, 3.0, -0.2, 'italiens029-noir'); aplat(F, p2 - 0.1, p2, 0.05, 3.0, -0.2, 'italiens029-noir')
    aplat(F, p1, p2, 3.0, 3.6, 0.04, 'italiens029-noir'); aplat(F, p2, s1, 0.0, 3.6, 0.1, 'italiens029-pierre'); F.joue(p2, -0.3, 0.1, 0.0, 3.0, PIERRE, -1); F.joue(s1, -0.03, 0.1, 0.0, H, PIERRE, 1)
    c = (p1 + p2) / 2; F.mur(c - 0.85, c + 0.85, 3.06, 3.55, 0.16, 'italiens029-panneau')
    lanterne(F, X(0.785), 2.55); lanterne(F, X(0.785), 1.95)
    for k in range(1, 8): aplat(F, p0, p1, 0.45 * k, 0.45 * k + 0.035, 0.105, 'italiens029-assise')
    # casquette noire, corniche crème et sa ligne de lumière
    pente(F, s0, s1, 3.92, 3.6, 0.55, 'italiens029-noir')
    aplat(F, s0, s1, 3.92, 4.2, 0.4, 'italiens029-pierre'); F.plat(s0, s1, 0.0, 0.4, 3.92, (80, 64, 50), False); F.plat(s0, s1, 0.0, 0.4, 4.2, PIERRE); aplat(F, s0, s1, 3.92, 4.02, 0.41, 'italiens029-orange')
    if H > 4.2: aplat(F, s0, s1, 4.2, H, 0.03, 'italiens029-pierre')
    # les grands idéogrammes blancs devant la baie de l'étage, à l'angle
    a = X(0.77); F.mur(a, a + 2.1, 4.35, 4.97, 0.44, 'italiens029-hauts')


FACADES = {'ita29-brasserie': brasserie, 'ita29-restaurant': restaurant}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita29-brasserie': ((0.0, 1.95, -0.05, (48, 36, 26)), (1.95, 3.0, 0.05, CREME), (3.0, None, 0.02, PIERRE)),
        'ita29-restaurant': ((0.0, 2.5, -0.05, (30, 24, 22)), (2.5, 3.1, 0.05, ARDOISE), (3.1, 3.9, 0.04, NOIR), (3.9, None, 0.02, PIERRE))}
