// Rives de l'eau d'un lieu (T824). Module sans décor ni `hd` : `zones.ts` entre dans la boucle de jeu, il ne doit pas tirer la place.
import type * as THREE from 'three';

/** T824 : les rives propres à l'eau d'un lieu, rangées dans ses `uv` (que l'eau ne lit pas : ses rides suivent le monde) : z de la rive nord et de la rive
 *  sud à chaque colonne de sommets ; `propres` faux : zéros, donc les rives des quais du Louvre. Les pièces sont des quadrilatères de quatre sommets. */
export function rives(g: THREE.BufferGeometry, propres: boolean): void {
  const P = g.attributes.position, U = g.attributes.uv; if (!U) return;
  for (let i = 0; i < P.count; i++) { let a = P.getZ(i), b = a;
    for (let j = i - i % 4, k = 0; k < 4 && j < P.count; j++, k++) if (Math.abs(P.getX(j) - P.getX(i)) < 0.01) { a = Math.min(a, P.getZ(j)); b = Math.max(b, P.getZ(j)); }
    U.setXY(i, propres ? a : 0, propres ? b : 0); }
  U.needsUpdate = true;
}
