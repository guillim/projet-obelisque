"""Hauteurs mesurées (T828) : `style.hauteurs` "mesurees". Le dessin d'un immeuble ne connaît que des étages entiers de 3,1 m (corniche fausse
de 1,5 m au plus, et 22,9 m au plus haut) ; ici chaque maison est dessinée à ses étages, puis étirée en hauteur jusqu'à l'égout relevé (IGN
BD TOPO). Aucun triangle ni texel de plus. Un front longé garde son rez-de-chaussée (4,3 m : les devantures s'y posent), seuls ses étages
s'étirent ; un mur à plat s'étire en entier, comme son image."""
import math

import facades as FC
import zones_royale_facades as A


def corniche(bat, q):
    """Corniche d'un immeuble : l'égout du relevé si le lieu le demande et qu'il est connu, sinon ses étages entiers."""
    e = bat.p.immeubles[q][1].get('egout') if bat.st.get('hauteurs') == 'mesurees' else None
    return float(e) if e and e > 6.0 else FC.haut_maison(max(2, min(bat.st['etages_max'] if bat.rl else 7, bat.etages(q))))


def maisons(bat, g, m):
    """[(début, fin, corniche dessinée, corniche mesurée)] des maisons `m` du front `g`."""
    vraie = lambda s, h: next((corniche(bat, q) for a, b, q in g[8] if a - 0.05 <= s <= b + 0.05), h)
    return [(v[0], v[1], v[2], vraie((v[0] + v[1]) / 2, v[2])) for v in m]


def mailles(FA): return (FA.soleil, FA.dos, FA.ombre, FA.soleil_b, FA.dos_b, FA.ombre_b, FA.P, FA.F)


def etirer(M, avant, g, R, plat):
    """Étire ce que les mailles `M` ont reçu depuis `avant` (leurs nombres de sommets) : chaque face suit la maison qui la porte."""
    if all(abs(v[2] - v[3]) < 0.02 for v in R): return
    L = math.dist(g[:2], g[2:4]); t = ((g[2] - g[0]) / L, (g[3] - g[1]) / L)
    for m, n0 in zip(M, avant):
        P, N = m.a['position'], m.a['normal']; faces, k = {}, len(m.idx)
        while k and min(m.idx[k - 3:k]) >= n0:                                     # les triangles d'une même face partagent leurs sommets
            k -= 3; a = m.idx[k:k + 3]; s = set(a)
            for v in a: s |= faces.get(v, set())
            for v in s: faces[v] = s
        for s in {id(f): f for f in faces.values()}.values():
            c = sum((P[3 * v] - g[0]) * t[0] + (-P[3 * v + 2] - g[1]) * t[1] for v in s) / len(s)
            v0 = min(s); c -= 0.3 * (N[3 * v0] * t[0] - N[3 * v0 + 2] * t[1])       # un pignon est à la maison qu'il ferme
            h, H = min(R, key=lambda r: max(r[0] - c, c - r[1], 0.0))[2:4]; z0 = 0.0 if plat else min(A.RDC, h - 1.0); e = (H - z0) / (h - z0)
            for v in s:
                if P[3 * v + 1] > z0: P[3 * v + 1] = z0 + (P[3 * v + 1] - z0) * e
