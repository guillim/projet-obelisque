// Où sont la serpillière et le seau de la gardienne (T865b) : des nombres tirés du geste et de son âge, sans rendu ni mémoire, lus à la
// fois par ses mains et par ses objets, pour que le manche passe toujours par les deux.
import { hypot } from '@shared/maths';
import { G } from '@shared/comportements/caracteres/textes';

/** Les deux mains au manche : le seau est posé. Sinon il pend à sa main gauche (REPOS, EFFACE) ou reste où elle l'a mis. */
export const seauEnMain = (geste: number): boolean => geste === G.REPOS || geste === G.EFFACE;
/** Le bas du manche dans le repère du corps (m) : devant, hauteur au-dessus du sol, à droite ; `v` : la trace visée (cas 1). */
export interface Bas { x: number; y: number; z: number }
export function basDuManche(o: Bas, geste: number, tg: number, v: { x: number; z: number; cas: number }): void {
  const f = Math.sin(tg * 15);
  if (geste === G.LAVE) { o.x = 0.86 + 0.1 * Math.cos(tg * 4.6); o.y = 0; o.z = 0.3 * Math.sin(tg * 2.3); }
  else if (geste === G.FROTTE) { o.x = 0.78 + 0.13 * Math.sin(tg * 11); o.y = 0; o.z = 0.06; }
  else if (geste === G.EFFACE) {
    // sur la trace, si elle est à portée du manche ; sinon devant elle, en marchant
    const la = v.cas > 0, d = la ? hypot(v.x, v.z) || 1 : 1, k = la ? Math.min(1, 1.15 / d) : 0;
    o.x = (la ? v.x * k : 0.8) + 0.09 * f; o.y = 0; o.z = la ? v.z * k : 0.1;
  } else if (geste === G.LEVEZ) { const u = Math.max(0, Math.sin(tg * 7)); o.x = 0.34; o.y = 0.1 * u; o.z = 0.34; }
  else { o.x = 0.32; o.y = geste === G.REPOS ? 0.1 : 0; o.z = 0.33; }
}
/** Les mains sur le manche : la droite en haut, la gauche à `PRISE` du chemin vers le bas. */
export const PRISE = 0.26;
export function mainHaute(o: Bas, bas: Bas): void { o.x = 0.2 + 0.28 * (bas.x - 0.8); o.y = 1.25; o.z = 0.12 + 0.3 * bas.z; }
