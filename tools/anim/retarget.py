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
import sys, os, json, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import blob as cblob   # tools/blob.py (T11)
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from glb import Glb, qmul, qinv, qrot, qnorm, qarc
from mesure import skeleton, corr
from scipy.spatial.transform import Rotation
import prise   # prise au sol à deux (T28, venue de main) : clips écrits à la main
import chute   # chute en avant et relevé depuis le ventre (T130) : clips écrits à la main

PACKS = {1: 'data/ual1/AnimationLibrary_Godot_Standard.glb', 2: 'data/ual2/UAL2_Standard.glb'}
BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
# Nom de l'os source dans chaque pack (même squelette, deux conventions de nommage)
SRC = {1: ['DEF-hips', 'DEF-spine.001', 'DEF-spine.002', 'DEF-spine.003', 'DEF-neck', 'DEF-head', 'DEF-shoulder.L', 'DEF-upper_arm.L', 'DEF-forearm.L', 'DEF-hand.L',
           'DEF-shoulder.R', 'DEF-upper_arm.R', 'DEF-forearm.R', 'DEF-hand.R', 'DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', 'DEF-toe.L', 'DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R', 'DEF-toe.R'],
       2: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
           'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']}
# Clips embarqués : nom, pack, clip source (ou montage 'Clip:t0-t1,t2-t3|Autre:t0-t1', en secondes), images par seconde, boucle, type ('loco' = cycle de pas recalé en phase)
# Options : 'loco' = cycle de pas recalé en phase ; 'sol' = part de la pose allongée ; buste:redressement,tête ; dos:fraction d'inclinaison gardée ; jambes:fraction gardée ;
# bras:adduction,balancier,coude (retouche du clip) ; paume:pronation ajoutée ; allure:marche|trot|course (tronc, tête et bras réécrits par demarche(), table ALLURES) ;
# sym : jambe droite = jambe gauche en miroir, une demi-foulée plus tard ;
# pas:levée,foulée,rebond,hauteur,écart (jambes reposées par cinématique inverse : fractions gardées du clip, mètres pour les deux derniers) ;
# pied:côté,ampleur (coup de pied de face écrit ici, voir kickleg : le pack n'en a pas) ; garde:degrés (poings en garde descendus sous le menton, voir guard)
CLIPS = [
    # Attentes (T73) : chaque ligne est un maintien écrit par posture() sur la respiration du clip source ; poignet : cassure permise (degrés)
    ('idle', 1, 'Idle_Loop', 12, True, 'buste:4,3 jambes:0.35 posture:neutre'),
    ('idle_bras', 2, 'Idle_FoldArms_Loop', 12, True, 'bras:0,-15,-12 buste:4,3 jambes:0.35 posture:croise'),
    ('idle_parle', 1, 'Idle_Talking_Loop', 12, True, 'buste:4,3 jambes:0.35 posture:parle'),
    ('pose_appui', 1, 'Idle_Loop', 6, True, 'buste:4,3 jambes:0.35 posture:appui'),
    ('pose_hanche', 1, 'Idle_Loop', 6, True, 'buste:4,3 jambes:0.35 posture:hanche poignet:80'),
    ('pose_hanches', 1, 'Idle_Loop', 6, True, 'buste:4,3 jambes:0.35 posture:hanches poignet:80'),
    ('pose_poche', 1, 'Idle_Loop', 6, True, 'buste:4,3 jambes:0.35 posture:poche poignet:80'),
    ('pose_dos', 1, 'Idle_Loop', 6, True, 'buste:4,3 jambes:0.35 posture:dos poignet:80'),
    ('pose_passe', 1, 'Idle_Loop', 2, True, 'buste:4,3 jambes:0.35 posture:passe'),
    # Marche et course (T77) : bassin, buste, tête et bras écrits par demarche() (table ALLURES) ; jambes par steps() (dernier nombre de pas: : pointe relevée à la pose du talon, degrés)
    ('marche', 1, 'Walk_Loop', 24, True, 'loco dos:0.25 allure:marche pas:0.7,1.0,0.6,0.0,0.085,14'),
    ('trot', 1, 'Sprint_Loop', 36, True, 'loco sym dos:0.2 allure:trot pas:0.5,0.54,0.5,0.09,0.1'),
    ('course', 1, 'Sprint_Loop', 36, True, 'loco sym dos:0.3 allure:course pas:0.85,0.82,0.6,0.09,0.105'),
    ('releve', 2, 'LayToIdle', 20, False, 'sol'),
    ('torpeur', 2, 'Zombie_Idle_Loop', 12, True, 'jambes:0.5 paume:-40'),
    # Coup de poing (T13) : direct et crochet de l'attaquant, réactions de la cible (secousse amplifiée). La chute (troisième coup, plaquage)
    # rejoue « releve » à l'envers dans le client : genoux qui cèdent, assis, roulé sur le dos, sans vol plané (Hit_Knockback retiré).
    ('direct', 1, 'Punch_Jab', 30, False, 'jambes:0.6 garde:18'),
    ('crochet', 1, 'Punch_Cross', 30, False, 'jambes:0.6 garde:18'),
    ('coup_tete', 1, 'Hit_Head', 30, False, 'ampli:1.6'),
    ('coup_buste', 1, 'Hit_Chest', 30, False, 'ampli:1.5'),
    # Plaquage (T14) : l'attaquant se fend bras en avant (saisie), descend sur un genou en accompagnant la cible au sol, puis se relève.
    # Clip monté : morceaux de deux clips du pack, raccords fondus (voir montage). La cible rejoue « releve » à l'envers.
    # Chute après un choc de voiture (T3) : projeté en arrière, il retombe sur le dos dans la pose d'où part « releve » (raccord sans saut).
    # Jambes et bras réécrits (vol) : le clip brut se lisait comme une cascade. Joué dans le client sur sa propre horloge pendant le vol ; le déplacement vient de la simulation (le clip ne recule que de 5 cm).
    ('chute', 2, 'Hit_Knockback', 30, False, 'vol'),
    ('plaquage', 1, 'Push_Loop:0.0-0.5|Fixing_Kneeling:0.3-1.0,4.0-5.2', 15, False, ''),
    # Coup de pied (T20) : le pack n'a pas de coup de pied. Le haut du corps vient de Punch_Enter (mise en garde, poings levés) ;
    # la jambe droite, le bassin et le buste sont écrits ici (kickleg) : genou levé, jambe qui se détend devant à hauteur de ventre, semelle en avant,
    # genou ramené, pied reposé à sa place ; garde descendue sous le menton (guard).
    ('coup_pied', 1, 'Punch_Enter', 30, False, 'jambes:0.5 pied:r,1.08 garde:30'),
    # Coups variés (T44) : crochet large, uppercut et coup au corps écrits ici sur la base du direct du bras arrière (le Melee_Hook du pack 2
    # frappe vers le sol, rejeté) ; le crochet part du bras avant (sur Punch_Jab), uppercut et coup au corps du bras arrière (Punch_Cross) (poing : trajet de la main par cinématique inverse, calé sur l'instant où le poing du clip est le plus loin) ; coup de pied
    # circulaire et coup de pied bas (kickleg, styles c et b). Réactions : tête qui part à gauche ou à droite, menton levé, buste plié, genou
    # qui cède (tourne, plie, jambe : courbes ajoutées sur les réactions du pack).
    ('crochet_large', 1, 'Punch_Jab', 30, False, 'jambes:0.6 garde:18 poing:l,crochet'),
    ('uppercut', 1, 'Punch_Cross', 30, False, 'jambes:0.6 garde:18 poing:r,upper'),
    ('coup_corps', 1, 'Punch_Cross', 30, False, 'jambes:0.6 garde:18 poing:r,corps'),
    ('pied_circulaire', 1, 'Punch_Enter', 30, False, 'jambes:0.5 pied:r,1.4,c garde:30'),
    ('pied_bas', 1, 'Punch_Enter', 30, False, 'jambes:0.5 pied:r,0.6,b garde:30'),
    ('tete_gauche', 1, 'Hit_Head', 30, False, 'ampli:1.1 tourne:62,24,0'),
    ('tete_droite', 1, 'Hit_Head', 30, False, 'ampli:1.1 tourne:-62,-24,0'),
    ('menton', 1, 'Hit_Head', 30, False, 'ampli:1.4 tourne:0,0,52'),
    ('plie', 1, 'Hit_Chest:0.0-0.3333|Idle_Loop:0.0-0.4', 30, False, 'ampli:1.2 plie:50'),
    ('jambe', 1, 'Hit_Chest:0.0-0.3333|Idle_Loop:0.0-0.4', 30, False, 'ampli:1.2 jambe:r,62'),
    # Concert (T24) : le pack n'a pas de boucle de public ni de chanteur au micro (Dance_Loop est une danse de scène). Base : l'attente
    # Idle_Loop (respiration), ramenée à une mesure de 4 temps à 120 battements par minute (BAR s) ; le geste est écrit ici (voir foule) :
    # balancement des hanches et rebond des genoux, mains qui frappent sur chaque temps, bras levés qui ondulent, et le chanteur aux deux
    # mains sur le pied de micro (deux mesures). Boucles calées sur le temps : le client les joue sur l'horloge de la musique.
    ('foule_balance', 1, 'Idle_Loop', 6, True, 'bras:7,0,-12 jambes:0.35 paume:-80 foule:balance'),
    ('foule_tape', 1, 'Idle_Loop', 8, True, 'jambes:0.35 foule:tape'),
    ('foule_bras', 1, 'Idle_Loop', 6, True, 'jambes:0.35 foule:bras'),
    ('chanteur', 1, 'Idle_Loop', 5, True, 'jambes:0.35 foule:chant'),
    # Geste du corps avec l'émoticône « danse » (T119, B14 et B28) : la boucle de danse du pack, telle quelle (une seconde), jouée sur place
    # par personnages/emote.ts. Le salut de « bonjour » est calculé là-bas : le pack n'a pas de clip de salut de la main.
    ('danse', 1, 'Dance_Loop', 15, True, ''),
]
BAR = 2.0   # s : une mesure de 4 temps à 120 battements par minute (client/src/audio.ts et shared/concert.ts : BPM)
if '--all' in sys.argv:   # aperçu de clips candidats, non embarqués
    CLIPS += [('x_trot', 1, 'Jog_Fwd_Loop', 30, True, 'loco dos:0.3 allure:trot pas:0.45,0.55,0.4,0.05,0.1'), ('x_marche2', 1, 'Walk_Formal_Loop', 24, True, 'loco')]
HEAD_UP = 6.0; HAND_ROLL = -20.0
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

def ampli(q, k):
    """Amplifie le mouvement d'un clip court par rapport à sa dernière image, la pose de repos (rotation relative de chaque os multipliée par k) :
    les réactions aux coups du pack sont de petites secousses, illisibles de loin sur un téléphone."""
    rel = qmul(qinv(q[-1:]), q); rel = rel * np.where(rel[..., 3:4] < 0, -1, 1)
    ang = 2 * np.arccos(np.clip(rel[..., 3:4], -1, 1)); nz = np.linalg.norm(rel[..., :3], axis=-1, keepdims=True)
    ax = np.where(nz > 1e-8, rel[..., :3] / np.maximum(nz, 1e-12), np.array([1.0, 0, 0])); h = ang * k / 2
    q[:] = qmul(q[-1:], np.concatenate([ax * np.sin(h), np.cos(h)], -1))

def nlerp(a, b, w):
    b = b * np.sign((a * b).sum(-1, keepdims=True)); return qnorm(a * (1 - w) + b * w)

def vol(q, knee_l=32.0, knee_r=20.0, arm=0.45):
    """Chute après un choc de voiture (T3, revue) : le clip Hit_Knockback se lit comme une acrobatie (genoux à la poitrine, coup de pied
    au-dessus de la tête, bras levés). Les jambes sont réécrites : de la pose debout de la première image à la pose allongée de la dernière,
    au rythme où le bassin bascule en arrière, avec retard (les pieds traînent sous le corps, hanches en avant), genoux un peu fléchis en vol,
    un peu plus à gauche qu'à droite ; les bras gardent une part du clip (ils battent) autour de ce même fondu. Dernière image inchangée :
    le relevé part toujours de la même pose allongée."""
    up = qrot(q[:, 0], np.array([0, 1.0, 0])); tl = np.arccos(np.clip(up[:, 1], -1, 1)); s = np.clip(np.maximum.accumulate(tl / tl[-1]), 0, 1)[:, None]
    lat = qrot(q[:, 0], np.array([0, 0, 1.0]))
    for sd, kd, ex in (('l', knee_l, 2.0), ('r', knee_r, 2.5)):
        sl = s ** ex
        for b in ('thigh_', 'calf_', 'foot_', 'ball_'):
            k = BONES.index(b + sd); q[:, k] = nlerp(np.broadcast_to(q[0, k], q[:, k].shape), np.broadcast_to(q[-1, k], q[:, k].shape), sl)
        bend = -kd * np.sin(np.pi * s[:, 0] ** 0.8) ** 0.6     # flexion du genou en vol, nulle debout et une fois couché
        pre(q, ['calf_' + sd, 'foot_' + sd, 'ball_' + sd], axq(lat, bend[:, None]))
    for sd in 'lr':
        for b in ARM(sd):
            k = BONES.index(b); base = nlerp(np.broadcast_to(q[0, k], q[:, k].shape), np.broadcast_to(q[-1, k], q[:, k].shape), s); q[:, k] = nlerp(base, q[:, k], arm * np.sin(np.pi * s))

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

# Démarche (T77), par allure. Bassin : lacet (la hanche du pied avant passe devant), bascule (la hanche de la jambe libre descend), déport vers la
# jambe d'appui (m). Buste : lacet à l'opposé du bassin, hochement à chaque pose du pied. Bras, comme un pendule accroché à l'épaule : de `arrière`
# à `avant` degrés, coude de l'un à l'autre, écart du coude, avant-bras rentré devant, écart ajouté quand la main passe la hanche (sinon elle traverse la cuisse) ; retards en fraction de foulée : l'épaule sur la jambe
# opposée, le coude sur l'épaule, le poignet sur le coude (la main traîne, de ± poignet degrés).
# lacet=None : le bassin et son déport restent ceux du clip (petite foulée et sprint : réécrits, le pied rasait le sol avant de se poser).
ALLURES = {
    'marche': dict(lacet=5.0, bascule=4.5, deport=0.026, buste=6.0, hoche=0.8, bras=(-21, 17, 9, 30, 10, 7, 3.5), retard=(0.03, 0.07, 0.07), poignet=9),
    'trot':   dict(lacet=None, buste=8.0, hoche=1.2, bras=(-44, 12, 80, 102, 13, 20, 0), retard=(0.02, 0.05, 0.05), poignet=7),
    'course': dict(lacet=None, buste=11.0, hoche=1.5, bras=(-56, 18, 74, 112, 14, 20, 0), retard=(0.02, 0.05, 0.05), poignet=6),
}
def demarche(q, dirs, style):
    """Haut du corps d'une allure, réécrit sur la foulée du clip (phase 0 : pied gauche le plus en avant). Le mannequin d'origine tourne les épaules
    avec les hanches, garde les bras devant le corps et coude, avant-bras et main bougent d'un bloc. Ici chaque os du tronc garde son
    inclinaison moyenne et reçoit lacet, roulis et hochement écrits ; la tête reste face à la route ; les bras pendent dans un repère vertical.
    Renvoie le déport latéral du bassin (m), que steps() applique sans déplacer les pieds."""
    o = ALLURES[style]; n = len(q); i = BONES.index; ph = 2 * np.pi * np.arange(n) / n; X, Y, Z = np.eye(3); col = lambda a: np.asarray(a, float).reshape(n, 1)
    def moyenne(b):
        a = q[:, i(b)]; return qnorm((a * np.sign((a * a[:1]).sum(-1, keepdims=True))).mean(0))
    rot = lambda lacet, roulis, tangage: qmul(axq(np.tile(Y, (n, 1)), col(lacet)), qmul(axq(np.tile(X, (n, 1)), col(roulis)), axq(np.tile(Z, (n, 1)), col(tangage))))
    ecrit = o['lacet'] is not None; by = -o['lacet'] * np.cos(ph) if ecrit else np.zeros(n); br = o['bascule'] * np.sin(ph + 0.3) if ecrit else np.zeros(n)
    cy = o['buste'] * np.cos(ph - 0.2); cr = -0.45 * br; hoche = -o['hoche'] * np.cos(2 * ph - 0.6); zero = np.zeros(n)
    m = {b: moyenne(b) for b in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r')}
    for b, k in ((('pelvis', 0.0),) if ecrit else ()) + (('spine_01', 0.3), ('spine_02', 0.65), ('spine_03', 1.0), ('clavicle_l', 1.0), ('clavicle_r', 1.0)):
        q[:, i(b)] = qmul(rot(by * (1 - k) + cy * k, br * (1 - k) + cr * k, hoche * k), m[b])
    q[:, i('neck_01')] = qmul(rot(cy * 0.45, cr * 0.4, hoche * 0.3), m['neck_01']); q[:, i('head')] = qmul(rot(cy * 0.12, zero, zero), m['head'])
    f = unit(qrot(q[:, i('spine_03')], X) * [1, 0, 1]); up = np.tile(Y, (n, 1)); lat = np.cross(f, up)
    back, front, flex_b, flex_f, out, inward, passe = o['bras']; rs, re, rw = o['retard']
    for s, ss in (('l', -1), ('r', 1)):
        iu, il, ih = (i(b + s) for b in ('upperarm_', 'lowerarm_', 'hand_')); psi = ph + (np.pi if s == 'l' else 0)   # le bras droit est devant quand le pied gauche l'est
        u = lambda lag: col((1 + np.cos(psi - 2 * np.pi * lag)) / 2)
        th = np.radians(back + (front - back) * u(rs)); fl = np.radians(flex_b + (flex_f - flex_b) * u(rs + re)); al = np.radians(out + passe * np.sin(np.pi * u(rs)) ** 2); be = np.radians(inward) * u(rs + re) ** 2
        du = f * np.sin(th) * np.cos(al) - up * np.cos(th) * np.cos(al) + lat * ss * np.sin(al)
        df = f * np.sin(th + fl) * np.cos(be) - up * np.cos(th + fl) * np.cos(be) - lat * ss * np.sin(be)
        q[:, iu] = frameq(np.array(dirs['upperarm_' + s]), X, du, df); q[:, il] = frameq(np.array(dirs['lowerarm_' + s]), X, df, -du)
        q[:, ih] = qmul(axq(lat, col(o['poignet'] * np.sin(psi - 2 * np.pi * (rs + re + rw)))), q[:, il])
    return -o['deport'] * np.sin(ph - 0.2) if ecrit else None

def mirror(q):
    """Symétrique d'une rotation par rapport au plan sagittal (z → −z) : (x, y, z, w) → (−x, −y, z, w)."""
    return q * np.array([-1.0, -1.0, 1.0, 1.0])

def steps(q, pel, clear, sk, dt, lift, stride, bounce, rise, zmin, talon=0.0, sym=False, dz=None):
    """Jambes reposées par cinématique inverse sur le squelette de référence (profil 0). On garde du clip la trajectoire des chevilles
    et on en retouche : la levée du pied (lift), la longueur du pas (stride), le rebond du bassin (bounce) et sa hauteur (rise, m),
    l'écart minimal des chevilles à l'axe (zmin, m). Avec sym, la jambe droite rejoue la gauche en miroir une demi-foulée plus tard (B27 :
    au sprint, le pied droit du clip arrivait sur la pointe en rasant le sol talon à 2 cm, et glissait). Le genou est placé dans le plan hanche-cheville tourné vers l'avant :
    il reste au-dessus du pied. Le pied posé recule à vitesse constante (la même pour les deux pieds) : c'est la vitesse naturelle
    du clip, et à cette cadence le pied ne glisse pas. Renvoie le bassin, la garde au sol et la vitesse naturelle (m/s du profil 0)."""
    B, par, R, C = sk; hipH = R[0, 1]; i = B.index; n = len(q)
    if sym:
        for s in ('thigh_', 'calf_', 'foot_', 'ball_'): q[:, B.index(s + 'r')] = mirror(np.roll(q[:, B.index(s + 'l')], -(n // 2), 0))
    P, Q = fkN(q, pel, sk)
    low = lambda P_: np.min([P_[:, i(b), 1] - R[i(b), 1] for b in ('foot_l', 'ball_l', 'foot_r', 'ball_r')], 0)
    P[:, :, 1] -= (low(P) - clear * hipH)[:, None]
    p0 = P[:, 0].copy(); p1 = p0.copy(); p1[:, 1] = p0[:, 1].mean() + rise + bounce * (p0[:, 1] - p0[:, 1].mean())
    if dz is not None: p1[:, 2] = p0[:, 2].mean() + dz   # déport écrit par demarche() : les chevilles visées, elles, ne bougent pas
    side = []
    for s, sg in (('l', -1), ('r', 1)):
        ia, ib = i('foot_' + s), i('ball_' + s); ca, cb = (P[:, ia, 1] - R[ia, 1]) * lift, (P[:, ib, 1] - R[ib, 1]) * lift; cs = np.minimum(ca, cb); A = P[:, ia].copy()
        A[:, 1] += (1 - 1 / lift) * cs; A[:, 0] = p0[:, 0] + stride * (A[:, 0] - p0[:, 0]); A[:, 2] = sg * np.maximum(sg * A[:, 2], zmin)
        px = np.where(cb <= ca, A[:, 0] + (P[:, ib, 0] - P[:, ia, 0]), A[:, 0])                       # point d'appui : avant du pied ou talon, le plus bas des deux
        px1 = np.where(cb <= ca, np.roll(A[:, 0] + (P[:, ib, 0] - P[:, ia, 0]), -1), np.roll(A[:, 0], -1))   # le même point à l'image suivante
        side.append([s, sg, cs, A, px1 - px])
    if sym:   # cibles du pied droit : celles du gauche une demi-foulée plus tard, en miroir, rapportées à la hanche (en plan)
        h = -(n // 2); Hl, Hr = P[:, i('thigh_l')], P[:, i('thigh_r')]; d = np.roll(side[0][3] - Hl, h, 0); d[:, 2] = -d[:, 2]; A = Hr + d; A[:, 1] = np.roll(side[0][3][:, 1], h)   # hauteur : celle du pied gauche (le sol)
        D = A[:, 0] - np.roll(side[0][3][:, 0], h); side[1][2:] = [np.roll(side[0][2], h), A, np.roll(side[0][4], h) + np.roll(D, -1) - D]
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
        Qf = qnorm(loc * (1 - w) + wor * w)
        if talon:   # pose par le talon (T77) : la pointe est relevée quand le pied arrive au sol, puis se rabat en deux images
            on = cs < 0.02; wt = np.zeros(n)
            for k0 in np.flatnonzero(on & ~np.roll(on, 1)):
                for d, a in ((-2, 0.45), (-1, 1.0), (0, 0.8), (1, 0.3)): wt[(k0 + d) % n] = max(wt[(k0 + d) % n], a)
            Qf = qmul(axq(np.tile([0, 0, 1.0], (n, 1)), (talon * wt)[:, None]), Qf)
        Qb = qmul(Qf, qmul(qinv(Q[:, ia]), Q[:, ib]))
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

# Coup de pied de face, poussé (T20, revue) : clés (fraction du clip ; flexion de hanche, flexion du genou, buste en arrière, en degrés ;
# bassin poussé vers l'avant, en mètres), interpolées sans dépassement. La jambe est écrite en entier dans le plan du corps (elle ne garde rien
# du clip, dont la garde tourne les hanches) : cuisse au-dessus de l'horizontale et jambe tendue au contact, semelle vers la cible, pied à hauteur
# de ventre (≈ 1 m) ; les hanches poussent vers l'avant et la jambe d'appui s'incline pour que son pied reste en place.
# Contact jambe tendue vers 0,36 du clip (0,31 s à vitesse 1 : KICK_IMPACT = 0,3 s dans shared/kick.ts), à KICK_HOLD = 1,1 m de la cible.
KICK = np.array([[0.00, 0, 0, 0, 0], [0.20, 96, 112, 6, 0.03], [0.36, 102, 6, 18, 0.11], [0.48, 98, 14, 16, 0.10], [0.64, 72, 104, 8, 0.04],
                 [0.86, 4, 10, 1, 0.0], [1.00, 0, 0, 0, 0]])
def kickleg(q, pel, side, k=1.0, hip_h=1.0, style=''):
    """Écrit le coup de pied de face : la jambe qui frappe tourne autour de l'axe latéral du corps (z du jeu : le clip regarde +x), cuisse
    puis jambe (flexion du genou) ; le pied suit la jambe, semelle vers l'avant quand elle est tendue. Ce qui est écrit remplace la jambe du
    clip, fondu au début et à la fin. Le buste part en arrière pour l'équilibre (tête droite) et le bassin avance ; la jambe d'appui s'incline
    d'autant, pied à plat et sur place. Entrée et retour se font dans le plan du corps : les jambes ne se croisent jamais."""
    from scipy.interpolate import PchipInterpolator
    n = len(q); u = np.arange(n) / (n - 1); hip, knee, lean, fwd = (PchipInterpolator(KICK[:, 0], KICK[:, j] * (k if j < 4 else 1))(u)[:, None] for j in (1, 2, 3, 4))
    Z = np.tile([0, 0, 1.0], (n, 1)); w = (sst(0.0, 0.12, u) * (1 - sst(0.88, 1.0, u)))[:, None]
    L = ['thigh_' + side, 'calf_' + side, 'foot_' + side, 'ball_' + side]
    for nm, a in zip(L, (hip, hip - knee, hip - knee, hip - knee)):
        i = BONES.index(nm); q[:, i] = nlerp(q[:, i], axq(Z, a), w)
    if style:
        # T44 : circulaire (c) : la jambe s'ouvre sur le côté (rotation autour de l'axe avant), le bassin tourne vers l'intérieur et le buste
        # s'écarte de la jambe ; bas (b) : même jambe plus basse, tibia qui vient de biais vers l'intérieur, à hauteur de cuisse.
        sg = 1 if side == 'r' else -1; X = np.tile([1.0, 0, 0], (n, 1)); Y = np.tile([0, 1.0, 0], (n, 1)); e = (w * sst(0.1, 0.36, u)[:, None])
        ab, yaw, side_lean = (56, 42, 22) if style == 'c' else (22, 26, 6)
        pre(q, L, axq(X, sg * ab * e)); pre(q, ['pelvis', 'thigh_l', 'thigh_r'], axq(Y, sg * yaw * e))
        pre(q, ['spine_02'], axq(X, -sg * side_lean * e)); pre(q, ['neck_01'], axq(X, sg * side_lean * 0.8 * e))
    st = 'l' if side == 'r' else 'r'; tilt = -np.degrees(np.arcsin(np.clip(fwd / 0.86, -1, 1)))
    pre(q, ['thigh_' + st, 'calf_' + st], axq(Z, tilt)); pel[:, 0] += fwd[:, 0] / hip_h
    lat = qrot(q[:, 0], Z); lat[:, 1] = 0; lat = unit(lat)
    pre(q, ['spine_01'], axq(lat, lean / 3)); pre(q, ['spine_02'], axq(lat, lean * 2 / 3)); pre(q, ['neck_01'], axq(lat, lean / 2))
    pre(q, ['spine_03', 'clavicle_l', 'clavicle_r'] + ARM('l') + ARM('r'), axq(lat, lean))

def guard(q, pel, sk, deg):
    """Garde plus basse (revue T20) : dans les clips du pack, les poings en garde montent devant la bouche ou le front, ce qui se lit comme une
    main au visage. Chaque bras en garde (poing devant l'épaule, au-dessus d'elle, coude plié) tourne d'un bloc autour de l'épaule, vers le bas,
    de `deg` degrés : le poing descend à hauteur de menton ou de poitrine et s'écarte du visage. Un bras qui frappe (poing loin devant) ou qui pend
    n'est pas touché ; entre les deux, l'effet est fondu."""
    i = BONES.index; P, _ = fkN(q, pel, sk); ch = q[:, i('spine_03')]; fwd = qrot(ch, np.array([1.0, 0, 0])); up = qrot(ch, np.array([0, 1.0, 0])); lat = qrot(ch, np.array([0, 0, 1.0]))
    for s in 'lr':
        sh, ha, el = P[:, i('upperarm_' + s)], P[:, i('hand_' + s)], P[:, i('lowerarm_' + s)]; fist = ha + (ha - el) * 0.4; d = fist - sh
        w = (1 - sst(0.42, 0.62, (d * fwd).sum(-1))) * sst(-0.12, 0.02, (d * up).sum(-1))
        pre(q, ARM(s), axq(lat, -deg * w[:, None]))
def upper(q, axis, deg):
    """Tourne tout le haut du corps (deg : un angle par image) autour de axis, réparti sur la colonne comme dans straighten."""
    a = np.broadcast_to(np.asarray(deg, float).reshape(-1, 1), (len(q), 1))
    pre(q, ['spine_01'], axq(axis, a / 3)); pre(q, ['spine_02'], axq(axis, a * 2 / 3))
    pre(q, ['spine_03', 'neck_01', 'head', 'clavicle_l', 'clavicle_r'] + ARM('l') + ARM('r'), axq(axis, a))

def bump(T, n, t_pk, t_hold, t_end):
    """Courbe 0 → 1 → 0 en secondes sur un clip de durée T : monte jusqu'à t_pk, tient jusqu'à t_hold, retombe à t_end."""
    t = np.arange(n) / max(1, n - 1) * T; return sst(0, t_pk, t) * (1 - sst(t_hold, t_end, t))
def tourne(q, T, yaw, roll, pitch):
    """Réaction à un coup à la tête (T44) : la tête et le cou partent d'un côté (yaw, roll, degrés) ou en arrière (pitch > 0), vite, puis reviennent."""
    n = len(q); b = bump(T, n, 0.09, 0.16, T * 0.95)[:, None]; Y = np.tile([0, 1.0, 0], (n, 1)); X = np.tile([1.0, 0, 0], (n, 1)); Z = np.tile([0, 0, 1.0], (n, 1))
    r = qmul(axq(Y, yaw * b), qmul(axq(X, roll * b), axq(Z, pitch * b)))
    if pitch: upper(q, np.tile([0, 0, -1.0], (n, 1)), -0.35 * pitch * b[:, 0])   # menton : le buste se cambre aussi
    for nm, f in (('spine_02', 0.15), ('spine_03', 0.25), ('neck_01', 0.4), ('head', 0.3)):
        rr = qmul(axq(Y, yaw * b * f), qmul(axq(X, roll * b * f), axq(Z, pitch * b * f))); pre(q, [nm] + (['clavicle_l', 'clavicle_r'] + ARM('l') + ARM('r') if nm == 'spine_03' else []) + (['head'] if nm == 'neck_01' else []), rr)
def plie(q, T, deg):
    """Coup au ventre (T44) : le buste se plie en avant (deg), tête un peu relevée, puis se redresse."""
    n = len(q); b = bump(T, n, 0.12, 0.38, T * 0.98); upper(q, np.tile([0, 0, -1.0], (n, 1)), deg * b)
    pre(q, ['head'], axq(np.tile([0, 0, 1.0], (n, 1)), deg * 0.45 * b[:, None]))
def jambe(q, pel, T, side, deg):
    """Coup de pied bas reçu (T44) : le genou de la jambe touchée cède (deg), cuisse un peu en avant, bassin qui descend d'autant, buste
    qui se penche vers elle ; puis tout revient. L'autre jambe plie un peu pour garder les deux pieds au sol."""
    n = len(q); b = bump(T, n, 0.1, 0.34, T * 0.98)[:, None]; Z = np.tile([0, 0, 1.0], (n, 1)); X = np.tile([1.0, 0, 0], (n, 1)); sg = 1 if side == 'r' else -1
    o = 'l' if side == 'r' else 'r'
    pre(q, ['thigh_' + side], axq(Z, deg * 0.45 * b)); pre(q, ['calf_' + side, 'foot_' + side, 'ball_' + side], axq(Z, -deg * b))
    pre(q, ['foot_' + side, 'ball_' + side], axq(Z, deg * 0.55 * b))
    pre(q, ['thigh_' + o], axq(Z, deg * 0.18 * b)); pre(q, ['calf_' + o, 'foot_' + o, 'ball_' + o], axq(Z, -deg * 0.36 * b)); pre(q, ['foot_' + o, 'ball_' + o], axq(Z, deg * 0.18 * b))
    pel[:, 1] -= 0.075 * b[:, 0] * deg / 48; upper(q, X, sg * 16 * b[:, 0]); upper(q, np.tile([0, 0, -1.0], (n, 1)), 14 * b[:, 0])
def crouch(q, pel, deg):
    """Les deux genoux fléchissent de deg (un angle par image, négatif : jambes tendues) ; le bassin descend d'autant, pieds à plat et sur place."""
    n = len(q); a = np.asarray(deg, float).reshape(-1, 1); Z = np.tile([0, 0, 1.0], (n, 1))
    for sd in 'lr':
        pre(q, ['thigh_' + sd], axq(Z, a)); pre(q, ['calf_' + sd, 'foot_' + sd, 'ball_' + sd], axq(Z, -2 * a)); pre(q, ['foot_' + sd, 'ball_' + sd], axq(Z, a))
    pel[:, 1] -= 0.95 * (1 - np.cos(np.radians(a[:, 0])))
def poing(q, pel, sk, dirs, s, style):
    """Coups variés (T44), écrits sur le direct du bras arrière (Punch_Cross) : la main suit un trajet donné dans le repère du corps (le clip
    regarde +x), calé sur l'instant où le poing du clip est le plus loin de l'épaule (pk), puis revient en garde ; au début et à la fin, elle suit le clip (fondu).
    crochet : la main s'écarte sur le côté puis balaie vers l'axe à hauteur de tête, coude levé, buste qui tourne ; uppercut : la main descend à hauteur de ceinture puis monte devant, coude bas, jusqu'au menton de la cible ; corps : le buste se penche
    en avant et sur le côté, le poing part à hauteur de ventre, coude écarté."""
    from scipy.interpolate import PchipInterpolator
    i = BONES.index; n = len(q); u = np.arange(n) / (n - 1)
    P, _ = fkN(q, pel, sk); ext = np.linalg.norm(P[:, i('hand_' + s)] - P[:, i('upperarm_' + s)], axis=-1); pk = u[int(np.argmax(ext))]
    mid = -np.sign(P[0, i('upperarm_' + s), 2])                       # vers l'axe du corps, en z
    w = sst(0.0, 0.45 * pk, u) * (1 - sst(0.88, 1.0, u))
    if style == 'corps':
        lean = 16 * sst(0.2 * pk, pk, u) * (1 - sst(pk + 0.05, pk + 0.55 * (1 - pk), u))
        upper(q, np.tile([0, 0, -1.0], (n, 1)), lean); upper(q, np.tile([1.0, 0, 0], (n, 1)), -mid * 8 * lean / 16)
        keys = [(0.35 * pk, 0.16, -0.22, 0.04), (pk, 0.50, -0.36, 0.14)]; pole = np.array([0.0, -0.55, -mid])
    elif style == 'crochet':
        tw = PchipInterpolator([0, 0.4 * pk, pk, pk + 0.55 * (1 - pk), 1], [0, -16, 40, 0, 0])(u); upper(q, np.tile([0, 1.0, 0], (n, 1)), -mid * tw)
        keys = [(0.3 * pk, 0.04, 0.04, -0.34), (0.7 * pk, 0.28, 0.10, -0.32), (pk, 0.42, 0.08, 0.30)]; pole = np.array([0.0, 0.85, -mid])
    else:   # uppercut : le buste plonge un peu avec la main puis se redresse en arrière quand le poing monte
        lean = PchipInterpolator([0, 0.42 * pk, pk, pk + 0.5 * (1 - pk), 1], [0, 14, -14, 0, 0])(u); upper(q, np.tile([0, 0, -1.0], (n, 1)), lean)
        tw = PchipInterpolator([0, 0.42 * pk, pk, pk + 0.5 * (1 - pk), 1], [0, -8, 20, 0, 0])(u); upper(q, np.tile([0, 1.0, 0], (n, 1)), -mid * tw)
        knee = PchipInterpolator([0, 0.42 * pk, pk, pk + 0.5 * (1 - pk), 1], [0, 26, -2, 0, 0])(u); crouch(q, pel, knee)
        keys = [(0.42 * pk, 0.08, -0.44, 0.02), (pk, 0.30, 0.04, 0.12)]; pole = np.array([0.35, -1.0, -mid * 0.35])
    P, _ = fkN(q, pel, sk); S = P[:, i('upperarm_' + s)]; H = P[:, i('hand_' + s)]
    # après le coup, la main revient en garde par le chemin le plus court (le direct du clip, lui, resterait tendu devant)
    ku = np.array([k[0] for k in keys] + [0.9]); off = np.array([[k[1], k[2], mid * k[3]] for k in keys] + [H[-1] - S[-1]])
    tgt = S + np.stack([PchipInterpolator(ku, off[:, j], extrapolate=False)(np.clip(u, ku[0], ku[-1])) for j in range(3)], -1)
    pre_w = sst(0, ku[0], u)[:, None]; tgt = np.where(u[:, None] < ku[0], H + (S + off[0] - H) * pre_w, tgt)
    reach(q, pel, sk, dirs, s, H + (tgt - H) * w[:, None], pole)

def reach(q, pel, sk, dirs, s, target, pole):
    """Bras posé par cinématique inverse (deux os, squelette du profil 0) : la main (poignet) va en target (repère du jeu, une position par
    image), le coude part du côté de pole (direction). La main prolonge l'avant-bras ; wrists et hands règlent ensuite poignet et paume."""
    B, par, R, C = sk; i = B.index; P, _ = fkN(q, pel, sk); X = np.array([1.0, 0, 0])
    iu, il, ih = i('upperarm_' + s), i('lowerarm_' + s), i('hand_' + s); S = P[:, iu]
    L1 = np.linalg.norm(R[il] - R[iu]); L2 = np.linalg.norm(R[ih] - R[il])
    v = target - S; d = np.clip(np.linalg.norm(v, axis=-1, keepdims=True), abs(L1 - L2) + 0.01, 0.995 * (L1 + L2)); nv = unit(v)
    a = (L1 ** 2 - L2 ** 2 + d ** 2) / (2 * d); h = np.sqrt(np.maximum(L1 ** 2 - a ** 2, 0))
    pp = unit(pole - (pole * nv).sum(-1, keepdims=True) * nv); E = S + nv * a + pp * h; W = S + nv * d
    du, df = E - S, W - E
    q[:, iu] = frameq(np.array(dirs['upperarm_' + s]), X, du, df)
    q[:, il] = frameq(np.array(dirs['lowerarm_' + s]), X, df, -du); q[:, ih] = q[:, il]

def foule(q, pel, sk, dirs, style):
    """Gestes du concert (T24), écrits sur une base d'attente, sur une mesure (u : 0 → 1, quatre temps) ; le chanteur sur deux.
    balance : les hanches vont d'un côté à l'autre en deux temps (jambes inclinées, pieds en place), le buste en sens contraire, petit rebond
    des genoux et hochement de tête sur chaque temps. tape : la même chose plus doux, mains qui se rejoignent devant la poitrine sur chaque temps.
    bras : bras levés en V au-dessus de la tête, qui ondulent avec le corps et poussent vers le haut sur chaque temps.
    chant : les deux mains sur le pied de micro devant le menton, la tête penchée vers le micro, balancement lent ; la main gauche s'ouvre vers
    le public sur la deuxième mesure."""
    B, par, R, C = sk; i = B.index; n = len(q); bars = 2 if style == 'chant' else 1; u = np.arange(n) / n * bars
    beat = (1 - np.cos(2 * np.pi * 4 * u)) / 2                           # 0 sur le temps, 1 entre deux temps
    on = ((1 + np.cos(2 * np.pi * 4 * u)) / 2) ** 3                      # 1 sur le temps, bref
    X, Y, Z = (np.tile(v, (n, 1)) for v in (np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0])))
    sway = {'balance': 0.06, 'tape': 0.025, 'bras': 0.04, 'chant': 0.02}[style] * np.sin(2 * np.pi * 2 * u / (2 if style == 'chant' else 1))   # hauteurs de hanche
    knee = {'balance': 7.0, 'tape': 5.0, 'bras': 6.0, 'chant': 3.0}[style] * (1 - beat)    # degrés : genoux pliés sur le temps
    hip = R[0, 1]; leg = 0.95 * hip
    pel[:, 2] += sway; tilt = np.degrees(np.arcsin(np.clip(sway * hip / leg, -1, 1)))
    pre(q, ['thigh_l', 'thigh_r', 'calf_l', 'calf_r'], axq(X, tilt[:, None]))
    pre(q, ['thigh_l', 'thigh_r'], axq(Z, knee[:, None])); pre(q, ['calf_l', 'calf_r'], axq(Z, -knee[:, None]))
    upper(q, X, -tilt * (2.2 if style != 'chant' else 1.2))               # le buste penche à l'opposé des hanches
    nod = {'balance': 7.0, 'tape': 5.0, 'bras': 4.0, 'chant': 5.0}[style] * on
    pre(q, ['head'], axq(Z, -nod[:, None])); pre(q, ['neck_01'], axq(Z, -nod[:, None] / 2))
    if style == 'chant': upper(q, Z, -np.full(n, 7.0))                  # penché vers le micro
    P, _ = fkN(q, pel, sk); ch = q[:, i('spine_03')]; f, up, lat = qrot(ch, X), qrot(ch, Y), qrot(ch, Z)
    if style == 'balance': return
    M = (P[:, i('upperarm_l')] + P[:, i('upperarm_r')]) / 2
    for s, sg in (('l', -1), ('r', 1)):
        S = P[:, i('upperarm_' + s)]
        if style == 'tape':
            gap = 0.02 + 0.13 * (1 - on)[:, None]                          # demi-écart des mains (m)
            T = M + f * 0.33 - up * (0.04 - 0.02 * beat[:, None]) + lat * sg * gap
            reach(q, pel, sk, dirs, s, T, -up * 0.8 + lat * sg * 0.35 - f * 0.1)
        elif style == 'bras':
            T = S + up * (0.5 + 0.05 * (1 - beat[:, None])) + f * 0.1 + lat * (sg * 0.2 + 0.12 * np.sin(2 * np.pi * 2 * u)[:, None])
            reach(q, pel, sk, dirs, s, T, lat * sg * 1.0 - f * 0.4)
        else:
            Nk = P[:, i('neck_01')]
            open_ = (sst(0.55, 0.7, u) * (1 - sst(0.9, 1.0, u)))[:, None] if s == 'l' else np.zeros((n, 1))
            T = Nk + f * 0.21 + up * (0.05 - 0.035 * (s == 'l')) + lat * sg * 0.03   # sur le micro, devant le menton
            T2 = S + f * 0.32 + lat * sg * 0.28 - up * 0.12
            reach(q, pel, sk, dirs, s, T * (1 - open_) + T2 * open_, -up * 0.5 + lat * sg * 0.9)

# Maintiens à l'arrêt (T73). Les attentes du pack tiennent tout le monde dans la même garde : pieds écartés, bras décollés du corps.
# Chaque maintien est écrit ici sur la respiration d'une attente du pack :
# appui : jambe qui porte ; dep : déport du bassin vers elle (m) ; bascule : hanche libre abaissée (°) ; epaules : épaules penchées à l'opposé (°) ;
# lacet : hanche libre avancée (°) ;
# bras : (gauche, droit) parmi pend (le long du corps, coude souple, paume vers la cuisse), pend2 (un peu plus plié, main devant la cuisse),
# hanche (main sur la hanche, coude sorti), poche (main dans la poche), dos (mains dans le dos), clip (bras du clip source, gardés).
POSTURES = {
    'neutre':  dict(appui='l', dep=0.012, bascule=1.0, epaules=1.0, lacet=0.0, bras=('pend', 'pend')),
    'appui':   dict(appui='l', dep=0.05, bascule=5.5, epaules=4.5, lacet=5.0, bras=('pend', 'pend2')),
    'hanche':  dict(appui='l', dep=0.055, bascule=6.0, epaules=5.0, lacet=4.0, bras=('hanche', 'pend')),
    'hanches': dict(appui='r', dep=0.035, bascule=4.0, epaules=3.0, lacet=2.0, bras=('hanche', 'hanche')),
    'poche':   dict(appui='l', dep=0.045, bascule=5.0, epaules=4.0, lacet=4.0, bras=('pend', 'poche')),
    'dos':     dict(appui='r', dep=0.022, bascule=2.5, epaules=2.0, lacet=0.0, bras=('dos', 'dos')),
    'croise':  dict(appui='r', dep=0.045, bascule=5.0, epaules=3.5, lacet=3.0, bras=('clip', 'clip')),
    # passage : bras écartés du corps, par où passent les changements de maintien pour que les mains contournent les hanches et le buste
    'passe':   dict(appui='l', dep=0.0, bascule=0.0, epaules=0.0, lacet=0.0, bras=('passe', 'passe')),
    'parle':   dict(appui='l', dep=0.03, bascule=3.5, epaules=2.5, lacet=3.0, bras=('clip', 'clip')),
}
# Bras qui pend : bras vers l'avant, écart, flexion du coude, avant-bras rentré (degrés, par rapport à la verticale)
# Pieds : les mêmes dans tous les maintiens et dans leur miroir (demi-écart des chevilles en m, ouverture en degrés), pour que passer de l'un
# à l'autre ne déplace aucun pied : seuls le bassin, les genoux et le haut du corps bougent.
ECART = 0.105; OUVERT = 9.0
PEND = {'pend': (-3.0, 6.5, 14.0, 3.0), 'pend2': (1.0, 6.0, 21.0, 7.0), 'passe': (-10.0, 32.0, 10.0, 0.0)}
def posture(q, pel, sk, dirs, style):
    """Maintien debout : le poids passe sur une jambe (bassin déporté et basculé, épaules à l'opposé, tête droite), la jambe libre plie,
    les deux pieds restent à plat à leur place (jambes par cinématique inverse, squelette du profil 0), les bras sont posés selon POSTURES."""
    B, par, R, C = sk; i = B.index; hip = R[0, 1]; o = POSTURES[style]; sg = -1 if o['appui'] == 'l' else 1
    X, Y, Z = np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0])
    LEG = [b + s for s in 'lr' for b in ('thigh_', 'calf_', 'foot_', 'ball_')]; HAUT = [b for b in BONES if b not in LEG]
    P, _ = fkN(q, pel, sk); cx = (P[:, i('foot_l'), 0] + P[:, i('foot_r'), 0]).mean() / 2; A = {}
    for s, ss in (('l', -1), ('r', 1)):   # chevilles : immobiles, resserrées ; pieds à plat, un peu ouverts
        a = P[:, i('foot_' + s)].copy(); a[:, 0] = cx; a[:, 1] = R[i('foot_' + s), 1]; a[:, 2] = ss * ECART; A[s] = a
        q[:, i('foot_' + s)] = axq(Y, -ss * OUVERT); q[:, i('ball_' + s)] = axq(Y, -ss * OUVERT)
    pel[:, 2] += sg * o['dep'] / hip
    pre(q, HAUT, qmul(axq(Y, -sg * o['lacet']), axq(X, -sg * o['bascule'])))
    n = len(q); upper(q, np.tile(X, (n, 1)), np.full(n, sg * (o['bascule'] + o['epaules']))); upper(q, np.tile(Y, (n, 1)), np.full(n, sg * o['lacet'] * 0.8))
    pre(q, ['neck_01', 'head'], axq(X, -sg * o['epaules'] * 0.6))
    # hauteur du bassin : la jambe d'appui presque tendue
    L1 = np.linalg.norm(R[i('calf_l')] - R[i('thigh_l')]); L2 = np.linalg.norm(R[i('foot_l')] - R[i('calf_l')]); LM = 0.9985 * (L1 + L2)
    P, _ = fkN(q, pel, sk); sa = 'l' if sg < 0 else 'r'; H = P[:, i('thigh_' + sa)]; hz = np.hypot(A[sa][:, 0] - H[:, 0], A[sa][:, 2] - H[:, 2])
    pel[:, 1] += (A[sa][:, 1] + np.sqrt(LM ** 2 - hz ** 2) - H[:, 1]).mean() / hip
    P, Q = fkN(q, pel, sk)
    for s, ss in (('l', -1), ('r', 1)):
        it, ic, ia = (i(b + s) for b in ('thigh_', 'calf_', 'foot_')); H = P[:, it]
        vv = A[s] - H; d = np.linalg.norm(vv, axis=-1, keepdims=True); nrm = vv / d; d = np.clip(d, abs(L1 - L2) + 0.01, 0.9995 * (L1 + L2))
        a = (L1 ** 2 - L2 ** 2 + d ** 2) / (2 * d); h = np.sqrt(np.maximum(L1 ** 2 - a ** 2, 0)); pole = np.array([1.0, 0, ss * (0.05 if ss == sg else 0.22)])
        K = H + nrm * a + unit(pole - (nrm @ pole)[:, None] * nrm) * h
        Qt = qmul(arcN(P[:, ic] - P[:, it], K - H), Q[:, it]); Qc = qmul(arcN(P[:, ia] - P[:, ic], H + nrm * d - K), Q[:, ic])
        q[:, it] = qmul(Qt, qinv(C[it])); q[:, ic] = qmul(Qc, qinv(C[ic]))
    # bras : dans un repère vertical (un bras qui pend ne suit pas l'inclinaison du buste), tourné comme le buste
    P, _ = fkN(q, pel, sk); f = qrot(q[:, i('spine_03')], X) * [1, 0, 1]; f = unit(f); up = np.tile(Y, (len(q), 1)); lat = np.cross(f, up)
    fb = unit(qrot(q[:, 0], X) * [1, 0, 1]); lb = np.cross(fb, up)
    for (s, ss), kind in zip((('l', -1), ('r', 1)), o['bras']):
        iu, il, ih = (i(b + s) for b in ('upperarm_', 'lowerarm_', 'hand_')); Hs = P[:, i('thigh_' + s)]; dh = th = None
        if kind in PEND:
            a0, al, fl, be = np.radians(PEND[kind])
            du = f * np.sin(a0) * np.cos(al) - up * np.cos(a0) * np.cos(al) + lat * ss * np.sin(al)
            df = f * np.sin(a0 + fl) * np.cos(be) - up * np.cos(a0 + fl) * np.cos(be) - lat * ss * np.sin(be)
            if kind == 'passe':   # bras presque tendu, le coude plié vers l'intérieur : à mi-chemin entre une main devant (hanche, bras croisés) et une main dans le dos
                df = unit(du * np.cos(fl) + unit(-lat * ss - du * (du * (-lat * ss)).sum(-1, keepdims=True)) * np.sin(fl))
            q[:, iu] = frameq(np.array(dirs['upperarm_' + s]), X, du, df); q[:, il] = frameq(np.array(dirs['lowerarm_' + s]), X, df, -du); q[:, ih] = q[:, il]
        elif kind == 'hanche':
            reach(q, pel, sk, dirs, s, Hs + up * 0.105 + lb * ss * 0.085 + fb * 0.005, lb * ss - fb * 0.9 - up * 0.2)
            dh = fb * 0.7 - up * 0.6 - lb * ss * 0.25; th = -fb * 0.6 + up * 0.3 - lb * ss * 0.5
        elif kind == 'poche':
            reach(q, pel, sk, dirs, s, Hs + fb * 0.04 + lb * ss * 0.075 - up * 0.035, lb * ss * 0.8 - fb)
            dh = -up * 0.95 + fb * 0.05 - lb * ss * 0.3; th = fb + up * 0.1
        elif kind == 'dos':
            reach(q, pel, sk, dirs, s, P[:, 0] - fb * 0.135 + up * 0.03 + lb * ss * 0.025, lb * ss - fb * 0.6 - up * 0.3)
            dh = -lb * ss * 0.8 - up * 0.5 - fb * 0.1; th = -fb * 0.2 + up - lb * ss * 0.3
        if dh is not None: q[:, ih] = frameq(np.array(dirs['lowerarm_' + s]), X, dh, th)

def montage(g, segs, fps, blend=4):
    """Clip monté à partir de morceaux d'autres clips (même pack) : 'Clip:t0-t1,t2-t3|Autre:t0-t1'. Chaque raccord est fondu
    sur quelques images depuis la dernière image du morceau précédent, pour qu'aucune pose ne saute."""
    R, P = [], []
    for src, rs in segs:
        for t0, t1 in rs:
            gr, gt = g.sample(src, t0 + np.arange(max(2, round((t1 - t0) * fps))) / fps)
            if R:
                for k in range(min(blend, len(gr))):
                    w = (k + 1) / (blend + 1); a = R[-1][-1]; b = gr[k] * np.where((a * gr[k]).sum(-1, keepdims=True) < 0, -1, 1)
                    gr[k] = qnorm(a + (b - a) * w); gt[k] = P[-1][-1] + (gt[k] - P[-1][-1]) * w
            R.append(gr); P.append(gt)
    return np.concatenate(R), np.concatenate(P)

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
        g = packs[pk]; idx, rr, rt = ref[pk]
        segs = [(a, [tuple(map(float, r.split('-'))) for r in b.split(',')]) for a, b in (x.split(':') for x in src.split('|'))] if ':' in src else None
        T = sum(t1 - t0 for _, rs in segs for t0, t1 in rs) if segs else g.duration(src); n = max(2, round(T * fps))
        fl = next((o[6:] for o in kind.split() if o.startswith('foule:')), None)
        if fl: n = round(BAR * (2 if fl == 'chant' else 1) * fps)   # la source (respiration) est jouée sur une ou deux mesures
        def take(shift=0.0):
            if segs: gr, gt = montage(g, segs, fps); gr = gr[:, idx]; gt = gt[:, idx]
            else:
                t = ((np.arange(n) / n + shift) % 1) * T if loop else np.arange(n + 1) / n * T
                gr, gt = g.sample(src, t); gr = gr[:, idx]; gt = gt[:, idx]
            q = qmul(qmul(A, qmul(gr, qinv(rr))), qinv(A)); p = toGame(gt)
            # Notre spine_03 porte toute la cage thoracique (34 cm) alors que celui de la source n'en est que le haut (17 cm) et
            # porte seul le dos rond du mannequin : on prend la moyenne des deux vertèbres source, sinon tout le buste penche.
            i2, i3 = BONES.index('spine_02'), BONES.index('spine_03'); m = q[:, i3] * np.sign((q[:, i2] * q[:, i3]).sum(-1, keepdims=True)) + q[:, i2]; q[:, i3] = qnorm(m)
            # Regard : la tête de la source regarde un peu vers le sol au repos
            ih = BONES.index('head'); q[:, ih] = qmul(axq(qrot(q[:, ih], np.array([0, 0, 1.0])), HEAD_UP), q[:, ih])
            return q, p
        q, p = take(); speed = 0.0; dz = None
        if segs: T = (len(q) - 1) / fps
        if fl: T = n / fps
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
        for opt in kind.split():
            if opt.startswith('buste:'): straighten(q, *map(float, opt[6:].split(',')))
            if opt.startswith('dos:'): upright(q, float(opt[4:]))
            if opt.startswith('jambes:'): legs(q, float(opt[7:]))
            if opt.startswith('ampli:'): ampli(q, float(opt[6:]))
            if opt == 'vol': vol(q)
            if opt.startswith('bras:'): arms(q, dirs, *map(float, opt[5:].split(',')))
            if opt.startswith('allure:'): dz = demarche(q, dirs, opt[7:])
            if opt.startswith('pied:'): sd, kk, *st = opt[5:].split(','); kickleg(q, pel, sd, float(kk), R[0, 1], st[0] if st else '')
            if opt.startswith('tourne:'): tourne(q, T, *map(float, opt[7:].split(',')))
            if opt.startswith('plie:'): plie(q, T, float(opt[5:]))
            if opt.startswith('jambe:'): sd, kk = opt[6:].split(','); jambe(q, pel, T, sd, float(kk))
            if opt.startswith('garde:'): guard(q, pel, sk, float(opt[6:]))
            if opt.startswith('foule:'): foule(q, pel, sk, dirs, opt[6:])
            if opt.startswith('posture:'): posture(q, pel, sk, dirs, opt[8:]); clear = np.zeros_like(clear)
        for opt in kind.split():
            if opt.startswith('poing:'): sd, st = opt[6:].split(','); poing(q, pel, sk, dirs, sd, st)
        for opt in kind.split():
            if opt.startswith('pas:'):
                pel, clear, v = steps(q, pel, clear / hip, sk, T / n, *map(float, opt[4:].split(',')), sym='sym' in kind.split(), dz=dz); clear = clear * hip; speed = v / R[0, 1]
        wrists(q, dirs, limit=next((float(o[8:]) for o in kind.split() if o.startswith('poignet:')), 22.0)); hands(q, next((float(o[6:]) for o in kind.split() if o.startswith('paume:')), 0.0))
        q = np.where(q[..., 3:4] < 0, -q, q)
        out.append(dict(name=name, src=src, pack=pk, n=len(q), dur=round(T, 4), loop=loop, kind=kind, speed=round(speed, 4), q=q, pel=pel, clear=clear / hip))
        print(f'{name:11s} {src:22s} {len(q):3d} images  {T:.2f} s  vitesse {speed * (R[0, 1] if 'pas:' in kind else hip):.2f} m/s  garde max {clear.max():.3f}  bassin y {pel[:, 1].min():+.2f}..{pel[:, 1].max():+.2f}')
    # Prise au sol à deux (T28) : écrite à la main dans prise.py, à partir de l'attente debout et de la pose allongée de « releve »
    prise.RAD = np.array(RAD); out += prise.build(sk, {c['name']: c for c in out})
    # Chute en avant (T130) : écrite à la main dans chute.py, à partir de l'attente debout et du miroir de la pose allongée de « releve »
    out += chute.build(sk, {c['name']: c for c in out})
    for c in out[-5:]: print(f"{c['name']:11s} {c['src']:22s} {c['n']:3d} images  bassin y {c['pel'][:, 1].min():+.2f}..{c['pel'][:, 1].max():+.2f}")
    return out, dirs

def pack(clips, dirs):
    blob = b''; meta = []
    for c in clips:
        f = np.concatenate([np.round(c['q'][..., :3] * 32767).reshape(c['n'], -1), np.round(np.clip(c['pel'], -1.6, 1.6) * 20000), np.round(np.clip(c['clear'], 0, 1.6)[:, None] * 20000)], 1).astype('<i2')
        meta.append(dict(name=c['name'], n=c['n'], dur=c['dur'], loop=c['loop'], speed=c['speed'], off=len(blob) // 2)); blob += f.tobytes()
    S = len(BONES) * 3 + 4; b64, segs, size, crc = cblob.pack(blob, [(m['off'] * 2, m['n'] * S, 16, S, -1) for m in meta])
    ts = ['// Fichier généré par tools/anim/retarget.py — ne pas modifier à la main.',
          '// Clips d\'animation : Quaternius, Universal Animation Library 1 et 2, licence CC0. Recalés sur le squelette de 22 os.',
          '// Par image : 22 rotations (x, y, z ; w ≥ 0 reconstruit) puis bassin (x, y, z) et garde au sol, en entiers 16 bits.',
          '// Bloc compact (T11, tools/blob.py) : par clip, écart d\'une image à la précédente, puis deflate ; décodé par client/src/blob.ts.',
          f'export const ANIM = {json.dumps(dict(stride=S, dirs=[dirs.get(b) for b in BONES], clips=meta, prise=prise.META, blob=dict(segs=segs, size=size, crc=crc)), separators=(",", ":"))};',
          f"export const ANIM_BIN = '{b64}';", '']
    path = os.path.join(HERE, '../../client/src/anim-data.ts'); open(path, 'w').write('\n'.join(ts)); print('écrit', os.path.normpath(path), sum(len(t) for t in ts), 'octets')

if __name__ == '__main__':
    clips, dirs = build()
    if '--preview' in sys.argv:
        from preview import sheets; sheets(clips, dirs, sys.argv[sys.argv.index('--preview') + 1])
    if '--all' not in sys.argv: pack(clips, dirs)
