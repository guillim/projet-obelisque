"""T824, `style.facade_dauphine` : les maisons d'une petite place et des quais, posées sur les côtés de volumes que `fleuve.masses` laisse nus (`cotes`,
docs/lieux/fiche.md). Une maison = une famille de mur (brique à chaînes de pierre, pierre, enduit…), des étages, un rez-de-chaussée et un comble, écrits
dans la fiche. Les baies des premiers étages et des rez-de-chaussée sont en retrait vrai de `CREUX`, leurs encadrements en saillie ; au-dessus et sur
l'autre rive elles sont peintes. Aucune photo : les dessins suivent des photos libres, les cotes d'étage sont supposées. Le dehors d'un front est à droite."""
import math

import numpy as np

import atlas_rivoli as AR
import boutiques_dauphine as BD
import facade_quais as FQ
import fronts_loin as FL
import rive_gauche as RG
import rivoli as RI
import rue_arcades as RU
from atlas_rivoli import CLAIR, PIERRE, VERRE, Champ

CREUX, SAILLIE, PIED = 0.38, 0.07, 0.016                                        # retrait des baies, saillie des encadrements, pied du mur
APPUI, LINTEAU = 0.13, 0.84                                                     # part de l'étage où commence et finit une baie
HAUTEUR = 1024                                                                  # de la feuille : 1024 x 1024 et ses mips
K = lambda *v: np.array(v, float)
BRIQUE, SOMBRE, LAIT, BOISR = K(222, 138, 94), K(52, 54, 56), K(236, 232, 220), K(92, 62, 46)
FAMILLES = dict(pav=K(236, 222, 196), bri=K(218, 138, 98), bru=K(178, 110, 86), pier=K(228, 212, 184), ocre=K(232, 206, 148), crep=K(236, 228, 210), gris=K(204, 200, 190))
LP, HP, LB, HB = 1.9, 3.3, 1.3, 2.35                                            # trumeau, étage ; baie : largeur, hauteur peintes


# ------------------------------------------------------------------ images
def briques(c, m, teinte):
    """Rangs de briques de 7,5 cm, chacune sa cuisson, joints clairs."""
    j = (c.y / 0.075).astype(int); i = (c.x / 0.22 + 0.5 * (j % 2)).astype(int); g = np.random.RandomState(7).rand(64, 64)[j % 64, i % 64]; c.met(m, -1, teinte); c.t[m] *= (0.82 + 0.34 * g)[m][:, None]
    q = m & (((c.y / 0.075) % 1 < 0.16) | ((c.x / 0.22 + 0.5 * (j % 2)) % 1 < 0.06)); c.met(q, -2); c.t[q] = c.t[q] * 0.6 + K(214, 200, 180) * 0.4


def fond(c, f):
    """Le nu du mur d'une famille, sur toute la case."""
    t = FAMILLES[f]; toute = c.y > -1
    if f in ('bri', 'bru'): briques(c, toute, t)
    elif f in ('pav', 'pier'): c.met(toute, 0, t); c.mur(0.41, 0.95, 1.0, 0.14 if f == 'pav' else 0.3)
    else: c.met(toute, 0, t)


def trumeau(f):
    """Entre deux baies : le mur, un encadrement à chaque bord, la chaîne dentelée de brique des pavillons, le bandeau de l'étage."""
    c = Champ('t_' + f, 900 + len(f) + ord(f[0]), FAMILLES[f]); fond(c, f); d = (c.y / 0.41).astype(int) % 2; b = np.minimum(c.x, LP - c.x)
    if f == 'pav': briques(c, np.abs(c.x - LP / 2) < 0.21 + 0.17 * d, BRIQUE)
    elif f in ('bri', 'bru'): c.met(b < 0.2 + 0.19 * d * (f == 'bri'), 4, CLAIR); c.met((b < 0.4) & ((c.y / 0.41) % 1 < 0.035), 2, CLAIR * 0.8)
    else: c.met(b < 0.19, 5, CLAIR if f != 'crep' else LAIT)
    c.pan(0, 0, LP, 0.24, 8, CLAIR); c.pan(0, 0.24, LP, 0.32, 5, CLAIR * 0.97); c.pan(0, HP - 0.1, LP, HP, -1, FAMILLES[f] * 0.72)      # l'ombre sous le bandeau du dessus
    c.usure(0.1 if f in ('crep', 'ocre', 'gris') else 0.11); c.coulures(HP, 7, 0.07 if f in ('crep', 'ocre', 'gris') else 0.14); return c.fin()


def allege(f):
    """D'un linteau à l'appui du dessus : le mur, une clé, le bandeau."""
    c = Champ('a_' + f, 930 + ord(f[0]), FAMILLES[f]); fond(c, f); h = c.HT; c.pan(0, 0, LB, 0.2, 5, CLAIR)
    if f in ('pav', 'pier', 'bri'): c.pan(LB / 2 - 0.13, 0, LB / 2 + 0.13, 0.36, 9, CLAIR)
    c.pan(0, 0.53, LB, 0.77, 8, CLAIR); c.pan(0, 0.77, LB, 0.85, 5, CLAIR * 0.97); c.pan(0, 0.43, LB, 0.53, -1, FAMILLES[f] * 0.72); c.pan(0, h - 0.1, LB, h, 7, CLAIR); c.usure(0.12); c.coulures(h - 0.1, 5, 0.1 if f in ('crep', 'ocre', 'gris') else 0.2); return c.fin()


def baie(nom, g, cols, rangs, bois, store=0.0, rideau=0.0, volets=False):
    """Une croisée : petits bois, imposte, voilage ou store derrière la vitre, ombre du tableau en haut et à gauche. `volets` : clos."""
    c = Champ(nom, g, bois)
    if volets:
        c.t *= (0.8 + 0.2 * ((c.y / 0.055) % 1 > 0.3))[..., None]; [c.pan(x - 0.05, 0, x + 0.05, HB, 3, bois) for x in (0.05, LB / 2 - 0.05, LB / 2 + 0.05, LB - 0.05)]; [c.pan(0, y, LB, y + 0.1, 3, bois) for y in (0, 1.1, HB - 0.1)]; c.pan(LB / 2 - 0.012, 0, LB / 2 + 0.012, HB, -3, bois * 0.4)
    else:
        l, h = LB / cols, HB / rangs; c.verre(c.x > -1, l, h, 0.03, VERRE * 0.86, bois)
        if rideau: m = c.v & (np.abs(c.x - LB / 2) > LB / 2 * (1 - rideau)); c.t[m] = c.t[m] * 0.35 + LAIT * 0.55 * (0.85 + 0.15 * np.sin(c.x * 60))[m][:, None]; c.q[m] *= 0.5
        if store: m = c.v & (c.y > HB - store); c.t[m] = c.t[m] * 0.2 + LAIT * 0.68; c.q[m] *= 0.4
        c.cadre(0.07, 0, LB - 0.07, HB - 0.07, 0.08, 2, bois); c.pan(LB / 2 - 0.05, 0, LB / 2 + 0.05, HB, 3, bois); c.pan(0, 0, LB, 0.13, 2, bois); c.v &= c.z < 0
    c.t *= (1 - 0.45 * np.clip((c.y - HB + 0.35) / 0.35, 0, 1) - 0.25 * np.clip((0.16 - c.x) / 0.16, 0, 1))[..., None].clip(0.3); return c.fin(ao=(4,))


def garde():
    """Garde-corps de fer devant le bas d'une croisée claire : barreaux fins, cercles, main courante."""
    c = Champ('garde', 951, LAIT * 0.86); fer = K(38, 39, 42); c.verre(c.x > -1, LB / 2, 0.9, 0.09, VERRE * 0.9, LAIT * 0.86); r = np.hypot((c.x % 0.32) - 0.16, c.y - 0.42); m = (np.abs(r - 0.12) < 0.014) | ((c.x % 0.16) < 0.02) | (np.abs(c.y - 0.1) < 0.02) | (np.abs(c.y - 0.72) < 0.014); c.met(m, 3, fer); c.v &= ~m; c.pan(0, c.HT - 0.06, LB, c.HT, 6, fer); return c.fin(ao=(3,))


def rez(nom, teinte, h, refend, usure=0.2, coulures=0.16):
    """Mur de rez-de-chaussée : pierre à refends ou enduit, soubassement sombre, éclaboussures."""
    c = Champ(nom, 960 + len(nom), teinte)
    if refend: c.mur(h, 1.3, 1.2, 0.16); c.t[(c.y / h) % 1 < 0.07] *= 0.66
    c.pan(0, 0, 3, 0.55, 5, PIERRE * 0.74); c.pan(0, c.HT - 0.34, 3, c.HT - 0.1, 8, CLAIR); c.pan(0, c.HT - 0.1, 3, c.HT, 5, CLAIR); c.usure(usure); c.t *= (0.78 + 0.22 * np.clip(c.y / 1.3, 0, 1))[..., None]; c.coulures(c.HT - 0.34, 8, coulures); return c.fin()


def arche(nom, genre, bois=(36, 40, 42), verre=0.5):
    """Le fond d'une arcade de 2,6 m : porte cochère de bois, grande baie à petits bois et éventail, ou passage sombre à grille ; `bois`, `verre` : ses deux tons (`style.facade_dauphine.nuit`)."""
    c = Champ(nom, 970 + len(nom), BOISR if genre == 'bois' else SOMBRE * 0.6); m, zs = 1.3, 2.3; r = np.hypot(c.x - m, c.y - zs)
    if genre == 'bois':
        for x in (0.12, 1.36):
            for y0, y1 in ((0.2, 1.0), (1.15, 2.1)): c.cadre(x + 0.1, y0, x + 1.02, y1, 0.05, 4, BOISR * 0.8); c.pan(x + 0.2, y0 + 0.1, x + 0.92, y1 - 0.1, 3, BOISR * 1.12)
        c.pan(m - 0.02, 0, m + 0.02, 2.2, -5, SOMBRE * 0.4); c.pan(0, 2.18, 2.6, 2.34, 6, BOISR * 1.1); [c.met((c.y > zs) & (np.abs(((np.arctan2(c.y - zs, c.x - m) / math.pi * 5) + 0.5) % 1 - 0.5) < 0.05), -3, BOISR * 0.6) for _ in (0,)]; c.pan(m - 0.5, 0.95, m - 0.42, 1.05, 6, K(196, 164, 92))
    else:
        b = K(214, 208, 192) if genre == 'baie' else K(*bois); c.verre(c.y > 0.05, 0.325, 0.42, 0.026, VERRE * (0.8 if genre == 'baie' else verre), b); e = c.y > zs; a = np.arctan2(c.y - zs, c.x - m) / math.pi * 6; c.met(e, -4, VERRE * max(0.9, verre)); c.v |= e
        q = e & ((np.abs((a + 0.5) % 1 - 0.5) * r * math.pi / 6 < 0.028) | (np.abs(r - 0.55) < 0.03) | (np.abs(r - 0.95) < 0.025)); c.met(q, -2, b); c.pan(0, zs - 0.06, 2.6, zs + 0.06, 1, b); [c.pan(x - 0.05, 0, x + 0.05, zs, 1, b) for x in (0.05, 1.3, 2.55)]; c.pan(0, 0, 2.6, 0.42, 2, b * 0.9); c.v &= c.z < -1.9
        c.v &= ~q
    c.t *= (1 - 0.5 * np.clip((np.maximum(r, 0) - 1.0) / 0.3, 0, 1) * (c.y > zs))[..., None]; return c.fin(ao=(4, 9))


def garage(t=(44, 48, 58)):
    """Portes de garage bleu nuit, croisillons en haut (n° 13 de la photo) ; `style.facade_dauphine.garage` : un autre ton, là où elles bordent une rue à l'ombre."""
    t = K(*t); c = Champ('garage', 981, t); [c.cadre(0.12 + 0.68 * k, 0.12, 0.68 + 0.68 * k, 1.75, 0.05, 3, t * 1.25) for k in range(4)]; q = c.y > 1.95; g = q & (np.abs(((c.x + c.y) / 0.3) % 1 - 0.5) < 0.07) | q & (np.abs(((c.x - c.y) / 0.3) % 1 - 0.5) < 0.07); c.met(q, -5, t * 0.45); c.met(g, 0, t * 1.4); [c.pan(0.72 * k - 0.02, 0, 0.72 * k + 0.02, c.HT, -4, t * 0.4) for k in (1, 2, 3)]; c.usure(0.1); return c.fin()


def vitrine(nom, g, bois, dedans, porte=1):
    """Devanture ordinaire en bois peint, sans un mot : bandeau, glaces sur un intérieur éclairé, soubassement à panneaux, porte. Un autre ouvrier posera les vraies."""
    c = Champ(nom, g, bois); r = c.r; z0, z1 = 0.62, 2.62; c.v[:] = False; G = [(0.14, 1.12), (1.18, 2.02), (2.08, 3.06)]
    for k, (a, b) in enumerate(G):
        y0 = 0.3 if k == porte else z0; q = (c.x > a) & (c.x < b) & (c.y > y0) & (c.y < z1); c.met(q, -6, dedans * 0.42); y = np.clip((c.y - y0) / (z1 - y0), 0, 1); c.t[q] *= (0.55 + 0.75 * y)[q][:, None]
        for _ in range(9 if k != porte else 4): x = a + 0.08 + (b - a - 0.3) * r.rand(); h = 0.12 + 0.3 * r.rand(); s = z0 + (0.02 if r.rand() < 0.6 else 0.72); c.met(q & (np.abs(c.x - x - 0.07) < 0.05 + 0.05 * r.rand()) & (c.y > s) & (c.y < s + h), -5, dedans * (0.45 + 0.4 * r.rand() + 0.18 * r.rand(3)))
        c.met(q & (np.abs(c.y - z0 - 0.7) < 0.018), -5, dedans * 0.7); c.met(q & (np.hypot(c.x - (a + b) / 2, c.y - 2.3) < 0.09), -5, K(255, 236, 190)); c.v |= q; c.q[q] = 0.55; c.cadre(a, y0, b, z1, 0.05, 4, bois * 1.2)
    a, b = G[porte]; [c.pan(x + 0.12, 0.12, y - 0.12, z0 - 0.12, 4, bois * 1.18) for k, (x, y) in enumerate(G) if k != porte]; c.pan(b - 0.12, 1.0, b - 0.08, 1.35, 5, K(196, 170, 110)); c.pan(0, 2.74, 3.2, 3.34, 8, bois * 1.08); c.pan(0.2, 2.84, 3.0, 3.24, 6, bois * 0.86); c.pan(0, 3.34, 3.2, 3.5, 12, bois * 1.3); return c.fin(ao=(4,))


def corniche(nom, t):
    """Corniche à modillons ; en bas l'ombre sous la saillie."""
    c = Champ(nom, 990, t); c.pan(0, 0, 4, 0.42, -2, t * 0.62); [c.pan(0.08 + 0.4 * k, 0.1, 0.27 + 0.4 * k, 0.42, 5, t * 0.98) for k in range(10)]; c.moulures(((0.42, 0.55, 8), (0.55, 0.8, 13))); c.usure(0.14); return c.fin()


def lucarne_pierre():
    """Lucarne des pavillons : piédroits de pierre, croisée à petits bois, fronton cintré."""
    c = Champ('l_pierre', 995, CLAIR); c.mur(0.36, 0.8, 0.8, 0.1); c.croisee(0.36, 0.2, 1.34, 1.6, 4, 4); c.pan(0, 1.72, 1.7, 1.9, 9, CLAIR); r = np.hypot((c.x - 0.85) / 0.85, (c.y - 1.9) / 0.6); c.met((c.y > 1.9) & (r > 0.78), 8, CLAIR); c.met((c.y > 1.9) & (r < 0.78), 1, PIERRE * 0.86); c.usure(0.16); return c.fin()


def tableau():
    """L'épaisseur du mur dans une baie : pierre claire au nu, noyée d'ombre au fond."""
    c = Champ('tableau', 996, CLAIR); c.assises(0.41, 0.9, 0.8, 0.8, 0.03); c.t *= (0.9 - 0.42 * np.clip(c.x / 0.4, 0, 1))[..., None]; return c.fin()


def persienne():
    c = Champ('persienne', 997, K(150, 158, 156)); c.t *= (0.72 + 0.28 * ((c.y / 0.06) % 1 > 0.35))[..., None]; c.cadre(0.06, 0.06, 0.56, HB - 0.06, 0.06, 3, K(164, 172, 168)); c.pan(0, 1.1, 0.62, 1.2, 3, K(164, 172, 168)); return c.fin()


def toile(nom, a, b):
    c = Champ(nom, 998, a); c.met((c.x / 0.25).astype(int) % 2 == 1, 0, b); c.t *= (0.86 + 0.14 * c.y / c.HT)[..., None]; c.pan(0, 0, 2, 0.05, 2, a * 0.7); c.usure(0.08); return c.fin()


def justice():
    """L'aile claire qui ferme la place à l'est, de loin : colonnes engagées entre de hautes baies, attique."""
    c = Champ('justice', 999, K(230, 222, 202)); c.mur(0.6, 1.5, 0.8, 0.1); c.pan(0, 0, 5.2, 3.4, 6, PIERRE * 0.94); c.cadre(1.7, 5.0, 3.5, 13.0, 0.3, 6, CLAIR); c.croisee(1.7, 5.0, 3.5, 13.0, 3, 8); c.cadre(1.9, 0.9, 3.3, 2.6, 0.2, 4, CLAIR); c.croisee(1.9, 0.9, 3.3, 2.6, 2, 2)
    for x in (0.0, 5.2): c.pan(x - 0.65, 4.0, x + 0.65, 15.2, 12, CLAIR); c.pan(x - 0.85, 14.4, x + 0.85, 15.2, 15, CLAIR)
    c.moulures(((3.4, 4.0, 9), (15.2, 15.9, 8), (16.6, 17.4, 16))); c.cadre(1.9, 18.0, 3.3, 19.3, 0.2, 5, CLAIR); c.croisee(1.9, 18.0, 3.3, 19.3, 2, 2); c.usure(0.12); c.coulures(15.2, 8, 0.15); return c.fin()


GRAINS_REZ = dict(z_refend=(0.42, True), z_enduit=(0.5, False))                   # hauteur d'assise, refends
LOIN = ('r_quai1', 'r_quai4', 'r_quai2', 'r_quai3', 'r_quai6')
VITRINES = dict(vin=((104, 34, 36), (230, 190, 130)), vert=((38, 66, 54), (226, 206, 160)), nuit=((38, 46, 62), (232, 214, 180)), creme=((196, 178, 142), (222, 190, 140)))
PIECES = {**{'t_' + f: (LP, HP, 46) for f in FAMILLES}, **{'a_' + f: (LB, 1.15, 46) for f in FAMILLES}, 'b_petits': (LB, HB, 64), 'b_grands': (LB, HB, 56), 'b_gris': (LB, HB, 56), 'b_store': (LB, HB, 56), 'b_volets': (LB, HB, 46), 'garde': (LB, 0.95, 60),
          'z_refend': (3, 4.4, 40), 'z_enduit': (3, 4.4, 32), 'h_bois': (2.6, 3.6, 46), 'h_baie': (2.6, 3.6, 46), 'h_nuit': (2.6, 3.6, 40), 'garage': (2.88, 2.6, 40), **{'v_' + k: (3.2, 3.5, 54) for k in VITRINES}, 'corniche': (4, 0.8, 44), 'l_pierre': (1.7, 2.5, 46),
          'tableau': (0.42, 2.4, 40), 'persienne': (0.62, HB, 46), 'toile_vin': (2, 1.2, 28), 'toile_blanche': (2, 1.2, 28), 'justice': (5.2, 20, 13), 'lucarne': (1.7, 2.3, 40), 'souche': (2.2, 3.0, 30), 'ardoise': (5, 4, 26), 'nu': (3.6, 3.6, 20), 'porte': (4.0, 6.0, 14), **{n: RG.MORCEAUX[n] for n in LOIN}}
AR.FAB.update(**{'t_' + f: (lambda f=f: trumeau(f)) for f in FAMILLES}, **{'a_' + f: (lambda f=f: allege(f)) for f in FAMILLES}, **{'v_' + k: (lambda k=k, i=i: vitrine('v_' + k, 985 + i, K(*VITRINES[k][0]), K(*VITRINES[k][1]), i % 3)) for i, k in enumerate(VITRINES)},
              b_petits=lambda: baie('b_petits', 941, 4, 6, LAIT * 0.95), b_grands=lambda: baie('b_grands', 942, 2, 3, LAIT, rideau=0.32), b_gris=lambda: baie('b_gris', 943, 2, 4, K(96, 104, 108)), b_store=lambda: baie('b_store', 944, 2, 3, LAIT * 0.96, store=1.35), b_volets=lambda: baie('b_volets', 945, 2, 2, K(228, 226, 216), volets=True),
              garde=garde, z_refend=lambda: rez('z_refend', FAMILLES['pav'], *GRAINS_REZ['z_refend']), z_enduit=lambda: rez('z_enduit', K(222, 214, 196), *GRAINS_REZ['z_enduit']), h_bois=lambda: arche('h_bois', 'bois'), h_baie=lambda: arche('h_baie', 'baie'), h_nuit=lambda: arche('h_nuit', 'nuit'),
              garage=garage, corniche=lambda: corniche('corniche', CLAIR), l_pierre=lucarne_pierre, tableau=tableau, persienne=persienne, toile_vin=lambda: toile('toile_vin', K(150, 44, 46), K(172, 58, 56)), toile_blanche=lambda: toile('toile_blanche', K(238, 234, 224), K(226, 220, 206)), justice=justice)


# ------------------------------------------------------------------ volumes
class Palais(FQ.Palais):
    COUPES = 0

    def mur(self, F, s0, s1, z0, z1, case, zr):
        """Mur de rez-de-chaussée à l'échelle de sa pierre, par morceaux de 3 m."""
        n = max(1, math.ceil((s1 - s0) / 3.05)); w = (s1 - s0) / n
        if s1 - s0 > 0.02 and z1 - z0 > 0.02: [self.lame(F, s0 + w * k, s0 + w * (k + 1), z0, 0, z1, 0, case, (0, z0 / zr, min(1, w / 3), z1 / zr)) for k in range(n)]

    def trou(self, F, s0, s1, z0, z1, d, seuil=True):
        """Les quatre joues d'une baie, du nu (ou de l'encadrement) au fond `d`."""
        for s, q in ((s0, 1), (s1, -1)): self.flanc(F, s, SAILLIE, -d, z0, z1, q, 'tableau', (0, 0, 1, 1))
        self.plat(F, s0, s1, SAILLIE, -d, z1, -1, 'tableau', (0.7, 0, 1, 1))
        if seuil: self.plat(F, s0, s1, SAILLIE * 2, -d, z0, 1, 'nu', (0, 0, 0.4, 0.1))

    def cadre(self, F, s0, s1, z0, z1, e=0.17, bas=False):
        """Encadrement de pierre en avant du nu : l'écart fait l'ombre et la parallaxe."""
        for a, b, c, d in ((s0 - e, s0, z0, z1 + e), (s1, s1 + e, z0, z1 + e), (s0, s1, z1, z1 + e)): self.pan(F, a, c, b, d, SAILLIE, 'nu', (0.1, 0.1, 0.1 + (b - a) / 3.6, 0.1 + min(0.88, (d - c) / 3.6)))
        if bas: self.pan(F, s0 - e, z0 - 0.15, s1 + e, z0, SAILLIE * 2, 'nu', (0.1, 0.4, 0.55, 0.45))

    def arcade(self, F, m, w, z1, zr, case, fond, d):
        """Arcade en plein cintre de demi-largeur `w`, sommet à `z1` : mur au-dessus, archivolte en saillie, intrados, fond peint."""
        zs = z1 - w; n = 6; A = [(m - w * math.cos(math.pi * i / n), zs + w * math.sin(math.pi * i / n)) for i in range(n + 1)]; R = [(m - (w + 0.26) * math.cos(math.pi * i / n), zs + (w + 0.26) * math.sin(math.pi * i / n)) for i in range(n + 1)]; k = F.v(0, 1)
        for i, ((a, za), (b, zb)) in enumerate(zip(A, A[1:])):
            u = lambda s: (s - m + w) / 3.0; self.face([F.P(a, za, 0), F.P(b, zb, 0), F.P(b, zr, 0), F.P(a, zr, 0)], k, [AR.uv(case, u(a), za / zr), AR.uv(case, u(b), zb / zr), AR.uv(case, u(b), 1), AR.uv(case, u(a), 1)])
            t = math.pi * (i + 0.5) / n; self.face([F.P(a, za, SAILLIE), F.P(b, zb, SAILLIE), F.P(b, zb, -d), F.P(a, za, -d)], F.v(math.cos(t), 0, -math.sin(t)), [AR.uv('tableau', 0, 0.1), AR.uv('tableau', 0, 0.3), AR.uv('tableau', 1, 0.3), AR.uv('tableau', 1, 0.1)])
            (c, zc), (e, ze) = R[i], R[i + 1]; self.face([F.P(c, zc, SAILLIE), F.P(a, za, SAILLIE), F.P(b, zb, SAILLIE), F.P(e, ze, SAILLIE)], k, [AR.uv('nu', 0.1, 0.1 + 0.1 * i), AR.uv('nu', 0.18, 0.1 + 0.1 * i), AR.uv('nu', 0.18, 0.195 + 0.1 * i), AR.uv('nu', 0.1, 0.195 + 0.1 * i)])
        for s, q in ((m - w, 1), (m + w, -1)): self.flanc(F, s, SAILLIE, -d, PIED, zs, q, 'tableau', (0, 0, 1, 1)); self.pan(F, min(s, s - 0.26 * q), PIED, max(s, s - 0.26 * q), zs, SAILLIE, 'nu', (0.1, 0.1, 0.18, 0.7))
        self.pan(F, m - w, PIED, m + w, z1, -d, fond)

    def rez(self, F, zr, cases, matiere, vides):
        """Rez-de-chaussée : `cases` [genre, largeur] à pas égal. Une devanture dont le numéro a sa vraie façade laisse son jour vide (`vides`)."""
        n = len(cases); p = F.L / n; s = 0.0
        for i, (genre, large, *reste) in enumerate(cases):
            m = p * (i + 0.5); w = min(large, p - 0.5) / 2; a, b = m - w, m + w
            if genre[0] == 'h': self.mur(F, s, a, PIED, zr, matiere, zr); self.arcade(F, m, w, min(zr - 0.55, 2.3 + w), zr, matiere, genre, CREUX + 0.05)
            elif genre[0] == 'v':
                self.mur(F, s, a, PIED, zr, matiere, zr); h = min(3.45, zr - 0.4); t = 2.72 / 3.5; self.mur(F, a, b, h, zr, matiere, zr)
                if vides is not None and reste and reste[0] and vides(F, a, b, h, reste[0]): s = b; continue
                self.pan(F, a, PIED, b, h * t, -0.3, genre, (0, 0, 1, t)); [self.flanc(F, q, 0.05, -0.3, PIED, h * t, e, 'tableau', (0, 0, 1, 1)) for q, e in ((a, 1), (b, -1))]; self.pan(F, a, h * t, b, h, 0.17, genre, (0, t, 1, 1)); self.plat(F, a, b, -0.3, 0.17, h * t, -1, 'tableau', (0.7, 0, 1, 1)); self.plat(F, a, b, 0, 0.17, h, 1, 'nu', (0, 0, 0.6, 0.05)); [self.flanc(F, q, 0.17, 0, h * t, h, e, genre, (0, t, 0.04, 1)) for q, e in ((a, -1), (b, 1))]
                if len(reste) > 1:                                             # la toile du store, son lambrequin, ses deux joues
                    c, z = reste[1], h * t + 0.05; self.face([F.P(a, z - 0.5, 1.15), F.P(b, z - 0.5, 1.15), F.P(b, z + 0.12, 0.2), F.P(a, z + 0.12, 0.2)], F.v(0, 0.55, 0.84), [AR.uv(c, *q) for q in ((0, 0.2), (1, 0.2), (1, 1), (0, 1))]); self.pan(F, a, z - 0.72, b, z - 0.5, 1.15, c, (0, 0, 1, 0.2)); self.face([F.P(a, z - 0.5, 1.13), F.P(b, z - 0.5, 1.13), F.P(b, z + 0.1, 0.2), F.P(a, z + 0.1, 0.2)], F.v(0, -0.55, -0.84), [AR.uv(c, *q) for q in ((0, 0.2), (1, 0.2), (1, 1), (0, 1))], 'dos')
            else:                                                              # garage, porte ou fenêtre haute ; `b_` : une croisée, son appui à 1,1 m
                z0, z1 = (1.1, min(3.1, zr - 0.7)) if genre[0] == 'b' else (PIED, min(2.75, zr - 0.6)); self.mur(F, s, a, PIED, zr, matiere, zr); self.mur(F, a, b, z1, zr, matiere, zr); self.mur(F, a, b, PIED, z0, matiere, zr); self.trou(F, a, b, z0, z1, CREUX, z0 > 1); self.cadre(F, a, b, z0, z1, bas=z0 > 1)
                self.pan(F, a, z0, b, z1, -CREUX, genre if genre != 'porte' else 'h_bois', (0, 0, 1, 1) if genre != 'porte' else (0.04, 0.0, 0.5, 0.62))
            s = b
        self.mur(F, s, F.L, PIED, zr, matiere, zr)

    def etage(self, F, z0, h, large, fam, fen, creux, fer, volets, g, avant, dernier):
        """Un étage : trumeaux d'une baie à l'autre, allèges, croisées. `large` : la largeur de chaque baie."""
        n = len(large); p = F.L / n; y0, y1 = z0 + APPUI * h, z0 + LINTEAU * h; B = [(p * (i + 0.5) - w / 2, p * (i + 0.5) + w / 2) for i, w in enumerate(large)]; s = 0.0
        for i, (a, b) in enumerate(B + [(F.L, F.L)]):
            q = (0, 0, 1, 1) if a - s > 1.0 else (0.5, 0, 1, 1) if i == 0 else (0, 0, 0.5, 1); self.lame(F, s, a, z0, 0, z0 + h, 0, 't_' + fam, q); s = b
        for i, (a, b) in enumerate(B):
            r = (g * 7 + i * 13 + int(z0 * 3)) % 11; f = 'b_store' if r == 4 and fen != 'b_volets' else fen; v = (0, 0, 1, 1) if h > 2.7 else (0, 0.3, 1, 1)
            self.pan(F, a, avant, b, y0, 0, 'a_' + fam, (0, 0 if avant < z0 - 0.1 else 0.46, 1, 1))      # du linteau du dessous à l'appui
            if dernier: self.pan(F, a, y1, b, z0 + h, 0, 'a_' + fam, (0, 0, 1, 0.46))
            if creux: self.trou(F, a, b, y0, y1, CREUX)
            if creux and z0 < 11: self.cadre(F, a, b, y0, y1, bas=True)
            self.pan(F, a, y0, b, y1, -CREUX if creux else 0.0, f, v if i % 2 else (v[2], v[1], v[0], v[3]))
            if fer: self.pan(F, a, y0, b, y0 + 0.85, 0.12, 'garde')
            if volets and creux and p - (b - a) > 1.5: [self.pan(F, c, y0, c + 0.55, y1, SAILLIE + 0.05, 'persienne') for c in (a - 0.6, b + 0.05)]

    def comble(self, F, q, t):
        """Corniche, pan d'ardoise sur la pente du volume, lucarnes et souches. `q` : le côté rendu par `Fleuve.masse` ; `t` : [genre de lucarne, combien, souches…]."""
        som, h = q['som'], q['h']; n = max(1, round(F.L / 4.2)); w = F.L / n; X = lambda s, d: F.s(s, d)
        for i in range(n):
            s0, s1 = w * i, w * (i + 1) if i < n - 1 else F.L; self.lame(F, s0, s1, som - 0.72, 0.03, som - 0.32, 0.38, 'corniche', (0, 0, 1, 0.52)); self.lame(F, s0, s1, som - 0.32, 0.38, som, 0.45, 'corniche', (0, 0.52, 1, 1))
        for s, a, e in ((0.0, F.avant, -1), (F.L, F.apres, 1)):
            if a is None: self.face([F.P(s, som - 0.72, 0), F.P(s, som - 0.32, 0.38), F.P(s, som, 0.45), F.P(s, som, 0)], F.v(e, 0), [AR.uv('nu', *v) for v in ((0, 0), (0.1, 0.1), (0.1, 0.2), (0, 0.2))])
        g = lambda p: ((p[0] - F.a[0]) * F.t[0] + (p[1] - F.a[1]) * F.t[1], (p[0] - F.a[0]) * F.n[0] + (p[1] - F.a[1]) * F.n[1]); (a0, d0), (a1, d1) = g(q['ta']), g(q['tb']); m = max(1, round(F.L / 5)); b0, b1 = X(0.0, 0.45), X(F.L, 0.45)
        for i in range(m):
            u, v = i / m, (i + 1) / m; P = lambda k: (F.P(b0 + (b1 - b0) * k, som, 0.45), F.P(a0 + (a1 - a0) * k, som + h, d0 + (d1 - d0) * k)); (A, D), (B, C) = P(u), P(v); self.face([A, B, C, D], F.v(0, h, 0.45 - d0), [AR.uv('ardoise', *k) for k in ((0, 0), (1, 0), (1, 1), (0, 1))])
        genre, nb, *souches = t; pente = lambda z: 0.45 + (d0 - 0.45) * (z - som) / h; p = F.L / max(1, nb)
        for i in range(nb):
            s = p * (i + 0.5); c = 0.85 if genre == 'l_pierre' else 0.66; z0, z1, av = som + 0.12, som + (1.95 if genre == 'l_pierre' else 1.85), pente(som + 0.12) - 0.02
            self.pan(F, s - c, z0, s + c, z1, av, genre, (0, 0, 1, 0.76)); [self.face([F.P(k, z0, av), F.P(k, z1, av), F.P(k, z1, pente(z1))], F.v(e, 0), [AR.uv('ardoise', *v) for v in ((0, 0), (0, 0.4), (0.3, 0.4))]) for k, e in ((s - c, -1), (s + c, 1))]
            H = 0.5 if genre == 'l_pierre' else 0.28; T = [(s - (c + 0.06) * math.cos(math.pi * j / 4), z1 + H * math.sin(math.pi * j / 4)) for j in range(5)] if genre == 'l_pierre' else [(s - c - 0.06, z1), (s, z1 + H), (s + c + 0.06, z1)]
            for j, ((x0, y0), (x1, y1)) in enumerate(zip(T, T[1:])):
                self.face([F.P(x0, y0, av + 0.05), F.P(x1, y1, av + 0.05), F.P(x1, y1, pente(y1)), F.P(x0, y0, pente(y0))], F.v(-(y1 - y0), 0, x1 - x0), [AR.uv('ardoise', *v) for v in ((0, 0.5), (0.1, 0.5), (0.1, 0.8), (0, 0.8))])
                if y1 > z1 and y0 > z1 or len(T) == 3 and j == 0:
                    a, b, e = ((x0, y0), (x1, y1), (T[-1][0], z1)) if len(T) == 5 else (T[0], T[2], T[1]); K2 = lambda p: AR.uv(genre, min(1, max(0, (p[0] - s + c) / (2 * c))), 0.76 + 0.24 * (p[1] - z1) / H); self.face([F.P(*a, av), F.P(*b, av), F.P(*e, av)] if len(T) == 3 else [F.P(T[0][0], z1, av), F.P(*b, av), F.P(*a, av)], F.v(0, 1), [K2(a), K2(b), K2(e)] if len(T) == 3 else [K2(T[0]), K2(b), K2(a)])
            if len(T) == 5: self.face([F.P(*T[0], av), F.P(*T[4], av), F.P(*T[3], av)], F.v(0, 1), [AR.uv(genre, *v) for v in ((0, 0.76), (1, 0.76), (0.85, 0.9))])
        for s, haut in souches: self.bloc(F, s - 0.32, s + 0.32, -4.4, -2.3, som + 1.4, som + h + haut, 'souche', (0, 0, 1, 1), dos=True)

    def maison(self, F, q, m, vides=None):
        """Une façade entière. `m` : la maison de la fiche, déjà complétée par les réglages de ce côté."""
        zr, som = m['rez_h'], q['som']; self.rez(F, zr, m['rez'], m['mur_rez'], vides); W = m['larg']; tot = sum(e[0] for e in m['etages']); k = (som - 0.6 - zr) / tot; z = avant = zr
        for i, (h, fen, *o) in enumerate(m['etages']): h *= k; self.etage(F, z, h, W, m['famille'], fen, 'c' in ''.join(o), 'g' in ''.join(o), 'v' in ''.join(o), m.get('g', 1), avant, i == len(m['etages']) - 1); avant = z + LINTEAU * h; z += h
        self.comble(F, q, m['toit'])


class Maisons:
    """`style.facade_dauphine` : `maisons`, les modèles ; les côtés viennent de `fleuve.masses[].cotes`, dans l'ordre où les volumes sont bâtis."""
    def __init__(self, B, cfg):
        self.B, self.c = B, cfg; self.NU = BD.Numeros(B, B.st['fleuve']['masses'])

    @staticmethod
    def raccorder(Q):
        """Pose le front de chaque côté ; deux côtés voisins d'une même maison se suivent en onglet."""
        fronts = {}
        for q in Q: q['F'] = RU.Pan(q['a'], q['b']); fronts[q['a']] = q
        for q in Q:
            o = fronts.get(q['b'])
            if o is not None and o is not q and o['suite'][0] == q['suite'][0] and all(not isinstance(v['de'], str) or v['de'] in FL.FRONTS for v in (o, q)): q['F'].apres, o['F'].avant = o['F'], q['F']

    def rendre(self, nom):
        """(mailles, textures, matières) : le mur au soleil et le mur à l'ombre, en deux paquets de part et d'autre de `coupe` (abscisse du jeu)."""
        loin = self.c.get('fronts'); AR.H = FL.HAUTEUR if loin else HAUTEUR; AR.preparer(nom, {**PIECES, **(FL.PIECES if loin else {})}); L = [Palais(self.B.O), Palais(self.B.O)]; coupe = self.c.get('coupe', 0.0); Q = self.B.FL.fronts; self.raccorder(Q)
        for i, q in enumerate(Q):
            F, de = q['F'], q['de']; x = self.B.rl.jeu((q['a'][0] + q['b'][0]) / 2, (q['a'][1] + q['b'][1]) / 2)[0] if self.B.rl else q['a'][0]; P = L[int(x > coupe)]
            if q['mans']: FL.mansarde(P, F, q)
            if isinstance(de, str) and (de in FL.FRONTS or de in FL.PIECES): FL.poser(P, F, q)
            elif isinstance(de, str):
                case = LOIN if de == 'loin' else (de,); n = max(1, round(F.L / (6.6 if de == 'loin' else PIECES[de][0]))); w = F.L / n
                for j in range(n): k = (i * 5 + j * 3 + (j * j) // 4) % len(case); a = (0, 0, 1, 1) if (i + j) % 2 else (1, 0, 0, 1); P.pan(F, w * j, PIED, w * (j + 1), q['som'] - 0.55, 0.0, case[k], a)
            else: m = {**self.c['maisons'][de['m']], **de}; m['g'] = i + 3; m.setdefault('larg', [m.get('baie', 1.25)] * m.get('n', 3)); P.maison(F, q, m, self.NU.vides)
        S = lambda k, P: [dict(nom=nom + '-maisons%d' % k, mat='z-rue', m=P.soleil), dict(nom=nom + '-maisons%d-dos' % k, mat='z-rue-dos', m=RI.souder(P.dos, P.ombre))]
        propres = {n: (lambda n=n, q=q: rez(n, K(*q[0]), *GRAINS_REZ[n], *q[1:])) for n, q in self.c.get('pierre_rez', {}).items()}
        if 'garage' in self.c: propres['garage'] = lambda: garage(self.c['garage'])
        if 'nuit' in self.c: propres['h_nuit'] = lambda: arche('h_nuit', 'nuit', *self.c['nuit'])
        communs = {n: AR.FAB[n] for n in propres}
        AR.FAB.update(propres); feuilles = AR.textures(); AR.FAB.update(communs)      # la pierre de ce lieu seul : `facade_cite` peint avec les mêmes morceaux
        M, T, m = self.NU.rendre(nom); return S(1, L[0]) + S(2, L[1]) + M, feuilles + T, RU.mats()[:2] + m
