// Coup de poing : portée, délai, série de trois coups. Règles partagées par le client (promeneurs, mannequin) et le serveur (joueurs).
// Non violent : la cible titube en arrière ou tombe assise sur le dos, puis se relève toujours ; aucune blessure.
import { stepWalker, type WalkerConfig } from './walker';
import type { CarState } from './car';
import type { Ped } from './peds';

export const PUNCH_REACH = 1.4;          // m, d'un centre à l'autre, devant soi
export const PUNCH_CONE = 0.5;           // cosinus du demi-angle du cône devant soi (±60°)
export const PUNCH_CD = 0.8;             // s entre deux coups du même joueur
export const PUNCH_COMBO = 3;            // s : trois coups reçus dans ce délai font tomber
export const PUNCH_PUSH = 1.5;           // m de recul quand la cible titube
export const PUNCH_STAGGER = 0.9;        // s de titubement
export const PUNCH_IMPACT = 0.2;         // s entre l'appui sur le bouton et le contact (geste du bras)
// Côté serveur : marge pour le retard réseau (les positions relayées ont jusqu'à ~150 ms de retard)
export const PUNCH_REACH_NET = 2.4;
export const PUNCH_CD_NET = 0.7;

export interface PunchTarget { x: number; y: number }

// Cible la plus proche devant soi, à portée ; -1 s'il n'y en a pas. skip(i) écarte une cible (déjà au sol, par exemple).
export function pickPunchTarget(x: number, y: number, h: number, list: readonly PunchTarget[], skip?: (i: number) => boolean): number {
  const fx = Math.cos(h), fy = Math.sin(h); let best = -1, bd = PUNCH_REACH;
  for (let i = 0; i < list.length; i++) {
    if (skip?.(i)) continue;
    const dx = list[i].x - x, dy = list[i].y - y, d = Math.hypot(dx, dy);
    if (d > bd || d < 1e-3 || (dx * fx + dy * fy) / d < PUNCH_CONE) continue;
    bd = d; best = i;
  }
  return best;
}

// Série de coups reçus : renvoie 1 (titube) ou 2 (tombe, au troisième coup en moins de PUNCH_COMBO s). t en secondes.
export interface PunchCount { n: number; t: number }
export function countPunch(c: PunchCount, t: number): 1 | 2 {
  c.n = t - c.t <= PUNCH_COMBO ? c.n + 1 : 1; c.t = t;
  if (c.n >= 3) { c.n = 0; return 2; }
  return 1;
}

// Vitesse initiale du titubement : décélération constante, recul total PUNCH_PUSH en PUNCH_STAGGER s.
const STAG_V = 2 * PUNCH_PUSH / PUNCH_STAGGER, STAG_CFG: WalkerConfig = { speed: 0, accel: STAG_V / PUNCH_STAGGER };

// La cible titube en arrière, dans la direction (dx, dy) (unitaire, de l'attaquant vers elle), tournée vers l'attaquant.
export function staggerPed(p: Ped, dx: number, dy: number): void {
  p.st.vx = dx * STAG_V; p.st.vy = dy * STAG_V; p.st.h = Math.atan2(-dy, -dx); p.stag = PUNCH_STAGGER; p.wait = 0.4;
}
// Au troisième coup : chute en arrière (même relevé qu'après un choc de voiture), sans vol plané.
export function floorPed(p: Ped, dx: number, dy: number): void {
  p.st.vx = dx * 2.6; p.st.vy = dy * 2.6; p.vz = 0; p.z = 0; p.down = 3.2; p.spin = Math.atan2(-dy, -dx); p.st.h = p.spin; p.stag = 0; p.wait = 0;
}
// Un pas de titubement : glisse en ralentissant, sans changer de cap, en butant contre le décor. Renvoie false quand c'est fini.
export function stepStagger(p: Ped, cars: readonly CarState[], dt: number): boolean {
  const h = p.st.h; stepWalker(p.st, 0, 0, STAG_CFG, cars, dt); p.st.h = h;
  p.stag = Math.max(0, p.stag - dt); p.amp = Math.hypot(p.st.vx, p.st.vy);
  if (p.stag === 0) { p.st.vx = p.st.vy = 0; return false; }
  return true;
}
