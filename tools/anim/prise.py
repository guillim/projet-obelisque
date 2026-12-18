# Prise au sol à deux (T18) : amenée au sol façon « double jambe », contrôle latéral, étranglement tête et bras, frappe de la main
# au sol (abandon), relâchement, relevé. Le pack CC0 n'a aucune prise à deux : tout est écrit ici, pour notre squelette de 22 os.
# Rien de violent : la personne tenue tape, elle est lâchée aussitôt, les deux se relèvent.
#
# Méthode : les deux corps sont posés dans un même repère (origine = pieds de la cible au départ, +x = sens de l'attaque, +y = haut,
# +z = droite de l'auteur). Une pose clé donne le bassin, l'orientation du bassin, du buste et de la tête, et des cibles pour les
# poignets et les chevilles (bras et jambes par cinématique inverse, coude et genou tirés vers un point). Entre deux poses clés,
# positions et orientations sont interpolées puis la cinématique inverse est refaite à chaque image : les mains restent où elles
# sont posées. Les mains de l'auteur peuvent être accrochées à une articulation de la cible (derrière ses genoux pendant l'amenée).
# Chaque corps est ensuite exprimé dans le repère de sa racine, fixe pendant toute la séquence (voir META) : la cible autour de
# l'endroit où elle finit allongée, dans la pose d'où part le clip « releve » ; l'auteur autour du milieu de sa course, puis (après
# la pose de contrôle) autour de l'endroit où il finit debout.
import numpy as np
from scipy.spatial.transform import Rotation as Rot, Slerp
from scipy.interpolate import PchipInterpolator

FPS = 15
# Repères, en images : au sol, pose de contrôle, étranglement serré, troisième frappe (fin de la tenue, écrite en entier : 45 images = 3 s),
# retour à la pose de contrôle, cible libre (pose allongée de « releve »), auteur debout
F = dict(sol=12, ctrl=21, serre=26, tape=71, lache=75, libre=79, fin=103)
TAPS = (61, 66, 71)              # images où la main libre de la cible claque le sol : trois temps à 0,33 s d'écart, le dernier clôt la tenue
TAP = (1.08, -0.6)               # endroit du sol frappé (x, z), du côté opposé à l'auteur
A0X = -0.8                       # départ de l'auteur, à portée de bras de la cible
RA = 0.2                         # racine de l'auteur pendant l'amenée : au milieu de sa course (le bassin est stocké à ± 1,6 hauteur de hanche de la racine)
A1 = (0.7, 1.0, 73.0)           # où l'auteur finit debout (x, z) et son cap (degrés, vers la cible)
BX = 0.98                        # bassin de la cible allongée
META = {}; DBG = {}
RAD = None                       # rayon du corps autour de chaque os (donné par retarget.py, comme people.ts)
Y = np.array([0, 1.0, 0]); V = lambda *a: np.array(a, float)
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)

def ori(up, fwd):
    """Orientation d'un tronçon du corps : son axe (bassin → tête) et le côté vers lequel regarde le ventre."""
    u = unit(up); f = np.asarray(fwd, float); f = unit(f - (f @ u) * u); return Rot.from_matrix(np.stack([f, u, np.cross(f, u)], 1))
def yaw(deg): return Rot.from_euler('y', deg, degrees=True)
def arc(a, b):
    a = unit(a); b = unit(b); c = np.cross(a, b); s = np.linalg.norm(c)
    if s < 1e-9: return Rot.identity()
    return Rot.from_rotvec(c / s * np.arctan2(s, a @ b))

class Body:
    def __init__(self, sk):
        self.B, self.par, self.R, C = sk; self.C = Rot.from_quat(C); self.i = self.B.index; self.hip = self.R[0, 1]; self.ankle = self.R[self.i('foot_l'), 1]
    def fk(self, q, pel):
        """Pose d'un clip recalé (rotations du clip, bassin en hauteurs de hanche) → rotations monde et articulations."""
        Q = Rot.from_quat(q) * self.C; P = np.zeros((22, 3)); P[0] = self.R[0] + pel * self.hip
        for b in range(1, 22): P[b] = P[self.par[b]] + Q[self.par[b]].apply(self.R[b] - self.R[self.par[b]])
        return Q, P
    def key(self, Q, P):
        """Pose clé tirée d'une pose complète."""
        i = self.i; k = dict(pel=P[0].copy(), rp=Q[0], rc=Q[i('spine_03')], rh=Q[i('head')])
        for s in 'lr': k.update({'h' + s: P[i('hand_' + s)].copy(), 'e' + s: P[i('lowerarm_' + s)].copy(), 'f' + s: P[i('foot_' + s)].copy(), 'k' + s: P[i('calf_' + s)].copy(), 't' + s: Q[i('foot_' + s)], 'w' + s: 0.0})
        return k
    def solve(self, k):
        i = self.i; R = self.R; par = self.par; Q = [None] * 22; P = np.zeros((22, 3)); rp, rc, rh = k['rp'], k['rc'], k['rh']
        sp = Slerp([0, 1], Rot.concatenate([rp, rc])); Q[0] = rp; Q[i('spine_01')] = sp(1 / 3); Q[i('spine_02')] = sp(2 / 3); Q[i('spine_03')] = rc
        Q[i('neck_01')] = Slerp([0, 1], Rot.concatenate([rc, rh]))(0.5); Q[i('head')] = rh; Q[i('clavicle_l')] = Q[i('clavicle_r')] = rc; P[0] = k['pel']
        def fk(b): P[b] = P[par[b]] + Q[par[b]].apply(R[b] - R[par[b]])
        for nm in ('spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r', 'thigh_l', 'thigh_r'): fk(i(nm))
        for s in 'lr':
            for a, b, c, base, tgt, pole in ((i('upperarm_' + s), i('lowerarm_' + s), i('hand_' + s), rc, k['h' + s], k['e' + s]), (i('thigh_' + s), i('calf_' + s), i('foot_' + s), rp, k['f' + s], k['k' + s])):
                H = P[a]; L1 = np.linalg.norm(R[b] - R[a]); L2 = np.linalg.norm(R[c] - R[b]); v = tgt - H; d = np.linalg.norm(v); n = v / d; d = np.clip(d, abs(L1 - L2) + 0.02, 0.997 * (L1 + L2))
                x = (L1 ** 2 - L2 ** 2 + d ** 2) / (2 * d); h = np.sqrt(max(L1 ** 2 - x ** 2, 0)); pl = pole - H; pl = pl - (pl @ n) * n
                pl = unit(pl) if np.linalg.norm(pl) > 1e-5 else unit(np.cross(n, [0, 0, 1.0])); K = H + n * x + pl * h; A = H + n * d; upn = Y - (Y @ n) * n
                for _ in range(16):   # ni genou ni coude sous le sol : le pli remonte autour de l'axe du membre
                    if K[1] >= 0.055 or h < 1e-4 or np.linalg.norm(upn) < 1e-4: break
                    pl = unit(pl + 0.25 * unit(upn)); K = H + n * x + pl * h
                Q[a] = arc(base.apply(R[b] - R[a]), K - H) * base; Q[b] = arc(Q[a].apply(R[c] - R[b]), A - K) * Q[a]; P[b] = K; P[c] = A
            ih, lo = i('hand_' + s), i('lowerarm_' + s); Q[ih] = Q[lo] * Rot.from_rotvec(unit(R[ih] - R[lo]) * np.radians(k['w' + s]))
            t = k['t' + s]; Q[i('foot_' + s)] = t if isinstance(t, Rot) else Q[i('calf_' + s)] * Rot.from_euler('z', t, degrees=True); Q[i('ball_' + s)] = Q[i('foot_' + s)]; fk(i('ball_' + s))
        return Rot.concatenate(Q), P
    def track(self, keys, n, attach=()):
        """Poses clés [(image, pose)] → rotations monde et articulations de chaque image. attach : (clé, première image, dernière, fondu, fonction image → point)."""
        fr = np.array([f for f, _ in keys], float); ks = []
        for _, k in keys:   # pieds donnés par un angle (portés par le tibia) : résolus en orientation monde
            Q, _p = self.solve(k); k = dict(k); k['tl'] = Q[self.i('foot_l')]; k['tr'] = Q[self.i('foot_r')]; ks.append(k)
        pos = {nm: PchipInterpolator(fr, np.array([k[nm] for k in ks])) for nm in ('pel', 'hl', 'hr', 'el', 'er', 'fl', 'fr', 'kl', 'kr')}
        wr = {nm: PchipInterpolator(fr, np.array([k[nm] for k in ks])) for nm in ('wl', 'wr')}
        rot = {nm: Slerp(fr, Rot.concatenate([k[nm] for k in ks])) for nm in ('rp', 'rc', 'rh', 'tl', 'tr')}
        QQ = []; PP = np.zeros((n, 22, 3))
        for f in range(n):
            k = {nm: p(f) for nm, p in pos.items()}; k.update({nm: float(p(f)) for nm, p in wr.items()}); k.update({nm: r(f) for nm, r in rot.items()})
            for nm, f0, f1, ramp, fn in attach:
                w = np.clip(min(f - f0 + 1, f1 - f + 1) / ramp, 0, 1); w = w * w * (3 - 2 * w)
                if w > 0: k[nm] = k[nm] * (1 - w) + fn(f) * w
            Q, P = self.solve(k); QQ.append(Q); PP[f] = P
        return QQ, PP
    def clip(self, name, QQ, PP, root, f0, f1):
        """Images f0..f1 dans le repère d'une racine (x, z, cap en degrés), au format des clips recalés."""
        inv = yaw(-root[2]); o = V(root[0], 0, root[1]); n = f1 - f0 + 1; q = np.zeros((n, 22, 4)); pel = np.zeros((n, 3)); clear = np.zeros(n)
        feet = [self.i(b) for b in ('foot_l', 'ball_l', 'foot_r', 'ball_r')]
        for k, f in enumerate(range(f0, f1 + 1)):
            q[k] = (inv * QQ[f] * self.C.inv()).as_quat(); P = inv.apply(PP[f] - o); pel[k] = (P[0] - self.R[0]) / self.hip; clear[k] = max(0.0, min(P[b, 1] - self.R[b, 1] for b in feet)) / self.hip
        q = np.where(q[..., 3:4] < 0, -q, q); assert np.abs(pel).max() < 1.6, (name, np.abs(pel).max())
        return dict(name=name, src='(écrit dans prise.py)', pack=0, n=n, dur=round(n / FPS, 4), loop=False, kind='', speed=0.0, q=q, pel=pel, clear=clear)

def mod(k, **ch):
    k = dict(k)
    for nm, v in ch.items(): k[nm] = v if isinstance(v, (Rot, float, int)) else np.asarray(v, float)
    return k
def move(k, rot, pos):
    """Déplace une pose clé entière : rotation autour de l'origine puis translation."""
    out = {}
    for nm, v in k.items(): out[nm] = rot * v if isinstance(v, Rot) else v if isinstance(v, (float, int)) else rot.apply(v) + np.asarray(pos, float)
    return out

def build(sk, clips):
    bd = Body(sk); i = bd.i; hip = bd.hip; an = bd.ankle
    idle = bd.key(*bd.fk(clips['idle']['q'][0], clips['idle']['pel'][0])); up0 = bd.key(*bd.fk(clips['releve']['q'][0], clips['releve']['pel'][0]))
    bx = BX + up0['pel'][0]                                   # racine de la cible : son bassin allongé tombe en x = BX
    flat = lambda deg: yaw(deg)                               # pied à plat, pointe dans le cap donné
    # ---------- la cible (B) : debout face à l'auteur, renversée sur le dos, tenue, puis la pose allongée du clip « releve » ----------
    SB = move(idle, yaw(180), (0, 0, 0)); L = move(up0, yaw(180), (bx, 0, 0))
    L = move(L, Rot.identity(), (0, -(bd.solve(L)[1][:, 1] - RAD).min(), 0))   # posée au sol comme le fait le client (rien sous le sol)
    back = V(-1, 0.25, 0)
    b3 = mod(SB, pel=(0.02, hip - 0.04, 0), rc=ori((-0.12, 1, 0), (-1, 0, 0)), hl=(-0.26, 1.08, 0.2), hr=(-0.26, 1.08, -0.2), el=(0.05, 0.8, 0.42), er=(0.05, 0.8, -0.42))
    b6 = mod(SB, pel=(0.1, hip - 0.08, 0), rp=ori((0.08, 1, 0), (-1, 0, 0)), rc=ori((-0.3, 0.95, 0), (-1, 0, 0)), rh=ori((-0.2, 1, 0), (-1, 0, 0)),
             hl=(-0.2, 0.9, 0.3), hr=(-0.24, 0.9, 0.0), el=(0.1, 0.75, 0.5), er=(0.1, 0.75, -0.4), fl=(0.03, an + 0.02, 0.13), fr=(0.03, an + 0.02, -0.13))
    b9 = mod(SB, pel=(0.46, 0.33, 0), rp=ori((0.42, 0.9, 0), back), rc=ori((0.62, 0.78, 0), back), rh=ori((0.25, 0.97, 0), back),   # assise : hanches et genoux pliés, menton rentré
             hl=(0.5, 0.6, 0.52), hr=(0.5, 0.6, -0.52), el=(0.6, 0.3, 0.9), er=(0.6, 0.3, -0.9),
             fl=(0.1, 0.2, 0.2), fr=(0.08, 0.24, -0.22), kl=(-0.3, 1.3, 0.25), kr=(-0.3, 1.3, -0.3), tl=0.0, tr=0.0)
    legs = dict(fl=(0.2, an, 0.2), kl=(0.5, 1.0, 0.32), tl=10.0, fr=(0.52, an, -0.27), kr=(0.75, 1.2, -0.32), tr=flat(180))
    b12 = mod(L, rh=ori((0.9, 0.42, 0), (-0.42, 0.9, 0)), hl=(1.25, 0.05, 0.62), hr=(1.2, 0.05, -0.6), el=(1.4, 0.2, 0.7), er=(1.4, 0.2, -0.7), **legs)
    b21 = mod(b12, rh=ori((0.9, 0.42, 0), (-0.42, 0.9, 0)), hl=(1.7, 0.05, 0.56), el=(1.45, 0.05, 0.9), hr=(1.12, 0.05, -0.52), er=(1.35, 0.1, -0.8), wr=-60.0)
    b26 = mod(b21, rh=ori((0.82, 0.57, 0), (-0.57, 0.82, 0)), fr=(0.56, an, -0.3))
    # La tenue vit : la cible repousse l'épaule de l'auteur de sa main libre, tire sur le bras qui la tient, pousse sur ses jambes et soulève
    # le bassin, puis renonce : le bras retombe et claque trois fois le sol, à plat, le visage tourné vers la main
    lp = L['pel']; strain = ori((0.82, 0.57, 0), (-0.5, 0.82, -0.25)); look = ori((0.8, 0.6, -0.05), (-0.4, 0.7, -0.6))
    push = dict(hr=(1.06, 0.47, -0.12), er=(1.3, 0.3, -0.75), wr=0.0); pull = dict(hr=(1.4, 0.36, -0.22), er=(1.3, 0.3, -0.8), wr=0.0)
    down = dict(hr=(TAP[0], 0.045, TAP[1]), er=(1.4, 0.4, -0.9), wr=-60.0); up = dict(hr=(1.27, 0.6, -0.42), er=(1.45, 0.5, -0.95), wr=-60.0)
    kb = [(0, SB), (3, b3), (6, b6), (9, b9), (12, b12), (21, b21), (26, b26),
          (31, mod(b26, **push, rh=strain, fr=(0.14, 0.1, -0.34), fl=(0.46, an, 0.22))),
          (36, mod(b26, **push, rh=strain, pel=lp + V(0, 0.05, 0), fr=(0.5, an, -0.3), fl=(0.44, an, 0.22))),
          (41, mod(b26, **pull, fr=(0.58, an, -0.3), fl=(0.1, 0.09, 0.27))),
          (46, mod(b26, **pull, rh=strain, pel=lp + V(0, 0.04, 0), fr=(0.56, an, -0.32), fl=(0.4, an, 0.2))),
          (51, mod(b26, **push, fr=(0.3, an, -0.34), fl=(0.24, an, 0.2))),
          (56, mod(b26, **down, rh=look, fr=(0.42, an, -0.32)))]
    for f in TAPS: kb += [(f - 2, mod(b26, **up, rh=look, fr=(0.42, an, -0.32))), (f, mod(b26, **down, rh=look, fr=(0.42, an, -0.32)))]
    kb += [(F['lache'], b21), (F['libre'], L)]
    QB, PB = bd.track(kb, F['libre'] + 1)
    pb = lambda f, nm: PB[min(int(f), F['libre'])][i(nm)]
    # ---------- l'auteur (A) : changement de niveau, entrée aux jambes, amenée, contrôle latéral, étranglement, relevé ----------
    SA = move(idle, yaw(0), (A0X, 0, 0)); SE = move(idle, yaw(A1[2]), (A1[0], 0, A1[1])); toes = yaw(0) * Rot.from_euler('z', -40, degrees=True)
    a3 = mod(SA, pel=(-0.7, 0.72, 0.06), rp=ori((0.3, 0.95, 0), (1, 0, 0)), rc=ori((0.55, 0.83, 0), (1, 0, 0)), rh=ori((0.2, 0.98, 0), (1, 0, 0)),
             hl=(-0.28, 0.8, 0.0), hr=(-0.28, 0.8, 0.34), el=(-0.7, 0.3, -0.25), er=(-0.7, 0.3, 0.55), fr=(-0.42, an + 0.04, 0.24), kr=(0.5, 0.5, 0.26), fl=(-0.85, an, -0.1), kl=(0.3, 0.5, -0.1))
    a6 = mod(SA, pel=(-0.36, 0.57, 0.15), rp=ori((0.5, 0.87, 0), (1, 0, 0)), rc=ori((0.8, 0.6, 0.03), (1, 0, 0)), rh=ori((0.45, 0.9, 0.12), (1, 0, 0)),
             hl=(0.1, 0.5, -0.12), hr=(0.1, 0.5, 0.25), el=(-0.2, 0.3, -0.5), er=(-0.2, 0.3, 0.6), fr=(-0.14, an, 0.32), kr=(0.6, 0.5, 0.34), fl=(-0.74, an + 0.07, -0.04), kl=(0.3, 0.3, -0.04), tl=toes)
    a9 = mod(a6, pel=(0.1, 0.44, 0.2), rp=ori((0.72, 0.7, 0), (1, -0.6, 0)), rc=ori((0.9, 0.44, 0), (0.44, -0.9, 0)), rh=ori((0.8, 0.6, 0.1), (0.6, -0.8, 0)),
             fr=(-0.1, an + 0.03, 0.34), kr=(0.6, 0.2, 0.36), fl=(-0.48, an + 0.06, 0.04), kl=(0.3, 0.1, 0.04), tr=toes)
    prone = dict(tl=-72.0, tr=-72.0)
    u12 = unit(V(0.46, 0.1, -0.3)); f12 = V(0.1, -1, -0.25)
    a12 = mod(SA, pel=(0.6, 0.27, 0.5), rp=ori(u12, f12), rc=ori(u12, f12), rh=ori((0.6, 0.45, -0.3), (0.5, -0.8, 0)),
              hl=(1.14, 0.09, -0.3), el=(1.0, 1.0, -0.1), hr=(1.14, 0.09, 0.44), er=(0.9, 0.6, 0.95),
              fl=(-0.1, 0.07, 0.42), kl=(0.3, -1, 0.4), fr=(-0.02, 0.07, 0.76), kr=(0.3, -1, 0.7), **prone)
    f21 = V(0.15, -0.95, -0.25)
    a21 = mod(a12, pel=(1.06, 0.17, 0.43), rp=ori((0.5, 0.1, -0.7), (0.1, -0.97, -0.2)), rc=ori((0.3, 0.3, -0.43), f21), rh=ori((0.3, 0.8, -0.4), (0.6, -0.5, -0.3)),   # buste en appui sur les mains, tête haute
              hr=(1.72, 0.09, 0.24), er=(1.6, 1.0, 0.6), hl=(1.28, 0.09, -0.36), el=(1.1, 1.0, -0.3),
              fl=(0.78, 0.07, 1.14), kl=(0.9, -1, 0.8), fr=(0.46, 0.07, 0.94), kr=(0.7, -1, 0.7))
    # serré : buste relevé et tourné vers la tête de la cible, tête haute (les deux têtes restent distinctes) ; le bras droit passe derrière la nuque,
    # la main gauche vient le verrouiller devant le cou. La tenue vit : l'auteur se couche sur sa prise puis se redresse, et rajuste ses appuis.
    fh = V(0.45, -0.85, -0.2); lock = dict(hr=(1.5, 0.17, -0.12), er=(1.95, 0.35, 0.25), hl=(1.44, 0.22, -0.17), el=(1.1, 0.5, -0.7))
    a26 = mod(a21, pel=(1.04, 0.18, 0.43), rc=ori((0.2, 0.42, -0.45), fh), rh=ori((0.25, 0.9, -0.3), (0.75, -0.12, -0.65)), **lock)
    a26s = mod(a26, pel=(1.05, 0.17, 0.4), rc=ori((0.22, 0.34, -0.45), fh), rh=ori((0.32, 0.82, -0.38), (0.7, -0.4, -0.6)), fr=(0.4, 0.07, 1.0), fl=(0.84, 0.07, 1.1))
    a26t = mod(a26, rh=ori((0.2, 0.9, -0.35), (0.1, -0.45, -0.9)))                # à la troisième frappe il regarde la main qui tape
    fe = yaw(A1[2]).apply(V(1, 0, 0)); re = yaw(A1[2]).apply(V(0, 0, 1))          # avant et droite de l'auteur une fois debout
    pk = V(0.95, 0.42, 0.72)                                                      # à genoux à côté de la cible, mains sur les cuisses
    a44 = mod(a21, pel=pk, rp=ori(Y + 0.2 * fe, fe), rc=ori(Y + 0.45 * fe, fe), rh=ori(Y + 0.2 * fe, fe),
              hl=pk + fe * 0.2 - re * 0.14 - Y * 0.12, el=pk - fe * 0.3 - re * 0.5, hr=pk + fe * 0.2 + re * 0.14 - Y * 0.12, er=pk - fe * 0.3 + re * 0.5,
              fl=pk * [1, 0, 1] - fe * 0.26 - re * 0.1 + Y * 0.07, kl=pk + fe - Y - re * 0.1, fr=pk * [1, 0, 1] - fe * 0.26 + re * 0.1 + Y * 0.07, kr=pk + fe - Y + re * 0.1)
    pe = V(0.85, 0.56, 0.86)                                                      # un genou à terre, pied droit posé devant
    a50 = mod(a44, pel=pe, rp=ori((0, 1, 0), fe), rc=ori(Y + 0.2 * fe, fe), rh=ori((0, 1, 0), fe),
              fr=pe * [1, 0, 1] + fe * 0.3 + re * 0.12 + Y * an, kr=pe + fe * 2 + re * 0.12, tr=flat(A1[2]), fl=pe * [1, 0, 1] - fe * 0.3 - re * 0.1 + Y * 0.07, kl=pe + fe * 0.5 - Y * 2 - re * 0.1,
              hr=pe + fe * 0.34 + re * 0.16 - Y * 0.08, er=pe + re * 0.6 - fe * 0.2, hl=pe + fe * 0.1 - re * 0.3 - Y * 0.1, el=pe - fe * 0.4 - re * 0.5)
    a58 = mod(SE, pel=(SE['pel'] * [1, 0, 1] * 0.6 + pe * [1, 0, 1] * 0.4) + Y * (hip - 0.1), rc=ori(Y + 0.15 * fe, fe))
    ka = [(0, SA), (3, a3), (6, a6), (9, a9), (12, a12), (F['ctrl'], a21), (F['serre'], a26), (33, a26s), (40, a26), (47, a26s), (54, a26), (61, a26s), (F['tape'], a26t), (F['lache'], a21),
          (F['lache'] + 8, a44), (F['lache'] + 14, a50), (F['lache'] + 21, a58), (F['fin'], SE)]
    # mains de l'auteur derrière les genoux de la cible pendant l'amenée (sa gauche tient la jambe droite de la cible, qui lui fait face)
    att = [('hl', 6, 10, 2, lambda f: pb(f, 'calf_r') + V(0.09, -0.03, 0.02)), ('hr', 6, 10, 2, lambda f: pb(f, 'calf_l') + V(0.09, -0.03, -0.02))]
    QA, PA = bd.track(ka, F['fin'] + 1, att)
    DBG.update(PA=PA, PB=PB, QA=QA, QB=QB, R=bd.R, par=bd.par, B=bd.B)
    META.update(fps=FPS, a0=A0X, ra=RA, a1=list(A1), b=round(float(bx), 4), taps=list(TAPS), tap=list(TAP), **F)
    return [bd.clip('prise_a', QA, PA, (RA, 0, 0), 0, F['ctrl']), bd.clip('prise_a2', QA, PA, A1, F['ctrl'], F['fin']), bd.clip('prise_b', QB, PB, (bx, 0, 180), 0, F['libre'])]
