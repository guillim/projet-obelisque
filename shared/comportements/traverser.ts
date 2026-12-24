// But « traverser au passage piéton » (T51) : aux passages qui relient deux zones piétonnes, quand aucune voiture n'approche ; il attend
// au bord du trottoir, puis presse le pas, et s'arrête devant toute voiture.
import * as det from '../maths';
import { PARIS_CROSSINGS } from '../marks-data';
import { collideStatics, makeWalker } from '../walker';
import { PED_ZONES, surfaceAt } from '../world';
import { zoneAt } from '../peds';
import { type But, type Debut, GAP, K_NONE, MEET, type Mover, type Pas, P_GO, P_WALK, rnd } from './etat';
import { drop } from './trottoir';
import { marcheLibre } from './voie';

/** Un passage piéton : points d'attente A et B sur les deux trottoirs (zones piétonnes za et zb). */
export interface Cross { ax: number; ay: number; bx: number; by: number; cx: number; cy: number; len: number; za: number; zb: number }

export const K_CROSS = 1;
const CLEAR_T = 1.2;                       // s : la voie doit rester libre aussi longtemps avant de s'engager
const WAIT_MAX = 45;                       // s : après quoi il renonce à traverser
const SEE = 8, SEE_V = 0.8, ON_ROAD = 3;   // m : une voiture à moins de SEE + SEE_V × sa vitesse du passage arrête ; sur la ligne même (ON_ROAD)
const HOLD_MAX = 6;                        // s arrêté en pleine traversée devant une voiture : il renonce et regagne le trottoir le plus proche

/** Passages dont les deux extrémités touchent une zone piétonne et dont le tracé ne rencontre aucun objet fixe. */
export const PEDX: Cross[] = (() => {
  const out: Cross[] = [], w = makeWalker(0, 0, 0);
  for (const poly of PARIS_CROSSINGS) {
    let best = 1e9, ang = 0, um = 0, vm = 0, du = 0, dv = 0;
    for (let k = 0; k < 60; k++) {
      const a = k * Math.PI / 60, c = det.cos(a), s = det.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
      for (const [x, y] of poly) { const u = x * c + y * s, v = -x * s + y * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      if ((u1 - u0) * (v1 - v0) < best) { best = (u1 - u0) * (v1 - v0); ang = a; um = (u0 + u1) / 2; vm = (v0 + v1) / 2; du = u1 - u0; dv = v1 - v0; }
    }
    const a = du >= dv ? ang : ang + Math.PI / 2, len = Math.max(du, dv), c = det.cos(ang), s = det.sin(ang);
    const cx = c * um - s * vm, cy = s * um + c * vm, ux = det.cos(a), uy = det.sin(a);
    const end = (sg: number) => { for (let e = 0.6; e < 14; e += 0.4) { const x = cx + sg * ux * (len / 2 + e), y = cy + sg * uy * (len / 2 + e); if (zoneAt(x, y) >= 0 && surfaceAt(x, y) !== 'road') return [x, y, zoneAt(x, y)]; } return null; };
    const A = end(-1), B = end(1); if (!A || !B || A[2] === B[2]) continue;
    let free = true;
    for (let t = 0; t <= 1 && free; t += 0.04) { w.x = A[0] + (B[0] - A[0]) * t; w.y = A[1] + (B[1] - A[1]) * t; const x = w.x, y = w.y; collideStatics(w); if (det.hypot(w.x - x, w.y - y) > 0.02) free = false; }
    let road = 0; for (let t = 0.1; t < 1; t += 0.2) if (surfaceAt(cx + ux * len * (t - 0.5), cy + uy * len * (t - 0.5)) === 'road') road++;
    if (free && road >= 3) out.push({ ax: A[0], ay: A[1], bx: B[0], by: B[1], cx, cy, len: det.hypot(B[0] - A[0], B[1] - A[1]), za: A[2], zb: B[2] });
  }
  return out;
})();

/** La voie est libre pour traverser : aucune voiture sur la ligne du passage, aucune en approche. */
function voieLibre(e: Cross, movers: Mover[]): boolean {
  for (let k = 0; k < movers.length; k++) {
    const m = movers[k], d = det.hypot(m.x - e.cx, m.y - e.cy);
    if (d < e.len / 2 + ON_ROAD || (m.v > 0.8 && d < e.len / 2 + SEE + SEE_V * m.v)) return false;
  }
  return true;
}

/** Le passage le plus proche de sa zone (avec un peu de hasard) ; aucun : il essaie autre chose. */
function debut({ g, peds, i, props }: Debut): boolean {
  const p = peds[i], s = p.st;
  let b = -1, bd = 1e9;
  for (let k = 0; k < PEDX.length; k++) { const e = PEDX[k]; if (e.za !== p.zone && e.zb !== p.zone) continue; const d = det.hypot((e.za === p.zone ? e.ax : e.bx) - s.x, (e.za === p.zone ? e.ay : e.by) - s.y) + rnd(g) * 25; if (d < bd) { bd = d; b = k; } }
  if (b < 0) return false;
  const e = PEDX[b], fromA = e.za === p.zone;
  if (!marcheLibre(s.x, s.y, fromA ? e.ax : e.bx, fromA ? e.ay : e.by, props, PED_ZONES[p.zone])) return false;
  g.kind[i] = K_CROSS; g.ph[i] = P_WALK; g.cr[i] = b; g.t[i] = 0; g.stuck[i] = 0; g.clear[i] = 0;
  g.x[i] = fromA ? e.ax : e.bx; g.y[i] = fromA ? e.ay : e.by; g.ex[i] = fromA ? e.bx : e.ax; g.ey[i] = fromA ? e.by : e.ay; g.ez[i] = fromA ? e.zb : e.za;
  return true;
}
/** Au bord : il attend que la voie soit libre. */
function attente({ g, i, p, movers, dt }: Pas): boolean {
  const e = PEDX[g.cr[i]];
  g.t[i] += dt; g.clear[i] = voieLibre(e, movers) ? g.clear[i] + dt : 0;
  if (g.clear[i] >= CLEAR_T && g.t[i] > 1.5) { g.ph[i] = P_GO; g.stuck[i] = 0; g.hold[i] = 0; }
  else if (g.t[i] > WAIT_MAX) { drop(g, i, p, 15); return false; }
  return true;
}
/** Sur la chaussée : jamais à travers une voiture, il s'arrête devant elle. */
function aller({ g, i, p, movers, dt, dx, dy, d }: Pas): number {
  const s = p.st;
  if (d < MEET) { p.zone = g.ez[i]; p.tx = g.ex[i]; p.ty = g.ey[i]; p.wait = 0.5 + rnd(g) * 2; g.kind[i] = K_NONE; g.cd[i] = 10 + rnd(g) * 20; g.crossed++; return -1; }
  const ux = dx / d, uy = dy / d;
  let hold = false;
  for (let k = 0; k < movers.length && !hold; k++) { const m = movers[k], rx = m.x - s.x, ry = m.y - s.y, ah = rx * ux + ry * uy; if (ah > -1 && det.hypot(rx, ry) < GAP + (ah > 0 ? 1.2 : 0)) hold = true; }
  if (hold) { if ((g.hold[i] += dt) > HOLD_MAX) { drop(g, i, p, 12); return -1; } return 1; }
  g.hold[i] = 0; return 0;
}

export const TRAVERSER: But = {
  kind: K_CROSS,
  // 40 % des tirages
  quand: u => u < 0.4,
  debut,
  arrive: (g, i) => { g.t[i] = 0; },
  attente,
  aller,
  cap: (g, i, s) => det.atan2(g.ey[i] - s.y, g.ex[i] - s.x),
  garde: (g, i) => g.ph[i] !== P_GO,
};
