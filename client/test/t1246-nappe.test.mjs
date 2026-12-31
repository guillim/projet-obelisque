// T1246 : la nappe des toits de Paris, lue dans le vrai paquet du lieu `butte` : un appel au matériau des murs du lieu, 2 000 triangles au
// plus, hors de tout ce qui est dessiné ou marché, sous le regard du parvis et cachée du bas du square par les maisons.
import { beforeAll, expect, it } from 'vitest';
import { charger } from './lieu/monde.mjs';

let cat, paquet, P, m;
const A = 30.25 * Math.PI / 180, C = Math.cos(A), SI = Math.sin(A);
/** Du rendu au repère du lieu : [u, hauteur, v]. */
const lieu = (x, h, z) => { const dx = x - 526, dy = -z - 2639; return [dx * C + dy * SI, h, dy * C - dx * SI]; };
beforeAll(async () => { ({ cat, paquet } = await charger('butte')); m = paquet.mailles.find(q => q.nom === 'butte-paris'); const a = m.att.position.a; P = []; for (let k = 0; k < a.length; k += 3) P.push(lieu(a[k], a[k + 1], a[k + 2])); });

it('un seul maillage, au matériau des murs, de 1 000 à 2 000 triangles, et le témoin de la butte peinte', () => {
  expect(paquet.mailles.filter(q => q.mat === m.mat && /paris/.test(q.nom)).length).toBe(1);
  expect(m.mat).toBe('z-mur'); expect(paquet.mailles.filter(q => q.mat === 'z-mur').length).toBeGreaterThan(1); expect(m.idx.length / 3).toBeGreaterThan(1000); expect(m.idx.length / 3).toBeLessThanOrEqual(2000);
  expect(cat.remplace).toContain('butte-loin');
});

it('la nappe reste derrière les maisons du sud et hors du terrain dessiné, et devant l\'anneau peint (640 m)', () => {
  for (const [u, , v] of P) expect(v < -60 || u > 126 - 0.1, `${u.toFixed(1)}, ${v.toFixed(1)}`).toBe(true);
  const toits = P.filter(q => q[1] > 1); expect(Math.max(...toits.map(q => Math.hypot(q[0], q[2] - 155)))).toBeLessThan(638);
});

it('du parvis (51,2 m), les toits emplissent le sud : chaque direction de -45 à 45° en croise au moins cinq rangs ; ils restent sous l\'œil', () => {
  expect(Math.max(...P.map(q => q[1]))).toBeLessThan(35);
  const cases = new Map(); for (const [u, h, v] of P) { if (h < 10) continue; const c = Math.floor(Math.atan2(u, 155 - v) * 180 / Math.PI / 9); if (!cases.has(c)) cases.set(c, new Set()); cases.get(c).add(Math.round(Math.hypot(u, 155 - v) / 45)); }
  for (let c = -5; c < 5; c++) expect(cases.get(c)?.size ?? 0, `secteur ${c * 9}°`).toBeGreaterThanOrEqual(5);
});

it('du bas du square (v = -44, yeux et caméra à 3 m), les maisons du sud (15 m au moins, à v = -52) cachent toute la nappe du sud', () => {
  const maisons = paquet.mailles.filter(q => q.mat === 'z-mur' && q !== m).flatMap(q => { const a = q.att.position.a, r = []; for (let k = 0; k < a.length; k += 3) r.push(lieu(a[k], a[k + 1], a[k + 2])); return r; }).filter(q => Math.abs(q[2] + 52.1) < 1);
  for (let u = -55; u < 120; u += 25) expect(Math.max(...maisons.filter(q => Math.abs(q[0] - u) < 25).map(q => q[1])), `maison vers ${u}`).toBeGreaterThan(15);
  const vus = plus => P.filter(([u, h, v]) => { if (v > -60 || h < 1) return false; const t = (-44 + 52.1) / (-44 - v), x = u * t; return Math.abs(x) < 60 && 3 + (h + plus - 3) * t > 15; }).length;
  expect(vus(0)).toBe(0);
  // témoin : trente mètres plus haute, la nappe dépasserait
  expect(vus(30)).toBeGreaterThan(0);
});
