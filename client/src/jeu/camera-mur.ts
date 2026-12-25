// Côté jeu de la caméra contre une façade (T281) : le glissement de zones/camera-mur.ts, lissé sur un quart de seconde, appliqué à la
// caméra à pied et à son point visé.
import type * as THREE from 'three';
import { glisseMur } from '../zones/camera-mur';
import { aireIci } from '../zones/zones';

const vu: [number, number] = [0, 0];
let mx = 0, my = 0;
/** Après la pose de la caméra derrière le joueur (x, y) qui regarde vers (cx, cy). */
export function ecarterDuMur(cam: THREE.Vector3, vise: THREE.Vector3, x: number, y: number, cx: number, cy: number, dt: number): void {
  const aire = aireIci(x, y), k = Math.min(1, dt * 8);
  if (aire) glisseMur(aire, cam.x, -cam.z, cx, cy, vu); else vu[0] = vu[1] = 0;
  mx += (vu[0] - mx) * k; my += (vu[1] - my) * k;
  cam.x += mx; cam.z -= my; vise.x += mx; vise.z -= my;
}
