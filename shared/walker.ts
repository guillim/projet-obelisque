// Personnage à pied : cercle 2D, déplacement direct, collisions avec le décor et les voitures.
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, type CarState } from './car';
import { STATICS, WORLD } from './world';

export interface WalkerConfig { speed: number; accel: number }
export const DEFAULT_WALKER: WalkerConfig = { speed: 6.2, accel: 34 };
export const WALKER_RANGES: Record<keyof WalkerConfig, [number, number, number]> = { speed: [2, 12, 0.2], accel: [8, 80, 2] };

export interface WalkerState { x: number; y: number; h: number; vx: number; vy: number }
export const WALKER_R = 0.42;

export function makeWalker(x: number, y: number, h: number): WalkerState { return { x, y, h, vx: 0, vy: 0 }; }

function pushFromCircle(s: WalkerState, cx: number, cy: number, r: number): void {
  const dx = s.x - cx, dy = s.y - cy, rr = r + WALKER_R, d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr) return;
  const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
  s.x += nx * (rr - d); s.y += ny * (rr - d);
  const vn = s.vx * nx + s.vy * ny; if (vn < 0) { s.vx -= vn * nx; s.vy -= vn * ny; }
}

// Repousse le personnage hors du décor fixe (fontaines, kiosques, murs, socles) ; partagé avec le recul d'un coup de poing et la glissade au sol.
export function collideStatics(s: WalkerState): void {
  for (let i = 0; i < STATICS.length; i++) {
    const sh = STATICS[i];
    if (sh.kind === 'circle') pushFromCircle(s, sh.x, sh.y, sh.r);
    else {
      const cx = Math.max(sh.x - sh.hw, Math.min(s.x, sh.x + sh.hw)), cy = Math.max(sh.y - sh.hh, Math.min(s.y, sh.y + sh.hh));
      if (cx === s.x && cy === s.y) {       // à l'intérieur : sortir par le côté le plus proche
        const ex = sh.hw - Math.abs(s.x - sh.x), ey = sh.hh - Math.abs(s.y - sh.y);
        if (ex < ey) s.x = sh.x + (Math.sign(s.x - sh.x) || 1) * (sh.hw + WALKER_R); else s.y = sh.y + (Math.sign(s.y - sh.y) || 1) * (sh.hh + WALKER_R);
      } else pushFromCircle(s, cx, cy, 0);
    }
  }
}
// Garde le personnage dans la place.
export function clampWorld(s: WalkerState): void {
  const mxw = WORLD.halfW - WALKER_R, myw = WORLD.halfH - WALKER_R;
  if (s.x > mxw) { s.x = mxw; s.vx = Math.min(0, s.vx); } if (s.x < -mxw) { s.x = -mxw; s.vx = Math.max(0, s.vx); }
  if (s.y > myw) { s.y = myw; s.vy = Math.min(0, s.vy); } if (s.y < -myw) { s.y = -myw; s.vy = Math.max(0, s.vy); }
}

// (mx, my) : direction voulue dans le repère monde, norme ≤ 1.
export function stepWalker(s: WalkerState, mx: number, my: number, c: WalkerConfig, cars: readonly CarState[], dt: number): void {
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  const tx = mx * c.speed, ty = my * c.speed;
  let ax = tx - s.vx, ay = ty - s.vy; const al = Math.hypot(ax, ay), maxA = c.accel * dt;
  if (al > maxA) { ax *= maxA / al; ay *= maxA / al; }
  s.vx += ax; s.vy += ay;
  s.x += s.vx * dt; s.y += s.vy * dt;
  const sp = Math.hypot(s.vx, s.vy);
  if (sp > 0.4) {
    let d = Math.atan2(s.vy, s.vx) - s.h; d = Math.atan2(Math.sin(d), Math.cos(d));
    s.h += d * Math.min(1, 14 * dt);
  }
  collideStatics(s);
  for (let i = 0; i < cars.length; i++) {
    const k = cars[i], cx = Math.cos(k.h), cy = Math.sin(k.h);
    for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) pushFromCircle(s, k.x + cx * o, k.y + cy * o, CAR_CIRCLE_R - 0.05);
  }
  clampWorld(s);
}
