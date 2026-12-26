// T560 — flou de route : force selon la vitesse, direction du mouvement réel, zéro exact à pied, à l'arrêt, au pas et réglage coupé.
// Les derniers essais font tourner le vrai pas de jeu et la vraie image (page factice), puis lisent l'uniforme que voit le sol.
import './faux-page';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FLOU, FLOU_GLSL, FLOU_U, flouDe, poserFlou, setFlou } from '../src/decor/flou';
import { DETAIL_TILE } from '../src/decor/sol-texture';
import { SOL_CARTE_GLSL } from '../src/decor/sol';
import { PEINTURE_GLSL } from '../src/decor/peinture';
import { DEFAULT_CAR, F1_CAR } from '@shared/car';

const long = (v: number): number => Math.hypot(...flouDe(v, 0)), vu = (): number[] => [FLOU_U.uFlou.value.x * DETAIL_TILE, FLOU_U.uFlou.value.y * DETAIL_TILE];

describe('T560 : la loi du flou', () => {
  it('rien jusqu\'à 29 km/h, presque rien à 40, toute la pose à la vitesse de pointe', () => {
    for (const v of [0, 1, 5, 7.99, 8]) expect(flouDe(v, 0)).toEqual([0, 0]);
    expect(long(11.1)).toBeGreaterThan(0); expect(long(11.1)).toBeLessThan(0.015);
    expect(long(DEFAULT_CAR.maxSpeed)).toBeCloseTo(DEFAULT_CAR.maxSpeed * FLOU.pose, 9); expect(long(F1_CAR.maxSpeed)).toBeCloseTo(0.622, 3);
  });
  it('monte sans marche : jamais plus de 6 mm pour 0,2 m/s, et jamais ne redescend', () => {
    for (let v = 0; v < 70; v += 0.2) { const d = long(v + 0.2) - long(v); expect(d).toBeGreaterThanOrEqual(0); expect(d).toBeLessThan(0.006); }
  });
  it('suit la vitesse au sol, quel que soit le cap : de travers en dérapage, à l\'envers en marche arrière', () => {
    for (let a = 0; a < 6.3; a += 0.37) { const [x, y] = flouDe(30 * Math.cos(a), 30 * Math.sin(a)); expect(Math.atan2(y, x)).toBeCloseTo(Math.atan2(Math.sin(a), Math.cos(a)), 9); }
  });
  it('réglage coupé : zéro tout de suite, et à toute vitesse', () => {
    poserFlou(56, 0); expect(vu()[0]).toBeCloseTo(56 * FLOU.pose, 9);
    setFlou(false); expect(vu()).toEqual([0, 0]); poserFlou(56, 0); expect(vu()).toEqual([0, 0]); setFlou(true);
  });
});

describe('T560 : les nuanceurs', () => {
  it('uniforme à zéro : les lectures d\'avant, mot pour mot ; sinon la même texture avec l\'empreinte allongée', () => {
    expect(SOL_CARTE_GLSL).toContain('if ( uFlou.x == 0.0 && uFlou.y == 0.0 ) { gF = texture2D( map, vMapUv ).rg; dd = texture2D( detailMap, dUv ); }');
    expect(PEINTURE_GLSL).toContain('if ( uFlou.x == 0.0 && uFlou.y == 0.0 ) pt = texture2D( detailMap, pd );');
    expect(SOL_CARTE_GLSL.match(/textureGrad\( \w+/g)).toEqual(['textureGrad( map', 'textureGrad( detailMap']);
    expect(PEINTURE_GLSL.match(/textureGrad\( \w+/g)).toEqual(['textureGrad( detailMap']);
  });
  it('une seule dérivée s\'allonge, dans son propre sens (sinon le sol serait flou en travers aussi)', () => {
    expect(FLOU_GLSL).toMatch(/if \( abs\( ka \) > abs\( kb \) \) a \+= ka < 0\.0 \? - uFlou : uFlou; else b \+= kb < 0\.0 \? - uFlou : uFlou;/);
  });
});

describe('T560 : dans le jeu', () => {
  let J: { rendre: () => void; pas: (n: number) => void; V: typeof import('../src/jeu/voiture'); cars: typeof import('../src/jeu/monde').cars };
  beforeAll(async () => {
    await import('../src/jeu/crochets');
    const g = (globalThis as unknown as { window: { __game: Record<string, (...a: unknown[]) => unknown> } }).window.__game;
    J = { rendre: () => { g.clock(20000); g.render(); }, pas: n => { g.step(n); }, V: await import('../src/jeu/voiture'), cars: (await import('../src/jeu/monde')).cars };
  }, 60000);
  afterAll(() => setFlou(true));
  const lance = (vx: number, vy: number, h = -Math.PI / 2): void => { Object.assign(J.cars[0].s, { x: -101.5, y: 60, h, vx, vy, vf: vx * Math.cos(h) + vy * Math.sin(h), steer: 0, slip: 0 }); J.rendre(); };
  it('à pied, zéro ; au volant, le chemin de la voiture ; descendu, zéro de nouveau', () => {
    poserFlou(50, 0); J.rendre(); expect(vu()).toEqual([0, 0]);
    J.V.auVolant(0); lance(0, 0); expect(vu()).toEqual([0, 0]);
    lance(0, -34); expect(vu()[0]).toBeCloseTo(0, 9); expect(vu()[1]).toBeCloseTo(-34 * FLOU.pose, 9);
    lance(20, -24); expect(vu()[0]).toBeCloseTo(20 * FLOU.pose, 9); expect(vu()[1]).toBeCloseTo(-24 * FLOU.pose, 9);
    lance(0, 9, -Math.PI / 2); expect(vu()[1]).toBeGreaterThan(0);
    lance(0, -34); J.V.leaveCarTo(-98, 60, 0); J.rendre(); expect(vu()).toEqual([0, 0]);
  });
  it('arrêtée net par un mur : le flou s\'éteint avec la voiture', () => {
    J.V.auVolant(0); lance(-34, 0, Math.PI); expect(vu()[0]).toBeLessThan(-0.3);
    let n = 0; while (Math.hypot(J.cars[0].s.vx, J.cars[0].s.vy) > FLOU.de && n < 240) { J.pas(1); n++; }
    expect(n).toBeLessThan(240); J.rendre(); expect(vu()).toEqual([0, 0]);
  });
});
