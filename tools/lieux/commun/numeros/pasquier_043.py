"""43, rue Pasquier, à l'angle de la rue Saint-Lazare (lieux `havre` et `pepiniere`, T971). `qui_est_la.py` : « dessiner » (OpenStreetMap du 23 juin 2025,
photo du 1er juillet 2025). Allure : photos Panoramax du 23 juillet 2025 et de 2024, regardées seulement.

starbrick (le jeu dit « Starbocks », marque de `commerces.md`)
  police : capitales grasses sans empattement, noires, serrées, posées à même la pierre entre la marquise et le premier étage, un peu à droite du milieu
  couleurs : pierre de la maison ; lettres, fers et menuiseries noirs ; verrière pâle entre les fers ; vitres brunes et sombres
  forme en gros : une marquise de verre en pente sur toute la largeur, à fers fins et serrés (un par demi-mètre) ; dessous une vitrine basse à montants noirs, la porte à gauche
  enseigne sur la rue : aucune potence ; le médaillon de la fenêtre du premier n'est PAS reproduit (logo), et les fenêtres du premier sont celles de la maison
  signes distinctifs : la marquise rayée, le nom noir sur la pierre, deux petites affiches de boisson sur la glace

Deux lieux, un seul mur : `havre` et `pepiniere` posent la même devanture, sur le même front de 15,2 m (T971 ; `pepiniere` n'en montrait que 4 m, à côté d'une boutique inventée)."""
import boutiques as BO
from devantures_outils import Panneau, aplat, uni

LIEU = {'havre': ('starbrick',), 'pepiniere': ('starbrick',)}

PIERRE, NOIR, VERRE, FER = (196, 183, 160), (24, 24, 24), (204, 208, 200), (34, 34, 34)   # la pierre peinte : rendue à la teinte du mur voisin, mesuré en jeu
LARGE = 15.2                                                                       # le front, au mètre
NOM_A, NOM_L, NOM_H, CAP = 8.8, 3.3, 0.56, 0.46                                    # le nom, au mètre : jamais étiré
ZV, ZM, ZN = 2.42, 2.84, 2.98                                                      # haut des glaces, pied au mur de la marquise, pied du nom
SAILLIE = 0.9
MODULE, TRAVEES = 3.8, 7                                                           # la verrière se répète tous les 3,8 m, à 7 travées


def images():
    r = {'pasquier043-' + n: uni(c) for n, c in (('pierre', PIERRE), ('noir', NOIR))}
    t = Panneau(NOM_L, NOM_H, 58, PIERRE); t.baton(0.02, NOM_L - 0.02, (NOM_H - CAP) / 2, CAP, 'STARBOCKS', NOIR, e=0.26, esp=0.2); r['pasquier043-nom'] = t.fini()
    t = Panneau(MODULE, 0.5, 48, VERRE)                                            # la verrière : ses fers fins, la rive du haut, le reflet du bas
    t.rect(0, 0.02, MODULE, 0.13, (222, 224, 214))
    for k in range(TRAVEES + 1): x = MODULE * k / TRAVEES; t.rect(x - 0.022, 0, x + 0.022, 0.5, FER)
    t.rect(0, 0.46, MODULE, 0.5, FER); r['pasquier043-verriere'] = t.fini()
    t = Panneau(3.5, 2.3, 20, (50, 34, 24))                                        # la salle sombre : boiseries, lampes chaudes, comptoir et dossiers
    for x in (0.3, 1.2, 2.1, 3.0): t.rect(x, 1.0, x + 0.05, 2.3, (70, 48, 32)); t.rect(x + 0.35, 1.75, x + 0.55, 1.9, (214, 156, 84))
    t.rect(0, 0.0, 3.5, 0.45, (34, 24, 18)); t.rect(0.5, 0.45, 1.5, 1.0, (92, 60, 38)); t.rect(0.5, 0.95, 1.5, 1.05, (140, 100, 64))
    for x in (2.0, 2.7): t.rect(x, 0.45, x + 0.4, 0.95, (28, 20, 16))
    r['pasquier043-salle'] = t.fini()
    t = Panneau(0.45, 0.65, 34, (226, 214, 188)); t.rect(0.04, 0.04, 0.41, 0.61, (58, 36, 26))   # une affiche : un gobelet et sa paille
    t.d.polygon([t.P(0.12, 0.4), t.P(0.33, 0.4), t.P(0.29, 0.09), t.P(0.16, 0.09)], fill=(204, 154, 100)); t.rect(0.11, 0.4, 0.34, 0.45, (236, 230, 216)); t.rect(0.23, 0.44, 0.26, 0.56, (236, 230, 216)); r['pasquier043-affiche'] = t.fini()
    return r


def starbrick(F, s0, s1, H):
    prof = BO.PROF['E']
    k = (s1 - s0) / LARGE

    def bande(a, b, z0, z1, e, nom):
        aplat(F, s0 + a * k, s0 + b * k, z0, z1, e, 'pasquier043-' + nom)

    bande(0, NOM_A, ZM, H, 0.06, 'pierre'); bande(NOM_A + NOM_L, LARGE, ZM, H, 0.06, 'pierre')
    bande(NOM_A, NOM_A + NOM_L, ZM, ZN, 0.06, 'pierre'); bande(NOM_A, NOM_A + NOM_L, ZN + NOM_H, H, 0.06, 'pierre')
    x = s0 + NOM_A * k; F.mur(x, x + NOM_L, ZN, ZN + NOM_H, 0.06, 'pasquier043-nom')
    # --- la vitrine : la salle sombre, la glace, les fers noirs, la porte à gauche
    F.boite(s0, s1, 0.24, ZV, prof, 'pasquier043-salle', (74, 52, 36), (56, 40, 30)); F.verre(s0, s1, 0.24, ZV, 0.0, True, prof)
    bande(0, LARGE, 0.0, 0.3, 0.05, 'noir'); bande(0, LARGE, ZV - 0.06, ZM, 0.04, 'noir')
    for m in (0.0, LARGE - 0.3): bande(m, m + 0.3, 0.0, ZV, 0.05, 'pierre')
    for m in (2.4, 4.2, 6.0, 7.8, 9.6, 11.4, 13.2): bande(m, m + 0.09, 0.0, ZV, 0.05, 'noir')
    for m in (0.62, 1.45, 2.3): bande(m, m + 0.08, 0.0, ZV, 0.045, 'noir')
    for m in (8.7, 11.65): F.mur(s0 + m * k, s0 + m * k + 0.45, 0.8, 1.45, 0.03, 'pasquier043-affiche')
    # --- la marquise de verre, sur toute la largeur : sa pente, sa rive noire ; un quad par module
    haut, bas = ZM, ZM - 0.42
    for i in range(round(LARGE / MODULE)):
        u0, u1, v0, v1 = F.R.uv('pasquier043-verriere', 0, 1, 0, 1); a, b = s0 + i * MODULE * k, s0 + (i + 1) * MODULE * k
        F.E._verser(F.E.rasant, [F.q(a, SAILLIE, bas), F.q(b, SAILLIE, bas), F.q(b, 0.07, haut), F.q(a, 0.07, haut)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    bande(0, LARGE, bas - 0.05, bas, SAILLIE, 'noir')


FACADES = {'starbrick': starbrick}
LOIN = {'starbrick': ()}
