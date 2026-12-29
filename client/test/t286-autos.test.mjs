// T286, point 2 — les voitures de la place ne sont plus dessinées du fond du jardin.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { AUTOS_DE, AUTOS_A, partAuto, VUE } from '../src/zones/recul';

describe('voitures de la place vues du jardin (B604)', () => {
  const HALF = 105;
  const voir = (x, autos, cx, cy) => { VUE.autos = autos; VUE.x = x; VUE.y = 0; return partAuto(cx, cy); };
  const place = [];
  for (let x = -HALF; x <= HALF; x += 15) for (let y = -170; y <= 170; y += 20) place.push([x, y]);
  const autos = x => x - HALF - 1;

  test('rien ne change tant que la place se voit (jusqu’à x = 236), tout est parti à (330, 0)', () => {
    for (const x of [106, 180, 228, 236]) for (const [cx, cy] of place) expect(voir(x, autos(x), cx, cy)).toBe(1);
    for (const [cx, cy] of place) expect(voir(330, autos(330), cx, cy)).toBe(0);
    expect(AUTOS_DE).toBeLessThan(AUTOS_A);
  });
  test('aucun palier : un pas de 0,2 m change la part de moins de 5 %', () => {
    let max = 0;
    for (const [cx, cy] of place) for (let x = 228; x < 330; x += 0.2) max = Math.max(max, Math.abs(voir(x + 0.2, autos(x + 0.2), cx, cy) - voir(x, autos(x), cx, cy)));
    expect(max).toBeLessThan(0.05); expect(max).toBeGreaterThan(0);
  });
  test('les trois sortes de voitures de la place passent par la règle', () => {
    const rendu = readFileSync(new URL('../src/jeu/rendu.ts', import.meta.url), 'utf8');
    expect(rendu).toContain('fleet.fond(i, partAuto(x, y))');
    expect(rendu).toContain('fleet.fond(k, partAuto(parked[i].x, parked[i].y))');
    expect(rendu).toContain('fonduBout(ai[i].lane, ai[i].s, ai[i].wait < COIN_MAX_S ? ai[i].v : Infinity, voieDe(ai[i])) * partAuto(ai[i].st.x, ai[i].st.y)');
    expect(readFileSync(new URL('../src/jeu/zones.ts', import.meta.url), 'utf8')).toContain('VUE.autos = VUE.recul > 0 ? reculDe(s.x, 0) : 0');
  });
});
