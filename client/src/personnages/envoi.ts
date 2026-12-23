// T122 (B87) — envoi au GPU de la seule partie utilisée d'une texture des os (une ligne par instance dessinée).
import type * as THREE from 'three';

// « ?lignes=0 » : texture entière à chaque image, comme avant T122, pour comparer sur un téléphone (avec « ?bench »)
const ENTIERE = typeof location !== 'undefined' && /[?&]lignes=0\b/.test(location.search);
// plages réutilisées d'une image à l'autre : three vide la liste après l'envoi, pas les objets
const reserve = new WeakMap<THREE.DataTexture, { start: number; count: number }[]>();

/** Marque les `n` premières lignes de `t` (de `pas` flottants chacune) pour le prochain envoi. Une plage par ligne : three 0.187
 *  envoie chaque plage sur une hauteur d'un texel (WebGLTextures.updateTexture), une plage ne doit donc pas déborder de sa ligne.
 *  Les plages d'une image non envoyée (maillage pas dessiné) sont remplacées, elles ne s'accumulent pas. */
export function envoyerLignes(t: THREE.DataTexture, n: number, pas: number): void {
  t.needsUpdate = true;
  if (ENTIERE) return;
  let plages = reserve.get(t);
  if (!plages) reserve.set(t, plages = []);
  t.clearUpdateRanges();
  for (let r = 0; r < n; r++) t.updateRanges.push(plages[r] ??= { start: r * pas, count: pas });
}
