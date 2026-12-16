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

PACKS = {1: 'data/ual1/AnimationLibrary_Godot_Standard.glb', 2: 'data/ual2/UAL2_Standard.glb'}
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
# Nom de l'os source dans chaque pack (même squelette, deux conventions de nommage)
SRC = {1: ['DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-neck', 'DEF-head', 'DEF-shoulder.L', 'DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L',
           'DEF-shoulder.R', 'DEF-upper_arm.R', 'DEF-forearm.R', 'DEF-hand.R', 'DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', 'DEF-toe.L', 'DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R', 'DEF-toe.R'],
       2: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
           'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']}
# Clips embarqués : nom, pack, clip source, images par seconde, boucle, type ('loco' = cycle de pas recalé en phase)
CLIPS = [
    ('idle', 1, 'Idle_Loop', 12, True, 'bras:7,0,-12 buste:4,3 jambes:0.35'),
    ('idle_bras', 2, 'Idle_FoldArms_Loop', 12, True, 'buste:4,3 jambes:0.35'),
    ('idle_parle', 1, 'Idle_Talking_Loop', 12, True, 'buste:4,3 jambes:0.35'),
    ('marche', 1, 'Walk_Loop', 24, True, 'loco bras:7,-8,-14 buste:5,3'),
    ('course', 1, 'Sprint_Loop', 36, True, 'loco bras:20,-6,8 buste:18,6'),
    ('releve', 2, 'LayToIdle', 20, False, 'sol'),
    ('torpeur', 2, 'Zombie_Idle_Loop', 12, True, 'jambes:0.5'),
]
if '--all' in sys.argv:   # aperçu de clips candidats, non embarqués
    CLIPS += [('x_trot', 1, 'Jog_Fwd_Loop', 30, True, 'loco'), ('x_mort', 1, 'Death01', 20, False, 'sol'), ('x_recul', 2, 'Hit_Knockback', 20, False, ''), ('x_marche2', 1, 'Walk_Formal_Loop', 24, True, 'loco'), ('x_tel', 2, 'Idle_TalkingPhone_Loop', 12, True, ''), ('x_pousse', 1, 'Push_Loop', 12, True, '')]
HEAD_UP = 6.0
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

def hands(q):
    """Roulis des mains : une fois l'avant-bras de MakeHuman amené sur la pose en T, le dos de la main regarde 24° trop
    vers l'arrière (mesuré sur le maillage de base). On le corrige autour de l'axe de la main, la moitié portée par l'avant-bras."""
    for s, sg in (('l', -1), ('r', 1)):
        for nm, a in (('hand_' + s, 24.0), ('lowerarm_' + s, 12.0)):
            i = BONES.index(nm); q[:, i] = qmul(q[:, i], axq([0, 0, sg], -a))

def build():
    packs = {k: Glb(os.path.join(HERE, p)) for k, p in PACKS.items()}
    ref = {}
    for k, g in packs.items():
        idx = [g.names.index(n) for n in SRC[k]]; gr, gt = g.sample(None, np.array([0.0])); ref[k] = (idx, gr[0, idx], gt[0, idx])
    idx, rr, rt = ref[1]; hip = rt[0, 1]
    dirs = {b: (lambda d: (d / np.linalg.norm(d)).round(4).tolist())(toGame(rt[BONES.index(c)] - rt[BONES.index(b)])) for b, c in DIRS.items()}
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
        if kind == 'sol': clear = np.zeros_like(clear)
        for opt in kind.split():
            if opt.startswith('buste:'): straighten(q, *map(float, opt[6:].split(',')))
            if opt.startswith('jambes:'): legs(q, float(opt[7:]))
            if opt.startswith('bras:'): arms(q, dirs, *map(float, opt[5:].split(',')))
        hands(q)
        q = np.where(q[..., 3:4] < 0, -q, q)
        out.append(dict(name=name, src=src, pack=pk, n=len(q), dur=round(T, 4), loop=loop, kind=kind, speed=round(speed, 4), q=q, pel=pel, clear=clear / hip))
        print(f'{name:11s} {src:22s} {len(q):3d} images  {T:.2f} s  vitesse {speed * hip:.2f} m/s  garde max {clear.max():.3f}  bassin y {pel[:, 1].min():+.2f}..{pel[:, 1].max():+.2f}')
    return out, dirs

def pack(clips, dirs):
    blob = b''; meta = []
    for c in clips:
        f = np.concatenate([np.round(c['q'][..., :3] * 32767).reshape(c['n'], -1), np.round(np.clip(c['pel'], -1.6, 1.6) * 20000), np.round(np.clip(c['clear'], 0, 1.6)[:, None] * 20000)], 1).astype('<i2')
        meta.append(dict(name=c['name'], n=c['n'], dur=c['dur'], loop=c['loop'], speed=c['speed'], off=len(blob) // 2)); blob += f.tobytes()
    ts = ['// Fichier généré par tools/anim/retarget.py — ne pas modifier à la main.',
          '// Clips d\'animation : Quaternius, Universal Animation Library 1 et 2, licence CC0. Recalés sur le squelette de 22 os.',
          '// Par image : 22 rotations (x, y, z ; w ≥ 0 reconstruit) puis bassin (x, y, z) et garde au sol, en entiers 16 bits.',
          f'export const ANIM = {json.dumps(dict(stride=len(BONES) * 3 + 4, dirs=[dirs.get(b) for b in BONES], clips=meta), separators=(",", ":"))};',
          f"export const ANIM_BIN = '{base64.b64encode(blob).decode()}';", '']
    path = os.path.join(HERE, '../../client/src/anim-data.ts'); open(path, 'w').write('\n'.join(ts)); print('écrit', os.path.normpath(path), sum(len(t) for t in ts), 'octets')

if __name__ == '__main__':
    clips, dirs = build()
    if '--preview' in sys.argv:
        from preview import sheets; sheets(clips, dirs, sys.argv[sys.argv.index('--preview') + 1])
    if '--all' not in sys.argv: pack(clips, dirs)
