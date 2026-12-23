// T60 : le parcours du banc de mesure et ses statistiques.
import { describe, expect, it } from 'vitest';
import { COINS } from '@shared/proto';
import { makeWalker, stepWalker, DEFAULT_WALKER } from '@shared/walker';
import { surfaceAt } from '@shared/world';
import { cerclesFestival } from '@shared/festival';
import { DUREE, mediane, mesure, POSE, VUES } from '../src/jeu/banc-parcours';

const instants = Array.from({ length: 101 }, (_, i) => i * DUREE / 100);

describe('banc de mesure (T60)', () => {
  it('dure environ 30 s et couvre les cinq vues, la nuit en dernier', () => {
    expect(VUES.length * (DUREE + POSE)).toBeGreaterThanOrEqual(28);
    expect(VUES.length * (DUREE + POSE)).toBeLessThanOrEqual(35);
    expect(VUES.map(v => v.nuit)).toEqual([false, false, false, false, true]);
  });
  it('donne la même pose et la même caméra au même instant', () => {
    for (const v of VUES) for (const t of instants) {
      expect(v.pose(t)).toEqual(v.pose(t));
      expect(v.camera?.(t)).toEqual(v.camera?.(t));
    }
  });
  it('pose le joueur hors des obstacles, de la chaussée et des pièces', () => {
    for (const v of VUES) for (const t of instants) {
      const p = v.pose(t), s = makeWalker(p.x, p.y, p.h);
      stepWalker(s, 0, 0, DEFAULT_WALKER, [], 1 / 60);
      expect([v.nom, t, +Math.hypot(s.x - p.x, s.y - p.y).toFixed(3)]).toEqual([v.nom, t, 0]);
      expect([v.nom, t, surfaceAt(p.x, p.y) === 'road']).toEqual([v.nom, t, false]);
      if (v.nuit) for (const c of cerclesFestival()) expect(Math.hypot(p.x - c.x, p.y - c.y)).toBeGreaterThan(c.r + 0.4);
      for (const [x, y] of COINS) expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThan(3);
    }
  });
  it('calcule la médiane et le 1 % le plus lent', () => {
    expect(mesure([])).toBeNull();
    expect(mediane([3, 1, 2])).toBe(2);
    expect(mediane([4, 1, 2, 3])).toBe(2.5);
    const ms = [...Array<number>(198).fill(16), 50, 30];
    expect(mesure(ms)).toEqual({ mediane: 16, lent: 40, n: 200 });
    expect(mesure([20, 10, 40])).toEqual({ mediane: 20, lent: 40, n: 3 });
  });
});
