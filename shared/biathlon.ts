// Biathlon du monde de Noël : deux tours de piste à skis, un tir couché, un tir debout, puis l'arrivée. Cinq balles, cinq plaques ;
// chaque plaque manquée ajoute une pénalité. Le cœur bat selon l'effort : plus on arrive essoufflé, plus la carabine bouge.
import * as det from './maths';
import { N_PORTES, plaques, PORTE_DEMI, PORTE_R, PORTES, STAND, surTrace, TOUR_M } from './noel';

/** Secondes ajoutées par plaque manquée, par porte manquée. */
export const PENALITE = 10, RATEE = 5, BALLES = 5, COUCHE = 1, DEBOUT = 2;
/** Rayon d'une plaque (m), hauteur de l'œil (m) et recharge de la carabine (s). */
export const PLAQUE_R = { 1: 0.12, 2: 0.18 } as const, OEIL = { 1: 0.52, 2: 1.52 } as const, RECHARGE = 1;
export type Posture = 1 | 2;
export interface Tir { on: boolean; p: Posture; az: number; el: number; t: number; cd: number; balles: number; touche: boolean[]; recul: number; fin: number }
export const tir = (): Tir => ({ on: false, p: 2, az: 0, el: 0, t: 0, cd: 0, balles: 0, touche: [false, false, false, false, false], recul: 0, fin: 0 });
export function epaule(w: Tir, p: Posture): void { Object.assign(w, tir()); w.on = true; w.p = p; w.balles = BALLES; const [a, e] = versPlaque(2, p); w.az = a + 0.011; w.el = e - 0.013; }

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
export interface Course { ph: Phase; t: number; tour: number; porte: number; pen: number; ratees: number; total: number; x: number; y: number }
export const course = (): Course => ({ ph: 'non', t: 0, tour: 0, porte: 0, pen: 0, ratees: 0, total: 0, x: NaN, y: NaN });
export const TOURS = 2, DECOMPTE = 5;
export function partirCourse(c: Course): void { Object.assign(c, course()); c.ph = 'decompte'; c.t = -DECOMPTE; }
export const presDuPoste = (x: number, y: number) => Math.abs(x - STAND.x) < 2.6 && Math.abs(y - STAND.y0) < 3.2;
/** En course, tout le devant du pas de tir compte : on n'a pas à trouver le bon tapis. */
export const auStand = (x: number, y: number) => Math.abs(x - STAND.x) < STAND.demi + 0.6 && Math.abs(y - STAND.y0) < 4.5;
export const presDuDepart = (x: number, y: number) => det.hypot(x - PORTES[0].x, y - PORTES[0].y) < 5;
/** Une porte est-elle franchie entre (x0, y0) et (x, y) ? 1 : entre les drapeaux (dans un sens ou l'autre), −1 : passée à côté, 0 : pas encore. */
export function franchie(k: number, x0: number, y0: number, x: number, y: number): -1 | 0 | 1 {
  const p = PORTES[k], c = det.cos(p.h), n = det.sin(p.h), a = (x0 - p.x) * c + (y0 - p.y) * n, b = (x - p.x) * c + (y - p.y) * n;
  if (a < 0 === b < 0 || Math.abs(b - a) > 3) return 0;
  const l = Math.abs((y - p.y) * c - (x - p.x) * n); return l < PORTE_DEMI ? 1 : a < 0 && l < 16 ? -1 : 0;
}
/** Un pas de course. Rend ce qui vient d'arriver : départ, porte franchie ou manquée, arrivée au tir. Une porte manquée coûte du temps, jamais la course. */
export function stepCourse(c: Course, x: number, y: number, dt: number): '' | 'depart' | 'porte' | 'ratee' | 'tir' {
  if (c.ph === 'non' || c.ph === 'fini') return '';
  c.t += dt; const x0 = c.x, y0 = c.y; c.x = x; c.y = y;
  if (c.ph === 'decompte') { if (c.t < 0) return ''; c.ph = 'ski'; c.porte = 1; return 'depart'; }
  if (c.ph === 'tir') return '';
  if (c.porte < N_PORTES) {
    const f = franchie(c.porte, x0, y0, x, y); if (f) { c.porte++; if (f > 0) return 'porte'; c.ratees++; return 'ratee'; }
    if (c.porte + 1 < N_PORTES && franchie(c.porte + 1, x0, y0, x, y) > 0) { c.porte += 2; c.ratees++; return 'ratee'; }   // la suivante d'abord : celle-ci est manquée
    return '';
  }
  if (c.tour < TOURS && auStand(x, y)) { c.ph = 'tir'; return 'tir'; }                       // fin de tour : au pas de tir
  return '';
}
/** Le tir est fini : pénalités, puis tour suivant, ou l'arrivée après le dernier. */
export function finTir(c: Course, manque: number): void { c.pen += manque; c.tour++; c.ph = 'ski'; c.porte = c.tour < TOURS ? 1 : N_PORTES; }
/** Secondes de pénalité prises jusqu'ici. */
export const penalites = (c: Course) => c.pen * PENALITE + c.ratees * RATEE;
/** Arrivée : après le dernier tir, l'arche. */
export function arrivee(c: Course, x: number, y: number): boolean {
  if (c.ph !== 'ski' || c.tour < TOURS || det.hypot(x - PORTES[0].x, y - PORTES[0].y) > PORTE_R) return false;
  c.ph = 'fini'; c.total = c.t + penalites(c); return true;
}
/** Où aller maintenant. */
export function prochain(c: Course): { x: number; y: number } | null {
  if (c.ph !== 'ski') return null;
  return c.tour >= TOURS ? PORTES[0] : c.porte < N_PORTES ? PORTES[c.porte] : { x: STAND.x, y: STAND.y0 };
}
/** Point du chemin à suivre, d mètres devant (x, y) : le tracé jusqu'à la prochaine porte et au-delà, rejoint en douceur ; tout droit vers le stand et l'arrivée. */
export function chemin(c: Course, x: number, y: number, d: number): { x: number; y: number; h: number } | null {
  const b = prochain(c); if (!b) return null;
  if (c.tour < TOURS && c.porte < N_PORTES) {
    const pas = TOUR_M / N_PORTES, but = c.porte * pas; let s0 = but, m = 1e9;
    for (let s = but - pas - 4; s <= but; s += 1) { const q = surTrace(s), e = det.hypot(q.x - x, q.y - y); if (e < m) { m = e; s0 = s; } }
    const o = surTrace(s0), q = surTrace(s0 + d), k = det.exp(-d / 6), r = surTrace(s0 + d + 0.5), k2 = det.exp(-(d + 0.5) / 6), dx = x - o.x, dy = y - o.y, X = q.x + dx * k, Y = q.y + dy * k;
    return { x: X, y: Y, h: det.atan2(r.y + dy * k2 - Y, r.x + dx * k2 - X) };
  }
  const l = det.hypot(b.x - x, b.y - y); if (d > l) return null;
  return { x: x + (b.x - x) * d / l, y: y + (b.y - y) * d / l, h: det.atan2(b.y - y, b.x - x) };
}
