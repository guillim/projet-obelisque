// T501 : les deux sorties est de la place (rue de Rivoli, GATES rang 3 ; quai, rang 4). Fermées tant qu'aucun lieu ne porte leur rang ;
// le reste de la place ne change pas. Le lointain et le mur : mêmes tracés que la simulation.
import { afterEach, describe, expect, it } from 'vitest';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, DEFAULT_CAR, makeCar, stepCar } from '@shared/car';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { CHAUSSEES_EST, EDGE_LAMPS, fermerZone, GATE, GATE_LIFT, GATES, inWorld, LANES, makeProps, ouvrirZone, SORTIE_X, SORTIES_EST, STATICS, staticGap, stepClosures, surfaceAt, surfaceSansSorties, WORLD } from '@shared/world';
import { boiteAire, type ZoneSim } from '@shared/zones';
import { geometrieMur, MUR_BATI, MUR_FACE } from '../src/decor/mur';
import { touffes } from '../src/decor/verdure';
import { MUR_QUAI, MUR_RIVOLI } from '../src/decor/sorties-est';

const DT = 1 / 60, SORTIES = [3, 4], NOM = 't501-essai';
const essai = (s: number): ZoneSim => ({ nom: NOM, aire: [boiteAire([140, s * GATES[3].y, 38, 6.6])], solides: [], trottoirs: [] });
const lever = () => { for (let k = 0; k < 90; k++) stepClosures([], DT); };
afterEach(() => { for (const g of SORTIES) fermerZone(NOM, g); lever(); });
/** Le plus loin qu'atteint un piéton, une voiture lancée à fond, de la place vers la porte `g`, à `v` m de son axe ; `biais` en radians. */
const aPied = (g: number, v: number, biais: number) => { const s = makeWalker(97, GATES[g].y + v, 0); let loin = -1e9;
  for (let k = 0; k < 6 / DT; k++) { stepWalker(s, Math.cos(biais), Math.sin(biais), { ...DEFAULT_WALKER, speed: 7 }, [], DT); loin = Math.max(loin, s.x + WALKER_R); } return loin; };
const enVoiture = (g: number, v: number, biais: number) => { const s = makeCar(g === 3 ? 84 : 97, GATES[g].y + v, biais); let loin = -1e9;
  for (let k = 0; k < 6 / DT; k++) { stepCar(s, { throttle: 1, steer: 0, brake: 0, handbrake: false }, DEFAULT_CAR, DT); loin = Math.max(loin, s.x + CAR_CIRCLE_OFF * Math.cos(s.h) + CAR_CIRCLE_R); } return loin; };
const COINS: [number, number, number, number][] = [[92, WORLD.halfW, 152, 172], [92, WORLD.halfW, -172, -144]];
const auCoin = (x: number, y: number) => COINS.some(([x0, x1, y0, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);

describe('T501 : portes fermées, puis ouvertes par un lieu', () => {
  for (const g of SORTIES) {
    it(`porte ${g} fermée : piéton et voiture s'arrêtent à la lisse, sur toute la largeur et de biais ; ouverte, ils passent, et elle se referme`, () => {
      const face = SORTIE_X - GATE.thick / 2, s = Math.sign(GATES[g].y);
      expect([GATE_LIFT[2 * g], GATE_LIFT[2 * g + 1]]).toEqual([0, 0]);
      for (const v of [-5.8, -3, -0.4, 0, 0.4, 3, 5.8]) for (const b of [0, -0.12 * Math.sign(v)]) { const x = aPied(g, v, b); expect(x, `piéton ${v} ${b}`).toBeLessThan(face + 0.05); expect(x).toBeGreaterThan(face - 1); }
      for (const v of [-3.2, 0, 3.2]) { const x = enVoiture(g, v, 0); expect(x, `voiture ${v}`).toBeLessThan(face + 0.1); expect(x).toBeGreaterThan(face - 1); }
      ouvrirZone(essai(s), g); lever();
      for (const v of [-3.2, 3.2]) { expect(aPied(g, v, 0)).toBeGreaterThan(125); expect(enVoiture(g, v, 0)).toBeGreaterThan(140); }
      // l'autre sortie ne s'est pas ouverte
      expect(aPied(7 - g, 3, 0)).toBeLessThan(face + 0.05);
      fermerZone(NOM, g); lever(); expect(aPied(g, 3, 0)).toBeLessThan(face + 0.05);
    });
  }
  it('d\'un bout à l\'autre de l\'angle, personne ne passe à côté de la barrière', () => {
    for (const [y0, y1] of [[156.5, 171.6], [-171.6, -156.5]]) for (let y = y0; y <= y1; y += 0.25) for (let x = SORTIE_X + 0.4; x < WORLD.halfW - WALKER_R; x += 0.2)
      if (Math.abs(y) > 158.5) expect(STATICS.some(b => staticGap(b, x, y) < WALKER_R), `${x.toFixed(1)}, ${y}`).toBe(true);
  });
});

describe('T501 : le reste de la place', () => {
  it('le sol ne change qu\'aux deux angles, et là seulement de trottoir en chaussée', () => {
    let changes = 0; for (let x = -106; x <= 106; x += 0.5) for (let y = -171.5; y <= 171.5; y += 0.5) { const a = surfaceSansSorties(x, y), b = surfaceAt(x, y); if (a === b) continue;
      changes++; expect(auCoin(x, y), `${x}, ${y}`).toBe(true); expect([a, b]).toEqual(['walk', 'road']); }
    expect(changes).toBeGreaterThan(500);
  });
  it('rien de solide ni de renversable sur les deux chaussées, hors des barrières ; les réverbères restent sur le trottoir', () => {
    const sur = (x: number, y: number) => auCoin(x, y) && surfaceAt(x, y) === 'road' && surfaceSansSorties(x, y) !== 'road', restes = STATICS.filter(b => !b.tag.startsWith('ouv-'));
    for (let x = 92; x <= 106; x += 0.25) for (const [, , y0, y1] of COINS) for (let y = y0; y <= y1; y += 0.25) if (sur(x, y)) expect(restes.filter(b => staticGap(b, x, y) < 0.2).map(b => b.tag), `${x}, ${y}`).toEqual([]);
    expect(makeProps().filter(p => sur(p.x, p.y))).toEqual([]);
    for (const l of EDGE_LAMPS) expect(sur(...l)).toBe(false);
  });
  it('aucune file automatique ne passe à portée des deux barrières', () => {
    for (const l of LANES) for (let i = 0; i < l.n; i++) for (const g of SORTIES) expect(Math.hypot(l.x[i] - GATES[g].x, l.y[i] - GATES[g].y)).toBeGreaterThan(25);
  });
});

describe('T501 : mur percé et lointain', () => {
  it('le mur s\'arrête aux deux sorties, et sa verdure avec lui', () => {
    const p = geometrieMur().attributes.position, g = GATES[3]; let bout = 0; for (let i = 0; i < p.count; i++) bout = Math.max(bout, Math.abs(p.getZ(i)));
    expect(bout).toBeLessThan(g.y - g.x1); expect(bout).toBeGreaterThan(g.y - g.x1 - 1.5);
    for (const t of touffes()) expect(Math.abs(t.y) + t.L / 2).toBeLessThan(bout - 2.4);
    expect(MUR_BATI).toBeGreaterThan(140);
  });
  it('le mur de chaque rue part de la pile d\'angle, et laisse la chaussée libre', () => {
    for (const [mur, k] of [[MUR_RIVOLI, 0], [MUR_QUAI, 1]] as const) { const [x, y] = mur[0], d = SORTIES_EST[k].dedans, fin = d[d.length - 1];
      expect(Math.abs(x - MUR_FACE)).toBeLessThan(0.3); expect(Math.abs(y)).toBeLessThanOrEqual(158); expect(Math.abs(y - fin[1])).toBeLessThan(1); }
  });
  it('les chaussées finissent au bord du monde, entre les pieds de leur barrière', () => {
    CHAUSSEES_EST.forEach((p, i) => { const b = p.filter(q => q[0] === WORLD.halfW).map(q => q[1]), g = GATES[3 + i]; expect(b.length).toBe(2);
      for (const y of b) { expect(Math.abs(Math.abs(y - g.y) - g.x1)).toBeLessThan(0.05); expect(inWorld(0, y)).toBe(true); } });
  });
});
