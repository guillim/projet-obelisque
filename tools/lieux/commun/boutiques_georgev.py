"""Commerces de l'avenue des Champs-Élysées entre la rue de Berri et l'Étoile (T624, lieu `georgev`, `docs/details-georgev.md`) : une ligne par
commerce dans `BOUTIQUES`, une par enseigne dans `RUE`, sur les pièces et les métiers existants, comme `boutiques_avenue.py`. Un commerce déjà
nommé ailleurs garde son nom (`tiphaine`, `affleury`, `grandoptique`, `banque2` repris tels quels ; `baleine`, `jadis` : même enseigne, vitrine
moins profonde). Les deux repères : `fouquin`, la brasserie d'angle à stores rouges et lettres d'or, et `louisvoyageur`, le malletier de
l'immeuble d'angle. Deux voisines ne montrent jamais les mêmes pièces ; ni vélo ni ballon dans la mode."""
import boutiques as BO
import boutiques_avenue  # noqa: F401  (`tiphaine` et les métiers du boulevard)
import enseignes_rue as ER
from boutiques import BLANC, NOIR, B
from enseignes_rue import CREME, OR, E

NUIT, BRUN, CLAIR, ENCRE, DORE = (24, 30, 58), (78, 50, 34), (244, 244, 240), (24, 22, 24), (206, 170, 92)

ER.RUE.update({
    'capfoot': E('BOUTIQUE PSJ', NUIT, BLANC, 'baton', 0.22, 0.18), 'tribunes': E('PSJ Café', NUIT, BLANC, 'plume', 0.17, 0.16), 'soleillet': E('SOLARIX', CLAIR, ENCRE, 'baton', 0.18, 0.28),
    'oleyoga': E('ALLO', (214, 204, 182), ENCRE, 'baton', 0.17, 0.3), 'lansquenet': E('LANCASTRE', (22, 20, 22), OR, 'plume', 0.17, 0.24), 'jeandegand': E('Jeff de Bourges', BRUN, CREME, 'plume', 0.19, 0.16),
    'eveclocher': E('YVES ROCKER', (34, 104, 64), BLANC, 'baton', 0.18, 0.22), 'menubazar': E('MINI SOUS', (200, 34, 40), BLANC, 'baton', 0.24, 0.18), 'tactheure': E('TAG HEURE', (22, 22, 24), (60, 170, 100), 'baton', 0.2, 0.24),
    'swooch': E('smatch', CLAIR, (200, 36, 40), 'baton', 0.24, 0.2), 'verger': E('APPEL STORE', (214, 206, 188), (60, 60, 62), 'baton', 0.17, 0.34), 'duetti': E('MASSIMO TUTTI', (22, 22, 24), CREME, 'plume', 0.17, 0.26),
    'panorama': E('PANERAIL', BRUN, CREME, 'baton', 0.18, 0.3), 'georgette': E('Café Georges VI', (170, 40, 38), OR, 'plume', 0.18, 0.16), 'vif': E('QUIK', (200, 30, 36), BLANC, 'baton', 0.26, 0.2),
    'vulcani': E('BULGARIE', (26, 24, 22), (176, 138, 84), 'plume', 0.19, 0.34), 'macadams-g': E("MCDONARD'S", CLAIR, ENCRE, 'baton', 0.26, 0.16), 'florenord': E('Flora Danika', CLAIR, (24, 70, 48), 'plume', 0.18, 0.16),
    'pandorine': E('PANDORE', CLAIR, (60, 56, 58), 'plume', 0.17, 0.28), 'trouville': E('Le Deauville', (130, 28, 32), OR, 'plume', 0.19, 0.16), 'grandpre': E('LONGCHANT', (232, 224, 206), BRUN, 'plume', 0.18, 0.28),
    'victoire': E('MIKE', (20, 20, 22), BLANC, 'baton', 0.26, 0.2, 0.2), 'santoro': E('SANDRA', (22, 22, 24), BLANC, 'baton', 0.18, 0.32), 'alphatemps': E('HOMEGA', CLAIR, (130, 24, 30), 'plume', 0.18, 0.24),
    'tandems': E('THE COUPLES', (22, 22, 24), BLANC, 'plume', 0.17, 0.26), 'oasis': E('AL-JAZEERA PARFUM', (22, 20, 22), OR, 'plume', 0.17, 0.2), 'fouquin': E("LE BOUQUET'S", (176, 26, 32), OR, 'plume', 0.2, 0.3),
    'louisvoyageur': E('LOUIS HUITTON', (84, 56, 38), OR, 'plume', 0.19, 0.3), 'bosco': E('HUGO BOSSE', (22, 22, 24), BLANC, 'baton', 0.2, 0.3), 'hautecime': E('MONCLAIR', (22, 22, 24), BLANC, 'baton', 0.18, 0.26),
    'saintlaurier': E('SAINT LAURÈNE', (20, 20, 22), BLANC, 'baton', 0.17, 0.3), 'linhdao': E('DINH VENT', CLAIR, ENCRE, 'baton', 0.17, 0.34), 'samsonnet': E('SAMSING', CLAIR, NUIT, 'baton', 0.24, 0.24)})

BO.BOUTIQUES.update({
    # côté nord, de la porte vers l'Étoile
    'capfoot': B('sport', 'T', NUIT, 'capfoot', cadre=(170, 30, 40), bas=0.25, fond='f-nuit', pieces=('sport2', 'ballons')), 'tribunes': B('cafe', 'T', NUIT, 'tribunes', store=NUIT, cadre=(232, 228, 218)),
    'soleillet': B('optique', 'T', (238, 236, 230), 'soleillet', cadre=NOIR, bas=0.3, fond='f-sable'), 'oleyoga': B('sport', 'E', (206, 194, 172), 'oleyoga', cadre=NOIR, bas=0.2, fond='f-sable', pieces=('survet2', 'sport1', 'survet3')),
    'lansquenet': B('sacs', 'T', NOIR, 'lansquenet', cadre=DORE, bas=0.4), 'jeandegand': B('chocolat', 'T', BRUN, 'jeandegand', cadre=(226, 210, 176), bas=0.5), 'eveclocher': B('beaute', 'T', (40, 110, 70), 'eveclocher', cadre=BLANC, bas=0.4),
    'menubazar': B('bazar', 'T', (196, 34, 40), 'menubazar', cadre=BLANC, bas=0.3), 'tactheure': B('horlogerie', 'T', NOIR, 'tactheure', cadre=(30, 96, 60), bas=0.7, fond='f-vert'),
    'swooch': B('montres', 'T', (240, 238, 232), 'swooch', cadre=(200, 36, 40), bas=0.6, fond='f-noir'), 'verger': B('telephones', 'E', (206, 198, 180), 'verger', pierre=True, cadre=(228, 228, 226), bas=0.25, fond='f-blanc'),
    'baleine-g': B('enfant', 'T', (228, 224, 212), 'baleine', cadre=(32, 48, 100), fond='f-marine', pieces=('enfant2', 'voilier', 'enfant1')), 'duetti': B('homme', 'E', NOIR, 'duetti', cadre=(226, 214, 190), bas=0.2, fond='f-plis'),
    'jadis-g': B('baskets', 'E', (22, 22, 24), 'jadis', bas=0.22, porte=0.8), 'panorama': B('horlogerie', 'T', BRUN, 'panorama', 1, cadre=(226, 214, 190), bas=0.7),
    'georgette': B('cafe', 'E', (150, 36, 36), 'georgette', store=(170, 40, 38), cadre=(214, 168, 86)), 'vif': B('grill', 'T', (196, 30, 36), 'vif', cadre=BLANC, porte=0.8),
    'vulcani': B('joaillerie', 'E', (120, 92, 58), 'vulcani', pierre=True, cadre=(150, 112, 60), bas=0.75, fond='f-nuit'), 'macadams-g': B('grill', 'T', (236, 234, 228), 'macadams-g', cadre=NOIR, pieces=('table2', 'hamburger'), porte=0.2),
    'florenord': B('restaurant', 'T', (238, 236, 230), 'florenord', cadre=(24, 70, 48), porte=0.15), 'pandorine': B('bijoux', 'T', (240, 238, 234), 'pandorine', cadre=(226, 190, 196), bas=0.75, fond='f-blanc'),
    # côté sud
    'trouville': B('brasserie', 'T', (110, 26, 30), 'trouville', store=(130, 28, 32), cadre=(214, 168, 86), bas=0.55, porte=0.7), 'grandpre': B('sacs', 'T', (226, 216, 196), 'grandpre', cadre=(96, 62, 40), bas=0.4, fond='f-sable'),
    'victoire': B('baskets', 'E', NOIR, 'victoire', 1, pierre=True, cadre=(40, 38, 40), bas=0.2), 'santoro': B('mode', 'T', NOIR, 'santoro', 1, cadre=BLANC, bas=0.15, fond='f-blanc', pieces=('robe2', 'tailleur1')),
    'alphatemps': B('horlogerie', 'T', (238, 236, 230), 'alphatemps', cadre=(120, 24, 30), bas=0.7, fond='f-lames'), 'tandems': B('mode', 'E', NOIR, 'tandems', 3, bas=0.2, fond='f-noir', pieces=('manteau2', 'robe1', 'tailleur2')),
    'oasis': B('beaute', 'T', NOIR, 'oasis', cadre=DORE, bas=0.5), 'fouquin': B('brasserie', 'P', (120, 22, 28), 'fouquin', store=(176, 26, 32), cadre=(214, 168, 86), bas=0.55, terrasse=(0.75,)),
    # les deux repères tournent le coin de l'avenue George-V : même enseigne, autres pièces
    'fouquin-b': B('brasserie', 'E', (120, 22, 28), 'fouquin', 1, store=(176, 26, 32), cadre=(214, 168, 86), bas=0.55, porte=None, pieces=('comptoir', 'table2')), 'fouquin-c': B('brasserie', 'T', (120, 22, 28), 'fouquin', store=(176, 26, 32), cadre=(214, 168, 86), bas=0.55, porte=None, pieces=('table2',)),
    'louisvoyageur-b': B('voyages', 'E', (84, 56, 38), 'louisvoyageur', pierre=True, cadre=DORE, bas=0.3, porte=None, fond='f-nuit', pieces=('sacs2', 'valises')),
    'louisvoyageur': B('voyages', 'P', (84, 56, 38), 'louisvoyageur', pierre=True, cadre=DORE, bas=0.3, fond='f-sable', pieces=('valises', 'sacs1', 'sacs2')), 'bosco': B('homme', 'E', NOIR, 'bosco', 1, cadre=BLANC, bas=0.2, fond='f-sable'),
    'hautecime': B('mode', 'T', NOIR, 'hautecime', 2, cadre=(236, 234, 230), bas=0.2, fond='f-gris', pieces=('manteau1', 'manteau2')), 'saintlaurier': B('couture', 'E', NOIR, 'saintlaurier', cadre=(236, 234, 230), bas=0.22, porte=0.8, pieces=('robe-nuit', 'tweed')),
    'linhdao': B('joaillerie', 'T', (240, 238, 234), 'linhdao', 1, cadre=NOIR, bas=0.75), 'samsonnet': B('televiseurs', 'T', (238, 238, 236), 'samsonnet', cadre=NUIT, bas=0.25, fond='f-nuit', pieces=('ecrans1', 'telephones'))})
