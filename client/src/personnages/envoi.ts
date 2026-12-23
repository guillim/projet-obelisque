// T122 (B87) — envoi au GPU de la seule partie utilisée d'une texture des os (une ligne par instance dessinée).
import type * as THREE from 'three';

/** Marque les `n` premières lignes de `t` (de `pas` flottants chacune) pour le prochain envoi. Une plage par ligne : three 0.187
 *  envoie chaque plage sur une hauteur d'un texel (WebGLTextures.updateTexture), une plage ne doit donc pas déborder de sa ligne.
 *  Les plages d'une image non envoyée (maillage pas dessiné) sont remplacées, elles ne s'accumulent pas. */
export function envoyerLignes(t: THREE.DataTexture, n: number, pas: number): void {
  t.clearUpdateRanges();
  for (let r = 0; r < n; r++) t.addUpdateRange(r * pas, pas);
  t.needsUpdate = true;
}
