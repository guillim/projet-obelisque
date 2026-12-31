"""Les statues et les canons d'`invalides` (T787, étape 3) : sculptures réduites de `figures/` (modèles de `figures_invalides.py` et quelques-uns
d'autres lieux, en niveau léger pour ce qui ne se voit que de loin), versées dans la maille de couleurs lisses du tiers du parcours où elles sont."""
import math

import numpy as np

import scans
import zones_outils as ZO
from invalides_facades import BOIS, BRONZE, NORD, PALE, SALE
from zones_outils import lin


class Notables:
    def statue(self, nom, x, y, z, cap, c=PALE, niveau=0, ech=1.0, plat=1.0, miroir=False):
        """Une statue tournée vers `cap` (`plat` écrase sa profondeur : un haut-relief). Même lumière que `Lit.plan`, sommet par sommet : ombre
        portée cuite, renvoi des façades sur ce qui n'a pas de soleil, creux des plis."""
        if self.ebauche: return
        V, N, O, T = scans.charger(nom, niveau); V = V * ech * [plat, 1, 1]; N = N / [plat, 1, 1]
        if miroir: V, N, T = V * [1, -1, 1], N * [1, -1, 1], T[:, ::-1]
        N = N / np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; R = np.array([[math.cos(cap), math.sin(cap), 0], [-math.sin(cap), math.cos(cap), 0], [0, 0, 1]]); V, N = V @ R + [x, y, z], N @ R
        m = self.Q.maille('vcFlatP')
        nl = N @ np.array(ZO.VERS_SOLEIL); q = V + N * 0.05; portee = (nl > ZO.DOS) & self.O.a_l_ombre(q[:, 0], q[:, 1], q[:, 2]); plein = np.array(lin(c)) * (0.4 + 0.6 * O)[:, None]
        e = np.array([o * ZO.VERS_SOLEIL[2] / (1 - o) for o in ZO.OMBRE_JOUR]); dessus = np.clip((N[:, 2] - 0.55) / 0.3, 0, 1)
        f = np.where(portee[:, None], e / (e + np.maximum(nl, 0)[:, None]), 1.0); f = f + (1 - f) * m.sol * dessus[:, None]
        r = np.where(portee, 1.0, np.clip(1 - nl / m.RASE, 0, 1)) * np.where(N[:, 2] < -0.5, 0.6, 1.0) * (1 - dessus); C = plein * f * (1 + (np.array(m.renvoi) - 1) * r[:, None])
        k = m.n(); rendu = lambda A: np.stack([A[:, 0], A[:, 2], -A[:, 1]], 1).reshape(-1).tolist(); m.a['position'] += rendu(V); m.a['normal'] += rendu(N); m.a['color'] += C.reshape(-1).tolist(); m.idx += (T + k).reshape(-1).tolist()

    def canon(self, x, y, dx, dy):
        """Un canon de bronze sur son affût de bois à deux roues, la bouche vers (dx, dy) ; l'essieu est au point donné. Sept pans, 1,9 m devant et derrière."""
        Q = self.Q; P = lambda s, l, z: (x + dx * s - dy * l, y + dy * s + dx * l, z); W = [2 * math.pi * i / 7 for i in range(8)]; axe = 0.86
        for (s0, r0), (s1, r1) in zip([(-1.15, 0.1), (-1.0, 0.23), (0.1, 0.2), (1.7, 0.13)], [(-1.0, 0.23), (0.1, 0.2), (1.7, 0.13), (1.95, 0.19)]):
            for a, b in zip(W, W[1:]):
                n = [(-dy * math.cos(w), dx * math.cos(w), math.sin(w)) for w in (a, b)]; m = (a + b) / 2
                Q.plan([P(s0, r0 * math.cos(a), axe + r0 * math.sin(a)), P(s0, r0 * math.cos(b), axe + r0 * math.sin(b)), P(s1, r1 * math.cos(b), axe + r1 * math.sin(b)), P(s1, r1 * math.cos(a), axe + r1 * math.sin(a))], BRONZE, (-dy * math.cos(m), dx * math.cos(m), math.sin(m)), 1.0, [n[0], n[1], n[1], n[0]])
        Q.plan([P(1.94, 0.19 * math.cos(w), axe + 0.19 * math.sin(w)) for w in W[:-1]], (26, 28, 26), (dx, dy, 0))
        # les flasques : un profil qui descend vers la crosse, sa tranche au-dessus
        F = [(-1.85, 0.0), (0.62, 0.34), (0.62, 0.84), (-0.35, 0.84), (-1.85, 0.3)]
        for s in (-1, 1):
            n = (-dy * s, dx * s, 0); Q.plan([P(a, s * 0.3, z) for a, z in F], BOIS, n); Q.plan([P(a, s * 0.2, z) for a, z in F], BOIS, (-n[0], -n[1], 0), 0.6)
            for (a, za), (b, zb) in zip(F[1:], F[2:]): Q.plan([P(a, s * 0.3, za), P(b, s * 0.3, zb), P(b, s * 0.2, zb), P(a, s * 0.2, za)], BOIS, (dx * (za != zb and a > 0), dy * (za != zb and a > 0), 1 if a < 0.6 or za == zb else 0.01), 1.1)
            R = [(0.44 * math.cos(math.pi * i / 4 + 0.39), 0.42 + 0.44 * math.sin(math.pi * i / 4 + 0.39)) for i in range(8)]; Q.plan([P(a, s * 0.46, max(z, 0.0)) for a, z in R], BOIS, n, 1.15)
            for (a, za), (b, zb) in zip(R, R[1:] + R[:1]): Q.plan([P(a, s * 0.46, max(za, 0.0)), P(b, s * 0.46, max(zb, 0.0)), P(b, s * 0.34, max(zb, 0.0)), P(a, s * 0.34, max(za, 0.0))], BOIS, (dx * (a + b), dy * (a + b), za + zb - 0.84), 0.8)
        Q.plan([P(-1.85, -0.3, 0.3), P(-1.85, 0.3, 0.3), P(-0.35, 0.3, 0.7), P(-0.35, -0.3, 0.7)], BOIS, (0, 0, 1), 0.7)

    def relief_porche(self, o, y):
        """Le tympan du grand portail : le cavalier sur son socle entre deux figures assises, et les deux gardiens assis devant les piles."""
        T, N = (1, 0), (0, -1); self.boite_mur(o, T, N, -3.4, 15.4, 3.4, 16.55, 0, 0.75, PALE, 'fgd'); self.boite_mur(o, T, N, -3.65, 16.55, 3.65, 16.85, 0, 0.95, PALE, 'fgdbh'); self.boite_mur(o, T, N, -2.7, 15.65, 2.7, 16.3, 0.75, 0.8, SALE, 'f')
        self.statue('invalides-cavalier', 0.1, y - 0.42, 16.85, 0.0)
        for s in (-1, 1): self.statue('ville-de-paris', s * 5.0, y - 0.3, 15.4, -math.pi / 2 - s * 0.45, niveau=1, ech=1.3, plat=0.6, miroir=s > 0)
        for s, nom in ((-1, 'invalides-mars'), (1, 'invalides-minerve')):
            x, g = s * 8.85, NORD - 3.15; Q = self.Q; Q.bloc(x - 1.45, g - 1.35, x + 1.45, g + 1.3, 0, 0.4, PALE, 'hsoe', 0.9); Q.bloc(x - 1.25, g - 1.15, x + 1.25, g + 1.2, 0.4, 2.55, PALE, 'soe'); Q.bloc(x - 0.95, g - 1.2, x + 0.95, g - 1.15, 0.8, 2.2, SALE, 's')
            Q.bloc(x - 1.42, g - 1.32, x + 1.42, g + 1.3, 2.55, 2.85, PALE, 'hsoeb'); self.statue(nom, x, g, 2.85, -math.pi / 2); self.solide(x, g, 1.45, 1.35, 'zone-colonne', 5.5)
