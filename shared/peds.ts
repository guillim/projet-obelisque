// Piétons d'ambiance : promeneurs qui flânent sur le terre-plein et les trottoirs, et s'écartent des joueurs.
import { makeWalker, stepWalker, type WalkerState } from './walker';
import { ISLAND, WORLD } from './world';

export interface Ped { st: WalkerState; tx: number; ty: number; zone: number; speed: number; wait: number; phase: number; amp: number }
// Zones de promenade [xmin, xmax, ymin, ymax] : terre-plein, trottoirs nord et sud, trottoirs est et ouest.
const ZONES: [number, number, number, number][] = [
  [-ISLAND.hw + 3, ISLAND.hw - 3, -ISLAND.hh + 12, ISLAND.hh - 12],
  [-150, 150, 93.5, WORLD.halfH - 2], [-150, 150, -WORLD.halfH + 2, -93.5],
  [168.5, WORLD.halfW - 2, -80, 80], [-WORLD.halfW + 2, -168.5, -80, 80],
];
const WEIGHTS = [0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 4];
const CFG = { speed: 1, accel: 7 }, NO_CARS: never[] = [];
function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function makePeds(n: number, seed = 77): Ped[] {
  const r = rnd(seed), out: Ped[] = [];
  for (let i = 0; i < n; i++) {
    const zone = WEIGHTS[i % WEIGHTS.length], z = ZONES[zone];
    const p: Ped = { st: makeWalker(z[0] + r() * (z[1] - z[0]), z[2] + r() * (z[3] - z[2]), r() * 6), tx: 0, ty: 0, zone, speed: 1.1 + r() * 0.6, wait: r() * 3, phase: r() * 6, amp: 0 };
    p.tx = z[0] + r() * (z[1] - z[0]); p.ty = z[2] + r() * (z[3] - z[2]); out.push(p);
  }
  return out;
}

let seedCounter = 1;
export function stepPeds(peds: Ped[], avoid: readonly { x: number; y: number; fast: boolean }[], dt: number): void {
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i], s = p.st, z = ZONES[p.zone];
    let dx = p.tx - s.x, dy = p.ty - s.y; const d = Math.hypot(dx, dy);
    let speed = p.speed;
    if (p.wait > 0) { p.wait -= dt; dx = dy = 0; }
    else if (d < 0.8) {
      // Arrivé : petite pause, puis nouvelle destination dans la même zone
      seedCounter = (seedCounter * 1103515245 + 12345 + i) >>> 0; const a = (seedCounter & 0xffff) / 65536, b = ((seedCounter >>> 16) & 0xffff) / 65536;
      p.tx = z[0] + a * (z[1] - z[0]); p.ty = z[2] + b * (z[3] - z[2]); p.wait = a * 2.5; dx = dy = 0;
    } else { dx /= d; dy /= d; }
    // S'écarte des joueurs ; presse le pas devant une voiture
    for (let k = 0; k < avoid.length; k++) {
      const ax = s.x - avoid[k].x, ay = s.y - avoid[k].y, ad = Math.hypot(ax, ay), reach = avoid[k].fast ? 9 : 2.2;
      if (ad < reach && ad > 0.01) { const w = (1 - ad / reach) * (avoid[k].fast ? 3 : 1.6); dx += ax / ad * w; dy += ay / ad * w; if (avoid[k].fast) speed = 3.6; p.wait = 0; }
    }
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    CFG.speed = speed;
    stepWalker(s, dx, dy, CFG, NO_CARS, dt);
    // Reste dans sa zone (ne descend pas sur la chaussée)
    if (s.x < z[0]) s.x = z[0]; if (s.x > z[1]) s.x = z[1]; if (s.y < z[2]) s.y = z[2]; if (s.y > z[3]) s.y = z[3];
    const v = Math.hypot(s.vx, s.vy); p.phase += v * dt * 2.9; p.amp = Math.min(1, v / 2.2);
  }
}
