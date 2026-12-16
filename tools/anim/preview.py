# Planches de contrôle : le squelette du profil 0 animé par les clips recalés, vu de profil et de face (bâtons).
# Reproduit le calcul du client (rotation du clip × correction de pose de repos) pour vérifier le recalage hors du jeu.
import os, re, json, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from glb import qmul, qrot, qarc
HERE = os.path.dirname(os.path.abspath(__file__))

def sheets(clips, dirs, outdir):
    os.makedirs(outdir, exist_ok=True)
    M = json.loads(re.search(r'export const META = (\{.*?\});\n', open(os.path.join(HERE, '../../client/src/humans-data.ts')).read(), re.S).group(1))
    B = M['bones']; par = M['parent']; R = np.array(M['profiles'][0]['joints'])
    child = {'hand_l': 'lowerarm_l', 'hand_r': 'lowerarm_r', 'ball_l': 'foot_l', 'ball_r': 'foot_r'}
    C = np.tile([0, 0, 0, 1.0], (len(B), 1))
    for b, d in dirs.items():
        kids = [i for i, p in enumerate(par) if p == B.index(b)]; C[B.index(b)] = qarc(R[kids[0]] - R[B.index(b)], np.array(d))
    for b, s in child.items(): C[B.index(b)] = C[B.index(s)]
    for c in clips:
        n = c['n']; k = min(n, 12); fr = np.linspace(0, n - 1, k).round().astype(int) if not c['loop'] else (np.arange(k) * n // k)
        fig, ax = plt.subplots(2, k, figsize=(k * 1.5, 5.2))
        for a, f in zip(ax.T, fr):
            Q = qmul(c['q'][f], C); P = np.zeros((len(B), 3)); P[0] = R[0] + c['pel'][f] * R[0, 1]
            for b in range(1, len(B)): P[b] = P[par[b]] + qrot(Q[par[b]], R[b] - R[par[b]])
            tips = {b: P[B.index(b)] + qrot(Q[B.index(b)], np.array([0.09, 0, 0]) if 'ball' in b else (R[B.index(b)] - R[par[B.index(b)]]) * 0.35) for b in ('hand_l', 'hand_r', 'ball_l', 'ball_r')}
            tips['head'] = P[B.index('head')] + qrot(Q[B.index('head')], np.array([0, 0.18, 0]))
            for row, (h, sgn) in enumerate(((0, 1), (2, 1))):
                for b in range(1, len(B)):
                    col = '#c33' if B[b].endswith('_l') else '#36c' if B[b].endswith('_r') else '#333'
                    a[row].plot([P[par[b], h] * sgn, P[b, h] * sgn], [P[par[b], 1], P[b, 1]], color=col, lw=1.6)
                for b, t in tips.items():
                    col = '#c33' if b.endswith('_l') else '#36c' if b.endswith('_r') else '#333'
                    a[row].plot([P[B.index(b), h] * sgn, t[h] * sgn], [P[B.index(b), 1], t[1]], color=col, lw=1.6)
                a[row].axhline(0, color='#999', lw=0.6); a[row].set_xlim(-0.75, 0.75); a[row].set_ylim(-0.1, 2.0); a[row].set_aspect('equal'); a[row].axis('off')
            a[0].set_title(str(f), fontsize=7)
        fig.suptitle(f"{c['name']} ← {c['src']} (haut : profil, avant à droite ; bas : vu de derrière, gauche en rouge)", fontsize=8); fig.tight_layout()
        fig.savefig(os.path.join(outdir, c['name'] + '.png'), dpi=70); plt.close(fig)
