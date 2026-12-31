"""Commerces de la rue de la Pépinière, de la rue de Rome et du bout nord de la rue de l'Arcade (T586, repris d'après photos T597) : une ligne par commerce du relevé
(docs/details-pepiniere.md, où sont les vrais noms et ce qui a été vu ou non sur photo). Enseignes et devantures entrent dans les tables de
`boutiques.py` et d'`enseignes_rue.py` à l'import ; la fiche les place (`style.commerces`), le constructeur `pepiniere.py` importe ce fichier.
Métiers de soin, banques, assurances, intérim, consulat : un nom de métier neutre (docs/lieux/enseignes.md)."""
import math

import boutiques as BO
import boutiques_boulevard as BL
import enseignes_rue as ER
import pieces_vitrine as PV
from boutiques import BLANC, NOIR, B
from enseignes_rue import CREME, E, comete, poly
from silhouettes import teinte

OR, CLAIR, ECRU, BORDEAUX, SAPIN, ROUGE, BLEU = (226, 186, 96), (240, 240, 237), (226, 216, 190), (110, 28, 36), (30, 70, 48), (206, 36, 40), (30, 70, 160)
SUIE, VERMILLON, PIERRE, FER = (22, 22, 24), (222, 78, 38), (212, 202, 180), (40, 42, 46)                    # devantures noires, stores orangés et lettres sur la pierre : vus sur les photos de 2024 et 2025


def losange(d, x, y, t, c, f): poly(d, x, y, t, c, [(0, 0.47), (0.2, 0), (0, -0.47), (-0.2, 0)])


def fronton(d, x, y, t, c, f):
    """Banque : un fronton sur trois colonnes, dessin de métier sans marque."""
    poly(d, x, y, t, c, [(-0.42, 0.18), (0, 0.42), (0.42, 0.18)], [(-0.42, -0.36), (0.42, -0.36), (0.42, -0.27), (-0.42, -0.27)], *[[(u - 0.06, -0.24), (u + 0.06, -0.24), (u + 0.06, 0.12), (u - 0.06, 0.12)] for u in (-0.24, 0.0, 0.24)])


def fleche(d, x, y, t, c, f): poly(d, x, y, t, c, [(-0.42, -0.08), (0.42, 0.3), (0.12, -0.3)])


# T708 : huit banques, assurances et agences montraient la même affiche rouge et bleue, six fermetures la même fresque : une vitrine par métier
def parapluie(c, d):
    """Assurance : un grand parapluie de papier au-dessus d'une maison et de son arbre."""
    t = PV.Toile(1.7, 1.9); t.rect(0.1, 0.0, 1.6, 0.06, teinte(d, 0.6)); t.rect(0.83, 0.5, 0.87, 1.6, (96, 84, 74))
    t.poly([(0.85 + 0.8 * math.cos(math.pi * k / 16), 1.12 + 0.7 * math.sin(math.pi * k / 16)) for k in range(17)], c)
    for k in (1, 3): t.poly([(0.05 + 0.4 * k - 0.0, 1.12), (0.05 + 0.4 * k + 0.4, 1.12), (0.85, 1.82)], teinte(c, 0.78 if k == 1 else 1.18))
    t.rect(0.42, 0.06, 1.02, 0.5, (240, 232, 214)); t.poly([(0.34, 0.5), (1.1, 0.5), (0.72, 0.86)], d); t.rect(0.5, 0.06, 0.66, 0.34, teinte(d, 0.7)); t.rect(0.76, 0.2, 0.94, 0.38, (150, 190, 214))
    t.rect(1.27, 0.06, 1.33, 0.4, (120, 86, 60)); t.ell(1.3, 0.56, 0.2, 0.24, (92, 142, 92)); return t


def annonces(c, l=5, h=4):
    """Intérim : un panneau de fiches de postes en rangs, chacune avec son liseré et ses lignes."""
    t = PV.Toile(1.9, 1.9); t.rect(0.02, 0.35, 1.88, 1.88, teinte(c, 0.55), 0.01)
    for i in range(l):
        for j in range(h):
            x, z = 0.1 + 0.35 * i, 0.44 + 0.355 * j; t.rect(x, z, x + 0.3, z + 0.3, (250, 249, 244)); t.rect(x, z + 0.24, x + 0.3, z + 0.3, c if (i + j) % 3 else teinte(c, 1.5)); [t.rect(x + 0.03, z + u, x + 0.03 + w, z + u + 0.02, (150, 152, 156)) for u, w in ((0.17, 0.22), (0.12, 0.16), (0.07, 0.2))]
    return t


def distributeur(c):
    """Banque : la borne de retrait, son écran, son clavier et sa niche."""
    t = PV.Toile(1.1, 2.0); t.rect(0.04, 0.0, 1.06, 1.98, teinte(c, 0.9), 0.02); t.rect(0.14, 0.62, 0.96, 1.62, (198, 202, 206), 0.02); t.rect(0.22, 1.08, 0.7, 1.5, (44, 92, 128)); t.rect(0.27, 1.34, 0.56, 1.4, BLANC); t.rect(0.27, 1.22, 0.48, 1.27, (150, 200, 226))
    t.rect(0.78, 1.3, 0.9, 1.36, (40, 42, 46)); t.rect(0.78, 1.14, 0.9, 1.2, (70, 190, 110)); t.rect(0.22, 0.7, 0.9, 0.76, (40, 42, 46)); [t.rect(0.24 + 0.1 * i, 0.8 + 0.075 * j, 0.31 + 0.1 * i, 0.85 + 0.075 * j, (92, 96, 102)) for i in range(4) for j in range(3)]
    t.rect(0.14, 1.72, 0.96, 1.88, BLANC); [t.rect(0.24 + 0.22 * i, 1.76, 0.38 + 0.22 * i, 1.84, c) for i in range(3)]; return t


def bureau(c):
    """Agence de conseil : une table, sa lampe, son écran de dos, deux dossiers et une plante."""
    t = PV.Toile(2.2, 1.7); t.rect(0.02, 0.0, 2.18, 0.05, (150, 128, 104)); t.rect(0.1, 0.7, 1.6, 0.78, (188, 146, 100)); [t.rect(x, 0.0, x + 0.06, 0.7, (72, 74, 78)) for x in (0.16, 1.48)]; t.rect(0.62, 0.0, 1.06, 0.66, teinte(c, 0.8), 0.04); t.rect(0.6, 0.78, 1.12, 1.18, (60, 64, 70), 0.02); t.rect(0.65, 0.83, 1.07, 1.13, (206, 214, 220))
    t.rect(0.28, 0.78, 0.31, 1.26, (60, 60, 62)); t.poly([(0.16, 1.22), (0.44, 1.22), (0.37, 1.42), (0.23, 1.42)], c); [t.rect(1.2, 0.78 + 0.06 * k, 1.5, 0.83 + 0.06 * k, q) for k, q in enumerate((c, BLANC, teinte(c, 1.4)))]
    t.poly([(1.76, 0.0), (2.06, 0.0), (2.12, 0.4), (1.7, 0.4)], (226, 222, 212)); [t.poly([(1.89, 0.38), (1.93, 0.38), (1.91 + u, 0.4 + v), (1.91 + u * 0.5 - 0.09, 0.4 + v * 0.55)], q) for u, v, q in ((-0.26, 0.7, (70, 124, 82)), (0.24, 0.8, (94, 150, 96)), (0.0, 1.05, (54, 104, 70)), (-0.16, 1.0, (94, 150, 96)), (0.18, 0.5, (70, 124, 82)))]; return t


def f_voile(t):
    """Voilage blanc tiré, ses plis serrés, sa tringle : bureaux et cabinets au rez-de-chaussée."""
    for k in range(35): t.rect(0.1 * k, 0.04, 0.1 * k + 0.035, 2.2, (232, 228, 218)); t.rect(0.1 * k + 0.035, 0.04, 0.1 * k + 0.055, 2.2, (190, 186, 178))
    t.rect(0, 2.2, 3.5, 2.24, (120, 104, 84)); t.rect(0, 0.0, 3.5, 0.05, (176, 172, 164))


def f_tole(t):
    """Rideau de fer baissé, à lames nues, sa barre de seuil et sa serrure ; deux affichettes de papier."""
    for j in range(23): t.rect(0, 0.1 * j, 3.5, 0.1 * j + 0.02, (94, 98, 104)); t.rect(0, 0.1 * j + 0.06, 3.5, 0.1 * j + 0.08, (186, 190, 194))
    t.rect(0, 0, 3.5, 0.09, (70, 74, 80)); t.rect(1.66, 0.02, 1.84, 0.14, (196, 168, 96)); t.poly([(0.6, 1.1), (0.94, 1.12), (0.92, 1.58), (0.58, 1.56)], (240, 236, 222)); t.rect(0.66, 1.36, 0.86, 1.48, (196, 60, 48)); t.poly([(2.5, 0.96), (2.84, 0.94), (2.86, 1.38), (2.52, 1.4)], (232, 206, 120))


PV.PIECES.update({'p-parapluie1': lambda: parapluie((40, 160, 170), (214, 112, 74)), 'p-parapluie2': lambda: parapluie((196, 58, 48), (62, 92, 132)), 'p-parapluie3': lambda: parapluie((52, 84, 150), (226, 176, 70)),
                  'p-annonces1': lambda: annonces((40, 150, 180)), 'p-annonces2': lambda: annonces((236, 120, 40)), 'p-retrait1': lambda: distributeur((30, 60, 130)), 'p-retrait2': lambda: distributeur((50, 110, 84)), 'p-bureau': lambda: bureau((52, 96, 150))})
PV.FONDS.update({'f-voile': ((216, 212, 202), (204, 200, 190), f_voile), 'f-tole': ((150, 154, 160), (132, 136, 142), f_tole)})


ER.ACCENTS.update({'û': ('u', 0)})
ER.DRAPEAUX.update({'dr-carotte': (losange, (236, 232, 222), (204, 30, 34)), 'dr-poste': (fleche, (250, 206, 40), (24, 36, 110)), 'dr-banque': (fronton, (24, 50, 130), BLANC)})
ER.RUE.update({
    # T605 : le hall d'automobiles en noir et blanc (photo 2025-07), et non le jaune du lieu `augustin`
    'p-renaudot': E('renaud', (20, 20, 20), BLANC, 'baton', 0.2, 0.18),
    # rue de la Pépinière, côté nord
    'p-midorel': E('MI-DORÉE', SUIE, BLANC, 'baton', 0.2, 0.3), 'p-vivarola': E('VIVAIO', SUIE, BLANC, 'baton', 0.18, 0.34), 'p-blague': E('LE POT À TABAC', BORDEAUX, OR, 'plume'),
    'p-zestine': E('Lemon', CLAIR, SUIE, 'main', 0.18, 0.16, 0.2), 'p-dentaire': E('CENTRE DENTAIRE', SUIE, BLANC, 'baton', 0.18, 0.3), 'p-cendre': E('NO SMOCKING CLUB', CLAIR, (206, 60, 30), 'baton', 0.18, 0.26, filet=VERMILLON),
    'p-pressing': E('PRESSING', (52, 62, 78), BLANC, 'plume', esp=0.5), 'p-velours': E('SUSHI LOUNGE', SUIE, BLANC, 'baton', 0.2, 0.28, emb=BL.pastille, ce=(214, 30, 44)), 'p-optique1': E('OPTIQUE ST AUGUSTIN', SUIE, BLANC, 'baton', 0.2, 0.34),
    'p-opale': E("ONE NAILS", VERMILLON, BLANC, 'baton', 0.18, 0.26), 'p-partronde': E('SLICE PIZZA CLUB', (214, 70, 36), CREME, 'baton', 0.26, 0.2), 'p-traiteur': E('Traiteur Asiatique', (150, 142, 132), (30, 28, 28), 'main', 0.18, 0.16, 0.2, emb=BL.pastille, ce=(200, 40, 36)),
    'p-centrale': E('OPTICAL CENTAUR', SUIE, BLANC, 'baton', 0.26, 0.22), 'p-belvalon': E('BELLEVAL', (22, 40, 34), BLANC, 'plume', esp=0.4), 'p-assurance1': E('PAAF', (200, 204, 206), (20, 120, 130), 'baton', 0.2, 0.3, filet=(40, 170, 180)),
    'p-ordinaire': E('Anormal', (150, 226, 208), SUIE, 'baton', 0.2, 0.2, part=0.7), 'p-coupons': E('Poupons de Saint-Pierre', CLAIR, (200, 40, 40), 'baton', 0.18, 0.18, part=0.7), 'p-petille': E('SPARKLING VR', SUIE, BLANC, 'baton', 0.22, 0.3),
    'p-croisee': E('Carrouf City', CLAIR, (28, 128, 70), 'baton', 0.22, 0.2, part=0.7), 'p-diamantine': E('REST WESTERN', SUIE, OR, 'plume', esp=0.3), 'p-gazette': E('Good Nems', (34, 36, 40), BLANC, 'baton', 0.18, 0.16, part=0.7),
    'p-adieux': E('LE DÉPART', (124, 30, 32), OR, 'plume'),
    # côté sud
    'p-optique2': E('OPTIQUE DE LA PÉPINIÈRE', SUIE, BLANC, 'baton', 0.2, 0.34), 'p-etabli': E('LES NOUVEAUX RÂTELIERS', PIERRE, FER, 'baton', 0.16, 0.3), 'p-assurance2': E('MASSIF', PIERRE, BLEU, 'baton', 0.2, 0.3),
    'p-tournure': E('Attitude Diffusion', PIERRE, FER, 'main', 0.18, 0.16, 0.2), 'p-tbmer': E('TBZ', CLAIR, (30, 60, 170), 'baton', 0.26, 0.3, 0.2), 'p-consulat': E('CONSULAT', (206, 196, 174), (64, 58, 50), 'plume', esp=0.34),
    'p-eclair': E('FlashDance', (206, 178, 138), (50, 40, 34), 'baton', 0.18, 0.18, part=0.7), 'p-atlantoise': E('OCÉANIE', (60, 64, 70), BLANC, 'plume'), 'p-seoul': E('KOREAN COSMETIC', (40, 90, 190), BLANC, 'baton', 0.18, 0.26),
    'p-oeilneuf': E('NEW REGARD', CLAIR, SUIE, 'baton', 0.18, 0.34), 'p-fleurs': E('FLEURS ST LAZARE', (244, 206, 50), SUIE, 'baton', 0.22, 0.34), 'p-medical': E('CENTRE MÉDICAL', (190, 206, 214), (56, 86, 118), 'baton', 0.18, 0.3),
    'p-optique3': E('OPTIQUE ST LAZARE', SUIE, BLANC, 'baton', 0.24, 0.3), 'p-audition2': E('AUDITION', SUIE, BLANC, 'baton', 0.2, 0.3), 'p-poste': E('LA POSTA', PIERRE, (24, 36, 110), 'baton', 0.24, 0.34),
    'p-laser': E('SOINS LASER', CLAIR, (110, 112, 116), 'baton', 0.17, 0.34), 'p-parvis': E('LA COUR DE ROME', VERMILLON, CREME, 'plume'),
    # rue de Rome
    'p-assurance3': E('GMT', PIERRE, (26, 60, 140), 'baton', 0.2, 0.3), 'p-banque3': E('BANQUE', PIERRE, (24, 34, 110), 'plume', esp=0.34), 'p-balancier': E("Atelier R. de Febres", (120, 122, 124), (30, 30, 32), 'main', 0.18, 0.16, 0.2),
    'p-copie': E('COPY-STOP', SUIE, BLANC, 'baton', 0.2, emb=comete, ce=(232, 84, 36)), 'p-finsbridge': E('FINSBERRY', SUIE, CREME, 'plume', esp=0.3), 'p-audition': E('AMPLIFOND', ROUGE, BLANC, 'baton', 0.2, 0.3),
    'p-lecteur': E('France Plaisirs', (70, 100, 150), BLANC, 'baton', 0.18, 0.18, part=0.7, emb=BL.pastille, ce=(240, 130, 40)), 'p-papeterie': E('PAPETERIE', (236, 232, 222), (30, 30, 32), 'plume', esp=0.3), 'p-trigodon': E('Triadou Haussmann', (214, 70, 36), OR, 'main', 0.18, 0.16, 0.2),
    'p-tourier': E('Yves Thurière', (40, 30, 24), OR, 'plume'), 'p-cabinet': E('CABINET MÉDICAL', (206, 196, 174), (64, 58, 50), 'plume'), 'p-interim1': E('INTÉRIM', (108, 114, 120), (236, 242, 244), 'baton', 0.24, 0.3, filet=(40, 150, 180)),
    'p-interim3': E('INTÉRIM', CLAIR, BLEU, 'baton', 0.22, 0.3, filet=(236, 120, 40)), 'p-kaou': E('KOT', (226, 226, 222), (214, 60, 30), 'baton', 0.26, 0.4), 'p-lointaine': E('VIA INTERNATIONAL', SUIE, BLANC, 'baton', 0.17, 0.3),
    'p-cape': E('Maison du Loden', (52, 82, 60), CREME, 'plume'), 'p-rinaldo': E('Little Romeo', (24, 60, 44), CREME, 'main', 0.18, 0.16, 0.2), 'p-sentiment': E('Le Saint Amour', (214, 70, 36), CREME, 'plume'), 'p-banque4': E('BANQUE', CLAIR, BLEU, 'baton', 0.2, 0.3),
    'p-burons': E('Baguiole en Aubrac', (120, 84, 54), CREME, 'plume'), 'p-cinqmers': E('GLOBAL ESPRITS', SUIE, (196, 124, 74), 'baton', 0.18, 0.3),
    # rue de l'Arcade
    'p-conseil': E('CENTRE CONSEIL', CLAIR, BLEU, 'baton', 0.18, 0.3), 'p-jofane': E('COIFFO', CLAIR, (214, 50, 36), 'baton', 0.2, 0.26), 'p-grill': E('GRILL SAINT LAZARE', SUIE, (214, 160, 90), 'plume', esp=0.4),
    'p-tapis': E('TAPIS', CLAIR, SUIE, 'baton', 0.22, 0.4), 'p-arche': E("L'ARCADE HAUSSMANN", (22, 26, 40), BLANC, 'baton', 0.17, 0.26)})

DEPOLI = dict(fond='f-blanc', pieces=(), bas=0.9)                                    # soin : verre dépoli, rien en vitrine
BO.BOUTIQUES.update({
    'p-midorel': B('pain', 'E', NOIR, 'p-midorel', store=SUIE), 'p-vivarola': B('restaurant', 'E', NOIR, 'p-vivarola', cadre=(64, 60, 56)), 'p-blague': B('cafe', 'E', (96, 28, 34), 'p-blague', store=BORDEAUX, dr='dr-carotte', pieces=('comptoir', 'table1')),
    'p-zestine': B('mode', 'T', (238, 238, 234), 'p-zestine', 3, bas=0.2, cadre=(60, 60, 62)), 'p-dentaire': B('vide', 'T', NOIR, 'p-dentaire', cadre=(70, 72, 76), porte=0.2, **DEPOLI), 'p-cendre': B('savon', 'T', (240, 240, 238), 'p-cendre', cadre=VERMILLON, porte=0.85),
    'p-pressing': B('homme', 'T', (52, 62, 78), 'p-pressing', 2, fond='f-plis', pieces=('chemise1', 'chemise3', 'chemise2')), 'p-velours': B('comptoir-japonais', 'E', NOIR, 'p-velours', cadre=(60, 20, 22)), 'p-optique1': B('optique', 'T', NOIR, 'p-optique1', dr='dr-besicles'),
    'p-opale': B('beaute', 'T', (40, 40, 42), 'p-opale', store=VERMILLON, porte=0.15), 'p-partronde': B('tables', 'E', (214, 70, 36), 'p-partronde', cadre=(236, 226, 204), pieces=('comptoir', 'table2')),
    'p-traiteur': B('comptoir-japonais', 'T', (150, 142, 132), 'p-traiteur', 1, store=(236, 230, 214), porte=0.85), 'p-bsalon': B('coiffure', 'T', (60, 62, 66), None, 1, cadre=(196, 196, 196)),
    'p-centrale': B('optique', 'E', NOIR, 'p-centrale', 1, bas=0.3, fond='f-blanc'), 'p-belvalon': B('brasserie', 'E', (22, 40, 34), 'p-belvalon', cadre=(44, 70, 58)), 'p-assurance1': B('banque', 'T', (196, 200, 202), 'p-assurance1', cadre=(40, 170, 180), bas=0.6, porte=0.2),
    'p-ordinaire': B('bazar', 'P', (30, 30, 32), 'p-ordinaire', cadre=(120, 214, 196), bas=0.25, porte=0.3), 'p-coupons': B('rideaux', 'E', (240, 240, 236), 'p-coupons', cadre=(200, 40, 40)), 'p-petille': B('ecran', 'T', NOIR, 'p-petille', 1, fond='f-noir', porte=0.3),
    'p-croisee': B('bio', 'P', (206, 208, 208), 'p-croisee', cadre=(40, 150, 80), bas=0.3, porte=0.7), 'p-diamantine': B('hotel', 'E', NOIR, 'p-diamantine', store=SUIE), 'p-gazette': B('cafe', 'T', (34, 36, 40), 'p-gazette', 1, pieces=('comptoir', 'fauteuil')),
    'p-adieux': B('brasserie', 'E', (110, 28, 30), 'p-adieux', 1, store=(124, 30, 32), terrasse=(0.75,)),
    'p-optique2': B('optique', 'T', NOIR, 'p-optique2', 2, dr='dr-besicles'), 'p-etabli': B('homme', 'E', (206, 196, 174), 'p-etabli', 1, pierre=True, cadre=FER), 'p-renaudot': B('auto', 'E', (20, 20, 20), 'p-renaudot', pierre=True, cadre=(236, 236, 232), bas=0.2, porte=0.9),
    'p-assurance2': B('banque', 'T', (206, 196, 174), 'p-assurance2', 1, pierre=True, cadre=FER, bas=0.6, porte=0.8), 'p-tournure': B('mode', 'E', (206, 196, 174), 'p-tournure', 1, pierre=True, cadre=FER, bas=0.2, fond='f-blanc'), 'p-tbmer': B('bottines', 'E', (236, 236, 232), 'p-tbmer', store=(30, 60, 170)),
    'p-plaque': B('vide', 'T', (60, 52, 44), None, fond='f-rideau', pieces=(), bas=0.9), 'p-consulat': B('vide', 'T', (30, 32, 32), 'p-consulat', pierre=True, fond='f-rideau', pieces=(), bas=0.9), 'p-eclair': B('mode', 'T', (206, 178, 138), 'p-eclair', 2, bas=0.3),
    'p-atlantoise': B('hotel', 'E', (70, 74, 80), 'p-atlantoise', 1, store=(60, 64, 70)), 'p-seoul': B('beaute', 'T', (40, 90, 190), 'p-seoul', 1, cadre=(236, 240, 246)), 'p-oeilneuf': B('optique', 'T', (238, 238, 236), 'p-oeilneuf', 3, cadre=(40, 40, 44), porte=0.85),
    'p-fleurs': B('vide', 'T', (40, 40, 36), 'p-fleurs', store=(244, 206, 50), fond='f-feuilles', pieces=(), bas=0.3), 'p-medical': B('vide', 'T', (186, 204, 212), 'p-medical', cadre=(214, 226, 232), porte=0.8, **DEPOLI),
    'p-optique3': B('optique', 'T', NOIR, 'p-optique3', 4, porte=0.2, dr='dr-besicles'), 'p-audition2': B('vide', 'T', NOIR, 'p-audition2', cadre=(70, 72, 76), porte=0.5, **DEPOLI), 'p-poste': B('envois', 'E', (206, 196, 174), 'p-poste', pierre=True, cadre=FER, bas=0.5, dr='dr-poste'),
    'p-laser': B('beaute', 'T', (238, 238, 236), 'p-laser', 1, fond='f-blanc', bas=0.8, porte=0.2), 'p-parvis': B('cafe', 'E', (44, 36, 32), 'p-parvis', 2, store=VERMILLON, terrasse=(0.75, 2.05)),
    'p-assurance3': B('banque', 'T', (206, 196, 174), 'p-assurance3', 2, pierre=True, cadre=(30, 70, 160), bas=0.6), 'p-banque3': B('banque', 'T', (206, 196, 174), 'p-banque3', pierre=True, cadre=FER, porte=0.86, bas=0.9),
    'p-balancier': B('vide', 'T', (112, 114, 116), 'p-balancier', fond='f-rideau', pieces=(), bas=0.2, porte=None), 'p-copie': B('ecran', 'T', NOIR, 'p-copie', cadre=(232, 84, 36), porte=0.2), 'p-finsbridge': B('chaussures', 'E', NOIR, 'p-finsbridge', store=SUIE, dr='dr-soulier'),
    'p-audition': B('vide', 'T', (238, 238, 236), 'p-audition', cadre=ROUGE, porte=0.5, **DEPOLI), 'p-lecteur': B('culture', 'E', (70, 100, 150), 'p-lecteur', dr='dr-livre', bas=0.4), 'p-papeterie': B('culture', 'T', (90, 60, 44), 'p-papeterie', 1),
    'p-clarkelin': B('chaussures', 'E', NOIR, 'clarkelin', 2, bas=0.3), 'p-nicodeme': B('cavistes', 'E', (112, 24, 34), 'nicodeme', dr='dr-grappe'), 'p-trigodon': B('brasserie', 'E', (44, 32, 28), 'p-trigodon', 2, store=(214, 70, 36), terrasse=(0.75,)),
    'p-tourier': B('chocolat', 'E', (40, 30, 24), 'p-tourier', store=(30, 26, 24)), 'p-cabinet': B('vide', 'T', (60, 52, 44), 'p-cabinet', pierre=True, cadre=(70, 62, 54), **DEPOLI),
    'p-interim1': B('banque', 'T', (140, 144, 148), 'p-interim1', 2, bas=0.15), 'p-interim3': B('banque', 'T', (238, 238, 236), 'p-interim3', 4, cadre=(190, 194, 198), bas=0.5, porte=0.85),
    'p-kaou': B('huiles', 'T', (150, 152, 154), 'p-kaou'), 'p-lointaine': B('chaussures', 'T', NOIR, 'p-lointaine', 1, fond='f-noir', bas=0.35), 'p-cape': B('maille', 'E', (52, 82, 60), 'p-cape', cadre=(214, 190, 130)),
    'p-rinaldo': B('restaurant', 'E', (30, 40, 34), 'p-rinaldo', 1, store=(24, 60, 44), terrasse=(0.75,)), 'p-sentiment': B('restaurant', 'E', (60, 34, 28), 'p-sentiment', 2, store=(214, 70, 36), terrasse=(0.75,)), 'p-banque4': B('banque', 'T', (236, 236, 232), 'p-banque4', 1, cadre=BLEU, bas=0.7, porte=0.2),
    'p-burons': B('couteaux', 'E', (120, 84, 54), 'p-burons', dr='dr-couteau', bas=0.6), 'p-cinqmers': B('cave', 'E', NOIR, 'p-cinqmers', cadre=(184, 116, 70)), 'p-conseil': B('banque', 'T', (238, 238, 236), 'p-conseil', 5, cadre=BLEU, bas=0.5),
    'p-jofane': B('coiffure', 'E', (30, 30, 32), 'p-jofane', cadre=(70, 70, 74)), 'p-grill': B('grill', 'T', (60, 26, 26), 'p-grill'), 'p-bureaux': B('vide', 'T', (44, 46, 50), None, cadre=(70, 72, 76), **DEPOLI),
    'p-tapis': B('rideaux', 'T', (236, 236, 232), 'p-tapis', 1), 'p-arche': B('cafe', 'E', (26, 34, 60), 'p-arche', 3, store=(22, 22, 26), terrasse=(0.75,))})
# T605 : les banques portent une enseigne en drapeau (vue bleue sur les photos), sans nom
for k in [k for k in BO.BOUTIQUES if k.startswith('p-banque')]: BO.BOUTIQUES[k]['dr'] = 'dr-banque'
# T708 : la vitrine de chaque agence d'après son métier (les pièces ci-dessus)
for k, v in {'p-assurance1': dict(pieces=('p-parapluie1', 'fauteuil')), 'p-assurance2': dict(pieces=('fauteuil', 'p-parapluie2'), fond='f-sable'), 'p-assurance3': dict(pieces=('p-parapluie3', 'canape'), fond='f-gris'),
             'p-interim1': dict(pieces=('p-annonces1',), fond='f-gris'), 'p-interim3': dict(pieces=('p-annonces2', 'p-bureau'), fond='f-blanc'), 'p-banque3': dict(pieces=('p-retrait1', 'guichet1'), fond='f-hall'),
             'p-banque4': dict(pieces=('p-retrait2', 'lampe1'), fond='f-vert'), 'p-conseil': dict(pieces=('p-bureau', 'fauteuil'), fond='f-voile'), 'p-consulat': dict(fond='f-voile'), 'p-plaque': dict(fond='f-voile'),
             'p-balancier': dict(pieces=('montres',), fond='f-gris')}.items(): BO.BOUTIQUES[k] = {**BO.BOUTIQUES[k], **v, 'rang0': 0}
BO.BOUTIQUES.update({'p-ferme1': B('vide', 'T', (74, 70, 66), 'travaux', fond='f-kraft', pieces=(), bas=0.2, porte=None), 'p-ferme2': B('vide', 'T', (64, 74, 82), None, fond='f-tole', pieces=(), bas=0.05, porte=None)})
