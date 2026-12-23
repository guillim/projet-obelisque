// T91 — ombres de nuages, cuites dans la couche d'ombre du sol (decor/sol-texture.ts). Pur : ni Three.js ni toile, testé (nuages.test.ts).
// Quelques grandes ombres douces donnent au dallage ce que le ciel promet : du soleil, puis de l'ombre, puis du soleil. Elles ne
// tombent que sur la demi-place piétonne et ses aires d'angle dallées : le sol et les personnes lisent la couche d'ombre, pas les voitures, les pelouses ni les
// façades (une voiture au soleil sur un sol à l'ombre se verrait). Jamais au point de départ, sur la chaussée, au pied des palais
// ou du mur des Tuileries, ni sur le public du concert (ses corps de foule ne lisent pas la couche).

/** Chaque nuage : centre (x, y), demi-longueur et demi-largeur de ses lobes (m), angle de son axe (rad ; le vent va d'ouest en est). */
export const NUAGES: readonly (readonly [number, number, number, number, number])[] = [
  [72, 72, 16, 11, 0.2], [62, -8, 18, 11, -0.15], [44, -106, 15, 9.5, 0.1], [76, 112, 13, 9.5, 0.3], [40, 26, 13, 9.5, -0.3],
];
/** Part du soleil qu'un nuage retire en son cœur : une ombre de nuage est plus claire qu'une ombre portée. */
export const NUAGE_FOND = 0.55;
// trois lobes par nuage, décalés le long de l'axe et de part et d'autre : un contour irrégulier sans tirage
const LOBES = [[-0.55, 0.18, 0.62, 0.8], [0.05, -0.1, 0.7, 1], [0.6, 0.14, 0.55, 0.72]];

/** Couverture d'ombre de nuage en un point de la place (0 = soleil, `NUAGE_FOND` au cœur) ; bord doux sur 4 à 6 m. */
export function ombreNuages(x: number, y: number): number {
  let m = 0;
  for (const [cx, cy, L, W, a] of NUAGES) {
    const dx = x - cx, dy = y - cy; if (Math.abs(dx) > 2.2 * L || Math.abs(dy) > 2.2 * L) continue;
    const ca = Math.cos(a), sa = Math.sin(a), u = dx * ca + dy * sa, v = dy * ca - dx * sa; let f = 0;
    for (const [du, dv, kl, kw] of LOBES) { const p = (u - du * L) / (kl * L), q = (v - dv * W) / (kw * W); f += Math.exp(-(p * p + q * q)); }
    const t = Math.min(1, Math.max(0, (f - 0.15) / 0.8)); m = Math.max(m, t * t * (3 - 2 * t));
  }
  return m * NUAGE_FOND;
}
