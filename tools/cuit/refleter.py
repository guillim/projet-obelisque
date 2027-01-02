#!/usr/bin/env python3
"""T1469 : la rue d'en face vue dans les vitres et les flaques, calculée hors ligne (essai : rue Royale), lue en jeu par
`client/src/cuit-reflets.ts` derrière `?reflets`.

Usage : python3 tools/cuit/refleter.py [--rayons 64] [--apercu dossier]   (demande mitsuba 3.10 et Pillow ; aucun navigateur)

Entrée : le paquet du lieu, par la scène de `cuire.py` (mêmes murs, même soleil, même ciel) : une matière ou un relief ajouté là se
retrouve ici en relançant la commande. Sortie : `client/public/cuit/royale-reflets-v1.txt`, même enveloppe que `royale-v1.txt` (`CUI1`,
longueur du plan, plan JSON, octets). Une seule image, trois bandes développées à plat, sans perspective :
  - la façade est (x = 14,4) et la façade ouest (x = -13,9), rvb en racine carrée, alpha = façade ou ciel ;
  - le sol entre elles, alpha = hauteur d'eau (0 : sec, 255 : plein miroir).
Le jeu y cherche le point que touche le rayon réfléchi : la parallaxe est donc juste, pas approchée par une image à l'infini.
"""
import argparse, base64, io, json, os, struct, tempfile, time, zlib
import numpy as np
from PIL import Image
import cuire

SORTIE = os.path.join(cuire.DEPOT, 'client/public/cuit/royale-reflets-v1.txt')
# Étendue de l'image : 128 m de rue pour 40 m de vitres, que le biais fait voir loin ; façades de 0 à 26,3 m, cheminées comprises
EST, OUEST, Y0, Y1, HAUT = 14.4, -13.9, 205.0, 333.0, 26.3
L, H_MUR, H_SOL = 2048, 352, 320
# Le tronçon mouillé (m au nord), les deux bordures (est, ouest) et la hauteur du trottoir
TRONCON, BORDURES, TROTTOIR = (245.0, 285.0), (9.3, -8.7), 0.1
K = 2.5
# Gain par bande (est, ouest, sol) : la pierre au soleil prend 1,3 dans le jeu (`PIERRE_SOLEIL`), celle à l'ombre son renvoi peint
GAIN = (1.25, 1.5, 1.0)


def voir(mi, sc, O, D, rayons, loin):
    """Radiance reçue par des rayons parallèles, et part de ceux qui touchent quelque chose avant `loin`."""
    import drjit as dr
    integ = mi.load_dict({'type': 'path', 'max_depth': 6, 'hide_emitters': True}); S, A = 0, 0
    for k in range(rayons):
        g = np.random.RandomState(k).rand(len(O), 2).astype(np.float32); o = O(g); r = mi.Ray3f(mi.Point3f(*[mi.Float(o[:, c].astype(np.float32).copy()) for c in range(3)]), mi.Vector3f(*D))
        sa = mi.load_dict({'type': 'independent', 'sample_count': 1}); sa.seed(k + 11, len(o)); c = integ.sample(sc, sa, r)[0]; t = np.array(sc.ray_intersect_preliminary(r).t) < loin
        S = S + np.minimum(np.stack([np.array(c.x), np.array(c.y), np.array(c.z)], 1), 8) * t[:, None]; A = A + t
    return S / np.maximum(A, 1)[:, None], A / rayons


class Grille:
    """Les points d'une bande, tirés au hasard dans chaque texel."""
    def __init__(self, h, point): self.h, self.point = h, point
    def __len__(self): return self.h * L
    def __call__(self, g):
        j, i = np.divmod(np.arange(self.h * L), L); return self.point((i + g[:, 0]) / L, (j + g[:, 1]) / self.h)


def flaques():
    """Hauteur d'eau (0 à 1) : au caniveau, dans les creux de la chaussée, et par plaques sur les trottoirs. Jamais à cheval sur une bordure."""
    x = EST + (OUEST - EST) * (np.arange(H_SOL) + 0.5) / H_SOL; n = Y0 + (Y1 - Y0) * (np.arange(L) + 0.5) / L; X, N = np.meshgrid(x, n, indexing='ij'); r = np.random.RandomState(1469); h = np.full(X.shape, -1.7)
    def bosse(pas, graine):
        t = np.random.RandomState(graine).rand(256, 256); a, b = X / pas + 90, N / pas; i, j = np.floor(a).astype(int), np.floor(b).astype(int); u, v = a - i, b - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); q = lambda p, s: t[(i + p) % 256, (j + s) % 256]
        return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v - 0.5
    # (x, y, demi-largeur, demi-longueur) : posées à la main dans la chaussée, tirées ailleurs
    L0 = [(-3.1, 267.6, 1.15, 1.9), (2.6, 271.4, 1.5, 1.5), (-1.0, 277.5, 1.7, 1.3), (4.6, 262.4, 0.9, 1.7), (-4.6, 255.0, 1.2, 1.6), (1.4, 251.0, 1.5, 1.2), (4.9, 280.5, 1.2, 1.9), (-5.2, 283.0, 0.8, 1.4)]
    for s, b in zip((1, -1), BORDURES):
        for c in np.arange(TRONCON[0] + 2, TRONCON[1] - 1, 5.2): L0.append((b - s * (0.32 + 0.1 * r.rand()), c + 2.5 * r.rand(), 0.3 + 0.16 * r.rand(), 1.1 + 1.3 * r.rand()))
        for c in np.arange(TRONCON[0] + 3, TRONCON[1] - 2, 7.0): L0.append((b + s * (1.3 + 2.1 * r.rand()), c + 3.0 * r.rand(), 0.45 + 0.35 * r.rand(), 0.7 + 0.7 * r.rand()))
    for cx, cn, a, b in L0: h = np.maximum(h, 1 - ((X - cx) / a) ** 2 - ((N - cn) / b) ** 2)
    h = h + 1.1 * bosse(0.9, 1) + 0.6 * bosse(0.33, 2) + 0.3 * bosse(0.14, 3)
    bord = np.min([np.abs(X - b) for b in BORDURES], 0); bout = np.minimum(N - TRONCON[0], TRONCON[1] - N)
    h = h - 2 * np.clip(1 - (bord - 0.03) / 0.12, 0, 1) - 2 * np.clip(1 - bout / 1.0, 0, 1)
    # de -0,55 (humide, à peine plus sombre) à +0,35 (eau libre)
    return np.clip((h + 0.55) / 0.9, 0, 1), x, n


def pieces(h, x, n):
    """Rectangles du sol où il y a de l'eau : tuiles d'environ 50 cm, réunies dans le sens de la rue ; [x0, y0, x1, y1, hauteur]."""
    dx, dn, R = 6, 8, []
    lim = [0] + sorted(int(np.argmin(np.abs(x - b))) for b in BORDURES) + [H_SOL]
    for a, b in zip(lim, lim[1:]):
        for i in range(a, b, dx):
            fin = min(i + dx, b); plein = [(h[max(i - 1, 0):fin + 1, max(j - 1, 0):j + dn + 1] > 0.01).any() for j in range(0, L, dn)] + [False]; d = None
            for j, p in enumerate(plein):
                if p and d is None: d = j
                if not p and d is not None:
                    m = 0.5 * (x[i] + x[fin - 1]); c = lambda k: EST + (OUEST - EST) * k / H_SOL; l = lambda k: Y0 + (Y1 - Y0) * k / L
                    R.append([round(v, 3) for v in (c(fin), l(d * dn), c(i), l(j * dn), TROTTOIR if m > BORDURES[0] or m < BORDURES[1] else 0)]); d = None
    return R


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--rayons', type=int, default=64); ap.add_argument('--apercu'); a = ap.parse_args(); t0 = time.time()
    import mitsuba as mi
    mi.set_variant('llvm_ad_rgb'); _, R, T = cuire.lire(cuire.PAQUET); bandes = []
    with tempfile.TemporaryDirectory() as d:
        sc = cuire.scene(mi, R, T, d)
        z = lambda u: -(Y0 + (Y1 - Y0) * u); mur = lambda u, v: np.stack([0 * u, HAUT * (1 - v), z(u)], 1)
        for s, g in ((1, GAIN[0]), (-1, GAIN[1])): C, A = voir(mi, sc, Grille(H_MUR, mur), (s, 0, 0), a.rayons, 40); A[:L] = 0; bandes.append((C * g, A))
        C, _ = voir(mi, sc, Grille(H_SOL, lambda u, v: np.stack([EST + (OUEST - EST) * v, 0 * u + 2.2, z(u)], 1)), (0, -1, 0), a.rayons, 40)
    h, x, n = flaques(); bandes.append((C * GAIN[2], h.ravel()))
    C, A = (np.concatenate([b[k] for b in bandes]) for k in (0, 1)); haut = 2 * H_MUR + H_SOL
    im = np.round(np.c_[np.sqrt(np.clip(C, 0, K) / K), A].reshape(haut, L, 4) * 255).astype(np.uint8); w = io.BytesIO(); Image.fromarray(im).save(w, 'webp', quality=80, method=6, exact=True); o = w.getvalue()
    J = {'k': K, 'est': EST, 'ouest': OUEST, 'y': [Y0, Y1], 'haut': HAUT, 'bandes': [H_MUR / haut, 2 * H_MUR / haut], 'troncon': TRONCON, 'l': L, 'h': haut, 'eau': pieces(h, x, n), 'image': [0, len(o)]}
    j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = b'CUI1' + struct.pack('<I', len(j)) + j + o
    r = base64.b64encode(struct.pack('<I', len(b)) + zlib.compress(b, 9)); open(SORTIE, 'wb').write(r)
    print(f'{SORTIE} : {len(r)} octets ; image {L} × {haut}, {len(o)} octets ; {len(J["eau"])} rectangles mouillés ; radiance médiane est/ouest/sol', *[np.median(b[0] @ cuire.LUM).round(3) for b in bandes], f'; {time.time() - t0:.0f} s')
    if a.apercu: Image.fromarray(im[:, :, :3]).save(os.path.join(a.apercu, 'reflets.png')); Image.fromarray(im[:, :, 3]).save(os.path.join(a.apercu, 'reflets-a.png'))


if __name__ == '__main__': main()
