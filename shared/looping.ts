// Looping de l'ancienne chaussée extérieure est (piétonne, sans circulation) : une piste en boucle que l'on prend dans les deux sens.
// La simulation du jeu est plane : tant qu'une voiture est dans la boucle, sa position suit la piste, d'après une seule grandeur,
// l'angle parcouru `f` (0 au bas de l'entrée, π au sommet, 2π au bas de la sortie). Déterministe, sans rendu.
// Physique : dans la boucle seul l'élan compte (ni moteur, ni frein). La pesanteur ralentit la montée ; la voiture tient tant que
// la piste la pousse encore vers le centre (v²/R + g·cos f ≥ 0). D'où la vitesse minimale à l'entrée : √(5·g·R).
import type { CarState } from './car';

export const G = 9.81;
/** Centre au sol, rayon de la piste, écart entre la voie d'entrée et la voie de sortie, largeur de la piste (m). */
export const LOOP = { x: 95.8, y: -50, r: 8, d: 3.4, w: 3.1 };
/** Vitesse d'entrée en dessous de laquelle on ne fait pas le tour (m/s) : 71 km/h. */
export const LOOP_V = Math.sqrt(5 * G * LOOP.r);
const CG = 0.6;                       // hauteur du centre de la caisse au-dessus des roues
const PORTE = 1.1, CAP = 0.36;       // écart latéral (m) et angle (rad) admis à l'entrée
const GUIDE_L = 24, GUIDE_W = 2.4;    // couloir d'approche où la voiture est doucement ramenée dans l'axe
const lisse = (k: number) => k * k * (3 - 2 * k);
/** Voie d'entrée (x) pour le sens dir (+1 vers le nord, −1 vers le sud) ; on ressort sur l'autre. */
export const voie = (dir: number) => LOOP.x - dir * LOOP.d / 2;

export interface Chute { y: number; z: number; vy: number; vz: number; t: number; T: number; f0: number; f1: number }
export interface Tour { dir: 1 | -1; f: number; v: number; u: number; chute: Chute | null }   // u : écart à l'axe de la piste
/** Pose d'une voiture dans la boucle : hauteur des roues, cabré (rad, nez en l'air), lacet dans le plan de la piste. */
export interface PoseTour { z: number; p: number; l: number; z0?: number; p0?: number }   // z0, p0 : au pas d'avant, pour l'image entre deux pas

/** Point de la piste à l'angle f : x, y du jeu et hauteur. */
export function piste(dir: number, f: number, out: { x: number; y: number; z: number }): void {
  const k = Math.max(0, Math.min(1, f / (2 * Math.PI)));
  out.x = LOOP.x + dir * LOOP.d * (lisse(k) - 0.5); out.y = LOOP.y + dir * LOOP.r * Math.sin(f); out.z = LOOP.r * (1 - Math.cos(f));
}
const sensDe = (s: CarState): 1 | -1 | 0 => { const sn = Math.sin(s.h); return Math.abs(Math.cos(s.h)) > Math.sin(CAP) ? 0 : sn > 0 ? 1 : -1; };

/** Couloir d'approche : une voiture à peu près dans l'axe y est ramenée en douceur (au pouce, sinon, la porte serait trop étroite). */
export function guide(s: CarState, dt: number): void {
  const dir = sensDe(s); if (!dir || s.vf < 6) return;
  const av = (LOOP.y - s.y) * dir, dx = voie(dir) - s.x; if (av < 0 || av > GUIDE_L || Math.abs(dx) > GUIDE_W) return;
  const k = Math.min(1, 3.2 * dt), h = dir * Math.PI / 2, dh = Math.atan2(Math.sin(h - s.h), Math.cos(h - s.h)), v = Math.hypot(s.vx, s.vy);
  s.x += dx * k; s.h += dh * k; s.vx = Math.cos(s.h) * v; s.vy = Math.sin(s.h) * v;
}
/** La voiture, qui était en py au pas d'avant, vient-elle de passer la porte ? */
export function entre(s: CarState, py: number): Tour | null {
  const dir = sensDe(s); if (!dir || s.vf < 0.5) return null;
  if ((py - LOOP.y) * dir >= 0 || (s.y - LOOP.y) * dir < 0 || Math.abs(py - s.y) > 3) return null;
  const u = s.x - voie(dir); if (Math.abs(u) > PORTE) return null;
  return { dir, f: (s.y - LOOP.y) * dir / LOOP.r, v: s.vf, u, chute: null };
}

/** 0 : dans la boucle ; 1 : ressortie de l'autre côté ; 2 : redescendue en arrière par l'entrée ; 3 : tombée, écrasée au sol. */
export type Issue = 0 | 1 | 2 | 3;
const pt = { x: 0, y: 0, z: 0 };
export function stepTour(t: Tour, s: CarState, pose: PoseTour, dt: number): Issue {
  const { dir } = t, R = LOOP.r, x0 = s.x, y0 = s.y;
  let issue: Issue = 0;
  if (!t.chute) {
    t.v -= G * Math.sin(t.f) * dt; t.f += t.v * dt / R; t.u -= t.u * Math.min(1, 1.5 * dt);
    if (t.f >= 2 * Math.PI || t.f <= 0) {
      // au ras du sol : la voiture repart sur la chaussée avec son élan
      issue = t.f > 0 ? 1 : 2; const reste = (issue === 1 ? t.f - 2 * Math.PI : t.f) * R;
      piste(dir, issue === 1 ? 2 * Math.PI : 0, pt); s.x = pt.x + t.u; s.y = LOOP.y + dir * reste; s.h = dir * Math.PI / 2;
      s.vx = 0; s.vy = dir * t.v; s.vf = t.v; s.slip = 0; s.hit = 0; pose.z = pose.p = pose.l = 0; return issue;
    }
    piste(dir, t.f, pt); s.x = pt.x + t.u; s.y = pt.y; pose.z = pt.z; pose.p = t.f;
    const k = t.f / (2 * Math.PI); pose.l = -Math.atan(LOOP.d * 6 * k * (1 - k) / (2 * Math.PI * R));
    if (t.v * t.v / R + G * Math.cos(t.f) < 0) {
      // la piste ne la tient plus : chute libre, retombée sur les roues près du centre
      const y = pt.y - dir * Math.sin(t.f) * CG, z = pt.z + Math.cos(t.f) * CG, vz = t.v * Math.sin(t.f), vy = dir * t.v * Math.cos(t.f);
      const T = (vz + Math.sqrt(vz * vz + 2 * G * Math.max(0.1, z - CG))) / G, fin = LOOP.y + Math.max(-1.2, Math.min(1.2, y + vy * T - LOOP.y));
      t.chute = { y, z, vy: (fin - y) / T, vz, t: 0, T, f0: t.f, f1: t.f < Math.PI * 0.8 ? 0 : 2 * Math.PI };
    }
  } else {
    const c = t.chute; c.t = Math.min(c.T, c.t + dt); const k = c.t / c.T, f = c.f0 + (c.f1 - c.f0) * k * (0.45 + 0.55 * k);
    const y = c.y + c.vy * c.t, z = c.z + c.vz * c.t - G * c.t * c.t / 2;
    s.y = y + dir * Math.sin(f) * CG; pose.z = Math.max(0, z - Math.cos(f) * CG); pose.p = f; pose.l *= 1 - Math.min(1, 3 * dt); t.v = Math.hypot(c.vy, c.vz - G * c.t);
    if (c.t >= c.T) { issue = 3; pose.z = pose.p = pose.l = 0; }
  }
  s.h = dir * Math.PI / 2; s.steer = 0; s.slip = 0; s.hit = 0; s.vf = t.v; s.vx = (s.x - x0) / dt; s.vy = (s.y - y0) / dt;
  if (issue === 3) s.vx = s.vy = s.vf = 0;
  return issue;
}

/** Ce qui est solide au sol : le bas de la rampe, derrière elle, et le pied des quatre béquilles. [x, y, demi-largeur, demi-longueur] */
export const LOOP_RAMPES: [number, number, number, number][] = [1, -1].map(d => [voie(d), LOOP.y + d * 4.9, LOOP.w / 2, 1.2]);
export const LOOP_PIEDS: [number, number][] = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => [LOOP.x + a * 3.85, LOOP.y + b * 4.2]);
export const LOOP_PIED_R = 0.3;
/** Panneau de vitesse au bord de chaque approche. [x, y, sens de circulation] */
export const LOOP_PANNEAUX: [number, number, number][] = [1, -1].map(d => [voie(d) - d * 2.6, LOOP.y - d * 26, d]);
/** Vrai si (x, y) est sur la boucle ou son couloir d'approche, à r près : rien ne s'y pose. */
export const surLooping = (x: number, y: number, r = 0) => Math.abs(x - LOOP.x) < 4.2 + r && Math.abs(y - LOOP.y) < 30 + r;
