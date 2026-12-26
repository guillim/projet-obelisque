// T117 (B34) : mon personnage, au ballon à moins de 1,2 m, avec le vrai pas de simulation (jeu/pas.ts et jeu/calins.ts).
import { describe, expect, it, vi } from 'vitest';
import { ecartV, makeCar, rayonV, type CarState } from '@shared/car';
import { BALLOON_SPOTS, makeBalloons, FLY_DOWN } from '@shared/balloon';
import { makeBody, type Ped } from '@shared/peds';
import { setNowMs } from '../src/jeu/etat';
import { makeWalker, WALKER_R } from '@shared/walker';
import { makeLap } from '@shared/lap';

const H = vi.hoisted(() => ({ mode: 'foot' as 'car' | 'foot', gaz: 0, volant: 0, sursauts: [] as number[] }));
const M = vi.hoisted(() => ({ world: { props: [] } }) as Record<string, any>);
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => new Proxy(M, { has: () => true, get: (o, k) => (k === 'then' ? undefined : o[k as string]) }));
vi.mock('../src/jeu/pnj', () => ({ huggable: () => false, stepNpcs: rien }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return H.mode; }, driving: 0, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/elephants', () => ({ placerElephants: rien, stepElephants: rien }));
vi.mock('../src/jeu/noel', async () => { const { foot } = await import('../src/tuning'); return { garerCirculation: rien, gelee: () => false, marche: () => foot, pasGlisse: rien, patiner: rien, retenir: rien }; });
vi.mock('../src/jeu/biathlon', () => ({ enTir: () => false, stepBiathlon: rien }));
vi.mock('../src/jeu/stade', () => ({ guider: () => false, pasStade: rien }));
// l'escalade (T56) coupée : seul le vol est en jeu
vi.mock('../src/jeu/escalade', () => ({ annoncerGrimpe: rien, escalader: () => false, grimpeurs: undefined, enChemin: () => false, majEntour: rien, garde: rien, niveauDistant: () => true, pasDe: () => undefined }));
vi.mock('../src/jeu/emoticones', () => ({ npcReact: rien }));
vi.mock('../src/jeu/coups', () => ({ acts: new Map(), stepImpacts: rien, K_ME: -2, NOBODY: -1, bodyOf: () => M.meBody, keyOfHug: () => -1, recoitAuSol: (k: number) => H.sursauts.push(k) }));
vi.mock('../src/jeu/plaquage', async () => {
  const { knockPed } = await import('@shared/peds');
  return { canAct: () => false, duoCamStep: rien, knockKey: (k: number, vx: number, vy: number) => knockPed(M.peds[k], vx, vy), stepDuos: rien };
});
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [], simulated: () => true }));
vi.mock('../src/jeu/foule', () => ({ promote: rien, specSkip: () => true, specSkipEnf: () => true, stepConcert: rien }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/people', () => ({ ACT_TAKE: 1 }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ steer: H.volant, throttle: H.gaz, brake: 0, handbrake: false }), readStick: () => ({ x: 0, y: 0 }), releaseAll: rien }));
vi.mock('../src/audio', () => ({ ding: rien, honk: rien, thud: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 }, sendBalloon: rien, sendHug: rien, sendNpc: rien, sendHit: rien, sendLap: rien, sendState: rien }));

import { step } from '../src/jeu/pas';
import { car as carCfg } from '../src/tuning';

const X = 40, Y = 40;
const voiture = (s: CarState) => ({ s, px: s.x, py: s.y, ph: s.h, yawRate: 0, accel: 0, touched: 0, remote: false, rvx: 0, rvy: 0, drift: { t: 0 }, patine: { on: false, k: 0, w: 0 }, tour: null, pose: { z: 0, p: 0, l: 0 } });
let horloge = 1e6;
function descend(cars: CarState[], peds: Ped[], x: number, y: number) {
  const me = makeBody(makeWalker(x, y, 0)); me.fly.ph = FLY_DOWN; me.fly.alt = 2.5;
  Object.assign(M, {
    cfg: carCfg, ai: [], AI_N: 0, allCarStates: cars, avoid: [], crepes: { passe: -1 }, balloons: makeBalloons(), cars: cars.map(voiture), coinGot: [], coins: { show: rien },
    crowd: { n: 0, box: [1e6, 1e6, 1e6, 1e6] }, DT: 1 / 60, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds: peds.map(() => ({ fr: 0 })),
    obstacles: [], PED_N: peds.length, pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st),
    shown: () => true, specPos: [], TOUCH_MS: 500, walker: me.st, world: { props: [] }, wPrev: { x: 0, y: 0, h: 0 }, pedVus: 0,
  });
  let saut = 0;
  for (let n = 0; n < 4 * 60 && me.fly.ph !== 0; n++) {
    const px = me.st.x, py = me.st.y;
    setNowMs(horloge += 1000 / 60); step();
    saut = Math.max(saut, Math.hypot(me.st.x - px, me.st.y - py));
  }
  return { me, saut };
}

// T220 (B391) : la boucle lit les promeneurs encore dessinés, pas un nombre fixe
describe('un promeneur prend un ballon tant qu\'il est dessiné', () => {
  const envols = (vus: number) => { const loin = makeCar(X, Y - 30, 0), peds = Array.from({ length: 36 }, (_, i) => makeBody(makeWalker(X + 10 + 2 * i, Y + 30, 0))); peds.forEach(p => { p.wait = 1e9; }); descend([loin], [], X, Y);
    const b = makeBalloons(); Object.assign(M, { peds, pedSt: peds.map(p => p.st), PED_N: 36, pedGo: peds.map(() => null), minds: peds.map(() => ({ fr: 0 })), pedVus: vus, crepes: { passe: -1 }, balloons: b }); b.pedCd = 0; const q = BALLOON_SPOTS[0]; peds[20].st.x = q[0] + 0.8; peds[20].st.y = q[1];
    for (let n = 0; n < 60 * 30 && peds[20].fly.ph === 0; n++) { setNowMs(horloge += 1000 / 60); step(); } return peds[20].fly.ph !== 0; };
  it('rang 20 : oui s\'ils sont 21 à l\'écran, non s\'ils sont 20', () => { expect(envols(21)).toBe(true); expect(envols(20)).toBe(false); });
});
describe('au ballon, je ne me pose ni dans une voiture ni dans une personne', () => {
  it('voiture arrêtée dessous : je glisse sur son flanc, sans saut', () => {
    const s = makeCar(X, Y, 0), { me, saut } = descend([s], [], X, Y + 0.3);
    expect(me.fly.ph).toBe(0);
    const t = Math.max(-ecartV(s), Math.min(ecartV(s), me.st.x - s.x));
    expect(Math.hypot(me.st.x - s.x - t, me.st.y - s.y)).toBeGreaterThan(rayonV(s) - 0.1 + WALKER_R);
    expect(saut).toBeLessThan(0.12);
  });
  it('personne debout dessous : je me pose à côté, sans saut', () => {
    const p = makeBody(makeWalker(X + 0.1, Y, 0)); p.wait = 1e9;
    const { me, saut } = descend([], [p], X, Y);
    expect(Math.hypot(me.st.x - p.st.x, me.st.y - p.st.y)).toBeGreaterThan(0.75);
    expect(saut).toBeLessThan(0.12);
  });
});
