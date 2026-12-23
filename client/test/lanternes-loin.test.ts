// T118 (B217) : au changement de niveau de détail (26 m), une lanterne garde sa silhouette : même verre, même hauteur totale
// (fleuron compris), même largeur de toit et mêmes couleurs de toit et de fleuron ; le niveau lointain reste léger.
import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { candelabra, candelabraFar, lampA, lampAFar, MAT, rostralColumn, rostralFar } from '../src/ornements';

/** Sommets au-dessus de `y0` : hauteur maximale, demi-largeur maximale, et couleur moyenne par classe de matière. */
function haut(g: THREE.BufferGeometry, y0: number) {
  const p = g.attributes.position, c = g.attributes.color; let ymax = -1, r = 0; const classes = new Set<number>(), verre: number[] = [];
  for (let i = 0; i < p.count; i++) { if (p.getY(i) < y0) continue;
    ymax = Math.max(ymax, p.getY(i)); r = Math.max(r, Math.abs(p.getZ(i))); classes.add(c.getW(i));
    if (c.getW(i) === MAT.glow) verre.push(p.getX(i), p.getY(i), p.getZ(i)); }
  return { ymax, r, classes: [...classes].sort(), verre: verre.length, verreMax: Math.max(...verre.filter((_, i) => i % 3 === 1)) };
}
const tri = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position.count) / 3;

describe('lanternes : niveau lointain accordé au niveau proche', () => {
  for (const [nom, pres, loin, y0, maxTri] of [['réverbère', lampA(), lampAFar(), 5.0, 66], ['candélabre', candelabra(), candelabraFar(), 5.2, 140], ['colonne rostrale', rostralColumn(), rostralFar(), 8.45, 140]] as const) {
    it(`${nom} : même hauteur, même toit, mêmes matières au-dessus du verre`, () => {
      const a = haut(pres, y0), b = haut(loin, y0);
      expect(b.ymax).toBeCloseTo(a.ymax, 2);
      expect(Math.abs(b.r - a.r)).toBeLessThan(0.02);
      // de l'or au sommet (fleuron) et la matière du toit dessous, comme de près
      expect(b.classes).toContain(MAT.gold); expect(a.classes).toContain(MAT.gold);
      expect(b.classes.filter(k => k !== MAT.gold)).toEqual(a.classes.filter(k => k !== MAT.gold));
      expect(tri(loin)).toBeLessThanOrEqual(maxTri); expect(tri(loin)).toBeLessThan(tri(pres) / 4);
      console.log(`${nom} : ${tri(pres)} triangles de près, ${tri(loin)} de loin`);
    });
    if (nom !== 'candélabre') it(`${nom} : des montants devant le verre, de loin aussi`, () => {
      // sommets mats à la hauteur du verre et à son rayon ; de loin : deux rectangles par arête du réverbère, un par pan de la colonne
      const [y0v, y1v, r0, r1, attendus] = nom === 'réverbère' ? [4.4, 5.12, 0.13, 0.3, 4 * 2 * 6] : [7.9, 8.5, 0.2, 0.4, 6 * 6 / 2];
      const montants = (g: THREE.BufferGeometry) => { const p = g.attributes.position, c = g.attributes.color; let n = 0;
        for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (p.getY(i) > y0v && p.getY(i) < y1v && c.getW(i) < 0.9 && r > r0 && r < r1) n++; }
        return n; };
      expect(montants(pres)).toBeGreaterThan(0); expect(montants(loin)).toBe(attendus);
    });
  }
});
