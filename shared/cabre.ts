// Roue arrière et roue avant de la moto (Paul, 23 déc.) : règles communes, sans rendu. La simulation reste plate ; le cabré est un angle
// qui suit la conduite : gaz en grand au départ arrêté, l'avant se lève ; frein à main en ligne droite, c'est le frein avant, l'arrière se
// lève. Doser suffit à la reposer, et elle ne se retourne jamais. Frein à main en virage : dérapage, comme les autres (drift.ts).
import type { CarConfig, CarInput, CarState } from './car';

/** Angles les plus grands (rad) : roue arrière (positif, 40°) et roue avant (négatif, 38°). */
export const CABRE_AR = 0.7, CABRE_AV = 0.66;
/** Vitesse (m/s) sous laquelle un départ compte comme « arrêté », et celle où l'avant est reposé, même gaz en grand. */
export const DEPART = 2, FIN_AR = 38;
/** Décélération du frein avant pendant la roue avant (m/s²) : elle s'arrête court sans décrocher. */
const FREIN_AV = 15;
/** Retombée (rad/s²). */
const CHUTE = 6;
/** a : angle (rad, positif : roue avant en l'air) ; w : sa vitesse ; elan : départ arrêté en cours ; av : frein à main pris en ligne droite. */
export interface Cabre { a: number; w: number; elan: boolean; av: boolean; tenu: boolean }
export const cabre = (): Cabre => ({ a: 0, w: 0, elan: false, av: false, tenu: false });

/** Avant stepCar, pour la moto conduite : angle au pas suivant ; `inp` est changé quand le frein à main devient le frein avant.
 *  Renvoie la vitesse (rad/s) à laquelle la roue levée retouche le sol à ce pas, 0 sinon. */
export function stepCabre(c: Cabre, s: CarState, inp: CarInput, cfg: CarConfig, dt: number): number {
  // départ arrêté : armé à l'arrêt, perdu dès que les gaz se referment
  if (Math.abs(s.vf) < DEPART) c.elan = true; else if (inp.throttle < 0.5 || inp.brake > 0 || s.vf < 0 || s.vf > FIN_AR) c.elan = false;
  // frein à main : le choix entre roue avant et dérapage se fait quand on le prend ; tourner franchement passe au dérapage
  const droit = Math.abs(inp.steer) < (c.av ? 0.55 : 0.35) && Math.abs(s.slip) < 3;
  if (!inp.handbrake) c.av = false; else if (!c.tenu) c.av = droit && s.vf > 6; else if (!droit || s.vf < 1) c.av = false;   // arrêtée : le frein à main la tient, sans marche arrière
  c.tenu = inp.handbrake;
  let but = 0;
  if (c.av) {
    but = -CABRE_AV * Math.min(1, Math.max(0, (s.vf - 2) / 9));
    inp.handbrake = false; inp.throttle = 0; inp.brake = Math.max(inp.brake, FREIN_AV / cfg.brake);
  } else if (c.elan && inp.throttle > 0.7 && s.vf > 0.5 && !inp.handbrake) but = CABRE_AR * (0.35 + 0.65 * (inp.throttle - 0.7) / 0.3) * Math.min(1, (FIN_AR - s.vf) / 22);
  return versAngle(c, but, dt);
}

/** L'angle rejoint `but` sans le dépasser ; vers le sol (0), c'est le poids qui la fait retomber, de plus en plus vite. */
export function versAngle(c: Cabre, but: number, dt: number): number {
  const avant = c.a, k = 6.5; if (but === 0 && avant === 0) { c.w = 0; return 0; }
  c.w += (but === 0 ? -Math.sign(avant) * CHUTE - 1.5 * c.w : k * k * (but - c.a) - 2 * k * c.w) * dt; c.a += c.w * dt;
  if (avant !== 0 && c.a * avant <= 0) { const v = Math.abs(c.w); c.a = c.w = 0; return Math.max(v, 1e-3); }
  return 0;
}
/** Roue avant en l'air, on dirige moins. */
export const guidonLibre = (c: Cabre) => 1 - 0.65 * Math.max(0, c.a) / CABRE_AR;
