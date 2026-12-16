# Fabrique les dix personnages : morphologie MakeHuman (CC0), vêtements par gonflement du corps, chaussures, coiffures,
# textures procédurales peintes dans l'espace 3D du maillage de base, squelette réduit à 22 os. Sortie : build/*.
import sys, os, json, glob, subprocess, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from mh import *
from scipy.spatial import ConvexHull, cKDTree
from scipy.ndimage import map_coordinates, gaussian_filter, binary_dilation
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
def hairline(P, prof, n=None):
    """> 0 dans les cheveux. Ligne frontale, tempes, tour d'oreille, nuque."""
    d = P - HEADC; az = np.abs(np.arctan2(d[:, 0], d[:, 2]))
    yl = HLY(az, prof)
    if n is None: n = 0
    return (P[:, 1] - yl) + n
def collar(P):
    """> 0 sous l'encolure (ras du cou : ellipse devant, ligne droite sur la nuque)."""
    d = (P - (NECK + [0, -0.3, 0.2])) * [1, 1.35, 0.85]; d[:, 1] = np.minimum(d[:, 1], 0); d[:, 2] *= np.where(d[:, 2] < 0, 1.35, 1); return np.minimum(np.linalg.norm(d, axis=1) - 0.8, (NECK[1] + 0.3 - P[:, 1]) * 4)
def regions(P, aT, lT, wa, wl, wh, prof):
    """Renvoie des masques flottants 0..1 : chaussure, pantalon, haut, cheveux."""
    y = P[:, 1]
    shoe = (y < ANK + 0.28) & (wl > 0.5)
    hem = HEM; legL = LEGLEN(prof)
    pants = (~shoe) & (y < hem + 1.1) & ((wl < 0.5) | (lT < legL)) & (wa < 0.5)
    sleeve = SLEEVE(prof)
    shirt = (y > hem) & (collar(P) > 0) & (wh < 0.6) & ((wa < 0.5) | (aT < sleeve))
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
DETN = {os.path.basename(n): n for n in DET}
def details(p):
    """Traits du visage : ceux du profil (clé « face », poids francs, pour des têtes vraiment différentes) puis quelques variations légères tirées au hasard."""
    r = np.random.default_rng(p['seed']); d = np.zeros((19158, 3))
    def add(n, w):
        nonlocal d
        d += target(n) * w
        if '/l-' in n:
            tw = n.replace('/l-', '/r-')
            if os.path.exists(f'{D}/targets/{tw}.target.gz'): d += target(tw) * w
    add('eyes/l-eye-scale-incr', 0.5); add('eyes/l-eye-height2-incr', 0.35)      # l'œil visible plus grand : les visages se lisent à la taille d'un téléphone
    for k, w in p.get('face', {}).items(): add(DETN[k] if k in DETN else DETN['l-' + k], w)
    names = [n for n in DET if '/r-' not in n and 'trans-in' not in n and 'trans-out' not in n and 'age' not in n and 'eyebrows-angle' not in n and 'neck' not in n]
    for n in r.choice(names, 8, replace=False): add(n, r.uniform(0.12, 0.35))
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
# ---------- Coupe des vêtements ----------
# Le tissu est la surface du corps déplacée ; pour qu'il ne colle pas à la peau on le fait tomber (haut), on redresse la jambe
# du pantalon et on élargit la manche, puis on le détend : lissage, sans jamais repasser sous le corps.
HEM = PEL - 0.2                       # bas du haut (hauteur dans le maillage de base)
SLEEVE = lambda p: 1.86 if p['long'] else 0.6
LEGLEN = lambda p: 0.92 if p['shorts'] else 1.9
def chain_pt(t, a, b, c):
    t = np.asarray(t)[:, None]; return np.where(t <= 1, a + np.clip(t, 0, 1) * (b - a), b + np.clip(t - 1, 0, 1) * (c - b))
def widen_limbs(Pc, J, p, ms, mp):
    Pc = Pc.copy(); leg = p.get('leg', 0.5); top = p.get('top', 0.5); ll = LEGLEN(p)
    for s, sd in (('l', 1), ('r', -1)):
        side = bodyMask & ((V0[:, 0] >= 0) == (sd > 0))
        # jambe : rayon moyen par tranche, ramené vers une jambe droite (du milieu de cuisse à l'ourlet)
        idx = np.where(side & (wLeg > 0.5) & (mp > 0.01))[0]; t = legT0[idx]
        O = chain_pt(t, J[f'joint-{s}-upper-leg'], J[f'joint-{s}-knee'], J[f'joint-{s}-ankle']); dr = Pc[idx] - O; r = np.linalg.norm(dr, axis=1)
        tb = np.linspace(0.05, 1.95, 20); rb = np.array([r[np.abs(t - x) < 0.08].mean() if (np.abs(t - x) < 0.08).any() else np.nan for x in tb])
        ok = ~np.isnan(rb); rm = np.interp(t, tb[ok], rb[ok]); r06 = np.interp(0.6, tb[ok], rb[ok]); r10 = np.interp(1.0, tb[ok], rb[ok])
        if p['shorts']: R = np.maximum(rm, r06 * (1.0 + 0.06 * leg))
        else: R = np.maximum(rm, r06 + (r10 * (0.92 + 0.3 * leg) - r06) * np.clip((t - 0.6) / (ll - 0.6), 0, 1))
        k = leg * sst(0.4, 0.65, t) * mp[idx]; Pc[idx] = O + dr * (1 + k * (R / rm - 1))[:, None]
        # manche : un peu plus large que le bras, davantage vers l'ourlet pour une manche courte
        idx = np.where(side & (wArm > 0.5) & (ms > 0.01))[0]; t = armT0[idx]
        O = chain_pt(t, J[f'joint-{s}-shoulder'], J[f'joint-{s}-elbow'], J[f'joint-{s}-hand']); dr = Pc[idx] - O
        k = top * ms[idx] * ((0.05 + 0.1 * np.clip(t / 0.6, 0, 1)) if not p['long'] else (0.1 + 0.05 * np.clip(t - 1, 0, 1))); Pc[idx] = O + dr * (1 + k)[:, None]
    return Pc
def drape(Pc, J, p, ms):
    """Le haut tombe droit depuis la poitrine et les omoplates au lieu d'épouser la taille."""
    k = p.get('top', 0.5); Pc = Pc.copy()
    idx = np.where(bodyMask & (ms > 0.01) & (wArm < 0.35))[0]; Q = Pc[idx]; zc = Q[:, 2].mean()
    az = np.arctan2(Q[:, 0], Q[:, 2] - zc); r = np.hypot(Q[:, 0], Q[:, 2] - zc); y = V0[idx, 1]
    ytop = J0['joint-l-shoulder'][1] - 0.75; NA, NY = 48, 36
    fa = (az + np.pi) / (2 * np.pi) * NA; fy = (y - HEM) / (ytop - HEM) * (NY - 1)
    inb = (fy > -0.5) & (fy < NY - 0.5); g = np.zeros((NY, NA)); np.maximum.at(g, (np.round(fy[inb]).astype(int), fa[inb].astype(int) % NA), r[inb])
    have = (g > 0).astype(float); g = gaussian_filter(g, (0.8, 1.0), mode=('nearest', 'wrap')) / np.maximum(gaussian_filter(have, (0.8, 1.0), mode=('nearest', 'wrap')), 1e-6)
    dy = (ytop - HEM) / (NY - 1); taper = 0.1 + 0.25 * (1 - k)
    for j in range(NY - 2, -1, -1): g[j] = np.maximum(g[j], g[j + 1] - taper * dy)
    g = gaussian_filter(g, (0.6, 1.2), mode=('nearest', 'wrap'))
    Rd = map_coordinates(np.concatenate([g, g[:, :1]], 1), [np.clip(fy, 0, NY - 1), (fa - 0.5) % NA], order=1, mode='nearest')
    w = k * sst(ytop + 0.3, ytop - 0.5, y) * ms[idx]; r2 = r + w * np.maximum(Rd - r, 0); s = r2 / np.maximum(r, 1e-6)
    Pc[idx, 0] = Q[:, 0] * s; Pc[idx, 2] = zc + (Q[:, 2] - zc) * s
    return Pc
def build(p):
    P = V0 + macro(p) + details(p)
    J = {k: cube(P, k) for k in J0}
    N = vnormals(P, bodyF)
    shoe, pants, shirt = regions(V0, armT0, legT0, wArm, wLeg, wHead, p)
    P = shoeify(P, N)
    ms = (shirt & bodyMask).astype(float); mp = (pants & bodyMask).astype(float)
    for _ in range(2): ms = ADJ @ ms; mp = ADJ @ mp
    # aux ourlets (manche, col, bas de jambe) le tissu rejoint la peau sur une courte distance ; un revers (cuffs) cache ce raccord
    dn = np.linalg.norm((V0 - (NECK + [0, -0.3, 0.2])) * [1, 1.35, 0.85], axis=1); sl = SLEEVE(p); ll = LEGLEN(p)
    ms *= np.where(wArm > 0.5, sst(sl + 0.02, sl - (0.06 if p['long'] else 0.12), armT0), 1) * sst(0.0, 0.2, collar(V0)) * sst(HEM - 0.03, HEM + 0.3, V0[:, 1]); mp *= np.where(wLeg > 0.5, sst(ll + 0.02, ll - 0.1, legT0), 1)
    infl = mp * 0.1 + ms * (0.2 if not p['long'] else 0.22)
    hl = hairline(V0, p); sc = sst(-0.05, 0.35, hl) * (wHead > 0.5) * bodyMask
    P1 = drape(widen_limbs(P + N * infl[:, None], J, p, ms, mp), J, p, ms)
    # détente du tissu : lissage sans rétrécissement (Taubin), puis le tissu est tenu au-dessus de la peau
    need = np.maximum(mp * 0.05, ms * 0.04); cloth = np.clip(np.maximum(ms, mp), 0, 1)[:, None]
    tor = (ms * (wArm < 0.3))[:, None]; Pref = P.copy()
    # lissage dans l'espace (et non le long des arêtes, trop serrées sur la poitrine) : le relief fin du torse disparaît sous le tissu
    ti = np.where(tor[:, 0] > 0.01)[0]
    def spatial(A, sig, k=48):
        dd, nn = cKDTree(A[ti]).query(A[ti], k=k); w = np.exp(-(dd / sig) ** 2); B2 = A.copy(); B2[ti] = A[ti] + ((w[..., None] * A[ti][nn]).sum(1) / w.sum(1, keepdims=True) - A[ti]) * tor[ti]; return B2
    for it in range(3): P1 = spatial(P1, 0.4); Pref = spatial(Pref, 0.4)
    for it in range(18):
        P1 = P1 + (ADJ @ P1 - P1) * cloth * 0.55; P1 = P1 - (ADJ @ P1 - P1) * cloth * 0.57
    for it in range(3):
        d = ((P1 - Pref) * N).sum(1); P1 = P1 + N * np.maximum(0, need - d)[:, None]; P1 = P1 + (ADJ @ P1 - P1) * cloth * 0.3
    # dépliage : sous la poitrine, au nombril et aux flancs, le tissu déplacé peut se replier sur lui-même (faces retournées, qui se
    # voient comme des éclats sombres). On détend ces endroits jusqu'à ce que chaque face du haut regarde du même côté que la peau lissée.
    def fnorm(A, Fq):
        a, b, c, d = (A[Fq[:, i]] for i in range(4)); return np.cross(c - a, d - b)
    Ft = bodyF[(ms[bodyF] > 0.3).all(1)]; n0 = fnorm(Pref, Ft); n0 /= np.linalg.norm(n0, axis=1, keepdims=True) + 1e-12
    for it in range(80):
        n1 = fnorm(P1, Ft); n1 /= np.linalg.norm(n1, axis=1, keepdims=True) + 1e-12; bad = (n1 * n0).sum(1) < 0.4
        if not bad.any(): break
        m = np.zeros(19158); m[np.unique(Ft[bad])] = 1; m = np.minimum(1, m + (ADJ @ m > 0))[:, None] * (ms > 0.3)[:, None]
        P1 = P1 + (ADJ @ P1 - P1) * m * 0.6
    P1 = P1 + N * (sc * (p['vol'] if p['style'] == 3 else 0.02))[:, None]
    return relax_hands(P1), J, vnormals(P1, bodyF), relax_hands(P), N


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

# ---------- Intérieur de la bouche ----------
# Dans le maillage de base, la poche de la bouche est un îlot à part de la carte UV : on le retrouve à partir de ses sommets profonds.
# Il ne se voit que bouche ouverte ; il est rendu sombre (pastille de la carte du corps) plutôt que couleur peau.
def _inmouth():
    from scipy.sparse.csgraph import connected_components
    T = TRI[np.array(TG) == 'body']; e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(NBODY, NBODY)), directed=False)[1]
    Vr = V0[RVv]; deep = (np.hypot(Vr[:, 0], Vr[:, 2] - FZ) < 0.95) & (np.abs(Vr[:, 0]) < 0.3) & (Vr[:, 1] > 6.35) & (Vr[:, 1] < 6.85) & (Vr[:, 2] > FZ + 0.3)
    return np.isin(lab, np.unique(lab[deep]))
INMOUTH = _inmouth()      # par sommet de rendu

# ---------- Simplification partagée par tous les profils ----------
XU = 'expression/units/caucasian/'      # unités d'expression MakeHuman (voir plus bas)
# Bord libre de la paupière du haut (là où sont les cils) : parmi les sommets que la fermeture fait descendre, les plus bas de chaque colonne
def _lash():
    out = np.zeros(19158)
    for sd in ('left', 'right'):
        d = target(XU + f'eye-{sd}-closure'); v = np.where(bodyMask & (d[:, 1] < -0.02))[0]
        for a in v:
            col = v[np.abs(V0[v, 0] - V0[a, 0]) < 0.005]; wide = v[np.abs(V0[v, 0] - V0[a, 0]) < 0.012]; out[a] = (V0[a, 1] <= V0[col, 1].min() + 0.003) and (V0[a, 1] <= V0[wide, 1].min() + 0.008)
    return out
LASH = _lash()
NEUTRAL = dict(male=0.5, old=0, eth={'caucasian': 1}, muscle=0, weight=0, height=0, seed=1, shorts=False, long=False, vol=0.1)
def decimate():
    P = relax_hands(shoeify(V0, None))[RVv]; tc = V0[RVv[TRI]]; yc = tc[:, :, 1].mean(1); body = np.array(TG) == 'body'
    hand = W[RVv[TRI]][:, :, bi('hand_l', 'hand_r')].sum(2).mean(1) > 0.5
    reg = {'tete': body & (yc > NECK[1] - 0.2), 'mains': body & hand, 'pieds': body & (yc < ANK + 0.28)}
    reg['corps'] = body & ~reg['tete'] & ~reg['mains'] & ~reg['pieds']
    ratio = {'tete': (0.62, 0.17), 'mains': (0.30, 0.07), 'pieds': (0.05, 0.02), 'corps': (0.45, 0.17)}
    meta = dict(nv=len(P), regions=[dict(name=k, n=int(m.sum() * 3), hi=ratio[k][0], lo=ratio[k][1]) for k, m in reg.items()])
    with open(f'{OUT}/decim.bin', 'wb') as f:
        f.write(P.astype(np.float32).tobytes()); f.write(UV.astype(np.float32).tobytes())
        for m in reg.values(): f.write(TRI[m].astype(np.uint32).tobytes())
        # paupières : sommets gardés tels quels dans le maillage détaillé, sinon le bord de la paupière fermée ondule
        f.write((np.linalg.norm(sum(target(XU + f'eye-{sd}-closure') for sd in ('left', 'right')), axis=1)[RVv] > 0.004).astype(np.uint8).tobytes())
    json.dump(meta, open(f'{OUT}/decim.json', 'w'))
    print(subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decim.mjs'), OUT], capture_output=True, text=True).stdout)
    o = json.load(open(f'{OUT}/decim.out.json')); eyes = TRI[~body].reshape(-1)
    return np.concatenate([np.array(o['hi']), eyes]).reshape(-1, 3), np.concatenate([np.array(o['lo']), eyes]).reshape(-1, 3)

# ---------- Peinture procédurale (fonction de la position de base) ----------
hexc = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.0
def cloth_fields(P, aT, lT, wa, wl, wh, p):
    """Champs continus, positifs dans le haut et dans le pantalon (mêmes limites que regions) : ils servent à peindre des bords lissés."""
    y = P[:, 1]; fs = np.minimum.reduce([y - HEM, collar(P), 0.6 - wh, np.maximum(0.5 - wa, SLEEVE(p) - aT)])
    fp = np.minimum.reduce([np.maximum(y - (ANK + 0.28), 0.5 - wl), HEM + 1.1 - y, np.maximum(0.5 - wl, LEGLEN(p) - lT), 0.5 - wa])
    return fs, fp
def paint(P, aT, lT, wa, wl, wh, lash, p, pi, cav, dyc, cov=None):
    n = len(P); x, y, z = P.T; th = np.arctan2(x, z - FZ); ath = np.abs(th); front = z > FZ - 0.2
    skin = hexc(p['skin']); hair = hexc(p['hair']); lips = hexc(p['lips'])
    n1 = noise(P, 1.3); n2 = noise(P, 9.0, 2); n3 = noise(P, 30.0, 2)
    col = skin[None] * (0.955 + 0.07 * n1 + 0.02 * (n2 - 0.5))[:, None]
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
    # la ligne des cils suit le bord libre de la paupière (champ porté par les sommets) : fermée, la paupière reste couleur peau avec un trait fin en bas
    blend([0.05, 0.035, 0.03], np.clip(lash, 0, 1) ** (1.3 if p['lashes'] else 1.9), 0.95 if p['lashes'] else 0.7)
    blend(skin * 0.62, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - low) / 0.006) ** 2), 0.45)
    blend(skin * 0.72, head * front * (np.abs(ex) < 1.0) * np.exp(-((y - (lid + 0.05)) / 0.012) ** 2), 0.4)
    # cheveux du crâne
    d = P - HEADC; az = np.arctan2(d[:, 0], d[:, 2]); strand = noise(np.stack([az * 6.0, y * 0.5, np.zeros(n)], 1), 6.0, 2)
    wisp = noise(np.stack([az * 14.0, y * 0.25, np.zeros(n)], 1), 9.0, 2)      # mèches fines : le bord de la chevelure est irrégulier et fondu
    if p['style'] == 3:
        hl = hairline(P, p) + (n2 - 0.5) * 0.07 + (wisp - 0.5) * 0.12; hm = sst(-0.12, 0.14, hl) * (wh > 0.4) * (y > 6.2)
        blend(hair * (0.72 + 0.6 * strand)[:, None], hm * (0.75 + 0.5 * n3), 0.72)
    else:       # sous la chevelure : une ombre de racines qui monte doucement, sans bord ; la ligne des cheveux est faite par la frange découpée
        hl = hairline(P, p) + (wisp - 0.5) * 0.06; hm = sst(-0.04, 0.16, hl) * (wh > 0.4) * (y > 6.2)
        blend(hair * (0.85 + 0.2 * strand)[:, None], hm * (0.8 + 0.4 * n3), 0.92)
    # relief cuit : les creux (narines, coins des yeux, plis, entre les doigts) sont assombris et réchauffés, les arêtes à peine éclaircies
    a = np.clip(cav, -0.12, 0.6)[:, None]; col = np.where(a > 0, col * (1 - a) + col * [0.64, 0.46, 0.42] * a, col * (1 - 0.6 * a))
    if p.get('freckles'):
        fz = np.exp(-(((ath - 0.4) / 0.5) ** 2 + ((y - 7.0) / 0.3) ** 2)) * head * front; dots = sst(0.66, 0.74, noise(P, 42.0, 1))
        blend(skin * [0.78, 0.6, 0.48], fz * dots, 0.55 * p['freckles'])
    # vêtements
    shoe, pants, shirt = regions(P, aT, lT, wa, wl, wh, p)
    cs, cp = (shirt.astype(float), pants.astype(float)) if cov is None else (cov[0], cov[1] * (1 - cov[0]))     # couverture 0..1 : bords du vêtement lissés au texel
    fold = noise(P * [1.6, 0.5, 1.6], 2.2, 3); weave = n3
    dn = np.linalg.norm((P - (NECK + [0, -0.3, 0.2])) * [1, 1.35, 0.85], axis=1); sl = SLEEVE(p); ll = LEGLEN(p)
    hs = np.maximum(np.maximum(np.where(wa > 0.5, sst(sl - 0.3, sl - 0.1, aT), 0), sst(HEM + 0.6, HEM + 0.25, y)), sst(0.35, 0.15, collar(P)))   # 1 près d'un ourlet du haut
    hp = np.where(wl > 0.5, sst(ll - 0.25, ll - 0.1, lT), 0)
    # chaussettes : tout ce qui dépasse de la chaussure (jusque sous le pantalon, ou socquette pour les shorts) ; le bord net est celui de la chaussure
    ytop = ANK + (0.34 if p['shorts'] else 1.6); sockc = [hexc(h) for h in ('ecebe6', '2a2c33', 'd9d6cf', '8a8f98', 'f0efea')][pi % 5]
    blend(sockc * (0.95 + 0.1 * n3 + 0.02 * np.sin(y * 90))[:, None], sst(ytop + 0.025, ytop - 0.025, y) * (wl > 0.5) * (y < ANK + 1.7))
    pc = hexc(p['pants']); pcol = pc[None] * (0.97 + (1 - hp) * (0.22 * (fold - 0.5) + 0.025 * (weave - 0.5)))[:, None]
    scol = np.ones(3)[None] * (0.92 + (1 - hs) * (0.2 * (fold - 0.5) + 0.012 * (weave - 0.5)))[:, None]
    # pantalon : coutures de côté et d'entrejambe, poches arrière, braguette, plis au genou et sur la chaussure, cuisses un peu délavées
    sd = np.where(x >= 0, 1.0, -1.0); Ol = chain_pt(lT, J0['joint-l-upper-leg'], J0['joint-l-knee'], J0['joint-l-ankle']) * np.stack([sd, np.ones(n), np.ones(n)], 1)
    dz = z - Ol[:, 2]; legm = pants * sst(0.5, 0.95, wl) * sst(0.12, 0.45, lT); k = np.ones(n)     # fondu vers le bassin : pas de contour d'entrejambe
    k -= 0.2 * np.exp(-(dz / 0.022) ** 2) * legm
    k += 0.07 * sst(0.2, 0.9, dz) * legm * sst(1.3, 0.5, lT)
    k -= 0.07 * legm * (np.exp(-((lT - 1.02) / 0.1) ** 2) * (0.5 + 0.5 * np.sin(lT * 95 + 3 * n1)) * (dz < 0.1) + sst(1.55, 1.85, lT) * (0.5 + 0.5 * np.sin(lT * 70 + 4 * n1)) * (not p['shorts']))
    px_, py_ = np.abs(x) - 0.85, y - (-0.12); pk = np.maximum(np.abs(px_) - 0.42, np.abs(py_ + 0.12 * (np.abs(px_) / 0.42) ** 2 * (py_ < 0)) - 0.46)
    k -= 0.22 * np.exp(-(pk / 0.02) ** 2) * (z < -0.2) * pants + 0.1 * np.exp(-((pk + 0.07) / 0.012) ** 2) * (z < -0.2) * pants
    k -= 0.14 * np.exp(-((y - (HEM + 0.32)) / 0.02) ** 2) * pants
    pcol *= k[:, None]
    # haut : bord-côte du col, motif propre au profil (rayures, manches contrastées, patte boutonnée, bande de poitrine)
    cf = collar(P); pat = p.get('pat', 0); k = np.ones(n); arm = wa > 0.5
    k -= 0.13 * sst(0.11, 0.09, cf) + 0.1 * np.exp(-((cf - 0.1) / 0.012) ** 2)
    k -= 0.1 * arm * np.exp(-((aT - 0.0) / 0.03) ** 2) * 0   # (réservé : couture d'épaule)
    if pat == 2: k *= 1 - 0.38 * sst(0.45, 0.55, wa) * sst(-0.05, 0.02, aT - 0.02)
    if pat == 3:
        yb = NECK[1] - 0.85 - 0.62 * np.arange(8 if p['long'] else 3); fr = (z > 0.8) & (y > (HEM if p['long'] else NECK[1] - 2.6))
        k += 0.05 * (np.abs(x) < 0.13) * fr; k -= 0.16 * np.exp(-((np.abs(x) - 0.13) / 0.012) ** 2) * fr
        for b in yb: k -= 0.3 * sst(0.045, 0.03, np.hypot(x, y - b)) * fr
        k -= 0.1 * sst(0.3, 0.26, cf)
    scol *= k[:, None]; col = col * (1 - cp)[:, None] + pcol * cp[:, None]; col = col * (1 - cs)[:, None] + scol * cs[:, None]
    sc = [hexc(h) for h in ('e9e6e0', '23242a', '3a2c22', 'd8d2c4', '1d2a44')][pi % 5]
    shoe = shoe & (y < -7.84);     # la chaussure n'est peinte que sous le bord de sa tige : au-dessus, c'est la chaussette
    col[shoe] = sc * (0.9 + 0.2 * n1[shoe])[:, None]; col[shoe & (y < -8.02)] = [0.93, 0.92, 0.9]
    return np.clip(col, 0, 1), cs

def swatches(img, p, pi):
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
    img[HY0:HY1, HX0:HX1] = hexc(p['hair']); img[HY0:HY1, 956:HX1] = hexc(p['hair']) * 0.94     # à droite : teinte moyenne des mèches, pour la chevelure pleine du niveau lointain
    sc = [hexc(h) for h in ('e9e6e0', '23242a', '3a2c22', 'd8d2c4', '1d2a44')][pi % 5]; pc = hexc(p['pants'])
    img[806:840, 4:60] = [0.06, 0.06, 0.07]; img[806:840, 64:124] = 0.92
    img[4:40, 4:60] = pc * 0.97; img[44:80, 4:60] = sc * 0.98; img[4:40, 64:96] = [0.9, 0.89, 0.86]; img[44:80, 64:96] = 0.74; img[84:116, 4:60] = pc * 0.7
    img[84:116, 64:96] = hexc(p['lips']) * [0.3, 0.2, 0.2]      # intérieur de la bouche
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
# Échantillons unis dans les zones vides de la carte du corps (pixels, carte 1024) : cheveux en haut à droite, tissus et chaussure en haut à gauche
HX0, HX1, HY0, HY1 = 664, 1020, 4, 116
flat_uv = lambda x, y: (lambda Vv: np.tile([[x / 1024, 1 - y / 1024]], (len(Vv), 1)))
HAIRF_UV = flat_uv(800, (HY0 + HY1) / 2); DARK_UV = flat_uv(30, 822); SHIRT_UV = flat_uv(94, 822); PANTS_UV = flat_uv(30, 22); SHOE_UV = flat_uv(30, 62); SOLE_UV = flat_uv(80, 22); SHIRT_IN_UV = flat_uv(80, 62); PANTS_IN_UV = flat_uv(30, 100); MOUTH_UV = flat_uv(80, 100)
N0 = None

# ---------- Chevelure : coques superposées, découpées en mèches ----------
# Une coque lisse se lit comme un bonnet. Ici la chevelure est faite de deux nappes posées sur le crâne : une nappe pleine qui
# s'amincit jusqu'à la ligne des cheveux puis se prolonge en frange découpée, et une nappe extérieure clairsemée qui casse la
# silhouette. Les mèches ne sont pas une texture : le shader les calcule autour d'un axe (l'épi) et écarte les pixels dont la
# mèche est plus faible que le seuil « coupe » porté par chaque sommet (test alpha, sans mélange ni tri). Chaque sommet porte
# aussi v (0 à l'épi, 1 à la ligne des cheveux, au-delà le long des longueurs). Cheveux longs : rideau à deux nappes, pointes effilées,
# dont le bas suit le haut du dos plutôt que la tête. Construite sur la tête de base puis portée sur chaque profil.
NA_H = 32
def HLY(aaz, p):
    m = p.get('male', 0) > 0.5       # coin de tempe, patte devant l'oreille (plus basse chez les hommes), tour d'oreille, descente derrière l'oreille, nuque
    return np.interp(aaz, [0, 0.5, 0.72, 0.9, 1.08, 1.28, 1.5, 1.68, 1.85, 2.1, 3.15], [8.12 + p.get('front', 0), 8.08 + p.get('front', 0) * 0.8 + p.get('recede', 0), 7.82 + p.get('recede', 0) * 0.6, 7.4, 7.05 if m else 7.25, 7.42, 7.5, 7.0, 6.64, 6.5, 6.42])
def hair_axis(p, J=None):
    """Centre et axe de l'épi (repère du maillage de base) : les mèches sont les méridiens autour de cet axe."""
    st = p['style']
    if st == 2: a = (J0['joint-head'] + [0, 1.0, -1.08]) - HEADC
    else: a = np.array([0.0, 1.0, -0.3 if st in (0, 3) else -0.12])
    a = a / np.linalg.norm(a) ; a = a + np.array([p.get('part', 0.0) * 0.25, 0, 0]); return a / np.linalg.norm(a)
def hair_shell(p, P):
    st = p['style']
    global N0
    if N0 is None: N0 = vnormals(V0, bodyF)
    NA = NA_H; long_ = st == 1; buzz = st == 3; un = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
    hv = np.where(bodyMask & (wHead > 0.5) & (V0[:, 1] > 6.0))[0]; d = V0[hv] - HEADC; r = np.linalg.norm(d, axis=1); d = d / r[:, None]
    nd = (N0[hv] * d).sum(1); okv = (nd > 0.55) | ((V0[hv, 1] < 6.85) & (np.abs(V0[hv, 0]) < 0.75) & (nd > 0.15)); d, r = d[okv], r[okv]     # sans les oreilles ni les replis
    def scalp(D):
        w = np.exp(-(1 - D @ d.T) / 0.004); return (w * r).sum(1) / w.sum(1)
    az = -np.pi + 2 * np.pi * np.arange(NA) / NA; aaz = np.abs(az); yl = HLY(aaz, p)
    dirs = lambda a, ph: np.stack([np.cos(ph) * np.sin(a), np.sin(ph), np.cos(ph) * np.cos(a)], -1)
    nz = lambda v, f, k: noise(np.stack([np.cos(az) * 1.4 + 3.1 * k + 0.37 * p['seed'], np.sin(az) * 1.4 + 1.7 * k, np.full(NA, v)], 1), f, 2)    # bruit périodique autour de la tête
    phs = np.linspace(-1.1, 1.3, 72); ph0 = np.zeros(NA)
    for j in range(NA):
        yy = HEADC[1] + scalp(dirs(az[j], phs)) * np.sin(phs); ph0[j] = phs[np.argmax(yy > yl[j])]
    ph0 = ph0 + (nz(0.0, 5.0, 1) - 0.5) * 0.06
    vol = p['vol']; curl = p.get('curl', 0); part = p.get('part', 0.0)
    base = {0: 0.1 + 1.1 * vol, 1: 0.1 + 0.8 * vol, 2: 0.1, 3: 0.03}[st] * (1 + 0.3 * curl); side = min(1, {0: 0.55, 1: 0.9, 2: 1.0, 3: 1.0}[st] + 0.4 * curl)
    lf = sst(0.45, 0.85, aaz) if long_ else np.zeros(NA)      # 1 là où les longueurs tombent (dès le coin de la tempe)
    rim = np.where(aaz < 1.1, 0.3, np.where(aaz < 1.9, 0.2, 0.08)) * (1 + 0.8 * curl) if not long_ else 0.3 + 0.5 * lf     # épaisseur à la ligne des cheveux : la coque y rejoint presque la peau
    if buzz: rim = np.ones(NA)
    def cap(t, lift=0.0, k=0):
        ph = np.pi / 2 - (np.pi / 2 - ph0) * t; D = dirs(az, ph); topness = sst(-0.1, 1.0, np.sin(ph)); tuft = nz(t * 1.6, 2.6, k)
        th = base * (side + (1 - side) * topness) * (rim + (1 - rim) * sst(1.0, 0.5, t)) * (0.94 + (0.3 if lift == 0 else 0.6) * (tuft - 0.5) * (1 + curl) * (not buzz))
        if curl: th = th + base * 0.35 * (nz(t * 4.0, 7.0, 11) - 0.5) * sst(1.0, 0.7, t)      # cheveux crépus : volume bosselé, pas une calotte lisse
        if st == 0: th = th + base * 0.3 * np.exp(-((az - part) / 0.75) ** 2) * sst(0.3, 0.6, t) * sst(1.0, 0.75, t) + base * 0.15 * np.sin(az - part) * topness * (part != 0)
        if st == 1: th = th + 0.38 * np.exp(-((aaz - 1.5) / 0.45) ** 2) * (1 - topness)      # cheveux longs : par-dessus les oreilles
        return HEADC + D * (scalp(D) + np.maximum(th, 0.03) + lift * ((0.5 + nz(t * 2.2, 4.0, k + 3)) if lift > 0 else 1.0))[:, None]
    R = 6 if not long_ else 5; ts = [(k + 1) / R for k in range(R)]; c0 = 0.34 if buzz else 0.0     # tonte : une seule nappe ajourée au-dessus du crâne peint
    rows = [cap(t) for t in ts]; vs = [np.full(NA, t) for t in ts]; cuts = [np.full(NA, c0) for _ in ts]; cuts[-1] = np.maximum(c0, 0.1) * (1 - lf)
    r0 = rows[-1]; nh = r0 - HEADC; nh[:, 1] = 0; nh = un(nh)
    # frange : au-delà de la ligne des cheveux, à ras de peau, de plus en plus clairsemée (front court, nuque plus longue)
    fl = np.where(aaz < 1.0, 0.11, np.where(aaz < 1.9, 0.05, 0.26)) * (0.7 + 0.6 * nz(0.3, 6.0, 2)) * (1.4 if st == 2 else 1)
    def fringe(k, off, f=None): D = dirs(az, ph0 - (fl if f is None else f) * k); return HEADC + D * (scalp(D) + off)[:, None]
    if not long_:
        rows += [fringe(0.5, 0.035), fringe(1.0, 0.03)]; vs += [np.full(NA, 1.06), np.full(NA, 1.12)]; cuts += [np.full(NA, max(0.5, c0 + 0.25)), np.full(NA, 1.0)]; Kc = 2
    else:
        # devant : une frange qui suit le front (option « bangs », plus longue d'un côté) ; côtés et dos : le rideau des longueurs
        Kc = 5; yend = NECK[1] - 0.25 - p.get('len', 0.0); bl = p.get('bangs', 0.0); fb = fl + bl * sst(1.05, 0.45, aaz) * (1 + 0.35 * np.sin(az * 1.3 + p['seed']))
        th0 = np.linalg.norm(r0 - HEADC, axis=1) - scalp(un(r0 - HEADC))
        hang = np.stack([r0[:, 0] * 0.97, r0[:, 1] + (yend - r0[:, 1]), r0[:, 2] * 0.97 - 0.12], 1); hang[:, 1] += (nz(0.0, 3.0, 4) - 0.5) * 0.5
        L = np.linalg.norm(hang - r0, axis=1) * lf + fb * (1 - lf)
        ear = 0.2 * np.exp(-((aaz - 1.45) / 0.4) ** 2)     # les longueurs passent par-dessus l'oreille
        fc = [0.0, 0.0, 0.15, 0.5, 1.0] if bl > 0 else [0.25, 0.45, 0.65, 0.85, 1.0]
        for k in range(1, Kc + 1):
            t = [0.22, 0.45, 0.68, 0.86, 1.0][k - 1]; clump = (nz(t * 0.8, 5.0, 5) - 0.5) * 0.22 * t
            back = r0 + (hang - r0) * t + nh * (0.16 * np.sin(min(1, 1.4 * t) * np.pi / 2) - 0.1 * t * t + clump + ear * sst(0.8, 0.3, t))[:, None]
            front = fringe(t, th0 * (1 - t) ** 2 + 0.035 + 0.03 * np.sin(np.pi * t) * (bl > 0), fb)
            rows.append(front * (1 - lf[:, None]) + back * lf[:, None])
            vs.append(1 + L * t / 1.6); cuts.append(np.where(lf > 0.5, [0, 0, 0, 0.25, 1.0][k - 1], fc[k - 1]))
    nb = len(rows); pole = HEADC + np.array([0, 1.0, 0.0]) * (scalp(np.array([[0, 1.0, 0]]))[0] + base)
    # nappe extérieure : mêmes directions, à peine plus haut (plus haut, ses mèches flottent au-dessus de la tête), clairsemée ; elle commence et finit par des pointes
    lift = base * 0.14 + (0.015 if st != 2 else 0.008)
    if buzz: orow = None
    elif not long_:
        to = [0.22, 0.42, 0.62, 0.82, 1.0]; orow = [cap(t, lift * (i > 0) - 0.015 * (i == 0), 7) for i, t in enumerate(to)] + [fringe(0.45, 0.055)]; ov = [np.full(NA, t) for t in to] + [np.full(NA, 1.05)]
        oc = [np.full(NA, c) for c in (0.75, 0.47, 0.44, 0.47, 0.55, 1.0)]
    else:
        to = [0.3, 0.65, 1.0]; orow = [cap(t, lift * (i > 0) - 0.015 * (i == 0), 7) for i, t in enumerate(to)]; ov = [np.full(NA, t) for t in to]; oc = [np.full(NA, c) for c in (0.75, 0.47, 0.44)]
        o0 = orow[-1]; sh = 0.8 + 0.15 * nz(0.0, 4.0, 8)
        for k in range(1, 5):
            t = k / 4; tt = t * sh; clump = (nz(t * 0.8, 5.0, 9) - 0.5) * 0.25 * t
            back = o0 + (hang - r0) * tt[:, None] + nh * (0.2 * np.sin(np.minimum(1, 1.4 * tt) * np.pi / 2) - 0.1 * tt * tt + clump + 0.04 + ear * sst(0.8, 0.3, t))[:, None]
            front = fringe(0.8 * t, th0 * (1 - t) ** 2 + 0.06 + 0.03 * np.sin(np.pi * t) * (bl > 0), fb)
            orow.append(front * (1 - lf[:, None]) + back * lf[:, None])
            ov.append(1 + L * tt / 1.6); oc.append(np.where(lf > 0.5, [0.44, 0.46, 0.55, 1.0][k - 1], [0.5, 0.6, 0.8, 1.0][k - 1] if bl > 0 else [0.7, 0.85, 1.0, 1.0][k - 1]))
    def mesh(rw, cv, pl=None, lo=None):
        nr = len(rw); V = np.concatenate(rw + ([pl[None]] if pl is not None else [])); ix = lambda a, b: a * NA + b % NA; c = np.concatenate(cv)
        def tris(rs, stp):
            T = []
            for a0, a1 in zip(rs[:-1], rs[1:]):
                for b in range(0, NA, stp):
                    q = [ix(a0, b), ix(a0, b + stp), ix(a1, b + stp), ix(a1, b)]
                    # diagonale entre les deux sommets de coupe la plus proche : la limite des mèches ne fait pas de dents de scie le long d'une ligne des cheveux en pente
                    T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if abs(c[q[0]] - c[q[2]]) <= abs(c[q[1]] - c[q[3]]) else [[q[0], q[1], q[3]], [q[1], q[2], q[3]]]
            if pl is not None: T += [[nr * NA, ix(rs[0], b + stp), ix(rs[0], b)] for b in range(0, NA, stp)]
            return np.array(T)
        return V, tris(list(range(nr)), 1), (tris(lo, 2) if lo is not None else None)
    def normals(V, T, nr):
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); Nn = np.zeros_like(V)
        for i in range(3): np.add.at(Nn, T[:, i], fn)
        Nn = un(Nn); y = V[:, 1]; rad = un(V - HEADC); hz = V - HEADC; hz[:, 1] = 0; hz = un(hz); k = sst(7.0, 6.2, y)[:, None]; rad = un(rad * (1 - k) + hz * k)
        return un(Nn * 0.5 + rad * 0.5)     # ombrage adouci : pas de facettes
    def orient(V, T):
        fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); c = V[T].mean(1) - HEADC; c[:, 1] *= (V[T].mean(1)[:, 1] > 7.0); return (fn * c).sum() < 0
    def weights(V):
        Wv = np.zeros((len(V), len(BONES))); k = 0.75 * sst(6.5, 5.0, V[:, 1]) if long_ else np.zeros(len(V)); Wv[:, BONES.index('head')] = 1 - k; Wv[:, BONES.index('spine_03')] = k; return Wv
    hv2 = np.where(bodyMask & (wHead > 0.5))[0]; kd = cKDTree(V0[hv2])
    tor = np.where(bodyMask & (wHead < 0.5) & (V0[:, 1] > 3.5))[0]; kt = cKDTree(P[tor]); Nt = vnormals(P, bodyF)[tor] if long_ else None
    def port(V, margin=0.0):
        dd, nn = kd.query(V, k=8); w = 1 / (dd + 0.05) ** 2; w /= w.sum(1, keepdims=True); Vp = V + ((P[hv2] - V0[hv2])[nn] * w[..., None]).sum(1)
        if long_:      # les longueurs restent au-dessus du col, des épaules et du dos habillés de ce profil
            low = V[:, 1] < 6.45
            for _ in range(4):
                dd, nn = kt.query(Vp); dn = ((Vp - P[tor][nn]) * Nt[nn]).sum(1); push = low & (dd < 0.8) & (dn < margin)
                Vp[push] += Nt[nn][push] * (margin - dn[push])[:, None]
        return Vp
    out = []
    lo_b = [0, 2, 4, R - 1, nb - 2] if not long_ else [0, 2, R - 1, R + 1, R + 3]     # de loin la chevelure est pleine : elle s'arrête où les mèches s'éclaircissent de moitié
    V, T, Tlo = mesh(rows, cuts + [np.zeros(1)], pole, None if buzz else lo_b)
    if orient(V, T):
        T = T[:, ::-1]; Tlo = None if Tlo is None else Tlo[:, ::-1]
    Nn = normals(V, T, nb); Hv = np.concatenate(vs + [[0.0]]); Hc = np.concatenate(cuts + [[c0]])
    if long_:      # l'intérieur du rideau (vu de face, derrière le cou) : sommets doublés, normales retournées
        sel = np.arange((R - 1) * NA, nb * NA); inv = -np.ones(len(V), int); inv[sel] = len(V) + np.arange(len(sel))
        cols = np.where(lf > 0.3)[0]; Ti = np.array([t for t in T if (t < nb * NA).all() and (t >= (R - 1) * NA).all() and np.isin(t % NA, cols).all()])
        V = np.concatenate([V, V[sel] - Nn[sel] * 0.01]); Nn = np.concatenate([Nn, -Nn[sel]]); Hv = np.concatenate([Hv, Hv[sel]]); Hc = np.concatenate([Hc, Hc[sel]]); T = np.concatenate([T, inv[Ti][:, ::-1]])
    q = dict(V=port(V, 0.07), N=Nn, T=T, UV=HAIRF_UV(V), W=weights(V), H=np.stack([Hv, Hc], 1))
    if Tlo is None: q['near'] = True
    else: q['Tlo'] = Tlo
    out.append(q)
    if orow is not None:
        V, T, _ = mesh(orow, oc)
        if orient(V, T): T = T[:, ::-1]
        out.append(dict(V=port(V, 0.11), N=normals(V, T, len(orow)), T=T, UV=HAIRF_UV(V), W=weights(V), H=np.stack([np.concatenate(ov), np.concatenate(oc)], 1), near=True))
    return out

# ---------- Chaussures : une vraie forme (semelle, tige) autour du pied ----------
def shoes(p, P):
    from scipy.ndimage import gaussian_filter1d
    out = []; g = P[bodyV, 1].min(); hs = 0.24
    for sx in (1, -1):
        idx = np.where(bodyMask & (V0[:, 0] * sx > 0) & (V0[:, 1] < ANK + 0.28) & (wLeg > 0.5))[0]; Q = P[idx]
        z0, z1 = Q[:, 2].min() - 0.05, Q[:, 2].max() + 0.06; sv = np.array([0, 0.03, 0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9, 0.97, 1.0]); zs = z0 + (z1 - z0) * sv
        cx, hw, ht = [], [], []
        for z in zs:
            m = np.argsort(np.abs(Q[:, 2] - z))[:max(10, int((np.abs(Q[:, 2] - z) < (z1 - z0) * 0.07).sum()))]; x = Q[m, 0]
            cx.append((x.min() + x.max()) / 2); hw.append((x.max() - x.min()) / 2 + 0.05); ht.append(min(Q[m, 1].max() - g + 0.06, 0.84))
        cx = gaussian_filter1d(np.array(cx), 0.8, mode='nearest'); hw = gaussian_filter1d(np.array(hw), 0.8, mode='nearest'); ht = gaussian_filter1d(np.array(ht), 0.7, mode='nearest')
        e = np.minimum(sv, 1 - sv) / 0.11; m = np.sqrt(np.clip(1 - (1 - np.clip(e, 0, 1)) ** 2, 0, 1));         hw = hw * m; ht = np.maximum(ht * (0.72 + 0.28 * m), hs + 0.14)
        Vv, Uv = [], []
        for c, w, h, z in zip(cx, hw, ht, zs):
            loop = [(-0.9 * w, 0, 0), (0.9 * w, 0, 0), (w, hs, 0), (w, hs, 1), (0.96 * w, hs + (h - hs) * 0.5, 1), (0.62 * w, h * 0.97, 1), (0, h, 1), (-0.62 * w, h * 0.97, 1), (-0.96 * w, hs + (h - hs) * 0.5, 1), (-w, hs, 1), (-w, hs, 0)]
            for x, y, up in loop: Vv.append([c + x, g + y, z]); Uv.append(1 if up else 0)
        L = 11; Vv = np.array(Vv); T = []
        for a in range(len(zs) - 1):
            for b in range(L):
                if b in (2, 9): continue
                q = [a * L + b, a * L + (b + 1) % L, (a + 1) * L + (b + 1) % L, (a + 1) * L + b]; T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        T = np.array(T); fn = np.cross(Vv[T[:, 1]] - Vv[T[:, 0]], Vv[T[:, 2]] - Vv[T[:, 0]]); ctr = np.array([cx.mean(), g + 0.3, (z0 + z1) / 2])
        flip = (fn * (Vv[T].mean(1) - ctr)).sum(1) < 0; T[flip] = T[flip][:, ::-1]; fn[flip] *= -1
        Nn = np.zeros_like(Vv)
        for i in range(3): np.add.at(Nn, T[:, i], fn)
        Nn /= np.linalg.norm(Nn, axis=1, keepdims=True) + 1e-12
        _, nn = cKDTree(Q).query(Vv, k=3); Wr = W[idx][nn].mean(1); Uv = np.array(Uv)[:, None]
        Tl = []
        for a0, a1 in zip(range(0, len(zs) - 2, 2), range(2, len(zs), 2)):
            for b0, b1 in ((0, 1), (1, 2), (3, 4), (4, 6), (6, 8), (8, 9), (10, 0)):
                q = [a0 * L + b0, a0 * L + b1, a1 * L + b1, a1 * L + b0]; Tl += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        Tl = np.array(Tl); fl = np.cross(Vv[Tl[:, 1]] - Vv[Tl[:, 0]], Vv[Tl[:, 2]] - Vv[Tl[:, 0]]); flip = (fl * (Vv[Tl].mean(1) - ctr)).sum(1) < 0; Tl[flip] = Tl[flip][:, ::-1]
        out.append(dict(V=Vv, N=Nn, T=T, Tlo=Tl, UV=SHOE_UV(Vv) * Uv + SOLE_UV(Vv) * (1 - Uv), W=Wr, near=True))
    return out

def hair_meta(p, P, g, s, conv):
    """Pour le shader : centre de la tête et deux axes perpendiculaires à l'épi (repère du jeu), puis réglages des mèches."""
    hv = np.where(bodyMask & (wHead > 0.5) & (V0[:, 1] > 7.2))[0]; c = HEADC + (P[hv] - V0[hv]).mean(0); a = hair_axis(p)
    u = np.cross(a, [1.0, 0, 0]); u /= np.linalg.norm(u); w = np.cross(a, u); d = lambda v: [round(float(x), 4) for x in (v[2], v[1], -v[0])]
    return dict(c=[round(float(x), 4) for x in conv(c[None], g, s)[0]], a=d(u), b=d(w), curl=float(p.get('curl', 0) or p['style'] == 3), shine=float(p.get('shine', 0.5)), mix=float(p.get('mix', 0.5)))
def extras(p, P, J, Pskin, Nskin):
    parts = []
    if p['glasses']:
        for s in (1, -1):
            e = J['joint-l-eye' if s > 0 else 'joint-r-eye']; c = e + [0.02 * s, -0.02, 0.22]
            parts.append((*torus(c, 0.25, 0.02, 14, 4), DARK_UV))
            parts.append((*tube(c + [0.25 * s, 0.03, 0], [s * 0.76, e[1] + 0.02, e[2] - 1.15], 0.016, 4), DARK_UV))
        e = J['joint-l-eye']; parts.append((*tube([0.06, e[1] + 0.03, e[2] + 0.22], [-0.06, e[1] + 0.03, e[2] + 0.22], 0.018, 4), DARK_UV))
    parts = cuffs(p, P, Pskin, Nskin, J) + shoes(p, P) + [dict(V=Vv, N=Nn, T=T, UV=uvf(Vv)) for Vv, Nn, T, uvf in parts]
    nH0 = sum(len(q['V']) for q in parts); parts += hair_shell(p, P)
    if p['style'] == 2:
        h = J['joint-head']; Vv, Nn, T = sphere(h + [0, 1.0, -1.08], 0.44); parts.append(dict(V=Vv, N=Nn, T=T, UV=HAIRF_UV(Vv), H=np.tile([[0.55, 0.0]], (len(Vv), 1))))
    HEADW = np.zeros(len(BONES)); HEADW[BONES.index('head')] = 1
    Vs, Ns, Us, Ws, plist = [], [], [], [], []; o = 0
    for q in parts:
        Vs.append(q['V']); Ns.append(q['N']); Us.append(q['UV']); Ws.append(q.get('W', np.tile(HEADW, (len(q['V']), 1))))
        plist.append((o, q['T'], q['Tlo'] if 'Tlo' in q else None if q.get('near') else q['T'])); o += len(q['V'])
    eH = np.concatenate([q['H'] for q in parts if 'H' in q]) if o > nH0 else np.zeros((0, 2))
    return np.concatenate(Vs), np.concatenate(Ns), np.concatenate(Us), np.concatenate(Ws), plist, o, nH0, eH

# ---------- Revers : un anneau de tissu à chaque ourlet (manches, bas du haut, jambes) ----------
# Le tissu étant la peau déplacée, il rejoint forcément la peau à l'ourlet. L'anneau prolonge le vêtement jusqu'à l'ourlet à sa vraie
# distance du corps, puis revient vers la peau par une lèvre sombre : la manche a une ouverture, le bord est net et régulier.
_cont = {}
def contour(key, field, val, vmask):
    """Arêtes du maillage de base coupées par field = val (parmi les faces dont tous les sommets sont dans vmask), et segments (un par face traversée)."""
    if key in _cont: return _cont[key]
    edges = {}; segs = []
    for f in bodyF[vmask[bodyF].all(1)]:
        cr = []
        for i in range(4):
            a, b = f[i], f[(i + 1) % 4]
            if (field[a] > val) != (field[b] > val): cr.append(edges.setdefault((min(a, b), max(a, b)), len(edges)))
        if len(cr) == 2: segs.append(cr)
    E = np.array(list(edges.keys())); t = (val - field[E[:, 0]]) / (field[E[:, 1]] - field[E[:, 0]])
    _cont[key] = (E, t, np.array(segs)); return _cont[key]
def cuffs(p, P, Pskin, Nskin, J):
    out = []; sl = SLEEVE(p); ll = LEGLEN(p); un = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
    disp = ((P - Pskin) * Nskin).sum(1); kdB = cKDTree(V0[bodyV])
    def ring(key, field, val, vmask, band, updir, uvf, inuv, h, drop, flare, gain=1.0, far=False, tangent=False, lip=True, margin=0.014):
        E, t, segs = contour(key, field, val, vmask); t3 = t[:, None]; mix = lambda A: A[E[:, 0]] * (1 - t3) + A[E[:, 1]] * t3
        S = mix(Pskin); B0 = mix(V0); u = updir(B0); n = un(mix(Nskin))
        if tangent: u = un(u - (u * n).sum(1, keepdims=True) * n)      # col : « vers le tissu » le long de la surface
        else: n = un(n - (n * u).sum(1, keepdims=True) * u)
        bi = np.where(band & bodyMask)[0]; _, nn = cKDTree(V0[bi]).query(B0, k=4); off = np.maximum(disp[bi][nn].mean(1), 0.05)
        nb = np.zeros((len(S), len(S))); nb[segs[:, 0], segs[:, 1]] = 1; nb = nb + nb.T + np.eye(len(S)); nb /= nb.sum(1, keepdims=True)
        for _ in range(6): off = nb @ off
        off = off[:, None] * gain + 0.02
        # le haut de l'anneau affleure le tissu à cet endroit (juste au-dessus) : sans cela les deux surfaces se croisent en biais et le bord paraît déchiré
        _, na = kdB.query(B0 + u * h, k=4); dA = np.maximum(disp[bodyV][na].max(1), 0)
        for _ in range(3): dA = np.maximum(dA, nb @ dA)
        dA = dA[:, None] + margin
        _, nq = kdB.query(B0 - u * drop, k=4); dB = np.maximum(disp[bodyV][nq].max(1), 0)      # et le bas passe par-dessus ce qu'il recouvre (le pantalon, sous le bas du haut)
        for _ in range(3): dB = np.maximum(dB, nb @ dB)
        off = np.maximum(off, dB[:, None] + 0.02)
        A = S + u * h + n * dA; B = S - u * drop + n * (np.maximum(off, dA) + flare); C = (S - u * (drop + 0.03) + n * 0.006) if lip else (S + u * h * 0.5 + n * 0.005); n0 = len(S)     # la lèvre rejoint la peau juste sous l'ourlet : le bord peint du vêtement, en marches d'escalier, reste caché
        Vv = np.concatenate([A, B, B, C]); Nn = np.concatenate([n, n, -u, -u]); T = []; Tw = []
        for i, j in segs:
            for r0, ref in ((0, n[i]), (2, -u[i])):
                q = [r0 * n0 + i, r0 * n0 + j, (r0 + 1) * n0 + j, (r0 + 1) * n0 + i]
                if np.cross(Vv[q[1]] - Vv[q[0]], Vv[q[3]] - Vv[q[0]]) @ ref < 0: q = q[::-1]
                T += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
                if r0 == 0: Tw += T[-2:]
        Wr = mix(W); UVv = np.concatenate([uvf(A), uvf(B), inuv(B), inuv(C)])
        out.append(dict(V=Vv, N=Nn, T=np.array(T), UV=UVv, W=np.tile(Wr, (4, 1)), near=True, **(dict(Tlo=np.array(Tw)) if far else {})))
    def limb(a, b, c, tsplit):
        def f(B0):
            s = np.where(B0[:, 0] >= 0, 'l', 'r'); r = np.zeros_like(B0)
            for sd in 'lr':
                ja, jb = (J[f'joint-{sd}-{a}'], J[f'joint-{sd}-{b}']) if tsplit <= 1 else (J[f'joint-{sd}-{b}'], J[f'joint-{sd}-{c}'])
                r[s == sd] = un(ja - jb)
            return r
        return f
    arm = bodyMask & (wArm > 0.3); leg = bodyMask & (wLeg > 0.3); torso = bodyMask & (wArm < 0.3) & (wHead < 0.3)
    top = p.get('top', 0.5); lg = p.get('leg', 0.5)
    ring(('arm', sl), armT0, sl, arm, arm & (armT0 > sl - 0.4) & (armT0 < sl - 0.16), limb('shoulder', 'elbow', 'hand', sl), SHIRT_UV, SHIRT_IN_UV, *((0.3, 0.03, 0.0, 0.55) if p['long'] else (0.4, 0.05, 0.02 + 0.04 * top, 1.0)))
    ring(('leg', ll), legT0, ll, leg, leg & (legT0 > ll - 0.3) & (legT0 < ll - 0.12), limb('upper-leg', 'knee', 'ankle', ll), PANTS_UV, PANTS_IN_UV, 0.4 if p['shorts'] else 0.3, 0.05 if p['shorts'] else 0.14, 0.0, 1.0 if p['shorts'] else 0.35, far=True, margin=0.014 if p['shorts'] else 0.006)   # de loin, seul le bas de jambe garde son revers
    ring(('waist',), V0[:, 1], HEM, torso, torso & (V0[:, 1] > HEM + 0.35) & (V0[:, 1] < HEM + 0.8), lambda B0: np.tile([[0.0, 1.0, 0.0]], (len(B0), 1)), SHIRT_UV, SHIRT_IN_UV, 0.3, 0.1, 0.02, lip=False)
    cf = collar(V0); nk = bodyMask & (wArm < 0.4) & (V0[:, 1] > NECK[1] - 1.6) & (V0[:, 1] < NECK[1] + 0.28)
    ring(('col',), -cf, 0.0, nk, nk & (cf > 0.25) & (cf < 0.5), lambda B0: un((B0 - (NECK + [0, 0.6, 0.1])) * [1, 1, 1]), SHIRT_IN_UV if p.get('pat', 0) == 1 else SHIRT_UV, SHIRT_IN_UV, 0.22, 0.05, 0.0, 0.5, tangent=True)
    return out

# ---------- Expressions du visage : écarts de sommets tirés des unités d'expression MakeHuman (CC0) ----------
# Trois canaux suffisent au jeu : paupières closes, sourire, surprise. Chacun est une somme pondérée d'unités (targets/expression/units).
# Sourire et surprise sont partagés par tous les profils (comme dans MakeHuman, les cibles s'ajoutent telles quelles) ; la fermeture des
# paupières est recalée sur chaque profil, car les yeux y sont agrandis : l'écart de base est porté par la déformation affine de la région
# de l'œil (base → profil), puis dosé pour que le bord de la paupière du haut rejoigne juste celle du bas.
EXPR = dict(
    smile=[('mouth-corner-puller', 1.0), ('mouth-elevation', 0.3), ('eye-left-slit', 0.3), ('eye-right-slit', 0.3)],
    surprise=[('eyebrows-left-up', 1.5), ('eyebrows-right-up', 1.5), ('eyebrows-left-inner-up', 0.8), ('eyebrows-right-inner-up', 0.8), ('eyebrows-left-extern-up', 0.8), ('eyebrows-right-extern-up', 0.8),
              ('eye-left-opened-up', 1.7), ('eye-right-opened-up', 1.7), ('mouth-open', 0.2), ('mouth-pursing', 0.32), ('mouth-protusion', 0.12)])
_MIR = cKDTree(V0).query(V0 * [-1, 1, 1])[1]
def expr_delta(name):
    """Somme pondérée des unités, rendue exactement symétrique (certaines unités gauche / droite ne se répondent pas tout à fait)."""
    d = sum(w * target(XU + n) for n, w in EXPR[name]); return 0.5 * (d + d[_MIR] * [-1, 1, 1])
def blink_delta(P):
    """Fermeture des deux paupières pour un profil (positions P dans le repère du maillage de base)."""
    out = np.zeros((19158, 3))
    for side in ('left', 'right'):
        d = target(XU + f'eye-{side}-closure'); m = np.linalg.norm(d, axis=1); v = np.where((m > 1e-4) & bodyMask)[0]
        X = V0[v] - V0[v].mean(0); Y = P[v] - P[v].mean(0); c = (X * Y).sum() / (X * X).sum(); lam = 0.15 * (X * X).sum() / 3
        A = np.linalg.solve(X.T @ X + lam * np.eye(3), X.T @ Y + lam * c * np.eye(3))       # Y ≈ X A, tirée vers une simple mise à l'échelle
        dp = d[v] @ A
        # dosage : les sommets du bord supérieur (ceux qui descendent le plus) doivent arriver à la hauteur du bord inférieur, comme dans la base
        up = v[np.argsort(d[v, 1])[:10]]; still = np.where(bodyMask & (m < 0.02) & (np.linalg.norm(V0 - V0[v].mean(0), axis=1) < 0.3))[0]
        lo = still[cKDTree(V0[still]).query(V0[up] + d[up])[1]]; gap0 = (V0[up] + d[up] - V0[lo])[:, 1]
        dpu = dp[np.searchsorted(v, up)]; k = np.median((P[up, 1] - P[lo, 1] - gap0 * c) / np.maximum(-dpu[:, 1], 1e-6))
        out[v] = dp * np.clip(k, 0.6, 1.6); print('   paupière', side, 'échelle %.2f dosage %.2f' % (c, k))
    return out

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
    inn = INMOUTH[used]; fw[inn] = 0; uv[inn] = MOUTH_UV(uv[:1])[0]      # intérieur de la bouche : pastille sombre de la carte du corps
    w = W[ov]; top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1, keepdims=True)
    tw8 = np.round(tw * 255).astype(int); tw8[:, 0] += 255 - tw8.sum(1)
    # cartes de positions (une fois) : corps 1024, visage 512
    att = np.stack([armT0, legT0, wArm, wLeg, wHead, LASH], 1)
    bm, bok = raster(UV, TRI[np.array(TG) == 'body'], np.concatenate([V0[RVv], att[RVv]], 1), 1024)
    uvf, thf = face_uv(V0[RVv]); bt = TRI[np.array(TG) == 'body']
    sel = bt[(np.abs(thf[bt]).max(1) < 1.5) & (V0[RVv[bt]][:, :, 1].min(1) > 5.9) & (V0[RVv[bt]][:, :, 2].min(1) > FZ)]
    fm, fok = raster(uvf, sel, np.concatenate([V0[RVv], att[RVv]], 1), 512, depth=np.hypot(V0[RVv][:, 0], V0[RVv][:, 2] - FZ))
    masks = np.zeros((1024, 1024, 3), np.float32)
    kd = cKDTree(V0[bodyV]); near = []
    for pm_ in (bm[bok][:, :3], fm[fok][:, :3]):
        dd, nn = kd.query(pm_, k=6); w = 1 / (dd ** 2 + 2e-4); w2 = np.exp(-(dd / 0.12) ** 2) + 1e-9; near.append((bodyV[nn], w / w.sum(1, keepdims=True), w2 / w2.sum(1, keepdims=True)))
    def cavity(Ps, Ns):
        c1 = ((ADJ @ Ps - Ps) * Ns).sum(1); Q = Ps.copy()
        for _ in range(6): Q = ADJ @ Q
        c2 = ((Q - Ps) * Ns).sum(1); c = np.clip(c1 * 6.5, -0.3, 1) + np.clip(c2 * 1.3, -0.2, 1)
        return [(c[ii] * w).sum(1) for ii, w, _ in near]
    def pixv(f):
        for _ in range(4): f = ADJ @ f
        return [(f[ii] * w).sum(1) for ii, _, w in near]
    def coverage(ff):
        """Couverture 0..1 d'un champ (positif dedans) dans la carte du corps : rampe d'environ un texel et demi à travers la limite, mesurée
        par la pente du champ entre texels voisins d'un même îlot. Le bord peint n'est plus en marches d'escalier, de près comme de loin."""
        Fi = np.zeros((1024, 1024), np.float32); Fi[bok] = ff; g2 = np.zeros_like(Fi)
        for ax in (0, 1):
            d = np.abs(np.diff(Fi, axis=ax)) * (np.take(bok, range(1, 1024), ax) & np.take(bok, range(0, 1023), ax)); pad = [(0, 0), (0, 0)]
            pad[ax] = (1, 0); a = np.pad(d, pad); pad[ax] = (0, 1); b = np.pad(d, pad); g2 += np.maximum(a, b) ** 2
        return np.clip(0.5 + Fi / np.maximum(np.sqrt(g2) * 1.6, 1e-6), 0, 1)[bok]
    chunks = []; meta = dict(bones=BONES, parent=PARENT, nC=nC, profiles=[])
    def put(a, dt): b = np.ascontiguousarray(a.astype(dt)).tobytes(); off = sum(len(c) for c in chunks); chunks.append(b + b'\0' * (-len(b) % 4)); return [off, a.size]
    meta['uv'] = put(np.clip(uv, 0, 1) * 65535, np.uint16); meta['uv2'] = put(np.clip(uv2, 0, 1) * 65535, np.uint16); meta['fw'] = put(fw * 255, np.uint8)
    meta['bi'] = put(top, np.uint8); meta['bw'] = put(tw8, np.uint8); meta['hi'] = put(hi, np.uint16); meta['lo'] = put(lo, np.uint16)
    blocks = {}; meta['eblocks'] = []     # listes de triangles des ajouts, en indices locaux, partagées entre profils quand elles sont identiques
    def block(T):
        k = T.astype(np.uint16).tobytes()
        if k not in blocks: blocks[k] = len(meta['eblocks']); meta['eblocks'].append(put(T, np.uint16))
        return blocks[k]
    conv = lambda Q, g, s: np.stack([Q[:, 2], Q[:, 1] - g, -Q[:, 0]], 1) * s
    # expressions : sommets du maillage détaillé touchés par au moins un canal, écarts partagés (sourire, surprise) en octets signés
    dS = [expr_delta('smile'), expr_delta('surprise')]; dB0 = sum(target(XU + f'eye-{sd}-closure') for sd in ('left', 'right'))
    inhi = np.zeros(nC, bool); inhi[np.unique(hi)] = True
    mv = np.where(inhi & (ov < 13380) & (np.maximum.reduce([np.linalg.norm(d[ov], axis=1) for d in dS + [dB0]]) > 0.002))[0]
    mb = np.where(np.linalg.norm(dB0[ov[mv]], axis=1) > 0.002)[0]          # parmi eux, ceux des paupières (écart propre à chaque profil)
    def q8(d): sc = float(np.abs(d).max()) / 127; return put(np.round(d / sc), np.int8), sc
    cv = lambda d: np.stack([d[:, 2], d[:, 1], -d[:, 0]], 1)
    # normales : écart entre la normale du maillage déformé et celle du maillage au repos, pour que la lumière suive l'expression
    N0 = vnormals(V0, bodyF); dnrm = lambda Pb, Nb, d: (vnormals(Pb + d, bodyF) - Nb)[ov[mv]]
    meta['mo'] = dict(idx=put(mv, np.uint16), bl=put(mb, np.uint16), ch=[[*q8(cv(d[ov[mv]])), *q8(cv(dnrm(V0, N0, d)))] for d in dS])
    for key, nm in (('helper-l-eye', 'eyeL'), ('helper-r-eye', 'eyeR')): a, b = VG[key][0]; meta['mo'][nm] = put(np.where(inhi & (ov >= a) & (ov <= b))[0], np.uint16)
    print('expressions :', len(mv), 'sommets, dont paupières', len(mb))
    for pi, p in enumerate(PROFILES):
        P, J, N, Pskin, Nskin = build(p); g = P[bodyV, 1].min(); Ht = (1.64 if p['male'] < 0.5 else 1.77) + 0.06 * p['height']; s = Ht / (P[bodyV, 1].max() - g)
        eV, eN, eUV, eW, plist, nES, hOff, eH = extras(p, P, J, Pskin, Nskin)
        etop = np.argsort(-eW, 1)[:, :2]; etw = np.take_along_axis(eW, etop, 1); etw /= etw.sum(1, keepdims=True)   # deux os suffisent pour les ajouts
        eparts = [[int(o), block(Th), -1 if Tl is None else block(Tl)] for o, Th, Tl in plist]; nTh = sum(len(Th) for _, Th, _ in plist); nTl = sum(len(Tl) for _, _, Tl in plist if Tl is not None)
        pos = conv(np.concatenate([P[ov], eV]), g, s); nrm = np.concatenate([N[ov], eN]); nrm = np.stack([nrm[:, 2], nrm[:, 1], -nrm[:, 0]], 1)
        jn = conv(np.array([J[RIG[b]['head']['cube_name']] for b in BONES]), g, s)
        q = pos.copy(); q[:, 1] -= 1.0
        pm = dict(pos=put(np.clip(q / 1.25, -1, 1) * 32767, np.int16), nrm=put(np.clip(nrm, -1, 1) * 127, np.int8), joints=[[round(float(v), 4) for v in r] for r in jn],
                  nE=len(eV), euv=put(np.round(np.clip(eUV, 0, 1) * 255), np.uint8), eparts=eparts, nES=nES, ebi=put(etop[:nES], np.uint8), ebw=put(np.round(etw[:nES, 0] * 255), np.uint8), long=bool(p['long']), height=round(Ht, 3), hOff=int(hOff), eh=put(np.round(np.clip(eH * [80, 255], 0, 255)), np.uint8), hair=hair_meta(p, P, g, s, conv))
        dB = blink_delta(P); dbl = cv(dB[ov[mv[mb]]]) * s; ec = [conv(P[VG[k][0][0]:VG[k][0][1] + 1].mean(0)[None], g, s)[0] for k in ('helper-l-eye', 'helper-r-eye')]
        pm['ms'] = round(float(s), 5); pm['bl'] = [*q8(dbl), *q8(cv(dnrm(P, N, dB))[mb])]; pm['eyes'] = [[round(float(x), 4) for x in e] for e in ec]
        meta['profiles'].append(pm)
        cavB, cavF = cavity(Pskin, Nskin); dyB, dyF = pixv((P - V0)[:, 1] - (P - V0)[bodyV, 1].mean())
        fs_, fp_ = cloth_fields(bm[bok][:, :3], *bm[bok][:, 3:8].T, p)
        c, sh = paint(bm[bok][:, :3], *bm[bok][:, 3:].T, p, pi, cavB, dyB, (coverage(fs_), coverage(fp_))); img = np.zeros((1024, 1024, 3), np.float32); img[bok] = c; img = fill(img, bok); img = swatches(img, p, pi)
        m = np.zeros((1024, 1024), np.float32); m[bok] = np.clip(sh * 1.6, 0, 1); m = fill(m, bok);     # teinte pleine dès la mi-couverture : un filet sombre sous le bord plutôt qu'un liseré clair
        m[505:620, 8:120] = 0; m[800:845, 0:62] = 0; m[0:122, 660:1024] = 0; m[0:120, 0:100] = 0; m[806:840, 64:124] = 1; m[44:80, 64:96] = 1; masks[:, :, 1 if p['long'] else 0] = m
        Image.fromarray((img * 255).astype(np.uint8)).save(f'{OUT}/body{pi}.jpg', quality=80)
        c, _ = paint(fm[fok][:, :3], *fm[fok][:, 3:].T, p, pi, cavF, dyF); img = np.zeros((512, 512, 3), np.float32); img[fok] = c; img = fill(img, fok)
        Image.fromarray((img * 255).astype(np.uint8)).save(f'{OUT}/face{pi}.jpg', quality=88)
        print(pi, 'sommets', nC + len(eV), 'tris hi', len(hi) + nTh, 'lo', len(lo) + nTl, 'taille', Ht)
    Image.fromarray((masks * 255).astype(np.uint8)).save(f'{OUT}/mask.png')
    open(f'{OUT}/humans.bin', 'wb').write(b''.join(chunks)); json.dump(meta, open(f'{OUT}/humans.json', 'w'))
    print('bin', sum(len(c) for c in chunks))
if __name__ == '__main__': main()
