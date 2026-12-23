// Frein à main, dérapage et tonneau : règles communes, sans rendu (Paul, 23 déc.). Le frein à main tenu, l'arrière décroche (car.ts :
// gripHandbrake) et la voiture part en travers. Si le virage est trop serré pour la vitesse, elle glisse de côté plus vite que ce que
// ses pneus supportent (CarConfig.versant) : elle se lève sur deux roues, et si le conducteur insiste elle part en tonneau. Relâcher
// le frein à main, ou ouvrir le virage, la repose. Sans frein à main, jamais de tonneau. Même règle pour toutes, à leur seuil près.
import * as det from './maths';
import { stepCar, type CarConfig, type CarInput, type CarState } from './car';

/** Durée d'un tonneau (s) : celle du tour complet que montre explosion.ts (`secousse`, genre TONNEAU). */
export const ROULE_S = 1.1;
/** Repos après un tonneau (s) : pas un second dans la foulée. */
export const ROULE_REPOS = 1.2;
/** Charge à laquelle la voiture bascule ; en dessous elle ne fait que se lever. */
export const CHARGE_MAX = 0.1;
/** q : charge (0 à CHARGE_MAX) ; t : temps de tonneau restant (s) ; sg : côté qui se lève (1 gauche, −1 droite) ; repos (s). */
export interface Derapage { q: number; t: number; sg: 1 | -1; repos: number }
export const derapage = (): Derapage => ({ q: 0, t: 0, sg: 1, repos: 0 });

/** Après stepCar : la voiture bascule-t-elle à ce pas ? */
export function charge(d: Derapage, s: CarState, inp: CarInput, c: CarConfig, dt: number): boolean {
  d.repos = Math.max(0, d.repos - dt);
  const exces = Math.abs(s.slip) - c.versant;
  if (!inp.handbrake || exces <= 0 || d.repos > 0) { d.q = Math.max(0, d.q - dt * 0.5); return false; }
  d.sg = s.slip < 0 ? 1 : -1;   // elle glisse vers sa droite : son côté gauche se lève
  d.q += dt * Math.min(1, exces / 3); if (d.q < CHARGE_MAX) return false;
  d.q = 0; d.t = ROULE_S; d.repos = ROULE_S + ROULE_REPOS; return true;
}

const RIEN: CarInput = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const vol = {} as CarConfig;
/** Un pas de tonneau : plus personne ne conduit. La voiture roule en travers de sa route, perd de la vitesse, et le décor l'arrête
 *  toujours. Faux si elle n'est pas en tonneau. */
export function stepRoule(d: Derapage, s: CarState, c: CarConfig, dt: number): boolean {
  if (d.t <= 0) return false;
  d.t = Math.max(0, d.t - dt);
  const v = det.hypot(s.vx, s.vy);
  if (v > 1) {
    // elle finit de se mettre en travers : on roule sur le flanc, pas sur le nez
    const but = det.atan2(s.vy, s.vx) + d.sg * Math.PI / 2, e = det.atan2(det.sin(but - s.h), det.cos(but - s.h));
    s.h += e * Math.min(1, 5 * dt); const k = Math.max(0, 1 - 9 * dt / v); s.vx *= k; s.vy *= k;
  }
  Object.assign(vol, c); vol.grip = vol.slideGrip = vol.drag = vol.rolling = 0;
  stepCar(s, RIEN, vol, dt); return true;
}
