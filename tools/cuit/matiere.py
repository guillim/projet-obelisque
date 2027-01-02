#!/usr/bin/env python3
"""T1468 (essai) : « photographie » hors ligne de 40 m de la rue Royale, lus derrière `?matiere` (client/src/cuit-matiere.ts).

  python3 tools/cuit/matiere.py [--rayons 64] [--travail <dossier>] [--garder]

Chaque façade est photographiée de face, au travers du vrai maillage du paquet : un rayon par point donne la surface touchée, son
retrait et sa couleur. Une géométrie changée (le relief de T1467) se photographie donc avec la même commande. Sur la pierre on pose la
matière (blocs, joints, trous, arêtes, coulures sous ce qui dépasse vraiment, pied noirci), puis la lumière tracée par Mitsuba et les
ombres courtes des saillies. Tout est tiré de bruits calculés ici : aucune photo, aucune ressource extérieure.

Sorties (client/public/cuit/) :
  royale-matiere-v1-mur.webp  rangée 0 en bas : ombre (bas), soleil (bas), puis les deux hauts côte à côte ; RVB = racine(couleur / K),
                              A = 255 sur la pierre, 0 ailleurs (fenêtres, portes : le jeu garde les siennes)
  royale-matiere-v1-sol.webp  rangée 0 au sud, colonne 0 à l'ouest : R = racine(facteur / 2), V = B = rugosité"""
import argparse, io, os, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cuire as c

SORTIE = os.path.join(c.DEPOT, 'client/public/cuit')
# Le tronçon : 2048 points de 2 cm le long de la rue, centrés sur 245-285 ; mêmes nombres que cuit-matiere.ts
U0, PAS, L = 244.52, 0.02, 2048
# Le bas des façades à 2 cm (jusque sous le bandeau), le haut à 4 cm ; MARGE : rangées répétées entre les images, pour les mipmaps
COUPE, HAUT, NB, NH, MARGE = 6.56, 16.04, 328, 237, 8
K, KSOL = 3.0, 2.0
# Plans des deux murs (x), le sol d'un pied de mur à l'autre
PLANS, X0, LS = {-1: 13.9, 1: 14.4}, -14.4, 1440
# Longueur des ombres portées gardées : les saillies de la façade elle-même. L'immeuble d'en face n'ombre pas (choix de T1444, B1824)
PORTEE = 5.0
# Pierre de taille de Paris propre, et sa suie
PIERRE, SUIE, LAVEE = np.array([0.56, 0.475, 0.345]), np.array([0.085, 0.078, 0.07]), np.array([0.68, 0.61, 0.49])
RNG = np.random.RandomState


def champ(h, l, pv, pu, graine):
    """Bruit lisse à deux dimensions, de 0 à 1 : une valeur au hasard tous les `pv` × `pu` points."""
    g = RNG(graine).rand(int(h / pv) + 4, int(l / pu) + 4).astype(np.float32)
    im = Image.fromarray(g).resize((int(g.shape[1] * pu), int(g.shape[0] * pv)), Image.BICUBIC); return np.clip(np.asarray(im)[int(pv):int(pv) + h, int(pu):int(pu) + l], 0, 1)


def fractal(h, l, pas, graine, n=4, etire=1.0):
    """Somme d'octaves, centrée, d'écart type proche de 1."""
    s = sum(0.6 ** k * (champ(h, l, max(pas * etire / 2 ** k, 1), max(pas / 2 ** k, 1), graine + k) - 0.5) for k in range(n)); return s / s.std()


def flou(A, s):
    r = int(np.ceil(2.5 * s)); g = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); g /= g.sum(); A = np.pad(A, r, 'edge')
    A = np.apply_along_axis(lambda v: np.convolve(v, g, 'valid'), 0, A); return np.apply_along_axis(lambda v: np.convolve(v, g, 'valid'), 1, A)


doux = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
melange = lambda A, B, t: A + (B - A) * t[..., None]


def photographier(mi, R, T, D, cote):
    """Un rayon par point, perpendiculaire à la façade : retrait (m depuis le mur), normale, couleur du jeu et masque de la pierre."""
    h = int(round(HAUT / PAS)); z = -(U0 + (np.arange(L) + 0.5) * PAS); Z, Y = np.meshgrid(z, (np.arange(h) + 0.5) * PAS); n = Z.size
    O = np.c_[np.full(n, 12.3 * cote), Y.ravel(), Z.ravel()]; t = np.full(n, 50.0); N = np.tile([-float(cote), 0, 0], (n, 1)); A = np.zeros((n, 3)); pierre = np.zeros(n, bool)
    g = lambda M: mi.Point3f(*[mi.Float(M[:, k].astype(np.float32).copy()) for k in range(3)])
    brut = lambda nom: np.frombuffer(T[nom][1], np.uint8).reshape(T[nom][0]['h'], T[nom][0]['l'], -1)
    facade, masque = (np.asarray(c.image(T, 'facade')) / 255.0) ** 2.2, brut('facade-m')[..., 1] / 255.0
    lire = lambda im, uv: im[(uv[:, 1] % 1 * im.shape[0]).astype(int) % im.shape[0], (uv[:, 0] % 1 * im.shape[1]).astype(int) % im.shape[1]]
    for nom, q in R.items():
        f = os.path.join(D, nom + '.ply')
        if not (nom.startswith('royale-murs') or nom == 'royale-pierre' or nom.startswith('royale-boutiques') and 'verre' not in nom) or not os.path.exists(f): continue
        sc = mi.load_dict({'type': 'scene', 'm': {'type': 'ply', 'filename': f, 'face_normals': True}}); r = sc.ray_intersect_preliminary(mi.Ray3f(g(O), mi.Vector3f(float(cote), 0, 0)))
        d, tri, a, b = np.array(r.t), np.array(r.prim_index), np.array(r.prim_uv.x), np.array(r.prim_uv.y); ok = d < t - 1e-4
        if not ok.any(): continue
        I = q['idx'][tri[ok]]; w = np.c_[1 - a[ok] - b[ok], a[ok], b[ok]][..., None]; t[ok] = d[ok]; P = q['position'][I]; m = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); m /= np.maximum(np.linalg.norm(m, axis=1), 1e-9)[:, None]; N[ok] = m * -np.sign(m[:, :1] * cote + 1e-9)
        if 'color' in q: A[ok] = (q['color'][I, :3] * w).sum(1); pierre[ok] = A[ok].min(1) > 0.12
        elif 'murs' in nom:
            uv = (q['uv'][I] * w).sum(1); A[ok] = lire(facade, uv); rvb = A[ok]
            # la pierre : mate dans la carte des matières, chaude (rideaux et gouttières sont gris), ni vitre ni encadrement peint
            pierre[ok] = (lire(masque, uv) > 0.8) & (rvb[:, 0] > 1.13 * rvb[:, 2]) & (rvb @ c.LUM > 0.05) & (t[ok] + 12.3 - PLANS[cote] < 0.12)
        else: pierre[ok] = False
    return {'t': (t + 12.3 - PLANS[cote]).reshape(h, L), 'N': N.reshape(h, L, 3), 'A': A.reshape(h, L, 3), 'pierre': pierre.reshape(h, L)}


def nettoyer(M):
    """Masque de la pierre : bouche les joints sombres de la texture, retire les points isolés, et rend ses bords droits aux fenêtres."""
    M = flou((flou(M.astype(float), 2.5) > 0.5) | M, 1.5) > 0.55; h, l = M.shape; vu = M.copy(); M = M.copy()
    for j0, i0 in np.argwhere(~M[::9, ::9]) * 9:
        if vu[j0, i0]: continue
        pile, pts = [(j0, i0)], []; vu[j0, i0] = True
        while pile:
            j, i = pile.pop(); pts.append((j, i))
            for a, b in ((j + 1, i), (j - 1, i), (j, i + 1), (j, i - 1)):
                if 0 <= a < h and 0 <= b < l and not vu[a, b]: vu[a, b] = True; pile.append((a, b))
        # une ouverture rectangulaire, à un côté près : les bornes que la plupart de ses rangées partagent
        p = np.array(pts); j = np.unique(p[:, 0]); g = np.array([[p[p[:, 0] == v, 1].min(), p[p[:, 0] == v, 1].max()] for v in j]) if len(p) < 60000 else None
        if g is None or len(p) < 150: continue
        a, b = int(np.median(g[:, 0])), int(np.median(g[:, 1])); w = np.median(g[:, 1] - g[:, 0]); bon = j[(g[:, 1] - g[:, 0]) > 0.8 * w]; aire = (b - a + 1) * (bon.max() - bon.min() + 1)
        if 0.85 < len(p) / aire < 1.15: M[p[:, 0], p[:, 1]] = True; M[bon.min():bon.max() + 1, a:b + 1] = False
    return M


def eclairer(mi, sc, seuls, F, cote, rayons):
    """Ce que reçoit chaque point : ciel et rebonds (tracés un point sur deux, lissés), soleil avec l'ombre des saillies de la façade."""
    h, l = F['t'].shape; y, z = (np.arange(h) + 0.5) * PAS, -(U0 + (np.arange(l) + 0.5) * PAS); Z, Y = np.meshgrid(z, y); P = np.stack([cote * (F['t'] + PLANS[cote]), Y, Z], -1)
    M, N = F['M'][::2, ::2], F['N'][::2, ::2]; E = np.zeros(M.shape + (3,)); bon = np.zeros(M.shape, bool); e, pris = c.tracer(mi, sc, P[::2, ::2][M], N[M], rayons)
    E[M] = e; bon[M] = (pris < 0.3) & (e @ c.LUM > 0.01)
    # lissage qui s'arrête aux changements de retrait : l'ombre d'un appui ne bave pas sur son nez
    ret = F['t'][::2, ::2]; S, W = np.zeros_like(E), np.zeros(M.shape)
    for dv in range(-3, 4):
        for du in range(-3, 4):
            r = lambda X: np.roll(X, (dv, du), (0, 1)); w = np.exp(-(du * du + dv * dv) / 5.0) * r(bon) * (np.abs(r(ret) - ret) < 0.04); S += r(E) * w[..., None]; W += w
    vu = W > 0.2; E = np.where(vu[..., None], S / np.maximum(W, 1e-6)[..., None], 0)
    while not vu.all():
        X, W2 = c.lisser(E, vu, 2.0); E = np.where(vu[..., None], E, X); vu = W2
        if not W2.any(): break
    im = np.stack([np.asarray(Image.fromarray(E[..., k].astype(np.float32)).resize((l, h), Image.BILINEAR)) for k in range(3)], -1)
    dot = np.clip(F['N'] @ c.VERS, 0, None); q = F['M'] & (dot > 0.02); som = np.zeros((h, l)); rn = RNG(3)
    if q.any():
        p = P[q] + F['N'][q] * 0.004; n = len(p); v = np.zeros(n)
        for _ in range(12):
            d = c.VERS + rn.normal(0, 0.012, (n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]; g = lambda A, T3: T3(*[mi.Float(A[:, k].astype(np.float32).copy()) for k in range(3)])
            v += np.array(seuls.ray_intersect_preliminary(mi.Ray3f(g(p, mi.Point3f), g(d, mi.Vector3f))).t) > PORTEE
        som[q] = v / 12
    return im, dot * som


def blocs(h, l, cote, t):
    """Appareil : assises de 32 à 46 cm, blocs de 0,7 à 1,5 m en quinconce. Rend le numéro du bloc, et la distance aux joints."""
    rn = RNG(40 + cote); y, x = (np.arange(h) + 0.5) * PAS, (np.arange(l) + 0.5) * PAS; bas = [0.0]
    while bas[-1] < HAUT + 1: bas.append(bas[-1] + (0.5 if bas[-1] < COUPE - 0.3 else rn.choice([0.34, 0.38, 0.42])))
    bas = np.array(bas); ass = np.searchsorted(bas, y, 'right') - 1; dj = np.minimum(y - bas[ass], bas[ass + 1] - y); num, du = np.zeros((h, l), int), np.zeros((h, l))
    for a in np.unique(ass):
        b = np.cumsum(np.r_[-rn.uniform(0, 1), rn.uniform(0.7, 1.5, 70)]); i = np.searchsorted(b, x, 'right') - 1; num[ass == a] = i + 100 * a; du[ass == a] = np.minimum(x - b[i], b[i + 1] - x)
    # ce qui dépasse (appuis, bandeaux, encadrements) est d'une autre pierre, sans assises
    nez = t < -0.03; num = np.where(nez, 9000 + (x[None] / 1.4).astype(int), num); du = np.where(nez, np.abs((x[None] / 1.4) % 1 - 0.5) * -1.4 + 0.7, du); return num, np.broadcast_to(dj[:, None], (h, l)), du, nez


def coulures(F, graine):
    """Salissure qui descend sous tout ce qui dépasse, colonne par colonne ; et pierre lavée là où la pluie arrive sans obstacle."""
    t, M = F['t'], F['M']; h, l = t.shape; col = lambda p, s: champ(1, l, 1, p, graine + s)[0]
    fil = np.clip((0.5 * col(5, 1) + 0.3 * col(14, 2) + 0.2 * col(60, 3) - 0.42) / 0.25, 0, 1); large = np.clip((col(28, 4) - 0.35) / 0.4, 0, 1)
    long, court = 0.35 + 2.6 * col(18, 5) ** 2, 0.12 + 0.3 * col(40, 6); S, C = np.zeros((h, l)), np.zeros((h, l)); s = np.zeros(l); k = np.zeros(l)
    for j in range(h - 2, -1, -1):
        # une arête : la surface recule d'au moins 4 cm quand on descend
        d = t[j] - t[j + 1]; arete = np.clip((d - 0.04) / 0.12, 0, 1) * (t[j + 1] < 5); bout = flou((arete > 0)[None].astype(float), 5)[0]; bout = np.where(arete > 0, 1 + 1.2 * (bout < 0.85), 0)
        s = np.maximum(s * np.exp(-PAS / long), np.minimum(arete * bout, 1.6) * (0.25 * large + 0.9 * fil)); k = np.maximum(k * np.exp(-PAS / court), arete); S[j], C[j] = s, k
    return S * M, C * M


def matiere(F, cote):
    """La pierre sans sa lumière : couleur par point."""
    h, l = F['t'].shape; t = F['t']; g = 100 + 50 * (cote + 1); num, dj, du, nez = blocs(h, l, cote, t); rn = RNG(g); v = rn.normal(0, 1, (20000, 3)); y = ((np.arange(h) + 0.5) * PAS)[:, None]
    grand, moyen, fin = fractal(h, l, 150, g, 4), fractal(h, l, 24, g + 10, 4), fractal(h, l, 3, g + 20, 2)
    # bloc par bloc : clarté, chaleur, et quelques blocs remplacés, plus clairs et plus lisses
    neuf = np.abs(v[num, 2]) > 2.0; lum = 1 + 0.085 * v[num, 0] + 0.06 * grand + 0.055 * moyen + 0.085 * fin + 0.14 * neuf; chaud = 0.035 * v[num, 1] + 0.025 * grand
    X = PIERRE * lum[..., None] * (1 + chaud[..., None] * np.array([1, 0, -1.6]))
    # lits du calcaire : veines couchées, et trous de coquilles
    lit = fractal(h, l, 40, g + 30, 3, 0.12); X *= (1 + 0.03 * lit)[..., None]; trou = (fractal(h, l, 2.2, g + 40, 1) > 2.0) & (moyen > -0.3) & ~neuf; X *= (1 - 0.34 * trou)[..., None]
    # joints : mortier fin, creusé par endroits, épaufrures aux arêtes ; au rez-de-chaussée les refends sont larges et francs
    bas = (y < COUPE) & ~nez; us = np.clip(0.5 + 0.35 * moyen, 0, 1); j = np.minimum(dj, du); jl = np.where(bas & (dj < du), 0.024, 0.013); dedans = np.clip((jl + 0.006 * us - j) / 0.02 + 0.5, 0, 1); X *= (1 - dedans * np.where(bas, 0.55, 0.3 + 0.25 * us))[..., None]
    X *= (1 + 0.10 * np.exp(-((j - jl - 0.018) / 0.012) ** 2) * (1 - dedans))[..., None]; chute = (j < 0.05) & (fractal(h, l, 5, g + 50, 2) > 1.75); X = melange(X, X * 1.22, flou(chute.astype(float), 0.8))
    # eau : suie longue et filets sous les saillies, pierre lavée entre elles
    S, C = coulures(F, g + 60); S = np.clip(S * (0.75 + 0.25 * moyen), 0, 1.3); lave = np.clip(0.45 + 0.35 * grand + 0.2 * moyen - 1.2 * S, 0, 1); X = melange(X, LAVEE * lum[..., None], 0.28 * lave)
    croute = np.clip(0.75 * C * (0.6 + 0.4 * np.clip(moyen + 0.6, 0, 1.5)), 0, 0.8); X = melange(X, SUIE, np.clip(0.8 * S, 0, 0.8)); X = melange(X, SUIE, 0.5 * croute)
    # dessus et dessous des nez : crasse posée en haut, bord usé
    bord = flou((np.abs(np.diff(t, axis=0, prepend=t[:1])) > 0.03).astype(float), 1.2); X = melange(X, SUIE, np.clip(bord * nez * (0.55 + 0.4 * moyen), 0, 0.5))
    # encadrements et coins : la suie reste dans les angles rentrants
    creux = np.clip((flou(t, 1.0) - flou(t, 7)) * -14, 0, 1); rent = np.clip((t - flou(t, 7)) * 9, 0, 1); X = melange(X, SUIE, np.clip(0.42 * rent * (0.8 + 0.4 * moyen), 0, 0.6)); X = melange(X, LAVEE, 0.15 * creux)
    # pied de mur : éclaboussures, noir montant, usure des mains et des sacs à hauteur d'épaule
    col = champ(1, l, 1, 35, g + 70)[0]; col2 = champ(1, l, 1, 7, g + 71)[0]; haut = 0.25 + 0.75 * col + 0.25 * col2; pied = np.exp(-(y / haut) ** 1.4) * (0.72 + 0.14 * moyen); X = melange(X, np.array([0.075, 0.07, 0.058]), np.clip(pied, 0, 0.85))
    mousse = np.exp(-(y / 0.16) ** 2) * np.clip(grand, 0, 1); X = melange(X, np.array([0.07, 0.085, 0.04]), 0.4 * mousse); main = np.exp(-((y - 1.25) / 0.45) ** 2) * np.clip(0.3 + 0.5 * grand, 0, 1); X *= (1 - 0.14 * main)[..., None]
    # taches : rondes, larges, peu nombreuses
    tache = doux(1.2, 2.2, fractal(h, l, 45, g + 80, 4)); X *= (1 - 0.22 * tache)[..., None]; return np.clip(X, 0.01, 1)


def bande(im, haut):
    """Une image et ses bords répétés, pour que les mipmaps ne mêlent pas deux morceaux."""
    return np.pad(im[:haut], ((MARGE, MARGE), (0, 0), (0, 0)), 'edge')


def murs(mi, R, T, D, rayons, garder):
    t0 = time.time(); f = os.path.join(D, 'matiere.npz')
    if garder: d = np.load(f); Fs = {k: {n: d[f'{n}{k}'] for n in ('t', 'N', 'A', 'M', 'E', 'sol')} for k in (-1, 1)}
    else:
        sc = c.scene(mi, R, T, D); Fs = {}
        # l'ombre des stores se répéterait sur les retours dépliés : seuls les murs et leur relief portent ombre
        seuls = mi.load_dict({'type': 'scene', **{n: {'type': 'ply', 'filename': os.path.join(D, n + '.ply')} for n in ('royale-murs', 'royale-murs-dos', 'royale-pierre')}})
        for cote in (-1, 1):
            F = photographier(mi, R, T, D, cote); F['M'] = nettoyer(F['pierre']); print(f'façade {cote:+d} : {F["M"].mean():.0%} de pierre, {time.time() - t0:.0f} s', flush=True)
            F['E'], F['sol'] = eclairer(mi, sc, seuls, F, cote, rayons); Fs[cote] = F; print(f'  lumière : {time.time() - t0:.0f} s', flush=True)
        np.savez(f, **{f'{n}{k}': F[n] for k, F in Fs.items() for n in ('t', 'N', 'A', 'M', 'E', 'sol')})
    out = {}
    for cote, F in Fs.items():
        coul = np.array([2.3, 1.95, 1.6]) if cote < 0 else np.ones(3); m = F['M'] & (F['t'] > -0.03) & (F['t'] < 0.03); X = matiere(F, cote)
        # la lumière rapportée à celle que le jeu pose déjà sur ce mur : même luminance médiane que sa pierre, l'exposition du propriétaire reste
        E = F['E'] + F['sol'][..., None] * c.SOLEIL; E = E / np.median(E[m], 0)[None, None]; E = E ** 0.9; X = X * E; jeu = np.median(F['A'][m] @ c.LUM) * (coul @ c.LUM) * NIVEAU[cote]
        teinte = coul / (coul @ c.LUM) * (c.TEINTE if cote < 0 else np.ones(3)); X = X * teinte; X *= jeu / np.median(X[m] @ c.LUM); print(f'façade {cote:+d} : pierre du jeu {jeu:.3f}, couleur médiane {np.median(X[m], 0).round(3)}, 95 % {np.percentile(X[m] @ c.LUM, 95):.2f}, écrêté {(X[F["M"]] > K).mean():.2%}')
        im = np.dstack([np.sqrt(np.clip(X, 0, K) / K), F['M'].astype(float)]); out[cote] = im
    demi = lambda im: (lambda a: a[:, :, :].reshape(a.shape[0] // 2, 2, L // 2, 2, 4).mean((1, 3)))(im[NB:NB + 2 * NH])
    haut = np.hstack([demi(out[-1]), demi(out[1])]); return np.vstack([bande(out[-1], NB), bande(out[1], NB), bande(haut, NH)]), Fs


# Réglage d'œil : clarté de la pierre photographiée par rapport à celle du jeu, côté ombre et côté soleil
NIVEAU = {-1: 1.08, 1: 0.97}


def sol():
    """Le sol vu de dessus : facteur de couleur et rugosité, sur les matières que le jeu pose déjà (pavés, dalles)."""
    h, l = L, LS; x = X0 + (np.arange(l) + 0.5) * PAS; u = U0 + (np.arange(h) + 0.5) * PAS; ax = np.abs(x)[None]; U, rn = u[:, None], RNG(900); F, G = np.ones((h, l)), np.full((h, l), 0.9); rue, trot = ax < 8.95, ax >= 9.0
    grand, moyen, fin = fractal(h, l, 180, 901, 4), fractal(h, l, 22, 911, 4), fractal(h, l, 2.5, 921, 2); long = fractal(h, l, 60, 931, 4, 6)
    F *= np.where(rue, 1 + 0.09 * grand + 0.07 * moyen + 0.05 * fin, 1 + 0.05 * grand + 0.025 * moyen + 0.055 * fin)
    # chaussée : deux files par sens, traces de roues sombres et polies, goutte d'huile au milieu de la file
    roues = sum(np.exp(-((ax - r) / 0.28) ** 2) for r in (1.3, 3.0, 5.2, 6.9)) * (0.75 + 0.3 * long); roues = np.clip(roues, 0, 1.2); huile = sum(np.exp(-((ax - r) / 0.32) ** 2) for r in (2.15, 6.05)) * np.clip(0.35 + 0.5 * long + 0.35 * moyen, 0, 1)
    F = np.where(rue, F * (1 - 0.30 * roues) * (1 - 0.38 * huile), F); G = np.where(rue, 0.82 - 0.24 * roues - 0.16 * huile + 0.05 * moyen, G)
    # réfections : rectangles aux bords francs, pavés reposés plus clairs ou bitume plus sombre, joint noir autour
    for x1, u1, lx, lu, f, r in ((-7.9, 251.5, 5.6, 1.1, 0.6, 0.55), (1.0, 266.4, 7.7, 0.9, 0.62, 0.6), (-3.6, 274.2, 2.2, 3.1, 1.32, 0.86), (4.0, 249.0, 1.5, 4.6, 0.64, 0.6), (-8.2, 279.5, 1.3, 4.0, 1.16, 0.85), (10.1, 256.2, 1.1, 2.3, 0.8, 0.75), (-12.2, 265.0, 1.2, 1.9, 1.15, 0.9), (11.3, 276.0, 1.8, 0.8, 0.82, 0.75)):
        d = np.minimum(np.minimum(x[None] - x1, x1 + lx - x[None]), np.minimum(U - u1, u1 + lu - U)) + 0.012 * moyen; q = np.clip(d / 0.02 + 0.5, 0, 1); F *= 1 + (f - 1) * q * (1 + 0.15 * moyen); G = G + (r - G) * q; F *= 1 - 0.4 * np.exp(-(d / 0.02) ** 2)
    # caniveau : eau, feuilles et poussière noire contre la bordure, traînées dans le sens de la rue
    can = np.clip((ax - 8.15 - 0.16 * champ(h, l, 90, 400, 941)) / 0.65, 0, 1) * rue; F *= 1 - can * np.clip(0.42 + 0.12 * long, 0.1, 0.65); G = np.where(rue, G - 0.36 * can * np.clip(0.6 + 0.5 * long, 0, 1), G)
    # trottoir : file des pas plus claire et lisse, pied de mur et bord noircis, chewing-gums, taches coulées
    pas = np.exp(-((ax - 11.2) / 1.0) ** 2) * trot; F *= 1 + 0.05 * pas; G = np.where(trot, 0.86 - 0.12 * pas + 0.05 * moyen, G); mur = np.clip((ax - 13.05 - 0.45 * champ(h, l, 40, 400, 951)) / 0.55, 0, 1) * trot; F *= 1 - 0.45 * mur; F *= 1 - 0.18 * np.exp(-((ax - 9.25) / 0.14) ** 2) * (1 + 0.5 * moyen) * trot
    # dalle par dalle, sur la grille même du jeu (1,2 × 0,6 m, un rang sur deux décalé, `SOL_CARTE_GLSL`) : teinte, dalles changées, joints encrassés
    ry = (U + 172) / 0.6; rang = np.floor(ry).astype(int); rx = (x[None] + 106.5) / 1.2 + 0.5 * (rang % 2); col = np.floor(rx).astype(int); v = rn.normal(0, 1, (4096, 3)); d = v[(rang * 131 + col * 17) % 4096]
    dj = np.minimum(0.6 * (0.5 - np.abs(ry - rang - 0.5)), 1.2 * (0.5 - np.abs(rx - col - 0.5))); cran = np.clip(0.55 + 0.35 * moyen, 0, 1)
    dalle = (1 + 0.075 * d[..., 0] + 0.22 * (d[..., 1] > 1.9) - 0.24 * (d[..., 1] < -1.9)) * (1 - 0.34 * cran * np.exp(-(dj / 0.022) ** 2)) * (1 - 0.13 * cran * np.exp(-dj / 0.07)); F = np.where(trot, F * dalle, F); G = np.where(trot, G + 0.06 * d[..., 2], G)
    # taches aux bords nets : boisson renversée, graisse, rouille ; peu, mais franches
    F *= 1 - 0.20 * doux(1.75, 1.95, fractal(h, l, 34, 961, 4)) * trot; F *= 1 - 0.13 * doux(1.0, 1.3, fractal(h, l, 90, 966, 5)); F *= 1 - 0.28 * doux(2.1, 2.3, fractal(h, l, 14, 971, 3)) * trot; F *= 1 - 0.35 * (fractal(h, l, 3, 981, 1) > 2.3)
    def rond(cx, cu, r, f, g=None):
        a, b = int((cx - X0 - r * 1.6) / PAS), int((cu - U0 - r * 1.6) / PAS); n = int(r * 3.2 / PAS) + 2; a0, b0 = max(a, 0), max(b, 0); s = np.s_[b0:min(b + n, h), a0:min(a + n, l)]
        if F[s].size == 0: return
        d = np.hypot(x[s[1]][None] - cx, u[s[0]][:, None] - cu); q = np.clip((r - d) / PAS + 0.5, 0, 1); F[s] *= 1 + (f - 1) * q
        if g is not None: G[s] += (g - G[s]) * q
    for _ in range(520): cote = rn.choice([-1, 1]); rond(cote * (9.4 + 4.3 * rn.beta(2, 2.2)), rn.uniform(245, 285), rn.uniform(0.014, 0.034), rn.choice([0.62, 0.7, 0.78, 1.18]), 0.6)
    for _ in range(70): rond(rn.choice([-6.05, -2.15, 2.15, 6.05]) + rn.normal(0, 0.16), rn.uniform(245, 285), rn.uniform(0.03, 0.13), rn.uniform(0.55, 0.8), 0.4)
    # plaques : fonte sombre, cadre, damier en relief poli ; rondes sur la chaussée, carrées sur le trottoir
    for cx, cu, r, carre in ((-2.1, 259.3, 0.34, 0), (5.9, 270.6, 0.34, 0), (2.3, 281.2, 0.34, 0), (-6.3, 268.2, 0.3, 0), (-11.6, 268.4, 0.3, 1), (-10.3, 257.0, 0.16, 1), (10.6, 263.3, 0.3, 1), (12.2, 271.9, 0.16, 1), (-12.4, 277.0, 0.2, 1)):
        X, Y = x[None] - cx, U - cu; d = np.maximum(np.abs(X), np.abs(Y)) if carre else np.hypot(X, Y); q = np.clip((r - d) / PAS + 0.5, 0, 1); dam = (np.sin((X + Y) * 62) * np.sin((X - Y) * 62)) > 0.1
        F = F * (1 - q) + q * np.where(dam, 0.62, 0.40) * (1 + 0.08 * moyen); G = G * (1 - q) + q * np.where(dam, 0.34, 0.6); F *= 1 - 0.55 * np.exp(-((d - r) / 0.022) ** 2); F *= 1 - 0.16 * np.exp(-np.clip(d - r, 0, 9) / 0.12)
    return np.clip(F, 0.12, KSOL), np.clip(G, 0.2, 1)


def ecrire(nom, im, q, **k):
    f = os.path.join(SORTIE, nom); Image.fromarray(np.round(np.clip(im, 0, 1) * 255).astype(np.uint8)).save(f, 'webp', quality=q, method=6, **k); print(f'{f} : {im.shape[1]} × {im.shape[0]}, {os.path.getsize(f)} octets')


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--rayons', type=int, default=64); ap.add_argument('--travail', default='/tmp/t1468-matiere', help='fichiers intermédiaires'); ap.add_argument('--garder', action='store_true', help='reprend le tracé déjà fait, ne refait que la matière'); ap.add_argument('--qualite', type=int, default=90); a = ap.parse_args()
    t0 = time.time(); import mitsuba as mi
    mi.set_variant('llvm_ad_rgb'); os.makedirs(a.travail, exist_ok=True); _, R, T = c.lire(c.PAQUET); M, _ = murs(mi, R, T, a.travail, a.rayons, a.garder)
    ecrire('royale-matiere-v1-mur.webp', M, a.qualite, exact=True); F, G = sol(); ecrire('royale-matiere-v1-sol.webp', np.dstack([np.sqrt(F / KSOL), G, G]), a.qualite); print(f'durée totale {time.time() - t0:.0f} s')


if __name__ == '__main__': main()
