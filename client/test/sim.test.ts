import { describe, expect, it } from 'vitest';
import { DEFAULT_CAR, makeCar, stepCar, type CarInput } from '@shared/car';
import { makeLap, stepLap } from '@shared/lap';
import { WORLD } from '@shared/world';
import { PUNCH_CD_MS, PUNCH_IMMUNE_S, PUNCH_RANGE, PUNCH_RUN_HOLD_MS, PUNCH_RUN_SPEED, STAGGER_S, TAKEDOWN_CONE_DEG, TAKEDOWN_DOWN_S, TAKEDOWN_IMMUNE_S, TAKEDOWN_RANGE, TAKEDOWN_SELF_S } from '@shared/proto';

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
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';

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
import { laneLength, lanePoint, laneSamples, LANES, surfaceAt, PED_ZONES, laneDist, ISLAND, BLOCKS, PLAZA, START_LINE } from '@shared/world';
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
    for (const c of cars) { expect(c.v).toBeGreaterThan(5); expect(surfaceAt(c.st.x, c.st.y)).toBe('road'); expect(c.st.x).toBeLessThan(14); }
  });
  it('suit les voies réelles de la moitié ouest : tout le tracé sur la chaussée, jamais sur l\'esplanade est, voies jamais à moins de 3,5 m', () => {
    expect(LANES.length).toBe(2);
    for (const l of LANES) { expect(laneLength(l)).toBeGreaterThan(500); for (const [x, y] of laneSamples(l, 1)) { expect(surfaceAt(x, y)).toBe('road'); expect(x).toBeLessThan(14); } }
    for (const [x, y] of laneSamples(LANES[0], 1)) expect(laneDist(LANES[1], x, y)).toBeGreaterThan(3.5);
    const p = { x: 0, y: 0, h: 0 }; lanePoint(LANES[0], 0, p); expect(laneDist(LANES[0], p.x, p.y)).toBeLessThan(0.01);
    lanePoint(LANES[0], 123.4, p); expect(laneDist(LANES[0], p.x, p.y)).toBeLessThan(0.01); expect(laneDist(LANES[0], p.x + 5 * Math.sin(p.h), p.y - 5 * Math.cos(p.h))).toBeCloseTo(5, 0);
  });
  it('s\'arrête devant un obstacle puis repart', () => {
    const cars = makeTraffic(2).filter(c => c.lane === 0), c = cars[0];
    for (let i = 0; i < 120; i++) stepTraffic(cars, [], DT);
    const ob = { x: 0, y: 0, h: 0 }; lanePoint(LANES[0], c.s + 18, ob);   // obstacle sur la voie, 18 m devant
    for (let i = 0; i < 300; i++) stepTraffic(cars, [ob], DT);
    expect(c.v).toBeLessThan(0.2); expect(Math.hypot(ob.x - c.st.x, ob.y - c.st.y)).toBeGreaterThan(5);
    for (let i = 0; i < 300; i++) stepTraffic(cars, [], DT);
    expect(c.v).toBeGreaterThan(7); expect(laneLength(LANES[0])).toBeGreaterThan(300);
  });
});

import { canBePunched, canBeTaken, canPunch, canTakedown, knockUpS, makePeds, pickPunchTarget, punchPed, stepBody, stepPeds, stepStagger, strongPunch, takedownPed, takedownSelf, TAKEDOWN_UP_S, takedownUpS, trackSprint } from '@shared/peds';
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

import { freeSeatNear, SEATS, seatedCount } from '@shared/peds';
import { PED_GROUPS, SEATS_MAX, SEATS_MIN, SIT_CLEAR, SIT_IN_S, SIT_MAX_S, SIT_OUT_S } from '@shared/proto';

describe('promeneurs : comportements (T21)', () => {
  const run = (peds: ReturnType<typeof makePeds>, secs: number, each?: (i: number) => void) => { for (let i = 0; i < 60 * secs; i++) { stepPeds(peds, [], DT); each?.(i); } };
  it('deux simulations de même graine, même entrelacées, restent identiques', () => {
    const a = makePeds(40), b = makePeds(40), c = makePeds(40, 5);
    for (let i = 0; i < 60 * 90; i++) { stepPeds(a, [], DT); stepPeds(c, [], DT); stepPeds(b, [], DT); }
    expect(JSON.stringify(a)).toBe(JSON.stringify(b)); expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });
  it('les groupes marchent en rang : chaque membre reste à moins de 2,2 m de son meneur, le groupe s\'arrête pour discuter', () => {
    const peds = makePeds(40), n = PED_GROUPS.reduce((x, y) => x + y, 0); let far = 0, samples = 0, talks = 0, moved = 0;
    expect(peds.filter(p => p.grp >= 0).length).toBe(n); expect(n / 40).toBeGreaterThan(0.3);
    run(peds, 120, i => { if (i % 30) return; for (let k = 0; k < n; k++) { const p = peds[k]; if (p.grp === k) { if (p.talk) talks++; if (p.amp > 0.5) moved++; continue; } const l = peds[p.grp], dd = Math.hypot(l.st.x - p.st.x, l.st.y - p.st.y); samples++; if (dd > 2.2 || dd < 0.4) far++; } });
    expect(far / samples).toBeLessThan(0.03); expect(talks).toBeGreaterThan(20); expect(moved).toBeGreaterThan(100);
    for (let k = 0; k < n; k++) if (peds[k].grp !== k) expect(peds[k].zone).toBe(peds[peds[k].grp].zone);
  });
  it('bancs : deux places par banc, jamais deux personnes sur la même, entre 2 et SEATS_MAX assises, des relais sur 6 minutes', () => {
    expect(SEATS.length).toBe(BENCHES.length * 2);
    const peds = makePeds(40); let mx = 0, mn = 99, sits = 0, ups = 0;
    expect(seatedCount(peds)).toBe(SEATS_MIN + 1);
    run(peds, 360, () => {
      const seen = new Set<number>(); for (const p of peds) { if (p.seat >= 0) { expect(seen.has(p.seat)).toBe(false); seen.add(p.seat); } if (p.sit === 2 && p.sitT === 0) sits++; if (p.sit === 4 && p.sitT === 0) ups++;
        if (p.sit >= 2 && p.sit <= 4) { const q = SEATS[p.seat]; expect(Math.hypot(p.st.x - q.x, p.st.y - q.y)).toBeLessThan(1e-6); expect(p.grp).toBe(-1); } }
      const c = seatedCount(peds); mx = Math.max(mx, c); mn = Math.min(mn, c); });
    expect(mx).toBeLessThanOrEqual(SEATS_MAX); expect(mn).toBeGreaterThanOrEqual(2); expect(sits).toBeGreaterThan(12); expect(ups).toBeGreaterThan(12);
  });
  it('une personne assise reste entre SIT_MIN_S et SIT_MAX_S, puis se relève en SIT_OUT_S et s\'éloigne du banc ; percutée, elle quitte sa place', () => {
    const peds = makePeds(40), p = peds.find(o => o.sit === 3)!, k = p.seat; const t0 = p.sitT; expect(t0).toBeGreaterThanOrEqual(20); expect(t0).toBeLessThanOrEqual(SIT_MAX_S);
    let t = 0; while (p.sit === 3) { stepPeds(peds, [], DT); t += DT; } expect(t).toBeCloseTo(t0, 0); expect(p.sit).toBe(4);
    t = 0; while (p.sit === 4) { stepPeds(peds, [], DT); t += DT; } expect(t).toBeCloseTo(SIT_OUT_S, 1); expect(p.sit).toBe(5);
    while (p.sit === 5) stepPeds(peds, [], DT); expect(p.seat).toBe(-1); expect(Math.hypot(p.st.x - SEATS[k].x, p.st.y - SEATS[k].y)).toBeGreaterThanOrEqual(SIT_CLEAR - 0.01);
    const q = peds.find(o => o.sit === 3)!; knockPed(q, 6, 0); expect(q.seat).toBe(-1); expect(q.sit).toBe(0); expect(q.down).toBeGreaterThan(0);
    // le relais : le point d'approche d'une place libre est dans la zone demandée ; s'asseoir prend SIT_IN_S
    expect(freeSeatNear(peds, 0, 0, 1e3, 0)).toBe(-1); expect(freeSeatNear(peds, 70, 50, 1e3, 1)).toBeGreaterThanOrEqual(0);
    expect(SIT_IN_S).toBeCloseTo(1.3, 2);
  });
  it('un promeneur seul sur trois tient un téléphone ; personne dans un groupe', () => {
    const peds = makePeds(40), solo = peds.filter(p => p.grp < 0), ph = solo.filter(p => p.phone).length;
    expect(ph / solo.length).toBeGreaterThan(0.2); expect(ph / solo.length).toBeLessThan(0.5); expect(peds.filter(p => p.grp >= 0 && p.phone).length).toBe(0);
  });
});

import { carVsCircle } from '@shared/car';
import { knockPed, stepKnocked, makeBody, hugGoal, hugStep } from '@shared/peds';
import { HUG_DIST, HUG_STEP_S, HUG_LEAD_SHARE } from '@shared/proto';

describe('câlin : rapprochement (B20)', () => {
  it('à 2,3 m, le couple se rejoint à HUG_DIST en HUG_STEP_S, celui qui câline faisant la plus grande part, les pieds avancent', () => {
    const a = makeWalker(70, -45, Math.PI), b = makeWalker(70 - 2.3, -45, 0);   // esplanade est, aucun obstacle
    const ga = hugGoal(a, b.x, b.y, true), gb = hugGoal(b, a.x, a.y, false);
    const ax0 = a.x, bx0 = b.x; let maxV = 0;
    for (let k = 0; k < 60; k++) { const age = k / 60; hugStep(a, ga.x, ga.y, age, 1 / 60); hugStep(b, gb.x, gb.y, age, 1 / 60); maxV = Math.max(maxV, Math.hypot(a.vx, a.vy)); }
    expect(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - HUG_DIST)).toBeLessThan(0.02);
    const movedA = ax0 - a.x, movedB = b.x - bx0;
    expect(Math.abs(movedA / (movedA + movedB) - HUG_LEAD_SHARE)).toBeLessThan(0.02);
    expect(movedB).toBeLessThan(0.8);                        // l'autre fait un pas au plus
    expect(maxV).toBeLessThanOrEqual(5);                     // petite foulée, pas un sprint
    expect(Math.hypot(a.vx, a.vy)).toBe(0);                  // immobile une fois arrivé
    expect(HUG_STEP_S).toBe(0.3);
  });
  it('but figé : si l\'autre est vu avec du retard, personne ne dépasse son but ; déjà tout près, personne ne bouge', () => {
    const a = makeWalker(70, -45, Math.PI), b = makeWalker(68.8, -45, 0);
    const ga = hugGoal(a, b.x, b.y, true);                                  // b vu à sa position d'avant son propre pas
    for (let k = 0; k < 30; k++) hugStep(a, ga.x, ga.y, k / 60, 1 / 60);
    expect(Math.abs(a.x - ga.x)).toBeLessThan(0.01); expect(a.vx).toBe(0);
    const c = makeWalker(70, -45, 0), gc = hugGoal(c, 70.4, -45, true); expect(gc.x).toBe(70);
    hugStep(c, gc.x, gc.y, 0, 1 / 60); expect(c.x).toBe(70); hugStep(c, gc.x, gc.y, 1, 1 / 60); expect(c.vx).toBe(0);
  });
});
import { STATICS, makeProps, KIOSKS, BENCHES, EDGE_LAMPS, SCENERY_LAMPS, inWorld } from '@shared/world';
import { OSM_ISLAND, OSM_LAMPS } from '@shared/map-data';
describe('chocs', () => {
  it('un promeneur percuté est projeté, retombe, reste au sol puis se relève', () => {
    const p = makeBody(makeWalker(-40, -140, 0)); knockPed(p, 15, 0);
    let maxZ = 0, t = 0; while (stepKnocked(p, DT) && t < 20) { maxZ = Math.max(maxZ, p.z); t += DT; }
    expect(maxZ).toBeGreaterThan(0.8); expect(maxZ).toBeLessThan(3); expect(p.st.x + 40).toBeGreaterThan(6); expect(p.st.x + 40).toBeLessThan(40);
    expect(t).toBeGreaterThan(3); expect(t).toBeLessThan(9); expect(p.z).toBe(0); expect(p.tilt).toBeCloseTo(Math.PI / 2);
  });
  it('coup de poing : cible à portée et devant seulement ; la cible recule puis se reprend debout ; un coup en courant la renverse', () => {
    // Portée et cône : à portée devant, hors de portée, derrière, au sol
    const tg = [{ x: 1.2, y: 0.2, up: true }, { x: PUNCH_RANGE + 0.3, y: 0, up: true }, { x: -1, y: 0, up: true }, { x: 0.8, y: 0, up: false }];
    expect(pickPunchTarget(0, 0, 0, tg)).toBe(0);
    expect(pickPunchTarget(0, 0, Math.PI, tg)).toBe(2);
    expect(pickPunchTarget(0, 0, Math.PI / 2, tg)).toBe(-1);
    expect(PUNCH_CD_MS).toBeGreaterThanOrEqual(800);
    // Recul : glisse d'un pas dans la direction du coup, reste debout, reprend la main après STAGGER_S
    const p = makeBody(makeWalker(60, -40, 0)); punchPed(p, 1, 0, false);
    expect(p.stagger).toBe(STAGGER_S); expect(Math.abs(Math.cos(p.st.h) + 1)).toBeLessThan(1e-6);
    let t = 0; const mid: number[] = []; while (stepStagger(p, DT) && t < 5) { t += DT; mid.push(Math.hypot(p.st.vx, p.st.vy)); }
    expect(t).toBeGreaterThan(STAGGER_S - 0.05); expect(t).toBeLessThan(STAGGER_S + 0.05);
    expect(p.st.x - 60).toBeGreaterThan(0.3); expect(p.st.x - 60).toBeLessThan(1.2); expect(Math.abs(p.st.y + 40)).toBeLessThan(1e-6);
    expect(mid[mid.length - 1]).toBeLessThan(mid[0]); expect(p.tilt).toBe(0); expect(p.down).toBe(0); expect(p.stagger).toBe(0); expect(p.st.vx).toBe(0);
    // Coup fort : renversé (chute puis relevé, comme un choc de voiture lente), projeté de quelques mètres au plus
    const q = makeBody(makeWalker(60, -40, 0)); punchPed(q, 0, 1, true);
    expect(q.down).toBeGreaterThan(0); let t2 = 0; while (stepKnocked(q, DT) && t2 < 20) t2 += DT;
    expect(q.st.y + 40).toBeGreaterThan(0.5); expect(q.st.y + 40).toBeLessThan(6); expect(q.z).toBe(0); expect(t2).toBeLessThan(9);
  });
  it('coup de poing : fenêtre d\'immunité (pas d\'enchaînement sans fin), riposte possible après 0,3 s de recul', () => {
    const p = makeBody(makeWalker(60, -40, 0));
    expect(punchPed(p, 1, 0, false)).toBe(true); expect(canBePunched(p)).toBe(false); expect(canPunch(p)).toBe(false);
    expect(punchPed(p, 1, 0, false)).toBe(false); expect(punchPed(p, 1, 0, true)).toBe(false); expect(p.down).toBe(0);   // second coup ignoré, même fort
    let t = 0; while (!canPunch(p) && t < 5) { stepBody(p, DT); t += DT; }
    expect(t).toBeGreaterThan(0.25); expect(t).toBeLessThan(0.4);                                  // riposte dès le premier tiers du recul
    while (p.stagger > 0 && t < 5) { stepBody(p, DT); t += DT; }
    expect(canBePunched(p)).toBe(false); expect(punchPed(p, 1, 0, false)).toBe(false);              // debout mais encore immunisé
    while (!canBePunched(p) && t < 10) { stepBody(p, DT); t += DT; }
    expect(t).toBeGreaterThan(PUNCH_IMMUNE_S - 0.05); expect(t).toBeLessThan(PUNCH_IMMUNE_S + 0.1);
    expect(punchPed(p, 1, 0, false)).toBe(true);
    // Renversé : immunisé pendant la chute, le relevé et encore PUNCH_IMMUNE_S debout
    const q = makeBody(makeWalker(60, -40, 0)); punchPed(q, 1, 0, true); let t2 = 0, upAt = -1;
    while (!canBePunched(q) && t2 < 30) { if (upAt < 0 && q.down === 0) upAt = t2; stepBody(q, DT); t2 += DT; }
    expect(upAt).toBeGreaterThan(2); expect(t2 - upAt).toBeGreaterThan(PUNCH_IMMUNE_S - 0.05); expect(t2 - upAt).toBeLessThan(PUNCH_IMMUNE_S + 0.1);
  });
  it('coup de poing : la force vient de la vitesse (sprint tenu 0,4 s), le recul ne traverse pas le décor', () => {
    expect(PUNCH_RUN_SPEED).toBeGreaterThanOrEqual(5.4);
    let fs = 0, now = 10000;
    fs = trackSprint(fs, 3.5, now); expect(fs).toBe(0);                                             // marche rapide : jamais un coup fort
    fs = trackSprint(fs, 6.2, now); expect(fs).toBe(now); expect(strongPunch(fs, now)).toBe(false);  // sprint depuis 0 ms : coup normal
    expect(strongPunch(fs, now + PUNCH_RUN_HOLD_MS - 1)).toBe(false); expect(strongPunch(fs, now + PUNCH_RUN_HOLD_MS)).toBe(true);
    now += 300; fs = trackSprint(fs, 6.2, now); expect(fs).toBe(10000);                            // le départ du sprint est conservé
    now += 50; fs = trackSprint(fs, 4.0, now); expect(fs).toBe(0); expect(strongPunch(fs, now + 1000)).toBe(false);   // un ralentissement remet à zéro
    // Recul vers une fontaine : la personne s'arrête contre la margelle au lieu d'y entrer
    const c = STATICS.find((s): s is Extract<typeof s, { kind: 'circle' }> => s.kind === 'circle' && s.r > 2)!; expect(c).toBeDefined();
    const p = makeBody(makeWalker(c.x - c.r - WALKER_R - 0.3, c.y, 0)); punchPed(p, 1, 0, false); let dmin = Infinity;
    while (stepStagger(p, DT)) dmin = Math.min(dmin, Math.hypot(p.st.x - c.x, p.st.y - c.y));
    expect(dmin).toBeGreaterThan(c.r + WALKER_R - 1e-6); expect(p.st.x - (c.x - c.r - WALKER_R)).toBeLessThan(0.05);
  });
  it('prise : cible à 1,3 m dans un cône de ±50° seulement ; les deux tombent, celui qui balaie se relève le premier, puis la cible', () => {
    expect(TAKEDOWN_RANGE).toBeLessThan(PUNCH_RANGE); expect(TAKEDOWN_CONE_DEG).toBeLessThan(70);
    const tg = [{ x: 1.2, y: 0, up: true }, { x: 1.5, y: 0, up: true }, { x: 0.9 * Math.cos(1.0), y: 0.9 * Math.sin(1.0), up: true }, { x: 0.9 * Math.cos(0.7), y: 0.9 * Math.sin(0.7), up: false }];
    expect(pickPunchTarget(0, 0, 0, tg, TAKEDOWN_RANGE, TAKEDOWN_CONE_DEG)).toBe(0);              // 1,2 m devant : oui ; 1,5 m : hors portée ; à 57° : hors cône ; à 40° mais au sol : non
    expect(pickPunchTarget(0, 0, 0.6, tg, TAKEDOWN_RANGE, TAKEDOWN_CONE_DEG)).toBe(2);            // tourné de 34° : la cible à 57° entre dans le cône
    expect(pickPunchTarget(0, 0, 0, tg)).toBe(2);                                                   // le coup de poing (±70°, 1,7 m) garde ses propres règles : la plus proche, à 57°
    const a = makeBody(makeWalker(60, -40, 0)), v = makeBody(makeWalker(61.1, -40, Math.PI));
    expect(canTakedown(a)).toBe(true); expect(takedownPed(v, 1, 0)).toBe(true); takedownSelf(a, 1, 0);
    expect(v.down).toBe(TAKEDOWN_DOWN_S); expect(Math.abs(Math.cos(v.spin) + 1)).toBeLessThan(1e-6);   // la cible regarde celui qui balaie…
    expect(a.lunge).toBeCloseTo(TAKEDOWN_SELF_S + TAKEDOWN_UP_S, 5); expect(a.st.h).toBe(0);           // …et lui la regarde
    expect(canTakedown(a)).toBe(false); expect(canBePunched(a)).toBe(false); expect(canBeTaken(a)).toBe(false); expect(canPunch(a)).toBe(false);
    expect(takedownPed(v, 1, 0)).toBe(false); expect(punchPed(v, 1, 0, false)).toBe(false);          // au sol : ni prise ni coup
    let t = 0, aUp = -1, vUp = -1, vMaxTilt = 0, aMaxTilt = 0;
    while ((aUp < 0 || vUp < 0) && t < 15) { stepBody(a, DT); stepBody(v, DT); t += DT; vMaxTilt = Math.max(vMaxTilt, v.tilt); aMaxTilt = Math.max(aMaxTilt, a.tilt); if (aUp < 0 && a.lunge === 0) aUp = t; if (vUp < 0 && v.down === 0) vUp = t; }
    expect(aUp).toBeGreaterThan(TAKEDOWN_SELF_S); expect(aUp).toBeLessThan(TAKEDOWN_SELF_S + TAKEDOWN_UP_S + 0.05); expect(aMaxTilt).toBe(0);   // il reste assis (clip), jamais couché
    expect(vUp).toBeGreaterThan(TAKEDOWN_DOWN_S); expect(vUp).toBeLessThan(TAKEDOWN_DOWN_S + 1.2); expect(vMaxTilt).toBeCloseTo(Math.PI / 2, 5);   // elle, sur le dos, puis se relève
    expect(a.st.x).toBeGreaterThan(60.06); expect(a.st.x).toBeLessThan(60.16); expect(v.st.x).toBeGreaterThan(61.75);   // il a glissé un peu vers elle (≈ 0,1 m), elle s'est éloignée (≈ 0,9 m)
    expect(a.st.vx).toBe(0); expect(v.st.vx).toBe(0); expect(canTakedown(a)).toBe(true);
  });
  it('prise : immunité de 4 s après (coup et prise refusés), enchaînement permis sur quelqu\'un qui recule d\'un coup', () => {
    const v = makeBody(makeWalker(60, -40, Math.PI)); takedownPed(v, 1, 0);
    let t = 0; while (v.down > 0 && t < 15) { stepBody(v, DT); t += DT; }
    expect(canBeTaken(v)).toBe(false); expect(canBePunched(v)).toBe(false); expect(takedownPed(v, 1, 0)).toBe(false); expect(punchPed(v, 1, 0, true)).toBe(false);
    const t0 = t; while (!canBeTaken(v) && t < 30) { stepBody(v, DT); t += DT; }
    expect(t - t0).toBeGreaterThan(TAKEDOWN_IMMUNE_S - 0.05); expect(t - t0).toBeLessThan(TAKEDOWN_IMMUNE_S + 0.1); expect(canBePunched(v)).toBe(true);
    // Enchaînement : un coup de poing puis, pendant le recul, une prise ; la prise efface le recul
    expect(punchPed(v, 1, 0, false)).toBe(true); expect(canBePunched(v)).toBe(false); expect(canBeTaken(v)).toBe(true);
    expect(takedownPed(v, 1, 0)).toBe(true); expect(v.stagger).toBe(0); expect(v.down).toBe(TAKEDOWN_DOWN_S);
  });
  it('fenêtres au sol partagées avec le serveur : takedownUpS et knockUpS donnent le relevé simulé à 0,25 s près', () => {
    // Prise : la cible retombe, glisse et reste TAKEDOWN_DOWN_S au sol ; le serveur refuse coups et prises jusque-là (+ 200 ms), pas plus
    const v = makeBody(makeWalker(60, -40, Math.PI)); takedownPed(v, 1, 0);
    let t = 0; while (v.down > 0 && t < 30) { stepBody(v, DT); t += DT; }
    expect(Math.abs(t - takedownUpS())).toBeLessThan(0.25); expect(takedownUpS()).toBeGreaterThan(TAKEDOWN_DOWN_S); expect(takedownUpS()).toBeLessThan(TAKEDOWN_DOWN_S + 0.8);
    expect(v.st.x - 60).toBeGreaterThan(0.75); expect(v.st.x - 60).toBeLessThan(1.0);   // elle a glissé ≈ 0,9 m (les deux corps ne s'imbriquent pas)
    const a = makeBody(makeWalker(58.9, -40, 0)); takedownSelf(a, 1, 0); t = 0; while (a.lunge > 0) { stepBody(a, DT); t += DT; }
    expect(a.st.x - 58.9).toBeGreaterThan(0.06); expect(a.st.x - 58.9).toBeLessThan(0.16);   // lui ≈ 0,1 m : bassins à ≈ 1,9 m
    // Renversement (voiture lente, voiture rapide, coup en sprint = 5,5 m/s) : même règle
    for (const sp of [5.5, 12, 30]) {
      const k = makeBody(makeWalker(60, -40, 0)); knockPed(k, sp, 0); let tk = 0; while (k.down > 0 && tk < 30) { stepBody(k, DT); tk += DT; }
      expect(Math.abs(tk - knockUpS(sp))).toBeLessThan(0.25);
    }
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
    expect(surfaceAt(0, 40)).toBe('island'); expect(surfaceAt(70, 50)).toBe('block'); expect(surfaceAt(-38, 0)).toBe('road'); expect(surfaceAt(-60, 168)).toBe('walk'); expect(surfaceAt(0, 168)).toBe('road');
    // Moitié est piétonne (2024) : esplanade du terre-plein à la terrasse des Tuileries ; accès nord (rue de Rivoli), rue Royale et pont encore ouverts
    for (const [x, y] of [[38, 0], [38, -55], [95, 0], [60, -138], [25, 100], [90, 120]]) expect(surfaceAt(x, y)).toBe('plaza');
    for (const [x, y] of [[60, 150], [0, 100], [0, -120], [-38, -100], [-97, 0], [-70, 0]]) expect(surfaceAt(x, y)).toBe('road');
    expect(PLAZA.every(([x]) => x >= 14)).toBe(true);
  });
  it('voitures garées, points d\'apparition et pièces : hors des files, hors des obstacles, dans les limites', () => {
    for (const [x, y] of CAR_SPAWNS) { expect(surfaceAt(x, y)).toBe('road'); expect(clear(x, y, 1.5)).toBe(true); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(4.5); }
    for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(clear(x, y, 0.6)).toBe(true); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(3); }
    expect(COINS.length).toBe(14);
    for (const [x, y] of COINS) { expect(clear(x, y, 1.2)).toBe(true); expect(Math.abs(x)).toBeLessThan(WORLD.halfW - 2); expect(Math.abs(y)).toBeLessThan(WORLD.halfH - 2); for (const l of LANES) expect(laneDist(l, x, y)).toBeGreaterThan(2.5); }
  });
  it('zones de promenade hors chaussée ; mobilier fixe et feux hors des files ; ligne de départ sur l\'esplanade', () => {
    for (const [x0, x1, y0, y1] of PED_ZONES) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2]]) expect(surfaceAt(x, y)).not.toBe('road');
    for (const s of STATICS) for (const l of LANES) expect(laneDist(l, s.x, s.y)).toBeGreaterThan(s.kind === 'circle' ? s.r + 1.6 : 2);
    const sig = makeProps().filter(p => p.kind === 1); expect(sig.length).toBeGreaterThanOrEqual(6);
    for (const p of sig) for (const l of LANES) expect(laneDist(l, p.x, p.y)).toBeGreaterThan(3);
    for (let x = START_LINE.x0 + 1; x < START_LINE.x1 - 1; x += 2) expect(surfaceAt(x, 0)).toBe('plaza');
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
    for (const p of makeProps()) check(p.kind === 2 ? 'cône' : p.kind ? 'feu' : 'potelet', ring(p.x, p.y, p.r), p.x, p.y, p.r, p.r);
    expect(bad).toEqual([]);
    for (const [x, y] of [...EDGE_LAMPS, ...BENCHES, ...KIOSKS]) expect(surfaceAt(x, y)).not.toBe('road');
    expect(EDGE_LAMPS.length).toBeGreaterThan(170);
  });
  it('potelets sur le contour réel du terre-plein ; feux sur une bordure, loin des voitures garées', () => {
    const edgeDist = (x: number, y: number) => Math.min(...OSM_ISLAND.map((a, i) => { const b = OSM_ISLAND[(i + 1) % OSM_ISLAND.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); }));
    const props = makeProps(), bol = props.filter(p => p.kind === 0), sig = props.filter(p => p.kind === 1);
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
