"""Commerces autour du rond-point des Champs-Élysées et de ses quatre avenues (T625, tableau de `docs/details-rondpoint.md`) : une ligne
par commerce dans `BOUTIQUES`, une par enseigne dans `RUE`, sur les pièces, les fonds et les métiers qui existent ; rien n'est dessiné ici.
Vitrine selon le métier ; deux voisines sans pièce commune. Noms essayés aux sons par `t553-commerces.test.mjs`."""
import boutiques as BO
import boutiques_avenue  # noqa: F401  (ses métiers et ceux du boulevard entrent dans `pieces_vitrine`)
import boutiques_luxe  # noqa: F401  (`gucielli`, déjà posé rue Royale)
import enseignes_rue as ER
from boutiques import ACIER, BLANC, NOIR, B
from enseignes_rue import CREME, OR, E

SAPIN, MARINE, PRUNE, PIERRE = (34, 70, 52), (30, 36, 58), (96, 72, 118), (208, 198, 176)

ER.RUE.update({
    'candide': E('ZADIG & VOLONTAIRE', (26, 26, 28), BLANC, 'baton', 0.2, 0.2), 'tablesquare': E('Le Carré Élysée', SAPIN, CREME, 'plume', 0.17, 0.16), 'sakura': E('KOKOHANA', (24, 22, 24), (226, 60, 56), 'baton', 0.2, 0.24),
    'kiyomizu': E('Kinugava', (60, 44, 36), CREME, 'plume', 0.18, 0.2), 'francmarche': E('franpris', (226, 96, 34), BLANC, 'baton', 0.24, 0.16), 'elegant': E("LA MAISON DE L'HOMME", MARINE, OR, 'plume', 0.18, 0.26),
    'corvelle': E('CARVÈNE', (214, 206, 190), (30, 28, 28), 'plume', 0.18, 0.3), 'corolle': E('Pollen', (236, 228, 212), (60, 44, 34), 'plume', 0.18, 0.2), 'saphir': E('HAYATI COUTURE', (30, 40, 84), OR, 'plume', 0.17, 0.24),
    'tilleuls': E('Matignon', (46, 84, 60), CREME, 'plume', 0.18, 0.16), 'jacinthe': E('JACQUEMUSE', (240, 238, 232), (24, 22, 24), 'baton', 0.18, 0.3), 'ombeline': E('MARDI', (226, 222, 214), (24, 22, 24), 'baton', 0.2, 0.28),
    'balustrade': E('BALANCIAGA', (22, 22, 24), BLANC, 'baton', 0.22, 0.3), 'aurelle': E('STÉPHANE ROLLANT', PIERRE, (30, 28, 28), 'plume', 0.17, 0.26), 'audition': E('AUDITION', (238, 240, 240), (0, 110, 150), 'baton', 0.22, 0.2),
    'sorel': E('ELIE RAAB', (206, 198, 182), (40, 34, 30), 'plume', 0.17, 0.28), 'glycines': E('Le Laurence', PRUNE, CREME, 'plume', 0.17, 0.16)})

BO.BOUTIQUES.update({
    # au nord : les deux côtés de l'avenue du nord-ouest, la rue étroite, l'avenue du nord-est
    'candide': B('mode', 'E', NOIR, 'candide', 3, bas=0.2, fond='f-blanc', pieces=('robe3', 'manteau2', 'tailleur1')), 'tablesquare': B('restaurant', 'E', SAPIN, 'tablesquare', store=(40, 84, 60), terrasse=(0.75,)),
    'pharmacie-ouest': dict(BO.BOUTIQUES['pharmacie']), 'pharmacie-est': dict(BO.BOUTIQUES['pharmacie']), 'elegant': B('homme', 'E', MARINE, 'elegant', cadre=(206, 170, 92), bas=0.3),
    'francmarche': B('bio', 'E', (232, 228, 218), 'francmarche', store=(226, 96, 34), cadre=(60, 58, 60), bas=0.3), 'corvelle': B('mode', 'P', (214, 206, 190), 'corvelle', 2, pierre=True, cadre=ACIER, bas=0.15, fond='f-sable', pieces=('robe1', 'tailleur2', 'manteau1')),
    'sakura': B('comptoir-japonais', 'E', NOIR, 'sakura', cadre=(150, 40, 36), bas=0.5), 'kiyomizu': B('restaurant', 'T', (60, 44, 36), 'kiyomizu', porte=0.15, fond='f-sable', pieces=('table2',)), 'corolle': B('sacs', 'E', (226, 214, 196), 'corolle', cadre=(120, 90, 60), bas=0.45),
    'saphir': B('couture', 'T', (30, 40, 84), 'saphir', cadre=(206, 170, 92), bas=0.2, fond='f-gris', pieces=('robe-nuit', 'cape')), 'tilleuls': B('tables', 'E', (46, 84, 60), 'tilleuls', store=(60, 110, 72), terrasse=(0.75,)),
    'glycines': B('restaurant', 'P', PRUNE, 'glycines', store=(126, 100, 150), cadre=(214, 180, 130), terrasse=(0.75, 2.05)),
    # au sud : l'avenue de la couture, puis celle du théâtre
    'jacinthe': B('couture', 'E', (236, 234, 228), 'jacinthe', cadre=(60, 58, 60), bas=0.12, fond='f-blanc', pieces=('robe-gris', 'cape2')), 'ombeline': B('mode', 'E', (226, 222, 214), 'ombeline', 4, cadre=ACIER, bas=0.15, fond='f-plis', pieces=('manteau2', 'robe2', 'maille1')),
    'balustrade': B('couture', 'P', NOIR, 'balustrade', bas=0.1, porte=0.8, fond='f-gris', pieces=('cape', 'tweed')), 'aurelle': B('couture', 'T', PIERRE, 'aurelle', pierre=True, cadre=(236, 234, 230), bas=0.12, fond='f-vert', pieces=('robe-nuit', 'robe-gris', 'cape2')),
    'audition': B('optique', 'T', (232, 236, 238), 'audition', cadre=(0, 110, 150), bas=0.6, fond='f-sable'), 'sorel': B('couture', 'P', (206, 198, 182), 'sorel', pierre=True, cadre=(86, 68, 44), bas=0.14, fond='f-blanc', pieces=('cape2', 'tweed'))})
