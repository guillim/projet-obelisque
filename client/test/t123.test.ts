// T123 : détails de la place réelle (lot du backlog). B139 : lanternon de l'horloge sur le comble de l'Hôtel de la Marine.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { OSM_REF } from '@shared/map-data';
import { LANTERNON, lanternonGeo } from '../src/decor/lanternon';

/** Sommets d'une géométrie à couleurs de sommets dont la couleur passe le filtre : [x, y, z][]. */
function sommets(g: THREE.BufferGeometry, f: (r: number, v: number, b: number) => boolean): number[][] {
  const p = g.attributes.position, c = g.attributes.color, out: number[][] = [];
  for (let i = 0; i < p.count; i++) if (f(c.getX(i), c.getY(i), c.getZ(i))) out.push([p.getX(i), p.getY(i), p.getZ(i)]);
  return out;
}
const etendue = (s: number[][], a: number) => [Math.min(...s.map(v => v[a])), Math.max(...s.map(v => v[a]))];

describe('lanternon de l\'horloge de la Marine (T123, B139)', () => {
  const g = lanternonGeo(); g.computeBoundingBox();
  const bb = g.boundingBox!;
  it('posé sur le faîte du comble du palais est, dans son emprise, sous le drapeau', () => {
    const [x0, x1] = OSM_REF.north.eastPalace, zF = -OSM_REF.north.facadeY;
    // comble de palais.ts : boîte de 90 × 4 × 14 m centrée à 23,6 m de haut, 11 m derrière le plan de façade
    expect(LANTERNON.x).toBeCloseTo((x0 + x1) / 2, 6);
    expect(LANTERNON.y).toBeGreaterThan(25.5); expect(LANTERNON.y).toBeLessThanOrEqual(25.6);
    expect(bb.min.y).toBeCloseTo(0, 6);
    expect(LANTERNON.z + bb.max.z).toBeLessThan(zF - 4); expect(LANTERNON.z + bb.min.z).toBeGreaterThan(zF - 18);
    // drapeau de `drapeaux` (palais.ts) : mât de 8 m au même pied, étoffe de 2,4 m sous la pomme → son bas à 5,5 m du faîte
    expect(bb.max.y).toBeLessThan(5.5 - 0.3);
    expect(bb.max.y).toBeGreaterThan(4);
  });
  it('le cadran blanc regarde la place, devant le corps de pierre, aiguilles sombres par-dessus', () => {
    const blanc = sommets(g, (r, v, b) => Math.min(r, v, b) > 0.8), sombre = sommets(g, (r, v, b) => Math.max(r, v, b) < 0.04);
    expect(blanc.length).toBeGreaterThan(0);
    const [bx0, bx1] = etendue(blanc, 0), [by0, by1] = etendue(blanc, 1), [bz0, bz1] = etendue(blanc, 2);
    expect(bx1 - bx0).toBeCloseTo(2 * LANTERNON.cadran, 1); expect(by1 - by0).toBeCloseTo(2 * LANTERNON.cadran, 1);
    // +z = vers la place (rendu en (x, 0, -y), la place au sud de la façade) ; le corps de pierre s'arrête à z = 0,95
    expect(bz0).toBeGreaterThan(0.95);
    // aiguilles et index (six boîtes, 18 sommets chacune sur leur face avant) : devant l'émail ; le cercle sombre : derrière lui, plus large
    const devant = sombre.filter(v => v[2] > bz1);
    expect(devant.length).toBe(6 * 18);
    expect(etendue(sombre, 0)[1]).toBeGreaterThan(bx1);
    for (const v of devant) expect(Math.hypot(v[0], v[1] - (by0 + by1) / 2)).toBeLessThan(LANTERNON.cadran);
  });
  it('petite aiguille entre 5 et 6, grande sur 7 (17 h 35)', () => {
    expect(LANTERNON.heure).toEqual([17, 35]);
    // sommets sombres devant l'émail, en (rayon, minutes du cadran) ; les quatre index sont sur les axes, à 4 minutes près
    const yc = 1.72, pol = sommets(g, (r, v, b) => Math.max(r, v, b) < 0.04).filter(v => v[2] > 1.03)
      .map(v => [Math.hypot(v[0], v[1] - yc), ((Math.atan2(v[0], v[1] - yc) / (2 * Math.PI) + 1) % 1) * 60]);
    const horsAxes = pol.filter(([, m]) => Math.abs((m + 7.5) % 15 - 7.5) > 1.3);
    // grande aiguille : les sommets les plus loin du centre hors des axes
    const grande = horsAxes.filter(([r]) => r > 0.6);
    expect(grande.length).toBeGreaterThan(0);
    for (const [, m] of grande) { expect(m).toBeGreaterThan(34); expect(m).toBeLessThan(36); }
    // petite aiguille : sa pointe à 0,42 m, entre 5 (25 min) et 6 (30 min), plus près de 6
    const petite = horsAxes.filter(([r, m]) => r > 0.4 && r < 0.45 && Math.abs(m - 35) > 2);
    expect(petite.length).toBeGreaterThan(0);
    for (const [, m] of petite) { expect(m).toBeGreaterThan(26.5); expect(m).toBeLessThan(29.5); }
  });
  it('budget : moins de 500 triangles', () => {
    expect(g.attributes.position.count / 3).toBeLessThanOrEqual(500);
    console.log('lanternon', g.attributes.position.count / 3, 'triangles, hauteur', bb.max.y.toFixed(2));
  });
});
