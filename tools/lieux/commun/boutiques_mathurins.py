"""Rue des Mathurins (T588, T598 ; docs/details-mathurins.md, docs/lieux/mathurins.md) : commerces, théâtres et constructeur du lieu.
Les commerces sont des lignes de `BOUTIQUES` comme ailleurs (`boutiques.py`), sous des noms inventés. Les deux théâtres de la rive nord sont
dessinés d'après photos (2018 et 2024) : au no 36 l'écran d'enduit crème plaqué sur trois niveaux, baies à rideaux de terre cuite entre des
piles, nom en lettres penchées de cuivre sous un balcon de fer, bannière en drapeau ; au no 38 le portail de pierre à fronton bas, sa frise,
ses cadres dorés, sa porte cochère noire et sa bannière rouge. `Mathurins` (le constructeur, `paquet.constructeur`) ajoute ce que la rue a
en propre : potelets au pas réel, terrasses d'été sur la file de stationnement, lanternes en console, horloge, topiaires."""
import json, math, os

import numpy as np

import boutiques as BO
import brouillon as BR
import enseignes_rue as ER
import facades as FC
import pieces_luxe  # noqa: F401  (l'orfèvre : ses pièces et son fond entrent dans `pieces_vitrine`)
import pieces_vitrine as PV
import rue_pasquier as RP
from boutiques import ARDOISE, BLANC, NOIR, PIERRE, B
from enseignes_rue import E
from silhouettes import teinte

LAITON, NUIT, ZINC, LAMPE = (176, 138, 76), (26, 24, 28), (120, 128, 132), (255, 232, 176)
ROUGE, FER, CLAIR, FRISE = (176, 30, 34), (58, 50, 44), (224, 214, 192), (150, 136, 116)
ENDUIT, TERRE, CUIVRE, ROSE, SOMBRE = (238, 230, 210), (196, 84, 52), (176, 88, 54), (204, 150, 128), (56, 50, 48)
BOIS, LISSE, PLATEAU, VERT = (168, 128, 84), (188, 146, 96), (52, 46, 42), (58, 98, 50)
GARAGE = (104, 110, 110)                                                             # porte de garage basculante, gris ardoise
MUR_N, MUR_S = 4.85, -4.9                                                         # nus des façades, mètres de l'axe (relevé)
ECRAN = 6.3                                                                      # no 36 : hauteur de l'écran d'enduit au-dessus du rez-de-chaussée
PORTAIL, COCHERE = 4.2, 2.4                                                      # no 38 : milieu du portail depuis le bout ouest, de la porte cochère depuis le bout est
MICHEL = (75.3, 86.7)                                                            # son emprise le long de l'axe, comme dans la fiche : les piles du portail sont des solides
CONSOLES = ((-1, 9.0), (-1, 51.0), (-1, 94.0), (-1, 137.0), (-1, 172.0), (-1, 174.0), (1, 34.0), (1, 76.0), (1, 114.0), (1, 153.0), (1, 196.0))      # lanternes en console du relevé de la Ville : (rive, mètres le long de l'axe)
Z_CONSOLE = 6.9
HORLOGE = (157.0, 8.3)                                                           # horloge de façade, rive nord : mètres le long de l'axe, hauteur
RENVOI_RUE = 1.45                                                                # T598 : rue de 9,75 m, rive nord dos au soleil du jeu : le retour chaud de la rive d'en face y est plus fort qu'ailleurs
POTELETS = 2.6                                                                   # pas mesuré sur photos (2018, 2024) : file continue au nord, quelques-uns au sud
TERRASSES = ((31.0, 40.0), (43.0, 50.4), (62.6, 67.6), (70.0, 76.0), (173.0, 181.0))      # terrasses d'été sur la file de stationnement (registre de la Ville, vues en 2024) ; celle de 54,8 à 58,2 laisse sa place à une voiture garée
VITRE_N, HUIS, CHENE = (44, 52, 62), (226, 222, 212), (176, 132, 82)
# rez-de-chaussée sans commerce, d'après photos : (rive, mètres le long de l'axe, genre, demi-largeur, teinte) ; entre deux, des fenêtres à grille
PORTES = ((1, 42.0, 'garage', 1.6, None), (1, 90.3, 'cochere', 1.25, NUIT), (1, 110.5, 'grille', 1.5, None), (1, 123.0, 'grille', 1.3, None), (1, 131.0, 'rideau', 1.3, (150, 150, 146)), (1, 146.5, 'cochere', 1.1, NUIT),
          (1, 199.6, 'cochere', 1.25, (62, 92, 104)), (-1, 53.3, 'cochere', 1.0, CHENE), (-1, 68.7, 'cochere', 0.62, (30, 84, 70)), (-1, 118.0, 'cochere', 1.2, (60, 50, 44)), (-1, 147.2, 'cochere', 1.2, CHENE))
PLAQUES = ((-1, 2.0), (1, 2.0), (-1, 75.6), (-1, 158.6), (-1, 173.4), (1, 174.2), (-1, 206.5))      # plaques de rue, aux angles


def f_affiches(t):
    """Trois affiches inventées, côte à côte : une nuit à la lune, un masque, une chaise au soleil ; des barres pour titres, aucun texte."""
    t.rect(0, 0, 3.5, 2.3, (236, 228, 208))
    x = 0.0; t.rect(x + 0.04, 0.04, x + 1.126, 2.26, (26, 40, 92)); t.ell(x + 0.78, 1.72, 0.22, 0.22, (250, 226, 130)); t.poly([(x + 0.3, 0.62), (x + 0.86, 0.62), (x + 0.58, 1.5)], (236, 236, 228))
    t.ell(x + 0.58, 1.52, 0.13, 0.13, (236, 236, 228)); t.rect(x + 0.16, 0.36, x + 1.0, 0.5, (250, 226, 130)); t.rect(x + 0.3, 0.18, x + 0.86, 0.26, (200, 206, 230))
    x = 1.167; t.rect(x + 0.04, 0.04, x + 1.126, 2.26, (176, 30, 36)); t.ell(x + 0.58, 1.38, 0.4, 0.3, (22, 20, 22)); t.ell(x + 0.42, 1.42, 0.1, 0.07, (176, 30, 36)); t.ell(x + 0.74, 1.42, 0.1, 0.07, (176, 30, 36))
    t.rect(x + 0.14, 1.92, x + 1.02, 2.1, (250, 238, 210)); t.rect(x + 0.24, 0.3, x + 0.92, 0.42, (250, 238, 210)); t.rect(x + 0.36, 0.16, x + 0.8, 0.22, (240, 190, 150))
    x = 2.333; t.rect(x + 0.04, 0.04, x + 1.126, 2.26, (240, 230, 204)); t.ell(x + 0.74, 1.66, 0.3, 0.3, (236, 130, 44)); t.rect(x + 0.3, 0.7, x + 0.38, 1.6, (34, 92, 70)); t.rect(x + 0.3, 1.0, x + 0.72, 1.08, (34, 92, 70))
    t.rect(x + 0.64, 0.7, x + 0.72, 1.08, (34, 92, 70)); t.rect(x + 0.14, 0.34, x + 1.02, 0.5, (34, 92, 70)); t.rect(x + 0.3, 0.18, x + 0.86, 0.25, (120, 110, 96))


PV.FONDS.update({'f-affiches': ((236, 228, 208), (236, 228, 208), f_affiches)})
ER.RUE.update({
    # rive sud, de la rue Tronchet vers la rue Pasquier
    'mt-provence': E('FRANCK PRÉVOST', ER.PIERRE, (124, 96, 52), 'plume', 0.17, 0.3, part=0.6), 'mt-piada': E('Spezia Piadina', (26, 25, 27), (236, 228, 206), 'plume', 0.18, 0.18, part=0.68),
    'mt-kochi': E('SHIKOKU', (26, 24, 24), (240, 228, 200), 'baton', 0.2, 0.44, part=0.62), 'mt-coulisses': E('Café du Théâtre', (226, 218, 200), (60, 48, 40), 'plume', 0.17, 0.16),
    'mt-nusa': E('DJAVA', (222, 112, 36), BLANC, 'baton', 0.24, 0.3), 'mt-bol': E('Bobun', (58, 62, 68), BLANC, 'main', 0.18, 0.16, 0.14, part=0.66),
    'mt-greville': E('LE GREFFULHE', (24, 23, 25), (226, 188, 104), 'plume', 0.18, 0.3, part=0.64), 'mt-ophelie': E('CORDELIA', ER.PIERRE, (120, 92, 48), 'plume', 0.18, 0.3, part=0.62),
    'mt-tavan': E('TRAJAN', (214, 202, 180), (52, 48, 46), 'plume', 0.16, 0.4, part=0.6), 'mt-tavan-dr': E('TAVAN', ROUGE, BLANC, 'plume', 0.22, 0.4, part=0.7),
    'mt-ecrins': E('ERCUIT, RAYNAUT', (84, 92, 120), (228, 230, 234), 'plume', 0.17, 0.3, part=0.6), 'mt-wicket': E('THE CRICKETER', (26, 25, 27), (214, 176, 96), 'plume', 0.19, 0.3),
    'mt-trinitaires': E('HÔTEL LE MATHURIN', (214, 214, 208), (52, 52, 58), 'baton', 0.16, 0.26, part=0.6),
    # rive nord
    'mt-allure': E('I-RUNE', (22, 22, 24), BLANC, 'baton', 0.22, 0.2, 0.14, emb=ER.comete, ce=(250, 212, 40)), 'mt-chrysope': E('Chrysalia', (190, 124, 48), (252, 228, 164), 'plume', 0.18, 0.2, part=0.66),
    'mt-pharmacie': E('PHARMACIE', (44, 58, 50), BLANC, 'baton', 0.2, 0.3), 'mt-canberra': E('REST WESTERN', (232, 226, 212), (40, 44, 60), 'baton', 0.16, 0.24, part=0.6),
    # rue de l'Arcade
    'mt-encrier': E("Plume & Bille", (36, 98, 106), (240, 230, 204), 'main', 0.18, 0.14, 0.16, part=0.68), 'mt-nouilles': E('MIAN BAR', (24, 22, 24), (244, 130, 170), 'baton', 0.18, 0.2, part=0.6),
    # les théâtres : le premier garde son vrai nom (T722, T724), l'autre n'a que son métier ; la plaque de rue
    'th-mathurins': E('Les Mathurins', ENDUIT, CUIVRE, 'main', 0.2, 0.14, 0.24, part=0.74), 'th-lame': E('MATHURINS', TERRE, BLANC, 'baton', 0.24, 0.34, part=0.7),
    'th-michel': E('THÉÂTRE', FRISE, BLANC, 'plume', 0.2, 0.6, part=0.7), 'th-bande': E('THÉÂTRE', ROUGE, BLANC, 'baton', 0.24, 0.34, part=0.7), 'mt-plaque': E('RUE DES MATHURINS', (24, 52, 128), BLANC, 'baton', 0.2, 0.2, part=0.6)})
BO.BOUTIQUES.update({
    'mt-provence': B('coiffure', 'E', PIERRE, 'mt-provence', pierre=True, cadre=(70, 70, 74), bas=0.3), 'mt-piada': B('tables', 'E', NOIR, 'mt-piada', cadre=(64, 62, 62), porte=0.25),
    'mt-kochi': B('tables', 'E', (78, 62, 50), 'mt-kochi', 1, store=(26, 24, 24), porte=0.2), 'mt-coulisses': B('cafe', 'T', (206, 196, 176), 'mt-coulisses', cadre=(150, 120, 84), porte=0.15),
    'mt-nusa': B('grill', 'T', (222, 112, 36), 'mt-nusa', 1, porte=0.85, pieces=('table2',)), 'mt-bol': B('tables', 'T', (58, 62, 68), 'mt-bol', 2, porte=0.15),
    'mt-greville': B('cafe', 'E', NOIR, 'mt-greville', 1, store=(24, 23, 25), cadre=(206, 170, 92), porte=0.8), 'mt-ophelie': B('hotel', 'E', PIERRE, 'mt-ophelie', pierre=True, cadre=(120, 122, 124), bas=0.3),
    'mt-tavan': B('meubles', 'P', (214, 202, 180), 'mt-tavan', pierre=True, bas=0.9, fond='f-blanc', cadre=(120, 112, 100), porte=0.5), 'mt-ecrins': B('orfevre', 'E', (84, 92, 120), 'mt-ecrins', cadre=(196, 200, 208), bas=0.6, porte=0.85),
    'mt-wicket': B('cafe', 'E', NOIR, 'mt-wicket', 2, cadre=(206, 170, 92), bas=0.9), 'mt-trinitaires': B('hotel', 'E', (198, 198, 192), 'mt-trinitaires', 1, pierre=True, cadre=(40, 40, 44), dr='dr-lune', bas=0.3),
    'mt-allure': B('sport', 'E', NOIR, 'mt-allure', bas=0.25, pieces=('sport1', 'souliers1', 'sport2', 'souliers2')),
    'mt-chrysope': B('orfevre', 'T', (190, 124, 48), 'mt-chrysope', 1, cadre=(226, 170, 84), bas=0.9, porte=0.85), 'mt-pharmacie': B('savon', 'T', (150, 196, 62), 'mt-pharmacie', cadre=(236, 240, 232), fond='f-flacons', porte=0.8),
    'mt-canberra': B('hotel', 'E', (226, 220, 206), 'mt-canberra', 2, pierre=True, cadre=(60, 60, 64), bas=0.3),
    'mt-encrier': B('bazar', 'T', (36, 98, 106), 'mt-encrier', cadre=(232, 222, 196), pieces=('papiers', 'piles1')), 'mt-nouilles': B('tables', 'T', NOIR, 'mt-nouilles', 3, cadre=(236, 120, 160)),
    'th-mathurins': B('hotel', 'P', (132, 44, 36)), 'th-michel': B('hotel', 'P', (92, 26, 30), rang0=1)})
BO.BOUTIQUES['mt-rdc'] = B('hotel', 'P', PIERRE)
THEATRES = ('th-mathurins', 'th-michel')
PROPRES = (*THEATRES, 'mt-rdc')                                                   # dessinés ici, pas par `boutiques.py`
GRANDES = {'th-mathurins': 48, 'th-lame': 40, 'th-michel': 40, 'th-bande': 40, 'mt-tavan-dr': 32, 'mt-plaque': 18, 'mt-plaque-p': 18, 'mt-lancelot': 32}      # texels de haut des noms hors boutique


class Boutiques(BO.Boutiques):
    """Les commerces de la rue et ses deux théâtres, sur la feuille des boutiques."""
    def __init__(self, V, O, liste, passage=False, arcades=(), plus=None):
        V.renvoi = tuple(v * RENVOI_RUE for v in FC.RENVOI)
        super().__init__(V, O, liste, passage, arcades, {**(plus or {}), 'dr-croix': (np.asarray(ER.drapeau('dr-croix', BO.COTE_DR)), 0.6, 0.6, None), 'f-affiches': PV.pieces()['f-affiches'], **{'ens-' + n: (np.asarray(ER.peindre(n, h)), 1, 1, None) for n, h in GRANDES.items()}})

    def poser(self, g, vides, pierre):
        super().poser(g, [q for q in vides if q[3] not in PROPRES], pierre); x0, y0, x1, y1, nx, ny = g
        F = BO.Devanture(self.E[1 if nx * BO.VERS_SOLEIL[0] + ny * BO.VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self); t = (y1 - y0) / F.L; self.ouest = 1 if t > 0 else -1
        for s0, s1, h, cle in vides:
            if cle in THEATRES: (self.mathurins if cle == 'th-mathurins' else self.michel)(F, s0, s1, h, pierre)
            if cle == 'mt-rdc': self.rdc(F, s0, s1, h, pierre, *((-1 if nx > 0 else 1, lambda y: (y - y0) / t) if abs(t) > 0.5 else ('p', lambda s: s)))
            if cle == 'mt-tavan': self.lame(F, s0 + 0.35 if t > 0 else s1 - 0.35, 0.22, 4.3, 2.6, 'mt-tavan-dr', ROUGE)
        if abs(t) < 0.5 and F.L > 60:                                            # T710 : la façade de la rue Pasquier, `s` depuis le boulevard : bannière du maroquinier, plaques de rue
            self.lame(F, 46.6, 0.22, 5.2, 3.4, 'mt-lancelot', NUIT); z = max((q[2] for q in vides), default=3.9) + 0.3
            for s in (1.2, F.L - 1.2): F.pan(s - 0.42, s + 0.42, z - 0.04, z + 0.34, 0.03, (34, 92, 70)); F.noms(s - 0.38, s + 0.38, z, z + 0.3, 0.045, 'mt-plaque-p', min(0.72, ER.prop('mt-plaque-p') * 0.3))
        if abs(t) < 0.9: return
        for cote, y in PLAQUES:                                                  # plaque de rue émaillée, au-dessus du bandeau des boutiques d'angle
            s = (y - y0) / t
            if cote * nx < -0.9 and 0.5 < s < F.L - 0.5 and vides: z = max(q[2] for q in vides) + 0.3; F.pan(s - 0.42, s + 0.42, z - 0.04, z + 0.34, 0.03, (34, 92, 70)); F.noms(s - 0.38, s + 0.38, z, z + 0.3, 0.045, 'mt-plaque', min(0.72, ER.prop('mt-plaque') * 0.3))

    @staticmethod
    def affiche(F, a, b, z0, z1, d, k, cadre):
        """Un cadre d'affiche éclairé par sa rampe ; `k` : laquelle des trois."""
        F.pan(a, b, z0, z1, d, cadre); F.mur(a + 0.07, b - 0.07, z0 + 0.07, z1 - 0.07, d + 0.015, 'f-affiches', (k / 3 + 0.012, (k + 1) / 3 - 0.012), (0.02, 0.98))
        F.bloc(a, b, d, d + 0.16, z1 + 0.05, z1 + 0.11, cadre, 'fgdh'); F.plat(a, b, d, d + 0.16, z1 + 0.05, LAMPE, False, 4.0, lampe=True)

    def lame(self, F, s, d0, zl, hb, nom, fond):
        """Bannière en drapeau, le nom de bas en haut sur ses deux faces : elle se lit d'un bout à l'autre de la rue."""
        p = ER.prop(nom); hb = min(hb, p * 0.72); lb = hb / p; d1 = d0 + lb; a, b, c, e = self.uv('ens-' + nom, 0, 1, 0, 1); q = F.q
        for g in (1, -1): u, v = (d1, d0) if g > 0 else (d0, d1); F.E._verser(F.E.rasant, [q(s + g * 0.05, u, zl), q(s + g * 0.05, v, zl), q(s + g * 0.05, v, zl + hb), q(s + g * 0.05, u, zl + hb)], (F.t[0] * g, F.t[1] * g, 0), None, uv=[(a, e), (a, c), (b, c), (b, e)])
        F.bloc(s - 0.05, s + 0.05, d0, d1, zl - 0.03, zl + hb + 0.03, fond, 'fhb'); [F.bloc(s - 0.025, s + 0.025, 0.0, d0, zz, zz + 0.06, FER, 'gdhb') for zz in (zl + 0.25, zl + hb - 0.31)]

    @staticmethod
    def vantaux(F, a, b, z1, r, c):
        """Porte cochère à deux vantaux (T602 : le noir uni se lisait comme un trou) : la teinte relevée, deux panneaux moulurés par vantail, le
        joint du milieu sombre, plinthe et boutons de laiton, et une imposte vitrée à barreaux quand la baie est haute."""
        m, lv = (a + b) / 2, (b - a) / 2; zi = z1 - 0.72 if z1 > 3.3 else z1; fond = teinte(c, max(1.0, 62 / max(c))); moulure, creux = teinte(fond, 1.7), teinte(fond, 0.66)
        F.pan(a, b, 0.0, zi, r, fond); F.pan(m - 0.02, m + 0.02, 0.0, zi, r + 0.012, teinte(fond, 0.4)); F.pan(a + 0.06, b - 0.06, 0.03, 0.3, r + 0.014, LAITON)
        if zi < z1:
            F.pan(a, b, zi + 0.1, z1, r, VITRE_N); F.pan(a, b, zi, zi + 0.1, r + 0.03, moulure)
            for e in np.linspace(a, b, 6)[1:-1]: F.pan(e - 0.016, e + 0.016, zi + 0.1, z1, r + 0.015, FER)
        for e in (a + lv / 2, b - lv / 2):
            for u, v in ((0.48, 1.4), (1.6, zi - 0.22)): F.pan(e - lv / 2 + 0.13, e + lv / 2 - 0.13, u, v, r + 0.012, moulure); F.pan(e - lv / 2 + 0.19, e + lv / 2 - 0.19, u + 0.06, v - 0.06, r + 0.02, creux)
        for g in (-1, 1): F.pan(m + g * 0.1 - 0.035, m + g * 0.1 + 0.035, 1.0, 1.14, r + 0.03, LAITON)

    def rdc(self, F, s0, s1, H, pierre, cote, loc):
        """Rez-de-chaussée sans commerce, d'après photos : mur de pierre de la maison, fenêtres à grille de fer tous les 2,9 m, et les portes de `PORTES`
        (porte cochère à panneaux, grille de fer forgé, entrée de garage, rideau)."""
        els = sorted((loc(y), genre, hw, c) for r, y, genre, hw, c in (*PORTES, *(('p', *q) for q in RP.PORTES)) if r == cote and s0 + hw + 0.2 < loc(y) < s1 - hw - 0.2); trous = []; x = s0
        for m, genre, hw, c in els + [(s1, None, 0.0, None)]:
            a = m - hw; L = a - x; n = int((L - 0.5) // 2.9)
            for k in range(n): e = x + L * (k + 0.5) / n; trous.append((e - 0.58, e + 0.58, 1.05, min(3.1, H - 0.7), 'fenetre', None))
            if genre: trous.append((a, m + hw, 0.0, min(2.7 if genre in ('garage', 'rideau') else 3.6, H - 0.35), genre, c)); x = m + hw
        x = s0
        for a, b, z0, z1, genre, c in sorted(trous):
            pierre(x, a, 0.0, H); pierre(a, b, z1, H); x = b; m = (a + b) / 2; r = {'fenetre': -0.16, 'cochere': -0.22, 'grille': -0.3, 'garage': -0.45, 'rideau': -0.12}[genre]
            if z0 > 0: pierre(a, b, 0.0, z0); F.plat(a, b, r, 0.0, z0, CLAIR)
            for e, g in ((a, 1), (b, -1)): F.joue(e, r, 0.0, z0, z1, CLAIR if genre != 'garage' else teinte(CLAIR, 0.5), g)
            F.plat(a, b, r, 0.0, z1, teinte(CLAIR, 0.8), False)
            if genre == 'fenetre':
                F.pan(a, b, z0, z1, r, VITRE_N); F.pan(m - 0.03, m + 0.03, z0, z1, r + 0.012, HUIS); zi = z0 + (z1 - z0) * 0.66; F.pan(a, b, zi - 0.025, zi + 0.025, r + 0.012, HUIS)
                for k in range(6): e = a + 0.07 + (b - a - 0.14) * k / 5; F.pan(e - 0.012, e + 0.012, z0, z0 + 1.3, -0.03, FER)
                for z in (z0 + 0.08, z0 + 1.28): F.pan(a, b, z, z + 0.025, -0.03, FER)
            elif genre == 'cochere': self.vantaux(F, a, b, z1, r, c)
            elif genre == 'grille':
                F.pan(a, b, 0.0, z1, r, (34, 38, 44))
                for e in np.arange(a + 0.11, b - 0.05, 0.22): F.pan(e - 0.014, e + 0.014, 0.0, z1, r + 0.07, FER)
                for z in (0.2, 1.1, 2.0, z1 - 0.6): F.pan(a, b, z, z + 0.04, r + 0.07, FER)
                F.pan(m - 0.04, m + 0.04, 0.0, z1 - 0.6, r + 0.08, FER)
            elif genre == 'garage': F.pan(a, b, 0.0, z1, r, GARAGE); [F.pan(a, b, z, z + 0.035, r + 0.012, teinte(GARAGE, 0.66)) for z in np.arange(0.45, z1 - 0.1, 0.45)]; F.pan(a, b, 0.0, 0.12, r + 0.014, teinte(GARAGE, 0.5))
            else: F.pan(a, b, 0.0, z1, r, c); [F.pan(a, b, z, z + 0.03, r + 0.012, teinte(c, 0.78)) for z in np.arange(0.2, z1 - 0.1, 0.22)]
        pierre(x, s1, 0.0, H)

    def mathurins(self, F, s0, s1, H, pierre):
        """No 36, d'après photos (2018, 2024) : un écran d'enduit crème lisse plaqué sur trois niveaux. Au sol, six baies entre des piles à socle rose :
        un panneau d'affiche, deux portes de bois rouge, trois rideaux de terre cuite, chacune sous son linteau de terre cuite ; au-dessus, le nom penché en
        lettres de cuivre, un balcon de fer devant trois niches à tête pointue, deux oculi, et la bannière en drapeau au bout ouest."""
        m = (s0 + s1) / 2; fond, sol, mur, _ = BO.garnir(BO.BOUTIQUES['th-mathurins']); bois = BO.BOUTIQUES['th-mathurins']['c']; o = self.ouest
        D0, D1, zb, zl, zt, w, pil, n = 0.04, 0.3, 2.75, 3.3, H + ECRAN, 1.3, 0.42, 6; a0 = m - (n * w + (n - 1) * pil) / 2; a1 = 2 * m - a0; r = D0 - 0.3; ombre = teinte(ENDUIT, 0.86)
        F.pan(s0, a0, 0.0, zl, D0, ENDUIT); F.pan(a1, s1, 0.0, zl, D0, ENDUIT); F.pan(s0, s1, zl, zt, D1, ENDUIT); F.plat(s0, s1, D0, D1, zl, ombre, False)
        for x, g in ((s0, -1), (s1, 1)): F.joue(x, 0.0, D0, 0.0, zl, ENDUIT, g); F.joue(x, 0.0, D1, zl, zt, ENDUIT, g)
        F.bloc(s0, a0, D0, D0 + 0.04, 0.0, 0.42, ROSE, 'fdh'); F.bloc(a1, s1, D0, D0 + 0.04, 0.0, 0.42, ROSE, 'fgh')
        genres = ('affiche', 'porte', 'rideau', 'rideau', 'porte', 'rideau'); genres = genres if o > 0 else genres[::-1]      # l'affiche au bout est, comme sur place
        for k, genre in enumerate(genres):
            x = a0 + (w + pil) * k; y = x + w; F.pan(x, y, zb, zl, D0 - 0.05, TERRE); F.plat(x, y, D0 - 0.05, D0, zl, ombre, False)
            if k < n - 1: F.pan(y, y + pil, 0.0, zl, D0, ENDUIT); F.bloc(y, y + pil, D0, D0 + 0.04, 0.0, 0.42, ROSE, 'fgdh')
            if k < n - 1 and k % 2 == (0 if o > 0 else 1): self.affiche(F, y + 0.06, y + pil - 0.06, 1.3, 2.2, D0 + 0.02, k % 3, LAITON)
            if genre == 'porte': F.porte(x, y, zb, bois, fond, sol, mur); continue
            for e, g in ((x, 1), (y, -1)): F.joue(e, r, D0, 0.0, zb, ombre, g)
            F.plat(x, y, r, D0 - 0.05, zb, ombre, False)
            if genre == 'affiche': F.pan(x, y, 0.0, zb, r, ROUGE); self.affiche(F, x + 0.08, y - 0.08, 0.45, zb - 0.25, r + 0.02, 1, LAITON); continue
            F.pan(x, y, 0.0, zb, r, TERRE); [F.pan(x, y, z, z + 0.03, r + 0.012, teinte(TERRE, 0.74)) for z in np.arange(0.24, zb - 0.1, 0.25)]
        # le nom : une frise d'un bord à l'autre, entre deux filets
        z0, z1 = zl + 0.75, zl + 1.95; l = min(ER.prop('th-mathurins') * (z1 - z0), s1 - s0 - 2.2); F.noms(s0 + 0.5, s1 - 0.5, z0, z1, D1 + 0.012, 'th-mathurins', l)
        for z in (z0 - 0.07, z1 + 0.03): F.pan(s0 + 0.5, s1 - 0.5, z, z + 0.04, D1 + 0.014, CUIVRE)
        # le balcon et ses trois niches
        zB = z1 + 0.5; b0, b1 = m - 3.7, m + 3.7; F.bloc(b0, b1, D1, D1 + 0.75, zB, zB + 0.12, teinte(ENDUIT, 0.95), 'fgdhb')
        for k in range(5): x = b0 + 0.3 + (b1 - b0 - 0.6) * k / 4; F.bloc(x - 0.07, x + 0.07, D1, D1 + 0.55, zB - 0.34, zB, teinte(ENDUIT, 0.9), 'fgdb')
        dr = D1 + 0.71; F.bloc(b0, b1, dr - 0.025, dr + 0.025, zB + 1.02, zB + 1.07, FER, 'fhb'); F.pan(b0, b1, zB + 0.16, zB + 0.2, dr, FER)
        for x in np.arange(b0 + 0.08, b1, 0.37): F.pan(x - 0.014, x + 0.014, zB + 0.12, zB + 1.02, dr, FER); F.pan(x + 0.1, x + 0.27, zB + 0.62, zB + 0.65, dr, FER)
        for x, g in ((b0, -1), (b1, 1)): F.joue(x, D1, dr, zB + 1.02, zB + 1.07, FER, g); F.joue(x, D1, dr, zB + 0.16, zB + 0.2, FER, g)
        q = F.q; ZN = zB + 2.05
        for k in (-1, 0, 1):
            c = m + k * 2.3; F.pan(c - 0.48, c + 0.48, zB + 0.12, ZN, D1 + 0.012, SOMBRE); F.E.rel([q(c - 0.48, D1 + 0.012, ZN), q(c + 0.48, D1 + 0.012, ZN), q(c, D1 + 0.012, ZN + 0.5)], (*F.n, 0), SOMBRE)
            F.pan(c - 0.02, c + 0.02, zB + 0.12, ZN + 0.4, D1 + 0.02, teinte(ENDUIT, 0.8))
        for k in (-1, 1):
            c, z, a, b = m + k * 1.15, ZN + 1.35, 0.34, 0.2; F.E.rel([q(c - a, D1 + 0.012, z), q(c - a / 2, D1 + 0.012, z - b), q(c + a / 2, D1 + 0.012, z - b), q(c + a, D1 + 0.012, z)], (*F.n, 0), SOMBRE)
            F.E.rel([q(c - a, D1 + 0.012, z), q(c + a, D1 + 0.012, z), q(c + a / 2, D1 + 0.012, z + b), q(c - a / 2, D1 + 0.012, z + b)], (*F.n, 0), SOMBRE)
        F.bloc(s0, s1, 0.0, D1 + 0.12, zt, zt + 0.2, teinte(ENDUIT, 0.97), 'fgdhb')
        self.lame(F, s1 - 0.45 if o > 0 else s0 + 0.45, D1 + 0.14, zl + 0.9, 4.4, 'th-lame', TERRE)

    def michel(self, F, s0, s1, H, pierre):
        """No 38, d'après photos (2018, 2024) : rez-de-chaussée de pierre à refends ; vers l'ouest, le portail en avant du mur, deux piles carrées, une
        frise au nom en lettres blanches, un fronton bas et large, des portes sombres ; un cadre doré de chaque côté ; vers l'est, la porte cochère noire ;
        une bannière rouge en drapeau."""
        o = self.ouest; fond, sol, mur, _ = BO.garnir(BO.BOUTIQUES['th-michel']); bois = BO.BOUTIQUES['th-michel']['c']; zp, lw, lc, ze = 2.95, 1.25, 1.3, 3.5; zc = min(3.9, H - 0.25)
        mp = s1 - PORTAIL if o > 0 else s0 + PORTAIL; mc = s0 + COCHERE if o > 0 else s1 - COCHERE; trous = sorted(((mc - lc, mc + lc, zc), (mp - lw, mp + lw, zp))); x = s0
        for a, b, z in trous: pierre(x, a, 0.0, H); pierre(a, b, z, H); x = b
        pierre(x, s1, 0.0, H)
        # la porte cochère : deux vantaux noirs à panneaux, plinthe de laiton
        a, b, r = mc - lc, mc + lc, -0.25; self.vantaux(F, a, b, zc, r, NUIT)
        for e, g in ((a, 1), (b, -1)): F.joue(e, r, 0.0, 0.0, zc, CLAIR, g)
        F.plat(a, b, r, 0.0, zc, teinte(CLAIR, 0.8), False)
        # le portail
        for a, b in ((mp - lw + 0.04, mp - 0.05), (mp + 0.05, mp + lw - 0.04)): F.porte(a, b, zp, bois, fond, sol, mur)
        F.pan(mp - 0.05, mp + 0.05, 0.0, zp, 0.0, bois); av = 0.6
        for g in (-1, 1):
            x = mp + g * (lw + 0.38); F.bloc(x - 0.3, x + 0.3, 0.0, av, 0.0, ze, CLAIR, 'fgd'); F.bloc(x - 0.34, x + 0.34, 0.0, av + 0.04, 0.0, 0.5, teinte(CLAIR, 0.92), 'fgdh'); F.bloc(x - 0.34, x + 0.34, 0.0, av + 0.04, ze - 0.2, ze, CLAIR, 'fgdb')
            F.pan(x - 0.2, x + 0.2, 0.7, ze - 0.4, av + 0.012, teinte(CLAIR, 0.9))
        e0, e1 = mp - lw - 0.72, mp + lw + 0.72; F.bloc(e0, e1, 0.0, av + 0.02, ze, ze + 0.56, FRISE, 'gdhb'); l = min(ER.prop('th-michel') * 0.42, e1 - e0 - 0.4); F.noms(e0, e1, ze + 0.07, ze + 0.49, av + 0.02, 'th-michel', l)
        F.pan(e0, e1, ze, ze + 0.07, av + 0.02, CLAIR); F.pan(e0, e1, ze + 0.49, ze + 0.56, av + 0.02, CLAIR); F.bloc(e0 - 0.16, e1 + 0.16, 0.0, av + 0.18, ze + 0.56, ze + 0.68, CLAIR, 'fgdhb')
        zf, hf, q = ze + 0.68, 0.78, F.q; f0, f1, df = e0 - 0.16, e1 + 0.16, av + 0.18; F.E.rel([q(f0 + 0.2, av + 0.04, zf), q(f1 - 0.2, av + 0.04, zf), q(mp, av + 0.04, zf + hf - 0.06)], (*F.n, 0), teinte(CLAIR, 0.9))
        for g, e in ((-1, f0), (1, f1)):
            F.E.rel([q(e, df, zf), q(mp, df, zf + hf), q(mp, df, zf + hf + 0.13), q(e, df, zf + 0.13)], (*F.n, 0), CLAIR); F.E.rel([q(e, 0.0, zf + 0.13), q(e, df, zf + 0.13), q(mp, df, zf + hf + 0.13), q(mp, 0.0, zf + hf + 0.13)], (F.t[0] * g * 0.5, F.t[1] * g * 0.5, 1), ZINC)
        for k, c in enumerate((mp - lw - 1.5, mp + lw + 1.5)): self.affiche(F, c - 0.42, c + 0.42, 0.95, 2.45, 0.03, 1 + k, LAITON)
        self.lame(F, mp - o * (lw + 1.5), 0.2, H + 0.6, 4.0, 'th-bande', ROUGE)


def construire(nom, fiche):
    f = os.path.join(BR.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Mathurins(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Mathurins(BR.Brouillon):
    """Constructeur du lieu (`paquet.constructeur`) : le brouillon de rue, et ce que la rue des Mathurins a en propre. Repère : x en travers (le nord
    positif), y le long de l'axe depuis la rue Tronchet."""
    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, RP.trier(d))
        for q in self.st.get('bordures_aussi', []): self.p.chaussee |= self.p.chaussee_aux_bordures(*q)     # T710 : la rue Pasquier, que ses bordures séparent de la nôtre
        self.F.renvoi = self.FA.P.renvoi = tuple(v * RENVOI_RUE for v in FC.RENVOI)

    def le_long(self, pas, retrait, dec=0.0, mini=14.0, principal=True):
        """Les bornes de pierre du brouillon laissent la place aux potelets du relevé (`meubler_rue`)."""
        return [] if (retrait, dec) == (0.45, 2.0) else super().le_long(pas, retrait, dec, mini, principal)

    def meubler_rue(self):
        self.assises = []
        for a, b in TERRASSES: self.terrasse(a, b)
        for x, y in self.assises:
            if self.ok(x, y, 0.2, self.p.eau) and self.devant(x, y, math.pi): self.poser('chaise', x, y, math.pi, 0.3, 0.86, 'zone-chaise', ombre=(0.24, 0.24, 0.8, 0.5)); self.degager(x, y, math.pi)
        RP.meubler(self); super().meubler_rue(); p = self.p; libre = lambda x, y: self.ok(x, y, 0.12) and any(BR.PLN.dans_boite(q, x, y) for q in self.aire[:1])
        for y in np.arange(3.0, 204.0, POTELETS):                                # file continue sur la bordure nord, coupée par la rue de l'Arcade
            if not 159.5 < y < 172.5 and libre(2.5, y): self.R.potelet(2.5, float(y)); self.prendre(2.5, float(y), 0.12)
        for y in (1.2, 146.2, 148.8, 151.4, 154.0, 156.6, 159.2, 172.6, 183.4, 204.5):     # rive sud : aux angles et devant l'orfèvre
            if libre(-3.45, y): self.R.potelet(-3.45, y); self.prendre(-3.45, y, 0.12)
        for cote, y in CONSOLES: self.console(cote, y)
        self.horloge(*HORLOGE)
        # no 38 : les piles du portail sont en avant du mur, et deux topiaires en pot l'encadrent
        mp = MICHEL[1] - PORTAIL
        for g in (-1, 1):
            self.solide(MUR_N - 0.32, mp + g * 1.63, 0.32, 0.34, 'zone-borne', 3.0); x, y = MUR_N - 0.42, mp + g * 2.55
            self.F.prisme(x, y, 0.2, 0.26, 0.0, 0.46, 6, (72, 68, 64), True); self.F.prisme(x, y, 0.03, 0.03, 0.46, 0.7, 4, (70, 52, 38)); self.F.prisme(x, y, 0.16, 0.3, 0.66, 0.92, 7, VERT); self.F.prisme(x, y, 0.3, 0.1, 0.92, 1.22, 7, VERT, True)
            self.solide(x, y, 0.26, 0.26, 'zone-borne', 1.2); self.prendre(x, y, 0.3)

    def terrasse(self, y0, y1):
        """Terrasse d'été : un plancher de bois sur la file de stationnement, clos de deux lisses côté chaussée et aux bouts, ouvert sur le trottoir ; des
        tables à deux chaises, un bac planté à chaque bout. Un seul solide : on la contourne."""
        F = self.F; x0, x1 = -2.62, -1.3; zs = 0.14; F.bloc(x0, y0, x1, y1, 0.0, zs, BOIS, 'hsne')
        for z in (0.5, 0.92): F.bloc(x1 - 0.05, y0, x1, y1, z, z + 0.13, LISSE, 'hboe'); [F.bloc(x0 + 0.3, y - 0.025, x1, y + 0.025, z, z + 0.13, LISSE, 'hbsn') for y in (y0 + 0.025, y1 - 0.025)]
        n = max(2, round((y1 - y0) / 1.5))
        for k in range(n + 1): y = y0 + 0.04 + (y1 - y0 - 0.08) * k / n; F.bloc(x1 - 0.09, y - 0.04, x1 - 0.01, y + 0.04, zs, 1.1, BOIS, 'hsnoe')
        for y in (y0 + 0.3, y1 - 0.3): F.bloc(x0 + 0.08, y - 0.26, x0 + 0.6, y + 0.26, zs, 0.62, BOIS, 'hsnoe'); F.bloc(x0 + 0.12, y - 0.22, x0 + 0.56, y + 0.22, 0.62, 1.2, VERT, 'hsnoe')
        m = int((y1 - y0 - 1.3) // 1.75); c = (x0 + x1) / 2 + 0.05
        for k in range(m):
            y = (y0 + y1) / 2 + (k - (m - 1) / 2) * 1.75; F.bloc(c - 0.3, y - 0.3, c + 0.3, y + 0.3, zs + 0.7, zs + 0.74, PLATEAU, 'hbsnoe'); F.bloc(c - 0.04, y - 0.04, c + 0.04, y + 0.04, zs, zs + 0.7, FER, 'snoe')
            for g in (-1, 1): e = y + g * 0.58; F.bloc(c - 0.19, e - 0.19, c + 0.19, e + 0.19, zs + 0.42, zs + 0.46, LISSE, 'hbsnoe'); F.bloc(c - 0.15, e - 0.15, c + 0.15, e + 0.15, zs, zs + 0.42, FER, 'snoe'); F.bloc(c - 0.19, e + g * 0.17, c + 0.19, e + g * 0.2, zs + 0.46, zs + 0.88, LISSE, 'hsnoe')
        self.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-borne', 1.1)
        for y in np.arange(y0, y1 + 0.1, 0.8): self.prendre((x0 + x1) / 2, float(y), 0.62)
        for k in range(max(1, int((y1 - y0) // 3))):                              # T710 : de vraies chaises, au bord du trottoir, dos à la terrasse : on s'y assied, le devant reste libre
            y = y0 + (y1 - y0) * (k + 0.5) / max(1, int((y1 - y0) // 3)); self.assises.append((x0 - 0.3, float(y)))

    def console(self, cote, y):
        """Lanterne de façade : la rue n'a pas de mâts. Platine au mur, bras, lanterne à quatre glaces sous son chapeau."""
        F = self.F; z = Z_CONSOLE; w = MUR_N if cote > 0 else MUR_S; X = lambda u, v: tuple(sorted((w - cote * u, w - cote * v)))
        B_ = lambda u, v, a, b, z0, z1, c, faces='hbsnoe': F.bloc(X(u, v)[0], y + a, X(u, v)[1], y + b, z0, z1, c, faces)
        B_(0.0, 0.05, -0.07, 0.07, z - 0.5, z + 0.12, FER); B_(0.05, 1.0, -0.025, 0.025, z, z + 0.05, FER, 'hbsn'); B_(0.05, 0.5, -0.02, 0.02, z - 0.42, z - 0.38, FER, 'hbsn')
        B_(0.72, 1.06, -0.17, 0.17, z - 0.5, z - 0.08, LAMPE, 'bsnoe'); B_(0.68, 1.1, -0.21, 0.21, z - 0.08, z - 0.02, FER)

    def horloge(self, y, z):
        """Horloge de façade de la rive nord, près de la rue de l'Arcade : cadre de bronze, cadran clair, deux aiguilles."""
        F = self.F; N = (-1, 0, 0); P = lambda dx, r, a: (MUR_N - dx, y + r * math.cos(a), z + r * math.sin(a))
        F.bloc(MUR_N - 0.1, y - 0.66, MUR_N, y + 0.66, z - 0.66, z + 0.66, (74, 60, 44), 'hbsn'); F.plan([(MUR_N - 0.1, y - 0.66, z - 0.66), (MUR_N - 0.1, y + 0.66, z - 0.66), (MUR_N - 0.1, y + 0.66, z + 0.66), (MUR_N - 0.1, y - 0.66, z + 0.66)], (74, 60, 44), N)
        F.plan([(MUR_N - 0.1, y - 0.78, z + 0.66), (MUR_N - 0.1, y + 0.78, z + 0.66), (MUR_N - 0.1, y, z + 1.05)], (74, 60, 44), N)
        for i in range(12): a, b = math.pi * i / 6, math.pi * (i + 1) / 6; F.plan([P(0.12, 0.0, 0.0), P(0.12, 0.54, a), P(0.12, 0.54, b)], (236, 228, 204), N)
        for a, r, e in ((1.2, 0.3, 0.035), (-0.5, 0.44, 0.025)):
            c, s = math.cos(a), math.sin(a); F.plan([(MUR_N - 0.14, y + e * s, z - e * c), (MUR_N - 0.14, y + r * c + e * s, z + r * s - e * c), (MUR_N - 0.14, y + r * c - e * s, z + r * s + e * c), (MUR_N - 0.14, y - e * s, z + e * c)], (30, 28, 30), N)

    def garees(self):
        """Pas de voiture garée là où une terrasse a pris la file."""
        L = [q for q in super().garees() if not any(a - 3.4 < q[1] < b + 3.4 for a, b in TERRASSES)]
        # T710 : contre la bordure sud (x -3,1 à -3,3) ; pas entre 130 et 152 m, où le trottoir avance jusqu'à x -1,3 et où deux voitures tenaient la
        # seule file ; les trois dernières au pas de 5,4 m (deux se chevauchaient)
        file = [[-2.05, *q[1:]] for q in L if abs(q[0]) < 3 and q[1] < 205 and not 130 < q[1] < 152]; bout = [q for q in file if 180 < q[1] < 200]
        for q, y in zip(bout, (185.0, 190.4, 195.8)): q[1] = y
        L = file + [q for q in L if abs(q[0]) >= 3 or q[1] >= 205]
        return L + [[round(x, 2), round(y, 2), round(h, 4), i % 2, BR.GARE[(i * 5 + 2) % len(BR.GARE)]] for i, (x, y, h) in enumerate(RP.garees(self))]
