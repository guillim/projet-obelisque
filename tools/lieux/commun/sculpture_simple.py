"""Solide de révolution à normales lisses, en couleurs de sommet : dômes et tourelles vus de loin (T566)."""
import math

from zones_outils import VERS_SOLEIL, lin


def tour(V, x, y, prof, n, dos=None, ou=lambda *p: p):
    """`prof` : [(z, rayon, couleur)] de bas en haut ; la couleur d'un anneau est celle de son bas. Une face à l'ombre garde la lumière du ciel (`renvoi` de `V`).
    `dos` : le sens du regard ; la moitié qui lui tourne le dos n'est pas dessinée ; `ou` : où va un point."""
    for (z0, r0, c), (z1, r1, _) in zip(prof, prof[1:]):
        h = math.hypot(z1 - z0, r0 - r1)
        if h < 1e-6: continue
        nz, nh = (r0 - r1) / h, (z1 - z0) / h
        for i in range(n):
            A = [2 * math.pi * (i + k) / n for k in (0, 1)]; Q = [(A[0], r0, z0), (A[1], r0, z0), (A[1], r1, z1), (A[0], r1, z1)]
            if r1 < 1e-6: Q = Q[:3]
            if dos and math.cos((A[0] + A[1]) / 2) * dos[0] + math.sin((A[0] + A[1]) / 2) * dos[1] > 0.12: continue
            n0 = V.n(); N = [(math.cos(a) * nh, math.sin(a) * nh, nz) for a, _, _ in Q]; col = []
            for v in N: nl = sum(p * q for p, q in zip(v, VERS_SOLEIL)); w = min(1.0, max(0.0, nl / 0.45)); col.append([k * g ** (1 - w) for k, g in zip(lin(c), V.renvoi)])
            V.face([ou(x + r * math.cos(a), y + r * math.sin(a), z) for a, r, z in Q], N[0], color=col); V.a['normal'][n0 * 3:] = [k for v in N for k in (v[0], v[2], -v[1])]
