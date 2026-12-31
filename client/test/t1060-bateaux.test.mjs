// T1060 : un bateau à quai n'est pas un immeuble. OpenStreetMap range les péniches à demeure parmi les « building » : `esplanade` v12 en faisait
// deux maisons de pierre de 7,5 m à combles, posées au bord de la Seine, dont les bouts montraient un mur brun, un pan en l'air et du ciel entre les deux.
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const [COMMUN, CARTE] = ['lieux/commun', 'map'].map(d => new URL(`../../tools/${d}`, import.meta.url).pathname);
// Un relevé de trois emprises de 30 × 6 m : une maison, une péniche, un bateau.
const RELEVE = `
import sys; sys.path[:0] = ${JSON.stringify([COMMUN, CARTE])}
from plan_lieu import Plan
b = lambda y, genre: {'building': genre, 's': [[0, y], [30, y], [30, y + 6], [0, y + 6]]}
p = Plan({'batiments': [b(0, 'yes'), b(20, 'houseboat'), b(40, 'boat')]}, [-20, 60, -20, 60], {'x': 0, 'y': -10, 'nx': 0, 'ny': 1, 'gorge': 5}, 'jardin', hub=[])
print(','.join(q['building'] for _, q in p.immeubles), int(p.lire(p.bati, 15, 3)), int(p.lire(p.bati, 15, 23)), int(p.lire(p.bati, 15, 43)))`;
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0;
// L'axe des deux péniches du port des Invalides, d'une extrémité à l'autre.
const PENICHES = [[[-472, -511], [-442, -496]], [[-479, -516], [-500, -526]]];

// Un point (x, y, z) de deux murs de cour qui montraient le noyau.
const MURS = [[-99.4, -805.5, 7], [-483.7, -692.8, 9]];

/** Points hauts (3 m et plus) du paquet à moins de 5 m de l'axe d'une péniche, feuillages exceptés. */
function hauts(P) {
  const r = [];
  for (const m of P.mailles) {
    if (m.modele || /feuill/.test(m.mat)) continue;
    const p = m.att.position.a;
    for (let i = 0; i < p.length; i += 3) for (const [a, b] of PENICHES) {
      const x = p[i], y = -p[i + 2], z = p[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy)));
      if (z > 3 && Math.hypot(x - a[0] - t * ux, y - a[1] - t * uy) < 5) r.push(m.nom);
    }
  }
  return [...new Set(r)];
}

/** Une façade peinte (atlas) passe-t-elle à moins de 30 cm du point (x, y, z), sur un pan debout ? */
function facade(P, x, y, z) {
  const tex = new Map(P.mats.map(m => [m.nom, m.tex?.map ?? '']));
  for (const m of P.mailles) {
    if (m.modele || !m.att.uv || !/^facade/.test(tex.get(m.mat))) continue;
    const p = m.att.position.a, V = i => [p[3 * i], -p[3 * i + 2], p[3 * i + 1]];
    for (let i = 0; i + 2 < m.idx.length; i += 3) {
      const T = [0, 1, 2].map(k => V(m.idx[i + k])), [a, b, c] = T, nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), L = Math.hypot(nx, ny);
      if (L < 0.1 || Math.abs(((x - a[0]) * nx + (y - a[1]) * ny) / L) > 0.3) continue;
      const Q = T.map(q => [(q[0] - x) * -ny / L + (q[1] - y) * nx / L, q[2] - z]), s = Q.map((q, k) => { const r = Q[(k + 1) % 3]; return q[0] * r[1] - q[1] * r[0]; });
      if (s.every(v => v >= 0) || s.every(v => v <= 0)) return true;
    }
  }
  return false;
}

describe('T1060 : les péniches ne sont pas des immeubles', () => {
  it.skipIf(!python)('le relevé : la maison reste, la péniche et le bateau partent, du bâti aussi', () => {
    const s = spawnSync('python3', ['-c', RELEVE], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
    expect(s.stderr).toBe(''); expect(s.stdout.trim()).toBe('yes 1 0 0');
  });
  // les deux voisins redessinent le quai d'`esplanade` dans leur vue lointaine
  for (const nom of ['esplanade', 'bourbon', 'invalides']) it(`${nom} : rien de bâti à la place des deux péniches`, async () => {
    expect(hauts((await charger(nom)).paquet)).toEqual([]);
  });
  // deux fonds de cour vus par-dessus leur barrière : (-112 ; -827) cap 55, (-455 ; -682) cap 201
  it('esplanade : les murs de cour sont des façades, pas le noyau brun', async () => {
    const { paquet } = await charger('esplanade');
    for (const q of MURS) expect(facade(paquet, ...q), q.join(' ')).toBe(true);
  });
});
