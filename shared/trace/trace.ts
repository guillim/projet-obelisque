// La trace d'une course (T706) : (instant, position, sorte) deux fois par seconde dans des tableaux de taille fixe, rien d'alloué pendant le jeu.
// Elle part avec le temps si elle peut entrer au tableau, et le serveur la relit (shared/trace/verif.ts).
import * as det from '../maths';

/** Sorte d'un point : ordinaire, marqué (départ, arrivée, étoile prise), arrivé par un saut que le jeu a voulu (tapis de tir, retour en piste). */
export const NORMAL = 0, CLE = 1, SAUT = 2;
export const PERIODE = 0.5, POINTS_MAX = 1500, TEXTE_MAX = 24_000;
/** m : d'un pas de jeu au suivant, rien d'honnête n'avance autant (le plus rapide : moins de 2 m) ; au-delà, la course ne compte plus. */
export const SAUT_PAS = 6;
export interface Point { t: number; x: number; y: number; k: number }
export interface Trace { n: number; t: Float64Array; x: Float32Array; y: Float32Array; k: Uint8Array; periode: number; prochain: number; dt: number; dx: number; dy: number; vive: boolean; saut: boolean }
export const makeTrace = (): Trace => ({ n: 0, t: new Float64Array(POINTS_MAX), x: new Float32Array(POINTS_MAX), y: new Float32Array(POINTS_MAX), k: new Uint8Array(POINTS_MAX), periode: PERIODE, prochain: 0, dt: 0, dx: 0, dy: 0, vive: false, saut: false });

function pousser(r: Trace, t: number, x: number, y: number, k: number): void {
  if (r.n === POINTS_MAX) {
    // course très longue : un point ordinaire sur deux s'en va, et la cadence est divisée par deux
    let j = 1;
    for (let i = 1, pair = false; i < r.n; i++) { if (r.k[i] === NORMAL && (pair = !pair)) continue; r.t[j] = r.t[i]; r.x[j] = r.x[i]; r.y[j] = r.y[i]; r.k[j] = r.k[i]; j++; }
    r.n = j; r.periode *= 2;
    if (r.n > POINTS_MAX - 32) { r.vive = false; return; }
  }
  r.t[r.n] = t; r.x[r.n] = x; r.y[r.n] = y; r.k[r.n] = k; r.n++;
}
/** Départ d'une course, à l'instant 0. */
export function debut(r: Trace, x: number, y: number): void { r.n = 0; r.periode = PERIODE; r.prochain = PERIODE; r.vive = true; r.saut = false; r.dt = 0; r.dx = x; r.dy = y; pousser(r, 0, x, y, CLE); }
/** Le jeu déplace le joueur d'un coup : le point suivant sera marqué comme tel. */
export function sauter(r: Trace): void { r.saut = true; }
/** Un pas de jeu, à l'instant t de l'épreuve ; `cle` : point gardé quoi qu'il arrive. */
export function noter(r: Trace, t: number, x: number, y: number, cle = false): void {
  if (!r.vive) return;
  if (r.saut) { r.saut = false; pousser(r, r.dt, r.dx, r.dy, CLE); pousser(r, t, x, y, SAUT); }
  else {
    if (det.hypot(x - r.dx, y - r.dy) > SAUT_PAS) { r.vive = false; return; }
    if (cle || t >= r.prochain) { pousser(r, t, x, y, cle ? CLE : NORMAL); r.prochain = t + r.periode; }
  }
  r.dt = t; r.dx = x; r.dy = y;
}
/** Arrivée : la trace en texte, ou null si la course ne compte pas. */
export function finir(r: Trace, t: number, x: number, y: number): string | null {
  noter(r, t, x, y, true); if (!r.vive) return null;
  r.vive = false; const s = ecrire(r); return s.length <= TEXTE_MAX ? s : null;
}

// Texte : écarts entiers (centisecondes et sorte, décimètres) en morceaux de 5 bits, un caractère chacun
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const entier = (v: number): string => { let s = ''; while (v >= 32) { s += A[32 + v % 32]; v = Math.floor(v / 32); } return s + A[v]; };
const signe = (v: number) => (v < 0 ? -2 * v - 1 : 2 * v);
function ecrire(r: Trace): string {
  let s = '', pt = 0, px = 0, py = 0;
  for (let i = 0; i < r.n; i++) {
    const t = Math.round(r.t[i] * 100), x = Math.round(r.x[i] * 10), y = Math.round(r.y[i] * 10);
    s += entier(Math.max(0, t - pt) * 4 + r.k[i]) + entier(signe(x - px)) + entier(signe(y - py)); pt = Math.max(pt, t); px = x; py = y;
  }
  return s;
}
/** Relit une trace ; null si le texte n'en est pas une. */
export function lire(s: unknown): Point[] | null {
  if (typeof s !== 'string' || !s.length || s.length > TEXTE_MAX) return null;
  let i = 0;
  const suivant = (): number => {
    for (let v = 0, m = 1; i < s.length && m < 1e9; m *= 32) { const c = A.indexOf(s[i++]); if (c < 0) break; v += (c % 32) * m; if (c < 32) return v; }
    return -1;
  };
  const l: Point[] = []; let t = 0, x = 0, y = 0;
  while (i < s.length) {
    const a = suivant(), b = suivant(), c = suivant();
    if (a < 0 || b < 0 || c < 0 || a % 4 > SAUT || l.length >= POINTS_MAX) return null;
    t += Math.floor(a / 4); x += b % 2 ? -(b + 1) / 2 : b / 2; y += c % 2 ? -(c + 1) / 2 : c / 2;
    l.push({ t: t / 100, x: x / 10, y: y / 10, k: a % 4 });
  }
  return l;
}

/** Le tour en voiture, après `stepLap` : la trace part et s'arrête avec le chrono. Rend celle du tour qui vient de finir. */
export function suivreTour(r: Trace, lap: { running: boolean; time: number; last: number | null; justFinished: boolean }, x: number, y: number): string | null {
  if (lap.justFinished && lap.last !== null) { const s = finir(r, lap.last, x, y); debut(r, x, y); return s; }
  if (lap.running) { if (lap.time === 0) debut(r, x, y); else noter(r, lap.time, x, y); }
  return null;
}
