// Les trois allures à pied, choisies par le seul stick (propriétaire, 26 déc. ; plus de bouton) : un peu poussé on marche, plus loin
// on court, au bout la course prend de l'élan jusqu'à SPRINT.v m/s (Paul, 25 déc.). Déterministe, sans rendu.
import * as det from './maths';

/** Parts du stick : la marche est tenue de `plein` à `marche`, la course de `course` au sprint ; entre deux, la vitesse monte droit.
 *  Une plage par allure : le pouce tremble sans que la vitesse change. v : vitesse de marche (m/s). */
export const ALLURES = { v: 1.5, plein: 0.2, marche: 0.4, course: 0.55 };
/** v : vitesse de pointe (m/s) ; stick : part du stick qui lance le sprint, tient : celle qui suffit ensuite ; tremble : en dessous
 *  de `tient` moins longtemps que cela (s), c'est le pouce qui tremble, pas un choix ; attend : durée avant l'élan (s) ; monte,
 *  descend : durée de l'élan et du retour (s) ; vire : au-delà de cet angle (rad) entre la course et le stick, l'élan retombe. */
export const SPRINT = { v: 10, stick: 0.85, tient: 0.7, tremble: 0.2, attend: 0.25, monte: 0.9, descend: 0.3, vire: 0.9 };
/** t : durée stick au bout ; k : part de l'élan (0 à 1) ; bas : durée sous `tient`. */
export interface Elan { k: number; t: number; bas: number }
export const elanNeuf = (): Elan => ({ k: 0, t: 0, bas: 0 });

/** Vitesse voulue (m/s) pour un stick poussé à m (0 à 1), sans le sprint ; v0 : vitesse de course. */
export function allure(m: number, v0: number): number {
  const A = ALLURES, w = Math.min(A.v, v0);
  return m < A.plein ? w * m / A.plein : m <= A.marche ? w : m < A.course ? w + (v0 - w) * (m - A.marche) / (A.course - A.marche) : v0;
}
/** Un pas : (mx, my) direction voulue (norme ≤ 1), (vx, vy) vitesse actuelle, v0 vitesse de course. Rend la vitesse permise, celle
 *  d'un stick à fond : le marcheur la multiplie par la part poussée. */
export function pasElan(e: Elan, mx: number, my: number, vx: number, vy: number, v0: number, dt: number): number {
  const m = Math.min(1, det.hypot(mx, my)), v = det.hypot(vx, vy);
  if (m < 1e-3) { e.t = e.bas = 0; e.k = Math.max(0, e.k - dt / SPRINT.descend); return v0; }
  e.bas = m < SPRINT.tient ? e.bas + dt : 0;
  // lancé, il tient au-dessus de `tient` ; plus bas, un instant seulement, et pas si le pouce est déjà revenu à la marche
  const assez = e.t > 0 ? m >= ALLURES.course && e.bas < SPRINT.tremble : m >= SPRINT.stick;
  const droit = v > 0.6 * v0 * m && mx * vx + my * vy > m * v * det.cos(SPRINT.vire);
  if (assez && droit) { e.t = Math.min(SPRINT.attend, e.t + dt); if (e.t >= SPRINT.attend) e.k = Math.min(1, e.k + dt / SPRINT.monte); }
  else { if (!assez) e.t = 0; e.k = Math.max(0, e.k - dt / SPRINT.descend); }
  const base = allure(m, v0), l = e.k * (2 - e.k);
  return (base + (Math.max(base, SPRINT.v) - base) * l) / m;
}

/** B792 : au sprint, on passe à côté d'une voiture en moins d'une seconde ; le bouton MONTER ne clignote pas, il revient dès que
 *  l'élan retombe (k : part de l'élan). La touche, elle, marche toujours. */
export const VOIT_ELAN = 0.25;
export const voitureProposee = (nearCar: number, k: number): boolean => nearCar >= 0 && k < VOIT_ELAN;
