// Circulation automatique : voitures sur rails le long des voies réelles de la moitié ouest (LANES). Elles ralentissent derrière
// un obstacle (autre voiture automatique, voiture de joueur, piéton) et repartent ensuite. Les voies ne se croisent jamais et
// restent à plus de 3,5 m l'une de l'autre (test), donc deux voitures de voies différentes ne se touchent pas.
import { makeCar, type CarState } from './car';
import { laneLength, lanePoint, LANES } from './world';

export interface AiCar { lane: number; s: number; v: number; cruise: number; st: CarState; blocked: number }
export interface Obstacle { x: number; y: number }

export function makeTraffic(n: number): AiCar[] {
  const out: AiCar[] = [], p = { x: 0, y: 0, h: 0 };
  for (let i = 0; i < n; i++) {
    const lane = i % LANES.length, L = laneLength(LANES[lane]);
    const s = ((Math.floor(i / LANES.length) + 0.5 * lane) / Math.ceil(n / LANES.length)) * L + 40;
    lanePoint(LANES[lane], s, p);
    out.push({ lane, s, v: 9, cruise: 9.5 + ((i * 37) % 10) * 0.35, st: makeCar(p.x, p.y, p.h), blocked: 0 });
  }
  return out;
}

const tmp = { x: 0, y: 0, h: 0 };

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
    const target = gap < 7 ? 0 : Math.min(c.cruise, (gap - 7) * 0.9);
    c.v += Math.max(-14 * dt, Math.min(4 * dt, target - c.v));
    if (c.v < 0) c.v = 0;
    c.blocked = byObstacle && c.v < 0.5 ? c.blocked + dt : 0;   // secondes passées à l'arrêt derrière un joueur
    c.s = (c.s + c.v * dt) % L;
    lanePoint(lane, c.s, tmp);
    c.st.vx = Math.cos(tmp.h) * c.v; c.st.vy = Math.sin(tmp.h) * c.v; c.st.vf = c.v;
    c.st.x = tmp.x; c.st.y = tmp.y; c.st.h = tmp.h;
  }
}
