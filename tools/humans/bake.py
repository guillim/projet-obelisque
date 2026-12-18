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
HEMV = set(); HR = {}   # HR : anneau de chaque ourlet (sommets du maillage de base)
from collections import defaultdict
_BF = [f for f, g in zip(F, G) if g == 'body']; _FOF = defaultdict(list)
for _i, _f in enumerate(_BF):
    for _a, _ in _f: _FOF[_a].append(_i)
def _snap(fn, c, mask, move, name=''):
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
    cand = np.array(sorted(acc)); V0[cand] = move(V0[cand], fn()[cand], c); HEMV.update(cand.tolist()); HR[name] = cand
def _chain(lim, names):
    def move(P, f, c):
        out = P.copy()
        for s, (a, b, cc) in ((1, names('l')), (-1, names('r'))):
            m = P[:, 0] * s >= 0; seg = (J0[b] - J0[a]) if c < 1 else (J0[cc] - J0[b]); out[m] = P[m] + (c - f[m])[:, None] * seg
        return out
    return move
for k, c in SLEEVE.items(): _snap(lambda: fields(V0)[0], c, wArm > 0.5, _chain('arm', lambda s: (f'joint-{s}-shoulder', f'joint-{s}-elbow', f'joint-{s}-hand')), 'm%d' % k)
for k, c in LEG.items(): _snap(lambda: fields(V0)[1], c, (wLeg > 0.5) & (V0[:, 1] > ANK + 0.3), _chain('leg', lambda s: (f'joint-{s}-upper-leg', f'joint-{s}-knee', f'joint-{s}-ankle')), 'j%d' % k)
_snap(lambda: V0[:, 1].copy(), HEM, (wArm < 0.5) & (np.abs(V0[:, 1] - HEM) < 0.6), lambda P, f, c: P + np.outer(c - f, [0, 1, 0]), 'bas')
_snap(lambda: DN(V0), COL, (wArm < 0.5) & (wHead < 0.9) & (V0[:, 1] > NECK[1] - 1.6), lambda P, f, c: NECKC + (P - NECKC) * (c / f)[:, None], 'col')
_snap(lambda: hairline(V0, {}), 0.0, (wHead > 0.5) & (V0[:, 1] > 6.2), lambda P, f, c: P - np.outer(f - c, [0, 1, 0]), 'cheveux')
HEMV = np.array(sorted(HEMV))
armT0, legT0 = fields(V0)

# ---------- Maillage de rendu ----------
keep = lambda g: g == 'body'   # les globes des yeux sont refaits à part (eyeballs), plus fins que ceux du maillage de base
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
# Forme du visage, choisie profil par profil (clé « face » de profiles.json) : axe → valeur dans [-1, 1].
# Chaque axe est une paire de cibles MakeHuman (positive, négative) ; « l- » est appliqué aussi du côté droit.
FACE_AX = {
    'carre': ('head/head-square', None), 'rond': ('head/head-round', None), 'ovale': ('head/head-oval', None), 'rect': ('head/head-rectangular', None),
    'tri': ('head/head-triangular', None), 'coeur': ('head/head-invertedtriangular', None), 'diamant': ('head/head-diamond', None),
    'largeur': ('head/head-scale-horiz-incr', 'head/head-scale-horiz-decr'), 'hauteur': ('head/head-scale-vert-incr', 'head/head-scale-vert-decr'),
    'gras': ('head/head-fat-incr', 'head/head-fat-decr'), 'age': ('head/head-age-incr', 'head/head-age-decr'),
    'machoire': ('chin/chin-width-incr', 'chin/chin-width-decr'), 'menton': ('chin/chin-prominent-incr', 'chin/chin-prominent-decr'),
    'mentonH': ('chin/chin-height-incr', 'chin/chin-height-decr'), 'prognathe': ('chin/chin-prognathism-incr', 'chin/chin-prognathism-decr'),
    'mentonOs': ('chin/chin-bones-incr', 'chin/chin-bones-decr'), 'fossette': ('chin/chin-cleft-incr', None),
    'pommettes': ('cheek/l-cheek-bones-incr', 'cheek/l-cheek-bones-decr'), 'joues': ('cheek/l-cheek-volume-incr', 'cheek/l-cheek-volume-decr'),
    'nezL': ('nose/nose-scale-horiz-incr', 'nose/nose-scale-horiz-decr'), 'nezH': ('nose/nose-scale-vert-incr', 'nose/nose-scale-vert-decr'),
    'nezP': ('nose/nose-scale-depth-incr', 'nose/nose-scale-depth-decr'), 'bosse': ('nose/nose-hump-incr', 'nose/nose-hump-decr'),
    'pointe': ('nose/nose-point-up', 'nose/nose-point-down'), 'narines': ('nose/nose-flaring-incr', 'nose/nose-flaring-decr'),
    'arete': ('nose/nose-width1-incr', 'nose/nose-width1-decr'), 'nezVol': ('nose/nose-volume-incr', 'nose/nose-volume-decr'),
    'levreH': ('mouth/mouth-upperlip-volume-incr', 'mouth/mouth-upperlip-volume-decr'), 'levreB': ('mouth/mouth-lowerlip-volume-incr', 'mouth/mouth-lowerlip-volume-decr'),
    'bouche': ('mouth/mouth-scale-horiz-incr', 'mouth/mouth-scale-horiz-decr'), 'coins': ('mouth/mouth-angles-up', 'mouth/mouth-angles-down'),
    'front': ('forehead/forehead-scale-vert-incr', 'forehead/forehead-scale-vert-decr'), 'tempes': ('forehead/forehead-temple-incr', 'forehead/forehead-temple-decr'),
    'arcade': ('eyebrows/eyebrows-trans-forward', 'eyebrows/eyebrows-trans-backward'), 'sourcils': ('eyebrows/eyebrows-angle-up', 'eyebrows/eyebrows-angle-down'),
    'yeux': ('eyes/l-eye-scale-incr', 'eyes/l-eye-scale-decr'), 'cou': ('neck/neck-double-incr', None),
}
def face_shape(p):
    d = np.zeros((19158, 3))
    for k, v in p.get('face', {}).items():
        t = FACE_AX[k][0 if v > 0 else 1]
        if t is None: continue
        d += target(t) * abs(v)
        if '/l-' in t: d += target(t.replace('/l-', '/r-')) * abs(v)
    return d
def details(p):
    r = np.random.default_rng(p['seed']); d = face_shape(p)
    if 'levreH' not in p.get('face', {}): d += target('mouth/mouth-upperlip-volume-incr') * 0.25   # lèvres moins plates (T4)
    if 'levreB' not in p.get('face', {}): d += target('mouth/mouth-lowerlip-volume-incr') * 0.2
    # petites variations au hasard en plus (faibles, hors yeux : les paupières ne doivent pas découvrir le globe)
    names = [n for n in DET if '/r-' not in n and 'trans-in' not in n and 'trans-out' not in n and 'age' not in n and not n.startswith('eyes/') and not n.startswith('head/head-')]
    for n in r.choice(names, 12, replace=False):
        w = r.uniform(0.1, 0.3); d += target(n) * w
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
    vol = p['vol'] * (0.75 + 0.3 * sst(7.2, 8.0, V0[:, 1])) * sst(-0.02, 0.32, hl) * (0.9 + 0.2 * noise(V0, 2.5, 2))   # la coque s'amincit jusqu'à rien à la lisière (pas de rebord)
    P = P + N * (hs * vol)[:, None]; P = smooth_in(P, hs, 6, 0.5, hemv)
    P = relax_hands(P)
    N = vnormals(P, bodyF); hm_ = (wHead > 0.5) & (V0[:, 1] > 5.9) & bodyMask
    for _ in range(3):   # visage : normales lissées (joues et nez sans facettes)
        Ns = ADJ @ N; N[hm_] = 0.45 * N[hm_] + 0.55 * Ns[hm_]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    return P, J, N, relax_hands(base)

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
    ratio = {'tete': (0.66, 0.2), 'mains': (0.20, 0.05), 'pieds': (0.10, 0.04), 'corps': (0.36, 0.16)}   # au loin : tête plus fine (silhouette de la mâchoire, pas de saut à la coupure, revue T4)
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
    r0 = np.zeros(19158, bool); r0[np.concatenate([HR[h[0]] for h in HEMS])] = True; open(f'{OUT}/decim.lock2', 'wb').write(r0[RVv].astype(np.uint8).tobytes())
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
    blend((lips * 0.82 + skin * 0.18) * (0.8 + 0.26 * sst(line + 0.01, lowr, y) + 0.06 * (n3 - 0.5))[:, None], lipm, 0.85 if p['lashes'] else 0.68)
    blend(lips * 0.45, head * front * (ath < 0.2) * np.exp(-((y - line + 0.004) / 0.009) ** 2), 0.8)   # commissure : un peu sous la ligne (le dessus de la lèvre inférieure ne s'allume plus)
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
    # trait de cils plus épais vers le coin extérieur (ex > 0), qui se relève un peu : l'œil se lit à mi-distance (revue T4)
    wing = head * front * sst(0.1, 0.6, ex) * sst(1.25, 1.0, ex) * np.exp(-((y - lid - 0.004 - 0.022 * np.clip(ex - 0.75, 0, 1)) / (0.012 if p['lashes'] else 0.009)) ** 2)
    blend([0.04, 0.03, 0.025], wing, 0.85 if p['lashes'] else 0.6)
    blend(skin * 0.62, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - low) / 0.006) ** 2), 0.45)
    blend(skin * 0.72, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - (lid + 0.05)) / 0.012) ** 2), 0.4)
    # cheveux du crâne : plein jusqu'au rebord de la coque, puis quelques cheveux fins au-delà
    hl0 = hairline(P, p); hl = hl0 + (n2 - 0.5) * 0.07 + (n3 - 0.5) * 0.05
    d = P - HEADC; az = np.arctan2(d[:, 0], d[:, 2]); strand = noise(np.stack([az * 6.0, y * 0.5, np.zeros(n)], 1), 6.0, 2)
    fine = noise(np.stack([az * 40.0, y * 3.0, np.zeros(n)], 1), 1.0, 2); e = hl0 + 0.07 * (fine - 0.5) + 0.03 * (n2 - 0.5)
    hm = sst(-0.13, 0.03, e) * (0.65 + 0.35 * sst(-0.04, 0.1, e)) * (wh > 0.4) * (y > 6.2)   # lisière douce : duvet qui s'éclaircit en mèches fines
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
    # (le bord lui-même est en géométrie : ici seulement un léger assombrissement continu, sans trait)
    shade(shirt, 1 - 0.07 * sst(0.16, 0.0, dE))
    shade(shirt, 1 - (1 - rib * 0.95) * sst(0.16, 0.1, np.abs(dC)))
    if p['long']: shade(shirt, 1 - (0.07 - 0.07 * np.sin(np.arctan2(P[:, 2], P[:, 1]) * 40)) * sst(0.45, 0.35, np.abs(dS)))
    shade(pants, 1 - 0.07 * sst(0.2, 0.0, np.abs(dL)))
    # coutures : emmanchure, côté extérieur de la jambe ; poches du pantalon
    shade(shirt & (wa > 0.5), 1 - 0.18 * np.exp(-((aT - 0.06) / 0.012) ** 2))
    side = np.abs(x) - np.interp(y, [ANK, PEL - 1.5, PEL], [0.95, 1.05, 1.65])
    shade(pants & (wl > 0.5), 1 - 0.2 * np.exp(-(side / 0.03) ** 2) * sst(-0.3, 0.3, -np.abs(z) + 0.4))
    pk = pants & (z > 0.3) & (np.abs(x) > 0.75) & (np.abs(x) < 1.6) & (y > PEL - 0.2)
    shade(pk, 1 - 0.3 * np.exp(-((y - PEL - 0.9 + (np.abs(x) - 0.75) * 0.9) / 0.03) ** 2))
    bp = pants & (z < -0.2) & (np.abs(np.abs(x) - 0.62) < 0.36) & (y < PEL + 0.6) & (y > PEL - 0.4)
    shade(bp, 1 - 0.25 * np.maximum(np.exp(-((np.abs(np.abs(x) - 0.62) - 0.34) / 0.02) ** 2), np.exp(-((y - PEL + 0.38) / 0.02) ** 2)))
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

_CA = None
def card_atlas():
    """Quatre bandes de mèches (44 × 152 px chacune) : opacité (partagée, canal B du masque) et éclat de chaque mèche. Racine en haut, pointes en bas."""
    global _CA
    if _CA is not None: return _CA
    rg = np.random.default_rng(5); A = np.zeros((152, 176)); Br = np.full((152, 176), 0.8); yy = np.arange(152)[:, None] / 151.0; xx = np.arange(44)[None, :] + 0.5
    for v in range(4):
        a = np.zeros((152, 44)); b = np.full((152, 44), 0.95)
        # trois ou quatre mèches par bande : un corps plein qui s'effile en pointe, strié de cheveux fins sur les bords
        for _ in range(rg.integers(3, 5)):
            c0 = rg.uniform(9, 35); L = rg.uniform(0.72, 1.0); W = rg.uniform(7, 12); ph = rg.uniform(0, 6.3); br = rg.uniform(0.92, 1.05)
            xc = c0 + 1.2 * np.sin(yy * rg.uniform(3, 6) + ph) + (22 - c0) * 0.15 * yy
            hw = W * (1 - (np.clip(yy / L, 0, 1)) ** 1.7) * sst(0.0, 0.2, yy) + 0.6; d_ = np.abs(xx - xc)   # effilée aux deux bouts (pas de bord net à la racine)
            st = 0.5 + 0.5 * np.sin(xx * rg.uniform(1.9, 2.6) + yy * rg.uniform(2, 5) + ph)   # stries
            m = sst(hw, hw - 3.5, d_ + 2.2 * st * sst(hw - 5, hw, d_)) * (yy < L)
            b = np.where(m > a, br * (0.96 + 0.06 * st), b); a = np.maximum(a, m)
        for _ in range(6):   # quelques cheveux isolés
            c0 = rg.uniform(4, 40); L = rg.uniform(0.5, 0.95); xc = c0 + 1.5 * np.sin(yy * 5 + c0); m = sst(0.9, 0.3, np.abs(xx - xc)) * (yy < L)
            b = np.where(m > a, 1.0, b); a = np.maximum(a, m)
        a[:, :1] = 0; a[:, -1:] = 0; a[-2:] = 0      # bord transparent (les mipmaps ne bavent pas d'une bande à l'autre)
        A[:, v * 44:(v + 1) * 44] = a; Br[:, v * 44:(v + 1) * 44] = b
    _CA = (A, Br); return _CA
def swatches(img, p):
    """Œil, mèche de cheveux et monture dans les zones vides de la carte du corps (coordonnées en pixels, 1024)."""
    yy, xx = np.mgrid[512:612, 14:114].astype(np.float32); r = np.hypot(xx - 64, yy - 560) / 46
    iris = hexc(p['eyes']); ang = np.arctan2(yy - 560, xx - 64)
    c = np.ones((100, 100, 3)) * [0.93, 0.91, 0.89] * (1 - 0.22 * np.clip(r, 0, 1) ** 2)[..., None]
    fib = 0.86 + 0.1 * np.sin(ang * 23) * np.sin(ang * 7 + 1) + 0.12 * (gaussian_filter(np.random.default_rng(p['seed']).random((100, 100)), 1.2) - 0.5) * 6; ir = iris[None, None] * (0.55 + 0.75 * (r / 0.5))[..., None] * fib[..., None]
    m = sst(0.5, 0.46, r)[..., None]; c = c * (1 - m) + np.clip(ir, 0, 1) * m
    m = sst(0.5, 0.46, r) * sst(0.4, 0.5, r); c = c * (1 - 0.55 * m[..., None])
    m = sst(0.21, 0.18, r)[..., None]; c = c * (1 - m) + np.array([0.02, 0.02, 0.025]) * m
    c = c * (1 - 0.35 * sst(-0.15, -0.75, (yy - 560) / 46))[..., None]   # ombre de la paupière supérieure sur le haut du globe
    c = c * (1 - (1 - np.array([1.0, 0.86, 0.84])) * sst(0.55, 0.95, np.abs(xx - 64) / 46)[..., None])   # coins rosés
    hlm = 0.85 * np.exp(-(((xx - 55) / 3.2) ** 2 + ((yy - 555) / 3.2) ** 2))[..., None]; c = c * (1 - hlm) + hlm
    m = sst(0.8, 0.97, r)[..., None]; c = c * (1 - m) + hexc(p['skin']) * 0.3 * m   # arrière du globe (coins de l'œil) : sombre, pas de tache blanche
    img[512:612, 14:114] = c
    hair = hexc(p['hair']); xs = np.arange(4, 124); st = 0.74 + 0.5 * gaussian_filter(np.random.default_rng(3).random(120), 0.9)
    img[620:800, 4:124] = hair[None, None] * st[None, :, None] * np.linspace(1.05, 0.85, 180)[:, None, None]
    img[806:840, 4:60] = [0.06, 0.06, 0.07]
    # tranche des ourlets : bord clair du tissu puis l'intérieur dans l'ombre (le haut est teinté en jeu, le bas a sa couleur)
    g = (0.42 + 0.5 * np.exp(-np.linspace(0, 1, 120) * 4))[:, None, None]   # l'intérieur du vêtement reste lisible (ombre, pas un trou noir)
    img[4:124, SW_HAUT[0]:SW_HAUT[1]] = 0.92 * g; img[4:124, SW_BAS[0]:SW_BAS[1]] = hexc(p['pants'])[None, None] * g
    # atlas des mèches : couleur des cheveux, chaque mèche son éclat, racine plus sombre
    A, Br = card_atlas(); yy = np.linspace(0, 1, 152)[:, None, None]
    img[4:156, 840:1016] = hair[None, None] * (Br[..., None] * (0.86 + 0.24 * yy))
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
    Q = P[bodyMask & (P[:, 1] > NY - 1.8 - ln) & ((P[:, 1] > NY - 0.3) | ((P[:, 2] < zc - 0.25) & (np.abs(P[:, 0]) < 0.75)))]   # tête, puis nuque et haut du dos seulement (pas les épaules)
    az = np.arctan2(Q[:, 0], -(Q[:, 2] - zc)); r = np.hypot(Q[:, 0], Q[:, 2] - zc)
    na, dy = 72, 0.08; y0 = NY - 2.0 - ln; ny = int((top + 0.4 - y0) / dy) + 1
    ai = ((az + np.pi) / (2 * np.pi) * na).astype(int) % na; yi = np.clip(((Q[:, 1] - y0) / dy).astype(int), 0, ny - 1)
    R = np.zeros((na, ny)); np.maximum.at(R, (ai, yi), r); R = maximum_filter(R, (5, 3), mode=('wrap', 'nearest'))   # comble les cases vides (sommets clairsemés)
    R = np.maximum(R, np.roll(R, 1, 0) * 0.98); R = np.maximum(R, np.roll(R, -1, 0) * 0.98)
    for k in range(ny - 2, -1, -1): R[:, k] = np.maximum(R[:, k], R[:, k + 1] * 0.985)   # tombe du point le plus large
    R = gaussian_filter(R, (1.5, 1.0), mode=('wrap', 'nearest'))
    Rf = lambda a_, y_: R[((a_ + np.pi) / (2 * np.pi) * na).astype(int) % na, np.clip(((y_ - y0) / dy).astype(int), 0, ny - 1)]
    th1 = np.pi - 0.95; nc, nr = 34, 9; th = np.linspace(-th1, th1, nc)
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
    # cartes de mèches posées sur le rideau, débordant un peu sur les tempes et sous le bord (pointes fines au lieu d'un bord net)
    ytf = lambda a_: np.interp(a_, th, ytop); yef = lambda a_: np.interp(a_, th, yend); sdf = lambda a_: np.minimum(np.abs(a_) / th1, 1)
    def F(a_, t):
        y = np.minimum(ytf(a_) + (yef(a_) - ytf(a_)) * t, top - 0.12); tt = np.clip(t, 0, 1)   # au-dessus du rideau : la carte remonte sur le crâne, sans le dépasser
        rr = Rf(a_, np.maximum(y, y0)) + 0.04 + 0.03 * (1 - tt) + 0.1 * tt * (1 - sdf(a_)) - 0.05 * sst(0.75, 1.0, tt) - 0.06 * np.maximum(t - 1, 0)
        n_ = np.stack([np.sin(a_), np.zeros_like(a_) + 0.15, -np.cos(a_)], 1); return np.stack([np.sin(a_) * rr, y, zc - np.cos(a_) * rr], 1), n_ / np.linalg.norm(n_, axis=1, keepdims=True)
    rgc = np.random.default_rng(p['seed'] + 7)
    cards = surf_cards(F, -th1 + 0.05, th1 - 0.05, 22, [(0.035, 1.14)], 0.15, 8, rgc, t0=-0.4)
    rad = np.stack([Vv[:, 0], np.zeros(len(Vv)) + 0.15, Vv[:, 2] - zc], 1); rad /= np.linalg.norm(rad, axis=1, keepdims=True) + 1e-9
    Nc = tri_normals(Vv, T); Nc[:n0] = rad[:n0]   # face extérieure : normale radiale, éclairée comme les cartes posées dessus (pas de plaques plus claires)
    return [(Vv, Nc, T, lambda _: uv, T[(T < n0).all(1)]), cards]   # au loin : la face extérieure seule, sans les cartes
def surf_cards(F, a0, a1, ncol, layers, half, nseg, rg, t0=0.0):
    """Cartes de mèches sur une surface paramétrée F(angle, t) → (points, normales) ; t de 0 (racine) à 1 (bas), au-delà : pointes.
    layers : (décalage le long de la normale, longueur en t). Chaque carte prend une des quatre bandes de mèches de l'atlas."""
    Vs, Ns, Us, Ts, Tf = [], [], [], [], []; o = 0
    for off, tl in layers:
        for j in range(ncol):
            a = a0 + (a1 - a0) * (j + rg.uniform(0.2, 0.8)) / ncol; w = half * rg.uniform(0.8, 1.2); var = rg.integers(0, 4)
            ed = abs(2 * (a - a0) / (a1 - a0) - 1); L = (tl - (tl - 1.0) * sst(0.6, 0.9, ed)) * rg.uniform(0.92, 1.03)   # sur les bords, la mèche s'arrête avec le rideau
            ts = t0 + (L - t0) * np.linspace(0, 1, nseg + 1) ** 1.5 + rg.uniform(0, 0.04); A = np.full(nseg + 1, a)   # rangs serrés en haut (le crâne est bombé : une corde trop longue passerait sous le rideau)
            c, n_ = F(A, ts); l, _ = F(A - w, ts); r, _ = F(A + w, ts); k = 1 - 0.5 * np.clip(ts - 1, 0, 1)[:, None]   # la carte s'affine sous le bord
            l = c + (l - c) * k + n_ * off; r = c + (r - c) * k + n_ * off; nn = len(ts)
            Vs += [l, r]; Ns += [n_, n_]; vv = 1 - (CARD_Y0 + np.linspace(0, 1, nn) * (CARD_Y1 - CARD_Y0)) / 1024
            Us += [np.stack([np.full(nn, (CARD_X0 + 44 * var + 2) / 1024), vv], 1), np.stack([np.full(nn, (CARD_X0 + 44 * var + 42) / 1024), vv], 1)]
            for i in range(nseg):
                Ts += [[o + i, o + nn + i, o + i + 1], [o + nn + i, o + nn + i + 1, o + i + 1]]; Tf += [j % 2 == 0] * 2   # au loin : une carte sur deux
            o += 2 * nn
    Vv = np.concatenate(Vs); T = np.array(Ts); T = fix_winding(Vv, np.concatenate(Ns), T); U = np.concatenate(Us)
    return Vv, np.concatenate(Ns), T, lambda _: U, T[np.array(Tf, bool)]
def fix_winding(Vv, Nn, T):
    """Oriente chaque triangle vers la normale donnée (face visible à l'extérieur)."""
    fn = np.cross(Vv[T[:, 1]] - Vv[T[:, 0]], Vv[T[:, 2]] - Vv[T[:, 0]]); flip = (fn * Nn[T].mean(1)).sum(1) < 0
    T = T.copy(); T[flip] = T[flip][:, ::-1]; return T
CARD_X0, CARD_Y0, CARD_Y1 = 840, 6, 154      # atlas des mèches (carte du corps 1024 : x 840 → 1016, y 4 → 156) ; opacité dans le canal B du masque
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
    ytf = lambda a_: np.interp(a_, th, ytop); yef = lambda a_: np.interp(a_, th, yend)
    def F(a_, t):
        y = ytf(a_) + (yef(a_) - ytf(a_)) * t; tt = np.minimum(t, 1)
        rr = Rf(a_, np.maximum(y, y0)) + 0.035 + 0.02 * (1 - tt) - 0.02 * sst(0.7, 1.0, tt) - 0.04 * np.maximum(t - 1, 0)
        n_ = np.stack([np.sin(a_), np.zeros_like(a_) + 0.2, np.cos(a_)], 1); return np.stack([np.sin(a_) * rr, y, zc + np.cos(a_) * rr], 1), n_ / np.linalg.norm(n_, axis=1, keepdims=True)
    cards = surf_cards(F, -1.2, 1.2, 12, [(0.02, 1.12)], 0.11, 4, np.random.default_rng(p['seed'] + 9))
    return [(Vv, tri_normals(Vv, T), T, lambda _: uv, T[(T < n0).all(1)]), cards]   # au loin : la face extérieure seule
def scalp_cards(p, P, N, J, flow, count, L, half, nseg, rg, where=None):
    """Mèches courtes : cartes posées sur la coque du crâne, qui suivent le sens de pousse (flow) et s'arrêtent à la lisière."""
    idx = np.where(bodyMask & (wHead > 0.5) & (V0[:, 1] > 6.2))[0]; tree = cKDTree(P[idx]); hl = hairline(V0[idx], p)
    unit = lambda v: v / (np.linalg.norm(v) + 1e-9); tang = lambda v, n: unit(v - (v @ n) * n)
    def onto(q, off):
        j = tree.query(q)[1]; b, n = P[idx[j]], N[idx[j]]; return q - ((q - b) @ n) * n + n * off, n, j
    cand = idx[(hl > 0.06) & (True if where is None else where(P[idx]))]; roots = []
    for i in rg.permutation(cand):
        if all(np.linalg.norm(P[i] - P[r]) > 0.26 for r in roots): roots.append(i)
        if len(roots) >= count: break
    Vs, Ns, Us, Ts = [], [], [], []; o = 0
    for i in roots:
        Li = L * rg.uniform(0.75, 1.15); q = P[i] + N[i] * 0.012; n = N[i]; d = tang(flow(q), n); C, Nn = [q], [n]
        for k in range(nseg):
            q2, n2, j = onto(q + d * Li / nseg, 0.01 + 0.025 * (k + 1) / nseg)
            if hl[j] < -0.05: break
            d = tang(flow(q2), n2); q, n = q2, n2; C.append(q); Nn.append(n)
        if len(C) < 3: continue
        C, Nn = np.array(C), np.array(Nn); D = np.gradient(C, axis=0); S = np.array([unit(np.cross(nn, dd)) for nn, dd in zip(Nn, D)])
        w = half * rg.uniform(0.8, 1.2); var = rg.integers(0, 4); nn_ = len(C)
        offs = 0.01 + 0.025 * np.arange(nn_) / nseg
        l = np.array([onto(c - s * w, of)[0] for c, s, of in zip(C, S, offs)]); r = np.array([onto(c + s * w, of)[0] for c, s, of in zip(C, S, offs)])
        Vs += [l, r]; Ns += [Nn, Nn]; vv = 1 - (CARD_Y0 + np.linspace(0, 1, nn_) * (CARD_Y1 - CARD_Y0)) / 1024
        Us += [np.stack([np.full(nn_, (CARD_X0 + 44 * var + 2) / 1024), vv], 1), np.stack([np.full(nn_, (CARD_X0 + 44 * var + 42) / 1024), vv], 1)]
        for k in range(nn_ - 1): Ts += [[o + k, o + nn_ + k, o + k + 1], [o + nn_ + k, o + nn_ + k + 1, o + k + 1]]
        o += 2 * nn_
    if not Ts: return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 3), int), lambda _: np.zeros((0, 2)), np.zeros((0, 3), int)
    Vv = np.concatenate(Vs); Nv = np.concatenate(Ns); T = fix_winding(Vv, Nv, np.array(Ts)); U = np.concatenate(Us)
    return Vv, Nv, T, lambda _: U, T   # gardées au loin aussi : la masse des cheveux courts ne disparaît pas à la coupure (revue T4)
def bun(p, P, N, J, rg):
    """Chignon : un ovoïde enfoncé dans le crâne, enveloppé de cartes de mèches enroulées."""
    hc = J['joint-head'] + [0, 0.55, 0]; d = np.array([0, 0.55, -0.83]); d /= np.linalg.norm(d)
    H = P[bodyMask & (wHead > 0.5)]; rel = H - hc; along = rel @ d; perp = np.linalg.norm(rel - np.outer(along, d), axis=1)
    S = hc + d * along[perp < 0.25].max(); R = 0.37; B = S + d * (R - 0.12)
    Vv, Nn, T = sphere(B, 1.0, 16, 10); Vv = B + (Vv - B) * [R, R * 0.86, R * 0.92]; top = P[bodyV, 1].max()
    base = (Vv, tri_normals(Vv, T), T, lambda V_: np.stack([(8 + (np.arctan2(V_[:, 0], V_[:, 2] - B[2]) / np.pi * 0.5 + 0.5) * 112) / 1024, 1 - (690 + np.clip((B[1] + R - V_[:, 1]) / (2 * R), 0, 1) * 100) / 1024], 1))
    Vs, Ns, Us, Ts = [], [], [], []; o = 0
    for k in range(12):
        m = d + rg.normal(0, 0.6, 3); m /= np.linalg.norm(m); a1 = np.cross(m, [0.3, 1, 0.2]); a1 /= np.linalg.norm(a1); a2 = np.cross(m, a1)
        ph = rg.uniform(0, 2 * np.pi) + np.linspace(0, 4.6, 10); rr = R * 0.93 + 0.02 + 0.01 * k / 14; w = 0.085
        c = B + rr * (np.cos(ph)[:, None] * a1 + np.sin(ph)[:, None] * a2); c = B + (c - B) * [1, 0.86, 0.92]; nr = (c - B) / np.linalg.norm(c - B, axis=1, keepdims=True)
        l = B + (c - m * w - B) * 1.0; r = B + (c + m * w - B) * 1.0; nn_ = len(ph); var = rg.integers(0, 4)
        Vs += [l, r]; Ns += [nr, nr]; vv = 1 - (CARD_Y0 + np.linspace(0, 1, nn_) * (CARD_Y1 - CARD_Y0)) / 1024
        Us += [np.stack([np.full(nn_, (CARD_X0 + 44 * var + 2) / 1024), vv], 1), np.stack([np.full(nn_, (CARD_X0 + 44 * var + 42) / 1024), vv], 1)]
        for i in range(nn_ - 1): Ts += [[o + i, o + nn_ + i, o + i + 1], [o + nn_ + i, o + nn_ + i + 1, o + i + 1]]
        o += 2 * nn_
    Vc = np.concatenate(Vs); Nc = np.concatenate(Ns); Tc = fix_winding(Vc, Nc, np.array(Ts)); Uc = np.concatenate(Us)
    return [base, (Vc, Nc, Tc, lambda _: Uc, np.zeros((0, 3), int))], B
selF = None
# ---------- Yeux ----------
# Globe refait à partir du globe de MakeHuman déformé par la morphologie du profil (même centre, même rayon : les paupières
# se ferment dessus), plus fin, avec une cornée en dôme sur l'iris. Iris et pupille : pastille peinte (swatches) ;
# le reflet humide vient du matériau (rugosité basse sur la pastille, voir people.ts).
EYE_A = [0.0, 0.17, 0.34, 0.5, 0.66, 0.86, 1.15, 1.75]; EYE_N = 16   # l'arrière du globe (caché par les paupières) n'est pas fermé
def eyeballs(P):
    out = []
    for key in ('helper-l-eye', 'helper-r-eye'):
        a, b = VG[key][0]; E = P[a:b + 1]; c = E.mean(0); r = np.linalg.norm(E - c, axis=1).mean() * 0.985
        D = [[0, 0, 1.0]] + [[np.sin(t) * np.cos(f), np.sin(t) * np.sin(f), np.cos(t)] for t in EYE_A[1:] for f in np.arange(EYE_N) * 2 * np.pi / EYE_N]
        D = np.array(D); cz = D[:, 2]
        rr = r * (1 + 0.07 * sst(np.cos(0.62), 1.0, cz) ** 1.2)   # cornée : dôme sur l'iris (rayon ≈ 37°)
        Vv = c + D * rr[:, None]
        ring = lambda k, j: 1 + (k - 1) * EYE_N + j % EYE_N
        def tris(ks, step):
            T = [[0, ring(ks[0], j), ring(ks[0], j + step)] for j in range(0, EYE_N, step)]
            for k0, k1 in zip(ks, ks[1:]):
                for j in range(0, EYE_N, step): T += [[ring(k0, j), ring(k1, j), ring(k1, j + step)], [ring(k0, j), ring(k1, j + step), ring(k0, j + step)]]
            return np.array(T)
        T = tris(list(range(1, len(EYE_A))), 1); Tl = tris([2, 4, 7], 2)
        Nn = tri_normals(Vv, T); T = fix_winding(Vv, Nn, T); Tl = fix_winding(Vv, Nn, Tl)
        # pastille : projection de face (l'avant du globe), l'arrière ramené sur le bord sombre
        k = np.where(cz > 0, 1.0, 1.0 / np.maximum(np.hypot(D[:, 0], D[:, 1]), 1e-3) * 1.02)
        U = np.stack([(64 + D[:, 0] * k * 46) / 1024, 1 - (560 - D[:, 1] * k * 46) / 1024], 1)
        out.append((Vv, Nn, T, lambda _, U=U: U, Tl))
    return out
def extras(p, P, J, N):
    parts = []; rg = np.random.default_rng(p['seed'] + 3); unit = lambda v: v / (np.linalg.norm(v) + 1e-9)
    zc = J['joint-head'][2]; top = P[bodyV, 1].max(); down = np.array([0, -1.0, 0])
    parts += eyeballs(P)
    if p['glasses']:
        for s in (1, -1):
            e = J['joint-l-eye' if s > 0 else 'joint-r-eye']; c = e + [0.02 * s, -0.02, 0.22]
            parts.append((*torus(c, 0.25, 0.02), DARK_UV))
            parts.append((*tube(c + [0.25 * s, 0.03, 0], [s * 0.76, e[1] + 0.02, e[2] - 1.15], 0.016), DARK_UV))
        e = J['joint-l-eye']; parts.append((*tube([0.06, e[1] + 0.03, e[2] + 0.22], [-0.06, e[1] + 0.03, e[2] + 0.22], 0.018), DARK_UV))
    if p['style'] == 0:   # court : la pousse part de l'épi (haut de l'arrière du crâne) et retombe sur les côtés
        C = np.array([0, top - 0.3, zc - 0.55]); parts.append(scalp_cards(p, P, N, J, lambda q: unit(unit(q - C) + down * 0.35), 42, 0.65, 0.13, 3, rg))
    if p['style'] == 2:
        bp, B = bun(p, P, N, J, rg); parts += bp
        parts.append(scalp_cards(p, P, N, J, lambda q: unit(B - q), 26, 1.3, 0.13, 4, rg))   # cheveux tirés vers le chignon
    if p['style'] == 1:
        a_, b_ = np.array([0, top, zc + 0.5]), np.array([0, top - 0.2, zc - 0.6])
        def fl(q):
            t = np.clip((q - a_) @ (b_ - a_) / ((b_ - a_) @ (b_ - a_)), 0, 1); return unit(unit(q - (a_ + t * (b_ - a_))) + down * 0.6)   # depuis la raie
        parts.append(scalp_cards(p, P, N, J, fl, 30, 1.2, 0.17, 4, rg, where=lambda Q: (Q[:, 2] > zc - 0.1) | (Q[:, 1] > top - 0.9)))   # devant et sommet (le rideau couvre l'arrière)
        parts += curtain(p, P, J)
    if p.get('bangs'): parts += fringe(p, P, J)
    if not parts: return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros((0, 2)), np.zeros((0, 3), int), np.zeros((0, 3), int)
    Vs, Ns, Us, Ts, Tl = [], [], [], [], []; o = 0
    for q in parts:
        Vv, Nn, T, uvf = q[:4]; Vs.append(Vv); Ns.append(Nn); Us.append(uvf(Vv)); Ts.append(T + o); Tl.append((q[4] if len(q) > 4 else T) + o); o += len(Vv)
    return np.concatenate(Vs), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Ts), np.concatenate(Tl)

# ---------- Ourlets en vraie géométrie ----------
# Au niveau de détail proche, le maillage est coupé le long de chaque anneau d'ourlet : le côté extérieur (peau, ou pantalon sous le haut)
# reçoit ses propres sommets, et une bande d'épaisseur relie le bord du tissu à la peau (la tranche de l'ourlet, puis l'intérieur sombre
# de la manche). Le bord se voit donc dans la silhouette, net, sans dépendre d'un trait peint dans la texture.
# (nom, grandeur, niveau, sens vers l'extérieur, vêtement, l'ourlet existe-t-il pour ce profil)
HEMS = [('m0', 'a', SLEEVE[False], 1, 'haut', lambda p: not p['long']), ('m1', 'a', SLEEVE[True], 1, 'haut', lambda p: bool(p['long'])),
        ('j0', 'l', LEG[False], 1, 'bas', lambda p: not p['shorts']), ('j1', 'l', LEG[True], 1, 'bas', lambda p: bool(p['shorts'])),
        ('bas', 'y', HEM, -1, 'haut', lambda p: True), ('col', 'n', COL, -1, 'haut', lambda p: True)]
SW_HAUT, SW_BAS = (8, 40), (50, 82)       # nuanciers de la tranche (colonnes en pixels de la carte 1024, lignes 8 → 120)
def split_hems(hi, ov):
    fv = {'a': armT0, 'l': legT0, 'y': V0[:, 1], 'n': DN(V0)}
    nxt = len(ov); strips = []; info = []; ov = list(ov); D = []   # D : source de chaque sommet de bande (copié en jeu, pas stocké)
    for name, key, c, sg, kind, real in HEMS:
        isR = np.zeros(19158, bool); isR[HR[name]] = True; ova = np.array(ov)
        fr = isR[ova[hi]]; touch = fr.any(1); d = (fv[key][ova[hi]] - c) * sg; d[fr] = 0; sm = d.sum(1)
        outer = touch & (sm > 1e-7); inner = touch & (sm < -1e-7)
        rv = np.unique(hi[outer][fr[outer]]); cp = {}; lip = {}; inn = {}
        for r in rv:
            r = int(r); cp[r] = nxt; nxt += 1; ov.append(ov[r]); D.append(r); lip[r] = -len(D); D.append(cp[r]); inn[r] = -len(D)
        nbI = defaultdict(set); nbO = defaultdict(set)
        for t in np.where(inner)[0]:
            for a in hi[t]:
                if a in cp: nbI[int(a)].update(int(b) for b in hi[t] if not isR[ova[b]])
        oe = set()
        for t in np.where(outer)[0]:
            for k in range(3):
                a, b = int(hi[t][k]), int(hi[t][(k + 1) % 3]); oe.add((a, b))
                if a in cp: nbO[a].update(int(q) for q in hi[t] if not isR[ova[q]])
            hi[t] = [cp.get(int(a), int(a)) for a in hi[t]]
        for t in np.where(inner)[0]:
            for k in range(3):
                a, b = int(hi[t][k]), int(hi[t][(k + 1) % 3])
                if a in cp and b in cp and (b, a) in oe: strips += [[lip[b], lip[a], inn[a]], [lip[b], inn[a], inn[b]]]
        info.append(dict(name=name, kind=kind, real=real, cp=cp, lip=lip, inn=inn, nbI={k: sorted(v) for k, v in nbI.items()}, nbO={k: sorted(v) for k, v in nbO.items()}))
        print('ourlet', name, 'anneau', len(rv), 'faces ext.', int(outer.sum()), 'ambiguës', int((touch & ~outer & ~inner).sum()), 'bande', len(strips))
    nS = nxt; fx = lambda i: nS + (-i - 1) if i < 0 else i; ov += [ov[q] for q in D]
    for h in info: h['lip'] = {k: fx(v) for k, v in h['lip'].items()}; h['inn'] = {k: fx(v) for k, v in h['inn'].items()}
    strips = np.array([[fx(i) for i in t] for t in strips], int).reshape(-1, 3)
    return hi, strips, info, nS + len(D), nS, np.array(D, int)
def hem_geometry(info, P, N, Bk, ov, pos, nrm, real_of):
    """Positions et normales des sommets ajoutés (côté extérieur, bord et fond de la bande) pour un profil. pos, nrm : tableaux complets."""
    unit = lambda v: v / (np.linalg.norm(v) + 1e-9)
    for h in info:
        real = real_of(h)
        for r, c in h['cp'].items():
            I = h['nbI'].get(r, []); O = h['nbO'].get(r, []); v = ov[r]
            if real and O: q = Bk[v] + N[v] * np.mean([(P[ov[u]] - Bk[ov[u]]) @ N[ov[u]] for u in O])   # épaisseur du côté extérieur, le long de la normale seulement
            else: q = P[v]
            pos[c] = q; pos[h['lip'][r]] = P[v]; pos[h['inn'][r]] = q
            if real and I: nrm[r] = unit(np.mean(N[ov[I]], 0) + N[v] * 0.5)
            nrm[c] = unit(np.mean(N[ov[O]], 0)) if (real and O) else nrm[r]
            along = unit(P[v] - np.mean(P[ov[I]], 0)) if I else nrm[r]
            nrm[h['lip'][r]] = unit(along + 0.6 * nrm[r]); nrm[h['inn'][r]] = unit(along - 0.3 * nrm[r])

def oct_enc(n):
    """Normale → deux nombres (projection octaédrique) : 2 octets par sommet au lieu de 3."""
    n = n / (np.abs(n).sum(1, keepdims=True) + 1e-12); o = n[:, :2].copy(); neg = n[:, 2] < 0
    o[neg] = (1 - np.abs(n[neg][:, ::-1][:, 1:])) * np.where(n[neg][:, :2] >= 0, 1, -1)
    return np.clip(o, -1, 1)
# ---------- Expressions : cibles « expression units » de MakeHuman (CC0), mélangées en quatre canaux ----------
# Communes à tous les profils (moyenne des trois jeux d'unités), appliquées en jeu dans le nuanceur de sommets du niveau proche,
# avant le squelette, avec un poids par personne : 0 clignement, 1 sourire, 2 grimace (coup, chute), 3 colère.
# Bouche toujours fermée : le maillage n'a ni dents ni intérieur de bouche.
EXPR = [
    {'eye-{s}-closure': 1.0},
    {'mouth-corner-puller': 0.75, 'mouth-upward-retraction': 0.2, 'eye-{s}-slit': 0.35, 'eyebrows-{s}-up': 0.15, 'nose-{s}-elevation': 0.15},
    {'eye-{s}-slit': 0.85, 'eye-{s}-closure': 0.25, 'eyebrows-{s}-down': 0.6, 'eyebrows-{s}-inner-up': 0.6, 'mouth-depression-retraction': 0.35, 'mouth-compression': 0.35, 'nose-{s}-elevation': 0.5},
    {'eyebrows-{s}-down': 1.0, 'eye-{s}-slit': 0.3, 'mouth-compression': 0.5, 'mouth-depression': 0.75, 'nose-{s}-dilatation': 0.6},
]
def expressions():
    D = np.zeros((len(EXPR), 19158, 3))
    for k, ch in enumerate(EXPR):
        for nm, w in ch.items():
            for sd in (('left', 'right') if '{s}' in nm else ('',)):
                for e in ('african', 'asian', 'caucasian'): D[k] += target(f"expression/units/{e}/{nm.replace('{s}', sd)}") * w / 3
    return D
# ---------- Assemblage et export ----------
def main():
    hi, lo = decimate(); used = np.unique(np.concatenate([hi.ravel(), lo.ravel()])); remap = -np.ones(NBODY, int); remap[used] = np.arange(len(used)); nC = len(used)
    hi, lo = remap[hi], remap[lo]; ov = RVv[used]; uv = UV[used].copy()
    # ourlets : coupe du maillage proche, sommets ajoutés (côté extérieur, bord et fond de la tranche)
    hi, strips, hinfo, nAll, nS, dsrc = split_hems(hi, ov); ovx = np.zeros(nAll, int); ovx[:nC] = ov; uvx = np.zeros((nAll, 2)); uvx[:nC] = uv
    rS = regions(V0, armT0, legT0, wArm, wLeg, wHead, dict(shorts=False, long=False))[2]; rL = regions(V0, armT0, legT0, wArm, wLeg, wHead, dict(shorts=False, long=True))[2]
    flag = np.zeros(nAll, np.uint8); flag[:nC] = rS[ov] * 1 + rL[ov] * 2
    toward = lambda a, nb, px: a + (np.mean(uv[nb], 0) - a) * min(0.4, px / 1024 / (np.linalg.norm(np.mean(uv[nb], 0) - a) + 1e-9)) if len(nb) else a
    shift = {}
    for h in hinfo:
        sw = SW_HAUT if h['kind'] == 'haut' else SW_BAS
        for r, c in h['cp'].items():
            O = h['nbO'].get(r, []); I = h['nbI'].get(r, [])
            ovx[[c, h['lip'][r], h['inn'][r]]] = ov[r]
            uvx[c] = toward(uv[r], O, 1.5); shift[r] = toward(uv[r], I, 1.5)   # chaque côté lit la texture chez lui (pas de liseré)
            u = (sw[0] + 3 + (r * 7) % (sw[1] - sw[0] - 6)) / 1024
            uvx[h['lip'][r]] = [u, 1 - 9 / 1024]; uvx[h['inn'][r]] = [u, 1 - 119 / 1024]
            fo = np.round(np.mean([flag[q] & 1 for q in O])) if O else flag[r] & 1; fo2 = np.round(np.mean([flag[q] >> 1 for q in O])) if O else flag[r] >> 1
            flag[c] = int(fo) + 2 * int(fo2); flag[[h['lip'][r], h['inn'][r]]] = 3 if h['kind'] == 'haut' else 0
    for r, q in shift.items(): uvx[r] = q
    hi = np.concatenate([hi, strips]); ov = ovx; uv = uvx; nC = nAll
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
    masks = np.zeros((1024, 1024, 3), np.float32); masks[..., 2] = 1   # B : opacité (1 partout sauf les mèches des cartes de cheveux)
    masks[4:156, 840:1016, 2] = card_atlas()[0]
    chunks = []; meta = dict(bones=BONES, parent=PARENT, nC=nC, profiles=[])
    def put(a, dt): b = np.ascontiguousarray(a.astype(dt)).tobytes(); off = sum(len(c) for c in chunks); chunks.append(b + b'\0' * (-len(b) % 4)); return [off, a.size]
    meta['uv'] = put(np.clip(uv, 0, 1) * 65535, np.uint16); meta['uv2'] = put(np.clip(uv2, 0, 1) * 65535, np.uint16); meta['fw'] = put(fw * 255, np.uint8)
    meta['nS'] = int(nS); meta['ds'] = put(dsrc, np.uint16); meta['sm'] = put(flag, np.uint8); meta['bi'] = put(top, np.uint8); meta['bw'] = put(tw8, np.uint8); meta['hi'] = put(hi, np.uint16); meta['lo'] = put(lo, np.uint16)
    conv = lambda Q, g, s: np.stack([Q[:, 2], Q[:, 1] - g, -Q[:, 0]], 1) * s
    # expressions : sommets touchés (indices du maillage de base), deltas en axes du jeu et en unités du maillage (× échelle du profil en jeu)
    XD = expressions(); hit = np.where(np.abs(XD).max((0, 2)) > 2e-4)[0]; hit = hit[np.isin(hit, ov)]; slot = -np.ones(19158, int); slot[hit] = np.arange(len(hit))
    rv_ = np.where(slot[ov] >= 0)[0]; XS = 0.22
    xd = np.stack([XD[:, hit, 2], XD[:, hit, 1], -XD[:, hit, 0]], 2).transpose(1, 0, 2)   # (sommet, canal, xyz)
    print('expressions : sommets', len(hit), 'rendus', len(rv_), 'max', np.abs(xd).max())
    meta['morph'] = dict(n=int(len(hit)), scale=XS, map=put(np.stack([rv_, slot[ov[rv_]]], 1), np.uint16), d=put(np.round(np.clip(xd / XS, -1, 1) * 127), np.int8))
    for pi, p in enumerate(PROFILES):
        P, J, N, Bk = build(p); g = P[bodyV, 1].min(); Ht = (1.64 if p['male'] < 0.5 else 1.77) + 0.06 * p['height']; s = Ht / (P[bodyV, 1].max() - g)
        eV, eN, eUV, eT, eTl = extras(p, P, J, N)
        pc = P[ov].copy(); nc_ = N[ov].copy(); hem_geometry(hinfo, P, N, Bk, ov, pc, nc_, lambda h: h['real'](p))
        pos = conv(np.concatenate([pc, eV]), g, s); nrm = np.concatenate([nc_, eN]); nrm = np.stack([nrm[:, 2], nrm[:, 1], -nrm[:, 0]], 1)
        jn = conv(np.array([J[RIG[b]['head']['cube_name']] for b in BONES]), g, s)
        q = pos.copy(); q[:, 1] -= 1.0; st = np.r_[0:nS, nC:len(q)]   # sommets de bande (nS → nC) : recopiés en jeu depuis leur source
        pm = dict(pos=put(np.clip(q[st] / 1.25, -1, 1) * 32767, np.int16), nrm=put(np.round(oct_enc(nrm[st]) * 127), np.int8), joints=[[round(float(v), 4) for v in r] for r in jn],
                  nE=len(eV), euv=put(np.clip(eUV, 0, 1) * 65535, np.uint16), eidx=put(eT + nC, np.uint16), eidxLo=put(eTl + nC, np.uint16), long=bool(p['long']), height=round(Ht, 3), s=round(float(s), 6), nEye=2 * (1 + (len(EYE_A) - 1) * EYE_N))   # nEye : sommets des globes (en tête des extras)
        meta['profiles'].append(pm)
        ao = cavity(P, N)[RVv][:, None]
        c, sh = paint(bm[:, :3], *bm[:, 3:].T, p, pi, ao=bR(ao)[:, 0]); img = np.zeros((2048, 2048, 4), np.float32); img[bR.ok, :3] = c; img[bR.ok, 3] = sh
        img = fill(img, bR.ok); m2 = img[..., 3:4]; a = down2(m2); maj = a >= 0.5
        # texel à cheval sur le bord du haut : couleur du seul côté majoritaire (sinon la teinte du haut, appliquée en jeu, éclaircit le bord)
        cs_ = down2(img[..., :3] * m2) / np.maximum(a, 1e-6); cn_ = down2(img[..., :3] * (1 - m2)) / np.maximum(1 - a, 1e-6)
        img = np.where(maj, cs_, cn_); m = maj[..., 0].astype(np.float32)
        img = swatches(img.copy(), p); masks[:, :, 1 if p['long'] else 0] = m
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/body{pi}.png')   # sans perte : pack.py choisit le format embarqué
        c, _ = paint(fm[:, :3], *fm[:, 3:].T, p, pi, ao=fR(ao)[:, 0]); img = np.zeros((1024, 1024, 3), np.float32); img[fR.ok] = c; img = down2(fill(img, fR.ok))
        Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/face{pi}.png')
        print(pi, 'sommets', nC + len(eV), 'tris hi', len(hi) + len(eT), 'lo', len(lo) + len(eTl), 'taille', Ht)
    Image.fromarray((masks * 255).astype(np.uint8)).save(f'{OUT}/mask.png')
    open(f'{OUT}/humans.bin', 'wb').write(b''.join(chunks)); json.dump(meta, open(f'{OUT}/humans.json', 'w'))
    print('bin', sum(len(c) for c in chunks))
if __name__ == '__main__': main()
