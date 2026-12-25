// Côté jeu de la caméra contre un mur : contre une façade, elle glisse de côté (T281) ; contre une terrasse du jardin, elle se rapproche
// du joueur au lieu d'y entrer (`brasCamera`). Règles dans zones/camera-mur.ts ; appliquées à la caméra à pied et à son point visé.
import { hypot } from '@shared/maths';
import type * as THREE from 'three';
import { SOLIDS } from '@shared/world';
import { dansAire } from '@shared/zones';
import { brasCamera, glisseMur, type Mur } from '../zones/camera-mur';
import { zoneIci } from '../zones/zones';

const vu: [number, number] = [0, 0], horsAire = (x: number, y: number, m: number) => !dansAire(x, y, m);
let mx = 0, my = 0, bras = 1;
/** Après la pose de la caméra derrière le joueur (x, y) qui regarde vers (cx, cy). */
export function ecarterDuMur(cam: THREE.Vector3, vise: THREE.Vector3, x: number, y: number, cx: number, cy: number, dt: number): void {
  const z = zoneIci(x, y), k = Math.min(1, dt * 8); let part = 1;
  vu[0] = vu[1] = 0;
  if (z?.cat.pietons) { const d = hypot(cam.x - x, -cam.z - y); if (d > 0.5) part = brasCamera(SOLIDS as unknown as Mur[], horsAire, x, y, cx, cy, d, cam.y, vu) / d; }
  else if (z) glisseMur(z, cam.x, -cam.z, cx, cy, vu);
  // elle se rapproche presque d'un coup (jamais une image dans le mur) et s'éloigne en douceur
  bras += (part - bras) * Math.min(1, dt * (part < bras ? 30 : 3)); if (bras > 0.999) bras = 1;
  mx += (vu[0] - mx) * k; my += (vu[1] - my) * k;
  if (bras < 1) {
    const d = hypot(cam.x - x, -cam.z - y) * bras, pres = Math.max(0, Math.min(1, (1.6 - d) / 1));
    cam.x = x + (cam.x - x) * bras; cam.z = -y + (cam.z + y) * bras;
    // plus près, plus bas ; dos au mur, elle passe au-dessus de sa tête
    cam.y += (Math.min(cam.y, 2.05) - cam.y) * (1 - bras) + 0.35 * pres; vise.x += cx * 3 * pres; vise.z -= cy * 3 * pres;
  }
  cam.x += mx; cam.z -= my; vise.x += mx; vise.z -= my;
}
