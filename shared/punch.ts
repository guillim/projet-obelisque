// Coup de poing : portée, délai, série de trois coups. Règles partagées par le client (promeneurs) et le serveur (joueurs).
// Non violent : la cible titube en arrière ou tombe assise sur le dos, puis se relève toujours ; aucune blessure.
import * as det from './maths';
import { coteChute, dansLeDos } from './chute';
import { BAL_REACH_Z } from './balloon';
import { avancer, stepWalker, type WalkerConfig } from './walker';
import type { CarState } from './car';
import type { Ped } from './peds';

export const PUNCH_REACH = 1.4;          // m, d'un centre à l'autre, devant soi
export const PUNCH_CONE = 0.5;           // cosinus du demi-angle du cône devant soi (±60°)
export const PUNCH_CD = 0.8;             // s entre deux coups du même joueur
export const PUNCH_COMBO = 3;            // s : trois coups reçus dans ce délai, compté depuis le premier de la série, font tomber
export const PUNCH_PUSH = 1.1;           // m de recul quand la cible titube
export const PUNCH_STEP = 0.8;           // m : l'attaquant fait un pas vers une cible un peu trop loin (jusqu'à PUNCH_REACH + PUNCH_STEP)
export const PUNCH_HOLD = 1.0;           // m : distance d'un centre à l'autre au moment du coup après ce pas
export const PUNCH_STAGGER = 0.9;        // s de titubement
export const PUNCH_IMPACT = 0.2;         // s entre l'appui sur le bouton et le contact (geste du bras)
// Côté serveur : marge pour le retard réseau (les positions relayées ont jusqu'à ~150 ms de retard) ; cône de ±80° au lieu de ±60°
export const PUNCH_REACH_NET = 3.0;
export const CONE_NET = 0.17;
export const PUNCH_CD_NET = 0.7;

export interface PunchTarget { x: number; y: number }

// Cible la plus proche devant soi, à portée ; -1 s'il n'y en a pas. skip(i) écarte une cible (déjà au sol, par exemple). reach : portée (le plaquage est plus court).
export function pickPunchTarget(x: number, y: number, h: number, list: readonly PunchTarget[], skip?: (i: number) => boolean, reach = PUNCH_REACH): number {
  const fx = det.cos(h), fy = det.sin(h); let best = -1, bd = reach;
  for (let i = 0; i < list.length; i++) {
    if (skip?.(i)) continue;
    const dx = list[i].x - x, dy = list[i].y - y, d = det.hypot(dx, dy);
    if (d > bd || d < 1e-3 || (dx * fx + dy * fy) / d < PUNCH_CONE) continue;
    bd = d; best = i;
  }
  return best;
}

// Série de coups reçus : renvoie 1 (titube) ou 2 (tombe, au troisième coup moins de PUNCH_COMBO s après le premier). t en secondes.
export interface PunchCount { n: number; t: number }
// c.t : instant du premier coup de la série ; la série repart si le délai est dépassé.
export function countPunch(c: PunchCount, t: number): 1 | 2 {
  if (c.n > 0 && t - c.t <= PUNCH_COMBO) c.n++; else { c.n = 1; c.t = t; }
  if (c.n >= 3) { c.n = 0; return 2; }
  return 1;
}

// --- Règles communes à tous : joueur, autre joueur, promeneur sont des corps (Ped) qui frappent et reçoivent de la même façon ---
// Protégé : plaqué (jusqu'au relevé) ou dans les 6 s d'immunité qui suivent (voir takedown.ts). L'engourdissement du câlin protège aussi (tenu par le jeu et le serveur).
export const shielded = (b: Ped) => b.tk > 0 || b.duo > 0 || b.safe > 0;
// Peut recevoir un coup : debout (ni au sol ni en train de tomber) et pas protégé.
// Au ballon, au-dessus de BAL_REACH_Z (1,2 m), hors de portée (T25)
export const punchable = (b: Ped) => b.down <= 0 && b.tilt <= 0.3 && !shielded(b) && (b.fly.alt <= BAL_REACH_Z || b.sur > 0);
// B247 : `a` n'atteint `b` que presque à la même hauteur : un dessus (scène, toit, bloc, marche du cube) sépare qui y est de qui n'y est pas.
// Seule exception, d'avant : depuis le sol, on touche encore qui est en plein geste d'escalade ou au ballon, sous BAL_REACH_Z.
export const MEME_H = 0.35;              // m
export const memeNiveau = (a: Ped, b: Ped) => Math.abs(a.fly.alt - b.fly.alt) <= MEME_H || (a.fly.alt <= 0 && b.sur <= 0);
// Au sol et à portée d'un coup vers le bas : allongé, ni en l'air ni dans une prise, ni protégé.
// T482 : jamais un enfant.
export const auSol = (b: Ped) => !b.enf && b.down > 0 && b.tilt > 1 && b.z < 0.2 && !shielded(b);
export const SOL_POUSSE = 0.28;          // m/s : une personne au sol qui reçoit un coup glisse à peine (sous 0,3 m/s, stepKnocked laisse courir le temps au sol) ; elle se relève au même moment, le coup ne compte dans aucune série
export const SOL_LOCK = 0.7;             // s : l'attaquant est penché sur la cible
export const SOL_HOLD = 0.68, SOL_HOLD_POING = 0.56;   // m : de l'attaquant au point visé (pied, poing)
/** Point visé sur une personne allongée (tête vers −cap, pieds vers +cap ; `av`, tombée en avant : l'inverse) : le plus proche de l'attaquant entre le buste et les jambes, jamais la tête. */
export function pointAuSol(b: { x: number; y: number; h: number; av?: number }, ax: number, ay: number): { x: number; y: number } {
  const c = det.cos(b.h), s = det.sin(b.h), k = Math.max(b.av ? -0.55 : -0.35, Math.min(b.av ? 0.35 : 0.55, (ax - b.x) * c + (ay - b.y) * s)); return { x: b.x + c * k, y: b.y + s * k };
}
export function pousseAuSol(b: Ped, dx: number, dy: number): void { if (det.hypot(b.st.vx, b.st.vy) < SOL_POUSSE) { b.st.vx = dx * SOL_POUSSE; b.st.vy = dy * SOL_POUSSE; } }
// Effet d'un coup reçu, quel que soit le corps : k 1 titube, 2 tombe ; (dx, dy) unitaire, de l'attaquant vers la cible.
export function applyPunch(b: Ped, k: 1 | 2, dx: number, dy: number): void { if (k === 2) floorPed(b, dx, dy); else staggerPed(b, dx, dy); }
// Un coup qui porte : compte la série de la cible (t en secondes) puis applique l'effet. Le serveur compte lui-même pour les joueurs et relaie k.
export function landPunch(b: Ped, dx: number, dy: number, t: number): 1 | 2 { const k = countPunch(b.pc, t); applyPunch(b, k, dx, dy); return k; }

// Vitesse initiale du titubement : décélération constante, recul total PUNCH_PUSH en PUNCH_STAGGER s.
const STAG_V = 2 * PUNCH_PUSH / PUNCH_STAGGER, STAG_CFG: WalkerConfig = { speed: 0, accel: STAG_V / PUNCH_STAGGER };

// Durée du titubement pour un recul `push` (m), à la même décélération qu'après un coup de poing (coup de pied : recul plus long, un peu plus long).
export const staggerTime = (push: number) => PUNCH_STAGGER * Math.sqrt(push / PUNCH_PUSH);
// La cible titube dans la direction (dx, dy) (unitaire, de l'attaquant vers elle) ; recul total `push`. Elle se tourne vers l'attaquant,
// sauf frappée dans le dos (B327) : elle garde le dos tourné, et le troisième coup la fait tomber en avant.
export function staggerPed(p: Ped, dx: number, dy: number, push = PUNCH_PUSH): void {
  const T = staggerTime(push), v = 2 * push / T;
  p.st.vx = dx * v; p.st.vy = dy * v; if (!dansLeDos(p.st.h, dx, dy)) p.st.h = det.atan2(-dy, -dx); p.stag = T; p.wait = 0.4; p.lock = 0; p.lg.dur = 0;   // son propre geste s'arrête
}
// Au troisième coup : chute en arrière, ou en avant si le coup vient dans le dos (chute.ts), sans vol plané.
export function floorPed(p: Ped, dx: number, dy: number): void {
  p.st.vx = dx * 2.6; p.st.vy = dy * 2.6; p.vz = 0; p.z = 0; p.down = 3.2; p.spin = coteChute(p, dx, dy); p.st.h = p.spin; p.stag = 0; p.wait = 0; p.lock = 0; p.lg.dur = 0;
}
// Un pas de titubement : glisse en ralentissant, sans changer de cap, en butant contre le décor. Renvoie false quand c'est fini.
// sol faux (B247) : sur un dessus, escalade.ts tient les bords.
export function stepStagger(p: Ped, cars: readonly CarState[], dt: number, sol = true): boolean {
  const h = p.st.h; if (sol) stepWalker(p.st, 0, 0, STAG_CFG, cars, dt); else avancer(p.st, 0, 0, STAG_CFG, dt); p.st.h = h;
  if (p.z > 0) { p.vz -= 16 * dt; p.z = Math.max(0, p.z + p.vz * dt); if (p.z === 0) p.vz = 0; }   // lâché du ballon près du sol (T25) : retombe en titubant
  p.stag = Math.max(0, p.stag - dt); p.amp = det.hypot(p.st.vx, p.st.vy);
  if (p.stag === 0) { p.st.vx = p.st.vy = 0; return false; }
  return true;
}

// La cible (tx, ty) est-elle dans le cône devant (x, y, h) ? cos : cosinus du demi-angle (PUNCH_CONE en jeu, CONE_NET côté serveur).
export function inCone(x: number, y: number, h: number, tx: number, ty: number, cos = PUNCH_CONE): boolean {
  const dx = tx - x, dy = ty - y, d = det.hypot(dx, dy); return d < 1e-3 || (dx * det.cos(h) + dy * det.sin(h)) / d >= cos;
}
// Pas vers la cible avant le coup : position de l'attaquant au moment où le poing arrive (inchangée si la cible est déjà assez près).
export function punchStep(ax: number, ay: number, tx: number, ty: number, hold = PUNCH_HOLD): { x: number; y: number } {
  const d = det.hypot(tx - ax, ty - ay); if (d <= hold || d < 1e-6) return { x: ax, y: ay };
  const k = (d - hold) / d; return { x: ax + (tx - ax) * k, y: ay + (ty - ay) * k };
}
