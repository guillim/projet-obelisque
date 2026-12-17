// Circulation automatique : voitures sur rails, sur les chaussées réelles de la moitié ouest (voir LANES). Elles ralentissent
// dans les virages, derrière un obstacle (autre voiture automatique, voiture de joueur, piéton) et repartent ensuite.
import { makeCar, type CarState } from './car';
import { laneLength, lanePoint, LANES } from './world';

export interface AiCar { lane: number; s: number; v: number; cruise: number; st: CarState; blocked: number }
export interface Obstacle { x: number; y: number }

export function makeTraffic(n: number): AiCar[] {
  // Voitures réparties au prorata de la longueur des boucles, à intervalles réguliers sur chacune
  const out: AiCar[] = [], p = { x: 0, y: 0, h: 0, v: 0 }, total = LANES.reduce((a, l) => a + laneLength(l), 0);
  const per = LANES.map(l => Math.floor(n * laneLength(l) / total));
  for (let k = 0; per.reduce((a, b) => a + b, 0) < n; k++) per[k % per.length]++;
  let i = 0;
  per.forEach((m, lane) => {
    const L = laneLength(LANES[lane]);
    for (let k = 0; k < m; k++, i++) {
      const s = (k + 0.5 * lane) / m * L;
      lanePoint(LANES[lane], s, p);
      out.push({ lane, s, v: Math.min(9, p.v), cruise: 9.5 + ((i * 37) % 10) * 0.35, st: makeCar(p.x, p.y, p.h), blocked: 0 });
    }
  });
  return out;
}

const tmp = { x: 0, y: 0, h: 0, v: 0 };

export function stepTraffic(cars: AiCar[], obstacles: readonly Obstacle[], dt: number): void {
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], lane = LANES[c.lane], L = laneLength(lane);
    // Distance libre devant : voiture automatique qui précède sur la même voie…
    let gap = 1e9;
    for (let j = 0; j < cars.length; j++) {
      if (j === i || cars[j].lane !== c.lane) continue;
      const d = ((cars[j].s - c.s) % L + L) % L; if (d < gap) gap = d;
    }
    // … ou obstacle dans le couloir devant le capot
    const fx = Math.cos(c.st.h), fy = Math.sin(c.st.h); let byObstacle = false;
    for (let k = 0; k < obstacles.length; k++) {
      const dx = obstacles[k].x - c.st.x, dy = obstacles[k].y - c.st.y;
      const ahead = dx * fx + dy * fy, side = Math.abs(-dx * fy + dy * fx);
      if (ahead > 0.5 && ahead < 26 && side < 2.3 + ahead * 0.06 && ahead < gap) { gap = ahead; byObstacle = true; }
    }
    lanePoint(lane, c.s, tmp);
    const target = gap < 8 ? 0 : Math.min(c.cruise, tmp.v, (gap - 8) * 0.9);
    c.v += Math.max(-14 * dt, Math.min(4 * dt, target - c.v));
    if (c.v < 0) c.v = 0;
    c.blocked = byObstacle && c.v < 0.5 ? c.blocked + dt : 0;   // secondes passées à l'arrêt derrière un joueur
    c.s = (c.s + c.v * dt) % L;
    lanePoint(lane, c.s, tmp);
    c.st.vx = Math.cos(tmp.h) * c.v; c.st.vy = Math.sin(tmp.h) * c.v; c.st.vf = c.v;
    c.st.x = tmp.x; c.st.y = tmp.y; c.st.h = tmp.h;
  }
}
