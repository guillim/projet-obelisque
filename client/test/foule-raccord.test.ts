// T114 : un spectateur en personnage complet qui arrête de danser puis reprend, ou qu'on pousse, ne saute pas d'une image à l'autre.
// Même code de pose que le jeu (banc-pose.ts, personnages/foule.ts poseSpectateur), les 150 spectateurs, 60 et 120 images par seconde.
import { beforeAll, describe, expect, it } from 'vitest';
import { makeCrowd, loopPhase } from '@shared/concert';
import { banc, type Banc } from './banc-pose';
import { FOULE, poseSpectateur, tenuesFoule, TENUE } from '../src/personnages/foule';

const HAND = [9, 13];
let b: Banc;
beforeAll(async () => { b = await banc(1); });
const c = makeCrowd(), tn = tenuesFoule(c.n, c.hx, c.hy, () => false);

/** Plus grand déplacement d'une main par rapport au bassin en une image ; etats : [boucle jouée (null : la sienne), durée en s, vitesse]. */
function saut(i: number, hz: number, t0: number, etats: [number | null, number, number][]): number {
  const { P, J } = b; P.hide(0); P.look(0, FOULE[tn.modele[i]].repli, 0x808080);
  let t = t0, pas = 0, m = 0, prev: number[] | null = null;
  for (const [boucle, sec, speed] of etats) for (let k = 0; k < Math.round(sec * hz); k++, pas++) {
    t += 1 / hz;
    P.probe(0); P.pose(0, poseSpectateur({ x: 0, y: speed * pas / hz, h: Math.PI / 2, speed, boucle: boucle ?? c.loop[i], danse: c.loop[i], loopT: loopPhase(c, i, t), maintien: tn.t[i * TENUE + 12], loin: false }), t);
    const cur = HAND.flatMap(q => [J[q * 3] - J[0], J[q * 3 + 1] - J[1], J[q * 3 + 2] - J[2]]);
    if (prev) for (const q of [0, 3]) m = Math.max(m, Math.hypot(cur[q] - prev[q], cur[q + 1] - prev[q + 1], cur[q + 2] - prev[q + 2]));
    prev = cur;
  }
  return m;
}

describe('spectateur en personnage complet : attente, danse et pas sans saut (T114)', () => {
  for (const hz of [60, 120]) it(`${hz} images par seconde`, () => {
    let danse = 0, passage = 0, pire = '';
    for (let i = 0; i < c.n; i++) for (const [t0, sec] of [[100, 1], [100.7, 1.37], [101.3, 1.9]]) {
      // témoin : la même personne qui danse sans interruption, aux mêmes instants
      danse = Math.max(danse, saut(i, hz, t0, [[null, 0.5 + sec + 0.8, 0]]));
      const d = saut(i, hz, t0, [[null, 0.5, 0], [3, sec, 0], [null, 0.8, 0], [5, 0.4, 0.7], [null, 0.6, 0], [3, 0.8, 0], [5, 0.4, 0.7], [3, 0.6, 0]]);
      if (d > passage) { passage = d; pire = `spectateur ${i}, ${sec} s`; }
    }
    console.log(`${hz} Hz : danse ${(100 * danse).toFixed(1)} cm par image, passages ${(100 * passage).toFixed(1)} cm (${pire})`);
    // le fondu (0,24 s) d'un bras levé vers le dos, environ 1,2 m : sa pointe reste sous 12 m/s ; le saut d'une image
    // passait 25 m/s (f4aa0112). T398 : 13 et non 12, la règle des cheveux sombres a changé le corps de quelques spectateurs (11,4 → 12,1 m/s)
    expect(passage).toBeLessThan(13 / hz);
  });
});
