// T352 : se hisser sur la margelle, mesuré sur les os posés (banc sans navigateur) : les hanches ne descendent jamais comme sur une
// chaise invisible, et les mains restent sur la pierre pendant qu'elles montent.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { B } from '../src/personnages/squelette';
import { poseAsseoir } from '../src/personnages/assis';
import { MARGELLE_Z } from '../../shared/comportements/margelles';

const DEBOUT = 0.9;
let k: Banc;
beforeAll(async () => { k = await banc(2); }, 120_000);

describe('T352 : se hisser sur la margelle', () => {
  for (const pf of [0, 1]) it(`profil ${pf}`, () => {
    const { P, J } = k, y = (b: number) => J[b * 3 + 1];
    P.hide(0); P.look(0, pf, 0x808080);
    let saut = 0, mains: number[] | null = null, ou = 0, bas = 9, ecart = 0, avant = 0, debout = 0, recule = 0;
    for (let f = 0; f <= 132; f++) {
      const u = Math.max(0, f - 66) / 66, q = poseAsseoir({ x: 0, y: 0, h: 0, phase: 0, speed: 0, sobre: true }, u, -DEBOUT, 0, MARGELLE_Z);
      P.probe(0); P.pose(0, q, 100 + f / 60);
      const hanche = y(B.pelvis) + (q.floor ?? 0);
      // les mains par rapport au bassin, d'une image à l'autre
      const rel = [B.hand_r, B.hand_l].flatMap(b => [0, 1, 2].map(a => J[b * 3 + a] - J[B.pelvis * 3 + a]));
      if (mains) for (const o of [0, 3]) saut = Math.max(saut, Math.hypot(rel[o] - mains[o], rel[o + 1] - mains[o + 1], rel[o + 2] - mains[o + 2]));
      if (f > 30) mains = rel;
      if (u === 0) { debout = hanche; continue; }
      bas = Math.min(bas, hanche);
      if (u > 0.35 && u <= 0.85) {
        expect(hanche, `les hanches montent, u=${u.toFixed(2)}`).toBeGreaterThan(avant - 0.025);
        // les poignets, dans le monde : derrière les pieds jusqu'au siège, à la hauteur du dessus
        for (const [i, b] of [B.hand_r, B.hand_l].entries()) {
          const x = J[b * 3] + q.x, h = y(b) + (q.floor ?? 0), z = J[b * 3 + 2];
          { const e = Math.hypot(x + DEBOUT, h - (MARGELLE_Z + 0.08), z - (i ? -0.23 : 0.23)); if (e > ecart) { ecart = e; ou = u; } }
        }
        recule++;
      }
      avant = hanche;
    }
    console.log(`profil ${pf} : hanches debout ${debout.toFixed(2)} m, au plus bas ${bas.toFixed(2)} m, poignets à ${ecart.toFixed(3)} m de la pierre au pire (u=${ou.toFixed(2)})`);
    expect(saut, 'les mains ne sautent pas').toBeLessThan(0.09);
    console.log(`plus grand saut d'une main ${saut.toFixed(3)} m par pas`);
    expect(recule).toBeGreaterThan(25);
    expect(bas, 'les hanches restent hautes').toBeGreaterThan(0.75);
    expect(debout - bas, 'une courte flexion').toBeLessThan(0.18);
    expect(ecart, 'les mains sur la pierre').toBeLessThan(0.12);
    expect(avant).toBeGreaterThan(MARGELLE_Z);
  });
});
