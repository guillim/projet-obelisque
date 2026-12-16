# Recale les clips d'animation CC0 de Quaternius (Universal Animation Library 1 et 2) sur notre squelette de 22 os
# et écrit client/src/anim-data.ts. Les fichiers .glb sont lus dans tools/anim/data/ (jamais versionnés ni embarqués).
#
# Principe : pour chaque os, on prend la rotation monde du clip par rapport à la pose de référence de la source
# (pose en T), exprimée dans le repère du jeu (avant +x, haut +y). Le client la compose avec une correction fixe
# par profil qui amène notre pose de repos (pose en A de MakeHuman) sur la pose en T : on recale des rotations,
# pas des positions, donc chaque profil garde ses proportions. Le bassin est stocké en hauteurs de hanche,
# ainsi que la garde au sol du pied le plus bas, pour que le client repose les pieds sans glisser ni flotter.
#
# Usage : python3 -I retarget.py [--preview dossier]
import sys, os, json, base64, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from glb import Glb, qmul, qinv, qrot, qnorm, qarc
from mesure import skeleton, corr
from scipy.spatial.transform import Rotation
import prise

PACKS = {1: 'data/ual1/AnimationLibrary_Godot_Standard.glb', 2: 'data/ual2/UAL2_Standard.glb'}
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
# Nom de l'os source dans chaque pack (même squelette, deux conventions de nommage)
SRC = {1: ['DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-neck', 'DEF-head', 'DEF-shoulder.L', 'DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L',
           'DEF-shoulder.R', 'DEF-upper_arm.R', 'DEF-forearm.R', 'DEF-hand.R', 'DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', 'DEF-toe.L', 'DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R', 'DEF-toe.R'],
       2: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
           'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']}
# Clips embarqués : nom, pack, clip source, images par seconde, boucle, type ('loco' = cycle de pas recalé en phase)
# Options : 'loco' = cycle de pas recalé en phase ; 'sol' = part de la pose allongée ; 'couche' = finit allongé (bras posés au sol comme pour 'sol') ; 'assis' = chute ramenée au sol (voir sitfall) ; buste:redressement,tête ; dos:fraction d'inclinaison gardée ; jambes:fraction gardée ;
# bras:adduction,balancier,coude (retouche du clip) ; paume:pronation ajoutée ; balancier:arrière,avant,coude arrière,coude avant,écart,rentrée (bras réécrits, degrés) ;
# pas:levée,foulée,rebond,hauteur,écart (jambes reposées par cinématique inverse : fractions gardées du clip, mètres pour les deux derniers)
CLIPS = [
    ('idle', 1, 'Idle_Loop', 12, True, 'bras:7,0,-12 buste:4,3 jambes:0.35 paume:-80'),
    ('idle_bras', 2, 'Idle_FoldArms_Loop', 12, True, 'bras:0,-15,-12 buste:4,3 jambes:0.35'),
    ('idle_parle', 1, 'Idle_Talking_Loop', 12, True, 'buste:4,3 jambes:0.35'),
    ('marche', 1, 'Walk_Loop', 24, True, 'loco dos:0.35 balancier:-24,20,12,36,7,8 pas:0.5,1.08,1,0.03,0.085'),
    ('trot', 1, 'Sprint_Loop', 36, True, 'loco dos:0.2 balancier:-46,10,84,104,8,22 pas:0.5,0.54,0.5,0.09,0.1'),
    ('course', 1, 'Sprint_Loop', 36, True, 'loco dos:0.3 balancier:-58,16,80,112,9,20 pas:0.85,0.82,0.6,0.09,0.105'),
    ('releve', 2, 'LayToIdle', 20, False, 'sol'),
    ('torpeur', 2, 'Zombie_Idle_Loop', 12, True, 'jambes:0.5 paume:-40'),
    # Coup de poing (T13) : direct du droit, direct du gauche, et la personne qui encaisse (le client n'en garde que le haut du corps)
    ('poing', 1, 'Punch_Cross', 24, False, ''),
    ('jab', 1, 'Punch_Jab', 24, False, ''),
    ('touche', 1, 'Hit_Chest', 24, False, ''),
    # Plaquage (T14) : la poussée à deux mains de l'auteur (le client n'en lit que quelques images) et la chute sur le dos de la personne plaquée,
    # qui finit dans la pose allongée d'où part « releve »
    ('pousse', 1, 'Push_Loop', 6, True, ''),
    ('chute', 2, 'Hit_Knockback', 24, False, 'assis couche'),
    # Mouvement (T3) : la projection d'origine, pour une personne renversée par une voiture (le corps décolle, passe à l'horizontale, retombe
    # sur le dos ; la hauteur vient de la simulation), et un piétinement sur place dérivé de la marche (pas très courts, bras presque immobiles)
    # pour tourner sans que les pieds pivotent au sol
    ('vol', 2, 'Hit_Knockback', 24, False, 'couche'),
    ('pietine', 1, 'Walk_Loop', 24, True, 'loco dos:0.2 balancier:-7,5,10,16,7,2 pas:0.42,0.05,0.25,0.0,0.085'),
]
if '--all' in sys.argv:   # aperçu de clips candidats, non embarqués
    CLIPS += [('x_trot', 1, 'Jog_Fwd_Loop', 30, True, 'loco dos:0.3 balancier:-46,12,84,100,8,20 pas:0.45,0.55,0.4,0.05,0.1'), ('x_marche2', 1, 'Walk_Formal_Loop', 24, True, 'loco')]
HEAD_UP = 6.0; HAND_ROLL = -20.0
KICK_HIT = 0.35   # coup de pied : instant du contact (s), repris dans shared/proto.ts (KICK_HIT_MS)
A = np.array([0, np.sin(np.pi / 4), 0, np.cos(np.pi / 4)])           # source (avant +z) → jeu (avant +x)
toGame = lambda p: np.stack([p[..., 2], p[..., 1], -p[..., 0]], -1)
# Os dont la direction de repos diffère entre les deux squelettes : (os, enfant qui donne la direction)
DIRS = {'upperarm_l': 'lowerarm_l', 'lowerarm_l': 'hand_l', 'upperarm_r': 'lowerarm_r', 'lowerarm_r': 'hand_r',
        'thigh_l': 'calf_l', 'calf_l': 'foot_l', 'foot_l': 'ball_l', 'thigh_r': 'calf_r', 'calf_r': 'foot_r', 'foot_r': 'ball_r'}

def axq(axis, deg):
    axis = np.asarray(axis, float); axis = axis / np.linalg.norm(axis, axis=-1, keepdims=True); h = np.radians(deg) / 2
    return np.concatenate([axis * np.sin(h), np.broadcast_to(np.cos(h), axis.shape[:-1] + (1,))], -1)
def pre(q, names, r):
    for nm in names: q[:, BONES.index(nm)] = qmul(r, q[:, BONES.index(nm)])
ARM = lambda s: ['upperarm_' + s, 'lowerarm_' + s, 'hand_' + s]

def arms(q, dirs, adduct, swing, elbow):
    """Retouche des bras d'un clip, dans le repère du buste : coudes ramenés vers le corps (adduct, degrés),
    balancier décalé (swing > 0 vers l'avant), coude plus fléchi (elbow > 0) ou plus tendu (elbow < 0).
    Le mannequin d'origine porte les bras écartés et fléchis ; sur nos corps cela se lit comme des bras qui flottent."""
    ch = q[:, BONES.index('spine_03')]; fwd = qrot(ch, np.array([1.0, 0, 0])); lat = qrot(ch, np.array([0, 0, 1.0]))
    for s, sg in (('l', -1), ('r', 1)):
        pre(q, ARM(s), qmul(axq(fwd, sg * adduct), axq(lat, swing)))
        u = qrot(q[:, BONES.index('upperarm_' + s)], np.array(dirs['upperarm_' + s])); f = qrot(q[:, BONES.index('lowerarm_' + s)], np.array(dirs['lowerarm_' + s]))
        pre(q, ARM(s)[1:], axq(np.cross(u, f), elbow))

def legs(q, keep):
    """Resserre l'appui : les attentes d'origine ont une garde de combat (pieds très écartés, un pied en avant).
    On ne garde qu'une fraction de la rotation des jambes et des pieds par rapport à la pose droite."""
    one = np.array([0, 0, 0, 1.0])
    for nm in ('thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'):
        i = BONES.index(nm); q[:, i] = qnorm(one * (1 - keep) + q[:, i] * np.sign(q[:, i, 3:4]) * keep)

def straighten(q, deg, head):
    """Redresse le buste de deg degrés (réparti sur la colonne) et la tête de head degrés : la marche et surtout le sprint
    d'origine sont très penchés en avant, regard vers le sol."""
    lat = qrot(q[:, 0], np.array([0, 0, 1.0]))
    pre(q, ['spine_01'], axq(lat, deg / 3)); pre(q, ['spine_02'], axq(lat, deg * 2 / 3)); pre(q, ['neck_01'], axq(lat, (deg + head) / 2)); pre(q, ['head'], axq(lat, head))
    pre(q, ['spine_03', 'clavicle_l', 'clavicle_r'] + ARM('l') + ARM('r'), axq(lat, deg))

def upright(q, k):
    """Ne garde qu'une fraction k de l'inclinaison avant du bassin, de la colonne, du cou et de la tête. Le sprint d'origine court
    plié en deux (bassin basculé de 23°, buste à 45°) et la marche a le haut du dos rond ; bras et clavicules suivent le buste."""
    lat = qrot(q[:, 0], np.array([0, 0, 1.0])); lat[:, 1] = 0; lat = unit(lat)
    for nm in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'):
        up = qrot(q[:, BONES.index(nm)], np.array([0, 1.0, 0])); r = axq(lat, np.degrees(np.arctan2(up[:, 0], up[:, 1]))[:, None] * (1 - k))
        pre(q, [nm] + (['clavicle_l', 'clavicle_r'] + ARM('l') + ARM('r') if nm == 'spine_03' else []), r)

def wrists(q, dirs, share=0.65, limit=22.0):
    """Poignets. Torsion : dans le squelette source, la rotation de la main autour de l'axe de l'avant-bras (paume vers le bas ou
    vers la cuisse) est portée par l'os de la main seul ; sur notre maillage cela vrille le poignet, on en reporte une part sur l'avant-bras.
    Cassure : la flexion du poignet est plafonnée à `limit` degrés, la main prolonge l'avant-bras (les mains du mannequin d'origine partent sur le côté)."""
    for s in 'lr':
        il, ih = BONES.index('lowerarm_' + s), BONES.index('hand_' + s); a = np.tile(np.array(dirs['lowerarm_' + s]), (len(q), 1)); rel = qmul(qinv(q[:, il]), q[:, ih])
        rel = rel * np.where(rel[:, 3:4] < 0, -1, 1); ang = np.degrees(2 * np.arctan2((rel[:, :3] * a).sum(-1), rel[:, 3]))[:, None]
        sw = qmul(rel, axq(a, -ang)); sw = sw * np.where(sw[:, 3:4] < 0, -1, 1); sa = np.degrees(2 * np.arccos(np.clip(sw[:, 3], -1, 1)))[:, None]
        nz = np.linalg.norm(sw[:, :3], axis=-1, keepdims=True); ax = np.where(nz > 1e-6, sw[:, :3] / np.maximum(nz, 1e-9), a); sw = axq(ax, np.minimum(sa, limit))
        q[:, il] = qmul(q[:, il], axq(a, ang * share)); q[:, ih] = qmul(q[:, il], qmul(sw, axq(a, ang * (1 - share))))

def hands(q, extra=0.0):
    """Roulis des mains autour de l'axe de l'avant-bras, réglé à l'œil sur le maillage (main détendue de tools/humans/bake.py) :
    bras plié, la paume regarde vers l'axe du corps, pouce en haut. `extra` (option paume:) ajoute une pronation propre au clip,
    pour que la paume d'un bras qui pend regarde la cuisse. La moitié du roulis est portée par l'avant-bras."""
    for s, sg in (('l', -1), ('r', 1)):
        for nm, a in (('hand_' + s, HAND_ROLL + extra), ('lowerarm_' + s, (HAND_ROLL + extra) / 2)):
            i = BONES.index(nm); q[:, i] = qmul(q[:, i], axq([0, 0, sg], -a))

def fkN(q, pel, sk):
    """Comme le client : positions monde des articulations de toutes les images, pied le plus bas posé à la garde du clip (voir aussi mesure.fk)."""
    B, par, R, C = sk; Q = qmul(q, C); P = np.zeros(q.shape[:1] + (len(B), 3)); P[:, 0] = R[0] + pel * R[0, 1]
    for b in range(1, len(B)): P[:, b] = P[:, par[b]] + qrot(Q[:, par[b]], R[b] - R[par[b]])
    return P, Q
def arcN(a, b):
    a = a / np.linalg.norm(a, axis=-1, keepdims=True); b = b / np.linalg.norm(b, axis=-1, keepdims=True)
    return qnorm(np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1))
unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def frameq(a0, b0, a1, b1):
    """Rotation qui amène le repère (a0, b0) sur (a1, b1) ; les seconds vecteurs sont rendus perpendiculaires aux premiers."""
    def basis(a, b):
        a = unit(a); b = unit(b - (a * b).sum(-1, keepdims=True) * a); return np.stack([a, b, np.cross(a, b)], -1)
    M0 = basis(np.broadcast_to(a0, a1.shape), np.broadcast_to(b0, a1.shape)); M1 = basis(a1, b1)
    return Rotation.from_matrix(M1 @ np.swapaxes(M0, -1, -2)).as_quat()

def swing(q, dirs, back, front, flex_b, flex_f, out, inward):
    """Balancier des bras réécrit dans le repère du buste, calé sur la phase des bras du clip. Les bras du mannequin d'origine
    restent devant le corps, écartés, avant-bras à l'horizontale ; ici le coude part derrière le buste et la main monte vers le sternum :
    bras de `back` à `front` degrés (0 = le long du corps, + vers l'avant), coude de `flex_b` (en arrière) à `flex_f` (en avant),
    coude écarté de `out`, avant-bras rentré de `inward` vers l'axe du corps quand la main est devant."""
    n = len(q); ch = q[:, BONES.index('spine_03')]; ph = 2 * np.pi * np.arange(n) / n; X = np.array([1.0, 0, 0])
    for s, sg in (('l', -1), ('r', 1)):
        iu, il, ih = (BONES.index(b + s) for b in ('upperarm_', 'lowerarm_', 'hand_'))
        d = qrot(qinv(ch), qrot(q[:, iu], np.array(dirs['upperarm_' + s]))); th0 = np.arctan2(d[:, 0], -d[:, 1])
        u = (1 + np.cos(ph + np.angle((th0 * np.exp(-1j * ph)).sum()))) / 2            # 1 quand le bras du clip est le plus en avant
        th = np.radians(back + (front - back) * u); fl = np.radians(flex_b + (flex_f - flex_b) * u); al = np.radians(out); be = np.radians(inward) * u
        du = np.stack([np.sin(th) * np.cos(al), -np.cos(th) * np.cos(al), sg * np.sin(al) * np.ones(n)], -1)
        df = np.stack([np.sin(th + fl) * np.cos(be), -np.cos(th + fl) * np.cos(be), -sg * np.sin(be)], -1)
        du = qrot(ch, du); df = qrot(ch, df)
        q[:, iu] = frameq(np.array(dirs['upperarm_' + s]), X, du, df)
        q[:, il] = frameq(np.array(dirs['lowerarm_' + s]), X, df, -du); q[:, ih] = q[:, il]

def steps(q, pel, clear, sk, dt, lift, stride, bounce, rise, zmin):
    """Jambes reposées par cinématique inverse sur le squelette de référence (profil 0). On garde du clip la trajectoire des chevilles
    et on en retouche : la levée du pied (lift), la longueur du pas (stride), le rebond du bassin (bounce) et sa hauteur (rise, m),
    l'écart minimal des chevilles à l'axe (zmin, m). Le genou est placé dans le plan hanche-cheville tourné vers l'avant :
    il reste au-dessus du pied. Le pied posé recule à vitesse constante (la même pour les deux pieds) : c'est la vitesse naturelle
    du clip, et à cette cadence le pied ne glisse pas. Renvoie le bassin, la garde au sol et la vitesse naturelle (m/s du profil 0)."""
    B, par, R, C = sk; hipH = R[0, 1]; i = B.index; n = len(q); P, Q = fkN(q, pel, sk)
    low = lambda P_: np.min([P_[:, i(b), 1] - R[i(b), 1] for b in ('foot_l', 'ball_l', 'foot_r', 'ball_r')], 0)
    P[:, :, 1] -= (low(P) - clear * hipH)[:, None]
    p0 = P[:, 0].copy(); p1 = p0.copy(); p1[:, 1] = p0[:, 1].mean() + rise + bounce * (p0[:, 1] - p0[:, 1].mean())
    side = []
    for s, sg in (('l', -1), ('r', 1)):
        ia, ib = i('foot_' + s), i('ball_' + s); ca, cb = (P[:, ia, 1] - R[ia, 1]) * lift, (P[:, ib, 1] - R[ib, 1]) * lift; cs = np.minimum(ca, cb); A = P[:, ia].copy()
        A[:, 1] += (1 - 1 / lift) * cs; A[:, 0] = p0[:, 0] + stride * (A[:, 0] - p0[:, 0]); A[:, 2] = sg * np.maximum(sg * A[:, 2], zmin)
        px = np.where(cb <= ca, A[:, 0] + (P[:, ib, 0] - P[:, ia, 0]), A[:, 0])                       # point d'appui : avant du pied ou talon, le plus bas des deux
        px1 = np.where(cb <= ca, np.roll(A[:, 0] + (P[:, ib, 0] - P[:, ia, 0]), -1), np.roll(A[:, 0], -1))   # le même point à l'image suivante
        side.append([s, sg, cs, A, px1 - px])
    on = [(sd[2] < 0.022) & (sd[2] <= side[1 - k][2] + 0.004) for k, sd in enumerate(side)]; on = [o & np.roll(o, -1) for o in on]   # paires d'images où le pied porte
    v = -np.concatenate([sd[4][o] for sd, o in zip(side, on)]).mean() / dt
    for sd, o in zip(side, on):
        e = np.where(o, -v * dt - sd[4], 0.0); k0 = int(np.argmin(np.convolve(np.r_[o, o], np.ones(3), 'same')[:n]))   # départ du cumul : en plein vol
        E = np.roll(np.r_[0, np.cumsum(np.roll(e, -k0))[:-1]], k0); idx = np.roll(np.arange(n), -k0); oo = o[idx] | np.roll(o[idx], 1); Ei = E[idx]
        Ei = Ei - Ei[oo].mean(); t = np.arange(n); ext = np.r_[t[oo] - n, t[oo], t[oo] + n]; Ei = np.interp(t, ext, np.tile(Ei[oo], 3)); E[idx] = Ei   # en l'air : raccord linéaire d'un appui au suivant
        sd[3][:, 0] += E
    L1 = np.linalg.norm(R[i('calf_l')] - R[i('thigh_l')]); L2 = np.linalg.norm(R[i('foot_l')] - R[i('calf_l')]); LM = 0.992 * (L1 + L2)
    # le pied d'appui doit rester à portée : sinon le bassin descend (enveloppe basse lissée, pour ne pas saccader)
    for s, sg, cs, A, _ in side:
        H = p1 + (P[:, i('thigh_' + s)] - p0); hz = np.hypot(A[:, 0] - H[:, 0], A[:, 2] - H[:, 2]); ymax = A[:, 1] + np.sqrt(np.maximum(LM ** 2 - hz ** 2, 0)) - (H[:, 1] - p1[:, 1])
        p1[:, 1] = np.where(cs < 0.02, np.minimum(p1[:, 1], ymax), p1[:, 1])
    ker = np.exp(-0.5 * (np.arange(-4, 5) / 1.5) ** 2); ker /= ker.sum()
    for _ in range(4): p1[:, 1] = np.minimum(p1[:, 1], np.convolve(np.r_[p1[-4:, 1], p1[:, 1], p1[:4, 1]], ker, 'valid'))
    for s, sg, cs, A, _ in side:
        it, ic, ia, ib = (i(b + s) for b in ('thigh_', 'calf_', 'foot_', 'ball_')); H = p1 + (P[:, it] - p0)
        vv = A - H; d = np.linalg.norm(vv, axis=-1, keepdims=True); nrm = vv / d; d = np.clip(d, abs(L1 - L2) + 0.01, LM)
        a = (L1 ** 2 - L2 ** 2 + d ** 2) / (2 * d); h = np.sqrt(np.maximum(L1 ** 2 - a ** 2, 0)); pole = np.array([1.0, 0, sg * 0.05])
        K = H + nrm * a + unit(pole - (nrm @ pole)[:, None] * nrm) * h; A2 = H + nrm * d
        Qt = qmul(arcN(P[:, ic] - P[:, it], K - H), Q[:, it]); Qc = qmul(arcN(P[:, ia] - P[:, ic], A2 - K), Q[:, ic])
        # pied : à plat comme dans le clip quand il porte, entraîné par la jambe quand il est en l'air
        loc = qmul(Qc, qmul(qinv(Q[:, ic]), Q[:, ia])); w = 1 - sst(0.0, 0.05, cs)[:, None]; wor = Q[:, ia] * np.sign((Q[:, ia] * loc).sum(-1, keepdims=True))
        Qf = qnorm(loc * (1 - w) + wor * w); Qb = qmul(Qf, qmul(qinv(Q[:, ia]), Q[:, ib]))
        for b, Qn in ((it, Qt), (ic, Qc), (ia, Qf), (ib, Qb)): q[:, b] = qmul(Qn, qinv(C[b]))
    P2, _ = fkN(q, (p1 - R[0]) / hipH, sk); c2 = np.maximum(low(P2), 0)
    return (p1 - R[0]) / hipH, c2 / hipH, v

RAD = [0.09 if b.startswith(('pelvis', 'spine')) else 0.1 if b == 'head' else 0.07 if b.startswith(('neck', 'clav', 'thigh')) else 0.045 for b in BONES]   # comme people.ts
def settle(q, pel, sk):
    """Pose allongée : dans le clip, la personne couchée sur le dos garde les avant-bras et les mains en l'air, comme une planche.
    Tant que le bassin est au sol, on laisse tomber coudes puis poignets jusqu'au sol, autour de l'épaule puis du coude ;
    l'effet s'efface à mesure que la personne se redresse."""
    B, par, R, C = sk; i = B.index; P, Q = fkN(q, pel, sk); g = (P[:, :, 1] - np.array(RAD)).min(1)   # sol, comme le place le client
    w = (1 - sst(0.16, 0.4, P[:, 0, 1] - g))[:, None]; up = np.array([0, 1.0, 0])
    def drop(joint, child, h, lead):
        """Direction de l'os `joint`→`child` ramenée pour que l'enfant soit à la hauteur h au-dessus du sol (cap horizontal gardé)."""
        d = child - joint; L = np.linalg.norm(d, axis=-1, keepdims=True); dy = np.clip((g + h)[:, None] - joint[:, 1:2], -L, L)
        hz = d * [1, 0, 1]; hz = np.where(np.linalg.norm(hz, axis=-1, keepdims=True) > 1e-3, hz, lead); hz = unit(hz) * np.sqrt(np.maximum(L ** 2 - dy ** 2, 0))
        return hz + up * dy
    for s in 'lr':
        iu, il, ih = i('upperarm_' + s), i('lowerarm_' + s), i('hand_' + s); fwd = qrot(Q[:, 0], np.array([0, -1.0, 0])) * [1, 0, 1]   # vers les pieds
        du = drop(P[:, iu], P[:, il], 0.05, fwd); E = P[:, iu] + du; Qu = qmul(arcN(P[:, il] - P[:, iu], du), Q[:, iu])
        df0 = qrot(arcN(P[:, il] - P[:, iu], du), P[:, ih] - P[:, il]); df = drop(E, E + df0, 0.04, fwd); a2 = arcN(df0, df)
        Ql = qmul(a2, qmul(arcN(P[:, il] - P[:, iu], du), Q[:, il])); Qh = qmul(a2, qmul(arcN(P[:, il] - P[:, iu], du), Q[:, ih]))
        for b, Qn in ((iu, Qu), (il, Ql), (ih, Qh)):
            qn = qmul(Qn, qinv(C[b])); qn = qn * np.sign((qn * q[:, b]).sum(-1, keepdims=True)); q[:, b] = qnorm(q[:, b] * (1 - w) + qn * w)

def sitfall(q, pel, sk):
    """Chute à la renverse ramenée au sol. Le clip d'origine est une projection : le corps décolle, passe à l'horizontale à hauteur de hanche,
    jambes en l'air, puis rebondit. Pour une poussée à deux mains on garde le haut du corps du clip (buste, bras, tête) mais :
    le bassin descend avec l'inclinaison du buste (la personne recule, s'assied, puis roule sur le dos), sans jamais remonter ;
    les jambes sont reposées par cinématique inverse, chevilles près du sol, de l'appui debout à la pose allongée finale du clip.
    Renvoie le bassin et la garde au sol (en hauteurs de hanche)."""
    B, par, R, C = sk; i = B.index; n = len(q); hipH = R[0, 1]; P, Q = fkN(q, pel, sk)
    g = (P[:, :, 1] - np.array(RAD)).min(1)                                         # sol sous le corps allongé, comme le place le client
    d = unit(P[:, i('neck_01')] - P[:, 0]); th = np.maximum.accumulate(np.degrees(np.arctan2(-d[:, 0], d[:, 1])))
    u = sst(6, 78, th)[:, None]; u2 = sst(0.1, 1.0, u)                               # avancement de la chute ; les pieds partent un peu après le buste
    yl = P[-1, 0, 1] - g[-1]; p1 = P[0, 0] * [1, 0, 1] * (1 - u) + P[-1, 0] * [1, 0, 1] * u; p1[:, 1] = yl + (0.95 * hipH - yl) * (1 - u[:, 0]) ** 1.4
    L1 = np.linalg.norm(R[i('calf_l')] - R[i('thigh_l')]); L2 = np.linalg.norm(R[i('foot_l')] - R[i('calf_l')]); LM = 0.992 * (L1 + L2)
    for s, sg in (('l', -1), ('r', 1)):
        it, ic, ia, ib = (i(b + s) for b in ('thigh_', 'calf_', 'foot_', 'ball_')); H = p1 + (P[:, it] - P[:, 0])
        A1 = P[-1, ia] - [0, g[-1], 0]; A = R[ia] * (1 - u2) + A1 * u2; A[:, 1] += 0.07 * np.sin(np.pi * u2[:, 0])
        vv = A - H; dd = np.linalg.norm(vv, axis=-1, keepdims=True); nrm = vv / dd; dd = np.clip(dd, abs(L1 - L2) + 0.01, LM)
        a = (L1 ** 2 - L2 ** 2 + dd ** 2) / (2 * dd); h = np.sqrt(np.maximum(L1 ** 2 - a ** 2, 0)); pole = np.array([1.0, 0.8, sg * 0.05])
        K = H + nrm * a + unit(pole - (nrm @ pole)[:, None] * nrm) * h; A2 = H + nrm * dd
        Qt = qmul(arcN(P[:, ic] - P[:, it], K - H), Q[:, it]); Qc = qmul(arcN(P[:, ia] - P[:, ic], A2 - K), Q[:, ic])
        mix = lambda b: qnorm(C[b] * (1 - u2) + Q[-1, b] * np.sign((Q[-1, b] * C[b]).sum()) * u2)   # pied : à plat debout, puis comme dans la pose allongée
        for b, Qn in ((it, Qt), (ic, Qc), (ia, mix(ia)), (ib, mix(ib))): q[:, b] = qmul(Qn, qinv(C[b]))
    pel2 = (p1 - R[0]) / hipH; P2, _ = fkN(q, pel2, sk)
    low = np.min([P2[:, i(b), 1] - R[i(b), 1] for b in ('foot_l', 'ball_l', 'foot_r', 'ball_r')], 0)
    return pel2, np.maximum(low, 0) / hipH

def kick(base, guard, sk, dirs, fps=40, dur=0.75):
    """Coup de pied de face (poussée du talon, jambe droite), écrit par code : aucun des deux paquets CC0 n'a de coup de pied.
    Départ et fin sur la pose d'attente (`base`, pied gauche devant). Déroulé : garde et report du poids sur le pied gauche (0 à 0,15 s),
    armé genou haut, buste un peu en arrière (0,15 à 0,26 s), détente en ligne droite, bassin poussé vers l'avant, contact à KICK_HIT (0,35 s),
    retour par l'armé, pied reposé à 0,70 s. Le pied d'appui ne bouge pas (cheville et orientation monde fixes) ; les deux jambes sont posées
    par cinématique inverse (genou d'appui vers l'avant, genou de frappe vers le haut et un peu ouvert) ; la garde des bras vient du clip du
    direct (`guard`), reportée sur le buste écrit ici ; le bras droit part en arrière pendant la détente, en contrepoids."""
    from scipy.interpolate import PchipInterpolator as Pch
    B, par, R, C = sk; i = B.index; hipH = R[0, 1]; n = round(dur * fps) + 1; t = np.arange(n) / fps
    key = lambda tk, v: Pch(np.array(tk, float), np.array(v, float))(t)
    X, Y, Z = np.eye(3); q0 = base['q'][0].copy(); P0, Q0 = fkN(q0[None], base['pel'][:1], sk); P0 = P0[0]; Q0 = Q0[0]
    P0[:, 1] -= min(P0[i(b), 1] - R[i(b), 1] for b in ('foot_l', 'ball_l', 'foot_r', 'ball_r'))   # la pose d'attente, posée au sol
    rot = lambda yaw, lean: qmul(axq(np.tile(Y, (n, 1)), np.reshape(yaw, (n, 1))), axq(np.tile(Z, (n, 1)), np.reshape(lean, (n, 1))))   # penché en arrière (> 0) puis tourné (> 0 : hanche droite en avant)
    T = [0, 0.10, 0.15, 0.26, KICK_HIT, 0.40, 0.52, 0.62, 0.70, dur]
    # Bassin : passe au-dessus du pied gauche (devant et à gauche), descend un peu, puis pousse vers l'avant pendant la détente
    p1 = P0[0] + key(T, [[0, 0, 0], [0.04, -0.012, -0.07], [0.06, -0.016, -0.10], [0.07, -0.018, -0.11], [0.125, -0.013, -0.11], [0.125, -0.013, -0.11], [0.07, -0.018, -0.11], [0.05, -0.016, -0.09], [0.01, -0.004, -0.02], [0, 0, 0]])
    tilt = key(T, [0, 0, 2, 9, 21, 19, 8, 3, 0, 0]); yaw = key(T, [0, 0, 2, 5, 14, 12, 4, 1, 0, 0])            # bassin : rétroversion, hanche droite poussée
    lean = key(T, [0, -3, -1, 6, 17, 15, 5, 0, 0, 0]); twist = key(T, [0, 0, -2, -5, -11, -9, -3, 0, 0, 0])     # buste : en arrière, épaules à contre-sens
    q = np.tile(q0, (n, 1, 1))
    for b, kp, kc in (('pelvis', 1, 0), ('spine_01', 0.7, 0.3), ('spine_02', 0.35, 0.65), ('spine_03', 0, 1), ('neck_01', 0, 0.5), ('head', 0, 0.2)):
        q[:, i(b)] = qmul(rot(kp * yaw + kc * twist * (b[0] == 's'), kp * tilt + kc * lean), q0[i(b)])
    # Bras : de l'attente à la garde du direct, dans le repère du buste ; puis le bras droit descend et part en arrière pendant la détente
    g = (sst(0.0, 0.2, t) * (1 - sst(0.54, dur, t)))[:, None]; s3 = i('spine_03'); gq = guard['q'][4]
    for b in ['clavicle_l', 'clavicle_r'] + ARM('l') + ARM('r'):
        a = qmul(qinv(q0[s3]), q0[i(b)]); c = qmul(qinv(gq[s3]), gq[i(b)]); c = c * np.sign((a * c).sum()); q[:, i(b)] = qmul(q[:, s3], qnorm(a * (1 - g) + c * g))
    sw = key([0, 0.15, 0.26, KICK_HIT, 0.42, 0.56, 0.66, dur], [0, 0, 0.35, 1, 0.9, 0.2, 0, 0])[:, None]; lat = qrot(q[:, s3], Z)
    pre(q, ARM('r'), axq(lat, -52 * sw)); u = qrot(q[:, i('upperarm_r')], np.array(dirs['upperarm_r'])); f = qrot(q[:, i('lowerarm_r')], np.array(dirs['lowerarm_r']))
    pre(q, ARM('r')[1:], axq(np.cross(u, f), -55 * sw)); pre(q, ARM('l'), axq(lat, 10 * sw))
    # Jambes
    Qp = qmul(q[:, 0], C[0]); L1 = np.linalg.norm(R[i('calf_l')] - R[i('thigh_l')]); L2 = np.linalg.norm(R[i('foot_l')] - R[i('calf_l')]); LM = 0.992 * (L1 + L2)
    a0 = P0[i('foot_r')]; hitA = [1.03, 0.945, 0.0]
    A_r = key([0, 0.10, 0.15, 0.21, 0.26, KICK_HIT, 0.40, 0.52, 0.60, 0.66, 0.70, dur],
              [a0, a0, a0 + [0.01, 0.06, 0], [0.12, 0.46, 0.07], [0.40, 0.70, 0.02], hitA, hitA, [0.38, 0.68, 0.03], [0.06, 0.34, 0.10], a0 + [0.0, 0.035, 0], a0, a0])
    held = (1 - sst(0.10, 0.18, t) + sst(0.63, 0.70, t))[:, None]                       # 1 : pied droit posé (orientation monde de l'attente)
    flex = key([0, 0.15, 0.26, KICK_HIT, 0.40, 0.52, 0.62, 0.70, dur], [0, -5, 8, 10, 10, 6, -5, 0, 0])   # cheville : orteils relevés dès l'armé, le talon mène
    diag = {}
    for s, sg, A, pole in (('l', -1, np.tile(P0[i('foot_l')], (n, 1)), np.array([1.0, 0, -0.06])), ('r', 1, A_r, np.array([0.45, 1.0, 0.14]))):
        it, ic, ia, ib = (i(b + s) for b in ('thigh_', 'calf_', 'foot_', 'ball_')); H = p1 + qrot(Qp, R[it] - R[0])
        vv = A - H; d = np.linalg.norm(vv, axis=-1, keepdims=True); nrm = vv / d; d = np.clip(d, abs(L1 - L2) + 0.01, LM if s == 'r' else 0.9995 * (L1 + L2))   # la jambe d'appui part tendue, comme à l'attente
        a = (L1 ** 2 - L2 ** 2 + d ** 2) / (2 * d); h = np.sqrt(np.maximum(L1 ** 2 - a ** 2, 0))
        K = H + nrm * a + unit(pole - (nrm @ pole)[:, None] * nrm) * h; A2 = H + nrm * d
        one = lambda v: np.tile(v, (n, 1))
        Qt = qmul(arcN(one(P0[ic] - P0[it]), K - H), Q0[it]); Qc = qmul(arcN(one(P0[ia] - P0[ic]), A2 - K), Q0[ic])
        if s == 'l': Qf = one(Q0[ia])
        else:
            car = qmul(axq(one(Z), flex[:, None]), qmul(Qc, qmul(qinv(Q0[ic]), Q0[ia]))); wor = Q0[ia] * np.sign((car * Q0[ia]).sum(-1, keepdims=True)); Qf = qnorm(car * (1 - held) + wor * held)
        Qb = qmul(Qf, qmul(qinv(Q0[ia]), Q0[ib]))
        for b, Qn in ((it, Qt), (ic, Qc), (ia, Qf), (ib, Qb)): q[:, b] = qmul(Qn, qinv(C[b]))
        diag[s] = dict(knee=np.degrees(np.arccos(np.clip((unit(K - H) * unit(A2 - K)).sum(-1), -1, 1))), sole=(A2 + qrot(Qf, np.array([0, -R[ia, 1], 0])))[:, 0], H=H, A=A2, K=K)
    pel = (p1 - R[0]) / hipH; P2, _ = fkN(q, pel, sk)
    low = np.min([P2[:, i(b), 1] - R[i(b), 1] for b in ('foot_l', 'ball_l', 'foot_r', 'ball_r')], 0); k = int(round(KICK_HIT * fps))
    print(f'pied      (écrit par code)       {n:3d} images  {dur:.2f} s  appui {low.min():+.4f}..{low.max():+.4f} m  genou d\'appui {diag["l"]["knee"].min():.0f}..{diag["l"]["knee"].max():.0f}°  '
          f'genou de frappe max {diag["r"]["knee"].max():.0f}°, au contact {diag["r"]["knee"][k]:.0f}°  semelle au contact x {diag["r"]["sole"][k]:.3f} y {diag["r"]["A"][k, 1]:.3f} m  bassin x {p1[k, 0]:.3f}')
    if '--kick' in sys.argv:
        np.set_printoptions(precision=2, suppress=True, linewidth=200)
        print('t', t); print('genou g', diag['l']['knee']); print('genou d', diag['r']['knee']); print('cheville d x', A_r[:, 0]); print('cheville d y', A_r[:, 1]); print('genou d xy', diag['r']['K'][:, :2].T)
        print('pointe d', (P2[:, i('ball_r'), 1] - R[i('ball_r'), 1])); print('saut max par image', np.abs(np.diff(P2, axis=0)).max((1, 2)))
    q = np.where(q[..., 3:4] < 0, -q, q)
    # Garde au sol nulle : le client pose le pied le plus bas au sol, et c'est le pied d'appui d'un bout à l'autre
    return dict(name='pied', src='(écrit par code)', pack=0, n=n, dur=dur, loop=False, kind='', speed=0.0, q=q, pel=pel, clear=np.zeros(n))

def build():
    packs = {k: Glb(os.path.join(HERE, p)) for k, p in PACKS.items()}
    ref = {}
    for k, g in packs.items():
        idx = [g.names.index(n) for n in SRC[k]]; gr, gt = g.sample(None, np.array([0.0])); ref[k] = (idx, gr[0, idx], gt[0, idx])
    idx, rr, rt = ref[1]; hip = rt[0, 1]
    dirs = {b: (lambda d: (d / np.linalg.norm(d)).round(4).tolist())(toGame(rt[BONES.index(c)] - rt[BONES.index(b)])) for b, c in DIRS.items()}
    B, par, R = skeleton(0); assert B == BONES; sk = (B, par, R, corr(B, par, R, dirs))   # squelette de référence pour la cinématique inverse
    out = []
    for name, pk, src, fps, loop, kind in CLIPS:
        g = packs[pk]; idx, rr, rt = ref[pk]; T = g.duration(src); n = max(2, round(T * fps))
        def take(shift=0.0):
            t = ((np.arange(n) / n + shift) % 1) * T if loop else np.arange(n + 1) / n * T
            gr, gt = g.sample(src, t); gr = gr[:, idx]; gt = gt[:, idx]
            q = qmul(qmul(A, qmul(gr, qinv(rr))), qinv(A)); p = toGame(gt)
            # Notre spine_03 porte toute la cage thoracique (34 cm) alors que celui de la source n'en est que le haut (17 cm) et
            # porte seul le dos rond du mannequin : on prend la moyenne des deux vertèbres source, sinon tout le buste penche.
            i2, i3 = BONES.index('spine_02'), BONES.index('spine_03'); m = q[:, i3] * np.sign((q[:, i2] * q[:, i3]).sum(-1, keepdims=True)) + q[:, i2]; q[:, i3] = qnorm(m)
            # Regard : la tête de la source regarde un peu vers le sol au repos
            ih = BONES.index('head'); q[:, ih] = qmul(axq(qrot(q[:, ih], np.array([0, 0, 1.0])), HEAD_UP), q[:, ih])
            return q, p
        q, p = take(); speed = 0.0
        iL, iR, tL, tR = (BONES.index(b) for b in ('foot_l', 'foot_r', 'ball_l', 'ball_r')); refp = toGame(rt)
        if 'loco' in kind:
            s = p[:, iL, 0] - p[:, iR, 0]; c = (s * np.exp(-2j * np.pi * np.arange(n) / n)).sum(); q, p = take(-np.angle(c) / (2 * np.pi))   # phase 0 : pied gauche le plus en avant
        clr = lambda i, j: np.minimum(p[:, i, 1] - refp[i, 1], p[:, j, 1] - refp[j, 1])
        cL, cR = clr(iL, tL), clr(iR, tR); clear = np.minimum(cL, cR)
        if 'loco' in kind:
            # Vitesse naturelle : vitesse de recul du pied d'appui (clip sur place)
            dt = T / n; vL = -(np.roll(p[:, tL, 0], -1) - np.roll(p[:, tL, 0], 1)) / (2 * dt); vR = -(np.roll(p[:, tR, 0], -1) - np.roll(p[:, tR, 0], 1)) / (2 * dt)
            v = np.concatenate([vL[(cL < 0.025) & (cL <= cR)], vR[(cR < 0.025) & (cR < cL)]]); speed = float(np.median(v)) / hip
        pel = (p[:, 0] - refp[0]) / hip
        if loop: pel[:, [0, 2]] -= pel[:, [0, 2]].mean(0)
        if kind == 'sol': clear = np.zeros_like(clear); settle(q, pel, sk)
        if 'assis' in kind.split(): pel, clear = sitfall(q, pel, sk); clear = clear * hip
        if 'couche' in kind.split(): settle(q, pel, sk)
        for opt in kind.split():
            if opt.startswith('buste:'): straighten(q, *map(float, opt[6:].split(',')))
            if opt.startswith('dos:'): upright(q, float(opt[4:]))
            if opt.startswith('jambes:'): legs(q, float(opt[7:]))
            if opt.startswith('bras:'): arms(q, dirs, *map(float, opt[5:].split(',')))
            if opt.startswith('balancier:'): swing(q, dirs, *map(float, opt[10:].split(',')))
        for opt in kind.split():
            if opt.startswith('pas:'):
                kl, ks, kb, rise, zmin = map(float, opt[4:].split(',')); pel, clear, v = steps(q, pel, clear / hip, sk, T / n, kl, ks, kb, rise, zmin); clear = clear * hip; speed = v / R[0, 1]
        wrists(q, dirs); hands(q, next((float(o[6:]) for o in kind.split() if o.startswith('paume:')), 0.0))
        q = np.where(q[..., 3:4] < 0, -q, q)
        out.append(dict(name=name, src=src, pack=pk, n=len(q), dur=round(T, 4), loop=loop, kind=kind, speed=round(speed, 4), q=q, pel=pel, clear=clear / hip))
        print(f'{name:11s} {src:22s} {len(q):3d} images  {T:.2f} s  vitesse {speed * (R[0, 1] if 'pas:' in kind else hip):.2f} m/s  garde max {clear.max():.3f}  bassin y {pel[:, 1].min():+.2f}..{pel[:, 1].max():+.2f}')
    by = {c['name']: c for c in out}; out.append(kick(by['idle'], by['poing'], sk, dirs))   # coup de pied (T19), écrit par code
    # Prise au sol à deux (T18) : écrite à la main dans prise.py, à partir de l'attente debout et de la pose allongée de « releve »
    prise.RAD = np.array(RAD); out += prise.build(sk, {c['name']: c for c in out})
    for c in out[-3:]: print(f"{c['name']:11s} {c['src']:22s} {c['n']:3d} images  bassin y {c['pel'][:, 1].min():+.2f}..{c['pel'][:, 1].max():+.2f}")
    return out, dirs

def pack(clips, dirs):
    blob = b''; meta = []
    for c in clips:
        f = np.concatenate([np.round(c['q'][..., :3] * 32767).reshape(c['n'], -1), np.round(np.clip(c['pel'], -1.6, 1.6) * 20000), np.round(np.clip(c['clear'], 0, 1.6)[:, None] * 20000)], 1).astype('<i2')
        meta.append(dict(name=c['name'], n=c['n'], dur=c['dur'], loop=c['loop'], speed=c['speed'], off=len(blob) // 2)); blob += f.tobytes()
    ts = ['// Fichier généré par tools/anim/retarget.py — ne pas modifier à la main.',
          '// Clips d\'animation : Quaternius, Universal Animation Library 1 et 2, licence CC0. Recalés sur le squelette de 22 os.',
          '// Par image : 22 rotations (x, y, z ; w ≥ 0 reconstruit) puis bassin (x, y, z) et garde au sol, en entiers 16 bits.',
          f'export const ANIM = {json.dumps(dict(stride=len(BONES) * 3 + 4, dirs=[dirs.get(b) for b in BONES], clips=meta, prise=prise.META), separators=(",", ":"))};',
          f"export const ANIM_BIN = '{base64.b64encode(blob).decode()}';", '']
    path = os.path.join(HERE, '../../client/src/anim-data.ts'); open(path, 'w').write('\n'.join(ts)); print('écrit', os.path.normpath(path), sum(len(t) for t in ts), 'octets')

if __name__ == '__main__':
    clips, dirs = build()
    if '--preview' in sys.argv:
        from preview import sheets; sheets(clips, dirs, sys.argv[sys.argv.index('--preview') + 1])
    if '--all' not in sys.argv: pack(clips, dirs)
