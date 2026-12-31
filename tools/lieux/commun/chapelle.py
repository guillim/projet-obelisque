"""Fin de la rue de Maubeuge (T656, `maubeuge4`) : la croisée de rues (`croisee.py`), plus ses édifices à l'emprise du relevé, en relief sur
`vcFlat` : la gare du Nord (`gare_nord.py` : aile à arcades, aile à piliers, pavillon à fronton, halle sous verrière, mur-pont au nom de la
gare, grille de la cour), les immeubles récents (`facade_recente.py` pour les vitrés, `facade_trame.py` pour les autres, un style chacun),
le viaduc du métro sans rame, le faisceau des voies et des façades de fond (`fond`). Ni marque, ni enseigne, ni œuvre. Champs : docs/lieux/fiche.md."""
import json
import math
import os

import brouillon as B
import croisee as C
import facade_recente as FRC
import facade_trame as FT
import gare as GA
import gare_nord as GN
import magenta as MG
from repere import Repere, aire_s, dedans, dist_seg, oreilles
from volumes import contour

# Jusqu'où le mur d'un volume ferme seul le bord de l'aire : la règle `marche-mur-invisible` veut un dessin à 1,2 m du milieu de la case d'arrêt, elle-même en deçà du bord.
MUR_PRES = 0.6
# Au-delà de cette distance à la médiane, un front d'immeuble récent est dessiné sans creux ni lames.
LOIN_PLAT = 22.0
FER, SOCLE, CREME, TERRASSE = (70, 76, 84), (176, 166, 146), (212, 202, 180), (136, 136, 134)
# Un style par immeuble récent (`facade` et `tranches` de la fiche) : `outil` dit qui le dessine, `nu` la teinte de ses murs qu'on ne longe pas.
STYLES = {
    'vitre_blanc': {'outil': 'recente', 'piece': True, 'nu': (222, 222, 218), 'trame': 1.8, 'etage': 3.3, 'rdc': 4.4, 'verre': (104, 124, 140), 'metal': (226, 228, 228), 'panneau': (196, 202, 204), 'bande': (232, 232, 228), 'attique': 0.0, 'stores': 0.2},
    'heliport': {'outil': 'recente', 'piece': True, 'nu': (200, 202, 202), 'trame': 2.7, 'etage': 3.4, 'rdc': 4.6, 'verre': (114, 132, 152), 'metal': (172, 176, 178), 'panneau': (148, 154, 160), 'bande': (214, 214, 210), 'attique': 3.0, 'stores': 0.1},
    'sobre': {'outil': 'trame', 'nu': (226, 222, 212), 'travee': 4.5, 'etage': 3.9, 'rdc': 4.6, 'large': 2.6, 'haut': 2.1, 'prof': 0.35, 'mur': (226, 222, 212), 'verre': (120, 138, 154), 'chassis': (52, 54, 58), 'socle': (150, 146, 138), 'joints': True, 'meneaux': 0, 'stores': 0.3, 'bloc': 33.0},
    'grille70': {'outil': 'trame', 'nu': (182, 182, 178), 'travee': 1.8, 'etage': 3.2, 'rdc': 4.2, 'prof': 0.0, 'mur': (182, 182, 178), 'verre': (108, 126, 142), 'chassis': (48, 50, 54), 'pied': 'pilotis', 'ailettes': [0.5, 0.22, (170, 170, 166)], 'bandeau': 0.12, 'stores': 0.2},
    'beige30': {'outil': 'trame', 'nu': (204, 190, 160), 'travee': 4.2, 'etage': 3.3, 'rdc': 4.0, 'large': 3.0, 'haut': 2.1, 'allege': 0.9, 'prof': 0.22, 'mur': (204, 190, 160), 'verre': (98, 110, 120), 'chassis': (226, 222, 212), 'pied': 'plein', 'meneaux': 2, 'bandeau': 0.08, 'stores': 0.25},
    'atelier': {'outil': 'trame', 'nu': (214, 206, 184), 'travee': 4.6, 'etage': 3.2, 'rdc': 3.2, 'large': 3.8, 'haut': 1.9, 'allege': 0.8, 'prof': 0.15, 'mur': (214, 206, 184), 'verre': (110, 124, 132), 'chassis': (92, 96, 92), 'pied': 'plein', 'meneaux': 3, 'stores': 0.0, 'acrotere': 0.3},
    'faubourg': {'outil': 'trame', 'nu': (206, 194, 170), 'travee': 2.9, 'etage': 3.1, 'rdc': 3.8, 'large': 1.2, 'haut': 2.05, 'allege': 0.5, 'prof': 0.2, 'mur': (206, 194, 170), 'verre': (92, 104, 118), 'chassis': (196, 190, 176), 'pied': 'plein', 'bandeau': 0.08, 'stores': 0.15, 'acrotere': 0.4},
    'bandes': {'outil': 'trame', 'nu': (160, 166, 172), 'travee': 3.0, 'etage': 3.1, 'rdc': 4.2, 'prof': 0.0, 'allege': 1.0, 'mur': (160, 166, 172), 'verre': (138, 160, 180), 'chassis': (40, 42, 46), 'pied': 'pilotis', 'bandeau': 0.1, 'stores': 0.06, 'acrotere': 0.5},
}


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Chapelle(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Chapelle(MG.Magenta):
    murs_volumes = []
    murs_pleins = []

    def _vers_rue(self, m):
        """Le point de la ligne médiane (`style.axe`) le plus proche de `m`, et sa distance."""
        axe = self.st['axe']; q = min(zip(axe, axe[1:]), key=lambda s: dist_seg(m, *s))
        return min(((q[0][0] + (q[1][0] - q[0][0]) * k / 20, q[0][1] + (q[1][1] - q[0][1]) * k / 20) for k in range(21)), key=lambda s: math.dist(s, m)), dist_seg(m, *q)

    def _fronts(self, v, nu):
        """Le contour d'un volume (`dans`), son ombre, et ses fronts [(a, b, longueur)] : les murs de 3 m et plus tournés vers la rue à moins
        de `loin` mètres (75 ; un mur plus long s'arrête là), ou désignés par un point de `aussi` ; le reste est tracé nu."""
        p = self.p; h = v['haut']; c = contour(p.immeubles[next(i for i in sorted(p.exclus) if dedans(p.immeubles[i][0], *v['dans'][0]))][0]); vus = []
        if aire_s(c) < 0: c = c[::-1]
        self.masse(c, h); self.murs_volumes += list(zip(c, c[1:] + c[:1])); S = [STYLES[k] for k in [v.get('facade')] + [t[2] for t in v.get('tranches', [])] if k]
        # un rez-de-chaussée plein jusqu'au sol : arcades à piles dans le plan du mur, halle, immeuble à trame sans pilotis ; ailleurs (pilotis, trame vitrée, piliers) rien n'est dessiné sous 2 m
        if v['genre'] in ('arcades', 'halle') or S and all(q['outil'] == 'trame' and q.get('pied') != 'pilotis' for q in S): self.murs_pleins += list(zip(c, c[1:] + c[:1]))
        for a, b in zip(c, c[1:] + c[:1]):
            L = math.dist(a, b)
            if L < 0.6: continue
            n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); P = lambda s: (a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L); m = P(L / 2); vers, d = self._vers_rue(m)
            mur = lambda s0, s1: s1 - s0 > 0.05 and self.V.plan([(*P(s0), 0), (*P(s1), 0), (*P(s1), h), (*P(s0), h)], nu, (*n, 0))
            force = any(dist_seg(tuple(q), a, b) < 2.5 for q in v.get('aussi', [])); pres = [s for s in (L * k / 24 for k in range(25)) if self._vers_rue(P(s))[1] <= v.get('loin', 75.0)]
            s0, s1 = (0.0, L) if force else (pres[0], pres[-1]) if pres else (0.0, 0.0)
            if s1 - s0 >= 3 and (force or n[0] * (vers[0] - m[0]) + n[1] * (vers[1] - m[1]) >= -0.2 * d): vus.append((P(s0), P(s1), s1 - s0)); mur(0.0, s0); mur(s1, L)
            else: mur(0.0, L)
        return c, vus

    def _toit(self, c, z, ton):
        for tri in oreilles(c): self.V.plan([(*c[i], z) for i in tri], ton, (0, 0, 1))

    def v_immeuble(self, v):
        """Immeuble récent à l'emprise du relevé : `haut`, `facade` (un nom de `STYLES`), `tranches` [[y0, y1, style]] (un autre style
        sur la part de ses fronts entre deux y du dessin), `helistation` (plate-forme sur le toit)."""
        h = v['haut']; T = v.get('tranches', []); c, vus = self._fronts(v, STYLES[v['facade']]['nu'])
        for i, (a, b, L) in enumerate(vus):
            Fr = FT.Front(self.V, a, b); ya, yb = a[1], b[1]; S = sorted({0.0, L} | {L * (y - ya) / (yb - ya) for t in T for y in t[:2] if min(ya, yb) < y < max(ya, yb)})
            for k, (sa, sb) in enumerate(zip(S, S[1:])):
                ym = ya + (yb - ya) * (sa + sb) / 2 / L; q = STYLES[next((t[2] for t in T if t[0] <= ym < t[1]), v['facade'])]; g = 31 * i + 7 * k + int(abs(a[0]) * 3)
                loin = self._vers_rue(Fr.p((sa + sb) / 2, 0, 0)[:2])[1] > LOIN_PLAT       # un front qu'on ne longe pas : le même immeuble, sans creux ni lames
                if q['outil'] == 'recente' and loin: FT.trame(Fr, sa, sb, h, {'travee': 2 * q['trame'], 'etage': q['etage'], 'rdc': q['rdc'], 'prof': 0.0, 'mur': q['bande'], 'verre': q['verre'], 'chassis': q['metal'], 'stores': q['stores'], 'acrotere': 0.5}, g, True)
                elif q['outil'] == 'recente': FRC.dessiner(self.V, Fr.p, Fr.N, Fr.G, sa, sb, h, 12.0, g, q)
                else: FT.blocs(Fr, sa, sb, h, q, g, loin)
        self._toit(c, h - 0.05, TERRASSE)
        if v.get('helistation'):
            x, y = sum(q[0] for q in c) / len(c), sum(q[1] for q in c) / len(c); self.V.prisme(x, y, 3.0, 3.0, h, h + 3.4, 8, (150, 154, 158)); self.V.prisme(x, y, 9.0, 9.6, h + 3.4, h + 3.9, 12, (146, 148, 146), dessus=True)

    def v_arcades(self, v):
        """Aile de pierre de la gare (annexe) : arcades vitrées au rez-de-chaussée `rdc`, `etages` rangs de croisées, court versant de zinc."""
        h = v['haut']; c, vus = self._fronts(v, GN.PIERRE)
        for a, b, L in vus: Fr = FT.Front(self.V, a, b); GN.arcades(Fr, 0.0, L, h, v.get('rdc', 6.6), v.get('pas', 5.2), etages=v.get('etages', 2)); self.V.plan([Fr.p(0, -0.1, h), Fr.p(L, -0.1, h), Fr.p(L, -3.6, h + 1.7), Fr.p(0, -3.6, h + 1.7)], GN.ZINC, (0, 0, 1))
        self._toit(c, h, GN.ZINC)

    def v_gare_nord(self, v):
        """Aile ouest de la gare : le front le plus proche du point `colonnade` reçoit les piliers colossaux, celui de `pignon` le pavillon à
        fronton entre deux travées d'arcades, les autres des arcades sous un rang de croisées."""
        h = v['haut']; c, vus = self._fronts(v, GN.PIERRE); pres = lambda k, a, b: k in v and dist_seg(tuple(v[k]), a, b) < 3.0
        for a, b, L in vus:
            Fr = FT.Front(self.V, a, b)
            if pres('colonnade', a, b): GN.colonnade(Fr, 0.0, L, h)
            elif pres('pignon', a, b):
                hw = min(12.0, L / 2 - 0.5); GN.pignon(Fr, L / 2, hw, h)
                for s0, s1 in ((0.0, L / 2 - hw), (L / 2 + hw, L)):
                    if s1 - s0 > 2.5: GN.arcades(Fr, s0, s1, h, v.get('rdc', 7.0), etages=1)
                    else: Fr.rect(s0, s1, 0.0, h, 0.0, GN.PIERRE)
            elif L < 6: GN.nu(Fr, 0.0, L, h)
            else: GN.arcades(Fr, 0.0, L, h, v.get('rdc', 7.0), etages=1)
        self._toit(c, h, GN.ZINC)

    def v_halle(self, v):
        """Halle de la gare : toits à verrière sur toute l'emprise ; ses bouts tournés vers la rue (jusqu'à `loin` mètres) sont des rideaux de verre."""
        h = v['haut']; c, vus = self._fronts(v, GN.PIERRE); a, b = max(zip(c, c[1:] + c[:1]), key=lambda s: math.dist(*s)); u = ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b))
        for a, b, L in vus:
            Fr = FT.Front(self.V, a, b)
            if abs(Fr.t[0] * u[0] + Fr.t[1] * u[1]) < 0.5: GN.ecran(Fr, 0.0, L, h)
            else: Fr.rect(0.0, L, 0.0, h, 0.0, GN.PIERRE)
        GN.halle(self.V, c, h)

    def fermer_rue(self, u, w):
        """Ce qui ferme le bord de l'aire, par tronçons : rien devant le mur plein d'un volume à moins de `MUR_PRES` ; des potelets
        devant un volume à moins de 1,5 m dont le pied est ouvert ou en retrait (la règle `marche-mur-invisible` veut un dessin sous
        2 m de haut à 1,2 m de chaque arrêt : pilotis, trame vitrée et piliers n'en donnent pas), une barrière basse en travers d'une
        chaussée (rue de côté), une grille de fer ailleurs (terrains de l'hôpital) et dans les boîtes `grilles` [x0, y0, x1, y1] (cour des taxis de la gare)."""
        L = math.dist(u, w); rot = math.atan2(w[1] - u[1], w[0] - u[0]); P = lambda s: (u[0] + (w[0] - u[0]) * s / L, u[1] + (w[1] - u[1]) * s / L); n = max(1, round(L / 0.5)); deb = 0
        G = self.st.get('grilles', []); M = [P(L * (i + 0.5) / n) for i in range(n)]
        D = [min((dist_seg(m, a, b) for a, b in self.murs_volumes), default=9.0) for m in M]; DP = [min((dist_seg(m, a, b) for a, b in self.murs_pleins), default=9.0) for m in M]
        quoi = ['mur' if dp < MUR_PRES else 'potelets' if d < 1.5 else 'grille' if any(x0 <= m[0] <= x1 and y0 <= m[1] <= y1 for x0, y0, x1, y1 in G) or not self.p.lire(self.p.chaussee, *m) else 'barriere' for m, d, dp in zip(M, D, DP)]
        for i in range(1, n + 1):
            if i < n and quoi[i] == quoi[deb]: continue
            s0, s1 = L * deb / n, L * i / n; R = Repere(self.F, *P(s0), rot, self.solide); m = P((s0 + s1) / 2)
            if quoi[deb] == 'barriere': GA.barriere(R, s1 - s0, pas=2.6)
            elif quoi[deb] == 'potelets':
                for j in range(max(1, round((s1 - s0) / 1.3)) + 1): x, y = P(s0 + (s1 - s0) * j / max(1, round((s1 - s0) / 1.3))); self.poses.setdefault('potelet', []).extend([round(x, 2), 0.0, round(-y, 2), 0.0, 1.0]); self.solide(x, y, 0.07, 0.07, 'zone-potelet', 1.05)
            elif quoi[deb] == 'grille' and s1 - s0 > 0.8:
                vers, _ = self._vers_rue(m); nx, ny = R.v(0, 1); GN.grille(R, s1 - s0, 1 if nx * (vers[0] - m[0]) + ny * (vers[1] - m[1]) > 0 else -1); R.solide((s1 - s0) / 2, 0, (s1 - s0) / 2, 0.15, 'zone-borne', 2.5)
            deb = i

    def p_pont(self, q):
        """Mur-pont de `a` à `b` en travers de la rue : demi-épaisseur `large` / 2, sommet `haut`, `nom` gravé sur ses deux faces. Ses trois
        piles sont des solides ; les voitures passent sous ses deux arches."""
        a, b = q['a'], q['b']; L = math.dist(a, b); w = q['large'] / 2; R = Repere(self.V, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide)
        for x0, x1 in GN.passerelle(R, L, w, q['haut'], q.get('nom', '')): R.solide((x0 + x1) / 2, 0, (x1 - x0) / 2, w, 'zone-pavillon', q['haut'])
        self.ombre((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, w, q['haut'], 0.6)

    def p_viaduc(self, q):
        """Viaduc du métro aérien, sans rame : deux poutres à treillis de `a` à `b`, colonnes de fonte sur socle de pierre tous les `pas` m
        jusqu'aux deux pylônes de pierre du mètre `pylone` ; au-delà, la grande travée à membrure cintrée qui franchit les voies."""
        a, b = q['a'], q['b']; L = math.dist(a, b); w = 3.6; z0, z1 = 5.2, 8.2; R = Repere(self.V, *a, math.atan2(b[1] - a[1], b[0] - a[0])); py = q['pylone']
        R.bloc(0, -w, L, w, z0 + 0.3, z0 + 0.6, FER, 'hbsn')
        nb = round(L / 3.0); p = L / nb; n = max(4, round((L - py) / 4.5)); X = [py + (L - py) * i / n for i in range(n + 1)]; Z = [z1 + 22.0 * (i / n) * (1 - i / n) for i in range(n + 1)]
        for y in (-w, w):
            for z in (z0, z1 - 0.3): R.bloc(0, y - 0.12, L, y + 0.12, z, z + 0.3, FER, 'hbsn')
            R.bloc(0, y - 0.03, L, y + 0.03, z1 + 0.9, z1 + 0.97, FER, 'hsn')
            for i in range(nb):
                for u, v in (((i * p, i * p + p),) if i % 2 else ((i * p + p, i * p),)):
                    for s in (-1, 1): R.plan([(u - 0.13, y + s * 0.02, z0 + 0.3), (u + 0.13, y + s * 0.02, z0 + 0.3), (v + 0.13, y + s * 0.02, z1 - 0.3), (v - 0.13, y + s * 0.02, z1 - 0.3)], FER, (0, s, 0))
            for i in range(n):
                for s in (-1, 1):
                    R.plan([(X[i], y + s * 0.1, Z[i] - 0.15), (X[i + 1], y + s * 0.1, Z[i + 1] - 0.15), (X[i + 1], y + s * 0.1, Z[i + 1] + 0.15), (X[i], y + s * 0.1, Z[i] + 0.15)], FER, (0, s, 0))
                    if i: R.plan([(X[i] - 0.1, y + s * 0.05, z1), (X[i] + 0.1, y + s * 0.05, z1), (X[i] + 0.1, y + s * 0.05, Z[i]), (X[i] - 0.1, y + s * 0.05, Z[i])], FER, (0, s, 0))
                R.plan([(X[i], y - 0.1, Z[i] + 0.15), (X[i + 1], y - 0.1, Z[i + 1] + 0.15), (X[i + 1], y + 0.1, Z[i + 1] + 0.15), (X[i], y + 0.1, Z[i] + 0.15)], FER, (0, 0, 1))
        for k in range(int(L / q['pas']) + 1):
            x = k * q['pas'] + 2.0
            if x > py - 6: continue
            for y in (-w, w): R.bloc(x - 0.6, y - 0.6, x + 0.6, y + 0.6, 0, 1.2, SOCLE, 'hsnoe'); R.prisme(x, y, 0.3, 0.24, 1.2, z0 - 0.6, 8, FER); R.prisme(x, y, 0.24, 0.55, z0 - 0.6, z0, 8, FER)
        for y in (-w - 0.9, w + 0.9):
            R.bloc(py - 1.3, y - 1.0, py + 1.3, y + 1.0, 0, 1.8, SOCLE, 'hsnoe'); R.bloc(py - 0.95, y - 0.75, py + 0.95, y + 0.75, 1.8, 11.5, CREME, 'snoe'); R.bloc(py - 1.05, y - 0.85, py + 1.05, y + 0.85, 5.0, 5.3, SOCLE, 'hbsnoe')
            R.bloc(py - 1.35, y - 1.05, py + 1.35, y + 1.05, 11.5, 12.2, SOCLE, 'hbsnoe'); R.bloc(py - 0.8, y - 0.65, py + 0.8, y + 0.65, 12.2, 13.4, CREME, 'snoe'); R.prisme(py, y, 1.1, 0.0, 13.4, 14.3, 4, SOCLE, rot=math.pi / 4)

    def p_fond(self, q):
        """T711 : des façades de fond, vues de loin dans une trouée où l'on voyait l'horizon ou un pignon nu : le long de `points`
        [[x, y], …], à fleur de mur, corniche à `haut`, sous un comble de zinc à lucarnes ;
        `sol` [[x, y], …] : la chaussée à leur pied, passé le bord du cadre. Rien n'y arrête : hors de l'aire."""
        if 'sol' in q: self.V.plan([(x, y, -0.03) for x, y in q['sol']], (104, 100, 100), (0, 0, 1))
        st, h, ZINC = STYLES[q.get('facade', 'faubourg')], q['haut'], (112, 120, 130)
        for i, (a, b) in enumerate(zip(q['points'], q['points'][1:])):
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); vers, _ = self._vers_rue(m)
            if (b[1] - a[1]) * (vers[0] - m[0]) - (b[0] - a[0]) * (vers[1] - m[1]) < 0: a, b = b, a
            Fr = FT.Front(self.V, tuple(a), tuple(b)); L = Fr.L; nb = FT.trame(Fr, 0.0, L, h, st, 211 + 17 * i, True)
            self.V.plan([Fr.p(0, -0.1, h), Fr.p(L, -0.1, h), Fr.p(L, -1.3, h + 2.7), Fr.p(0, -1.3, h + 2.7)], ZINC, tuple(0.9 * n for n in Fr.n) + (0.43,))
            self.V.plan([Fr.p(0, -1.3, h + 2.7), Fr.p(L, -1.3, h + 2.7), Fr.p(L, -6, h + 3.6), Fr.p(0, -6, h + 3.6)], FT.ton(ZINC, 1.12), (0, 0, 1))
            for j in range(0, nb, 2): c = (j + 0.5) * L / nb; Fr.rect(c - 0.75, c + 0.75, h + 0.3, h + 2.3, 0.0, FT.ton(st['mur'], 0.96)); Fr.rect(c - 0.5, c + 0.5, h + 0.5, h + 2.0, 0.03, st['verre'])

    def p_voies(self, q):
        """Le faisceau des voies derrière la halle, de `a` à `b` sur `large` mètres : ballast et `files` paires de rails, là où l'on voyait le vide."""
        a, b = q['a'], q['b']; L = math.dist(a, b); w = q['large'] / 2; R = Repere(self.V, *a, math.atan2(b[1] - a[1], b[0] - a[0])); n = q['files']
        R.plan([(0, -w, 0.03), (L, -w, 0.03), (L, w, 0.03), (0, w, 0.03)], (112, 104, 96), (0, 0, 1))
        for i in range(n):
            for e in (-0.72, 0.72): y = -w + 2 * w * (i + 0.5) / n + e; R.plan([(0, y - 0.05, 0.08), (L, y - 0.05, 0.08), (L, y + 0.05, 0.08), (0, y + 0.05, 0.08)], (64, 58, 54), (0, 0, 1))
