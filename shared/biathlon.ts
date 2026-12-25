// Biathlon du monde de Noël : deux tours de piste à skis, un tir couché, un tir debout, puis l'arrivée. Cinq balles, cinq plaques ;
// chaque plaque manquée ajoute une pénalité. Le cœur bat selon l'effort : plus on arrive essoufflé, plus la carabine bouge.
import * as det from './maths';
import { N_PORTES, plaques, PORTE_DEMI, PORTE_R, PORTES, STAND, surTrace, TOUR_M } from './noel';

/** Secondes ajoutées par plaque manquée, par porte manquée. */
export const PENALITE = 10, RATEE = 5, BALLES = 5, COUCHE = 1, DEBOUT = 2;
/** Rayon qui compte (m : couché, le petit point au centre ; debout, tout le disque), hauteur de l'œil (m) et recharge de la carabine (s). */
export const PLAQUE_R = { 1: 0.1, 2: 0.18 } as const, OEIL = { 1: 0.52, 2: 1.52 } as const, RECHARGE = 0.4;
/** Un appui donné pendant ces dernières secondes de recharge part dès que la carabine est prête ; plus tôt, c'est un doigt qui rebondit. */
export const AVANCE = 0.25;
export type Posture = 1 | 2;
export interface Tir { on: boolean; p: Posture; az: number; el: number; t: number; cd: number; balles: number; touche: boolean[]; recul: number; fin: number; /** pression du moment, 0 à 1 (mass start du stade) */ presse: number }
export const tir = (): Tir => ({ on: false, p: 2, az: 0, el: 0, t: 0, cd: 0, balles: 0, touche: [false, false, false, false, false], recul: 0, fin: 0, presse: 0 });
/** Départ de la visée : en dehors des plaques, à tant de mètres de celle du bout (plus loin que la prise du tir couché). */
export const DEPART = 0.3;
/** Le point tenu est-il à côté des plaques ? De quel côté les chercher (−1 : à gauche, 1 : à droite), 0 s'il est devant : le tapis voisin a les siennes, toutes pareilles. */
export function chercher(w: Tir): -1 | 0 | 1 { const d = STAND.y1 - STAND.y0, m = 0.24 / d; return w.az < AXES[w.p][0][0] - m ? 1 : w.az > AXES[w.p][4][0] + m ? -1 : 0; }
/** Épaule la carabine d'un côté des plaques (−1 : à gauche, 1 : à droite) : on les prend dans l'ordre, sans partir du milieu. */
export function epaule(w: Tir, p: Posture, cote: -1 | 1 = -1): void { Object.assign(w, tir()); w.on = true; w.p = p; w.balles = BALLES; const [a, e] = versPlaque(cote < 0 ? 0 : 4, p); w.az = a + cote * DEPART / (STAND.y1 - STAND.y0); w.el = e - (p === 1 ? 0.0035 : 0.009); }

export const REPOS = 85, EFFORT = 178;
/** Pouls (battements par minute) après dt secondes à l'effort e (0 à 1). */
export function pouls(b: number, e: number, dt: number): number { const c = REPOS + (EFFORT - REPOS) * Math.max(0, Math.min(1, e)); return b + (c - b) * Math.min(1, dt / (c > b ? 7 : 9)); }
/** Où la carabine s'écarte du point tenu (rad : à droite, en haut) : souffle lent, battement sec, tremblement. Couché et au calme, elle garde un
 *  peu de vie (0.6), qui s'efface à l'effort : sans cela elle ne bougeait que d'un centimètre et demi à la cible. */
export function flottement(t: number, b: number, p: Posture, dans: [number, number] = [0, 0], presse = 0): [number, number] {
  const k = (b - 60) / 118, a = (1 + 0.8 * presse) * (p === 1 ? 0.0011 : 0.0046) * (0.25 + 1.15 * k * k + 0.3 * k + (p === 1 ? 0.6 * (1 - k) * (1 - k) : 0)), s = 1.1 + 1.6 * k, ph = t * b / 60, c = ph - Math.floor(ph), choc = det.exp(-c * 9) * (p === 1 ? 0.6 : 1);
  dans[0] = a * (0.75 * det.sin(t * s) + 0.35 * det.sin(t * 2.7 * s + 1.3) + 0.25 * choc); dans[1] = a * (0.9 * det.sin(t * s * 1.37 + 0.6) + 0.25 * det.sin(t * 3.3 * s) + 0.8 * choc);
  if (presse > 0) { const n = a * 0.3 * presse; dans[0] += n * det.sin(t * 13.1); dans[1] += n * det.sin(t * 11.3 + 0.8); }   // la main tremble
  return dans;
}
/** Direction de tir vers le centre de la plaque k, vue du poste du milieu (rad : à droite, en haut). */
export function versPlaque(k: number, p: Posture): [number, number] {
  const [x, z] = plaques(2)[k], d = STAND.y1 - STAND.y0; return [det.atan2(x - STAND.x, d), det.atan2(z - OEIL[p], d)];
}
const AXES = { 1: [0, 1, 2, 3, 4].map(k => versPlaque(k, 1)), 2: [0, 1, 2, 3, 4].map(k => versPlaque(k, 2)) } as const;
/** La plaque encore debout sous le point (a, e), à r mètres près ; −1 si aucune. */
export function plaqueSous(w: Tir, a: number, e: number, r: number): number {
  const d = STAND.y1 - STAND.y0; for (let k = 0; k < 5; k++) if (!w.touche[k] && det.hypot(a - AXES[w.p][k][0], e - AXES[w.p][k][1]) * d < r) return k;
  return -1;
}
/** Couché, sur les coudes et la bretelle, la carabine se pose d'elle-même sur la plaque la plus proche (m), à ce rythme (par seconde). */
const PRISE = 0.225, POSE = 2.4;
/** Fait avancer la carabine d'un pas ; (dx, dy) : visée demandée (rad). */
export function viser(w: Tir, dx: number, dy: number, dt: number): void {
  w.t += dt; w.cd = Math.max(0, w.cd - dt); w.recul = Math.max(0, w.recul - dt * 3.5);
  const m = 0.06; w.az = Math.max(-m, Math.min(m, w.az + dx)); w.el = Math.max(-m * 0.6, Math.min(m * 0.6, w.el + dy));
  if (w.p === 1) { const k = plaqueSous(w, w.az, w.el, PRISE); if (k >= 0) { const q = Math.min(1, POSE * dt); w.az += (AXES[1][k][0] - w.az) * q; w.el += (AXES[1][k][1] - w.el) * q; } }
  if (w.balles === 0) w.fin += dt;
}
/** Point visé en cet instant (rad), flottement et recul compris. */
export function mire(w: Tir, b: number, dans: [number, number] = [0, 0]): [number, number] { flottement(w.t, b, w.p, dans, w.presse); dans[0] += w.az; dans[1] += w.el + w.recul * w.recul * (w.p === 1 ? 0.005 : 0.009); return dans; }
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
const AU_STAND = { x: STAND.x, y: STAND.y0 };
export function prochain(c: Course): { x: number; y: number } | null {
  if (c.ph !== 'ski') return null;
  return c.tour >= TOURS ? PORTES[0] : c.porte < N_PORTES ? PORTES[c.porte] : AU_STAND;
}
const Q1 = { x: 0, y: 0, h: 0 }, Q2 = { x: 0, y: 0, h: 0 }, Q3 = { x: 0, y: 0, h: 0 };
/** Abscisse du tracé la plus proche de (x, y), entre la porte d'avant et la prochaine : à calculer une fois pour tous les points du chemin. */
export function abscisse(c: Course, x: number, y: number): number {
  const pas = TOUR_M / N_PORTES, but = c.porte * pas; let s0 = but, m = 1e9;
  for (let s = but - pas - 4; s <= but; s += 1) { const q = surTrace(s, Q1), e = det.hypot(q.x - x, q.y - y); if (e < m) { m = e; s0 = s; } }
  return s0;
}
/** Point du chemin à suivre, d mètres devant (x, y) : le tracé jusqu'à la prochaine porte et au-delà, rejoint en douceur ; tout droit vers le stand et l'arrivée.
 *  `s0` : abscisse() du même endroit. `dans` : objet à remplir (douze appels par image en course) ; sans lui, un objet neuf. */
export function chemin(c: Course, x: number, y: number, d: number, s0 = abscisse(c, x, y), dans: { x: number; y: number; h: number } = { x: 0, y: 0, h: 0 }): { x: number; y: number; h: number } | null {
  const b = prochain(c); if (!b) return null;
  if (c.tour < TOURS && c.porte < N_PORTES) {
    const o = surTrace(s0, Q1), q = surTrace(s0 + d, Q2), k = det.exp(-d / 6), r = surTrace(s0 + d + 0.5, Q3), k2 = det.exp(-(d + 0.5) / 6), dx = x - o.x, dy = y - o.y;
    dans.x = q.x + dx * k; dans.y = q.y + dy * k; dans.h = det.atan2(r.y + dy * k2 - dans.y, r.x + dx * k2 - dans.x); return dans;
  }
  const l = det.hypot(b.x - x, b.y - y); if (d > l) return null;
  dans.x = x + (b.x - x) * d / l; dans.y = y + (b.y - y) * d / l; dans.h = det.atan2(b.y - y, b.x - x); return dans;
}
