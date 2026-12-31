// T825, étape 3 : la Sainte-Chapelle en relief (baies au fond, gâbles devant, contreforts, pinacles, flèche ajourée) et les piliers sculptés de la grille du Mai.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('orfevres'), k = preparer(cat, paquet);
const { cite, grilles } = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../tools/lieux/orfevres/fiche.json'), 'utf8')).paquet.style.fleuve;
const triangles = (nom, pose = [0, 0, 0]) => paquet.mailles.filter(m => nom.test(m.nom)).flatMap(m => {
  const p = m.att.position.a, q = m.idx, T = [], a = pose[2] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < q.length; i += 3) T.push([0, 1, 2].map(e => { const o = q[i + e] * 3, x = p[o] - pose[0], y = -p[o + 2] - pose[1]; return [x * c + y * s, y * c - x * s, p[o + 1]]; }));
  return T;
});
const aire = ([a, b, c]) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; };
const C = triangles(/^orfevres-chapelle/, cite.chapelle.pose);
/** Le pourtour (u vers le chevet, v vers le nord) : quatre travées par flanc, cinq pans au chevet. */
const BORD = [...[0, 1, 2, 3, 4].map(i => [6.75 * i, -5.8]), [31.3, -4.5], [33.8, -1.7], [33.8, 1.7], [31.3, 4.5], ...[4, 3, 2, 1, 0].map(i => [6.75 * i, 5.8])], PANS = BORD.slice(1).map((b, i) => [BORD[i], b]).filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 2);
/** Triangles debout devant un pan, entre deux saillies et deux hauteurs, à l'intérieur de sa largeur. */
const devant = ([a, b], d0, d1, z0, z1) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return C.filter(T => T.every(([u, v, z]) => { const s = (u - a[0]) * t[0] + (v - a[1]) * t[1], d = (u - a[0]) * t[1] - (v - a[1]) * t[0]; return s > 0.3 && s < l - 0.3 && d > d0 && d < d1 && z > z0 && z < z1; })).reduce((s, T) => s + aire(T), 0); };

describe('Sainte-Chapelle et grille du Mai (T825, étape 3)', () => {
  it('treize pans : une baie de 18 m au nu du mur, et un gâble 80 cm devant elle', () => {
    expect(PANS).toHaveLength(13);
    for (const p of PANS) { const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), w = l - (l > 5 ? 1.24 : 0.84); expect(devant(p, -0.05, 0.05, 10.5, 28.7), `baie ${p}`).toBeCloseTo(w * 18, 0); expect(devant(p, 0.75, 0.85, 22.3, 33.1), `gâble ${p}`).toBeCloseTo(w * 10.6, 0); }
  });
  it('un contrefort et son pinacle entre deux pans, à 2 m au moins du mur, au-dessus de l\'égout', () => {
    for (const [u, v] of BORD.slice(1, -1)) { const l = Math.hypot(u - 27, v), n = u <= 27 ? [0, Math.sign(v)] : [(u - 27) / l, v / l], T = C.filter(T => T.every(([x, y, z]) => Math.abs((x - u) * n[1] - (y - v) * n[0]) < 1.4 && (x - u) * n[0] + (y - v) * n[1] > 0.2 && (x - u) * n[0] + (y - v) * n[1] < 3.3 && z > 30.3)); const haut = Math.max(0, ...T.flat().map(q => q[2])); expect(haut, `${u} ; ${v}`).toBeGreaterThan(36); expect(haut, `${u} ; ${v}`).toBeLessThan(38); }
  });
  it('la flèche : deux étages à jour qu\'on voit des deux côtés, une aiguille qui s\'effile, la croix à 75,75 m', () => {
    const F = C.filter(T => T.every(([u, v, z]) => Math.hypot(u - 21.3, v) < 4 && z > 45)); expect(Math.max(...F.flat().map(q => q[2]))).toBeCloseTo(75.75, 1);
    for (const [z0, z1, r] of [[45.5, 51.9, 1.55], [50.8, 56.4, 1.2]]) {
      const E = F.filter(T => T.every(([u, v, z]) => Math.abs(Math.hypot(u - 21.3, v) - r / (2 * Math.sin(Math.PI / 8))) < 0.02 && (Math.abs(z - z0) < 0.02 || Math.abs(z - z1) < 0.02)));
      // huit pans de deux triangles, à l'endroit et à l'envers
      expect(E, `étage ${z0}`).toHaveLength(32);
    }
    const r = z => Math.max(0, ...F.flat().filter(q => Math.abs(q[2] - z) < 0.6).map(q => Math.hypot(q[0] - 21.3, q[1]))); expect(r(74.2)).toBeLessThan(0.8); expect(r(54.6)).toBeGreaterThan(1.2);
  });
  it('les piliers de la grille : socle, corniche et urne en relief autour d\'un solide resté fermé', () => {
    expect(cite.piliers).toHaveLength(2);
    for (const { centre: [x, y], cote, haut } of cite.piliers) {
      const T = triangles(/^orfevres-chapelle/).flat().filter(q => Math.hypot(q[0] - x, q[1] - y) < 2), large = (z0, z1) => Math.max(...T.filter(q => q[2] >= z0 && q[2] <= z1).map(q => Math.abs(q[0] - x)));
      expect(large(2, haut - 0.9)).toBeCloseTo(cote / 2 + 0.02, 1); expect(large(0, 0.5)).toBeGreaterThan(cote / 2 + 0.12); expect(large(haut - 0.3, haut)).toBeGreaterThan(cote / 2 + 0.3); expect(Math.max(...T.map(q => q[2]))).toBeCloseTo(haut + 1.86, 1);
      for (const d of [-0.5, 0, 0.5]) expect(k.monde.statics.some(s => { const c = s.ca ?? 1, n = s.sa ?? 0, u = x + cote / 2 - 0.1 - s.x, v = y + d - s.y; return Math.abs(u * c + v * n) <= s.hw + 0.3 && Math.abs(v * c - u * n) <= s.hh + 0.3; }), `solide ${y + d}`).toBe(true);
    }
  });
  it('un couronnement de volutes dorées au-dessus de chaque vantail', () => {
    const T = triangles(/^orfevres-(mobilier|volumes)/);
    for (const g of grilles) for (const [s, w, h] of g.or.rinceaux) { const [a, b] = g.ligne, l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; for (const c of [-1, 1]) expect(T.filter(V => V.every(([x, y, z]) => { const u = ((x - a[0]) * t[0] + (y - a[1]) * t[1] - s) * c, d = Math.abs((x - a[0]) * t[1] - (y - a[1]) * t[0]); return u > (g.or.motif ? 0.65 : 0.02) && u < w + 0.3 && d < 0.1 && z > g.haut + 0.3 && z < g.haut + h * 1.3; })).length, `${s} ${c}`).toBeGreaterThan(60); }
  });
});
