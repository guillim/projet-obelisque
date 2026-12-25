// Sprint (Paul, 25 déc.) : le stick tenu à fond, la course prend de l'élan jusqu'à SPRINT.v m/s. Doser le stick ou tourner court la
// ramène à la foulée ordinaire : on garde la maniabilité d'avant entre les gens et les obstacles. Déterministe, sans rendu.
import * as det from './maths';

/** v : vitesse de pointe (m/s) ; stick : part du stick à partir de laquelle on sprinte ; attend : durée à fond avant l'élan (s) ;
 *  monte, descend : durée de l'élan et du retour (s) ; vire : au-delà de cet angle (rad) entre la course et le stick, l'élan retombe. */
export const SPRINT = { v: 10, stick: 0.92, attend: 0.25, monte: 0.9, descend: 0.3, vire: 0.9 };
export interface Elan { k: number; t: number }
export const elanNeuf = (): Elan => ({ k: 0, t: 0 });

/** Un pas : (mx, my) direction voulue (norme ≤ 1), (vx, vy) vitesse actuelle, `v0` vitesse de course ordinaire. Rend la vitesse permise. */
export function pasElan(e: Elan, mx: number, my: number, vx: number, vy: number, v0: number, dt: number): number {
  const m = det.hypot(mx, my), v = det.hypot(vx, vy);
  const droit = v > 0.6 * v0 && mx * vx + my * vy > m * v * det.cos(SPRINT.vire);
  if (m >= SPRINT.stick && droit) { e.t = Math.min(SPRINT.attend, e.t + dt); if (e.t >= SPRINT.attend) e.k = Math.min(1, e.k + dt / SPRINT.monte); }
  else { e.t = 0; e.k = Math.max(0, e.k - dt / SPRINT.descend); }
  return v0 + (Math.max(v0, SPRINT.v) - v0) * e.k * (2 - e.k);
}
