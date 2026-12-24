// Roue arrière et roue avant de la moto (shared/cabre.ts) : règles, sans rendu.
import { describe, expect, it } from 'vitest';
import { CABRE_AR, CABRE_AV, cabre, FIN_AR, stepCabre } from '@shared/cabre';
import { makeCar, MOTO_CAR, stepCar, type CarInput } from '@shared/car';

const DT = 1 / 60, X = 40, Y = -80;
/** Conduit n pas depuis v m/s vers le nord ; `inp(k, v)` : commandes au pas k. */
function rouler(v: number, n: number, inp: (k: number, v: number) => Partial<CarInput>) {
  const s = makeCar(X, Y, Math.PI / 2, true), c = cabre(); s.vy = s.vf = v; const l: { a: number; v: number; pose: number; frein: boolean }[] = [];
  for (let k = 0; k < n; k++) { const i: CarInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, ...inp(k, s.vf) }, pose = stepCabre(c, s, i, MOTO_CAR, DT); stepCar(s, i, MOTO_CAR, DT); l.push({ a: c.a, v: s.vf, pose, frein: i.handbrake }); }
  return { l, s, haut: Math.max(...l.map(q => q.a)), bas: Math.min(...l.map(q => q.a)) };
}

describe('roue arrière', () => {
  it('gaz en grand au départ arrêté : la roue avant se lève franchement, puis se repose, sans se retourner', () => {
    const r = rouler(0, 200, () => ({ throttle: 1 }));
    expect(r.haut).toBeGreaterThan(0.5); expect(r.haut).toBeLessThanOrEqual(CABRE_AR); expect(r.bas).toBe(0);
    expect(r.l[r.l.length - 1].a).toBe(0); expect(r.l.some(q => q.pose > 0)).toBe(true); expect(r.l.findIndex(q => q.a > 0.35)).toBeLessThan(40);
  });
  it('se dose : moins de gaz, moins haut ; doucement, jamais', () => {
    const plein = rouler(0, 90, () => ({ throttle: 1 })).haut, moyen = rouler(0, 90, () => ({ throttle: 0.82 })).haut;
    expect(moyen).toBeGreaterThan(0.1); expect(moyen).toBeLessThan(plein * 0.8); expect(rouler(0, 200, () => ({ throttle: 0.6 })).haut).toBe(0);
  });
  it('gaz refermés : elle retombe en moins d’une seconde, et remettre les gaz en roulant ne la relève pas', () => {
    const r = rouler(0, 260, k => ({ throttle: k < 40 || k > 110 ? 1 : 0 }));
    expect(r.l[39].a).toBeGreaterThan(0.4); expect(r.l[99].a).toBe(0); expect(Math.max(...r.l.slice(111).map(q => q.a))).toBe(0);
  });
  it('pas de roue arrière en reprise lancée', () => { expect(rouler(15, 200, () => ({ throttle: 1 })).haut).toBe(0); expect(FIN_AR).toBeLessThan(MOTO_CAR.maxSpeed); });
});

describe('roue avant', () => {
  it('frein à main en ligne droite : l’arrière se lève, elle freine fort et droit, puis se repose à l’arrêt', () => {
    const r = rouler(30, 240, () => ({ handbrake: true }));
    expect(r.bas).toBeLessThan(-0.5); expect(r.bas).toBeGreaterThanOrEqual(-CABRE_AV); expect(r.haut).toBe(0);
    expect(r.l[59].v).toBeLessThan(17); expect(Math.abs(r.s.x - X)).toBeLessThan(1e-6); expect(r.l[239].a).toBe(0); expect(r.l[239].v).toBeGreaterThan(-0.5);
  });
  it('un coup bref suffit à la lever un peu, et la relâcher la repose', () => { const r = rouler(28, 100, k => ({ handbrake: k < 14, throttle: 0.4 })); expect(r.bas).toBeLessThan(-0.15); expect(r.bas).toBeGreaterThan(-0.5); expect(r.l[99].a).toBe(0); expect(r.l[99].v).toBeGreaterThan(20); });
  it('au pas, rien ; en virage, c’est le dérapage qui reste', () => {
    expect(rouler(4, 60, () => ({ handbrake: true })).bas).toBe(0);
    const v = rouler(20, 60, () => ({ handbrake: true, steer: 1 })); expect(v.bas).toBe(0); expect(v.l.every(q => q.frein)).toBe(true);
  });
  it('tourner franchement pendant la roue avant passe au dérapage', () => { const r = rouler(30, 90, k => ({ handbrake: true, steer: k > 30 ? 1 : 0 })); expect(r.l[30].a).toBeLessThan(-0.4); expect(r.l[31].frein).toBe(true); expect(r.l[89].a).toBe(0); });
});
