// B697 : un suiveur ne reste pas collé à son meneur quand sa place, à côté de lui, tombe hors de la zone de promenade.
import { expect, it } from 'vitest';
import { makePeds, stepPeds } from '@shared/peds';

it('la place hors de la zone : derrière lui, et non dans ses pas (graines de 10 min)', () => {
  let pire = 0, total = 0;
  for (const g of [1, 2, 3, 4, 5]) {
    const peds = makePeds(36, g), t = new Array(36).fill(0);
    for (let i = 0; i < 36000; i++) {
      stepPeds(peds, [], 1 / 60);
      peds.forEach((p, k) => { if (p.lead < 0) return; const L = peds[p.lead].st; 
        if (Math.hypot(L.x - p.st.x, L.y - p.st.y) < 0.3) { t[k] += 1 / 60; total += 1 / 60; pire = Math.max(pire, t[k]); } else t[k] = 0; });
    }
  }
  // sans la règle : 22 s d'affilée, 131 s en tout
  expect(pire).toBeLessThan(6); expect(total).toBeLessThan(65);
});
