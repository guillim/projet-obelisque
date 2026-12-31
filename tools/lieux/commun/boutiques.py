"""Commerces d'une rue (T553) : devantures de bois ou de pierre, vitrines garnies selon le métier (`pieces_vitrine.py`), enseignes (`enseignes_rue.py`), stores,
drapeaux. La fiche dit où : `style.commerces`, [côté -1 ou 1, début, fin, clef], en mètres le long de l'axe, ou (T557, rue qui croise l'axe) [[x, y], longueur, clef],
le milieu de la devanture à moins de 2 m de son mur ; `BOUTIQUES` dit quoi, une ligne par commerce, la même pour toutes les rues. Trois appels en tout : une feuille par côté de la rue (l'ombre, le soleil) et les glaces ; le relief va dans le mobilier du lieu.
Aucun programme de plus : matières de la place (`t38-vitres`, `vcFlat`, `nappe-eau`)."""
import math

import numpy as np
from PIL import Image

import devantures as DV
import enseignes_rue as ER
import grand_magasin as GM
import pieces_vitrine as PV
import vitrines_vides  # noqa: F401  (T571 : ses fonds entrent dans `pieces_vitrine`)
from atlas_magasins import ranger
from facades import RENVOI
from repere import oreilles
from silhouettes import teinte
from zones_outils import VERS_SOLEIL, webp

L_FEUILLE, GAIN, H_ENS, H_ENS_T, COTE_DR = 1024, 1.35, 28, 22, 38                 # feuille ; éclat des vitrines ; texels de haut d'une enseigne propre, d'une simple, d'un drapeau
PROF = {'P': 1.3, 'E': 0.9, 'T': 0.62}                                           # fond des vitrines selon le rang (docs/lieux/commerces.md, « Le tri »)
SOLEIL = (0.62, 0.61, 0.58)                                                      # le côté au soleil reçoit deux fois la lumière de l'autre : ses vitrines blanchissaient
PORTES = 0.6                                                                       # portes du passage couvert, derrière le mur (T571)
PIERRE, BRONZE, SEUIL = (206, 196, 174), (70, 58, 46), (168, 160, 146)


def B(metier, rang, c, ens=None, rang0=0, porte=0.5, pierre=False, store=None, dr=None, bas=0.42, cadre=None, pieces=None, fond=None, bande=None, terrasse=None, faste=False, raye=None, chaises=None, traverse=False):
    """`c` : bois de la devanture ; `rang0` : où elle prend ses pièces et son fond dans son métier ; `porte` : sa place, 0 à 1, None : aucune ; `pierre` : bandeau et
    piles de la maison ; `store` : couleur, le nom passe alors sur le lambrequin ; `dr` : drapeau ; `bas` : hauteur de l'allège ; `terrasse` : rangs de tables ; `faste` : brasserie de 1900 (T557), piles de mosaïque,
    marquise de verre et banc d'huîtres ; `raye` : la seconde couleur d'un store rayé (T931), sa guirlande d'ampoules avec ; `chaises` : les deux couleurs de sa terrasse, sinon rouge et paille ; `traverse` : le bas de son châssis d'acier, celui de la HD."""
    return dict(metier=metier, rang=rang, c=c, ens=ens, rang0=rang0, porte=porte, pierre=pierre, store=store, dr=dr, bas=bas, cadre=cadre or teinte(c, 1.35), pieces=pieces, fond=fond, bande=bande, terrasse=terrasse, faste=faste, raye=raye, chaises=chaises, traverse=traverse)


NOIR, ARDOISE, BLANC, ACIER = (30, 29, 31), (50, 55, 58), (232, 228, 218), (72, 76, 80)
BOUTIQUES = {
    'colonnade': B('cafe', 'E', (96, 48, 36), 'colonnade', store=(186, 46, 40), terrasse=(0.75,)), 'kujtali': B('maille', 'T', (188, 178, 158), 'kujtali', pierre=True, traverse=True, bas=0.2, cadre=ACIER), 'cluzeraie': B('chocolat', 'E', (24, 38, 33), 'cluzeraie', store=(24, 38, 33), pieces=('coffrets', 'macarons')), 'saintcorentin': B('marin', 'E', (92, 62, 42), 'saintcorentin', store=(38, 40, 72)),
    'belleroche': B('optique', 'T', (96, 64, 44), 'belleroche', dr='dr-besicles', cadre=(196, 156, 88)), 'kozeme': B('mode', 'E', (188, 178, 158), 'kozeme', pierre=True, traverse=True, bas=0.12, cadre=ACIER, fond='f-blanc', pieces=('tailleur2', 'manteau2', 'tailleur1')), 'filacier': B('couteaux', 'T', NOIR, 'filacier', dr='dr-couteau', bas=0.6),
    'baleine': B('enfant', 'P', (228, 224, 212), 'baleine', dr='dr-baleine', cadre=(250, 248, 240), fond='f-marine', pieces=('enfant1', 'enfant3', 'enfant2', 'enfant5')), 'ferme1': B('vide', 'T', NOIR, 'travaux', fond='f-kraft'), 'ferme2': B('vide', 'T', (64, 74, 82), fond='f-rideau', bas=0.2, porte=None), 'iksolo': B('enfant', 'T', (214, 212, 206), 'iksolo', store=(238, 236, 230), pieces=('enfant5', 'enfant6', 'enfant2')),
    'jacadabra': B('enfant', 'E', (76, 92, 106), 'jacadabra', 2, pieces=('enfant3', 'enfant6', 'enfant5'), dr='dr-lune'), 'dimanche': B('cafe', 'E', (112, 46, 36), 'dimanche', store=(158, 52, 40), terrasse=(0.75, 2.05)), 'tourmaline': B('montres', 'T', NOIR, 'tourmaline', dr='dr-cadran', bas=0.7, porte=0.8), 'artus': B('calecon', 'P', (126, 34, 34), 'artus', dr='dr-artus', cadre=(224, 196, 150), porte=0.14),
    'vapeur': B('ecran', 'T', (232, 232, 230), 'vapeur', porte=0.8), 'etamine': B('lingerie', 'P', NOIR, 'etamine', dr='dr-noeud', bas=0.25, fond='f-rose', porte=0.86), 'serenade': B('image', 'E', NOIR, 'serenade', bas=0.3, pieces=('drap', 'dessous3', 'dessous1'), fond='f-noir', porte=0.14), 'orchange': B('or', 'T', (40, 50, 96), 'orchange', bas=0.8, porte=0.8),
    'florine': B('mode', 'T', (58, 92, 70), 'florine', 1, store=(46, 84, 62), pieces=('robe3', 'robe1')), 'coronel': B('mode', 'T', (172, 128, 74), 'coronel', 2, cadre=(222, 184, 116)), 'tictac': B('lingerie', 'T', NOIR, 'tictac', 1, fond='f-prune', pieces=('dessous2', 'dessous1', 'soies'), porte=0.2), 'pierrot': B('costume-enfant', 'E', (220, 92, 34), 'pierrot', dr=None, cadre=(248, 176, 84), porte=0.85), 'savonine': B('savon', 'T', NOIR, 'savonine', porte=0.15),
    'gris': B('vide', 'T', (30, 44, 72), 'ouverture', porte=None, fond='f-toits', cadre=(206, 170, 92), bas=0.55), 'louer': B('vide', 'T', (34, 74, 60), 'bientot', fond='f-feuilles', cadre=(214, 190, 130)), 'lainiers': B('mode', 'E', NOIR, 'lainiers', 3, dr='dr-cintre', bas=0.25, fond='f-penderie', pieces=('maille1', 'manteau1', 'robe2', 'tailleur1')), 'marionnette': B('beaute', 'E', (226, 226, 218), 'marionnette', dr='dr-flacon', cadre=(72, 160, 116)), 'epice': B('bain', 'E', (44, 54, 54), 'epice', bas=0.25, porte=0.85),
    'erenie': B('bain', 'E', (236, 234, 228), 'erenie', cadre=NOIR, bas=0.15, fond='f-sable', pieces=('bain3', 'soies', 'bain1', 'bain2')), 'vaudelin': B('bijoux', 'E', (222, 214, 202), 'vaudelin', dr='dr-bague', bas=0.75, fond='f-nuit'), 'carelise': B('chaussures', 'E', (214, 196, 168), 'carelise', store=(222, 144, 118)), 'madurelle': B('rideaux', 'P', (146, 58, 42), 'madurelle', dr='dr-rideau', cadre=(222, 178, 100)),
    'falconetta': B('maille', 'E', (212, 198, 178), 'falconetta', fond='f-plis', bas=0.3), 'christelle': B('mode', 'T', (190, 180, 160), 'christelle', 4, pierre=True, cadre=ACIER, fond='f-sable', pieces=('robe3', 'manteau2', 'robe2')), 'sacocherie': B('sacs', 'E', (234, 226, 214), 'sacocherie', dr='dr-sac', cadre=(120, 112, 104)), 'chaudron': B('cuisine', 'P', ARDOISE, 'chaudron', dr='dr-cocotte', bas=0.5, cadre=(96, 102, 106)),
    'temple': B('cafe', 'E', (40, 36, 34), 'temple', store=(30, 28, 28), terrasse=(0.75, 2.05), cadre=(178, 150, 108), raye=(204, 188, 158), chaises=((38, 36, 36), (204, 188, 158))), 'tisanes': B('the', 'E', (36, 30, 72), 'tisanes', dr='dr-tasse', cadre=(206, 170, 92), porte=0.85), 'marechal': B('hotel', 'T', (56, 50, 48), 'marechal', store=(26, 26, 28), terrasse=(0.75,)), 'embruline': B('mode', 'T', (88, 136, 82), 'embruline', 1, pieces=('robe1',), porte=0.8), 'bolivelle': B('meubles', 'E', (196, 196, 188), 'bolivelle', dr='dr-fauteuil', bas=0.25),
    'celadon': B('hotel', 'T', (232, 230, 220), 'celadon', bas=0.3), 'clairiere': B('bas', 'T', (108, 128, 150), 'clairiere', cadre=(170, 188, 204)), 'clarence': B('mariee', 'P', (228, 224, 216), 'clarence', cadre=(248, 246, 240), bas=0.25, fond='f-nuit'), 'welline': B('mode', 'T', (238, 236, 230), 'welline', 5, fond='f-blanc', pieces=('manteau2', 'manteau1')), 'helice': B('coiffure', 'T', (238, 240, 238), 'helice', cadre=(64, 178, 176)), 'natalune': B('bebe', 'E', (240, 238, 230), 'natalune', cadre=(250, 248, 242), porte=0.85),
    'edensquare': B('homme', 'E', (36, 41, 48), 'edensquare', dr='dr-cintre', cadre=(92, 100, 110)), 'cafelin': B('homme', 'T', (36, 40, 56), 'cafelin', 2, fond='f-plis', pieces=('chemise1', 'chemise3', 'chemise2')),
    # rue du Havre et abords de la gare (T557)
    'banque': B('banque', 'T', (26, 25, 27), 'banque', porte=0.86, bas=0.3), 'isaure': B('maille', 'T', (236, 232, 224), 'isaure', cadre=NOIR, bas=0.3, fond='f-sable', porte=0.15), 'helmia': B('bazar', 'P', (30, 27, 29), 'helmia', pierre=True, cadre=(38, 34, 36), dr='dr-panier', bas=0.2, porte=0.4), 'marceau': B('chaussures', 'T', (112, 106, 98), 'marceau', cadre=(214, 206, 190), fond='f-noir', bas=0.35, porte=0.9),
    'paulino': B('pain', 'E', NOIR, 'paulino', store=(24, 22, 22), cadre=(176, 138, 84), porte=0.8, pieces=('pains', 'macarons', 'comptoir')), 'carolombe': B('mode', 'E', (27, 27, 28), 'carolombe', 2, bas=0.2, fond='f-blanc', cadre=(120, 120, 120), pieces=('tailleur1', 'robe1', 'manteau1', 'maille1', 'robe3')), 'calendule': B('mode', 'T', (206, 200, 188), 'calendule', bas=0.25, fond='f-sable', pieces=('maille2', 'robe2'), porte=0.85),
    'morganelle': B('mode', 'E', (132, 128, 117), 'morganelle', bas=0.15, fond='f-noir', cadre=(70, 68, 64), pieces=('robe2', 'manteau2', 'tailleur2')), 'mandarine': B('telephones', 'E', (24, 23, 25), 'mandarine', pierre=True, cadre=(28, 27, 29), dr='dr-quartier', bas=0.25, porte=0.42), 'lynx': B('bazar', 'P', (226, 218, 202), 'lynx', dr='dr-lynx', cadre=(34, 46, 46), bas=0.25, pieces=('papiers', 'piles1', 'piles2'), porte=0.24),
    'croquignole': B('beignets', 'P', (30, 40, 36), 'croquignole', pierre=True, cadre=(30, 40, 36), dr=None, bas=0.35, porte=0.9), 'frenac': B('culture', 'P', (30, 28, 30), 'frenac', pierre=True, cadre=(40, 38, 40), dr='dr-livre', bas=0.25), 'frenac2': B('culture', 'E', (30, 28, 30), 'frenac', pierre=True, cadre=(40, 38, 40), bas=0.25, porte=0.8, pieces=('casques', 'livres2', 'livres1')), 'geodix': B('chaussures', 'T', (74, 68, 70), 'geodix', cadre=(150, 146, 144), fond='f-sable', bas=0.3),
    'marteau': B('bottines', 'T', (30, 28, 28), 'marteau', cadre=(210, 176, 60), bas=0.4, porte=0.15), 'flambelle': B('tables', 'T', (60, 38, 30), 'flambelle', pieces=('table2', 'comptoir')), 'marquis': B('grill', 'P', (74, 44, 34), 'marquis', pierre=True, cadre=(66, 44, 36), dr='dr-burger', bas=0.4, porte=0.14), 'buffet': B('cafe', 'E', (120, 52, 34), 'buffet', store=(190, 78, 46), terrasse=(0.75,), cadre=(206, 160, 92), pieces=('comptoir', 'table1')),
    'broche': B('rotisserie', 'T', (34, 28, 28), 'broche', cadre=(196, 100, 52), porte=0.85), 'banque2': B('banque', 'T', (222, 216, 204), 'banque2', pierre=True, cadre=(206, 48, 44), bas=0.7, porte=0.2), 'alencon': B('tables', 'E', (156, 42, 36), 'alencon', cadre=(226, 178, 96), porte=0.5, pieces=('table1',)), 'okili': B('enfant', 'T', (110, 176, 70), 'okili', cadre=BLANC, pieces=('enfant5', 'enfant2')),
    'crousti': B('grill', 'T', (120, 24, 32), 'crousti', store=(146, 26, 34), cadre=(236, 230, 222), pieces=('table2', 'hamburger'), porte=0.85), 'morillard': B('brasserie', 'P', (84, 24, 34), 'morillard', cadre=(214, 168, 86), bas=0.55, porte=0.62, faste=True), 'starbrick': B('cafe', 'E', (34, 62, 50), 'starbrick', cadre=(190, 170, 132), pieces=('fauteuil', 'comptoir')),
    # sous les arcades de l'hôtel : le verre et la salle sont ceux de vitrage.py, il n'y a ici que le store ou le panneau, une fois par arcade
    'verres': B('vide', 'T', NOIR, 'verres', store=(40, 50, 104), pieces=()), 'quai': B('vide', 'T', NOIR, 'quai', store=(66, 66, 70), pieces=()), 'pharmacie': B('vide', 'T', (228, 232, 228), 'pharmacie', dr='dr-croix', pieces=()), 'painjour': B('vide', 'T', (188, 148, 104), 'painjour', pieces=())}


# T622 : rue d'Amsterdam, dans l'ordre du relevé (docs/lieux/commerces.md, « amsterdam »)
BOUTIQUES.update({
    'am-neustrie': B('hotel', 'T', (104, 34, 40), 'am-neustrie', store=(104, 34, 40)),
    'am-courrier': B('banque', 'T', (222, 204, 132), 'am-courrier', bas=0.5),
    'am-joujou': B('bazar', 'P', (196, 40, 44), 'am-joujou'),
    'am-burelio': B('vide', 'T', (72, 76, 80), 'am-burelio', fond='f-rideau', bas=0.2),
    'am-caraque': B('cafe', 'E', (116, 34, 32), 'am-caraque', store=(186, 40, 40)),
    'am-estuaire': B('hotel', 'E', (200, 190, 168), 'am-estuaire', pierre=True, bas=0.3, cadre=(60, 52, 44)),
    'am-brochecoin': B('grill', 'T', (150, 40, 30), 'am-brochecoin'),
    'am-ouche': B('hotel', 'T', (36, 70, 52), 'am-ouche', store=(36, 70, 52)),
    'am-valleuses': B('hotel', 'T', (30, 40, 78), 'am-valleuses', store=(30, 40, 78)),
    'am-fredon': B('brasserie', 'E', (26, 25, 27), 'am-fredon', store=(170, 34, 34)),
    'am-passepartout': B('hotel', 'T', (26, 25, 27), 'am-passepartout', bas=0.3),
    'am-marlowe': B('hotel', 'T', (58, 62, 66), 'am-marlowe', bas=0.3),
    'am-lame': B('brasserie', 'P', (26, 25, 27), 'am-lame', store=(30, 29, 31)),
    'am-milet': B('tables', 'T', (40, 90, 130), 'am-milet'),
    'am-dupotager': B('vide', 'T', (60, 84, 60), 'am-dupotager', fond='f-feuilles'),
    'am-grandoptique': B('optique', 'E', (36, 60, 110), 'am-grandoptique', dr='dr-besicles'),
    'am-perrault': B('vide', 'T', (228, 228, 222), 'am-perrault', fond='f-kraft'),
    'am-cabourg': B('hotel', 'T', (40, 60, 120), 'am-cabourg', store=(40, 60, 120)),
    'am-extreme': B('mode', 'T', (26, 25, 27), 'am-extreme'),
    'am-destock': B('bazar', 'E', (236, 208, 40), 'am-destock'),
    'am-sante': B('vide', 'T', (232, 236, 232), 'am-sante', fond='f-rideau'),
    'am-prisme': B('optique', 'E', (24, 70, 150), 'am-prisme'),
    'am-quille': B('the', 'T', (88, 30, 40), 'am-quille'),
    'am-pixelou': B('telephones', 'T', (28, 28, 30), 'am-pixelou'),
    'am-malina': B('coiffure', 'T', (150, 60, 100), 'am-malina'),
    'am-nika': B('optique', 'T', (220, 216, 204), 'am-nika'),
    'am-poucinet': B('enfant', 'E', (200, 190, 168), 'am-poucinet', pierre=True, cadre=(60, 52, 44)),
    'am-singes': B('pain', 'E', (150, 196, 214), 'am-singes'),
    'am-griffes': B('mode', 'T', (40, 40, 44), 'am-griffes'),
    'am-griffes2': B('mode', 'T', (40, 40, 44), 'am-griffes2'),
    'am-reserve': B('mode', 'T', (200, 40, 60), 'am-reserve'),
    'am-seigle': B('pain', 'T', (120, 84, 48), 'am-seigle'),
    'am-leonce': B('tables', 'E', (30, 58, 50), 'am-leonce', store=(30, 58, 50)),
    'am-marquisam': B('grill', 'E', (60, 30, 24), 'marquis', dr='dr-burger'),
    'am-okiliam': B('enfant', 'E', (232, 232, 226), 'okili'),
    'am-grignoter': B('tables', 'T', (120, 24, 40), 'am-grignoter'),
    'am-pecule': B('vide', 'T', (200, 30, 36), 'am-pecule', fond='f-toits'),
    'am-marche': B('bazar', 'E', (40, 110, 60), 'am-marche', store=(40, 110, 60)),
    'am-vapeurs': B('ecran', 'T', (26, 25, 27), 'am-vapeurs'),
    'am-vizir': B('grill', 'E', (170, 34, 30), 'am-vizir'),
    'am-pharma': B('beaute', 'T', (228, 232, 228), 'pharmacie', dr='dr-croix'),
    'am-pharma2': B('beaute', 'T', (228, 232, 228), 'am-pharma2', dr='dr-croix'),
    'am-miche': B('pain', 'E', (176, 128, 60), 'am-miche', store=(176, 128, 60)),
    'am-cadets': B('tables', 'T', (34, 36, 40), 'am-cadets'),
    'am-jadeline': B('tables', 'E', (150, 30, 30), 'am-jadeline'),
    'am-audition': B('vide', 'T', (30, 80, 150), 'am-audition', fond='f-rideau'),
    'am-optcont': B('optique', 'T', (30, 80, 150), 'am-optcont'),
    'am-axe': B('hotel', 'E', (26, 25, 27), 'am-axe', bas=0.3),
    'am-silvio': B('coiffure', 'E', (180, 30, 36), 'am-silvio'),
    'am-lunettes': B('optique', 'T', (60, 62, 66), 'am-lunettes'),
    'am-poke': B('tables', 'T', (240, 150, 120), 'am-poke'),
    'am-citadin': B('cafe', 'E', (60, 44, 36), 'am-citadin', store=(60, 44, 36)),
    'am-fricassou': B('rotisserie', 'T', (222, 186, 76), 'am-fricassou'),
    'am-berlingot': B('chocolat', 'T', (230, 150, 170), 'am-berlingot'),
    'am-passepied': B('tables', 'E', (30, 50, 90), 'am-passepied', store=(30, 50, 90)),
    'am-rabais': B('bazar', 'T', (220, 30, 30), 'am-rabais'),
    'am-bol': B('tables', 'T', (60, 150, 130), 'am-bol'),
    'am-complet': B('homme', 'E', (28, 52, 40), 'am-complet'),
    'am-potager': B('vide', 'E', (50, 90, 60), 'am-potager', store=(40, 70, 140), fond='f-feuilles'),
    'am-oswald': B('homme', 'T', (70, 50, 40), 'am-oswald'),
    'am-carats': B('bijoux', 'T', (26, 25, 27), 'am-carats', bas=0.75),
    'am-cordonnier': B('chaussures', 'T', (120, 40, 36), 'am-cordonnier'),
    'am-bouchon': B('cafe', 'E', (130, 30, 30), 'am-bouchon', store=(160, 36, 36)),
    'am-quatre': B('cafe', 'E', (30, 29, 31), 'am-quatre', store=(30, 29, 31)),
})
def garnir(b):
    """(fond, sol, joues, pièces) d'une boutique : les siennes, sinon celles de son métier à partir de son rang."""
    fonds, sol, mur, P = PV.METIERS[b['metier']]; P = P if b['pieces'] is None else b['pieces']; k = b['rang0'] % max(1, len(P)); return b['fond'] or fonds[b['rang0'] % len(fonds)], sol, mur, [*P[k:], *P[:k]]


def rayures(L, l):
    """T931 : les bandes d'un store rayé de `L` mètres, noires aux deux bouts, et celles que couvre le cartouche du nom, large de `l` : (combien, première, après la dernière, de, à)."""
    n = max(3, round(L / 0.5) // 2 * 2 + 1); w = L / n; k = math.ceil((l + 0.05) / w); k += 1 - k % 2; i = (n - k) // 2; return n, i, i + k, w * i, w * (i + k)
def ampoules(L, pas=0.5):
    """T931 : la guirlande qui pend sous un lambrequin : [(s, combien plus bas)], en festons de quatre ampoules."""
    n = round(L / pas); return [(L * (k + 0.5) / n, 0.03 + 0.09 * math.sin(math.pi * (k % 4 + 0.5) / 4)) for k in range(n)]


def partage(b, s0, s1, H, glace):
    """Où sont les piles, la porte et les glaces d'une boutique (T995 : lu aussi par `pres_auto.py`) : haut des glaces, hauteur et haut du bandeau, avancée des
    boiseries, largeur de la porte, bords intérieurs des piles, début de la porte, [(début, fin)] des vitrines ; aucune glace de plus de 3,2 m."""
    zh = min(glace, H - 0.8); hf = min(0.68, H - zh - 0.12); av = 0.02 if b['pierre'] else 0.1; pile = 0.5 if b['faste'] else 0.34 if b['pierre'] else 0.2
    lp = min(1.3, (s1 - s0) * 0.34) if b['porte'] is not None else 0.0; i0, i1 = s0 + pile, s1 - pile; p0 = i0 + (i1 - i0 - lp) * (b['porte'] or 0.0); p0 = i0 if p0 - i0 < 0.75 else i1 - lp if i1 - lp - p0 < 0.75 else p0
    vides = [(i0, p0 - 0.1), (p0 + lp + 0.1, i1)] if lp else [(i0, i1)]
    return zh, hf, zh + hf, av, lp, i0, i1, p0, [(max(i0, x), min(i1, y)) for x, y in vides if y - x > 0.5]


class Devanture(GM.Front):
    """Un front vu de dehors, sur la feuille des boutiques."""
    def __init__(self, E, a, b, R, jour=None): super().__init__(E, a, b); self.R, self.jour = R, jour or self.n      # `jour` : la normale que voit la lumière (facade_gare.py, `Rasant`)

    def mur(self, s0, s1, z0, z1, d, nom, u=(0, 1), v=(0, 1)):
        a, b, c, e = self.R.uv(nom, *u, *v); self.E._verser(self.E.rasant, [self.q(s0, d, z0), self.q(s1, d, z0), self.q(s1, d, z1), self.q(s0, d, z1)], (*self.jour, 0), None, uv=[(a, c), (b, c), (b, e), (a, e)])

    def carte(self, nom, s, d, z, ech=1.0, sens=1):
        T, C, l, h = self.R.coins[nom]; M = self.E.rasant; n0 = M.n(); u0, u1, v0, v1 = self.R.uv(nom, 0, 1, 0, 1)
        for a, b in C: x, y, w = self.q(s + (a - 0.5) * l * ech * sens, d, z + b * h * ech); M.a['position'] += [x, w, -y]; M.a['normal'] += [self.n[0], 0.0, -self.n[1]]; M.a['uv'] += [u0 + (u1 - u0) * a, v0 + (v1 - v0) * b]; M.a['aFen'] += GM.NOIR
        for t in T: M.idx += [n0 + i for i in (t if sens > 0 else t[::-1])]

    # ---------------------------------------------------------------- une boutique
    def boite(self, a, b, z0, z1, prof, fond, sol, mur):
        """La pièce derrière la glace : fond peint, sol, plafond à rampe, joues ; rien ne s'ouvre entre son plafond et le bandeau."""
        q, l = self.q, b - a; n = max(1, round(l / 3.4)); w = l / n
        for k in range(n): m = min(1.0, w / 3.5) / 2; c = 0.5 + (0.5 - m) * (-1) ** (k + int(a)); self.mur(a + w * k, a + w * (k + 1), z0, z1, -prof, fond, (c - m, c + m), (0, min(1, (z1 - z0) / 2.3)))
        self.E.rel([q(a, -prof, z0), q(b, -prof, z0), q(b, 0.06, z0), q(a, 0.06, z0)], (0, 0, 1), sol, (0.7, 0.7, 1.0, 1.0), lampe=True); self.plat(a, b, -prof, 0.06, z1, (246, 238, 222), False, 1.1, lampe=True)
        for x, g in ((a, 1), (b, -1)): self.E.rel([q(x, -prof, z0), q(x, 0.06, z0), q(x, 0.06, z1), q(x, -prof, z1)], (self.t[0] * g, self.t[1] * g, 0), mur, (0.56, 0.92, 0.92, 0.56), lampe=True)
        self.plat(a + l * 0.06, b - l * 0.06, -prof * 0.4, -prof * 0.4 + 0.08, z1 - 0.015, DV.BLANC, False, 4.5, lampe=True)

    aere = 1.0                                                                             # au-delà de 1, une vitrine de luxe : peu de pièces, un seul rang

    def etaler(self, a, b, z, prof, P, rang, k0):
        """Les pièces côte à côte, à leur largeur, sur deux profondeurs ; une vitrine de rang P en a un second rang, au fond."""
        if not P: return k0
        rangs = [(-min(0.3, prof * 0.42), 1.0, 0.0)] + ([(-0.86, 0.94, 0.5)] if rang == 'P' and b - a > 2.0 and self.aere == 1.0 else [])
        for d, e, dec in rangs:
            L, x = [], 0.0; serre = (1.12 if rang == 'T' else 0.98 if dec == 0.0 else 1.25) * self.aere
            while True:
                n = P[(k0 + len(L)) % len(P)]; l = self.R.coins[n][2] * e
                if x + l > b - a - 0.06: break
                L.append((n, x + l / 2, l)); x += l * serre
            if not L and dec == 0.0: n = P[k0 % len(P)]; k = min(1.0, (b - a - 0.08) / self.R.coins[n][2]); self.carte(n, (a + b) / 2, d, z, k); k0 += 1; continue
            if not L: continue
            jeu = (b - a - (L[-1][1] + L[-1][2] / 2)) / (len(L) + (0 if dec else 1))
            for i, (n, x, l) in enumerate(L): self.carte(n, min(b - l / 2 - 0.02, a + x + jeu * (i + (0.5 if dec else 1))), d - (0.16 if i % 2 and prof > 0.7 else 0.0), z, e, 1 if (i + k0) % 3 else -1)
            k0 += len(L)
        return k0

    def porte(self, a, b, zh, c, fond, sol, mur):
        """Porte vitrée 26 cm derrière le bandeau : on voit la boutique au travers."""
        d = -0.26; ha = min(2.3, zh - 0.25); q = self.q; self.mur(a, b, 0.05, zh, getattr(self.R, 'dos_porte', -0.7), fond, (0.3, 0.3 + (b - a) / 3.5), (0, 1)); self.plat(a, b, -0.7, 0.1, 0.05, SEUIL); self.plat(a, b, -0.7, 0.06, zh, (246, 238, 222), False, 1.0, lampe=True)
        for x, g in ((a, 1), (b, -1)): self.joue(x, -0.7, 0.1, 0.0, zh, c, g, 0.9)
        for x0, x1, z0, z1 in ((a, a + 0.09, 0.05, ha), (b - 0.09, b, 0.05, ha), (a + 0.09, b - 0.09, 0.05, 0.3), (a, b, ha, ha + 0.1)): self.pan(x0, x1, z0, z1, d, teinte(c, 1.12))
        self.pan(b - 0.2, b - 0.17, 0.9, 1.45, d + 0.05, GM.OR); self.verre(a, b, 0.3, zh, d - 0.02, False)

    def verre(self, a, b, z0, z1, d=0.0, deux=True, prof=0.9):
        u = ((a + b) * 0.155) % 0.5
        for e, uv in (((max(-0.75, -prof + 0.1), (u, u + 0.5, 0.02, 0.48)),) if deux else ()) + ((d, (0.01, 0.99, 0.51, 0.99)),): self.E.verre.face([self.q(a, e, z0), self.q(b, e, z0), self.q(b, e, z1), self.q(a, e, z1)], (*self.n, 0), uv=[(uv[0], uv[2]), (uv[1], uv[2]), (uv[1], uv[3]), (uv[0], uv[3])])

    def boutique(self, s0, s1, H, cle, pierre):
        """Une boutique entre `s0` et `s1`, sous l'entablement de la maison à `H` ; `pierre(a, b, z0, z1)` : le mur de la maison."""
        b = BOUTIQUES[cle]; L = s1 - s0; c, cadre, rang = b['c'], b['cadre'], b['rang']; fond, sol, mur, P = garnir(b); prof, zs = PROF[rang], b['bas']
        zh, hf, zf, av, lp, i0, i1, p0, vides = partage(b, s0, s1, H, getattr(self.R, 'glace', 3.1))
        piles = [(s0, i0), (i1, s1)] + ([(x, x + 0.1) for x in (p0 - 0.1, p0 + lp) if i0 < x < i1 - 0.05] if lp else [])
        if lp: self.porte(p0, p0 + lp, zh, c if not b['pierre'] else cadre, fond, sol, mur)
        k0 = 0
        for x, y in vides:
            n = max(1, math.ceil((y - x) / 3.2)); self.pan(x, y, 0.0, zs, av - 0.02, c if not b['pierre'] else teinte(PIERRE, 0.9)); self.plat(x, y, 0.0, av - 0.02, zs, cadre); self.boite(x, y, zs, zh, prof, fond, sol, mur); self.verre(x, y, zs, zh, 0.0, rang != 'T', prof)
            if not b['pierre'] and zs > 0.35: self.pan(x + 0.12, y - 0.12, 0.1, zs - 0.07, av - 0.005, teinte(c, 1.22))
            for k in range(n + 1): m = x + (y - x) * k / n; self.pan(max(x, m - 0.035), min(y, m + 0.035), zs, zh, 0.04, cadre)
            if b['traverse']: self.pan(x, y, zs, zs + 0.055, 0.042, cadre)
            self.pan(x, y, zh - 0.06, zh, 0.045, cadre); [self.joue(m, -0.02, av, zs, zh, c, g, 0.8) for m, g in ((x, 1), (y, -1))]; k0 = self.etaler(x, y, zs, prof, P, rang, k0)
        for x, y in piles:
            if b['pierre'] and y - x > 0.2: pierre(x, y, 0.0, zh)
            else: self.pan(x, y, 0.0, zh, av, c)
            if b['faste'] and y - x > 0.15: self.mur(x + 0.02, y - 0.02, 0.62, zh - 0.05, av + 0.012, 'f-mosaique', (0.02, 0.02 + (y - x) / 3.5), (0.02, 0.98))
            elif rang != 'T' and not b['pierre'] and y - x > 0.15: self.pan(x + 0.05, y - 0.05, 0.5, zh - 0.12, av + 0.015, cadre); self.pan(x + 0.075, y - 0.075, 0.53, zh - 0.15, av + 0.028, c)
        for x, g in ((s0, -1), (s1, 1)): self.joue(x, -0.03, av, 0.0, zh, c if not b['pierre'] else PIERRE, g); self.joue(x, -0.03, 0.05, zf, H, c if not b['pierre'] else PIERRE, g)      # sans ces retours, un filet noir en pointillé longeait chaque devanture
        # --- bandeau, enseigne, corniche ; au-dessus, bois ou pierre jusqu'à l'entablement
        ens = b['ens']; db = 0.14; self.plat(s0, s1, 0.0, db, zh, teinte(c, 0.7), False)
        for x, g in ((s0, -1), (s1, 1)): self.joue(x, 0.0, db, zh, zf, c, g)
        if ens and not b['store']: l = self.R.large(cle, L, hf); self.noms(s0, s1, zh, zf, db, ens, l, 2 if L > 15 else 1)
        else: self.pan(s0, s1, zh, zf, db, c if not b['pierre'] else PIERRE)
        self.bloc(s0, s1, 0.0, 0.24, zf, zf + 0.09, teinte(c, 1.15) if not b['pierre'] else PIERRE, 'fhbgd' if getattr(self.R, 'flancs', False) else 'fhb')      # T934, `style.flancs` : les bouts de la corniche ; ouverts, le ciel s'y voyait en triangle bleu
        if H - zf > 0.12:
            if b['pierre'] or H - zf > 1.0: pierre(s0, s1, zf + 0.09, H)
            else: self.pan(s0, s1, zf + 0.09, H, 0.05, c)
        if b['store']: self.store(s0 + 0.05, s1 - 0.05, zf - 0.04, cle, (b['terrasse'] or (0.45,))[-1] + 0.75)
        if b['dr']: self.drapeau(s0 + 0.32 if self.n[0] > 0 else s1 - 0.32, zh + 0.02, b['dr'])
        if b['faste']: self.marquise(s0, s1, zf + 0.12); self.huitres(p0 - 3.6, p0 - 0.5, c)

    def marquise(self, s0, s1, z):
        """Marquise de verre sur fers en éventail, au-dessus du nom : vue du trottoir, elle ne le cache pas."""
        n = max(2, round((s1 - s0) / 1.3)); w = (s1 - s0) / n; q = self.q; d1 = 1.35; h = 0.3
        for haut, c, k in ((True, (150, 176, 172), 1.0), (False, (206, 222, 206), 1.0)): self.plat(s0, s1, 0.06, d1, z + h - 0.02 * (not haut), c, haut, k, z1=z - 0.02 * (not haut), lampe=not haut)
        self.pan(s0, s1, z - 0.05, z + 0.04, d1, GM.OR); self.pan(s0, s1, z - 0.13, z - 0.05, d1 - 0.01, (40, 74, 62))
        for k in range(n + 1):
            s = min(s1 - 0.03, max(s0 + 0.03, s0 + w * k)); self.E.rel([q(s - 0.03, 0.06, z + h + 0.03), q(s + 0.03, 0.06, z + h + 0.03), q(s + 0.03, d1, z + 0.03), q(s - 0.03, d1, z + 0.03)], (0, 0, 1), (40, 74, 62))
            if k < n: a = s0 + w * (k + 0.5); self.E.rel([q(a - w * 0.42, d1 + 0.01, z - 0.13), q(a + w * 0.42, d1 + 0.01, z - 0.13), q(a + w * 0.2, d1 + 0.01, z - 0.27), q(a - w * 0.2, d1 + 0.01, z - 0.27)], (*self.n, 0), ((196, 148, 62), (58, 132, 124))[k % 2])
        self.E.couverts.append([q(*v, 0)[:2] for v in ((s0, 0), (s0, d1), (s1, d1), (s1, 0))])

    def huitres(self, s0, s1, c):
        """Banc d'huîtres devant la glace : coffre à carreaux blancs et bleus, glace pilée en pente, bâche rayée au-dessus."""
        d0, d1 = 0.35, 1.15; q = self.q; n = 8; w = (s1 - s0) / n; self.bloc(s0, s1, d0, d1, 0.0, 0.78, (236, 236, 230), 'fgd')
        for k in range(0, n, 2): self.pan(s0 + w * k, s0 + w * (k + 1), 0.1, 0.72, d1 + 0.006, (52, 94, 142))
        a, b, u, v = self.R.uv('f-mer', 0.0, 0.92, 0.0, 0.45); self.E._verser(self.E.rasant, [q(s0, d1, 0.79), q(s1, d1, 0.79), q(s1, d0, 1.12), q(s0, d0, 1.12)], (*self.jour, 0), None, uv=[(a, u), (b, u), (b, v), (a, v)])
        for s, g in ((s0, -1), (s1, 1)): self.E.rel([q(s, d0, 0.78), q(s, d1, 0.78), q(s, d0, 1.12)], (self.t[0] * g, self.t[1] * g, 0), (226, 226, 220))
        self.bancs = getattr(self, 'bancs', []) + [(s0, s1, d0, d1)]

    def noms(self, s0, s1, z0, z1, d, ens, l, n=1):
        """Le nom `n` fois le long d'un bandeau, et le fond de l'enseigne tiré entre : ni raccord de ton, ni nom coupé."""
        w = (s1 - s0) / n
        for k in range(n):
            a, b = s0 + w * k, s0 + w * (k + 1); m = (a + b) / 2; [self.mur(x, y, z0, z1, d, 'ens-' + ens, u) for x, y, u in ((a, m - l / 2, (0.0, 0.003)), (m - l / 2, m + l / 2, (0, 1)), (m + l / 2, b, (0.997, 1.0))) if y - x > 0.01]

    def store(self, s0, s1, z0, cle, d1):
        """Banne de toile en pente et son lambrequin, qui porte le nom ; jamais plus bas que 2,75 m."""
        b = BOUTIQUES[cle]; c = b['store']; h = 0.44; z1 = max(2.75 + h, z0 - 0.16 - 0.24 * d1); d0 = 0.15; l = min(self.R.prop(cle) * h, s1 - s0 - 0.1); q = self.q; z0 = max(z0, z1 + 0.12)
        N, i0, i1, m0, m1 = rayures(s1 - s0, l) if b['raye'] else (1, 0, 1, 0.0, s1 - s0); w = (s1 - s0) / N
        for i in range(N):
            e = b['raye'] if i % 2 else c; self.plat(s0 + w * i, s0 + w * (i + 1), d0, d1, z0, e, z1=z1)
            if not i0 <= i < i1: self.pan(s0 + w * i, s0 + w * (i + 1), z1 - h, z1, d1, e)
        self.plat(s0, s1, d0, d1, z0 - 0.02, teinte(c, 0.9), False, 1.1, z1=z1 - 0.02); self.E.rel([q(s0, d1 - 0.01, z1 - h), q(s1, d1 - 0.01, z1 - h), q(s1, d1 - 0.01, z1), q(s0, d1 - 0.01, z1)], (-self.n[0], -self.n[1], 0), teinte(c, 0.8))
        self.noms(s0 + m0, s0 + m1, z1 - h, z1, d1, b['ens'], l); n = max(1, round((s1 - s0) / 1.6)) if b['terrasse'] else 0
        for k in range(n): m = s0 + (s1 - s0) * (k + 0.5) / n; self.plat(m - 0.05, m + 0.05, d1 - 0.35, d1 - 0.25, z1 + 0.0, DV.BLANC, False, 5.0, lampe=True)
        for s, z in ampoules(s1 - s0) if b['raye'] else (): self.pan(s0 + s - 0.035, s0 + s + 0.035, z1 - h - z - 0.07, z1 - h - z, d1 + 0.03, DV.BLANC, 3.0, lampe=True)
        for s, g in ((s0, -1), (s1, 1)): self.E.rel([q(s, d0, z0), q(s, d1, z1), q(s, d1, z1 - h)], (self.t[0] * g, self.t[1] * g, 0), c)
        self.E.couverts.append([self.q(*v, 0)[:2] for v in ((s0, 0), (s0, d1), (s1, d1), (s1, 0))])

    def drapeau(self, s, z, nom, h=0.6):
        """Enseigne en drapeau, à lire du trottoir quand un arbre cache le bandeau."""
        d0, d1 = 0.24, 0.24 + h; z = max(z, 2.95)
        for g in (1, -1): x, y = (d1, d0) if g > 0 else (d0, d1); a, b, c, e = self.R.uv(nom, 0, 1, 0, 1); q = self.q; self.E._verser(self.E.rasant, [q(s + g * 0.03, x, z), q(s + g * 0.03, y, z), q(s + g * 0.03, y, z + h), q(s + g * 0.03, x, z + h)], (self.t[0] * g, self.t[1] * g, 0), None, uv=[(a, c), (b, c), (b, e), (a, e)])
        self.pan(s - 0.03, s + 0.03, z, z + h, d1, BRONZE); self.bloc(s - 0.02, s + 0.02, 0.1, d1, z + h, z + h + 0.04, BRONZE, 'gdb')


class Boutiques:
    """Tous les commerces d'un lieu : la feuille qu'ils partagent, puis chacun posé sur le front qui le porte. `plus` : {nom: (image, 1, 1, None)}, d'autres images de la feuille."""
    def __init__(self, V, O, liste, passage=False, arcades=(), plus=None):
        self.liste = [tuple(q) for q in liste if len(q) == 4]; self.places = [tuple(q) for q in liste if len(q) == 3]; self.chaises = {}; self.tables, self.etals = [], []; self.V = V; self.E = {g: GM.Etal(V, O) for g in (-1, 1)}; self.E[1].verre = self.E[-1].verre; T = dict(plus or {}); toutes = PV.pieces()
        for a, b, cle in [q[1:] for q in self.liste] + [(0.0, L, cle) for _, L, cle in self.places] + [(0.0, 3.5, cle) for cle in arcades]:
            q = BOUTIQUES[cle]; fond, _, _, P = garnir(q)
            for n in [fond, *P, *(('f-mosaique', 'f-mer') if q['faste'] else ())] if cle not in arcades else (): T[n] = toutes[n]
            if q['dr']: T[q['dr']] = np.asarray(ER.drapeau(q['dr'], COTE_DR)), 0.6, 0.6, None
            if q['ens']: h = H_ENS if q['rang'] != 'T' else H_ENS_T; T['ens-' + q['ens']] = np.asarray(ER.peindre(q['ens'], h, round(h * self.rapport(cle, a, b)))), 1, 1, None
        if passage: T['guirlande'] = toutes['guirlande']; T.update({n: toutes[n] for n in ('f-galerie', 'f-rayons', 'f-livres', 'f-beignets')}); T['ens-passage'] = np.asarray(ER.peindre('passage', 30, 400)), 1, 1, None
        # 2 texels de bord recopiés, 5 aux deux bouts d'une enseigne : de loin, un carreau prenait la couleur de son voisin, et le fond tiré jusqu'aux piles se rayait
        self.images = {n: (np.pad(q[0], ((2, 2), (b, b), (0, 0)), 'edge') if q[3] is None else q[0], (b, 2) if q[3] is None else (0, 0)) for n, q in T.items() for b in (5 if n[:4] == 'ens-' else 2,)}; self.coins = {n: (oreilles(q[3]), q[3], q[1], q[2]) for n, q in T.items() if q[3]}; self.h = 256
        while True:
            try: self.cases = ranger({'|' + n: (a.shape[1], a.shape[0]) for n, (a, _) in self.images.items()}, L_FEUILLE, self.h); break
            except ValueError: self.h += 16

    @staticmethod
    def prop(cle): return ER.prop(BOUTIQUES[cle]['ens'])

    def rapport(self, cle, a, b):
        """Largeur sur hauteur de l'enseigne peinte, pour un commerce long de `b - a`."""
        return min(self.prop(cle), (b - a - self.marge(cle)) / (0.44 if BOUTIQUES[cle]['store'] else 0.62))

    def large(self, cle, L, hf): return min(self.prop(cle) * hf, L - self.marge(cle))

    @staticmethod
    def marge(cle): return 1.1 if BOUTIQUES[cle]['dr'] else 0.3                     # le drapeau pend à côté du nom, jamais devant

    def uv(self, nom, a, b, c, d):
        x, y, w, h = self.cases['|' + nom]; (g, k) = self.images[nom][1]; x, y, w, h = x + g, y + k, w - 2 * g, h - 2 * k; u = lambda k: (x + 0.5 + (w - 1) * k) / L_FEUILLE; v = lambda k: 1 - (y + h - 0.5 - (h - 1) * k) / self.h; return u(a), u(b), v(c), v(d)

    def sur(self, x0, y0, x1, y1, nx, ny):
        """Les boutiques du front : [(s0, s1, clef)], là où il est le plus proche de l'axe sur leur milieu."""
        L = math.dist((x0, y0), (x1, y1)); t = (y1 - y0) / L; r = []
        for g, a, b, cle in self.liste:
            m = (a + b) / 2
            if g * nx >= -0.9 or not min(y0, y1) < m < max(y0, y1) or not 0 < g * (x0 + (x1 - x0) * (m - y0) / (y1 - y0)) < getattr(self, 'axe_max', 32): continue
            u, v = sorted(((a - y0) / t, (b - y0) / t)); r.append((max(0.05, u), min(L - 0.05, v), cle))
        for (x, y), l, cle in self.places:
            s = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / L
            if 0 < s < L and abs((x - x0) * nx + (y - y0) * ny) < 2.0: r.append((max(0.05, s - l / 2), min(L - 0.05, s + l / 2), cle))
        return sorted(r)

    def poser(self, g, vides, pierre):
        """`g` : le front ; `vides` : [(s0, s1, hauteur, clef)] laissés par `Maisons.front`."""
        x0, y0, x1, y1, nx, ny = g; F = Devanture(self.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self)
        for s0, s1, h, cle in vides:
            self.dessiner(F, s0, s1, h, cle, pierre); en_place = any(q[-1] == cle for q in self.places)
            if en_place and BOUTIQUES[cle]['terrasse']: self.tables.append((*F.q((s0 + s1) / 2, 0.0, 0)[:2], nx, ny, s1 - s0, BOUTIQUES[cle]['terrasse'])); self.chaises[self.tables[-1][:2]] = BOUTIQUES[cle]['chaises']
        self.etals += [(*F.q((a + b) / 2, (c + d) / 2, 0)[:2], nx, ny, (b - a) / 2, (d - c) / 2) for a, b, c, d in getattr(F, 'bancs', [])]

    def dessiner(self, F, s0, s1, h, cle, pierre):
        """Une boutique sur son front ; `boutiques_numeros.py` y met les devantures dessinées une à une (T769)."""
        F.boutique(s0, s1, h, cle, pierre)

    def arcades(self, a, b, jour, n, liste):
        """T557 : commerces sous les `n` arcades de l'hôtel, du mur de `a` à `b` ; `liste` [[première, dernière, clef]] : store ou panneau au nom, une fois par arcade."""
        F = Devanture(self.E[1], a, b, self, jour); p = F.L / n
        for i, j, cle in liste:
            q = BOUTIQUES[cle]
            for k in range(i, j + 1):
                m = (k + 0.5) * p; s0, s1 = m - 1.62, m + 1.62
                if q['store']: F.store(s0, s1, 3.95, cle, 0.95); continue
                l = min(self.prop(cle) * 0.58, s1 - s0); F.noms(s0, s1, 3.0, 3.58, 0.12, q['ens'], l); F.bloc(s0, s1, 0.0, 0.12, 3.0, 3.58, q['c'], 'gdhb')
            if q['dr']: F.drapeau((i + 1) * p, 3.7, q['dr'], 0.9); [F.mur(g * p - 0.45, g * p + 0.45, 2.1, 3.0, 0.16, q['dr']) for g in (i, j + 1)]      # la croix de la pharmacie, de profil et de face

    def entree(self, R, L, prof):
        """T557 : l'entrée du passage couvert, façade du repère `R` (x le long, -y vers la rue) longue de `L` : le nom en arc sur l'archivolte, la guirlande de fleurs
        de papier, et la galerie peinte en perspective au fond. T571 : les portes de verre sont à l'entrée, `PORTES` derrière le mur, et non plus au fond :
        dans ce couloir la caméra passait derrière les murs et montrait le vide."""
        r, zn = 2.7, 4.6; m = L / 2; a, b = R.p(0, 0), R.p(L, 0); F = Devanture(self.E[1 if R.v(0, -1)[0] * VERS_SOLEIL[0] + R.v(0, -1)[1] * VERS_SOLEIL[1] > 0.3 else -1], a, b, self); n = 14; q = F.q
        P = lambda k, ray, d: q(m - ray * math.cos(math.radians(14 + 152 * k / n)), d, zn + ray * math.sin(math.radians(14 + 152 * k / n))); u0, u1, v0, v1 = self.uv('ens-passage', 0, 1, 0, 1)
        for k in range(n): u, v = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n; F.E._verser(F.E.rasant, [P(k, r + 0.42, 0.1), P(k + 1, r + 0.42, 0.1), P(k + 1, r + 1.02, 0.1), P(k, r + 1.02, 0.1)], (*F.n, 0), None, uv=[(u, v0), (v, v0), (v, v1), (u, v1)])
        F.carte('guirlande', m, 0.05, zn + 0.45, 1.06); d = -PORTES
        F.mur(m - r, m + r, 0.0, zn + r, -prof - 0.55, 'f-galerie'); F.verre(m - r, m + r, 0.0, 3.3, d, False)
        for x in (-r, -0.75, 0.75, r): F.pan(m + x - 0.06, m + x + 0.06, 0.0, 3.3, d + 0.03, (34, 36, 38))
        F.pan(m - r, m + r, 3.25, 3.45, d + 0.04, (34, 36, 38)); F.pan(m - r, m + r, 0.0, 0.14, d + 0.03, (34, 36, 38)); [F.pan(m + g * 0.12 - 0.02, m + g * 0.12 + 0.02, 0.8, 1.6, d + 0.06, GM.OR) for g in (-1, 1)]
        # de chaque côté, deux vitrines allumées sous un store de couleur, entre des pilastres de bois
        for g, noms in ((-1, ('f-rayons', 'f-livres')), (1, ('f-beignets', 'f-rayons'))):
            for i, nom in enumerate(noms):
                y0 = -0.75 - i * 3.0; u = [(m + g * (r - 0.2), y) for y in ((y0 - 2.7, y0) if g > 0 else (y0, y0 - 2.7))]; a, b, c, e = self.uv(nom, 0.04, 0.96, 0, 1); N = (-F.t[0] * g, -F.t[1] * g)
                F.E._verser(F.E.rasant, [q(*u[0], 0.45), q(*u[1], 0.45), q(*u[1], 2.9), q(*u[0], 2.9)], (*N, 0), [(*F.n, 0)] * 4, uv=[(a, c), (b, c), (b, e), (a, e)]); F.E.rel([q(*u[0], 2.9), q(*u[1], 2.9), q(*u[1], 3.5), q(*u[0], 3.5)], (*N, 0), PV.GAI[(i * 3 + g) % 8], 0.9, lampe=True)

    def rendre(self, nom, fondu=True):
        """(maillages, textures, matières) ; `fondu` : le relief est déjà dans un maillage du lieu, sinon il a le sien."""
        A = np.full((self.h, L_FEUILLE, 3), 128, np.uint8)
        for n, (a, _) in self.images.items(): x, y, w, h = self.cases['|' + n]; A[y:y + h, x:x + w] = a
        if fondu: self.E[1].verre.a.pop('normal'); self.E[1].verre.attrs.pop('normal')      # sinon `remettre` le fait, après l'avoir tourné
        propre = [] if fondu else [dict(nom=nom + '-boutiques-relief', mat='vcFlat', m=self.V)]
        t = {'map': 'boutiques', 'roughnessMap': 'boutiques-m', 'metalnessMap': 'boutiques-m'}; M = [('ombre', self.E[-1].rasant, RENVOI), ('soleil', self.E[1].rasant, SOLEIL)]
        return ([dict(nom='%s-boutiques-%s' % (nom, k), mat='z-boutique-' + k, m=m) for k, m, _ in M if m.tri()] + [dict(nom=nom + '-boutiques-verre', mat='z-vitrine', m=self.E[1].verre, ordre=1)] + propre,
                [dict(nom='boutiques', l=L_FEUILLE, h=self.h, c=0, data=webp(np.ascontiguousarray(A[::-1]), 82), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='boutiques-m', l=4, h=4, c=4, data=bytes((0, 190, 0, 255)) * 16, plans=1, rep=0, aniso=1), DV.texture()],
                [dict(nom='z-boutique-' + k, base='t38-vitres', tex=t, coul=[round(v * GAIN, 4) for v in c]) for k, m, c in M if m.tri()] + [DV.MATIERE])
