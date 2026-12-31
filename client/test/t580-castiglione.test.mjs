// T580 (B1072) : du jardin des Tuileries, sur la bande nord près de la porte de Castiglione, la colonne Vendôme se voit au bout de sa rue. La vraie
// géométrie du lointain, sans les triangles que `vendome-loin` replie quand un lieu la redessine.
import { expect, it } from 'vitest';
import { trianglesVendome, VENDOME_LOIN } from '../src/decor/vendome-loin';
import { place } from './lieu/monde.mjs';

const COLONNE = [452, 464.8];
/** Triangles [x, hauteur, y] × 3 de la rue de Rivoli et de la ville lointaines ; `T` : ceux que l'interrupteur replie. */
const P = place(), tris = nom => { const { attributes: { position: { array: p } }, index: { array: a } } = P.find(q => q.nom === nom).geo, o = []; for (let i = 0; i < a.length; i += 3) o.push([a[i], a[i + 1], a[i + 2]].map(k => [p[k * 3], p[k * 3 + 1], -p[k * 3 + 2]])); return o; };
const geo = P.find(q => q.nom === 'lointain-ville').geo, plies = new Set(trianglesVendome(geo).map(i => i / 3)), ville = tris('lointain-ville'), rue = tris('rivoli-loin');
/** Distance du premier triangle touché de l'œil `o` vers `b` (1 : le point `b`), par Möller-Trumbore. */
function premier(T, o, b) {
  const d = b.map((v, k) => v - o[k]), sub = (u, v) => u.map((x, k) => x - v[k]), cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  let t0 = Infinity;
  for (const [A, B, C] of T) { const e = sub(B, A), f = sub(C, A), h = cr(d, f), q = dot(e, h); if (Math.abs(q) < 1e-9) continue;
    const s = sub(o, A), u = dot(s, h) / q; if (u < 0 || u > 1) continue; const w = cr(s, e), v = dot(d, w) / q; if (v < 0 || u + v > 1) continue; const t = dot(f, w) / q; if (t > 1e-4 && t < t0) t0 = t; }
  return t0;
}

it('de la bande nord du jardin, la colonne ferme la rue de Castiglione de 20 à 43 m de haut', () => {
  for (const [x, y] of [[404, 150], [409, 150], [406, 146]]) for (const h of [20, 30, 40, 43]) {
    const o = [x, 1.7, y], L = Math.hypot(COLONNE[0] - x, COLONNE[1] - y), t = premier([...ville, ...rue], o, [COLONNE[0], h, COLONNE[1]]);
    // le premier triangle touché est celui de la colonne : à moins de 4 m de son axe
    expect(Math.abs(t - 1) * L, `(${x} ; ${y}), ${h} m`).toBeLessThan(4);
  }
  // rien ne la double : juste à côté, le ciel au-dessus des toits
  for (const dx of [-6, 6]) expect(premier([...ville, ...rue], [406, 1.7, 150], [COLONNE[0] + dx, 40, COLONNE[1]])).toBe(Infinity);
});
it('rue, place et colonne partent en entier avec l\'interrupteur', () => {
  const dedans = ville.map((t, i) => [t, i]).filter(([t]) => t.some(([x, , y]) => x > VENDOME_LOIN.x[0] && x < VENDOME_LOIN.x[1] && y > VENDOME_LOIN.y[0] && y < VENDOME_LOIN.y[1]) && t.some(q => q[1] > 0.5));
  expect(dedans.length).toBeGreaterThan(200); for (const [, i] of dedans) expect(plies.has(i)).toBe(true);
  expect(Math.max(...ville.filter((_, i) => plies.has(i)).flat().map(q => q[1]))).toBeCloseTo(44.3, 1);
});
