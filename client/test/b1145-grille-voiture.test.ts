// B1145 : `collide` (shared/car.ts) ne prend que les objets fixes de la case de chaque rond. Preuve : le même trajet, au bit près, que
// lorsqu'on les essaie tous (la grille rendue muette, `fixesPres` répondant null), sur des parcours tirés au sort.
import { describe, expect, it, vi } from 'vitest';

const grille = vi.hoisted(() => ({ muette: false, lus: 0 }));
vi.mock('../../shared/world', async original => {
  const w = await original<typeof import('../../shared/world')>();
  return { ...w, fixesPres: (x: number, y: number) => { if (grille.muette) return null; grille.lus++; return w.fixesPres(x, y); } };
});

import { DEFAULT_CAR, makeCar, stepCar, type CarState } from '../../shared/car';
import { STATICS } from '../../shared/world';

const DT = 1 / 60;
function hasard(graine: number): () => number {
  return () => (graine = (graine * 48271) % 2147483647) / 2147483647;
}
/** 40 départs au pied d'objets fixes (souvent dedans : grandes poussées), une sur quatre en moto, 900 pas chacun. */
function parcours(muette: boolean): number[] {
  grille.muette = muette;
  const h = hasard(1145), trace: number[] = [];
  for (let d = 0; d < 40; d++) {
    const sh = STATICS[Math.floor(h() * STATICS.length)];
    const s: CarState = makeCar(sh.x + (h() - 0.5) * 6, sh.y + (h() - 0.5) * 6, h() * 6.28, d % 4 === 0);
    let steer = 0, throttle = 1;
    for (let i = 0; i < 900; i++) {
      if (i % 45 === 0) { steer = h() * 2 - 1; throttle = h() < 0.2 ? -1 : 1; }
      stepCar(s, { steer, throttle: Math.max(0, throttle), brake: throttle < 0 ? 1 : 0, handbrake: h() < 0.02 }, DEFAULT_CAR, DT);
      trace.push(s.x, s.y, s.h, s.vx, s.vy, s.hit);
    }
  }
  grille.muette = false;
  return trace;
}

describe('B1145 : la voiture ne teste que les objets de sa case', () => {
  it('même trajet au bit près que tous les objets essayés', () => {
    const tous = parcours(true);
    grille.lus = 0;
    const cases = parcours(false);
    expect(grille.lus).toBeGreaterThan(cases.length / 6);
    const ecart = cases.findIndex((v, i) => !Object.is(v, tous[i]));
    expect(ecart).toBe(-1);
    // les parcours touchent bien le décor
    expect(tous.filter((v, i) => i % 6 === 5 && v > 0).length).toBeGreaterThan(200);
  }, 120_000);

  it('une grande poussée change de case : la suite se prend dans la case d’arrivée', () => {
    // loin de tout : une boîte de 12 m rejette le rond avant de 6,5 m, à 3 cm dans un poteau absent de sa case de départ (3 cm : trop peu
    // pour que les passes suivantes le rattrapent)
    const x = 40, y = 40, ajouts = STATICS.length;
    STATICS.push({ kind: 'box', x, y, hw: 6, hh: 9, tag: 'essai' }, { kind: 'circle', x: x + 7, y: y + 1.25 + 1.47, r: 0.5, tag: 'essai' });
    const un = (muette: boolean) => {
      grille.muette = muette;
      const s = makeCar(x + 0.5, y, Math.PI / 2);
      stepCar(s, { steer: 0, throttle: 0, brake: 0, handbrake: true }, DEFAULT_CAR, DT);
      grille.muette = false;
      return [s.x, s.y, s.h];
    };
    const tous = un(true), cases = un(false);
    STATICS.length = ajouts;
    expect(tous[0]).toBeGreaterThan(x + 6);
    expect(tous[1]).toBeLessThan(y - 0.02);
    expect(cases).toEqual(tous);
  });
});
