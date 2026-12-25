// T21 : prendre n'importe quelle voiture, y compris de la circulation.
import { describe, expect, it } from 'vitest';
import { aiTakeable, makeTraffic, PERSON_CLEAR, PERSON_STOP, replaceDelay, restoreAi, retireAi, stepTraffic } from '@shared/traffic';
import { laneLength, lanePoint, LANES , LANE_END, WORLD, abscisseApres } from '@shared/world';
import { CAR_SLOTS, CAR_SPAWNS, pickSpare, spareHidden } from '@shared/proto';

const DT = 1 / 60;
// Une voiture de la boucle 0, lancée à sa vitesse de croisière
function oneCar() {
  const cars = makeTraffic(2).filter(c => c.lane === 0), c = cars[0];
  restoreAi(cars, 0, abscisseApres(0, 50));   // en ligne droite, rue Royale
  for (let i = 0; i < 120; i++) stepTraffic(cars, [], DT);
  return { cars, c };
}
// Point à d mètres devant sur la voie, décalé de off mètres sur le côté
function ahead(c: { s: number; lane: number }, d: number, off = 0) {
  const p = { x: 0, y: 0, h: 0, v: 0 }; lanePoint(LANES[c.lane], c.s + d, p);
  return { x: p.x - Math.sin(p.h) * off, y: p.y + Math.cos(p.h) * off };
}

describe('circulation : personnes sur la trajectoire (T21)', () => {
  it("s'arrête devant une personne debout sur sa voie, sans la toucher, et reste arrêtée tant qu'elle est contre la voiture", () => {
    const { cars, c } = oneCar();
    expect(c.v).toBeGreaterThan(5);
    const who = ahead(c, 22);
    for (let i = 0; i < 300; i++) stepTraffic(cars, [], DT, [who]);
    expect(c.v).toBeLessThan(0.1);
    const d = Math.hypot(who.x - c.st.x, who.y - c.st.y);
    expect(d).toBeGreaterThan(PERSON_STOP - 0.6); expect(d).toBeLessThan(PERSON_STOP + 0.8);   // pare-chocs à ~2,5 m
    // la personne vient à la portière : la voiture ne repart pas, et elle est alors prenable
    const door = { x: c.st.x - Math.sin(c.st.h) * 2, y: c.st.y + Math.cos(c.st.h) * 2 };
    for (let i = 0; i < 240; i++) stepTraffic(cars, [], DT, [door]);
    expect(c.v).toBeLessThan(0.1);
    expect(aiTakeable(c, door.x, door.y)).toBe(true);
    expect(aiTakeable(c, door.x + 6, door.y)).toBe(false);
    // elle s'en va : la voiture repart
    for (let i = 0; i < 300; i++) stepTraffic(cars, [], DT, []);
    expect(c.v).toBeGreaterThan(3);
    expect(aiTakeable(c, c.st.x, c.st.y)).toBe(false);   // en marche : pas prenable
  });
  it("ne s'arrête pas pour quelqu'un à côté de sa voie", () => {
    const { cars, c } = oneCar(), v0 = c.v;
    const s0 = c.s;
    for (let i = 0; i < 120; i++) { const side = ahead(c, 10, PERSON_CLEAR + 1.2); stepTraffic(cars, [], DT, [side]); }
    expect(c.v).toBeGreaterThan(Math.min(v0, 5) - 0.5);
    expect((c.s - s0 + laneLength(LANES[0])) % laneLength(LANES[0])).toBeGreaterThan(10);
  });
  it('freine aussi pour une personne dans un virage (couloir le long de la voie)', () => {
    // un point où la voie tourne nettement : cap différent de plus de 0,6 rad 15 m plus loin
    const cars = makeTraffic(2).filter(c => c.lane === 0), c = cars[0], L = laneLength(LANES[0]), p = { x: 0, y: 0, h: 0, v: 0 }, q = { x: 0, y: 0, h: 0, v: 0 };
    let s = 0; for (; s < L; s += 2) { lanePoint(LANES[0], s, p); lanePoint(LANES[0], s + 15, q); if (Math.abs(Math.atan2(Math.sin(q.h - p.h), Math.cos(q.h - p.h))) > 0.6) break; }
    c.s = s; c.v = Math.min(c.cruise, p.v); stepTraffic(cars, [], DT);
    const who = ahead(c, 16);
    for (let i = 0; i < 300; i++) stepTraffic(cars, [], DT, [who]);
    expect(c.v).toBeLessThan(0.1); expect(Math.hypot(who.x - c.st.x, who.y - c.st.y)).toBeGreaterThan(3.5);
  });
});

describe('voiture prise et remplaçante (T21)', () => {
  it("une remplaçante revient par la rue Royale après 30 à 60 s, seulement si personne n'est à côté", () => {
    const cars = makeTraffic(12), k = 3, delay = replaceDelay(k, 0);
    expect(delay).toBeGreaterThanOrEqual(30); expect(delay).toBeLessThanOrEqual(60);
    retireAi(cars, k, delay);
    expect(cars[k].gone).toBe(delay); expect(Math.abs(cars[k].st.y)).toBeGreaterThan(1000);
    for (let i = 0; i < 60 * (delay - 1); i++) stepTraffic(cars, [], DT);
    expect(cars[k].gone).toBeGreaterThan(0);
    // quelqu'un se tient au fond de la rue Royale : elle attend
    const watcher = { x: -15, y: WORLD.halfH + LANE_END - 20 };
    for (let i = 0; i < 60 * 3; i++) stepTraffic(cars, [], DT, [watcher]);
    expect(cars[k].gone).toBeGreaterThan(0);
    // (elle attend aussi que sa place au fond de la rue soit libre de toute autre voiture)
    for (let i = 0; i < 60 * 30 && cars[k].gone > 0; i++) stepTraffic(cars, [], DT);
    expect(cars[k].gone).toBe(0); expect(cars[k].gen).toBe(1);
    expect(cars[k].st.y).toBeGreaterThan(150);   // rue Royale, au-delà de la place
    expect(cars.filter(c => c.gone === 0).length).toBe(12);
    // elle roule ensuite normalement
    for (let i = 0; i < 60 * 10; i++) stepTraffic(cars, [], DT);
    expect(cars[k].v).toBeGreaterThan(0.5);
  });
  it('places de réserve : une cachée d\'abord, sinon la plus éloignée de tous (> 40 m), sinon aucune', () => {
    const cars = CAR_SLOTS.map(([x, y]) => ({ x, y, owner: -1 }));
    expect(cars.length).toBe(CAR_SPAWNS.length + 4);
    expect(pickSpare(cars, [])).toBe(CAR_SPAWNS.length);
    for (let j = CAR_SPAWNS.length; j < cars.length; j++) Object.assign(cars[j], { x: -40, y: 10 * j });
    expect(spareHidden(cars[CAR_SPAWNS.length].y)).toBe(false);
    expect(pickSpare(cars, [{ x: -40, y: -20 }])).toBe(cars.length - 1);
    cars[cars.length - 1].owner = 3;
    expect(pickSpare(cars, [{ x: -40, y: 60 }])).toBe(-1);
  });
});

import { CAR_CIRCLE_R, carVsProps, collideCars, DEFAULT_CAR, IDLE_INPUT, makeCar, stepCar } from '@shared/car';
import { laneDist, makeProps } from '@shared/world';

describe('mobilier contre toutes les voitures (T21, relecture D-3)', () => {
  // Un potelet isolé, une voiture libre posée devant, une voiture conduite qui la pousse par derrière à vitesse donnée
  function shove(speed: number, steps = 240) {
    const props = makeProps(), q = props.find(p => p.kind === 0)!;
    const solo = [{ ...q }], knocked: number[] = [];
    const free = makeCar(q.x - 3.4, q.y, 0), pusher = makeCar(q.x - 8.2, q.y, 0);
    pusher.vx = pusher.vf = speed; let minGap = 1e9;
    for (let i = 0; i < steps; i++) {
      stepCar(pusher, { steer: 0, throttle: speed > 5 ? 1 : 0.25, brake: 0, handbrake: false }, DEFAULT_CAR, DT);
      stepCar(free, IDLE_INPUT, DEFAULT_CAR, DT);
      collideCars(pusher, free, DEFAULT_CAR);
      carVsProps(free, DEFAULT_CAR, solo, k => { knocked.push(k); solo[k].down = true; });
      carVsProps(pusher, DEFAULT_CAR, solo, k => { knocked.push(k); solo[k].down = true; });
      // distance du potelet au cercle avant de la voiture libre (rayon CAR_CIRCLE_R)
      if (!solo[0].down) minGap = Math.min(minGap, Math.hypot(free.x + Math.cos(free.h) * 1.25 - q.x, free.y + Math.sin(free.h) * 1.25 - q.y) - CAR_CIRCLE_R - q.r);
    }
    return { knocked, minGap, free, q };
  }
  it('une voiture libre poussée lentement contre un potelet est arrêtée par lui (elle ne le traverse pas)', () => {
    const r = shove(3);
    expect(r.knocked.length).toBe(0);
    expect(r.minGap).toBeGreaterThan(-0.12);
    expect(r.free.x).toBeLessThan(r.q.x);
  });
  it('poussée fort, elle couche le potelet au passage', () => {
    const r = shove(12, 120);
    expect(r.knocked).toEqual([0]);
  });
  it('les voitures automatiques, sur rails, ne rencontrent jamais un objet debout (aucun sur leur passage)', () => {
    for (const p of makeProps()) for (const l of LANES) expect(laneDist(l, p.x, p.y)).toBeGreaterThan(CAR_CIRCLE_R + p.r + 0.1);
  });
});
