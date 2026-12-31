// T581 : la bulle de verre de la cour de Rome, sur le paquet livré : on voit au travers, la trémie descend, on n'y entre pas, le parvis est dallé.
import { expect, it } from 'vitest';
import { foot } from '../src/tuning';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('havre'), { G, g } = preparer(cat, paquet);
const T = 34.7 * Math.PI / 180, lieu = (x, y) => [cat.x + x * Math.cos(T) - y * Math.sin(T), cat.y + x * Math.sin(T) + y * Math.cos(T)];
const C = [-172.8, 189.2], A = 9.6, B = 7.2;
const base = m => paquet.mats.find(d => d.nom === m.mat)?.base ?? m.mat;
/** Faces des maillages retenus, dans le repère de la bulle : [[x, y, z] × 3]. */
function faces(garde) {
  const r = [];
  for (const m of paquet.mailles.filter(m => !m.modele && garde(m))) {
    const p = m.att.position.a, S = i => { const x = p[i * 3] - cat.x, y = -p[i * 3 + 2] - cat.y; return [x * Math.cos(T) + y * Math.sin(T) - C[0], y * Math.cos(T) - x * Math.sin(T) - C[1], p[i * 3 + 1]]; };
    for (let k = 0; k < m.idx.length; k += 3) r.push([0, 1, 2].map(j => S(m.idx[k + j])));
  }
  return r;
}
/** Distance à laquelle le segment o → e touche une face (0 à 1), triée. */
function touches(F, o, e) {
  const d = e.map((v, i) => v - o[i]), x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], r = [];
  for (const [a, b, c] of F) {
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), h = x(d, w), q = s(u, h); if (Math.abs(q) < 1e-9) continue;
    const t = o.map((v, i) => v - a[i]), k = s(t, h) / q, y = x(t, u), l = s(d, y) / q, z = s(w, y) / q; if (k >= 0 && l >= 0 && k + l <= 1 && z >= 0 && z <= 1) r.push(z);
  }
  return r.sort((m, n) => m - n);
}
const opaques = faces(m => base(m) !== 'nappe-eau'), nappes = faces(m => base(m) === 'nappe-eau');

it('à hauteur de caméra, rien d\'opaque dans la bulle : on voit de l\'autre côté, à travers deux épaisseurs de verre', () => {
  for (const x of [-6, -3, 0, 3, 6]) {
    const o = [x, 11, foot.camHeight], e = [x * 0.8, -9, 1.2];
    expect(touches(opaques, o, e), `x ${x}`).toEqual([]);
    expect(touches(nappes, o, e).length, `x ${x}`).toBeGreaterThanOrEqual(2);
  }
});

it('la trémie descend de plus de 4 m, et de la caméra à pied on voit ses marches à plus de 1,5 m sous le sol', () => {
  expect(Math.min(...opaques.filter(f => f.every(p => Math.abs(p[0]) < 3.1 && Math.abs(p[1]) < 4.5)).flat().map(p => p[2]))).toBeLessThan(-4);
  // du bord du verre, côté gare, vers les marches du haut : le point le plus bas qu'atteint le regard, de 10 à 30° sous l'horizon (T1120 : à une autre hauteur de caméra, c'est une autre ligne qui les voit)
  const o = [0, 9, foot.camHeight], vus = Array.from({ length: 41 }, (_, k) => { const a = (10 + k / 2) * Math.PI / 180, z = -30 * Math.sin(a), t = touches(opaques, o, [0, 9 - 30 * Math.cos(a), o[2] + z]); return t.length ? o[2] + z * t[0] : Infinity; });
  expect(Math.min(...vus)).toBeLessThan(-1.5);
  // témoin : à côté de la trémie, le sol arrête le regard à son niveau
  const s = touches(opaques, [4.5, 9, foot.camHeight], [4.5, -1.0, -3.0]); expect(foot.camHeight + (-3.0 - foot.camHeight) * s[0]).toBeCloseTo(0.1, 1);
});

it('on fait le tour de la bulle au ras du cercle, et on n\'y entre pas', () => {
  const lu = (k, x, y) => k.g[k.G.c(...lieu(C[0] + x, C[1] + y))], sans = preparer(cat, { ...paquet, sim: { ...paquet.sim, solides: paquet.sim.solides.filter(s => Math.hypot(s.x - lieu(...C)[0], s.y - lieu(...C)[1]) > 11 || s.tag !== 'zone-pavillon') } });
  for (let i = 0; i < 48; i++) {
    const a = i * Math.PI / 24, p = r => [(A + r) * Math.cos(a), (B + r) * Math.sin(a)];
    expect(lu({ G, g }, ...p(0.9)), `dehors ${i}`).toBe(2); expect(lu({ G, g }, ...p(-0.3)), `dedans ${i}`).not.toBe(2);
  }
  for (const [x, y] of [[0, 0], [5, 0], [-5, 2], [0, -5]]) { expect(lu({ G, g }, x, y)).not.toBe(2); expect(lu(sans, x, y), 'témoin : sans ses solides on y marche').toBe(2); }
});

it('les arcs se croisent en biais, jamais à angle droit ni vers le centre comme des méridiens', () => {
  // les arcs lisent un seul point de l'image (acier) : leurs faces ont une même UV
  const m = paquet.mailles.find(q => q.nom === 'havre-bulle'), u = m.att.uv.a, F = faces(q => q === m).filter((_, k) => new Set([0, 1, 2].map(j => `${u[m.idx[k * 3 + j] * 2]},${u[m.idx[k * 3 + j] * 2 + 1]}`)).size === 1);
  expect(F.length).toBeGreaterThan(200);
  const sens = F.filter(f => f.every(p => p[2] > 3.6)).map(f => { const l = f.map((p, i) => { const q = f[(i + 1) % 3]; return [q[0] - p[0], q[1] - p[1]]; }).sort((a, b) => Math.hypot(...b) - Math.hypot(...a))[0]; return (Math.atan2(l[1], l[0]) * 180 / Math.PI + 180) % 180; });
  const a = sens.filter(v => v > 40 && v < 80), b = sens.filter(v => v > 140 && v < 180); expect(a.length).toBeGreaterThan(8); expect(b.length).toBeGreaterThan(8); expect(a.length + b.length).toBe(sens.length);
});

it('le parvis est dallé d\'un bord à l\'autre, sauf sur la trémie', () => {
  const D = faces(m => m.nom === 'havre-verre').filter(f => f.every(p => Math.abs(p[2] - 0.112) < 0.01)), sur = (x, y) => touches(D, [x, y, 1], [x, y, 0]).length;
  for (const [x, y] of [[0, 12], [14, 0], [-12, 0], [10, -20], [25, 5], [5.5, 0]]) expect(sur(x, y), `${x}, ${y}`).toBe(1);
  for (const [x, y] of [[0, 0], [2, 3], [-2, -3]]) expect(sur(x, y)).toBe(0);
});
