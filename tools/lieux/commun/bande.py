"""T714 : les rez-de-chaussée d'un voisin sur une bande peinte, pour le bout fermé d'un lieu qui n'a plus ni triangles ni place pour ses devantures (`augustin`
devant la rue Pasquier). Le paquet du voisin est vu de face, sans perspective, à travers ses murs percés, ses vitrines, ses enseignes et leur relief ; l'image
tient dans une feuille de `l` × `h` points, posée en panneaux `avance` m devant les façades : deux triangles par front, un appel, et le même commerce porte
fermée et porte ouverte. Fiche, dans une entrée de `paquet.annexes` : `bande` { `lignes` [[x0, y0, x1, y1]] (mètres du jeu, la rue à droite), `haut`, `l`, `h`, `avance`, `ombre` } ;
`ombre` : clarté des fronts qui tournent le dos au soleil, dont la normale est tournée vers lui (un seul maillage)."""
import io, math

import numpy as np
from PIL import Image

import voisin as VS
from zones_outils import VERS_SOLEIL, Maille

DEVANT, DERRIERE, MOBILIER = 1.7, 1.6, 0.5                                                        # épaisseur prise de part et d'autre du nu des façades
GENRES = ('z-mur', 'z-boutique', 'vcFlat')


def _lin(v): v = v / 255.0; return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
def _srgb(v): v = np.clip(v, 0, 1); return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055) * 255


def _pieces(P, nom):
    """[(points du jeu [n, 3, 3], teinte linéaire par point ou None, feuille, coordonnées, gain)] des façades du voisin."""
    N = {n['nom']: n for n in P.doc['mats']}; F = {}; relief = any(m['nom'].endswith('-boutiques-relief') for m in P.doc['mailles'])      # sinon, le relief des devantures est rangé avec le mobilier
    for m in P.doc['mailles']:
        if m.get('modele') or not m['nom'].startswith(nom + '-') or not m['mat'].startswith(GENRES) or 'mobilier' in m['nom'] and relief: continue
        A, idx = P.maille(m['nom']); idx = idx.reshape(-1, 3); p = A['position'][idx].astype(float); T = np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
        if m['mat'].startswith('vcFlat'): yield T, A['color'][idx][..., :3].astype(float), None, None, None, MOBILIER if 'mobilier' in m['nom'] else DEVANT; continue
        t = next(t for t in P.doc['tex'] if t['nom'] == N[m['mat']]['tex']['map'])
        if t['nom'] not in F: F[t['nom']] = _lin((P.image(t)[..., :3] if t['c'] else np.asarray(Image.open(io.BytesIO(P.octets(t))).convert('RGB'))).astype(float))
        yield T, None, F[t['nom']], A['uv'][idx].astype(float), np.array(N[m['mat']].get('coul') or [1, 1, 1], float), DEVANT


def _vue(pieces, ligne, haut, W, H, dos):
    """Le front `ligne` vu de la rue, en W × H points : clartés linéaires rapportées à celles du mur (`dos` : son gain à l'ombre)."""
    x0, y0, x1, y1 = ligne; L = math.dist((x0, y0), (x1, y1)); t = np.array([x1 - x0, y1 - y0]) / L; n = np.array([t[1], -t[0]]); Z = np.full((H, W), -9.0); im = np.zeros((H, W, 3))
    for T, C, F, U, gain, devant in pieces:
        q = T[..., :2] - (x0, y0); a, d, z = (q @ t) * W / L, q @ n, (1 - T[..., 2] / haut) * H
        for i in np.flatnonzero((a.max(1) > 0) & (a.min(1) < W) & (z.max(1) > 0) & (z.min(1) < H) & (d.max(1) < devant) & (d.min(1) > -DERRIERE)):
            ax, zy = a[i], z[i]; s = (zy[1] - zy[2]) * (ax[0] - ax[2]) + (ax[2] - ax[1]) * (zy[0] - zy[2]); c0, c1, r0, r1 = max(0, int(ax.min())), min(W, int(ax.max()) + 1), max(0, int(zy.min())), min(H, int(zy.max()) + 1)
            if abs(s) < 1e-9 or c1 <= c0 or r1 <= r0: continue
            px, py = np.arange(c0, c1)[None] + 0.5, np.arange(r0, r1)[:, None] + 0.5; u = ((zy[1] - zy[2]) * (px - ax[2]) + (ax[2] - ax[1]) * (py - zy[2])) / s; v = ((zy[2] - zy[0]) * (px - ax[2]) + (ax[0] - ax[2]) * (py - zy[2])) / s; w = 1 - u - v
            e = u * d[i][0] + v * d[i][1] + w * d[i][2]; ok = (np.minimum(np.minimum(u, v), w) >= 0) & (e > Z[r0:r1, c0:c1])
            if not ok.any(): continue
            B = np.stack([u, v, w], -1)[ok]; Z[r0:r1, c0:c1][ok] = e[ok]
            if F is None: k = B @ C[i]
            else: k = np.mod(B @ U[i], 1.0); k = F[np.minimum((k[:, 1] * F.shape[0]).astype(int), F.shape[0] - 1), np.minimum((k[:, 0] * F.shape[1]).astype(int), F.shape[1] - 1)] * gain
            im[r0:r1, c0:c1][ok] = k
    return im / dos


def poser(nom, cle, r):
    """(maillages, textures, matériaux) de la bande du voisin `nom` pour l'annexe `cle`."""
    P = VS.Paquet(nom); pieces = list(_pieces(P, nom)); N = {n['nom']: n for n in P.doc['mats']}; T = {t['nom']: t for t in P.doc['tex']}; l, h, haut, av = r.get('l', 1024), r.get('h', 64), r.get('haut', 4.4), r.get('avance', 0.12)
    longs = [math.dist(q[:2], q[2:]) for q in r['lignes']]; bord = 2; libre = l - 2 * bord * len(longs); feuille = np.zeros((h, l, 3)); base = 'z-boutique-ombre'; att = next(m for m in P.doc['mailles'] if m['mat'] == base)['att']
    m = Maille({k: v[2] for k, v in att.items()}, {'aFen': (0, 0, 0, 0)} if 'aFen' in att else {}); x = 0; SUR = 4; vs = np.array(VERS_SOLEIL[:2]) / math.hypot(*VERS_SOLEIL[:2])
    for q, L in zip(r['lignes'], longs):
        W = int(libre * L / sum(longs)); n = np.array([q[3] - q[1], q[0] - q[2]]) / L; soleil = n @ np.array(VERS_SOLEIL[:2]) > 0.3; dos = np.ones(3) if soleil else np.array(N['z-mur-dos']['coul'])
        im = _vue(pieces, q, haut, W * SUR, h * SUR, dos)[::-1].reshape(h, SUR, W, SUR, 3).mean((1, 3)) * (1.0 if soleil else r.get('ombre', 0.8))
        feuille[:, x:x + W + 2 * bord] = np.pad(im, ((0, 0), (bord, bord), (0, 0)), 'edge'); a, b = (x + bord + 0.5) / l, (x + bord + W - 0.5) / l; c, d = 0.5 / h, 1 - 0.5 / h; x += W + 2 * bord
        # vers le soleil si le front est à l'ombre : la clarté est dans l'image
        e = n if soleil else vs; m.face([(q[0] + n[0] * av, q[1] + n[1] * av, 0.02), (q[2] + n[0] * av, q[3] + n[1] * av, 0.02), (q[2] + n[0] * av, q[3] + n[1] * av, haut), (q[0] + n[0] * av, q[1] + n[1] * av, haut)], (*n, 0), uv=[(a, c), (b, c), (b, d), (a, d)]); m.a['normal'][-12:] = [e[0], 0.0, -e[1]] * 4
    s = io.BytesIO(); Image.fromarray(np.round(_srgb(feuille)).astype(np.uint8)).save(s, 'WEBP', quality=88, method=6); nt = 'bande-' + cle; carte = N[base]['tex']['map']; brut = lambda t: {**{k: v for k, v in t.items() if k != 'o'}, 'data': P.octets(t)}
    tex = [{**{k: v for k, v in T[carte].items() if k != 'o'}, 'nom': nt, 'l': l, 'h': h, 'data': s.getvalue()}] + [brut(T[n]) for n in sorted(set(N[base]['tex'].values()) - {carte})]
    mat = {**N[base], 'nom': 'z-bande', 'coul': [1, 1, 1], 'tex': {k: nt if v == carte else v for k, v in N[base]['tex'].items()}}
    return [dict(nom='loin-%s-bande' % cle, mat='z-bande', m=m)], tex, [mat], Image.fromarray(np.round(_srgb(feuille)).astype(np.uint8))
