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

// --- Drift sur place (Paul, 23 déc.) : à l'arrêt, frein à main tenu et gaz ouverts, les roues arrière patinent sans avancer (burn-out) ;
// volant tourné, l'arrière chasse et la voiture tourne autour de ses roues avant (« donuts »). Sans gaz ou sans frein à main, elle repart
// comme d'habitude. Lancée, le frein à main reste le dérapage du haut de ce fichier.
/** Vitesse (m/s) sous laquelle le frein à main et les gaz font patiner sur place. */
export const PATINE_V = 4;
/** Lacet (rad/s) volant et gaz à fond : un tour en 1,8 s. */
export const PATINE_W = 3.5;
/** on : en train de patiner ; k : force du patinage (0 à 1, pour la fumée, le son et l'image) ; w : lacet (rad/s). */
export interface Patine { on: boolean; k: number; w: number }
export const patine = (): Patine => ({ on: false, k: 0, w: 0 });

/** À la place de stepCar tant qu'elle patine (vrai). Faux : elle se conduit normalement ; ce qui reste de lacet s'éteint en douceur. */
export function stepPatine(p: Patine, s: CarState, inp: CarInput, c: CarConfig, dt: number): boolean {
  const gaz = inp.handbrake && inp.brake === 0 ? inp.throttle : 0;
  if (p.on) p.on = gaz > 0.2; else p.on = gaz > 0.35 && det.hypot(s.vx, s.vy) < PATINE_V;
  if (!p.on) {
    p.k = Math.max(0, p.k - 4 * dt); if (p.w === 0) return false;
    s.h += p.w * dt; p.w -= p.w * Math.min(1, 9 * dt); if (Math.abs(p.w) < 0.05) p.w = 0;
    return false;
  }
  // un seul pouce pour les gaz et le volant : en diagonale, ni l'un ni l'autre n'est à fond ; plein effet dès le deux tiers de chacun
  const force = Math.min(1, gaz * 1.6), volant = Math.max(-1, Math.min(1, inp.steer * 1.6));
  p.k += (force - p.k) * Math.min(1, 5 * dt);
  // le point fixe est entre les roues avant, freinées ; sa vitesse se déduit de celle de la voiture (un choc la change) et s'éteint
  const d = c.wheelbase / 2, f = Math.max(0, 1 - 5 * dt); let co = det.cos(s.h), si = det.sin(s.h);
  const ax = (s.vx - p.w * d * si) * f, ay = (s.vy + p.w * d * co) * f;
  p.w += (volant * force * PATINE_W - p.w) * Math.min(1, 3.5 * dt);
  s.h += p.w * dt; co = det.cos(s.h); si = det.sin(s.h);
  s.vx = ax + p.w * d * si; s.vy = ay - p.w * d * co;
  Object.assign(vol, c); vol.grip = vol.slideGrip = vol.drag = vol.rolling = 0;
  stepCar(s, RIEN, vol, dt); s.steer = inp.steer * c.steerMax * 0.8;
  return true;
}
