// T288 — ce que les murs d'une zone cachent de la place (docs/lieux/moteur.md, « What the walls of a zone hide of the square »).
// Règle pure, sans rendu. Une zone est bordée de murs opaques d'au moins `haut` mètres, percés d'une suite de baies sur son axe
// (la porte, puis chaque resserrement) ; l'œil est dans son aire. Un objet du côté de la place, plus bas que les murs, n'est vu qu'au
// travers de chaque baie : s'il est tout entier hors du secteur qu'une baie laisse voir, aucune ligne de vue ne l'atteint et il n'est
// pas dessiné. Rien ne peut donc clignoter : ce qui est retiré n'était pas à l'écran. Repère de la porte : `s` vers le fond de la
// zone (0 à la porte), `t` en travers.
import type { ZoneCat } from '@shared/zones';

/** Rayon (m) autour de la caméra où l'œil peut être : plan proche (0,5 m et son débord de 0,6 m), interpolation d'une image. */
export const MARGE_OEIL = 1.5;
/** La même marge en hauteur (m) : la caméra à pied est à 2,35 m (src/tuning.ts), et ne bouge en hauteur que par son amorti. */
export const MARGE_HAUT = 0.3;
/** Une baie ne compte que si l'œil est au moins à cette distance (m) derrière elle, marge comprise. */
export const AVANT = 4;
/** Boîte d'un objet dans le repère de la porte : [s min, s max, t min, t max], et son sommet (m). */
export type Boite = [number, number, number, number];

/** Repère de la porte d'une zone : profondeur et travers d'un point (x, y) de la simulation. */
export const profondeurDe = (z: ZoneCat, x: number, y: number): number => (x - z.x) * z.nx + (y - z.y) * z.ny;
export const traversDe = (z: ZoneCat, x: number, y: number): number => (y - z.y) * z.nx - (x - z.x) * z.ny;

/** Vrai si la boîte `b` de sommet `top` est cachée par les murs de la zone pour un œil en (s, t) à la hauteur `h`. */
export function cachee(z: ZoneCat, s: number, t: number, h: number, b: Readonly<Boite>, top: number): boolean {
  const e = z.ecran; if (!e || h + MARGE_HAUT >= e.haut || top >= e.haut) return false;
  for (let k = 0; k < e.baies.length; k++) {
    const sb = e.baies[k][0], demi = e.baies[k][1], pres = s - MARGE_OEIL - sb;
    // l'œil derrière la baie, l'objet tout entier devant elle
    if (pres < AVANT || b[1] > sb) continue;
    const loin = s + MARGE_OEIL - sb;
    // pente la plus ouverte de chaque bord du secteur, pour tout œil du disque
    const d = demi - (t - MARGE_OEIL), g = demi + (t + MARGE_OEIL), kd = d / (d >= 0 ? pres : loin), kg = g / (g >= 0 ? pres : loin);
    // le secteur s'élargit en s'éloignant de la baie : les deux coins du bord tourné vers lui suffisent
    if (b[2] > demi + kd * (sb - b[1]) && b[2] > demi + kd * (sb - b[0])) return true;
    if (b[3] < -demi - kg * (sb - b[1]) && b[3] < -demi - kg * (sb - b[0])) return true;
  }
  return false;
}
