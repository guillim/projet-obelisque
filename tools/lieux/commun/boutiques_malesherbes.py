"""Boulevard Malesherbes, de la Madeleine à Saint-Augustin (T584) : ses commerces, relevés sur photos d'avril et de juin 2025 du nord de y 117, à l'estime
au sud (docs/details-malesherbes.md), l'hôtel Sédille (n° 28) et les rampes du parc de stationnement. Constructeur `boutiques_malesherbes` : une croisée de
rues (`croisee.py`) dont les boutiques sont celles du boulevard (`boutiques_boulevard.py`, `style.boulevard`), plus les lignes ci-dessous. Pièces en plus dans
`style.pieces` : `kiosque` { `x`, `y`, `cap`, `hw`, `hh`, `haut` } et `rampe` { `x0`, `y0`, `x1`, `y1`, `bas` : 1 si elle descend vers les y croissants, -1 sinon }. Aucun vrai nom ici : `enseignes.md`."""
import io, json, math, os

import numpy as np
from PIL import Image

import boutiques as BO
import boutiques_boulevard as BL
import croisee as C
import enseignes_rue as ER
from boutiques import B, BLANC, NOIR, PIERRE
import grand_magasin as GM
import facades as FC
from enseignes_rue import E
from silhouettes import teinte
from repere import Repere, dedans
import voisin as VS
from repere import RepereLieu
from voisin import joindre
from zones_outils import VERS_SOLEIL, ReliefRenvoi, trancher
from facades import RENVOI
import raccord as RA

OR, CREME, BLOND, CHENE, FONTE = (206, 172, 98), (240, 232, 208), (216, 208, 190), (150, 100, 54), (36, 38, 40)
BETON, FOND_RAMPE = (150, 146, 138), ((66, 66, 70), (50, 50, 54), (36, 36, 40), (24, 24, 27), (15, 15, 17), (9, 9, 10))


def losange(d, x, y, t, c, f): ER.poly(d, x, y, t, c, [(0.0, 0.44), (0.4, 0.0), (0.0, -0.44), (-0.4, 0.0)])


ER.RUE.update({
    # côté sud-ouest, de la Madeleine vers Saint-Augustin
    'm-tesselia': E('TESTA', (26, 26, 28), BLANC, 'baton', 0.18, 0.5), 'm-samsonnet': E('SAMSING', (17, 17, 19), BLANC, 'baton', 0.2, 0.3), 'm-pinson': E('PINEL & PINELLE', (24, 24, 26), BLANC, 'baton', 0.17, 0.3),
    'm-banque-r': E('BANQUE', (200, 16, 46), BLANC, 'baton', 0.2, 0.3), 'm-mesurier': E('Mettez', (36, 56, 44), OR, 'plume'), 'm-brogan': E('ROWEN', (35, 33, 31), (236, 230, 214), 'plume', 0.18, 0.4),
    'm-menfort': E('Mainfield', (150, 62, 44), (244, 236, 214), 'plume'), 'm-stanbrook': E('STONEBRIDGE', (58, 60, 70), BLANC, 'baton', 0.18, 0.3), 'm-genereuse': E('SOCIÉTÉ GÉNÉREUSE', (18, 18, 20), BLANC, 'baton', 0.2, 0.26, emb=losange, ce=(230, 0, 40)), 'm-bandeau': E('BANQUE', (20, 20, 22), (20, 20, 22), 'baton', 0.2, 0.3),
    'm-matin': E('jours', (40, 150, 130), BLANC, 'baton', 0.2, 0.18), 'm-rodrere': E('LOUIS RÔDERER', (206, 196, 174), (140, 106, 52), 'plume', 0.18, 0.3), 'm-lena': E("LINO'S", (30, 84, 60), (244, 238, 220), 'plume', 0.2, 0.4),
    'm-cafe-bd': E('Le Malesherbes', (226, 214, 184), (60, 44, 34), 'plume'), 'm-regence': E('Rébus', (26, 28, 30), BLANC, 'baton', 0.17, 0.2),
    'm-bertram': E('Betjeman & Carton', (176, 40, 38), BLANC, 'plume'), 'm-consenza': E('CONSENTINO', (22, 22, 24), BLANC, 'baton', 0.17, 0.5), 'm-pintade': E('PINTO', (20, 20, 24), BLANC, 'baton', 0.17, 0.6),
    'm-indigo': E('indigo', (30, 36, 84), BLANC, 'main', 0.2, 0.16, 0.2), 'm-bel': E('Maison Bes', (214, 52, 44), BLANC, 'plume'), 'm-mallet': E('jordan malka', (232, 228, 220), (30, 30, 32), 'baton', 0.16, 0.18),
    'm-caveneuve': E('La New Cave', (22, 22, 24), BLANC, 'plume'), 'm-vitro': E('CRISTALUNE', (24, 58, 52), OR, 'plume', 0.2, 0.5), 'm-assemble': E('COMPOTE', (70, 72, 76), BLANC, 'baton', 0.2, 0.4),
    'm-comete': E('Plante Sushi', (30, 26, 30), BLANC, 'baton', 0.18, 0.2, emb=ER.comete, ce=(226, 40, 130)), 'm-germain': E('Anthony Garson', (18, 18, 20), BLANC, 'baton', 0.16, 0.2), 'm-fermiere': E('La Belle Ferme', (63, 107, 53), BLANC, 'main', 0.2, 0.14, 0.15),
    'm-finchley': E('FINSBERRY', (26, 34, 52), OR, 'plume', 0.18, 0.4), 'm-eve': E("ADAM VISION", (238, 238, 234), (26, 26, 28), 'baton', 0.18, 0.3),
    # côté nord-est
    'm-faucheval': E('HÔTEL FAUCON', (24, 22, 24), (226, 150, 170), 'baton', 0.16, 0.5), 'm-voltalis': E('VINFASTE', (28, 30, 34), BLANC, 'baton', 0.18, 0.6), 'm-aircimes': E('AIR CHINE', (238, 236, 232), (181, 18, 27), 'baton', 0.2, 0.3),
    'm-floralie': E('Hôtel Florida', (32, 40, 48), OR, 'plume'), 'm-basilico': E('Nepita', (40, 44, 40), (236, 228, 204), 'plume'), 'm-mutuelle': E('MUTUELLE', (240, 240, 238), (36, 80, 140), 'baton', 0.2, 0.3, emb=losange, ce=(0, 150, 220)),
    'm-partages': E('mojo', (222, 226, 228), (30, 60, 110), 'baton', 0.17, 0.18), 'm-francpanier': E('franpris', (244, 242, 236), (226, 74, 30), 'baton', 0.24, 0.16), 'm-hotel': E('HÔTEL', (24, 24, 26), CREME, 'plume', 0.2, 0.5),
    'm-capeline': E('Chapel', (240, 238, 232), (24, 24, 26), 'plume', 0.18, 0.2), 'm-copie': E('COPY-STOP', (214, 36, 40), BLANC, 'baton', 0.22, 0.2), 'm-gerance': E('GÉRANCE', (22, 22, 24), BLANC, 'baton', 0.17, 0.4),
    'm-koali': E('KUONA', (132, 138, 132), (236, 238, 240), 'baton', 0.18, 0.3), 'm-agence': E('LARGIER', (206, 196, 174), (120, 96, 50), 'plume', 0.17, 0.3), 'm-tabac': E('TABAC', (40, 30, 28), (236, 64, 52), 'baton', 0.22, 0.4),
    'm-ne-pret': E('PRÊT-À-PORTER', (34, 40, 62), BLANC, 'baton', 0.17, 0.3), 'm-ne-retouches': E('Retouches', (112, 38, 44), CREME, 'plume'), 'm-ne-mode': E('MODE', (236, 232, 224), (26, 26, 28), 'baton', 0.2, 0.6),
    'm-ne-chemisier': E('Chemisier', (30, 62, 50), OR, 'plume'), 'm-ne-cordonnerie': E('CORDONNERIE', (62, 46, 38), CREME, 'baton', 0.18, 0.3),
    'm-nacre': E('La Perle Noire', (20, 20, 22), OR, 'plume'), 'm-roddys': E("RUBY'S", (226, 220, 206), (26, 26, 28), 'baton', 0.2, 0.3), 'm-cedre': E('Royal Liban', (26, 26, 28), BLANC, 'plume'), 'm-comptoir': E('Comptoir Malesherbes', (236, 232, 222), (26, 26, 28), 'plume')})

BO.BOUTIQUES.update({
    'm-tesselia': B('auto', 'P', PIERRE, 'm-tesselia', pierre=True, bas=0.15, cadre=(30, 30, 32)), 'm-samsonnet': B('telephones', 'E', (20, 20, 22), 'm-samsonnet', pierre=True, bas=0.2, cadre=(24, 24, 26)),
    'm-pinson': B('sacs', 'P', (26, 26, 28), 'm-pinson', bas=0.3, cadre=(60, 58, 56), store=(52, 52, 56)), 'm-banque-r': B('banque', 'T', (238, 236, 230), 'm-banque-r', pierre=True, cadre=(200, 16, 46), bas=0.6, porte=0.2),
    'm-mesurier': B('homme', 'E', (36, 56, 44), 'm-mesurier', 1, store=(36, 56, 44), cadre=OR), 'm-brogan': B('chaussures', 'T', (35, 33, 31), 'm-brogan', cadre=(90, 84, 78), bas=0.5),
    'm-menfort': B('chaussures', 'E', (43, 36, 33), 'm-menfort', 1, store=(150, 62, 44), cadre=(190, 150, 90), porte=0.85), 'm-stanbrook': B('homme', 'E', (58, 60, 70), 'm-stanbrook', 2, store=(30, 38, 84), cadre=(30, 38, 84), bas=0.25, fond='f-blanc'),
    'm-genereuse': B('banque', 'E', (20, 20, 22), 'm-genereuse', cadre=(34, 34, 38), bas=0.3, porte=None), 'm-genereuse0': B('banque', 'T', (20, 20, 22), 'm-bandeau', cadre=(34, 34, 38), bas=0.3, porte=0.5, fond='f-gris', pieces=()), 'm-genereuse2': B('banque', 'T', (20, 20, 22), 'm-bandeau', cadre=(34, 34, 38), bas=0.3, porte=None, fond='f-noir', pieces=()), 'm-louer': B('vide', 'T', (44, 44, 48), 'bientot', fond='f-gris'),
    'm-matin': B('bio', 'E', (240, 240, 236), 'm-matin', store=(40, 150, 130), cadre=(47, 107, 79), terrasse=(0.75,), porte=0.2), 'm-rodrere': B('cavistes', 'P', PIERRE, 'm-rodrere', pierre=True, cadre=OR, bas=0.7, porte=None),
    'm-lena': B('tables', 'E', (28, 56, 44), 'm-lena', store=(30, 84, 60), cadre=(200, 180, 130), terrasse=(0.75,), pieces=('comptoir', 'table1')), 'm-cafe-bd': B('cafe', 'E', (74, 48, 36), 'm-cafe-bd', store=(226, 214, 184), cadre=(190, 150, 90), terrasse=(0.75, 2.05)),
    'm-regence': B('hotel', 'T', (26, 28, 30), 'm-regence', fond='f-hall', bas=0.2, cadre=(60, 62, 66)),
    'm-bertram': B('the', 'E', (34, 30, 30), 'm-bertram', store=(176, 40, 38), cadre=OR, dr='dr-tasse'), 'm-rideau-vert': B('vide', 'T', (36, 110, 100), 'bientot', fond='f-rideau', porte=None, bas=0.2),
    'm-rideau-gris': B('vide', 'T', (100, 104, 108), 'travaux', fond='f-rideau', porte=None, bas=0.2), 'm-consenza': B('cuisine', 'E', (24, 24, 26), 'm-consenza', bas=0.2, fond='f-noir', cadre=(50, 50, 52)),
    'm-pintade': B('homme', 'E', (22, 22, 26), 'm-pintade', 3, bas=0.2, cadre=(44, 44, 50), fond='f-blanc', pieces=('chemise1', 'chemise3', 'chemise2')), 'm-indigo': B('mode', 'T', (30, 36, 84), 'm-indigo', 2, cadre=(70, 80, 140)),
    'm-bel': B('tables', 'E', (120, 84, 56), 'm-bel', store=(214, 52, 44), cadre=(150, 110, 76), terrasse=(0.75,), pieces=('table1',)), 'm-mallet': B('mode', 'E', (232, 228, 220), 'm-mallet', 4, pierre=True, cadre=(40, 40, 42), bas=0.15, fond='f-blanc', pieces=('tailleur1', 'manteau2')),
    'm-caveneuve': B('cavistes', 'T', (26, 24, 24), 'm-caveneuve', 1, store=(22, 22, 24), cadre=(110, 90, 70)), 'm-vitro': B('cristal', 'E', (24, 58, 52), 'm-vitro', cadre=OR, bas=0.5),
    'm-assemble': B('bio', 'T', (60, 62, 64), 'm-assemble', 1, store=(70, 72, 76), cadre=(120, 122, 124), porte=0.8), 'm-comete': B('comptoir-japonais', 'T', (22, 20, 22), 'm-comete', store=(30, 26, 30), cadre=(196, 24, 110), porte=0.2),
    'm-germain': B('homme', 'P', (18, 18, 20), 'm-germain', 1, bas=0.15, cadre=(36, 36, 40), fond='f-blanc', pieces=('costume', 'chemise2', 'costume')), 'm-fermiere': B('bio', 'T', (196, 160, 110), 'm-fermiere', store=(63, 107, 53), cadre=(63, 107, 53), pieces=('cageots', 'bocaux'), porte=0.85),
    'm-finchley': B('chaussures', 'E', (26, 34, 52), 'm-finchley', cadre=OR, bas=0.5, dr='dr-soulier'), 'm-eve': B('optique', 'T', (238, 238, 234), 'm-eve', cadre=(30, 30, 32)),
    'm-faucheval': B('hotel', 'P', (138, 113, 89), 'm-faucheval', pierre=True, cadre=(138, 113, 89), fond='f-hall'), 'm-voltalis': B('garage', 'P', (34, 36, 40), 'm-voltalis', bas=0.12, cadre=(70, 72, 76), porte=0.9),
    'm-aircimes': B('voyages', 'E', (238, 236, 232), 'm-aircimes', cadre=(181, 18, 27), bas=0.4), 'm-floralie': B('hotel', 'E', (32, 40, 48), 'm-floralie', store=(32, 40, 48), cadre=OR, fond='f-hall'),
    'm-basilico': B('tables', 'E', (53, 66, 47), 'm-basilico', store=(40, 44, 40), cadre=(120, 130, 100), terrasse=(0.75, 2.05), pieces=('table2', 'comptoir')), 'm-mutuelle': B('banque', 'E', (120, 124, 126), 'm-mutuelle', cadre=(236, 236, 232), bas=0.3, fond='f-gris', porte=0.85),
    'm-partages': B('hotel', 'E', (214, 218, 220), 'm-partages', cadre=(236, 238, 240), fond='f-hall', bas=0.1, porte=0.3), 'm-francpanier': B('bio', 'P', (238, 236, 230), 'm-francpanier', cadre=(232, 99, 42), bas=0.3, porte=0.3, pieces=('cageots', 'bocaux', 'cageots')),
    'm-hotel': B('hotel', 'E', (28, 28, 30), 'm-hotel', store=(24, 24, 26), cadre=(70, 70, 72), fond='f-hall'), 'm-capeline': B('homme', 'P', (240, 238, 232), 'm-capeline', 1, cadre=(250, 248, 244), bas=0.2, fond='f-blanc', pieces=('costume', 'chemise1', 'costume', 'chemise3')),
    'm-copie': B('envois', 'T', (214, 36, 40), 'm-copie', cadre=(214, 36, 40), bas=0.4), 'm-gerance': B('banque', 'T', (24, 24, 26), 'm-gerance', bas=0.5, fond='f-lames'),
    'm-koali': B('voyages', 'E', (132, 138, 132), 'm-koali', cadre=(170, 176, 170), bas=0.5),
    'm-agence': B('banque', 'T', (50, 44, 40), 'm-agence', pierre=True, cadre=(60, 50, 44), bas=0.6, fond='f-blanc'), 'm-tabac': B('cafe', 'T', (40, 30, 28), 'm-tabac', cadre=(170, 40, 36)),
    # T681 : le front nord-est en retrait (y 10 à 94) alignait des arcades toutes pareilles ; le relevé y dit des boutiques de vêtements, sans nom lisible : métiers en toutes lettres
    'm-ne-pret': B('mode', 'E', (34, 40, 62), 'm-ne-pret', 2, store=(34, 40, 62), cadre=(70, 80, 120)), 'm-ne-retouches': B('homme', 'T', (112, 38, 44), 'm-ne-retouches', cadre=OR, bas=0.5),
    'm-ne-mode': B('mode', 'E', (236, 232, 224), 'm-ne-mode', 4, pierre=True, cadre=(40, 40, 42), bas=0.2, fond='f-blanc'), 'm-ne-chemisier': B('homme', 'E', (30, 62, 50), 'm-ne-chemisier', 1, store=(30, 62, 50), cadre=OR),
    'm-ne-cordonnerie': B('chaussures', 'T', (62, 46, 38), 'm-ne-cordonnerie', cadre=(150, 110, 76), bas=0.5),
    'm-nacre': B('brasserie', 'P', (20, 20, 20), 'm-nacre', store=(20, 20, 22), cadre=OR, terrasse=(0.75, 2.05)), 'm-roddys': B('chaussures', 'E', (226, 220, 206), 'm-roddys', 1, pierre=True, cadre=(30, 30, 32), bas=0.4, fond='f-sable'),
    'm-cedre': B('tables', 'T', (22, 22, 24), 'm-cedre', store=(26, 26, 28), cadre=(47, 91, 58), pieces=('table2',)), 'm-comptoir': B('cafe', 'E', (40, 36, 34), 'm-comptoir', store=(236, 232, 222), cadre=(58, 42, 34), terrasse=(0.75,))})

H_SEDILLE = (5.0, 8.4, 12.0, 14.6)                                                 # planchers et corniche de l'hôtel, lus sur la photo d'avril 2025 (à 0,5 m près)
GLACE_S, VOILAGE, HUISSERIE = (62, 72, 80), (202, 204, 190), (226, 222, 212)


def _mur(F, L, bandes, T, W=0.0):
    """Un mur percé : `bandes` [(z0, z1, teinte)] de bas en haut, `T` les baies [(s0, s1, z0, z1)] ; chaque bande est coupée aux bords des baies qu'elle croise."""
    for za, zb, c in bandes:
        Z = sorted({za, zb, *(z for _, _, u, v in T for z in (u, v) if za < z < zb)})
        for z0, z1 in zip(Z, Z[1:]):
            zm = (z0 + z1) / 2; bords = [0.0] + [x for a, b, u, v in sorted(T) if u < zm < v for x in (a, b)] + [L]
            for a, b in zip(bords[::2], bords[1::2]):
                if b - a > 0.01 and z1 - z0 > 0.004: F.pan(a, b, z0, z1, W, c)


def _baie(F, a, b, z0, z1, r, mur, glace=GLACE_S, W=0.0, voilage=0.0, croisee=0.0):
    """Une baie en creux de `r` m : glace en deux tons (le bas sombre, le haut au ciel), tableaux, voussure, appui ; `voilage` : part de la hauteur tendue de voilages clairs ;
    `croisee` : hauteur relative de la traverse d'une croisée à montant central (0 : aucune)."""
    zm = z0 + (z1 - z0) * 0.55; F.pan(a, b, z0, zm, W - r, glace, 0.78); F.pan(a, b, zm, z1, W - r, tuple(int(v * 0.6 + s * 0.4) for v, s in zip(glace, (150, 176, 198))), 1.1)
    F.joue(a, W - r, W, z0, z1, mur, 1, 0.74); F.joue(b, W - r, W, z0, z1, mur, -1, 0.86); F.plat(a, b, W - r, W, z1, mur, False, 0.56); F.plat(a, b, W - r, W, z0, mur, True, 1.04)
    if voilage:
        for u, v in ((a + 0.07, (a + b) / 2 - 0.1), ((a + b) / 2 + 0.1, b - 0.07)): F.pan(u, v, z0 + 0.06, z0 + (z1 - z0) * voilage, W - r + 0.008, VOILAGE, 0.92)
    if croisee:
        zt = z0 + (z1 - z0) * croisee; F.pan((a + b) / 2 - 0.035, (a + b) / 2 + 0.035, z0, zt, W - r + 0.02, HUISSERIE); F.pan(a, b, zt - 0.035, zt + 0.035, W - r + 0.02, HUISSERIE)
        for u, v in ((a, a + 0.05), (b - 0.05, b)): F.pan(u, v, z0, z1, W - r + 0.02, HUISSERIE)
        F.pan(a, b, z0, z0 + 0.07, W - r + 0.02, HUISSERIE); F.pan(a, b, z1 - 0.05, z1, W - r + 0.02, HUISSERIE)


def _appui_fer(F, a, b, z, W=0.0, d=0.17, h=0.88):
    """Garde-corps de fer d'une croisée : dalle de pierre mince, deux lisses, barreaux."""
    F.bloc(a - 0.1, b + 0.1, W, W + d + 0.04, z - 0.1, z, teinte(BLOND, 1.07), 'fgdhb'); n = max(5, round((b - a) / 0.15))
    for u, v in ((z + 0.05, z + 0.09), (z + h - 0.04, z + h)): F.pan(a - 0.04, b + 0.04, u, v, W + d, FONTE)
    for i in range(n + 1): s = a + (b - a) * i / n; F.pan(s - 0.013, s + 0.013, z + 0.09, z + h - 0.04, W + d - 0.004, FONTE)
    for s, g in ((a - 0.04, -1), (b + 0.04, 1)): F.joue(s, W, W + d, z + h - 0.04, z + h, FONTE, g)


def _chambranle(F, a, b, z0, z1, c, W=0.0, e=0.16, d=0.09):
    """Encadrement d'une baie, en relief de `d` : deux montants et un linteau à crossettes."""
    F.bloc(a - e, a, W, W + d, z0, z1, c, 'fg'); F.bloc(b, b + e, W, W + d, z0, z1, c, 'fd'); F.bloc(a - e - 0.06, b + e + 0.06, W, W + d + 0.02, z1, z1 + e, c, 'fgdhb')


def sedille(F, s0, s1, H, pierre):
    """Hôtel Sédille (n° 28, monument historique), d'après la photo d'avril 2025 : cinq travées. Soubassement et premier étage à refends, porte de chêne à impostes grillées entre
    deux pilastres sous un entablement, quatre baies à grilles ; au premier, croisées à appuis de fer et deux cartouches ; au deuxième, long balcon de fer sur quatre consoles devant
    les trois travées du milieu, portes-fenêtres à frontons ; attique bas à tables, corniche à modillons. T681 : baies en creux de 0,3 à 0,45 m, encadrements en relief (le mur de T674
    était un seul pan, ses fenêtres des plaques à 8 mm). Sur sa propre parcelle (`v_sedille`), sans immeuble derrière lui."""
    m, L = (s0 + s1) / 2, s1 - s0; z1, z2, z3, zc = H_SEDILLE; W = 0.0; ombre, clair, joint = teinte(BLOND, 0.62), teinte(BLOND, 1.07), teinte(BLOND, 0.72)
    p = L / 5.3; X = [m + (i - 2) * p for i in range(5)]; C = [m + (i - 1.5) * p for i in range(4)]; hw = 0.64; q = F.q
    R = [(x - hw, x + hw, 1.35, 3.4) for x in X if abs(x - m) > 1]; E1 = [(x - hw, x + hw, z1 + 0.55, z1 + 2.8) for x in X]; E2 = [(x - 0.68, x + 0.68, z2 + 0.05, z2 + 2.6) for x in X]; E3 = [(x - 0.52, x + 0.52, z3 + 0.5, z3 + 1.65) for x in X]
    porte = (m - 1.25, m + 1.25, 0.0, 3.9); assises = []; z = 0.75; i = 0
    while z < z2 - 0.25: h = min(0.5, z2 - 0.2 - z); assises += [(z, z + 0.045, joint), (z + 0.045, z + h, teinte(BLOND, 1.0 if i % 2 else 0.965))]; z += h; i += 1
    _mur(F, L, [(0.0, 0.75, teinte(BLOND, 0.88)), *assises, (z2 - 0.2, z3, teinte(BLOND, 1.02)), (z3, zc, teinte(BLOND, 0.98))], [porte, *R, *E1, *E2, *E3], W)
    # --- soubassement : socle saillant à soupiraux, porte, baies à grilles
    for a, b in ((0.0, m - 1.75), (m + 1.75, L)): F.bloc(a, b, W, W + 0.08, 0.0, 0.75, teinte(BLOND, 0.9), 'fh')
    a, b, _, zp = porte; F.pan(a, b, 0.0, zp, W - 0.45, teinte(CHENE, 0.9)); F.joue(a, W - 0.45, W, 0.0, zp, clair, 1, 0.7); F.joue(b, W - 0.45, W, 0.0, zp, clair, -1, 0.82); F.plat(a, b, W - 0.45, W, zp, clair, False, 0.55)
    F.pan(m - 0.025, m + 0.025, 0.0, zp, W - 0.43, teinte(CHENE, 0.45)); F.pan(a, b, 3.5, 3.62, W - 0.42, teinte(CHENE, 0.7))
    for g in (-1, 1):
        c = m + g * 0.63; [F.pan(c - 0.47, c + 0.47, u, v, W - 0.44, teinte(CHENE, k)) for u, v, k in ((0.22, 1.05, 0.74), (1.18, 1.9, 1.12))]; F.pan(c - 0.47, c + 0.47, 2.05, 3.4, W - 0.44, (40, 46, 50))
        [F.pan(c + u - 0.014, c + u + 0.014, 2.05, 3.4, W - 0.43, FONTE) for u in (-0.3, -0.1, 0.1, 0.3)]; [F.pan(c - 0.47, c + 0.47, u, u + 0.028, W - 0.43, FONTE) for u in (2.4, 2.85, 3.2)]
        F.pan(m + g * 0.09 - 0.03, m + g * 0.09 + 0.03, 1.5, 1.72, W - 0.425, (196, 170, 96))
        e = m + g * 1.5; F.bloc(e - 0.25, e + 0.25, W, W + 0.16, 0.0, zp, clair, 'fgd'); F.bloc(e - 0.29, e + 0.29, W, W + 0.22, 0.0, 0.55, clair, 'fgdh'); F.bloc(e - 0.29, e + 0.29, W, W + 0.22, zp - 0.3, zp, clair, 'fgdb')
        l = m + g * 2.1; F.bloc(l - 0.09, l + 0.09, W + 0.02, W + 0.2, 2.85, 3.25, FONTE, 'fgdhb'); F.pan(l - 0.06, l + 0.06, 2.92, 3.18, W + 0.204, (250, 232, 176), 1.2)
    F.bloc(m - 1.85, m + 1.85, W, W + 0.24, zp, zp + 0.42, clair, 'fgdb'); F.bloc(m - 2.05, m + 2.05, W, W + 0.5, zp + 0.42, zp + 0.6, clair, 'fgdhb'); F.bloc(m - 0.26, m + 0.26, W + 0.24, W + 0.36, zp - 0.12, zp + 0.42, teinte(BLOND, 1.12), 'fgdhb')
    F.bloc(m - 1.4, m + 1.4, W, W + 0.3, 0.0, 0.1, (176, 170, 158), 'fgdh')
    for a, b, u, v in R:
        x = (a + b) / 2; _baie(F, a, b, u, v, 0.36, clair, (50, 54, 56)); _chambranle(F, a, b, u, v, clair); F.bloc(x - 0.13, x + 0.13, W + 0.11, W + 0.17, v - 0.04, v + 0.2, clair, 'fgdhb'); F.bloc(a - 0.22, b + 0.22, W, W + 0.17, u - 0.15, u, clair, 'fgdhb')
        [F.pan(x + k * (b - a) / 6 - 0.016, x + k * (b - a) / 6 + 0.016, u, v, W - 0.12, FONTE) for k in (-2, -1, 0, 1, 2)]; [F.pan(a, b, t, t + 0.035, W - 0.115, FONTE) for t in (u + 0.3, (u + v) / 2, v - 0.33)]
        [F.pan(x + k - 0.17, x + k + 0.17, 0.2, 0.46, W + 0.084, (22, 22, 24)) for k in (-0.3, 0.3)]
    # --- premier étage : bandeau, croisées à appuis de fer, cartouches sous les deux consoles du milieu
    F.bloc(0.0, L, W, W + 0.16, z1 - 0.26, z1, clair, 'fhb')
    for a, b, u, v in E1:
        _baie(F, a, b, u, v, 0.33, clair, voilage=0.7, croisee=0.74); _chambranle(F, a, b, u, v, clair); F.bloc(a - 0.3, b + 0.3, W, W + 0.2, v + 0.18, v + 0.28, clair, 'fgdhb'); _appui_fer(F, a, b, u)
    for c in C[1:3]:
        F.bloc(c - 0.24, c + 0.24, W, W + 0.1, z1 + 1.55, z1 + 2.2, clair, 'fgdh'); F.rel([q(c - 0.24, W + 0.1, z1 + 1.55), q(c + 0.24, W + 0.1, z1 + 1.55), q(c, W + 0.1, z1 + 1.15)], (*F.n, 0), clair)
        F.pan(c - 0.13, c + 0.13, z1 + 1.62, z1 + 2.08, W + 0.104, teinte(BLOND, 0.86))
    # --- deuxième étage : balcon sur consoles, portes-fenêtres à frontons
    b0, b1, zb = C[0] - 0.42, C[3] + 0.42, z2 - 0.2
    for c in C: [F.bloc(c - e, c + e, W, W + d, u, v, clair, 'fgdb') for e, d, u, v in ((0.17, 0.74, zb - 0.34, zb), (0.14, 0.44, zb - 0.68, zb - 0.34), (0.11, 0.2, zb - 1.0, zb - 0.68))]
    F.bloc(b0, b1, W, W + 0.86, zb, z2, clair, 'fgdhb'); F.bloc(0.0, b0, W, W + 0.14, zb, z2, clair, 'fhb'); F.bloc(b1, L, W, W + 0.14, zb, z2, clair, 'fhb'); n = round((b1 - b0) / 0.15)
    for u, v in ((z2 + 0.05, z2 + 0.1), (z2 + 0.26, z2 + 0.29), (z2 + 0.96, z2 + 1.02)): F.pan(b0, b1, u, v, W + 0.8, FONTE); [F.joue(s, W, W + 0.8, u, v, FONTE, g) for s, g in ((b0, -1), (b1, 1))]
    for i in range(n + 1): s = b0 + (b1 - b0) * i / n; e = 0.03 if i % 8 == 0 else 0.013; F.pan(s - e, s + e, z2 + 0.1, z2 + 0.96, W + 0.796, FONTE)
    for s, g in ((b0, -1), (b1, 1)): [F.joue(s, W + 0.16 * k - 0.014, W + 0.16 * k + 0.014, z2 + 0.1, z2 + 0.96, FONTE, g) for k in range(1, 5)]
    for i, (a, b, u, v) in enumerate(E2):
        x = (a + b) / 2; _baie(F, a, b, u, v, 0.36, clair, voilage=0.62, croisee=0.78); _chambranle(F, a, b, u, v, clair); F.bloc(a - 0.24, b + 0.24, W, W + 0.1, v + 0.16, v + 0.36, clair, 'fgd')
        F.bloc(a - 0.34, b + 0.34, W, W + 0.26, v + 0.36, v + 0.46, clair, 'fgdhb'); zf, za = v + 0.46, v + 0.86; e = b - a + 0.68
        F.rel([q(x - e / 2, W + 0.2, zf), q(x + e / 2, W + 0.2, zf), q(x, W + 0.2, za)], (*F.n, 0), clair); F.rel([q(x - e / 2 + 0.3, W + 0.204, zf + 0.06), q(x + e / 2 - 0.3, W + 0.204, zf + 0.06), q(x, W + 0.204, za - 0.12)], (*F.n, 0), teinte(BLOND, 0.9))
        for g in (-1, 1): F.rel([q(x + g * e / 2, W, zf), q(x + g * e / 2, W + 0.26, zf), q(x, W + 0.26, za + 0.04), q(x, W, za + 0.04)], (F.t[0] * g * 0.45, F.t[1] * g * 0.45, 0.89), clair)
        if i in (0, 4): _appui_fer(F, a, b, u)
    # --- attique : bandeau, petites baies, tables entre elles ; chaînes d'angle harpées des deux étages lisses
    F.bloc(0.0, L, W, W + 0.14, z3 - 0.15, z3, clair, 'fhb')
    for a, b, u, v in E3: _baie(F, a, b, u, v, 0.3, clair, (54, 64, 72)); _chambranle(F, a, b, u, v, clair, e=0.13, d=0.07); F.bloc(a - 0.18, b + 0.18, W, W + 0.12, u - 0.1, u, clair, 'fgdhb')
    for c in C: F.bloc(c - 0.62, c + 0.62, W, W + 0.04, z3 + 0.42, z3 + 1.72, teinte(BLOND, 1.05), 'fgdhb')
    k = 0; z = z2 + 0.05
    while z < zc - 1.0:
        w = 0.78 if k % 2 else 0.5
        if not z3 - 0.6 < z < z3: F.bloc(0.0, w, W, W + 0.04, z + 0.03, z + 0.44, clair, 'fd'); F.bloc(L - w, L, W, W + 0.04, z + 0.03, z + 0.44, clair, 'fg')
        z += 0.47; k += 1
    # --- corniche à modillons
    F.bloc(0.0, L, W, W + 0.16, zc - 0.62, zc - 0.44, clair, 'fhb'); n = round(L / 0.62); F.bloc(0.0, L, W, W + 0.62, zc - 0.24, zc, clair, 'fgdhb')
    for i in range(n): s = L * (i + 0.5) / n; F.bloc(s - 0.1, s + 0.1, W, W + 0.46, zc - 0.44, zc - 0.24, clair, 'fgdb')


def construire(nom, fiche):
    f = os.path.join(C.B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    M = Malesherbes(nom, fiche, json.load(open(f, encoding='utf-8'))); sim, vie, mailles, textures, mats, *reste = M.rendre()
    if 'place' in M.st: place(M, mailles, textures, mats, M.st['place'])
    return (sim, vie, mailles, textures, mats, *reste)


class PorteLien(VS.Porte):
    """Le repère d'une porte qui n'est pas celle du parent : origine (x, y), y du repère vers (nx, ny), x à sa droite."""
    def __init__(self, x, y, nx, ny): RepereLieu.__init__(self, x, y, math.degrees(math.atan2(ny, nx))); self.retour = RepereLieu(*self.lieu(0, 0), 90.0 - math.degrees(self.a))


def _sans_bande(P, noms, mailles):
    """T706 : les textures `noms` du voisin `P` (la première donne la hauteur) sans leur plus longue bande de lignes que ces maillages ne lisent pas, 16 lignes gardées de chaque côté ; leurs lectures suivent."""
    T = {t['nom']: t for t in P.doc['tex']}; H = T[noms[0]]['h']; lu = np.zeros(H + 1, bool)
    for e in mailles:
        for v in np.array(e['m'].a['uv']).reshape(-1, 2)[np.array(e['m'].idx).reshape(-1, 3)][:, :, 1]: lu[max(0, int(v.min() * H) - 16):int(v.max() * H) + 17] = True
    k = np.flatnonzero(lu); i = int(np.argmax(np.diff(k))); a, b = (int(k[i]) + 16) // 16 * 16, int(k[i + 1]) // 16 * 16; n = max(0, b - a)
    for e in mailles if n else ():
        w = np.array(e['m'].a['uv']).reshape(-1, 2); y = w[:, 1] * H; w[:, 1] = (y - n * (y > a)) / (H - n); e['m'].a['uv'] = w.reshape(-1).tolist()
    r = []
    for t in (T[q] for q in noms):
        d = H // t['h']; im = P.image(t) if t['c'] else np.asarray(Image.open(io.BytesIO(P.octets(t))).convert('RGB')); im = np.delete(im, np.s_[a // d:(a + n) // d], 0); h = im.shape[0] // 2; q = {**{k: v for k, v in t.items() if k != 'o'}, 'l': t['l'] // 2, 'h': h}
        if t['c']: v = im[:h * 2].astype(float); q['data'] = np.round((v[::2, ::2] + v[1::2, ::2] + v[::2, 1::2] + v[1::2, 1::2]) / 4).astype(np.uint8).tobytes()
        else: s = io.BytesIO(); Image.fromarray(im).resize((q['l'], h), Image.BOX).save(s, 'WEBP', quality=88, method=6); q['data'] = s.getvalue()
        r.append({**q, 'nom': 'place-' + t['nom']})
    return r


def place(B, mailles, textures, mats, r):
    """T596 : la place de la Madeleine vue du boulevard, tirée de son paquet (`voisin.raccorder`), sol compris. `style.place` : { `porte` [x, y, nx, ny] (mètres du jeu,
    normale vers la place), `barriere` [x0, x1, y] dans le repère de cette porte, `coin` (polygone de sol, mètres du jeu, premier point dans le cadre), puis les champs de `repli` }. Ses façades lisent son atlas, serré autrement que celui d'ici : il vient à demi-taille, sous un autre nom."""
    q = PorteLien(*r['porte']); au_sol = tuple(B.nom + '-' + k for k in ('sol', 'bordures', 'peinture')); n = len(mailles)
    for e in mailles:
        if e['nom'].startswith(au_sol): e['m'] = q.percer(e['m'], y=r['sol'][1])
    # T601 : le coin de trottoir devant le pan coupé du sud, hors du cadre d'ici et que la place ne dessine plus quand ce lieu est montré : au ton du sol le plus proche
    sol = next(e['m'] for e in mailles if e['nom'] == B.nom + '-sol'); P = np.array(sol.a['position']).reshape(-1, 3); i = int(np.argmin(np.hypot(P[:, 0] - r['coin'][0][0], -P[:, 2] - r['coin'][0][1]) + 1e3 * (np.abs(P[:, 1]) > 0.05)))
    sol.face([(x, y, 0.0) for x, y in r['coin']], (0, 0, 1), uv=[tuple(sol.a['uv'][2 * i:2 * i + 2])] * len(r['coin']))
    VS.raccorder(B, mailles, textures, mats, 'madeleine', q, 'loin-madeleine', 1, r); P = VS.Paquet('madeleine'); N = {m['nom']: m for m in P.doc['mats']}
    for e in mailles[n:]:
        if e['mat'].startswith('z-mur'):
            k = 'z-place-' + e['mat'][2:]
            if all(m['nom'] != k for m in mats): mats.append({**N[e['mat']], 'nom': k, 'tex': {a: 'place-' + t for a, t in N[e['mat']]['tex'].items()}})
            e['mat'] = k
    textures += _sans_bande(P, ('facade', 'facade-m'), [e for e in mailles[n:] if e['mat'].startswith('z-place-')]); mailles[:] = [e for e in mailles if e['m'].tri()]
    # T601 : la barrière du lien, contre le bord de l'aire d'ici (2,5 m passé la porte) ; elle s'enfonce quand la place est là
    W = ReliefRenvoi(B.O, (1, 1, 1), RENVOI, 0.4); RA.barriere(Repere(W, q.x, q.y, q.a), *r['barriere']); mailles.append(dict(nom='porte-madeleine', mat='vcFlat', m=W))


BLANC_M, ZINC_M, FER_GRIS, ROUX = (234, 234, 228), (128, 136, 144), (112, 116, 120), (134, 66, 46)
# glaces de l'immeuble de verre (photo 2025-04) : ciel reflété, sombre, store vert, clair, store gris rosé, vert sombre
# T681 : verre sombre (les teintes de T674, à plat, étaient d'un cyan trop vif) ; s'y mêle ce qu'il reflète : le front d'en face en bas de l'immeuble, le ciel en haut
VERRES = ((70, 92, 104), (52, 70, 82), (62, 88, 84), (88, 108, 118), (106, 100, 104), (50, 76, 72)); EN_FACE, CIEL_V = (98, 92, 82), (134, 166, 194)


def _cote(P, y, garde):
    """Ce qui reste d'un polygone du côté `garde` du plan `y`."""
    r = []
    for a, b in zip(P, P[1:] + P[:1]):
        if garde(a[1]): r.append(a)
        if garde(a[1]) != garde(b[1]): r.append((a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y))
    return r


def parcelles(batiments, R, volumes, prof=14.0):
    """T674 : les parcelles des immeubles dessinés à part (`style.volumes` à champ `parcelle` [côté, y0, y1], repère de la rue). Le relevé range ces immeubles dans des emprises
    plus longues qu'eux : chaque emprise du côté dit est coupée aux deux plans de la parcelle, qui devient une emprise à elle, un rectangle de `prof` m derrière le front. Le champ `dans`
    du volume la sort alors des rangées (`Plan.exclus`) : ni façade de l'atlas, ni relief, ni comble, ni noyau à cet endroit.
    T683 : un immeuble d'angle dit `emprise` [y0, y1] : entre ces deux plans la parcelle garde la forme de l'emprise du relevé, pan coupé et retour sur la rue de côté compris. Le
    rectangle, lui, ôtait du relevé tout ce qui n'était pas le front du boulevard : ni pan coupé ni retour n'avaient plus de façade, et son angle arrière avançait sur l'autre rue."""
    for v in volumes:
        if 'parcelle' not in v: continue
        g, y0, y1 = v['parcelle']; r, front = [], []; garde = 'emprise' in v; y0, y1 = v.get('emprise', (y0, y1))
        for b in batiments:
            P = [R.lieu(*q) for q in b.get('s', ())]
            if len(P) < 3 or abs(C.aire_s(P)) <= 60 or not 10 < min(g * x for x, _ in P) < 30 or max(y for _, y in P) <= y0 + 0.05 or min(y for _, y in P) >= y1 - 0.05: r.append(b); continue
            ici = _cote(_cote(P, y0, lambda y: y >= y0), y1, lambda y: y <= y1); front += [g * x for x, _ in ici]
            r += [{**b, 's': [list(R.jeu(*q)) for q in m]} for m in (_cote(P, y0, lambda y: y <= y0), _cote(P, y1, lambda y: y >= y1)) + ((ici,) if garde and abs(C.aire_s(ici)) > 60 else ()) if len(m) > 2]
        x = g * min(front); batiments = r + ([] if garde else [{'building': 'yes', 's': [list(R.jeu(*q)) for q in ((x, y0), (x, y1), (x + g * prof, y1), (x + g * prof, y0))]}])
    return batiments


class Pan:
    """Un front vu de dehors, versé dans le relief des façades (`-pierre`, sans portée : un immeuble ne s'efface pas à 200 m comme le relief des boutiques). Même vocabulaire que
    `grand_magasin.Front` : `s` le long, `d` vers la rue, `z`."""
    pan, plat, joue, bloc = GM.Front.pan, GM.Front.plat, GM.Front.joue, GM.Front.bloc

    def __init__(self, M, a, b): self.M, self.a, self.E = M, a, self; self.L = math.dist(a, b); self.t = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L); self.n = (self.t[1], -self.t[0])

    def q(self, s, d, z): return (self.a[0] + self.t[0] * s + self.n[0] * d, self.a[1] + self.t[1] * s + self.n[1] * d, z)

    def rel(self, P, vers, c, k=1.0, lisse=None, lampe=False): self.M.plan(P, c, vers, k)


class Malesherbes(C.Croisee):
    def __init__(self, nom, fiche, d):
        st = fiche['paquet']['style']; super().__init__(nom, fiche, {**d, 'batiments': parcelles(d['batiments'], RepereLieu(*st['repere']), st.get('volumes', []))})

    def _front(self, v):
        """Le front d'une parcelle, la rue à sa droite, et son emprise."""
        g, y0, y1 = v['parcelle']; p = self.p; c = next(p.immeubles[i][0] for i in p.exclus if dedans(p.immeubles[i][0], *v['dans'][0])); x = g * min(g * q[0] for q in c)
        return (((x, y0), (x, y1)) if g < 0 else ((x, y1), (x, y0))), c

    def _devanture(self, a, b): n = (b[1] - a[1], a[0] - b[0]); return BL.Devanture(self.BO.E[1 if n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1] > 0.3 * math.dist(a, b) else -1], a, b, self.BO)

    def v_verre(self, v):
        """N° 21-23 (photo 2025-04) : un immeuble de verre entre deux joues blanches, sans enseigne. Hall vitré sur deux niveaux à meneaux gris, deux portes de bois roux ; `rangs` rangs de
        `travees` hautes glaces entre des meneaux et des nez de plancher blancs, de teintes inégales (ciel reflété, stores verts ou gris), une sur trois sans petit ouvrant ; garde-corps
        de verre et étage en retrait à bandeau bleu. `haut` : le haut du mur de verre ; `rdc` : celui du hall ; `voisins` : la corniche du voisin à chaque bout du front, d'où ses joues se voient de côté."""
        (a, b), c = self._front(v); F = Pan(self.FA.P, a, b); D = self._devanture(a, b); L, H, r, e = F.L, v['haut'], v['rdc'], 0.7; n, m = v['travees'], v['rangs']; w, hr, zt = (L - 2 * e) / n, (H - r) / m, r - 0.4
        self.masse(c, H + 2.0); self.murs_sol.append((*a, *b, *F.n)); self.profonds.append(self.murs_sol[-1])
        for s in (0.0, L - e): F.bloc(s, s + e, 0.0, 0.04, 0.0, H + 1.3, BLANC_M, 'fgd')
        F.bloc(0.0, e, -0.9, 0.04, H + 1.3, H + 2.7, BLANC_M, 'fgdh'); F.bloc(e, L - e, -0.3, 0.06, zt, r, BLANC_M, 'fb')
        for s, g, z in ((0.0, -1, v['voisins'][0]), (L, 1, v['voisins'][1])): F.joue(s, -9.0, 0.0, z, H + 1.3, BLANC_M, g)
        # le hall : fond clair, mezzanine, banque d'accueil ; ses glaces sont celles des vitrines
        nb = 5; wb = (L - 2 * e) / nb; fond = -3.2
        D.pan(e, L - e, 0.02, 2.9, fond, (150, 138, 122), 0.8, True); D.pan(e, L - e, 2.9, 3.15, fond + 0.1, (70, 60, 52), 1.0, True); D.pan(e, L - e, 3.15, zt, fond, (132, 126, 116), 0.8, True)
        D.plat(e, L - e, fond, 0.0, 0.02, (120, 114, 106), True, 1.0, lampe=True); D.plat(e, L - e, fond, -0.3, zt, (168, 164, 156), False, 1.0, lampe=True)
        for s, g in ((e, 1), (L - e, -1)): D.joue(s, fond, -0.3, 0.02, zt, (128, 120, 108), g, 0.8, True)
        D.bloc(L / 2 - 1.7, L / 2 + 1.7, fond + 0.6, fond + 1.2, 0.02, 1.1, (120, 84, 60), 'fgdh', 1.0, True); F.pan(e, L - e, 0.0, 0.12, -0.28, FER_GRIS); F.bloc(e, L - e, -0.3, -0.22, 3.7, 3.8, FER_GRIS, 'fhb')
        for k in range(nb + 1): s = min(L - e - 0.05, max(e + 0.05, e + wb * k)); F.bloc(s - 0.05, s + 0.05, -0.3, -0.22, 0.0, zt, FER_GRIS, 'fgd')
        self._hall(D, e, L - e, fond, zt)
        for k in range(nb):
            D.verre(e + wb * k, e + wb * (k + 1), 0.12, zt, -0.3, False); sc = e + wb * (k + 0.5)
            if k % 2:                                                              # une porte à deux vantaux de bois roux
                for x in (sc - 1.2, sc + 1.1): D.bloc(x, x + 0.1, -0.3, -0.17, 0.0, 3.45, ROUX, 'fgd')
                D.bloc(sc - 1.2, sc + 1.2, -0.3, -0.17, 3.45, 3.7, ROUX, 'fb'); D.pan(sc - 0.05, sc + 0.05, 0.0, 3.45, -0.2, ROUX); D.pan(sc - 1.1, sc + 1.1, 0.0, 0.4, -0.2, ROUX)
                for x in (sc - 0.16, sc + 0.1): D.pan(x, x + 0.06, 0.95, 1.6, -0.19, (190, 180, 150))
        # les rangs de glaces
        for k in range(m):
            z0 = r + hr * k; z1 = z0 + 0.26; hb = (hr - 0.26) / 4; F.bloc(e, L - e, 0.0, 0.14, z0, z1, BLANC_M, 'fhb')
            for i in range(n):
                s = e + w * i; t = VERRES[(i * 7 + k * 5 + (i * k) % 3) % len(VERRES)]
                for j in range(4):                                                 # quatre bandes par glace : le reflet monte du front d'en face au ciel, chaque glace plus claire vers le haut
                    f = min(1.0, max(0.0, ((k + (j + 0.5) / 4) / m - 0.25) / 0.5)); f = f * f * (3 - 2 * f); F.pan(s, s + w, z1 + hb * j, z1 + hb * (j + 1), 0.0, tuple(int(0.5 * a + 0.5 * (u + (v - u) * f)) for a, u, v in zip(t, EN_FACE, CIEL_V)), 0.84 + 0.08 * j)
                if i: F.bloc(s - 0.05, s + 0.05, 0.0, 0.1, z1, z0 + hr, BLANC_M, 'fgd')
                if (i + 2 * k) % 3: u = s + w * (0.36 if (i + k) % 2 else 0.64); F.pan(u - 0.025, u + 0.025, z1, z0 + hr, 0.012, BLANC_M)
        # le haut : nez blanc, garde-corps de verre, étage en retrait
        F.bloc(e, L - e, 0.0, 0.16, H, H + 0.28, BLANC_M, 'fhb'); F.pan(e, L - e, H + 0.28, H + 1.25, -0.08, (188, 208, 214)); F.pan(e, L - e, H + 1.25, H + 1.3, -0.07, (70, 74, 78))
        F.pan(e, L - e, H, H + 2.5, -2.6, (86, 112, 122)); F.bloc(e, L - e, -2.6, -2.3, H + 2.5, H + 2.95, (120, 156, 180), 'fb')
        for s, g in ((e, 1), (L - e, -1)): F.joue(s, -9.0, -2.6, H, H + 2.95, BLANC_M, g)
        F.plat(e, L - e, -2.6, 0.0, H + 0.28, (170, 168, 160)); F.plat(e, L - e, -9.0, -2.3, H + 2.95, (150, 152, 152)); [F.bloc(u, u + 1.6, -7.0, -5.2, H + 2.95, H + 3.9, (176, 178, 176), 'fgdh') for u in (e + 1.5, L - e - 4.2)]      # T681 : terrasse, toit et ses caissons, pour la vue d'en haut

    def _hall(self, D, s0, s1, fond, zt):
        """T681 : le hall meublé (il n'avait qu'un fond gris et une banque d'accueil) : mur de lattes de bois derrière la banque, son plateau clair et ses écrans, deux ascenseurs,
        un tableau, un canapé et sa table basse, deux plantes, des suspensions, les portes de la galerie haute. Dans le relief des boutiques : s'efface à 200 m avec lui."""
        m = (s0 + s1) / 2; bois, acier, lampe = (128, 92, 60), (156, 160, 164), (255, 240, 204)
        D.pan(m - 2.7, m + 2.7, 0.02, 2.9, fond + 0.03, bois, 1.0, True); [D.pan(m - 2.7 + 0.45 * k, m - 2.62 + 0.45 * k, 0.02, 2.9, fond + 0.04, teinte(bois, 0.62), 1.0, True) for k in range(13)]
        D.bloc(m - 1.8, m + 1.8, fond + 0.55, fond + 1.26, 1.1, 1.16, (228, 224, 214), 'fgdh', 1.0, True); [D.bloc(m + g * 0.8 - 0.22, m + g * 0.8 + 0.22, fond + 0.8, fond + 0.86, 1.16, 1.5, (30, 32, 36), 'fgdh', 1.0, True) for g in (-1, 1)]
        for a in (s0 + 0.7, s0 + 1.95):                                             # ascenseurs : deux vantaux d'acier, voyant au-dessus
            D.pan(a, a + 1.0, 0.02, 2.3, fond + 0.02, acier, 1.0, True); D.pan(a + 0.49, a + 0.51, 0.02, 2.3, fond + 0.03, teinte(acier, 0.5), 1.0, True); D.pan(a - 0.08, a + 1.08, 2.3, 2.42, fond + 0.02, teinte(acier, 0.6), 1.0, True); D.pan(a + 0.42, a + 0.58, 2.5, 2.6, fond + 0.02, (250, 150, 60), 1.4, True)
        a = s1 - 3.5; D.pan(a, a + 2.6, 0.85, 2.55, fond + 0.02, (34, 58, 108), 1.0, True); D.pan(a + 0.3, a + 1.3, 1.2, 2.2, fond + 0.03, (200, 66, 46), 1.0, True); D.pan(a + 1.5, a + 2.3, 1.05, 1.75, fond + 0.03, (228, 186, 72), 1.0, True)
        D.bloc(a - 0.1, a + 2.3, fond + 0.9, fond + 1.65, 0.02, 0.44, (60, 72, 86), 'fgdh', 1.0, True); D.bloc(a - 0.1, a + 2.3, fond + 0.75, fond + 0.9, 0.02, 0.84, (50, 62, 76), 'fgdh', 1.0, True); D.bloc(a + 0.5, a + 1.7, fond + 2.0, fond + 2.5, 0.02, 0.36, (196, 176, 140), 'fgdh', 1.0, True)
        for c in (s0 + 0.45, s1 - 0.45):                                            # plantes en pot contre les joues
            D.bloc(c - 0.24, c + 0.24, -1.5, -1.02, 0.02, 0.55, (64, 60, 56), 'fgdh', 1.0, True); D.bloc(c - 0.36, c + 0.36, -1.62, -0.9, 0.55, 1.35, (48, 92, 56), 'fgdh', 1.0, True); D.bloc(c - 0.25, c + 0.25, -1.5, -1.0, 1.35, 1.95, (64, 112, 66), 'fgdh', 1.0, True)
        for k in range(5): c = s0 + (s1 - s0) * (k + 0.5) / 5; D.bloc(c - 0.16, c + 0.16, -1.9, -1.58, 4.15, 4.3, lampe, 'fgdb', 1.5, True); D.pan(c - 0.012, c + 0.012, 4.3, zt, -1.74, (60, 60, 62), 1.0, True)
        D.pan(s0, s1, 4.02, 4.08, fond + 0.14, (62, 62, 66), 1.0, True); [D.pan(s0 + 1.2 + 2.6 * k, s0 + 2.1 + 2.6 * k, 3.15, 5.15, fond + 0.02, (96, 84, 70), 1.0, True) for k in range(int((s1 - s0 - 2.4) / 2.6) + 1)]

    def v_banque(self, v):
        """Banque du sud-ouest (photos 2025-06) : un immeuble haussmannien d'angle dont le soubassement, haut de deux niveaux, est moderne. Au-dessus de 6,1 m, les étages de l'atlas
        (`Maisons.front`, genre 'm' : rien dessous), corniche et comble. T683 : cela vaut pour ses trois fronts, qui se suivent la rue à droite : `retour` sur la rue de côté, `pan`
        coupé ([x0, y0, x1, y1], repère de la rue), front du boulevard ; les combles se rejoignent en onglet aux deux angles, sans pignon."""
        (a, b), c = self._front(v); h, zb, zc = v['haut'], 3.95, 6.1; self.masse(c, h + 2.5)
        Fs = [Pan(self.FA.P, tuple(v[k][:2]), tuple(v[k][2:])) for k in ('retour', 'pan') if k in v] + [Pan(self.FA.P, a, b)]
        K = [0.0] + [math.sqrt((1 - q) / (1 + q)) if math.dist(F.q(F.L, 0, 0)[:2], G.a) < 0.3 else 0.0 for F, G in zip(Fs, Fs[1:]) for q in (F.n[0] * G.n[0] + F.n[1] * G.n[1],)] + [0.0]
        for i, F in enumerate(Fs):
            g = (*F.a, *F.q(F.L, 0, 0)[:2], *F.n); toit = max(3.4, self.p.epaisseur(*g)); k = (K[i], K[i + 1]) if (K[i] + K[i + 1]) * self.FA.comble[0] < F.L - 0.5 else (0.0, 0.0)
            self.FA.vitrines = []; self.FA.front(*g, [(0.0, F.L, h, v['etages'], 'm', 0)], toit, 90, k); self.murs_sol.append(g); self.profonds.append(g)
            if F is Fs[-1]: self.rangees.append((*g, 90, [(0.0, F.L, h, 0)], toit))       # `rangees.json` (ce que les voisins redessinent de loin) : le front du boulevard seul, comme avant
            self._soubassement(F, g, v['porte'] if F is Fs[-1] else None, (K[i], K[i + 1]), zb, zc)

    def _soubassement(self, F, g, porte, K, zb, zc):
        """Soubassement moderne d'un front de la banque : piles lisses de pierre blanche sur un socle à grilles, bandeau blanc sous `zc` ; chaque commerce de la fiche posé sur ce front
        est une baie noire (sa vitrine, puis allège noire à `zb` et vitrage sombre à meneaux) ; `porte` [s0, s1] : la porte cochère bleue. `K` : l'onglet de chaque bout (0 : bout
        franc) ; piles, socle et bandeau y dépassent du front d'autant que leur saillie, pour se rejoindre sur l'arête de l'angle."""
        L = F.L; S = self.BO.sur(*g); blanc, socle, noir, vitre, bleu = (236, 233, 224), (208, 204, 194), (26, 26, 28), (44, 58, 62), (40, 56, 92); bords = [0.0] + [x for u, w, _ in S for x in (u, w)] + list(porte or ()) + [L]
        for u, w in zip(bords[::2], bords[1::2]):
            e0, e1 = (K[0] if u == 0.0 else 0.0), (K[1] if w == L else 0.0)
            F.pan(u - 0.02 * e0, w + 0.02 * e1, 0.5, zc - 0.35, 0.02, blanc); F.bloc(u - 0.07 * e0, w + 0.07 * e1, 0.0, 0.07, 0.0, 0.5, socle, 'fh')
            if w - u > 1.0: F.pan((u + w) / 2 - 0.25, (u + w) / 2 + 0.25, 0.14, 0.36, 0.075, (52, 52, 54))
        F.bloc(-0.1 * K[0], L + 0.1 * K[1], 0.0, 0.1, zc - 0.35, zc, blanc, 'fb')
        for u, w, _ in S:                                                          # au-dessus de chaque devanture : allège noire, vitrage sombre à meneaux
            F.pan(u, w, zb, zb + 0.3, 0.0, noir); F.pan(u, w, zb + 0.3, 5.05, -0.1, vitre, 0.85); F.pan(u, w, 5.05, zc - 0.35, -0.1, vitre, 1.3)
            for k in range(5): x = min(w - 0.04, max(u + 0.04, u + (w - u) * k / 4)); F.bloc(x - 0.04, x + 0.04, -0.1, 0.0, zb + 0.3, zc - 0.35, noir, 'fgd')
        self.BO.poser(g, [(u, w, zb, cle) for u, w, cle in S], None)
        if not porte: return
        p0, p1 = porte; mi = (p0 + p1) / 2; F.pan(p0, p1, 0.0, 3.7, -0.25, bleu); F.pan(mi - 0.02, mi + 0.02, 0.0, 3.7, -0.24, teinte(bleu, 0.6)); F.pan(p0, p1, 3.7, zc - 0.35, 0.02, blanc); F.plat(p0, p1, -0.25, 0.02, 3.7, blanc, False, 0.6)
        for x, k in ((p0, 1), (p1, -1)): F.joue(x, -0.25, 0.02, 0.0, 3.7, blanc, k, 0.8)
        for x in (p0 + 0.2, mi + 0.12): [F.pan(x, x + (p1 - p0) / 2 - 0.32, z0, z1, -0.235, teinte(bleu, q)) for z0, z1, q in ((0.3, 1.1, 0.85), (1.3, 2.5, 1.15), (2.7, 3.5, 0.85))]
        F.pan(mi - 0.6, mi + 0.6, 4.3, 5.5, 0.03, noir); F.pan(mi - 0.52, mi + 0.52, 4.38, 5.42, 0.035, vitre, 1.1)

    def v_sedille(self, v):
        """Hôtel Sédille (n° 28) sur sa parcelle : sa façade (`sedille`), un brisis de zinc bas au-dessus de la corniche, et de chaque côté le pignon enduit du voisin, plus haut que lui
        (`voisins` : la corniche de chacun, dans le sens du front), comme sur la photo d'avril 2025."""
        (a, b), c = self._front(v); F = Pan(self.FA.P, a, b); L, zc = F.L, H_SEDILLE[3]; self.masse(c, zc + 2.0); self.murs_sol.append((*a, *b, *F.n)); sedille(F, 0.0, L, None, None)
        F.rel([F.q(0.0, 0.5, zc), F.q(L, 0.5, zc), F.q(L, -1.7, zc + 2.3), F.q(0.0, -1.7, zc + 2.3)], (F.n[0] * 0.75, F.n[1] * 0.75, 0.66), ZINC_M); F.plat(0.0, L, -9.0, -1.7, zc + 2.3, teinte(ZINC_M, 0.9))
        for i in range(5):                                                         # T681 : cinq lucarnes de pierre à l'aplomb des travées, coiffées de zinc
            x = L / 2 + (i - 2) * L / 5.3; F.bloc(x - 0.56, x + 0.56, -1.4, -0.08, zc + 0.3, zc + 1.72, teinte(BLOND, 1.02), 'fgd'); F.bloc(x - 0.68, x + 0.68, -1.5, 0.02, zc + 1.72, zc + 1.84, teinte(ZINC_M, 0.78), 'fgdhb')
            F.pan(x - 0.36, x + 0.36, zc + 0.66, zc + 1.5, -0.074, (50, 60, 68), 0.8); F.pan(x - 0.36, x + 0.36, zc + 1.22, zc + 1.5, -0.07, (96, 120, 140)); F.pan(x - 0.02, x + 0.02, zc + 0.66, zc + 1.5, -0.066, HUISSERIE)
        F.bloc(0.25, 1.5, -3.4, -2.5, zc + 1.2, zc + 4.1, (198, 188, 172), 'fgdh'); [F.bloc(0.4 + 0.36 * k, 0.62 + 0.36 * k, -3.1, -2.8, zc + 4.1, zc + 4.5, (168, 104, 78), 'fgdh') for k in range(3)]
        for s, g, z in ((0.03, 1, v['voisins'][0]), (L - 0.03, -1, v['voisins'][1])): F.joue(s, -12.0, 0.0, zc - 0.5, z, (226, 220, 206), g)

    def fermer_rue(self, u, w):
        """T673 : rien de fixe en travers du débouché sur la place de la Madeleine. Le brouillon fermait ce bout d'aire sans mur par des barrières et des potelets, solides,
        0,55 m dans la place : porte ouverte, on ne passait ni à pied ni en voiture. La barrière `porte-madeleine` ferme le débouché, et s'efface quand la place est là.
        Seules les rangées le long du plan de la porte partent ; celles des côtés (au nord et au sud du débouché) restent."""
        r = self.st.get('place')
        if r:
            gx, gy, nx, ny = r['porte']; a, b = self.rl.jeu(*u), self.rl.jeu(*w)
            if all(abs((x - gx) * nx + (y - gy) * ny) < 4.5 for x, y in (a, b)) and abs((b[0] - a[0]) * nx + (b[1] - a[1]) * ny) < 0.3 * math.dist(a, b): return
        super().fermer_rue(u, w)

    def p_abri(self, q):
        """T706 : l'abri d'arrêt a un vrai banc (`siege.ts`) : une assise de lattes à 0,46 m, son solide à elle, le dos de verre seul derrière ; la chaussée devant, et le devant gardé libre."""
        R = self._place(q); lattes, fer = (120, 104, 82), (84, 88, 92); glace = lambda P: self.BO.E[1].verre.face(P, (0, 0, 1), uv=[(0.01, 0.51), (0.99, 0.51), (0.99, 0.99), (0.01, 0.99)])
        glace([(*R.p(x, 0.62), z) for x, z in ((-2.05, 0.25), (2.05, 0.25), (2.05, 2.4), (-2.05, 2.4))]); R.bloc(-2.3, -0.8, 2.3, 0.8, 2.68, 2.8, fer, 'hbsnoe')
        for x in (-2.1, 0.0, 2.1): R.bloc(x - 0.05, 0.55, x + 0.05, 0.65, 0, 2.68, fer, 'snoe')
        for y in (0.05, 0.21, 0.37): R.bloc(-0.95, y - 0.07, 0.95, y + 0.07, 0.42, 0.46, lattes, 'hsnoe')
        for x in (-0.8, 0.8): R.bloc(x - 0.03, 0.02, x + 0.03, 0.4, 0.0, 0.42, fer, 'snoe')
        R.solide(0, 0.6, 2.15, 0.08, 'zone-pavillon', 2.8); x, y = (round(v, 2) for v in R.p(0.0, 0.21)); h = math.radians(q.get('cap', 0.0)) - math.pi / 2; c, s = abs(math.cos(h)), abs(math.sin(h))
        self.solide(x, y, 0.22 * c + 0.95 * s, 0.22 * s + 0.95 * c, 'zone-banc', 0.9); self.mobilier.append(['banc', x, y, round(h, 2)]); self.prendre(q['x'], q['y'], 2.4); self.degager(x, y, h, 0.95); self.ombre(q['x'], q['y'], 2.0, 0.8, 2.4, 0.5)

    def _matieres(self, mailles, textures, mats, copies):
        """T596 : le relief des boutiques et les volumes rejoignent les blocs du mobilier, taillés aux mêmes plans (même matière, même portée) : quatre appels de moins,
        qui paient les barrières et les vues lointaines des deux portes."""
        super()._matieres(mailles, textures, mats, copies); K = {e['nom']: e for e in mailles}; nom = self.nom; blocs = sorted(n for n in K if n.startswith(nom + '-mobilier'))
        axe, long = ('x', self.p.x1 - self.p.x0) if self.s['nx'] else ('y', self.p.y1 - self.p.y0); o = self.p.x0 if axe == 'x' else self.p.y0
        for base in ('-boutiques-relief', '-volumes'):
            L = [e for e in mailles if e['nom'].startswith(nom + base)]; reste = L[0]['m']; [joindre(reste, e['m']) for e in L[1:]]; mailles[:] = [e for e in mailles if e not in L]
            for i, n in enumerate(blocs, 1):
                a, reste = trancher(reste, axe, o + long * i / len(blocs)) if i < len(blocs) else (reste, None)
                if a.tri(): joindre(K[n]['m'], a)

    def p_kiosque(self, q):
        """Sortie des piétons du parc : édicule de fer vert sombre à pans de verre (le verre des vitrines, sans appel de plus), toit plat débordant."""
        R = self._place(q); hw, hh, h = q['hw'], q['hh'], q['haut']; fer = (30, 52, 44); glace = lambda P: self.BO.E[1].verre.face(P, (0, 0, 1), uv=[(0.01, 0.51), (0.99, 0.51), (0.99, 0.99), (0.01, 0.99)])
        R.bloc(-hw - 0.15, -hh - 0.15, hw + 0.15, hh + 0.15, h, h + 0.12, fer, 'hbsnoe'); R.bloc(-hw, -hh, hw, hh, 0.0, 0.5, fer, 'snoe'); [R.bloc(x - 0.05, y - 0.05, x + 0.05, y + 0.05, 0.5, h, fer, 'snoe') for x in (-hw, hw) for y in (-hh, 0.0, hh)]
        for x in (-hw, hw): glace([(*R.p(x, y), z) for y, z in ((-hh, 0.5), (hh, 0.5), (hh, h), (-hh, h))])
        for y in (-hh, hh): glace([(*R.p(x, y), z) for x, z in ((-hw, 0.5), (hw, 0.5), (hw, h), (-hw, h))])
        R.solide(0, 0, hw, hh, 'zone-borne', h); self.prendre(q['x'], q['y'], max(hw, hh) + 1); self.ombre(q['x'], q['y'], hw, hh, h, 0.6)

    def p_rampe(self, q):
        """Rampe du parc de stationnement, contre la bordure : muret de béton et garde-corps de fer sur trois côtés, lisse rouge et blanche à l'entrée, sol qui s'assombrit vers le bas. Le sol
        du lieu n'est pas percé : la rampe est un solide plein, on n'y descend pas."""
        x0, y0, x1, y1 = q['x0'], q['y0'], q['x1'], q['y1']; R = Repere(self.F, x0, y0, 0.0, self.solide); l, L = x1 - x0, y1 - y0; n = len(FOND_RAMPE); bas = q.get('bas', 1)
        for k, c in enumerate(FOND_RAMPE if bas > 0 else FOND_RAMPE[::-1]): R.plan([(0.2, L * k / n, 0.04), (l - 0.2, L * k / n, 0.04), (l - 0.2, L * (k + 1) / n, 0.04), (0.2, L * (k + 1) / n, 0.04)], c, (0, 0, 1))
        fond = L if bas > 0 else 0.0; murs = [(0.0, 0.0, 0.2, L), (l - 0.2, 0.0, l, L), (0.0, fond - 0.2 * (bas > 0), l, fond + 0.2 * (bas < 0))]
        for a, b, c, d in murs: R.bloc(a, b, c, d, 0.0, 0.42, BETON, 'hsnoe')
        for a, b, c, d in murs:
            u, v = (a + c) / 2, (b + d) / 2; long = d - b > c - a; m = max(1, round((d - b if long else c - a) / 1.5))
            for z in (0.74, 1.04): R.bloc(u - 0.025 if long else a, b if long else v - 0.025, u + 0.025 if long else c, d if long else v + 0.025, z, z + 0.05, FONTE, 'hsnoe')
            for i in range(m + 1): s = i / m; x, y = (u, b + (d - b) * s) if long else (a + (c - a) * s, v); R.bloc(x - 0.03, y - 0.03, x + 0.03, y + 0.03, 0.42, 1.09, FONTE, 'snoe')
        y = 0.0 if bas > 0 else L; R.bloc(0.25, y - 0.1, 0.45, y + 0.1, 0.0, 1.1, (120, 122, 126), 'hsnoe'); k = 6          # la lisse levante de l'entrée : ce qui arrête se voit
        for i in range(k): R.bloc(0.45 + (l - 0.75) * i / k, y - 0.04, 0.45 + (l - 0.75) * (i + 1) / k, y + 0.04, 0.94, 1.04, (236, 236, 232) if i % 2 else (204, 44, 40), 'hbsn')
        R.solide(l / 2, L / 2, l / 2, L / 2, 'zone-borne', 1.1); self.ombre((x0 + x1) / 2, (y0 + y1) / 2, l / 2, L / 2, 0.5, 0.4); [self.prendre((x0 + x1) / 2, y0 + L * (i + 0.5) / 8, l / 2 + 0.6) for i in range(8)]
