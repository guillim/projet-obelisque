"""Relief de l'arc du Carrousel (T496), tiré du vrai scan (CC BY 4.0, HoangHiepVu ; `scans/LICENCES.md`), le même que le quadrige et les soldats.

    python3 -I tools/lieux/commun/arc_relief.py <scan.glb>        # écrit scans/arc-relief.webp, un gris à la mise en page de l'atlas de l'arc

Chaque façade est vue de face, sans perspective ; seul le mur est gardé (colonnes, piédestaux et statues sont en volume dans `arc_carrousel.py`). La
valeur dit combien de lumière chaque point reçoit de plus ou de moins qu'un mur nu : 1 vaut `NEUTRE`. Façades au soleil (jardin, sud) : le soleil du
jeu, ombres portées des colonnes et corniches comprises ; façades à l'ombre : le ciel. Le scan brut n'entre jamais dans Git."""
import os
import sys

import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
FICHIER = os.path.join(ICI, 'scans', 'arc-relief.webp')
L, H, NEUTRE = 1024, 1024, 150
K = 40                                                    # texels par mètre des façades
Z0, Z1, DY, DX = 3.25, 14.35, 9.1, 3.35                    # façades : du haut des portes à la corniche de l'attique ; demi-largeur, demi-profondeur
# morceau : (x, y du haut, largeur, hauteur) en texels
ZONES = {'o': (0, 0, 728, 444), 'e': (0, 444, 728, 444), 's': (728, 0, 268, 444), 'n': (728, 444, 268, 444), 'corniche': (0, 888, 256, 40), 'architrave': (0, 928, 256, 24), 'frise': (0, 952, 256, 24),
         'plinthe': (0, 976, 256, 48), 'chapiteau': (256, 888, 88, 88), 'base': (344, 888, 88, 40), 'zinc': (256, 976, 88, 48), 'noir': (344, 928, 88, 48), 'bronze': (344, 976, 88, 48), 'fut': (432, 888, 64, 136),
         'piedestal': (496, 888, 72, 136), 'pierre': (568, 888, 136, 136), 'caisson': (704, 888, 136, 136), 'dalle': (840, 888, 136, 136)}
SOLEIL = np.array([-0.793, -0.336, 0.507])                 # `zones_outils.VERS_SOLEIL`


def fabriquer(chemin):
    sys.path.insert(0, ICI)
    import scans as S
    V, T = S.lire(chemin); V = S._tourner(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1), 27); V[:, 2] -= V[:, 2].min()
    V = np.stack([V[:, 1], -V[:, 0], V[:, 2]], 1) * S.ARC - [0.30, -0.40, 0.40]                                   # x vers le Louvre, y vers le nord, sol à 0
    NV = S.normales(V, T); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; aire = np.linalg.norm(np.cross(b - a, c - a), axis=1); cum = np.cumsum(aire); r = np.random.RandomState(496)

    def lots():
        for _ in range(4):
            i = np.searchsorted(cum, r.rand(8000000) * cum[-1]); u, v = r.rand(len(i)), r.rand(len(i)); m = u + v > 1; u[m], v[m] = 1 - u[m], 1 - v[m]; w = (1 - u - v)[:, None]; u, v = u[:, None], v[:, None]
            n = NV[T[i, 0]] * w + NV[T[i, 1]] * u + NV[T[i, 2]] * v; yield a[i] * w + b[i] * u + c[i] * v, n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
    P, N = (np.concatenate(q).astype('f4') for q in zip(*lots()))

    def carte(ax, sa, d, sd, k, A, Z, D0, D1):
        """Profondeur, normale et trous (bouchés de proche en proche) de ce qui est entre D0 et D1 le long de l'axe `d`."""
        W, h = round((A[1] - A[0]) * k), round((Z[1] - Z[0]) * k); q = P[:, d] * sd; m = (N[:, d] * sd > -0.1) & (q > D0) & (q < D1); p, n = P[m], N[m]; q = q[m]
        u, v = np.floor((p[:, ax] * sa - A[0]) * k).astype(int), np.floor((Z[1] - p[:, 2]) * k).astype(int); ok = (u >= 0) & (u < W) & (v >= 0) & (v < h); i = (v * W + u)[ok]; n, q = n[ok], q[ok]
        D = np.full(h * W, -99.0); np.maximum.at(D, i, q); f = q > D[i] - 0.05; M = np.stack([np.bincount(i[f], n[f, j], h * W) for j in range(3)], 1); D, M = D.reshape(h, W), M.reshape(h, W, 3); trou = D < -50
        C = np.where(trou, 0, D); w = (~trou).astype(float); niv = [(C, M * w[..., None], w)]
        while min(niv[-1][2].shape) > 2:
            c_, m_, w_ = niv[-1]; g = lambda x: sum(np.pad(x, [(0, x.shape[0] % 2), (0, x.shape[1] % 2)] + [(0, 0)] * (x.ndim - 2))[i::2, j::2] for i in (0, 1) for j in (0, 1)); niv.append((g(c_ * w_), g(m_), g(w_))); s = np.maximum(niv[-1][2], 1e-9); niv[-1] = (niv[-1][0] / s, niv[-1][1], (niv[-1][2] > 0).astype(float))
        for j in range(len(niv) - 2, -1, -1):
            h_, l_ = niv[j][2].shape; gros = [np.repeat(np.repeat(x, 2, 0), 2, 1)[:h_, :l_] for x in niv[j + 1][:2]]; v_ = niv[j][2] == 0; niv[j] = (np.where(v_, gros[0], niv[j][0]), np.where(v_[..., None], gros[1], niv[j][1]), np.ones((h_, l_)))
        M = niv[0][1]; return niv[0][0], M / np.maximum(np.linalg.norm(M, axis=2), 1e-9)[..., None], trou

    def flou(a_, k):
        im = Image.fromarray(a_.astype('f4')); return np.asarray(im.resize((max(1, im.width // k), max(1, im.height // k)), Image.BOX).resize(im.size, Image.BICUBIC), float)

    def gris(D, M, ax, sa, d, sd, k, plein=None, ombre=True, ref=None):
        """Lumière reçue rapportée à celle d'un mur nu, creux noircis ; `plein` : profondeur de tout ce qui peut porter ombre."""
        n0 = np.zeros(3); n0[d] = sd; occ = np.clip(sum(np.clip((flou(D, q) - D) / e, 0, 1) * w for q, e, w in ((4, 0.05, 0.5), (12, 0.14, 0.45), (40, 0.5, 0.3))), 0, 0.85); au_soleil = n0 @ SOLEIL > 0.05
        if not au_soleil: s = n0 * 0.62 + [0, 0, 0.5]; s[ax] += -0.35 * sa; lum = np.clip(M @ s, 0, None) / 0.62; return np.clip(0.3 + 0.7 * lum, 0.25, 1.5) * (1 - 0.72 * occ)
        s = SOLEIL.copy(); lum = np.clip(M @ s, 0, None) / (n0 @ s); lum = np.minimum(lum, 1.0 + 0.45 * (lum - 1.0).clip(0, 1.2)); F = np.zeros(D.shape, bool); h, W = D.shape; Y, X = np.mgrid[0:h, 0:W]
        if ombre:
            pas = 0.6 / k; dd, du, dv = s[d] * sd, s[ax] * sa, -s[2]; t = pas * 2
            while t < 3.2:
                e = t / max(abs(du), abs(dv)); x, y = np.clip((X + du * e * k).round().astype(int), 0, W - 1), np.clip((Y + dv * e * k).round().astype(int), 0, h - 1); F |= plein[y, x] > D + dd * e + 0.04; t += pas * (1 + t)
        sol = flou((~F).astype(float), 2); return np.clip(0.36 * (1 - 0.8 * occ) + 0.64 * lum * sol * (1 - 0.45 * occ), 0.12, 1.45)
    im = np.full((H, L), float(NEUTRE)); pose = lambda nom, g: im.__setitem__((slice(ZONES[nom][1], ZONES[nom][1] + ZONES[nom][3]), slice(ZONES[nom][0], ZONES[nom][0] + ZONES[nom][2])), np.asarray(Image.fromarray((g * NEUTRE).astype('f4')).resize(ZONES[nom][2:], Image.LANCZOS)))
    for nom, (ax, sa, d, sd, A, m) in {'o': (1, -1, 0, -1, (-DY, DY), 3.35), 'e': (1, 1, 0, 1, (-DY, DY), 3.35), 's': (0, 1, 1, -1, (-DX, DX), 9.05), 'n': (0, -1, 1, 1, (-DX, DX), 9.05)}.items():
        q = (ax, sa, d, sd, K, A, (Z0, Z1)); D, M, _ = carte(*q, m - 0.5, m + 0.3); plein, _, vide = carte(*q, m - 0.5, 9.9); plein = np.where(vide, -9, plein)
        if nom == 'n': D[:, :] = np.maximum(D, m - 0.5)
        pose(nom, gris(D, M, ax, sa, d, sd, K, plein))
    # pièces, prises sur la façade du Louvre (à l'ombre sur le scan comme dans le jeu : lumière du ciel) : corniche, architrave, colonne, piédestal
    y0 = -3.3
    for nom, k, A, Z, D in (('corniche', 51.2, (-1.9, 1.9), (10.72, 11.32), (3.2, 5)), ('architrave', 51.2, (-1.9, 1.9), (9.6, 10.1), (3.2, 5)), ('chapiteau', 88, (y0 - 0.5, y0 + 0.5), (8.62, 9.6), (3.9, 6)), ('base', 88, (y0 - 0.55, y0 + 0.55), (2.5, 3.05), (3.9, 6)), ('piedestal', 54, (y0 - 0.68, y0 + 0.68), (0, 2.5), (4.4, 6))):
        D_, M_, _ = carte(1, 1, 0, 1, k, A, Z, *D); pose(nom, gris(D_, M_, 1, 1, 0, 1, k))
    Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).save(FICHIER, 'WEBP', quality=82, method=6); print(FICHIER, os.path.getsize(FICHIER))


if __name__ == '__main__': fabriquer(sys.argv[1])
