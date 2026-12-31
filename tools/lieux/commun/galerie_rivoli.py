"""Ce qui se loge sous les arcades de Rivoli (T502, étape 2) : travée par travée, le commerce, la porte cochère ou la baie d'hôtel que montrent les photos de mai
2025 et d'octobre 2026 (docs/details-louvre-rues.md, « Les commerces »). Noms inventés (docs/lieux/enseignes.md). Les devantures sont celles de `boutiques.py`,
posées au fond de la galerie ; la bâche en demi-lune qui ferme le haut d'une arcade porte le nom côté rue."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import atlas_rivoli as AR
import boutiques as BO
import enseignes_luxe  # noqa: F401  (l'enseigne « Ladorinette », partagée avec la rue Royale depuis T566)
import enseignes_rue as ER
from facades import RENVOI
from repere import Repere
from silhouettes import teinte

B, E, OR, CREME, BLANC, NOIR = BO.B, ER.E, ER.OR, ER.CREME, ER.BLANC, BO.NOIR
W, R, ZI, FOND, H = AR.W, AR.R_ARC, AR.Z_ARC, 4.6, 3.38                       # travée, demi-ouverture et naissance de l'arc, fond de galerie, haut des devantures
X0, X1, Z_BACHE, D_BACHE, PX = 0.42, W - 0.42, 2.95, -0.72, 46                # baie d'une travée, bas et recul des bâches, texels par mètre des portes
PIERRE, MARINE, VERT, OLIVE = ER.PIERRE, (32, 38, 78), (24, 54, 44), (58, 82, 62)

# clef : (enseigne, devanture)
C = {
    # de la rue Saint-Florentin à la rue Cambon
    'aldwick': (E('HILDITCH & KEYS', PIERRE, (96, 84, 66), 'plume'), dict(metier='homme', rang='E', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.5)), 'dorette': (E('Mado à Paris', (52, 46, 40), (244, 206, 60), 'main', 0.18, 0.14, 0.12, part=0.66), dict(metier='pain', rang='E', c=(46, 42, 38), porte=0.5)),
    'lunettes': (E('HOUSE OF EYEWEAR', PIERRE, NOIR, 'plume', part=0.6), dict(metier='optique', rang='T', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.1, porte=0.9)), 'daphnis': (E('DAPHNIS', PIERRE, NOIR), dict(metier='mode', rang='T', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.15)),
    'smythe': (E('SMITH&SUN', PIERRE, (24, 24, 26), 'baton', 0.24, 0.18), dict(metier='livres', rang='P', c=(62, 74, 66), cadre=(150, 130, 92), pierre=True, bas=0.5)), 'begonia': (E('CAFÉ SANSEVERIA', (30, 28, 30), CREME, part=0.6), dict(metier='cafe', rang='E', c=(34, 30, 32), cadre=(150, 30, 34), bas=0.2)),
    'bimbeloterie': (E('SOUVENIRS', (56, 52, 48), (246, 240, 224), part=0.62), dict(metier='souvenirs', rang='T', c=(74, 68, 60), bas=0.05, porte=None)),
    # de la rue Cambon à la rue de Castiglione
    'candide': (E('ZADIG & VOLONTAIRE', (28, 28, 30), (236, 232, 224), 'baton', 0.17, 0.22), dict(metier='mode', rang='P', c=(34, 34, 36), pierre=True, cadre=NOIR, bas=0.22, fond='f-blanc')), 'marigny': (E('51 MONTAIGNE', PIERRE, NOIR), dict(metier='mode', rang='T', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.3, rang0=2)),
    'theobrome': (E('EDWARD', (30, 29, 30), (206, 176, 140), 'plume', part=0.6), dict(metier='chocolat', rang='E', c=(36, 35, 36), bas=0.55, porte=0.9)), 'cadeaux': (E('Jolis Cadeaux', (232, 178, 196), (150, 44, 84), 'main', 0.18, 0.14, 0.14, part=0.66), dict(metier='souvenirs', rang='T', c=(196, 176, 166), bas=0.05, porte=0.9, rang0=1)),
    'opaline': (E('SAGIL', PIERRE, (120, 96, 62), 'plume'), dict(metier='bijoux', rang='E', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.75, fond='f-blanc')), 'format': (E('PETIT FORMAT', (222, 214, 196), (176, 130, 60), 'baton', 0.22, 0.2, part=0.66), dict(metier='sacs', rang='T', c=(222, 214, 200), bas=0.4)),
    'celeste': (E('DIVINE', PIERRE, NOIR, 'baton', 0.17, 0.4, part=0.6), dict(metier='beaute', rang='E', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.3)), 'souverain': (E("L'IMPÉRIAL", (34, 40, 38), OR, 'plume'), dict(metier='cafe', rang='E', c=(36, 42, 40), cadre=(150, 130, 90), bas=0.15)),
    # le grand hôtel de la rue de Castiglione
    'plume': (E('PHILIPP PLAIN', (26, 26, 28), (222, 222, 224), 'baton', 0.2, 0.3), dict(metier='mode', rang='P', c=(30, 30, 32), pierre=True, cadre=(190, 188, 182), bas=0.3, fond='f-noir')), 'filafil': (E('THEO FIL', PIERRE, (60, 44, 36), 'plume'), dict(metier='maille', rang='T', c=(196, 186, 164), pierre=True, cadre=(150, 116, 70), bas=0.45)),
    'ponant': (E('THE WESTIE', (52, 40, 34), OR, 'plume'), dict(metier='hotel', rang='E', c=(54, 42, 36), cadre=(168, 132, 78), bas=0.4)), 'senteurs': (E("L'ATELIER PARFUMÉ", (236, 234, 228), NOIR, 'baton', 0.16, 0.3), dict(metier='beaute', rang='E', c=(232, 230, 224), cadre=NOIR, bas=0.3, rang0=1)),
    # de la rue de Castiglione à la rue d'Alger
    'valmont': (E('FRANCK NOMANI', (40, 36, 34), (222, 190, 124), 'plume'), dict(metier='maille', rang='P', c=(196, 186, 164), pierre=True, cadre=(120, 92, 56), bas=0.45)), 'cavejardin': (E('La Cave des Tuileries', (26, 24, 24), (226, 184, 88), 'plume', 0.17, 0.14), dict(metier='vins', rang='E', c=(28, 26, 26), cadre=(206, 160, 62), bas=0.7, porte=0.92)),
    'ladorinette': (None, dict(metier='chocolat', rang='E', c=(186, 206, 184), cadre=(188, 156, 92), bas=0.5, porte=0.92, pieces=('macarons', 'coffrets'))), 'angelotta': (E('ANGÉLICA', (238, 230, 214), (92, 58, 40), 'plume', 0.18, 0.26), dict(metier='pain', rang='P', c=(214, 200, 176), pierre=True, cadre=(96, 66, 46), bas=0.5, pieces=('macarons', 'pains', 'coffrets'))),
    'galiviani': (E('GALIGNARD', (18, 42, 34), OR, 'plume', 0.2, 0.3), dict(metier='livres', rang='P', c=(20, 46, 38), cadre=(34, 70, 56), bas=0.55)), 'melisandre': (E('MARC DEROCHE', (28, 26, 26), (226, 188, 104), 'plume', part=0.6), dict(metier='bijoux', rang='E', c=(30, 28, 28), cadre=(120, 92, 52), bas=0.8, fond='f-nuit')),
    'cristaux': (E('CRISTAL CONCORDE', (58, 48, 34), (240, 206, 110), 'plume'), dict(metier='cristal', rang='E', c=(74, 62, 48), cadre=(168, 138, 82), bas=0.4)), 'leparc': (E('RIVOLI PARK', (38, 36, 34), CREME, 'plume'), dict(metier='cafe', rang='T', c=(40, 38, 36), cadre=(120, 100, 70), bas=0.3)),
    # de la rue d'Alger à la rue du 29-Juillet
    'paname': (E('PANAME CADEAUX', (92, 96, 100), BLANC), dict(metier='souvenirs', rang='T', c=(96, 100, 104), bas=0.05)), 'gentil': (E('HAPPY CAFFÉ', (232, 222, 200), (70, 60, 46), 'plume'), dict(metier='cafe', rang='E', c=(52, 48, 42), cadre=(96, 74, 50), bas=0.6)), 'clartine': (E('CLARTÉ', PIERRE, NOIR), dict(metier='mode', rang='E', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.4, rang0=4, fond='f-blanc')),
    'parfums': (E('PARFUMS', (28, 28, 30), (232, 232, 230), 'plume', 0.22, 0.2), dict(metier='beaute', rang='T', c=(30, 30, 32), bas=0.5)), 'virgule': (E('Virgule', PIERRE, (170, 34, 34), 'main', 0.18, 0.14, 0.12, part=0.7), dict(metier='pain', rang='T', c=(176, 36, 36), cadre=(206, 60, 52), bas=0.7)), 'augustine': (E('CHEZ ANTOINE', (88, 186, 196), (30, 62, 74), 'plume', filet=(236, 246, 240)), dict(metier='pain', rang='E', c=(84, 168, 176), cadre=(226, 240, 232), bas=0.8)),
    'feuillants': (E('CAFÉ DES TUILERIES', (30, 28, 28), (222, 190, 120), 'plume'), dict(metier='cafe', rang='P', c=(32, 30, 30), cadre=(132, 104, 62), bas=0.15)),
    # de la rue du 29-Juillet à la rue Saint-Roch
    'goupil': (E('Café Kitsouné', (24, 24, 26), BLANC, 'main', 0.17, 0.14, 0.16, part=0.66), dict(metier='cafe', rang='E', c=(28, 28, 30), cadre=(196, 160, 116), bas=0.3)), 'change': (E('CHANGE', (28, 66, 146), BLANC, 'plume', 0.22, 0.2), dict(metier='or', rang='T', c=(40, 74, 140), bas=0.9, cadre=(196, 200, 206))), 'lutece': (E('LUTÈCE', PIERRE, (168, 122, 50), 'plume', 0.22), dict(metier='souvenirs', rang='E', c=(186, 176, 156), pierre=True, cadre=NOIR, bas=0.05, rang0=1)),
    'lutecienne': (E('La Parisienne', (40, 40, 42), (240, 236, 228), 'main', 0.17, 0.14, 0.14, part=0.66), dict(metier='souvenirs', rang='T', c=(44, 44, 46), bas=0.05, rang0=2)), 'self': (E('SELF DU JARDIN', (66, 40, 30), (232, 220, 200), 'baton', 0.2, 0.22), dict(metier='pain', rang='E', c=(70, 42, 32), cadre=(120, 80, 58), bas=0.9, porte=0.85)), 'tour': (E('CITY SHOP', (222, 176, 70), (60, 48, 40), 'plume', 0.22), dict(metier='souvenirs', rang='T', c=(196, 160, 84), bas=0.4)),
    'albion': (E('HÔTEL SAINT-JAMES & ALBANIE', (36, 40, 44), (226, 226, 222), 'plume'), dict(metier='hotel', rang='E', c=(40, 44, 48), cadre=(130, 126, 116), bas=0.3)), 'ourson': (E("L'OURSON DE PARIS", (240, 238, 232), (40, 70, 130), 'baton', 0.2, 0.2), dict(metier='enfant', rang='E', c=(230, 228, 222), cadre=(90, 130, 180), bas=0.35)), 'tabac': (E('TABAC DES TUILERIES', (232, 230, 222), (42, 96, 92), 'plume', 0.22), dict(metier='souvenirs', rang='T', c=(224, 220, 210), bas=0.4, rang0=1)),
    'chic': (E('Paris Chic', (30, 32, 34), (226, 178, 80), 'main', 0.18, 0.14, 0.14, part=0.66), dict(metier='mode', rang='E', c=(34, 36, 38), bas=0.3, rang0=1)), 'mabelle': (E('PARIS MON AMOUR', (34, 46, 112), BLANC, 'baton', 0.22, 0.18), dict(metier='souvenirs', rang='T', c=(38, 50, 104), bas=0.05, rang0=2)), 'westerly': (E('WESTERN ONION', (22, 22, 24), (244, 206, 50), 'baton', 0.22, 0.2), dict(metier='or', rang='T', c=(26, 26, 28), cadre=(244, 206, 50), bas=0.6, porte=0.2)),
    'gourmande': (E('LA CUVE GOURMANDE', (30, 74, 86), (244, 220, 150), 'plume', part=0.6), dict(metier='chocolat', rang='E', c=(34, 84, 98), cadre=(214, 180, 100), bas=0.55)),
    # de la rue Saint-Roch à la place des Pyramides
    'auxfeuillants': (E('AUX TUILERIES', (226, 218, 200), (50, 44, 40), 'plume', 0.2), dict(metier='souvenirs', rang='T', c=(160, 150, 130), bas=0.05)), 'manege': (E('BRASSERIE LE CARROUSEL', PIERRE, (150, 110, 56), 'plume'), dict(metier='cafe', rang='E', c=(196, 186, 164), pierre=True, cadre=(90, 74, 54), bas=0.35)), 'pyramides': (E('SÉBASTIEN GAUFRARD', (24, 26, 26), (222, 184, 100), 'plume', part=0.6), dict(metier='pain', rang='E', c=(28, 30, 30), cadre=(150, 120, 70), bas=0.6)),
    # de la place des Pyramides à la rue de l'Échelle
    'ocre': (E('BENHARNEART', (46, 44, 44), (236, 234, 228), 'baton', 0.17, 0.3), dict(metier='galerie', rang='P', c=(196, 186, 164), pierre=True, cadre=NOIR, bas=0.12)), 'palaissouvenirs': (E('PALAIS SOUVENIRS', (52, 34, 28), (236, 214, 170), 'plume'), dict(metier='souvenirs', rang='T', c=(96, 38, 30), bas=0.05, rang0=1)), 'douceurs': (E('DÉLICES DE FRANCE', (84, 32, 26), (232, 196, 120), 'plume'), dict(metier='chocolat', rang='T', c=(92, 36, 30), cadre=(150, 70, 52), bas=0.6)),
    'sucrerie': (E('SWEET ESCAPE', (34, 46, 96), BLANC, 'baton', 0.2, 0.18), dict(metier='pain', rang='T', c=(70, 74, 96), bas=0.5, pieces=('boites', 'macarons'))), 'galerie': (E('GALERIE DES TUILERIES', PIERRE, (40, 34, 30), 'plume', 0.22), dict(metier='souvenirs', rang='T', c=(66, 42, 32), bas=0.1, rang0=2)), 'louvreadeux': (E('CINQ ET SEPT', (52, 134, 160), BLANC, 'plume'), dict(metier='mode', rang='T', c=(48, 122, 148), bas=0.3, rang0=3)),
    'macadams': (E("MCDONARD'S", PIERRE, (244, 243, 238), 'baton', 0.26, 0.16, part=0.68), dict(metier='hamburger', rang='E', c=(196, 186, 164), pierre=True, cadre=(66, 68, 64), bas=0.2)),
    # de la rue de l'Échelle à la rue de Rohan
    'caniche': (E('LE CANICHE BLEU', (62, 48, 40), (222, 216, 200), 'plume'), dict(metier='animaux', rang='E', c=(70, 54, 46), bas=0.3, porte=0.92)), 'delutece': (E('SOUVENIRS DE PARIS', (44, 40, 36), (246, 204, 60), 'baton', 0.2, 0.18), dict(metier='souvenirs', rang='T', c=(48, 44, 40), bas=0.05)), 'monpaname': (E('Love Paris', (206, 52, 110), (30, 26, 30), 'main', 0.18, 0.14, 0.14, part=0.68), dict(metier='souvenirs', rang='T', c=(200, 120, 146), bas=0.05, rang0=1)),
    'arcade': (E('Rivoli Street', (54, 62, 66), (232, 230, 222), 'main', 0.18, 0.14, 0.16, part=0.68), dict(metier='souvenirs', rang='T', c=(50, 72, 110), bas=0.05, rang0=2)), 'ditelle': (E('DITO', (30, 30, 32), (216, 180, 120), 'plume', 0.18, 0.34), dict(metier='optique', rang='E', c=(32, 32, 34), cadre=(74, 68, 60), bas=0.3)), 'oulala': (E('OHLALA', (34, 92, 150), (250, 86, 96), 'baton', 0.22, 0.2), dict(metier='souvenirs', rang='T', c=(60, 90, 120), bas=0.05, rang0=1)),
    'arcades': (E('RIVOLI CAFÉ', (40, 34, 30), (232, 200, 130), 'plume'), dict(metier='cafe', rang='T', c=(44, 38, 34), bas=0.3)), 'popart': (E('ARTY CAFFE', (228, 224, 212), (216, 74, 60), 'baton', 0.24, 0.24, part=0.6), dict(metier='cafe', rang='E', c=(214, 210, 198), cadre=(60, 60, 58), bas=0.3)), 'sovanne': (E('LA SUVINA', (74, 70, 60), (226, 208, 150), 'baton', 0.18, 0.26), dict(metier='souvenirs', rang='E', c=(80, 74, 64), bas=0.05)),
    'dupalais': (E('PALAIS ROYAL', (24, 24, 26), (228, 228, 226), 'plume', 0.2, 0.2), dict(metier='souvenirs', rang='T', c=(28, 28, 30), bas=0.05, rang0=2)), 'belluxor': (E('BENLUXE', (24, 24, 28), BLANC, 'baton', 0.18, 0.2), dict(metier='beaute', rang='P', c=(28, 28, 32), cadre=(170, 150, 110), bas=0.35)),
}
# enseigne qui sert d'une case à l'autre
for k, (e, d) in C.items():
    if e: ER.RUE[k] = e
    BO.BOUTIQUES[k] = B(ens=k, **{x: y for x, y in d.items()})

# travées, de l'ouest à l'est : une clef de commerce, `p-…` une porte, `h` une baie d'hôtel, `H` son entrée ; après un point, la bâche de l'arcade
RANGS = {
    ('rivoli', 0): 'aldwick aldwick aldwick p-vert dorette.dorette lunettes daphnis p-bois smythe smythe begonia.rouge begonia.rouge p-noir bimbeloterie smythe.smythe smythe.smythe smythe.smythe',
    ('rivoli', 1): 'candide candide candide candide marigny p-bois theobrome.theobrome cadeaux.rose opaline.opaline opaline p-bois bimbeloterie format celeste p-noir souverain.souverain souverain.souverain souverain.souverain souverain.souverain',
    ('rivoli', 2): 'plume plume plume plume plume plume plume h h h h h h H ponant.ponant ponant.ponant ponant.ponant H filafil filafil h h senteurs.senteurs senteurs.senteurs',
    ('rivoli', 3): 'valmont valmont valmont valmont cavejardin p-bleu ladorinette.ladorinette h.mauricet H.mauricet h.mauricet h.mauricet h.mauricet H.mauricet H.mauricet h.mauricet h.mauricet h.mauricet h.mauricet h.mauricet p-fer angelotta.angelotta angelotta.angelotta angelotta.angelotta galiviani.galiviani galiviani.galiviani galiviani.galiviani p-bois senteurs p-vert melisandre.melisandre melisandre.melisandre p-vert B h h B cristaux.cristaux p-bois cristaux.cristaux cristaux.cristaux leparc',
    ('rohan', 0): 'paname paname bimbeloterie p-bois gentil.creme clartine clartine parfums p-vert virgule augustine p-bois feuillants.creme feuillants.creme feuillants.creme',
    ('rohan', 1): 'goupil change p-fer cadeaux lutece.creme lutece lutecienne.rose self.self tour.jaune tour.jaune p-bois albion.albion albion.albion H.albion albion.albion ourson ourson p-bleu tabac chic mabelle.mabelle p-rouge westerly p-noir gourmande.gourmande',
    ('rohan', 2): 'bimbeloterie.cadeaux bimbeloterie.cadeaux auxfeuillants auxfeuillants p-bois manege.manege manege.manege manege.manege manege.manege',
    ('rohan', 3): 'h h h p-verre H.regalia p-verre p-verre ocre ocre p-vert change palaissouvenirs palaissouvenirs bimbeloterie p-noir p-noir palaissouvenirs p-vert douceurs sucrerie louvreadeux galerie galerie clartine p-bois macadams macadams macadams macadams',
    ('rohan', 4): 'caniche caniche delutece delutece p-bois monpaname arcade p-bois ditelle ditelle bimbeloterie bimbeloterie p-noir oulala oulala arcades arcades p-noir popart.popart popart.popart sovanne p-bois dupalais belluxor belluxor belluxor belluxor'}
# bâches : (toile, texte, couleur, genre, second texte)
BACHES = {'dorette': ((44, 40, 38), 'Dorette', (250, 214, 60), 'main'), 'rouge': ((196, 44, 52), 'CAFÉ', CREME, 'baton'), 'smythe': (MARINE, 'SMITH&SUN', BLANC, 'baton'), 'theobrome': ((44, 43, 46), 'EDWARD', (232, 92, 62), 'plume'), 'rose': ((214, 60, 126), 'PARIS', BLANC, 'main'), 'opaline': ((232, 226, 212), 'SAGIL', (130, 104, 66), 'plume'),
          'souverain': ((240, 238, 232), "L'IMPÉRIAL", (40, 44, 64), 'plume'), 'ponant': ((92, 66, 50), 'THE WESTIE', (236, 206, 140), 'plume'), 'senteurs': ((240, 238, 232), 'SENTEURS', NOIR, 'baton'), 'ladorinette': ((186, 208, 168), 'LADORÉE', (150, 112, 52), 'plume'), 'mauricet': ((92, 148, 118), 'Le Maurice', (232, 206, 130), 'plume'), 'angelotta': ((244, 240, 230), 'ANGÉLICA', (110, 84, 62), 'plume'),
          'galiviani': ((242, 239, 230), 'GALIGNARD', (52, 66, 58), 'plume'), 'melisandre': ((112, 48, 38), 'MARC DEROCHE', (240, 206, 120), 'plume'), 'cristaux': ((238, 214, 130), 'CRISTAL', (110, 80, 40), 'plume'), 'creme': ((240, 234, 218), '', NOIR, 'plume'), 'self': ((48, 46, 48), 'SELF DU JARDIN', BLANC, 'baton'), 'cadeaux': ((176, 40, 44), 'CADEAUX', CREME, 'baton'), 'jaune': ((238, 208, 112), 'CADEAUX', (110, 74, 40), 'plume'),
          'albion': ((40, 44, 50), 'HÔTEL SAINT-JAMES & ALBANIE', (226, 226, 222), 'plume'), 'mabelle': ((44, 52, 116), 'PANAME', BLANC, 'baton'), 'gourmande': ((40, 92, 104), 'GOURMANDE', (250, 226, 160), 'plume'), 'manege': ((242, 238, 226), 'LE MANÈGE', (110, 82, 50), 'plume'), 'regalia': ((112, 30, 36), 'HÔTEL RÉGINE', (240, 206, 130), 'plume'), 'popart': ((236, 234, 226), 'ARTY CAFFE', (206, 66, 54), 'baton')}
ER.RUE['brighthelm'] = E('HÔTEL BRIGHTOWN', PIERRE, (176, 130, 50), 'plume', 0.18, 0.2)
ER.RUE['rohan'] = E('PAVILLON DE ROHAN', PIERRE, (96, 86, 70), 'plume', 0.18, 0.5)
BLASON = ('mauricet', 'souverain', 'regalia', 'theobrome')
TERRASSES = {'begonia': (170, 34, 40), 'souverain': (226, 222, 210), 'gentil': (198, 206, 196), 'feuillants': (232, 228, 214), 'goupil': (60, 56, 52), 'manege': (214, 190, 140), 'arcades': (120, 40, 36), 'popart': (232, 232, 228), 'ladorinette': (190, 210, 186)}


# ------------------------------------------------------------------ images
def _toile(l, h, c, px=PX, k=4): im = Image.new('RGB', (round(l * px) * k, round(h * px) * k), tuple(int(v) for v in c)); d = ImageDraw.Draw(im); s = px * k; return im, lambda x0, z0, x1, z1, q: d.rectangle([x0 * s, (h - z1) * s, x1 * s, (h - z0) * s], fill=tuple(int(min(255, v)) for v in q)), d, s


def _fin(im, k=4, bruit=0.02, g=1):
    a = np.asarray(im.resize((im.width // k, im.height // k), Image.LANCZOS), float); r = np.random.RandomState(g).normal(size=a.shape[:2] + (1,)); h = np.linspace(1.04, 0.86, a.shape[0])[:, None, None]
    return np.clip(a * (1 + bruit * r) * h, 0, 255).astype(np.uint8)


def porte(c, g, verre=False):
    """Porte cochère à deux vantaux : imposte, trois panneaux moulurés par vantail, heurtoirs ; `verre` : vantaux vitrés d'un hôtel."""
    l = X1 - X0; im, r, d, s = _toile(l, H, teinte(c, 0.55)); m = l / 2
    r(0.1, 0, l - 0.1, 3.3, c); r(0.1, 2.72, l - 0.1, 2.8, teinte(c, 1.35)); r(0.1, 2.68, l - 0.1, 2.72, teinte(c, 0.5)); r(0.25, 2.88, l - 0.25, 3.2, teinte(c, 0.8)); r(0.3, 2.92, l - 0.3, 3.16, (44, 46, 48) if verre else teinte(c, 1.12))
    for k in (-1, 1):
        a, b = sorted((m + k * 0.04, m + k * (l / 2 - 0.16)))
        for z0, z1 in ((0.32, 0.95), (1.05, 1.95), (2.05, 2.6)):
            r(a + 0.12, z0, b - 0.12, z1, teinte(c, 0.55)); r(a + 0.15, z0, b - 0.12, z1 - 0.03, teinte(c, 1.4)); r(a + 0.15, z0 + 0.03, b - 0.15, z1 - 0.03, (52, 50, 46) if verre and z0 > 1 else teinte(c, 1.04))
            if verre and z0 > 1: r(a + 0.2, z0 + 0.06, b - 0.45, z1 - 0.1, (196, 152, 92)); r(b - 0.4, z0 + 0.1, b - 0.2, z1 - 0.06, (112, 92, 66))
            elif z0 != 1.05: r(a + 0.24, z0 + 0.12, b - 0.24, z1 - 0.12, teinte(c, 0.86))
        d.ellipse([(m + k * 0.22 - 0.07) * s, (H - 1.32) * s, (m + k * 0.22 + 0.07) * s, (H - 1.18) * s], fill=(206, 168, 86)); r(m + min(k * 0.2, k * 0.75), 0.02, m + max(k * 0.2, k * 0.75), 0.22, teinte(c, 0.7) if not verre else (190, 156, 84))
    r(m - 0.02, 0, m + 0.02, 2.68, teinte(c, 0.35)); return _fin(im, g=g)


def porte_fer(g=3):
    """Porte de fer forgé et de bronze sur un cadre de marbre vert (photo) : rosaces, rayons, tiges dorées."""
    l = X1 - X0; im, r, d, s = _toile(l, H, (44, 66, 56)); q = np.random.RandomState(5); [d.line([(q.rand() * l * s, q.rand() * H * s), (q.rand() * l * s, q.rand() * H * s)], fill=(74, 98, 86), width=3) for _ in range(26)]; r(0.55, 0, l - 0.55, 3.1, (22, 24, 24)); o = (176, 132, 66)
    for k in range(9): x = 0.6 + (l - 1.2) * k / 8; r(x - 0.012, 0.1, x + 0.012, 3.05, (72, 72, 68))
    for z, e in ((0.62, 0.42), (1.7, 0.5), (2.72, 0.32)): d.ellipse([(l / 2 - e) * s, (H - z - e) * s, (l / 2 + e) * s, (H - z + e) * s], outline=o, width=round(0.035 * s)); [d.line([(l / 2 * s, (H - z) * s), ((l / 2 + e * math.cos(a)) * s, (H - z + e * math.sin(a)) * s)], fill=o, width=round(0.02 * s)) for a in np.arange(0, 6.28, 0.785)]
    [r(0.55, z, l - 0.55, z + 0.05, o) for z in (0.12, 1.12, 2.3, 3.02)]; return _fin(im, g=g)


def baie(l=1.72, h=2.5, g=9):
    """Croisée d'hôtel : bois sombre, voilages, lustres allumés dedans, appui de verre dépoli."""
    im, r, d, s = _toile(l, h, (78, 70, 56)); r(0.07, 0.07, l - 0.07, h - 0.07, (46, 40, 34)); q = np.random.RandomState(2)
    for x, z in ((0.55, 1.75), (1.2, 1.6), (0.9, 1.95)): [d.ellipse([(x + u - 0.03) * s, (h - z - v - 0.04) * s, (x + u + 0.03) * s, (h - z - v + 0.04) * s], fill=(255, 214, 140)) for u, v in q.randn(9, 2) * 0.08]
    for k in range(7): [r(a + 0.055 * k, 0.4, a + 0.055 * k + 0.04, h - 0.1, teinte((206, 198, 176), 0.75 + 0.3 * (k % 2))) for a in (0.09, l - 0.09 - 0.385)]
    r(0.07, 0.07, l - 0.07, 0.42, (126, 150, 142)); [r(x - 0.03, 0.07, x + 0.03, h - 0.07, (108, 94, 72)) for x in (0.08, l / 2, l - 0.08)]; [r(0.07, z, l - 0.07, z + 0.035, (108, 94, 72)) for z in (0.42, 1.2, 1.95)]; return _fin(im, g=g)


def bache(cle, px=44):
    """Bâche en demi-lune, vue de la rue : toile à lés, lambrequin, nom. Assombrie d'autant que la matière des boutiques éclaircit."""
    c, texte, t, genre = BACHES[cle]; l, h = 2 * R, ZI + R - Z_BACHE; k = 4; im = Image.new('RGB', (round(l * px) * k, round(h * px) * k), c); d = ImageDraw.Draw(im); s = px * k
    for i in range(6): d.line([(l * i / 5 * s, 0), (l * i / 5 * s, h * s)], fill=teinte(c, 0.93), width=round(0.012 * s))
    d.rectangle([0, (h - 0.27) * s, l * s, (h - 0.25) * s], fill=teinte(c, 0.72)); z = 0.62
    if cle in BLASON: x, y = l / 2 * s, (h - 1.18) * s; u = 0.24 * s; d.polygon([(x - u * 0.8, y - u), (x + u * 0.8, y - u), (x + u * 0.8, y + u * 0.2), (x, y + u * 1.1), (x - u * 0.8, y + u * 0.2)], outline=t, width=round(0.03 * s)); [d.ellipse([x + v * u - u * 0.22, y - u * 1.5 - u * 0.22, x + v * u + u * 0.22, y - u * 1.5 + u * 0.22], fill=t) for v in (-0.6, 0, 0.6)]; z = 0.5
    if texte:
        esp, e = 0.2, 0.18; L = ER.large(texte, esp, e); q = min(0.42, (l * 0.8) / L); w = L * q; ER.ecrire(d, (l - w) / 2 * s, (h - z + q / 2) * s, q * s, texte, t, e, esp, genre, 0.0)
        q2 = min(0.15, l * 0.6 / L); ER.ecrire(d, (l - L * q2) / 2 * s, (h - 0.05) * s, q2 * s, texte, t, e, esp, genre, 0.0)
    a = (np.asarray(im.resize((im.width // k, im.height // k), Image.LANCZOS), float) / 255) ** 2.2 / (np.array(RENVOI) * BO.GAIN * 0.92); return np.clip(255 * a ** (1 / 2.2), 0, 255).astype(np.uint8)


PORTES = {'p-bois': lambda: porte((132, 84, 46), 1), 'p-noir': lambda: porte((52, 50, 50), 2), 'p-vert': lambda: porte((34, 70, 58), 3), 'p-bleu': lambda: porte((44, 68, 118), 4), 'p-rouge': lambda: porte((156, 30, 34), 5), 'p-fer': porte_fer, 'p-verre': lambda: porte((112, 58, 36), 6, True), 'H': lambda: porte((74, 40, 32), 7, True)}


def _livres():
    """Un métier de plus pour `pieces_vitrine` : les piles et les présentoirs des librairies, les étals de souvenirs, le cristal, les tableaux."""
    import pieces_vitrine as PV, silhouettes as SI, random
    T = SI.Toile; L = [(168, 44, 40), (38, 62, 110), (232, 220, 190), (46, 92, 70), (214, 156, 60), (90, 50, 84), (230, 230, 226), (40, 40, 44)]
    def rect(l, h, f, g):
        def faire(): t = T(l, h, 34); r = random.Random(g); f(t, r); return t
        return faire
    def presentoir(t, r):
        for z in (0.0, 0.42, 0.84):
            t.rect(0.02, z, 1.28, z + 0.05, (96, 74, 52)); x = 0.05
            while x < 1.1: w, h = 0.17 + 0.07 * r.random(), 0.28 + 0.06 * r.random(); c = L[r.randrange(8)]; t.rect(x, z + 0.05, x + w, z + 0.05 + h, c); t.rect(x + 0.025, z + 0.05 + h * 0.55, x + w - 0.025, z + 0.05 + h * 0.8, teinte(c, 1.5) if sum(c) < 400 else (120, 60, 50)); x += w + 0.03
    def piles(t, r):
        for x in (0.02, 0.36, 0.7):
            z = 0.0
            for k in range(5 + r.randrange(3)): e = 0.05 + 0.03 * r.random(); t.rect(x + 0.02 * r.random(), z, x + 0.29, z + e, L[r.randrange(8)]); z += e + 0.004
            t.rect(x + 0.05, z, x + 0.24, z + 0.27, L[r.randrange(8)])
    def tourniquet(t, r):
        t.rect(0.29, 0.0, 0.33, 1.75, (70, 70, 72))
        for j in range(6): [t.rect(0.03 + 0.19 * i, 0.3 + 0.24 * j, 0.19 + 0.19 * i, 0.5 + 0.24 * j, ((228, 226, 216), (70, 130, 190), (222, 88, 70), (244, 200, 90), (110, 160, 110))[r.randrange(5)]) for i in range(3)]
    def tissus(t, r):
        for i in range(7): c = ((232, 230, 224), (40, 48, 84), (196, 42, 48), (52, 52, 56), (226, 150, 170), (120, 160, 190))[r.randrange(6)]; x = 0.04 + 0.19 * i; t.poly([(x, 1.7), (x + 0.24, 1.7), (x + 0.22, 0.85), (x + 0.02, 0.85)], c); t.rect(x + 0.07, 1.2, x + 0.17, 1.34, teinte(c, 1.6) if sum(c) < 380 else (196, 42, 48))
        for i in range(5): c = ((214, 60, 60), (244, 206, 90), (80, 130, 170))[i % 3]; t.rect(0.1 + 0.26 * i, 0.1, 0.3 + 0.26 * i, 0.42, c); t.rect(0.15 + 0.26 * i, 0.42, 0.25 + 0.26 * i, 0.56, teinte(c, 0.6))
    def tours(t, r):
        for i, h in enumerate((0.9, 0.62, 1.2, 0.5, 0.75)): x = 0.14 + 0.25 * i; t.poly([(x - 0.12, 0.0), (x - 0.03, h * 0.45), (x - 0.008, h), (x + 0.008, h), (x + 0.03, h * 0.45), (x + 0.12, 0.0), (x + 0.06, 0.0), (x, h * 0.18), (x - 0.06, 0.0)], ((176, 130, 62), (120, 118, 116), (206, 170, 92), (196, 70, 90), (90, 80, 74))[i])
    def vases(t, r):
        for z in (0.0, 0.62): t.rect(0.0, z, 1.3, z + 0.03, (236, 232, 220)); [(t.poly([(x - 0.08, z + 0.03), (x + 0.08, z + 0.03), (x + 0.05, z + 0.2), (x + 0.11, z + h), (x - 0.11, z + h), (x - 0.05, z + 0.2)], c), t.rect(x - 0.06, z + h - 0.12, x - 0.03, z + h - 0.02, (255, 255, 250))) for x, h, c in ((0.16, 0.42, (200, 222, 232)), (0.42, 0.5, (150, 40, 60)), (0.68, 0.36, (222, 232, 236)), (0.94, 0.48, (60, 96, 160)), (1.17, 0.4, (214, 226, 222)))]
    def bouteilles(t, r):
        for z in (0.0, 0.5, 1.0): t.rect(0.0, z, 1.3, z + 0.04, (120, 84, 52)); [(t.rect(x, z + 0.04, x + 0.09, z + 0.28, c), t.rect(x + 0.03, z + 0.28, x + 0.06, z + 0.4, c), t.rect(x + 0.005, z + 0.1, x + 0.085, z + 0.2, (236, 226, 200))) for x, c in ((0.05 + 0.125 * i, ((34, 58, 40), (70, 26, 34), (188, 160, 80), (30, 32, 36))[r.randrange(4)]) for i in range(10))]
    def tableau(c, d):
        def f(t, r): t.rect(0, 0.0, 1.2, 1.5, (52, 40, 32)); t.rect(0.06, 0.06, 1.14, 1.44, c); [t.trait([(0.1 + r.random(), 0.15 + 1.2 * r.random()), (0.1 + r.random(), 0.15 + 1.2 * r.random())], d[r.randrange(len(d))], 0.09) for _ in range(16)]
        return f
    def affiche(t, r): t.rect(0, 0, 1.2, 1.5, (176, 40, 34)); t.ell(0.6, 0.98, 0.42, 0.2, (232, 164, 76)); t.rect(0.2, 0.7, 1.0, 0.86, (92, 50, 34)); t.rect(0.16, 0.62, 1.04, 0.7, (110, 170, 70)); t.rect(0.2, 0.4, 1.0, 0.6, (232, 170, 84))
    def coussins(t, r): [t.ell(0.35 + 0.6 * i, 0.16, 0.3, 0.15, c) for i, c in enumerate(((70, 120, 170), (214, 170, 110)))]; [(t.ell(x, 0.5, 0.17, 0.2, c), t.ell(x, 0.78, 0.13, 0.12, c), t.ell(x - 0.12, 0.76, 0.05, 0.12, teinte(c, 0.7)), t.ell(x + 0.12, 0.76, 0.05, 0.12, teinte(c, 0.7))) for x, c in ((0.35, (236, 232, 224)), (0.95, (150, 100, 66)))]
    N = {'livres1': rect(1.3, 1.3, presentoir, 1), 'livres2': rect(1.3, 1.3, presentoir, 2), 'livres3': rect(1.05, 0.95, piles, 3), 'cartes': rect(0.62, 1.78, tourniquet, 4), 'tricots': rect(1.42, 1.72, tissus, 5), 'tours': rect(1.3, 1.22, tours, 6), 'vases': rect(1.3, 1.16, vases, 7), 'bouteilles': rect(1.3, 1.44, bouteilles, 8), 'tableau1': rect(1.2, 1.5, tableau((232, 200, 150), ((190, 80, 40), (60, 90, 120), (240, 236, 220))), 9), 'tableau2': rect(1.2, 1.5, tableau((70, 100, 130), ((230, 190, 90), (200, 60, 50), (236, 236, 230))), 10), 'burger': rect(1.2, 1.5, affiche, 11), 'chiens': rect(1.3, 0.95, coussins, 12)}
    PV.PIECES.update(N); PV.FONDS['f-livres'] = ((92, 66, 46), (62, 44, 32), PV.etagere('flacons', (104, 74, 50), L, 11)); PV.FONDS['f-bazar'] = ((226, 222, 212), (196, 190, 178), PV.etagere('plis', (214, 208, 196), [(232, 230, 224), (40, 48, 84), (196, 42, 48), (52, 52, 56), (226, 150, 170), (244, 206, 90)], 12))
    PV.METIERS.update({'livres': (('f-livres',), (110, 78, 54), (96, 70, 50), ('livres1', 'livres3', 'livres2')), 'souvenirs': (('f-bazar',), (170, 160, 146), (222, 216, 204), ('cartes', 'tricots', 'tours')), 'cristal': (('f-flacons',), (214, 206, 190), (236, 230, 218), ('vases',)), 'vins': (('f-boites',), (120, 84, 56), (90, 62, 44), ('bouteilles',)), 'galerie': (('f-blanc',), (150, 120, 90), (236, 232, 224), ('tableau1', 'tableau2')), 'hamburger': (('f-bistro',), (170, 160, 140), (226, 220, 206), ('burger', 'comptoir')), 'animaux': (('f-sable',), (196, 160, 120), (236, 224, 200), ('chiens',))}); PV.pieces.cache_clear()


_livres()


class Galerie:
    """Les travées garnies d'un lieu. `P` : la rue (`rue_arcades.Rue`), `V` : le relief du mobilier ; `solide(x, y, hw, hh, marque, z)`."""
    def __init__(self, nom, P, V, O, solide, rangs):
        self.P, self.V, self.solide = P, V, solide; self.rangs = {k: [q.split('.') for q in v.split()] for (n, k), v in RANGS.items() if n == nom}
        dits = {q[0] for L in self.rangs.values() for q in L} | set(rangs); plus = {n: (f(), 1, 1, None) for n, f in PORTES.items() if n in dits}; plus['baie'] = baie(), 1, 1, None
        if 'B' in dits: plus['H'] = PORTES['H'](), 1, 1, None; plus['ens-brighthelm'] = np.asarray(ER.peindre('brighthelm', 26, round(2.7 * 58))), 1, 1, None
        for k, l, h in (('metro', 1.67, 0.48), ('bus', 0.64, 0.35)): plus['ens-' + k] = np.asarray(ER.peindre(k, round(h * 60), round(l * 60))), 1, 1, None
        for q in {q[1] for L in self.rangs.values() for q in L if len(q) > 1}: plus['bache-' + q] = bache(q), 1, 1, None
        self.BO = BO.Boutiques(V, O, [(-1, 0.0, X1 - X0, k) for k in sorted(dits) if k in C], plus=plus)

    def devant(self, F):
        """Le front des boutiques, au fond de la galerie de `F`."""
        return BO.Devanture(self.BO.E[-1], F.P(0, 0, -FOND)[:2], F.P(F.L, 0, -FOND)[:2], self.BO)

    def travee(self, F, s, t, cle, plate=False):
        """Fond d'une travée : les piles et l'entresol de pierre, puis ce que dit la clef."""
        P, w = self.P, t - s; X = lambda x: s + x * w / W; V = lambda z: z / AR.Z_CONSOLE; Q = lambda a, za, b, zb, case='nu', d=-FOND: P.pan(F, X(a), za, X(b), zb, d, case, (a / W, V(za), b / W, V(zb)) if case != 'nu' else (0, 0, min(1, (b - a) / W), min(1, (zb - za) / W)), 'ombre'); D = self.devant(F); a, b = X(X0), X(X1)
        Q(0, 0, X0, H); Q(X1, 0, W, H); Q(0, H, W, AR.Z_CONSOLE, 'vitrine')
        if cle in C: D.boutique(a, b, H, cle, lambda x, y, z0, z1: P.pan(F, x, z0, y, z1, -FOND + 0.02, 'nu', (0, 0, min(1, (y - x) / W), min(1, (z1 - z0) / W)), 'ombre')); return
        if cle == 'h':
            u, v, z0, z1 = X(0.94), X(2.66), 0.85, 3.3; Q(X0, 0, X1, z0); Q(X0, z0, 0.94, H); Q(2.66, z0, X1, H); Q(0.94, z1, 2.66, H); D.mur(u, v, z0, z1, -0.24, 'baie'); P.plat(F, u, v, -FOND - 0.24, -FOND, z1, -1, 'nu', (0, 0, 0.5, 0.1), 'ombre'); [P.flanc(F, x, -FOND, -FOND - 0.24, z0, z1, k, 'nu', (0, 0, 0.07, 0.7), 'ombre') for x, k in ((u, 1), (v, -1))]; P.plat(F, u - 0.1, v + 0.1, -FOND - 0.24, -FOND + 0.12, z0, 1, 'nu', (0, 0, 0.5, 0.1), 'ombre'); P.pan(F, u - 0.1, z0 - 0.14, v + 0.1, z0, -FOND + 0.12, 'nu', (0, 0, 0.5, 0.04), 'ombre'); return
        nom = 'H' if cle == 'B' else cle; z = 2.72 if cle == 'B' else H
        D.mur(a, b, 0.03, z, -0.3, nom); P.plat(F, a, b, -FOND - 0.3, -FOND, z, -1, 'nu', (0, 0, 0.5, 0.1), 'ombre'); [P.flanc(F, x, -FOND, -FOND - 0.3, 0, z, k, 'nu', (0, 0, 0.09, 0.9), 'ombre') for x, k in ((a, 1), (b, -1))]
        if cle == 'B': D.mur(a, b, z, H, 0.04, 'ens-brighthelm')
        if cle in 'HB': [self.applique(D, x) for x in (X(0.2), X(W - 0.2))]

    @staticmethod
    def applique(D, s):
        """Lanterne de bronze au mur, de part et d'autre d'une entrée d'hôtel."""
        D.bloc(s - 0.03, s + 0.03, 0.0, 0.2, 2.62, 2.68, (70, 56, 40), 'fhb'); D.bloc(s - 0.1, s + 0.1, 0.08, 0.28, 2.2, 2.6, (255, 226, 160), 'fgd', lampe=True); D.bloc(s - 0.12, s + 0.12, 0.06, 0.3, 2.6, 2.66, (60, 48, 36), 'fgdh')

    def bache(self, F, c, cle):
        """Toile en demi-lune dans le haut de l'arcade, derrière la lanterne ; son revers est la toile unie."""
        M = self.BO.E[-1].rasant; u0, u1, v0, v1 = self.BO.uv('bache-' + cle, 0, 1, 0, 1); h = ZI + R - Z_BACHE; r = R - 0.02; A = [(-r, Z_BACHE), (r, Z_BACHE)] + [(r * math.cos(math.pi * k / 8), ZI + r * math.sin(math.pi * k / 8)) for k in range(9)]
        for g in (1, -1):
            n0 = M.n(); n = F.v(0, g)
            for x, z in A: p = F.P(c + x, z, D_BACHE + 0.015 * g); a, b = (x / (2 * R) + 0.5, (z - Z_BACHE) / h) if g > 0 else (0.03, 0.05); M.a['position'] += [p[0], p[2], -p[1]]; M.a['normal'] += [n[0], n[2], -n[1]]; M.a['uv'] += [u0 + (u1 - u0) * a, v0 + (v1 - v0) * b]; M.a['aFen'] += [0.0] * 4
            for k in range(1, len(A) - 1): M.idx += [n0, n0 + k, n0 + k + 1] if g > 0 else [n0, n0 + k + 1, n0 + k]

    def garnir(self, F, i, s, t, q):
        """Ce qui sort devant : guéridons et chaises d'un café, ifs en caisse d'un hôtel. Un solide par groupe, bas, contre la devanture."""
        cle, c = q[0], (s + t) / 2; o = F.P(c, 0, -FOND)[:2]; T = Repere(self.V, *o, math.atan2(F.n[1], F.n[0]))       # x vers la rue, y le long
        if cle in TERRASSES: [self.table(T, 0.72, y, TERRASSES[cle], i) for y in (-0.72, 0.72)]; x, y = T.p(0.72, 0.0); self.pose(F, x, y, 1.42, 0.34, 0.8)
        elif cle == 'h' and len(q) > 1 and i % 2 or cle == 'B':
            for y in ((1.8,) if cle == 'h' else (-1.62, 1.62)):
                T.bloc(0.16, y - 0.24, 0.64, y + 0.24, 0.0, 0.55, (112, 160, 130), 'hsnoe'); T.prisme(0.4, y, 0.22, 0.02, 0.55, 1.5, 7, (52, 78, 44)); p = T.p(0.4, y); self.pose(F, *p, 0.24, 0.24, 1.4)

    def pose(self, F, x, y, le_long, travers, z): h, w = (le_long, travers) if abs(F.t[1]) > abs(F.t[0]) else (travers, le_long); self.solide(x, y, w, h, 'zone-bac', z)

    def table(self, T, x, y, c, i):
        """Guéridon de fonte à plateau clair et deux chaises de rotin, dos à la devanture et de côté."""
        T.prisme(x, y, 0.29, 0.29, 0.7, 0.73, 6, (222, 218, 208)); T.prisme(x, y, 0.03, 0.03, 0.03, 0.7, 3, (40, 40, 42))
        for s in (-1, 1):
            v = y + s * 0.5; T.bloc(x - 0.2, v - 0.19, x + 0.2, v + 0.19, 0.43, 0.47, c, 'hsnoe'); T.bloc(x - 0.2, v + s * 0.17 - 0.015, x + 0.2, v + s * 0.17 + 0.015, 0.47, 0.86, c, 'hsnoe')
            T.bloc(x - 0.17, v - 0.015, x + 0.17, v + 0.015, 0, 0.43, (120, 88, 54), 'sn')
