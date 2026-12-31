// T720 : la boucle de triangles de `voisin._voir` rend la même image en Rust (`voir.rs`) et en Python, au pixel près : les paquets en dépendent.
// Sauté là où python3, numpy, pillow ou rustc manquent (la machine de GitHub n'a pas numpy) : c'est un outil de fabrication, pas le jeu.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const commun = path.resolve(import.meta.dirname, '../../tools/lieux/commun');
const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'voir-'));
afterAll(() => fs.rmSync(cache, { recursive: true, force: true }));
const python = (code, env = {}) => spawnSync('python3', ['-c', code, commun], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', XDG_CACHE_HOME: cache, ...env } });
const a = (cmd, ...args) => spawnSync(cmd, args).status === 0;
const outils = a('python3', '-c', 'import numpy, PIL'), rustc = a('rustc', '-V');

// Une rue fabriquée : des murs coupés en deux triangles (un sur deux tourne le dos), les mêmes plans redits avec une autre coupe (à profondeur égale, l'arrondi seul départage),
// des triangles jetés partout (devant, derrière, hors de l'écran, énormes, minuscules), des plats et des aplatis en un trait ou un point.
const SCENE = `
import json, os, sys
sys.path[:0] = [sys.argv[1], os.path.join(sys.argv[1], '..', '..', 'map')]
import numpy as np, voir, voisin as V
r = np.random.RandomState(720); T = []
for k in range(40):
    x, y, l, h = r.uniform(-30, 30), r.uniform(5, 90), r.uniform(1, 12), r.uniform(2, 20); a, b, c, d = (x, y, 0), (x + l, y + 3, 0), (x + l, y + 3, h), (x, y, h)
    T += [t[::-1] if k % 2 else t for t in ((a, b, c), (a, c, d), (a, b, d), (b, c, d))]
T += (r.uniform(-1, 1, (400, 1, 3)) * (40, 90, 20) + r.normal(size=(400, 3, 3)) * r.choice([0.01, 0.5, 8, 60], (400, 1, 1))).tolist()
T += [((0, 20, 1),) * 3, ((-5, 20, 1), (0, 20, 2), (5, 20, 3)), ((-5, 20, 1), (-5, 20, 1), (5, 20, 1))]
T = np.array(T, float); yeux = [(0, 0, 1.7), (6, -8, 3.0), (-4, 2, 1.2, 10, 40)]; images = []
def note(f):
    def g(*a): images.append(f(*a)); return images[-1]
    return g
def vus(f, n0, vise): V.VO.trace = note(f); return V._voir(T, yeux, n0, vise).tolist()
`;

describe.skipIf(!outils)('voir.rs', () => {
  it.skipIf(!rustc)('Rust et Python : mêmes images, mêmes comptes, avec et sans caches ni visée', () => {
    const r = python(`${SCENE}
s = {}
for n0, vise in ((0, False), (120, False), (0, True), (120, True)):
    images.clear(); p = vus(voir.trace_python, n0, vise); u = vus(voir.trace_rust, n0, vise); n = len(yeux)
    s['%d-%d' % (n0, vise)] = dict(ecarts=sum(int((a != b).sum()) for a, b in zip(images[:n], images[n:])), images=len(images), comptes=p == u, vus=sum(q > 0 for q in p), somme=hash(tuple(p)))
print(json.dumps(s))`);
    expect(r.stderr).toBe('');
    const s = JSON.parse(r.stdout);
    for (const [nom, q] of Object.entries(s)) expect([nom, q.ecarts, q.images, q.comptes]).toEqual([nom, 0, 6, true]);
    // la scène éprouve bien quelque chose : des triangles vus, et chaque réglage change le résultat
    expect(Math.min(...Object.values(s).map(q => q.vus))).toBeGreaterThan(20);
    expect(new Set(Object.values(s).map(q => q.somme)).size).toBe(4);
  }, 120_000);

  it('sans rustc : la boucle Python prend le relais et le dit une fois', () => {
    const python3 = spawnSync('python3', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' }).stdout.trim();
    const r = spawnSync(python3, ['-c', `${SCENE}
print(vus(voir.trace, 120, False) == vus(voir.trace_python, 120, False), voir.bibliotheque())`, commun], { encoding: 'utf8', env: { ...process.env, PATH: cache, XDG_CACHE_HOME: cache } });
    expect(r.stderr).toBe('');
    const l = r.stdout.trim().split('\n');
    expect(l).toHaveLength(2);
    expect(l[0]).toMatch(/^voir\.rs non compilé, boucle Python/);
    expect(l[1]).toBe('True None');
  }, 120_000);
});
