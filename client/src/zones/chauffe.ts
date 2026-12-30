// Chauffe des maillages d'une zone avant son ouverture (zones.ts, `chantier`).
import type * as THREE from 'three';

/** Deux images à taille nulle : tampons envoyés, même programme, même cible et mêmes états que le vrai dessin ; puis cachés, à leur taille.
 *  Chacun retrouve son tri par le champ : la rame de Saint-Lazare garde le sien coupé, les manèges de la foire ont leur sphère (T930). */
export function* chauffer(l: readonly THREE.Mesh[], scene: THREE.Scene, images: () => number): Generator<true, void, void> {
  const tries = l.map(o => o.frustumCulled);
  for (const o of l) { o.matrix.makeScale(1e-5, 1e-5, 1e-5); o.matrixWorldNeedsUpdate = true; o.frustumCulled = false; o.visible = true; scene.add(o); }
  const n = images(); while (images() < n + 2) yield true;
  l.forEach((o, k) => { o.visible = false; o.matrix.identity(); o.matrixWorldNeedsUpdate = true; o.frustumCulled = tries[k]; });
}
