// Le ticket et le ruban de la chaisière (T871b) : des nombres tirés du geste, de son âge et des chaises payées, sans rendu.
import { hypot } from '@shared/maths';
import { G } from '@shared/comportements/caracteres/textes';

/** Un ticket du ruban (m), et combien on en a peint. */
export const TICKET = 0.115, N_RUBAN = 24;
/** s : dans DECHIRE, elle tire, puis arrache d'un coup sec. */
export const ARRACHE = 0.95;
/** Longueur du ruban qui pend du rouleau : rien, un bout, à mi-jambe, puis bien plus que sa main n'est haute. */
export const LONGUEUR = [0, 0.23, 0.92, TICKET * N_RUBAN] as const;
export const longueur = (n: number, geste: number): number => geste === G.RUBAN_TRAINE || geste === G.CALCULE ? LONGUEUR[3] : LONGUEUR[Math.max(0, Math.min(3, n))];
/** Le ticket au bout des doigts de sa main droite. */
export const ticketEnMain = (geste: number, tg: number): boolean => (geste === G.DECHIRE && tg > 0.45) || geste === G.RECLAME || geste === G.RUBAN;

/** Rayon de sa jupe (m), de la taille (u = 0) à l'ourlet (1) : elle s'arrondit sur les hanches, puis tombe. */
export const TAILLE_Y = 1.02, OURLET_Y = 0.1;
export const rayonJupe = (u: number): number => 0.17 + 0.095 * Math.sqrt(Math.min(1, Math.max(0, u) / 0.2)) + 0.055 * u;

/** Le ruban suit sa main comme une chaîne sans élan : chaque maille tombe, se pose au sol, puis se laisse tirer par celle d'avant.
 *  `p` : x, y, z par maille (repère du dessin) ; `l` : longueur sortie ; `ax`, `az`, `jupe` : l'axe de la jupe,
 *  qu'il ne traverse pas ; rend le nombre de mailles tenues. */
export function tomber(p: Float32Array, x: number, y: number, z: number, l: number, sol: number, dt: number, neuf: boolean, ax = 0, az = 0, jupe = false): number {
  const n = Math.min(N_RUBAN, Math.ceil(l / TICKET - 1e-6));
  for (let i = 0; i <= N_RUBAN; i++) {
    const o = i * 3, reste = Math.max(0, Math.min(TICKET, l - (i - 1) * TICKET));
    if (i === 0) { p[0] = x; p[1] = y; p[2] = z; continue; }
    if (neuf || i > n) { p[o] = p[o - 3]; p[o + 1] = Math.max(sol, p[o - 2] - reste); p[o + 2] = p[o - 1]; if (i > n) continue; }
    p[o + 1] = Math.max(sol, p[o + 1] - 2.2 * dt);
    let dx = p[o] - p[o - 3], dy = p[o + 1] - p[o - 2], dz = p[o + 2] - p[o - 1]; const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    // tout juste sorti, ou tassé au même point : il part de côté sur le sable, sinon droit dessous
    if (d < 1e-4) { const bas = p[o - 2] <= sol + 0.01; dx = bas ? 0.8 : 0; dz = bas ? 0.6 : 0; dy = bas ? 0 : -1; } else { dx /= d; dy /= d; dz /= d; }
    p[o] = p[o - 3] + dx * reste; p[o + 1] = Math.max(sol, p[o - 2] + dy * reste); p[o + 2] = p[o - 1] + dz * reste;
    if (!jupe) continue;
    const u = 1 - (p[o + 1] - sol - OURLET_Y) / (TAILLE_Y - OURLET_Y), jx = p[o] - ax, jz = p[o + 2] - az, j = hypot(jx, jz), r = rayonJupe(u) + 0.02;
    if (u > 0 && u < 1 && j < r && j > 1e-4) { p[o] = ax + jx * r / j; p[o + 2] = az + jz * r / j; }
  }
  return n;
}
