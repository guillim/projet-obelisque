// T178 : promeneurs et collisions, lot 1 du backlog.
import { describe, expect, it } from 'vitest';
import { makePeds, stepPeds, type Ped } from '../../shared/peds';

const DT = 1 / 60;
const etat = (peds: Ped[]) => peds.map(p => [p.st.x, p.st.y, p.tx, p.ty, p.wait]);

describe('B324 : une simulation ne dépend pas des précédentes', () => {
  it('deux lancers du même départ dans le même processus donnent les mêmes positions au bit près', () => {
    const lance = () => { const peds = makePeds(36); for (let n = 0; n < 60 / DT; n++) stepPeds(peds, [], DT); return etat(peds); };
    const a = lance();
    expect(lance()).toEqual(a);
    // témoin : quelqu'un est bien arrivé et a tiré une nouvelle destination
    expect(a.some((e, i) => { const q = makePeds(36)[i]; return e[2] !== q.tx || e[3] !== q.ty; })).toBe(true);
  });
});
