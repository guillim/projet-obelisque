# Mesures sur les clips recalés : reproduit le calcul du client (rotation du clip × correction de pose de repos) sur le squelette
# d'un profil et sort, image par image, les grandeurs qui disent si un mouvement se lit bien : coude, position des mains par
# rapport au buste, cuisses, écart genoux / pieds, hauteur du bassin. Usage : python3 -I mesure.py [clip ...] [--profil n]
import os, re, sys, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from glb import qmul, qrot, qarc

def skeleton(pf=0):
    """Os, parents et articulations au repos d'un profil (repère du jeu : avant +x, haut +y, droite +z), lus dans humans-data.ts."""
    M = json.loads(re.search(r'export const META = (\{.*?\});\n', open(os.path.join(HERE, '../../client/src/humans-data.ts')).read(), re.S).group(1))
    return M['bones'], M['parent'], np.array(M['profiles'][pf]['joints'])

def corr(B, par, R, dirs):
    """Correction de pose de repos, comme dans people.ts : plus petit arc de notre os vers la direction de repos de la source."""
    C = np.tile([0, 0, 0, 1.0], (len(B), 1))
    for b, d in dirs.items():
        kid = par.index(B.index(b)); C[B.index(b)] = qarc(R[kid] - R[B.index(b)], np.array(d))
    for b, s in {'hand_l': 'lowerarm_l', 'hand_r': 'lowerarm_r', 'ball_l': 'foot_l', 'ball_r': 'foot_r'}.items(): C[B.index(b)] = C[B.index(s)]
    return C

def fk(q, pel, par, R, C):
    """Positions des articulations et rotations monde pour une image (q : 22 rotations du clip, pel : bassin en hauteurs de hanche)."""
    Q = qmul(q, C); P = np.zeros((len(par), 3)); P[0] = R[0] + pel * R[0, 1]
    for b in range(1, len(par)): P[b] = P[par[b]] + qrot(Q[par[b]], R[b] - R[par[b]])
    return P, Q

def ang(a, b): return np.degrees(np.arccos(np.clip(a @ b / np.linalg.norm(a) / np.linalg.norm(b), -1, 1)))

def table(c, B, par, R, C, k=8):
    i = B.index; n = c['n']; fr = (np.arange(k) * n // k) if c['loop'] else np.linspace(0, n - 1, k).round().astype(int)
    print(f"== {c['name']} ({c['src']})  images {fr.tolist()}")
    rows = {}
    def put(name, v): rows.setdefault(name, []).append(v)
    for f in fr:
        P, Q = fk(c['q'][f], c['pel'][f], par, R, C)
        ch = Q[i('spine_03')]; fwd = qrot(ch, np.array([1.0, 0, 0])); up = qrot(ch, np.array([0, 1.0, 0])); lat = qrot(ch, np.array([0, 0, 1.0]))
        put('buste penché°', np.degrees(np.arctan2(up[0], up[1])))
        put('bassin y cm', (P[0, 1] - R[0, 1]) * 100)
        for s, sg in (('l', -1), ('r', 1)):
            sh, el, ha = P[i('upperarm_' + s)], P[i('lowerarm_' + s)], P[i('hand_' + s)]; tip = ha + qrot(Q[i('hand_' + s)], (R[i('hand_' + s)] - R[i('lowerarm_' + s)])) * 0.3
            put(f'coude {s}°', ang(el - sh, ha - el))
            put(f'bras {s} av/arr°', np.degrees(np.arctan2((el - sh) @ fwd, -(el - sh) @ up)))
            put(f'bras {s} écart°', np.degrees(np.arcsin(np.clip((el - sh) @ lat * sg / np.linalg.norm(el - sh), -1, 1))))
            put(f'main {s} avant cm', (ha - P[i('spine_03')]) @ fwd * 100)     # devant (+) ou derrière (−) la ligne du buste
            put(f'main {s} haut cm', (ha[1] - P[0, 1]) * 100)                 # par rapport au bassin
            put(f'main {s} côté cm', (ha - P[i('spine_03')]) @ lat * sg * 100)
            put(f'poignet {s}°', ang(ha - el, tip - ha))
            hp, kn, an = P[i('thigh_' + s)], P[i('calf_' + s)], P[i('foot_' + s)]
            put(f'cuisse {s} av/arr°', np.degrees(np.arctan2(kn[0] - hp[0], hp[1] - kn[1])))
            put(f'genou {s}°', ang(kn - hp, an - kn))
            put(f'genou−pied {s} côté cm', ((kn[2] - hp[2]) - (an[2] - hp[2]) * np.linalg.norm(kn - hp) / max(1e-6, np.linalg.norm(kn - hp) + np.linalg.norm(an - kn))) * sg * 100)
            put(f'cheville {s} côté cm', an[2] * sg * 100)
            put(f'genou {s} côté cm', kn[2] * sg * 100)
    for name, v in rows.items(): print(f'{name:24s}' + ''.join(f'{x:7.0f}' for x in v))

if __name__ == '__main__':
    from retarget import build
    clips, dirs = build(); pf = int(sys.argv[sys.argv.index('--profil') + 1]) if '--profil' in sys.argv else 0
    B, par, R = skeleton(pf); C = corr(B, par, R, dirs); want = [a for a in sys.argv[1:] if not a.startswith('--') and not a.isdigit()]
    for c in clips:
        if not want or c['name'] in want: table(c, B, par, R, C)
