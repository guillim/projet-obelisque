// T824, étape 2 : les maisons de `pontneuf` ont leurs baies en vrai retrait, deux voisines ne se ressemblent pas, le grain du sol compte en mètres
// dans ce lieu et dans lui seul, et chaque devanture ordinaire garde une clef pour la vraie.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { WORLD } from '@shared/world';
import { DETAIL_TILE } from '../src/decor/sol-texture';
import { SOL_CARTE_GLSL } from '../src/decor/sol';
import { charger, ZONES } from './lieu/index.mjs';

const racine = path.resolve(import.meta.dirname, '../..'), { paquet } = await charger('pontneuf');
const style = JSON.parse(readFileSync(path.join(racine, 'tools/lieux/pontneuf/fiche.json'), 'utf8')).paquet.style, { masses } = style.fleuve, { maisons } = style.facade_dauphine;
const tour = P => P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? P : [...P].reverse();
/** Chaque front dessiné : volume, côté, bouts, modèle. */
const FRONTS = masses.flatMap((g, i) => { const P = tour(g.poly); return Object.entries(g.cotes ?? {}).filter(([, c]) => typeof c === 'object').map(([j, c]) => ({ i, j, a: P[+j], b: P[(+j + 1) % P.length], c })); });
const murs = paquet.mailles.filter(m => /-maisons\d(-dos)?$/.test(m.nom));

/** Part (m²) des triangles d'un front tournés vers la rue, entre deux profondeurs derrière le nu et deux hauteurs. */
function surface({ a, b }, d0, d1, h0, h1) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [t[1], -t[0]]; let s = 0;
  for (const m of murs) {
    const p = m.att.position.a, q = m.idx;
    for (let k = 0; k < q.length; k += 3) {
      const T = [0, 1, 2].map(e => { const o = q[k + e] * 3, x = p[o] - a[0], y = -p[o + 2] - a[1]; return [x * t[0] + y * t[1], p[o + 1], -(x * n[0] + y * n[1])]; });
      if (T.every(([u, z, d]) => u > -0.1 && u < L + 0.1 && z > h0 && z < h1 && d > d0 && d < d1)) s += Math.abs((T[1][0] - T[0][0]) * (T[2][1] - T[0][1]) - (T[2][0] - T[0][0]) * (T[1][1] - T[0][1])) / 2;
    }
  }
  return s;
}

describe('façades de pontneuf (T824)', () => {
  const pavillons = FRONTS.filter(f => f.c.m.startsWith('pavillon') && !f.c.etages);
  it('les deux pavillons : les croisées sont 0,30 à 0,45 m derrière le mur, et nulle part ailleurs', () => {
    expect(new Set(pavillons.map(f => f.i)).size).toBe(2);
    for (const f of pavillons) {
      const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), baies = f.c.n * 2, creux = surface(f, 0.3, 0.45, 4.8, 14);
      expect(creux, `${f.i}/${f.j}`).toBeGreaterThan(baies * 1.6); expect(creux, `${f.i}/${f.j}`).toBeLessThan(0.6 * L * 9);
      expect(surface(f, -0.02, 0.02, 4.8, 14), `mur ${f.i}/${f.j}`).toBeGreaterThan(L * 3);
    }
  });
  it('aucun rez-de-chaussée aveugle : portes, vitrines ou croisées en retrait sur chaque front dessiné', () => {
    expect(FRONTS.length).toBeGreaterThan(40);
    for (const f of FRONTS) expect(surface(f, 0.25, 0.47, 0, 5.2), `${f.i}/${f.j}`).toBeGreaterThan(1);
  });
  it('deux maisons qui se touchent n\'ont ni le même modèle, ni à la fois le même mur et la même croisée', () => {
    let n = 0; const mur = m => maisons[m].famille + maisons[m].etages[0][1];
    for (const f of FRONTS) for (const g of FRONTS) if (f.i < g.i && [[f.a, g.b], [f.b, g.a]].some(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5)) { n++; expect(f.c.m, `${f.i} et ${g.i}`).not.toBe(g.c.m); expect(mur(f.c.m), `${f.i} et ${g.i}`).not.toBe(mur(g.c.m)); }
    expect(n).toBeGreaterThan(12);
  });
  it('le grain du sol : une répétition du détail couvre DETAIL_TILE mètres, donc des pavés de 10 cm', () => {
    const sol = paquet.mailles.find(m => m.nom === 'pontneuf-sol'), mat = paquet.mats.find(m => m.nom === sol.mat), p = sol.att.position.a, uv = sol.att.uv.a;
    let x0 = 0, x1 = 0; for (let i = 1; i < p.length / 3; i++) { if (p[3 * i] < p[3 * x0]) x0 = i; if (p[3 * i] > p[3 * x1]) x1 = i; }
    const parU = (p[3 * x1] - p[3 * x0]) / (uv[2 * x1] - uv[2 * x0]), tuile = Math.abs(parU) / (WORLD.halfW * 2 / DETAIL_TILE) / mat.uni.uEchSol;
    expect(tuile).toBeGreaterThan(DETAIL_TILE * 0.97); expect(tuile).toBeLessThan(DETAIL_TILE * 1.03);
  });
  it('les autres lieux et la place gardent leur grain : l\'uniforme vaut 1, seul un lieu dont la fiche le demande le change', async () => {
    expect(SOL_CARTE_GLSL.match(/uEchSol/g)).toHaveLength(1);
    expect(readFileSync(path.join(racine, 'client/src/decor/sol.ts'), 'utf8')).toContain('sh.uniforms.uEchSol = { value: 1 }');
    // un lieu en change si sa fiche le demande (`paquet.style.grain_vrai`), jamais sans, et toujours avec
    const demande = nom => { const f = path.join(racine, 'tools/lieux', nom, 'fiche.json'); return existsSync(f) && !!JSON.parse(readFileSync(f, 'utf8')).paquet?.style?.grain_vrai; };
    for (const z of ZONES) expect(JSON.stringify((await charger(z.nom)).paquet.mats).includes('uEchSol'), z.nom).toBe(demande(z.nom));
  });
  it('le relief des vraies devantures n\'est versé qu\'une fois : aucun triangle des volumes n\'est redessiné par un autre maillage (B1306)', () => {
    expect(paquet.mailles.map(m => m.nom)).toContain('pontneuf-boutiques-ombre');
    const vus = new Map(); let doubles = 0;
    for (const m of paquet.mailles.filter(q => !q.modele && q.mat === 'vcFlat')) {
      const p = m.att.position.a, ici = new Set();
      for (let k = 0; k < m.idx.length; k += 3) ici.add([0, 1, 2].map(e => [0, 1, 2].map(c => Math.round(p[m.idx[k + e] * 3 + c] * 100)).join()).sort().join(' '));
      for (const t of ici) { if (vus.has(t)) doubles++; else vus.set(t, m.nom); }
    }
    expect(vus.size).toBeGreaterThan(1000);
    expect(doubles).toBeLessThan(20);
  });
  it('une clef par devanture ordinaire, et une vraie prend sa place sans toucher aux autres', () => {
    if (spawnSync('python3', ['-V']).status !== 0) return;
    const code = `import json, sys\nsys.path.insert(0, 'tools/lieux/commun')\nimport boutiques_dauphine as BD\nM = json.load(open('tools/lieux/pontneuf/fiche.json'))['paquet']['style']['fleuve']['masses']
class NU:
    facades = {}
    appliquer = staticmethod(lambda l, a: (l, []))
N = BD.Numeros(None, M, NU)\nprint(json.dumps([[q[3] for q in N.L], N.vides(None, 0, 3, 3.4, N.L[0][3]), N.rendre('x')]))`;
    const r = spawnSync('python3', ['-c', code], { cwd: racine, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); expect(r.stderr).toBe('');
    const [clefs, posee, rendu] = JSON.parse(r.stdout), vitrines = FRONTS.flatMap(f => f.c.rez.filter(q => q[0].startsWith('v_')));
    expect(new Set(clefs).size).toBe(vitrines.length); expect(clefs).toHaveLength(vitrines.length); expect(posee).toBe(false); expect(rendu).toEqual([[], [], []]);
  });
});
