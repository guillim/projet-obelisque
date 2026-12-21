import { describe, expect, it } from 'vitest';
import { blastAt, BOOM_CD, BOOM_R, boomPair, HOP_S, hopAt, SOOT_FADE, SOOT_S, sootAt } from '@shared/explosion';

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
});
