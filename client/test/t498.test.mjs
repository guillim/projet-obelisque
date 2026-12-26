// T498 : la cour Carrée, lue dans son paquet : arcades vraiment creusées sur les quatre fronts, passages qu'on parcourt et que ferme une grille,
// douze bancs au devant libre, et 75 % du budget au plus.
import { beforeAll, expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';
import { PLAFONDS } from './lieu/regles.mjs';

const CX = 1398.26, CY = 45.3, A = 6.76 * Math.PI / 180, ca = Math.cos(A), sa = Math.sin(A);
const jeu = (u, v) => [CX + u * ca - v * sa, CY + u * sa + v * ca];
let L, K, T;
beforeAll(async () => {
  L = await charger('carree'); K = preparer(L.cat, L.paquet); T = [];
  for (const m of L.paquet.mailles.filter(m => m.nom !== 'porte')) {
    const p = m.att.position.a, S = i => { const x = p[3 * i] - CX, y = -p[3 * i + 2] - CY; return [x * ca + y * sa, y * ca - x * sa, p[3 * i + 1]]; };
    for (let i = 0; i < m.idx.length; i += 3) T.push([S(m.idx[i]), S(m.idx[i + 1]), S(m.idx[i + 2])]);
  }
}, 60_000);
/** Distance du centre de la cour à la première face touchée vers le front `f` (0 est, 1 nord, 2 ouest, 3 sud), à `s` m de son milieu et `z` m de haut. */
function fond(f, s, z) {
  const c = [1, 0, -1, 0][f], d = [0, 1, 0, -1][f]; let r = Infinity;
  for (const t of T) {
    const [a, b, e] = t.map(q => [q[1] * c - q[0] * d, q[2], q[0] * c + q[1] * d]), D = (b[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (b[1] - a[1]); if (Math.abs(D) < 1e-9) continue;
    const u = ((s - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (z - a[1])) / D, v = ((b[0] - a[0]) * (z - a[1]) - (s - a[0]) * (b[1] - a[1])) / D, p = a[2] + u * (b[2] - a[2]) + v * (e[2] - a[2]);
    if (u >= 0 && v >= 0 && u + v <= 1 && p > 40 && p < r) r = p;
  }
  return r;
}
const atteint = (u, v) => K.g[K.G.c(...jeu(u, v))] === 2;

it.each([0, 1, 2, 3])('front %i : la fenêtre du rez est au fond d\'une arcade creusée, le pilastre devant le mur', f => {
  // travée centrée à 24,25 m, trumeau au droit du pilastre à 21,85 m
  for (const s of [-1, 1]) expect(fond(f, s * 24.3, 4) - fond(f, s * 21.85, 4), `côté ${s}`).toBeGreaterThan(0.5);
});
it('les quatre passages se parcourent, les trois du fond s\'arrêtent à leur grille', () => {
  for (const [u, v] of [[-70, 0], [63, 0], [0, 63], [0, -63]]) expect(atteint(u, v), `${u},${v}`).toBe(true);
  for (const [u, v] of [[68, 0], [0, 68], [0, -68]]) expect(atteint(u, v), `${u},${v}`).toBe(false);
});
it('douze bancs du relevé, chacun abordable du côté de la cour', () => {
  const bancs = L.paquet.sim.solides.filter(s => s.tag === 'zone-banc'); expect(bancs.length).toBe(12);
  for (const b of bancs) { const x = b.x - CX, y = b.y - CY, r = Math.hypot(x, y); expect(K.g[K.G.c(b.x - x / r * 1.6, b.y - y / r * 1.6)], `${b.x},${b.y}`).toBe(2); }
});
it('75 % du budget d\'un lieu au plus', () => {
  const tri = L.paquet.mailles.reduce((n, m) => n + m.idx.length / 3, 0); expect(tri).toBeLessThanOrEqual(PLAFONDS.triangles * 0.75); expect(L.paquet.mailles.length).toBeLessThanOrEqual(26);
});
