// Coups variés (T44) : choix de la variante, réaction assortie, valeurs relayées ; règles partagées, sans rendu.
import { describe, expect, it } from 'vitest';
import { COMBO_GAP, K_LOW, K_ROUND, KICK_VARIANTS, makeMoves, nextKick, nextPunch, P_BODY, P_CROSS, P_HOOK, P_JAB, P_UPPER, PUNCH_VARIANTS, R_BACK, R_BEND, R_CHIN, R_LEFT, R_LEG, R_RIGHT, reactOf, variant } from '@shared/coups';

describe('coups variés (T44)', () => {
  it('jamais deux fois la même variante de suite, toutes les variantes servent, que ce soit en série ou espacé', () => {
    for (const gap of [0.8, 3]) {
      const m = makeMoves(7), seen = new Set<number>(); let last = -1;
      for (let i = 0; i < 400; i++) { const v = nextPunch(m, i * gap); expect(v).not.toBe(last); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(PUNCH_VARIANTS); seen.add(v); last = v; }
      expect(seen.size).toBe(PUNCH_VARIANTS);
      const mk = makeMoves(9), seenK = new Set<number>(); last = -1;
      for (let i = 0; i < 200; i++) { const v = nextKick(mk, i * gap); expect(v).not.toBe(last); seenK.add(v); last = v; }
      expect(seenK.size).toBe(KICK_VARIANTS);
    }
  });
  it('en appuyant vite, les coups s’enchaînent en séries ; espacés, la série repart', () => {
    // série : après un direct vient le bras arrière, le crochet ou le corps, jamais l'uppercut ; après l'uppercut, crochet ou direct
    for (let s = 1; s < 60; s++) {
      const m = makeMoves(s); m.p = P_JAB; m.t = 0; expect([P_CROSS, P_BODY, P_HOOK]).toContain(nextPunch(m, COMBO_GAP - 0.05));
      const u = makeMoves(s); u.p = P_UPPER; u.t = 0; expect([P_HOOK, P_JAB]).toContain(nextPunch(u, 0.5));
      // coup de pied juste après une série de poings : bas ou circulaire
      const k = makeMoves(s); k.p = P_CROSS; k.t = 0; expect([K_LOW, K_ROUND]).toContain(nextKick(k, 0.6));
    }
    // espacé : l'ouverture est le plus souvent un direct ou un bras arrière, l'uppercut d'ouverture est rare
    const n = [0, 0, 0, 0, 0]; const m = makeMoves(3); for (let i = 0; i < 3000; i++) n[nextPunch(m, i * 5)]++;
    expect(n[P_JAB] + n[P_CROSS]).toBeGreaterThan(1200); expect(n[P_UPPER]).toBeLessThan(n[P_JAB]);
  });
  it('déterministe : même graine, mêmes coups', () => {
    const a = makeMoves(42), b = makeMoves(42), sa: number[] = [], sb: number[] = [];
    for (let i = 0; i < 50; i++) { sa.push(i % 3 ? nextPunch(a, i * 0.7) : nextKick(a, i * 0.7)); sb.push(i % 3 ? nextPunch(b, i * 0.7) : nextKick(b, i * 0.7)); }
    expect(sa).toEqual(sb);
  });
  it('réaction assortie à chaque variante ; valeur relayée invalide ramenée à 0', () => {
    expect([P_JAB, P_CROSS, P_HOOK, P_UPPER, P_BODY].map(c => reactOf(false, c))).toEqual([R_BACK, R_RIGHT, R_LEFT, R_CHIN, R_BEND]);
    expect([0, 1, 2].map(c => reactOf(true, c))).toEqual([R_BEND, 6, R_LEG]);
    expect([variant(4, false), variant(6, false), variant(2, true), variant(4, true), variant(-1, false), variant('1', false), variant(undefined, true), variant(2.7, false)]).toEqual([4, 0, 2, 0, 0, 0, 0, 2]);
  });
});
