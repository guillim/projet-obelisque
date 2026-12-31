"""18, boulevard Montmartre (lieu `montmartre`, T936) : de gauche à droite vus de la chaussée, la restauration rapide à banne rayée, le café crème, la porte
cochère (laissée à l'immeuble) et la brasserie au rond orange. `qui_est_la.py` : DESSINER les trois (OpenStreetMap du 2026-12-17, 2026-12-17 et 2025-11-06).
Novettino Grands Boulevards garde le nom déjà employé ; le café et la brasserie sont des marques : « Starbocks », « Indiano » (la façade ne porte qu'un mot).
Photos Panoramax regardées seulement : 29 oct. 2026 à 24 m, et 19 févr. 2025 à 9 m (échafaudage, lettres du café). La brasserie n'était pas dans `LISTE` :
clef ajoutée `mon18-indiano`, place estimée sur la photo. Emblèmes : aucun des vrais ; au café un disque brun et une tasse, à la brasserie un disque orange nu.

restauration rapide (`mon18-rapide`)
  police : nom en cursive liée crème, penchée, souligné d'un trait et d'une petite ligne ; le même nom en petit sur le lambrequin
  couleurs : bleu nuit, banne rayée bleu pâle et blanc à joues bleu roi, liseré crème au bas du lambrequin, vitrine presque noire
  forme en gros : bandeau haut bleu, banne inclinée très saillante, lambrequin droit, baie sombre dessous
  enseigne sur la rue : aucune
  signes distinctifs : les rayures serrées (une vingtaine) sous le bandeau bleu
café (`mon18-cafe`)
  police : capitales bâton très grasses, blanches, sur 64 % de la largeur
  couleurs : grand encadrement crème, bandeau noir brun, vitrine sombre à lueurs chaudes
  forme en gros : crème haut, bandeau noir sur toute la largeur, baies jusqu'au sol, pas de store
  enseigne sur la rue : aucune potence
  signes distinctifs : un grand disque dans le crème au-dessus du bandeau, un petit disque à gauche du nom
brasserie (`mon18-indiano`)
  police : capitales à empattements, pleins et déliés, dorées sur le bandeau ; blanches et espacées dans un cartouche suspendu au store
  couleurs : bandeau noir, filet orange lumineux, store noir à lambrequin gris clair, vitrine sombre
  forme en gros : long front bas, store droit sur toute la largeur, baies à montants serrés
  enseigne sur la rue : un rond orange à l'angle gauche du bandeau
  signes distinctifs : le filet orange, le cartouche au milieu du lambrequin, la terrasse à chaises rouges (non dessinée)"""
from devantures_outils import Panneau, aplat, uni, souple
from enseignes_rue import ecrire, large

LIEU = 'montmartre'
MARINE, ROI, CLAIR, BLANC = (22, 30, 66), (36, 58, 130), (232, 224, 190), (236, 234, 228)
CREME, BANDE, CADRE, BRUN = (214, 200, 166), (34, 28, 24), (30, 26, 20), (52, 36, 26)
NOIR, GRIS, ORANGE, OR = (20, 19, 19), (184, 178, 160), (240, 128, 30), (232, 178, 76)

# cursive liée, à nous : chemins dans une case de 1 de haut (la hauteur d'x : 0,56), passés à la plume large ; (avance, chemins)
CURSIVE = {
    'N': (0.96, [[(-0.1, 0.12), (0.02, 0.0), (0.14, 0.34), (0.24, 0.96)], [(0.22, 0.94), (0.38, 0.6), (0.54, 0.02)], [(0.54, 0.02), (0.64, 0.5), (0.74, 0.98), (0.92, 1.0)]]),
    'o': (0.55, [[(0.34, 0.54), (0.14, 0.46), (0.04, 0.2), (0.12, 0.02), (0.28, 0.02), (0.4, 0.2), (0.42, 0.44), (0.32, 0.55), (0.34, 0.42), (0.55, 0.42)]]),
    'v': (0.55, [[(0.04, 0.46), (0.12, 0.54), (0.16, 0.2), (0.2, 0.0), (0.36, 0.22), (0.42, 0.54), (0.46, 0.42), (0.55, 0.4)]]),
    'e': (0.48, [[(0.04, 0.26), (0.28, 0.3), (0.38, 0.46), (0.28, 0.56), (0.12, 0.46), (0.04, 0.22), (0.14, 0.02), (0.3, 0.02), (0.48, 0.18)]]),
    't': (0.4, [[(0.24, 0.86), (0.16, 0.4), (0.12, 0.08), (0.22, 0.0), (0.4, 0.18)], [(0.04, 0.56), (0.42, 0.6)]]),
    'i': (0.32, [[(0.08, 0.54), (0.06, 0.2), (0.08, 0.02), (0.18, 0.02), (0.32, 0.18)], [(0.13, 0.76), (0.14, 0.82)]]),
    'n': (0.6, [[(0.02, 0.4), (0.12, 0.54), (0.1, 0.28), (0.06, 0.0)], [(0.1, 0.3), (0.24, 0.52), (0.38, 0.52), (0.38, 0.28), (0.34, 0.06), (0.44, 0.0), (0.6, 0.18)]]),
}


def texte(l, h, px, fond, mot, c, e=0.2, esp=0.14, genre='baton'):
    """Une plaque de `l` × `h` m au fond de sa surface, `mot` en capitales dans toute sa largeur."""
    t = Panneau(l, h, px, fond); cap = h - 0.06
    k = (l - 0.06) / (large(mot, esp, e) * cap + e * cap)                           # serré ou étiré pour tenir la plaque
    im = Panneau(l / k, h, px, fond); ecrire(im.d, (0.03 / k + e * cap / 2) * im.k, (h - 0.03) * im.k, cap * im.k, mot, c, e, esp, genre)
    t.im = im.im.resize(t.im.size)
    return t.fini()


def cursive(l, h, px, soulignee=False):
    t = Panneau(l, h, px, MARINE); bas = 0.3 * h if soulignee else 0.08 * h; cap = h - bas - 0.04
    t.plume(0.06 * l, 0.9 * l, bas, cap, 'Novettino', CLAIR, e=0.14 if soulignee else 0.19, pente=0.22, alphabet=CURSIVE)
    if soulignee:
        t.rect(0.08 * l, 0.17 * h, 0.94 * l, 0.205 * h, CLAIR)
        for a, b in ((0.3, 0.42), (0.45, 0.6), (0.63, 0.72)): t.rect(a * l, 0.04 * h, b * l, 0.11 * h, CLAIR)
    return t.fini()


def rayures():
    """21 rayures blanches entre 22 bleu pâle, comptées sur la photo."""
    t = Panneau(4.6, 0.3, 28, (112, 124, 170))
    for i in range(21): t.rect((2 * i + 1) * 4.6 / 43, 0.0, (2 * i + 2) * 4.6 / 43, 0.3, BLANC)
    return t.fini()


def disque(d, px, fond, teinte, tasse=None):
    """Un disque plein, sans anneau ni figure ; `tasse` : la couleur d'une tasse posée dessus."""
    t = Panneau(d, d, px, fond)
    t.d.ellipse([*t.P(0.01 * d, 0.99 * d), *t.P(0.99 * d, 0.01 * d)], fill=teinte)
    if tasse:
        t.d.polygon([t.P(x * d, z * d) for x, z in ((0.26, 0.6), (0.66, 0.6), (0.59, 0.3), (0.33, 0.3))], fill=tasse)
        t.d.line([t.P(x * d, z * d) for x, z in ((0.64, 0.55), (0.77, 0.52), (0.74, 0.42), (0.61, 0.4))], fill=tasse, width=round(0.05 * d * t.k), joint='curve')
        t.rect(0.24 * d, 0.21 * d, 0.7 * d, 0.27 * d, tasse)
        for x in (0.38, 0.52):
            t.d.line([t.P(u * d, v * d) for u, v in souple([(x, 0.66), (x + 0.05, 0.72), (x, 0.78), (x + 0.05, 0.84)])], fill=tasse, width=round(0.035 * d * t.k))
    return t.fini()


def baies(l, h, traverse, montants, lueurs, teinte=(22, 17, 10)):
    """La vitrine presque noire sous le bandeau : menuiseries à peine détachées, quelques lueurs chaudes."""
    t = Panneau(l, h, 6, teinte)
    for x in montants: t.rect(x, 0.0, x + 0.1, h, (56, 46, 36))
    t.rect(0.0, traverse, l, traverse + 0.08, (56, 46, 36))
    for x, z in lueurs: t.rect(x - 0.18, z - 0.1, x + 0.18, z + 0.1, (84, 52, 24)); t.rect(x - 0.08, z - 0.05, x + 0.08, z + 0.05, (218, 162, 84))
    return t.fini()


def images():
    teintes = dict(marine=MARINE, roi=ROI, clair=CLAIR, creme=CREME, bande=BANDE, cadre=CADRE, noir=NOIR, gris=GRIS, orange=ORANGE)
    return {**{'mon018-' + n: uni(c) for n, c in teintes.items()},
            'mon018-nov': cursive(3.4, 0.76, 36, True), 'mon018-novpetit': cursive(1.3, 0.34, 36), 'mon018-rayures': rayures(),
            'mon018-star': texte(4.2, 0.4, 40, BANDE, 'STARBOCKS', BLANC, e=0.22, esp=0.12),
            'mon018-embleme': disque(1.15, 36, CREME, BRUN, (232, 222, 196)), 'mon018-pastille': disque(0.54, 40, BANDE, (96, 70, 52), (236, 230, 212)),
            'mon018-ind': texte(3.2, 0.4, 40, NOIR, 'INDIANO', OR, e=0.19, esp=0.2, genre='plume'),
            'mon018-cartouche': texte(2.4, 0.36, 40, NOIR, 'INDIANO', BLANC, e=0.2, esp=0.34, genre='plume'),
            'mon018-rond': disque(0.86, 30, NOIR, ORANGE),
            'mon018-vit1': baies(5.4, 1.95, 1.55, (0.0, 1.3, 2.7, 4.1, 5.3), ((0.7, 1.2), (3.4, 1.35))),
            'mon018-vit2': baies(6.6, 1.95, 1.55, (0.0, 1.55, 3.0, 4.35, 5.4, 6.5), ((0.8, 1.25), (2.3, 0.9), (5.0, 1.2))),
            'mon018-vit3': baies(12.0, 2.35, 1.95, tuple(i * 1.19 for i in range(11)), ((1.8, 1.0), (4.3, 1.5), (8.4, 1.0), (10.3, 1.4)))}


def pente(F, nom, a, b, za, zb, da, db):
    """Un pan peint, de (`za`, `da`) en bas à (`zb`, `db`) en haut."""
    u0, u1, v0, v1 = F.R.uv(nom, 0, 1, 0.2, 0.8)
    F.E._verser(F.E.rasant, [F.q(a, da, za), F.q(b, da, za), F.q(b, db, zb), F.q(a, db, zb)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def pose(F, X, nom, centre, l, z, h, d):
    F.mur(X(centre - l / 2), X(centre + l / 2), z, z + h, d, nom)


def rapide(F, s0, s1, H):
    L = s1 - s0; X = lambda m: s0 + m * L / 5.4
    F.mur(X(0.25), X(5.15), 0.0, 1.95, -0.32, 'mon018-vit1')
    for a, b, g in ((0.0, 0.25, 1), (5.15, 5.4, -1)):
        aplat(F, X(a), X(b), 0.0, 1.95, 0.05, 'mon018-cadre'); F.joue(X(b if g > 0 else a), -0.32, 0.05, 0.0, 1.95, CADRE, g)
    F.plat(X(0.25), X(5.15), -0.32, 0.03, 1.95, CADRE, False)
    for m in (1.75, 3.55): aplat(F, X(m), X(m + 0.12), 0.0, 1.95, 0.02, 'mon018-cadre')
    aplat(F, s0, s1, 1.95, 2.8, 0.03, 'mon018-marine'); aplat(F, s0, s1, 2.8, H - 0.02, 0.1, 'mon018-marine')
    F.plat(s0, s1, 0.0, 0.1, H - 0.02, ROI)
    pose(F, X, 'mon018-nov', 2.7, 3.4, H - 0.79, 0.76, 0.106)
    # la banne : rayures au milieu, deux joues bleu roi, lambrequin bleu nuit à liseré crème
    a, b, zl, zh, zt, da = X(0.12), X(5.28), 1.82, 2.16, 2.83, 1.15
    pente(F, 'mon018-rayures', X(0.55), X(4.85), zh, zt, da, 0.11)
    for u, v in ((a, X(0.55)), (X(4.85), b)): pente(F, 'mon018-roi', u, v, zh, zt, da, 0.11)
    for s, g in ((a, -1), (b, 1)):
        F.E.rel([F.q(s, 0.03, zl), F.q(s, da, zl), F.q(s, da, zh), F.q(s, 0.11, zt)], (F.t[0] * g, F.t[1] * g, 0), ROI)
    F.plat(a, b, 0.03, da, zl + 0.04, MARINE, False)
    aplat(F, a, b, zl, zh, da, 'mon018-marine'); aplat(F, a, b, zl, zl + 0.045, da + 0.004, 'mon018-clair')
    pose(F, X, 'mon018-novpetit', 2.7, 1.3, zl + 0.045, 0.34, da + 0.008)


def cafe(F, s0, s1, H):
    L = s1 - s0; X = lambda m: s0 + m * L / 6.6
    F.mur(X(0.3), X(6.3), 0.0, 1.95, -0.32, 'mon018-vit2', (0.3 / 6.6, 6.3 / 6.6))
    for a, b in ((0.0, 0.3), (6.3, 6.6)): aplat(F, X(a), X(b), 0.0, 1.95, 0.04, 'mon018-bande')
    for m, g in ((0.3, 1), (6.3, -1)): F.joue(X(m), -0.32, 0.04, 0.0, 1.95, BANDE, g)
    F.plat(X(0.3), X(6.3), -0.32, 0.1, 1.95, BANDE, False)
    for m in (1.35, 2.55, 3.75, 4.95): aplat(F, X(m), X(m + 0.12), 0.0, 1.95, 0.02, 'mon018-bande')
    aplat(F, s0, s1, 1.95, 2.55, 0.1, 'mon018-bande'); F.plat(s0, s1, 0.0, 0.1, 2.55, BANDE)
    aplat(F, s0, s1, 2.55, H - 0.02, 0.05, 'mon018-creme'); F.plat(s0, s1, 0.0, 0.05, H - 0.02, CREME)
    pose(F, X, 'mon018-pastille', 0.46, 0.54, 1.98, 0.54, 0.106)
    pose(F, X, 'mon018-star', 3.2, 4.2, 2.05, 0.4, 0.106)
    d = min(1.15, H - 2.65)
    pose(F, X, 'mon018-embleme', 3.3, d, 2.56 + (H - 2.58 - d) / 2, d, 0.056)


def indiano(F, s0, s1, H):
    L = s1 - s0; X = lambda m: s0 + m * L / 12.0
    F.mur(X(0.2), X(11.8), 0.0, 2.35, -0.32, 'mon018-vit3', (0.2 / 12, 11.8 / 12))
    for a, b, g in ((0.0, 0.2, 1), (11.8, 12.0, -1)):
        aplat(F, X(a), X(b), 0.0, 2.35, 0.04, 'mon018-cadre'); F.joue(X(b if g > 0 else a), -0.32, 0.04, 0.0, 2.35, CADRE, g)
    F.plat(X(0.2), X(11.8), -0.32, 0.03, 2.35, CADRE, False)
    for i in range(1, 8): aplat(F, X(i * 1.5 - 0.07), X(i * 1.5 + 0.07), 0.0, 2.35, 0.02, 'mon018-cadre')
    aplat(F, s0, s1, 2.35, 3.05, 0.03, 'mon018-noir'); aplat(F, s0, s1, 3.05, H - 0.02, 0.1, 'mon018-noir')
    F.plat(s0, s1, 0.0, 0.1, H - 0.02, NOIR)
    aplat(F, s0, s1, 3.09, 3.15, 0.106, 'mon018-orange')
    pose(F, X, 'mon018-ind', 6.0, 3.2, 3.16, 0.4, 0.106)
    pose(F, X, 'mon018-rond', 0.5, 0.86, H - 0.94, 0.86, 0.2)
    # le store droit, noir, lambrequin gris clair, et le cartouche suspendu au milieu
    a, b, zl, zh, zt, da = X(0.1), X(11.9), 2.2, 2.56, 3.04, 1.1
    pente(F, 'mon018-noir', a, b, zh, zt, da, 0.11)
    for s, g in ((a, -1), (b, 1)):
        F.E.rel([F.q(s, 0.03, zl), F.q(s, da, zl), F.q(s, da, zh), F.q(s, 0.11, zt)], (F.t[0] * g, F.t[1] * g, 0), NOIR)
    F.plat(a, b, 0.03, da, zl + 0.04, NOIR, False)
    aplat(F, a, b, zl, zh, da, 'mon018-gris')
    aplat(F, X(4.6), X(7.4), zl - 0.14, zh + 0.04, da + 0.004, 'mon018-noir')
    pose(F, X, 'mon018-cartouche', 6.0, 2.4, zl - 0.07, 0.36, da + 0.008)


LIGNES = {'mon18-indiano': ('MN', 258.0, 11.8, 'mon18-indiano', '', 'brasserie', 'T', 'noir', dict(st=(24, 24, 24), porte=0.5))}
FACADES = {'mon18-rapide': rapide, 'mon18-cafe': cafe, 'mon18-indiano': indiano}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon18-rapide': ((0.0, 1.95, -0.05, CADRE), (1.95, 2.8, 0.4, ROI), (2.8, None, 0.1, MARINE)),
        'mon18-cafe': ((0.0, 1.95, -0.05, CADRE), (1.95, 2.55, 0.1, BANDE), (2.55, None, 0.05, CREME)),
        'mon18-indiano': ((0.0, 2.2, -0.05, CADRE), (2.2, 3.0, 0.4, NOIR), (3.0, None, 0.1, NOIR))}
