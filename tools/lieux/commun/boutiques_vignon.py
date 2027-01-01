"""Commerces de la boucle Vignon, Godot-de-Mauroy, Sèze, Mathurins (T590, docs/details-vignon.md) et constructeur du lieu `vignon`.
Une ligne de `LISTE` par devanture : (rue et côté, s, façade, clef, nom, métier, rang, teinte, retouches). `s` : mètres le long de l'axe de la rue, depuis le sud
(Vignon, Godot) ou l'ouest (Sèze, Mathurins), au milieu de la devanture ; teintes et places vues sur les photos de juin 2025. La ligne fait l'enseigne
(`enseignes_rue.RUE`), la boutique (`boutiques.BOUTIQUES`) et sa place dans la fiche : `python3 tools/lieux/commun/boutiques_vignon.py` récrit `style.commerces`.
Tout tient sur la toile, les matières et les pièces de `boutiques_boulevard.py` ; cinq objets de vitrine en plus, et les arcs de marbre de l'ancienne confiserie.
Appels : un maillage texturé en deux blocs à portée, les glaces ; le relief des devantures et les volumes vont dans les blocs du mobilier.
Devantures dessinées une à une : un fichier par numéro dans `numeros/` (`docs/lieux/devantures.md`)."""
import json, math, os, sys

if __name__ == '__main__': sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map')]

import boutiques as BO
import boutiques_boulevard as BL
import devantures_outils as DO
import enseignes_rue as ER
import grand_magasin as GM
import maisons_mauroy as MZ
import numeros
import pieces_vitrine as PV
from boutiques import B
from enseignes_rue import E, cercle, trait
from pieces_vitrine import BOIS, Toile
from repere import RepereLieu
from silhouettes import teinte
from zones_outils import SLAB_H, VERS_SOLEIL, trancher
import facade_relief as FR
import facades as FC

PORTEE = 200.0                                                                     # des deux blocs texturés, comme le mobilier
MARBRE = (150, 150, 148)
# axes des rues (repère de la place) et demi-largeurs de façade à gauche et à droite du sens de `s` (docs/details-vignon.md, « Cotes »)
RUES = {'V': ([(80, 673), (22, 872), (10, 898)], 5.8, 6.1), 'G': ([(131, 668), (68, 965)], 4.5, 5.1), 'S': ([(61, 668), (131, 668)], 5.0, 5.0), 'M': ([(12, 951), (62, 968)], 4.9, 4.9)}
GAUCHE = 'ON'                                                                      # ouest et nord sont à gauche du sens de `s`
# teinte : (devanture, store, lettres), docs/details-vignon.md
T = {'A': ((22, 22, 22), (26, 26, 28), (240, 238, 232)), 'B': ((23, 21, 18), (23, 21, 18), (201, 168, 90)), 'C': ((74, 46, 28), (226, 216, 190), (234, 223, 192)), 'D': ((31, 58, 43), (31, 58, 43), (214, 180, 100)),
     'E': ((226, 222, 212), (226, 216, 196), (40, 38, 38)), 'F': ((27, 36, 64), (27, 36, 64), (240, 240, 236)), 'G': ((110, 31, 28), (166, 42, 36), (240, 226, 196)), 'K': ((46, 48, 51), (46, 48, 51), (236, 236, 232)),
     'J': ((179, 38, 30), (179, 38, 30), (242, 193, 78))}
OR, BLANC, ECRU, ROUGE = (214, 180, 100), (240, 238, 232), (228, 220, 200), (178, 40, 36)


# ------------------------------------------------------------------ objets de vitrine en plus : chacun sur son panneau, d'un seul contour
def jambons():
    """Jambons pendus devant un mur de faïence, saucissons sur l'étal."""
    t = Toile(1.6, 1.9); t.rect(0.0, 0.0, 1.6, 1.9, (232, 228, 214)); [t.rect(0.0, z, 1.6, z + 0.012, (206, 200, 186)) for z in (0.5, 0.85, 1.2, 1.55)]; t.rect(0.0, 1.78, 1.6, 1.86, (60, 44, 36))
    for k in range(5): x = 0.18 + 0.31 * k; z = 1.22 - 0.12 * (k % 2); t.ligne([(x, 1.8), (x, z + 0.3)], (120, 100, 80), 0.02); t.ell(x, z, 0.12, 0.3, (132, 60, 44)); t.ell(x, z - 0.05, 0.085, 0.2, (176, 92, 66)); t.rect(x - 0.03, z + 0.24, x + 0.03, z + 0.4, (226, 206, 170))
    t.rect(0.0, 0.0, 1.6, 0.42, (150, 34, 30)); [t.rect(0.1 + 0.37 * k, 0.42, 0.36 + 0.37 * k, 0.5, ((206, 60, 44), (236, 200, 120), (140, 60, 50), (236, 226, 200))[k]) for k in range(4)]; return t


def annonces():
    """Panneau d'annonces immobilières : photos et lignes de texte."""
    t = Toile(1.5, 1.7); t.rect(0.0, 0.0, 1.5, 1.7, (240, 240, 236)); t.rect(0.0, 0.0, 1.5, 0.06, (90, 92, 96)); C = [(120, 160, 200), (196, 170, 130), (150, 180, 140), (206, 190, 170)]
    for j in range(3):
        for i in range(3): x, z = 0.08 + 0.47 * i, 0.16 + 0.5 * j; t.rect(x, z + 0.16, x + 0.4, z + 0.42, C[(i + 2 * j) % 4]); t.rect(x, z + 0.3, x + 0.4, z + 0.42, (176, 206, 232)); [t.rect(x, z + q, x + (0.4, 0.3, 0.22)[n], z + q + 0.025, (90, 92, 96)) for n, q in enumerate((0.1, 0.05, 0.0))]
    return t


def clefs():
    """Tableau de clefs brutes et cylindres en rang."""
    t = Toile(1.5, 1.7); t.rect(0.0, 0.0, 1.5, 1.7, (70, 74, 82)); C = [(214, 180, 100), (196, 200, 204), (206, 150, 90)]
    for j in range(4):
        for i in range(9): x, z = 0.1 + 0.16 * i, 0.72 + 0.24 * j; c = C[(i + j) % 3]; t.ell(x, z + 0.13, 0.045, 0.045, c); t.rect(x - 0.012, z, x + 0.012, z + 0.1, c); t.rect(x, z + 0.02, x + 0.035, z + 0.04, c)
    t.rect(0.0, 0.0, 1.5, 0.58, (52, 54, 60)); [(t.rect(0.1 + 0.28 * k, 0.14, 0.3 + 0.28 * k, 0.46, (196, 200, 204), 0.02), t.ell(0.2 + 0.28 * k, 0.3, 0.05, 0.05, (214, 180, 100))) for k in range(5)]; return t


def parapluies():
    """Parapluies ouverts sur leurs cannes, devant une toile de sable."""
    t = Toile(1.8, 1.8); t.rect(0.0, 0.0, 1.8, 1.8, (214, 200, 172)); t.rect(0.0, 0.0, 1.8, 0.08, BOIS)
    for x, z, r, c in ((0.42, 1.2, 0.4, (176, 40, 44)), (1.3, 1.3, 0.44, (34, 60, 110)), (0.88, 0.78, 0.36, (236, 190, 70))):
        t.rect(x - 0.012, 0.08, x + 0.012, z + 0.1, (60, 44, 34)); t.ell(x, z, r, r * 0.62, c); t.rect(x - r, z - r * 0.7, x + r, z, (214, 200, 172)); [t.ell(x - r + r * (2 * k + 1) / 4, z, r / 4, r * 0.12, (214, 200, 172)) for k in range(4)]; [t.ligne([(x, z + r * 0.6), (x - r + r * k / 2, z + 0.02)], teinte(c, 0.8), 0.012) for k in range(5)]
    return t


def timbres():
    """Planches de timbres encadrées et carnets sur un présentoir."""
    t = Toile(1.6, 1.7); t.rect(0.0, 0.0, 1.6, 1.7, (60, 62, 66)); C = [(40, 150, 160), (206, 60, 50), (236, 200, 90), (70, 100, 170), (120, 170, 110)]
    for i in range(3):
        x = 0.08 + 0.51 * i; t.rect(x, 0.78, x + 0.42, 1.6, (236, 232, 222)); [t.rect(x + 0.04 + 0.12 * a, 0.84 + 0.18 * b, x + 0.14 + 0.12 * a, 0.99 + 0.18 * b, C[(a + b + i) % 5]) for a in range(3) for b in range(4)]
    t.rect(0.0, 0.0, 1.6, 0.6, (40, 150, 160)); [t.rect(0.1 + 0.3 * k, 0.6, 0.32 + 0.3 * k, 0.7, C[k % 5], 0.01) for k in range(5)]; return t


def abeille(d, x, y, t, c, f): cercle(d, x, y, t, c, (-0.14, -0.06, 0.2), (0.14, -0.06, 0.25), (-0.02, 0.26, 0.17), (0.22, 0.26, 0.17)); trait(d, x, y, t, f, 0.06, [(0.08, -0.26), (0.08, 0.12)], [(0.22, -0.26), (0.22, 0.12)])


def mosaique():
    """Seuil de mosaïque : trois abeilles dorées dans un champ de tesselles crème, sous un filet bleu canard."""
    t = Toile(3.0, 1.4); t.rect(0.0, 0.0, 3.0, 1.4, (31, 74, 92)); t.rect(0.1, 0.1, 2.9, 1.3, (206, 168, 92)); t.rect(0.15, 0.15, 2.85, 1.25, (232, 224, 204))
    for k in range(27): t.rect(0.15 + 0.1 * k, 0.15, 0.165 + 0.1 * k, 1.25, (206, 198, 178))
    for k in range(11): t.rect(0.15, 0.15 + 0.1 * k, 2.85, 0.165 + 0.1 * k, (206, 198, 178))
    for x in (0.6, 1.5, 2.4):
        for s in (-1, 1): t.ell(x + s * 0.2, 0.78, 0.17, 0.1, (150, 176, 184)); t.ell(x + s * 0.15, 0.62, 0.12, 0.07, (150, 176, 184))
        t.ell(x, 0.58, 0.1, 0.26, (206, 146, 40)); t.ell(x, 0.94, 0.08, 0.08, (60, 44, 30)); [t.rect(x - 0.095, z, x + 0.095, z + 0.05, (60, 44, 30)) for z in (0.42, 0.54, 0.66)]
    return t


PV.METIERS['serrurerie'] = PV.METIERS['vide']                                            # le serrurier garde le sol et le mur peints de son relevé : aucun octet de la rue ne bouge
PV.PIECES.update({'mosaique-abeilles': mosaique, 'jambons': jambons, 'annonces': annonces, 'clefs': clefs, 'parapluies': parapluies, 'timbres': timbres})

N_ = (24, 24, 26)
# (rue et côté, s, façade, clef, nom ou None pour une boutique d'un autre lieu, métier, rang, teinte, retouches)
# retouches : c devanture, f fond de l'enseigne, l lettres, st store (True : celui de la teinte), g genre de lettres, p piles de pierre, t terrasse, dr drapeau, et les champs de `boutiques.B`
LISTE = [
    # --- rue Vignon, côté ouest
    ('VO', 8, 14, 'europe', 'EXPOSITION', 'ecran', 'E', 'E', dict(c=(236, 238, 240), l=(30, 70, 170), bas=0.2)), ('VO', 36, 5, 'lafontaine', 'LAFONTE', 'optique', 'E', 'D', dict(c=(26, 38, 32), g='plume', dr='dr-besicles')),
    ('VO', 45, 7, 'choisi', 'Le Select Vignon', 'cafe', 'P', 'A', dict(st=(186, 78, 24), l=BLANC, g='main', t=(0.75,))), ('VO', 52, 5, 'parabotte', 'Paraboat', 'chaussures', 'E', 'D', dict(c=(22, 32, 28), l=BLANC, g='main')),
    ('VO', 56.2, 3.4, 'cabinet', "DEBAYLE", 'vide', 'T', 'G', dict(c=(150, 34, 30), l=BLANC, pieces=('annonces',), fond='f-blanc')), ('VO', 61.5, 6, 'peio', 'Pierre Oteizac', 'rotisserie', 'P', 'G', dict(c=(120, 30, 28), f=(236, 232, 222), l=(190, 40, 36), g='main', pieces=('jambons', 'bocaux'), fond='f-bocaux')),
    ('VO', 68.5, 6, 'bolmidi', 'MIDI BOWL', 'tables', 'T', 'D', dict(c=(24, 52, 38), cadre=OR)), ('VO', 77, 6, 'facettes', '58 FACÉTIES', 'bijoux', 'T', 'E', dict(l=(110, 104, 96), g='plume', cadre=(190, 160, 96))),
    ('VO', 82, 4, 'fleuret', 'SABLE', 'couteaux', 'E', 'E', dict(c=(140, 144, 144), l=(30, 32, 34))), ('VO', 85.6, 3.2, 'retouches', "BY ARTHUR", 'rideaux', 'T', 'A', dict(pieces=('tissus',))),
    ('VO', 89.6, 4.8, 'lotus', 'MAK THAÏ', 'comptoir-japonais', 'T', 'F', dict(c=(24, 30, 60), st=True)), ('VO', 94.6, 5, 'jonas', 'JONATHAN', 'optique', 'T', 'B', dict(g='plume')),
    ('VO', 104, 6, 'aldara', 'EDITH DARAS', 'bijoux', 'T', 'A', dict(g='plume')), ('VO', 111.5, 9, 'phare', "Shinko", 'comptoir-japonais', 'E', 'A', dict(st=(30, 30, 32), g='main', t=(0.75,))),
    ('VO', 123, 10, 'vignes', 'Hôtel Le Vignon', 'hotel', 'E', 'D', dict(c=(24, 44, 36), g='plume', fond='f-hall', porte=0.5)), ('VO', 132.6, 4, 'ongles', "NAILS VIGNON", 'beaute', 'T', 'E', dict(c=(120, 112, 104), l=(236, 214, 160), cadre=OR)),
    ('VO', 137, 3.6, 'barbier', "BARBER VIGNON", 'coiffure', 'T', 'E', dict(c=(236, 236, 232))), ('VO', 143.5, 6, 'rizroule', 'LE KIMBAP', 'cafe', 'T', 'A', dict(c=(26, 26, 28), bas=0.2)),
    ('VO', 149.5, 4.5, 'dragon', 'LITTLE SHAO', 'comptoir-japonais', 'T', 'J', dict(c=(150, 196, 50), l=(200, 40, 36))), ('VO', 156, 8, 'diamant', 'Le Cristal', 'cafe', 'P', 'G', dict(c=(40, 30, 28), st=ROUGE, g='main', t=(0.75,))),
    ('VO', 166, 10, 'bolivelle', None, 0, 0, 0, {}), ('VO', 174, 5, 'ceruleen', 'HÔTEL CHAVANEL', 'hotel', 'T', 'A', dict(c=(232, 230, 220), f=(236, 234, 226), l=(62, 104, 90), g='plume', bas=0.3, porte=0.5)), ('VO', 179, 4.6, 'gants', 'GANTS HÉLION', 'maille', 'T', 'G', dict(c=(60, 30, 34), st=(110, 30, 40), l=BLANC)),
    ('VO', 182.6, 2.8, 'clairiere', None, 0, 0, 0, {}), ('VO', 185.4, 2.8, 'pasta', "PUNTO EAT", 'tables', 'T', 'K', {}), ('VO', 191, 7, 'faubourgs', 'OPTIC ST. HONORÉ', 'optique', 'T', 'K', dict(c=(96, 104, 112))),
    ('VO', 203, 9, 'ferme2', None, 0, 0, 0, {}),
    # --- rue Vignon, côté est
    ('VE', 6.5, 4, 'labo', 'LABORATOIRE', 'vide', 'T', 'E', dict(c=(232, 234, 236), f=(30, 40, 110), l=BLANC, pieces=(), fond='f-blanc', bas=0.9)), ('VE', 11.5, 3.4, 'institut', 'GUIGNOT', 'beaute', 'T', 'A', dict(g='plume')),
    ('VE', 15, 3.6, 'mamanbol', 'MOM POKE', 'tables', 'T', 'A', dict(st=(60, 130, 120))), ('VE', 23, 5, 'nouille', 'Les Nouilles Dansantes', 'tables', 'E', 'A', dict(st=(26, 26, 28), g='main')),
    ('VE', 31, 6, 'souhaits', "KIBO NO KI", 'comptoir-japonais', 'E', 'E', dict(p=True, st=ECRU, l=(50, 44, 40))), ('VE', 39, 5, 'aubrac', 'Jean-Philippe Fourrures', 'mode', 'T', 'E', dict(c=(226, 214, 190), l=(60, 50, 40), g='main', pieces=('manteau1', 'manteau2'))),
    ('VE', 46, 4, 'cuir', 'ATELIER DU CUIR', 'sacs', 'T', 'E', dict(c=(190, 220, 206), st=(230, 120, 70), l=BLANC)), ('VE', 54, 8, 'boiteabols', "Poke Bento", 'tables', 'T', 'E', dict(p=True, st=(232, 226, 208), l=(40, 80, 50), g='main')),
    ('VE', 66, 8, 'marbre', '', 'salonthe', 'P', 'K', dict(c=MARBRE, cadre=(58, 56, 54), bas=0.5, porte=0.5)), ('VE', 73, 5, 'atoll', "ATELIER POKÉ", 'tables', 'T', 'F', {}),
    ('VE', 84, 4, 'paindodu', 'TASTY BURGER', 'grill', 'T', 'J', dict(c=(236, 120, 30), f=(30, 26, 24), l=(250, 150, 40))), ('VE', 88, 4, 'lisandre', "LÉOPOLD", 'bijoux', 'T', 'A', dict(g='plume')),
    ('VE', 95, 5, 'galeriedoree', 'SALIA GOLD GALLERY', 'or', 'T', 'B', {}), ('VE', 103, 6, 'ubaye', 'ENDURANCE', 'huiles', 'E', 'K', dict(c=(128, 124, 118), l=BLANC, pieces=('huiles', 'roses', 'bocaux'), fond='f-flacons')),
    ('VE', 115, 7, 'rucher', "LA MAISON DU MIEL", 'bio', 'P', 'D', dict(c=(31, 74, 92), l=(226, 190, 110), cadre=(206, 168, 92), fond='f-alveoles', pieces=('pots', 'bocaux', 'huiles'), bas=0.6, emb=abeille, g='plume')),
    ('VE', 121, 4, 'fleurdelune', 'Belle Fleur', 'beaute', 'E', 'E', dict(c=(232, 200, 204), l=(150, 70, 90), g='main', pieces=('roses',), fond='f-rose', bas=0.25)), ('VE', 131, 5, 'lueurs', "Les Lumières du Temps", 'beaute', 'T', 'E', dict(g='main')),
    ('VE', 136, 4, 'bureaux', 'BUREAUX', 'vide', 'T', 'E', dict(l=(110, 108, 104), pieces=(), fond='f-blanc')), ('VE', 145, 5, 'sakuya', 'KOYA', 'salonthe', 'T', 'D', dict(c=(60, 70, 40), st=(110, 150, 60), l=(240, 236, 214))),
    ('VE', 150.5, 5, 'serrurerie', 'SERRURERIE', 'serrurerie', 'T', 'K', dict(c=(120, 124, 128), l=BLANC, pieces=('clefs',), fond='f-gris')), ('VE', 157, 3.6, 'angele', "Angélique Chiba", 'chocolat', 'T', 'J', dict(c=(232, 120, 50), l=BLANC, g='plume')),
    ('VE', 162, 5, 'rouefolle', 'LA ROUE LIBER', 'sport', 'T', 'D', dict(c=(24, 60, 50), l=BLANC, pieces=('velo',), fond='f-gris')), ('VE', 170, 4, 'azur', 'CASA ZUR', 'tables', 'T', 'F', dict(st=(40, 36, 40))),
    ('VE', 175.5, 6, 'marmite', 'Le Roi du Pot-au-Feu', 'brasserie', 'P', 'G', dict(c=(44, 30, 28), st=ROUGE, l=BLANC, g='main', pieces=('table1', 'comptoir'), fond='f-bistro')), ('VE', 183, 4, 'poivresel', 'SPICED', 'tables', 'T', 'G', {}),
    ('VE', 191, 5, 'hartmann', 'WILLMAN', 'mode', 'T', 'A', dict(c=N_)), ('VE', 199, 7, 'agence', 'AGENCE', 'vide', 'T', 'E', dict(c=(222, 206, 160), l=(110, 84, 40), pieces=('annonces',), fond='f-blanc')),
    ('VE', 212, 8, 'poste', 'LA POSTA', 'banque', 'E', 'K', dict(c=(128, 128, 126), f=(250, 206, 40), l=(30, 50, 120), pieces=('guichet1', 'guichet2'))),
    # au nord de s 220 (Rosa Clarence, Welline, Coiffure Hélice) : la placette est dans le paquet `tronchet`, qui les dessine
    # --- rue Godot-de-Mauroy, côté ouest
    ('GO', 4, 7, 'finchley', 'FINSBERRY', 'chaussures', 'E', 'A', dict(c=N_, g='plume')), ('GO', 11, 5, 'civette', 'CIGARIUM', 'the', 'T', 'B', dict(c=(62, 32, 52))),
    ('GO', 22, 6, 'gauloise', 'GALLIKA', 'tables', 'T', 'F', dict(c=(30, 60, 120))), ('GO', 33, 5, 'pho', 'PHO 7', 'comptoir-japonais', 'T', 'A', dict(l=(226, 50, 40))),
    ('GO', 40, 6, 'toutfrais', 'Cafe Neuf', 'cafe', 'T', 'G', dict(c=(40, 30, 30), st=(120, 36, 44), l=BLANC, g='main')), ('GO', 47, 5, 'paprika', 'Madame Piment', 'tables', 'T', 'K', dict(f=(240, 160, 96), l=(60, 30, 20), g='main')),
    ('GO', 51.5, 3, 'ferme1', None, 0, 0, 0, {}), ('GO', 58, 8, 'logis', 'DOMA RESTAURANT PARIS', 'tables', 'T', 'C', dict(c=(58, 36, 30), l=BLANC)),
    ('GO', 73, 4, 'caprice', 'LUBIE', 'bijoux', 'T', 'K', dict(c=(110, 112, 116), cadre=(236, 120, 150), g='plume')), ('GO', 82, 5, 'billot', 'BUTCHER', 'grill', 'T', 'A', {}),
    ('GO', 87.5, 5, 'graine', 'GRAINETTE', 'bio', 'T', 'K', dict(c=(60, 62, 64), f=(236, 196, 60), l=(30, 70, 40), g='main')), ('GO', 95, 4, 'siam', 'BANGKOK DISTRICT', 'tables', 'T', 'E', dict(c=(236, 236, 232), l=(214, 40, 44))),
    ('GO', 101, 5, 'tambouille', 'POPOTES', 'cuisine', 'T', 'F', dict(c=(22, 26, 40), g='plume')), ('GO', 110, 6, 'immobilier', 'CABINET DOLLFUS', 'vide', 'T', 'F', dict(c=(26, 30, 52), pieces=('annonces',), fond='f-blanc')),
    ('GO', 115.5, 4, 'pagode', 'PAGODE ROUGE', 'comptoir-japonais', 'T', 'J', dict(c=(150, 30, 28), l=OR)), ('GO', 125, 5, 'melee', 'LA MÊLÉE', 'cafe', 'T', 'A', {}),
    ('GO', 131.5, 7, 'sylvestre', 'Hôtel Le Basile', 'hotel', 'E', 'K', dict(c=(52, 54, 58), g='plume', fond='f-hall', porte=0.5)), ('GO', 137.5, 4, 'reinette', '1871', 'tables', 'T', 'F', dict(c=(30, 30, 34), st=(30, 40, 80))),
    ('GO', 146, 5, 'clementine', 'CANTINE MANDARINE', 'tables', 'T', 'A', dict(l=(236, 150, 60))), ('GO', 152.5, 7, 'toque', 'spock', 'tables', 'T', 'A', dict(c=N_, g='baton')),
    ('GO', 158.5, 4, 'metairie', 'LA BELLE FERME', 'bio', 'T', 'C', dict(c=(60, 40, 30))), ('GO', 163.5, 6, 'carmine', 'SCARLETT', 'sacs', 'T', 'K', dict(c=(40, 40, 44), f=(30, 50, 150), l=BLANC)),
    ('GO', 174, 6, 'noisette', 'NÜTI', 'salonthe', 'T', 'D', dict(c=(40, 60, 50), st=(120, 180, 140), l=(20, 60, 40), g='main')), ('GO', 195, 6, 'commeavant', 'Come Prima', 'tables', 'T', 'G', dict(c=(150, 36, 32), st=(214, 50, 44), l=BLANC, g='main')),
    ('GO', 203.4, 3.2, 'consigne', 'CITY-LOOKER', 'envois', 'T', 'K', dict(c=(40, 150, 150), l=BLANC)), ('GO', 207.6, 4.6, 'titi', "TOTO'", 'tables', 'T', 'K', dict(c=(60, 62, 66), l=(255, 164, 92))),
    ('GO', 217, 4, 'riz', "THE RICE BAR", 'tables', 'T', 'G', dict(c=(70, 30, 34), f=(150, 200, 40), l=(26, 34, 10))), ('GO', 224.5, 6, 'pouilles', 'LATTE CISTERNINA', 'bio', 'E', 'D', dict(c=(24, 60, 40), l=(234, 223, 192), g='plume', pieces=('bocaux', 'pots'))),
    ('GO', 237, 8, 'francpanier', 'FRANPRIS', 'bio', 'E', 'G', dict(c=(70, 36, 40), l=BLANC, fond='f-rayons')), ('GO', 244.5, 4, 'barque', 'BATSHA', 'tables', 'T', 'F', dict(c=(22, 28, 50), st=(40, 50, 90))),
    ('GO', 250, 3.6, 'pinson', 'CHICHISAN', 'comptoir-japonais', 'T', 'E', dict(c=(226, 214, 190), l=(70, 50, 40))), ('GO', 254.5, 4, 'assiette', 'BONNE TABLE', 'tables', 'T', 'F', dict(c=(50, 130, 200), f=(16, 56, 110), l=(255, 196, 130))),
    ('GO', 262, 5, 'jambon', 'Jean Bonbeurre', 'pain', 'E', 'E', dict(c=(238, 238, 234), g='main')), ('GO', 292, 14, 'chemins', 'CARROUF CITY', 'bio', 'E', 'D', dict(c=(29, 122, 69), l=BLANC, fond='f-rayons')),
    # --- rue Godot-de-Mauroy, côté est
    ('GE', 7.5, 6, 'equerre', "Hôtel du Triangle d'Or", 'hotel', 'E', 'K', dict(c=(58, 58, 62), g='plume', fond='f-hall', porte=0.5)),
    ('GE', 21.85, 5.5, 'dramaturge', 'LE BECKETT', 'cafe', 'T', 'E', dict(c=(178, 182, 178), l=(48, 48, 52))), ('GE', 29.3, 5.4, 'fleuve', 'TONEGAWA', 'comptoir-japonais', 'T', 'A', dict(f=(236, 236, 232), l=N_)),   # reprises par numeros/godot_008.py
    ('GE', 33.8, 3, 'vents', 'WORLD EXPRESS', 'voyages', 'T', 'C', dict(c=(110, 80, 84), l=BLANC, g='plume')), ('GE', 40.9, 3.6, 'charlot', 'Charly', 'or', 'T', 'E', dict(c=(200, 200, 196), f=(40, 60, 150), l=BLANC, g='main')),
    ('GE', 45.05, 2.7, 'creche', 'CRÈCHE', 'bebe', 'T', 'E', dict(c=(238, 240, 240), l=(40, 110, 190))), ('GE', 50, 6, 'garance', 'MARIE AKANEYA', 'comptoir-japonais', 'T', 'K', dict(p=True, l=(60, 56, 52), g='plume')),
    ('GE', 96, 6, 'semoule', "L'ATELIER DU KOUSKOUS", 'tables', 'T', 'C', {}), ('GE', 107, 5, 'clemence', 'Atelier Clémence', 'salonthe', 'T', 'G', dict(c=(90, 30, 64), l=BLANC, g='main')),
    ('GE', 113, 4.6, 'gris', None, 0, 0, 0, {}), ('GE', 121.5, 6, 'parapluie', 'SMARTI', 'vide', 'E', 'E', dict(p=True, st=(226, 212, 170), l=(120, 90, 40), pieces=('parapluies',), fond='f-sable')),
    ('GE', 127.5, 5, 'delcourt', 'Cédric Delacourt', 'coiffure', 'T', 'E', dict(c=(214, 214, 212), l=(90, 90, 94), g='baton')), ('GE', 137, 5, 'lazuli', 'LAZEN PARIS', 'beaute', 'T', 'A', dict(st=(28, 28, 30))),
    ('GE', 143, 6, 'poule', 'PIQUE-POULE', 'rotisserie', 'E', 'E', dict(c=(232, 206, 96), l=(60, 50, 30))), ('GE', 150, 5, 'cedre', 'RANIA', 'tables', 'T', 'A', dict(g='plume')),
    ('GE', 159, 5, 'grains', "Les Petites Pépites", 'tables', 'T', 'D', dict(c=(24, 70, 50), l=(234, 223, 192), g='main')), ('GE', 166, 4, 'bolfumant', 'NOUILLE 2', 'comptoir-japonais', 'T', 'J', dict(c=(190, 40, 34))),
    ('GE', 170, 3.6, 'mangouste', 'mangoo', 'tables', 'T', 'K', dict(c=(40, 40, 40), f=(160, 210, 40), l=(26, 34, 10), g='baton')), ('GE', 178, 6, 'souche', 'stam', 'tables', 'T', 'E', dict(p=True, l=(90, 84, 76), g='baton')),
    ('GE', 183, 3.6, 'bimbam', "BIM'S", 'grill', 'T', 'C', dict(c=(70, 44, 30), l=(240, 150, 50))), ('GE', 190, 4.6, 'parure', 'ART & FASHION', 'bijoux', 'T', 'A', {}),
    ('GE', 195.5, 6, 'siege', 'ESPACE ET MOBILIER', 'meubles', 'T', 'J', dict(c=(176, 40, 36), l=BLANC)), ('GE', 201, 4, 'louer', None, 0, 0, 0, {}),
    ('GE', 208, 4, 'nonna', 'Novettino', 'bio', 'E', 'F', dict(c=(30, 50, 120), l=OR, g='main', pieces=('bocaux', 'pains'))), ('GE', 213, 4, 'cuticules', "L'ANGLERIE", 'beaute', 'T', 'E', dict(c=(240, 240, 238), l=(226, 80, 130))),
    ('GE', 222, 6, 'medina', 'Casablanca', 'tables', 'T', 'B', dict(t=(0.75,), g='main')), ('GE', 230.5, 8, 'encore', 'PIÙ PIÙ', 'tables', 'T', 'D', dict(c=(20, 120, 130), l=(240, 206, 70))),
    ('GE', 243, 5, 'hikaru', 'GENJI SUSHI', 'comptoir-japonais', 'T', 'K', dict(c=(110, 104, 96), l=BLANC)), ('GE', 257, 8, 'eglantine', "ODETTA", 'chocolat', 'E', 'E', dict(p=True, l=(50, 46, 44), g='plume', pieces=('macarons2', 'plateaux', 'macarons'))),
    ('GE', 284, 30, 'carreazur', "Le Carré d'Ancre", 'vide', 'P', 'K', dict(c=(62, 62, 64), st=(206, 40, 40), l=BLANC, g='main', pieces=('timbres', 'papiers'), fond='f-gris', bas=0.5)),
    # --- rue de Sèze, côté nord puis côté sud
    ('SN', 3, 12, 'europe', None, 0, 0, 0, {}), ('SN', 30, 7, 'pharmacie-v', 'PHARMACIE', 'beaute', 'E', 'A', dict(c=(24, 26, 26), l=(40, 190, 110), dr='dr-croix')),
    ('SN', 42.5, 11, 'seze', 'HÔTEL DE SÈZE', 'hotel', 'E', 'A', dict(g='plume', fond='f-hall', porte=0.5)), ('SN', 54.5, 7, 'braises', 'YAKI KOBE', 'comptoir-japonais', 'T', 'A', dict(c=N_, l=(236, 60, 50))),
    ('SN', 62, 5, 'finchley', None, 0, 0, 0, {}), ('SS', 12, 16, 'oyshana-v', 'OYSHOW', 'lingerie', 'E', 'A', dict(c=(20, 20, 22), bas=0.2)), ('SS', 46, 18, 'starbrick', None, 0, 0, 0, {}), ('SS', 62, 6, 'grignoter', None, 0, 0, 0, {}),
    # --- rue des Mathurins, côté nord puis côté sud
    ('MN', 9, 12, 'grignoter', None, 0, 0, 0, {}), ('MN', 26, 5, 'romanciere', 'Hôtel George Sand', 'hotel', 'T', 'B', dict(st=(200, 180, 150), l=(40, 36, 34), g='main', fond='f-hall')),
    ('MN', 31.5, 5, 'nodier', 'MODUS', 'homme', 'T', 'F', dict(c=(40, 90, 180))), ('MN', 42, 12, 'remords', 'Non Coupable', 'brasserie', 'E', 'G', dict(c=(36, 30, 30), st=ROUGE, l=BLANC, g='main', t=(0.75,), pieces=('table1', 'comptoir'), fond='f-bistro')),
    ('MS', 4, 9, 'cafelin', None, 0, 0, 0, {}), ('MS', 23, 10, 'thery', 'ARMAND THÉORY', 'mode', 'T', 'E', dict(p=True, l=(60, 56, 52))), ('MS', 37, 7, 'gris', None, 0, 0, 0, {}), ('MS', 49, 10, 'carreazur', None, 0, 0, 0, {}),
    # T715 : l'exposition va jusqu'à x 51 (relevé : son entrée du 28, place de la Madeleine, est en x 55) ; deux devantures vertes tirées au sort s'y tenaient
    ('SN', -6.5, 7, 'europe2', '', 'ecran', 'E', 'E', dict(c=(236, 238, 240), l=(30, 70, 170), bas=0.2, porte=None))]

# T715 : les restaurants et cafés sans décor à eux (39 sur 135 montraient le même mur et les mêmes tables) prennent ceux-ci à tour de rôle le long de leur trottoir, tous déjà
# dans la feuille du lieu. Pas au nord de la rue Vignon (s 115 et plus) : le bout fermé de `tronchet` y montre les anciens, la vitrine changerait à l'ouverture.
AMBIANCES = (('f-bistro', ('comptoir', 'table1')), ('f-feuilles', ('table2', 'comptoir')), ('f-cuisine', ('table1', 'plateaux')), ('f-toits', ('table2', 'table1')), ('f-salon', ('comptoir', 'table1')))
_tour = {}
for q in sorted((q for q in LISTE if q[4] and q[5] in ('tables', 'cafe') and not (q[0][0] == 'V' and q[1] > 115) and not {'pieces', 'fond'} & set(q[8])), key=lambda q: (q[0], q[1])):
    k = _tour[q[0]] = _tour.get(q[0], -1) + 1; q[8]['fond'], q[8]['pieces'] = AMBIANCES[(k + 2 * (q[0][1] == 'E')) % len(AMBIANCES)]
# T747 : les numéros dessinés un à un ; leurs lignes viennent après le tour des ambiances, calculé sur la liste ci-dessus : aucune autre boutique ne change
NU = numeros.charger('vignon'); LISTE, RANGS = NU.appliquer(LISTE, AMBIANCES)
# T715 : ce qui abrite la porte des hôtels (relevé, « porte, marquise ») : verre sur fers, ou toile pour celui dont le relevé ne dit que la porte ; demi-largeur (m)
ABRIS = {'vignes': ('verre', 2.1), 'ceruleen': ('verre', 1.5), 'equerre': ('verre', 1.9), 'seze': ('verre', 2.1), 'sylvestre': ('toile', 1.7)}
ER.ACCENTS.update({'Î': ('I', 0)})
LETTRES = {'baton': (0.2, 0.22, 0.0, 0.64), 'plume': (0.18, 0.26, 0.0, 0.64), 'main': (0.17, 0.14, 0.2, 0.68)}
for i, (_, _, _, cle, texte, metier, rang, tn, o) in zip(RANGS, LISTE):
    if texte is None: assert cle in BO.BOUTIQUES, cle; continue
    c0, st0, l0 = T[tn]; c = o.get('c', c0); store = st0 if o.get('st') is True else o.get('st'); pierre = o.get('p', False); genre = o.get('g', ('baton', 'plume')[i % 2])
    if texte and cle not in NU.facades: ER.RUE[cle] = E(texte, o.get('f', store or (ER.PIERRE if pierre else c)), o.get('l', l0), genre, *LETTRES[genre], emb=o.get('emb'))
    BO.BOUTIQUES[cle] = B(metier, rang, c, cle if texte and cle not in NU.facades else None, i, o.get('porte', (0.5, 0.15, 0.85)[i % 3]), pierre, store, o.get('dr'), o.get('bas', (0.42, 0.3, 0.55)[i % 3]), o.get('cadre'), o.get('pieces'), o.get('fond'), None, o.get('t'))


def places(repere):
    """`style.commerces` : [[x, y], longueur, clef] dans le repère du lieu, le milieu de chaque devanture au nu de sa façade ; deux voisines ne se recouvrent pas."""
    R = RepereLieu(*repere); r = []
    for cote in sorted({q[0] for q in LISTE}):
        axe, lg, ld = RUES[cote[0]]; L = sorted([[s - m / 2, s + m / 2, cle] for c_, s, m, cle, *_ in LISTE if c_ == cote])
        for a, b in zip(L, L[1:]):
            if a[1] > b[0] - 0.3: m = (a[1] + b[0]) / 2; a[1], b[0] = m - 0.15, m + 0.15
        for s0, s1, cle in L:
            s = (s0 + s1) / 2; k = 0
            while k < len(axe) - 2 and s > math.dist(axe[k], axe[k + 1]): s -= math.dist(axe[k], axe[k + 1]); k += 1
            (x0, y0), (x1, y1) = axe[k], axe[k + 1]; l = math.dist(axe[k], axe[k + 1]); dx, dy = (x1 - x0) / l, (y1 - y0) / l; g, d = (1, lg) if cote[1] in GAUCHE else (-1, ld)
            x, y = R.lieu(x0 + dx * s - dy * g * d, y0 + dy * s + dx * g * d); r.append([[round(x, 2), round(y, 2)], round(s1 - s0, 2), cle])
    return r


# --- T599 : maisons, lanternes (docs/details-vignon.md, « T599 »)
# Par côté de rue, (fin de la maison le long de l'axe, façade vue sur les photos de juin 2025, étages au-dessus du rez-de-chaussée d'après les volumes bâtis de la Ville).
# Façades : b pierre blonde à balcons filants, p enduit peint en blanc à persiennes, g pierre grise à refends.
MAISONS = {
    'VO': ((33, 'g', 6), (45, 'p', 6), (59, 'p', 5), (73, 'p', 6), (86, 'p', 6), (102, 'b', 6), (115, 'g', 7), (129, 'p', 6), (143, 'p', 5), (156, 'b', 6), (169, 'p', 6), (179, 'p', 6), (190, 'p', 6), (999, 'p', 6)),
    'VE': ((15, 'b', 5), (27, 'p', 5), (38, 'b', 6), (52, 'g', 5), (73, 'p', 5), (88, 'p', 5), (101, 'b', 5), (119, 'b', 5), (136, 'g', 5), (151, 'p', 5), (161, 'p', 5), (172, 'b', 5), (182, 'p', 6), (195, 'p', 6), (205, 'g', 5), (217, 'g', 6), (999, 'b', 5)),
    'GE': ((19, 'b', 6), (32, 'b', 4), (43, 'g', 5), (59, 'p', 6), (70, 'p', 6), (86, 'p', 5), (104, 'b', 5), (120, 'b', 5), (134, 'p', 5), (149, 'p', 5), (162, 'p', 5), (176, 'g', 5), (189, 'b', 5), (199, 'b', 5), (213, 'g', 6), (232, 'b', 6), (253, 'b', 5), (266, 'p', 7), (282, 'p', 5), (999, 'b', 5)),
    'GO': ((28, 'p', 5), (43, 'p', 5), (55, 'b', 5), (70, 'g', 5), (78, 'p', 6), (91, 'p', 5), (105, 'b', 5), (119, 'b', 5), (132, 'p', 6), (143, 'g', 4), (154, 'g', 4), (168, 'p', 5), (182, 'p', 5), (197, 'b', 6), (209, 'p', 5), (222, 'p', 5), (235, 'p', 5), (248, 'b', 5), (260, 'b', 5), (271, 'g', 6), (288, 'g', 6), (999, 'g', 5)),
    'SN': ((36, 'b', 5), (48, 'p', 5), (999, 'b', 5)), 'SS': ((15, 'b', 6), (999, 'g', 6)),
    'MN': ((25, 'b', 6), (35, 'p', 5), (999, 'b', 5)), 'MS': ((16, 'b', 6), (35, 'p', 6), (999, 'b', 7))}
DESSIN = {'b': ('h', 0), 'p': ('l', 1), 'g': ('r', 2)}
PEINT = (238, 235, 228)                                                            # l'enduit peint des maisons de 1830 : le deuxième ton de l'atlas, pour ce lieu
PLEIN = 6.0                                                                        # entre deux commerces de la liste, à partir de cette longueur : un rez-de-chaussée de pierre à croisées et sa porte
# Lanternes en console de l'éclairage public (Ville de Paris, ODbL), repère de la place ; les candélabres de la placette et de la place sont aux lieux voisins.
CONSOLES = ((135.9, 672.7), (131.2, 692.5), (123.4, 728.2), (114.7, 770.2), (105.4, 814.0), (96.6, 854.3), (87.8, 895.5), (80.5, 929.6), (72.4, 967.0), (125.6, 673.0), (118.1, 708.8), (109.3, 748.2), (102.1, 782.8), (99.3, 796.9), (91.2, 831.4), (83.3, 870.5), (75.1, 909.5), (66.5, 948.7), (18.6, 948.1), (59.7, 962.8), (64.5, 662.3), (97.1, 662.8), (122.3, 662.9), (69.0, 672.2), (108.6, 672.8), (81.5, 688.7), (71.0, 724.9), (59.8, 763.3), (47.5, 804.9), (37.4, 840.1), (65.0, 702.7), (53.9, 740.7), (42.0, 781.8), (29.3, 825.2), (21.0, 854.0))
# Angles d'immeuble hors des fronts du relevé, qu'on voit pourtant de l'aire : (de, à, corniche, dessin), le dehors à droite du sens, repère de la place.
# L'angle arrondi de l'îlot au sud de la rue de Sèze, sur le débouché vers la place de la Madeleine, n'avait pas de front : le noyau de l'immeuble s'y voyait
# nu, une dalle beige unie de 20 m de haut depuis (70 ; 668) en regardant vers l'est. Deux pans d'une travée percée, à la corniche du front voisin.
FLANCS = (((96.1, 662.9), (92.6, 662.6), 19.9, 2), ((92.6, 662.6), (90.3, 659.6), 19.9, 2))
# T672 : le front est de la placette, sur la rue Tronchet, s'écarte de l'axe de la rue Vignon de plus de 3 m : `rue_de` ne le reconnaissait pas et il gardait
# deux maisons tirées au sort (dont une d'enduit blanc) ; son milieu, repère de la place. Il suit `MAISONS` : l'immeuble d'angle blond, puis le bureau de poste.
PLACETTE = (21.25, 895.6)
Z_LANTERNE, FER, LAMPE = 7.2, (58, 60, 64), (250, 240, 214)


def le_long(nom, x, y):
    """(s, écart) d'un point de la place le long de l'axe de la rue `nom` ; l'écart est positif à gauche du sens de `s`."""
    axe = RUES[nom][0]; r = None; s0 = 0.0
    for (x0, y0), (x1, y1) in zip(axe, axe[1:]):
        l = math.dist((x0, y0), (x1, y1)); dx, dy = (x1 - x0) / l, (y1 - y0) / l; s = (x - x0) * dx + (y - y0) * dy; e = max(0.0, -s, s - l)
        if r is None or e < r[0]: r = (e, s0 + s, (y - y0) * dx - (x - x0) * dy)
        s0 += l
    return r[1:]


def rue_de(x, y):
    """Rue et côté ('VO', 'GE', …) d'un point de la place posé sur un nu de façade, None à plus de 3 m de tous."""
    r = (3.0, None)
    for nom, (axe, lg, ld) in RUES.items():
        s, d = le_long(nom, x, y); e = abs(abs(d) - (lg if d > 0 else ld)) + max(0.0, -s, s - sum(math.dist(a, b) for a, b in zip(axe, axe[1:])))
        if e < r[0]: r = (e, nom + ('OE' if nom in 'VG' else 'NS')[d <= 0])
    return r[1]


def maisons_de(cote, sa, sb, L, avant, vitrines):
    """Les maisons d'un front de `L` mètres qui va de `sa` à `sb` le long de sa rue : [(début, fin, corniche, étages, genre, dessin)] pour `Maisons.front`.
    Largeurs et étages de `MAISONS`, jamais sous la corniche du relevé (`avant` : le noyau de l'immeuble dépasserait) ; un vide d'au moins `PLEIN` entre
    deux commerces (`vitrines`) devient une maison de genre 'c' : pierre, croisées, une porte."""
    u = lambda s: (s - sa) / (sb - sa) * L; r = []; s0 = -999.0
    for fin, code, etages in MAISONS[cote]:
        a, b = sorted((u(max(s0, min(sa, sb))), u(min(fin, max(sa, sb))))) if fin > min(sa, sb) and s0 < max(sa, sb) else (0.0, 0.0); s0 = fin
        if b - a > 0.05: r.append([max(0.0, a), min(L, b), code, etages])
    r.sort()
    while len(r) > 1 and r[0][1] - r[0][0] < 3.0: r[1][0] = r[0][0]; del r[0]
    while len(r) > 1 and r[-1][1] - r[-1][0] < 3.0: r[-2][1] = r[-1][1]; del r[-1]
    r[0][0], r[-1][1] = 0.0, L; m = []
    for a, b, code, etages in r:
        h = max([FC.haut_maison(etages + 1)] + [q[2] for q in avant if q[0] <= (a + b) / 2 < q[1]]); genre, d = DESSIN[code]; pris = sorted((max(a, v[0]), min(b, v[1])) for v in vitrines if v[0] < b - 0.3 and v[1] > a + 0.3); c = [a]
        for g0, g1 in zip([a] + [q[1] for q in pris], [q[0] for q in pris] + [b]):
            if g1 - g0 >= PLEIN: c += [g0 + 0.25 * (g0 > a), g1 - 0.25 * (g1 < b)]
        c = sorted(set(c + [b]))
        for p0, p1 in zip(c, c[1:]):
            if p1 - p0 > 0.05: m.append((p0, p1, h, max(1, round((h - FC.A.RDC) / FC.A.ETAGE)), genre if any(q[0] < p1 - 0.3 and q[1] > p0 + 0.3 for q in pris) else 'c', d))
    return m


def maison_jaune(cote, sa, sb, L, maisons):
    """T732 : le n° 8, rue Godot-de-Mauroy (`maisons_mauroy`), à sa place parmi celles de `maisons_de`, coupées à ses deux murs mitoyens."""
    if cote != MZ.COTE or not min(sa, sb) < MZ.DEBUT < MZ.FIN < max(sa, sb): return maisons
    a, b = sorted((s - sa) / (sb - sa) * L for s in (MZ.DEBUT, MZ.FIN)); r = [(a, b, MZ.CORNICHE, 4, 'p', 0)]
    for m in maisons: r += [(x, y, *m[2:]) for x, y in ((m[0], min(m[1], a)), (max(m[0], b), m[1])) if y - x > 0.05]
    return sorted(r)


def lanterne(F, s):
    """Luminaire de façade des quatre rues (photos de 2025) : platine au mur, bras droit de 1,5 m, vasque plate éclairée par-dessous. La rue n'a pas de mâts."""
    z = Z_LANTERNE; F.bloc(s - 0.09, s + 0.09, 0.0, 0.06, z - 0.35, z + 0.25, FER, 'fgd'); F.bloc(s - 0.03, s + 0.03, 0.06, 1.5, z, z + 0.06, FER, 'gdb')
    F.bloc(s - 0.27, s + 0.27, 1.3, 1.84, z - 0.12, z - 0.02, FER, 'fgdh'); F.plat(s - 0.24, s + 0.24, 1.33, 1.81, z - 0.125, LAMPE, False, 2.6, lampe=True)


class Boutiques(BL.Boutiques):
    """Les commerces du lieu : un seul maillage texturé pour l'ombre et le soleil (`boutiques_boulevard`), coupé en deux blocs à portée."""
    coupe = None

    def __init__(self, V, O, liste, passage=False, arcades=(), plus=None): super().__init__(V, O, liste, passage, arcades, {**(plus or {}), 'mosaique-abeilles': (PV.pieces()['mosaique-abeilles'][0], 1, 1, None), **NU.images({'mosaique-abeilles', *PV.pieces()})}); self.vus = set()

    def poser(self, g, vides, pierre):
        """Comme au boulevard, sans son rez-de-chaussée à plat ; une boutique sans enseigne (fermée, ou la confiserie) donne sa teinte au panneau des lieux voisins."""
        x0, y0, x1, y1, nx, ny = g; F = BL.Devanture(self.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self); G = BL.Devanture(GM.Etal(self.loin, self.E[-1].O), (x0, y0), (x1, y1), self); en_place = {q[-1] for q in self.places}
        for s0, s1, h, cle in vides:
            b = BO.BOUTIQUES[cle]; self.vus.add(cle)
            if cle in NU.facades: NU.facades[cle](F, s0, s1, h); DO.loin(G, s0, s1, h, NU.loin[cle]); continue
            F.boutique(s0, s1, h, cle, pierre)
            if cle == 'marbre': self.arcs(F, s0, s1, h)
            if cle in ABRIS: self.abri(F, s0, s1, h, *ABRIS[cle])
            if cle == 'rucher': self.seuil(F, s0, s1)
            if cle in en_place and b['terrasse']: self.tables.append((*F.q((s0 + s1) / 2, 0.0, 0)[:2], nx, ny, s1 - s0, b['terrasse']))
            G.pan(s0, s1, 0.0, 2.8, -0.05, (92, 76, 58)); G.pan(s0, s1, 2.8, 3.46, 0.02, b['store'] or (ER.fond_de(b['ens']) if b['ens'] else b['c'])); G.pan(s0, s1, 3.46, h, 0.0, BO.PIERRE if b['pierre'] else b['c'])

    def abri(self, F, s0, s1, H, genre, demi):
        """Au-dessus de la porte d'un hôtel et de son nom, qu'il ne cache pas du trottoir d'en face : marquise de verre, ou auvent de toile à lambrequin."""
        zh = min(getattr(F.R, 'glace', 3.1), H - 0.8); z = zh + min(0.68, H - zh - 0.12) + 0.12; m = (s0 + s1) / 2; a, b = max(s0 + 0.1, m - demi), min(s1 - 0.1, m + demi)
        if genre == 'verre': F.marquise(a, b, z); return
        d1, q, n = 1.3, F.q, max(5, round((b - a) / 0.38) | 1); c = (112, 26, 36)
        for k in range(n):                                                         # bayadère : une laize sur deux claire, la toile et son lambrequin
            u, v, t = a + (b - a) * k / n, a + (b - a) * (k + 1) / n, (c, (232, 222, 198))[k % 2]; F.plat(u, v, 0.05, d1, z + 0.42, t, z1=z + 0.06); F.pan(u, v, z - 0.2, z + 0.06, d1, t)
        F.plat(a, b, 0.05, d1, z + 0.4, teinte(c, 0.8), False, 1.0, z1=z + 0.04)
        for s, g in ((a, -1), (b, 1)): F.E.rel([q(s, 0.05, z + 0.42), q(s, d1, z + 0.06), q(s, d1, z - 0.2)], (F.t[0] * g, F.t[1] * g, 0), c)
        F.E.couverts.append([q(*v, 0)[:2] for v in ((a, 0), (a, d1), (b, d1), (b, 0))])

    def seuil(self, F, s0, s1):
        """La mosaïque d'abeilles du marchand de miel, sur le trottoir devant sa porte (0,85 de la façade)."""
        b, q = BO.BOUTIQUES['rucher'], F.q; m = s0 + 0.2 + (s1 - s0 - 1.7) * b['porte'] + 0.65; x, y = m - 1.05, m + 1.05; u0, u1, v0, v1 = self.uv('mosaique-abeilles', 0, 1, 0, 1); z = SLAB_H + 0.02
        F.E._verser(F.E.rasant, [q(x, 1.2, z), q(y, 1.2, z), q(y, 0.2, z), q(x, 0.2, z)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])

    def arcs(self, F, s0, s1, H):
        """Ancienne confiserie du n° 18 : deux baies en plein cintre dans un placage de marbre gris ; les écoinçons se posent devant les glaces droites."""
        L = s1 - s0; zh = min(3.1, H - 0.8); lp = min(1.3, L * 0.34); i0, i1 = s0 + 0.2, s1 - 0.2; p0 = i0 + (i1 - i0 - lp) * 0.5
        for a, b in ((i0, p0 - 0.1), (p0 + lp + 0.1, i1)):
            w = (b - a) / 2; r = min(w, zh - 1.3); m = (a + b) / 2
            for c in (-1, 1):
                arc = [(m + c * w * math.cos(k * math.pi / 14), zh - r + r * math.sin(k * math.pi / 14)) for k in range(8)]
                for k in range(7): F.E.rel([F.q(m + c * w, 0.07, zh + 0.01), F.q(arc[k][0], 0.07, arc[k][1]), F.q(arc[k + 1][0], 0.07, arc[k + 1][1])], (*F.n, 0), MARBRE)

    def rendre(self, nom, fondu=True):
        M, T_, m = super().rendre(nom, fondu); r = []; absents = sorted({q[-1] for q in self.places} - self.vus)
        if absents: print('commerces sans façade à moins de 2 m (non posés) :', ', '.join(absents))
        for q in M:
            if not q['m'].tri(): continue
            if q['nom'].endswith('-boutiques-ombre') and self.coupe:
                a, b = trancher(q['m'], *self.coupe); r += [dict(q, nom='%s%d' % (q['nom'], i + 1), m=x, portee=PORTEE) for i, x in enumerate((a, b)) if x.tri()]
            else: r.append(q)
        return r, T_, m


def construire(nom, fiche):
    """Constructeur du lieu (`paquet.constructeur`) : la croisée de rues, avec ces boutiques à la place de celles du boulevard (`style.boulevard`)."""
    import brouillon as BR
    import croisee as CR

    class Lieu(CR.Croisee):
        def __init__(self, *a):
            super().__init__(*a); FA = self.FA; nue = FA.rangee; J = self.rl.jeu; self.posees = set(); self.flancs = list(FLANCS)

            def rangee(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes=(0, 0), maisons=None, toit=FC.TOIT):
                """T599 : les maisons de `MAISONS` à la place de celles du relevé sur les fronts des quatre rues, les lanternes de la Ville sur tous."""
                while self.flancs:
                    (xa, ya), (xb, yb), h, d = self.flancs.pop(); u, v = self.rl.lieu(xa, ya), self.rl.lieu(xb, yb); l = math.dist(u, v); n = ((v[1] - u[1]) / l, (u[0] - v[0]) / l)
                    # même sens de parcours que les fronts du relevé, sinon la face tourne le dos à la rue
                    if (x1 - x0) * ny - (y1 - y0) * nx > 0: u, v = v, u
                    garde = FA.vitrines, FA.vides, getattr(FA, 'mur_nu', None); FA.vitrines = []; FA.front(*u, *v, *n, [(0.0, l, h, max(1, round((h - FC.A.RDC) / FC.A.ETAGE)), 'c', d)], FC.TOIT, 7, (0, 0), True); FA.vitrines, FA.vides, FA.mur_nu = garde
                L = math.dist((x0, y0), (x1, y1)); a, b = J(x0, y0), J(x1, y1); cote = rue_de((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) or ('VE' if math.dist(PLACETTE, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) < 2.0 else None); F = None
                for k, (x, y) in enumerate(CONSOLES):
                    s = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L
                    if k in self.posees or not 0.6 < s < L - 0.6 or abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / L > 2.5: continue
                    F = F or BL.Devanture(self.BO.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self.BO); lanterne(F, s); self.posees.add(k)
                if genre != 'N' or relief != 2 or not cote or not maisons or L < 7 and not FA.coin:
                    return nue(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes, maisons, toit)
                sa, sb = (le_long(cote[0], *q)[0] for q in (a, b))
                return FA.front(x0, y0, x1, y1, nx, ny, maison_jaune(cote, sa, sb, L, maisons_de(cote, sa, sb, L, maisons, FA.vitrines)), toit, graine, coupes, True)
            FA.rangee = rangee; pieces = FA.pieces; FA.pieces = lambda T: (pieces(T), MZ.peindre(T)); MZ.VITRINES = lambda: FA.vitrines; FA.cases = (MZ.CASES,)

        def rendre(self):
            garde, BR.BL = BR.BL, sys.modules[__name__]; ton, FR.TONS[1] = FR.TONS[1], PEINT; hotel, BR.MA.HP = BR.MA.HP, MZ
            try: return super().rendre()
            finally: BR.BL = garde; FR.TONS[1] = ton; BR.MA.HP = hotel; print('lanternes posées : %d sur %d' % (len(self.posees), len(CONSOLES)))

        def _matieres(self, mailles, textures, mats, copies):
            # volumes et relief des devantures dans les blocs du mobilier : quatre appels de moins
            F = self.F
            for m in (self.V, self.BO.V):
                if m is not F: n = F.n(); F.idx += [i + n for i in m.idx]; [v.extend(m.a[k]) for k, v in F.a.items()]; m.idx, m.a = [], {k: [] for k in m.a}
            self.BO.coupe = ('y', (self.p.y0 + self.p.y1) / 2); return super()._matieres(mailles, textures, mats, copies)

    f = os.path.join(BR.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    st = fiche['paquet']['style']
    if st['commerces'] != places(st['repere']): raise SystemExit('la fiche ne suit plus la liste des commerces : python3 tools/lieux/commun/boutiques_vignon.py, puis relancer')
    return Lieu(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


if __name__ == '__main__':
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'vignon', 'fiche.json'); d = json.load(open(f, encoding='utf-8')); st = d['paquet']['style']
    st['commerces'] = places(st['repere']); json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); open(f, 'a').write('\n'); print('%d devantures dans %s' % (len(st['commerces']), f))
