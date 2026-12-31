// T726 : porte fermée, la rue des Mathurins continue derrière la barrière de `tronchet` au lieu de finir à 40 m sur une maison en travers, et
// tout ce qui la prolonge s'en va quand `vignon` est montré ; les coins où la voiture accrochait un potelet.
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const { paquet: tronchet } = await charger('tronchet'), { paquet: vignon } = await charger('vignon'), { paquet: madeleine } = await charger('madeleine');
/** Triangles [[x, y, z] × 3] des façades de `tronchet` : `ouverte`, sans ce que la porte de `vignon` ôte. */
const murs = ouverte => tronchet.mailles.filter(m => /^tronchet-(murs|pierre)/.test(m.nom)).flatMap(m => {
  const P = m.att.position.a, r = [], n = m.idx.length, parts = m.coupes ?? [], pris = new Set();
  let k = n; for (const c of [...parts].reverse()) { k -= c[1] * 3; if (c[0] === 'vignon' || c[0] === 'vignon/voisin') for (let i = k; i < k + c[1] * 3; i += 3) pris.add(i); }
  for (let i = 0; i < n; i += 3) if (!ouverte || !pris.has(i)) r.push([0, 1, 2].map(j => { const v = 3 * m.idx[i + j]; return [P[v], -P[v + 2], P[v + 1]]; }));
  return r;
});
/** Distance (m) de la première façade touchée depuis (x, y, z) au cap donné, à plat ; Infinity : rien. */
function portee(T, x, y, z, cap) {
  const dx = Math.cos(cap), dy = Math.sin(cap); let loin = Infinity;
  for (const t of T) {
    const c = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if ((a[2] - z) * (b[2] - z) < 0) { const k = (z - a[2]) / (b[2] - a[2]); c.push([a[0] + (b[0] - a[0]) * k - x, a[1] + (b[1] - a[1]) * k - y]); } }
    if (c.length !== 2) continue;
    const [u, v] = c.map(p => p[0] * dy - p[1] * dx); if (u * v > 0 || u === v) continue;
    const k = u / (u - v), d = (c[0][0] + (c[1][0] - c[0][0]) * k) * dx + (c[0][1] + (c[1][1] - c[0][1]) * k) * dy; if (d > 0.5 && d < loin) loin = d;
  }
  return loin;
}
const CAP = 19.5 * Math.PI / 180, YEUX = [[4, 951.5], [10, 951.3], [12, 953]], FERMEE = murs(false), OUVERTE = murs(true);

describe('rue Vignon réunie aux nouveaux noms (T726)', () => {
  it('porte fermée, la rue des Mathurins se voit sur 65 m au moins, et une façade la ferme', () => {
    const d = YEUX.map(([x, y]) => portee(FERMEE, x, y, 2.5, CAP)); expect(Math.min(...d)).toBeGreaterThan(65); expect(Math.max(...d)).toBeLessThan(90);
  });
  it('`vignon` montré, plus aucune façade de `tronchet` dans sa rue des Mathurins', () => {
    const la = T => T.filter(t => t.every(q => { const s = (q[0] - 37.5) * Math.cos(CAP) + (q[1] - 959.9) * Math.sin(CAP), l = (q[1] - 959.9) * Math.cos(CAP) - (q[0] - 37.5) * Math.sin(CAP); return s > 4 && s < 54 && Math.abs(l) < 9; })).length;
    expect(la(FERMEE)).toBeGreaterThan(20); expect(la(OUVERTE)).toBe(0);
  });
  it('aucun potelet dans le balayage d\'une voiture aux coins où elle accrochait : Sèze et place, Vignon, Godot aux deux bouts', () => {
    const pres = (p, x, y, r) => p.sim.solides.filter(s => s.tag === 'zone-potelet' && Math.hypot(s.x - x, s.y - y) < r).map(s => [s.x, s.y]);
    expect(pres(madeleine, 62.4, 664.9, 2)).toEqual([]); expect(pres(vignon, 75.94, 670.92, 1)).toEqual([]); for (const [x, y, r] of [[127.93, 672.36, 1.4], [63.86, 965.26, 0.6]]) expect(pres(vignon, x, y, r)).toEqual([]);
    expect(pres(vignon, 75.8, 673.7, 1), 'témoin').toHaveLength(1); expect(pres(madeleine, 43, 664, 12).length, 'témoin').toBeGreaterThan(0);
  });
});
