# Fabrique les dix personnages : morphologie MakeHuman (CC0), vêtements par gonflement du corps, chaussures, coiffures,
# textures procédurales peintes dans l'espace 3D du maillage de base, squelette réduit à 22 os. Sortie : build/*.
import sys, os, json, glob, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mh import *
from scipy.spatial import ConvexHull, cKDTree
from scipy.ndimage import map_coordinates, gaussian_filter
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build'); os.makedirs(OUT, exist_ok=True)
rng0 = np.random.default_rng(7)

V0, VT, F, G = load_obj()
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
def reduce_bone(n):
    while n not in BONES:
        if n in ('Root', ''): return 'pelvis'
        n = RIG[n]['parent']
    return n
PARENT = [-1 if b == 'pelvis' else BONES.index(reduce_bone(RIG[b]['parent'])) for b in BONES]
W = np.zeros((19158, len(BONES)))
for b, lst in WEI.items():
    j = BONES.index(reduce_bone(b))
    for vi, w in lst: W[vi, j] += w
W[W.sum(1) < 1e-6, BONES.index('head')] = 1; W /= W.sum(1, keepdims=True)
bi = lambda *names: [BONES.index(n) for n in names]
wArm = W[:, bi('upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r')].sum(1)
wLeg = W[:, bi('thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r')].sum(1)
wHead = W[:, bi('head', 'neck_01')].sum(1)
J0 = {k: cube(V0, k) for k in VG if k.startswith('joint-')}

def chainT(P, a, b, c):
    """Paramètre le long de a→b→c : 0 en a, 1 en b, 2 en c."""
    def seg(p, q):
        d = q - p; return np.clip(((P - p) @ d) / (d @ d), 0, 1), d
    t1, d1 = seg(a, b); t2, d2 = seg(b, c)
    e1 = np.linalg.norm(P - (a + t1[:, None] * d1), axis=1); e2 = np.linalg.norm(P - (b + t2[:, None] * d2), axis=1)
    return np.where(e1 <= e2, t1, 1 + t2)
def fields(P):
    side = P[:, 0] >= 0
    aL = chainT(P, J0['joint-l-shoulder'], J0['joint-l-elbow'], J0['joint-l-hand']); aR = chainT(P, J0['joint-r-shoulder'], J0['joint-r-elbow'], J0['joint-r-hand'])
    lL = chainT(P, J0['joint-l-upper-leg'], J0['joint-l-knee'], J0['joint-l-ankle']); lR = chainT(P, J0['joint-r-upper-leg'], J0['joint-r-knee'], J0['joint-r-ankle'])
    return np.where(side, aL, aR), np.where(side, lL, lR)
armT0, legT0 = fields(V0)

# ---------- Bruit 3D ----------
NG = rng0.random((48, 48, 48)).astype(np.float32)
def noise(P, f, oct=3):
    out = 0; a = 1; tot = 0
    for _ in range(oct):
        out = out + a * map_coordinates(NG, (P * f).T.reshape(3, -1) % 47.0, order=1, mode='wrap'); tot += a; a *= 0.5; f *= 2.03
    return out / tot
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---------- Régions (fonctions de la position de base) ----------
ANK = J0['joint-l-ankle'][1]; PEL = J0['joint-pelvis'][1]; NECK = J0['joint-neck']; HEADC = np.array([0, 7.62, 0.12])
EYE = J0['joint-l-eye']; MOUTH = J0['joint-mouth']
def hair_y(az, prof):
    """Hauteur de la lisière des cheveux selon l'azimut (0 = front, π = nuque) : front, tempes avancées, tour d'oreille, nuque."""
    return np.interp(np.abs(az), [0, 0.35, 0.6, 0.85, 1.1, 1.35, 1.6, 1.85, 2.1, 3.15], [8.05 + prof.get('front', 0), 8.0, 7.82, 7.5, 7.3, 7.26, 7.36, 7.0, 6.55, 6.42])
def hairline(P, prof, n=None):
    """> 0 dans les cheveux."""
    d = P - HEADC; az = np.arctan2(d[:, 0], d[:, 2])
    if n is None: n = 0
    return (P[:, 1] - hair_y(az, prof)) + n
def regions(P, aT, lT, wa, wl, wh, prof):
    """Renvoie des masques flottants 0..1 : chaussure, pantalon, haut, cheveux."""
    y = P[:, 1]
    shoe = (y < ANK + 0.28) & (wl > 0.5)
    hem = PEL + 0.15; legL = 0.92 if prof['shorts'] else 1.9
    pants = (~shoe) & (y < hem + 1.1) & ((wl < 0.5) | (lT < legL)) & (wa < 0.5)
    sleeve = 1.86 if prof['long'] else 0.6
    dn = np.linalg.norm((P - (NECK + [0, -0.3, 0.2])) * [1, 1.35, 0.85], axis=1)
    shirt = (y > hem) & (wh < 0.6) & (dn > 0.8) & ((wa < 0.5) | (aT < sleeve)) & (y < NECK[1] + 0.2)
    pants = pants & ~shirt
    return shoe, pants, shirt

# ---------- Maillage de rendu ----------
keep = lambda g: g == 'body' or g in ('helper-l-eye', 'helper-r-eye')
vmap = {}; RV = []; TRI = []; TG = []
def rv(v, t):
    k = (v, t)
    if k not in vmap: vmap[k] = len(RV); RV.append(k)
    return vmap[k]
for f, g in zip(F, G):
    if not keep(g): continue
    q = [rv(a, b) for a, b in f]; TRI += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; TG += [g, g]
RV = np.array(RV); TRI = np.array(TRI); NBODY = len(RV)
RVv = RV[:, 0]; UV = VT[RV[:, 1]].copy()
hairF = [f for f, g in zip(F, G) if g == 'helper-hair']
bodyF = np.array([[a for a, _ in f] for f, g in zip(F, G) if keep(g)])
def vnormals(P, faces):
    n = np.zeros_like(P); a, b, c, d = (P[faces[:, i]] for i in range(4))
    fn = np.cross(c - a, d - b)
    for i in range(4): np.add.at(n, faces[:, i], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)

# ---------- Morphologie ----------
def macro(p):
    d = np.zeros((19158, 3)); g = p['male']; age = p['old']
    lv = lambda x, lo, mid, hi: [(lo, max(0, -x)), (mid, 1 - abs(x)), (hi, max(0, x))]
    for gn, gw in (('female', 1 - g), ('male', g)):
        for an, aw in (('young', 1 - age), ('old', age)):
            if gw * aw < 1e-3: continue
            for e, ew in p['eth'].items(): d += target(f'macrodetails/{e}-{gn}-{an}') * gw * aw * ew
            for mn, mw in lv(p['muscle'], 'minmuscle', 'averagemuscle', 'maxmuscle'):
                for wn, ww in lv(p['weight'], 'minweight', 'averageweight', 'maxweight'):
                    k = gw * aw * mw * ww
                    if k < 1e-3: continue
                    d += target(f'macrodetails/universal-{gn}-{an}-{mn}-{wn}') * k
                    if abs(p['height']) > 1e-3: d += target(f"macrodetails/height/{gn}-{an}-{mn}-{wn}-{'max' if p['height'] > 0 else 'min'}height") * k * abs(p['height'])
    return d
DET = sorted(os.path.relpath(f, f'{D}/targets')[:-10] for dd in ('nose', 'chin', 'cheek', 'mouth', 'forehead', 'head', 'eyes', 'eyebrows', 'neck') for f in glob.glob(f'{D}/targets/{dd}/*.target.gz'))
def details(p):
    r = np.random.default_rng(p['seed']); d = np.zeros((19158, 3))
    names = [n for n in DET if '/r-' not in n and 'trans-in' not in n and 'trans-out' not in n and 'age' not in n]
    def add(n, w):
        nonlocal d; d += target(n) * w
        if os.path.basename(n).startswith('l-'):   # cible gauche : on applique aussi la droite (visage symétrique)
            tw = n.replace('/l-', '/r-')
            if os.path.exists(f'{D}/targets/{tw}.target.gz'): d += target(tw) * w
    # traits choisis à la main dans profiles.json (forme de tête, nez, menton…) puis tirage aléatoire plus large qu'avant
    for n, w in p.get('feat', []): add(n, w)
    for n in r.choice(names, 22, replace=False): add(n, r.uniform(0.25, 0.7))
    return d

def shoeify(P, N):
    P = P.copy(); gy = P[bodyV, 1].min()
    for s in (1, -1):
        m = bodyMask & (P[:, 0] * s > 0) & (V0[:, 1] < ANK + 0.28) & (wLeg > 0.5); idx = np.where(m)[0]; Q = P[idx]
        hull = ConvexHull(Q); eq = hull.equations
        lo = Q[:, 1] < Q[:, 1].min() + 0.9; heel = Q[Q[:, 2].argmin()]; toe = Q[Q[:, 2].argmax()]
        a = np.array([Q[lo, 0].mean(), Q[:, 1].min() + 0.45, heel[2] + 0.5]); b = np.array([Q[lo, 0].mean(), Q[:, 1].min() + 0.3, toe[2] - 0.5])
        t = np.clip(((Q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); O = a + t[:, None] * (b - a); dr = Q - O; L = np.linalg.norm(dr, axis=1, keepdims=True) + 1e-9; dr /= L
        den = dr @ eq[:, :3].T; num = -(O @ eq[:, :3].T + eq[:, 3]); tt = np.where(den > 1e-9, num / np.maximum(den, 1e-9), 1e9).min(1)
        k = sst(ANK + 0.28, ANK - 0.05, V0[idx, 1])[:, None]
        Q2 = O + dr * (np.maximum(tt, L[:, 0])[:, None] + 0.07); Q2 = Q + (Q2 - Q) * k
        Q2[:, 1] = np.maximum(Q2[:, 1], Q[:, 1].min() - 0.12); P[idx] = Q2
    return P

# ---------- Mains détendues ----------
# Le squelette du jeu n'a pas d'os de doigts : la main garde donc pour toujours la forme qu'on lui donne ici.
# Au repos MakeHuman, les doigts sont tendus et écartés et la main est fléchie d'environ 15° par rapport à l'avant-bras.
# On pose les doigts avec le squelette complet « game_engine » (doigts serrés, légèrement repliés, pouce ramené vers l'index)
# et on aligne la main sur l'avant-bras, avant que les poids des doigts soient fondus dans l'os de la main.
CURL = {'index': (12, 20, 11), 'middle': (17, 23, 12), 'ring': (20, 26, 14), 'pinky': (24, 27, 15)}   # flexion des trois phalanges, degrés
THUMB = (24, 10, 12)
_WTOT = np.zeros(19158)
for _l in WEI.values():
    for _vi, _w in _l: _WTOT[_vi] += _w
def _rot(axis, deg):
    a = axis / np.linalg.norm(axis); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def relax_hands(P, together=0.8):
    P0 = P; P = P.copy(); out = np.zeros_like(P); ws = np.zeros(len(P))
    jp = lambda b, e='head': cube(P0, RIG[b][e]['cube_name']); unit = lambda v: v / np.linalg.norm(v)
    for s, sx in (('l', 1), ('r', -1)):
        h = jp('hand_' + s); fore = unit(h - jp('lowerarm_' + s)); ax = unit(jp('middle_01_' + s) - h)
        palm = -sx * unit(np.cross(jp('index_01_' + s) - h, jp('pinky_01_' + s) - h))      # normale du côté de la paume
        c = np.cross(ax, fore); Rw = _rot(c, np.degrees(np.arcsin(min(1, np.linalg.norm(c))))); tw = h - Rw @ h   # poignet : la main prolonge l'avant-bras
        mats = {'hand_' + s: (Rw, tw)}
        def chain(names, rots):
            R, t = Rw, tw
            for nm, Rl in zip(names, rots): j = jp(nm); t = R @ (j - Rl @ j) + t; R = R @ Rl; mats[nm] = (R, t)
        mid = unit(jp('middle_01_' + s, 'tail') - jp('middle_01_' + s)); mid = unit(mid - (mid @ palm) * palm)
        for f, cu in CURL.items():
            nm = [f'{f}_0{k}_{s}' for k in (1, 2, 3)]; d = unit(jp(nm[0], 'tail') - jp(nm[0])); flex = np.cross(d, palm)
            sp = np.cross(unit(d - (d @ palm) * palm), mid); a = np.degrees(np.arcsin(min(1, np.linalg.norm(sp)))) * together
            chain(nm, [_rot(flex, cu[0]) @ (_rot(sp, a) if a > 0.05 else np.eye(3)), _rot(flex, cu[1]), _rot(flex, cu[2])])
        nm = [f'thumb_0{k}_{s}' for k in (1, 2, 3)]; a = np.cross(unit(jp(nm[0], 'tail') - jp(nm[0])), unit(jp('index_01_' + s, 'tail') - jp('index_01_' + s)))
        chain(nm, [_rot(a, k) for k in THUMB])
        for b, (R, t) in mats.items():
            for vi, w in WEI.get(b, []): out[vi] += w * (R @ P0[vi] + t); ws[vi] += w
    m = ws > 0; rest = np.maximum(_WTOT[m] - ws[m], 0)   # part des autres os (avant-bras) : le sommet y garde sa place
    P[m] = (out[m] + rest[:, None] * P0[m]) / (ws[m] + rest)[:, None]
    return P

bodyMask = np.zeros(19158, bool); bodyMask[:13380] = True; bodyV = np.where(bodyMask)[0]
from scipy.sparse import coo_matrix, identity
_e = np.concatenate([bodyF[:, [i, (i + 1) % 4]] for i in range(4)]); _e = np.concatenate([_e, _e[:, ::-1]])
ADJ = coo_matrix((np.ones(len(_e)), (_e[:, 0], _e[:, 1])), shape=(19158, 19158)).tocsr(); ADJ.data[:] = 1
_deg = np.asarray(ADJ.sum(1)).ravel(); ADJ = (coo_matrix((1 / np.maximum(_deg, 1), (np.arange(19158), np.arange(19158))), shape=(19158, 19158)).tocsr() @ ADJ) + coo_matrix(((_deg == 0).astype(float), (np.arange(19158), np.arange(19158))), shape=(19158, 19158)).tocsr()
def build(p):
    P = V0 + macro(p) + details(p)
    J = {k: cube(P, k) for k in J0}
    N = vnormals(P, bodyF)
    shoe, pants, shirt = regions(V0, armT0, legT0, wArm, wLeg, wHead, p)
    P = shoeify(P, N)
    ms = (shirt & bodyMask).astype(float); mp = (pants & bodyMask).astype(float)
    for _ in range(2): ms = ADJ @ ms; mp = ADJ @ mp
    # Ourlets (manche, col, bas de jambe) : le tissu garde son épaisseur jusqu'au bord puis s'arrête net, avec un petit
    # bourrelet de couture juste avant ; la peau reprend en dessous (c'est la marche qui fait lire un vrai ourlet).
    dn = np.linalg.norm((V0 - (NECK + [0, -0.3, 0.2])) * [1, 1.35, 0.85], axis=1); sl = 1.86 if p['long'] else 0.6; ll = 0.92 if p['shorts'] else 1.9
    hemA = np.where(wArm > 0.5, sst(sl + 0.012, sl - 0.04, armT0), 1); hemL = np.where(wLeg > 0.5, sst(ll + 0.012, ll - 0.04, legT0), 1)
    rollA = np.where(wArm > 0.5, sst(sl - 0.16, sl - 0.08, armT0) * sst(sl + 0.01, sl - 0.03, armT0), 0); rollL = np.where(wLeg > 0.5, sst(ll - 0.16, ll - 0.08, legT0) * sst(ll + 0.01, ll - 0.03, legT0), 0)
    ms *= hemA * sst(0.8, 1.1, dn); mp *= hemL
    loose = p.get('loose', 0.3)   # ampleur : plus de gonflement et plus de lissage, le tissu suit moins le corps
    tS = (0.17 if not p['long'] else 0.19) + 0.14 * loose; tP = 0.1 + 0.07 * loose
    infl = mp * tP + ms * tS
    # Cheveux : volume franc à partir de la lisière (bord net à ~1 cm), plus épais sur le dessus et l'arrière, légèrement grumeleux (mèches)
    topY = P[bodyV, 1].max()   # sommet du crâne nu : la taille du personnage ne compte pas les cheveux
    hl = hairline(V0, p); sc = sst(-0.02, 0.17, hl) * (wHead > 0.5) * bodyMask   # rampe de 2 cm : pas de marche ni de tempes nues
    top = 0.55 + 0.45 * sst(7.2, 8.2, V0[:, 1]) + 0.25 * sst(0.0, -0.9, V0[:, 2] - HEADC[2]) * sst(6.6, 7.4, V0[:, 1])
    clump = 1 + 0.3 * (noise(V0, 7.0, 2) - 0.5)
    Pb = P.copy()   # crâne nu, lu par la coque de cheveux (extras)
    if p['style'] in SHELL: sc = sc * 0.35   # sous une coque, le gonflement du cuir chevelu n'est plus qu'une sous-couche
    P1 = P + N * (infl + sc * p['vol'] * top * clump)[:, None]
    # Lissage de Taubin (passe λ puis passe µ < 0) : il gomme le relief du corps sous le tissu (poitrine, abdomen) sans faire
    # rétrécir le vêtement, contrairement au lissage laplacien simple qui ramenait tout contre la peau.
    nit = 14 + int(12 * loose)
    for it in range(nit):
        k = np.clip(ms * 0.7 + (mp * 0.5 if it < 5 + int(5 * loose) else 0), 0, 0.7)[:, None]
        P1 = P1 + (ADJ @ P1 - P1) * k * 0.6; P1 = P1 + (ADJ @ P1 - P1) * k * -0.63
    d = ((P1 - P) * N).sum(1)
    need = np.maximum(mp * (tP * 0.75 + 0.025 * rollL), ms * (tS * (0.4 + 0.2 * (1 - loose)) + 0.025 * rollA))
    lack = np.maximum(0, need - d); P = P1 + N * lack[:, None]
    P = relax_hands(P)
    # Normales du tissu lissées : le lissage de Taubin laisse de petites ondulations qui, éclairées, faisaient des taches
    # sombres sur les hauts clairs ; la silhouette garde son relief, seule l'ombre est adoucie.
    N = vnormals(P, bodyF); Ns = N.copy()
    for _ in range(5): Ns = ADJ @ Ns
    mc = np.clip(ms + mp, 0, 1)[:, None]; N = N * (1 - mc) + Ns / (np.linalg.norm(Ns, axis=1, keepdims=True) + 1e-12) * mc
    return P, J, N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12), topY, Pb

PROFILES = json.load(open(os.path.join(os.path.dirname(__file__), 'profiles.json')))

# ---------- Rastérisation dans l'espace texture ----------
def raster(uv, tris, attrs, size, depth=None):
    """uv (n,2) en 0..1 (origine en bas), attrs (n,k). Renvoie carte (size,size,k) et masque. depth : garde la plus grande valeur."""
    out = np.zeros((size, size, attrs.shape[1]), np.float32); zb = np.full((size, size), -1e9, np.float32); ok = np.zeros((size, size), bool)
    px = uv * size
    for t in tris:
        p = px[t]; x0, y0 = np.floor(p.min(0) - 1).astype(int); x1, y1 = np.ceil(p.max(0) + 1).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(d) < 1e-12: continue
        a = ((p[1, 1] - p[2, 1]) * (xs - p[2, 0]) + (p[2, 0] - p[1, 0]) * (ys - p[2, 1])) / d
        b = ((p[2, 1] - p[0, 1]) * (xs - p[2, 0]) + (p[0, 0] - p[2, 0]) * (ys - p[2, 1])) / d
        c = 1 - a - b; e = -0.75 / max(1.0, np.sqrt(abs(d)))   # léger débord pour couvrir les coutures
        m = (a >= e) & (b >= e) & (c >= e)
        if not m.any(): continue
        val = a[..., None] * attrs[t[0]] + b[..., None] * attrs[t[1]] + c[..., None] * attrs[t[2]]
        yy = size - 1 - (ys[m] - 0.5).astype(int); xx = (xs[m] - 0.5).astype(int)
        if depth is not None:
            z = (a * depth[t[0]] + b * depth[t[1]] + c * depth[t[2]])[m]; inside = (a[m] >= 0) & (b[m] >= 0) & (c[m] >= 0)
            win = z > zb[yy, xx] + np.where(inside, 0, 1e6) * 0 if True else None
            win = (z > zb[yy, xx]) & (inside | ~ok[yy, xx])
            yy, xx, z, v2 = yy[win], xx[win], z[win], val[m][win]; zb[yy, xx] = z; out[yy, xx] = v2; ok[yy, xx] = True
        else:
            inside = (a[m] >= 0) & (b[m] >= 0) & (c[m] >= 0); win = inside | ~ok[yy, xx]
            out[yy[win], xx[win]] = val[m][win]; ok[yy[win], xx[win]] = True
    return out, ok

# Projection cylindrique du visage (seconde carte, plus fine)
FZ = HEADC[2]; FY0, FY1, FTH = 6.0, 8.45, 1.45
def face_uv(P):
    th = np.arctan2(P[:, 0], P[:, 2] - FZ); return np.stack([0.5 + th / (2 * FTH), (P[:, 1] - FY0) / (FY1 - FY0)], 1), th

# ---------- Simplification partagée par tous les profils ----------
NEUTRAL = dict(male=0.5, old=0, eth={'caucasian': 1}, muscle=0, weight=0, height=0, seed=1, shorts=False, long=False, vol=0.1)
def decimate():
    P = relax_hands(shoeify(V0, None))[RVv]; tc = V0[RVv[TRI]]; yc = tc[:, :, 1].mean(1); body = np.array(TG) == 'body'
    hand = W[RVv[TRI]][:, :, bi('hand_l', 'hand_r')].sum(2).mean(1) > 0.5
    reg = {'tete': body & (yc > NECK[1] - 0.2), 'mains': body & hand, 'pieds': body & (yc < ANK + 0.28)}
    reg['corps'] = body & ~reg['tete'] & ~reg['mains'] & ~reg['pieds']
    ratio = {'tete': (0.62, 0.17), 'mains': (0.30, 0.07), 'pieds': (0.10, 0.05), 'corps': (0.50, 0.17)}
    meta = dict(nv=len(P), regions=[dict(name=k, n=int(m.sum() * 3), hi=ratio[k][0], lo=ratio[k][1]) for k, m in reg.items()])
    with open(f'{OUT}/decim.bin', 'wb') as f:
        f.write(P.astype(np.float32).tobytes()); f.write(UV.astype(np.float32).tobytes())
        for m in reg.values(): f.write(TRI[m].astype(np.uint32).tobytes())
    json.dump(meta, open(f'{OUT}/decim.json', 'w'))
    print(subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decim.mjs'), OUT], capture_output=True, text=True).stdout)
    o = json.load(open(f'{OUT}/decim.out.json')); eyes = TRI[~body].reshape(-1)
    return np.concatenate([np.array(o['hi']), eyes]).reshape(-1, 3), np.concatenate([np.array(o['lo']), eyes]).reshape(-1, 3)

# ---------- Peinture procédurale (fonction de la position de base) ----------
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.0
def paint(P, aT, lT, wa, wl, wh, p, pi):
    n = len(P); x, y, z = P.T; th = np.arctan2(x, z - FZ); ath = np.abs(th); front = z > FZ - 0.2
    skin = hexc(p['skin']); hair = hexc(p['hair']); lips = hexc(p['lips'])
    n1 = noise(P, 1.3); n2 = noise(P, 9.0, 2); n3 = noise(P, 30.0, 2)
    col = skin[None] * (0.955 + 0.07 * n1 + 0.035 * (n3 - 0.5))[:, None]
    red = skin * [1.07, 0.86, 0.84]
    head = (wh > 0.5) & (y > 5.9)
    def blend(c, m, a=1.0):
        nonlocal col; m = (np.clip(m, 0, 1) * a)[:, None]; col = col * (1 - m) + np.asarray(c) * m
    # joues, nez, oreilles
    blend(red, np.exp(-(((ath - 0.55) / 0.3) ** 2 + ((y - 6.93) / 0.28) ** 2)) * head * front, 0.5)
    blend(red, np.exp(-((ath / 0.16) ** 2 + ((y - 6.92) / 0.16) ** 2)) * head * front, 0.35)
    blend(red, head * (ath > 1.25) * (ath < 1.9) * sst(7.6, 7.3, y) * sst(6.6, 6.8, y), 0.3)
    # orbites légèrement plus sombres, pli sous la lèvre
    blend(skin * 0.8, np.exp(-(((ath - 0.25) / 0.17) ** 2 + ((y - 7.31) / 0.13) ** 2)) * head * front, 0.3 + 0.2 * p['old'])
    # narines (deux ombres sous la pointe du nez), sillon naso-génien discret chez tous, plus net avec l'âge
    blend(skin * 0.7, np.exp(-(((ath - 0.1) / 0.045) ** 2 + ((y - 6.84) / 0.02) ** 2)) * head * front, 0.3)
    blend(skin * 0.8, head * front * np.exp(-((ath - 0.3 - (6.9 - y) * 0.3) / 0.025) ** 2) * sst(6.6, 6.72, y) * sst(6.95, 6.88, y), 0.12 + 0.3 * p['old'])
    # caroncule rosée au coin interne de l'œil, rougeur des coudes et des genoux, taches de rousseur
    blend(red * [1.05, 0.9, 0.9], np.exp(-(((ath - 0.135) / 0.02) ** 2 + ((y - 7.27) / 0.016) ** 2)) * head * front, 0.6)
    blend(red, np.exp(-((aT - 1.0) / 0.1) ** 2) * (wa > 0.5) * (~head), 0.18); blend(red, np.exp(-((lT - 1.0) / 0.08) ** 2) * (wl > 0.5) * (~head), 0.15)
    if p.get('freckles', 0) > 0:
        fr = noise(P * [1, 1, 1] + 3.1, 70.0, 1); blend(skin * [0.72, 0.62, 0.58], sst(0.78, 0.86, fr) * np.exp(-(((ath - 0.45) / 0.45) ** 2 + ((y - 6.95) / 0.35) ** 2)) * head * front, 0.6 * p['freckles'])
    if p['old'] > 0.4:
        blend(skin * 0.78, head * front * np.exp(-((y - 7.9 - 0.02 * np.sin(th * 9)) / 0.012) ** 2) * (ath < 0.6), 0.3)
        blend(skin * 0.78, head * front * np.exp(-((y - 8.02 - 0.02 * np.sin(th * 7 + 1)) / 0.012) ** 2) * (ath < 0.55), 0.25)
        blend(skin * 0.75, head * front * np.exp(-((ath - 0.33 - (6.95 - y) * 0.35) / 0.018) ** 2) * sst(6.55, 6.7, y) * sst(6.95, 6.85, y), 0.35)
    # lèvres
    w = np.clip(1 - (ath / 0.215) ** 2, 0, 1); line = 6.622 - 0.012 * np.cos(th * 16) * (ath < 0.1) + 0.02 * (ath / 0.2) ** 2
    up = line + 0.075 * w ** 0.8 * (1 - 0.22 * np.exp(-(th / 0.035) ** 2)); lowr = line - 0.105 * w ** 0.7
    lipm = head * front * (ath < 0.215) * sst(0, 0.012, up - y) * sst(0, 0.014, y - lowr)
    blend(lips * (0.92 + 0.12 * sst(line, lowr, y))[:, None], lipm, 0.86 if p['lashes'] else 0.6)
    blend(lips * 0.45, head * front * (ath < 0.2) * np.exp(-((y - line) / 0.007) ** 2), 0.75)
    blend(lips * 0.8, lipm * (0.5 + 0.5 * np.sin(th * 190 + y * 30)), 0.25)
    # barbe et moustache
    if p['beard'] > 0:
        jaw = sst(6.9, 6.72, y) * sst(0.25, 0.4, ath) + sst(6.62, 6.5, y) * (ath <= 0.4) + sst(6.82, 6.74, y) * sst(6.66, 6.7, y) * (ath < 0.36)
        side = 0.85 * sst(7.2, 6.85, y) * sst(0.8, 1.15, ath) * sst(1.5, 1.3, ath)
        bm = np.clip(np.maximum(jaw, side), 0, 1) * sst(5.95, 6.25, y) * head * (ath < 1.5) * (1 - lipm)
        blend(hair * (0.75 + 0.5 * n3)[:, None], bm * np.clip(0.45 + 1.1 * n2, 0, 1), min(1, p['beard'] * 1.15))
    else:
        if p['male'] > 0.5: blend(skin * [0.82, 0.84, 0.88], sst(6.9, 6.7, y) * sst(5.95, 6.2, y) * head * front * (ath < 1.3) * (1 - lipm), 0.16)
    # sourcils
    bx = np.clip((ath - 0.075) / 0.36, 0, 1); by = 7.475 + 0.055 * np.sin(bx * 2.4) - 0.02 * bx + (0.012 if p['male'] < 0.5 else 0)
    bt = (0.034 if p['male'] > 0.5 else 0.022) * (p['brow'] / 5) * (1 - 0.72 * bx ** 1.6) * sst(0.0, 0.08, bx)
    brm = head * front * (ath > 0.075) * (ath < 0.435) * sst(bt, bt * 0.45, np.abs(y - by))
    blend(np.minimum(hair, skin * 0.55) * 0.8, brm * (0.5 + 0.5 * n3) * (0.55 + 0.45 * np.sin(th * 230 + y * 90) ** 2), 0.95)
    # cils et paupière
    ex = (ath - 0.252) / 0.108; ey = np.sqrt(np.clip(1 - ex ** 2, 0, 1)); lid = 7.283 + 0.047 * ey; low = 7.283 - 0.036 * ey
    lm = head * front * (np.abs(ex) < 1.08) * np.exp(-((y - lid) / (0.011 if p['lashes'] else 0.007)) ** 2)
    blend([0.05, 0.035, 0.03], lm, 0.95 if p['lashes'] else 0.7)
    blend(skin * 0.62, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - low) / 0.006) ** 2), 0.45)
    blend(skin * 0.72, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - (lid + 0.05)) / 0.012) ** 2), 0.4)
    # cheveux du crâne
    hl = hairline(P, p) + (n2 - 0.5) * 0.07 + (n3 - 0.5) * 0.05
    d = P - HEADC; az = np.arctan2(d[:, 0], d[:, 2]); strand = noise(np.stack([az * 6.0, y * 0.5, np.zeros(n)], 1), 6.0, 2)
    fine = noise(np.stack([az * 18.0, y * 1.1, np.zeros(n) + 2], 1), 9.0, 2)
    if p['style'] in SHELL:   # sous une coque : même ton que le bord de la coque, et la peinture s'efface sur 2 cm sous la lisière (pas de bande sombre en nuque)
        hm = sst(-0.2, 0.0, hl) * (wh > 0.4) * (y > 6.2); tone = 0.85 + 0.45 * strand + 0.25 * (fine - 0.5)
        blend(hair * np.clip(tone, 0.3, 1.5)[:, None], hm, 1.0)
    elif p['style'] == 3:   # tondu : la peau transparaît sous un poivre-et-sel fin, bord en dégradé de 1,5 cm
        dots = noise(np.stack([az * 40.0, y * 2.2, np.zeros(n) + 5], 1), 11.0, 2)
        hm = sst(-0.15, 0.03, hl) * (wh > 0.4) * (y > 6.2); stub = np.clip(0.3 + 0.9 * (dots - 0.4) + 0.25 * (fine - 0.5), 0, 1)
        blend(hair * 0.9 * (0.8 + 0.4 * strand)[:, None], hm * stub, 0.75)
    else:
        hm = sst(-0.035, 0.035, hl) * (wh > 0.4) * (y > 6.2)
        tone = (0.55 + 0.7 * strand + 0.35 * (fine - 0.5)) * (0.8 + 0.2 * sst(0.0, 0.3, hl))
        blend(hair * np.clip(tone, 0.3, 1.5)[:, None], hm, 1.0)
        blend(skin * 0.85, (1 - hm) * (wh > 0.4) * sst(-0.1, -0.01, hl) * (y > 6.9), 0.25 * min(1, p['vol'] / 0.2))   # ombre d'un centimètre sous la lisière, discrète
    # vêtements
    shoe, pants, shirt = regions(P, aT, lT, wa, wl, wh, p)
    fold = noise(P * [1.6, 0.5, 1.6], 2.2, 3); weave = n3
    pc = hexc(p['pants']); col[pants] = (pc[None] * (0.9 + 0.14 * fold + 0.05 * (weave - 0.5))[:, None])[pants]
    col[shirt] = (np.ones(3)[None] * (0.93 + 0.08 * fold + 0.03 * (weave - 0.5))[:, None])[shirt]   # plis légers : plus forts, ils lisaient comme des taches
    dn = np.linalg.norm((P - (NECK + [0, -0.3, 0.2])) * [1, 1.35, 0.85], axis=1)
    col[shirt & (dn < 0.87)] *= 0.86; col[shirt & (dn < 0.87) & (dn > 0.84)] *= 0.9   # col côtelé
    sl = 1.86 if p['long'] else 0.6; ll = 0.92 if p['shorts'] else 1.9
    def hem(mask, T, t0, wb):
        # bande cousue (deux surpiqûres) au bord du tissu, et ombre portée sur la peau juste en dessous
        band = mask & wb & (T > t0 - 0.09) & (T <= t0); col[band] *= 0.9
        col[band & (np.abs(T - (t0 - 0.02)) < 0.006)] *= 0.82; col[band & (np.abs(T - (t0 - 0.07)) < 0.006)] *= 0.86
        under = (~mask) & wb & (T > t0) & (T < t0 + 0.3); col[under] *= (0.7 + 0.3 * sst(t0, t0 + 0.3, T))[under][:, None]
    hem(shirt, aT, sl, wa > 0.5); hem(pants | shoe, lT, ll, wl > 0.5)
    sc = [hexc(h) for h in ('e9e6e0', '23242a', '3a2c22', 'd8d2c4', '1d2a44')][pi % 5]
    soleY = y < (-8.18 + 0.02); col[shoe] = sc * (0.9 + 0.2 * n1[shoe])[:, None]; col[shoe & (y < -8.02)] = [0.93, 0.92, 0.9]
    matid = np.zeros(n, np.uint8); matid[shirt] = 1; matid[pants] = 2; matid[shoe] = 3; matid[hm > 0.5] = 4
    return np.clip(col, 0, 1), shirt, matid

def swatches(img, p):
    """Œil, mèche de cheveux et monture dans les zones vides de la carte du corps (coordonnées en pixels, 1024)."""
    yy, xx = np.mgrid[512:612, 14:114].astype(np.float32); r = np.hypot(xx - 64, yy - 560) / 46
    iris = hexc(p['eyes']); ang = np.arctan2(yy - 560, xx - 64)
    c = np.ones((100, 100, 3)) * [0.93, 0.91, 0.89] * (1 - 0.22 * np.clip(r, 0, 1) ** 2)[..., None]
    fib = 0.75 + 0.35 * np.sin(ang * 23) * np.sin(ang * 7 + 1); ir = iris[None, None] * (0.55 + 0.75 * (r / 0.5))[..., None] * fib[..., None]
    m = sst(0.5, 0.46, r)[..., None]; c = c * (1 - m) + np.clip(ir, 0, 1) * m
    m = sst(0.5, 0.46, r) * sst(0.4, 0.5, r); c = c * (1 - 0.55 * m[..., None])
    m = sst(0.21, 0.18, r)[..., None]; c = c * (1 - m) + np.array([0.02, 0.02, 0.025]) * m
    hlm = np.exp(-(((xx - 55) / 4.5) ** 2 + ((yy - 550) / 4.5) ** 2))[..., None]; c = c * (1 - hlm) + hlm
    img[512:612, 14:114] = c
    hair = hexc(p['hair']); xs = np.arange(4, 124); st = 0.74 + 0.5 * gaussian_filter(np.random.default_rng(3).random(120), 0.9)
    img[620:800, 4:124] = hair[None, None] * st[None, :, None] * np.linspace(1.05, 0.85, 180)[:, None, None]
    img[806:840, 4:60] = [0.06, 0.06, 0.07]
    # Coque de cheveux (T17) : nappe 168 × 144 px en haut à droite ; u = |azimut| (miroir gauche/droite), v = du sommet (0) à la lisière (1).
    # Mèches dans le sens du coiffage (colonnes), racines plus sombres au sommet, pointes plus claires vers la lisière, deux échelles.
    r = np.random.default_rng(p['seed'] + 40); yy, xx = np.mgrid[0:144, 0:168].astype(np.float32); v = yy / 143
    wob = 2.5 * np.sin(v * 7 + r.random() * 6) + 1.5 * np.sin(v * 19 + 1); xs = xx + wob   # les mèches ondulent légèrement
    coarse = gaussian_filter(r.random(168), 1.6); fine = gaussian_filter(r.random(168 * 2), 0.5)
    sx = lambda a, scale=1: a[(np.round(xs * scale).astype(int) % len(a))]
    st = 0.62 + 0.55 * sx(coarse) + 0.3 * (sx(fine, 2) - 0.5); st = st * (1 - 0.18 * np.exp(-((v - 0.28) / 0.1) ** 2) * (sx(coarse) < 0.5))
    shade = (0.74 + 0.4 * v) * (1 + 0.32 * np.exp(-((v - 0.22) / 0.14) ** 2))   # racines sombres au sommet, reflet sur le dessus
    tone = 0.9 + 0.2 * gaussian_filter(r.random((144, 168)), 9)   # variation lente de ton d'une zone à l'autre
    dark = 1 - np.clip(hair.mean() / 0.45, 0, 1)   # cheveux sombres : les mèches claires sont ajoutées, pas seulement multipliées
    sheen = (0.05 + 0.1 * dark) * (sx(coarse) > 0.58) * (0.4 + 0.6 * np.exp(-((v - 0.22) / 0.2) ** 2)) + 0.03 * dark * (sx(fine, 2) - 0.5)
    img[32:176, 848:1016] = np.clip(hair[None, None] * (st * shade * tone)[..., None] + sheen[..., None] * np.array([1.0, 0.95, 0.9]), 0, 1)
    return img

def detail(img, matid, size, seed):
    """Grain fin en espace texture : pores et micro-variations sur la peau, trame et maille sur le tissu, rien sur les cheveux."""
    r = np.random.default_rng(seed); k = 1024 / size
    pores = gaussian_filter(r.random((size, size)), 0.7 * k) - 0.5; micro = gaussian_filter(r.random((size, size)), 2.2 * k) - 0.5
    weave = gaussian_filter(r.random((size, size)), 0.5 * k) - 0.5
    yy, xx = np.mgrid[0:size, 0:size]; knit = np.sin(xx * np.pi / (1.6 * k)) * np.sin(yy * np.pi / (1.6 * k))
    g = np.ones((size, size), np.float32)
    skin = matid == 0; cloth = (matid == 1) | (matid == 2)
    g[skin] = 1 + 0.07 * pores[skin] + 0.08 * micro[skin]
    g[cloth] = 1 + 0.09 * weave[cloth] + 0.03 * knit[cloth]
    return img * g[..., None]

def fill(img, ok):
    from scipy.ndimage import distance_transform_edt
    idx = distance_transform_edt(~ok, return_distances=False, return_indices=True); return img[idx[0], idx[1]]

# ---------- Petites géométries rigides (monture, chignon, mèches) ----------
def tube(a, b, r, seg=6):
    a, b = np.array(a, float), np.array(b, float); d = b - a; d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0.3]); u /= np.linalg.norm(u); v = np.cross(d, u)
    ang = np.arange(seg) * 2 * np.pi / seg; ring = np.cos(ang)[:, None] * u + np.sin(ang)[:, None] * v
    Vv = np.concatenate([a + ring * r, b + ring * r]); Nn = np.concatenate([ring, ring]); T = []
    for i in range(seg): j = (i + 1) % seg; T += [[i, j, seg + i], [j, seg + j, seg + i]]
    return Vv, Nn, np.array(T)
def torus(c, R, r, n=18, m=5):
    Vv, Nn, T = [], [], []
    for i in range(n):
        a = i * 2 * np.pi / n; ctr = np.array(c) + [R * np.cos(a), R * np.sin(a) * 0.86, 0]; rad = np.array([np.cos(a), np.sin(a), 0])
        for j in range(m):
            b = j * 2 * np.pi / m; nn = rad * np.cos(b) + np.array([0, 0, 1]) * np.sin(b); Vv.append(ctr + nn * r); Nn.append(nn)
            i2, j2 = (i + 1) % n, (j + 1) % m; T += [[i * m + j, i2 * m + j, i * m + j2], [i2 * m + j, i2 * m + j2, i * m + j2]]
    return np.array(Vv), np.array(Nn), np.array(T)
def sphere(c, r, n=12, m=8):
    Vv, T = [], []
    for j in range(m + 1):
        for i in range(n): a = i * 2 * np.pi / n; b = j * np.pi / m; Vv.append([np.sin(b) * np.cos(a), np.cos(b), np.sin(b) * np.sin(a)])
    for j in range(m):
        for i in range(n): i2 = (i + 1) % n; T += [[j * n + i, j * n + i2, (j + 1) * n + i], [j * n + i2, (j + 1) * n + i2, (j + 1) * n + i]]
    Nn = np.array(Vv); return np.array(c) + Nn * r, Nn, np.array(T)[:, ::-1]
HAIR_UV = lambda Vv: np.stack([(8 + (np.arctan2(Vv[:, 0], Vv[:, 2] - HEADC[2]) / np.pi * 0.5 + 0.5) * 112) / 1024, 1 - (630 + np.clip((8.7 - Vv[:, 1]) / 3.4, 0, 1) * 160) / 1024], 1)
DARK_UV = lambda Vv: np.tile([[30 / 1024, 1 - 822 / 1024]], (len(Vv), 1))
SHELL = (0, 1)   # styles qui reçoivent une coque de cheveux (court, carré) ; 2 = chignon (sphère), 3 = tondu (peint, sans coque)
EAR = (np.abs(V0[:, 0]) > 0.76) & (V0[:, 1] < 7.5)   # oreilles du maillage de base : exclues du rayon du crâne (sinon la coque faisait une marche au-dessus de l'oreille)
def orient(Vv, Nn, T):
    """Un seul sens d'enroulement, vers l'extérieur : les normales ne sont plus embarquées (pack.py), le client les recalcule
    à partir des triangles. Un chignon enroulé à l'envers faisait un disque sombre, un carré à double face une normale nulle."""
    fn = np.cross(Vv[T[:, 1]] - Vv[T[:, 0]], Vv[T[:, 2]] - Vv[T[:, 0]]); flip = (fn * Nn[T].mean(1)).sum(1) < 0
    T = T.copy(); T[flip] = T[flip][:, ::-1]; return Vv, Nn, T
def hair_shell(p, Pb, J):
    """Coque de cheveux (T17) : surface décalée du crâne nu de 1,5 à 3 cm (plus épaisse dessus et derrière), qui s'amincit
    jusqu'à rentrer sous la peau à la lisière (bord en biseau sur les deux derniers centimètres, dernier rang 5 mm sous la peau).
    Grille azimut × rangs : calotte sphérique autour d'un centre au milieu du crâne jusqu'à l'équateur, puis rangs cylindriques
    qui descendent jusqu'à la lisière, pôle au sommet. Les rangs se resserrent vers la lisière pour que le bord suive sa courbe.
    Carré (style 1) : même calotte, puis des rangs qui tombent droit (oreilles comprises dans le rayon) jusqu'au niveau du cou ;
    devant, le bas remonte en S jusqu'à la lisière de la tempe (pas de pointe sous la mâchoire)."""
    bob = p['style'] == 1
    hv = np.where((wHead > 0.5) & bodyMask & (V0[:, 1] > 6.0))[0]; hl = hairline(V0[hv], p); Q = Pb[hv]; ear = EAR[hv]
    top = Q[:, 1].max(); edge = np.abs(hl) < 0.1; inh = (hl > -0.25) & ~ear
    rh = np.hypot(Q[inh, 0], Q[inh, 2] - Q[inh, 2].mean()).max(); c = np.array([0, top - rh * 0.95, Q[inh, 2].mean()])
    d = Q - c; rr = np.linalg.norm(d, axis=1); dn = d / rr[:, None]; az = np.arctan2(d[:, 0], d[:, 2]); el = np.arccos(np.clip(dn[:, 1], -1, 1)); rxz = np.hypot(d[:, 0], d[:, 2])
    M, K, K2 = (24, 7, 4) if bob else (26, 9, 0); thick = 0.15 + 0.16 * p['vol'] / 0.3   # 1,5 cm + jusqu'à 1,6 cm sur le dessus
    ts = np.linspace(0, 1, K + 1)[1:] ** 0.8   # rangs plus serrés vers la lisière
    azs = np.linspace(-np.pi, np.pi, M, endpoint=False); yh = np.zeros(M); elh = np.zeros(M)
    for i, a in enumerate(azs):
        sel = edge & (np.abs(((az - a + np.pi) % (2 * np.pi)) - np.pi) < 0.22)
        yh[i] = (Q[sel, 1].mean() if sel.any() else Q[edge, 1].min()) + 0.1 * sst(1.6, 2.4, abs(a)); elh[i] = el[sel].mean() if sel.any() else np.pi / 2   # nuque : 1 cm au-dessus de la lisière peinte
    yh = gaussian_filter(yh, 0.7, mode='wrap'); elh = np.minimum(gaussian_filter(elh, 0.7, mode='wrap'), np.pi / 2)
    def radius(a, e):   # rayon du crâne dans la direction (a, e) : plus grande projection des sommets d'un petit cône
        dd = np.array([np.sin(e) * np.sin(a), np.cos(e), np.sin(e) * np.cos(a)]); cosang = dn @ dd
        sel = (cosang > np.cos(0.2)) & inh; return (rr[sel] * cosang[sel]).max() if sel.any() else rh
    def radius_cyl(a, y, ears=False):   # rayon horizontal à la hauteur y (maximum cumulé vers le bas : la coque tombe droit)
        sel = (inh | (ears & ear)) & (np.abs(((az - a + np.pi) % (2 * np.pi)) - np.pi) < 0.2) & (Q[:, 1] >= y - 0.1); return rxz[sel].max() if sel.any() else rh
    drop = lambda a: sst(1.2, 2.0, abs(a))   # carré : part de la longueur qui pend (0 devant la tempe, 1 derrière l'oreille)
    vcap = 0.6 if bob else 1.0   # part de la nappe de mèches réservée à la calotte
    Vv = [c + [0, radius(0, 0) + thick * 1.1, 0]]; Nn = [np.array([0, 1.0, 0])]; UVs = [[0.5, 0.0]]; rlast = np.zeros(M)
    for t in ts:
        for i, a in enumerate(azs):
            Ls = elh[i] * rh; L = Ls + max(0, c[1] - yh[i]) * (elh[i] >= np.pi / 2 - 1e-3); s_ = t * L
            if s_ <= Ls: e = s_ / rh; r = radius(a, e); dd = np.array([np.sin(e) * np.sin(a), np.cos(e), np.sin(e) * np.cos(a)]); base = c
            else: e = np.pi / 2; r = radius_cyl(a, c[1] - (s_ - Ls)); dd = np.array([np.sin(a), 0, np.cos(a)]); base = np.array([c[0], c[1] - (s_ - Ls), c[2]])
            w = thick * (0.55 + 0.55 * np.cos(e) ** 2 + 0.35 * max(0, -np.cos(a)) * np.sin(e) ** 2) * (1 - 0.4 * sst(1.6, 2.4, abs(a)) * sst(0.5, 1.0, t))   # dessus et arrière plus épais, nuque dégradée
            w = w * (1 + 0.12 * (noise(np.array([[a * 1.5, e * 2, 0]]), 1.0, 2)[0] - 0.5))
            feather = w * sst(0.93, 0.8, t) - 0.012 * sst(0.8, 0.93, t) - 0.04 * sst(0.93, 1.0, t)   # biseau : 0 à 1,5 cm de la lisière, dernier rang 5 mm sous la peau
            if bob: w = feather + (w * 0.5 + 0.03 - feather) * drop(a) * sst(0.7, 1.0, t)   # le carré ne rentre sous la peau que devant
            else: w = feather
            rlast[i] = r + w; Vv.append(base + dd * (r + w)); Nn.append(dd); UVs.append([abs(a) / np.pi, t * vcap])
    yend = J['joint-neck'][1] - p.get('len', 0.0)   # bas du carré au niveau du cou (pas sous la mâchoire)
    for k in range(1, K2 + 1):
        s = k / K2
        for i, a in enumerate(azs):
            ybot = yend + (yh[i] - yend) * (1 - drop(a)); yk = yh[i] + (ybot - yh[i]) * s
            r = max(radius_cyl(a, yk, True) + (0.04 + 0.09 * np.sin(min(1, s * 1.4) * np.pi * 0.5) - 0.03 * s * s) * drop(a), rlast[i]) if drop(a) > 0 else rlast[i]   # décollé du crâne et des oreilles, de plus en plus vers le bas
            rlast[i] = r; dd = np.array([np.sin(a), 0, np.cos(a)]); Vv.append(np.array([c[0], yk, c[2] - 0.06 * s * drop(a)]) + dd * r); Nn.append(dd); UVs.append([abs(a) / np.pi, vcap + (1 - vcap) * s])
    Vv, Nn = np.array(Vv), np.array(Nn); T = []
    for i in range(M): T.append([0, 1 + i, 1 + (i + 1) % M])
    for k in range(K + K2 - 1):
        for i in range(M):
            i0, i1 = 1 + k * M + i, 1 + k * M + (i + 1) % M; j0, j1 = i0 + M, i1 + M; T += [[i0, j0, i1], [i1, j0, j1]]
    T = np.array(T); fn = np.cross(Vv[T[:, 1]] - Vv[T[:, 0]], Vv[T[:, 2]] - Vv[T[:, 0]]); Ns = np.zeros_like(Vv)
    for j in range(3): np.add.at(Ns, T[:, j], fn)
    Nn = Ns / (np.linalg.norm(Ns, axis=1, keepdims=True) + 1e-9) * np.sign((Ns * Nn).sum(1, keepdims=True) + 1e-9)   # normales lisses de la grille
    uvf = lambda _: np.array([[(848 + u * 168) / 1024, 1 - (32 + v * 144) / 1024] for u, v in UVs])
    return Vv, Nn, T, uvf
def extras(p, P, J, Pb):
    parts = []
    if p['style'] in SHELL: parts.append(hair_shell(p, Pb, J))
    if p['glasses']:
        for s in (1, -1):
            e = J['joint-l-eye' if s > 0 else 'joint-r-eye']; c = e + [0.02 * s, -0.02, 0.22]
            parts.append((*torus(c, 0.25, 0.02), DARK_UV))
            parts.append((*tube(c + [0.25 * s, 0.03, 0], [s * 0.76, e[1] + 0.02, e[2] - 1.15], 0.016), DARK_UV))
        e = J['joint-l-eye']; parts.append((*tube([0.06, e[1] + 0.03, e[2] + 0.22], [-0.06, e[1] + 0.03, e[2] + 0.22], 0.018), DARK_UV))
    if p['style'] == 2:
        h = J['joint-head']; parts.append((*sphere(h + [0, 1.02, -1.02], 0.46), HAIR_UV))
    if not parts: return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2)), np.zeros((0, 3), int)
    Vs, Ns, Us, Ts = [], [], [], []; o = 0
    for Vv, Nn, T, uvf in parts:
        Vv, Nn, T = orient(Vv, Nn, T); Vs.append(Vv); Ns.append(Nn); Us.append(uvf(Vv)); Ts.append(T + o); o += len(Vv)
    return np.concatenate(Vs), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Ts)

# ---------- Assemblage et export ----------
def main():
    hi, lo = decimate(); used = np.unique(np.concatenate([hi.ravel(), lo.ravel()])); remap = -np.ones(NBODY, int); remap[used] = np.arange(len(used)); nC = len(used)
    hi, lo = remap[hi], remap[lo]; ov = RVv[used]; uv = UV[used].copy()
    # UV des yeux : pastille peinte
    for s, key in ((1, 'helper-l-eye'), (-1, 'helper-r-eye')):
        a, b = VG[key][0]; m = (ov >= a) & (ov <= b); c = V0[a:b + 1].mean(0); d = V0[ov[m]] - c; r = np.linalg.norm(d, axis=1).mean(); d /= r
        k = np.where(d[:, 2] > 0, 1.0, 1.0 / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-3) * 1.02)
        uv[m] = np.stack([(64 + d[:, 0] * k * 46) / 1024, 1 - (560 - d[:, 1] * k * 46) / 1024], 1)
    # Expressions (T4) : quatre jeux de cibles d'expression MakeHuman (CC0), réduits aux sommets du visage qu'ils déplacent et partagés
    # par les dix profils (les cibles sont additives dans l'espace du maillage de base ; chaque profil les remet à son échelle au chargement).
    # Rangés en int8 avec une échelle par jeu : indices + 4 × 3 octets par sommet touché.
    EX = 'expression/units/caucasian/'
    EXPR = [('clin', [(EX + 'eye-left-closure', 1), (EX + 'eye-right-closure', 1)]),
            ('sourire', [(EX + 'mouth-corner-puller', 1), (EX + 'eye-left-slit', 0.3), (EX + 'eye-right-slit', 0.3)]),
            ('bouche', [(EX + 'mouth-open', 1)]),
            ('surprise', [(EX + 'eyebrows-left-up', 1), (EX + 'eyebrows-right-up', 1), (EX + 'eye-left-opened-up', 1), (EX + 'eye-right-opened-up', 1)])]
    dl = [sum(target(n) * w for n, w in lst)[ov] for _, lst in EXPR]; dl = [np.stack([d[:, 2], d[:, 1], -d[:, 0]], 1) for d in dl]
    aff = np.where(np.max([np.linalg.norm(d, axis=1) for d in dl], 0) > 0.002)[0]
    esc = [max(float(np.abs(d[aff]).max()), 1e-6) for d in dl]
    uv2, th = face_uv(V0[ov]); y = V0[ov, 1]
    fw = sst(1.36, 1.12, np.abs(th)) * sst(6.04, 6.22, y) * sst(8.43, 8.28, y) * (V0[ov, 2] > FZ + 0.05) * (ov < 13380)
    w = W[ov]; top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1, keepdims=True)
    tw8 = np.round(tw * 255).astype(int); tw8[:, 0] += 255 - tw8.sum(1)
    # cartes de positions (une fois) : corps 1024, visage 512
    att = np.stack([armT0, legT0, wArm, wLeg, wHead], 1)
    bm, bok = raster(UV, TRI[np.array(TG) == 'body'], np.concatenate([V0[RVv], att[RVv]], 1), 1024)
    uvf, thf = face_uv(V0[RVv]); bt = TRI[np.array(TG) == 'body']
    sel = bt[(np.abs(thf[bt]).max(1) < 1.5) & (V0[RVv[bt]][:, :, 1].min(1) > 5.9) & (V0[RVv[bt]][:, :, 2].min(1) > FZ)]
    fm, fok = raster(uvf, sel, np.concatenate([V0[RVv], att[RVv]], 1), 512, depth=np.hypot(V0[RVv][:, 0], V0[RVv][:, 2] - FZ))
    masks = np.zeros((1024, 1024, 3), np.float32)
    chunks = []; meta = dict(bones=BONES, parent=PARENT, nC=nC, profiles=[])
    def put(a, dt): b = np.ascontiguousarray(a.astype(dt)).tobytes(); off = sum(len(c) for c in chunks); chunks.append(b + b'\0' * (-len(b) % 4)); return [off, a.size]
    meta['uv'] = put(np.clip(uv, 0, 1) * 65535, np.uint16); meta['uv2'] = put(np.clip(uv2, 0, 1) * 65535, np.uint16); meta['fw'] = put(fw * 255, np.uint8)
    meta['expr'] = dict(names=[n for n, _ in EXPR], idx=put(aff, np.uint16), d=put(np.concatenate([np.clip(d[aff] / s * 127, -127, 127) for d, s in zip(dl, esc)]), np.int8), scale=[round(s / 127, 7) for s in esc])
    meta['bi'] = put(top, np.uint8); meta['bw'] = put(tw8, np.uint8); meta['hi'] = put(hi, np.uint16); meta['lo'] = put(lo, np.uint16)
    conv = lambda Q, g, s: np.stack([Q[:, 2], Q[:, 1] - g, -Q[:, 0]], 1) * s
    for pi, p in enumerate(PROFILES):
        P, J, N, topY, Pb = build(p); g = P[bodyV, 1].min(); Ht = (1.64 if p['male'] < 0.5 else 1.77) + 0.06 * p['height']; s = Ht / (topY - g)
        eV, eN, eUV, eT = extras(p, P, J, Pb)
        pos = conv(np.concatenate([P[ov], eV]), g, s); nrm = np.concatenate([N[ov], eN]); nrm = np.stack([nrm[:, 2], nrm[:, 1], -nrm[:, 0]], 1)
        jn = conv(np.array([J[RIG[b]['head']['cube_name']] for b in BONES]), g, s)
        q = pos.copy(); q[:, 1] -= 1.0
        pm = dict(pos=put(np.clip(q / 1.25, -1, 1) * 32767, np.int16), nrm=put(np.clip(nrm, -1, 1) * 127, np.int8), joints=[[round(float(v), 4) for v in r] for r in jn],
                  nE=len(eV), euv=put(np.clip(eUV, 0, 1) * 65535, np.uint16), eidx=put(eT + nC, np.uint16), long=bool(p['long']), height=round(Ht, 3), scale=round(float(s), 5))
        meta['profiles'].append(pm)
        c, sh, mid = paint(bm[bok][:, :3], *bm[bok][:, 3:].T, p, pi); img = np.zeros((1024, 1024, 3), np.float32); img[bok] = c; img = fill(img, bok)
        mi = np.full((1024, 1024), 4, np.uint8); mi[bok] = mid; mi = fill(mi[..., None], bok)[..., 0]; img = detail(img, mi, 1024, pi); img = swatches(img, p)
        m = np.zeros((1024, 1024), np.float32); m[bok] = sh; m = fill(m, bok); masks[:, :, 1 if p['long'] else 0] = m
        from scipy.ndimage import binary_erosion
        edge = (m > 0.5) & ~binary_erosion(m > 0.5, iterations=2); img[edge] *= 0.88
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/body{pi}.jpg', quality=82)
        c, _, mid = paint(fm[fok][:, :3], *fm[fok][:, 3:].T, p, pi); img = np.zeros((512, 512, 3), np.float32); img[fok] = c; img = fill(img, fok)
        mi = np.full((512, 512), 4, np.uint8); mi[fok] = mid; mi = fill(mi[..., None], fok)[..., 0]; img = detail(img, mi, 512, 100 + pi)
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/face{pi}.jpg', quality=86)
        print(pi, 'sommets', nC + len(eV), 'tris hi', len(hi) + len(eT), 'taille', Ht)
    Image.fromarray((masks * 255).astype(np.uint8)).save(f'{OUT}/mask.png')
    open(f'{OUT}/humans.bin', 'wb').write(b''.join(chunks)); json.dump(meta, open(f'{OUT}/humans.json', 'w'))
    print('bin', sum(len(c) for c in chunks))
if __name__ == '__main__': main()
