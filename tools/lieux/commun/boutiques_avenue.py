"""Commerces de l'avenue des Champs-Élysées (T616, `docs/details-elysees.md`) : une ligne par commerce dans `BOUTIQUES`, une par enseigne
dans `RUE`. Pièces, fonds et métiers sont ceux de `pieces_vitrine.py` et de `boutiques_boulevard.py` ; rien n'est dessiné ici. Les noms sont
ceux du tableau (T622 : pièces selon le métier, ni vélo ni ballon, deux voisines sans pièce commune), essayés aux sons par `t553-commerces.test.mjs`. Un lieu ne met dans sa feuille que les commerces de sa fiche : les
autres paquets ne changent pas. Une clef déjà prise récrirait le commerce d'un autre lieu (T623 : `haussmann`, `royale`, `madeleine`) : une enseigne
de même nom porte ici `-av`, et l'import s'arrête sur une clef en double."""
import boutiques as BO
import boutiques_boulevard  # noqa: F401  (ses métiers entrent dans `pieces_vitrine`)
import enseignes_rue as ER
from boutiques import ACIER, BLANC, NOIR, B
from enseignes_rue import CREME, IVOIRE, OR, E

ROUGE, VERT, NUIT, PERLE, ORANGE, BRUN, TILLEUL, VIEIL_OR = (190, 30, 38), (20, 78, 50), (24, 30, 58), (168, 166, 164), (220, 118, 38), (78, 50, 34), (176, 206, 180), (150, 112, 40)

ENSEIGNES = {
    'bachabouche': E('Pacha Coffee', ORANGE, (252, 224, 150), 'plume', 0.17, 0.16), 'galerie28': E('GALERIE ELYSÉES-26', (214, 204, 182), (24, 22, 24)), 'comptoiruni': E('UNISEX', (24, 22, 24), BLANC, 'baton', 0.2, 0.2),
    'piedaterre': E('FOOT LOOKER', (22, 22, 24), (236, 52, 50), 'baton', 0.24, 0.2), 'louloucitron': E('Lulumelon', (244, 244, 240), (200, 36, 46), 'baton', 0.2, 0.16), 'salamandre': E('SAUMON', (24, 24, 26), BLANC, 'baton', 0.22, 0.24),
    'alvincleon': E('Calvin Clean', (244, 244, 240), (24, 22, 24), 'baton', 0.17, 0.2), 'levrier': E("ELVI'S", ROUGE, BLANC, 'baton', 0.24, 0.18), 'lacotiere': E('LACÔTE', VERT, BLANC, 'baton', 0.2, 0.22),
    'lanterne': E('LANCÔNE', (22, 20, 22), OR, 'plume', 0.17, 0.26), 'belvedere': E('Mune', (182, 142, 96), (26, 22, 20), 'plume', 0.18, 0.18), 'diaurel-av': E("D'OR", PERLE, BLANC, 'plume', 0.18, 0.3),
    'chanterel-av': E('CHENAL', (20, 20, 22), BLANC, 'baton', 0.22, 0.3), 'tiphaine': E('TIFFANIE & CO', (150, 208, 200), BLANC, 'plume', 0.18, 0.24), 'montboisseau': E('MAUBOUSSON', (22, 22, 24), BLANC, 'plume', 0.17, 0.24),
    'lesoixante': E('LE 67', (26, 24, 26), BLANC, 'baton', 0.18, 0.26), 'guirlande-av': E('GUERLAINE', (20, 18, 20), OR, 'plume', 0.18, 0.28),
    'tisserand': E('TISSU', ROUGE, BLANC, 'baton', 0.2, 0.26), 'micheblonde': E('Brioche Adorée', BRUN, (246, 200, 62), 'main', 0.2, 0.14, 0.2), 'heraldine': E('THERMÈS', ORANGE, (88, 48, 28), 'plume', 0.19, 0.3),
    'traineau': E('BRAEGER', IVOIRE, (26, 24, 24), 'plume', 0.17, 0.2), 'quatrevingts': E('68 Champs', TILLEUL, VIEIL_OR, 'plume', 0.19, 0.16), 'onikawa': E('ONITSUKA TIGRE', (240, 196, 40), (22, 22, 24), 'baton', 0.24, 0.22),
    'cafefontaines': E('Café di Rome', (150, 40, 36), CREME, 'plume', 0.17, 0.16), 'mauve': E('MAGE', (244, 244, 240), (24, 22, 24), 'baton', 0.17, 0.34), 'cigogne': E("L'Alsacia", (140, 30, 34), CREME, 'plume', 0.19, 0.18),
    'cinqcomperes': E('FIVE GARS', (206, 30, 38), BLANC, 'baton', 0.26, 0.18), 'vestale': E('J.M. WESTERN', (24, 48, 38), OR, 'plume', 0.17, 0.22), 'ambre': E('ARABIAN WOOD', BRUN, OR, 'plume', 0.17, 0.22),
    'pabloruban': E('PACO CABANNE', (176, 178, 182), (22, 22, 24), 'baton', 0.18, 0.26), 'allure': E('OH PARIS', (244, 244, 240), (24, 22, 24), 'baton', 0.22, 0.2), 'rolvix-av': E('RELAX', VERT, OR, 'plume', 0.2, 0.3),
    'dubosquet': E('DUBAÏ', NUIT, OR, 'plume', 0.18, 0.26), 'horlogernord': E('IVC', (22, 22, 24), BLANC, 'baton', 0.18, 0.2), 'oienord': E('CANADA GOUSSE', (244, 244, 240), (200, 30, 36), 'baton', 0.2, 0.18),
    'ladorinette-av': E('Ladorée', TILLEUL, VIEIL_OR, 'plume', 0.19, 0.18)}

COMMERCES = {
    # côté nord, de la porte vers l'Étoile
    'bachabouche': B('salonthe', 'E', ORANGE, 'bachabouche', cadre=(206, 170, 92), bas=0.5), 'galerie28': B('mode', 'T', (200, 190, 170), 'galerie28', 1, pierre=True, cadre=ACIER, bas=0.15, fond='f-blanc'),
    'comptoiruni': B('mode', 'E', NOIR, 'comptoiruni', 2, bas=0.2, fond='f-penderie', pieces=('manteau1', 'robe2', 'tailleur2', 'chemise2')), 'piedaterre': B('baskets', 'P', NOIR, 'piedaterre', pierre=True, cadre=(40, 38, 40), bas=0.22),
    'louloucitron': B('sport', 'E', (236, 234, 228), 'louloucitron', cadre=(60, 58, 60), bas=0.2, pieces=('sport1', 'survet3', 'sport2')), 'salamandre': B('sport', 'T', NOIR, 'salamandre', 1, bas=0.25, porte=0.85, fond='f-noir', pieces=('brodequins', 'baskets2', 'survet1')), 'alvincleon': B('mode', 'E', (236, 234, 228), 'alvincleon', 3, cadre=NOIR, bas=0.15, fond='f-blanc', pieces=('tailleur2', 'dessous2', 'robe2')),
    'levrier': B('mode', 'P', (160, 28, 34), 'levrier', 4, cadre=(236, 230, 222), bas=0.3, fond='f-plis', pieces=('maille2', 'manteau2', 'chemise1', 'maille1')), 'lacotiere': B('maille', 'E', VERT, 'lacotiere', cadre=(236, 232, 224), bas=0.25),
    'lanterne': B('beaute', 'T', NOIR, 'lanterne', cadre=(196, 156, 88), bas=0.5, porte=0.85), 'belvedere': B('restaurant', 'T', (120, 84, 56), 'belvedere', porte=0.15), 'diaurel-av': B('couture', 'P', PERLE, 'diaurel-av', pierre=True, cadre=(236, 234, 230), bas=0.12, pieces=('robe-nuit', 'cape', 'robe-gris')),
    'chanterel-av': B('couture', 'P', NOIR, 'chanterel-av', 1, cadre=(236, 234, 230), bas=0.12, porte=0.8, pieces=('tweed', 'cape2')), 'tiphaine': B('joaillerie', 'E', (150, 208, 200), 'tiphaine', cadre=(236, 240, 238), bas=0.75, pieces=('parure2', 'bijoux')), 'montboisseau': B('joaillerie', 'T', NOIR, 'montboisseau', 1, bas=0.75, porte=0.15, pieces=('parure1', 'ecrins1')),
    'lesoixante': B('mode', 'E', (34, 32, 34), 'lesoixante', 5, bas=0.2, fond='f-sable', pieces=('robe1', 'tailleur2', 'manteau1')), 'guirlande-av': B('beaute', 'P', NOIR, 'guirlande-av', 1, pierre=True, cadre=(206, 170, 92), bas=0.4, fond='f-sable', pieces=('coffrets', 'flacons2')),
    'tisserand': B('horlogerie', 'E', ROUGE, 'tisserand', cadre=(236, 230, 222), bas=0.7, porte=0.86),
    'micheblonde': B('pain', 'E', BRUN, 'micheblonde', store=(232, 184, 60), cadre=(176, 138, 84), porte=0.8), 'heraldine': B('sacs', 'P', ORANGE, 'heraldine', cadre=(96, 58, 36), bas=0.45), 'traineau': B('bazar', 'T', (226, 218, 202), 'traineau', cadre=(60, 56, 54), bas=0.5, porte=0.85),
    'quatrevingts': B('salonthe', 'E', TILLEUL, 'quatrevingts', 1, cadre=(206, 170, 92), bas=0.5, terrasse=(0.75, 2.05)),
    # côté sud
    'onikawa': B('baskets', 'E', (232, 188, 40), 'onikawa', 1, cadre=NOIR, bas=0.22, porte=0.2), 'cafefontaines': B('cafe', 'E', (112, 40, 34), 'cafefontaines', store=(170, 44, 40), terrasse=(0.75, 2.05)), 'mauve': B('mode', 'T', (236, 234, 228), 'mauve', 1, cadre=NOIR, bas=0.15, pieces=('robe1', 'robe3')),
    'cigogne': B('brasserie', 'P', (132, 30, 34), 'cigogne', store=(150, 34, 36), cadre=(214, 168, 86), bas=0.55, porte=0.62, terrasse=(0.75, 2.05)), 'cinqcomperes': B('grill', 'E', (190, 28, 36), 'cinqcomperes', cadre=(236, 230, 222), pieces=('table2', 'hamburger'), porte=0.85),
    'vestale': B('bottines', 'E', (86, 58, 40), 'vestale', cadre=(24, 48, 38), bas=0.4, porte=0.15), 'ambre': B('beaute', 'E', BRUN, 'ambre', 1, cadre=(206, 170, 92), bas=0.5), 'pabloruban': B('mode', 'T', (176, 178, 182), 'pabloruban', 2, cadre=ACIER, bas=0.15, fond='f-noir'),
    'allure': B('sport', 'T', (236, 234, 228), 'allure', 1, cadre=NOIR, bas=0.2, porte=0.85, pieces=('baskets1', 'sport1', 'survet2')), 'rolvix-av': B('horlogerie', 'P', VERT, 'rolvix-av', pierre=True, cadre=(206, 170, 92), bas=0.75, porte=0.5, pieces=('ecrins2', 'ecrins1')), 'dubosquet': B('horlogerie', 'E', NUIT, 'dubosquet', 1, cadre=(206, 170, 92), bas=0.75, porte=0.14, pieces=('ecrins3', 'bijoux')),
    'horlogernord': B('montres', 'T', NOIR, 'horlogernord', bas=0.7, porte=0.8), 'oienord': B('mode', 'T', (236, 234, 228), 'oienord', 3, cadre=(190, 30, 36), bas=0.2, pieces=('manteau1', 'manteau2')),
    'ladorinette-av': B('salonthe', 'P', TILLEUL, 'ladorinette-av', cadre=(206, 170, 92), bas=0.55, porte=0.5, terrasse=(0.75,))}

assert not set(ENSEIGNES) & set(ER.RUE) and not set(COMMERCES) & set(BO.BOUTIQUES), 'commerce déjà au catalogue : %s' % sorted(set(ENSEIGNES) & set(ER.RUE) | set(COMMERCES) & set(BO.BOUTIQUES))
ER.RUE.update(ENSEIGNES); BO.BOUTIQUES.update(COMMERCES)
