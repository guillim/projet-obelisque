// T245 (B511) : un ami, ou quelqu'un de la file des crêpes (consigne `sep`), qui se retrouve dans un passant en ressort au pas, sans bond.
import { describe, expect, it } from 'vitest';
import { hypot } from '@shared/maths';
import { makePeds, stepPeds, type PedGo } from '@shared/peds';

const DT = 1 / 60, X = -30, Y = 60;   // dalles libres
function joue(ecart: number, go: PedGo, n: number, voisins = 1) {
  const peds = makePeds(1 + voisins), l: { pas: number; d: number }[] = [];
  peds.forEach((p, i) => { p.lead = p.grp = -1; p.st.x = p.tx = X + (i === 1 ? ecart : 0); p.st.y = p.ty = Y + (i === 2 ? ecart : 0); p.st.vx = p.st.vy = 0; p.wait = 1e9; });
  for (let k = 0; k < n; k++) { const s = peds[0].st, x = s.x, y = s.y; stepPeds(peds, [], DT, peds.map((_, i) => i ? { dx: 0, dy: 0, speed: 0 } : go)); l.push({ pas: hypot(s.x - x, s.y - y), d: Math.min(...peds.slice(1).map(q => hypot(q.st.x - s.x, q.st.y - s.y))) }); }
  return { l, x: peds[0].st.x };
}
describe('écart sans bond (B511)', () => {
  it.each([[0.05, 1], [0.3, 1], [0.1, 2]])('dans un corps à %f m (%i voisin) : 5 cm par pas au plus, dégagé en un quart de seconde', (d, v) => {
    const { l } = joue(d, { dx: 0, dy: 0, speed: 0, sep: true }, 60, v);
    expect(Math.max(...l.map(o => o.pas))).toBeLessThan(0.0501);
    expect(l[14].d).toBeGreaterThan(0.499); expect(l[59].d).toBeGreaterThan(0.499);
  });
  it('en courant droit sur quelqu\'un il ne le traverse toujours pas', () => {
    const { l } = joue(3, { dx: 1, dy: 0, speed: 4.5, sep: true }, 240);
    expect(Math.min(...l.map(o => o.d))).toBeGreaterThan(0.45); expect(Math.max(...l.map(o => o.pas))).toBeLessThan(0.16);
  });
});
