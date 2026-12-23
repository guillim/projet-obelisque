// Biathlon du monde de Noël : deux tours de piste à skis, un tir couché, un tir debout, puis l'arrivée. Cinq balles, cinq plaques ;
// chaque plaque manquée ajoute une pénalité. Le cœur bat selon l'effort : plus on arrive essoufflé, plus la carabine bouge.
import * as det from './maths';
import { N_PORTES, plaques, PORTE_R, PORTES, STAND } from './noel';

export const PENALITE = 10, BALLES = 5, COUCHE = 1, DEBOUT = 2;
/** Rayon d'une plaque (m), hauteur de l'œil (m) et recharge de la carabine (s). */
export const PLAQUE_R = { 1: 0.12, 2: 0.18 } as const, OEIL = { 1: 0.52, 2: 1.52 } as const, RECHARGE = 1;
export type Posture = 1 | 2;
export interface Tir { on: boolean; p: Posture; az: number; el: number; t: number; cd: number; balles: number; touche: boolean[]; recul: number; fin: number }
export const tir = (): Tir => ({ on: false, p: 2, az: 0, el: 0, t: 0, cd: 0, balles: 0, touche: [false, false, false, false, false], recul: 0, fin: 0 });
export function epaule(w: Tir, p: Posture): void { Object.assign(w, tir()); w.on = true; w.p = p; w.balles = BALLES; w.az = 0.012; w.el = -0.006; }

export const REPOS = 85, EFFORT = 178;
/** Pouls (battements par minute) après dt secondes à l'effort e (0 à 1). */
export function pouls(b: number, e: number, dt: number): number { const c = REPOS + (EFFORT - REPOS) * Math.max(0, Math.min(1, e)); return b + (c - b) * Math.min(1, dt / (c > b ? 7 : 9)); }
/** Où la carabine s'écarte du point tenu (rad : à droite, en haut) : souffle lent, battement sec, tremblement. */
export function flottement(t: number, b: number, p: Posture): [number, number] {
  const k = (b - 60) / 118, a = (p === 1 ? 0.0025 : 0.0046) * (0.25 + 1.15 * k * k + 0.3 * k), s = 1.1 + 1.6 * k, ph = t * b / 60, c = ph - Math.floor(ph), choc = det.exp(-c * 9) * (p === 1 ? 0.6 : 1);
  return [a * (0.75 * det.sin(t * s) + 0.35 * det.sin(t * 2.7 * s + 1.3) + 0.25 * choc), a * (0.9 * det.sin(t * s * 1.37 + 0.6) + 0.25 * det.sin(t * 3.3 * s) + 0.8 * choc)];
}
/** Direction de tir vers le centre de la plaque k, vue du poste du milieu (rad : à droite, en haut). */
export function versPlaque(k: number, p: Posture): [number, number] {
  const [x, z] = plaques(2)[k], d = STAND.y1 - STAND.y0; return [det.atan2(x - STAND.x, d), det.atan2(z - OEIL[p], d)];
}
/** Fait avancer la carabine d'un pas ; (dx, dy) : visée demandée (rad). */
export function viser(w: Tir, dx: number, dy: number, dt: number): void {
  w.t += dt; w.cd = Math.max(0, w.cd - dt); w.recul = Math.max(0, w.recul - dt * 2.2);
  const m = 0.06; w.az = Math.max(-m, Math.min(m, w.az + dx)); w.el = Math.max(-m * 0.6, Math.min(m * 0.6, w.el + dy));
  if (w.balles === 0) w.fin += dt;
}
/** Point visé en cet instant (rad), flottement et recul compris. */
export function mire(w: Tir, b: number): [number, number] { const [a, e] = flottement(w.t, b, w.p); return [w.az + a, w.el + e + w.recul * w.recul * 0.014]; }
/** Tire : rend la plaque touchée (0 à 4), −1 si aucune, −2 si la carabine n'est pas prête. */
export function feu(w: Tir, b: number): number {
  if (!w.on || w.cd > 0 || w.balles <= 0) return -2;
  const [a, e] = mire(w, b), d = STAND.y1 - STAND.y0; w.balles--; w.cd = RECHARGE; w.recul = 1;
  for (let k = 0; k < 5; k++) { const [x, z] = versPlaque(k, w.p); if (det.hypot(a - x, e - z) * d < PLAQUE_R[w.p]) { if (w.touche[k]) return -1; w.touche[k] = true; return k; } }
  return -1;
}
export const manquees = (w: Tir) => w.touche.filter(x => !x).length;

export type Phase = 'non' | 'decompte' | 'ski' | 'tir' | 'fini';
export interface Course { ph: Phase; t: number; tour: number; porte: number; pen: number; total: number }
export const course = (): Course => ({ ph: 'non', t: 0, tour: 0, porte: 0, pen: 0, total: 0 });
export const TOURS = 2, DECOMPTE = 3;
export function partirCourse(c: Course): void { Object.assign(c, course()); c.ph = 'decompte'; c.t = -DECOMPTE; }
export const presDuPoste = (x: number, y: number) => Math.abs(x - STAND.x) < 2.6 && Math.abs(y - STAND.y0) < 3.2;
export const presDuDepart = (x: number, y: number) => det.hypot(x - PORTES[0].x, y - PORTES[0].y) < 5;
/** Un pas de course. Rend ce qui vient d'arriver : départ, porte franchie, arrivée au tir, fin. */
export function stepCourse(c: Course, x: number, y: number, dt: number): '' | 'depart' | 'porte' | 'tir' | 'fini' {
  if (c.ph === 'non' || c.ph === 'fini') return '';
  c.t += dt;
  if (c.ph === 'decompte') { if (c.t < 0) return ''; c.ph = 'ski'; c.porte = 1; return 'depart'; }
  if (c.ph === 'tir') return '';
  if (c.porte < N_PORTES) { const p = PORTES[c.porte]; if (det.hypot(x - p.x, y - p.y) > PORTE_R) return ''; c.porte++; return 'porte'; }
  if (c.tour < TOURS) { if (!presDuPoste(x, y)) return ''; c.ph = 'tir'; return 'tir'; }   // fin de tour : au pas de tir
  return '';
}
/** Le tir est fini : pénalités, puis tour suivant, ou l'arrivée après le dernier. */
export function finTir(c: Course, manque: number): void { c.pen += manque; c.tour++; c.ph = 'ski'; c.porte = c.tour < TOURS ? 1 : N_PORTES; }
/** Arrivée : après le dernier tir, l'arche. */
export function arrivee(c: Course, x: number, y: number): boolean {
  if (c.ph !== 'ski' || c.tour < TOURS || det.hypot(x - PORTES[0].x, y - PORTES[0].y) > PORTE_R) return false;
  c.ph = 'fini'; c.total = c.t + c.pen * PENALITE; return true;
}
/** Où aller maintenant. */
export function prochain(c: Course): { x: number; y: number } | null {
  if (c.ph !== 'ski') return null;
  return c.tour >= TOURS ? PORTES[0] : c.porte < N_PORTES ? PORTES[c.porte] : { x: STAND.x, y: STAND.y0 };
}
