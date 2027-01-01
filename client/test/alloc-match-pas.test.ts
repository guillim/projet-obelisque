// T1396 : un pas du match ne crée aucun objet, ordres compris ; et ce qu'il coûte (relevé, jamais jugé). Jauge : jauge-alloc.ts.
import { expect, it } from 'vitest';
import { creerMatch, jouerTrait, pasMatch } from '@shared/match';
import { PHASE, TRAIT_MAX } from '@shared/match-types';
import type { Manche, Match, Trait } from '@shared/match-types';
import { reguliers } from './jauge-alloc';
import { jouerMatch } from './match-banc';

it('pasMatch et jouerTrait n’allouent rien, sur des minutes de jeu', () => {
  const t: Trait = { p: new Float32Array(2 * TRAIT_MAX), n: 12, duree: 0.2, force: 0.5 }, j: Manche = { x: 1, y: 0 }; let m: Match = creerMatch(3), k = 0;
  const pas = () => {
    if (k++ % 40 === 0) { const s = (k / 40) % 5 - 2; for (let q = 0; q < 12; q++) { t.p[2 * q] = q * 1.6; t.p[2 * q + 1] = q * s * 0.7; } jouerTrait(m, t); }
    j.y = (k % 400) < 200 ? 0.3 : -0.3; pasMatch(m, j);
  };
  // V8 compile encore pendant la mesure : 0,02 à 0,11 objet par pas, jamais aux mêmes fonctions ; une allocation du match en ferait un entier
  const o = reguliers(pas, 1800, 5000, 3); console.log(`match : ${o.parAppel.toFixed(3)} objet par pas`);
  expect(m.phase).not.toBe(PHASE.fin); expect(k).toBeGreaterThan(12000); expect(o.parAppel).toBeLessThan(0.5);
  // témoin : un seul petit tableau par pas se voit
  const fuite: number[][] = [], q = reguliers(() => { pas(); fuite[0] = [k, k]; }, 1200, 100, 1); expect(q.parAppel).toBeGreaterThan(0.9);
  m = jouerMatch(3, 0.5).m; expect(m.phase).toBe(PHASE.fin);
}, 300000);
