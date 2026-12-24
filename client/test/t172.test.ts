// T172 — lot du backlog de la place. B307 : les figures des fontaines sont en bronze patiné mat (classe de matière `PATINE`),
// vert-de-gris sur les dessus dégagés, brun sombre dans les creux et les dessous ; elles ne sont plus dessinées en métal.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BRONZE_FIG, GOLD, MAT, SCULPT } from '../src/ornements';
import { PATINE, PATINE_PART, VERT_DE_GRIS, patine } from '../src/sculpture';

const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

describe('B307 : bronze patiné des figures des fontaines', () => {
  it('la classe de matière est mate : peu de métal, rugosité au-dessus de 0,6 dans `vcMetal`', () => {
    expect(MAT.patine).toBe(PATINE);
    expect(PATINE).toBeLessThan(0.3); expect(PATINE).toBeGreaterThan(MAT.paint);
    // rugosité lue par `vcMetal` : mix(0.84, 0.17, alpha)
    expect(0.84 + (0.17 - 0.84) * PATINE).toBeGreaterThan(0.6);
    expect(0.84 + (0.17 - 0.84) * MAT.bronze).toBeLessThan(0.6);
  });
  it('la patine : vert-de-gris sur un dessus dégagé, bronze nu dessous, creux plus sombres', () => {
    const c = new THREE.Color(BRONZE_FIG), haut = [0, 0, 0, 0], bas = [0, 0, 0, 0], creux = [0, 0, 0, 0];
    patine(c, 1, 1, haut); patine(c, -1, 1, bas); patine(c, 1, 0, creux);
    expect(haut[3]).toBe(PATINE);
    // dessus dégagé : la part annoncée de vert-de-gris, à 1e-6 près
    expect(haut[1]).toBeCloseTo(c.g + (VERT_DE_GRIS.g - c.g) * PATINE_PART, 6);
    expect(haut[1]).toBeGreaterThan(haut[0] * 1.3);
    // dessous dégagé : la couleur du bronze, sans vert
    expect(bas[0]).toBeCloseTo(c.r, 6); expect(bas[1]).toBeCloseTo(c.g, 6); expect(bas[2]).toBeCloseTo(c.b, 6);
    expect(lum(haut[0], haut[1], haut[2])).toBeGreaterThan(2 * lum(bas[0], bas[1], bas[2]));
    expect(lum(creux[0], creux[1], creux[2])).toBeLessThan(0.6 * lum(haut[0], haut[1], haut[2]));
  });
  for (const nom of ['tritonFar', 'nereidFar', 'basinFar'] as const) it(`${nom} : corps en bronze patiné, dessus plus clairs et plus verts que les dessous, or intact`, () => {
    const g = SCULPT[nom](), C = g.getAttribute('color'), N = g.getAttribute('normal'), or = new THREE.Color(GOLD);
    let n = 0, metal = 0, dores = 0; const H = [0, 0, 0, 0], B = [0, 0, 0, 0];
    for (let v = 0; v < C.count; v++) { const a = C.getW(v);
      if (Math.abs(a - MAT.bronze) < 1e-6) metal++;
      if (a === MAT.gold && Math.abs(C.getX(v) / C.getY(v) - or.r / or.g) < 1e-3) dores++;
      if (Math.abs(a - PATINE) > 1e-6) continue;
      n++; const T = N.getY(v) > 0.7 ? H : N.getY(v) < -0.3 ? B : null;
      if (T) { T[0] += C.getX(v); T[1] += C.getY(v); T[2] += C.getZ(v); T[3]++; } }
    // avant T172 : tout le corps en métal à 0,5 (aucun sommet patiné)
    expect(metal).toBe(0); expect(n).toBeGreaterThan(40); expect(dores).toBeGreaterThan(10);
    expect(H[3]).toBeGreaterThan(8); expect(B[3]).toBeGreaterThan(8);
    const lh = lum(H[0], H[1], H[2]) / H[3], lb = lum(B[0], B[1], B[2]) / B[3];
    expect(lh).toBeGreaterThan(1.8 * lb);
    // dessus : vert devant le rouge ; dessous : brun, le bleu reste derrière le rouge
    expect(H[1]).toBeGreaterThan(H[0] * 1.2); expect(B[2]).toBeLessThan(B[0]);
  });
});
