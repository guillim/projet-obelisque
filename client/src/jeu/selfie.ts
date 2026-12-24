// Caméra de mon selfie dans le jeu (B322) : ce qui la coupe, ce qui est libre autour de moi ; le mouvement est dans selfie-vue.ts.
import { hypot } from '@shared/maths';
import type * as THREE from 'three';
import { SPEC_N } from '@shared/concert';
import { WORLD } from '@shared/world';
import { flying, holding } from '@shared/balloon';
import { truckFloor } from '@shared/crepes';
import { look, stick } from '../input';
import { creerVueSelfie, type Moi } from './selfie-vue';
import { meBody, people, SLOT_ME, specPos, specShown, walker } from './monde';
import { mode } from './voiture';
import { dedans, passageCam } from './passage';
import { monSelfie } from './emoticones';
import { someoneNear } from './foule';
import { duoCamK, solidClear } from './plaquage';

// sous cette hauteur la caméra pourrait entrer dans quelqu'un
const TETES = 2.1;
function quelquun(x: number, y: number, r: number): boolean {
  if (someoneNear(x, y, r)) return true;
  for (let i = 0; i < Math.min(SPEC_N, specShown); i++) if (hypot(specPos[i].x - x, specPos[i].y - y) < r) return true;
  return false;
}
const vue = creerVueSelfie({
  libre: (x, y, z) => Math.abs(x) < WORLD.halfW - 0.3 && Math.abs(y) < WORLD.halfH - 0.3 && solidClear(x, y) >= 0.25 && (z >= TETES || !quelquun(x, y, 0.45)),
  voit: (x, y, fx, fy) => {
    const L = hypot(fx - x, fy - y), n = Math.ceil(L / 0.25);
    for (let k = 0; k < n; k++) {
      const u = k / n * L; if (u > L - 0.5) break;
      const px = x + (fx - x) * u / L, py = y + (fy - y) * u / L;
      if (solidClear(px, py) < 0.1 || quelquun(px, py, 0.35)) return false;
    }
    return true;
  },
});
const moi: Moi = { geste: -1, t: 0, coupe: false, x: 0, y: 0, h: 0, sol: 0, taille: 0 };

/** Applique la vue du selfie à la caméra et à son point visé, après la vue de jeu de l'image. */
export function cameraSelfie(cam: THREE.Vector3, vise: THREE.Vector3, x: number, y: number, h: number, dt: number): void {
  const s = monSelfie();
  moi.geste = s.geste; moi.t = s.t;
  // marcher, pousser le manche ou tourner la vue : je reprends la vue de jeu
  moi.coupe = s.coupe || mode !== 'foot' || dedans() || passageCam() !== null || duoCamK() > 0.001 || look.active
    || hypot(stick.x, stick.y) > 0.15 || hypot(walker.vx, walker.vy) > 0.3 || flying(meBody.fly) || holding(meBody.fly) || meBody.down > 0 || meBody.stag > 0;
  moi.x = x; moi.y = y; moi.h = h; moi.sol = meBody.z + meBody.fly.alt + truckFloor(x, y); moi.taille = people.height(SLOT_ME);
  vue.image(moi, cam, vise, dt);
}
/** À chaque image au volant : la vue à pied ne reste pas figée là où je l'ai laissée, elle repartirait à la sortie. */
export function oublierSelfie(): void { vue.oublie(monSelfie().geste); }
