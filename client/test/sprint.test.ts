// Sprint à pied (shared/sprint.ts) : le stick à fond prend de l'élan, le doser ou tourner court la rend.
import { expect, it } from 'vitest';
import { elanNeuf, pasElan, SPRINT } from '@shared/sprint';
import { DEFAULT_WALKER } from '@shared/walker';

const V0 = DEFAULT_WALKER.speed, DT = 1 / 60;
const court = (s: number, m = 1, e = elanNeuf(), cap = 0) => { let v = V0; for (let i = 0; i < s * 60; i++) v = pasElan(e, m * Math.cos(cap), m * Math.sin(cap), V0, 0, V0, DT); return { e, v }; };
it('monte jusqu’à la pointe en un peu plus d’une seconde, sans palier', () => {
  expect(court(0.2).v).toBe(V0); expect(court(SPRINT.attend + SPRINT.monte + 0.1).v).toBeCloseTo(SPRINT.v, 6);
  const e = elanNeuf(); let a = V0; for (let i = 0; i < 120; i++) { const b = pasElan(e, 1, 0, 6, 0, V0, DT); expect(b).toBeGreaterThanOrEqual(a); expect(b - a).toBeLessThan(0.2); a = b; }
});
it('ne part pas à demi-stick, à l’arrêt contre un mur, ni en demi-tour ; retombe vite', () => {
  expect(court(3, 0.8).v).toBe(V0); expect(pasElan({ k: 0, t: 9 }, 1, 0, 0.2, 0, V0, DT)).toBe(V0); expect(court(3, 1, elanNeuf(), 2).v).toBe(V0);
  const { e } = court(3); expect(court(SPRINT.descend + 0.05, 0.5, e).v).toBe(V0);
});
