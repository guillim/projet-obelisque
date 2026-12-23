# Rocketbox -> données brutes pour notre format (Blender 5.3 sans interface, module bpy) : maillage en mètres dans notre repère
# (avant +x, haut +y, droite +z), poids regroupés sur nos 22 os, articulations de repos, mains détendues. Sortie : un .npz lu par pack.py.
# Usage : <python avec bpy> -I extrait.py -- <source.fbx> <sortie.npz>   (pack.py le lance lui-même si le .npz manque)
import bpy, sys, numpy as np
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
OS = 'pelvis,spine_01,spine_02,spine_03,neck_01,head,clavicle_l,upperarm_l,lowerarm_l,hand_l,clavicle_r,upperarm_r,lowerarm_r,hand_r,thigh_l,calf_l,foot_l,ball_l,thigh_r,calf_r,foot_r,ball_r'.split(',')
# os de la source qui donne la position de repos de chacun des nôtres
SRC = {'pelvis': 'Pelvis', 'spine_01': 'Spine', 'spine_02': 'Spine1', 'spine_03': 'Spine2', 'neck_01': 'Neck', 'head': 'Head'}
for s, S in (('l', 'L'), ('r', 'R')):
    SRC.update({f'clavicle_{s}': f'{S} Clavicle', f'upperarm_{s}': f'{S} UpperArm', f'lowerarm_{s}': f'{S} Forearm', f'hand_{s}': f'{S} Hand',
                f'thigh_{s}': f'{S} Thigh', f'calf_{s}': f'{S} Calf', f'foot_{s}': f'{S} Foot', f'ball_{s}': f'{S} Toe0'})
def cible(nom):
    n = nom.replace('Bip01 ', '')
    s = 'l' if n.startswith('L ') else 'r' if n.startswith('R ') else ''
    b = n[2:] if s else n
    if s:
        for cle, nous in (('Clavicle', 'clavicle'), ('UpArmTwist', 'upperarm'), ('UpperArm', 'upperarm'), ('ForeTwist', 'lowerarm'), ('Forearm', 'lowerarm'), ('Hand', 'hand'), ('Finger', 'hand'),
                          ('ThighTwist', 'thigh'), ('Thigh', 'thigh'), ('CalfTwist', 'calf'), ('Calf', 'calf'), ('Foot', 'foot'), ('Toe', 'ball')):
            if b.startswith(cle): return f'{nous}_{s}'
    return {'Pelvis': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01'}.get(b, 'head')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=src, automatic_bone_orientation=False)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
objs = [o for o in bpy.data.objects if o.type == 'MESH']
# Blender : z en haut, le personnage regarde -y, sa gauche est +x -> notre repère : (x, y, z) = (-By, Bz, -Bx)
def nous(v): return (-v[1], v[2], -v[0])
J = np.array([nous(arm.matrix_world @ arm.data.bones['Bip01 ' + SRC[o]].head_local) for o in OS], dtype=np.float32)
# Mains : la pose de liaison a les doigts tendus et écartés (mains de mannequin). On les replie en main détendue avec le squelette
# d'origine (chaque phalange tourne vers la paume, davantage vers l'auriculaire), puis on fige le maillage ainsi déformé : nos 22 os
# n'ont pas de doigts.
from mathutils import Matrix
import math
bpy.context.view_layer.objects.active = arm
PB = arm.pose.bones
for S in ('L', 'R'):
    main = PB[f'Bip01 {S} Hand']
    n = (PB[f'Bip01 {S} Finger1'].head - main.head).cross(PB[f'Bip01 {S} Finger4'].head - main.head).normalized()
    n = (arm.matrix_world.to_3x3() @ n); n = n if n.z < 0 else -n          # côté paume : vers le bas dans la pose en A
    n = (arm.matrix_world.to_3x3().inverted() @ n).normalized()
    for doigt, angles in (('1', (14, 20, 13)), ('2', (17, 23, 15)), ('3', (20, 26, 16)), ('4', (23, 29, 17)), ('0', (5, 8, 10))):
        for k, deg in enumerate(angles):
            nomb = f'Bip01 {S} Finger{doigt}' + ('' if k == 0 else str(k)); pb = PB.get(nomb)
            if pb is None: continue
            # direction de la phalange : vers l'os suivant (la queue des os importés ne suit pas le doigt) ; la dernière garde celle de la précédente
            f = ((pb.children[0].head - pb.head) if pb.children else (pb.head - pb.parent.head)).normalized(); axe = f.cross(n)
            if axe.length < 1e-4: continue
            Rm = Matrix.Translation(pb.head) @ Matrix.Rotation(math.radians(deg), 4, axe.normalized()) @ Matrix.Translation(-pb.head)
            pb.matrix = Rm @ pb.matrix; bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
parts = {}
for ob0 in objs:
    ob = ob0.evaluated_get(dg); me = ob.to_mesh(); me.calc_loop_triangles()
    MW = ob.matrix_world; R3 = MW.to_3x3().normalized()
    uvl = me.uv_layers.active.data; cn = me.corner_normals
    gi = [OS.index(cible(g.name)) for g in ob0.vertex_groups]
    # poids par sommet, regroupés sur nos os, les 4 plus lourds, normalisés
    VW = []
    for v in me.vertices:
        acc = np.zeros(len(OS))
        for g in v.groups: acc[gi[g.group]] += g.weight
        top = np.argsort(-acc)[:4]; w = acc[top]; w = w / w.sum()
        VW.append((top, w, acc.sum()))
    for t in me.loop_triangles:
        mat = me.materials[t.material_index].name
        nom = 'cheveux' if 'opacity' in mat else 'tete' if 'head' in mat else 'corps'
        P = parts.setdefault(nom, {'cle': {}, 'pos': [], 'nrm': [], 'uv': [], 'bi': [], 'bw': [], 'idx': []})
        for li in t.loops:
            vi = me.loops[li].vertex_index; uv = uvl[li].uv; n = cn[li].vector
            cle = (vi, round(uv[0], 5), round(uv[1], 5), round(n[0], 3), round(n[1], 3), round(n[2], 3))
            k = P['cle'].get(cle)
            if k is None:
                k = P['cle'][cle] = len(P['pos'])
                P['pos'].append(nous(MW @ me.vertices[vi].co)); P['nrm'].append(nous(R3 @ n)); P['uv'].append((uv[0], 1 - uv[1]))
                P['bi'].append(VW[vi][0]); P['bw'].append(VW[vi][1])
            P['idx'].append(k)
sortie = {'joints': J}
for nom, P in parts.items():
    for k in ('pos', 'nrm', 'uv', 'bw'): sortie[f'{nom}_{k}'] = np.array(P[k], dtype=np.float32)
    sortie[f'{nom}_bi'] = np.array(P['bi'], dtype=np.uint8); sortie[f'{nom}_idx'] = np.array(P['idx'], dtype=np.uint32)
    print(nom, 'sommets', len(P['pos']), 'triangles', len(P['idx']) // 3)
print('articulations', {o: [round(float(v), 3) for v in J[i]] for i, o in enumerate(OS) if o in ('pelvis', 'head', 'hand_l', 'foot_l', 'ball_l')})
np.savez(out, **sortie)
