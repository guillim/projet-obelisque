// T92 : la toile de fond du concert (client/src/concert-fond.ts). Une affiche en triangles à couleurs de sommets : on vérifie
// qu'elle couvre toute la toile, regarde le public, reste dans son cadre, garde sa classe de matière et ne porte aucun aplat
// assez clair pour saturer sous un soleil plus fort.
import { describe, expect, it } from 'vitest';
import { TOILE, toileDeFond } from '../src/concert-fond';
import { ECRAN, ECRAN_JOUR, ECRAN_NUIT, MAT } from '../src/ornements';

const X0 = 66.5, Y = -78.146, Z0 = 1.2;
const g = toileDeFond(X0, Y, Z0), P = g.attributes.position.array as Float32Array, C = g.attributes.color.array as Float32Array, N = P.length / 9;
// couche d'un triangle : écart de profondeur à la toile, en pas de 8 mm
const couche = (t: number) => Math.round((-P[t * 9 + 2] - Y) / 0.008);
const aire = (t: number) => { const i = t * 9; return ((P[i + 3] - P[i]) * (P[i + 7] - P[i + 1]) - (P[i + 4] - P[i + 1]) * (P[i + 6] - P[i])) / 2; };

describe('toile de fond du concert (T92)', () => {
  it('reste dans son cadre, en couches de 8 mm devant le molleton', () => {
    let xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity, dmin = Infinity, dmax = -Infinity;
    for (let i = 0; i < P.length; i += 3) { xmin = Math.min(xmin, P[i]); xmax = Math.max(xmax, P[i]); zmin = Math.min(zmin, P[i + 1]); zmax = Math.max(zmax, P[i + 1]); dmin = Math.min(dmin, -P[i + 2] - Y); dmax = Math.max(dmax, -P[i + 2] - Y); }
    expect(xmin).toBeCloseTo(X0, 4); expect(xmax).toBeCloseTo(X0 + TOILE.l, 4);
    expect(zmin).toBeCloseTo(Z0, 4); expect(zmax).toBeCloseTo(Z0 + TOILE.h, 4);
    expect(dmin).toBeCloseTo(0, 5); expect(dmax).toBeCloseTo(8 * 0.008, 5);
  });
  it('chaque triangle regarde le public (normale -z du rendu) et porte la classe de matière de la toile', () => {
    expect(N).toBeGreaterThan(300);
    for (let t = 0; t < N; t++) expect(aire(t)).toBeLessThan(0);
    for (let i = 3; i < C.length; i += 4) expect(C[i]).toBe(MAT.ecran);
    const nor = g.attributes.normal.array as Float32Array;
    for (let i = 0; i < nor.length; i += 3) expect([nor[i], nor[i + 1], nor[i + 2]]).toEqual([0, 0, -1]);
  });
  it('les rayons couvrent toute la toile, coins compris, sans se recouvrir', () => {
    let s = 0; for (let t = 0; t < N; t++) if (couche(t) === 0) s -= aire(t);
    expect(s).toBeCloseTo(TOILE.l * TOILE.h, 3);
  });
  it('les neuf couches sont là : rayons, halo, soleil, toits, obélisque, trois vagues, ourlet', () => {
    const n = new Array(9).fill(0); for (let t = 0; t < N; t++) n[couche(t)]++;
    for (const k of n) expect(k).toBeGreaterThan(0);
    // les vagues vont d'un bord à l'autre
    for (const k of [5, 6, 7]) { let a = Infinity, b = -Infinity; for (let t = 0; t < N; t++) if (couche(t) === k) for (let j = 0; j < 3; j++) { a = Math.min(a, P[t * 9 + j * 3]); b = Math.max(b, P[t * 9 + j * 3]); }
      expect(a).toBeCloseTo(X0, 4); expect(b).toBeCloseTo(X0 + TOILE.l, 4); }
  });
  it('aucun aplat ne sature : luminance linéaire de chaque sommet sous 0,75, et la toile éclairée par elle-même la nuit reste sous 1', () => {
    let max = 0; for (let i = 0; i < C.length; i += 4) max = Math.max(max, 0.2126 * C[i] + 0.7152 * C[i + 1] + 0.0722 * C[i + 2]);
    expect(max).toBeLessThan(0.75); expect(max).toBeGreaterThan(0.5);
    // nuit : émission × exposition de nuit (1,08 × 0,42) ; jour : la part émise reste un appoint
    const nuit = max * ECRAN_NUIT * 1.08 * 0.42;
    expect(nuit).toBeLessThan(0.6); expect(nuit).toBeGreaterThan(0.3);
    expect(ECRAN_NUIT).toBeGreaterThan(ECRAN_JOUR * 3); expect(ECRAN.value).toBe(ECRAN_JOUR);
  });
});
