"""Commerces du lieu `colonnade` (T823) : où se pose une vraie devanture. Une ligne de `LISTE` par commerce du tableau « Colonnade » de `docs/lieux/commerces.md` ;
un fichier `numeros/<rue>_<numéro>.py` de `LIEU = 'colonnade'` qui dessine sa clef ouvre la façade à cet endroit (`docs/lieux/devantures.md`, « Autre lieu que `vignon` »).
Sans un tel fichier, rien n'est ajouté au paquet et la vitrine peinte de l'atlas reste. `python3 tools/lieux/commun/boutiques_colonnade.py` imprime les clefs et leurs places."""
import math, os, sys

if __name__ == '__main__': sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map')]

import boutiques as BO
import boutiques_boulevard as BL
import devantures_outils as DO
import grand_magasin as GM
import numeros

# fronts, mètres du lieu, le dehors à droite du sens : A rue de l'Amiral-de-Coligny (îlot nord), P rue Perrault, Q quai du Louvre, M ancienne mairie
FRONTS = {'A': ((10.6, 107.4), (10.8, 64.8)), 'P': ((45.1, 64.5), (80.3, 91.2)), 'Q': ((11.4, -88.9), (57.3, -86.1)), 'M': ((42.6, 51.0), (42.6, 28.0))}
# (front, s au milieu, façade, clef, nom, métier, rang, teinte, retouches). Relevées : paristourisme et ocaras (OpenStreetMap, à 2 m près), cafearts (le quai) ; les autres déduites du numéro.
LISTE = [
    ('A', 12.4, 4.6, 'v_cafpy', 'Cafpy', 'vide', 'T', 'E', {}), ('A', 18.4, 4.6, 'v_paristourisme', 'Paris Tourisme', 'vide', 'T', 'E', {}), ('A', 33.0, 14.0, 'v_fumoir', 'Le Fumoir', 'tables', 'T', 'C', {}),
    ('P', 5.0, 6.0, 'v_ripaille', 'Le Louvre ripaille', 'tables', 'T', 'G', {}), ('P', 14.6, 4.0, 'v_ocaras', 'Ocaras', 'bijoux', 'T', 'A', {}), ('Q', 5.0, 8.0, 'v_cafearts', 'Café des Arts', 'cafe', 'T', 'G', {}),
    # la porte basse, au sud des trois arches : le mur de la mairie n'est pas un front de `Maisons`, la devanture s'y pose en applique
    ('M', 20.7, 2.6, 'v_qj', 'Café QJ', 'cafe', 'T', 'K', {})]
H_MUR = 5.0


def place(q):
    """Le milieu de la devanture, sur son front."""
    a, b = FRONTS[q[0]]; k = q[1] / math.dist(a, b); return [round(a[i] + (b[i] - a[i]) * k, 2) for i in (0, 1)]


class Boutiques(BL.Boutiques):
    """Seules les devantures dessinées dans `numeros/` ; leurs plaques font la feuille."""
    def __init__(self, V, O, liste, passage=False, arcades=(), plus=None):
        self.NU = numeros.charger('colonnade'); super().__init__(V, O, [], passage, arcades, self.NU.images(set(BL.PV.pieces()))); self.places, self.vus = [tuple(q) for q in liste], set()

    def poser(self, g, vides, pierre):
        """`vides` None : le front est resté à plat, ouvert de `H_VIT` à ses commerces ; ce qui reste de court entre eux est de pierre, avec une porte."""
        x0, y0, x1, y1, nx, ny = g; O = self.E[-1].O; F = BL.Devanture(self.E[1 if nx * BL.VERS_SOLEIL[0] + ny * BL.VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self); G = BL.Devanture(GM.Etal(self.loin, O), (x0, y0), (x1, y1), self)
        if vides is None:
            vides = [(a, b, BL.H_VIT, c) for a, b, c in self.sur(*g)]; longs = BL.trous(vides, F.L); bord = 0.0
            for a, b in [*(q[:2] for q in vides), (F.L, F.L)]:
                if a - bord > 0.02 and not any(u <= bord + 0.01 and v >= a - 0.01 for u, v in longs): F.entree(bord, a, pierre)
                bord = max(bord, b)
        for s0, s1, h, c in vides: self.vus.add(c); self.NU.facades[c](F, s0, s1, h); DO.loin(G, s0, s1, h, self.NU.loin[c])

    def rendre(self, nom, fondu=True):
        for q in lignes(self.NU):
            if q[0] == 'M' and q[3] in self.NU.facades: a, b = FRONTS['M']; self.poser((*a, *b, -1.0, 0.0), [(q[1] - q[2] / 2, q[1] + q[2] / 2, H_MUR, q[3])], None)
        if perdues := set(self.NU.facades) - self.vus: raise SystemExit('boutiques_colonnade : aucun front pour ' + ', '.join(sorted(perdues)))
        return super().rendre(nom, fondu)


def lignes(NU): return NU.appliquer(LISTE, ((None, None),))[0]


def brancher(lieu):
    """Avant `rendre` : le lieu n'a de commerces que si un numéro en dessine un."""
    NU = numeros.charger('colonnade'); L = [q for q in lignes(NU) if q[3] in NU.facades]
    if not L: return
    BO.BOUTIQUES.update({q[3]: BO.B('vide', 'T', (70, 62, 54)) for q in L}); lieu.st = {**lieu.st, 'boutiques': 'boutiques_colonnade', 'rdc_plat': True, 'commerces': [[place(q), q[2], q[3]] for q in L if q[0] != 'M']}


if __name__ == '__main__':
    from repere import RepereLieu
    R = RepereLieu(1541.5, 53.0, 96.76)
    for q in lignes(numeros.charger('colonnade')): print('%-16s %-18s x %.1f y %.1f, %.1f m de large' % (q[3], q[4], *R.jeu(*place(q)), q[2]))
