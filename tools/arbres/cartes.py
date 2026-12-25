#!/usr/bin/env python3
"""T141 — images des arbres lointains. Quatre arbres aux silhouettes différentes (T392 ; quatre marronniers
taillés en rideau, tous ronds, avant), bien plus détaillés que ceux du jeu
(charpentières, masses de feuillage, quinze à vingt-cinq mille feuilles palmées chacun), vus de côté et éclairés hors
ligne par le soleil du jeu (`client/src/soleil.ts`, `SH` : 30,5° au-dessus de l'horizon). Tout est fait par ce script :
aucun modèle, aucune photo, aucune donnée tierce. Forme de chaque arbre : `FORMES`.

Le soleil ne bouge pas, mais la caméra tourne autour de l'arbre : on ne cuit donc pas une couleur, on cuit trois réponses
à la lumière, que le shader pondère selon le côté d'où vient le soleil (`client/src/decor/arbres-loin.ts`) :
  R  soleil venant de la gauche de l'image, ombres portées d'une masse sur l'autre comprises (lancer de rayons dans une
     grille de densité des feuilles) ;
  V  soleil venant de la droite ;
  B  part du ciel visible depuis la feuille (creux sombres, dessus clair) ; sert aussi au contre-jour ;
  A  découpe (couverture).
Les trois premières sont rangées en racine carrée (précision dans les sombres). Le script écrit aussi, par arbre,
l'enveloppe à 24 sommets de la découpe, que le jeu dessine en alpha testé.

Usage : python3 tools/arbres/cartes.py [dossier d'aperçus]   → client/src/decor/arbres-loin-data.ts
Dépendances : numpy, scipy, pillow (avec WebP).
"""
import base64, io, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage, optimize

BAS, HAUT = 4.5, 11.5
X0, Y0, COTE = -5.0, 2.9, 10.0          # cadre d'une image, en mètres (x depuis l'axe du tronc, y depuis le sol)
S, SS = 256, 3                           # pixels par image, suréchantillonnage
W = S * SS
CY = 7.7                                 # centre de l'éventail (m)
N_ENV = 24
EL = math.atan(1 / (1.7 * math.hypot(0.92, 0.39)))   # hauteur du soleil (SH.k, SH.dx, SH.dy)
VOX, G0, GN = 0.2, np.array([-5.6, 2.5, -5.6]), 56

def env(y, p):
    """Rayon de la couronne à la hauteur y (profil propre à chaque arbre depuis T392)."""
    return np.interp(y, *p)

def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def gabarits(r):
    """Feuilles palmées (5 à 7 folioles en éventail), de face et de biais : listes de décalages (dy, dx) au triple."""
    out = []
    for k in range(14):
        d = int(r.uniform(22, 34)); im = Image.new('L', (d + 2, d + 2), 0); dr = ImageDraw.Draw(im)
        c = (d + 2) / 2; a0 = r.uniform(0, 2 * math.pi); n = int(r.integers(5, 8)); biais = 1.0 if k < 8 else 0.5
        for i in range(n):
            a = a0 + (i - (n - 1) / 2) * 0.62; L = d * 0.5 * (1 - 0.13 * abs(i - (n - 1) / 2)); w = d * 0.085
            ca, sa = math.cos(a), math.sin(a)
            pts = [(0, 0), (L * 0.55, w), (L, 0), (L * 0.55, -w)]
            dr.polygon([(c + x * ca - y * sa, c + (x * sa + y * ca) * biais) for x, y in pts], fill=255)
        ys, xs = np.nonzero(np.asarray(im)); out.append((ys - int(c), xs - int(c)))
    return out

def marche(dens, p, d, pas=45):
    """Transmission de la lumière entre le point p et l'extérieur de la couronne, dans la direction d."""
    tau = np.zeros(len(p))
    for i in range(pas):
        q = ((p + d * ((i + 0.8) * VOX) - G0) / VOX).astype(int)
        ok = np.all((q >= 0) & (q < GN), axis=1); qq = q[ok]
        tau[ok] += dens[qq[:, 0], qq[:, 1], qq[:, 2]] * VOX
    return np.exp(-tau)

def arbre(graine, forme):
    r = np.random.default_rng(graine)
    M, penche, profil, taille, trous = forme['masses'], forme['penche'], forme['profil'], forme['taille'], forme['trous']
    cime = profil[0][-1]
    # masses de feuillage, puis sous-masses sur leur pourtour
    ys = BAS + 0.5 + (cime - BAS - 1.2) * r.uniform(0, 1, M) ** 0.9; th = r.uniform(0, 2 * math.pi, M)
    rad = env(ys, profil) * r.uniform(0.42, 0.8, M)
    cm = np.stack([rad * np.cos(th) + penche * (ys - BAS) / 7, ys, rad * np.sin(th)], 1); rm = r.uniform(*taille, M)
    # T392 : masses posées à la main (x, y, z, rayon), celles qui font la silhouette de l'arbre
    if forme['posees']: q = np.array(forme['posees'], float); cm = np.concatenate([cm, q[:, :3]]); rm = np.concatenate([rm, q[:, 3]]); M = len(cm)
    cs, rs = [cm], [rm]
    for i in range(M):
        d = unit(r.normal(size=(6, 3)) + 0.9 * unit(cm[i] - np.array([0, 7.2, 0])))
        cs.append(cm[i] + d * rm[i] * 0.8); rs.append(rm[i] * r.uniform(0.36, 0.6, 6))
    C, R = np.concatenate(cs), np.concatenate(rs)
    ton_m = r.uniform(0.84, 1.16, len(R))
    P, Nn, T = [], [], []
    for c, rl, tm in zip(C, R, ton_m):
        n = int(200 * rl * rl)
        d = unit(r.normal(size=(n, 3)) + 0.45 * unit(c - np.array([0, 6.6, 0])) + np.array([0, 0.2, 0]))
        rr = rl * (0.74 + 0.34 * r.uniform(0, 1, n) ** 0.5) * np.where(r.uniform(0, 1, n) < 0.13, 1.38, 1.0)
        P.append(c + d * rr[:, None] * np.array([1, 0.85, 1])); Nn.append(unit(d + 0.55 * r.normal(size=(n, 3)))); T.append(np.full(n, tm) * r.uniform(0.8, 1.2, n))
    P, Nn, T = np.concatenate(P), np.concatenate(Nn), np.concatenate(T)
    # la taille en rideau : rien ne dépasse de l'enveloppe (lobes propres à l'arbre), dessous dégagé ; quelques trouées
    ang = np.arctan2(P[:, 2], P[:, 0]); f1, f2 = r.uniform(0, 6.3, 2)
    lim = env(P[:, 1], profil) * (1.06 + 0.09 * np.sin(2 * ang + f1) + 0.06 * np.sin(3 * ang + f2) + 0.05 * np.sin(P[:, 1] * 2.1 + f1))
    ok = (np.hypot(P[:, 0] - penche * (P[:, 1] - BAS) / 7, P[:, 2]) <= lim) & (P[:, 1] > BAS - 0.55 + 0.35 * np.sin(P[:, 0] * 1.9 + f2))
    # T392 : échancrures de la silhouette (x, y, rayon horizontal, rayon vertical), de part en part : du ciel dans la couronne
    for xt, yt, rx, ry in trous:
        ok &= ((P[:, 0] - xt) / rx) ** 2 + ((P[:, 1] - yt) / ry) ** 2 > 1 + 0.25 * np.sin(P[:, 1] * 5 + xt) * np.sin(P[:, 0] * 4)
    P, Nn, T = P[ok], Nn[ok], T[ok]
    # grille de densité optique (par mètre) et éclairages
    q = ((P - G0) / VOX).astype(int); okq = np.all((q >= 0) & (q < GN), axis=1)
    dens = np.zeros((GN, GN, GN)); np.add.at(dens, tuple(q[okq].T), 1.0)
    dens = ndimage.gaussian_filter(dens, 0.7) * (0.05 * 0.5 / VOX ** 3) * 0.85
    ce, se = math.cos(EL), math.sin(EL)
    def soleil(L):
        L = np.array(L); return marche(dens, P, L) * (0.22 + 0.78 * np.abs(Nn @ L)) * T
    g, d = soleil([-ce, se, 0]), soleil([ce, se, 0])
    ciel = np.zeros(len(P)); dirs = [(e, a) for e in (25, 55, 85) for a in range(0, 360, 90 if e > 80 else 60)]
    for e, a in dirs:
        L = np.array([math.cos(math.radians(e)) * math.cos(math.radians(a + e)), math.sin(math.radians(e)), math.cos(math.radians(e)) * math.sin(math.radians(a + e))])
        ciel += marche(dens, P, L, 30)
    ciel = ciel / len(dirs) * (0.72 + 0.28 * Nn[:, 1]) * T
    # tracé : la feuille la plus proche de la caméra (z le plus grand) gagne
    o = np.argsort(P[:, 2]); P, g, d, ciel = P[o], g[o], d[o], ciel[o]
    px = ((P[:, 0] - X0) / COTE * W).astype(int); py = ((Y0 + COTE - P[:, 1]) / COTE * W).astype(int)
    gab = gabarits(r); quel = r.integers(0, 8, len(P)) + np.where(np.abs(Nn[o][:, 2]) < 0.45, 6, 0)
    idb = np.full(W * W, -1, dtype=np.int64); rang = np.arange(len(P))
    for k, (dy, dx) in enumerate(gab):
        m = quel == k
        for a, b in zip(dy, dx):
            yy, xx = py[m] + a, px[m] + b; v = (yy >= 0) & (yy < W) & (xx >= 0) & (xx < W)
            np.maximum.at(idb, yy[v] * W + xx[v], rang[m][v])
    idb = idb.reshape(W, W); feu = idb >= 0; zf = np.where(feu, P[np.maximum(idb, 0), 2], -99.0)
    img = np.zeros((W, W, 3)); img[feu] = np.stack([g, d, ciel], 1)[idb[feu]]
    # bois : charpentières du haut du tronc vers les masses basses et moyennes, rameaux vers d'autres ; du plus loin au plus près
    fourche = np.array([0.0, 3.75, 0.0]); segs = [(np.array([0.0, 3.4, 0.0]), fourche, 0.2, 0.19)]   # le tronc lui-même reste le maillage du jeu
    bas = np.argsort(cm[:, 1])[:max(7, M // 3)]
    for i in bas:
        c = cm[i]; mil = fourche + (c - fourche) * 0.5 + np.array([-c[0] * 0.16, -0.5, -c[2] * 0.16]); pts = [fourche + (mil - fourche) * t * 2 if t < 0.5 else mil + (c - mil) * (t - 0.5) * 2 for t in np.linspace(0, 1, 9)]
        pts = [(1 - t) ** 2 * fourche + 2 * t * (1 - t) * mil + t * t * c for t in np.linspace(0, 1, 9)]
        for j in range(8): segs.append((pts[j], pts[j + 1], 0.13 - 0.009 * j, 0.13 - 0.009 * (j + 1)))
        for j2 in r.choice(len(C), 3):
            if np.linalg.norm(C[j2] - c) < 2.6: segs.append((pts[5], C[j2], 0.045, 0.02))
    bz = Image.new('F', (W, W), -99.0); dz = ImageDraw.Draw(bz)
    for a, b, ra, rb in sorted(segs, key=lambda s: s[0][2] + s[1][2]):
        for t in np.linspace(0, 1, 5)[:-1]:
            p0, p1 = a + (b - a) * t, a + (b - a) * (t + 0.25); wd = max(1, round((ra + (rb - ra) * t) * 2 / COTE * W))
            dz.line([((p0[0] - X0) / COTE * W, (Y0 + COTE - p0[1]) / COTE * W), ((p1[0] - X0) / COTE * W, (Y0 + COTE - p1[1]) / COTE * W)], fill=float((p0[2] + p1[2]) / 2), width=wd)
    yy = Y0 + COTE - (np.arange(W)[:, None] + 0.5) / W * COTE + np.zeros((1, W))
    # T397 : plus de rameaux peints au-dessus de 6 m, des traits noirs isolés entre deux masses
    bz = np.asarray(bz); bois = (bz > zf) & (yy < 6.0)
    # T397 : presque noir (0,02 à 0,045 avant) : l'image n'a que l'albédo des feuilles, la fourche en sortait verte le jour et gris pâle sous le givre
    img[bois] = np.stack([0.005 + 0 * yy, 0.005 + 0 * yy, 0.006 + 0.003 * np.clip((BAS - yy) / 1.5, 0, 1)], 2)[bois]
    # T392 : les feuilles isolées, hors de la silhouette, se lisaient comme des miettes dans le ciel : seuls les grands morceaux restent
    morceaux, nm = ndimage.label(feu | bois); aires = np.bincount(morceaux.ravel()); garde = aires > 60 * S * SS; garde[0] = False
    masque = garde[morceaux]
    # et les trouées de quelques feuilles, au cœur de la couronne, y semaient des points de ciel : fermées sur du feuillage à l'ombre
    vides, nv = ndimage.label(~masque); petits = np.bincount(vides.ravel()) < 0.12 * (W / COTE) ** 2; petits[0] = False
    bouche = petits[vides]; img[bouche] = np.array([0.05, 0.05, 0.12]); masque = (masque | bouche).astype(float)
    # réduction (couleur pondérée par la couverture), racine carrée, puis la couleur du bord étendue au vide
    red = lambda a: a.reshape(S, SS, S, SS, -1).mean((1, 3))
    al = red(masque[..., None])[..., 0]; col = red(img * masque[..., None]) / np.maximum(al[..., None], 1e-6)
    ind = ndimage.distance_transform_edt(al < 0.3, return_distances=False, return_indices=True)
    col = np.where((al < 0.3)[..., None], col[ind[0], ind[1]], col)
    rgba = np.concatenate([np.sqrt(np.clip(col, 0, 1)), np.clip(al * 1.12, 0, 1)[..., None]], 2)
    return (rgba * 255 + 0.5).astype(np.uint8), len(P)

def alpha_en(al, x, y):
    j = np.clip(((x - X0) / COTE * S).astype(int), 0, S - 1); i = np.clip(((Y0 + COTE - y) / COTE * S).astype(int), 0, S - 1)
    return np.where((x > X0 + 0.15) & (x < X0 + COTE - 0.15) & (y > Y0 + 0.15) & (y < Y0 + COTE - 0.15), al[i, j], 0.0)   # hors du cadre : vide

def enveloppe(al):
    """Polygone étoilé à 24 sommets (un tous les 15° autour du centre) qui contient toute la découpe, au plus près : les
    fragments hors de la découpe sont ombrés puis rejetés par le test alpha, autant en rastériser le moins possible. Rayon
    de la découpe sur 720 directions (pixel le plus lointain, plus 4,5 cm pour les niveaux de mip), puis les sommets sont
    choisis pour qu'aucune direction ne dépasse d'une arête."""
    n = 720; th = np.arange(n) / n * 2 * math.pi
    i, j = np.nonzero(al > 0.12); x = X0 + (j + 0.5) / S * COTE; y = Y0 + COTE - (i + 0.5) / S * COTE - CY
    rm = np.zeros(n); np.maximum.at(rm, (np.arctan2(y, x) % (2 * math.pi) / (2 * math.pi) * n).astype(int) % n, np.hypot(x, y) + 0.045)
    rm = np.maximum(ndimage.maximum_filter1d(rm, 5, mode='wrap'), 0.5)
    # le long d'une direction, l'inverse du rayon d'une arête est linéaire en l'inverse des rayons de ses deux sommets :
    # « aucune direction ne dépasse » est un jeu d'inégalités linéaires, et l'on maximise la somme des inverses (programme linéaire)
    pas = n // N_ENV; dl = 2 * math.pi / N_ENV; A = np.zeros((n, N_ENV))
    for q in range(n):
        v = q // pas; t = th[q] - th[v * pas]; A[q, v] = math.sin(dl - t) / math.sin(dl); A[q, (v + 1) % N_ENV] += math.sin(t) / math.sin(dl)
    sol = optimize.linprog(-np.ones(N_ENV), A_ub=A, b_ub=1 / rm, bounds=(1 / 7.0, 2.0))
    assert sol.success, 'enveloppe non fermée sur la découpe'
    R = 1 / sol.x
    # un sommet qui sort du cadre lirait l'image voisine : ramené au bord (la découpe, elle, est dans le cadre)
    return [(min(max(R[v] * math.cos(th[v * pas]), X0 + 0.03), X0 + COTE - 0.03), min(max(CY + R[v] * math.sin(th[v * pas]), Y0 + 0.03), Y0 + COTE - 0.03)) for v in range(N_ENV)]

# T392 : quatre arbres qu'on ne confond pas à cent mètres (ils étaient quatre boules de même profil). Chacun garde au moins 2,9 m
# de rayon entre 5,2 et 5,75 m : la voûte fixe de T250 (`VOUTE`, feuillage.ts) doit rester dans sa silhouette.
def cadre(al):
    """Rectangle de la découpe (x0, y0, x1, y1, m), 4,5 cm de marge : le carré de quatre triangles des images des massifs lointains."""
    i, j = np.nonzero(al > 0.12); c = COTE / S; borne = lambda v, o: min(max(v, o + 0.03), o + COTE - 0.03)
    return (borne(X0 + j.min() * c - 0.045, X0), borne(Y0 + COTE - (i.max() + 1) * c - 0.045, Y0), borne(X0 + (j.max() + 1) * c + 0.045, X0), borne(Y0 + COTE - i.min() * c + 0.045, Y0))

FORMES = [
    # marronnier étalé, bas et large, dense
    {'masses': 34, 'penche': 0.0, 'taille': (0.95, 1.6), 'profil': ([3.9, 4.5, 5.8, 7.6, 9.0, 10.0, 10.7], [0.8, 3.7, 4.6, 4.6, 3.7, 2.2, 0.0]),
     'posees': [], 'trous': [(4.6, 8.3, 1.0, 0.55), (-1.9, 10.9, 0.9, 0.9)]},
    # platane dressé : fût de feuillage haut, cime décalée, épaules inégales
    {'masses': 26, 'penche': 0.35, 'taille': (0.8, 1.3), 'profil': ([3.9, 4.5, 6.0, 8.0, 9.6, 11.2, 12.2, 12.6], [0.6, 3.1, 3.6, 3.4, 3.2, 2.7, 1.7, 0.0]),
     'posees': [(1.1, 11.2, 0, 1.25), (-0.7, 11.0, 0.2, 1.1), (0.2, 9.6, 0.4, 1.5), (-1.7, 9.0, 0.2, 1.0)], 'trous': [(3.7, 8.7, 1.0, 0.6), (-3.2, 10.0, 1.0, 0.5), (-3.8, 7.3, 0.8, 0.35)]},
    # arbre clair : masses inégales autour d'un axe plein, du ciel entre elles, charpentières visibles
    {'masses': 11, 'penche': 0.25, 'taille': (0.7, 1.2), 'profil': ([3.9, 4.5, 6.0, 8.5, 10.4, 11.6, 12.4], [0.7, 3.4, 4.1, 4.0, 3.4, 2.1, 0.0]),
     'posees': [(-2.7, 5.9, 0.4, 1.4), (2.6, 5.7, 0.3, 1.3), (0.0, 6.3, 0.9, 1.7), (-0.4, 8.2, 0.3, 1.75), (-2.8, 8.6, 0, 1.0), (2.6, 7.8, 0, 1.35), (0.9, 10.3, 0.1, 1.5), (-1.7, 10.9, 0, 0.95), (2.9, 9.9, 0, 0.8), (1.6, 8.9, 0.3, 1.1)],
     'trous': [(-4.0, 7.4, 1.0, 0.45), (-2.7, 9.8, 1.0, 0.45), (4.3, 9.0, 1.1, 0.4), (0.2, 12.0, 0.4, 0.8), (4.2, 6.6, 0.8, 0.3)]},
    # arbre bancal : une branche maîtresse perdue, haut d'un côté, retombant de l'autre
    {'masses': 24, 'penche': -0.7, 'taille': (0.95, 1.5), 'profil': ([3.9, 4.5, 6.2, 8.6, 10.2, 11.4, 12.0], [0.7, 3.4, 4.2, 3.9, 3.1, 1.8, 0.0]),
     'posees': [(-1.4, 10.4, 0.2, 1.4), (-2.5, 8.2, 0.2, 1.3), (3.3, 6.1, 0.3, 1.35), (1.6, 7.0, 0.5, 1.4)], 'trous': [(3.6, 10.6, 2.3, 1.7), (4.2, 8.2, 0.9, 0.4), (-4.4, 6.7, 0.8, 0.4)]},
]

def main():
    apercus = sys.argv[1] if len(sys.argv) > 1 else None
    atlas = np.zeros((2 * S, 2 * S, 4), np.uint8); envs, cadres = [], []
    for v, forme in enumerate(FORMES):
        rgba, n = arbre(141 + 17 * v, forme); al = rgba[..., 3] / 255
        atlas[(1 - v // 2) * S:(2 - v // 2) * S, (v % 2) * S:(v % 2 + 1) * S] = rgba
        envs.append(enveloppe(al)); cadres.append(cadre(al))
        aire = lambda p: abs(sum(p[k][0] * p[(k + 1) % len(p)][1] - p[(k + 1) % len(p)][0] * p[k][1] for k in range(len(p)))) / 2
        print(f'arbre {v} : {n} feuilles, découpe {al.mean() * COTE * COTE:.1f} m², enveloppe {aire(envs[-1]):.1f} m²')
        if apercus:
            c = (rgba[..., :3] / 255.0) ** 2; a = al[..., None]
            for nom, (wg, wd, wf, wb) in {'gauche': (0.9, 0, 0.3, 0), 'face': (0.3, 0.3, 0.9, 0), 'contre': (0.35, 0, 0, 0.9)}.items():
                lum = np.array([0.86, 0.70, 0.50]) * 1.15; alb = np.array([0.30, 0.45, 0.12])
                L = c[..., 0:1] * (wg + 0.3 * wf) + c[..., 1:2] * (wd + 0.3 * wf)
                rgb = alb * (lum * (L + 0.55 * wf * c[..., 2:3]) + np.array([0.60, 0.70, 0.31]) * 1.6 * wb * c[..., 2:3] ** 2 + np.array([0.33, 0.37, 0.4]) * 1.9 * c[..., 2:3])
                rgb = np.clip(rgb * 1.5, 0, 1) ** (1 / 2.2); fond = np.array([0.55, 0.71, 0.9])
                im = Image.fromarray(((rgb * a + fond * (1 - a)) * 255).astype(np.uint8)).resize((S * 2, S * 2), Image.LANCZOS); dr = ImageDraw.Draw(im)
                if nom == 'face':
                    for poly, coul in ((envs[-1], (255, 255, 0)),):
                        dr.polygon([((x - X0) / COTE * S * 2, (Y0 + COTE - y) / COTE * S * 2) for x, y in poly], outline=coul)
                im.save(os.path.join(apercus, f'arbre{v}-{nom}.png'))
    buf = io.BytesIO(); Image.fromarray(atlas, 'RGBA').save(buf, 'WEBP', quality=84, method=6, exact=True); webp = buf.getvalue()
    if apercus: Image.fromarray(atlas, 'RGBA').save(os.path.join(apercus, 'atlas.png'))
    plat = lambda ps: '[' + ', '.join(f'{x:.2f}, {y:.2f}' for x, y in ps) + ']'
    ici = os.path.dirname(os.path.abspath(__file__)); cible = os.path.join(ici, '..', '..', 'client', 'src', 'decor', 'arbres-loin-data.ts')
    with open(cible, 'w') as f:
        f.write('// Généré par tools/arbres/cartes.py (T141) — ne pas éditer. Images des arbres lointains : quatre arbres différents faits par\n')
        f.write('// notre code, cuits pour le soleil de `soleil.ts` (R : soleil à gauche, V : à droite, B : ciel, A : découpe).\n')
        f.write(f'export const CADRE = {{ x0: {X0}, y0: {Y0}, cote: {COTE}, cy: {CY} }} as const;\n')
        f.write('/** Enveloppe de chaque découpe : 24 sommets autour du centre (x puis y en mètres, sens trigonométrique). */\n')
        f.write('export const ENVELOPPES: readonly (readonly number[])[] = [\n' + ''.join('  ' + plat(c) + ',\n' for c in envs) + '];\n')
        f.write('/** Rectangle de chaque découpe (x0, y0, x1, y1, m) : les images des massifs lointains (T392). */\n')
        f.write('export const CADRES: readonly (readonly number[])[] = [' + ', '.join('[' + ', '.join(f'{v:.2f}' for v in c) + ']' for c in cadres) + '];\n')
        f.write("export const ATLAS = 'data:image/webp;base64," + base64.b64encode(webp).decode() + "';\n")
    print(f'atlas {2 * S} × {2 * S}, WebP {len(webp)} octets, fichier {os.path.getsize(cible)} octets')

main()
