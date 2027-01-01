// Les gestes des pouces de l'Assaut (T1435), purs : le manche flottant et l'accélération du regard.

/** Course du manche (px), zone morte et seuil au-delà duquel on court (parts de la course). */
export const MANCHE = 56, MORTE = 0.12, COURSE = 0.62;
export interface Marche { avant: number; cote: number; marche: boolean }

/** Manche poussé de (dx, dy) px : à peine poussé, on marche sans bruit, d'autant plus lentement ; au-delà, on court. */
export function manche(out: Marche, dx: number, dy: number): Marche {
  const l = Math.sqrt(dx * dx + dy * dy), m = Math.min(1, l / MANCHE);
  if (m < MORTE) { out.avant = out.cote = 0; out.marche = false; return out; }
  out.marche = m < COURSE;
  const k = (out.marche ? (m - MORTE * 0.5) / (COURSE - MORTE * 0.5) : 1) / l;
  out.avant = -dy * k; out.cote = dx * k;
  return out;
}

/** Radians par pixel au doigt, à la souris, et ce que la visée et la lunette en gardent. */
export const DOIGT = 0.0046, SOURIS = 0.0022, EN_VISANT = 0.55, EN_LUNETTE = 0.28;
/** Accélération : ×1 sous LENT px/s, jusqu'à ×RAPIDE_K au-delà de VITE. */
export const LENT = 260, VITE = 1500, RAPIDE_K = 1.9;
export function acceleration(pxParSeconde: number): number {
  const u = Math.min(1, Math.max(0, (pxParSeconde - LENT) / (VITE - LENT)));
  return 1 + (RAPIDE_K - 1) * u * u * (3 - 2 * u);
}
