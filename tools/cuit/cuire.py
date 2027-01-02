#!/usr/bin/env python3
"""T1444 : lumière cuite hors ligne d'un lieu (essai : rue Royale), posée en jeu par `client/src/cuit.ts` derrière `?cuit`.

Usage : python3 tools/cuit/cuire.py [--rayons 256] [--travail dossier] [--garder]   (demande mitsuba 3.10 et Pillow ; aucun navigateur)

Entrée : le paquet du lieu (`client/public/zones/`), seul. Sortie : `client/public/cuit/royale-v1.txt`, même enveloppe qu'un paquet
(base64 de : taille en u32, puis zlib) ; dedans `CUI1`, la longueur du JSON, le JSON, puis les octets :
  - `murs`  : pour chaque maillage de mur ou de devanture, le numéro de carte (u16) de chaque sommet ; `cartes` donne la place de
    chaque carte dans l'atlas, et le jeu en tire les coordonnées de texture à partir des positions ;
  - `atlas` : WebP, facteur de lumière par canal, rangé en racine carrée (K × t²) ;
  - `sommets` : un octet par sommet de la pierre en relief et du mobilier (128 : inchangé) ;
  - `sol`  : grille d'occlusion du sol (255 : inchangé).

Le soleil direct n'est pas touché : on ne trace que ce que le ciel et les rebonds envoient sur chaque point (le soleil éclaire la scène
tracée, donc ses rebonds comptent, mais pas sa lumière directe sur le point lui-même).
"""
import argparse, base64, io, json, os, struct, time, zlib
import numpy as np
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__)); DEPOT = os.path.join(ICI, '..', '..')
PAQUET = os.path.join(DEPOT, 'client/public/zones/royale-v32.txt')
SORTIE = os.path.join(DEPOT, 'client/public/cuit/royale-v1.txt')

# Lumière du jour du jeu (soleil.ts, decor/ciel.ts) : soleil doré et ciel de l'hémisphère, même unité
SOLEIL = np.array([1, 0.7157, 0.3613]) * 3.5
VERS = np.array([-0.79342, 0.50730, 0.33634]); VERS /= np.linalg.norm(VERS)
HEMI_CIEL, HEMI_SOL = np.array([0.434, 0.578, 0.973]) * 0.5, np.array([0.716, 0.527, 0.279]) * 0.5
PIERRE_SOLEIL = 1.3 * np.array([0.89, 0.9725, 1.11])
# Lumière d'ambiance des murs de jour (soleil.ts `PIERRE_JOUR.mur`) : haut, pied, hauteur
MUR_HAUT, MUR_PIED, MUR_H = np.array([0.5, 0.57, 0.74]), np.array([0.38, 0.43, 0.56]), 11.0
RENVOI = np.array([2.3, 1.95, 1.6])
LUM = np.array([0.2126, 0.7152, 0.0722])
# Ciel clair, soleil à 30° : au sol, il apporte 0,157 fois ce que le soleil envoie de face
CIEL_PART = 0.157
K = 2.0
# Teinte moyenne de la façade à l'ombre après cuisson, par rapport au jeu : réglage de goût. Le tracé donne (0.96, 1, 0.75), qui tire au vert
# une fois passé dans la courbe de tons du jeu (elle a été réglée sur un ciel plus mauve) ; on garde ses écarts d'un point à l'autre, pas sa moyenne.
TEINTE = np.array([1.06, 1.0, 0.9])
LARGEUR, MARGE = 1200, 2


def lire(f):
    """Le paquet d'un lieu : son JSON, ses maillages et ses textures (octets)."""
    d = base64.b64decode(open(f).read()); b = zlib.decompress(d[4:]); lj = int.from_bytes(b[4:8], 'little')
    J = json.loads(b[8:8 + lj]); base = 8 + lj; R = {}
    for m in J['mailles']:
        def prendre(o, octets, c):
            a = np.frombuffer(b, np.uint8, octets, base + o)
            return a.reshape(c, -1).T.copy().reshape(-1) if m.get('plans') else a.copy()
        q = {'mat': m['mat'], 'modele': m.get('modele')}
        for k, (o, n, t) in m['att'].items(): q[k] = prendre(o, 4 * n, 4 * t).view('<f4').reshape(-1, t)
        o, n = m['idx']; s = 4 if m['u32'] else 2
        q['idx'] = prendre(o, s * n, s).view('<u4' if s == 4 else '<u2').reshape(-1, 3).astype(int); R[m['nom']] = q
    T = {t['nom']: (t, b[base + t['o'][0]:base + t['o'][0] + t['o'][1]]) for t in J['tex']}
    return J, R, T


def unir(n, paires):
    """Ensembles de `n` éléments réunis par `paires`."""
    p = list(range(n))
    def r(i):
        while p[i] != i: p[i] = p[p[i]]; i = p[i]
        return i
    for a, b in paires: p[r(a)] = r(b)
    return np.array([r(i) for i in range(n)])


def densite(c, n, nom):
    """Texels par mètre : 8 dans la rue, 3 dans la rue de traverse, loin de l'axe ou au-dessus des toits."""
    if 'boutiques' in nom: return 8.0
    return 8.0 if abs(c[0]) < 30 and abs(n[2]) < 0.5 else 3.0


def cartes_de(R, noms):
    """Une carte par morceau de mur dans un même plan vertical ; les toits et les pans inclinés gardent la lumière du jeu."""
    cartes, de = [], {}
    for nom in noms:
        q = R[nom]; P, N, I = q['position'].astype(float), q['normal'], q['idx']; num = np.zeros(len(P), np.uint16); de[nom] = num
        fn = N[I].mean(1); mur = np.flatnonzero(np.abs(fn[:, 1]) < 0.1); c = P[I]
        cle = np.c_[np.round(fn, 2), np.round((fn * c[:, 0]).sum(1), 1)]
        u, inv = np.unique(cle[mur], axis=0, return_inverse=True); inv = inv.ravel()
        for j in range(len(u)):
            t = mur[inv == j]; n = fn[t[0]] / np.linalg.norm(fn[t[0]]); s = np.array([n[2], 0, -n[0]]); s *= np.sign(s[np.argmax(np.abs(s))])
            S, Y = c[t] @ s, c[t][:, :, 1]; B = np.c_[S.min(1), S.max(1), Y.min(1), Y.max(1)]; o = np.argsort(B[:, 0]); paires = []
            for a in range(len(o)):
                for b in range(a + 1, len(o)):
                    i, k = o[a], o[b]
                    if B[k, 0] > B[i, 1] + 0.05: break
                    if B[k, 2] <= B[i, 3] + 0.05 and B[i, 2] <= B[k, 3] + 0.05: paires.append((i, k))
            g = unir(len(t), paires)
            for r in np.unique(g):
                tt = t[g == r]; b = B[g == r]; s0, s1, y0, y1 = b[:, 0].min(), b[:, 1].max(), b[:, 2].min(), b[:, 3].max()
                if y1 > 27: continue
                d = min(densite(c[tt].reshape(-1, 3).mean(0), n, nom), (LARGEUR - 2 * MARGE - 2) / max(s1 - s0, 0.1))
                l, h = max(2, int(np.ceil((s1 - s0) * d)) + 1), max(2, int(np.ceil((y1 - y0) * d)) + 1)
                cartes.append(dict(nom=nom, tri=tt, n=n, s=s, d=d, s0=s0, y0=y0, k=float((c[tt[0], 0] @ n)), l=l, h=h)); num[I[tt].ravel()] = len(cartes)
    # rangées, de la plus haute à la plus basse
    x = y = haut = 0; y = 6
    for c in sorted(cartes, key=lambda c: -c['h']):
        L, H = c['l'] + 2 * MARGE, c['h'] + 2 * MARGE
        if x + L > LARGEUR: y += haut; x = haut = 0
        c['x'], c['y'] = x + MARGE, y + MARGE; x += L; haut = max(haut, H)
    return cartes, de, int(np.ceil((y + haut) / 4) * 4)


def texels(R, cartes, H):
    """Point et normale de chaque texel posé sur un triangle ; rend aussi le masque."""
    ou, P, N, M = [], [], [], []
    for num, c in enumerate(cartes):
        q = R[c['nom']]; T = q['position'][q['idx'][c['tri']]].astype(float); gs = (np.arange(c['l']) / c['d'] + c['s0']); gy = np.arange(c['h']) / c['d'] + c['y0']
        vu = np.zeros((c['h'], c['l']), bool); e = 0.51 / c['d']
        for t in T:
            a, b = t @ c['s'], t[:, 1]; i0, i1 = np.searchsorted(gs, [a.min() - e, a.max() + e]); j0, j1 = np.searchsorted(gy, [b.min() - e, b.max() + e])
            if i1 <= i0 or j1 <= j0: continue
            X, Y = np.meshgrid(gs[i0:i1], gy[j0:j1]); ok = np.ones(X.shape, bool); aire = (a[1] - a[0]) * (b[2] - b[0]) - (a[2] - a[0]) * (b[1] - b[0])
            for k in range(3):
                m = (k + 1) % 3; L = np.hypot(a[m] - a[k], b[m] - b[k]) or 1
                ok &= np.sign(aire) * ((a[m] - a[k]) * (Y - b[k]) - (b[m] - b[k]) * (X - a[k])) / L >= -e
            vu[j0:j1, i0:i1] |= ok
        j, i = np.nonzero(vu); ou.append(np.c_[j + c['y'], i + c['x']])
        # le bord d'une carte se trace 4 cm en dedans : au ras d'un angle, le rayon partirait de dans le mur voisin
        ss = np.clip(gs[i], c['s0'] + 0.04, max(c['s0'] + 0.04, c['s0'] + (c['l'] - 1) / c['d'] - 0.04)); yy = np.maximum(gy[j], c['y0'] + 0.04)
        P.append(ss[:, None] * c['s'] + yy[:, None] * [0, 1, 0] + c['k'] * c['n']); N.append(np.tile(c['n'], (len(i), 1))); M.append(np.full(len(i), num))
    return np.vstack(ou), np.vstack(P), np.vstack(N), np.concatenate(M)


# ---------- la scène à tracer
def image(T, nom):
    t, o = T[nom]; return Image.open(io.BytesIO(o)).convert('RGB') if t['type'] else Image.fromarray(np.frombuffer(o, np.uint8).reshape(t['h'], t['l'], -1)[:, :, 0])


def scene(mi, R, T, dossier):
    V = mi.ScalarTransform4f; S = {'type': 'scene', 'integrator': {'type': 'path', 'max_depth': 7}}
    def maille(cle, P, F, bsdf, uv=None, coul=None):
        cols, props = [P.astype('<f4')], ['x', 'y', 'z']
        if uv is not None: cols.append(uv.astype('<f4')); props += ['u', 'v']
        if coul is not None: cols.append(coul.astype('<f4')); props += ['r', 'g', 'b']
        f = os.path.join(dossier, cle + '.ply'); a = np.zeros(len(F), dtype=[('n', 'u1'), ('i', '<i4', 3)]); a['n'] = 3; a['i'] = F
        with open(f, 'wb') as h:
            h.write(('ply\nformat binary_little_endian 1.0\nelement vertex %d\n' % len(P) + ''.join('property float %s\n' % p for p in props) + 'element face %d\nproperty list uchar int vertex_indices\nend_header\n' % len(F)).encode())
            h.write(np.hstack(cols).astype('<f4').tobytes()); h.write(a.tobytes())
        S[cle] = {'type': 'ply', 'filename': f, 'face_normals': True, 'bsdf': bsdf}
    def fichier(nom):
        f = os.path.join(dossier, nom + '.png'); image(T, nom).convert('RGB').save(f); return f
    deux = lambda r: {'type': 'twosided', 'material': {'type': 'diffuse', 'reflectance': r}}
    for nom, q in R.items():
        if q['modele'] or 'verre' in nom or nom.startswith('porte'): continue
        P, N, I, mat = q['position'], q['normal'], q['idx'], q['mat']
        if mat in ('z-sol', 'z-bordure', 'z-peinture'):
            # vraie teinte du sol : la luminance de sa carte, et la chaleur moyenne de sa chrominance
            uv = np.c_[(P[:, 0] + 106.5) / 213.0, (-P[:, 2] + 172.0) / 344.0] if mat != 'z-sol' else q['uv']
            maille(nom, P, I, deux({'type': 'bitmap', 'filename': fichier('sol')}), uv) if mat == 'z-sol' else maille(nom, P, I, deux({'type': 'rgb', 'value': [0.34, 0.32, 0.28] if mat == 'z-bordure' else [0.6, 0.6, 0.57]}))
        elif mat == 'z-feuilles': maille(nom, P, I, {'type': 'mask', 'opacity': 0.55, 'nested': deux({'type': 'rgb', 'value': [0.09, 0.16, 0.04]})})
        elif 'color' in q:
            # la pierre à l'ombre porte déjà le renvoi peint du jeu dans ses couleurs : on le retire pour retrouver la matière
            c = q['color'][:, :3] / np.where((N @ VERS < 0.02)[:, None], RENVOI, 1); maille(nom, P, I, deux({'type': 'mesh_attribute', 'name': 'vertex_color'}), coul=np.clip(c, 0.02, 0.8))
        else:
            t = 'boutiques' if 'boutique' in mat else 'eglise' if 'eglise' in mat else 'facade'; maille(nom, P, I, deux({'type': 'bitmap', 'filename': fichier(t), 'wrap_mode': 'repeat'}), q['uv'])
    # les deux palais de la place qui ferment la rue au sud (hors du paquet), et la ville autour
    for i, x in enumerate((-52.35, 52.35)):
        S[f'palais{i}'] = {'type': 'cube', 'to_world': V().translate([x, 9.8, -184.8]).scale([41.65, 9.8, 10.2]), 'bsdf': deux({'type': 'rgb', 'value': [0.6, 0.55, 0.46]})}
    S['plan'] = {'type': 'rectangle', 'to_world': V().translate([0, -0.06, -300]).rotate([1, 0, 0], -90).scale(1500), 'bsdf': deux({'type': 'rgb', 'value': [0.24, 0.225, 0.2]})}
    S['soleil'] = {'type': 'directional', 'direction': [float(-v) for v in VERS], 'irradiance': {'type': 'rgb', 'value': [float(v) for v in SOLEIL]}}
    ciel = {'type': 'sunsky', 'sun_scale': 0.0, 'turbidity': 3.0, 'sun_direction': [float(v) for v in VERS]}
    # au sol, sans rien autour : la mesure de sa lumière, pour le caler sur CIEL_PART
    E, _ = tracer(mi, mi.load_dict({'type': 'scene', 'ciel': ciel}), np.zeros((1, 3)), np.array([[0, 1.0, 0]]), 1 << 18)
    k = CIEL_PART * (SOLEIL @ LUM) / (E[0] @ LUM); ciel['sky_scale'] = float(k); print('ciel, éclairement au sol', E[0] * k, 'jeu', HEMI_CIEL, flush=True)
    S['ciel'] = ciel; return mi.load_dict(S)


def tracer(mi, sc, P, N, rayons, lot=1 << 22):
    """Éclairement reçu en chaque point hors soleil direct (moyenne en cosinus), et part de rayons qui butent à moins de 3 cm (point enfoui)."""
    import drjit as dr
    par = max(1, lot // rayons); E, D = [], []; integ = mi.load_dict({'type': 'path', 'max_depth': 7})
    for a in range(0, len(P), par):
        p, n = P[a:a + par], N[a:a + par]; m = len(p); sa = mi.load_dict({'type': 'independent', 'sample_count': 1}); sa.seed(a + 7, m * rayons)
        i = dr.repeat(dr.arange(mi.UInt32, m), rayons); g = lambda A: mi.Vector3f(*[dr.gather(mi.Float, mi.Float(A[:, c].astype(np.float32).copy()), i) for c in range(3)])
        nn = g(n); o = g(p + n * 0.012); d = mi.Frame3f(nn).to_world(mi.warp.square_to_cosine_hemisphere(sa.next_2d()))
        r = mi.Ray3f(mi.Point3f(o), d); L = integ.sample(sc, sa, r)[0]
        pres = dr.select(sc.ray_intersect_preliminary(mi.Ray3f(mi.Point3f(o), d)).t < 0.03, 1.0, 0.0)
        som = lambda v: np.array(dr.block_reduce(dr.ReduceOp.Add, v, rayons)) / rayons
        E.append(np.stack([som(dr.minimum(c, 30.0)) for c in (L.x, L.y, L.z)], 1)); D.append(som(pres))
    return np.vstack(E), np.concatenate(D)


def dessus(mi, sc, P, N):
    """Hauteur de la première saillie au-dessus de chaque point, 12 cm devant le mur (99 : rien)."""
    p = P + N * 0.12; r = mi.Ray3f(mi.Point3f(*[mi.Float(p[:, c].astype(np.float32).copy()) for c in range(3)]), mi.Vector3f(0, 1, 0))
    return np.minimum(np.array(sc.ray_intersect_preliminary(r).t), 99)


def lisser(A, M, s):
    """Flou gaussien qui ignore les texels hors masque, et les remplit de proche en proche."""
    r = int(np.ceil(2.5 * s)); g = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); ligne = lambda v: np.convolve(v, g, 'full')[r:-r]
    f = lambda X: np.apply_along_axis(ligne, 1, np.apply_along_axis(ligne, 0, X)); w = f(M.astype(float))
    return np.where(w[..., None] > 1e-6, np.stack([f(A[..., c] * M) for c in range(A.shape[2])], 2) / np.maximum(w, 1e-6)[..., None], 0), w > 1e-6


def bruit(x, pas, graine):
    """Bruit lisse à une dimension, de 0 à 1."""
    r = np.random.RandomState(graine).rand(4096); u = x / pas; i = np.floor(u).astype(int); f = u - i; f = f * f * (3 - 2 * f); return r[i % 4096] * (1 - f) + r[(i + 1) % 4096] * f


def salete(s, y, h, occ, boutique):
    """Ce que la pierre garde de sa lumière : suie et coulures sous les saillies, éclaboussures au pied, crasse des recoins."""
    b = bruit(s, 0.9, 1) * 0.6 + bruit(s, 0.23, 2) * 0.4; fil = np.clip((bruit(s, 0.19, 3) * 0.65 + bruit(s, 1.7, 4) * 0.35 - 0.52) / 0.2, 0, 1)
    suie = np.exp(-h / (0.25 + 0.5 * b)) * 0.42; coule = fil * np.exp(-h / (0.8 + 2.2 * bruit(s, 0.6, 5))) * (h < 8) * 0.45
    pied = np.clip(1 - y / (0.35 + 0.75 * b), 0, 1) ** 1.3 * 0.5 * (1 - 0.6 * boutique)
    return (1 - suie) * (1 - coule * (1 - 0.5 * boutique)) * (1 - pied) * (1 - 0.16 * np.clip(1 - occ, 0, 1))


def composer(R, cartes, H, D):
    """Du tracé (`D`, dossier de travail) aux facteurs que le jeu multiplie : atlas des murs, octets des sommets, grille du sol."""
    m = np.load(os.path.join(D, 'murs.npz')); ou, P, N, E, qui, h = (m[k] for k in ('ou', 'P', 'N', 'E', 'qui', 'h'))
    # ce que le jeu envoie déjà, sans la couleur du matériau
    f = np.clip(1 - P[:, 1] / MUR_H, 0, 1)[:, None] ** 2; G = (HEMI_SOL + (HEMI_CIEL - HEMI_SOL) * (0.5 + 0.5 * N[:, 1:2])) * (MUR_HAUT + (MUR_PIED - MUR_HAUT) * f)
    bon = (m['pris'] < 0.3) & (E @ LUM > 0.012); mat = np.array([R[c['nom']]['mat'] for c in cartes])[qui]
    dos = np.char.find(mat.astype(str), 'dos') >= 0; dos |= mat == 'z-boutique-ombre'; ombre = np.char.startswith(mat.astype(str), 'z-mur-ombre')
    # l'exposition du propriétaire reste : la façade à l'ombre de la rue, au-dessus des boutiques, garde sa luminance médiane
    ref = bon & dos & (np.abs(P[:, 0]) < 15) & (P[:, 1] > 4); phys = np.median((E[ref] @ LUM) / ((G[ref] * RENVOI) @ LUM)); calage = 1 / phys
    brute = np.median(E[ref], 0) / np.median(G[ref] * RENVOI, 0); brute /= brute[1]; virage = TEINTE / brute; print('teinte tracée / jeu', brute.round(2))
    print(f'façade à l\'ombre : lumière tracée / lumière du jeu (renvoi peint compris) = {phys:.2f} ; calage × {calage:.2f}')
    face = np.maximum(N @ VERS, 0)[:, None] * SOLEIL * PIERRE_SOLEIL; M = (face + E) / (face + G)
    M[dos] = E[dos] * calage * virage / (G[dos] * RENVOI)
    if ombre.any(): M[ombre] = E[ombre] / np.median(E[ombre & bon], 0)
    M = np.minimum(M, 1.5)
    # une image, lissée carte par carte pour que la lumière ne passe pas d'un mur à l'autre
    atlas = np.ones((H, LARGEUR, 3)); occ = np.clip((E @ LUM) / np.median(E[ref] @ LUM), 0, 1)
    dedans = lambda A, c: A[c['y']:c['y'] + c['h'], c['x']:c['x'] + c['l']]
    for k, c in enumerate(cartes):
        q = qui == k
        if not q.any(): continue
        sj, si = ou[q, 0] - c['y'] + MARGE, ou[q, 1] - c['x'] + MARGE; A = np.zeros((c['h'] + 2 * MARGE, c['l'] + 2 * MARGE, 3)); B = np.zeros(A.shape[:2], bool); S = np.ones(A.shape[:2])
        v = bon[q]; A[sj[v], si[v]] = M[q][v]; B[sj[v], si[v]] = True
        if not B.any(): A[:] = 0.6
        else:
            X, W = lisser(A, B, 0.8)
            while not W.all(): Y, W2 = lisser(X, W, 2.0); X = np.where(W[..., None], X, Y); W = W2
            A = X
        s = P[q] @ c['s'] + 31.7 * k; S[sj, si] = salete(s, P[q][:, 1], h[q], occ[q], float('boutiques' in c['nom']))
        S = np.pad(S[MARGE:-MARGE, MARGE:-MARGE], MARGE, 'edge'); atlas[c['y'] - MARGE:c['y'] + c['h'] + MARGE, c['x'] - MARGE:c['x'] + c['l'] + MARGE] = A * S[..., None]
    t = np.round(np.sqrt(np.clip(atlas, 0, K) / K) * 255).astype(np.uint8)
    sommets = {}
    for nom in ('royale-pierre', 'royale-mobilier'):
        q = np.load(os.path.join(D, nom + '.npz')); n, e = q['n'], q['E'] @ LUM; nl = n @ VERS; faux = (q['pris'] > 0.5) | (e < 0.006); r = np.ones(len(e))
        # relatif à sa classe d'orientation : le relief peint du jeu (dessus, dessous, ombre) garde son niveau moyen
        for cl, force in ((n[:, 1] > 0.7, 0.5), (n[:, 1] < -0.7, 0.8), ((np.abs(n[:, 1]) <= 0.7) & (nl < 0.02), 0.9), ((np.abs(n[:, 1]) <= 0.7) & (nl >= 0.02), 0.35)):
            r[cl] = np.clip(e[cl] / np.median(e[cl & ~faux]), 0.2, 1.5) ** force
        I = R[nom]['idx']; w = np.zeros(len(e)); a = np.zeros(len(e)); v = np.where(faux, 0, r)[I].sum(1); c = (~faux)[I].sum(1)
        for k in range(3): np.add.at(a, I[:, k], v); np.add.at(w, I[:, k], c)
        r = np.where(faux, np.where(w > 0, a / np.maximum(w, 1), 1), r); sommets[nom] = np.round(np.clip(r, 0.35, 1.12) * 128).astype(np.uint8)
        print(nom, 'enfouis', int(faux.sum()), 'facteur p5/50/95', np.percentile(r, [5, 50, 95]).round(2))
    s = np.load(os.path.join(D, 'sol.npz')); e = (s['E'] @ LUM).reshape(s['forme']); ax = np.abs(np.arange(-24, 24.01, 0.4)) < 8; milieu = np.convolve(np.pad(e[:, ax].mean(1), 20, 'edge'), np.ones(41) / 41, 'valid')
    A = lisser(np.clip(e / milieu[:, None], 0.3, 1)[..., None], np.ones(e.shape, bool), 0.7)[0][..., 0]
    # fondu aux deux bouts de la rue, où le sol du voisin n'est pas cuit
    z = np.arange(len(e)) * 0.4; A = 1 - (1 - A) * np.clip(np.minimum(z - 2, z[-1] - z) / 8, 0, 1)[:, None]
    return t, sommets, (np.round(np.clip(A, 0, 1) * 31) * 255 / 31).round().astype(np.uint8)


def emballer(cartes, de, H, atlas, sommets, sol, qualite=78):
    w = io.BytesIO(); Image.fromarray(atlas).save(w, 'webp', quality=qualite, method=6); o = b''; J = {'lieu': 'royale', 'k': K, 'l': LARGEUR, 'h': H, 'murs': {}, 'sommets': {}}
    def ajoute(b):
        nonlocal o
        o += b'\0' * (-len(o) % 4); r = [len(o), len(b)]; o += b; return r
    J['cartes'] = [round(float(v), 4) for c in cartes for v in (c['s'][0], c['s'][2], c['d'], c['x'] + 0.5 - c['s0'] * c['d'], c['y'] + 0.5 - c['y0'] * c['d'])]
    for n, v in de.items(): J['murs'][n] = ajoute(v.astype('<u2').tobytes())
    for n, v in sommets.items(): J['sommets'][n] = ajoute(v.tobytes())
    J['sol'] = {'x': -24, 'z': -442, 'pas': 0.4, 'l': sol.shape[1], 'h': sol.shape[0], 'o': ajoute(sol.tobytes())}; J['atlas'] = ajoute(w.getvalue()); j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    b = b'CUI1' + struct.pack('<I', len(j)) + j + o; os.makedirs(os.path.dirname(SORTIE), exist_ok=True); r = base64.b64encode(struct.pack('<I', len(b)) + zlib.compress(b, 9)); open(SORTIE, 'wb').write(r)
    z = lambda v: len(zlib.compress(v, 9)); print(f'{SORTIE} : {len(r)} octets ; atlas {len(w.getvalue())}, cartes {z(j)}, numéros {z(b"".join(v.tobytes() for v in de.values()))}, sommets {z(b"".join(v.tobytes() for v in sommets.values()))}, sol {z(sol.tobytes())} (comprimés, avant base64)')


def tracer_tout(mi, R, T, cartes, H, rayons, D):
    t0 = time.time(); sc = scene(mi, R, T, D); ou, P, N, qui = texels(R, cartes, H); print(f'{len(cartes)} cartes, atlas {LARGEUR} × {H}, {len(P)} texels ({100 * len(P) / LARGEUR / H:.0f} %)', flush=True)
    garde = lambda nom, **k: np.savez(os.path.join(D, nom + '.npz'), **k)
    E, pris = tracer(mi, sc, P, N, rayons); garde('murs', ou=ou, P=P, N=N, qui=qui, E=E, pris=pris, h=dessus(mi, sc, P, N)); total = len(P)
    for nom in ('royale-pierre', 'royale-mobilier'):
        # chaque sommet se trace un peu vers le milieu de ses faces : dans l'angle même, il serait noir
        q = R[nom]; p, I = q['position'].astype(float), q['idx']; c = p[I]; f = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); n, v, nb = np.zeros_like(p), np.zeros_like(p), np.zeros(len(p))
        for k in range(3): np.add.at(n, I[:, k], f); np.add.at(v, I[:, k], c.mean(1)); np.add.at(nb, I[:, k], 1)
        n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; v = v / np.maximum(nb, 1)[:, None] - p; L = np.linalg.norm(v, axis=1); v *= (np.minimum(0.12, 0.25 * L) / np.maximum(L, 1e-6))[:, None]
        E, pris = tracer(mi, sc, p + v, n, rayons); garde(nom, n=n, E=E, pris=pris); total += len(p)
    # sol : la rue, une valeur tous les 40 cm
    x, z = np.meshgrid(np.arange(-24, 24.01, 0.4), np.arange(-442, -196, 0.4)); p = np.c_[x.ravel(), np.full(x.size, 3.0), z.ravel()]
    r = mi.Ray3f(mi.Point3f(*[mi.Float(p[:, c].astype(np.float32).copy()) for c in range(3)]), mi.Vector3f(0, -1, 0)); p[:, 1] -= np.minimum(np.array(sc.ray_intersect_preliminary(r).t), 3.0)
    E, pris = tracer(mi, sc, p, np.tile([0, 1.0, 0], (len(p), 1)), rayons); garde('sol', E=E, pris=pris, forme=x.shape); total += len(p)
    print(f'{total * rayons / 1e6:.0f} M de chemins ; {time.time() - t0:.0f} s de tracé', flush=True)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--rayons', type=int, default=256); ap.add_argument('--travail', default='/tmp/t1444-cuire', help='fichiers intermédiaires'); ap.add_argument('--garder', action='store_true', help='reprend le tracé déjà fait'); a = ap.parse_args()
    J, R, T = lire(PAQUET); noms = [n for n in R if n.startswith('royale-murs') or n in ('royale-boutiques-ombre', 'royale-boutiques-soleil')]; cartes, de, H = cartes_de(R, noms)
    if not a.garder:
        import mitsuba as mi
        mi.set_variant('llvm_ad_rgb'); os.makedirs(a.travail, exist_ok=True); tracer_tout(mi, R, T, cartes, H, a.rayons, a.travail)
    atlas, sommets, sol = composer(R, cartes, H, a.travail); Image.fromarray(atlas).save(os.path.join(a.travail, 'atlas.png')); emballer(cartes, de, H, atlas, sommets, sol)


if __name__ == '__main__': main()
