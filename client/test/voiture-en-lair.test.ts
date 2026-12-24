// T221 (B221) : une voiture dans le looping, au-dessus de tout le monde, ne pousse, ne renverse et ne gêne personne au sol. Chaque essai a son
// témoin, la même voiture au sol. Le pas du marcheur est dans contacts.test.ts ; ici la foule, le ballon bas et la place d'une prise.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCar, type CarState } from '@shared/car';
import { lowCars } from '@shared/balloon';
import { DUO_DIMS, duoClearance } from '@shared/duo';
import { makeWalker } from '@shared/walker';
import type { Factice } from './monde-factice';

const H = vi.hoisted(() => ({ monde: null as unknown as Factice, mode: 'foot' }));
vi.mock('../src/jeu/monde', async () => { H.monde = (await import('./monde-factice')).mondeFactice(); return H.monde; });
vi.mock('../src/jeu/voiture', () => ({ get mode() { return H.mode; }, driving: 0 }));
vi.mock('../src/jeu/coups', () => ({ pedAct: [], impacts: [], K_ME: -2 }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [] }));
vi.mock('../src/jeu/explosions', () => ({ obstacle: () => {} }));
vi.mock('../src/jeu/plaquage', () => ({ busy: () => false, knockKey: () => {} }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false, posing: new Map(), PEDK: (i: number) => -1000 - i }));
vi.mock('../src/audio', () => ({ thud: () => {} }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 } }));
import { stepConcert } from '../src/jeu/foule';

const enLAir = (x: number, y: number, z: number): CarState => { const s = makeCar(x, y, 0); s.z = z; return s; };

describe('la foule du concert', () => {
  beforeEach(() => { H.mode = 'foot'; });
  /** La voiture au-dessus d'un spectateur pendant une demi-seconde : le plus grand écart d'un spectateur à sa place, et combien sont sortis de la foule. */
  function passe(z: number, v: number): [number, number] {
    const M = H.monde, s = M.cars[0].s, depuis = M.specPos.map(p => ({ ...p })); M.promo.fill(-1); M.crowd.out.fill(0);
    let ecart = 0;
    for (let n = 0; n < 30; n++) { Object.assign(s, { x: depuis[70].x, y: depuis[70].y, h: 0, vx: v, vy: 0, z }); stepConcert(); for (let i = 0; i < 150; i++) ecart = Math.max(ecart, Math.hypot(M.specPos[i].x - depuis[i].x, M.specPos[i].y - depuis[i].y)); }
    const sortis = M.promo.filter(p => p >= 0).length; Object.assign(s, { x: -70, y: -130, vx: 0, z: 0 }); M.promo.fill(-1); M.crowd.out.fill(0); for (let n = 0; n < 600; n++) stepConcert();
    return [ecart, sortis];
  }
  it('n’est pas écartée d’en haut', () => { expect(passe(10, 0)[0]).toBeLessThan(0.05); expect(passe(0, 0)[0]).toBeGreaterThan(0.5); });
  it('ma voiture lancée là-haut ne renverse personne', () => { H.mode = 'car'; expect(passe(10, 9)).toEqual([expect.any(Number), 0]); expect(passe(0, 9)[1]).toBeGreaterThan(0); });
});
it('au ballon, tout près du sol : on ne glisse pas sur une voiture qui est au-dessus', () => {
  for (const z of [10, 0]) { const s = makeWalker(40.2, 30.3, 0); for (let n = 0; n < 30; n++) lowCars(s, [enLAir(40, 30, z)], 1 / 60); const d = Math.hypot(s.x - 40.2, s.y - 30.3); if (z) expect(d).toBe(0); else expect(d).toBeGreaterThan(0.5); }
});
it('la place d’une prise au sol ne compte pas la voiture qui est au-dessus', () => {
  const jeu = (cars: CarState[]) => duoClearance(40, 30, 1, 0, 39, 30, DUO_DIMS, cars, []);
  expect(jeu([enLAir(40, 30, 10)])).toBe(jeu([])); expect(jeu([enLAir(40, 30, 0)])).toBeLessThan(0);
});
