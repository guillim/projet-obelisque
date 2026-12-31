// Les gants blancs du voiturier (T860b) et de l'agent au sifflet (T869b) : tous deux ont le corps h1, sur la main duquel ils sont moulés.
import * as THREE from 'three';
import { colored } from '../../decor/outils';

const BLANC = 0xf6f4ee;
/** Gant, dans le repère du corps au repos (main du modèle h1) : paume, doigts, pouce et revers ; `s` : son côté (1 droite), `n` : facettes d'un tour. */
export function gant(s: number, n = 9): THREE.BufferGeometry {
  const oeuf = (x: number, y: number, z: number, a: number, b: number, c: number, r: number, inc: number): [THREE.BufferGeometry, number] => { const g = new THREE.SphereGeometry(1, n, n - 2); g.scale(a, b, c); g.rotateZ(r); g.rotateX(-inc * s); g.translate(x, y, z * s); return [g, BLANC]; };
  const revers = new THREE.CylinderGeometry(0.044, 0.036, 0.06, n + 1); revers.rotateX(-0.42 * s); revers.rotateZ(0.25); revers.translate(0.074, 1.055, 0.583 * s);
  return colored([oeuf(0.097, 0.985, 0.62, 0.053, 0.056, 0.031, 0.25, 0.35), oeuf(0.112, 0.932, 0.634, 0.054, 0.046, 0.026, 0.2, 0.05), oeuf(0.143, 0.975, 0.588, 0.018, 0.045, 0.019, 0.35, -0.3), [revers, BLANC]]);
}
