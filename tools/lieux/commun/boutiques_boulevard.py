"""Commerces du boulevard Haussmann à l'ouest et de la place Saint-Augustin (T570) : leurs enseignes, leurs objets de vitrine et quatre façades à part (`FACADES` :
deux niveaux de néons, arcades de deux étages, portail de pierre, noir et jaune du garage). Le reste est de `boutiques.py`, sur la même toile et les mêmes matières.
Un lieu qui les emploie dit `"boulevard": true` dans son `style`, à côté de `commerces`. Deux différences avec les autres rues :
- **un seul maillage texturé** pour les deux côtés : la face au soleil reçoit la normale de l'ombre (`rendre`), donc la même lumière, sans matière de plus ;
- `loin` : ce qu'un lieu voisin en montre, une glace tiède et une bande au ton de l'enseigne (`voisin.py`, `partage.py`), au lieu d'un rez-de-chaussée vide."""
import math

import boutiques as BO
import enseignes_rue as ER
import grand_magasin as GM
import pieces_luxe  # noqa: F401  (ses pièces et ses métiers entrent dans `pieces_vitrine`)
import pieces_vitrine as PV
import silhouettes as SI
from boutiques import ACIER, BLANC, NOIR, PIERRE, B
from enseignes_rue import CREME, E, cercle, comete, grappe, lune, poly, trait
from facades import H_VIT, RENVOI, trous
from pieces_vitrine import BOIS, LAITON, Toile, flacons, socle
from silhouettes import courbe, teinte
from zones_outils import VERS_SOLEIL, ReliefRenvoi

NEON, ROUGE_VIF, GRENAT, BLEU_NUIT, VERT_NOIR = (236, 250, 40), (214, 30, 44), (70, 26, 32), (26, 34, 66), (40, 50, 46)
B_LETTRES, N_LETTRES = (246, 246, 242), (30, 28, 30)


# ------------------------------------------------------------------ emblèmes : (d, x, y, taille, couleur, fond)
def sablier(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.34, 0.44), (0.34, 0.44), (0.05, 0.0), (0.34, -0.44), (-0.34, -0.44), (-0.05, 0.0)], [(-0.42, 0.48), (0.42, 0.48), (0.42, 0.4), (-0.42, 0.4)], [(-0.42, -0.48), (0.42, -0.48), (0.42, -0.4), (-0.42, -0.4)])
def bonnet(d, x, y, t, c, f): cercle(d, x, y, t, c, (0, -0.06, 0.38)); poly(d, x, y, t, c, [(-0.34, 0.12), (0.0, 0.5), (0.34, 0.12)]); cercle(d, x, y, t, f, (-0.14, -0.06, 0.06), (0.14, -0.06, 0.06)); trait(d, x, y, t, f, 0.05, [(-0.12, -0.22), (0.0, -0.27), (0.12, -0.22)])
def hirondelle(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.5, 0.3), (-0.1, 0.12), (0.0, 0.2), (0.12, 0.1), (0.5, 0.26), (0.18, -0.04), (0.3, -0.42), (0.04, -0.12), (-0.14, -0.44), (-0.1, -0.06)])
def soleil(d, x, y, t, c, f): cercle(d, x, y, t, c, (0, 0, 0.24)); trait(d, x, y, t, c, 0.08, *[[(0.32 * math.cos(a), 0.32 * math.sin(a)), (0.46 * math.cos(a), 0.46 * math.sin(a))] for a in (k * math.pi / 4 for k in range(8))])
def pastille(d, x, y, t, c, f): cercle(d, x, y, t, c, (0, 0, 0.36)); cercle(d, x, y, t, f, (0, 0, 0.17))
def etoile(d, x, y, t, c, f): poly(d, x, y, t, c, [(0.46 * r * math.sin(k * math.pi / 5), 0.46 * r * math.cos(k * math.pi / 5)) for k in range(10) for r in (1.0 if k % 2 == 0 else 0.42,)])


ER.RUE.update({
    # boulevard Haussmann, à l'ouest, et haut de la rue Tronchet
    'bultenhof': E('bulthaupe', (206, 196, 174), N_LETTRES, 'baton', 0.18, 0.16, part=0.7), 'chai': E('Global Esprits', GRENAT, (186, 206, 232), 'main', 0.17, 0.14, 0.18, part=0.68, emb=grappe), 'rosalie': E("Les Thés d'Émilie", (176, 60, 44), CREME, 'plume', 0.17, 0.16, part=0.66), 'bosquet': E('BLOCAGE', (206, 220, 208), (44, 56, 52), 'baton', 0.18, 0.4),
    'hirondelles': E('AUX TORTUES', (178, 158, 126), (92, 74, 54), 'plume', 0.2, 0.3, emb=hirondelle), 'alize': E('ELUXTRAVEL', (30, 24, 22), B_LETTRES, 'baton', 0.17, 0.4, part=0.6), 'guirlande': E('GUERLAINE PARFUMEUR', (24, 23, 26), B_LETTRES, 'baton', 0.17, 0.26, part=0.6), 'temperance': E('TEMPURA', (34, 34, 38), B_LETTRES, 'baton', 0.2, 0.28), 'ilvanelle': E('SILVA', (30, 28, 28), (226, 206, 170), 'plume', 0.17, 0.34),
    'jadis': E('JP SPORTS', (18, 18, 20), B_LETTRES, 'baton', 0.24, 0.18, 0.1, emb=sablier, ce=NEON), 'venchetto': E('Vinchi', (24, 22, 24), (246, 230, 196), 'main', 0.17, 0.14, 0.26, part=0.7), 'grignoter': E('PRÊT À RANGER', (30, 34, 34), B_LETTRES, 'baton', 0.22, 0.2, part=0.6, emb=etoile), 'popkermesse': E('POP SMART', ROUGE_VIF, B_LETTRES, 'baton', 0.26, 0.18, emb=bonnet),
    'othertales': E('& Other Stores', (232, 230, 224), N_LETTRES, 'main', 0.17, 0.14, 0.12, part=0.68), 'moulin': E('CHEZ MEUNIÈRE', (26, 24, 24), (246, 230, 196), 'baton', 0.2, 0.26), 'manguier': E('MANGUE', (60, 58, 58), B_LETTRES, 'baton', 0.24, 0.34),
    # boulevard vers Saint-Augustin
    'beauvisage': E('VISION PRIME', (22, 22, 26), (250, 100, 88), 'baton', 0.2, 0.22), 'fastex': E('fedox', (24, 23, 28), (190, 160, 240), 'baton', 0.24, 0.14, part=0.72), 'damarine': E('DAMARRE', (214, 206, 190), N_LETTRES, 'baton', 0.24, 0.24), 'payolette': E('PAVOT', (242, 242, 240), (112, 112, 118), 'baton', 0.17, 0.5), 'grandoptique': E('grandoptimal', (20, 20, 22), B_LETTRES, 'baton', 0.2, 0.16, part=0.7, emb=pastille, ce=(130, 206, 60)),
    'bomperche': E('ÉRIC BOMBARD', (24, 23, 24), (232, 226, 212), 'plume', 0.17, 0.32), 'vieverte': E('La Vie Éclaire', (24, 30, 24), B_LETTRES, 'baton', 0.19, 0.16, part=0.68, emb=soleil, ce=(250, 206, 50)), 'poivre': E('Le Colonel Moutarde', (214, 160, 40), (60, 38, 20), 'plume', 0.18, 0.18, part=0.68), 'chienbleu': E('Le Chat Bleuté', (44, 84, 150), B_LETTRES, 'main', 0.18, 0.14, 0.18, part=0.68),
    'reglisse': E('BRASSERIE PASTIS', (34, 48, 38), (240, 204, 116), 'plume', 0.18, 0.26), 'bellacqua': E('ÏNOUÏ', (156, 40, 40), CREME, 'plume', 0.18, 0.24), 'triolet': E('Triadou Haussmann', (146, 28, 36), (250, 214, 126), 'main', 0.19, 0.14, 0.2, part=0.7), 'clarkelin': E('Clarke', (24, 23, 24), B_LETTRES, 'main', 0.18, 0.14, 0.22, part=0.7), 'affleury': E('AFFLELOUP', (206, 194, 170), (36, 34, 36), 'baton', 0.26, 0.14, 0.2),
    'arche': E("L'ARCADE", (26, 26, 34), B_LETTRES, 'plume', 0.18, 0.28), 'helianthe': E('DÉPIL TECK', (238, 238, 232), (40, 40, 44), 'baton', 0.17, 0.26, part=0.6), 'anneau': E("MAISON DU DIAMANT", (206, 194, 168), (108, 76, 40), 'plume', 0.19, 0.26), 'nori': E('KOKUBAN', (28, 25, 24), B_LETTRES, 'baton', 0.18, 0.28), 'dormois': E('LES NOUVEAUX RÂTELIERS', (28, 28, 32), B_LETTRES, 'baton', 0.17, 0.32),
    'voisinage': E('Voisine', (214, 88, 40), B_LETTRES, 'main', 0.21, 0.14, 0.2, part=0.72), 'parvis': E('CAFÉ SAINT-AUGUSTIN', (120, 32, 34), (250, 220, 150), 'plume', 0.18, 0.26), 'couette': E('MAISON DE LA LOTERIE', (112, 104, 80), B_LETTRES, 'baton', 0.18, 0.24), 'biscuits': E('Puffin Cookies', (222, 196, 160), (110, 62, 44), 'baton', 0.24, 0.16, part=0.68), 'escampille': E("l'évasion", (112, 48, 36), B_LETTRES, 'baton', 0.2, 0.18, part=0.7),
    'pharmacie-s': E('PHARMACIE', (156, 148, 164), (26, 124, 60), 'plume', 0.22, 0.34), 'anselme': E('Augé', (26, 25, 29), (244, 240, 226), 'main', 0.18, 0.14, 0.2, part=0.7, emb=grappe), 'banque-v': E('BANQUE', (30, 62, 52), B_LETTRES, 'baton', 0.2, 0.3), 'banque-b': E('BANQUE', (228, 232, 230), (40, 104, 108), 'baton', 0.2, 0.3), 'banque-c': E('BANQUE', (34, 62, 138), B_LETTRES, 'baton', 0.2, 0.3)})
ER.DRAPEAUX.update({'dr-sablier': (sablier, (18, 18, 20), NEON), 'dr-bonnet': (bonnet, ROUGE_VIF, B_LETTRES), 'dr-comete': (comete, (24, 30, 58), B_LETTRES), 'dr-grappe': (grappe, (112, 24, 34), (240, 196, 72)), 'dr-nuit': (lune, (28, 36, 110), (250, 204, 60)), 'dr-pastille': (pastille, (20, 20, 22), (130, 206, 60))})


# ------------------------------------------------------------------ objets de vitrine
def baskets(C, s):
    """Mur de chaussures de sport : trois tablettes éclairées, trois paires chacune."""
    t = Toile(1.6, 1.75); t.rect(0.0, 0.0, 1.6, 1.75, s, 0.01)
    for i, z in enumerate((0.16, 0.7, 1.24)):
        t.rect(0.04, z - 0.05, 1.56, z, (244, 244, 236))
        for k in range(3): x = 0.3 + 0.5 * k; c = C[(i * 3 + k) % len(C)]; t.poly([(x - 0.2, z + 0.03), (x - 0.2, z + 0.27), (x - 0.07, z + 0.29), (x + 0.04, z + 0.17), (x + 0.19, z + 0.12), (x + 0.21, z + 0.03)], c); t.rect(x - 0.21, z, x + 0.22, z + 0.05, BLANC, 0.02); t.ligne([(x - 0.12, z + 0.09), (x + 0.02, z + 0.2)], teinte(c, 1.7 if sum(c) < 300 else 0.55), 0.03)
    return t


def survetement(c, d):
    """Mannequin en veste zippée et pantalon de sport à passepoil."""
    t = Toile(1.0, 1.85); PV.pantalon(t, c, 0.085); PV.corps(t); PV.buste(t, c, 0.84, 1.54, 0.03); PV.bras(t, c, 0.12, [(-0.2, 1.42), (-0.32, 1.14), (-0.22, 0.92)], [(0.2, 1.42), (0.34, 1.2), (0.3, 0.92)]); t.ligne([(0.5, 0.86), (0.5, 1.52)], d, 0.03); [t.ligne([(0.5 + g * 0.17, 0.8), (0.5 + g * 0.19, 0.12)], d, 0.025) for g in (-1, 1)]; t.rect(0.36, 1.18, 0.64, 1.26, d); return t


def figurine(c, d, sorte):
    """Grosse figurine de vinyle sur son socle : une bête ronde de notre invention, à bonnet de lutin, à houppe ou à coquille."""
    t = Toile(1.0, 1.7); socle(t, 0.1, 0.9, 0.3, BLANC); t.ell(0.5, 0.6, 0.24, 0.3, c); [t.ell(0.5 + g * 0.13, 0.36, 0.11, 0.07, teinte(c, 0.85)) for g in (-1, 1)]; [t.ell(0.5 + g * 0.27, 0.66, 0.07, 0.14, teinte(c, 0.92)) for g in (-1, 1)]; t.ell(0.5, 0.6, 0.14, 0.19, teinte(c, 1.25)); t.ell(0.5, 1.08, 0.37, 0.32, c)
    if sorte == 0: t.poly(courbe([(0.16, 1.18), (0.24, 1.62), (0.62, 1.72), (0.7, 1.5)]) + courbe([(0.7, 1.5), (0.86, 1.4), (0.84, 1.18)]), d); t.rect(0.13, 1.14, 0.87, 1.24, teinte(d, 1.25), 0.05); t.ell(0.72, 1.52, 0.07, 0.07, BLANC)
    elif sorte == 1: [t.ell(0.5 + u, 1.4 + v, 0.13, 0.15, d) for u, v in ((-0.14, 0.0), (0.14, 0.0), (0.0, 0.09))]
    else: t.ell(0.5, 1.26, 0.42, 0.22, d); t.trait([(0.3, 1.3), (0.5, 1.46), (0.7, 1.3)], teinte(d, 1.3), 0.04)
    t.ell(0.5, 1.02, 0.27, 0.2, (252, 236, 216)); [t.ell(0.5 + g * 0.12, 1.04, 0.045, 0.06, N_LETTRES) for g in (-1, 1)]; [t.ell(0.5 + g * 0.19, 0.95, 0.045, 0.03, (246, 150, 140)) for g in (-1, 1)]; t.trait([(0.44, 0.94), (0.5, 0.9), (0.56, 0.94)], (120, 50, 50), 0.018); return t


def lit(tete, drap, plaid):
    """Lit fait, vu de trois quarts : tête capitonnée, matelas, couette et deux oreillers."""
    t = Toile(2.3, 1.3); t.rect(0.06, 0.2, 0.62, 1.26, tete, 0.08); [t.ell(0.2 + 0.14 * i, 0.72 + 0.17 * j, 0.018, 0.018, teinte(tete, 0.7)) for i in range(3) for j in range(3)]; t.rect(0.3, 0.08, 2.24, 0.34, teinte(tete, 0.85), 0.03); t.rect(0.32, 0.3, 2.26, 0.56, (244, 242, 236), 0.07); t.ligne([(0.4, 0.43), (2.18, 0.43)], (206, 208, 212), 0.018)
    t.poly(courbe([(0.86, 0.36), (0.9, 0.78), (1.2, 0.74), (1.6, 0.68)]) + courbe([(1.6, 0.68), (2.3, 0.7), (2.28, 0.5), (2.24, 0.2)]) + [(0.98, 0.24)], drap); t.poly([(1.56, 0.68), (2.08, 0.62), (2.24, 0.44), (2.2, 0.22), (1.7, 0.24), (1.66, 0.5)], plaid)
    for x, z in ((0.44, 0.52), (0.58, 0.6)): t.poly(courbe([(x, z), (x - 0.04, z + 0.36), (x + 0.4, z + 0.34), (x + 0.4, z + 0.02)]), BLANC); t.ligne([(x + 0.04, z + 0.03), (x + 0.36, z + 0.03)], (214, 216, 220), 0.02)
    return t


def citadine(c):
    """Petite voiture ronde de profil, sans marque."""
    t = Toile(3.0, 1.35); v = (44, 54, 64); t.poly([(0.08, 0.3), (0.06, 0.62), (0.3, 0.8), (0.72, 0.86)] + courbe([(0.72, 0.86), (1.0, 1.32), (1.4, 1.34), (1.9, 1.32)]) + courbe([(1.9, 1.32), (2.5, 1.26), (2.72, 0.9), (2.92, 0.72)]) + [(2.94, 0.3)], c)
    t.poly([(0.88, 0.86), (1.14, 1.2), (1.52, 1.24), (1.52, 0.86)], v); t.poly([(1.6, 0.86), (1.6, 1.24), (2.06, 1.22), (2.42, 0.88)], v); t.poly([(0.94, 0.86), (1.1, 1.08), (1.2, 1.08), (1.06, 0.86)], (150, 176, 190)); t.ligne([(1.56, 0.36), (1.56, 0.84)], teinte(c, 0.7), 0.018); t.rect(1.66, 0.72, 1.8, 0.76, teinte(c, 0.6), 0.01); t.rect(0.06, 0.3, 2.94, 0.4, (52, 52, 56), 0.03)
    for x in (0.62, 2.36): t.ell(x, 0.32, 0.31, 0.31, (30, 30, 32)); t.ell(x, 0.32, 0.19, 0.19, (206, 208, 212)); [t.ligne([(x, 0.32), (x + 0.17 * math.cos(a), 0.32 + 0.17 * math.sin(a))], (120, 122, 128), 0.03) for a in (k * math.pi / 2.5 for k in range(5))]
    t.ell(0.17, 0.66, 0.08, 0.06, (255, 250, 220)); t.rect(2.84, 0.62, 2.92, 0.76, (206, 40, 40), 0.02); return t


def pulls(C):
    """Table de pulls pliés en dégradé, trois piles, et un buste en maille."""
    t = Toile(1.8, 1.45); t.rect(0.0, 0.44, 1.8, 0.5, BOIS); [t.rect(x, 0.0, x + 0.06, 0.44, teinte(BOIS, 0.8)) for x in (0.06, 1.68)]; t.rect(0.12, 0.12, 1.68, 0.17, BOIS)
    for i, x in enumerate((0.14, 0.7, 1.26)):
        for k in range(5 - i % 2): t.rect(x, 0.5 + 0.1 * k, x + 0.44, 0.59 + 0.1 * k, C[(k + i * 2) % len(C)], 0.03)
        for k in range(2): t.rect(x, 0.17 + 0.1 * k, x + 0.44, 0.26 + 0.1 * k, C[(k + i + 3) % len(C)], 0.03)
    c = C[1]; t.poly([(0.72, 0.9), (0.68, 1.3), (0.8, 1.36), (1.02, 1.36), (1.14, 1.3), (1.1, 0.9)], c); t.ell(0.91, 1.37, 0.08, 0.05, teinte(c, 0.8)); return t


def cageots():
    """Étal en gradins : cageots de légumes et de fruits."""
    t = Toile(1.7, 1.2)
    for z, d, L in ((0.0, 0.0, ((222, 60, 44), (96, 156, 60), (240, 150, 40))), (0.4, 0.12, ((250, 206, 60), (150, 60, 110), (120, 176, 72))), (0.8, 0.24, ((214, 90, 40), (186, 214, 110), (206, 44, 60)))):
        w = (1.7 - 2 * d) / 3
        for k, c in enumerate(L): x = d + w * k; [t.ell(x + 0.07 + (w - 0.14) * (j + 0.5) / 5, z + 0.29 + 0.03 * (j % 2), 0.068, 0.068, teinte(c, 0.88 + 0.12 * (j % 3))) for j in range(5)]; t.rect(x + 0.02, z, x + w - 0.02, z + 0.25, (206, 170, 116), 0.01); [t.rect(x + 0.02, z + q, x + w - 0.02, z + q + 0.02, (150, 112, 70)) for q in (0.08, 0.16)]
    return t


def tonneau():
    """Tonneau debout, caisses de vin et bouteilles couchées."""
    t = Toile(1.6, 1.4); t.rect(0.0, 0.0, 1.6, 0.06, BOIS); t.poly(courbe([(0.12, 0.0), (0.0, 0.46), (0.12, 0.92)]) + courbe([(0.68, 0.92), (0.8, 0.46), (0.68, 0.0)]), (142, 92, 54)); [t.rect(0.05, z, 0.75, z + 0.05, (74, 70, 68)) for z in (0.14, 0.7)]; [t.ligne([(x, 0.02), (x, 0.9)], (108, 68, 40), 0.012) for x in (0.25, 0.4, 0.55)]
    for x, h, c in ((0.2, 0.4, (34, 60, 44)), (0.4, 0.43, (86, 24, 34)), (0.6, 0.38, (34, 60, 44))): t.rect(x - 0.05, 0.92, x + 0.05, 0.92 + h * 0.62, c, 0.03); t.rect(x - 0.02, 0.92 + h * 0.5, x + 0.02, 0.92 + h, c); t.rect(x - 0.05, 0.98, x + 0.05, 1.1, CREME)
    for z, c in ((0.0, (206, 170, 116)), (0.34, (190, 150, 98))): t.rect(0.88, z, 1.56, z + 0.32, c, 0.01); [t.ell(1.0 + 0.15 * k, z + 0.16, 0.055, 0.055, (40, 56, 44)) for k in range(4)]
    t.rect(0.94, 0.66, 1.5, 0.92, (112, 24, 34), 0.02); t.rect(1.0, 0.72, 1.44, 0.86, CREME); return t


def valises():
    """Mappemonde sur pied et valises empilées."""
    t = Toile(1.6, 1.5); t.rect(0.1, 0.0, 1.6, 0.05, BOIS); t.rect(0.38, 0.0, 0.44, 0.5, LAITON); t.ell(0.41, 0.03, 0.2, 0.03, LAITON); t.ell(0.41, 0.92, 0.4, 0.4, (84, 152, 190)); [t.ell(0.41 + u, 0.92 + v, a, b, (166, 182, 104)) for u, v, a, b in ((-0.14, 0.12, 0.13, 0.17), (0.17, 0.02, 0.12, 0.2), (0.0, -0.24, 0.16, 0.07))]; t.trait([(0.1, 1.28), (-0.1, 0.8), (0.14, 0.5), (0.44, 0.46)], LAITON, 0.03)
    for z, h, x, l, c in ((0.0, 0.42, 0.84, 0.74, (176, 74, 52)), (0.42, 0.34, 0.9, 0.62, (222, 176, 96)), (0.76, 0.28, 0.96, 0.5, (64, 96, 120))): t.rect(x, z, x + l, z + h, c, 0.05); [t.rect(x + l * k, z, x + l * k + 0.05, z + h, teinte(c, 0.68)) for k in (0.18, 0.74)]; t.rect(x + l * 0.4, z + h * 0.4, x + l * 0.6, z + h * 0.56, LAITON, 0.01)
    return t


def lanternes():
    """Comptoir de bois et trois lanternes de papier."""
    t = Toile(1.7, 1.95); t.rect(0.02, 0.85, 1.68, 1.95, (112, 84, 66)); t.rect(0.0, 0.0, 1.7, 0.85, (96, 64, 44)); [t.rect(0.04 + 0.21 * k, 0.06, 0.2 + 0.21 * k, 0.78, (118, 80, 54)) for k in range(8)]; t.rect(0.0, 0.85, 1.7, 0.93, (190, 142, 92)); t.rect(0.0, 1.88, 1.7, 1.95, (60, 42, 34))
    for x, c in ((0.3, (240, 232, 214)), (0.85, (214, 66, 48)), (1.4, (240, 232, 214))): t.rect(x - 0.015, 1.7, x + 0.015, 1.9, (60, 42, 34)); t.ell(x, 1.48, 0.17, 0.24, c); [t.ligne([(x - 0.15, z), (x + 0.15, z)], teinte(c, 0.86), 0.012) for z in (1.36, 1.48, 1.6)]
    for x, c in ((0.36, (236, 236, 230)), (0.9, (60, 80, 110)), (1.36, (236, 236, 230))): t.poly([(x - 0.13, 1.03), (x + 0.13, 1.03), (x + 0.07, 0.93), (x - 0.07, 0.93)], c)
    t.rect(0.02, 0.93, 0.06, 1.9, (60, 42, 34)); t.rect(1.64, 0.93, 1.68, 1.9, (60, 42, 34)); return t


def colis():
    t = Toile(1.4, 1.2)
    for x, z, l, h, c in ((0.0, 0.0, 0.78, 0.5, (206, 164, 112)), (0.82, 0.0, 0.56, 0.38, (238, 236, 232)), (0.1, 0.5, 0.56, 0.36, (238, 236, 232)), (0.78, 0.38, 0.5, 0.44, (196, 152, 100)), (0.2, 0.86, 0.36, 0.28, (206, 164, 112))): t.rect(x, z, x + l, z + h, c, 0.01); t.rect(x + l * 0.42, z, x + l * 0.58, z + h, (110, 70, 170) if sum(c) > 600 else teinte(c, 1.15))
    return t


def f_alveoles(t):
    """Alvéoles de bois clair, un flacon dans chacune."""
    C = [(236, 178, 90), (150, 190, 130), (240, 238, 228), (190, 120, 70), (128, 160, 190)]
    for j in range(5):
        for i in range(8):
            x, z = 0.22 + 0.44 * i + 0.22 * (j % 2), 0.36 + 0.42 * j; H = [(x + 0.235 * math.sin(k * math.pi / 3), z + 0.235 * math.cos(k * math.pi / 3)) for k in range(6)]; t.poly(H, (214, 176, 124)); t.poly([(x + (u - x) * 0.86, z + (v - z) * 0.86) for u, v in H], (70, 78, 116)); c = C[(i * 3 + j) % 5]; t.rect(x - 0.07, z - 0.14, x + 0.07, z + 0.06, c, 0.02); t.rect(x - 0.03, z + 0.06, x + 0.03, z + 0.12, (40, 36, 34))


def f_neon(t):
    """Fond noir du magasin de sport : rayons de lumière et traits jaunes."""
    [t.rect(0.12 + 0.86 * k, 0.5 + 0.5 * j, 0.84 + 0.86 * k, 0.54 + 0.5 * j, (150, 152, 156)) for k in range(4) for j in range(3)]; [t.rect(0.18 + 0.86 * k + 0.22 * i, 0.55 + 0.5 * j, 0.33 + 0.86 * k + 0.22 * i, 0.68 + 0.5 * j, ((214, 60, 50), (236, 236, 232), (70, 120, 200), (120, 124, 130))[(k + i + j) % 4], 0.02) for k in range(4) for i in range(3) for j in range(3)]; [t.rect(0.02 + 0.86 * k, 0.1, 0.06 + 0.86 * k, 2.2, NEON) for k in range(5)]


VIFS = [(214, 40, 44), (240, 240, 236), (40, 90, 190), (60, 60, 66), (250, 200, 40), (90, 180, 120), (236, 110, 60)]
PV.PIECES.update({
    'baskets1': lambda: baskets(VIFS, (44, 44, 48)), 'baskets2': lambda: baskets(VIFS[3:] + VIFS[:3], (214, 216, 214)), 'survet1': lambda: survetement((34, 36, 42), (244, 244, 240)), 'survet2': lambda: survetement((196, 40, 48), (250, 246, 236)), 'survet3': lambda: survetement((52, 84, 156), (240, 220, 80)),
    'figurine1': lambda: figurine((250, 178, 190), (214, 40, 60), 0), 'figurine2': lambda: figurine((130, 200, 210), (250, 200, 70), 1), 'figurine3': lambda: figurine((250, 214, 110), (120, 90, 180), 2), 'lit1': lambda: lit((70, 84, 128), (236, 238, 244), (96, 130, 190)), 'lit2': lambda: lit((150, 136, 104), (246, 242, 230), (190, 120, 80)), 'citadine': lambda: citadine((250, 206, 40)),
    'pulls1': lambda: pulls([(240, 226, 200), (226, 190, 140), (206, 140, 90), (170, 90, 60), (120, 60, 50)]), 'pulls2': lambda: pulls([(214, 226, 236), (150, 184, 210), (96, 140, 180), (60, 96, 140), (40, 60, 96)]), 'cageots': cageots, 'tonneau': tonneau, 'valises': valises, 'lanternes': lanternes, 'colis': colis, 'huiles': lambda: flacons([(150, 100, 50), (236, 200, 120), (96, 140, 90)], (240, 236, 226))})
PV.FONDS.update({'f-neon': ((34, 34, 38), (52, 52, 56), f_neon), 'f-alveoles': ((52, 60, 98), (40, 46, 78), f_alveoles)})
PV.METIERS.update({
    'baskets': (('f-neon',), (120, 120, 124), (52, 52, 58), ('baskets1', 'survet1', 'baskets2', 'survet2')), 'figurines': (('f-fete',), (240, 230, 224), (250, 236, 232), ('figurine1', 'figurine2', 'figurine3')), 'literie': (('f-sable', 'f-nuit'), (190, 176, 156), (222, 216, 206), ('lit1',)), 'garage': (('f-noir',), (150, 150, 152), (64, 62, 66), ('citadine',)),
    'cachemire': (('f-plis', 'f-sable'), (190, 158, 124), (226, 210, 186), ('pulls1', 'maille1', 'pulls2')), 'bio': (('f-rayons',), (176, 140, 100), (206, 214, 180), ('cageots', 'bocaux')), 'voyages': (('f-nuit',), (120, 100, 84), (70, 82, 120), ('valises',)), 'comptoir-japonais': (('f-noir',), (96, 70, 52), (70, 60, 56), ('lanternes',)), 'envois': (('f-gris',), (170, 170, 172), (214, 214, 216), ('colis',)), 'huiles': (('f-alveoles',), (190, 150, 104), (60, 70, 110), ('huiles', 'bocaux')), 'cavistes': (PV.METIERS['cave'][0], (120, 82, 58), (112, 74, 52), ('tonneau', *PV.METIERS['cave'][3]))})

ST = dict(pierre=True, cadre=ACIER)
BO.BOUTIQUES.update({
    'bultenhof': B('cuisine', 'T', (40, 38, 36), 'bultenhof', 1, bas=0.2, fond='f-noir', **ST), 'chai': B('cavistes', 'T', GRENAT, 'chai', 1, dr='dr-grappe', cadre=(96, 116, 142)), 'rosalie': B('the', 'E', (92, 46, 34), 'rosalie', store=(176, 60, 44), cadre=(206, 160, 92), porte=0.2), 'bosquet': B('chaussures', 'E', (214, 226, 214), 'bosquet', dr='dr-soulier', bas=0.3, cadre=(250, 250, 244), fond='f-blanc', porte=0.14), 'banque-b': B('banque', 'T', (226, 230, 226), 'banque-b', bas=0.7, porte=0.85, cadre=(70, 130, 130)),
    'hirondelles': B('hotel', 'T', (178, 158, 126), 'hirondelles', pierre=True, cadre=(84, 66, 48), fond='f-hall', porte=0.5), 'alize': B('voyages', 'T', (32, 26, 24), 'alize', bas=0.35, porte=0.85), 'guirlande': B('beaute', 'E', (26, 25, 28), 'guirlande', dr='dr-flacon', cadre=(196, 160, 92), porte=0.15), 'temperance': B('literie', 'T', (34, 34, 38), 'temperance', pieces=('lit2',), fond='f-sable', bas=0.2, porte=0.86), 'ilvanelle': B('mode', 'T', (32, 29, 28), 'ilvanelle', 2, cadre=LAITON, bas=0.2, fond='f-plis', pieces=('robe2', 'manteau1')),
    'jadis': B('baskets', 'P', (22, 22, 24), 'jadis', dr='dr-sablier', bas=0.22, cadre=(66, 68, 72), porte=0.5), 'venchetto': B('chocolat', 'E', (26, 24, 26), 'venchetto', dr=None, cadre=(206, 164, 86), bas=0.5, porte=0.85), 'grignoter': B('cafe', 'T', (32, 36, 36), 'grignoter', cadre=(84, 90, 90), pieces=('comptoir', 'plateaux'), porte=0.62), 'popkermesse': B('figurines', 'P', (226, 218, 202), 'popkermesse', dr='dr-bonnet', cadre=(24, 23, 25), bas=0.3), 'othertales': B('mode', 'T', (232, 230, 224), 'othertales', 1, fond='f-blanc', bas=0.22, cadre=(40, 40, 42), pieces=('robe1', 'maille1', 'tailleur2')),
    'adelias': B('baskets', 'E', (214, 220, 214), 'adelias', 1, bas=0.22, cadre=(30, 30, 32), fond='f-gris', pieces=('survet3', 'baskets2', 'survet1', 'ballons')), 'moulin': B('pain', 'T', (40, 38, 38), 'moulin', cadre=(150, 116, 70), porte=0.2), 'zarabelle': B('mode', 'P', (206, 196, 174), 'zarabelle', bas=0.22, porte=0.5, fond='f-sable', pieces=('manteau1', 'robe2', 'tailleur1', 'robe1'), pierre=True, cadre=(44, 38, 34)), 'manguier': B('mode', 'E', (170, 164, 152), 'manguier', bas=0.22, fond='f-plis', pieces=('robe3', 'manteau2', 'maille2', 'tailleur2'), cadre=(66, 64, 62), porte=0.86),
    # boulevard vers Saint-Augustin, côté sud puis côté nord
    'beauvisage': B('optique', 'T', (26, 25, 28), 'beauvisage', cadre=(120, 44, 42)), 'fastex': B('envois', 'T', (30, 28, 32), 'fastex', porte=0.8), 'damarine': B('mode', 'E', (206, 198, 182), 'damarine', 1, fond='f-rose', cadre=(112, 30, 40), bas=0.2, porte=0.88, pieces=('robe1', 'maille1', 'dessous1')), 'payolette': B('beaute', 'T', (238, 238, 234), 'payolette', 1, porte=0.8), 'grandoptique': B('optique', 'E', (24, 23, 25), 'grandoptique', dr='dr-pastille', fond='f-sable', cadre=(110, 176, 60)), 'banque-i': B('banque', 'T', (206, 196, 174), 'banque2', pierre=True, bas=0.8, cadre=(120, 90, 60), porte=0.15),
    'arome': B('huiles', 'P', BLEU_NUIT, 'arome', dr='dr-comete', cadre=(90, 104, 150)), 'bomperche': B('cachemire', 'E', (206, 192, 166), 'bomperche', store=(26, 25, 27), bas=0.5, **ST), 'vieverte': B('bio', 'T', (28, 32, 28), 'vieverte', cadre=(96, 160, 70), porte=0.8), 'poivre': B('tables', 'E', (70, 56, 40), 'poivre', store=(220, 164, 44), terrasse=(0.75,), cadre=(196, 160, 92), pieces=('table2', 'comptoir')), 'chienbleu': B('chocolat', 'E', (40, 76, 140), 'chienbleu', store=(70, 118, 186), cadre=(230, 236, 244), porte=0.85),
    'reglisse': B('tables', 'E', (142, 70, 46), 'reglisse', store=(34, 50, 40), terrasse=(0.75,), cadre=(48, 66, 52), pieces=('table1', 'comptoir')), 'bellacqua': B('tables', 'T', (126, 40, 36), 'bellacqua', store=(168, 44, 42), pieces=('table2',), cadre=(236, 214, 170)), 'banque-v': B('banque', 'T', (36, 46, 44), 'banque-v', cadre=(236, 238, 234), porte=0.5),
    'triolet': B('cafe', 'E', (112, 26, 32), 'triolet', store=(166, 34, 42), terrasse=(0.75,), cadre=(214, 168, 86), pieces=('table2', 'comptoir')), 'triolet2': B('cafe', 'E', (112, 26, 32), 'triolet', store=(166, 34, 42), cadre=(214, 168, 86), pieces=('comptoir', 'table1')), 'nicodeme': B('cavistes', 'P', (104, 24, 34), 'nicodeme', dr='dr-grappe', cadre=(214, 168, 70), porte=0.14), 'clarkelin': B('chaussures', 'T', (28, 27, 28), 'clarkelin', cadre=(120, 116, 110), fond='f-sable'), 'affleury': B('optique', 'E', (206, 194, 170), 'affleury', dr='dr-besicles', cadre=(60, 58, 58), pierre=True, porte=0.86),
    'arche': B('cafe', 'E', (30, 36, 52), 'arche', store=(28, 28, 34), cadre=(196, 188, 170), pieces=('comptoir', 'fauteuil')), 'songes': B('literie', 'P', (30, 44, 128), 'songes', pierre=True, bas=0.2, cadre=(30, 44, 128), dr='dr-nuit', pieces=('lit1', 'lampe1'), porte=0.62), 'helianthe': B('beaute', 'T', (236, 236, 230), 'helianthe', cadre=(44, 44, 46), porte=0.85), 'banque-c': B('banque', 'T', (206, 196, 174), 'banque-c', pierre=True, bas=0.8, cadre=(34, 62, 138)), 'anneau': B('bijoux', 'E', (206, 194, 168), 'anneau', pierre=True, bas=0.7, cadre=(40, 34, 30), fond='f-nuit'),
    'nori': B('comptoir-japonais', 'T', (34, 29, 27), 'nori', bas=0.5, cadre=(96, 64, 44), porte=0.85), 'renaudot': B('garage', 'P', (24, 24, 26), 'renaudot', bas=0.22, cadre=(66, 66, 68), porte=0.9), 'dormois': B('homme', 'T', (28, 28, 32), 'dormois', 1, bas=0.2, fond='f-plis', pieces=('costume', 'chemise2')), 'voisinage': B('chocolat', 'E', (74, 42, 30), 'voisinage', 1, store=(222, 92, 40), cadre=(236, 190, 120), porte=0.8), 'parvis': B('cafe', 'E', (92, 32, 30), 'parvis', store=(134, 36, 38), terrasse=(0.75,), cadre=(214, 176, 110)),
    # place Saint-Augustin
    'monoprune': B('bazar', 'E', (232, 228, 218), 'monoprune', bas=0.3, pierre=True, cadre=(60, 58, 60), fond='f-blanc', pieces=('survet3', 'robe1', 'papiers', 'maille1'), porte=0.62), 'banque-f': B('banque', 'T', (234, 234, 230), 'banque', bas=0.7), 'couette': B('literie', 'E', (112, 104, 80), 'couette', bas=0.2, cadre=(70, 66, 54), pieces=('lit2', 'lampe2'), porte=0.14), 'biscuits': B('salonthe', 'T', (214, 190, 156), 'biscuits', bas=0.6, fond='f-boites', pieces=('macarons', 'plateaux')), 'escampille': B('cavistes', 'E', (96, 44, 34), 'escampille', cadre=(196, 150, 92), pieces=('table1', 'tonneau')),
    'pharmacie-s': B('beaute', 'E', (150, 142, 158), 'pharmacie-s', dr='dr-croix', cadre=(206, 200, 210)), 'anselme': B('cavistes', 'P', (44, 34, 30), 'anselme', store=(30, 29, 33), cadre=(150, 104, 62), bas=0.4)})


def rayon(w): return min(1.72, w / 2 - 0.55)                                        # d'une arcade de Pop Kermesse, pour des travées de `w`


class Devanture(BO.Devanture):
    def entree(self, a, b, pierre):
        """Entre deux commerces : la pierre, et la porte de l'immeuble quand elle tient."""
        pierre(a, b, 0.0, H_VIT)
        if b - a > 1.9: m, c = (a + b) / 2, ((58, 40, 30), (34, 50, 44), (40, 46, 60))[int(a * 7 + self.a[1]) % 3]; self.bloc(m - 0.86, m + 0.86, 0.0, 0.08, 0.0, 3.2, teinte(PIERRE, 1.08), 'fgdh'); self.pan(m - 0.7, m + 0.7, 0.0, 3.05, 0.085, c); [self.pan(m + g * 0.35 - 0.26, m + g * 0.35 + 0.26, z0, z1, 0.095, teinte(c, 1.35)) for g in (-1, 1) for z0, z1 in ((0.2, 0.95), (1.1, 2.9))]

    def noms(self, s0, s1, z0, z1, d, ens, l, n=1): super().noms(s0, s1, z0, z1, d, ens, l, n if s1 - s0 > 2.6 * l else 1)      # un nom long ne se dit pas deux fois bout à bout

    def neon(self, s, z0, z1, d): self.pan(s - 0.05, s + 0.05, z0, z1, d, NEON, 3.0, True)

    def haut(self, s0, s1, z0, z1, d, c, cadre, k=1.0):
        """Panneau de verre noir au premier étage, dans son cadre : deux tons, comme un reflet de ciel coupé en biais."""
        self.bloc(s0, s1, 0.0, d, z0, z1, cadre, 'fgdhb'); a, b, u, v = s0 + 0.09, s1 - 0.09, z0 + 0.09, z1 - 0.09; m = a + (b - a) * 0.55; self.E.rel([self.q(a, d + 0.01, u), self.q(b, d + 0.01, u), self.q(b, d + 0.01, v), self.q(a, d + 0.01, v)], (*self.n, 0), c, k)
        self.E.rel([self.q(m, d + 0.015, u), self.q(b, d + 0.015, u), self.q(b, d + 0.015, v), self.q(m + (b - m) * 0.45, d + 0.015, v)], (*self.n, 0), teinte(c, 1.5), k)

    def r_jadis(self, s0, s1, H, pierre):
        """Magasin de sport de l'angle : deux niveaux de verre noir, traits de néon jaune au bord des baies, le nom une seconde fois en grand à l'étage."""
        self.boutique(s0, s1, H, 'jadis', pierre); n = max(1, round((s1 - s0) / 3.4)); w = (s1 - s0) / n; g = n // 2
        for k in range(n):
            a, b = s0 + w * k + 0.32, s0 + w * (k + 1) - 0.32; self.haut(a, b, 4.5, 6.75, 0.42, (34, 42, 44), (84, 88, 90)); self.neon(a + 0.16 if k % 2 else b - 0.16, 4.62, 6.63, 0.45)
            if k == g: h = min(0.95, (b - a - 0.5) / self.R.prop('jadis')); l = self.R.prop('jadis') * h; m = (a + b) / 2 - 0.1; self.mur(m - l / 2, m + l / 2, 5.3, 5.3 + h, 0.445, 'ens-jadis')
        for s in (s0 + 0.1, s1 - 0.1): self.neon(s, 0.2, 2.7, 0.13)

    def r_popkermesse(self, s0, s1, H, pierre):
        """Ancien hall de banque : des arcades de deux étages à glaces noires, une traverse à mi-hauteur qui porte le nom, une porte au milieu, une grosse figurine par baie."""
        b = BO.BOUTIQUES['popkermesse']; fond, sol, mur, P = BO.garnir(b); n = max(3, round((s1 - s0) / 5.2)); w = (s1 - s0) / n; r = rayon(w); zs, zh, zt, zn, noir = 0.42, 3.0, 3.62, 4.7, b['cadre']; k0 = 0; av = 0.07; l = self.R.rapport('popkermesse', s0, s1) * (zt - zh); bord = s0
        for k in range(n):
            m = s0 + w * (k + 0.5); a, c = m - r, m + r; pierre(bord, a, 0.0, H); bord = c; milieu = k == n // 2
            if milieu: self.porte(m - 0.65, m + 0.65, zh, noir, fond, sol, mur)
            for x, y in ((a, m - 0.65), (m + 0.65, c)) if milieu else ((a, c),):
                self.pan(x, y, 0.0, zs, 0.03, teinte(PIERRE, 0.85)); self.boite(x, y, zs, zh, 1.3, fond, sol, mur); self.verre(x, y, zs, zh, 0.0, True, 1.3); k0 = self.etaler(x, y, zs, 1.3, P, 'E', k0); [self.pan(q - 0.04, q + 0.04, zs, zh, 0.045, noir) for q in ((x + 0.04, y - 0.04) if milieu else (x + 0.04, (x + y) / 2, y - 0.04))]
            for x, g in ((a, 1), (c, -1)): self.joue(x, -0.02, av + 0.04, 0.0, zh, PIERRE, g, 0.8)
            self.noms(a, c, zh, zt, 0.12, 'popkermesse', l); self.bloc(a, c, 0.0, 0.12, zh, zt, ROUGE_VIF, 'hb')
            Q = [(m + r * math.cos(math.pi * i / 10), zn + r * math.sin(math.pi * i / 10)) for i in range(11)]; q = lambda s, d, z: self.q(s, d, z); V = lambda T, d, co, kk=1.0: self.E.rel([q(s, d, z) for s, z in T], (*self.n, 0), co, kk)
            V([(a, zt), (c, zt), *Q], av, (32, 38, 42)); V([(m, zt), (c, zt), *Q[:4]], av + 0.004, (58, 70, 78)); [self.pan(x - 0.04, x + 0.04, zt, z1, av + 0.012, noir) for x, z1 in ((a + 0.04, zn), (m, zn + r - 0.02), (c - 0.04, zn))]; self.pan(a, c, zn - 0.05, zn + 0.05, av + 0.012, noir)
            G = [(m + (r + 0.32) * math.cos(math.pi * i / 10), zn + (r + 0.32) * math.sin(math.pi * i / 10)) for i in range(11)]
            for i in range(10): V([Q[i], G[i], G[i + 1], Q[i + 1]], av + 0.05, teinte(PIERRE, 1.06)); self.E.rel([q(*Q[i][:1], av, Q[i][1]), q(*Q[i][:1], av + 0.05, Q[i][1]), q(Q[i + 1][0], av + 0.05, Q[i + 1][1]), q(Q[i + 1][0], av, Q[i + 1][1])], (0, 0, -1), PIERRE, 0.6)
            for x, y in ((a - 0.32, a), (c, c + 0.32)): self.pan(x, y, zt - 0.7, zn, av + 0.05, teinte(PIERRE, 1.06))
            self.bloc(m - 0.2, m + 0.2, 0.0, 0.26, zn + r - 0.02, zn + r + 0.48, teinte(PIERRE, 1.1), 'fgdb')
        pierre(bord, s1, 0.0, H); self.drapeau(s1 - 0.32, 2.95, 'dr-bonnet')

    def r_hirondelles(self, s0, s1, H, pierre):
        """Immeuble ancien à portail sculpté : un arc de pierre rousse, le nom gravé au-dessus, une verrière à fers droits à côté."""
        m = (s0 + s1) / 2; c = BO.BOUTIQUES['hirondelles']['c']; self.boutique(m - 2.3, m + 2.3, H, 'hirondelles', lambda a, b, z0, z1: self.pan(a, b, z0, z1, 0.03, c)); [self.bloc(x, x + 0.42, 0.0, 0.22, 0.0, 2.78, teinte(c, 1.08), 'fgd') for x in (m - 2.42, m + 2.0)]; [self.bloc(x - 0.06, x + 0.48, 0.0, 0.3, 2.62, 2.8, teinte(c, 1.18), 'fgdb') for x in (m - 2.42, m + 2.0)]
        self.bloc(m - 2.6, m + 2.6, 0.0, 0.34, 3.5, 3.66, teinte(c, 1.15), 'fgdhb')
        for a, b in ((s0, m - 2.42), (m + 2.42, s1)):
            if b - a < 1.6: pierre(a, b, 0.0, H); continue
            pierre(a, a + 0.4, 0.0, H); pierre(b - 0.4, b, 0.0, H); u, v = a + 0.4, b - 0.4; self.pan(u, v, 0.0, 0.5, 0.0, teinte(PIERRE, 0.85)); self.pan(u, v, 0.5, 3.4, -0.02, (62, 74, 56)); pierre(u, v, 3.4, H); k = max(2, round((v - u) / 0.5)); [self.pan(u + (v - u) * i / k - 0.025, u + (v - u) * i / k + 0.025, 0.5, 3.4, 0.03, (34, 32, 30)) for i in range(k + 1)]; [self.pan(u, v, z, z + 0.06, 0.035, (34, 32, 30)) for z in (0.5, 1.9, 3.34)]

    def r_renaudot(self, s0, s1, H, pierre):
        """Garage : large vitrine noire où tient une voiture, et un haut panneau jaune à chaque bout."""
        self.boutique(s0 + 1.1, s1 - 1.1, H, 'renaudot', pierre); [self.bloc(a, b, 0.0, 0.16, 0.0, H - 0.05, (246, 206, 34), 'fgdh') for a, b in ((s0, s0 + 1.1), (s1 - 1.1, s1))]


FACADES = {k[2:]: v for k, v in vars(Devanture).items() if k.startswith('r_')}


class Boutiques(BO.Boutiques):
    def __init__(self, V, O, liste, *a): SI.SOBRES.update({n: max(3.0, SI.SOBRES.get(n, 0)) for n in PV.PIECES}); PV.pieces.cache_clear(); super().__init__(V, O, liste, *a); self.loin = ReliefRenvoi(O, (1, 1, 1), RENVOI, 0.4)

    def rapport(self, cle, a, b):
        """Les Hirondelles : le nom n'est que sur l'arc ; Pop Kermesse : sur chaque traverse, entre deux piles."""
        if cle == 'popkermesse': return min(self.prop(cle), (2 * rayon((b - a) / max(3, round((b - a) / 5.2))) - 0.12) / 0.62)
        return super().rapport(cle, a, a + 4.6 if cle == 'hirondelles' else b)

    def poser(self, g, vides, pierre):
        """`vides` None : le front est resté à plat (`style.rdc_plat`), ouvert de `H_VIT` à ses commerces ; ce qui reste de court entre eux est de pierre, avec une porte."""
        x0, y0, x1, y1, nx, ny = g; F = Devanture(self.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self); G = Devanture(GM.Etal(self.loin, self.E[-1].O), (x0, y0), (x1, y1), self); en_place = {q[-1] for q in self.places}
        if vides is None:
            vides = [(a, b, H_VIT, cle) for a, b, cle in self.sur(*g)]; longs = trous(vides, F.L); bord = 0.0
            for a, b in [*(q[:2] for q in vides), (F.L, F.L)]:
                if a - bord > 0.02 and not any(u <= bord + 0.01 and v >= a - 0.01 for u, v in longs): F.entree(bord, a, pierre)
                bord = max(bord, b)
        for s0, s1, h, cle in vides:
            b = BO.BOUTIQUES[cle]; FACADES[cle](F, s0, s1, h, pierre) if cle in FACADES else F.boutique(s0, s1, h, cle, pierre)
            if cle in en_place and b['terrasse']: self.tables.append((*F.q((s0 + s1) / 2, 0.0, 0)[:2], nx, ny, s1 - s0, b['terrasse']))
            G.pan(s0, s1, 0.0, 2.8, -0.05, (92, 76, 58)); G.pan(s0, s1, 2.8, 3.46, 0.02, b['store'] or ER.fond_de(b['ens'])); G.pan(s0, s1, 3.46, h, 0.0, PIERRE if b['pierre'] else b['c'])

    def rendre(self, nom, fondu=True):
        """Le côté au soleil passe dans la feuille de l'ombre, avec sa normale ; `du-voisin-commerces` n'est dessiné que par les lieux d'à côté."""
        s, o = self.E[1].rasant, self.E[-1].rasant; n = o.n(); o.idx += [i + n for i in s.idx]; [o.a[k].extend(v) for k, v in s.a.items()]; l = math.hypot(*VERS_SOLEIL[:2]); o.a['normal'] = [-VERS_SOLEIL[0] / l, 0.0, VERS_SOLEIL[1] / l] * o.n(); s.idx, s.a = [], {k: [] for k in s.a}
        M, T, m = super().rendre(nom, fondu); return M + [dict(nom='du-voisin-commerces', mat='vcFlat', m=self.loin, modele=True)], T, m
