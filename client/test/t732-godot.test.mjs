// T732 : le 8, rue Godot-de-Mauroy, la maison jaune de `vignon` (`maisons_mauroy.py`) : à sa place, entière au-dessus des boutiques, vitrines dégagées.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const { paquet } = await charger('vignon');
/** Mètres le long de l'axe de la rue depuis la rue de Sèze, et en travers (l'est est positif). */
const axe = (x, y) => [-0.2075 * (x - 131) + 0.9782 * (y - 668), 0.9782 * (x - 131) + 0.2075 * (y - 668)];
/** Triangles qui lisent les cases de la maison dans l'atlas de façades (23 × 46 m ; 3,12 à 9,18 m par 33,9 à 38,34 m) : sommets [s, d, z]. */
const jaunes = paquet.mailles.filter(m => m.att.uv && /murs/.test(m.nom)).flatMap(m => {
  const P = m.att.position.a, U = m.att.uv.a, r = [];
  for (let i = 0; i < m.idx.length; i += 3) {
    const t = [0, 1, 2].map(j => m.idx[i + j]);
    if (t.every(v => { const u = U[2 * v] * 23, w = U[2 * v + 1] * 46; return u > 3.09 && u < 9.21 && w > 33.86 && w < 38.37; })) r.push(t.map(v => [...axe(P[3 * v], -P[3 * v + 2]), P[3 * v + 1]]));
  }
  return r;
});
const bornes = k => [Math.min(...jaunes.flat().map(q => q[k])), Math.max(...jaunes.flat().map(q => q[k]))];
/** Le mur jaune couvre-t-il le point (s, z) du front ? À 2 cm près : les positions du paquet sont arrondies. */
const couvre = (s, z) => jaunes.some(t => {
  const c = t.map((a, i) => { const b = t[(i + 1) % 3]; return ((b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (s - a[0])) / Math.hypot(b[0] - a[0], b[2] - a[2]); });
  return c.every(v => v >= -0.02) || c.every(v => v <= 0.02);
});

describe('la maison jaune du 8, rue Godot-de-Mauroy (T732)', () => {
  it('elle tient entre ses deux mitoyens, côté est, jusqu\'à 14,6 m, et nulle part ailleurs', () => {
    expect(jaunes.length).toBeGreaterThan(0);
    const [s0, s1] = bornes(0), [d0] = bornes(1), [, z1] = bornes(2);
    expect(s0).toBeCloseTo(19, 0); expect(s1).toBeCloseTo(32, 0); expect(d0).toBeGreaterThan(4); expect(z1).toBeCloseTo(14.6, 1);
  });
  it('le mur est plein du dessus des devantures à l\'attique, la corniche (12,16 à 12,48 m) à part', () => {
    const trous = []; for (let s = 19.3; s < 31.8; s += 0.37) for (let z = 4.1; z < 14.5; z += 0.31) if ((z < 12.16 || z > 12.48) && !couvre(s, z)) trous.push([s.toFixed(2), z.toFixed(2)]);
    expect(trous).toEqual([]);
  });
  it('ni les deux vitrines ni la porte ne sont murées, le mur les entoure', () => {
    for (const s of [20, 21.9, 24.4, 25.76, 27, 29.3, 31.6]) expect(couvre(s, 1.5), `s ${s}`).toBe(false);
    expect(couvre(24.85, 1.5), 'témoin : le jambage').toBe(true);
  });
});

/** Rectangles texturés des devantures du 8 : { s, d, z : bornes ; l, h : texels lus ; sens : +1 si le dessin va de gauche à droite vu de la chaussée ; rentre : +1 s'il va vers le mur }. */
const plaques = (() => {
  const tex = paquet.tex.find(t => t.nom === 'boutiques'), r = [];
  for (const m of paquet.mailles.filter(k => /-boutiques-ombre\d$/.test(k.nom))) {
    const p = m.att.position.a, u = m.att.uv.a;
    for (let i = 0; i + 5 < m.idx.length; i += 3) {
      const a = m.idx[i]; if (new Set(m.idx.slice(i, i + 6)).size !== 4 || Math.max(...m.idx.slice(i, i + 6)) !== a + 3) continue;
      const Q = [0, 1, 2, 3].map(k => [...axe(p[3 * (a + k)], -p[3 * (a + k) + 2]), p[3 * (a + k) + 1]]), b = k => [Math.min(...Q.map(q => q[k])), Math.max(...Q.map(q => q[k]))]; i += 3;
      if (b(0)[0] < 18.9 || b(0)[1] > 32.1 || b(1)[0] < 3) continue;
      // une façade se lit de la chaussée : la droite va vers le sud (`s` décroît). Une potence se lit de chaque côté : du sud, la droite rentre vers le mur (`d` croît) ; du nord, l'inverse
      const du = u[2 * a + 2] - u[2 * a], ds = Q[1][0] - Q[0][0], dd = Q[1][1] - Q[0][1];
      r.push({ s: b(0), d: b(1), z: b(2), l: Math.abs(du) * tex.l, h: Math.abs(u[2 * a + 7] - u[2 * a + 1]) * tex.h, sens: Math.sign(-ds * du), rentre: Math.sign(dd * du) });
    }
  }
  return r;
})();
const milieu = q => (q.s[0] + q.s[1]) / 2, etendue = b => b[1] - b[0];

describe('les deux devantures du 8 (T732, passe 2)', () => {
  // un nom peint à moins de 35 texels par mètre se brouille à 8 m
  const noms = plaques.filter(q => etendue(q.d) < 0.05 && etendue(q.s) > 2 && q.l > 100 && q.z[0] > 2.5);
  it('le panneau blanc de Tonegawa et le bandeau du Beckett portent leur nom, à l\'endroit, sans étirement, chacun sur sa boutique', () => {
    expect(noms.length).toBe(2); const [b, t] = noms.sort((x, y) => milieu(x) - milieu(y));
    expect(b.s[0]).toBeGreaterThan(19.1); expect(b.s[1]).toBeLessThan(24.6); expect(etendue(b.s)).toBeCloseTo(2.5, 1);
    expect(t.s[0]).toBeGreaterThan(26.6); expect(t.s[1]).toBeLessThan(32); expect(etendue(t.s)).toBeCloseTo(4.7, 1);
    for (const q of noms) { expect(q.sens).toBe(1); expect(q.l / etendue(q.s)).toBeGreaterThan(80); expect(q.l / etendue(q.s) / (q.h / etendue(q.z))).toBeCloseTo(1, 1); }
  });
  it('chaque boutique a son enseigne en potence, lisible dans les deux sens de la rue, au-dessus des têtes et sans toucher la chaussée', () => {
    const P = plaques.filter(q => etendue(q.s) < 0.02 && etendue(q.d) > 0.4); expect(P.length).toBe(4);
    for (const [s, l, h] of [[24.53, 0.64, 0.64], [26.67, 0.6, 1.06]]) {
      const F = P.filter(q => Math.abs(milieu(q) - s) < 0.1); expect(F.length, `s ${s}`).toBe(2);
      F.sort((x, y) => milieu(x) - milieu(y)); expect(F.map(q => q.rentre)).toEqual([1, -1]);
      for (const q of F) { expect(etendue(q.d)).toBeCloseTo(l, 1); expect(etendue(q.z)).toBeCloseTo(h, 1); expect(q.z[0]).toBeGreaterThan(2.7); expect(5.1 - q.d[0]).toBeLessThan(1.1); }
    }
  });
  it('les rideaux de fer du Beckett ferment ses baies jusqu\'au trottoir', () => {
    const R = plaques.filter(q => etendue(q.d) < 0.05 && etendue(q.z) > 2.5 && etendue(q.s) > 4); expect(R.length).toBe(1);
    expect(milieu(R[0])).toBeCloseTo(21.95, 0); expect(R[0].z[0]).toBeLessThan(0.2);
  });
});
