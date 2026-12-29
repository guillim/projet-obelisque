// T783, étape 4 : arbres, mobilier et bateaux de `bourbon`. Couronnes au-dessus des têtes, passage libre à la porte ouest, bancs au devant libre, péniches sur l'eau.
import { beforeAll, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

const OUEST = [-264.7, -451.3], SORTIE = [-0.88478, -0.46601];
let p, solides, feuilles, arbres;
const suite = (P, n) => Array.from({ length: P.length / n }, (_, i) => [...P.slice(i * n, i * n + n)]);
const sortie = (x, y) => { const dx = x - OUEST[0], dy = y - OUEST[1]; return [dx * SORTIE[0] + dy * SORTIE[1], dx * SORTIE[1] - dy * SORTIE[0]]; };

beforeAll(async () => {
  p = (await charger('bourbon', true, process.env.T783_PAQUET && { fichier: process.env.T783_PAQUET, version: Number(process.env.T783_VERSION) })).paquet;
  solides = p.sim.solides; arbres = suite(p.inst.find(i => i.nom === 'platanes').poses, 5).map(([x, , z, , e]) => [x, -z, e]);
  feuilles = suite(p.mailles.find(m => m.nom === 'bourbon-platanes').att.position.a, 3).map(([x, h, z]) => [x, -z, h]);
});

it('les arbres du relevé, deux fois plus qu’avant, à des tailles différentes', () => {
  expect(arbres.length).toBeGreaterThan(80); const e = arbres.map(a => a[2]); expect(Math.max(...e) / Math.min(...e)).toBeGreaterThan(1.6);
});

it('chaque tronc porte sa couronne, dont le bas laisse passer la caméra ; plus haut devant la porte ouest', () => {
  for (const [x, y, e] of arbres) {
    const f = feuilles.filter(q => q[2] > 2 && Math.hypot(q[0] - x, q[1] - y) < 5.5 * e), bas = Math.min(...f.map(q => q[2])), porte = Math.hypot(x - OUEST[0], y - OUEST[1]) < 40;
    expect(f.length, `${x} ; ${y}`).toBeGreaterThan(12); expect(bas, `${x} ; ${y}`).toBeGreaterThan(porte ? 6.9 : 4.2);
  }
});

it('rien ne ferme le passage de la porte ouest, et des bacs le bordent des deux côtés', () => {
  const pres = solides.filter(s => /arbre|jardiniere|banc|borne|reverbere|corbeille/.test(s.tag) && s.hw < 2 && s.hh < 2).map(s => [s, ...sortie(s.x, s.y)]).filter(([, d]) => d < -1.5 && d > -28);
  expect(pres.length).toBeGreaterThan(8);
  for (const [s, , t] of pres) expect(Math.abs(t), `${s.tag} ${s.x} ; ${s.y}`).toBeGreaterThan(6.9);
  const bacs = pres.filter(([s]) => s.tag === 'zone-jardiniere' && s.hh > 1 && s.hh < 1.3); expect(bacs.some(b => b[2] > 0)).toBe(true); expect(bacs.some(b => b[2] < 0)).toBe(true);
});

it('bancs vers le fleuve : personne n’est assis dans un tronc ni dans un poteau', () => {
  const bancs = p.vie.mobilier.filter(m => m[0] === 'banc'); expect(bancs.length).toBeGreaterThan(9);
  for (const [, x, y, h] of bancs) for (const k of [0.8, 1.5]) for (const t of [-0.5, 0, 0.5]) {
    const a = x + Math.cos(h) * k - Math.sin(h) * t, b = y + Math.sin(h) * k + Math.cos(h) * t;
    for (const s of solides) { const c = s.ca ?? 1, q = s.sa ?? 0, u = (a - s.x) * c + (b - s.y) * q, v = -(a - s.x) * q + (b - s.y) * c; expect(Math.abs(u) < s.hw + 0.25 && Math.abs(v) < s.hh + 0.25, `banc ${x} ; ${y} contre ${s.tag}`).toBe(false); }
  }
});

it('réverbères des deux côtés du quai, effacés devant la caméra, deux niveaux', () => {
  const i = p.inst.find(q => q.nom === 'i-reverbere'); expect(i.mat).toBe('vcFlat-efface'); expect(i.niveaux[0]).toEqual(['reverbere-loin', 40]); expect(i.poses.length / 5).toBeGreaterThan(18);
});

it('trois péniches au ras de l’eau, au nord du quai, leur timonerie plus haute que la chaussée', () => {
  const m = p.mailles.filter(q => /mobilier/.test(q.nom)).flatMap(q => suite(q.att.position.a, 3)).map(([x, h, z]) => [x, -z, h]);
  for (const x of [-113, -158, -213]) { const b = m.filter(q => Math.abs(q[0] - x) < 16 && q[2] < -1.8 && q[2] > -3); expect(b.length, `coque ${x}`).toBeGreaterThan(8); const haut = Math.max(...m.filter(q => Math.abs(q[0] - x) < 19 && q[1] > Math.min(...b.map(v => v[1])) + 2.2 && b.some(v => Math.hypot(v[0] - q[0], v[1] - q[1]) < 3)).map(q => q[2])); expect(haut).toBeGreaterThan(1.4); }
});

it('B1199 : l’immeuble du bout ouest est fermé à son décroché (le ciel se voyait au travers)', () => {
  const m = p.mailles.find(q => q.nom === 'bourbon-palais'), P = suite(m.att.position.a, 3), T = suite(m.idx.a ?? m.idx, 3);
  const pres = T.map(t => t.map(i => P[i])).filter(t => t.every(([x, , z]) => x > -263.1 && x < -261.4 && -z > -505.4 && -z < -504.5)), dans = (k, f) => f(...pres.flat().map(q => q[k]));
  expect(pres.length).toBe(2); expect(dans(1, Math.min)).toBeLessThan(0.05); expect(dans(1, Math.max)).toBeGreaterThan(9);
  expect(dans(0, Math.min)).toBeLessThan(-262.8); expect(dans(0, Math.max)).toBeGreaterThan(-261.75);
});
