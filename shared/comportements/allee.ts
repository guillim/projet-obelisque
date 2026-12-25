// Allée jusqu'à un siège (T412) : un chemin sur la grille des marcheurs d'une zone (ni solide, ni voiture garée, ni file de circulation,
// ni pelouse), pour qui vient s'asseoir de loin. Parcours en largeur à huit voisins depuis les abords du siège, borné à ALLEE_MAX,
// dans des tampons réutilisés. Découpé en tranches : un pas de simulation ne visite qu'un nombre fixé de cases (un compte, jamais une
// horloge). Déterministe, sans rendu.
import * as det from '../maths';
import type { Grille } from '../ambiance';
import { voieLibre, type Siege } from '../siege';
import { STATICS } from '../world';

/** On vient s'asseoir d'ALLEE_MAX m à pied au plus. */
export const ALLEE_MAX = 100;
/** Travail d'un pas : une case développée vaut 1, une case d'abord essayée en ligne droite ABORD_U, quatre cases traversées en
 *  reconstruisant le chemin 1. Le dernier essai d'un pas peut dépasser d'ABORD_U au plus. */
export const BUDGET = 1000, ABORD_U = 120;
/** La dernière ligne droite, des cases marchables au siège (m). */
const ABORD = 1.6;
/** Rayon de la fenêtre lue autour du siège (cases) et son côté. */
const R = 210, L = 2 * R + 1;
let vu: Uint32Array | null = null, par: Int32Array, file: Int32Array, pas: Uint16Array;
/** La fenêtre du parcours en cours : sa grille, son coin, son numéro (une case est vue quand `vu` le porte), la file. */
let G: Grille, i0 = 0, j0 = 0, numero = 0, tete = 0, fin = 0, abord = 0, max = 0, nAbord = 0;
const sol: Siege = { x: 0, y: 0, h: 0, z: 0, dx: 0, dy: 0 };
/** Les solides près du siège, relus à chaque parcours : la ligne droite des abords n'a pas à lire tout le décor à chaque case. */
const autour: (typeof STATICS)[number][] = [];

const bloque = (i: number, j: number): boolean => i < 0 || j < 0 || i >= G.kw || j >= G.kh || G.ko[j * G.kw + i] !== 0;
const cx = (i: number) => G.x0 + (i + 0.5) * G.cell, cy = (j: number) => G.y0 + (j + 0.5) * G.cell;

/** Commence la lecture de la grille depuis les abords du siège qui se tient debout en (sx, sy) ; `lireAllees` la poursuit. */
export function ouvrirAllees(g: Grille, sx: number, sy: number): void {
  if (!vu) { vu = new Uint32Array(L * L); par = new Int32Array(L * L); file = new Int32Array(L * L); pas = new Uint16Array(L * L); }
  G = g; i0 = Math.floor((sx - g.x0) / g.cell) - R; j0 = Math.floor((sy - g.y0) / g.cell) - R;
  numero++; tete = fin = abord = 0; sol.dx = sx; sol.dy = sy;
  nAbord = Math.ceil(ABORD / g.cell); max = Math.round(ALLEE_MAX / g.cell);
  autour.length = 0;
  for (const o of STATICS) if (Math.abs(o.x - sx) <= 10 && Math.abs(o.y - sy) <= 10) autour.push(o);
}
/** Poursuit la lecture d'au plus `budget` ; rend le travail fait, moins que `budget` quand elle est finie. */
export function lireAllees(budget: number): number {
  const cote = 2 * nAbord + 1;
  let fait = 0;
  for (; abord < cote * cote && fait < budget; abord++) {
    const u = R - nAbord + abord % cote, v = R - nAbord + Math.floor(abord / cote), x = cx(i0 + u), y = cy(j0 + v);
    if (bloque(i0 + u, j0 + v) || det.hypot(x - sol.dx, y - sol.dy) > ABORD) { fait++; continue; }
    fait += ABORD_U;
    if (!voieLibre(sol, x, y, autour)) continue;
    const k = v * L + u; vu![k] = numero; par[k] = k; pas[k] = 0; file[fin++] = k;
  }
  for (; tete < fin && fait < budget; tete++, fait++) {
    const k = file[tete], u = k % L, v = (k - u) / L;
    if (pas[k] >= max) continue;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const x = u + a, y = v + b, q = y * L + x;
      if (x < 0 || y < 0 || x >= L || y >= L || vu![q] === numero || bloque(i0 + x, j0 + y)) continue;
      // en biais, sans couper le coin d'un obstacle
      if (a && b && (bloque(i0 + x, j0 + v) || bloque(i0 + u, j0 + y))) continue;
      vu![q] = numero; par[q] = k; pas[q] = pas[k] + 1; file[fin++] = q;
    }
  }
  return fait;
}
/** La case atteinte la plus proche de (x, y), à une case près de la sienne ; -1 : aucune. */
function caseDe(x: number, y: number): number {
  const u = Math.floor((x - G.x0) / G.cell) - i0, v = Math.floor((y - G.y0) / G.cell) - j0;
  let best = -1;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const s = u + a, t = v + b, q = t * L + s;
    if (s >= 0 && t >= 0 && s < L && t < L && vu![q] === numero && (best < 0 || pas[q] < pas[best])) best = q;
  }
  return best;
}
/** Longueur (m, à un voisin près) de l'allée depuis (x, y) ; Infinity : pas d'allée. */
export function longueur(x: number, y: number): number {
  const k = caseDe(x, y);
  return k < 0 ? Infinity : pas[k] * G.cell;
}
/** Cases traversées par le dernier `droit`. */
let traversees = 0;
/** Tout droit du centre d'une case de la fenêtre à celui d'une autre, sans toucher une case prise (parcours exact de la grille). */
function droit(k: number, q: number): boolean {
  let u = i0 + k % L, v = j0 + Math.floor(k / L);
  const u1 = i0 + q % L, v1 = j0 + Math.floor(q / L), du = Math.abs(u1 - u), dv = Math.abs(v1 - v), su = u1 > u ? 1 : -1, sv = v1 > v ? 1 : -1;
  // e : de quel côté de la droite on se trouve ; 0 : pile sur un coin, les deux voisines comptent
  let e = du - dv;
  while (u !== u1 || v !== v1) {
    traversees++;
    if (e > 0) { u += su; e -= 2 * dv; }
    else if (e < 0) { v += sv; e += 2 * du; }
    else { if (bloque(u + su, v) || bloque(u, v + sv)) return false; u += su; v += sv; e += 2 * (du - dv); }
    if (bloque(u, v)) return false;
  }
  return true;
}
/** Le chemin en cours de reconstruction : la case lue, le dernier point posé, la dernière case vue en ligne droite. */
let ici = -1, pose = -1, dernier = -1;
const chemin: number[] = [];
const noter = (k: number): void => { chemin.push(cx(i0 + k % L), cy(j0 + Math.floor(k / L))); };
/** Commence le chemin de (x, y), qui a une `longueur`, aux abords du siège. */
export function ouvrirChemin(x: number, y: number): void {
  chemin.length = 0;
  ici = pose = dernier = caseDe(x, y);
  // on part du centre de sa case : un marcheur peut se trouver à côté de la grille
  noter(ici);
}
/** Poursuit le chemin d'au plus `budget` ; rend le travail fait. Les points (x, y à la suite) où tourner, une fois fini. */
export function tracerChemin(budget: number): { fait: number; points: number[] | null } {
  let fait = 0;
  while (par[ici] !== ici) {
    if (fait >= budget) return { fait, points: null };
    const q = par[ici];
    traversees = 0;
    if (!droit(pose, q)) { noter(dernier); pose = dernier; }
    fait += 1 + (traversees >> 2);
    ici = dernier = q;
  }
  noter(dernier);
  return { fait, points: chemin.slice() };
}
