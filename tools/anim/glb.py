# Lecture minimale d'un fichier glTF binaire (.glb) : nœuds, squelette, pistes d'animation. Aucune dépendance hors numpy.
import json, struct, numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qinv(q): return q * np.array([-1, -1, -1, 1.0])
def qrot(q, v):
    u = q[..., :3]; w = q[..., 3:4]; t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)
def qnorm(q): return q / np.linalg.norm(q, axis=-1, keepdims=True)
def qarc(a, b):
    """Plus petite rotation qui amène le vecteur a sur b."""
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); c = np.cross(a, b); w = 1 + a @ b
    if w < 1e-6: return np.array([0, 0, 1.0, 0])
    return qnorm(np.array([*c, w]))

class Glb:
    def __init__(self, path):
        d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]
        self.j = json.loads(d[20:20 + n]); self.bin = d[20 + n + 8:]
        self.nodes = self.j['nodes']; self.names = [nd.get('name', '') for nd in self.nodes]
        self.parent = [-1] * len(self.nodes)
        for i, nd in enumerate(self.nodes):
            for c in nd.get('children', []): self.parent[c] = i
        self.order = []
        def walk(i):
            self.order.append(i)
            for c in self.nodes[i].get('children', []): walk(c)
        for i in range(len(self.nodes)):
            if self.parent[i] < 0: walk(i)
        self.anims = {a['name']: a for a in self.j['animations']}
    def acc(self, i):
        a = self.j['accessors'][i]; bv = self.j['bufferViews'][a['bufferView']]; nc = NC[a['type']]; dt = np.dtype(CT[a['componentType']])
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0)
        if stride and stride != dt.itemsize * nc:
            return np.stack([np.frombuffer(self.bin, dt, nc, off + k * stride) for k in range(a['count'])]).astype(np.float64)
        return np.frombuffer(self.bin, dt, a['count'] * nc, off).reshape(a['count'], nc).astype(np.float64)
    def duration(self, name):
        return max(self.j['accessors'][s['input']]['max'][0] for s in self.anims[name]['samplers'])
    def sample(self, name, times):
        """Rotations et positions monde de tous les nœuds aux instants demandés → (T, N, 4), (T, N, 3)."""
        N = len(self.nodes); T = len(times)
        lr = np.zeros((T, N, 4)); lt = np.zeros((T, N, 3)); ls = np.ones((T, N, 3))
        for i, nd in enumerate(self.nodes):
            lr[:, i] = nd.get('rotation', [0, 0, 0, 1]); lt[:, i] = nd.get('translation', [0, 0, 0]); ls[:, i] = nd.get('scale', [1, 1, 1])
            assert 'matrix' not in nd
        if name is not None:
            a = self.anims[name]
            for ch in a['channels']:
                s = a['samplers'][ch['sampler']]; tin = self.acc(s['input'])[:, 0]; out = self.acc(s['output']); node = ch['target']['node']; path = ch['target']['path']
                mode = s.get('interpolation', 'LINEAR')
                if mode == 'CUBICSPLINE': out = out.reshape(len(tin), 3, -1)[:, 1]
                k = np.clip(np.searchsorted(tin, times, 'right') - 1, 0, len(tin) - 1); k1 = np.minimum(k + 1, len(tin) - 1)
                f = np.where(k1 > k, (times - tin[k]) / np.maximum(tin[k1] - tin[k], 1e-9), 0).clip(0, 1)[:, None]
                if mode == 'STEP': f = f * 0
                if path == 'rotation':
                    q0 = out[k]; q1 = out[k1]; q1 = np.where((q0 * q1).sum(1, keepdims=True) < 0, -q1, q1); lr[:, node] = qnorm(q0 * (1 - f) + q1 * f)
                elif path == 'translation': lt[:, node] = out[k] * (1 - f) + out[k1] * f
                elif path == 'scale': ls[:, node] = out[k] * (1 - f) + out[k1] * f
        gr = np.zeros_like(lr); gt = np.zeros_like(lt); gs = np.ones_like(ls)
        for i in self.order:
            p = self.parent[i]
            if p < 0: gr[:, i] = lr[:, i]; gt[:, i] = lt[:, i]; gs[:, i] = ls[:, i]
            else: gr[:, i] = qmul(gr[:, p], lr[:, i]); gt[:, i] = gt[:, p] + qrot(gr[:, p], lt[:, i] * gs[:, p]); gs[:, i] = gs[:, p] * ls[:, i]
        return gr, gt
