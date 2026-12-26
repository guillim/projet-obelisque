// T452 : l'arrière de l'Opéra (boulevard Haussmann) suit l'élévation de Garnier : pignon, cour, portail percé ; lu dans le paquet.
import { beforeAll, describe, expect, it } from 'vitest';
import { charger } from './lieu/index.mjs';

// l'origine et l'axe de la façade (`axe` de la fiche, repère du lieu), ramenés au jeu
const CAP = (14.2 - 90) * Math.PI / 180, lieu = (x, y) => [-15.1 + x * Math.cos(CAP) - y * Math.sin(CAP), 1018.6 + x * Math.sin(CAP) + y * Math.cos(CAP)];
const [OX, OY] = lieu(62.94, 348.41), A = CAP - 62.39 * Math.PI / 180;
let M, P;
beforeAll(async () => {
  P = (await charger('haussmann')).paquet; M = P.mailles.find(m => m.mat === 'z-mur-opera');
});
/** Les triangles de l'Opéra dans son repère : x à droite de qui le regarde, y vers le dedans, z la hauteur. */
const triangles = () => { const p = M.att.position.a, S = i => { const x = p[3 * i] - OX, y = -p[3 * i + 2] - OY; return [x * Math.cos(A) + y * Math.sin(A), y * Math.cos(A) - x * Math.sin(A), p[3 * i + 1]]; }; return Array.from({ length: M.idx.length / 3 }, (_, k) => [0, 1, 2].map(j => S(M.idx[3 * k + j]))); };
/** Première profondeur touchée en regardant droit devant, à (x, z). */
function devant(T, x, z) {
  let r = Infinity;
  for (const [a, b, c] of T) {
    const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(d) < 1e-9) continue;
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
    if (u >= 0 && v >= 0 && u + v <= 1) r = Math.min(r, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
  }
  return r;
}

describe('T452 : arrière de l’Opéra', () => {
  it('un seul maillage, une seule matière', () => { expect(P.mailles.filter(m => /opera/.test(m.nom + m.mat)).length).toBe(1); });
  it('la cour est en creux entre deux ailes, le portail percé devant elle', () => {
    const T = triangles();
    expect(devant(T, 0, 21)).toBeCloseTo(0, 0); for (const x of [-15, 15]) expect(devant(T, x, 21)).toBeCloseTo(-9.6, 0);
    expect(devant(T, 3.6, 5)).toBeCloseTo(-24.5, 0); expect(devant(T, 0.25, 4.6)).toBeGreaterThan(-1);
  });
  it('le pignon monte de l’angle à l’axe et se tient 31 m derrière les ailes', () => {
    const T = triangles(), haut = x => { let z = 70; while (z > 20 && devant(T, x, z) === Infinity) z -= 0.1; return z; };
    expect(devant(T, 10, 45)).toBeCloseTo(21.4, 0);
    const h = [22, 16, 10, 4].map(haut); for (let i = 1; i < h.length; i++) expect(h[i] - h[i - 1]).toBeGreaterThan(2.2);
    expect(haut(-10)).toBeCloseTo(haut(10), 0); expect(h[3]).toBeGreaterThan(55); expect(h[3]).toBeLessThan(58);
  });
});
