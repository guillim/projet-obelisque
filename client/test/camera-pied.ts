// La caméra à pied du jeu, posée comme dans src/jeu/rendu.ts : à l'épaule (T1120), puis écartée des façades. Pour les essais qui parcourent un lieu.
import { foot } from '../src/tuning';
import { creerRegard, epaule, murPres } from '../src/jeu/regard';
import { glisseMur, type Lieu } from '../src/zones/camera-mur';

/** Place de la caméra et décalage de son point visé, une fois posée, pour un joueur en (x, y) au cap h. */
export function cameraPied(lieu: Lieu, x: number, y: number, h: number): { x: number; y: number; z: number; dx: number; dy: number } {
  const cx = Math.cos(h), cy = Math.sin(h), out: [number, number] = [0, 0], r = creerRegard(); let ep = 0;
  for (let i = 0; i < 6; i++) ep = epaule(r, x, y, cx, cy, foot.camDist, foot.camCote, murPres, 1);
  const px = x - cx * foot.camDist + ep * cy, py = y - cy * foot.camDist - ep * cx; glisseMur(lieu, px, py, cx, cy, out);
  return { x: px + out[0], y: py + out[1], z: foot.camHeight, dx: ep * cy + out[0], dy: -ep * cx + out[1] };
}
