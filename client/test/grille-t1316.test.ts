// T1316 — sur la grille du Grand Prix, mes roues avant suivent le manche ; la voiture ne bouge pas, `s.steer` reste nul et le départ est le même.
import { beforeEach, expect, it, vi } from 'vitest';

const M = vi.hoisted(() => {
  const rien = () => {}, page: any = new Proxy(function () {}, { get: (_, c) => (c === Symbol.toPrimitive ? () => '' : page), set: () => true, apply: () => page });
  const s = () => ({ x: 0, y: 0, h: 0, vx: 0, vy: 0, vf: 0, slip: 0, steer: 0, hit: 0 }), v = () => ({ s: s(), px: 0, py: 0, ph: 0, x: 0, y: 0, h: 0 });
  return { rien, page, manche: 0, prets: 0, monde: { scene: null, ai: Array.from({ length: 7 }, () => ({ st: s(), v: 0, gone: 0 })), cars: Array.from({ length: 12 }, v), body: { classList: { add: rien, remove: rien, contains: () => false } }, DT: 1 / 60, el: () => page, fleet: { volet: rien }, fleetColors: [], fleetModels: [], meBody: {}, walker: v() } };
});
vi.mock('../src/jeu/monde', () => M.monde);
vi.mock('../src/jeu/voiture', () => ({ ajouterUsageMonter: M.rien, auVolant: M.rien, driving: 6, leaveCarTo: M.rien, mode: 'car' }));
vi.mock('../src/jeu/gp-carte', () => ({ carteGp: () => M.page }));
vi.mock('../src/jeu/gp-pilotes', () => ({ pilotesGp: () => M.page }));
vi.mock('../src/jeu/gp-salon', () => ({ aPlusieurs: () => false, brancherSalon: M.rien, entrerSalon: M.rien, nomPilote: () => '', pasSalon: M.rien, session: { ou: 'dehors', etat: null, sortir: M.rien } }));
vi.mock('../src/jeu/gp-record', () => ({ arretRecordGp: M.rien, brancherRecordGp: M.rien, departRecordGp: M.rien, pasRecordGp: M.rien }));
vi.mock('../src/jeu/explosions', () => ({ neuve: M.rien }));
vi.mock('../src/audio', () => ({ ding: M.rien }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ steer: M.manche, throttle: 0, brake: 0, handbrake: false }) }));
vi.mock('../src/decor/gp', async o => ({ ...await o<object>(), decorGp: () => M.page }));
vi.mock('../src/zones/zones', async o => ({ ...await o<object>(), gardeesPretes: () => M.prets, garderZones: M.rien, insisterGardees: M.rien, gardeeRatee: () => '', poserRuban: M.rien }));

import { F1_CAR } from '@shared/car';
import { LIEUX } from '@shared/gp';
import { brancherGp, braquageGrille, entrerGp, sortirGp, stepGp } from '../src/jeu/gp';
import { enGp } from '../src/jeu/gp-etat';

const moi = M.monde.cars[6].s as { x: number; y: number; h: number; steer: number; vf: number }, pas = (n: number) => { for (let i = 0; i < n; i++) stepGp(); };
beforeEach(() => { if (enGp()) sortirGp(); brancherGp(M.rien); M.manche = 0; M.prets = 0; entrerGp(); pas(2); });

it('avant les feux et pendant, les roues suivent le manche, la voiture reste à sa place', () => {
  const { x, y, h } = moi; expect(x).not.toBe(0); expect(braquageGrille()).toBe(0);
  M.manche = 1; let p = 0; for (let i = 0; i < 60; i++) { stepGp(); const b = braquageGrille(); expect(b).toBeGreaterThanOrEqual(p); expect(b - p).toBeLessThan(F1_CAR.steerMax * 0.25); p = b; }
  expect(p).toBeGreaterThan(F1_CAR.steerMax * 0.98); expect([moi.x, moi.y, moi.h, moi.steer, moi.vf]).toEqual([x, y, h, 0, 0]);
  M.manche = -1; M.prets = LIEUX.length; pas(60); expect(braquageGrille()).toBeLessThan(-F1_CAR.steerMax * 0.98); expect(moi.steer).toBe(0);
});
it('au vert, l\'écart s\'efface sans que la roue saute, et il ne reste rien après', () => {
  M.manche = 1; M.prets = LIEUX.length; let p = 0, vu = false, n = 0;
  for (; n < 60 * 30; n++) { stepGp(); const b = braquageGrille(); if (b < p - 1e-9) { vu = true; expect(p - b).toBeLessThan(F1_CAR.steerMax * 0.25); } p = b; if (vu && b < 1e-4) break; }
  expect(vu).toBe(true); expect(p).toBeLessThan(1e-4);
});
