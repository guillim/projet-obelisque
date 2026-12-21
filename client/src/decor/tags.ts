// Tags abstraits (T16 D-5), sans texte lisible.
import * as THREE from 'three';
import { WORLD } from '@shared/world';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tagQuad, tagTexture } from '../saison';
import { trenchTag } from '../temporaire';
import type { Decor } from './contexte';

/** Tags abstraits sur les guérites, le mur des Tuileries et la tranchée (T16 D-5). */
export function tags(d: Decor): void {
  const { add } = d;
  const { pavM } = d;
  // --- Tags abstraits (T16 D-5) : bas des guérites noircies et mur des Tuileries ; un seul maillage, aucun texte lisible ---
  const tagParts: THREE.BufferGeometry[] = [], tv = new THREE.Vector3(), tn = new THREE.Vector3();
  for (const [k, side, u, cell] of [[1, 1, 0.8, 0], [4, 1, -1.2, 2], [6, -1, 1.1, 1], [7, 1, -0.6, 3], [5, -1, 0.4, 0]] as const) {
    const m = pavM[k]; tv.set(u, 1.25, side * 3.37).applyMatrix4(m); tn.set(0, 0, side).transformDirection(m);
    tagParts.push(tagQuad(tv, tn, 1.5, cell));
  }
  for (const [y, h, cell, w] of [[-70, 1.3, 1, 2.2], [-118, 1.0, 2, 1.8], [52, 1.4, 3, 2.4], [131, 1.1, 0, 1.9], [-27, 1.2, 2, 1.6]] as const)
    tagParts.push(tagQuad(new THREE.Vector3(WORLD.halfW + 0.3, h, -y), new THREE.Vector3(-1, 0, 0), w, cell));
  const tt = trenchTag(); if (tt) tagParts.push(tagQuad(tt[0], tt[1], 1.1, 2));   // tag rouge sur la glissière de la tranchée (T16 D-6)
  add(mergeGeometries(tagParts)!, new THREE.MeshLambertMaterial({ map: tagTexture(), alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
}

