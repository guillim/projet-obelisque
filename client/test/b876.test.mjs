// B876 : Saint-Roch au bout de sa rue (`rohan`), les deux évocations du jardin (`carrousel`) et la colonne Vendôme au bout de Castiglione (`rivoli`).
import { beforeAll, describe, expect, it } from 'vitest';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

/** Sommets (repère du jeu) des maillages posés d'un paquet, dans une boîte x0, x1, y0, y1, z0, z1. */
const dans = (q, garder, [x0, x1, y0, y1, z0, z1]) => q.mailles.filter(m => !m.modele && garder(m.nom)).flatMap(m => {
  const p = m.att.position.a, r = [];
  for (let k = 0; k < p.length; k += 3) if (p[k] > x0 && p[k] < x1 && -p[k + 2] > y0 && -p[k + 2] < y1 && p[k + 1] > z0 && p[k + 1] < z1) r.push([p[k], -p[k + 2], p[k + 1]]);
  return r;
});
const R = {};
beforeAll(async () => { for (const n of ['rohan', 'carrousel', 'rivoli']) R[n] = (await charger(n)).paquet; });

describe('Saint-Roch', () => {
  // coin de la façade d'après OpenStreetMap (w42722202), en vue de la rue Saint-Roch
  const COIN = [728, 762, 280, 345];
  it('le coin de la façade porte ses deux ordres, du parvis au fronton', () => {
    for (const [a, b] of [[2, 6], [6, 12], [12, 16], [16, 21], [21, 27]]) expect(dans(R.rohan, () => true, [...COIN, a, b]).length, `${a} à ${b} m`).toBeGreaterThan(20);
  });
  it('la chaussée de la rue reste vide jusqu\'à l\'église', () => {
    expect(dans(R.rohan, () => true, [741, 745, 226, 278, 0.5, 30])).toEqual([]);
    expect(dans(R.rohan, () => true, [725, 737.6, 226, 278, 4, 30]).length, 'témoin : le rang de l\'ouest').toBeGreaterThan(20);
  });
});

describe('colonne Vendôme', () => {
  it('se dresse au bout de la rue de Castiglione, à sa place et à sa hauteur', () => {
    const h = Math.max(...dans(R.rivoli, () => true, [448, 458, 459, 469, 5, 60]).map(p => p[2]));
    expect(h).toBeGreaterThan(43); expect(h).toBeLessThan(46);
  });
});

describe('évocations du jardin du Carrousel', () => {
  const FOULE = [665, -128.55], PIERRES = [783.2, 121.3];
  const poses = () => { const i = R.carrousel.inst.find(q => q.nom === 'i-foule'); return Array.from({ length: i.poses.length / 5 }, (_, k) => [i.poses[5 * k], -i.poses[5 * k + 2], i.poses[5 * k + 1], i.poses[5 * k + 4]]); };
  it('la foule : quatre groupes de trois marcheurs à taille d\'homme, sur leur dalle, contre le mur de la terrasse', () => {
    const P = poses(), a = R.carrousel.mailles.find(m => m.nom === 'marcheurs').att.position.a; let h = 0;
    for (let k = 1; k < a.length; k += 3) h = Math.max(h, a[k]);
    expect(P.length).toBe(4);
    for (const [x, y, z, e] of P) { expect(Math.hypot(x - FOULE[0], y - FOULE[1])).toBeLessThan(1.3); expect(z).toBeCloseTo(0.16, 2); expect(h * e).toBeGreaterThan(1.6); expect(h * e).toBeLessThan(1.9); }
  });
  it('la foule s\'allège à 26 m, puis ne coûte plus rien à 95 m', () => {
    const i = R.carrousel.inst.find(q => q.nom === 'i-foule'), tri = n => R.carrousel.mailles.find(m => m.nom === n).idx.length / 3;
    expect(i.niveaux).toEqual([['marcheurs-loin', 26], ['', 95]]); expect(tri('marcheurs-loin') * 8).toBeLessThan(tri('marcheurs'));
  });
  it('les deux pierres : 2,6 m et une plus basse, posées au sol', () => {
    const p = dans(R.carrousel, n => n === 'carrousel-pierre', [PIERRES[0] - 1.6, PIERRES[0] + 1.6, PIERRES[1] - 1.6, PIERRES[1] + 1.6, -1, 4]), h = Math.max(...p.map(q => q[2]));
    expect(p.length).toBeGreaterThan(150); expect(h).toBeGreaterThan(2.4); expect(h).toBeLessThan(2.75); expect(Math.min(...p.map(q => q[2]))).toBeLessThan(0.03);
  });
  it.each([['la foule', FOULE], ['les pierres', PIERRES]])('%s arrêtent un passant, et elles seules', (_, [x, y]) => {
    const S = R.carrousel.sim.solides, vide = l => Math.min(...l.map(s => staticGap(s, x, y)));
    expect(vide(S)).toBeLessThanOrEqual(0); expect(vide(S.filter(s => s.tag !== 'zone-statue')), 'témoin').toBeGreaterThan(0.5);
  });
});
