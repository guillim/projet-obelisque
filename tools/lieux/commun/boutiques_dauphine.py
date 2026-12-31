"""Commerces du lieu `pontneuf` (T824) : où se pose une vraie devanture. Chaque devanture ordinaire (`v_…`) de `style.fleuve.masses[].cotes[].rez` porte une clef ;
un fichier `numeros/<rue>_<numéro>.py` de `LIEU = 'pontneuf'` qui dessine cette clef prend sa place (`docs/lieux/devantures.md`, « Autre lieu que `vignon` »).
Sans un tel fichier, rien n'est ajouté au paquet : ni feuille, ni maillage. `python3 tools/lieux/commun/boutiques_dauphine.py` imprime les clefs et leurs places."""
import json, math, os, sys

import numeros

AMBIANCES = ((None, None),)


def liste(masses):
    """Les devantures de la fiche, à la forme des lignes d'un numéro : (volume et côté, s, façade, clef, nom, métier, rang, teinte, retouches)."""
    r = []
    for i, g in enumerate(masses):
        for j, c in g.get('cotes', {}).items():
            if not isinstance(c, dict): continue
            P = g['poly']; P = P if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P, P[1:] + P[:1])) > 0 else P[::-1]; a, b = P[int(j)], P[(int(j) + 1) % len(P)]; L = math.dist(a, b); n = len(c['rez'])
            for k, (genre, large, *q) in enumerate(c['rez']):
                if q and q[0]: r.append(('%d/%s' % (i, j), round(L * (k + 0.5) / n, 2), min(large, L / n - 0.5), q[0], None, 'ordinaire', 'T', genre, {'jeu': [round(a[t] + (b[t] - a[t]) * (k + 0.5) / n, 1) for t in (0, 1)]}))
    return r


class Numeros:
    """Les vraies devantures du lieu. `B` : le brouillon ; `vides` se passe à `facade_dauphine.Palais.rez`, qui l'appelle à chaque clef."""
    def __init__(self, B, masses, NU=None):
        self.NU = NU or numeros.charger('pontneuf'); self.L, _ = self.NU.appliquer(liste(masses), AMBIANCES); self.BO = None
        if not self.NU.facades: return
        import boutiques_boulevard as BL
        self.BO = BL.Boutiques(B.V, B.O, [], False, (), self.NU.images(set(BL.PV.pieces())))

    def vides(self, F, s0, s1, h, cle):
        """Pose la vraie devanture de `cle` dans le jour (s0, s1, h) du front F ; faux s'il n'y en a pas : l'ordinaire reste."""
        if cle not in self.NU.facades: return False
        import boutiques_boulevard as BL
        import devantures_outils as DO
        import grand_magasin as GM
        from zones_outils import VERS_SOLEIL
        a, b = F.P(0, 0, 0)[:2], F.P(F.L, 0, 0)[:2]; B = self.BO; soleil = F.n[0] * VERS_SOLEIL[0] + F.n[1] * VERS_SOLEIL[1] > 0.3
        self.NU.facades[cle](BL.Devanture(B.E[1 if soleil else -1], a, b, B), s0, s1, h); DO.loin(BL.Devanture(GM.Etal(B.loin, B.E[-1].O), a, b, B), s0, s1, h, self.NU.loin[cle]); return True

    def rendre(self, nom):
        """(mailles, textures, matières), vides tant qu'aucun numéro n'est dessiné. Le relief est déjà dans les volumes du lieu (`B.V`) : `rendre` ne le redonne pas (B1306)."""
        if not self.BO: return [], [], []
        M, T, m = self.BO.rendre(nom, True); M = [q for q in M if q['m'].tri()]; nus = () if any(q['mat'] == 'z-vitrine' for q in M) else ('vitrine', 'z-vitrine')
        return M, [q for q in T if q['nom'] not in nus], [q for q in m if q['nom'] not in nus]      # sans glace posée, ni sa feuille ni sa matière


if __name__ == '__main__':
    ici = os.path.dirname(os.path.abspath(__file__)); f = json.load(open(os.path.join(ici, '..', 'pontneuf', 'fiche.json')))
    for q in liste(f['paquet']['style']['fleuve']['masses']): print('%-12s volume et côté %-5s x %.1f y %.1f, %.1f m de large' % (q[3], q[0], *q[8]['jeu'], q[2]))
