// T1314 : une pharmacie dont la largeur ne tombe pas juste sur ses rayons est refusée par la garniture (`Refus` : laissée de côté, la rue continue) ; avant, c'est `salle` qui arrêtait toute la rue.
import { expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const DEPOT = path.resolve(import.meta.dirname, '../..');
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;

it.skipIf(!python)('une pharmacie entre deux nombres de rayons est refusée, jamais l\'outil arrêté', () => {
  const code = `import sys, json, collections; sys.path[:0] = ['tools/lieux/commun', 'tools/map']
import garnitures as G, garnir_pharmacie as P, metier_pharmacie as M
class Faux:
    part = ''
    def plat(self, *a, **o): pass
    face = pan = plat
    def dedans(self, *a): import contextlib; return contextlib.nullcontext()
def essai(L, r):
    A = Faux(); A.L = L; A.retrait = r
    v = dict(a=[0, 0], b=[L, 0], baies=[[0.2, L / 2 - 0.75], [L / 2 + 0.75, L - 0.2]], porte=[L / 2 - 0.65, L / 2 + 0.65], zs=0.25, retrait=r)
    vu = []; M.salle, garde = (lambda A, style, fond, *a, **o: vu.append((A.L - 0.12) / len(fond) / M.TRAVEE)), M.salle
    try: P.garnir(G.Plan(v, 0, 'moderne', collections.defaultdict(int), 6000))[1](A)
    except G.Refus: return None
    finally: M.salle = garde
    return vu[0]
print(json.dumps([{'%.2f' % (x / 20): essai(x / 20, r) for x in range(60, 280)} for r in ((0.05, 0.05), (0.22, 0.17))]))      # cloisons à leur place, puis poussées`;
  const q = spawnSync('python3', ['-c', code], { cwd: DEPOT, encoding: 'utf8' }); expect(q.status, q.stderr.slice(-800)).toBe(0);
  const [r, poussee] = JSON.parse(q.stdout.trim().split('\n').pop());
  expect(r['4.00']).toBeNull(); expect(r['5.00']).toBeNull(); expect(r['6.00']).not.toBeNull(); expect(r['7.50']).not.toBeNull();
  for (const l of [r, poussee]) {
    const posees = Object.values(l).filter(x => x !== null); expect(posees.length).toBeGreaterThan(150);
    for (const x of posees) { expect(x).toBeGreaterThanOrEqual(0.93); expect(x).toBeLessThanOrEqual(1.13); }      // les bornes de `salle`, qui arrête l'outil au-delà
  }
}, 60000);
