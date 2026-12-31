"""Le Louvre : place du Carrousel et cour Napoléon (T497, docs/lieux/louvre.md). Constructeur du lieu `louvre`, dessiné dans le repère du palais : origine au
centre de la grande pyramide, x (`u`) vers le pavillon de l'Horloge, y (`v`) vers la rue de Rivoli ; `RepereLieu` le tourne de 5° à l'écriture.
Plan : OpenStreetMap et bordures de la Ville (docs/details-louvre.md). Les façades sont dans `palais_louvre.py`, la pyramide dans `pyramide_louvre.py`."""
import json, math, os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import atlas_carree as AC
import caches as CA
import fiches
import palais_louvre as PA
import passage_horloge as PH
import pyramide_louvre as PY
import raccord as RA
import scans as SC
import sol_lieu as SL
import sol_rue as SR
import statues_carrousel as SQ
import voisin as VS
import vue_lointaine as VL
from brouillon import DONNEES, GARE, VOILE
from copies import modele
from croisee import FeuilleCroisee
from repere import Repere, RepereLieu, aire_s, oreilles
from zones_outils import SH, Maille, ReliefRenvoi, trancher
from zones_tuileries_statues import grain

CADRE = [-197.0, 134.0, -150.0, 152.0]
OX, OY = SH[0] * SH[2], SH[1] * SH[2]                                        # ombre au sol d'un mètre de haut
ANNEAU, ILOT, CENTRE = 39.0, 27.6, (-137.3, 0.0)
PAVE_COUR, BANDE, DALLAGE, HERBE = (188, 187, 174), (206, 203, 189), (194, 189, 174), (104, 118, 66)
GRANIT, GRANIT_C, FONTE, PIERRE = (138, 131, 116), (178, 170, 152), (44, 50, 50), (206, 196, 172)
# passages : centre u, demi-largeur roulable, ouverture (demi-largeur)
SUD, NORD = [(-149.8, 3.9, 4.3), (-137.7, 3.8, 4.2), (-125.8, 3.8, 4.2)], [(-117.3, 1.65, 1.95), (-109.1, 1.6, 1.85), (-99.2, 1.95, 2.25)]
PONT = ((1053.6, -178.0), (1087.0, -175.4))                                 # la barrière de `quais.py` au bout du pont du Carrousel, repère du jeu
# B1070 : ce que `galerie` pose à l'entrée du pont et que la vue porte fermée garde en petites pièces, [x, y, rayon, pixels], repère du jeu :
# les deux lampadaires proches et les deux de la rive gauche, les statues des deux socles, le passage piéton (un point tous les 2 m)
PONT_FINS = [(1084.9, -178.1, 1.5, 0.5), (1055.8, -180.9, 1.5, 0.5), (1095.7, -290.0, 1.5, 2), (1066.7, -292.9, 1.5, 2), (1050.6, -176.6, 3.0, 0.5), (1088.8, -173.0, 3.0, 0.5)] + [(1052.0 + 2 * i, -165.5 + 0.148 * i, 2.2, 0.5) for i in range(18)]
V_SUD, V_NORD, FIN_S, FIN_N = -128.0, 126.6, -142.6, 146.4                    # nus des porches et bouts praticables des passages


CAVALIER, HAUT_SOCLE = (-62.5, -16.8), 3.25
PLOMB_L, STATUE = (0.105, 0.112, 0.118), (0.47, 0.405, 0.30)                # teintes linéaires : plomb du cavalier, pierre des statues
# silhouettes des hommes illustres : (vrai scan, tourné vers le soleil ou à l'ombre)
FIGURES = (('montaigne', 0), ('rude', 0), ('goethe', 0), ('schiller', 1), ('montaigne', 1))


def statue(nom, k, ombre, cap):
    """Modèle d'une statue de la terrasse ; à l'ombre, chaque sommet garde ce que la cour lui renvoie (`cap` : celui de sa façade)."""
    def fab(m):
        SC.verser(nom, m, k, STATUE, 0.3); N, C = np.array(m.a['normal']).reshape(-1, 3), np.array(m.a['color']).reshape(-1, 3); c, s = math.cos(math.radians(cap)), math.sin(math.radians(cap))
        nl = (N[:, 0] * c + N[:, 2] * s) * PA.VERS_SOLEIL[0] + (N[:, 0] * s - N[:, 2] * c) * PA.VERS_SOLEIL[1] + N[:, 1] * PA.VERS_SOLEIL[2]
        G = np.array([[r * (o if ombre and v > 0.02 else 1.0) for o, r in zip(PA.ombre_mur(max(v, 0.02)), PA.RENVOI)] if ombre or v <= 0.02 else (1.0, 1.0, 1.0) for v in nl]); m.a['color'] = (C * G).reshape(-1).tolist()
    return fab


def construire(nom, fiche):
    f = os.path.join(DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Louvre(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


def axe(d, l=0.0):
    """Point du pavillon de l'Horloge : `d` m derrière son front, `l` vers le nord, sur l'axe commun avec la cour Carrée (6,76°, soit 1,76 de plus que ce palais)."""
    a = math.radians(1.76); return 125.6 + d * math.cos(a) - l * math.sin(a), 1.0 + d * math.sin(a) + l * math.cos(a)


def arc(c, r, a0, a1, n): return [(c[0] + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), c[1] + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


def oblong(x0, y0, x1, y1, dx=0.0, bas=True, haut=True):
    """Refuge aux bouts arrondis ; `dx` : glissement du haut (rue en biais)."""
    r = (x1 - x0) / 2; m = (x0 + x1) / 2; return (arc((m, y0 + r), r, 180, 360, 6) if bas else [(x0, y0), (x1, y0)]) + (arc((m + dx, y1 - r), r, 0, 180, 6) if haut else [(x1 + dx, y1), (x0 + dx, y1)])


VOISINS = ('carrousel', 'carree', 'rohan', 'galerie')                          # d'où l'on voit encore ce lieu
LOIN_K = 5.0                                                                 # le noyau des statues est au cinquième : le matériau étire ce qui dépasse 3 m


def noyaux(lots, aire):
    """T504 : le niveau léger de toutes les statues en une seule copie (un appel au lieu de six), chaque sommet rentré sous la figure fine, qui se pose dessus
    de près et s'y résorbe. `lots` : [(œuvre, son modèle léger, poses, caps des façades où elles s'adossent)] ; les faces tournées vers la façade, qu'on ne voit
    d'aucun point de l'`aire` (boîtes) devant elle, n'y sont pas."""
    yeux = np.array([(x, y, z) for x0, y0, x1, y1, *_ in aire for x in np.arange(x0 - 1, x1 + 3, 4) for y in np.arange(y0 - 1, y1 + 3, 4) for z in (0.3, 8.0)])
    def fab(m):
        for nom, M, poses, caps in lots:
            W = SQ.noyau(nom)[0] / SC.echelle(nom); W = np.stack([W[:, 0], W[:, 2], -W[:, 1]], 1); N = np.array(M.a['normal']).reshape(-1, 3); C = np.array(M.a['color']).reshape(-1, 3); T = np.array(M.idx).reshape(-1, 3)
            for i, (x, y, z, r, e) in enumerate(np.array(poses, float).reshape(-1, 5)):
                c, s = math.cos(r), math.sin(r); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); P = W @ R * e + (x, y, z); t = T
                if caps:
                    f = math.radians(caps[i]); Y = yeux[(yeux[:, 0] - x) * math.cos(f) + (yeux[:, 1] + z) * math.sin(f) > 0.5]; Q = P[T]; Q = np.stack([Q[..., 0], -Q[..., 2], Q[..., 1]], 2); n = np.cross(Q[:, 1] - Q[:, 0], Q[:, 2] - Q[:, 0]); t = T[(n @ Y.T).max(1) > (n * Q[:, 0]).sum(1)]
                g, inv = np.unique(t, return_inverse=True); k = m.n(); m.a['position'] += (P[g] / LOIN_K).reshape(-1).tolist(); m.a['normal'] += (N @ R)[g].reshape(-1).tolist(); m.a['color'] += C[g].reshape(-1).tolist(); m.idx += [k + int(j) for j in inv.reshape(-1)]
    return fab


def lampadaire(m, loin=False):
    """Candélabre de fonte à lanterne unique, 5,3 m : socle à pans, fût mince, lanterne à dôme vert-de-gris."""
    v, d = (232, 228, 208), (92, 116, 112)
    if loin: m.prisme(0, 0, 0.11, 0.05, 0, 4.2, 3, FONTE); m.prisme(0, 0, 0.13, 0.27, 4.2, 4.8, 4, v); m.prisme(0, 0, 0.3, 0.0, 4.8, 5.3, 4, d); return
    for r0, r1, z0, z1, n in ((0.3, 0.3, 0, 0.14, 8), (0.25, 0.2, 0.14, 0.62, 8), (0.23, 0.12, 0.62, 0.8, 8), (0.12, 0.09, 0.8, 1.7, 6), (0.13, 0.06, 1.7, 1.86, 6), (0.06, 0.045, 1.86, 4.0, 6), (0.05, 0.14, 4.0, 4.2, 6)): m.prisme(0, 0, r0, r1, z0, z1, n, FONTE)
    m.prisme(0, 0, 0.14, 0.27, 4.2, 4.78, 6, v); m.prisme(0, 0, 0.32, 0.24, 4.78, 4.9, 6, d); m.prisme(0, 0, 0.24, 0.09, 4.9, 5.12, 6, d); m.prisme(0, 0, 0.09, 0.02, 5.12, 5.32, 4, d)


def borne(m): m.bloc(-0.3, -0.3, 0.3, 0.3, 0, 0.55, GRANIT_C, 'snoe'); m.plan([(-0.3, -0.3, 0.55), (0.3, -0.3, 0.55), (0.3, 0.3, 0.55), (-0.3, 0.3, 0.55)], (184, 181, 172), (0, 0, 1))


class Louvre:
    def __init__(self, nom, fiche, d):
        self.nom, self.fiche, self.st, self.d = nom, fiche, fiche['paquet']['style'], d; self.rl = RepereLieu(*self.st['repere'])
        self.O = SL.Occulteurs(); self.P, self.L = PA.Palais(self.O), PA.Palais(self.O); self.L.ombre = self.L.dos; self.F = ReliefRenvoi(self.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4); self.V = PY.Verre(); self.G = Maille({'position': 3, 'normal': 3, 'color': 3, 'uv': 2})
        self.solides, self.ombres, self.aretes, self.traits, self.dalles = [], [], [], [], []

    def solide(self, x, y, hw, hh, tag, z, ca=None, sa=None): self.solides.append(dict(x=x, y=y, hw=hw, hh=hh, tag=tag, z=z, **({} if ca is None else dict(ca=ca, sa=sa))))

    # --------------------------------------------------------------- palais
    def palais(self):
        P, F = self.P, PA.Front; M = P.masse
        # ombres portées : murs reculés de 60 cm, pour qu'une baie en retrait ne soit pas dans son propre immeuble
        for s, v0, v1 in ((1, 68.9, 84), (-1, -69.1, -84)): M(-87, v0, 125, v1, 21.0); M(-87.4, v1 - 20.4 * s, 125, v0, 8.6, 7.4, False); M(-87.4, s * 64.0, 125, v1, 8.0)
        for s in (1, -1): M(-82.4, s * 84, -66, s * 127, 21.0)
        M(134.2, 10, 147, 62, 21.0); M(137.2, -10, 147, -64, 21.0); M(-12.8, 60.6, 12.8, 78, 26.0); M(-12.8, -62.6, 12.8, -80, 26.0); M(-8, 62, 8, 76, 33.0); M(-8, -64, 8, -78, 33.0); M(126, -10, 148, 10, 34.0)
        for x0, y0, x1, y1 in ((-87.4, 63.6, -67, 84), (-87.4, -65, -67, -85), (97, 59.2, 112, 74), (105, -59.6, 118, -74)): M(x0, y0, x1, y1, 24.0); M(x0 + 4, y0 + (4 if y0 > 0 else -4), x1 - 4, y1 - (4 if y0 > 0 else -4), 31.0)
        M(-197, V_SUD - 0.6, -88, -145, 21.0); M(-168, -127.2, -155.5, -144, 23.0); M(-119.5, -127.2, -108.6, -144, 23.0); M(-197, 131, -128, 150, 21.0); M(-128, V_NORD + 0.6, -88, 150, 21.0)
        # aile Richelieu (au nord) et aile Denon (au sud), leurs grands pavillons au milieu
        N, S = F((-88, 63.3), (125.2, 63.3), (0, 0)), F((-88, -64.3), (131.6, -64.3), (0, 0)); X = lambda u: u + 88
        P.aile(N, X(-67), X(-13.3), debut=False, fin=False); P.aile(N, X(13.3), X(97), debut=False, fin=False); P.aile(N, X(112.2), X(125.2), debut=False, fin=False)
        P.aile(S, X(-67), X(-13.3), debut=False, fin=False); P.aile(S, X(13.3), X(105), debut=False, fin=False); P.aile(S, X(118.4), X(131.4), debut=False, fin=False)
        P.pavillon_dome(F((-13.3, 60.2), (13.3, 60.2), (0, 0)), 0, 26.6, 8.0, 18.0); P.pavillon_dome(F((-13.3, -62.0), (13.3, -62.0), (0, 0)), 0, 26.6, 8.0, 18.0)
        P.pavillon_angle(-88, 63.0, -67, 84.5, 'SO'); P.pavillon_angle(-88, -85.0, -67, -64.0, 'NO'); [P.flancs(q, X(-67), X(-67), -5, 0) for q in (N, S)]
        P.pavillon_angle(97, 58.6, 112.2, 74, 'Soe', 8.5, False); P.pavillon_angle(105, -74.6, 118.4, -59.2, 'Noe', 8.5, False)
        # aile Sully, de part et d'autre du pavillon de l'Horloge ; elle est tournée de trois à quatre degrés
        E1, E2 = F((125.2, 63.3), (128.4, 12.5), (0, 0)), F((128.33, -11.3), (131.4, -64.3), (0, 0)); P.aile(E1, 0.6, E1.L, debut=False, fin=False); P.aile(E2, 0, E2.L - 0.6, debut=False, fin=False)
        # T593 : les deux angles de l'est, où ces ailes rejoignent celles du nord et du sud : étages et comble continus (`Palais.coin`), et la masse qui porte leur ombre
        for A, sa, B, sb in ((N, X(125.2), E1, 0.6), (S, X(131.4), E2, E2.L - 0.6)): P.coin(A, sa, B); P.coin(B, sb, A)
        M(125, 68.9, 147, 84, 21.0); M(130.9, 62, 147, 68.9, 21.0); M(125, -69.9, 147, -84, 21.0); M(137.3, -64, 147, -69.9, 21.0)
        H = F(axe(0, 12.5), axe(0, -12.5), (0, 0)); self.horloge(H)
        # ailes de la place du Carrousel : arcades vers la cour, longues ailes au nord et au sud
        for a, b in (((-88, 84.5), (-88, V_NORD + 1)), ((-88, -85), (-88, V_SUD))): Q = F(a, b, (-140, 0)); P.aile(Q, 0, Q.L, debut=False, fin=False)
        # sud : guichets du Carrousel (trois arches) entre deux pavillons à lanternon
        # T505 : la galerie continue de l'aile de Flore, que `carrousel` mène jusqu'à x = 1000, puis son retour jusqu'au nu des guichets (contour OpenStreetMap)
        A, B, C = self.rl.lieu(999.9, -104.2), (-187.0, -111.0), (-186.6, V_SUD - 0.4); Q = F(A, B, (-190, 0)); P.aile_nue(Q, 0, Q.L); Q = F(B, C, (0, -120)); P.aile_nue(Q, 0, Q.L); M(-198, -111.8, -187.2, -145, 21.0)
        T = F((-186.8, V_SUD), (-88, V_SUD), (0, 0)); Y = lambda u: u + 186.8
        P.aile_nue(T, 0, Y(-167)); P.aile_nue(T, Y(-109), Y(-88)); P.porche(T, Y(-155.4), Y(-119.6), [(Y(c), r, True) for c, _, r in SUD], 15.5, 4.9, 9.4, serre={Y(c): p + 0.06 for c, p, _ in SUD}); self.dessus_porche(T, Y(-155.4), Y(-119.6), 9.4)
        for a, b in ((-167, -155.4), (-119.6, -109)): self.pavillon_guichet(F((a, V_SUD + 1.7), (b, V_SUD + 1.7), (0, 0)), 6.0)
        # nord : guichets de Rohan (cinq arches)
        T = F((-128.6, V_NORD), (-88, V_NORD), (0, 0)); Y = lambda u: u + 128.6; W = F((-197, 133.2), (-128.6, 128.4), (-150, 0))
        P.aile_nue(W, 0, W.L); P.porche(T, 0, Y(-88), [(Y(c), r, True) for c, _, r in NORD] + [(Y(-125.2), 1.9, False), (Y(-91.4), 1.9, False)], 20.0, 4.6, 8.4); self.dessus_porche(T, 0, Y(-88), 8.4)

    def dessus_porche(self, F, s0, s1, z):
        P = self.P; P.corniche(F, s0, s1, z, z + 0.6, 0.35); n = round((s1 - s0) / 5.0); w = (s1 - s0) / n; [P.etages(F, s0 + i * w, w, 0.0, 'etage_nu', zb=z + 0.6) for i in range(n)]; P.dessus(F, s0, s1, 0.0, False); [(P.pan(F, a, PA.CORNICHE + 0.6, b, PA.CORNICHE + 5.2, -0.85, 'verriere', (0, 0, 1, 1), d1=-6.0), P.pan(F, a, PA.CORNICHE + 5.2, b, PA.CORNICHE + 5.7, -5.95, 'crete')) for i in range(n) for a, b in ((s0 + i * w, s0 + (i + 1) * w),)]

    def pavillon_guichet(self, F, prof):
        """Pavillon de Lesdiguières ou de La Trémoille : passage de piétons fermé, deux étages, fronton à œil-de-bœuf, toit carré à lanternon."""
        P = self.P; L = F.L; P.porche(F, 0, L, [(L / 2, 1.9, True)], 14.0, 4.3, SOL := PA.SOL_ARC, 10.0); P.corniche(F, 0, L, SOL, PA.TERRASSE, 0.3); P.etages(F, 0, L / 2, 0, 'etage_nu', True); P.etages(F, L / 2, L / 2, 0, 'etage_nu', True); P.flancs(F, 0, L, -1.7, 0); P.corniche(F, 0, L, 19.5, 20.2, 0.5)
        c = L / 2; P.pan(F, c - 2.6, 20.2, c + 2.6, 24.4, -0.1, 'lucarne'); P.face([F.P(c - 3, 24.4, 0.1), F.P(c + 3, 24.4, 0.1), F.P(c, 26.0, 0.1)], F.v(0, 1), [PA._uv('fronton', x, y) for x, y in ((1, 0), (0, 0), (0.1, 1))]); [P.flanc(F, c + 2.6 * k, -0.1, -3, 20.2, 24.4, k) for k in (-1, 1)]; P.plat(F, 0, L, -L, 0, 20.2); P.lanterne(F, c, -L / 2, 20.2, 13.0)

    def horloge(self, F):
        """Pavillon de l'Horloge côté cour Napoléon : le plus haut, ses trois passages voûtés ; celui du milieu mène à la cour Carrée."""
        P, L = self.P, self.L; c = F.L / 2; P.pavillon_dome(F, 0, F.L, 6.0, 9.6, 1.6, perce=1, attique=4.2)
        # cadran de l'horloge au milieu de l'attique
        for r, d, q in ((1.12, 0.06, (150, 120, 58)), (0.92, 0.09, (226, 220, 200))):
            C = [F.P(c + r * math.cos(math.pi * k / 6), 22.2 + r * math.sin(math.pi * k / 6), d) for k in range(13)]; O = F.P(c, 22.2, d); [self.F.plan([O, C[k], C[k + 1], C[k + 2]], q, F.v(0, 1)) for k in range(0, 12, 2)]
        for x, z in ((0.45, 0.2), (-0.1, 0.72)): e = math.hypot(x, z) / 0.05; self.F.plan([F.P(c + z / e, 22.2 - x / e, 0.12), F.P(c - z / e, 22.2 + x / e, 0.12), F.P(c + x - z / e, 22.2 + z + x / e, 0.12), F.P(c + x + z / e, 22.2 + z - x / e, 0.12)], (40, 40, 40), F.v(0, 1))
        # la baie du milieu est à jour ; ce qui la suit (voûte, jour au bout) et le dôme sont dans un maillage à part, que `carree` remplace
        # T580 : un ébrasement va du tableau de l'arche (demi-largeur 1,5, naissance 4,3) à la voûte du passage ; murs droits et plafond plat laissaient le ciel autour de l'arche
        n, a, b = 8, -0.7, -3.0; A, B = ([(c - r * math.cos(math.pi * i / n), z + h * math.sin(math.pi * i / n)) for i in range(n + 1)] for r, z, h in ((1.5, 4.3, 1.5), (PH.RAYON, PH.NAIS, PH.FLECHE)))
        for k, i in ((1, 0), (-1, n)): P.face([F.P(A[i][0], 0, a), F.P(B[i][0], 0, b), F.P(*B[i], b), F.P(*A[i], a)], F.v(k * 2.3, -0.92), [PA._uv('nu', *q) for q in ((0, 0), (0.44, 0), (0.44, 1), (0, 0.82))], 'dos')
        for i in range(n): t = math.pi * (i + 0.5) / n; P.face([F.P(*A[i], a), F.P(*B[i], b), F.P(*B[i + 1], b), F.P(*A[i + 1], a)], F.v(math.cos(t), -0.4, -math.sin(t)), [PA._uv('nu', *q) for q in ((0, 0), (0.44, 0), (0.44, 0.15), (0, 0.15))], 'dos')
        PH.poser(L, F, c)      # B1056 : aux tons du vrai
        L.dome_horloge(F, c, -16.76)

    # --------------------------------------------------------------- plan du sol
    def plan(self):
        """Chaussées : anneau du rond-point, rue du pont au sud, rue de Rohan au nord ; le reste est dallé, 10 cm plus haut."""
        C = CENTRE; so, se, no, ne = [(-152.0, -150), (-152.0, -118), (-149.2, -95), (-148.6, -46)], [(-124.4, -46), (-125.2, -95), (-122.6, -120), (-122.6, -150)], [(-151.0, 47), (-129.0, 110), (-126.6, 122), (-126.6, 152)], [(-97.0, 152), (-97.0, 124), (-100.0, 116), (-123.0, 47)]
        A = lambda p: math.degrees(math.atan2(p[1] - C[1], p[0] - C[0]))
        est = arc(C, ANNEAU, A((-118, -34)), A((-118, 34)), 16); ouest = arc(C, ANNEAU, A((-154, 34)) % 360, A((-154, -34)) % 360, 16)
        x0, x1, y0, y1 = CADRE; E, W = se[::-1] + est + ne[::-1], so + ouest[::-1] + no
        self.route_e, self.route_o = E, W; self.dalles = [E + [(x1, y1), (x1, y0)], W + [(x0, y1), (x0, y0)]]; self.ilot = arc(C, ILOT, 0, 360, 36)[:-1]
        R = [self.ilot, oblong(-138.8, -100, -130, -56.5, bas=True, haut=False), oblong(-138.4, -46, -129.8, -39.4, bas=False, haut=False), oblong(-134.4, 55.4, -125.2, 96.5, 15.6, False, True), oblong(-139.4, 38.8, -129.6, 46, 1.2, False, False)]
        R += [oblong(a, -150, b, -120, bas=False) for a, b in ((-145.8, -141.6), (-133.6, -129.8))] + [oblong(a, 120, b, 152, haut=False) for a, b in ((-122.6, -119.2), (-115.4, -110.9), (-107.2, -101.4))]
        self.refuges = R; self.dalles += R
        for L in (E, W): self.border(list(zip(L, L[1:])), self.dans_route)
        for p in R: self.border(list(zip(p, p[1:] + p[:1])), self.dans_route)

    def dans_route(self, x, y):
        from repere import dedans
        return not any(dedans(p, x, y) for p in self.dalles)

    def border(self, segs, route):
        for a, b in segs:
            L = math.dist(a, b)
            if L < 0.2: continue
            n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if route(m[0] - n[0] * 0.3, m[1] - n[1] * 0.3): n = (-n[0], -n[1])
            if V_SUD - 16 < m[1] < V_NORD + 21: self.aretes.append((*a, *b, *n))

    def peindre(self):
        Fe = self.Fe = FeuilleCroisee(CADRE, DALLAGE, self.st['sol'], self.rl); x, y = Fe.x, Fe.y; D = lambda ps: Fe.part(ps) > 0.5; dalle = D(self.dalles[:2]) | D(self.refuges); ch = ~dalle
        nap = lambda m, g: np.asarray(Image.fromarray((np.random.RandomState(g).rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255 - 0.5
        Fe.masque[:] = (0, 255, 0, 0); cour = (x > -92.5) & dalle; pav = cour | (dalle & (np.hypot(x - CENTRE[0], y - CENTRE[1]) < 58) & (x < -92.5))
        # la cour : pavés en carrés d'un mètre, larges bandes claires en grands losanges qui prolongent les allées des bassins
        Fe.rgb[pav] = PAVE_COUR; Fe.masque[pav] = (0, 255, 0, 255); c = np.floor(x / 1.15) * 7.13 + np.floor(y / 1.15) * 3.71; Fe.rgb *= 1 + (((np.sin(c * 12.9898) * 43758.5453) % 1 - 0.5) * 0.075 * pav)[..., None]
        p, q = (x + y + 38.7) % 38.7, (x - y + 38.7) % 38.7; demi = 0.95; los = cour & ((np.minimum(p, 38.7 - p) < demi) | (np.minimum(q, 38.7 - q) < demi)); bord = cour & ((np.abs(np.abs(y + 0.6) - 54.2) < 0.7) | (np.abs(x + 74) < 0.7) | (np.abs(x - 118) < 0.7)); b = los | bord
        Fe.rgb[b] = BANDE; Fe.masque[b] = (0, 255, 0, 0)
        # axe de la perspective : l'allée de dalles de l'arc à la pyramide et à l'Horloge
        axe = dalle & (np.abs(y) < 3.2) & (x > -98) & ~((np.abs(x) < 40)); Fe.rgb[axe] = (np.array(BANDE) * 0.985); Fe.masque[axe] = (0, 255, 0, 0); Fe.rgb[axe & (np.abs(np.abs(y) - 3.0) < 0.25)] *= 0.86
        Fe.rgb[ch] = SR.ENROBE; Fe.masque[ch] = (0, 0, 255, 0); pv = ch & ((np.abs(y) > 112) | (np.hypot(x - CENTRE[0], y) < ANNEAU + 0.5)); Fe.rgb[pv] = (150, 144, 130); Fe.masque[pv] = (255, 0, 0, 0)
        d = np.hypot(x - CENTRE[0], y); SR.roues(Fe, ch & (d < ANNEAU) & (d > ILOT), d, [31.2, 35.4]); SR.caniveaux(Fe, self.aretes)
        herbe = (d < ILOT - 1.6) | D(self.gazons); Fe.rgb[herbe] = np.array(HERBE) * (1 + 0.05 * np.sign(np.sin((x + y)[herbe] * 0.9)))[:, None]; Fe.masque[herbe] = (0, 0, 255, 0)
        Fe.rgb *= (1 + 0.09 * nap(9, 1) + 0.07 * nap(2.6, 2) + 0.05 * nap(28, 3))[..., None]; Fe.rgb[cour] *= np.array([1.0, 0.99, 0.965])
        Fe.rgb *= np.array([1.17, 1.185, 1.135])                                  # la lumière du ciel bleuit le sol gris : ce gain rend le gris-beige des photos
        for a, b_, n in self.pieds: SR.pied(Fe, *a, *b_, *n, 2.0, 0.7)
        # sous la pyramide, le hall : fond sombre aux bandes de lumière ; galeries et passages à l'ombre
        som = (np.abs(x) < 17.6) & (np.abs(y) < 17.6); Fe.rgb[som] = (128, 122, 110); Fe.rgb[som & (((x % 3.0) < 0.35) | ((y % 3.0) < 0.35))] *= 0.8; Fe.rgb[som] *= (0.72 + 0.28 * np.clip((x + 17.6) / 35.2, 0, 1))[som][:, None]; Fe.rgb[som & (np.maximum(np.abs(x), np.abs(y)) > 16.6)] = (196, 188, 170); Fe.masque[som] = (0, 255, 0, 0)
        im = Image.new('L', (Fe.W * 2, Fe.H * 2), 0); dr = ImageDraw.Draw(im)
        for c_, h in self.P.masses:
            bout = [(a + OX * h, b + OY * h) for a, b in c_]
            for poly in [c_, bout] + [[c_[i - 1], c_[i], bout[i], bout[i - 1]] for i in range(4)]: dr.polygon([Fe.px(a, b, 2) for a, b in poly], fill=255)
        plein = np.asarray(im.resize((Fe.W, Fe.H), Image.BOX).filter(ImageFilter.GaussianBlur(1.1)), float) / 255 * 0.62
        # le verre ne porte qu'une ombre claire : celle de son ossature
        im = Image.new('L', (Fe.W, Fe.H), 0); s = (OX * PY.HAUT, OY * PY.HAUT); q = PY.DEMI; dr = ImageDraw.Draw(im)
        for a, b_ in (((-q, -q), (-q, q)), ((-q, q), (q, q)), ((q, q), (q, -q)), ((q, -q), (-q, -q))): dr.polygon([Fe.px(*a), Fe.px(*b_), Fe.px(*s)], fill=255)
        Fe.ombre = np.maximum(plein, np.asarray(im.filter(ImageFilter.GaussianBlur(1)), float) / 255 * 0.26); Fe.ombres_mobilier(self.ombres); Fe.ombre = np.maximum(Fe.ombre, (((x < -20) & (y > V_NORD + 1.5)) | ((x < -20) & (y < V_SUD - 1.5)) | (x > 126.5)) * 0.62)
        Fe.ombre = np.round(np.clip(Fe.ombre, 0, 1) * 24) / 24; ici = (x > CADRE[0] - 3) & (x < CADRE[1] + 3); Fe.rgb[~ici] = 150; SR.enrobe_grenu_ici(Fe, ch & ~pv, force=(0.2, 0.05))

    def sol(self):
        m = Maille({'position': 3, 'normal': 3, 'uv': 2}); x0, x1, y0, y1 = CADRE; uv = self.Fe.uv; X, Y = [-178.0, -90.0], [y0, -75.0, 0.0, 75.0, y1]
        for ya, yb in zip(Y, Y[1:]): m.face([(X[0], ya, 0), (X[1], ya, 0), (X[1], yb, 0), (X[0], yb, 0)], (0, 0, 1), uv=[uv(X[0], ya), uv(X[1], ya), uv(X[1], yb), uv(X[0], yb)])
        # T499 : sous le mur de l'est, 4 m de sol en plus, 2 cm plus bas : la caméra ouvre ce mur quand le joueur lui tourne le dos (T423)
        for ya, yb in zip(Y, Y[1:]): m.face([(x1 - 0.1, ya, -0.02), (x1 + 4, ya, -0.02), (x1 + 4, yb, -0.02), (x1 - 0.1, yb, -0.02)], (0, 0, 1), uv=[uv(x1 - 0.6, ya), uv(x1 - 0.2, ya), uv(x1 - 0.2, yb), uv(x1 - 0.6, yb)])
        # et sous le pavillon de l'Horloge, de part et d'autre du passage
        m.face([(x1 + 4, -40, -0.02), (x1 + 20, -40, -0.02), (x1 + 20, 40, -0.02), (x1 + 4, 40, -0.02)], (0, 0, 1), uv=[uv(x1 - 0.6, -4), uv(x1 - 0.2, -4), uv(x1 - 0.2, 4), uv(x1 - 0.6, 4)])
        SL.dalles(m, self.Fe, self.dalles, oreilles)
        # T504 : au bout des guichets, le sol est celui du voisin
        return trancher(trancher(m, 'y', FIN_S - 0.1)[1], 'y', FIN_N + 0.2)[0]

    # --------------------------------------------------------------- ce qui se pose
    def haie(self, a, b, h=1.05, e=0.55, solide=True):
        """Haie taillée de a à b, feuilles serrées en texture."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); G = self.G; P = lambda s, d, z: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z); C = lambda v, bas=0.55: [(v * bas,) * 3, (v * bas,) * 3, (v,) * 3, (v,) * 3]
        for k in (-1, 1): G.face([P(0, k * e, 0), P(L, k * e, 0), P(L, k * e * 0.92, h), P(0, k * e * 0.92, h)], (n[0] * k, n[1] * k, 0.35), color=C(0.95), uv=[(0, 0), (L / 1.1, 0), (L / 1.1, h / 1.1), (0, h / 1.1)])
        G.face([P(0, -e * 0.92, h), P(L, -e * 0.92, h), P(L, e * 0.92, h), P(0, e * 0.92, h)], (0, 0, 1), color=C(1.2, 1.0), uv=[(0, 0), (L / 1.1, 0), (L / 1.1, 0.95), (0, 0.95)])
        for s, k in ((0, -1), (L, 1)): G.face([P(s, -e, 0), P(s, e, 0), P(s, e, h), P(s, -e, h)], (t[0] * k, t[1] * k, 0.3), color=C(0.9), uv=[(0, 0), (1, 0), (1, h / 1.1), (0, h / 1.1)])
        m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); self.ombres.append(('b', *m, max(e, abs(b[0] - a[0]) / 2), max(e, abs(b[1] - a[1]) / 2), h, 0.6)) if min(abs(t[0]), abs(t[1])) < 0.1 else None
        if solide: self.solide(*m, L / 2 + 0.2, e, 'zone-haie', h, *t)

    def bassin(self, poly):
        """Bassin triangulaire : margelle basse de granit poli à arêtes vives, eau à fleur, jets fins ; solide plein, pointes comprises."""
        from volumes import retrait
        if aire_s(poly) < 0: poly = poly[::-1]
        H, large, F, V = 0.52, 0.55, self.F, self.V; int_ = retrait(poly, large); zw = H - 0.09; cx, cy = sum(p[0] for p in poly) / 3, sum(p[1] for p in poly) / 3
        for (a, b), (c, d) in zip(zip(poly, poly[1:] + poly[:1]), zip(int_, int_[1:] + int_[:1])):
            n = (b[1] - a[1], a[0] - b[0], 0); F.plan([(*a, 0), (*b, 0), (*b, H), (*a, H)], GRANIT, n); F.plan([(*a, H), (*b, H), (*d, H), (*c, H)], GRANIT_C, (0, 0, 1)); F.plan([(*c, H), (*d, H), (*d, zw - 0.02), (*c, zw - 0.02)], (84, 86, 84), (-n[0], -n[1], 0))
        V.eau.face([(*p, zw) for p in int_], (0, 0, 1), uv=[(p[0] / 17 + p[1] / 41, p[1] / 17 - p[0] / 41) for p in int_])
        self.solides_bassin(poly, H)
        for k, h in zip(range(3), (2.6, 1.7, 1.7)): p = (int_[k][0] * 0.42 + cx * 0.58, int_[k][1] * 0.42 + cy * 0.58); V.jet_fin(*p, zw, h)
        V.jet_fin(cx, cy, zw, 3.4 if abs(aire_s(poly)) > 400 else 2.6)

    def solides_bassin(self, poly, H):
        """B930 : des rectangles inscrits posés sur chaque côté (poly en sens direct), de plus en plus profonds. Le bassin est plein,
        chaque pointe est couverte, et un corps entré est toujours rendu du côté du bord, jamais à travers la margelle."""
        S = abs(aire_s(poly)); long = max(math.dist(poly[k], poly[(k + 1) % 3]) for k in range(3)); R = []
        for a, b, c in ((poly[k], poly[(k + 1) % 3], poly[(k + 2) % 3]) for k in range(3)):
            L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); h = 2 * S / L; w = (c[0] - a[0]) * t[0] + (c[1] - a[1]) * t[1]
            # sur le plus long côté un escalier tous les mètres ; sur les deux autres, ce qui en couvre les marches
            D = [0.06, 0.18, 0.56] + ([float(k) for k in range(1, int(h) + 1)] if L == long else [1.6, 4.5, 8.0])
            for d in (v for v in D if v < 0.97 * h):
                u0, u1 = d * w / h, L - d * (L - w) / h; m = (u0 + u1) / 2
                R.append((d, a[0] + t[0] * m - t[1] * d / 2, a[1] + t[1] * m + t[0] * d / 2, (u1 - u0) / 2, t))
        # tous côtés confondus, les moins profonds d'abord : la poussée d'un plus profond l'emporte
        for d, x, y, hw, t in sorted(R): self.solide(x, y, hw, d / 2, 'zone-bassin', H, *t)

    def poser(self):
        F, V = self.F, self.V
        PY.grande(V, F, self.solide)
        for x, y in ((0.0, 45.6), (0.0, -45.6), (45.8, 0.0)): PY.petite(V, F, self.solide, x, y); self.ombres.append(('b', x, y, 1.6, 1.6, 3.0, 0.3))
        for p in ([(1.6, 38), (37.8, 37.8), (37.8, 2.4)], [(1.6, -37.8), (37.8, -37.8), (37.8, -2.4)], [(-38, 38), (-1.6, 38), (-20.2, 20.2)], [(-38, -37.8), (-1.6, -37.8), (-20.2, -20.2)], [(-18.4, 18.4), (18, 18.4), (-0.2, 36.0)], [(-18.4, -18.4), (18, -18.4), (-0.2, -36.0)], [(18.4, 18), (18.4, -18), (36.2, 0)]): self.bassin(p)
        # socle du cavalier ; Louis XIV (vrai scan) est une copie à deux niveaux
        x, y = CAVALIER
        # T505 : en pierre de taille du palais (grain, joints), moulures fermées dessous ; le vcFlat uni laissait un jour sous chaque corniche
        H = PA.Front((x - 1, y - 9), (x + 1, y - 9), (x, y - 20))
        def dalle(a, b, z0, z1, case='nu', q=None): self.P.bloc(H, 1 - a, 1 + a, -9 - b, -9 + b, z0, z1, case, q or (0, 0, min(1, a / 2.5), min(1, (z1 - z0) / 5)), dessous=True, dos=True)
        F.bloc(x - 2.75, y - 1.75, x + 2.75, y + 1.75, 0, 0.4, GRANIT_C); dalle(2.4, 1.4, 0.4, 0.62); dalle(2.25, 1.25, 0.62, 0.95); dalle(2.05, 1.05, 0.95, 2.75); dalle(2.2, 1.2, 2.75, 2.9); dalle(2.38, 1.38, 2.9, 3.12, 'corniche', (0, 0.42, 0.9, 1)); dalle(2.1, 1.1, 3.12, HAUT_SOCLE)
        for k in (-1, 1): self.P.bloc(PA.Front((x - 1.6, y + k * 1.05), (x + 1.6, y + k * 1.05), (x, y + k * 9)), 0, 3.2, 0, 0.05, 1.25, 2.45, 'nu', (0, 0.3, 0.6, 0.52))
        self.solide(x, y, 2.75, 1.75, 'zone-socle', 3.2); self.ombres.append(('b', x, y, 2.0, 1.1, 5.2, 0.6))
        # rond-point : haie en couronne, pyramide inversée sous sa verrière
        k = arc(CENTRE, ILOT - 1.3, 0, 360, 18); [self.haie(a, b) for a, b in zip(k, k[1:])]; PY.inversee(V, F, *CENTRE)
        # bords ouest : haies et pelouses vers le jardin du Carrousel
        self.pieds = []
        # lampadaires au relevé, bornes cubiques entre la place et la cour
        a, c, s = self.rl.a, self.rl.c, self.rl.s; L = [self.rl.lieu(*q['p']) for q in self.d['lampes'] if 'p' in q]; self.lampes = []
        for x, y in L:
            if -181 < x < 124 and -125 < y < 125.5 and not self.dans_route(x, y) and all(math.dist((x, y), q) > 2 for q in self.lampes): self.lampes.append((x, y)); self.solide(x, y, 0.28, 0.28, 'zone-reverbere', 5.3); self.ombres.append(('b', x, y, 0.09, 0.09, 5.0, 0.5))
        self.bornes = [(-92.6, v) for v in np.arange(-61.6, 62, 1.95) if all(math.dist((-92.6, v), q) > 0.9 for q in self.lampes)]
        self.bornes += [(u + e, V_SUD + 1.7 + 0.45) for u in (-161.2, -114.3) for e in (-0.95, 0.95)]                     # au seuil des deux petites arches
        for x, y in self.bornes: self.solide(x, y, 0.3, 0.3, 'zone-borne', 0.55); self.ombres.append(('b', x, y, 0.3, 0.3, 0.55, 0.6))

    def aires(self):
        """Boîtes [x0, y0, x1, y1(, degrés)] : le bord de chacune est un mur, une haie ou une barrière dessinés. Les haies de l'ouest en viennent."""
        g = self.st['gorge']; e = -89.4
        # la place et ses fonds au nord et au sud, jusqu'au pied de chaque front ; la cour
        B = [[-179.0, -58, e, 61.6], [-159.0, -125.9, e, -55], [-149.0, 59, e, V_NORD - 0.4], [-149.0, 116, -138, 129.2], [-143, 116, -128.9, 128.4], [-155.0, V_SUD + 0.35, -120.0, -121], [-108.8, V_SUD + 0.6, -88.65, -121], [-95, -58.4, 124.2, 58.0], [-95, V_SUD + 0.6, -88.65, -86.4], [-95, 85.9, -88.65, V_NORD - 0.4]]
        # chaque creux d'aile entre deux pavillons, chaque retrait d'un pavillon entre ses colonnes (elles avancent de 1,24 m)
        for u0, u1, n, s in ((-92, -60, 61.6, -62.6), (-90.0, -81.8, 62.7, -63.95), (-73.2, -60, 62.6, -63.6), (-66.7, -13.6, 62.7, -63.7), (-20, -8.9, 59.8, -61.6), (8.9, 20, 59.8, -61.6), (-13.5, 13.5, 58.8, -60.6)): B += [[u0, 50, u1, n], [u0, s, u1, -50]]
        B += [[13.6, 50, 96.7, 62.7], [112.7, 48, 120.0, 62.8], [119, 48, 122.8, 62.4], [13.6, -63.7, 104.7, -50], [118.7, -63.4, 128.4, -48], [127, -63.8, 130.4, -50], [96, 48, 113.4, 58.25], [104, -58.8, 119.4, -48], [112, 8.8, 124.7, 14.6], [112, -13, 125.45, -8.2], [112, -9.4, 124.7, -2]] + [[-98, a, -88.2, b] for a, b in ((56, 69.4), (78.0, 90), (-69.6, -56), (-90, -79.0))]
        for a, b in (((125.2, 63.3), (128.4, 12.5)), ((128.33, -11.3), (131.4, -64.3))):
            L = math.dist(a, b); r = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) + 90; m = ((a[0] + b[0]) / 2 - 6.6, (a[1] + b[1]) / 2 - 0.2); B.append([m[0] - 6, m[1] - L / 2 + (0.8 if b[1] < 0 else 1.1), m[0] + 6, m[1] + L / 2 - (0.6 if a[1] > 0 else 0.4), r])
        B += [[c - r, FIN_S, c + r, V_SUD + 4] for c, r, _ in SUD] + [[c - r, V_NORD - 4, c + r, FIN_N] for c, r, _ in NORD] + [[118.02, -0.72, 131.48, 2.68, 1.76]]
        # la porte est droite dans le repère du jeu
        c = self.fiche['catalogue']; self.porte = self.rl.lieu(c['x'], c['y']); x, y = self.rl.lieu(c['x'] + 8.0, c['y']); B.append([x - 11, y - g, x + 11, y + g, -math.degrees(self.rl.a)]); return B

    def bords(self):
        g, (x, y) = self.st['gorge'], self.porte; c = self.fiche['catalogue']; P = lambda a, b: self.rl.lieu(c['x'] + a, c['y'] + b); H = [((-179.6, -58.6), (-179.6, y - g - 0.6)), ((-179.6, y + g + 0.6), (-179.6, 62.6)), ((-179.0, -58.6), (-159.6, -58.6)), ((-159.6, -58.0), (-159.6, -126.4)), ((-179.0, 62.6), (-149.6, 62.6)), ((-149.6, 63.2), (-149.6, 129.4)), *((P(0.5, k * (g + 0.55)), P(10.2 - 1.2 * k, k * (g + 0.55))) for k in (-1, 1))]
        [self.haie(a, b, solide=False) for a, b in H]
        self.gazons = [[(-197, -118), (-160.2, -118), (-160.2, -59.2), (-180.2, -59.2), (-180.2, y - g - 1.2), (-197, y - g - 1.2)], [(-197, 122), (-150.2, 122), (-150.2, 63.2), (-180.2, 63.2), (-180.2, y + g + 1.2), (-197, y + g + 1.2)]]

    def oeuvres(self):
        """Le cavalier et les hommes illustres : chacun au dé libre le plus proche de sa place au plan du musée, cinq silhouettes en deux niveaux."""
        d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hommes_illustres.json'), encoding='utf-8')); S = [(self.rl.lieu(x, y), n) for n, _, x, y, _ in d['statues']]; D = self.P.des
        L = sorted((math.dist(p, q[:2]), i, j) for i, (p, _) in enumerate(S) for j, q in enumerate(D)); pris, fait, lots, dos = set(), set(), {k: [] for k in FIGURES}, {k: [] for k in FIGURES}
        for e, i, j in L:
            if i in fait or j in pris or e > 14: continue
            fait.add(i); pris.add(j); x, y, z, cap = D[j]; o = int(bool(self.O.a_l_ombre(x, y, z + 2.0))); n = S[i][1]
            q = [f for f in FIGURES if f[1] == o]; f = q[n % len(q)]; dos[f].append(cap); lots[f] += [x, z, -y, math.radians(cap + ((n * 37) % 41 - 20)), round(SC.echelle(f[0]) * (0.97 + 0.02 * (n % 4)), 3)]
        self.statues = (len(fait), len(D)); M, K, S = [], [], []
        for (nom, o), poses in lots.items():
            n = 'homme-%s%s' % (nom, '-o' if o else ''); caps = 90 if o else -90; M.append(modele(n, 'z-statue', statue(nom, 0, o, caps))); K.append(dict(nom='i-' + n, modele=n, mat='z-statue', niveaux=[['', 16]], poses=poses)); S.append((nom, modele(n, 'z-statue', statue(nom, 1, o, caps))['m'], poses, dos[nom, o]))
        fab = lambda k: modele('cavalier', 'z-statue', lambda m: SC.verser('louis-xiv', m, k, PLOMB_L, 0.55)); poses = [CAVALIER[0], HAUT_SOCLE, -CAVALIER[1], math.pi, SC.echelle('louis-xiv')]; M.append(fab(0)); K.append(dict(nom='i-cavalier', modele='cavalier', mat='z-statue', niveaux=[['', 38]], poses=poses)); S.append(('louis-xiv', fab(1)['m'], poses, None))
        M.append(modele('statues-loin', 'z-statue-loin', noyaux(S, self.aires()))); K.append(dict(nom='i-statues-loin', modele='statues-loin', mat='z-statue-loin', poses=[0, 0, 0, 0, LOIN_K])); return M, K

    # --------------------------------------------------------------- écriture
    def gens(self):
        """Visiteurs arrêtés : la file devant l'entrée, ceux du bord des bassins, des groupes autour du cavalier et dans toute la profondeur de la cour."""
        r = np.random.RandomState(497); G = [(-21.6 - 1.05 * i, 0.55 * math.sin(i * 1.7) + 2.2, 0.3 * r.randn()) for i in range(16)]
        for x, y, n in ((-30, -6, 3), (-44, 8, 4), (-52, -9, 3), (-56, -21, 2), (-72, 6, 4), (-80, -30, 3), (-60, 34, 3), (-26, 42, 3), (20, 43, 2), (24, -43, 3), (46, 12, 3), (48, -14, 2), (66, 22, 4), (74, -20, 3), (92, 4, 3), (104, 34, 3), (100, -36, 2), (-30, -44, 3), (-70, 48, 3), (-72, -48, 3), (-110, 48, 2), (-112, -50, 3)):
            for k in range(n): a = 2 * math.pi * k / n + r.rand(); d = 0.62 + 0.12 * n; G.append((x + d * math.cos(a), y + d * math.sin(a), a + math.pi + 0.4 * r.randn()))
        return [[*(round(v, 2) for v in self.rl.jeu(x, y)), round(h + self.rl.a, 3)] for x, y, h in G]

    def garees(self):
        """Voitures arrêtées le long des deux rues, chacune avec de quoi repartir."""
        r = []; q = [(-147.4, v, -math.pi / 2) for v in (-60, -71, -82)] + [(-126.6, v, math.pi / 2) for v in (-88, -77, -66)]
        for i, (x, y, h) in enumerate(q): r.append([x, y, h, i % 2, GARE[(i * 5) % len(GARE)]])
        return r

    def rendre(self):
        nom, P, F, V, rl = self.nom, self.P, self.F, self.V, self.rl; self.palais(); self.plan(); aire = self.aires(); self.bords(); self.poser(); self.peindre(); sol = self.sol()
        mailles, textures, mats = SL.rendre_sol(nom, self.Fe, sol, self.aretes, self.traits); mats[0]['sel'] = self.st.get('sel', 1)
        for base, mat, m, coupe in (('mur', 'z-palais', P.soleil, -86.0), ('mur-dos', 'z-palais-dos', P.dos, -86.0), ('mur-ombre', 'z-palais-ombre', P.ombre, None)):
            for q, e in zip(('-place', '-cour'), trancher(m, 'x', coupe)) if coupe else (('', m),): mailles.append(dict(nom='%s-%s%s' % (nom, base, q), mat=mat, m=e))
        textures += PA.textures(); mats += PA.mats(); L = self.L; mailles += [dict(nom=nom + '-horloge', mat='z-palais', m=L.soleil), dict(nom=nom + '-horloge-dos', mat='z-palais-dos', m=L.dos)]
        mailles += [dict(nom=nom + '-pierre', mat='vcFlat', m=F), dict(nom=nom + '-haies', mat='z-haie', m=self.G)]; textures.append(PY.feuilles())
        # T505 : le matériau lisse des statues du jardin ; `vcFlat` taillait les hommes illustres en facettes à toute distance
        mats += [dict(nom='z-statue', base='bois-arbre', tex={'uEcorce': 'grain'}), dict(nom='z-statue-loin', base='bois-arbre', tex={'uEcorce': 'grain'}, uni={'uEcHaut': -1.0})]; textures.append(dict(nom='grain', l=256, h=256, c=1, data=grain(), rep=1, aniso=2)); mats.append(dict(nom='z-haie', base='ajoure', tex={'map': 'haie'}))
        M, T, K = V.rendre(nom); mailles += M; textures += T; mats += K
        rond = lambda v: [round(q, 3) for q in v]; pose = lambda L, e=1.0: [v for x, y in L for v in (x, 0.1, -y, 0.0, e)]
        mailles += [modele('lampadaire', 'vcFlat-efface', lampadaire), modele('lampadaire-loin', 'vcFlat-efface', lambda m: lampadaire(m, True)), modele('borne', 'vcFlat', borne)]
        copies = [dict(nom='i-lampadaire', modele='lampadaire', mat='vcFlat-efface', niveaux=[['lampadaire-loin', 20]], poses=pose(self.lampes)), dict(nom='i-borne', modele='borne', mat='vcFlat', niveaux=[['', 160]], poses=pose(self.bornes))]
        M, K = self.oeuvres(); mailles += M; copies += K
        for e in mailles:
            if not e.get('modele'): rl.maille(e['m'])
            if e['mat'] in ('z-chassis', 'z-ossature', 'nappe-eau'): e['m'].a.pop('normal', None); e['m'].attrs.pop('normal', None)
        for c in copies: c['poses'] = rond(rl.poses(c['poses']))
        c = self.fiche['catalogue']; q = lambda n, x, y, nx, ny, a, b: mailles.append(dict(nom=n, mat='vcFlat', m=self.barriere(x, y, nx, ny, a, b))); g = self.st['gorge']; k = (rl.c, rl.s)
        q('porte', c['x'] - c['nx'] * 3.45, c['y'] - c['ny'] * 3.45, c['nx'], c['ny'], -g, g); x, y = rl.jeu(*axe(6.25)); a = math.radians(6.76); q('porte-carree', x, y, math.cos(a), math.sin(a), -2.4, 2.4)
        for n, L, v in (('porte-galerie', SUD, FIN_S - 0.45), ('porte-rohan', NORD, FIN_N + 0.45)):          # une barrière au bout extérieur de chaque passage (T504)
            B = ReliefRenvoi(self.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4)
            for u, r, _ in L: RA.barriere(Repere(B, *rl.jeu(u, v), rl.a), -r - 0.3 * (v < 0), r + 0.3 * (v < 0), 0.0)
            if v < 0:                                                      # B1066 : la planche rouge et blanche en travers du pont du Carrousel, face à nous ; `galerie` dessine la vraie dès qu'il ouvre
                (x0, y0), (x1, y1) = PONT; l = math.dist(*PONT); R = Repere(B, x0, y0, math.atan2(y1 - y0, x1 - x0)); k = round(l / 2.8); e = l / k; R.plan([(0.06, 0.035, 0.68), (l - 0.06, 0.035, 0.68), (l - 0.06, 0.035, 1.03), (0.06, 0.035, 1.03)], RA.BLANC, (0, 1, 0))
                for i in range(k):
                    a, b = i * e + 0.06, (i + 1) * e - 0.06; w = lambda j, h: a + (b - a) * j / 4 + (0.09 if h else -0.09) * (0 < j < 4)
                    for j in range(4):
                        if (j + i) % 2: R.plan([(w(j, 0), 0.07, 0.68), (w(j + 1, 0), 0.07, 0.68), (w(j + 1, 1), 0.07, 1.03), (w(j, 1), 0.07, 1.03)], RA.ROUGE, (0, 1, 0))
            mailles.append(dict(nom=n, mat='vcFlat', m=B))
        mailles = [e for e in mailles if e['m'].tri()]
        for e in mailles:
            e['plans'] = 1; pas = {'position': 1280 if e['nom'] == 'statues-loin' else 256, 'normal': 64, 'uv': 4096, 'color': 256}
            for n, v in e['m'].a.items():
                if n in pas: e['m'].a[n] = (np.round(np.asarray(v) * pas[n]) / pas[n]).tolist()
        VS.elaguer(nom, mailles, ('z-palais',), VOISINS); mailles = CA.retirer(nom, mailles, ('vcFlat',), modeles={'statues-loin': LOIN_K}); self.voisins(mailles, textures, mats, copies)
        aire = [rl.boite([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2, *b[4:]]) for b in aire]; j = rl.jeu
        trottoirs = [[[round(v, 2) for v in j(*p)] for p in d] for d in self.dalles]; vie = {'gens': self.gens(), 'garees': [[*rond(j(x, y)), round(h + rl.a, 4), *r] for x, y, h, *r in self.garees()], 'mobilier': [], 'pelouses': [[[round(v, 1) for v in j(*p)] for p in self.ilot]]}
        self.catalogue(aire); return {'aire': aire, 'solides': [rl.solide(s) for s in self.solides], 'trottoirs': trottoirs}, vie, mailles, textures, mats, {'lampadaires': len(self.lampes), 'statues': self.statues[0], 'dés': self.statues[1], 'solides': len(self.solides)}, copies

    def voisins(self, mailles, textures, mats, copies):
        """T499 : l'arc et le jardin quand on en est à plus de 180 m (`repli`), la cour Carrée au bout du passage tant qu'elle n'est pas là."""
        c = fiches.fiches(); 
        VL.poser(mailles, textures, mats, 'carrousel', 'repli', [(x, y, 180 + a, 17) for x in (1168, 1230, 1300) for y in (-25, 8, 40, 75) for a in (-22, 0, 22)], sans=('carrousel-jet', 'carrousel-eau', 'carrousel-arc-soleil', 'carrousel-grille'), sol=(560, 979.06), modeles=[('oeuvres-arc-loin', 'i-oeuvres-arc')], plus=VL.obelisque(), en='z-arc-dos')
        copies.append(VL.arbres_loin('carrousel', 'arbres-pres', 'repli-arbres')); q = c['carree']['catalogue']; x, y, nx, ny = (q[k] for k in ('x', 'y', 'nx', 'ny')); a = math.degrees(math.atan2(ny, nx))
        VL.poser(mailles, textures, mats, 'carree', 'loin-carree', [(x - nx * d - ny * l, y - ny * d + nx * l, a - s, 24) for d, l, s in ((4, 0, 0), (4, 0, 25), (4, 0, -25), (20, 0, 0), (45, 6, 7), (45, -6, -7), (90, 0, 0))], murs=VL.porche(x, y, nx, ny, 2.45, 5.6) + VL.porche(x + nx * 18, y + ny * 18, nx, ny, 2.45, 5.6), sans=('carree-jet', 'carree-eau'), en='z-carree', uni=AC.uv('pierre', 0.5, 0.5), zone=(1346, -60, 1500, 140), sol=(1335, 1500), k_sol=6)
        # T504 : la rue de Rivoli et le quai par les guichets, tant que ces lieux ne sont pas là
        VL.par_les_guichets(mailles, textures, mats, 'rohan', 'loin-rohan', self.baies(1), 20.0, 5.4, (-26, 0, 26, 36), 'z-rue', {'vcFlat': (196, 186, 164)}, 5, 36, sans=('rohan-boutiques', 'rohan-grille', 'rohan-verdure', 'rohan-pierre'), nez=0.3, fond=90.0)
        q = VL.arbres_loin('galerie', 'arbres-fond', 'loin-galerie-arbres'); P = np.array(q['poses']).reshape(-1, 5); q['poses'] = P[(P[:, 0] > 960) & (P[:, 0] < 1190) & (P[:, 2] > 270)].reshape(-1).tolist(); copies.append(q)
        VL.par_les_guichets(mailles, textures, mats, 'galerie', 'loin-galerie', self.baies(-1), 14.6, 8.4, (-30, 0, 30, 46), 'z-rue-dos', {'vcFlat': 'propre', 't111-quai': 'propre', 't38-seine': (112, 120, 108)}, 5, 30, sans=('galerie-verdure',), fond=260.0, pieds=[(x, -z) for x, _, z, *_ in P[(P[:, 0] > 960) & (P[:, 0] < 1190) & (P[:, 2] > 270)]], modeles=[('petitot-loin', 'i-petitot')], fins=PONT_FINS,
                              au_dela={'loin-arts': 'z-rue', 'loin-arts-dos': 'z-rue-dos', 'loin-arts-volumes': 'vcFlat'})      # T822 : l'est du quai, que `galerie` range dans la vue d'`arts`

    def baies(self, sens): return VL.Baies(self.rl, FIN_N if sens > 0 else FIN_S, [(u, r) for u, _, r in (NORD if sens > 0 else SUD)], sens)

    def barriere(self, x, y, nx, ny, a, b): B = ReliefRenvoi(self.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4); RA.barriere(Repere(B, x, y, math.atan2(ny, nx) - math.pi / 2), a, b, 0.0); return B

    def catalogue(self, aire):
        f = os.path.join(fiches.LIEUX, self.nom, 'fiche.json'); d = json.load(open(f, encoding='utf-8')); d['catalogue'].update(aire=aire, voile=VOILE); fiches.ecrire(f, json.dumps(d, ensure_ascii=False, indent=2) + '\n')
