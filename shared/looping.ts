// Looping de l'ancienne chaussée extérieure est (piétonne, sans circulation) : une piste en boucle que l'on prend dans les deux sens.
// Deux boucles à la suite, reliées par un plat : on passe de la voie ouest à la voie est dans la première, et on revient dans la seconde.
// La simulation du jeu est plane : tant qu'une voiture est dans la boucle, sa position suit la piste, d'après une seule grandeur,
// l'angle parcouru `f` dans la boucle `n` (0 au bas de l'entrée, π au sommet, 2π au bas de la sortie), puis sur le plat la
// distance faite. Déterministe, sans rendu.
// Physique : dans la boucle seul l'élan compte (ni moteur, ni frein). La pesanteur ralentit la montée ; la voiture tient tant que
// la piste la pousse encore vers le centre (v²/R + g·cos f ≥ 0). D'où la vitesse minimale à l'entrée : √(5·g·R).
import * as det from './maths';
import type { CarState } from './car';

export const G = 9.81;
/** Milieu au sol, rayon des boucles, écart entre les deux voies, largeur de la piste, distance entre les deux boucles (m). */
export const LOOP = { x: 95.8, y: -60, r: 8, d: 3.4, w: 3.1, e: 26 };
/** Vitesse d'entrée en dessous de laquelle on ne fait pas le tour (m/s) : 71 km/h. */
export const LOOP_V = Math.sqrt(5 * G * LOOP.r);
/** Le scooter des neiges accroche la piste avec sa chenille : 50 km/h affichés au compteur lui suffisent (Paul, 25 déc.). */
export const LOOP_V_SCOOTER = 49.4 / 3.6;
const CG = 0.6;                       // hauteur du centre de la caisse au-dessus des roues
const PORTE = 1.1, CAP = 0.36;       // écart latéral (m) et angle (rad) admis à l'entrée
const GUIDE_L = 24, GUIDE_W = 2.4;    // couloir d'approche où la voiture est doucement ramenée dans l'axe
const lisse = (k: number) => k * k * (3 - 2 * k);
/** Voie (x) : 0, celle des deux entrées de la piste (et des deux sorties) ; 1, celle du plat entre les boucles. */
export const voie = (n: number) => LOOP.x + (n ? 1 : -1) * LOOP.d / 2;
/** Centre (y) de la n-ième boucle (0 ou 1) que l'on rencontre dans le sens dir (+1 vers le nord, −1 vers le sud). */
export const centre = (dir: number, n: number) => LOOP.y + dir * (n ? 1 : -1) * LOOP.e / 2;

export interface Chute { y: number; z: number; vy: number; vz: number; t: number; T: number; f0: number; f1: number }
export interface Tour { dir: 1 | -1; n: number; f: number; plat: number; v: number; u: number; chute: Chute | null; /** pesanteur ressentie sur la piste (m/s²), réglée pour que la vitesse minimale du véhicule suffise */ g: number }   // n : boucle en cours ; plat : m faits entre les deux (−1 : dans une boucle) ; u : écart à l'axe de la piste
/** Pose d'une voiture dans la boucle : hauteur des roues, cabré (rad, nez en l'air), lacet dans le plan de la piste. */
export interface PoseTour { z: number; p: number; l: number; /** Roulis sur une pente (T594). */ r?: number; z0?: number; p0?: number }   // z0, p0 : au pas d'avant, pour l'image entre deux pas

/** Point de la piste à l'angle f de la boucle n : x, y du jeu et hauteur. */
export function piste(dir: number, n: number, f: number, out: { x: number; y: number; z: number }): void {
  const k = Math.max(0, Math.min(1, f / (2 * Math.PI)));
  out.x = LOOP.x + (n ? -1 : 1) * LOOP.d * (lisse(k) - 0.5); out.y = centre(dir, n) + dir * LOOP.r * det.sin(f); out.z = LOOP.r * (1 - det.cos(f));
}
const sensDe = (s: CarState): 1 | -1 | 0 => { const sn = det.sin(s.h); return Math.abs(det.cos(s.h)) > det.sin(CAP) ? 0 : sn > 0 ? 1 : -1; };

/** Couloir d'approche : une voiture à peu près dans l'axe y est ramenée en douceur (au pouce, sinon, la porte serait trop étroite). */
export function guide(s: CarState, dt: number): void {
  const dir = sensDe(s); if (!dir || s.vf < 6) return;
  const av = (centre(dir, 0) - s.y) * dir, dx = voie(0) - s.x; if (av < 0 || av > GUIDE_L || Math.abs(dx) > GUIDE_W) return;
  const k = Math.min(1, 3.2 * dt), h = dir * Math.PI / 2, dh = det.atan2(det.sin(h - s.h), det.cos(h - s.h)), v = det.hypot(s.vx, s.vy);
  s.x += dx * k; s.h += dh * k; s.vx = det.cos(s.h) * v; s.vy = det.sin(s.h) * v;
}
/** La voiture, qui était en py au pas d'avant, vient-elle de passer la porte ? */
export function entre(s: CarState, py: number, vmin = LOOP_V): Tour | null {
  const dir = sensDe(s); if (!dir || s.vf < 0.5) return null;
  if (Math.abs(py - s.y) > 3) return null;
  for (let n = 0; n < 2; n++) {   // la seconde boucle se prend aussi du plat, si on y est venu par le côté
    const c = centre(dir, n), u = s.x - voie(n); if ((py - c) * dir >= 0 || (s.y - c) * dir < 0 || Math.abs(u) > PORTE) continue;
    return { dir, n, f: (s.y - c) * dir / LOOP.r, plat: -1, v: s.vf, u, chute: null, g: vmin * vmin / (5 * LOOP.r) };
  }
  return null;
}

/** Mètres jusqu'à la porte de la piste pour une voiture qui s'en approche dans l'axe, −1 si elle n'y va pas (affichage de la vitesse à tenir). */
export function approche(s: CarState): number {
  const dir = sensDe(s); if (!dir || s.vf < 1 || Math.abs(s.x - voie(0)) > 5) return -1;
  const d = (centre(dir, 0) - s.y) * dir; return d > 0 && d < 60 ? d : -1;
}

/** 0 : dans la boucle ; 1 : ressortie de l'autre côté ; 2 : redescendue en arrière par l'entrée ; 3 : tombée, écrasée au sol. */
export type Issue = 0 | 1 | 2 | 3;
const pt = { x: 0, y: 0, z: 0 };
export function stepTour(t: Tour, s: CarState, pose: PoseTour, dt: number): Issue {
  const { dir } = t, R = LOOP.r, C = centre(dir, t.n), x0 = s.x, y0 = s.y;
  let issue: Issue = 0;
  if (t.plat >= 0) {
    // sur le plat, entre les boucles : tout droit, avec l'élan de la première
    t.plat += t.v * dt; s.x = voie(1) + t.u; s.y = C + dir * t.plat; pose.z = pose.p = pose.l = 0;
    if (t.plat >= LOOP.e) { t.n = 1; t.f = (t.plat - LOOP.e) / R; t.plat = -1; }
  } else if (!t.chute) {
    t.v -= t.g * det.sin(t.f) * dt; t.f += t.v * dt / R; t.u -= t.u * Math.min(1, 1.5 * dt);
    if (t.f >= 2 * Math.PI && t.n === 0) { t.plat = (t.f - 2 * Math.PI) * R; s.x = voie(1) + t.u; s.y = C + dir * t.plat; pose.z = pose.p = pose.l = 0; }
    else if (t.f >= 2 * Math.PI || t.f <= 0) {
      // au ras du sol : la voiture repart sur la chaussée avec son élan
      issue = t.f > 0 ? 1 : 2; const reste = (issue === 1 ? t.f - 2 * Math.PI : t.f) * R;
      piste(dir, t.n, issue === 1 ? 2 * Math.PI : 0, pt); s.x = pt.x + t.u; s.y = C + dir * reste; s.h = dir * Math.PI / 2;
      s.vx = 0; s.vy = dir * t.v; s.vf = t.v; s.slip = 0; s.hit = 0; pose.z = pose.p = pose.l = 0; return issue;
    }
    else {
      piste(dir, t.n, t.f, pt); s.x = pt.x + t.u; s.y = pt.y; pose.z = pt.z; pose.p = t.f;
      const k = t.f / (2 * Math.PI); pose.l = (t.n ? dir : -dir) * det.atan(LOOP.d * 6 * k * (1 - k) / (2 * Math.PI * R));
      if (t.v * t.v / R + t.g * det.cos(t.f) < 0) {
        // la piste ne la tient plus : chute libre, retombée sur les roues près du centre
        const y = pt.y - dir * det.sin(t.f) * CG, z = pt.z + det.cos(t.f) * CG, vz = t.v * det.sin(t.f), vy = dir * t.v * det.cos(t.f);
        const T = (vz + Math.sqrt(vz * vz + 2 * G * Math.max(0.1, z - CG))) / G, fin = C + Math.max(-1.2, Math.min(1.2, y + vy * T - C));
        t.chute = { y, z, vy: (fin - y) / T, vz, t: 0, T, f0: t.f, f1: t.f < Math.PI * 0.8 ? 0 : 2 * Math.PI };
      }
    }
  } else {
    const c = t.chute; c.t = Math.min(c.T, c.t + dt); const k = c.t / c.T, f = c.f0 + (c.f1 - c.f0) * k * (0.45 + 0.55 * k);
    const y = c.y + c.vy * c.t, z = c.z + c.vz * c.t - G * c.t * c.t / 2;
    s.y = y + dir * det.sin(f) * CG; pose.z = Math.max(0, z - det.cos(f) * CG); pose.p = f; pose.l *= 1 - Math.min(1, 3 * dt); t.v = det.hypot(c.vy, c.vz - G * c.t);
    if (c.t >= c.T) { issue = 3; pose.z = pose.p = pose.l = 0; }
  }
  s.h = dir * Math.PI / 2; s.steer = 0; s.slip = 0; s.hit = 0; s.vf = t.v; s.vx = (s.x - x0) / dt; s.vy = (s.y - y0) / dt;
  if (issue === 3) s.vx = s.vy = s.vf = 0;
  return issue;
}

const BOUTS: [number, number][] = [[1, 0], [1, 1], [-1, 0], [-1, 1]];   // [sens, boucle]
/** Ce qui est solide au sol : le bas de chaque rampe, derrière elle, et le pied des béquilles. [x, y, demi-largeur, demi-longueur] */
export const LOOP_RAMPES: [number, number, number, number][] = BOUTS.map(([d, n]) => [voie(n), centre(d, n) + d * 4.9, LOOP.w / 2, 1.2]);
export const LOOP_PIEDS: [number, number][] = [0, 1].flatMap(n => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]): [number, number] => [LOOP.x + a * 3.85, centre(1, n) + b * 4.2]));
export const LOOP_PIED_R = 0.3;
/** Panneau de vitesse au bord de chaque approche. [x, y, sens de circulation] */
export const LOOP_PANNEAUX: [number, number, number][] = [1, -1].map(d => [voie(0) - 2.6, centre(d, 0) - d * 26, d]);
/** Demi-longueur de la piste et de ses deux couloirs d'approche. */
export const LOOP_DEMI = LOOP.e / 2 + 30;
/** Vrai si (x, y) est sur la piste ou un couloir d'approche, à r près : rien ne s'y pose. */
export const surLooping = (x: number, y: number, r = 0) => Math.abs(x - LOOP.x) < 4.2 + r && Math.abs(y - LOOP.y) < LOOP_DEMI + r;
/** Vrai si (x, y) est sur l'ancienne chaussée qui mène au looping : ni borne ni barrière, on y arrive et on s'y élance sans rien heurter,
 *  depuis le milieu de la place comme depuis le sud (Paul, 23 déc.). */
export const surAcces = (x: number, y: number) => x > 90.5 && x < 101.5 && y > -142 && y < 18;
