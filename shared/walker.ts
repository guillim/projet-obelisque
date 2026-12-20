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

// (mx, my) : direction voulue dans le repère monde, norme ≤ 1.
const CAR_FAR = CAR_CIRCLE_OFF + CAR_CIRCLE_R + WALKER_R + 0.2;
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
    const k = cars[i];
    if (Math.abs(s.x - k.x) > CAR_FAR || Math.abs(s.y - k.y) > CAR_FAR) continue;      // hors de portée des trois cercles
    const cx = Math.cos(k.h), cy = Math.sin(k.h);
    pushFromCircle(s, k.x + cx * CAR_CIRCLE_OFF, k.y + cy * CAR_CIRCLE_OFF, CAR_CIRCLE_R - 0.05);
    pushFromCircle(s, k.x, k.y, CAR_CIRCLE_R - 0.05);
    pushFromCircle(s, k.x - cx * CAR_CIRCLE_OFF, k.y - cy * CAR_CIRCLE_OFF, CAR_CIRCLE_R - 0.05);
  }
  const mxw = WORLD.halfW - WALKER_R, myw = WORLD.halfH - WALKER_R;
  if (s.x > mxw) { s.x = mxw; s.vx = Math.min(0, s.vx); } if (s.x < -mxw) { s.x = -mxw; s.vx = Math.max(0, s.vx); }
  if (s.y > myw) { s.y = myw; s.vy = Math.min(0, s.vy); } if (s.y < -myw) { s.y = -myw; s.vy = Math.max(0, s.vy); }
}

// Repousse un corps hors du décor fixe (monuments, bancs, kiosques…) et annule sa vitesse vers l'obstacle.
// Utilisé aussi par les corps renversés ou plaqués qui glissent au sol : rien ne traverse le décor.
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

// Vrai si un élément fixe du décor coupe le segment (x0, y0) → (x1, y1) : on ne frappe pas quelqu'un à travers un obstacle.
export function sightBlocked(x0: number, y0: number, x1: number, y1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-9;
  for (let i = 0; i < STATICS.length; i++) {
    const sh = STATICS[i];
    if (sh.kind === 'circle') { const t = Math.max(0, Math.min(1, ((sh.x - x0) * dx + (sh.y - y0) * dy) / l2)); if (Math.hypot(x0 + dx * t - sh.x, y0 + dy * t - sh.y) < sh.r) return true; }
    else {   // rectangle : intersection par tranches
      let a = 0, b = 1;
      for (const [p, d, c, hw] of [[x0, dx, sh.x, sh.hw], [y0, dy, sh.y, sh.hh]]) {
        if (Math.abs(d) < 1e-9) { if (Math.abs(p - c) > hw) { a = 2; break; } continue; }
        const t1 = (c - hw - p) / d, t2 = (c + hw - p) / d; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2));
      }
      if (a <= b) return true;
    }
  }
  return false;
}
