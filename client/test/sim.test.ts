import { describe, expect, it } from 'vitest';
import { DEFAULT_CAR, makeCar, stepCar, type CarInput } from '@shared/car';
import { makeLap, stepLap } from '@shared/lap';
import { WORLD } from '@shared/world';

const DT = 1 / 60;
const inp = (o: Partial<CarInput> = {}): CarInput => ({ steer: 0, throttle: 0, brake: 0, handbrake: false, ...o });

describe('voiture', () => {
  it('accélère en ligne droite jusqu\'à la vitesse max sans la dépasser', () => {
    const s = makeCar(-97, -168, Math.PI / 2);
    let t100 = -1;
    for (let i = 0; i < 60 * 8; i++) { stepCar(s, inp({ throttle: 1 }), DEFAULT_CAR, DT); if (t100 < 0 && s.vf * 3.6 >= 100) t100 = i * DT; }
    expect(s.vf).toBeGreaterThan(DEFAULT_CAR.maxSpeed * 0.85);
    expect(s.vf).toBeLessThanOrEqual(DEFAULT_CAR.maxSpeed + 0.01);
    expect(Math.abs(s.x + 97)).toBeLessThan(0.01);
    expect(t100).toBeGreaterThan(2); expect(t100).toBeLessThan(6);
  });
  it('freine puis recule', () => {
    const s = makeCar(-97, -100, Math.PI / 2); s.vy = 25; s.vf = 25;
    let d = 0; for (let i = 0; i < 600 && s.vf > 0.01; i++) { stepCar(s, inp({ brake: 1 }), DEFAULT_CAR, DT); d = s.y + 100; }
    expect(d).toBeGreaterThan(8); expect(d).toBeLessThan(25);
    for (let i = 0; i < 240; i++) stepCar(s, inp({ brake: 1 }), DEFAULT_CAR, DT);
    expect(s.vf).toBeLessThan(-3); expect(s.vf).toBeGreaterThanOrEqual(-DEFAULT_CAR.maxReverse - 0.01);
  });
  it('tourne à gauche avec un braquage positif', () => {
    const s = makeCar(-60, -140, 0); s.vx = 12;
    for (let i = 0; i < 60; i++) stepCar(s, inp({ steer: 1, throttle: 0.5 }), DEFAULT_CAR, DT);
    expect(s.h).toBeGreaterThan(0.5); expect(s.y).toBeGreaterThan(-140);
  });
  it('dérape davantage au frein à main', () => {
    const run = (handbrake: boolean) => { const s = makeCar(-60, -150, 0); s.vx = 24; let m = 0;
      for (let i = 0; i < 90; i++) { stepCar(s, inp({ steer: 1, handbrake }), DEFAULT_CAR, DT); m = Math.max(m, Math.abs(s.slip)); } return m; };
    expect(run(true)).toBeGreaterThan(run(false) * 1.8);
  });
  it('ne traverse ni l\'obélisque ni les limites, et reste finie', () => {
    const s = makeCar(50, 0, Math.PI);
    for (let i = 0; i < 600; i++) { stepCar(s, inp({ throttle: 1 }), DEFAULT_CAR, DT); expect(Math.hypot(s.x, s.y)).toBeGreaterThan(3.9); }
    const b = makeCar(60, -140, 0);
    for (let i = 0; i < 900; i++) stepCar(b, inp({ throttle: 1, steer: 0.1 }), DEFAULT_CAR, DT);
    expect(Math.abs(b.x)).toBeLessThanOrEqual(WORLD.halfW); expect(Math.abs(b.y)).toBeLessThanOrEqual(WORLD.halfH);
    expect(Number.isFinite(b.x + b.y + b.h + b.vx + b.vy)).toBe(true);
  });
  it('est déterministe', () => {
    const run = () => { const s = makeCar(38, -40, 1.57); for (let i = 0; i < 1000; i++) stepCar(s, inp({ throttle: 1, steer: Math.sin(i / 37), handbrake: i % 200 > 170 }), DEFAULT_CAR, DT); return JSON.stringify(s); };
    expect(run()).toBe(run());
  });
});

describe('tour chronométré', () => {
  it('compte un tour complet et ignore un aller-retour sur la ligne', () => {
    const l = makeLap(); const R = 40; let px = R, py = -1;
    const go = (a: number) => { const x = R * Math.cos(a), y = R * Math.sin(a); stepLap(l, px, py, x, y, DT); px = x; py = y; };
    for (let a = -0.02; a < 0.1; a += 0.01) go(a);
    expect(l.running).toBe(true);
    for (let a = 0.1; a > -0.1; a -= 0.01) go(a);
    for (let a = -0.1; a < 0.1; a += 0.01) go(a);
    expect(l.best).toBeNull();
    for (let a = 0.1; a < Math.PI * 2 + 0.1; a += 0.01) go(a);
    expect(l.best).not.toBeNull(); expect(l.best!).toBeGreaterThan(5);
  });
});

import { collideCars } from '@shared/car';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';

describe('à pied', () => {
  it('atteint sa vitesse de course et s\'arrête net', () => {
    const w = makeWalker(60, 0, 0);
    for (let i = 0; i < 60; i++) stepWalker(w, 1, 0, DEFAULT_WALKER, [], DT);
    expect(Math.hypot(w.vx, w.vy)).toBeCloseTo(DEFAULT_WALKER.speed, 1);
    for (let i = 0; i < 30; i++) stepWalker(w, 0, 0, DEFAULT_WALKER, [], DT);
    expect(Math.hypot(w.vx, w.vy)).toBeLessThan(0.01);
  });
  it('ne traverse ni la fontaine, ni l\'obélisque, ni une voiture', () => {
    const [fx, fy, fr] = OSM_FOUNTAINS[0], w = makeWalker(fx, 30, Math.PI / 2);
    for (let i = 0; i < 600; i++) { stepWalker(w, 0, 1, DEFAULT_WALKER, [], DT); expect(Math.hypot(w.x - fx, w.y - fy)).toBeGreaterThan(fr); }
    expect(w.y).toBeGreaterThan(50);
    const o = makeWalker(20, 0.3, Math.PI);
    for (let i = 0; i < 600; i++) { stepWalker(o, -1, 0, DEFAULT_WALKER, [], DT); expect(Math.max(Math.abs(o.x), Math.abs(o.y))).toBeGreaterThan(4.2); }
    const car = makeCar(70, 0, Math.PI / 2), p = makeWalker(60, 0, 0);
    for (let i = 0; i < 300; i++) { stepWalker(p, 1, 0, DEFAULT_WALKER, [car], DT); expect(Math.hypot(p.x - 70, p.y)).toBeGreaterThan(1.2); }
  });
});

describe('chocs entre voitures', () => {
  it('sépare les voitures et transmet de l\'élan', () => {
    const a = makeCar(-30, -140, 0), b = makeCar(-10, -140, 0); a.vx = 20;
    for (let i = 0; i < 120; i++) { stepCar(a, inp({ throttle: 1 }), DEFAULT_CAR, DT); stepCar(b, inp({ handbrake: true }), DEFAULT_CAR, DT); collideCars(a, b, DEFAULT_CAR); }
    expect(b.x).toBeGreaterThan(-9); expect(b.x - a.x).toBeGreaterThan(4.4);
  });
});

import { makeTraffic, stepTraffic } from '@shared/traffic';
import { laneLength, LANES, surfaceAt, PED_ZONES, laneDist, ISLAND, BLOCKS, START_LINE } from '@shared/world';
import { OSM_FOUNTAINS, OSM_PAVILIONS } from '@shared/map-data';
import { CAR_SPAWNS, COINS, spawnPoint } from '@shared/proto';

describe('circulation', () => {
  it('roule sans se rentrer dedans et reste sur la chaussée', () => {
    const cars = makeTraffic(12);
    for (let i = 0; i < 60 * 60; i++) {
      stepTraffic(cars, [], DT);
      if (i % 30 === 0) for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++)
        expect(Math.hypot(cars[a].st.x - cars[b].st.x, cars[a].st.y - cars[b].st.y)).toBeGreaterThan(4.6);
    }
    for (const c of cars) { expect(c.v).toBeGreaterThan(5); expect(surfaceAt(c.st.x, c.st.y)).toBe('road'); expect(Math.abs(c.st.x)).toBeLessThan(47); expect(Math.abs(c.st.y)).toBeLessThan(93); }
  });
  it('s\'arrête devant un obstacle puis repart', () => {
    const cars = makeTraffic(2).filter(c => c.lane === 0), c = cars[0];
    for (let i = 0; i < 120; i++) stepTraffic(cars, [], DT);
    const ob = { x: c.st.x + Math.cos(c.st.h) * 18, y: c.st.y + Math.sin(c.st.h) * 18 };
    for (let i = 0; i < 300; i++) stepTraffic(cars, [ob], DT);
    expect(c.v).toBeLessThan(0.2); expect(Math.hypot(ob.x - c.st.x, ob.y - c.st.y)).toBeGreaterThan(5);
    for (let i = 0; i < 300; i++) stepTraffic(cars, [], DT);
    expect(c.v).toBeGreaterThan(7); expect(laneLength(LANES[0])).toBeGreaterThan(300);
  });
});

import { makePeds, stepPeds } from '@shared/peds';
describe('promeneurs', () => {
  it('marchent, restent hors de la chaussée et s\'écartent d\'un joueur', () => {
    const peds = makePeds(36); let moved = 0; const x0 = peds.map(p => p.st.x);
    for (let i = 0; i < 60 * 40; i++) stepPeds(peds, [], DT);
    peds.forEach((p, i) => { if (Math.abs(p.st.x - x0[i]) > 1) moved++;
      expect(surfaceAt(p.st.x, p.st.y)).not.toBe('road'); expect(Number.isFinite(p.st.x + p.st.y)).toBe(true); });
    expect(moved).toBeGreaterThan(20);
    const p = peds[0], me = { x: p.st.x + 0.6, y: p.st.y, fast: false }, d0 = Math.hypot(p.st.x - me.x, p.st.y - me.y);
    for (let i = 0; i < 60; i++) stepPeds(peds, [me], DT);
    expect(Math.hypot(p.st.x - me.x, p.st.y - me.y)).toBeGreaterThan(d0);
  });
});

import { carVsCircle } from '@shared/car';
import { knockPed, stepKnocked, makeBody } from '@shared/peds';
import { STATICS, makeProps, KIOSKS, BENCHES, EDGE_LAMPS } from '@shared/world';
describe('chocs', () => {
  it('un promeneur percuté est projeté, retombe, reste au sol puis se relève', () => {
    const p = makeBody(makeWalker(-40, -140, 0)); knockPed(p, 15, 0);
    let maxZ = 0, t = 0; while (stepKnocked(p, DT) && t < 20) { maxZ = Math.max(maxZ, p.z); t += DT; }
    expect(maxZ).toBeGreaterThan(0.8); expect(maxZ).toBeLessThan(3); expect(p.st.x + 40).toBeGreaterThan(6); expect(p.st.x + 40).toBeLessThan(40);
    expect(t).toBeGreaterThan(3); expect(t).toBeLessThan(9); expect(p.z).toBe(0); expect(p.tilt).toBeCloseTo(Math.PI / 2);
  });
  it('tout le mobilier visible a un volume de collision', () => {
    expect(STATICS.filter(s => s.tag === 'edgelamp').length).toBe(EDGE_LAMPS.length);
    expect(STATICS.filter(s => s.tag === 'bench').length).toBe(BENCHES.length);
    expect(STATICS.filter(s => s.tag === 'kiosk').length).toBe(KIOSKS.length);
    expect(makeProps().length).toBeGreaterThan(80);
  });
  it('un kiosque arrête une voiture ; un potelet arrête une voiture lente', () => {
    const [kx, ky] = KIOSKS[0], c = makeCar(kx - 12, ky, 0);
    for (let i = 0; i < 400; i++) stepCar(c, inp({ throttle: 1 }), DEFAULT_CAR, DT);
    expect(c.x).toBeLessThan(kx - 1.3);
    const q = makeProps()[0], s = makeCar(q.x + 6, q.y, Math.PI); s.vx = -3;
    for (let i = 0; i < 240; i++) { stepCar(s, inp({ throttle: 0.15 }), DEFAULT_CAR, DT); carVsCircle(s, DEFAULT_CAR, q.x, q.y, q.r, true); }
    expect(s.x).toBeGreaterThan(q.x + 1.0);
  });
});

describe('carte réelle (OpenStreetMap)', () => {
  const clear = (x: number, y: number, m: number) => STATICS.every(s => s.kind === 'circle' ? Math.hypot(x - s.x, y - s.y) > s.r + m : Math.abs(x - s.x) > s.hw + m || Math.abs(y - s.y) > s.hh + m);
  it('a les dimensions relevées : terre-plein, fontaines, pavillons, huit anciens fossés', () => {
    expect(ISLAND.hw * 2).toBeGreaterThan(29); expect(ISLAND.hw * 2).toBeLessThan(32); expect(ISLAND.hh * 2).toBeGreaterThan(155); expect(ISLAND.hh * 2).toBeLessThan(160);
    expect(OSM_FOUNTAINS[0][1] - OSM_FOUNTAINS[1][1]).toBeGreaterThan(125); expect(OSM_FOUNTAINS[0][1] - OSM_FOUNTAINS[1][1]).toBeLessThan(130);
    expect(OSM_PAVILIONS.length).toBe(8); expect(BLOCKS.length).toBe(8);
    expect(surfaceAt(0, 40)).toBe('island'); expect(surfaceAt(70, 50)).toBe('block'); expect(surfaceAt(38, 0)).toBe('road'); expect(surfaceAt(-60, 168)).toBe('walk'); expect(surfaceAt(0, 168)).toBe('road');
  });
  it('voitures garées, points d\'apparition et pièces : hors des files, hors des obstacles, dans les limites', () => {
    for (const [x, y] of CAR_SPAWNS) { expect(surfaceAt(x, y)).toBe('road'); expect(clear(x, y, 1.5)).toBe(true); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(4.5); }
    for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(clear(x, y, 0.6)).toBe(true); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(3); }
    expect(COINS.length).toBe(14);
    for (const [x, y] of COINS) { expect(clear(x, y, 1.2)).toBe(true); expect(Math.abs(x)).toBeLessThan(WORLD.halfW - 2); expect(Math.abs(y)).toBeLessThan(WORLD.halfH - 2); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(2.5); }
  });
  it('zones de promenade hors chaussée ; mobilier fixe et feux hors des files ; ligne de départ sur la chaussée', () => {
    for (const [x0, x1, y0, y1] of PED_ZONES) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]]) expect(surfaceAt(x, y)).not.toBe('road');
    for (const s of STATICS) for (const l of LANES) expect(laneDist(l, s.x, s.y)).toBeGreaterThan(s.kind === 'circle' ? s.r + 1.6 : 2);
    const sig = makeProps().filter(p => p.kind === 1); expect(sig.length).toBeGreaterThanOrEqual(6);
    for (const p of sig) for (const l of LANES) expect(laneDist(l, p.x, p.y)).toBeGreaterThan(3);
    for (let x = START_LINE.x0 + 1; x < START_LINE.x1 - 1; x += 2) expect(surfaceAt(x, 0)).toBe('road');
  });
});
