// B1080 : Notre-Dame-de-Lorette est le même bâtiment dans `peletier` et dans `maubeuge1` (`tools/lieux/commun/lorette.py`) : même portique,
// même pierre des deux côtés de la porte. B1081 : le centre du carrefour Magenta porte la peinture, les feux et les îlots relevés sur
// l'orthophoto de l'IGN et les photos de 2025. Échoue sur `peletier` v14, `maubeuge1` v12 (église de boîtes) et `maubeuge3` v12 (centre nu).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const style = n => JSON.parse(fs.readFileSync(new URL(`../../tools/lieux/${n}/fiche.json`, import.meta.url), 'utf8')).paquet.style;
const COLONNES = [-6.15, -2.05, 2.05, 6.15];

/** Triangles `vcFlat` de l'église dans son repère : u en travers, w le long de la nef depuis le portail, z la hauteur, et la teinte moyenne. */
async function eglise(nom) {
  const { paquet: P } = await charger(nom), [ex, ey, cap] = style(nom).volumes.find(v => v.genre === 'eglise_loin').axe, k = cap * Math.PI / 180, T = [];
  for (const m of P.mailles) {
    if (m.modele || m.mat !== 'vcFlat') continue;
    const p = m.att.position.a, c = m.att.color, pas = c.a.length / (p.length / 3);
    for (let i = 0; i < m.idx.length; i += 3) {
      const S = [0, 1, 2].map(j => { const q = m.idx[i + j], x = p[3 * q] - ex, y = -p[3 * q + 2] - ey; return { u: x * Math.sin(k) - y * Math.cos(k), w: x * Math.cos(k) + y * Math.sin(k), z: p[3 * q + 1], c: [0, 1, 2].map(n => c.a[pas * q + n]) }; });
      const g = f => (f(S[0]) + f(S[1]) + f(S[2])) / 3;
      T.push({ u: g(s => s.u), w: g(s => s.w), z: g(s => s.z), c: [0, 1, 2].map(n => g(s => s.c[n])) });
    }
  }
  return T.filter(t => Math.abs(t.u) < 18 && t.w > -10 && t.w < 66);
}
const entre = (v, a, b) => v > a && v < b;

describe('B1080 : Notre-Dame-de-Lorette', () => {
  it.each(['peletier', 'maubeuge1'])('%s : quatre colonnes à chapiteau, un entre-colonnement vide et une dédicace', async nom => {
    const T = await eglise(nom), devant = T.filter(t => entre(t.w, -5.2, -2.2));
    for (const x of COLONNES) {
      expect(devant.filter(t => Math.abs(t.u - x) < 0.8 && entre(t.z, 3, 13)).length, `fût ${x}`).toBeGreaterThan(8);
      expect(devant.filter(t => Math.abs(t.u - x) < 1.1 && entre(t.z, 13.1, 15)).length, `chapiteau ${x}`).toBeGreaterThan(20);
    }
    for (const x of [-4.1, 0, 4.1]) expect(devant.filter(t => Math.abs(t.u - x) < 0.8 && entre(t.z, 3, 13)).length, `vide ${x}`).toBe(0);
    expect(T.filter(t => t.w < -4 && entre(t.z, 15, 17) && Math.abs(t.u) < 7).length).toBeGreaterThan(80);
  });
  it('la pierre a la même teinte dans les deux paquets, de face et de côté', async () => {
    const [A, B] = await Promise.all(['peletier', 'maubeuge1'].map(eglise));
    const teinte = (T, dans) => { const L = T.filter(dans); expect(L.length).toBeGreaterThan(8); return [0, 1, 2].map(n => L.reduce((s, t) => s + t.c[n], 0) / L.length); };
    for (const [ou, dans] of [['fûts', t => entre(t.w, -5.2, -2.2) && entre(t.z, 3, 13)], ['fronton', t => t.w < -2 && entre(t.z, 17, 21)], ['tour', t => entre(t.w, 48, 57) && entre(t.z, 24, 34)]]) {
      const a = teinte(A, dans), b = teinte(B, dans); console.log(`B1080, ${ou} : ${a.map(v => v.toFixed(3))} et ${b.map(v => v.toFixed(3))}`);
      for (let n = 0; n < 3; n++) expect(Math.abs(a[n] / b[n] - 1), `${ou}, canal ${n}`).toBeLessThan(0.12);
    }
  });
});

describe('B1081 : centre du carrefour Magenta', () => {
  const st = style('maubeuge3'), [ox, oy, cap] = st.repere, a = (cap - 90) * Math.PI / 180, lieu = (x, y) => [(x - ox) * Math.cos(a) + (y - oy) * Math.sin(a), (y - oy) * Math.cos(a) - (x - ox) * Math.sin(a)];
  it('la peinture relevée est au sol là où l’orthophoto la montre', async () => {
    const { paquet: P } = await charger('maubeuge3'), Q = [];
    for (const m of P.mailles.filter(q => /-peinture/.test(q.nom))) { const p = m.att.position.a; for (let i = 0; i < p.length / 3; i += 4) { let x = 0, y = 0; for (let j = 0; j < 4; j++) { const q = lieu(p[3 * (i + j)], -p[3 * (i + j) + 2]); x += q[0] / 4; y += q[1] / 4; } Q.push([x, y]); } }
    // milieux lus sur l'orthophoto : ligne d'arrêt au nord du terre-plein, au sud, axe pointillé du boulevard, filet de la rue de Dunkerque
    for (const [nom, x0, y0, x1, y1] of [['arrêt nord', -5.9, 368.9, -8, 364.5], ['arrêt sud', -4.6, 361.7, -7.3, 356.4], ['axe', -2.2, 362.95, 18.6, 364.75], ['filet', 3.4, 375.9, 6, 379.3]]) {
      const L = Math.hypot(x1 - x0, y1 - y0), n = Q.filter(([x, y]) => { const s = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / L, d = Math.abs((x - x0) * (y1 - y0) - (y - y0) * (x1 - x0)) / L; return s > 0 && s < L && d < 0.1; }).length;
      expect(n, nom).toBeGreaterThanOrEqual(Math.floor(L * 0.6));
    }
  });
  it('un feu sur le terre-plein, un sur l’îlot, un à l’angle sud-ouest, et une place libre autour', async () => {
    const { paquet: P } = await charger('maubeuge3'), F = P.sim.solides.filter(s => s.tag === 'zone-feu').map(s => lieu(s.x, s.y));
    for (const [x, y] of [[-3.5, 363.45], [-1.5, 374], [-6, 354.7]]) expect(F.filter(q => Math.hypot(q[0] - x, q[1] - y) < 0.05).length, `${x}, ${y}`).toBe(1);
    const dur = P.sim.solides.filter(s => s.z > 0.3).map(s => [...lieu(s.x, s.y), Math.max(s.hw, s.hh)]);
    // on traverse le carrefour du passage sud à l'îlot sans rien toucher
    for (let y = 357; y <= 369; y++) expect(dur.filter(q => Math.hypot(q[0] - 1.2, q[1] - y) < q[2] + 0.6).length, `passage ${y}`).toBe(0);
  });
});
