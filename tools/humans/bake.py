# Fabrique les dix personnages : morphologie MakeHuman (CC0), vêtements par gonflement du corps, chaussures, coiffures,
# textures procédurales peintes dans l'espace 3D du maillage de base, squelette réduit à 22 os. Sortie : build/*.
import sys, os, json, glob, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mh import *
from scipy.spatial import ConvexHull, cKDTree
from scipy.ndimage import map_coordinates, gaussian_filter, binary_dilation, binary_erosion, maximum_filter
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
HEM = PEL + 0.15                                   # bas du haut
SLEEVE = {False: 0.6, True: 1.86}                  # manche courte / longue (paramètre le long du bras : 0 épaule, 1 coude, 2 poignet)
LEG = {False: 1.9, True: 0.92}                     # pantalon / short (0 hanche, 1 genou, 2 cheville)
NECKC = NECK + [0, -0.3, 0.2]; NECKS = np.array([1, 1.35, 0.85]); COL = 0.8
def DN(P):
    """Distance « d'encolure » : ellipsoïde sous le centre, cylindre au-dessus (le cou reste nu), plus serrée dans le dos (encolure plus haute)."""
    d = P - NECKC; d[:, 1] = np.minimum(d[:, 1], 0)
    return np.linalg.norm(d * NECKS * np.where((d[:, 2] < 0)[:, None], [1, 1, 1.15 / 0.85], 1), axis=1)
def hairline(P, prof, n=None):
    """> 0 dans les cheveux. Ligne frontale, tempes, tour d'oreille, nuque presque droite."""
    d = P - HEADC; az = np.abs(np.arctan2(d[:, 0], d[:, 2]))
    yl = np.interp(az, [0, 0.55, 0.95, 1.25, 1.5, 1.72, 1.95, 2.3, 3.15], [8.03 + prof.get('front', 0), 8.0, 7.72, 7.42, 7.5, 7.12, 6.72, 6.58, 6.52])
    return (P[:, 1] - yl) + (0 if n is None else n)
def regions(P, aT, lT, wa, wl, wh, prof):
    """Masques : chaussure, pantalon, haut. Les bords tombent exactement sur les arêtes recalées (voir ourlets)."""
    y = P[:, 1]; e = 1e-4
    shoe = (y < ANK + 0.28) & (wl > 0.5)
    pants = (~shoe) & (y < HEM + 1.1) & ((wl < 0.5) | (lT <= LEG[bool(prof['shorts'])] + e)) & (wa < 0.5)
    shirt = (y >= HEM - e) & (wh < 0.6) & (DN(P) >= COL - e) & ((wa < 0.5) | (aT <= SLEEVE[bool(prof['long'])] + e)) & (y < NECK[1] + 0.2)
    return shoe, pants & ~shirt, shirt

# ---------- Ourlets : les sommets les plus proches de chaque bord de vêtement sont recalés exactement sur ce bord ----------
# Le bord suit alors des arêtes du maillage : trait net dans la texture, marche franche dans la géométrie, et la simplification
# garde ces anneaux (sommets verrouillés). Déplacements de l'ordre du centimètre, le long du membre.
_bf = np.array([[a for a, _ in f] for f, g in zip(F, G) if g == 'body'])
EDG = np.unique(np.sort(np.concatenate([_bf[:, [i, (i + 1) % 4]] for i in range(4)]), 1), axis=0)
HEMV = set()
from collections import defaultdict
_BF = [f for f, g in zip(F, G) if g == 'body']; _FOF = defaultdict(list)
for _i, _f in enumerate(_BF):
    for _a, _ in _f: _FOF[_a].append(_i)
def _snap(fn, c, mask, move):
    """Chaque arête qui traverse le bord : son extrémité la plus proche glisse le long de l'arête jusqu'au bord, et ses UV avec elle
    (la texture ne se déforme pas) ; une petite correction finale la pose exactement sur la valeur voulue."""
    f = fn(); a, b = EDG.T; fa, fb = f[a], f[b]; m = mask[a] & mask[b] & ((fa - c) * (fb - c) < 0)
    a, b, fa, fb = a[m], b[m], fa[m], fb[m]; sw = np.abs(fb - c) < np.abs(fa - c)
    v, u, fv, fu = np.where(sw, b, a), np.where(sw, a, b), np.where(sw, fb, fa), np.where(sw, fa, fb); t = (c - fv) / (fu - fv)
    acc = defaultdict(list)
    for vi, ui, ti in zip(v, u, t): acc[vi].append((ui, ti))
    newP = {}; uvs = defaultdict(list)
    for vi, lst in acc.items():
        newP[vi] = np.mean([V0[vi] + (V0[ui] - V0[vi]) * ti for ui, ti in lst], 0)
        for ui, ti in lst:
            for fi in _FOF[vi]:
                tv = [tt for vv, tt in _BF[fi] if vv == vi]; tu = [tt for vv, tt in _BF[fi] if vv == ui]
                if tu: uvs[tv[0]].append(VT[tv[0]] + (VT[tu[0]] - VT[tv[0]]) * ti)
    for vi, q in newP.items(): V0[vi] = q
    for ti, l in uvs.items(): VT[ti] = np.mean(l, 0)
    cand = np.array(sorted(acc)); V0[cand] = move(V0[cand], fn()[cand], c); HEMV.update(cand.tolist())
def _chain(lim, names):
    def move(P, f, c):
        out = P.copy()
        for s, (a, b, cc) in ((1, names('l')), (-1, names('r'))):
            m = P[:, 0] * s >= 0; seg = (J0[b] - J0[a]) if c < 1 else (J0[cc] - J0[b]); out[m] = P[m] + (c - f[m])[:, None] * seg
        return out
    return move
for c in SLEEVE.values(): _snap(lambda: fields(V0)[0], c, wArm > 0.5, _chain('arm', lambda s: (f'joint-{s}-shoulder', f'joint-{s}-elbow', f'joint-{s}-hand')))
for c in LEG.values(): _snap(lambda: fields(V0)[1], c, (wLeg > 0.5) & (V0[:, 1] > ANK + 0.3), _chain('leg', lambda s: (f'joint-{s}-upper-leg', f'joint-{s}-knee', f'joint-{s}-ankle')))
_snap(lambda: V0[:, 1].copy(), HEM, (wArm < 0.5) & (np.abs(V0[:, 1] - HEM) < 0.6), lambda P, f, c: P + np.outer(c - f, [0, 1, 0]))
_snap(lambda: DN(V0), COL, (wArm < 0.5) & (wHead < 0.9) & (V0[:, 1] > NECK[1] - 1.6), lambda P, f, c: NECKC + (P - NECKC) * (c / f)[:, None])
_snap(lambda: hairline(V0, {}), 0.0, (wHead > 0.5) & (V0[:, 1] > 6.2), lambda P, f, c: P - np.outer(f - c, [0, 1, 0]))
HEMV = np.array(sorted(HEMV))
armT0, legT0 = fields(V0)

# ---------- Maillage de rendu ----------
keep = lambda g: g == 'body' or g in ('helper-l-eye', 'helper-r-eye')
vmap = {}; RV = []; TRI = []; TG = []; _HEMS = set(HEMV.tolist())
def rv(v, t):
    k = (v, t)
    if k not in vmap: vmap[k] = len(RV); RV.append(k)
    return vmap[k]
for f, g in zip(F, G):
    if not keep(g): continue
    q = [rv(a, b) for a, b in f]; h = [a in _HEMS for a, _ in f]
    # la diagonale du quad suit l'ourlet quand deux sommets opposés sont sur l'anneau (sinon un triangle le chevaucherait)
    if h[1] and h[3] and not (h[0] and h[2]): TRI += [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]
    else: TRI += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
    TG += [g, g]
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
    for n in r.choice(names, 22, replace=False):
        w = r.uniform(0.25, 0.75); d += target(n) * w
        base = os.path.basename(n)
        if base.startswith('l-'):
            tw = n.replace('/l-', '/r-')
            if os.path.exists(f'{D}/targets/{tw}.target.gz'): d += target(tw) * w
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
# Lissage limité à un vêtement : chaque sommet ne fait la moyenne que de ses voisins du même vêtement (le bord ne s'effondre pas vers la peau)
_A01 = ADJ.copy(); _A01.data[:] = 1; _A01.setdiag(0); _A01.eliminate_zeros()
def smooth_in(P, sel, it, k, frozen=None):
    if not sel.any() or it == 0: return P
    A = _A01 @ coo_matrix((sel.astype(float), (np.arange(19158), np.arange(19158))), shape=(19158, 19158)).tocsr()
    deg = np.asarray(A.sum(1)).ravel(); kk = np.where(sel & (deg > 0), k, 0.0)
    if frozen is not None: kk[frozen] = 0
    for _ in range(it): P = P + ((A @ P) / np.maximum(deg, 1)[:, None] - P) * kk[:, None]
    return P
def _bins(t, sel, side, P, edges):
    """Centre et rayon moyen de chaque tranche du membre (le long du paramètre t)."""
    C = np.full((len(edges) - 1, 3), np.nan); R = np.full(len(edges) - 1, np.nan)
    for k in range(len(edges) - 1):
        m = sel & side & (t >= edges[k]) & (t < edges[k + 1])
        if m.sum() >= 4: C[k] = P[m].mean(0); R[k] = np.linalg.norm(P[m] - C[k], axis=1).mean()
    ok = ~np.isnan(R); mid = (edges[:-1] + edges[1:]) / 2
    return mid[ok], C[ok], R[ok]
def limb_tube(P, sel, t, target, t0, t1):
    """Manche ou jambe de pantalon : le tissu ne descend pas sous un rayon cible autour de l'axe du membre (il tombe droit au lieu de mouler)."""
    P = P.copy(); edges = np.linspace(t0 - 0.2, t1 + 0.05, 26)
    for side in (P[:, 0] >= 0, P[:, 0] < 0):
        mid, C, R = _bins(t, sel, side, P, edges)
        if len(mid) < 3: continue
        m = sel & side & (t >= t0) & (t <= t1 + 1e-4); idx = np.where(m)[0]; tt = t[idx]
        c = np.stack([np.interp(tt, mid, C[:, k]) for k in range(3)], 1)
        d = np.stack([np.interp(tt + 0.05, mid, C[:, k]) - np.interp(tt - 0.05, mid, C[:, k]) for k in range(3)], 1); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        r = P[idx] - c; r -= (r * d).sum(1, keepdims=True) * d; rl = np.linalg.norm(r, axis=1, keepdims=True) + 1e-9
        rt = target(tt, mid, R)[:, None]; P[idx] = P[idx] + r / rl * np.maximum(rt - rl, 0)
    return P
def drape(P, sel, amount, ytop):
    """Buste : sous la poitrine ou le ventre, le tissu tombe à la verticale au lieu de suivre le creux (devant et dos surtout)."""
    if amount <= 0: return P
    P = P.copy(); idx = np.where(sel & (P[:, 1] < ytop))[0]; Q = P[idx]
    yb = np.arange(HEM - 0.1, ytop + 0.2, 0.12); zc = np.array([np.median(P[sel & (np.abs(P[:, 1] - y) < 0.1), 2]) if (sel & (np.abs(P[:, 1] - y) < 0.1)).any() else np.nan for y in yb])
    zc = np.interp(yb, yb[~np.isnan(zc)], zc[~np.isnan(zc)]); z0 = np.interp(Q[:, 1], yb, zc)
    az = np.arctan2(Q[:, 0], Q[:, 2] - z0); r = np.hypot(Q[:, 0], Q[:, 2] - z0)
    na = 40; ai = ((az + np.pi) / (2 * np.pi) * na).astype(int) % na; yi = np.clip(((Q[:, 1] - yb[0]) / 0.12).astype(int), 0, len(yb) - 1)
    G = np.zeros((na, len(yb)))
    np.maximum.at(G, (ai, yi), r)
    for k in range(len(yb) - 2, -1, -1): G[:, k] = np.maximum(G[:, k], G[:, k + 1] * 0.995)   # du haut vers le bas : le tissu pend du point le plus saillant
    w = amount * np.cos(az) ** 2
    rt = G[ai, yi]; rn = r + (np.maximum(rt, r) - r) * w
    P[idx, 0] = Q[:, 0] / (r + 1e-9) * rn; P[idx, 2] = z0 + (Q[:, 2] - z0) / (r + 1e-9) * rn
    return P
def build(p):
    P = V0 + macro(p) + details(p)
    J = {k: cube(P, k) for k in J0}
    N = vnormals(P, bodyF)
    shoe, pants, shirt = regions(V0, armT0, legT0, wArm, wLeg, wHead, p)
    P = shoeify(P, N)
    fit = p.get('fit', 0.3); lg = bool(p['long']); sh = bool(p['shorts']); sl = SLEEVE[lg]; ll = LEG[sh]
    cs = shirt & bodyMask; cp = pants & bodyMask; hemv = np.zeros(19158, bool); hemv[HEMV] = True
    base = P.copy()
    P = P + N * (cs * (0.14 + 0.06 * fit) + cp * (0.07 + 0.05 * fit))[:, None]
    # tissu à plat : un premier lissage efface les creux du corps (nombril, côtes, entrejambe)
    P = smooth_in(P, cs, 8 + int(10 * fit), 0.6, hemv); P = smooth_in(P, cp, 6 + int(6 * fit), 0.5, hemv)
    sa = cs & (wArm > 0.5); spl = cp & (wLeg > 0.5)
    if lg: P = limb_tube(P, sa, armT0, lambda t, mid, R: np.interp(1.0, mid, R) * (1.12 + 0.25 * fit) * (1 - 0.12 * np.clip(t - 1, 0, 1)), 1.0, sl)
    else: P = limb_tube(P, sa, armT0, lambda t, mid, R: R[(mid > 0.15) & (mid < sl)].max() * (1.0 + 0.2 * fit) * sst(0.1, 0.45, t), 0.1, sl)
    if sh: P = limb_tube(P, spl, legT0, lambda t, mid, R: R[(mid > 0.25) & (mid < ll)].max() * (0.98 + 0.12 * fit) * sst(0.15, 0.55, t), 0.15, ll)
    else: P = limb_tube(P, spl, legT0, lambda t, mid, R: np.interp(0.95, mid, R) * (1.05 + 0.25 * fit) * (1 - 0.1 * np.clip(t - 1, 0, 1)) * sst(0.3, 0.95, t), 0.3, ll)
    P = drape(P, cs & (wArm < 0.5), 0.4 + 0.4 * fit, NECK[1] - 1.3)
    P = smooth_in(P, cs, 6, 0.5, hemv); P = smooth_in(P, cp, 4, 0.4, hemv)
    # le tissu reste au-dessus de la peau (et le haut au-dessus du pantalon)
    d = ((P - base) * N).sum(1); need = np.where(cs, 0.075, np.where(cp, 0.06, 0)); P = P + N * np.maximum(0, need - d)[:, None]
    # chevelure : coque d'épaisseur réelle, plus haute sur le dessus, avec un rebord net à la lisière
    hl = hairline(V0, p); hs = (hl >= -1e-4) & (wHead > 0.5) & bodyMask
    vol = p['vol'] * (0.75 + 0.3 * sst(7.2, 8.0, V0[:, 1])) * (0.45 + 0.55 * sst(0, 0.18, hl)) * (0.85 + 0.3 * noise(V0, 2.5, 2))   # mèches : épaisseur irrégulière
    P = P + N * (hs * vol)[:, None]; P = smooth_in(P, hs, 6, 0.5, hemv)
    P = relax_hands(P)
    return P, J, vnormals(P, bodyF)

PROFILES = json.load(open(os.path.join(os.path.dirname(__file__), 'profiles.json')))

# ---------- Rastérisation dans l'espace texture ----------
class Raster:
    """Pour chaque texel couvert : les trois sommets du triangle et leurs poids. Toute grandeur par sommet s'y interpole ensuite."""
    def __init__(self, uv, tris, size, depth=None):
        self.size = size; T = np.full((size, size), -1, np.int64); B = np.zeros((size, size, 3), np.float32); zb = np.full((size, size), -1e9, np.float32)
        px = uv * size
        for ti, t in enumerate(tris):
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
            yy = size - 1 - (ys[m] - 0.5).astype(int); xx = (xs[m] - 0.5).astype(int); inside = (a[m] >= 0) & (b[m] >= 0) & (c[m] >= 0)
            z = (a * depth[t[0]] + b * depth[t[1]] + c * depth[t[2]])[m] if depth is not None else np.zeros(len(yy), np.float32)
            win = (inside | (T[yy, xx] < 0)) & ((z > zb[yy, xx]) if depth is not None else True)
            yy, xx = yy[win], xx[win]; T[yy, xx] = ti; zb[yy, xx] = z[win]
            B[yy, xx] = np.stack([a[m][win], b[m][win], c[m][win]], 1)
        self.ok = T >= 0; self.vi = tris[T[self.ok]]; self.w = np.clip(B[self.ok], -0.5, 1.5)
    def __call__(self, attr):
        """attr (n, k) par sommet → (texels couverts, k)."""
        return (attr[self.vi] * self.w[..., None]).sum(1)
def down2(img):
    """Moyenne 2 × 2 : la carte est peinte au double de sa taille, les bords des vêtements sont donc lissés."""
    h, w = img.shape[:2]; return img.reshape(h // 2, 2, w // 2, 2, *img.shape[2:]).mean((1, 3))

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
    ratio = {'tete': (0.72, 0.17), 'mains': (0.30, 0.07), 'pieds': (0.10, 0.05), 'corps': (0.40, 0.17)}
    # chaque côté de chaque ourlet est simplifié à part : le bord, verrouillé, garde exactement les arêtes de l'ourlet
    vb = RVv[TRI]; mf = lambda f: f[vb].mean(1); e = 1e-4
    bits = [(mf(wArm) > 0.5) & (mf(armT0) < c - e) for c in SLEEVE.values()] + [(mf(wLeg) > 0.5) & (mf(legT0) < c - e) for c in LEG.values()]
    bits += [mf(V0[:, 1]) > HEM + e, mf(DN(V0)) > COL + e, mf(hairline(V0, {})) > e]
    key = sum(b.astype(int) << k for k, b in enumerate(bits))
    split = {}
    for k, m in reg.items():
        if k in ('tete', 'corps'):
            for kv in np.unique(key[m]): split[f'{k}{kv}'] = (m & (key == kv), ratio[k])
        else: split[k] = (m, ratio[k])
    reg = {k: v[0] for k, v in split.items()}; ratio = {k: v[1] for k, v in split.items()}
    meta = dict(nv=len(P), regions=[dict(name=k, n=int(m.sum() * 3), hi=ratio[k][0], lo=ratio[k][1]) for k, m in reg.items()])
    with open(f'{OUT}/decim.bin', 'wb') as f:
        f.write(P.astype(np.float32).tobytes()); f.write(UV.astype(np.float32).tobytes())
        for m in reg.values(): f.write(TRI[m].astype(np.uint32).tobytes())
    # anneaux des ourlets et leurs voisins : verrouillés, pour que la marche du tissu et le trait de couleur restent sur la même arête
    ring = np.zeros(19158, bool); ring[HEMV] = True; ring |= np.asarray(_A01 @ ring.astype(float)).ravel() > 0
    open(f'{OUT}/decim.lock', 'wb').write(ring[RVv].astype(np.uint8).tobytes())
    json.dump(meta, open(f'{OUT}/decim.json', 'w'))
    print(subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decim.mjs'), OUT], capture_output=True, text=True).stdout)
    o = json.load(open(f'{OUT}/decim.out.json')); eyes = TRI[~body].reshape(-1)
    return np.concatenate([np.array(o['hi']), eyes]).reshape(-1, 3), np.concatenate([np.array(o['lo']), eyes]).reshape(-1, 3)

# ---------- Occlusion des creux, calculée sur la forme finale de chaque profil ----------
def cavity(P, N):
    """1 sur les bosses, < 1 dans les creux (orbites, narines, commissures, oreilles, aisselles, sous les ourlets) : écart au lissé à trois échelles."""
    c = np.zeros(len(P)); Q = P.copy(); k = 0
    for it, w in ((2, 1.0), (8, 0.6), (24, 0.35)):
        while k < it: Q = ADJ @ Q; k += 1
        c += w * ((Q - P) * N).sum(1)
    return np.clip(1 - 1.6 * np.maximum(c, 0), 0.6, 1) * (1 + 0.3 * np.clip(-c, 0, 0.1))
# ---------- Peinture procédurale (fonction de la position de base) ----------
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.0
def paint(P, aT, lT, wa, wl, wh, p, pi, ao=None):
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
    # grain de peau : marbrure fine, taches de rousseur, grains de beauté
    col *= (1 + 0.05 * (noise(P, 22.0, 2) - 0.5))[:, None]
    if p.get('freckles'):
        fk = np.clip((noise(P, 110.0, 1) - 0.66) * 5, 0, 1) * (0.5 + noise(P, 4.0, 1)) * head * front * sst(8.0, 7.4, y) * sst(6.5, 6.9, y) * (ath < 1.1)
        blend(skin * [0.72, 0.55, 0.42], fk, p['freckles'])
    rg = np.random.default_rng(p['seed'] + 100)
    for _ in range(rg.integers(1, 4)):
        a0, y0 = rg.uniform(-1.0, 1.0), rg.uniform(6.5, 7.7)
        blend(skin * 0.55, head * front * np.exp(-(((th - a0) / 0.025) ** 2 + ((y - y0) / 0.02) ** 2)), 0.6)
    # orbites légèrement plus sombres, pli sous la lèvre
    blend(skin * 0.8, np.exp(-(((ath - 0.25) / 0.17) ** 2 + ((y - 7.31) / 0.13) ** 2)) * head * front, 0.3 + 0.2 * p['old'])
    if p['old'] > 0.4:
        blend(skin * 0.78, head * front * np.exp(-((y - 7.9 - 0.02 * np.sin(th * 9)) / 0.012) ** 2) * (ath < 0.6), 0.3)
        blend(skin * 0.78, head * front * np.exp(-((y - 8.02 - 0.02 * np.sin(th * 7 + 1)) / 0.012) ** 2) * (ath < 0.55), 0.25)
        blend(skin * 0.75, head * front * np.exp(-((ath - 0.33 - (6.95 - y) * 0.35) / 0.018) ** 2) * sst(6.55, 6.7, y) * sst(6.95, 6.85, y), 0.35)
    # lèvres
    w = np.clip(1 - (ath / 0.215) ** 2, 0, 1); line = 6.622 - 0.012 * np.cos(th * 16) * (ath < 0.1) + 0.02 * (ath / 0.2) ** 2
    up = line + 0.075 * w ** 0.8 * (1 - 0.22 * np.exp(-(th / 0.035) ** 2)); lowr = line - 0.105 * w ** 0.7
    lipm = head * front * (ath < 0.215) * sst(0, 0.012, up - y) * sst(0, 0.014, y - lowr)
    blend((lips * 0.75 + skin * 0.25) * (0.88 + 0.16 * sst(line, lowr, y) + 0.06 * (n3 - 0.5))[:, None], lipm, 0.75 if p['lashes'] else 0.5)
    blend(lips * 0.45, head * front * (ath < 0.2) * np.exp(-((y - line) / 0.007) ** 2), 0.75)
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
    blend(np.minimum(hair, skin * 0.55) * 0.8, brm * (0.6 + 0.4 * n3), 0.92)
    # cils et paupière
    ex = (ath - 0.252) / 0.108; ey = np.sqrt(np.clip(1 - ex ** 2, 0, 1)); lid = 7.283 + 0.047 * ey; low = 7.283 - 0.036 * ey
    lm = head * front * (np.abs(ex) < 1.08) * np.exp(-((y - lid) / (0.011 if p['lashes'] else 0.007)) ** 2)
    blend([0.05, 0.035, 0.03], lm, 0.95 if p['lashes'] else 0.7)
    blend(skin * 0.62, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - low) / 0.006) ** 2), 0.45)
    blend(skin * 0.72, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - (lid + 0.05)) / 0.012) ** 2), 0.4)
    # cheveux du crâne : plein jusqu'au rebord de la coque, puis quelques cheveux fins au-delà
    hl0 = hairline(P, p); hl = hl0 + (n2 - 0.5) * 0.07 + (n3 - 0.5) * 0.05
    d = P - HEADC; az = np.arctan2(d[:, 0], d[:, 2]); strand = noise(np.stack([az * 6.0, y * 0.5, np.zeros(n)], 1), 6.0, 2)
    hm = np.maximum(sst(-0.07, 0.0, hl) * (0.55 + 0.45 * n3), (hl0 >= -1e-3)) * (wh > 0.4) * (y > 6.2)
    blend(hair * (0.72 + 0.6 * strand)[:, None] * (0.8 + 0.2 * sst(0, 0.25, hl0))[:, None], hm, 0.72 if p['style'] == 3 else 1.0)
    # vêtements : distances aux ourlets (unités du maillage, 1 = 10 cm)
    shoe, pants, shirt = regions(P, aT, lT, wa, wl, wh, p)
    sl = SLEEVE[bool(p['long'])]; ll = LEG[bool(p['shorts'])]
    dS = np.where(wa > 0.5, (sl - aT) * (2.3 if sl < 1 else 2.2), 9.0); dB = y - HEM; dC = (DN(P) - COL) / 1.2
    dE = np.minimum(np.minimum(np.abs(dS), np.abs(dB)), np.abs(dC)); dL = np.where(wl > 0.5, (ll - lT) * (4.2 if ll < 1 else 4.0), 9.0)
    fold = noise(P * [1.6, 0.5, 1.6], 2.2, 3); weave = n3; fine = 0.5
    pc = hexc(p['pants']); col[pants] = (pc[None] * (0.86 + 0.22 * fold + 0.06 * (weave - 0.5) + 0.05 * (fine - 0.5))[:, None])[pants]
    col[shirt] = (np.ones(3)[None] * (0.86 + 0.18 * fold + 0.03 * (weave - 0.5) + 0.04 * (fine - 0.5))[:, None])[shirt]
    def shade(m, k): col[m] *= np.asarray(k)[m][:, None] if np.ndim(k) else k
    # ourlet replié (bande un peu plus sombre) et sa piqûre ; col et poignets en côtes
    rib = 0.93 + 0.07 * np.sin(np.arctan2(P[:, 0], P[:, 2] - NECKC[2]) * 70)
    shade(shirt, np.where(dE < 0.15, 0.94, 1.0) * (1 - 0.16 * np.exp(-((dE - 0.115) / 0.008) ** 2)))
    shade(shirt & (np.abs(dC) < 0.13), rib * 0.95)
    if p['long']: shade(shirt & (np.abs(dS) < 0.4), 0.93 + 0.07 * np.sin(np.arctan2(P[:, 2], P[:, 1]) * 40))
    shade(pants, np.where(np.abs(dL) < 0.2, 0.92, 1.0) * (1 - 0.18 * np.exp(-((np.abs(dL) - 0.16) / 0.009) ** 2)))
    # coutures : emmanchure, côté extérieur de la jambe ; poches du pantalon
    shade(shirt & (wa > 0.5), 1 - 0.18 * np.exp(-((aT - 0.06) / 0.012) ** 2))
    side = np.abs(x) - np.interp(y, [ANK, PEL - 1.5, PEL], [0.95, 1.05, 1.65])
    shade(pants & (wl > 0.5), 1 - 0.2 * np.exp(-(side / 0.03) ** 2) * sst(-0.3, 0.3, -np.abs(z) + 0.4))
    pk = pants & (z > 0.3) & (np.abs(x) > 0.75) & (np.abs(x) < 1.6) & (y > PEL - 0.2)
    shade(pk, 1 - 0.3 * np.exp(-((y - PEL - 0.9 + (np.abs(x) - 0.75) * 0.9) / 0.03) ** 2))
    bp = pants & (z < -0.2) & (np.abs(np.abs(x) - 0.62) < 0.36) & (y < PEL + 0.6) & (y > PEL - 0.4)
    shade(bp, 1 - 0.25 * np.maximum(np.exp(-((np.abs(np.abs(x) - 0.62) - 0.34) / 0.02) ** 2), np.exp(-((y - PEL + 0.38) / 0.02) ** 2)))
    if not p['shorts'] and p['pants'] in ('35507a', '2f3a52', '1f2633'):   # jean : piqûres ocre
        col[pants & (np.exp(-((np.abs(dL) - 0.16) / 0.006) ** 2) > 0.5)] = [0.62, 0.46, 0.24]
    # plis aux coudes, genoux et entrejambe
    shade(shirt & (wa > 0.5), 1 - 0.12 * np.exp(-((aT - 1) / 0.12) ** 2) * (0.5 + n2))
    shade(pants & (wl > 0.5), 1 - 0.12 * np.exp(-((lT - 1) / 0.15) ** 2) * (0.5 + n2) - 0.08 * np.exp(-(lT / 0.12) ** 2) * (z > 0))
    # peau qui sort du vêtement : ombre au ras de l'ourlet (l'intérieur de la manche ou de la jambe)
    skin_ = ~shirt & ~pants & ~shoe & (wh < 0.9)
    occ = np.minimum(np.where((wa > 0.5) & (dS < 0), -dS, 9), np.where((wl > 0.5) & (dL < 0), -dL, 9)); occ = np.minimum(occ, np.where(dC < 0, -dC * 2.0, 9))
    shade(skin_, 0.55 + 0.45 * sst(0.0, 0.22, occ))
    # chaussettes entre le bas du pantalon et la chaussure
    sock = (wl > 0.5) & ~pants & ~shoe & (y < ANK + (0.55 if p['shorts'] else 0.95))
    col[sock] = hexc(['2a2a2e', 'e8e6e0', '3b3f48', '1d1d22', '6d6a64'][pi % 5]) * (0.85 + 0.2 * fold[sock])[:, None] * (0.9 + 0.1 * np.sin(np.arctan2(x, z)[sock] * 30))[:, None]
    sc = [hexc(h) for h in ('e9e6e0', '23242a', '3a2c22', 'd8d2c4', '1d2a44')][pi % 5]
    col[shoe] = sc * (0.9 + 0.2 * n1[shoe])[:, None]; col[shoe & (y < -8.02)] = [0.93, 0.92, 0.9]
    if ao is not None: col *= (np.where(shirt | pants, ao, ao ** 0.8))[:, None]
    return np.clip(col, 0, 1), shirt.astype(np.float32)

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
    return img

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
DARK_UV = lambda Vv: np.tile([[30 / 1024, 1 - 822 / 1024]], (len(Vv), 1))
def tri_normals(Vv, T):
    n = np.zeros_like(Vv); fn = np.cross(Vv[T[:, 1]] - Vv[T[:, 0]], Vv[T[:, 2]] - Vv[T[:, 0]])
    for i in range(3): np.add.at(n, T[:, i], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def curtain(p, P, J):
    """Cheveux longs : un rideau continu, épais, qui part de la calotte au-dessus de la lisière et tombe droit depuis le point le plus large
    de la tête (il ne rentre ni dans la tête, ni dans la nuque), pointes légèrement rentrées, bord inférieur fermé."""
    zc = J['joint-head'][2]; ln = p.get('len', 0.0); NY = J['joint-neck'][1]; top = P[bodyV, 1].max()   # repère du profil (pas celui du maillage de base)
    Q = P[bodyMask & (P[:, 1] > NY - 1.8 - ln) & ((P[:, 1] > NY - 0.3) | (P[:, 2] < zc - 0.25)) & (np.abs(P[:, 0]) < 1.25)]   # tête, cou, haut du dos
    az = np.arctan2(Q[:, 0], -(Q[:, 2] - zc)); r = np.hypot(Q[:, 0], Q[:, 2] - zc)
    na, dy = 72, 0.08; y0 = NY - 2.0 - ln; ny = int((top + 0.4 - y0) / dy) + 1
    ai = ((az + np.pi) / (2 * np.pi) * na).astype(int) % na; yi = np.clip(((Q[:, 1] - y0) / dy).astype(int), 0, ny - 1)
    R = np.zeros((na, ny)); np.maximum.at(R, (ai, yi), r); R = maximum_filter(R, (5, 3), mode=('wrap', 'nearest'))   # comble les cases vides (sommets clairsemés)
    R = np.maximum(R, np.roll(R, 1, 0) * 0.98); R = np.maximum(R, np.roll(R, -1, 0) * 0.98)
    for k in range(ny - 2, -1, -1): R[:, k] = np.maximum(R[:, k], R[:, k + 1] * 0.985)   # tombe du point le plus large
    R = gaussian_filter(R, (1.5, 1.0), mode=('wrap', 'nearest'))
    Rf = lambda a_, y_: R[((a_ + np.pi) / (2 * np.pi) * na).astype(int) % na, np.clip(((y_ - y0) / dy).astype(int), 0, ny - 1)]
    th1 = np.pi - 0.92; nc, nr = 34, 9; th = np.linspace(-th1, th1, nc)
    rg = HEMV[(wHead[HEMV] > 0.5) & (np.abs(hairline(V0[HEMV], {})) < 1e-3)]; ra = np.arctan2(P[rg, 0], -(P[rg, 2] - zc)); o = np.argsort(ra)
    yl = np.interp(th, ra[o], P[rg, 1][o])   # hauteur de la lisière (anneau recalé), sur ce profil
    ytop = yl + 0.45; ytop += (top - 0.06 - ytop) * sst(2.0, 0.7, np.abs(th))   # part du sommet dans le dos, au-dessus de l'oreille sur les côtés
    side = np.abs(th) / th1; yend = NY - 0.15 - ln * sst(1.5, 0.6, np.abs(th)) + 0.45 * side ** 2   # sur les côtés, au-dessus des épaules
    Vo, Vi = [], []
    for k in range(nr + 1):
        t = k / nr; y = ytop + (yend - ytop) * t
        rr = Rf(th, y) + 0.04 + 0.03 * (1 - t) + 0.1 * t * (1 - side) - 0.05 * sst(0.75, 1.0, t) + 0.012 * np.sin(th * 23 + k * 0.7)
        o = np.stack([np.sin(th) * rr, y, zc - np.cos(th) * rr], 1); Vo.append(o)
        ri = np.maximum(rr - 0.14 * sst(0.0, 0.25, t), rr - 0.02); Vi.append(np.stack([np.sin(th) * ri, y, zc - np.cos(th) * ri], 1))
    Vo = np.concatenate(Vo); Vi = np.concatenate(Vi); n0 = len(Vo); T = []
    for k in range(nr):
        for c in range(nc - 1):
            a0 = k * nc + c; a1 = a0 + 1; b0 = a0 + nc; b1 = b0 + 1
            T += [[a0, b0, a1], [a1, b0, b1], [n0 + a0, n0 + a1, n0 + b0], [n0 + a1, n0 + b1, n0 + b0]]
    for c in range(nc - 1):   # tranche des pointes
        a0 = nr * nc + c; a1 = a0 + 1; T += [[a0, n0 + a0, a1], [a1, n0 + a0, n0 + a1]]
    Vv = np.concatenate([Vo, Vi]); T = np.array(T)
    uv = np.stack([(10 + (np.arctan2(Vv[:, 0], -(Vv[:, 2] - zc)) / np.pi * 0.5 + 0.5) * 108) / 1024, 1 - (630 + np.clip((top + 0.1 - Vv[:, 1]) / 3.4, 0, 1) * 160) / 1024], 1)
    return Vv, tri_normals(Vv, T), T, lambda _: uv, T[(T < n0).all(1)]   # au loin : la face extérieure seule
def fringe(p, P, J):
    """Frange : une mèche épaisse qui part du dessus de la tête et retombe sur le front, plus courte vers les tempes."""
    zc = J['joint-head'][2]; top = P[bodyV, 1].max(); brow = J['joint-l-eye'][1] + 0.25
    Q = P[bodyMask & (wHead > 0.5) & (P[:, 1] > brow - 0.3)]; az = np.arctan2(Q[:, 0], Q[:, 2] - zc); r = np.hypot(Q[:, 0], Q[:, 2] - zc)
    na, dy = 72, 0.06; y0 = brow - 0.4; ny = int((top + 0.3 - y0) / dy) + 1
    ai = ((az + np.pi) / (2 * np.pi) * na).astype(int) % na; yi = np.clip(((Q[:, 1] - y0) / dy).astype(int), 0, ny - 1)
    R = np.zeros((na, ny)); np.maximum.at(R, (ai, yi), r); R = maximum_filter(R, (5, 3), mode=('wrap', 'nearest'))   # comble les cases vides (sommets clairsemés)
    for k in range(ny - 2, -1, -1): R[:, k] = np.maximum(R[:, k], R[:, k + 1] * 0.97)
    R = gaussian_filter(R, (1.5, 1.0), mode=('wrap', 'nearest'))
    Rf = lambda a_, y_: R[((a_ + np.pi) / (2 * np.pi) * na).astype(int) % na, np.clip(((y_ - y0) / dy).astype(int), 0, ny - 1)]
    nc, nr = 24, 6; th = np.linspace(-1.15, 1.15, nc); s_ = np.abs(th) / 1.15
    ytop = top - 0.15 - 0.6 * s_ ** 2; yend = brow + 0.15 + 0.025 * np.sin(th * 11) + 0.1 * s_ ** 2
    Vo, Vi = [], []
    for k in range(nr + 1):
        t = k / nr; y = ytop + (yend - ytop) * t
        rr = Rf(th, y) + 0.035 + 0.02 * (1 - t) - 0.02 * sst(0.7, 1.0, t)
        Vo.append(np.stack([np.sin(th) * rr, y, zc + np.cos(th) * rr], 1)); ri = rr - 0.08 * sst(0.3, 0.8, t) - 0.01
        Vi.append(np.stack([np.sin(th) * ri, y, zc + np.cos(th) * ri], 1))
    Vo = np.concatenate(Vo); Vi = np.concatenate(Vi); n0 = len(Vo); T = []
    for k in range(nr):
        for c in range(nc - 1):
            a0 = k * nc + c; a1 = a0 + 1; b0 = a0 + nc; b1 = b0 + 1
            T += [[a0, b0, a1], [a1, b0, b1], [n0 + a0, n0 + a1, n0 + b0], [n0 + a1, n0 + b1, n0 + b0]]
    for c in range(nc - 1): a0 = nr * nc + c; a1 = a0 + 1; T += [[a0, n0 + a0, a1], [a1, n0 + a0, n0 + a1]]
    Vv = np.concatenate([Vo, Vi]); T = np.array(T)
    uv = np.stack([(10 + (th[np.arange(len(Vv)) % nc] / 2.3 + 0.5) * 108) / 1024, 1 - (630 + np.clip((top + 0.1 - Vv[:, 1]) / 3.4, 0, 1) * 160) / 1024], 1)
    return Vv, tri_normals(Vv, T), T, lambda _: uv, T[(T < n0).all(1)]   # au loin : la face extérieure seule
selF = None
def extras(p, P, J):
    parts = []
    if p['glasses']:
        for s in (1, -1):
            e = J['joint-l-eye' if s > 0 else 'joint-r-eye']; c = e + [0.02 * s, -0.02, 0.22]
            parts.append((*torus(c, 0.25, 0.02), DARK_UV))
            parts.append((*tube(c + [0.25 * s, 0.03, 0], [s * 0.76, e[1] + 0.02, e[2] - 1.15], 0.016), DARK_UV))
        e = J['joint-l-eye']; parts.append((*tube([0.06, e[1] + 0.03, e[2] + 0.22], [-0.06, e[1] + 0.03, e[2] + 0.22], 0.018), DARK_UV))
    if p['style'] == 2:
        h = J['joint-head']; top = P[bodyV, 1].max(); parts.append((*sphere(h + [0, 1.02, -1.02], 0.46, 18, 12), lambda Vv: np.stack([(8 + (np.arctan2(Vv[:, 0], Vv[:, 2] - h[2]) / np.pi * 0.5 + 0.5) * 112) / 1024, 1 - (630 + np.clip((top + 0.1 - Vv[:, 1]) / 3.4, 0, 1) * 160) / 1024], 1)))
    if p['style'] == 1:
        parts.append(curtain(p, P, J))
    if p.get('bangs'): parts.append(fringe(p, P, J))
    if not parts: return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2)), np.zeros((0, 3), int), np.zeros((0, 3), int)
    Vs, Ns, Us, Ts, Tl = [], [], [], [], []; o = 0
    for q in parts:
        Vv, Nn, T, uvf = q[:4]; Vs.append(Vv); Ns.append(Nn); Us.append(uvf(Vv)); Ts.append(T + o); Tl.append((q[4] if len(q) > 4 else T) + o); o += len(Vv)
    return np.concatenate(Vs), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Ts), np.concatenate(Tl)

def oct_enc(n):
    """Normale → deux nombres (projection octaédrique) : 2 octets par sommet au lieu de 3."""
    n = n / (np.abs(n).sum(1, keepdims=True) + 1e-12); o = n[:, :2].copy(); neg = n[:, 2] < 0
    o[neg] = (1 - np.abs(n[neg][:, ::-1][:, 1:])) * np.where(n[neg][:, :2] >= 0, 1, -1)
    return np.clip(o, -1, 1)
# ---------- Assemblage et export ----------
def main():
    hi, lo = decimate(); used = np.unique(np.concatenate([hi.ravel(), lo.ravel()])); remap = -np.ones(NBODY, int); remap[used] = np.arange(len(used)); nC = len(used)
    hi, lo = remap[hi], remap[lo]; ov = RVv[used]; uv = UV[used].copy()
    # UV des yeux : pastille peinte
    for s, key in ((1, 'helper-l-eye'), (-1, 'helper-r-eye')):
        a, b = VG[key][0]; m = (ov >= a) & (ov <= b); c = V0[a:b + 1].mean(0); d = V0[ov[m]] - c; r = np.linalg.norm(d, axis=1).mean(); d /= r
        k = np.where(d[:, 2] > 0, 1.0, 1.0 / np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-3) * 1.02)
        uv[m] = np.stack([(64 + d[:, 0] * k * 46) / 1024, 1 - (560 - d[:, 1] * k * 46) / 1024], 1)
    uv2, th = face_uv(V0[ov]); y = V0[ov, 1]
    fw = sst(1.36, 1.12, np.abs(th)) * sst(6.04, 6.22, y) * sst(8.43, 8.28, y) * (V0[ov, 2] > FZ + 0.05) * (ov < 13380)
    w = W[ov]; top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1, keepdims=True)
    tw8 = np.round(tw * 255).astype(int); tw8[:, 0] += 255 - tw8.sum(1)
    # rastérisation (une fois), au double de la taille finale : corps 2048 → 1024, visage 1024 → 512
    att = np.concatenate([V0, np.stack([armT0, legT0, wArm, wLeg, wHead], 1)], 1)[RVv]
    bR = Raster(UV, TRI[np.array(TG) == 'body'], 2048); bm = bR(att)
    uvf, thf = face_uv(V0[RVv]); bt = TRI[np.array(TG) == 'body']
    sel = bt[(np.abs(thf[bt]).max(1) < 1.5) & (V0[RVv[bt]][:, :, 1].min(1) > 5.9) & (V0[RVv[bt]][:, :, 2].min(1) > FZ)]
    fR = Raster(uvf, sel, 1024, depth=np.hypot(V0[RVv][:, 0], V0[RVv][:, 2] - FZ)); fm = fR(att)
    masks = np.zeros((1024, 1024, 3), np.float32)
    chunks = []; meta = dict(bones=BONES, parent=PARENT, nC=nC, profiles=[])
    def put(a, dt): b = np.ascontiguousarray(a.astype(dt)).tobytes(); off = sum(len(c) for c in chunks); chunks.append(b + b'\0' * (-len(b) % 4)); return [off, a.size]
    meta['uv'] = put(np.clip(uv, 0, 1) * 65535, np.uint16); meta['uv2'] = put(np.clip(uv2, 0, 1) * 65535, np.uint16); meta['fw'] = put(fw * 255, np.uint8)
    meta['bi'] = put(top, np.uint8); meta['bw'] = put(tw8, np.uint8); meta['hi'] = put(hi, np.uint16); meta['lo'] = put(lo, np.uint16)
    conv = lambda Q, g, s: np.stack([Q[:, 2], Q[:, 1] - g, -Q[:, 0]], 1) * s
    for pi, p in enumerate(PROFILES):
        P, J, N = build(p); g = P[bodyV, 1].min(); Ht = (1.64 if p['male'] < 0.5 else 1.77) + 0.06 * p['height']; s = Ht / (P[bodyV, 1].max() - g)
        eV, eN, eUV, eT, eTl = extras(p, P, J)
        pos = conv(np.concatenate([P[ov], eV]), g, s); nrm = np.concatenate([N[ov], eN]); nrm = np.stack([nrm[:, 2], nrm[:, 1], -nrm[:, 0]], 1)
        jn = conv(np.array([J[RIG[b]['head']['cube_name']] for b in BONES]), g, s)
        q = pos.copy(); q[:, 1] -= 1.0
        pm = dict(pos=put(np.clip(q / 1.25, -1, 1) * 32767, np.int16), nrm=put(np.round(oct_enc(nrm) * 127), np.int8), joints=[[round(float(v), 4) for v in r] for r in jn],
                  nE=len(eV), euv=put(np.clip(eUV, 0, 1) * 65535, np.uint16), eidx=put(eT + nC, np.uint16), eidxLo=put(eTl + nC, np.uint16), long=bool(p['long']), height=round(Ht, 3))
        meta['profiles'].append(pm)
        ao = cavity(P, N)[RVv][:, None]
        c, sh = paint(bm[:, :3], *bm[:, 3:].T, p, pi, ao=bR(ao)[:, 0]); img = np.zeros((2048, 2048, 4), np.float32); img[bR.ok, :3] = c; img[bR.ok, 3] = sh
        img = fill(img, bR.ok); m2 = img[..., 3:4]; a = down2(m2); maj = a >= 0.5
        # texel à cheval sur le bord du haut : couleur du seul côté majoritaire (sinon la teinte du haut, appliquée en jeu, éclaircit le bord)
        cs_ = down2(img[..., :3] * m2) / np.maximum(a, 1e-6); cn_ = down2(img[..., :3] * (1 - m2)) / np.maximum(1 - a, 1e-6)
        img = np.where(maj, cs_, cn_); m = maj[..., 0].astype(np.float32); sm_ = m > 0.5; out1 = binary_dilation(sm_) & ~sm_; out2 = binary_dilation(sm_, iterations=2) & ~sm_ & ~out1
        in1 = sm_ & ~binary_erosion(sm_, iterations=3)
        img[out1] *= 0.45; img[out2] *= 0.75; img[in1] *= 0.72   # bord du haut : ombre portée sur la peau, ourlet plus sombre (évite aussi le liseré clair des mipmaps)
        img = swatches(img.copy(), p); masks[:, :, 1 if p['long'] else 0] = m
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/body{pi}.jpg', quality=80)
        c, _ = paint(fm[:, :3], *fm[:, 3:].T, p, pi, ao=fR(ao)[:, 0]); img = np.zeros((1024, 1024, 3), np.float32); img[fR.ok] = c; img = down2(fill(img, fR.ok))
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/face{pi}.jpg', quality=85)
        print(pi, 'sommets', nC + len(eV), 'tris hi', len(hi) + len(eT), 'taille', Ht)
    Image.fromarray((masks * 255).astype(np.uint8)).save(f'{OUT}/mask.png')
    open(f'{OUT}/humans.bin', 'wb').write(b''.join(chunks)); json.dump(meta, open(f'{OUT}/humans.json', 'w'))
    print('bin', sum(len(c) for c in chunks))
if __name__ == '__main__': main()
