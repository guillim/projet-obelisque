// T1303 : au coin d'une rue, l'outil pousse la cloison de la boutique (`retrait`) ; les panneaux du mur du fond se comptent sur la pièce ainsi rétrécie, pas sur la façade.
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const DEPOT = path.resolve(import.meta.dirname, '../..');
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;

it.skipIf(!python)('une boutique de vêtements à la cloison poussée ne reçoit que les panneaux qui tiennent', () => {
  const code = `import sys, json, collections; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import garnitures as G, garnir_vetements as V, metier_vetements as M
l, vrai = [], M.salle; M.salle = lambda A, panneaux, *a, **o: l.append((len(panneaux), (A.L - 0.12) / M.PAN))
class Faux:
    L, retrait, part = 10.2, None, ''
    def plat(self, *a, **o): pass
    face = pan = plat
    def dedans(self, *a): import contextlib; return contextlib.nullcontext()
for r in ((0.05, 0.05), (0.22, 0.05)):
    v = dict(a=[0, 0], b=[10.2, 0], baies=[[0.2, 4.35], [5.85, 10.0]], porte=[4.45, 5.75], zs=0.25, retrait=r)
    A = Faux(); A.retrait = r; V.garnir(G.Plan(v, 0, 'maille', collections.defaultdict(int), 6000))[1](A)
print(json.dumps(l))`;
  const q = spawnSync('python3', ['-c', code], { cwd: DEPOT, encoding: 'utf8' }); expect(q.status, q.stderr.slice(-800)).toBe(0);
  const [large, poussee] = JSON.parse(q.stdout);
  expect(large[0]).toBe(6); expect(poussee[0]).toBe(5); for (const [n, place] of [large, poussee]) expect(n).toBeLessThanOrEqual(place);
}, 60000);
