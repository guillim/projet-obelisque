// T118 (B217) : au changement de niveau de détail (26 m), une lanterne garde sa silhouette : même hauteur totale (fleuron
// compris), même largeur de toit, mêmes matières de toit et de fleuron ; le niveau lointain ne coûte pas un triangle de plus
// (dix par colonne rostrale) : les montants sont dans la teinte du verre.
import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { candelabra, candelabraFar, lampA, lampAFar, MAT, rostralColumn, VERRE_LOIN, rostralFar } from '../src/ornements';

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
  // dernier nombre : triangles du niveau lointain avant T118 (comptés sur les pièces : 46, 80, 104)
  for (const [nom, pres, loin, y0, avant] of [['réverbère', lampA(), lampAFar(), 5.0, 46], ['candélabre', candelabra(), candelabraFar(), 5.2, 80], ['colonne rostrale', rostralColumn(), rostralFar(), 8.45, 104]] as const) {
    it(`${nom} : même hauteur, même toit, mêmes matières au-dessus du verre`, () => {
      const a = haut(pres, y0), b = haut(loin, y0);
      expect(b.ymax).toBeCloseTo(a.ymax, 2);
      expect(Math.abs(b.r - a.r)).toBeLessThan(0.02);
      // de l'or au sommet (fleuron) et la matière du toit dessous, comme de près
      expect(b.classes).toContain(MAT.gold); expect(a.classes).toContain(MAT.gold);
      expect(b.classes.filter(k => k !== MAT.gold)).toEqual(a.classes.filter(k => k !== MAT.gold));
      console.log(`${nom} : ${tri(pres)} triangles de près, ${tri(loin)} de loin`);
    });
    it(`${nom} : pas un triangle de plus qu'avant T118 de loin (dix pour la colonne), et un verre qui reste le plus clair de la lanterne`, () => {
      expect(tri(loin)).toBe(avant + (nom === 'colonne rostrale' ? 10 : 0));
      // luminance linéaire moyenne des sommets d'une classe de matière
      const lum = (g: THREE.BufferGeometry, classe: (w: number) => boolean) => { const p = g.attributes.position, c = g.attributes.color; let s = 0, n = 0;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > y0 - 0.7 && classe(c.getW(i))) { s += 0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i); n++; } return s / n; };
      const verre = lum(loin, w => w === MAT.glow) / lum(pres, w => w === MAT.glow), part = nom === 'réverbère' ? VERRE_LOIN.reverbere : nom === 'candélabre' ? VERRE_LOIN.candelabre : 0;
      // le verre lointain porte l'ombre des montants : assombri de la part réglée, jamais plus des deux tiers
      const peint = (w: number) => Math.abs(w - MAT.paint) < 1e-3;
      if (!part) { expect(verre).toBeCloseTo(1, 5); return; }
      expect(verre).toBeCloseTo(1 - part * (1 - lum(pres, peint) / lum(pres, w => w === MAT.glow)), 2);
      expect(verre).toBeGreaterThan(1 / 3);
      expect(lum(loin, w => w === MAT.glow)).toBeGreaterThan(5 * lum(loin, peint));
    });
  }
});
