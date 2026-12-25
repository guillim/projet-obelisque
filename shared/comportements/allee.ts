// Allée jusqu'à un siège (T412) : un chemin sur la grille des marcheurs d'une zone (ni solide, ni voiture garée, ni file de circulation,
// ni pelouse), pour qui vient s'asseoir de loin. Parcours en largeur à huit voisins depuis les abords du siège, borné à ALLEE_MAX,
// dans des tampons réutilisés. Déterministe, sans rendu.
import * as det from '../maths';
import type { Grille } from '../ambiance';
import { voieLibre, type Siege } from '../siege';
import { STATICS } from '../world';

/** On vient s'asseoir d'ALLEE_MAX m à pied au plus. */
export const ALLEE_MAX = 100;
/** La dernière ligne droite, des cases marchables au siège (m). */
const ABORD = 1.6;
/** Rayon de la fenêtre lue autour du siège (cases) et son côté. */
const R = 210, L = 2 * R + 1;
let par: Int32Array | null = null, file: Int32Array, pas: Uint16Array;
/** La fenêtre du dernier parcours. */
let G: Grille, i0 = 0, j0 = 0;
/** Les solides près du siège, relus à chaque parcours : la ligne droite des abords n'a pas à lire tout le décor à chaque case. */
const autour: (typeof STATICS)[number][] = [];
const sol: Siege = { x: 0, y: 0, h: 0, z: 0, dx: 0, dy: 0 };

const bloque = (i: number, j: number): boolean => i < 0 || j < 0 || i >= G.kw || j >= G.kh || G.ko[j * G.kw + i] !== 0;
const cx = (i: number) => G.x0 + (i + 0.5) * G.cell, cy = (j: number) => G.y0 + (j + 0.5) * G.cell;

/** Lit la grille depuis les abords du siège qui se tient debout en (sx, sy). false : aucun abord. */
export function lireAllees(g: Grille, sx: number, sy: number): boolean {
  if (!par) { par = new Int32Array(L * L); file = new Int32Array(L * L); pas = new Uint16Array(L * L); }
  G = g; i0 = Math.floor((sx - g.x0) / g.cell) - R; j0 = Math.floor((sy - g.y0) / g.cell) - R;
  par.fill(-1);
  sol.dx = sx; sol.dy = sy;
  const n = Math.ceil(ABORD / g.cell), max = Math.round(ALLEE_MAX / g.cell);
  let fin = 0;
  autour.length = 0;
  for (const o of STATICS) if (Math.abs(o.x - sx) <= 10 && Math.abs(o.y - sy) <= 10) autour.push(o);
  for (let v = R - n; v <= R + n; v++) for (let u = R - n; u <= R + n; u++) {
    const x = cx(i0 + u), y = cy(j0 + v);
    if (bloque(i0 + u, j0 + v) || det.hypot(x - sx, y - sy) > ABORD || !voieLibre(sol, x, y, autour)) continue;
    const k = v * L + u; par[k] = k; pas[k] = 0; file[fin++] = k;
  }
  for (let t = 0; t < fin; t++) {
    const k = file[t], u = k % L, v = (k - u) / L;
    if (pas[k] >= max) continue;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const x = u + a, y = v + b, q = y * L + x;
      if (x < 0 || y < 0 || x >= L || y >= L || par[q] >= 0 || bloque(i0 + x, j0 + y)) continue;
      // en biais, sans couper le coin d'un obstacle
      if (a && b && (bloque(i0 + x, j0 + v) || bloque(i0 + u, j0 + y))) continue;
      par[q] = k; pas[q] = pas[k] + 1; file[fin++] = q;
    }
  }
  return fin > 0;
}
/** La case atteinte la plus proche de (x, y), à une case près de la sienne ; -1 : aucune. */
function caseDe(x: number, y: number): number {
  const u = Math.floor((x - G.x0) / G.cell) - i0, v = Math.floor((y - G.y0) / G.cell) - j0;
  let best = -1;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const s = u + a, t = v + b, q = t * L + s;
    if (s >= 0 && t >= 0 && s < L && t < L && par![q] >= 0 && (best < 0 || pas[q] < pas[best])) best = q;
  }
  return best;
}
/** Longueur (m, à un voisin près) de l'allée depuis (x, y) ; Infinity : pas d'allée. */
export function longueur(x: number, y: number): number {
  const k = caseDe(x, y);
  return k < 0 ? Infinity : pas[k] * G.cell;
}
/** Tout droit d'une case à l'autre sans toucher une case prise. */
function droit(ax: number, ay: number, bx: number, by: number): boolean {
  const n = Math.ceil(det.hypot(bx - ax, by - ay) / 0.05);
  for (let t = 1; t < n; t++) {
    const x = ax + (bx - ax) * t / n, y = ay + (by - ay) * t / n;
    if (bloque(Math.floor((x - G.x0) / G.cell), Math.floor((y - G.y0) / G.cell))) return false;
  }
  return true;
}
/** Les points (x, y à la suite) où tourner en allant de (x, y) aux abords du siège, le dernier compris. */
export function allee(x: number, y: number): number[] {
  const out: number[] = [];
  let k = caseDe(x, y);
  if (k < 0) return out;
  let ax = cx(i0 + k % L), ay = cy(j0 + Math.floor(k / L)), bx = ax, by = ay;
  // on part du centre de sa case : un marcheur peut se trouver à côté de la grille
  out.push(ax, ay);
  while (par![k] !== k) {
    const q = par![k], qx = cx(i0 + q % L), qy = cy(j0 + Math.floor(q / L));
    if (!droit(ax, ay, qx, qy)) { out.push(bx, by); ax = bx; ay = by; }
    k = q; bx = qx; by = qy;
  }
  out.push(bx, by);
  return out;
}
