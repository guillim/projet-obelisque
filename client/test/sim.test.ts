import { describe, expect, it } from 'vitest';
import { DEFAULT_CAR, makeCar, stepCar, type CarInput } from '@shared/car';
import { makeLap, stepLap } from '@shared/lap';
import { DUO_DIMS, duoClearance, duoFits } from '@shared/duo';
import { DUO_END_MS, DUO_END_PRESS_MS, DUO_PRESS_MAX_MS, DUO_PRESS_MIN_MS, CHOKE_S, CHOKE_WAIT_S } from '@shared/proto';
import { ANIM } from '../src/anim-data';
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
    const l = makeLap(); const R = 40; let px = -R, py = 1;
    const go = (a: number) => { const x = -R * Math.cos(a), y = -R * Math.sin(a);   // la ligne est à l'ouest : départ vers le nord, dans le sens de la circulation
       stepLap(l, px, py, x, y, DT); px = x; py = y; };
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
import { laneLength, LANES, surfaceAt, PED_ZONES, laneDist, ISLAND, BLOCKS, START_LINE, inPlaza, PLAZA_ZONE0 } from '@shared/world';
import { OSM_FOUNTAINS, OSM_PAVILIONS, OSM_ROADS, OSM_PED_WAYS } from '@shared/map-data';
import { CAR_SPAWNS, COINS, spawnPoint } from '@shared/proto';

describe('circulation', () => {
  // Distance d'un point à l'axe réel le plus proche d'une chaussée ouverte aux voitures (OpenStreetMap)
  const open = OSM_ROADS.filter(r => !r.restricted);
  const axisDist = (x: number, y: number) => { let d = 1e9; for (const r of open) for (let q = 0; q + 1 < r.pts.length; q++) {
    const [ax, ay] = r.pts[q], [bx, by] = r.pts[q + 1], vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    d = Math.min(d, Math.hypot(x - ax - vx * t, y - ay - vy * t)); } return d; };
  it('roule sans se rentrer dedans et reste sur la chaussée', () => {
    const cars = makeTraffic(12);
    for (let i = 0; i < 60 * 60; i++) {
      stepTraffic(cars, [], DT);
      if (i % 30 === 0) for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++)
        expect(Math.hypot(cars[a].st.x - cars[b].st.x, cars[a].st.y - cars[b].st.y)).toBeGreaterThan(4.6);
    }
    for (const c of cars) { expect(surfaceAt(c.st.x, c.st.y)).toBe('road'); expect(inPlaza(c.st.x, c.st.y)).toBe(false); }
  });
  // Plan de circulation réel (T15) : la moitié est de la place est piétonne. Dix minutes simulées, avec un joueur à pied qui
  // traverse une voie de temps en temps : aucune voiture automatique n'entre sur la demi-place piétonne ni ne quitte une
  // chaussée réelle ouverte aux voitures, la circulation s'écoule (pas de bouchon durable) et aucune voiture ne pivote sur place.
  it('reste sur les chaussées réelles, jamais sur la demi-place piétonne, et s\'écoule sans bouchon ni demi-tour sur place', () => {
    // Les voies elles-mêmes : chaque point, élargi à la carrosserie (1,6 m), est sur la chaussée, hors de la demi-place, à moins de 8 m d'un axe réel
    for (const l of LANES) for (let i = 0; i < l.n; i++) {
      for (let a = 0; a < 8; a++) { const x = l.x[i] + Math.cos(a * Math.PI / 4) * 1.6, y = l.y[i] + Math.sin(a * Math.PI / 4) * 1.6; expect(surfaceAt(x, y)).toBe('road'); expect(inPlaza(x, y)).toBe(false); expect(inWorld(x, y, 1)).toBe(true); }
      expect(axisDist(l.x[i], l.y[i])).toBeLessThan(8);
    }
    for (let i = 0; i < LANES[0].n; i++) expect(laneDist(LANES[1], LANES[0].x[i], LANES[0].y[i])).toBeGreaterThan(5.2);   // les deux boucles ne se chevauchent jamais
    const cars = makeTraffic(12), dist = cars.map(() => 0), still = cars.map(() => 0), prevH = cars.map(c => c.st.h); let worstStill = 0, maxX = -1e9;
    for (let i = 0; i < 60 * 600; i++) {
      const t = i / 60, walker = t % 90 > 70 ? [{ x: -45 + (t % 90 - 70) * 1.5, y: 20 }] : [];   // un piéton traverse les deux voies de l'ouest toutes les 90 s
      stepTraffic(cars, walker, DT);
      cars.forEach((c, k) => {
        dist[k] += c.v * DT; still[k] = c.v < 0.5 ? still[k] + DT : 0; worstStill = Math.max(worstStill, still[k]); maxX = Math.max(maxX, c.st.x);
        let dh = c.st.h - prevH[k]; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); prevH[k] = c.st.h;
        expect(Math.abs(dh)).toBeLessThan(0.9 * DT);                                           // au plus 0,9 rad/s : un virage, pas une pirouette
        if (i % 6 === 0) { expect(surfaceAt(c.st.x, c.st.y)).toBe('road'); expect(inPlaza(c.st.x, c.st.y)).toBe(false); }
      });
      if (i % 30 === 0) for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++)
        expect(Math.hypot(cars[a].st.x - cars[b].st.x, cars[a].st.y - cars[b].st.y)).toBeGreaterThan(4.6);
    }
    expect(maxX).toBeLessThan(14);                                                              // rien à l'est du contournement du terre-plein
    expect(worstStill).toBeLessThan(25);                                                        // arrêts brefs seulement (le temps que le piéton passe)
    for (const d of dist) expect(d / 600).toBeGreaterThan(5.5);                                 // vitesse moyenne de chaque voiture, en m/s
  });
  it('demi-place piétonne conforme au relevé : anciennes chaussées dedans, chaussées ouvertes dehors', () => {
    let inside = 0, total = 0;
    for (const r of open) for (const [x, y] of r.pts) if (inWorld(x, y)) expect(inPlaza(x, y)).toBe(false);
    // Les axes piétons relevés, échantillonnés tous les 2 m : tout ce qui est au niveau de la chaussée et à plus de 12 m d'un axe
    // ouvert aux voitures (les raccords avec le contournement ouest) est dans la demi-place.
    for (const w of OSM_PED_WAYS) for (let q = 0; q + 1 < w.length; q++) { const [ax, ay] = w[q], [bx, by] = w[q + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
      for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; if (!inWorld(x, y, 1) || surfaceAt(x, y) !== 'road') continue;
        if (axisDist(x, y) < 12) continue;
        total++; if (inPlaza(x, y)) inside++; } }
    expect(OSM_PED_WAYS.length).toBeGreaterThanOrEqual(5); expect(total).toBeGreaterThan(300); expect(inside).toBe(total);
    expect(inPlaza(38, 0)).toBe(true); expect(inPlaza(-38, 0)).toBe(false); expect(inPlaza(0, 40)).toBe(false); expect(inPlaza(70, 50)).toBe(false); expect(inPlaza(75, 0)).toBe(true);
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
      expect(surfaceAt(p.st.x, p.st.y) !== 'road' || inPlaza(p.st.x, p.st.y)).toBe(true); expect(Number.isFinite(p.st.x + p.st.y)).toBe(true); });
    expect(peds.filter(p => inPlaza(p.st.x, p.st.y)).length).toBeGreaterThanOrEqual(14);   // la demi-place piétonne est la plus fréquentée
    expect(moved).toBeGreaterThan(20);
    const p = peds[0], me = { x: p.st.x + 0.6, y: p.st.y, fast: false }, d0 = Math.hypot(p.st.x - me.x, p.st.y - me.y);
    for (let i = 0; i < 60; i++) stepPeds(peds, [me], DT);
    expect(Math.hypot(p.st.x - me.x, p.st.y - me.y)).toBeGreaterThan(d0);
  });
});

import { carVsCircle } from '@shared/car';
import { knockPed, stepKnocked, makeBody, takedownPed } from '@shared/peds';
import { STATICS, makeProps, KIOSKS, BENCHES, EDGE_LAMPS, SCENERY_LAMPS, inWorld } from '@shared/world';
import { OSM_ISLAND, OSM_LAMPS } from '@shared/map-data';
describe('chocs', () => {
  it('un promeneur percuté est projeté, retombe, reste au sol puis se relève', () => {
    const p = makeBody(makeWalker(-40, -140, 0)); knockPed(p, 15, 0);
    let maxZ = 0, t = 0; while (stepKnocked(p, DT) && t < 20) { maxZ = Math.max(maxZ, p.z); t += DT; }
    expect(maxZ).toBeGreaterThan(0.8); expect(maxZ).toBeLessThan(3); expect(p.st.x + 40).toBeGreaterThan(6); expect(p.st.x + 40).toBeLessThan(40);
    expect(t).toBeGreaterThan(3); expect(t).toBeLessThan(9); expect(p.z).toBe(0); expect(p.tilt).toBeCloseTo(Math.PI / 2);
  });
  it('une personne plaquée glisse d\'un mètre sans quitter le sol, reste 3 s à terre face à la poussée, puis peut se relever', () => {
    const p = makeBody(makeWalker(-40, -140, Math.PI / 2)); takedownPed(p, 1, 0, 3);
    let maxZ = 0, t = 0; while (stepKnocked(p, DT) && t < 20) { maxZ = Math.max(maxZ, p.z); t += DT; }
    expect(maxZ).toBe(0); expect(p.st.x + 40).toBeGreaterThan(0.8); expect(p.st.x + 40).toBeLessThan(1.4); expect(Math.abs(p.st.y + 140)).toBeLessThan(0.01);
    expect(t).toBeGreaterThan(2.95); expect(t).toBeLessThan(3.05); expect(p.tilt).toBeCloseTo(Math.PI / 2); expect(Math.cos(p.st.h)).toBeLessThan(-0.99); expect(p.take).toBe(0);
  });
  it('une personne plaquée contre l\'obélisque ne le traverse pas', () => {
    const p = makeBody(makeWalker(6, 0, 0)); takedownPed(p, -1, 0, 3);
    while (stepKnocked(p, DT)) { /* jusqu'au relevé */ }
    expect(p.st.x).toBeGreaterThan(4.7 + 0.4);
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
    PED_ZONES.forEach(([x0, x1, y0, y1], zi) => { for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]]) expect(surfaceAt(x, y)).not.toBe(zi < PLAZA_ZONE0 ? 'road' : 'none');
      // Zones de la demi-place piétonne : entièrement sur l'ancienne chaussée, à 1 m au moins de tout obstacle fixe
      if (zi >= PLAZA_ZONE0) for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) { expect(inPlaza(x, y)).toBe(true); expect(clear(x, y, 1)).toBe(true); } });
    for (const s of STATICS) for (const l of LANES) expect(laneDist(l, s.x, s.y)).toBeGreaterThan(s.kind === 'circle' ? s.r + 1.6 : 2);
    const sig = makeProps().filter(p => p.kind === 1); expect(sig.length).toBeGreaterThanOrEqual(6);
    for (const p of sig) for (const l of LANES) expect(laneDist(l, p.x, p.y)).toBeGreaterThan(3);
    for (let x = START_LINE.x0 + 1; x < START_LINE.x1 - 1; x += 2) { expect(surfaceAt(x, 0)).toBe('road'); expect(inPlaza(x, 0)).toBe(false); }   // sur la chaussée de l'ouest, pas sur la demi-place
  });
  // Les trois tests suivants empêchent le retour des défauts relevés à la relecture de T6 : mobilier posé sur la chaussée,
  // volumes de collision hors de l'aire de jeu, potelets hors du terre-plein peint, interstice derrière les bancs.
  const ring = (x: number, y: number, r: number): [number, number][] => [[x, y], [x + r, y], [x - r, y], [x, y + r], [x, y - r]];
  it('aucun mobilier solide (candélabres, colonnes, feux, potelets, bancs, kiosques, balustrades) sur la chaussée ni hors de l\'aire de jeu', () => {
    const bad: string[] = [];
    const check = (tag: string, pts: [number, number][], x: number, y: number, ex: number, ey: number) => {
      if (Math.abs(x) + ex > WORLD.halfW || Math.abs(y) + ey > WORLD.halfH) bad.push(`${tag} hors limites (${x}, ${y})`);
      else if (pts.some(([px, py]) => surfaceAt(px, py) === 'road')) bad.push(`${tag} sur la chaussée (${x}, ${y})`);
    };
    for (const s of STATICS) {
      // Candélabre : c'est le pied du fût (10 cm) qui doit être sur le trottoir ; le reste : toute l'emprise.
      if (s.kind === 'circle') check(s.tag, ring(s.x, s.y, s.tag === 'edgelamp' ? 0.1 : s.r), s.x, s.y, s.r, s.r);
      else check(s.tag, [[s.x, s.y], [s.x - s.hw, s.y - s.hh], [s.x + s.hw, s.y - s.hh], [s.x - s.hw, s.y + s.hh], [s.x + s.hw, s.y + s.hh]], s.x, s.y, s.hw, s.hh);
    }
    // Seule exception : les potelets (renversables) qui barrent les raccords entre chaussée et demi-place piétonne, sur le contour
    // de celle-ci ; leur écart aux files et leur espacement sont vérifiés plus bas.
    const gate = (p: { kind: number; x: number; y: number }) => p.kind === 0 && surfaceAt(p.x, p.y) === 'road' && ring(p.x, p.y, 1.5).some(([x, y]) => inPlaza(x, y));
    for (const p of makeProps()) if (!gate(p)) check(p.kind ? 'feu' : 'potelet', ring(p.x, p.y, p.r), p.x, p.y, p.r, p.r);
    expect(bad).toEqual([]);
    for (const [x, y] of [...EDGE_LAMPS, ...BENCHES, ...KIOSKS]) expect(surfaceAt(x, y)).not.toBe('road');
    expect(EDGE_LAMPS.length).toBeGreaterThan(170);
  });
  it('potelets sur le contour réel du terre-plein ; feux sur une bordure, loin des voitures garées', () => {
    const edgeDist = (x: number, y: number) => Math.min(...OSM_ISLAND.map((a, i) => { const b = OSM_ISLAND[(i + 1) % OSM_ISLAND.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }));
    const props = makeProps(), sig = props.filter(p => p.kind === 1); let bol = props.filter(p => p.kind === 0);
    // Potelets des raccords entre chaussée et demi-place : sur la chaussée, sur le contour de la demi-place, à l'écart des files,
    // espacés d'au moins 2,5 m (une voiture de 1,9 m passe entre deux)
    const gate = props.filter(p => p.kind === 0 && surfaceAt(p.x, p.y) !== 'island'); bol = bol.filter(p => !gate.includes(p));
    expect(gate.length).toBeGreaterThan(40); expect(props.indexOf(sig[0])).toBeGreaterThan(props.indexOf(gate[gate.length - 1]));
    for (const p of gate) { expect(surfaceAt(p.x, p.y)).toBe('road'); for (const l of LANES) expect(laneDist(l, p.x, p.y)).toBeGreaterThan(2.6);
      expect(inPlaza(p.x + 1.5, p.y) || inPlaza(p.x - 1.5, p.y) || inPlaza(p.x, p.y + 1.5) || inPlaza(p.x, p.y - 1.5)).toBe(true);
      for (const q of gate) if (q !== p) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(2.5); }
    for (const [x, y] of COINS) for (const p of props) expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThan(1.5);   // aucune pièce contre un potelet ou un feu
    expect(bol.length).toBeGreaterThan(60);
    for (const p of bol) { expect(surfaceAt(p.x, p.y)).toBe('island'); expect(edgeDist(p.x, p.y)).toBeGreaterThan(0.15); expect(edgeDist(p.x, p.y)).toBeLessThan(0.6); }
    expect(bol.some(p => p.x < -10)).toBe(true); expect(bol.some(p => p.x > 10)).toBe(true);
    for (const p of sig) {
      for (const [cx, cy] of CAR_SPAWNS) expect(Math.hypot(p.x - cx, p.y - cy)).toBeGreaterThan(4);
      for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(Math.hypot(p.x - x, p.y - y)).toBeGreaterThan(1.5); }
      // Sur une bordure : de la chaussée à moins de 2 m (un feu au milieu d'un trottoir ne sert à rien).
      let near = false; for (let k = 0; k < 16; k++) if (surfaceAt(p.x + Math.cos(k * Math.PI / 8) * 2, p.y + Math.sin(k * Math.PI / 8) * 2) === 'road') near = true;
      expect(near).toBe(true);
    }
    for (const p of props) expect(clear(p.x, p.y, p.r + 0.2)).toBe(true);
  });
  it('candélabres hors de l\'aire de jeu : décor sans collision ; bancs adossés aux balustrades sans interstice', () => {
    for (const [x, y] of SCENERY_LAMPS) { expect(Math.abs(x) > WORLD.halfW || Math.abs(y) > WORLD.halfH).toBe(true); expect(STATICS.some(s => Math.hypot(s.x - x, s.y - y) < 0.5)).toBe(false); }
    for (const [x, y] of EDGE_LAMPS) expect(inWorld(x, y, 0.3)).toBe(true);
    expect(EDGE_LAMPS.length + SCENERY_LAMPS.length).toBeLessThanOrEqual(OSM_LAMPS.length);
    // Entre un banc et une balustrade parallèle : soit collés (moins de 5 cm), soit un passage d'au moins 1,2 m (un piéton fait 0,84 m).
    const benches = STATICS.filter(s => s.tag === 'bench'), bal = STATICS.filter(s => s.tag === 'balustrade'); let backed = 0;
    for (const b of benches) for (const w of bal) { if (b.kind !== 'box' || w.kind !== 'box' || Math.abs(b.y - w.y) > w.hh + b.hh || w.hh < w.hw) continue;
      const gap = Math.abs(b.x - w.x) - b.hw - w.hw; if (gap > 3) continue; backed++;
      expect(gap).toBeGreaterThanOrEqual(0); expect(gap < 0.05 || gap >= 1.2).toBe(true); }
    expect(backed).toBe(8);
  });
});

import { holdPed, staggerPed } from '@shared/peds';
describe('câlin à un promeneur', () => {
  it('il s\'arrête, se tourne vers qui le serre, puis reprend sa route', () => {
    const peds = makePeds(4), p = peds[0]; p.wait = 0; for (let i = 0; i < 120; i++) stepPeds(peds, [], DT);
    const x0 = p.st.x, y0 = p.st.y;
    expect(holdPed(p, x0 + 1, y0, 2)).toBe(true);
    for (let i = 0; i < 100; i++) stepPeds(peds, [], DT);
    expect(Math.hypot(p.st.x - x0, p.st.y - y0)).toBeLessThan(0.3);
    expect(Math.abs(Math.atan2(Math.sin(p.st.h), Math.cos(p.st.h)))).toBeLessThan(0.1);   // face à l'est
    expect(p.amp).toBe(0);
    for (let i = 0; i < 60 * 6; i++) stepPeds(peds, [], DT);
    expect(p.hold).toBe(0);
    const x1 = p.st.x, y1 = p.st.y; for (let i = 0; i < 60 * 4; i++) stepPeds(peds, [], DT);
    expect(Math.hypot(p.st.x - x1, p.st.y - y1)).toBeGreaterThan(0.5);   // il marche de nouveau
  });
  it('pas de câlin à une personne à terre, qui titube ou déjà câlinée', () => {
    const a = makePeds(3); knockPed(a[0], 3, 0); expect(holdPed(a[0], 0, 0, 2)).toBe(false);
    staggerPed(a[1], 0, 0, 0.5); expect(holdPed(a[1], 0, 0, 2)).toBe(false);
    expect(holdPed(a[2], 0, 0, 2)).toBe(true); expect(holdPed(a[2], 0, 0, 2)).toBe(false);
  });
  it('un câlin est interrompu si une voiture projette la personne', () => {
    const p = makePeds(1)[0]; holdPed(p, 0, 0, 5); knockPed(p, 4, 0); expect(p.hold).toBe(0);
  });
});

import { KICK_PUSH, KICK_STUN_S } from '@shared/proto';
import { stepStun } from '@shared/peds';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R } from '@shared/car';
import { WALKER_R } from '@shared/walker';
describe('coup de pied : recul de la cible (T19)', () => {
  const kicked = (x: number, y: number, cars: ReturnType<typeof makeCar>[] = []) => {
    const p = makeBody(makeWalker(x, y, 0)); staggerPed(p, x - 1.25, y, KICK_STUN_S, KICK_PUSH);
    for (let i = 0; i < 60 * 2; i++) stepStun(p, cars, DT);
    return p;
  };
  it('en terrain dégagé, la cible recule d\'environ 0,9 m, s\'arrête et ne tombe pas', () => {
    const p = kicked(38, 0); expect(p.st.x - 38).toBeGreaterThan(0.75); expect(p.st.x - 38).toBeLessThan(1.05);
    expect(Math.abs(p.st.y)).toBeLessThan(0.01); expect(p.down).toBe(0); expect(p.stun).toBe(0); expect(Math.hypot(p.st.vx, p.st.vy)).toBeLessThan(0.05);
  });
  it('le recul est plus long que celui du poing, sans le dépasser de beaucoup', () => {
    const a = makeBody(makeWalker(38, 0, 0)); staggerPed(a, 37, 0, 0.6); for (let i = 0; i < 120; i++) stepStun(a, [], DT);
    const b = kicked(38, 0); expect(b.st.x - 38).toBeGreaterThan((a.st.x - 38) * 2.5);
  });
  it('le recul passe par la collision : la limite de la carte et une voiture l\'arrêtent', () => {
    const edge = WORLD.halfW - WALKER_R - 0.3, p = kicked(edge, 0); expect(p.st.x).toBeLessThanOrEqual(WORLD.halfW - WALKER_R + 1e-6);
    // Voiture posée pour barrer le recul : son cercle central (rayon CAR_CIRCLE_R) est à 0,5 m de la cible plus le rayon d'une personne ; sans elle la cible recule de 0,9 m
    const cx = 38 + 0.5 + CAR_CIRCLE_R - 0.05 + WALKER_R, car = makeCar(cx, 0, Math.PI / 2), free = kicked(38, 0), q = kicked(38, 0, [car]);
    expect(free.st.x - 38).toBeGreaterThan(0.8);
    expect(q.st.x - 38).toBeLessThan(0.62); expect(q.st.x - 38).toBeGreaterThan(0.3);
    for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) expect(Math.hypot(q.st.x - cx, q.st.y - o)).toBeGreaterThan(CAR_CIRCLE_R - 0.12);
  });
});

describe('prise au sol à deux : la place nécessaire (T18)', () => {
  const D = { a0: -0.8, a1x: 0.7, a1z: 1.0, b: 0.7856 };   // = ANIM.prise
  const at = (x: number, y: number, h: number, sx = x - Math.cos(h) * 1.2, sy = y - Math.sin(h) * 1.2) => [x, y, Math.cos(h), Math.sin(h), sx, sy, D] as const;
  // un point dans le repère de la prise (X le long de l'attaque, Z à droite) → monde, pour poser un obstacle précisément
  const w = (x: number, y: number, h: number, X: number, Z: number) => ({ x: x + Math.cos(h) * X + Math.sin(h) * Z, y: y + Math.sin(h) * X - Math.cos(h) * Z });
  const X0 = 60, Y0 = 0;   // terrain dégagé (zone piétonne à l'est)
  it('en terrain dégagé : place suffisante, avec au moins 0,1 m de jeu', () => {
    for (const h of [0, 1, 2.5, -2]) { const g = at(X0, Y0, h); expect(duoClearance(...g, [], [])).toBeGreaterThanOrEqual(0.1); expect(duoFits(...g, [], [])).toBe(true); }
  });
  it('un potelet ou un lampadaire, même un peu à côté des corps, refuse (et ne laisse pas de trou entre les points)', () => {
    for (const [X, Z] of [[0.4, 0], [D.b + 0.3, 0.1], [D.b, -0.55], [0.3, 0.95], [-0.4, 0.9], [1.4, 0.8], [0, 1.5]]) {
      const q = { ...w(X0, Y0, 0, X, Z), r: 0.12 };
      expect(duoFits(...at(X0, Y0, 0), [], [q]), `obstacle en (${X}, ${Z})`).toBe(false);
    }
    expect(duoFits(...at(X0, Y0, 0), [], [{ ...w(X0, Y0, 0, 0.7, 3), r: 0.12 }])).toBe(true);   // loin : accepté
  });
  it('une voiture en travers juste derrière la cible refuse ; plus loin, accepte', () => {
    const car = (X: number, Z: number) => { const p = w(X0, Y0, 0, X, Z); return { x: p.x, y: p.y, h: Math.PI / 2 }; };
    expect(duoFits(...at(X0, Y0, 0), [car(D.b + 1.4, 0)], [])).toBe(false);
    expect(duoFits(...at(X0, Y0, 0), [car(0.5, -1.4)], [])).toBe(false);
    expect(duoFits(...at(X0, Y0, 0), [car(0, 7)], [])).toBe(true);
  });
  it('les cercles et boîtes du décor (fontaine, mur) comptent comme tout le reste', () => {
    const circle = STATICS.find(s => s.kind === 'circle' && s.r > 1.5)!, box = STATICS.find(s => s.kind === 'box' && s.hw > 1)!;
    if (circle.kind !== 'circle' || box.kind !== 'box') throw new Error('décor');
    // la tête de la cible à 0,3 m du bord de l'obstacle : refusé ; à 8 m : plus de contact avec lui (à 6 m de la fontaine, le bras qui tape touche un autre décor)
    const near = (sh: typeof circle | typeof box, gap: number) => { const r = sh.kind === 'circle' ? sh.r : sh.hw; return [sh.x - r - gap - D.b - 0.9, sh.y, 0] as const; };
    for (const sh of [circle, box]) {
      const [x, y] = near(sh, 0.3); expect(duoFits(...at(x, y, 0), [], []), `${sh.tag} contre la tête`).toBe(false);
      const [x2, y2] = near(sh, 8); expect(duoFits(...at(x2, y2, 0), [], []), `${sh.tag} à 8 m : acceptée`).toBe(true);
    }
  });
  it('la limite de la carte : refusé près du bord, accepté plus loin', () => {
    expect(duoFits(...at(WORLD.halfW - 1.2, 0, 0), [], [])).toBe(false);
    expect(duoFits(...at(WORLD.halfW - 4, 0, 0), [], [])).toBe(true);
    expect(duoFits(...at(0, WORLD.halfH - 1.2, Math.PI / 2), [], [])).toBe(false);
  });
});

// Le serveur juge la prise au sol à deux sans connaître les clips : ses constantes doivent suivre les clips (si on les retouche, ce test échoue)
describe('prise au sol en ligne : constantes du serveur et clips', () => {
  const P = ANIM.prise, ms = (f: number) => f / P.fps * 1000;
  it('place : mêmes dimensions que les clips', () => {
    expect(DUO_DIMS).toEqual({ a0: P.a0, a1x: P.a1[0], a1z: P.a1[1], b: P.b });
  });
  it('durées : fin sans étranglement, fin après la pression, fenêtre de pression', () => {
    expect(Math.abs(DUO_END_MS - (ms(P.ctrl) + CHOKE_WAIT_S * 1000 + ms(P.fin - P.lache)))).toBeLessThan(1);
    expect(Math.abs(DUO_END_PRESS_MS - (ms(P.serre - P.ctrl) + CHOKE_S * 1000 + ms(P.fin - P.tape)))).toBeLessThan(1);
    expect(DUO_PRESS_MIN_MS).toBeLessThanOrEqual(ms(P.sol));
    expect(DUO_PRESS_MAX_MS).toBeGreaterThanOrEqual(ms(P.ctrl) + CHOKE_WAIT_S * 1000);
    expect(DUO_PRESS_MAX_MS).toBeLessThan(ms(P.ctrl) + CHOKE_WAIT_S * 1000 + 500);
  });
});
