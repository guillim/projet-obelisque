"""5, boulevard du Palais (lieu `orfevres`, T825). `qui_est_la.py` : L'Annexe (restaurant, OpenStreetMap, 30 sept. 2025) et le commerce de souvenirs sans nom (même date) restent.
Allure vue sur les photos Panoramax du 11 et du 25 oct. 2025, regardées seulement. Clefs `palais-8` (le tabac-souvenirs, à gauche vu de la rue) et `palais-9` (L'Annexe).
Mètres depuis le bord gauche vu de la rue (le nord) et depuis le trottoir.

Le tabac-souvenirs (`palais-8`), sans nom
  police : la carotte rouge, « TABAC » en bâtons blancs l'un sous l'autre ; aucun nom de boutique lu
  couleurs : rideau gris clair à lames, graffitis inventés (grosses lettres sans mot, cernées de sombre) rouge éteint, vert vif et violet éteint, marquise ardoise à lambrequin bleu, piliers de pierre
  forme en gros : une seule travée étroite sous une marquise de fer à consoles, rideau baissé entre deux piliers
  enseigne sur la rue : au bord gauche, la carotte et, au-dessus, une oriflamme rouge et blanche « TABAC » / « SOUVENIRS »
  signes distinctifs : la marquise, le rideau tagué, la carotte

L'Annexe (`palais-9`)
  police : « L'ANNEXE » en capitales à empattements, grasses et étroites, dorées, au milieu d'un bandeau sombre (30 % de sa largeur) ; « l'annexe » en petite anglaise brune sur le lambrequin crème
  couleurs : bandeau vert noir, store crème, lambrequin crème festonné, joue crème évasée à droite, menuiseries noires, intérieur chaud de bois et de lampes
  forme en gros : devanture large : bandeau haut, store sur toute la longueur, terrasse vitrée à montants noirs dessous
  enseigne sur la rue : les deux joues de toile crème en bout de store
  signes distinctifs : les lettres d'or sur le bandeau sombre, la guirlande de feuillage sous le store, les chaises cannées derrière le paravent
"""
import math

from devantures_outils import Panneau, aplat, souple, uni

LIEU = 'orfevres'

# teintes des photos (soir), éclaircies
FOND, BOIS, NOIR, TOILE, CREME, JOUE, OR, BRUN, VERT = (74, 68, 32), (104, 70, 44), (34, 28, 20), (228, 214, 178), (232, 220, 184), (232, 204, 146), (255, 192, 48), (110, 76, 52), (66, 98, 52)
PIERRE, LAME, ARDOISE, BLEU, ROUGE, BLANC = (214, 194, 160), (204, 204, 200), (62, 70, 82), (38, 78, 128), (190, 36, 40), (240, 238, 232)

# capitales à empattements, à nous : (largeur, pleins en polygones, case de 1 de haut)
def _ser(x0, x1, z0=0.0, z1=1.0): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def _barre(x0, z0, x1, z1, e): return [(x0, z0), (x0 + e, z0), (x1 + e, z1), (x1, z1)]
CAP = {
    'L': (0.62, [_ser(0.08, 0.26), _ser(0.0, 0.36, 0.91), _ser(0.0, 0.62, 0.0, 0.11), _ser(0.52, 0.62, 0.0, 0.3)]),
    "'": (0.2, [[(0.04, 1.0), (0.18, 1.0), (0.08, 0.64), (0.04, 0.66)]]),
    'A': (0.76, [_barre(0.04, 0.0, 0.3, 1.0, 0.09), _barre(0.54, 0.0, 0.3, 1.0, 0.18), _ser(0.2, 0.56, 0.26, 0.36), _ser(0.0, 0.2, 0.0, 0.08), _ser(0.46, 0.76, 0.0, 0.08)]),
    'N': (0.74, [_ser(0.08, 0.17), _ser(0.58, 0.67), _barre(0.5, 0.0, 0.08, 1.0, 0.17), _ser(0.0, 0.26, 0.0, 0.08), _ser(0.0, 0.17, 0.92), _ser(0.48, 0.74, 0.92)]),
    'E': (0.6, [_ser(0.08, 0.26), _ser(0.0, 0.58, 0.89), _ser(0.0, 0.6, 0.0, 0.11), _ser(0.26, 0.44, 0.46, 0.56), _ser(0.5, 0.58, 0.68, 0.9), _ser(0.52, 0.6, 0.1, 0.34), _ser(0.38, 0.45, 0.36, 0.66)]),
    'X': (0.76, [_barre(0.06, 0.0, 0.52, 1.0, 0.09), _barre(0.5, 0.0, 0.06, 1.0, 0.2), _ser(0.0, 0.24, 0.0, 0.08), _ser(0.54, 0.76, 0.0, 0.08), _ser(0.0, 0.34, 0.92), _ser(0.46, 0.68, 0.92)]),
}
MONTANTS = (0.05, 0.62, 1.2, 1.78, 2.72, 3.3, 3.93, 4.55)
# l'anglaise du lambrequin, à nous : (avance, chemins) pour `Panneau.plume`
MAIN = {
    'l': (0.36, [[(0.0, 0.12), (0.22, 0.55), (0.32, 0.9), (0.22, 0.99), (0.14, 0.78), (0.1, 0.3), (0.16, 0.01), (0.36, 0.12)]]),
    "'": (0.18, [[(0.12, 0.96), (0.05, 0.72)]]),
    'a': (0.54, [[(0.4, 0.46), (0.28, 0.56), (0.12, 0.44), (0.06, 0.18), (0.14, 0.02), (0.28, 0.1), (0.42, 0.52)], [(0.42, 0.52), (0.34, 0.16), (0.38, 0.01), (0.54, 0.12)]]),
    'n': (0.54, [[(0.0, 0.34), (0.14, 0.56), (0.1, 0.02)], [(0.11, 0.26), (0.24, 0.5), (0.36, 0.55), (0.37, 0.4), (0.33, 0.1), (0.4, 0.0), (0.54, 0.12)]]),
    'e': (0.4, [[(0.0, 0.12), (0.2, 0.26), (0.32, 0.45), (0.22, 0.57), (0.1, 0.42), (0.08, 0.16), (0.18, 0.01), (0.4, 0.12)]]),
    'x': (0.5, [[(0.04, 0.46), (0.16, 0.55), (0.24, 0.34), (0.32, 0.05), (0.48, 0.1)], [(0.44, 0.54), (0.24, 0.3), (0.04, 0.0)]])}


def capitales(t, x0, x1, z, h, texte, c, esp=0.1):
    """`texte` de `x0` à `x1`, pied en `z`, hautes de `h`."""
    L = sum(CAP[q][0] + esp for q in texte) - esp; k = (x1 - x0) / L; x = x0
    for q in texte:
        for poly in CAP[q][1]: t.d.polygon([t.P(x + u * k, z + v * h) for u, v in poly], fill=c)
        x += (CAP[q][0] + esp) * k


def images():
    """Les plaques, pour la feuille des boutiques."""
    r = {'palais005-' + n: uni(c) for n, c in (('fond', FOND), ('noir', NOIR), ('creme', CREME), ('joue', JOUE), ('jouebas', (204, 176, 122)), ('bleu', BLEU), ('ardoise', ARDOISE))}
    # le vitrage de L'Annexe (on s'arrête à la vitre), 0 à 3 m, peint clair car le rendu assombrit : boiseries, lampes ambrées, porte, chaises cannées derrière le paravent bas, guirlande
    t = Panneau(4.6, 3.0, 45, (84, 56, 38))
    def rond(x, z, rx, rz, c): t.d.ellipse([*t.P(x - rx, z + rz), *t.P(x + rx, z - rz)], fill=c)
    for x0, x1 in ((0.15, 0.95), (2.15, 2.75), (2.95, 3.55), (3.8, 4.45)):              # panneaux de bois et miroirs éclairés
        t.rect(x0, 0.45, x1, 1.85, (146, 98, 56)); t.rect(x0 + 0.13, 1.05, x1 - 0.13, 1.7, (212, 154, 84))
    for x, z in ((0.55, 1.95), (1.95, 1.8), (2.85, 1.55), (3.7, 1.9), (4.3, 1.45), (0.3, 1.4)):
        rond(x, z, 0.17, 0.15, (190, 120, 62)); rond(x, z, 0.08, 0.07, (255, 226, 166))
    # la porte, à gauche du centre : cadre, vitre chaude, poignées claires
    t.rect(1.1, 0.0, 1.9, 2.3, NOIR); t.rect(1.18, 0.08, 1.82, 2.2, (128, 84, 48)); t.rect(1.27, 0.75, 1.73, 2.08, (206, 148, 80))
    for x in (1.46, 1.54): t.rect(x - 0.015, 0.85, x + 0.015, 1.45, (244, 232, 204))
    # les chaises : dossier en arceau au jonc rouge orangé, cannage clair
    for k, x in enumerate((0.3, 0.75, 2.22, 2.66, 3.1, 3.54, 3.98, 4.36)):
        z = 0.95 + 0.09 * (k % 2)
        for d, c in ((0.19, (214, 104, 60)), (0.13, (246, 214, 148))):                    # l'arceau, puis le cannage qu'il cerne
            rond(x, z, d, d, c); t.rect(x - d, z - 0.2, x + d, z, c)
        for u in (-0.06, 0.02): t.rect(x + u, z - 0.18, x + u + 0.035, z + 0.09, (188, 128, 76))
        t.rect(x - 0.22, z - 0.3, x + 0.22, z - 0.21, (222, 150, 88))                     # l'assise et les pieds
        for u in (-0.19, 0.15): t.rect(x + u, 0.55, x + u + 0.04, z - 0.3, (214, 104, 60))
    # le paravent vitré bas, à droite de la porte et au bout gauche : montants et lisse noirs
    for x0, x1 in ((0.05, 1.0), (2.0, 4.55)):
        t.rect(x0, 0.0, x1, 0.55, (26, 24, 22)); t.rect(x0, 1.3, x1, 1.38, (30, 40, 48))
    for x in (0.52, 2.44, 2.88, 3.32, 3.76, 4.18): t.rect(x - 0.03, 0.0, x + 0.03, 1.38, NOIR)
    for x in (0.05, 1.0, 2.0, 4.55): t.rect(x - 0.05, 0.0, x + 0.05, 2.5, NOIR)
    # la guirlande : des touffes de grosseurs et de hauteurs inégales, quelques brins qui pendent
    for i in range(420):
        x = (i * 0.618034) % 1 * 4.6
        haut = 2.2 + 0.07 * math.sin(3.1 * x) + 0.04 * math.sin(11 * x)
        chute = max(0.07, 0.2 + 0.13 * math.sin(5.3 * x + 1) + 0.09 * math.sin(13.7 * x))
        z = haut - chute * ((i * 0.754877) % 1) ** 1.4
        ang = i * 2.4; dx, dz = 0.075 * math.cos(ang), 0.075 * math.sin(ang)
        t.d.polygon([t.P(x - dx, z - dz), t.P(x - dz * 0.45, z + dx * 0.45), t.P(x + dx, z + dz), t.P(x + dz * 0.45, z - dx * 0.45)], fill=((74, 110, 56), (108, 144, 76), (46, 76, 44), (140, 164, 104))[i * 7 % 4])
    r['palais005-vitrage'] = t.fini()
    # L'Annexe : le bandeau 4,6 × 0,5, les lettres d'or au tiers de la largeur, hautes de 27 cm
    t = Panneau(4.6, 0.5, 100, FOND); t.rect(0.12, 0.05, 4.48, 0.065, (74, 72, 58)); t.rect(0.12, 0.435, 4.48, 0.45, (74, 72, 58))
    capitales(t, 1.61, 2.99, 0.14, 0.22, "L'ANNEXE", OR)
    r['palais005-annexe'] = t.fini()
    # le lambrequin à festons (un feston tous les 15 cm), l'anglaise entre deux points
    t = Panneau(3.6, 0.3, 100, CREME); t.rect(0, 0.27, 3.6, 0.3, TOILE); t.rect(0, 0, 3.6, 0.06, NOIR)
    for k in range(24): x = 0.15 * k; t.d.ellipse([*t.P(x + 0.004, 0.11), *t.P(x + 0.146, 0.012)], fill=CREME)
    t.plume(1.43, 2.17, 0.1, 0.125, "l'annexe", BRUN, e=0.12, pente=0.3, alphabet=MAIN)
    for x in (1.33, 2.23): t.d.ellipse([*t.P(x, 0.175), *t.P(x + 0.04, 0.135)], fill=BRUN)
    r['palais005-lambrequin'] = t.fini()
    # la toile : trois coutures, plus sombres que la toile crème, comme sur la photo
    t = Panneau(3.6, 0.5, 30, TOILE)
    for x in (0.7, 1.75, 2.8): t.d.polygon([t.P(x, 0), t.P(x + 0.035, 0), t.P(x + 0.2, 0.5), t.P(x + 0.165, 0.5)], fill=(196, 180, 144))
    r['palais005-store'] = t.fini()
    # la rive ajourée de la marquise, et sa petite plaque du numéro
    t = Panneau(2.2, 0.21, 60, BLEU); t.rect(0, 0.17, 2.2, 0.21, (120, 150, 188))
    for k in range(14): x = 0.16 * k + 0.05; t.d.ellipse([*t.P(x, 0.13), *t.P(x + 0.08, 0.05)], fill=(150, 178, 210))
    t.rect(0.93, 0.015, 1.27, 0.195, BLANC); t.rect(0.95, 0.03, 1.25, 0.18, (30, 60, 130))
    t.d.line([t.P(1.14, 0.165), t.P(1.06, 0.165), t.P(1.06, 0.11), t.P(1.13, 0.11), t.P(1.14, 0.06), t.P(1.11, 0.045), t.P(1.06, 0.045)], fill=BLANC, width=2)
    r['palais005-rive'] = t.fini()
    # le tabac : le rideau à lames et ses graffitis (des taches et des traits à nous, sans un mot)
    t = Panneau(3.2, 3.0, 60, LAME)
    for k in range(25): t.rect(0.42, 0.1 * k, 2.78, 0.1 * k + 0.016, (146, 146, 146))
    t.rect(0.42, 2.5, 2.78, 3.0, NOIR); t.rect(0.5, 2.55, 2.7, 2.82, (44, 48, 62))     # l'imposte
    for x in (0.0, 2.78):                                                              # les piliers et leurs joints
        t.rect(x, 0, x + 0.42, 3.0, PIERRE)
        for i in range(1, 8): t.rect(x, 0.42 * i, x + 0.42, 0.42 * i + 0.025, (132, 120, 100))
    def trait(P, c, e): t.d.line([t.P(x, z) for x, z in P], fill=c, width=round(e * t.k), joint='curve')
    # des formes de lettres à nous, qui n'écrivent rien : (traits dans une case 1 × 1)
    F_ = ([(0.1, 0), (0.15, 1), (0.8, 0.85), (0.3, 0.5), (0.9, 0)], [(0.85, 0.9), (0.15, 0.75), (0.8, 0.45), (0.85, 0.15), (0.1, 0.05)],
          [(0.1, 1), (0.85, 0.9), (0.2, 0.1), (0.9, 0.2)], [(0.5, 1), (0.1, 0.55), (0.35, 0.05), (0.85, 0.3), (0.7, 0.9), (0.5, 1)])
    def rang(x0, x1, z, h, c, formes):
        pas = (x1 - x0) / len(formes)
        chemins = [[(x0 + pas * k + u * pas * 1.05, z + v * h + 0.05 * (k % 2)) for u, v in F_[q]] for k, q in enumerate(formes)]
        for P in chemins: trait(P, (26, 24, 30), 0.19)
        for P in chemins: trait(P, c, 0.105)
    rang(0.62, 2.5, 1.95, 0.34, (160, 86, 78), (2, 0, 3))
    rang(0.52, 2.62, 0.96, 0.72, (118, 182, 62), (1, 3, 0, 2))
    rang(0.52, 2.62, 0.18, 0.52, (130, 114, 156), (0, 2, 1, 3, 0))
    r['palais005-rideau'] = t.fini()
    # la carotte et l'oriflamme
    t = Panneau(0.36, 0.95, 130, ROUGE)
    for k, q in enumerate('TABAC'): t.baton(0.11, 0.25, 0.72 - 0.135 * k, 0.11, q, BLANC, e=0.22)
    r['palais005-carotte'] = t.fini()
    t = Panneau(0.62, 1.25, 110, BLANC); t.rect(0, 0, 0.31, 1.25, ROUGE)
    for k, q in enumerate('TABAC'): t.baton(0.08, 0.23, 1.0 - 0.21 * k, 0.16, q, BLANC, e=0.2)
    for k, q in enumerate('SOUVENIRS'):
        z = 1.13 - 0.132 * k
        if q == 'I': t.rect(0.455, z, 0.475, z + 0.1, ROUGE)          # un I seul n'a pas de chasse pour `baton`
        else: t.baton(0.41, 0.52, z, 0.1, q, ROUGE, e=0.2)
    r['palais005-oriflamme'] = t.fini()
    return r


def pente(F, a, b, d0, z0, d1, z1, nom, u=(0, 1)):
    """Une toile en pente, du bord avant (`d0`, `z0`) au bord arrière (`d1`, `z1`)."""
    u0, u1, v0, v1 = F.R.uv(nom, *u, 0, 1)
    F.E._verser(F.E.rasant, [F.q(a, d0, z0), F.q(b, d0, z0), F.q(b, d1, z1), F.q(a, d1, z1)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def panneau_de_cote(F, s, pts, nom, coins):
    """Un quadrilatère perpendiculaire au mur en `s`, des deux côtés, à l'endroit : `pts` [(d, z)] du mur vers la rue, `coins` les coordonnées dans la plaque."""
    for g in (1, -1):
        uv = []
        for x, y in coins: u0, u1, v0, v1 = F.R.uv(nom, 1 - x if g > 0 else x, 1 - x if g > 0 else x, y, y); uv.append((u0, v0))
        F.E._verser(F.E.rasant, [F.q(s + g * 0.004, d, z) for d, z in pts][::-g], (F.t[0] * g, F.t[1] * g, 0), None, uv=uv[::-g])


def annexe(F, s0, s1, H):
    """Le restaurant : il déborde de 70 cm de chaque côté de son jour ; bandeau, store, guirlande, vitrage à montants noirs."""
    a, b = s0 - 0.7, s1 + 0.7
    F.mur(a, b, 0.0, 3.0, 0.02, 'palais005-vitrage'); F.verre(a + 0.1, b - 0.1, 0.42, 1.98, 0.03, False)
    F.mur(a, b, 2.95, H, 0.09, 'palais005-annexe')
    # le store, ses joues et ses deux petites toiles de bout
    m0, m1 = a + 0.5, b - 0.55
    pente(F, m0, m1, 0.95, 2.62, 0.1, 2.97, 'palais005-store'); F.mur(m0, m1, 2.32, 2.62, 0.95, 'palais005-lambrequin')
    pente(F, a, m0, 0.7, 2.66, 0.1, 2.97, 'palais005-creme'); F.mur(a, m0, 2.52, 2.66, 0.7, 'palais005-creme')
    # la joue de droite, en toile crème : elle s'évase vers le bas
    u0, u1, v0, v1 = F.R.uv('palais005-joue', 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(m1, 0.95, 2.34), F.q(b, 0.95, 2.34), F.q(b - 0.22, 0.1, 2.97), F.q(m1, 0.1, 2.97)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    F.mur(m1, b, 2.22, 2.34, 0.95, 'palais005-jouebas')


def tabac(F, s0, s1, H):
    """Le tabac-souvenirs : deux piliers, le rideau baissé, la marquise à lambrequin bleu et ses consoles, la carotte, l'oriflamme."""
    a, b = s0 + 0.42, s1 - 0.42
    F.mur(s0, s1, 0.0, 3.0, 0.02, 'palais005-rideau')
    pente(F, s0 + 0.05, s1 - 0.05, 1.05, 3.12, 0.06, 3.42, 'palais005-ardoise')
    F.mur(s0 + 0.05, s1 - 0.05, 3.03, 3.12, 1.05, 'palais005-noir'); F.mur(s0 + 0.1, s1 - 0.1, 2.82, 3.03, 0.98, 'palais005-rive')
    for s in (a, b):
        panneau_de_cote(F, s, [(0.05, 2.15), (0.12, 2.15), (0.92, 3.05), (0.8, 3.05)], 'palais005-noir', [(0.3, 0.3), (0.7, 0.3), (0.7, 0.7), (0.3, 0.7)])
    # la carotte : un losange allongé, perpendiculaire au mur, à gauche
    s = s0 + 0.06
    for pts, coins in (([(1.18, 2.5), (1.36, 2.72), (1.0, 2.72), (1.18, 2.5)], [(0.5, 0), (1, 0.23), (0, 0.23), (0.5, 0)]),
                       ([(1.0, 2.72), (1.36, 2.72), (1.36, 3.22), (1.0, 3.22)], [(0, 0.23), (1, 0.23), (1, 0.77), (0, 0.77)]),
                       ([(1.0, 3.22), (1.36, 3.22), (1.18, 3.45), (1.18, 3.45)], [(0, 0.77), (1, 0.77), (0.5, 1), (0.5, 1)])):
        panneau_de_cote(F, s, pts, 'palais005-carotte', coins)
    panneau_de_cote(F, s, [(0.1, 3.55), (0.72, 3.55), (0.72, 4.8), (0.1, 4.8)], 'palais005-oriflamme', [(0, 0), (1, 0), (1, 1), (0, 1)])


FACADES = {'palais-8': tabac, 'palais-9': annexe}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'palais-8': ((0.0, 2.5, -0.02, LAME), (2.5, 3.12, 0.1, BLEU), (3.12, None, 0.02, PIERRE)), 'palais-9': ((0.0, 2.3, -0.02, NOIR), (2.3, 2.95, 0.1, TOILE), (2.95, None, 0.04, FOND))}
