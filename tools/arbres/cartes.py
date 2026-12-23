#!/usr/bin/env python3
"""T141 — images des arbres lointains (essai). Quatre marronniers taillés en rideau, bien plus détaillés que ceux du jeu
(charpentières, masses de feuillage, une trentaine de milliers de feuilles palmées chacun), vus de côté et éclairés hors
ligne par le soleil du jeu (`client/src/soleil.ts`, `SH` : 30,5° au-dessus de l'horizon). Tout est fait par ce script :
aucun modèle, aucune photo, aucune donnée tierce.

Le soleil ne bouge pas, mais la caméra tourne autour de l'arbre : on ne cuit donc pas une couleur, on cuit trois réponses
à la lumière, que le shader pondère selon le côté d'où vient le soleil (`client/src/decor/arbres-loin.ts`) :
  R  soleil venant de la gauche de l'image, ombres portées d'une masse sur l'autre comprises (lancer de rayons dans une
     grille de densité des feuilles) ;
  V  soleil venant de la droite ;
  B  part du ciel visible depuis la feuille (creux sombres, dessus clair) ; sert aussi au contre-jour ;
  A  découpe (couverture).
Les trois premières sont rangées en racine carrée (précision dans les sombres). Le script écrit aussi, par arbre, le
contour feuillu en 64 sommets (essai B : carte opaque, sans alpha) et l'enveloppe à 12 côtés (essai A : alpha testé).

Usage : python3 tools/arbres/cartes.py [dossier d'aperçus]   → client/src/decor/arbres-loin-data.ts
Dépendances : numpy, scipy, pillow (avec WebP).
"""
import base64, io, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

BAS, HAUT = 4.5, 11.5
X0, Y0, COTE = -5.0, 2.9, 10.0          # cadre d'une image, en mètres (x depuis l'axe du tronc, y depuis le sol)
S, SS = 256, 3                           # pixels par image, suréchantillonnage
W = S * SS
CY = 7.7                                 # centre de l'éventail (m)
N_CONTOUR, N_ENV = 64, 12
EL = math.atan(1 / (1.7 * math.hypot(0.92, 0.39)))   # hauteur du soleil (SH.k, SH.dx, SH.dy)
VOX, G0, GN = 0.2, np.array([-5.6, 2.5, -5.6]), 56

def env(y):
    """Rayon de la couronne taillée à la hauteur y (profil de `feuillage.ts`, dessous arrondi)."""
    return np.interp(y, [3.9, 4.5, 6.2, 9.6, 10.9, 11.7], [0.6, 3.3, 4.15, 3.7, 2.45, 0.0])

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
    large, haut, penche, M = forme
    # masses de feuillage, puis sous-masses sur leur pourtour
    ys = BAS + 0.5 + (HAUT - BAS - 1.0) * r.uniform(0, 1, M) ** 0.9; th = r.uniform(0, 2 * math.pi, M)
    rad = env(ys) * r.uniform(0.42, 0.8, M) * large
    cm = np.stack([rad * np.cos(th) + penche * (ys - BAS) / 7, BAS + (ys - BAS) * haut, rad * np.sin(th)], 1); rm = r.uniform(0.95, 1.65, M)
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
    lim = env(BAS + (P[:, 1] - BAS) / haut) * large * (1.06 + 0.09 * np.sin(2 * ang + f1) + 0.06 * np.sin(3 * ang + f2) + 0.05 * np.sin(P[:, 1] * 2.1 + f1))
    ok = (np.hypot(P[:, 0] - penche * (P[:, 1] - BAS) / 7, P[:, 2]) <= lim) & (P[:, 1] > BAS - 0.55 + 0.35 * np.sin(P[:, 0] * 1.9 + f2))
    for _ in range(2):
        yb = r.uniform(5.2, 10.2); ab = r.uniform(0, 2 * math.pi); cb = np.array([env(yb) * large * math.cos(ab), yb, env(yb) * large * math.sin(ab)])
        ok &= np.linalg.norm(P - cb, axis=1) > r.uniform(0.9, 1.5)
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
    bz = np.asarray(bz); bois = bz > zf
    yy = Y0 + COTE - (np.arange(W)[:, None] + 0.5) / W * COTE + np.zeros((1, W))
    img[bois] = np.stack([0.035 + 0 * yy, 0.035 + 0 * yy, 0.05 + 0.03 * np.clip((BAS - yy) / 1.5, 0, 1)], 2)[bois]
    masque = (feu | bois).astype(float)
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

def contour(al):
    """Contour feuillu vu du centre : fin de la première plage opaque sur 720 rayons, puis les 64 sommets qui en gardent le
    mieux les pointes et les creux (insertion du plus grand écart)."""
    n = 720; th = np.arange(n) / n * 2 * math.pi; rs = np.arange(0.6, 6.4, 0.02); rr = np.zeros(n)
    for k in range(n):
        a = alpha_en(al, rs * math.cos(th[k]), CY + rs * math.sin(th[k])) >= 0.5
        vide = ndimage.uniform_filter1d((~a).astype(float), 15, origin=-7) >= 0.999   # 0,3 m de vide d'affilée
        fin = np.argmax(vide) if vide.any() else len(rs) - 1
        rr[k] = rs[fin] - 0.03
    rr = np.minimum(rr, ndimage.maximum_filter1d(ndimage.minimum_filter1d(rr, 3, mode='wrap'), 3, mode='wrap') + 0.5)
    gardes = set(range(0, n, n // 8))
    while len(gardes) < N_CONTOUR:
        g = sorted(gardes); pire, ou = -1, None
        for a, b in zip(g, g[1:] + [g[0] + n]):
            for k in range(a + 1, b):
                e = abs(rr[k % n] - (rr[a] + (rr[b % n] - rr[a]) * (k - a) / (b - a)))
                if e > pire: pire, ou = e, k % n
        gardes.add(ou)
    return [(rr[k] * math.cos(th[k]), CY + rr[k] * math.sin(th[k])) for k in sorted(gardes)]

def enveloppe(al):
    """Polygone à 12 côtés qui contient toute la découpe (essai A) : peu de pixels perdus autour de l'arbre."""
    i, j = np.nonzero(al > 0.03); x = X0 + (j + 0.5) / S * COTE; y = Y0 + COTE - (i + 0.5) / S * COTE - CY
    d = [(math.cos(k * 2 * math.pi / N_ENV), math.sin(k * 2 * math.pi / N_ENV)) for k in range(N_ENV)]
    h = [float(np.max(x * a + y * b)) + 0.08 for a, b in d]; out = []
    for k in range(N_ENV):
        (a1, b1), (a2, b2) = d[k], d[(k + 1) % N_ENV]; det = a1 * b2 - a2 * b1
        x, y = (h[k] * b2 - h[(k + 1) % N_ENV] * b1) / det, CY + (a1 * h[(k + 1) % N_ENV] - a2 * h[k]) / det
        # un coin qui sort du cadre lirait l'image voisine : ramené au bord (la découpe, elle, est dans le cadre)
        x, y = min(max(x, X0 + 0.03), X0 + COTE - 0.03), min(max(y, Y0 + 0.03), Y0 + COTE - 0.03)
        out.append((x, y))
    return out

FORMES = [(1.0, 1.0, 0.0, 30), (1.04, 0.93, 0.5, 34), (0.93, 1.05, -0.45, 26), (1.0, 0.98, 0.15, 38)]   # largeur, hauteur, penché, masses

def main():
    apercus = sys.argv[1] if len(sys.argv) > 1 else None
    atlas = np.zeros((2 * S, 2 * S, 4), np.uint8); cont, envs = [], []
    for v, forme in enumerate(FORMES):
        rgba, n = arbre(141 + 17 * v, forme); al = rgba[..., 3] / 255
        atlas[(1 - v // 2) * S:(2 - v // 2) * S, (v % 2) * S:(v % 2 + 1) * S] = rgba
        cont.append(contour(al)); envs.append(enveloppe(al))
        aire = lambda p: abs(sum(p[k][0] * p[(k + 1) % len(p)][1] - p[(k + 1) % len(p)][0] * p[k][1] for k in range(len(p)))) / 2
        print(f'arbre {v} : {n} feuilles, découpe {al.mean() * COTE * COTE:.1f} m², contour {aire(cont[-1]):.1f} m², enveloppe {aire(envs[-1]):.1f} m²')
        if apercus:
            c = (rgba[..., :3] / 255.0) ** 2; a = al[..., None]
            for nom, (wg, wd, wf, wb) in {'gauche': (0.9, 0, 0.3, 0), 'face': (0.3, 0.3, 0.9, 0), 'contre': (0.35, 0, 0, 0.9)}.items():
                lum = np.array([0.86, 0.70, 0.50]) * 1.15; alb = np.array([0.30, 0.45, 0.12])
                L = c[..., 0:1] * (wg + 0.3 * wf) + c[..., 1:2] * (wd + 0.3 * wf)
                rgb = alb * (lum * (L + 0.55 * wf * c[..., 2:3]) + np.array([0.60, 0.70, 0.31]) * 1.6 * wb * c[..., 2:3] ** 2 + np.array([0.33, 0.37, 0.4]) * 1.9 * c[..., 2:3])
                rgb = np.clip(rgb * 1.5, 0, 1) ** (1 / 2.2); fond = np.array([0.55, 0.71, 0.9])
                im = Image.fromarray(((rgb * a + fond * (1 - a)) * 255).astype(np.uint8)).resize((S * 2, S * 2), Image.LANCZOS); dr = ImageDraw.Draw(im)
                if nom == 'face':
                    for poly, coul in ((cont[-1], (255, 60, 60)), (envs[-1], (255, 255, 0))):
                        dr.polygon([((x - X0) / COTE * S * 2, (Y0 + COTE - y) / COTE * S * 2) for x, y in poly], outline=coul)
                im.save(os.path.join(apercus, f'arbre{v}-{nom}.png'))
    buf = io.BytesIO(); Image.fromarray(atlas, 'RGBA').save(buf, 'WEBP', quality=84, method=6, exact=True); webp = buf.getvalue()
    if apercus: Image.fromarray(atlas, 'RGBA').save(os.path.join(apercus, 'atlas.png'))
    plat = lambda ps: '[' + ', '.join(f'{x:.2f}, {y:.2f}' for x, y in ps) + ']'
    ici = os.path.dirname(os.path.abspath(__file__)); cible = os.path.join(ici, '..', '..', 'client', 'src', 'decor', 'arbres-loin-data.ts')
    with open(cible, 'w') as f:
        f.write('// Généré par tools/arbres/cartes.py (T141) — ne pas éditer. Images des arbres lointains : quatre marronniers faits par\n')
        f.write('// notre code, cuits pour le soleil de `soleil.ts` (R : soleil à gauche, V : à droite, B : ciel, A : découpe).\n')
        f.write(f'export const CADRE = {{ x0: {X0}, y0: {Y0}, cote: {COTE}, cy: {CY} }} as const;\n')
        f.write('/** Contour feuillu de chaque arbre (essai B), x puis y en mètres, dans le sens trigonométrique. */\n')
        f.write('export const CONTOURS: readonly (readonly number[])[] = [\n' + ''.join('  ' + plat(c) + ',\n' for c in cont) + '];\n')
        f.write('/** Enveloppe à 12 côtés de chaque découpe (essai A). */\n')
        f.write('export const ENVELOPPES: readonly (readonly number[])[] = [\n' + ''.join('  ' + plat(c) + ',\n' for c in envs) + '];\n')
        f.write("export const ATLAS = 'data:image/webp;base64," + base64.b64encode(webp).decode() + "';\n")
    print(f'atlas {2 * S} × {2 * S}, WebP {len(webp)} octets, fichier {os.path.getsize(cible)} octets')

main()
