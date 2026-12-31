"""Commerces du tour de l'Opéra Garnier (T622) : les lignes de `BOUTIQUES` et les enseignes de `RUE` propres au lieu `garnier`, ajoutées à
l'import (ni `boutiques.py` ni `enseignes_rue.py` ne changent : aucun autre paquet n'est périmé). Qui est où, et les vrais noms, jamais écrits
ici : docs/details-garnier.md. Les indépendants du relevé gardent la devanture tirée au sort de leur immeuble (budget de triangles)."""
import numpy as np

import boutiques as BO
import enseignes_rue as ER

B, E, BLANC, NOIR = BO.B, ER.E, ER.BLANC, ER.NOIR
OR, VERT_CAFE = (206, 170, 92), (30, 72, 52)

ENSEIGNES = {
    'reinette': E('appel store', (226, 222, 212), (44, 44, 48), 'baton', 0.17, 0.24, part=0.62), 'entente': E('Café de la Paie', VERT_CAFE, (246, 222, 150), 'plume', 0.18, 0.18),
    'lancelot': E('LANCELOT', (20, 20, 22), BLANC, 'plume', 0.18, 0.36), 'fragolin': E('DRAGONARD PARFUMEUR', (236, 204, 96), (72, 50, 30), 'plume', 0.18, 0.28),
    'lindemont': E('LINDA', (84, 52, 36), (238, 206, 128), 'plume', 0.19, 0.28), 'nectarino': E('NESPRESSÉ', (28, 24, 22), BLANC, 'baton', 0.18, 0.34),
    'sephirine-g': E('SÉPHOLA', (18, 18, 20), BLANC, 'baton', 0.2, 0.3), 'intimella': E('intimissimo', (240, 236, 230), (40, 36, 40), 'baton', 0.17, 0.2, part=0.68),
    'tictoc': E('smatch', (240, 240, 236), (206, 36, 40), 'baton', 0.22, 0.2, part=0.7), 'campagnol': E('CAMPEUR', (156, 28, 34), BLANC, 'baton', 0.22, 0.24),
    'raconte': E('PARIS STORIA', (30, 44, 72), (246, 226, 176), 'plume', 0.18, 0.26, part=0.6), 'malounian': E('MALOUNIAN', (52, 46, 44), (236, 226, 206), 'plume', 0.18, 0.3),
    'amandino': E('Amorina', (240, 232, 216), (96, 62, 40), 'main', 0.18, 0.14, 0.2, part=0.68), 'cacaoyer': E('ALAIN DUCARRÉ', (36, 28, 24), (226, 196, 140), 'baton', 0.17, 0.3, part=0.6),
    'rideau': E("L'Entracte", (140, 32, 36), (250, 226, 170), 'plume', 0.17, 0.16), 'troiscoups': E('LE RELAIS PARIS OPÉRA', (28, 26, 26), (240, 226, 190), 'baton', 0.18, 0.26, part=0.6),
    'pharmacie-g': E('PHARMACIE', (238, 242, 238), (20, 132, 78), 'baton', 0.2, 0.3), 'lorgnon': E('OPTIQUE DU FOYER', (40, 58, 88), (240, 232, 210), 'plume', 0.18, 0.24, part=0.6)}
DRAPEAUX = {'dr-fragolin': (ER.flacon, (236, 204, 96), (72, 50, 30))}
LIGNES = {
    # rang P : devant les vues principales
    'reinette': B('telephones', 'P', (222, 218, 208), 'reinette', pierre=True, cadre=(58, 60, 64), bas=0.1), 'entente': B('brasserie', 'P', VERT_CAFE, 'entente', store=(34, 92, 64), terrasse=(0.75,), cadre=OR, bas=0.5, porte=0.5),
    'lancelot': B('sacs', 'P', (24, 24, 26), 'lancelot', cadre=(44, 44, 46), bas=0.2, fond='f-sable', porte=0.3),
    # rang E
    'fragolin': B('beaute', 'E', (214, 204, 182), 'fragolin', pierre=True, cadre=OR, dr='dr-fragolin', bas=0.45, porte=0.2), 'lindemont': B('chocolat', 'E', (92, 58, 40), 'lindemont', cadre=(214, 176, 96), pieces=('coffrets', 'macarons'), porte=0.8),
    'nectarino': B('the', 'E', (34, 30, 28), 'nectarino', cadre=(74, 64, 56), bas=0.3), 'zarabelle': B('mode', 'E', (24, 24, 26), 'zarabelle', pierre=True, cadre=(46, 46, 48), bas=0.12, fond='f-blanc', pieces=('manteau2', 'robe1', 'tailleur2', 'maille1')),
    'sephirine-g': B('beaute', 'E', (22, 22, 24), 'sephirine-g', cadre=(244, 244, 240), bas=0.2, porte=0.5), 'intimella': B('lingerie', 'E', (236, 232, 226), 'intimella', cadre=(64, 58, 60), bas=0.25, fond='f-rose', porte=0.85),
    'tictoc': B('montres', 'E', (238, 238, 234), 'tictoc', cadre=(214, 40, 44), bas=0.6, porte=0.8), 'campagnol': B('chaussures', 'E', (150, 30, 34), 'campagnol', cadre=(232, 226, 214), bas=0.3, porte=0.2),
    # rang T
    'raconte': B('image', 'T', (30, 44, 72), 'raconte', cadre=OR, bas=0.5, pieces=('volute', 'ecus'), porte=0.5), 'malounian': B('mode', 'T', (58, 52, 50), 'malounian', 3, bas=0.25, porte=0.15),
    'amandino': B('cafe', 'T', (238, 230, 214), 'amandino', cadre=(120, 84, 54), pieces=('macarons', 'comptoir'), porte=0.2), 'cacaoyer': B('chocolat', 'T', (40, 30, 26), 'cacaoyer', cadre=(150, 110, 70), bas=0.5, porte=0.8),
    'rideau': B('tables', 'T', (120, 30, 34), 'rideau', store=(140, 32, 36), cadre=(226, 190, 120)), 'troiscoups': B('tables', 'T', (44, 40, 38), 'troiscoups', store=(28, 26, 26), pieces=('table2', 'comptoir')),
    'pharmacie-g': B('beaute', 'T', (232, 236, 232), 'pharmacie-g', dr='dr-croix', cadre=(20, 132, 78), bas=0.5, porte=0.8), 'lorgnon': B('optique', 'T', (40, 58, 88), 'lorgnon', dr='dr-besicles', cadre=(206, 180, 120), porte=0.2)}
# un même vrai commerce garde partout le même nom et la même devanture : une clef déjà connue d'un autre lieu n'est pas redéfinie
for table, lignes in ((ER.RUE, ENSEIGNES), (ER.DRAPEAUX, DRAPEAUX), (BO.BOUTIQUES, LIGNES)): [table.setdefault(k, v) for k, v in lignes.items()]


def calmer(bo, teinte, eclat):
    """T624 : les fonds et les pièces des vitrines du lieu (rayons de couleurs vives sur fond blanc, éclairés par la rampe) brillaient plus
    que la pierre du palais. `teinte` : part de la couleur gardée autour du gris de même clarté ; `eclat` : clarté gardée. Les enseignes et
    les drapeaux ne changent pas ; la feuille n'est écrite que pour ce paquet (style `vitrines` de la fiche)."""
    for n, (a, g) in bo.images.items():
        if n[:4] == 'ens-' or n[:3] == 'dr-': continue
        f = np.asarray(a, float); c = f[..., :3]; gris = (c @ np.array([0.299, 0.587, 0.114]))[..., None]; f[..., :3] = (gris + (c - gris) * teinte) * eclat
        bo.images[n] = (np.clip(f + 0.5, 0, 255).astype(np.uint8), g)
