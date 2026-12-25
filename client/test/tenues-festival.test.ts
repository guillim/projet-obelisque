// T64c : tenues de festival la nuit. Les promeneurs lisent HAUTS et BAS, que habitsFestival remplit puis rend au jour à l'identique ;
// les foules tirent haut et bas de leur graine, toujours dans les listes de festival ; plus de motifs que le jour, mêmes codes.
import { describe, expect, it } from 'vitest';
import { BAS, BAS_FESTIVAL, basFestival, FESTIVAL, habitsFestival, HAUTS, HAUTS_FESTIVAL, hautFestival } from '../src/personnages/tenues';
import { motifDe, PARTS, PARTS_FESTIVAL } from '../src/personnages/motifs';

describe('tenues de festival (nuit)', () => {
  it('la nuit remplit HAUTS et BAS des teintes de festival, le jour les rend telles quelles', () => {
    const h = HAUTS.slice(), b = BAS.slice();
    expect(HAUTS_FESTIVAL.length).toBeGreaterThanOrEqual(HAUTS.length); expect(BAS_FESTIVAL.length).toBe(BAS.length);
    habitsFestival(true); expect(FESTIVAL.on).toBe(true); expect([...HAUTS]).toEqual([...HAUTS_FESTIVAL.subarray(0, HAUTS.length)]); expect([...BAS]).toEqual([...BAS_FESTIVAL]);
    habitsFestival(false); expect(FESTIVAL.on).toBe(false); expect([...HAUTS]).toEqual([...h]); expect([...BAS]).toEqual([...b]);
  });
  it('aucun vêtement « d\'origine » la nuit, et toutes les teintes servent dans une foule', () => {
    for (let j = 0; j < HAUTS_FESTIVAL.length; j += 3) expect(HAUTS_FESTIVAL[j]).toBeGreaterThanOrEqual(0);
    for (let j = 0; j < BAS_FESTIVAL.length; j += 3) expect(BAS_FESTIVAL[j]).toBeGreaterThanOrEqual(0);
    const vus = new Set<number>(), vb = new Set<number>();
    for (let g = 1; g < 4000; g++) { const x = Math.imul(g, 0x9e3779b1) >>> 0; vus.add(hautFestival(x)); vb.add(basFestival(x)); }
    expect(vus.size).toBe(HAUTS_FESTIVAL.length / 3); expect(vb.size).toBe(BAS_FESTIVAL.length / 3);
  });
  it('la nuit, moins d\'unis : mêmes codes de motif, autres parts', () => {
    expect(PARTS_FESTIVAL.length).toBe(PARTS.length); expect(PARTS_FESTIVAL.reduce((a, b) => a + b, 0)).toBe(1000);
    let unis = 0, unisJour = 0;
    for (let g = 0; g < 20000; g++) { if (Math.floor(motifDe(g * 7919, PARTS_FESTIVAL)) === 0) unis++; if (Math.floor(motifDe(g * 7919)) === 0) unisJour++; }
    expect(unis).toBeLessThan(unisJour * 0.6);
  });
});
