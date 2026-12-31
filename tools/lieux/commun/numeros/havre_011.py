"""11, rue du Havre (lieu `havre`, T971). `qui_est_la.py` : « dessiner » (OpenStreetMap du 16 juil. 2026, même enseigne sur la photo). Photos Panoramax du 15 oct. 2026, regardées seulement.

calendule (le jeu dit « Nina Kendoza »)
  police : bas de casse géométrique maigre, rond (o, d, e, a en cercles), noir, au milieu du bandeau, moitié de la largeur du front ; « PARIS » en petites capitales espacées dessous
  couleurs : devanture toute blanc cassé (bandeau, piliers, menuiseries), lettres noires, vitres sombres et chaudes : le blanc sur la pierre blonde
  forme en gros : bandeau haut sous une corniche, puis trois travées : vitrine, porte à deux vantaux, vitrine ; soubassement bas
  enseigne sur la rue : carré blanc à chant sombre, au-dessus de la devanture, à gauche
  signes distinctifs : deux projecteurs noirs au bout d'un bras, en avant du haut du bandeau, store roulé gris vert en haut de la vitrine de gauche, petit boîtier en haut du pilier de droite

Intérieur refait à la demande (retouche T971) : fond brun uni, deux mannequins à droite, des vêtements pendus à gauche, rien derrière la porte.

L'enseigne en potence porte le nom sur deux lignes (sur la photo, une ligne trop fine pour se lire)."""
import math

import boutiques as BO
from devantures_outils import Panneau, aplat, drapeau, uni
from enseignes_rue import ecrire, large

LIEU = 'havre'

BLANC, OMBRE, NOIR, STORE = (242, 233, 210), (184, 173, 150), (12, 11, 11), (128, 140, 124)
BRUN, VESTE, KAKI = (58, 40, 30), (120, 108, 100), (178, 150, 74)
BEIGE = (255, 228, 190)                                                              # VESTE, KAKI, BEIGE : teintes de sommet, elles sortent bien plus sombres
NOM, NOM_L, NOM_H, LARG = 'havre011-nom', 3.46, 0.7, 3.4                             # la plaque du nom, au mètre : jamais étirée ; largeur de l'encre
POT, COTE = 'havre011-potence', 0.66
ZS, ZP, ZB = 0.14, 2.2, 2.55                                                         # soubassement, tête des vitres, pied du bandeau


# ---------------------------------------------------------------- les lettres : (largeur, traits), en hauteurs d'œil (x = 1, hampe = 1,45)
def _arc(cx, cy, rx, ry, a0, a1): return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * k / 20)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * k / 20))) for k in range(21)]


_ROND = _arc(0.47, 0.5, 0.47, 0.46, 0, 360)
LETTRES = {
    'n': (0.72, [[(0, 0), (0, 1)], _arc(0.36, 0.6, 0.36, 0.36, 180, 0) + [(0.72, 0)]]),
    'i': (0.16, [[(0.08, 0), (0.08, 0.95)], [(0.08, 1.33), (0.08, 1.43)]]),
    'a': (0.94, [_ROND, [(0.94, 0), (0.94, 1)]]),
    'd': (0.94, [_ROND, [(0.94, 0), (0.94, 1.45)]]),
    'o': (0.94, [_ROND]),
    'e': (0.94, [[(0.02, 0.5), (0.94, 0.5)], _arc(0.47, 0.5, 0.47, 0.46, 0, 318)]),
    'k': (0.64, [[(0, 0), (0, 1.45)], [(0.6, 0.98), (0.02, 0.4)], [(0.22, 0.6), (0.64, 0)]]),
    'z': (0.66, [[(0.02, 0.94), (0.64, 0.94), (0.02, 0.06), (0.66, 0.06)]]),
    ' ': (0.3, []),
}
ECART, TRAIT = 0.28, 0.17


def bas_de_casse(t, mot, xm, z, largeur, c, gras=TRAIT):
    """`mot` centré en `xm`, pied en `z`, sur `largeur` mètres."""
    L = sum(LETTRES[q][0] + ECART for q in mot) - ECART; h = largeur / (L + gras); x = xm - L * h / 2
    for q in mot:
        w, traits = LETTRES[q]
        for Q in traits: t.d.line([t.P(x + u * h, z + v * h) for u, v in Q], fill=c, width=round(gras * h * t.k), joint='curve')
        x += (w + ECART) * h
    return h


def images():
    r = {'havre011-' + n: uni(c) for n, c in (('blanc', BLANC), ('ombre', OMBRE), ('store', STORE), ('brun', BRUN))}

    t = Panneau(NOM_L, NOM_H, 61, BLANC); bas_de_casse(t, 'nina kendoza', NOM_L / 2, 0.25, LARG, NOIR)
    h = 0.15; l = large('PARIS', 0.55, 0.21) * h; ecrire(t.d, *t.P((NOM_L - l) / 2, 0.035), h * t.k, 'PARIS', NOIR, 0.21, 0.55); r[NOM] = t.fini()

    t = Panneau(COTE, COTE, 46, BLANC); bas_de_casse(t, 'nina', COTE / 2, 0.37, 0.32, (70, 68, 66), 0.2); bas_de_casse(t, 'kendoza', COTE / 2, 0.16, 0.54, (70, 68, 66), 0.2); r[POT] = t.fini()
    return r


def calendule(F, s0, s1, H):
    prof = BO.PROF[BO.BOUTIQUES['calendule']['rang']]
    a, b = s0 + 0.2, s1 - 0.42; m = (a + b) / 2; zc = H - 0.24                        # entre les piliers ; pied de la corniche
    aplat(F, s0, a, 0.0, zc, 0.06, 'havre011-blanc'); aplat(F, b, s1, 0.0, zc, 0.06, 'havre011-blanc')
    F.boite(a, b, ZS, ZP, prof, 'havre011-brun', (84, 62, 46), (72, 52, 38)); F.verre(a, b, ZS, ZP, 0.0, True, prof)     # fond brun uni (retouche T971)
    l = b - a; x1, x2 = a + 0.34 * l, a + 0.66 * l                                    # vitrine, porte à deux vantaux, vitrine
    for x, c, bas in ((a + 0.4, VESTE, 1.1), (a + 0.95, KAKI, 0.65), (a + 1.5, BEIGE, 1.0)):   # pendus à gauche ; rien derrière la porte
        if c != KAKI: F.bloc(x - 0.2, x + 0.2, -0.34, -0.3, ZP - 0.62, ZP - 0.47, c, 'f')
        F.bloc(x - 0.13, x + 0.13, -0.34, -0.3, bas, ZP - (0.47 if c == KAKI else 0.62), c, 'f')
    for n, x in (('manteau2', x2 + 0.55), ('manteau1', b - 0.55)): F.carte(n, x, -0.3, ZS)   # deux mannequins à droite
    aplat(F, a, b, 0.0, ZS, 0.04, 'havre011-ombre')
    aplat(F, a, b, ZP, ZB, 0.04, 'havre011-blanc')
    for x, e in ((a, 0.05), (x1, 0.08), ((x1 + x2) / 2, 0.06), (x2, 0.08), (b, 0.05)): aplat(F, x - e, x + e, 0.0, ZP, 0.05, 'havre011-blanc')
    aplat(F, a + 0.05, x1 - 0.08, ZP - 0.26, ZP, 0.03, 'havre011-store')
    aplat(F, s0, s1, ZB, zc, 0.07, 'havre011-blanc')
    z = (ZB + zc - NOM_H) / 2; x = (s0 + s1) / 2; F.mur(x - NOM_L / 2, x + NOM_L / 2, z, z + NOM_H, 0.075, NOM)
    F.bloc(s0, s1, 0.0, 0.14, zc, zc + 0.08, BO.teinte(BLANC, 0.8), 'fb'); aplat(F, s0, s1, zc + 0.08, H, 0.08, 'havre011-blanc')
    for x in (s0 + 0.22 * (s1 - s0), s0 + 0.8 * (s1 - s0)):                           # projecteurs : un bras en avant du bandeau, la tête au bout
        F.bloc(x - 0.02, x + 0.02, 0.08, 0.42, H + 0.07, H + 0.1, NOIR, 'gh'); F.bloc(x - 0.02, x + 0.02, 0.39, 0.43, H - 0.07, H + 0.07, NOIR, 'f')
        F.bloc(x - 0.19, x + 0.19, 0.36, 0.52, H - 0.17, H - 0.07, NOIR, 'fgdh')
    aplat(F, b + 0.1, b + 0.34, ZP - 0.02, ZP + 0.2, 0.07, 'havre011-ombre')
    drapeau(F, s0 + 0.18, H + 0.45, POT, COTE, COTE, (44, 42, 42), d0=0.16)


FACADES = {'calendule': calendule}
LOIN = {'calendule': ()}
