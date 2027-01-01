// Décor de l'Assaut (T1433) : la lumière du soir pour la cuisson ; `faire.mjs` en écrit les valeurs dans l'en-tête du paquet. Soleil : celui des soldats.
import { LUMIERE, SOLEIL as S } from '../../client/src/assaut/acteurs/lumiere.ts';
const L = Math.hypot(S.x, S.y, S.z);
/** Direction vers le soleil (repère de la carte) : 39° de haut, à l'ouest-sud-ouest de la carte ; le portail et la façade est sont au soleil. */
export const SOLEIL = [S.x / L, S.y / L, S.z / L];
/** Éclat du soleil (albédo × ceci × cosinus) et du ciel. */
export const ECLAT = LUMIERE.uCouleurSoleil.value.toArray().map(v => v * 1.12), ZENITH = [0.2, 0.37, 0.76], HORIZON = [0.72, 0.7, 0.68], LUEUR = [0.9, 0.55, 0.25];
/** Couleur du ciel dans une direction. */
export function ciel(x, y, z) {
  const h = Math.max(z, 0), k = (1 - h) ** 3.2, s = Math.max(x * SOLEIL[0] + y * SOLEIL[1] + z * SOLEIL[2], 0) ** 6;
  return [0, 1, 2].map(i => ZENITH[i] + (HORIZON[i] - ZENITH[i]) * k + LUEUR[i] * s * 0.6);
}
