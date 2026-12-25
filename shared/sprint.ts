// Sprint (Paul, 25 déc.) : le stick bien poussé, ou le bouton SPRINT, et la course prend de l'élan jusqu'à SPRINT.v m/s. Relâcher
// le stick ou tourner court la ramène à la foulée ordinaire : on garde la maniabilité d'avant. Déterministe, sans rendu.
import * as det from './maths';

/** v : vitesse de pointe (m/s) ; stick : part du stick qui lance le sprint, tient : celle qui suffit ensuite (un pouce tremble, et sur
 *  un téléphone il ne reste jamais au bout) ; bouton : celle qui suffit quand on l'a demandé au bouton ; attend : durée avant l'élan
 *  sans le bouton (s) ; monte, descend : durée de l'élan et du retour (s) ; vire : au-delà de cet angle (rad) entre la course et le
 *  stick, l'élan retombe. */
export const SPRINT = { v: 10, stick: 0.85, tient: 0.6, bouton: 0.35, attend: 0.25, monte: 0.9, descend: 0.3, vire: 0.9 };
/** t : durée stick poussé ; k : part de l'élan (0 à 1). */
export interface Elan { k: number; t: number }
export const elanNeuf = (): Elan => ({ k: 0, t: 0 });

/** Un pas : (mx, my) direction voulue (norme ≤ 1), (vx, vy) vitesse actuelle, `v0` vitesse de course ordinaire, `demande` : au bouton.
 *  Rend la vitesse permise (celle d'un stick poussé à fond). */
export function pasElan(e: Elan, mx: number, my: number, vx: number, vy: number, v0: number, dt: number, demande = false): number {
  const m = det.hypot(mx, my), v = det.hypot(vx, vy);
  const seuil = demande ? SPRINT.bouton : e.t > 0 ? SPRINT.tient : SPRINT.stick;
  const droit = v > 0.6 * v0 * Math.min(1, m) && mx * vx + my * vy > m * v * det.cos(SPRINT.vire);
  if (m >= seuil && droit) { e.t = Math.min(SPRINT.attend, e.t + dt); if (demande || e.t >= SPRINT.attend) e.k = Math.min(1, e.k + dt / SPRINT.monte); }
  else { if (m < seuil) e.t = 0; e.k = Math.max(0, e.k - dt / SPRINT.descend); }
  // en sprint, un stick un peu moins poussé ne freine pas : la vitesse demandée plus loin est multipliée par m
  const l = e.k * (2 - e.k);
  return v0 + (Math.max(v0, SPRINT.v / Math.max(SPRINT.bouton, Math.min(1, m))) - v0) * l;
}
