// T823, correction après relecture : sur le paquet livré, les deux bouts du fossé sont murés, la bouche de métro porte son nom, la stèle de verre
// est là, les roues des autocars sont rondes, et le relief des boutiques n'est pas versé deux fois. Tout était rouge sur le paquet v10, sauf le relief.
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { charger } from './lieu/index.mjs';

const { cat } = await charger('colonnade'), texte = fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length), A = 6.76 * Math.PI / 180, C = Math.cos(A), S = Math.sin(A);
const local = (x, y) => [(x - 1541.5) * C + (y - 53) * S, (y - 53) * C - (x - 1541.5) * S];
/** Triangles des maillages retenus, dans le repère du lieu : u vers l'est, v vers le nord, z en haut. */
const faces = tri => paquet.mailles.filter(m => tri(m.nom)).flatMap(m => {
  const p = m.att.position.a, P = i => [...local(p[i * 3], -p[i * 3 + 2]), p[i * 3 + 1]];
  return Array.from({ length: m.idx.length / 3 }, (_, k) => [0, 1, 2].map(j => P(m.idx[k * 3 + j])));
});
/** Distance du premier triangle tourné vers l'œil, de `o` vers `d` ; infini si rien. */
function rayon(F, o, d) {
  let r = Infinity;
  for (const [a, b, c] of F) {
    const e = [0, 1, 2].map(i => b[i] - a[i]), f = [0, 1, 2].map(i => c[i] - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const vn = n[0] * d[0] + n[1] * d[1] + n[2] * d[2]; if (vn > -1e-9) continue;
    const t = (n[0] * (a[0] - o[0]) + n[1] * (a[1] - o[1]) + n[2] * (a[2] - o[2])) / vn; if (t < 0.05 || t > r) continue;
    const q = [0, 1, 2].map(i => o[i] + d[i] * t), dans = (u, w) => (w[0] - u[0]) * ((q[1] - u[1]) * n[2] - (q[2] - u[2]) * n[1]) + (w[1] - u[1]) * ((q[2] - u[2]) * n[0] - (q[0] - u[0]) * n[2]) + (w[2] - u[2]) * ((q[0] - u[0]) * n[1] - (q[1] - u[1]) * n[0]) >= -1e-6;
    if (dans(a, b) && dans(b, c) && dans(c, a)) r = t;
  }
  return r;
}
const pres = (F, u, v, r) => F.filter(t => t.every(p => Math.hypot(p[0] - u, p[1] - v) < r));

describe('T823, correction après relecture', () => {
  it('aux deux bouts ouest du fossé, tout regard lancé du parapet s\'arrête sur la pierre', () => {
    const F = faces(n => n.startsWith('colonnade-masses')), trous = [];
    for (const [x, y, va, vb] of [[1498, 138.1, 96.6, 112.4], [1516.6, -31.7, -94.4, -78.2]]) {
      const [u, v] = local(x, y);
      for (let w = va; w <= vb; w += 0.79) for (const z of [-5.5, -3, -1, -0.2, 0.4, 0.8]) {
        const d = [-90 - u, w - v, z - 2.6], l = Math.hypot(...d);
        if (rayon(F, [u, v, 2.6], d.map(q => q / l)) > l + 0.6) trous.push([+w.toFixed(2), z]);
      }
    }
    expect(trous).toEqual([]);
  });
  it('la bouche de métro porte un nom en traits sur ses deux faces, et deux lampes au-dessus', () => {
    const [u, v] = local(1536.8, 154.4), F = pres(faces(n => n.startsWith('colonnade-mobilier')), u, v, 3), nom = F.filter(t => t.every(p => p[2] > 2.66 && p[2] < 3.04));
    // un trait de lettre : long et mince ; l'ancien panneau n'en avait aucun
    const traits = nom.filter(t => { const l = [0, 1, 2].map(i => Math.hypot(...[0, 1, 2].map(k => t[i][k] - t[(i + 1) % 3][k]))).sort((a, b) => a - b); return l[0] < 0.05 && l[2] < 0.4; });
    const vers = s => traits.filter(([a, b, c]) => Math.sign((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) === s).length;
    expect(vers(1)).toBeGreaterThan(50); expect(vers(-1)).toBe(vers(1));
    expect(Math.max(...F.flat().map(p => p[2]))).toBeGreaterThan(4.1);
  });
  it('la stèle de verre se dresse dans la pelouse nord', () => {
    const F = pres(faces(n => n.startsWith('colonnade-mobilier')), 17.95, 43.3, 0.6); expect(Math.max(...F.flat().map(p => p[2]))).toBeCloseTo(2.525, 1);
    expect(rayon(F, [17.95, 40, 1.5], [0, 1, 0])).toBeCloseTo(3.25, 1); expect(rayon(F, [17.95, 47, 1.5], [0, -1, 0])).toBeCloseTo(3.65, 1);
  });
  it('les pneus des trois autocars ont au moins seize pans', () => {
    const F = faces(n => n.startsWith('colonnade-mobilier'));
    for (const v of [33, 48.4, 63.8]) {
      // roue avant, flanc est : les points du pneu à 49 cm de son moyeu (3,75 m vers le nez, au sud)
      const P = new Set(F.flat().filter(p => p[0] > -9 && p[0] < -8.8 && Math.abs(Math.hypot(p[1] - (v - 3.75), p[2] - 0.5) - 0.49) < 0.012).map(p => p.slice(1).map(q => q.toFixed(2)).join()));
      expect(P.size, `car à v ${v}`).toBeGreaterThanOrEqual(16);
    }
  });
  it('le relief des boutiques n\'est dessiné qu\'une fois', () => {
    const cle = t => t.map(p => p.map(q => q.toFixed(2)).join()).sort().join('|'), propre = faces(n => n === 'colonnade-boutiques-relief').map(cle), ailleurs = new Set(faces(n => n !== 'colonnade-boutiques-relief').map(cle));
    expect(propre.length).toBeGreaterThan(0); expect(propre.filter(c => ailleurs.has(c)).length).toBe(0);
  });
});
