// B327 : frappé dans le dos, on garde le dos tourné ; le troisième coup fait tomber en avant. Même règle pour tout corps.
import { describe, expect, it } from 'vitest';
import { makePeds, stepKnocked } from '@shared/peds';
import { applyPunch, countPunch, stepStagger } from '@shared/punch';
import { applyKick } from '@shared/kick';
import { beginPunch } from '@shared/actor';

const DT = 1 / 60;
// la cible en (0, 30), tournée vers l'est ; `cote` : -1 l'attaquant est derrière elle, +1 devant
function serie(cote: 1 | -1, pied = false) {
  const p = makePeds(1)[0]; Object.assign(p.st, { x: 0, y: 30, h: 0, vx: 0, vy: 0 });
  const caps: number[] = []; let k: 1 | 2 = 1;
  for (let n = 0; n < 3; n++) {
    k = countPunch(p.pc, n * 0.5); (pied && n < 2 ? applyKick : applyPunch)(p, k, -cote, 0); caps.push(p.st.h);
    for (let i = 0; i < 20 && k === 1; i++) { stepStagger(p, [], DT); expect(p.st.h).toBe(caps[n]); }
  }
  return { p, k, caps };
}

describe('B327 : coups dans le dos', () => {
  for (const pied of [false, true]) it(`${pied ? 'pied puis poing' : 'trois poings'} : dos gardé, chute en avant`, () => {
    const { p, k, caps } = serie(-1, pied);
    expect(k).toBe(2); expect(caps.slice(0, 2)).toEqual([0, 0]); expect(p.av).toBe(1);
    for (let i = 0; i < 600 && p.down > 0; i++) stepKnocked(p, DT);
    expect(p.down).toBeLessThanOrEqual(0); expect(p.av).toBe(1);
  });
  it('de face : tourné vers l\'attaquant, chute en arrière (inchangé)', () => {
    const { p, caps } = serie(1);
    expect(Math.abs(caps[0])).toBeLessThan(1e-6); expect(p.av).toBe(0);
  });
  it('de côté : la cible se tourne vers l\'attaquant', () => {
    const p = makePeds(1)[0]; Object.assign(p.st, { x: 0, y: 30, h: 0 });
    applyPunch(p, 1, 0, 1); expect(p.st.h).toBeCloseTo(-Math.PI / 2, 6);
  });
  it('frappée dans le dos, elle peut rendre le coup : elle se retourne en frappant', () => {
    const p = makePeds(1)[0]; Object.assign(p.st, { x: 0, y: 30, h: 0 });
    applyPunch(p, 1, 1, 0); for (let i = 0; i < 90; i++) stepStagger(p, [], DT);
    beginPunch(p, -1, p.st.y); expect(Math.abs(p.st.h)).toBeCloseTo(Math.PI, 6);
  });
});
