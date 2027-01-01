// Décor de l'Assaut (T1433) : la lumière du soir, source unique de la cuisson ; `faire.mjs` en écrit les valeurs dans l'en-tête du paquet.
const H = 35 * Math.PI / 180, L = Math.hypot(0.86, 0.5);
/** Direction vers le soleil (repère de la carte) : bas, à l'est-sud-est de la carte ; le portail et la façade ouest sont au soleil. */
export const SOLEIL = [0.86 / L * Math.cos(H), -0.5 / L * Math.cos(H), Math.sin(H)];
/** Éclat du soleil (albédo × ceci × cosinus) et du ciel. */
export const ECLAT = [2.35, 1.72, 1.02], ZENITH = [0.24, 0.4, 0.74], HORIZON = [0.82, 0.74, 0.66], LUEUR = [0.9, 0.55, 0.25];
/** Couleur du ciel dans une direction. */
export function ciel(x, y, z) {
  const h = Math.max(z, 0), k = (1 - h) ** 3.2, s = Math.max(x * SOLEIL[0] + y * SOLEIL[1] + z * SOLEIL[2], 0) ** 6;
  return [0, 1, 2].map(i => ZENITH[i] + (HORIZON[i] - ZENITH[i]) * k + LUEUR[i] * s * 0.6);
}
