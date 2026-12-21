import { describe, expect, it } from 'vitest';
import { abime, blastAt, BOOM_CD, BOOM_HS_V, BOOM_R, boomPair, type Degats, estHS, HOP_S, HS_S, hopAt, SOOT_FADE, SOOT_S, sootAt, suitDegats } from '@shared/explosion';

describe('explosion entre voitures', () => {
  it('une paire en contact n\'explose qu\'une fois par délai, mais une troisième voiture relance', () => {
    const u = new Map<number, number>();
    expect(boomPair(u, 0, 1, 10)).toBe(true);
    expect(boomPair(u, 0, 1, 10 + BOOM_CD - 0.1)).toBe(false);
    expect(boomPair(u, 0, 7, 11)).toBe(true);
    expect(boomPair(u, 0, 1, 11 + BOOM_CD + 0.1)).toBe(true);
  });
  it('le souffle écarte de l\'explosion, plus fort au plus près, et s\'arrête à BOOM_R', () => {
    const p = blastAt(0, 0, 1, 0)!, q = blastAt(0, 0, 0, 5)!;
    expect(p[0]).toBeGreaterThan(q[1]); expect(q[1]).toBeGreaterThan(0); expect(blastAt(0, 0, BOOM_R, 0)).toBeNull();
    expect(blastAt(3, 3, 3, 3)!.every(Number.isFinite)).toBe(true);
  });
  it('la voiture retombe et redevient propre', () => {
    expect(hopAt(HOP_S / 2)).toBeGreaterThan(0.7); expect(hopAt(HOP_S)).toBe(0); expect(hopAt(0)).toBe(0);
    expect(sootAt(2)).toBe(1); expect(sootAt(SOOT_S + SOOT_FADE)).toBe(0);
  });
  it('épave au troisième choc, ou d\'un seul coup à très haute vitesse', () => {
    const d: Degats = new Map();
    expect([abime(d, 0, 5, 0), abime(d, 0, BOOM_HS_V - 1, 10), estHS(d, 0), abime(d, 0, 5, 20), estHS(d, 0)]).toEqual([false, false, false, true, true]);
    expect(d.get(0)!.fin).toBe(20 + HS_S);
    expect(abime(d, 0, 50, 30)).toBe(false); expect(d.get(0)!.fin).toBe(20 + HS_S);   // un choc sur l'épave ne la prolonge pas
    expect(abime(d, 1, BOOM_HS_V, 0)).toBe(true);
  });
  it('les dégâts suivent une voiture prise à la circulation', () => {
    const d: Degats = new Map(); abime(d, 12, 5, 0); abime(d, 12, 5, 5); abime(d, 8, 50, 0);
    suitDegats(d, 12, 8); expect(d.has(12)).toBe(false); expect(d.get(8)!.n).toBe(2);
    suitDegats(d, 13, 8); expect(d.has(8)).toBe(false);
  });
});
