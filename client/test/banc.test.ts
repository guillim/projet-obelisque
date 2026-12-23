// T60 : le parcours du banc de mesure et ses statistiques.
import { describe, expect, it, vi } from 'vitest';
import { COINS } from '@shared/proto';
import { makeWalker, stepWalker, DEFAULT_WALKER } from '@shared/walker';
import { surfaceAt } from '@shared/world';
import { cerclesFestival } from '@shared/festival';
import { DUREE, mediane, mesure, POSE, VUES } from '../src/jeu/banc-parcours';
import { TREES } from '../src/decor/arbres';
import { FONDU } from '../src/decor/feuillage';

const instants = Array.from({ length: 101 }, (_, i) => i * DUREE / 100);

describe('banc de mesure (T60)', () => {
  it('dure environ 30 s et couvre les cinq vues, la nuit en dernier', () => {
    expect(VUES.length * (DUREE + POSE)).toBeGreaterThanOrEqual(28);
    expect(VUES.length * (DUREE + POSE)).toBeLessThanOrEqual(40);
    expect(VUES.map(v => v.nuit)).toEqual([false, false, false, false, false, true]);
  });
  it('suit un parcours écrit : départ et arrivée de chaque vue, sans tirage au sort', () => {
    const hasard = vi.spyOn(Math, 'random');
    const bouts = VUES.map(v => [0, DUREE].map(t => { const p = v.pose(t), c = v.camera?.(t);
      return [p.x, p.y, p.h, ...(c ? [c.px, c.py, c.pz] : [])].map(x => +x.toFixed(1)); }));
    for (const v of VUES) for (const t of instants) { v.pose(t); v.camera?.(t); }
    expect(hasard).not.toHaveBeenCalled();
    hasard.mockRestore();
    expect(bouts).toMatchInlineSnapshot(`
      [
        [
          [
            24.5,
            -45,
            2.3,
          ],
          [
            20.5,
            -40.5,
            2.3,
          ],
        ],
        [
          [
            0,
            -20,
            1.6,
            -39.9,
            24,
            75,
          ],
          [
            0,
            -20,
            1.6,
            0.9,
            24,
            85,
          ],
        ],
        [
          [
            -6,
            -34,
            1.2,
          ],
          [
            -3.8,
            -28.4,
            1.2,
          ],
        ],
        [
          [
            71,
            -64,
            -1.9,
          ],
          [
            71,
            -64,
            -1.2,
          ],
        ],
        [
          [
            -90,
            62,
            1.6,
          ],
          [
            -90,
            68,
            1.6,
          ],
        ],
        [
          [
            18,
            -30,
            -0.3,
          ],
          [
            18,
            -30,
            1.2,
          ],
        ],
      ]
    `);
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
    expect(mesure(ms)).toMatchObject({ mediane: 16, lent: 40, n: 200 });
    expect(mesure([20, 10, 40])).toMatchObject({ mediane: 20, lent: 40, n: 3 });
    // deux images sur cinq bloquées 45 ms : la médiane reste à 16 ms, la moyenne le dit
    const bloque = mesure(Array.from({ length: 100 }, (_, i) => i % 5 < 2 ? 45 : 16))!;
    expect(bloque.mediane).toBe(16);
    expect(Math.round(bloque.moyenne)).toBe(36);
  });
});

describe('T113 : les cartes de feuilles sont à portée d\'une vue du banc', () => {
  it('au bord des jardins, des arbres restent à moins de FONDU (cartes entières) du début à la fin', () => {
    const v = VUES.find(x => x.nom === 'Bord des jardins')!;
    for (let t = 0; t <= DUREE; t += 0.5) {
      const p = v.pose(t);
      expect(TREES.filter(a => Math.hypot(a.x - p.x, a.y - p.y) < FONDU[0]).length).toBeGreaterThanOrEqual(5);
    }
  });
});
