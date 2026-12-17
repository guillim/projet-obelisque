# Lecture du maillage de base MakeHuman (CC0), des cibles de morphologie et du squelette « game_engine » (CC0)
import json, gzip, os, numpy as np
D = os.environ.get('MPFB_DATA', '/home/claude/mh/mpfb2/src/mpfb/data')   # clone de makehumancommunity/mpfb2
def load_obj():
    V, VT, F, G = [], [], [], []; g = ''
    for l in open(f'{D}/3dobjs/base.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f':
            F.append([[int(a) - 1 for a in c.split('/')[:2]] for c in p[1:]]); G.append(g)
    return np.array(V), np.array(VT), F, G
_tc = {}
def target(name):
    if name not in _tc:
        d = np.zeros((19158, 3)); p = f'{D}/targets/{name}.target.gz'
        for l in gzip.open(p, 'rt'):
            q = l.split()
            if len(q) == 4 and q[0][0] != '#': d[int(q[0])] = [float(x) for x in q[1:]]
        _tc[name] = d
    return _tc[name]
RIG = json.load(open(f'{D}/rigs/standard/rig.game_engine.json'))
WEI = json.load(open(f'{D}/rigs/standard/weights.game_engine.json'))['weights']
VG = json.load(open(f'{D}/mesh_metadata/basemesh_vertex_groups.json'))
def cube(V, name):
    a, b = VG[name][0]; return V[a:b + 1].mean(0)
