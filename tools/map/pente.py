#!/usr/bin/env python3
"""T1400 : les immeubles posés sur la pente de Clichy, pour client/src/decor/pente.ts. Chaque maison garde ses étages de niveau ; seul son
pied suit le trottoir. Lit les rangées de façades que la construction de chaque lieu écrit (tools/lieux/<lieu>/rangees.json) et écrit
client/src/decor/pente-maisons.ts. À relancer quand un de ces lieux change : python3 tools/map/pente.py (--verifie : compare seulement).

Une rangée : deux bouts, normale vers la rue, profondeur du toit, puis ses maisons (fin le long de la rangée, numéro du niveau). Les deux
façades d'un immeuble d'angle se touchent : elles partagent un niveau, pris au milieu de l'immeuble."""
import glob, json, math, os, re, sys
ICI = os.path.dirname(os.path.abspath(__file__)); RACINE = os.path.join(ICI, '..', '..')
SORTIE = os.path.join(RACINE, 'client/src/decor/pente-maisons.ts')
MINI = 0.06                                       # une rangée dont aucune maison ne penche de plus (m) reste comme elle est
ANGLE = 1.2                                       # deux façades d'angle trop décalées (m) gardent chacune leur niveau

def pente():
    """Le calcul de pente.ts, avec ses nombres : une seule source."""
    t = open(os.path.join(RACINE, 'client/src/decor/pente.ts'), encoding='utf-8').read()
    m = re.search(r'export const PENTE = (\{.*?\}) as const', t).group(1)
    return json.loads(re.sub(r'(\w+):', r'"\1":', m))
K = pente()
def denivele(x, y):
    dx, dy = x - K['x'], y - K['y']; s, t = dx * K['ax'] + dy * K['ay'], dx * K['ay'] - dy * K['ax']; S0, S1, S2, S3 = K['s']; T0, T1 = K['t']
    if s <= S0 or t >= T1: return 0.0
    a, b, c = min(s, S1) - S0, min(max(s - S1, 0), S2 - S1), min(max(s - S2, 0), S3 - S2); k = min(max((t - T0) / (T1 - T0), 0), 1)
    return K['p'] * (a * a / (2 * (S1 - S0)) + b + c - c * c / (2 * (S3 - S2))) * (1 - k * k * (3 - 2 * k))

def rangees():
    R = []
    for f in sorted(glob.glob(os.path.join(ICI, '../lieux/*/rangees.json'))):
        if f.split(os.sep)[-2] in ('butte', 'cardinet'): continue      # leurs sols à eux (relief, palier)
        for x0, y0, x1, y1, nx, ny, _, maisons, toit in json.load(open(f, encoding='utf-8'))['rangees']:
            L = math.hypot(x1 - x0, y1 - y0)
            if L < 1: continue
            ux, uy = (x1 - x0) / L, (y1 - y0) / L; H = [denivele(x0 + ux * d, y0 + uy * d) for m in maisons for d in m[:2]]
            if not H or max(abs(H[i + 1] - H[i]) for i in range(0, len(H), 2)) / 2 < MINI: continue
            R.append((x0, y0, x1, y1, nx, ny, toit, [(m[0], m[1], (x0 + ux * (m[0] + m[1]) / 2, y0 + uy * (m[0] + m[1]) / 2)) for m in maisons]))
    return R

def ecrire():
    R, N, bouts = rangees(), [], []
    for x0, y0, x1, y1, nx, ny, toit, M in R:
        n0 = len(N); N += [[m[2], m[1] - m[0]] for m in M]; bouts += [(x0, y0, n0), (x1, y1, len(N) - 1)]
    de = list(range(len(N)))
    def tete(i):
        while de[i] != i: i = de[i]
        return i
    for i, a in enumerate(bouts):                 # un angle : deux bouts de rangées à moins de 2 m
        for b in bouts[:i]:
            if a[2] != b[2] and math.hypot(a[0] - b[0], a[1] - b[1]) < 2 and abs(denivele(*N[a[2]][0]) - denivele(*N[b[2]][0])) < ANGLE: de[tete(a[2])] = tete(b[2])
    G = {}
    for i, (c, l) in enumerate(N): G.setdefault(tete(i), []).append((denivele(*c), l))
    niv = {g: sum(h * l for h, l in v) / sum(l for _, l in v) for g, v in G.items()}; lignes, k = [], 0
    for x0, y0, x1, y1, nx, ny, toit, M in R:
        q = [round(v, 2) for v in (x0, y0, x1, y1)] + [round(toit, 1) if nx * (y1 - y0) - ny * (x1 - x0) > 0 else -round(toit, 1)]
        for m in M: q += [round(m[1], 2), round(niv[tete(k)], 2)]; k += 1
        lignes.append('  [' + ', '.join(f'{v:g}' for v in q) + '],')
    return ('// Écrit par tools/map/pente.py d\'après les rangées de façades des lieux : ne pas modifier à la main.\n'
            '/** Une rangée sur la pente de Clichy : bouts [x0, y0, x1, y1] (m du jeu), profondeur (négative si la rue est à gauche), puis par maison sa fin le long de la rangée et son niveau (m). */\n'
            'export const MAISONS_PENTE: readonly (readonly number[])[] = [\n' + '\n'.join(lignes) + '\n];\n')

if __name__ == '__main__':
    t = ecrire()
    if '--verifie' in sys.argv: sys.exit(0 if os.path.exists(SORTIE) and open(SORTIE, encoding='utf-8').read() == t else 'pente-maisons.ts : à refaire (python3 tools/map/pente.py)')
    open(SORTIE, 'w', encoding='utf-8').write(t); print(t.count('\n  ['), 'rangées,', len(t), 'octets')
