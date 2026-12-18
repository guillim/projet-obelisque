// Ballon cœur gonflé à l'hélium (T25) : on l'attrape à pied, il soulève doucement jusqu'à une dizaine de mètres, on dérive
// au joystick à l'allure de la marche, puis on redescend tout seul, lentement, et l'on se pose sur ses pieds ; le ballon
// s'envole alors et un autre reparaît à son poteau une minute plus tard.
// La simulation reste plane : la hauteur est un champ à part (Flight.alt), ajouté à la hauteur du corps au rendu et relayée
// dans les instantanés. Mêmes règles pour tous : joueur, autres joueurs, promeneurs (rarement, par jeu) et mannequin.
// Un coup (poing, pied, voiture) ne porte que près du sol (alt < BAL_REACH_Z) ; il fait lâcher le ballon : on redescend
// doucement (BAL_DROP), sans dommage.
import type { WalkerState } from './walker';
import { collideStatics } from './walker';
import { WORLD } from './world';

// Poteaux où les ballons sont attachés : demi-place piétonne (le long du terre-plein, axe des Tuileries) et terre-plein
export const BALLOON_SPOTS: [number, number][] = [[29, 12], [35, -64], [72, 4], [-7.5, 27]];
export const BAL_REACH = 1.5;          // m : distance au poteau pour l'attraper
export const BAL_RESPAWN = 60;         // s avant qu'un nouveau ballon reparaisse au poteau
export const BAL_TOP = 10;             // m : hauteur de croisière (plafond doux)
export const BAL_RISE = 1.8;           // m/s : vitesse de montée maximale (ralentit à l'approche du plafond)
export const BAL_HOLD = 8;             // s de dérive là-haut
export const BAL_DESC = 1.0;           // m/s : descente
export const BAL_DROP = 1.5;           // m/s : descente après avoir lâché le ballon (coup reçu)
export const BAL_DRIFT = 1.5;          // m/s : dérive au joystick (allure de marche)
export const BAL_ACCEL = 2.2;          // m/s² : la dérive démarre et s'arrête en douceur
export const BAL_REACH_Z = 1.2;        // m : au-dessus, plus personne ne peut vous frapper, plaquer ou percuter
export const BAL_LOW = 3;              // m : en dessous, le décor bas (bancs, balustrades, fontaines) repousse le corps
export const BAL_EDGE = 12;            // m : bande des bords de la carte où la dérive est freinée puis repoussée (pas au-dessus des façades)

export const FLY_NONE = 0, FLY_RISE = 1, FLY_HOLD = 2, FLY_DOWN = 3, FLY_DROP = 4;
// ph : phase (FLY_*) ; alt : hauteur des pieds (m) ; t : temps écoulé dans la phase (s)
export interface Flight { ph: number; alt: number; t: number }
export const makeFlight = (): Flight => ({ ph: FLY_NONE, alt: 0, t: 0 });
export const holding = (f: Flight) => f.ph >= FLY_RISE && f.ph <= FLY_DOWN;
export const flying = (f: Flight) => f.ph !== FLY_NONE;
export const aloft = (f: Flight) => f.alt > BAL_REACH_Z;

export function startFlight(f: Flight): void { f.ph = FLY_RISE; f.t = 0; }
// Lâche le ballon (coup reçu) : redescente douce. Sans effet si l'on ne tient pas de ballon.
export function letGo(f: Flight): void { if (holding(f)) { f.ph = FLY_DROP; f.t = 0; } }

// Hauteur : montée vers BAL_TOP en ralentissant, dérive BAL_HOLD s, descente à BAL_DESC ; posé, le vol se termine.
// Renvoie true au pas où l'on se pose (le ballon tenu part alors tout seul).
export function stepAlt(f: Flight, dt: number): boolean {
  if (f.ph === FLY_NONE) return false;
  f.t += dt;
  if (f.ph === FLY_RISE) {
    f.alt = Math.min(BAL_TOP, f.alt + Math.min(BAL_RISE, 0.25 + (BAL_TOP - f.alt) * 0.55) * dt);
    if (f.alt > BAL_TOP - 0.005) { f.alt = BAL_TOP; f.ph = FLY_HOLD; f.t = 0; }
  } else if (f.ph === FLY_HOLD) {
    if (f.t >= BAL_HOLD) { f.ph = FLY_DOWN; f.t = 0; }
  } else {
    f.alt = Math.max(0, f.alt - (f.ph === FLY_DROP ? BAL_DROP : BAL_DESC) * dt);
    if (f.alt <= 0) { const was = f.ph; f.ph = FLY_NONE; f.alt = 0; f.t = 0; return was === FLY_DOWN; }
  }
  return false;
}

// Dérive horizontale en vol, (mx, my) : direction voulue (norme ≤ 1). Bords doux, obélisque contourné, décor bas près du sol.
export function driftFlight(f: Flight, s: WalkerState, mx: number, my: number, dt: number): void {
  const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  let ax = mx * BAL_DRIFT - s.vx, ay = my * BAL_DRIFT - s.vy; const al = Math.hypot(ax, ay), maxA = BAL_ACCEL * dt;
  if (al > maxA) { ax *= maxA / al; ay *= maxA / al; }
  s.vx += ax; s.vy += ay;
  // Bords : dans la bande BAL_EDGE, la vitesse vers l'extérieur est freinée et le corps est ramené doucement
  const ex = Math.abs(s.x) - (WORLD.halfW - BAL_EDGE), ey = Math.abs(s.y) - (WORLD.halfH - BAL_EDGE);
  if (ex > 0) { const sg = Math.sign(s.x); if (s.vx * sg > 0) s.vx *= 1 - Math.min(1, ex / BAL_EDGE * 8 * dt); s.vx -= sg * ex * 0.6 * dt; }
  if (ey > 0) { const sg = Math.sign(s.y); if (s.vy * sg > 0) s.vy *= 1 - Math.min(1, ey / BAL_EDGE * 8 * dt); s.vy -= sg * ey * 0.6 * dt; }
  s.x += s.vx * dt; s.y += s.vy * dt;
  const sp = Math.hypot(s.vx, s.vy);
  if (sp > 0.3) { let d = Math.atan2(s.vy, s.vx) - s.h; d = Math.atan2(Math.sin(d), Math.cos(d)); s.h += d * Math.min(1, 3 * dt); }
  // Obélisque (23 m) : on le contourne à toute hauteur ; le reste du décor fixe est bas, il ne compte que près du sol
  const od = Math.hypot(s.x, s.y), orr = f.alt < BAL_LOW ? 0 : 1.9;
  if (orr && od < orr) { const k = orr / (od || 1e-6); s.x *= k; s.y *= k; }
  if (f.alt < BAL_LOW) collideStatics(s);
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
    const d = Math.hypot(BALLOON_SPOTS[i][0] - x, BALLOON_SPOTS[i][1] - y); if (d < bd) { bd = d; best = i; }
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
