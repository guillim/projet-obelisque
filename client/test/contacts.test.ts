// T98 : contacts, avec le vrai pas de simulation (jeu/pas.ts et jeu/contacts.ts) ; rendu, son, réseau et interface remplacés par des vides.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCar, type CarState } from '@shared/car';
import { knockPed, makeBody, type Ped } from '@shared/peds';
import { setNowMs } from '../src/jeu/etat';
import { makeWalker } from '@shared/walker';
import { makeLap } from '@shared/lap';
import { makeBalloons } from '@shared/balloon';
import { makeTraffic } from '@shared/traffic';

const H = vi.hoisted(() => ({ mode: 'car' as 'car' | 'foot', gaz: 0, sursauts: [] as number[] }));
const M = vi.hoisted(() => ({}) as Record<string, any>);
const rien = vi.hoisted(() => () => {});
vi.mock('../src/jeu/monde', () => new Proxy(M, { has: () => true, get: (o, k) => (k === 'then' ? undefined : o[k as string]) }));
vi.mock('../src/jeu/pnj', () => ({ huggable: () => false, stepNpcs: rien }));
vi.mock('../src/jeu/voiture', () => ({ get mode() { return H.mode; }, driving: 0, carFree: () => true, knockPropBy: rien, myState: () => ({}) }));
vi.mock('../src/jeu/looping', () => ({ enLAir: () => false, entreLooping: rien, looping: () => false }));
vi.mock('../src/jeu/calins', () => ({ hitAt: new Map(), hugPair: new Map(), lulled: () => false, PEDK: (i: number) => -1000 - i, pedTakeBalloon: rien, posing: new Map(), RK: (i: number) => -100 - i, sepFromPeople: rien, SPEC_HUG: -7777, stepHugs: rien }));
vi.mock('../src/jeu/coups', () => ({ acts: new Map(), stepImpacts: rien, K_ME: -2, recoitAuSol: (k: number) => H.sursauts.push(k) }));
vi.mock('../src/jeu/plaquage', async () => {
  const { knockPed } = await import('@shared/peds');
  return { canAct: () => false, duoCamStep: rien, knockKey: (k: number, vx: number, vy: number) => knockPed(M.peds[k], vx, vy), stepDuos: rien };
});
vi.mock('../src/jeu/explosions', () => ({ crash: rien, derive: () => 0, enVrille: () => false, horsService: () => false, obstacle: rien, parkedHit: () => -1, reglages: () => M.cfg, stepEpaves: rien, tonneau: rien, vrille: rien }));
vi.mock('../src/jeu/reseau', () => ({ remotes: [], simulated: () => true }));
vi.mock('../src/jeu/foule', () => ({ specSkip: () => true, stepConcert: rien }));
vi.mock('../src/jeu/actions', () => ({ touchesActions: rien, pasActions: rien }));
vi.mock('../src/jeu/passage', () => ({ stepPassage: () => false }));
vi.mock('../src/people', () => ({ ACT_TAKE: 1 }));
vi.mock('../src/input', () => ({ readCarInput: () => ({ steer: 0, throttle: H.gaz, brake: 0, handbrake: false }), readStick: () => ({ x: 0, y: 0 }), releaseAll: rien }));
vi.mock('../src/audio', () => ({ ding: rien, honk: rien, thud: rien }));
vi.mock('../src/net', () => ({ net: { online: false, id: 1 }, sendHit: rien, sendLap: rien, sendState: rien }));

import { step } from '../src/jeu/pas';
import { car as carCfg } from '../src/tuning';

// Terrain libre de la place (rien à moins de 15 m dans ces essais : le témoin le vérifie)
const X = 40, Y = 40;
const LOIN = () => makeCar(-60, -120, 0);
const voiture = (s: CarState) => ({ s, px: s.x, py: s.y, ph: s.h, yawRate: 0, accel: 0, touched: 0, remote: false, rvx: 0, rvy: 0, drift: { t: 0 }, tour: null });
function monde(peds: Ped[], cars: CarState[], me = makeBody(makeWalker(-60, -100, 0))): void {
  Object.assign(M, {
    cfg: carCfg, ai: [], AI_N: 0, allCarStates: cars, avoid: [], balloons: makeBalloons(), cars: cars.map(voiture), coinGot: [], coins: { show: rien },
    crowd: { n: 0, box: [1e6, 1e6, 1e6, 1e6] }, DT: 1 / 60, folk: [], honkAt: [], lap: makeLap(), meBody: me, minds: peds.map(() => ({ fr: 0 })),
    obstacles: [], PED_N: peds.length, pedCars: [], pedFlyIn: new Map(), pedGo: peds.map(() => null), peds, pedSt: peds.map(p => p.st),
    shown: () => true, specPos: [], TOUCH_MS: 500, walker: me.st, world: { props: [] }, wPrev: { x: 0, y: 0, h: 0 }, crowdShown: peds.length,
  });
}
let horloge = 1e6;
const un = () => { setNowMs(horloge += 1000 / 60); step(); };
const pas = (s: number, each?: () => void) => { for (let n = Math.round(s * 60); n > 0; n--) { un(); each?.(); } };
/** Enfoncement (m) d'un corps couché dans une voiture : ses trois cercles contre les trois de la voiture (mesure indépendante du jeu). */
function dedans(s: CarState, p: Ped): number {
  let m = 0; const k = Math.sin(p.tilt);
  for (const a of [-0.55, 0.05, 0.65]) for (const o of [-1.25, 0, 1.25]) m = Math.max(m, 1.27 - Math.hypot(p.st.x + Math.cos(p.st.h) * a * k - s.x - Math.cos(s.h) * o, p.st.y + Math.sin(p.st.h) * a * k - s.y - Math.sin(s.h) * o));
  return m;
}
/** Personne couchée en (x, y), axe nord-sud, encore au sol `down` s. */
function couche(x: number, y: number, down = 30): Ped {
  const p = makeBody(makeWalker(x, y, Math.PI / 2)); p.zone = 0;
  p.down = down; p.tilt = Math.PI / 2; p.spin = Math.PI / 2;
  return p;
}
beforeEach(() => { H.mode = 'car'; H.gaz = 0; H.sursauts.length = 0; });

describe('B60 : une voiture ne passe plus à travers une personne au sol', () => {
  it('lancée à 8 m/s : le corps est écarté, la voiture freine, un sursaut, et il se relève à son heure', () => {
    const p = couche(X, Y, 3), s = makeCar(X - 8, Y, 0); s.vx = 8;
    monde([p], [s]);
    let pire = 0;
    pas(2, () => { pire = Math.max(pire, dedans(s, p)); });
    // sans le contact : la voiture le recouvre de plus d'un mètre
    expect(pire).toBeLessThan(0.3);
    expect(Math.hypot(p.st.x - X, p.st.y - Y)).toBeGreaterThan(0.5);
    expect(H.sursauts).toEqual([0]);
    expect(s.x).toBeGreaterThan(X);
    pas(4);
    expect(p.down).toBe(0);
    expect(p.tilt).toBe(0);
  });
  it('témoin : à 4 m de côté, la personne ne bouge pas', () => {
    const p = couche(X, Y + 4), s = makeCar(X - 8, Y, 0); s.vx = 8;
    monde([p], [s]); pas(2);
    expect(Math.hypot(p.st.x - X, p.st.y - (Y + 4))).toBeLessThan(0.01);
    expect(s.x).toBeGreaterThan(X);
    expect(H.sursauts).toEqual([]);
  });
  it('corps coincé contre une borne : la voiture s\'arrête contre lui', () => {
    const p = couche(X, Y), s = makeCar(X - 6, Y, 0); H.gaz = 0.4;
    monde([p], [s]);
    // trois bornes juste derrière le corps, vu de la voiture
    M.world.props = [-0.6, 0, 0.6].map(o => ({ x: X + 0.5, y: Y + o, r: 0.2, l: 0, h: 0, kind: 0, down: false }));
    let pire = 0;
    pas(4, () => { pire = Math.max(pire, dedans(s, p)); });
    expect(pire).toBeLessThan(0.3);
    expect(s.x).toBeLessThan(X - 1.5);
    expect(p.st.x).toBeLessThan(X + 0.2);
  });
  it('mêmes règles pour moi : une voiture libre qui roule m\'écarte', () => {
    H.mode = 'foot';
    const me = couche(X, Y), s = makeCar(X - 6, Y, 0); s.vx = 9;
    monde([], [s], me);
    let pire = 0;
    pas(1.5, () => { pire = Math.max(pire, dedans(s, me)); });
    expect(pire).toBeLessThan(0.35);
    expect(Math.hypot(me.st.x - X, me.st.y - Y)).toBeGreaterThan(0.5);
  });
});

describe('B144 : une voiture libre poussée ne traverse pas une voiture arrêtée de la circulation', () => {
  const ecart = (a: CarState, b: CarState) => {
    let m = 9;
    for (const i of [-1.25, 1.25]) for (const j of [-1.25, 1.25]) m = Math.min(m, Math.hypot(a.x + Math.cos(a.h) * i - b.x - Math.cos(b.h) * j, a.y + Math.sin(a.h) * i - b.y - Math.sin(b.h) * j) - 2);
    return m;
  };
  it('poussée de côté contre elle : jamais dedans', () => {
    const ai = makeTraffic(1)[0];
    monde([], [LOIN(), LOIN()]); M.ai = [ai]; M.AI_N = 1;
    // sa voie, à un endroit dégagé à l'intérieur de la carte
    ai.v = 0; ai.hold = 1e9;
    for (ai.s = 0; ; ai.s += 5) { pas(1 / 60); if (Math.abs(ai.st.y) < 60 && Math.abs(ai.st.x) < 80) break; }
    const a = ai.st, nx = -Math.sin(a.h), ny = Math.cos(a.h);
    const libre = makeCar(a.x + nx * 3.4, a.y + ny * 3.4, a.h), moi = makeCar(a.x + nx * 7, a.y + ny * 7, a.h + Math.atan2(-1, 0));
    monde([], [moi, libre]); M.ai = [ai]; M.AI_N = 1;
    H.gaz = 0.5;
    let pire = 9, approche = 9;
    pas(3, () => { ai.hold = 1e9; const k = ecart(libre, ai.st); pire = Math.min(pire, k); approche = Math.min(approche, k); });
    // le témoin : elle a bien été poussée jusqu'au contact
    expect(approche).toBeLessThan(0.05);
    expect(pire).toBeGreaterThan(-0.25);
  });
});

describe('B124 : un promeneur au sol ou qui se relève ne marche pas et ne se retourne pas', () => {
  it.each([['un joueur tout près', null], ['une consigne de marche', { dx: 1, dy: 0, speed: 2 }]])('avec %s : immobile, même cap, jusqu\'à être debout', (_, go) => {
    H.mode = 'foot';
    const p = makeBody(makeWalker(X, Y, 0)), me = makeBody(makeWalker(X, Y + 1.5, 0)); p.zone = 0; p.tx = X + 10; p.ty = Y; p.speed = 1.4;
    monde([p], [], me); M.pedGo = [go];
    knockPed(p, 0, 0); p.down = 1;
    pas(0.5);
    const { x, y, h } = p.st;
    let pire = 0, cap = 0;
    while (p.down > 0 || p.tilt > 0) { un(); pire = Math.max(pire, Math.hypot(p.st.x - x, p.st.y - y)); cap = Math.max(cap, Math.abs(p.st.h - h)); }
    expect(pire).toBeLessThan(0.02);
    expect(cap).toBeLessThan(0.02);
    pas(1);
    expect(Math.hypot(p.st.x - x, p.st.y - y)).toBeGreaterThan(0.5);
  });
});

// Corps debout au bout de `max` s au plus : renvoie l'instant (s) où il est debout la première fois, ou max.
function debout(p: Ped, max: number, each?: () => void): number {
  let n = 0;
  while ((p.down > 0 || p.tilt > 0) && n < max * 60) { un(); each?.(); n++; }
  return n / 60;
}
describe('T98, relecture : temps au sol borné, sortie stable, pris entre deux, jamais de saut', () => {
  it.each([['un promeneur', false], ['moi', true]])('poussé lentement, voiture braquée vers lui (%s) : debout en moins de 5 s, sans être emporté loin', (_, moi) => {
    const p = couche(X, Y, 3), s = makeCar(X - 6, Y, 0); H.gaz = 0.25;
    if (moi) { H.mode = 'foot'; monde([], [s], p); s.vx = 3; } else monde([p], [s]);
    let pire = 0;
    const t = debout(p, 60, () => {
      // la conductrice (ou la voiture libre) vise toujours le corps, à vitesse lente
      const h = Math.atan2(p.st.y - s.y, p.st.x - s.x), v = Math.max(Math.hypot(s.vx, s.vy), moi ? 3 : 0); s.h = h; s.vx = Math.cos(h) * v; s.vy = Math.sin(h) * v;
      pire = Math.max(pire, dedans(s, p));
    });
    expect(t).toBeLessThan(5);
    expect(Math.hypot(p.st.x - X, p.st.y - Y)).toBeLessThan(25);
    expect(pire).toBeLessThan(0.35);
  });
  it('voiture arrêtée sur le corps : une seule direction de sortie, dehors en moins d\'une seconde', () => {
    H.mode = 'foot';
    const p = couche(X, Y + 0.25), s = makeCar(X, Y, 0);
    monde([p], [s]);
    let retours = 0, avant = p.st.y, sens = 0;
    pas(1, () => { const d = p.st.y - avant; avant = p.st.y; if (Math.abs(d) > 1e-4) { if (sens && Math.sign(d) !== sens) retours++; sens = Math.sign(d); } });
    expect(retours).toBe(0);
    expect(dedans(s, p)).toBeLessThan(0.02);
  });
  it('voiture de la circulation arrêtée sur le corps : il en sort, sans bouger ensuite', () => {
    H.mode = 'foot';
    const ai = makeTraffic(1)[0];
    monde([], []); M.ai = [ai]; M.AI_N = 1;
    ai.v = 0; ai.hold = 1e9;
    for (ai.s = 0; ; ai.s += 5) { pas(1 / 60); if (Math.abs(ai.st.y) < 60 && Math.abs(ai.st.x) < 80) break; }
    const a = ai.st, p = couche(a.x + Math.cos(a.h) * 2.5, a.y + Math.sin(a.h) * 2.5, 6);
    monde([p], []); M.ai = [ai]; M.AI_N = 1;
    pas(1, () => { ai.hold = 1e9; });
    expect(dedans(ai.st, p)).toBeLessThan(0.02);
    const { x, y } = p.st; pas(1, () => { ai.hold = 1e9; });
    expect(Math.hypot(p.st.x - x, p.st.y - y)).toBeLessThan(0.01);
  });
  it('pris entre ma voiture et une voiture libre poussée : les voitures s\'arrêtent, le corps n\'est dans aucune', () => {
    const p = couche(X, Y, 30), moi = makeCar(X - 2.55, Y, 0), libre = makeCar(X + 4.5, Y, Math.PI); libre.vx = -4; H.gaz = 0.3;
    monde([p], [moi, libre]);
    let pire = 0, fin = 0;
    pas(8, () => { pire = Math.max(pire, dedans(moi, p), dedans(libre, p)); fin = Math.max(dedans(moi, p), dedans(libre, p)); });
    expect(pire).toBeLessThan(0.3);
    expect(fin).toBeLessThan(0.1);
  });
  it.each([20, 34, 56])('debout, percuté puis rattrapé à %s m/s : aucun saut, un seul sursaut par contact', v => {
    const p = makeBody(makeWalker(X, Y, Math.PI / 2)), s = makeCar(X - 5, Y, 0); p.zone = 0; s.vx = v; H.gaz = 1;
    monde([p], [s]);
    let saut = 0, bx = p.st.x, by = p.st.y, sx = s.x;
    pas(1.5, () => {
      // déplacement du corps au-delà de celui de la voiture, à partir du moment où il est à terre (le vol du choc n'est pas un saut)
      const d = Math.hypot(p.st.x - bx, p.st.y - by) - Math.max(s.x - sx, Math.hypot(p.st.vx, p.st.vy) / 60);
      if (p.down > 0) saut = Math.max(saut, d);
      bx = p.st.x; by = p.st.y; sx = s.x;
    });
    expect(p.down + p.tilt).toBeGreaterThan(0);
    expect(saut).toBeLessThan(0.15);
    expect(H.sursauts.length).toBeLessThanOrEqual(1);
  });
});
