// Côté jeu de la caméra contre un mur : contre une façade, elle glisse de côté (T281) ; contre une terrasse du jardin ou un palais au milieu d'un lieu à
// voitures (T572), elle longe le mur et monte, le joueur toujours en vue (`tenirCamera`, T573). Règles dans zones/camera-mur.ts ; appliquées à la caméra à pied et à son point visé.
import type * as THREE from 'three';
import { SOLIDS, WORLD } from '@shared/world';
import { AIRES } from '@shared/zones';
import { glisseMur, suivi, TAGS_MUR, TAGS_PALAIS, tenirCamera, type Boite, type Mur } from '../zones/camera-mur';
import { zoneIci } from '../zones/zones';

const RIEN: Mur[] = [], vu: [number, number] = [0, 0], tenue = suivi(), PLACE: Boite = { x: 0, y: 0, hw: WORLD.halfW, hh: WORLD.halfH }, aires: Boite[] = [];
let mx = 0, my = 0;
let court = false, courtX = 0, courtY = 0;
/** T1260 : à la dernière image à pied, un mur raccourcissait-il le recul (elle avançait, ou un mur plein la tenait) ? Ne vaut que là où c'était mesuré :
 *  descendu de voiture ou déplacé d'un coup, à plus de 1 m, le héros n'en hérite pas. */
export const reculCourt = (x: number, y: number): boolean => court && Math.abs(x - courtX) < 1 && Math.abs(y - courtY) < 1;
/** Rend vrai si un mur la tient. `recul` : celui de la vue à l'épaule. Après la pose de la caméra derrière le joueur (x, y) qui regarde vers (cx, cy). */
export function ecarterDuMur(cam: THREE.Vector3, vise: THREE.Vector3, x: number, y: number, cx: number, cy: number, dt: number, hv: number, recul: number): boolean {
  const z = zoneIci(x, y), k = Math.min(1, dt * 8), jardin = !!z?.cat.pietons;
  vu[0] = vu[1] = 0; if (z && !jardin) glisseMur(z, cam.x, -cam.z, cx, cy, vu, recul);
  mx += (vu[0] - mx) * k; my += (vu[1] - my) * k;
  cam.x += mx; cam.z -= my; vise.x += mx; vise.z -= my;
  if (z) { aires.length = 0; aires.push(PLACE); for (let i = 0; i < AIRES.length; i++) aires.push(AIRES[i]); }
  // hors d'un lieu, aucun mur ne compte : elle finit seulement de reprendre sa place
  const tenu = tenirCamera(tenue, z ? SOLIDS as unknown as Mur[] : RIEN, jardin ? TAGS_MUR : TAGS_PALAIS, aires, jardin, cam, vise, x, y, cx, cy, dt, hv);
  court = tenu || vu[0] * cx + vu[1] * cy > 0.05; courtX = x; courtY = y; return tenu;
}
