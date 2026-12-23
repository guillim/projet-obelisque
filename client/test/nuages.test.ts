// T91 : les ombres de nuages ne tombent que là où tout ce qui s'y trouve s'assombrit avec le sol.
import { describe, expect, it } from 'vitest';
import { NUAGE_FOND, NUAGES, ombreNuages } from '../src/decor/nuages';
import { surfaceAt, WORLD } from '@shared/world';
import { CAR_SPAWNS, spawnPoint } from '@shared/proto';
import { STAGE } from '@shared/concert';

const cases: [number, number, number][] = [];
for (let y = -WORLD.halfH + 0.5; y < WORLD.halfH; y++) for (let x = -WORLD.halfW + 0.5; x < WORLD.halfW; x++) { const o = ombreNuages(x, y); if (o > 0.02) cases.push([x, y, o]); }
describe('ombres de nuages (T91)', () => {
  it('seulement sur la demi-place piétonne et ses aires d\'angle dallées, loin des palais et du mur des Tuileries', () => {
    expect(cases.length).toBeGreaterThan(1000);
    for (const [x, y] of cases) { expect(['plaza', 'block'], `${x}, ${y}`).toContain(surfaceAt(x, y)); expect(y).toBeLessThan(125); expect(x).toBeLessThan(96); }
  });
  it('jamais au point de départ, sur une voiture garée au départ ni sur le public du concert', () => {
    const [sx, sy] = spawnPoint(0);
    for (const [x, y] of cases) { expect(Math.hypot(x - sx, y - sy)).toBeGreaterThan(30); expect(Math.hypot(x - STAGE.x, y - STAGE.y)).toBeGreaterThan(22); }
    for (const [x, y] of CAR_SPAWNS) expect(ombreNuages(x, y)).toBe(0);
  });
  it('chaque nuage : cœur à la profondeur voulue, 15 à 30 m de large, bord doux sur 3 à 7 m', () => {
    for (const [cx, cy, , , a] of NUAGES) {
      const prof = (d: number) => ombreNuages(cx - Math.sin(a) * d, cy + Math.cos(a) * d);
      let max = 0, large = 0, bord = 0;
      for (let d = -20; d <= 20; d += 0.1) { const o = prof(d); max = Math.max(max, o); if (o > NUAGE_FOND / 2) large += 0.1; if (o > 0.1 * NUAGE_FOND && o < 0.9 * NUAGE_FOND) bord += 0.05; }
      expect(max).toBeGreaterThan(NUAGE_FOND * 0.98); expect(large).toBeGreaterThan(15); expect(large).toBeLessThan(30);
      expect(bord).toBeGreaterThan(3); expect(bord).toBeLessThan(7);
    }
  });
  it('du soleil autour : moins d\'un cinquième de la demi-place est sous un nuage', () => {
    let place = 0; for (let y = -WORLD.halfH + 0.5; y < WORLD.halfH; y++) for (let x = -WORLD.halfW + 0.5; x < WORLD.halfW; x++) if (['plaza', 'block'].includes(surfaceAt(x, y)) && x > 0) place++;
    const part = cases.filter(c => c[2] > NUAGE_FOND / 2).length / place;
    expect(part).toBeGreaterThan(0.04); expect(part).toBeLessThan(0.2);
  });
});
