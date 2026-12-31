// T1023 : quitter la margelle, mesuré sur les os posés (banc sans navigateur), joueur et passant (même règle, `quitterPierre`) : bras le long du
// corps, coudes serrés, mains jamais plus haut que la taille, rien dans le rebord, aucun saut ; la hauteur est de l'air (`lift`), pas un sol.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { banc, type Banc } from './banc-pose';
import { B } from '../src/personnages/squelette';
import { quitterPierre } from '../src/personnages/assis';
import type { Pose } from '../src/people';
import { ASSISE_Z, descente, FY_ASSIS, placesDe, S_ASSIS, seLeverDe, SIEGES_PLACE } from '../../shared/siege';
import type { Assis } from '../../shared/comportements/assis';
import { STATICS, type SolidShape } from '../../shared/world';
import { MARGELLE_Z } from '../../shared/comportements/margelles';

// le reste du jeu n'entre pas dans ces poses
const vide = vi.hoisted(() => async () => (await import('./module-souple')).souple({ allCarStates: [], world: { props: [] }, crowd: {}, siegesPres: () => {} }));
vi.mock('../src/jeu/monde', vide); vi.mock('../src/zones/zones', vide); vi.mock('../src/jeu/foule', vide); vi.mock('../src/jeu/caracteres', vide); vi.mock('../src/jeu/calins', vide); vi.mock('../src/jeu/voiture', vide);
const { monSiege, poseMonSiege, poseSiegeDe } = await import('../src/jeu/siege');
const { poseLever, seLever } = await import('../src/jeu/vie-zones');

const DEBOUT = 0.75, DESSUS = 1.0, BORD = -DEBOUT + 0.23;
let k: Banc;
beforeAll(async () => { k = await banc(43); });

describe('T1023 : quitter la margelle', () => {
  // la place 42 est celle du joueur : chaque place a son maintien
  for (const pf of [0, 1, 2, 3]) for (const n of [17, 42]) it(`profil ${pf}, place ${n}`, () => {
    const { P } = k, J = P.probe(n); P.hide(n); P.look(n, pf, 0x808080);
    let saut = 0, avant: number[] | null = null, main = -9, coude = 0, dedans = 0;
    for (let f = -900; f <= 90; f++) {
      const u = Math.max(0, Math.min(1, f / 42)), d = descente(MARGELLE_Z, u), q: Pose = { x: -DEBOUT * d.recul, y: 0, h: 0, phase: 0, speed: 0, sobre: true };
      quitterPierre(q, d); P.probe(n); P.pose(n, q, 100 + f / 60);
      const os = (b: number) => [J[b * 3], J[b * 3 + 1], J[b * 3 + 2]], rel = [B.hand_r, B.hand_l].flatMap(b => os(b).map((v, a) => v - J[B.pelvis * 3 + a]));
      if (avant) for (const o of [0, 3]) saut = Math.max(saut, Math.hypot(rel[o] - avant[o], rel[o + 1] - avant[o + 1], rel[o + 2] - avant[o + 2]));
      if (f > -20) avant = rel;
      if (u <= 0) continue;
      for (const [e, c, m] of [[B.upperarm_r, B.lowerarm_r, B.hand_r], [B.upperarm_l, B.lowerarm_l, B.hand_l]].map(l => l.map(os))) {
        main = Math.max(main, m[1] - J[B.spine_02 * 3 + 1]);
        // écart de côté du coude à l'épaule, et de combien le bras (5 cm de rayon) entre dans la pierre
        coude = Math.max(coude, Math.abs(c[2]) - Math.abs(e[2]));
        for (const [a, b] of [[e, c], [c, m]]) for (let k = 0; k <= 8; k++) { const x = a[0] + (b[0] - a[0]) * k / 8 + q.x, y = a[1] + (b[1] - a[1]) * k / 8 + d.levee;
          dedans = Math.max(dedans, Math.min(BORD + 0.05 - x, DESSUS + 0.05 - y)); }
      }
    }
    console.log(`profil ${pf}, place ${n} : saut ${saut.toFixed(3)} m, main ${main.toFixed(3)} m au-dessus de la taille, coude ${coude.toFixed(3)} m dehors, bras dans la pierre ${dedans.toFixed(3)} m`);
    expect(saut, 'les mains ne sautent pas').toBeLessThan(0.08);
    expect(main, 'mains sous la taille').toBeLessThan(0);
    expect(coude, 'coudes près du corps').toBeLessThan(0.08);
    expect(dedans, 'bras hors du rebord').toBeLessThan(0.02);
  });
  it('le joueur, chez lui et vu par un autre, suit la même règle', () => {
    const s = placesDe(SIEGES_PLACE, STATICS as SolidShape[])[0], neuve = (): Pose => ({ x: s.dx, y: s.dy, h: s.h, phase: 0, speed: 0 }), h = descente(s.z, 0.25).levee;
    expect(s.z).toBe(MARGELLE_Z); expect(h).toBeGreaterThan(0.2);
    monSiege.siege = s; monSiege.etat = S_ASSIS; monSiege.u = 1; let q = neuve(); poseMonSiege(q);
    expect([q.floor, q.lift]).toEqual([undefined, MARGELLE_Z - ASSISE_Z]);
    seLeverDe(monSiege); monSiege.u = 0.75; q = neuve(); poseMonSiege(q);
    expect(q.floor).toBeUndefined(); expect(q.lift).toBeCloseTo(h, 9); expect(q.appui).toBeGreaterThan(0.9);
    // un autre joueur : assis tant que sa hauteur le dit, puis il se lève en 0,4 s
    const r = { id: 7, x: s.dx, y: s.dy, fy: FY_ASSIS }; poseSiegeDe(r, neuve(), 1); poseSiegeDe(r, neuve(), 1); q = poseSiegeDe({ ...r, fy: 0 }, neuve(), 0.1);
    expect(q.floor).toBeUndefined(); expect(q.lift).toBeCloseTo(h, 9); expect(q.appui).toBeGreaterThan(0.9);
  });
  it('le passant aussi, place libre ou prise devant', () => {
    const s = placesDe(SIEGES_PLACE, STATICS as SolidShape[])[0], c = Math.cos(s.h), n = Math.sin(s.h);
    for (const cote of [0, 1.05]) { seLever(0, { x: s.x, y: s.y, h: s.h, levee: s.z } as Assis, { x: s.dx - n * cote, y: s.dy + c * cote });
      const q = poseLever(0, { x: s.dx - n * cote, y: s.dy + c * cote, h: s.h, phase: 0, speed: 0 });
      expect(q.floor).toBeUndefined(); expect(q.lift).toBeCloseTo(s.z - ASSISE_Z, 9); expect(Math.hypot(q.x - s.x, q.y - s.y)).toBeLessThan(1e-9); }
  });
});
