// Où l'eau dort sur la place (T399), et le bruit commun aux dessins du sol. Lu par la cuisson du sol (`sol-vecu.ts` : la pierre humide
// autour de l'eau) et par ce qui est posé dessus (`sol-depots.ts` : l'eau elle-même). Pur, le même à chaque chargement.

/** Bruit de valeur lisse, 0 à 1, de maille `m` mètres ; pur, le même à chaque chargement. */
export function bruit(x: number, y: number, m: number, graine = 0): number {
  const h = (i: number, j: number) => { let v = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(graine, 2147483647)) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
  const fx = x / m, fy = y / m, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  return (h(ix, iy) * (1 - sx) + h(ix + 1, iy) * sx) * (1 - sy) + (h(ix, iy + 1) * (1 - sx) + h(ix + 1, iy + 1) * sx) * sy;
}

/** Flaques : [x, y, demi-longueur, demi-largeur, angle] en mètres et radians. Posées à la main dans les creux : au bord des caniveaux
 *  de la demi-place, sous le vent des bassins, au pied des chantiers, sur les pavés de la chaussée le long des bordures. */
export const FLAQUES: readonly (readonly [number, number, number, number, number])[] = [
  // demi-place, au sud (chantier de l'ancien fossé) puis en remontant vers le nord
  [19.5, -85, 4.6, 1.9, 0.15], [29.5, -89.5, 4, 1.5, -0.12], [25, -101, 3.8, 1.5, 1.2], [37.5, -81, 3.4, 1.1, 1.5], [22.5, -56, 3, 1.1, 1.45],
  [35.8, -62, 4.8, 0.95, 1.57], [46, -48, 3, 1.2, 0.5], [35.4, -20, 5, 0.9, 1.57], [27.5, 2.5, 4.6, 1.9, 0.25], [20.4, 15, 3, 0.95, 1.5],
  [43, 9, 3.6, 1.4, -0.5], [33.9, 30, 4.6, 0.95, 1.57], [50, 27, 3.2, 1.3, 0.9], [25, 47, 3.8, 1.6, 1.3], [40, 66, 4.2, 1.7, -0.3], [28.5, 92, 4.4, 1.6, 0.5],
  [66, 2.5, 3.8, 1.5, 0.2], [83, -4, 3.2, 1.3, 1.4], [51, 15, 3.4, 1.3, 0.1], [65, -52, 2.6, 1.1, 0.4],
  // terre-plein : sous le vent des bassins et autour de l'obélisque
  [6.5, -45, 3.4, 1.3, 0.5], [-5.5, -20.5, 4, 1.7, -0.3], [6.5, -17, 3.4, 1.4, 0.35], [-5.5, 22, 3.6, 1.4, 0.4], [8, 46, 3, 1.2, -0.6], [-9.5, -36, 2.6, 1, 1.3],
  // aires de l'ouest et de l'est, chaussée
  [-66, -24, 3.8, 1.5, 0.4], [-73, 34, 3.6, 1.4, -0.4], [-93.3, 34, 4.8, 0.9, 1.57], [-48, 8, 4, 1.3, 0.1], [-32, -66, 3.8, 1.2, 1.4], [12, 140, 4.2, 1.3, 0.1],
  [38, 146, 3.8, 1.3, -0.1], [-22, 132, 3.6, 1.2, 0.2], [-10, -108, 4.2, 1.5, 1.1], [6, -126, 3.8, 1.2, 0.3], [71, 30, 3.2, 1.3, 1.2], [75, -28, 3.2, 1.2, 0.3],
];

/** Contour (repère de la simulation) de la pierre encore humide autour d'une flaque, `k` fois plus grand qu'elle ; pour la cuisson du sol. */
export function contourHumide([x, y, a, b, an]: readonly number[], k: number): [number, number][] {
  const ca = Math.cos(an), sa = Math.sin(an);
  return Array.from({ length: 26 }, (_, i) => { const t = i / 26 * 2 * Math.PI, q = 0.62 + 0.76 * bruit(x * 3 + 2.4 * Math.cos(t), y * 3 + 2.4 * Math.sin(t), 0.9, 12 + Math.round(k * 10)), u = Math.cos(t) * a * k * q, v = Math.sin(t) * (b * k + 0.5) * q; return [x + ca * u - sa * v, y + sa * u + ca * v]; });
}
