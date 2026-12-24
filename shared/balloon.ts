// Ballon cœur gonflé à l'hélium (T25) : on l'attrape à pied, il soulève doucement jusqu'à une dizaine de mètres, on dérive
// au joystick à l'allure de la marche, puis on redescend tout seul, lentement, et l'on se pose sur ses pieds ; le ballon
// s'envole alors et un autre reparaît à son poteau une minute plus tard.
// La simulation reste plane : la hauteur est un champ à part (Flight.alt), ajouté à la hauteur du corps au rendu et relayée
// dans les instantanés. Mêmes règles pour tous : joueur, autres joueurs, et promeneurs (rarement, par jeu).
// Un coup (poing, pied, voiture) ne porte que près du sol (alt < BAL_REACH_Z) ; il fait lâcher le ballon : la hauteur
// restante (≤ 1,2 m) devient une petite chute du corps (peds.ts, stepFlightBody), sans dommage.
// Rien ne se traverse en vol : chaque objet du décor a une hauteur (world.ts, SOLIDS) ; plus bas que son sommet, on s'y
// heurte comme au sol ; au-dessus, on ne peut pas redescendre à travers (plancher) et l'on glisse doucement hors de son
// aplomb. Aucun saut : le déplacement par pas reste celui de la dérive plus une glissade lente.
import * as det from './maths';
import type { WalkerState } from './walker';
import { WALKER_R } from './walker';
import { boxU, boxV, BALLOON_SPOTS, SOLIDS, turnX, turnY, WORLD, type SolidShape } from './world';
import { ecartV, enHauteur, rayonV, type CarState } from './car';

export { BALLOON_SPOTS };
export const BAL_REACH = 1.5;          // m : distance au poteau pour l'attraper
export const BAL_RESPAWN = 60;         // s avant qu'un nouveau ballon reparaisse au poteau
export const BAL_TOP = 10;             // m : hauteur de croisière (plafond doux)
export const BAL_RISE = 1.8;           // m/s : vitesse de montée maximale (ralentit à l'approche du plafond)
export const BAL_HOLD = 8;             // s de dérive là-haut
export const BAL_DESC = 1.0;           // m/s : descente
export const BAL_DRIFT = 1.5;          // m/s : dérive au joystick (allure de marche)
export const BAL_ACCEL = 2.2;          // m/s² : la dérive démarre et s'arrête en douceur
export const BAL_REACH_Z = 1.2;        // m : au-dessus, plus personne ne peut vous frapper, plaquer, câliner ou percuter
export const BAL_EDGE = 12;            // m : bande des bords de la carte où la dérive est freinée puis repoussée (pas au-dessus des façades)
export const BAL_CLEAR = 3;            // m : à moins de cette hauteur au-dessus d'un objet, on glisse hors de son aplomb
export const BAL_SLIDE = 1.6;          // m/s : vitesse de cette glissade
export const BAL_VOID_SLIDE = 3.2;     // m/s : glissade au-dessus d'un vide (tranchée du tunnel, T16 D-6) : plus forte que la dérive (1,5 m/s), on n'y plane pas
export const BAL_BODY = 0.8;           // m : écart gardé entre un corps en vol bas et une personne
export const BAL_PUSH = 0.15;          // m : poussée maximale par pas contre le flanc d'un objet (jamais de saut)

export const FLY_NONE = 0, FLY_RISE = 1, FLY_HOLD = 2, FLY_DOWN = 3;
// ph : phase (FLY_*) ; alt : hauteur des pieds (m) ; t : temps écoulé dans la phase (s)
export interface Flight { ph: number; alt: number; t: number }
export const makeFlight = (): Flight => ({ ph: FLY_NONE, alt: 0, t: 0 });
export const holding = (f: Flight) => f.ph >= FLY_RISE && f.ph <= FLY_DOWN;
export const flying = (f: Flight) => f.ph !== FLY_NONE;
export const aloft = (f: Flight) => f.alt > BAL_REACH_Z;

export function startFlight(f: Flight): void { f.ph = FLY_RISE; f.t = 0; }
// Fin du vol sans se poser en douceur (coup reçu, prise refusée par le serveur) : renvoie la hauteur restante, que
// l'appelant transforme en petite chute du corps.
export function endFlight(f: Flight): number { const a = f.alt; f.ph = FLY_NONE; f.alt = 0; f.t = 0; return a; }

// Distance (m) du centre du corps au bord de l'objet, moins le rayon du corps (négatif : le corps empiète), et normale sortante
const gap = { d: 0, nx: 0, ny: 0 };
function gapTo(sh: SolidShape, x: number, y: number): typeof gap {
  if (sh.kind === 'circle') {
    const dx = x - sh.x, dy = y - sh.y, d = det.hypot(dx, dy) || 1e-6;
    gap.d = d - sh.r - WALKER_R; gap.nx = dx / d; gap.ny = dy / d; return gap;
  }
  const u = boxU(sh, x, y), v = boxV(sh, x, y);
  const du = u - Math.max(-sh.hw, Math.min(u, sh.hw)), dv = v - Math.max(-sh.hh, Math.min(v, sh.hh));
  if (du === 0 && dv === 0) {                     // centre dans la boîte : sortie par le côté le plus proche
    const ex = sh.hw - Math.abs(u), ey = sh.hh - Math.abs(v), su = Math.sign(u) || 1, sv = Math.sign(v) || 1;
    if (ex < ey) { gap.d = -ex - WALKER_R; gap.nx = turnX(sh, su, 0); gap.ny = turnY(sh, su, 0); } else { gap.d = -ey - WALKER_R; gap.nx = turnX(sh, 0, sv); gap.ny = turnY(sh, 0, sv); }
    return gap;
  }
  const d = det.hypot(du, dv) || 1e-6;
  gap.d = d - WALKER_R; gap.nx = turnX(sh, du / d, dv / d); gap.ny = turnY(sh, du / d, dv / d); return gap;
}
// Plancher sous un corps en vol à la hauteur alt : sommet le plus haut des objets qu'il survole (0 : le sol)
export function flightFloor(x: number, y: number, alt: number): number {
  let fl = 0;
  for (let i = 0; i < SOLIDS.length; i++) { const sh = SOLIDS[i]; if (sh.z <= fl || sh.z > alt + 1e-6) continue; if (gapTo(sh, x, y).d < -0.01) fl = sh.z; }   // au ras du bord (1 cm) : on descend le long
  return fl;
}

// Hauteur : montée vers BAL_TOP en ralentissant, dérive BAL_HOLD s, descente à BAL_DESC sans passer sous floor (sommet
// de l'objet survolé, voir flightFloor) ; posé au sol, le vol se termine. Renvoie true au pas où l'on se pose (le ballon
// tenu part alors tout seul).
export function stepAlt(f: Flight, dt: number, floor = 0): boolean {
  if (f.ph === FLY_NONE) return false;
  f.t += dt;
  if (f.ph === FLY_RISE) {
    f.alt = Math.min(BAL_TOP, f.alt + Math.min(BAL_RISE, 0.25 + (BAL_TOP - f.alt) * 0.55) * dt);
    if (f.alt > BAL_TOP - 0.005) { f.alt = BAL_TOP; f.ph = FLY_HOLD; f.t = 0; }
  } else if (f.ph === FLY_HOLD) {
    if (f.t >= BAL_HOLD) { f.ph = FLY_DOWN; f.t = 0; }
  } else {
    f.alt = Math.max(Math.min(floor, f.alt), f.alt - BAL_DESC * dt);
    if (f.alt <= 0) { endFlight(f); return true; }
  }
  return false;
}

// Sous BAL_REACH_Z, un corps au ballon ne traverse ni voiture ni personne : il glisse à côté, à BAL_SLIDE (ou à la vitesse de la
// voiture qui le pousse), jamais de plus de BAL_PUSH par pas, donc sans saut.
function glisse(s: WalkerState, cx: number, cy: number, reach: number, v: number, nx: number, ny: number, dt: number): void {
  let dx = s.x - cx, dy = s.y - cy; const d = det.hypot(dx, dy);
  if (d >= reach) return;
  if (d > 1e-3) { dx /= d; dy /= d; } else { dx = nx; dy = ny; }
  const k = Math.min(reach - d, BAL_PUSH, Math.max(BAL_SLIDE, v) * dt);
  s.x += dx * k; s.y += dy * k;
  const vn = s.vx * dx + s.vy * dy; if (vn < 0) { s.vx -= vn * dx; s.vy -= vn * dy; }
}
/** Voitures : chacune est prise comme un segment épaissi (sortie par le flanc, sans rester coincé entre deux cercles). */
export function lowCars(s: WalkerState, cars: readonly CarState[], dt: number): void {
  for (let i = 0; i < cars.length; i++) {
    const k = cars[i], e = ecartV(k), reach = rayonV(k) - 0.05 + WALKER_R;
    if (Math.abs(s.x - k.x) > e + reach || Math.abs(s.y - k.y) > e + reach || enHauteur(k)) continue;
    const c = det.cos(k.h), n = det.sin(k.h), t = Math.max(-e, Math.min(e, (s.x - k.x) * c + (s.y - k.y) * n));
    glisse(s, k.x + c * t, k.y + n * t, reach, det.hypot(k.vx, k.vy), -n, c, dt);
  }
}
/** Une personne debout en (x, y), à pied. */
export function lowBody(s: WalkerState, x: number, y: number, dt: number): void { glisse(s, x, y, BAL_BODY, 0, 1, 0, dt); }
// Dérive horizontale en vol, (mx, my) : direction voulue (norme ≤ 1). Bords doux ; le décor plus haut que soi arrête,
// celui que l'on survole de près fait glisser hors de son aplomb (voir l'en-tête).
export function driftFlight(f: Flight, s: WalkerState, mx: number, my: number, dt: number): void {
  const m = det.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  let ax = mx * BAL_DRIFT - s.vx, ay = my * BAL_DRIFT - s.vy; const al = det.hypot(ax, ay), maxA = BAL_ACCEL * dt;
  if (al > maxA) { ax *= maxA / al; ay *= maxA / al; }
  s.vx += ax; s.vy += ay;
  // Bords : dans la bande BAL_EDGE, la vitesse vers l'extérieur est freinée et le corps est ramené doucement
  const ex = Math.abs(s.x) - (WORLD.halfW - BAL_EDGE), ey = Math.abs(s.y) - (WORLD.halfH - BAL_EDGE);
  if (ex > 0) { const sg = Math.sign(s.x); if (s.vx * sg > 0) s.vx *= 1 - Math.min(1, ex / BAL_EDGE * 8 * dt); s.vx -= sg * ex * 0.6 * dt; }
  if (ey > 0) { const sg = Math.sign(s.y); if (s.vy * sg > 0) s.vy *= 1 - Math.min(1, ey / BAL_EDGE * 8 * dt); s.vy -= sg * ey * 0.6 * dt; }
  s.x += s.vx * dt; s.y += s.vy * dt;
  const sp = det.hypot(s.vx, s.vy);
  if (sp > 0.3) { let d = det.atan2(s.vy, s.vx) - s.h; d = det.atan2(det.sin(d), det.cos(d)); s.h += d * Math.min(1, 3 * dt); }
  for (let i = 0; i < SOLIDS.length; i++) {
    const sh = SOLIDS[i]; if (f.alt >= sh.z + BAL_CLEAR) continue;
    const g = gapTo(sh, s.x, s.y); if (g.d >= 0) continue;
    // contre le flanc (plus bas que le sommet) : repoussé ; juste au-dessus : glisse lentement hors de l'aplomb
    const k = Math.min(-g.d, f.alt < sh.z ? BAL_PUSH : (sh.tag === 'tranchee' ? BAL_VOID_SLIDE : BAL_SLIDE) * dt);
    s.x += g.nx * k; s.y += g.ny * k;
    const vn = s.vx * g.nx + s.vy * g.ny; if (vn < 0) { s.vx -= vn * g.nx; s.vy -= vn * g.ny; }
  }
  const hx = WORLD.halfW - 2, hy = WORLD.halfH - 2;
  s.x = Math.max(-hx, Math.min(hx, s.x)); s.y = Math.max(-hy, Math.min(hy, s.y));
}

// Ballons aux poteaux : temps restant avant réapparition (0 : présent)
export interface Balloons { left: number[]; pedCd: number; seed: number }
export const makeBalloons = (): Balloons => ({ left: BALLOON_SPOTS.map(() => 0), pedCd: 30, seed: 9137 });
export function stepBalloons(b: Balloons, dt: number): void {
  for (let i = 0; i < b.left.length; i++) if (b.left[i] > 0) b.left[i] = Math.max(0, b.left[i] - dt);
  if (b.pedCd > 0) b.pedCd = Math.max(0, b.pedCd - dt);
}
// Ballon présent le plus proche à portée de (x, y), -1 sinon
export function nearBalloon(b: Balloons, x: number, y: number, reach = BAL_REACH): number {
  let best = -1, bd = reach;
  for (let i = 0; i < BALLOON_SPOTS.length; i++) {
    if (b.left[i] > 0) continue;
    const d = det.hypot(BALLOON_SPOTS[i][0] - x, BALLOON_SPOTS[i][1] - y); if (d < bd) { bd = d; best = i; }
  }
  return best;
}
// Le ballon i est pris (par n'importe qui) : il reparaîtra dans BAL_RESPAWN s
export function takeBalloon(b: Balloons, i: number): void { if (i >= 0 && i < b.left.length) b.left[i] = BAL_RESPAWN; }

// Promeneurs : de temps en temps, l'un d'eux qui passe près d'un ballon le prend (par jeu, rarement : au plus un toutes les
// BAL_PED_CD s, et seulement avec une petite chance à chaque seconde passée à portée). Déterministe (graine propre).
export const BAL_PED_CD = 75, BAL_PED_P = 0.35;
export function pedWantsBalloon(b: Balloons, x: number, y: number, dt: number): number {
  if (b.pedCd > 0) return -1;
  const i = nearBalloon(b, x, y, BAL_REACH - 0.2); if (i < 0) return -1;
  b.seed = (b.seed * 1664525 + 1013904223) >>> 0;
  if (b.seed / 4294967296 >= BAL_PED_P * dt) return -1;
  b.pedCd = BAL_PED_CD; return i;
}
