// T496 : on passe sous les quatre baies de l'arc et par la rampe de la terrasse ; les piles et les marches arrêtent
import { beforeAll, describe, expect, it } from 'vitest';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

const RAYON = 0.35, ARC = [959.85, 0.85];
let paquet, solides;
beforeAll(async () => { ({ paquet } = await charger('carrousel')); solides = paquet.sim.solides; });

/** Place libre la plus étroite le long d'un trajet droit, pas de 10 cm. */
const place = (liste, x0, y0, x1, y1) => {
  let min = Infinity; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.1);
  for (let i = 0; i <= n; i++) for (const s of liste) min = Math.min(min, staticGap(s, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n));
  return min;
};

describe('T496 : carrousel', () => {
  it('trois baies et la transversale se traversent', () => {
    for (const dy of [-5.61, 0, 5.61]) expect(place(solides, ARC[0] - 8, ARC[1] + dy, ARC[0] + 8, ARC[1] + dy), `baie ${dy}`).toBeGreaterThan(RAYON);
    expect(place(solides, ARC[0], ARC[1] - 12, ARC[0], ARC[1] + 12)).toBeGreaterThan(RAYON);
  });
  it('les piles arrêtent, et seulement elles', () => {
    const sans = solides.filter(s => Math.hypot(s.x - ARC[0], s.y - ARC[1]) > 12);
    for (const dy of [-8, -3.3, 3.3, 8]) {
      expect(place(solides, ARC[0] - 8, ARC[1] + dy, ARC[0] + 8, ARC[1] + dy), `pile ${dy}`).toBeLessThanOrEqual(0);
      expect(place(sans, ARC[0] - 8, ARC[1] + dy, ARC[0] + 8, ARC[1] + dy), `témoin ${dy}`).toBeGreaterThan(RAYON);
    }
  });
  it('la terrasse se franchit par la rampe de l\'axe, pas par les marches', () => {
    expect(place(solides, 770, 0, 815, 0)).toBeGreaterThan(RAYON);
    for (const y of [-8, 8]) expect(place(solides, 784, y, 806, y)).toBeLessThanOrEqual(0);
  });
  it('quadrige et soldats : une pose, un niveau lointain au moins quatre fois plus léger', () => {
    const tri = n => paquet.mailles.find(m => m.nom === n).idx.length / 3, i = paquet.inst.find(q => q.modele === 'oeuvres-arc');
    expect(i.poses.length).toBe(5);
    expect(tri(i.niveaux[0][0]) * 4).toBeLessThan(tri('oeuvres-arc'));
  });
});
