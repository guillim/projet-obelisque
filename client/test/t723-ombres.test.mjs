// T723 : `Ombres.a_l_ombre` compare quelques points à toutes les boîtes d'un coup. Mêmes réponses que l'ancienne formule, boîte par boîte : les paquets en dépendent.
// Sauté là où python3 ou numpy manquent (la machine de GitHub n'a pas numpy) : c'est un outil de fabrication, pas le jeu.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun');
const outils = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;

const CODE = `
import json, os, sys
sys.path[:0] = [sys.argv[1], os.path.join(sys.argv[1], '..', '..', 'map')]
import numpy as np, zones_outils as ZO, sol_lieu as SL
r = np.random.RandomState(723); SH = ZO.SH

def ancienne(b, x, y, z):
    x, y, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(z, float))
    r = np.zeros(x.shape, bool); dx, dy, k = -SH[0], -SH[1], SH[2]
    for x0, y0, x1, y1, z0, z1 in b:
        ta, tb = (x0 - x) / dx, (x1 - x) / dx; ua, ub = (y0 - y) / dy, (y1 - y) / dy
        t0 = np.maximum(np.maximum(np.minimum(ta, tb), np.minimum(ua, ub)), 1e-3); t1 = np.minimum(np.maximum(ta, tb), np.maximum(ua, ub))
        r |= (t0 < t1) & (z + t0 / k < z1) & (z + t1 / k > z0)
    return r

def boites(n):
    c, d = r.uniform(-60, 60, (n, 2)), r.uniform(0.2, 14, (n, 2)); h = r.uniform(0, 12, (n, 2))
    return [(float(a[0]), float(a[1]), float(a[0] + e[0]), float(a[1] + e[1]), float(min(g)), float(max(g))) for a, e, g in zip(c, d, h)]

# scalaires, un à quatre points, cinq, une grille, des formes à étendre, aucun point
xy = lambda *f: r.uniform(-60, 60, f)
POINTS = [(float(xy()), float(xy()), float(r.uniform(0, 15))) for _ in range(900)]
POINTS += [(xy(*f), xy(*f), r.uniform(0, 15, f)) for f in ((1,), (3,), (4,), (2, 2), (1, 1, 1), (5,), (6, 7), (0,))] + [(xy(2, 1), xy(1, 2), 0), (xy(4), 3, 0.0)]

def compare(o):
    s = dict(ecarts=0, formes=0, ombres=0, soleil=0)
    for p in POINTS:
        a, b = ancienne(o.b, *p), o.a_l_ombre(*p)
        s['formes'] += (type(a), a.shape, a.dtype) != (type(b), b.shape, b.dtype)
        s['ecarts'] += int((np.asarray(a) != np.asarray(b)).sum()); s['ombres'] += int(a.sum()); s['soleil'] += int((~a).sum())
    return s

s = {}
for C in (ZO.Ombres, SL.Occulteurs):
    o = C(); q = s[C.__name__] = {}
    q['vide'] = compare(o)
    for b in boites(60): o.boite(*b)
    q['posees'] = compare(o)
    o.boite(*boites(1)[0]); q['une de plus'] = compare(o)
    o.b = boites(61); q['liste remplacee, nombre egal'] = compare(o)
    for i, b in enumerate(boites(40)): o.b[i] = b
    q['boites changees sur place'] = compare(o)
    o.b = [list(b) for b in o.b]; compare(o)
    for b, n in zip(o.b, boites(61)): b[:] = n
    q['coordonnees changees sur place'] = compare(o)
    o.b = []; q['videe'] = compare(o)
print(json.dumps(s))`;

describe.skipIf(!outils)('Ombres.a_l_ombre', () => {
  it('mêmes réponses, forme et type que boîte par boîte, même si la liste change à nombre égal', () => {
    const r = spawnSync('python3', ['-c', CODE, commun], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    expect(r.stderr).toBe('');
    const s = JSON.parse(r.stdout);
    expect(Object.keys(s)).toEqual(['Ombres', 'Occulteurs']);
    for (const [classe, cas] of Object.entries(s)) for (const [nom, q] of Object.entries(cas)) {
      expect([classe, nom, q.ecarts, q.formes]).toEqual([classe, nom, 0, 0]);
      // la scène éprouve bien quelque chose : des points à l'ombre et des points au soleil
      expect(q.soleil).toBeGreaterThan(50);
      if (!nom.startsWith('vide')) expect(q.ombres).toBeGreaterThan(50);
    }
  }, 60_000);
});
