// T391 : qui est entièrement derrière la toile de fond du concert n'est pas dessiné. Vu de derrière la scène, le public restait envoyé en
// entier (triangles et os) pour rien. Le test est exact et sans mémoire : la personne tient dans un panneau debout face à la caméra
// (DEMI m de part et d'autre, HAUT m de haut : bras levés et foulée compris) ; si les quatre rayons vers ses coins traversent la toile, ou le plateau
// sous elle, tout ce qu'il contient est caché. Elle reparaît donc avant que son premier pixel puisse se voir, et rien ne saute. Son
// ombre au sol, elle, est toujours posée. Quand le décor s'ouvre devant le joueur (decor/devant.ts), rien ne cache plus personne.
import { hypot } from '@shared/maths';
import { PORTIQUE, STAGE } from '@shared/concert';
import { ouvert } from '../decor/devant';

export const DEMI = 1, HAUT = 2.6;
/** Le panneau qui cache : le plan de la toile, du sol (le plateau est plein) au haut de la toile, 5 cm en deçà de ses bords. */
export const ECRAN = { y: STAGE.y - STAGE.hh + PORTIQUE.recul, x0: STAGE.x - PORTIQUE.toile[0] / 2 + 0.05, x1: STAGE.x + PORTIQUE.toile[0] / 2 - 0.05, haut: STAGE.z + PORTIQUE.toile[1] - 0.05 };

/** La personne au pied (x, y, g) est-elle cachée à une caméra en (cx, cy, cz) ? Repère de la simulation, hauteurs en dernier. */
export function cachee(cx: number, cy: number, cz: number, x: number, y: number, g: number): boolean {
  // de part et d'autre du plan de la toile, avec la marge de son épaisseur et de celle de la personne
  if ((cy < ECRAN.y ? y - ECRAN.y : ECRAN.y - y) < DEMI || Math.abs(cy - ECRAN.y) < 0.2 || ouvert()) return false;
  const dx = x - cx, dy = y - cy, l = hypot(dx, dy) || 1, ux = -dy / l * DEMI, uy = dx / l * DEMI;
  for (let s = -1; s <= 1; s += 2) {
    const qx = dx + ux * s, qy = dy + uy * s, t = (ECRAN.y - cy) / qy, X = cx + qx * t;
    if (!(t > 0 && t < 1) || X < ECRAN.x0 || X > ECRAN.x1 || cz + (g + HAUT - cz) * t > ECRAN.haut || cz + (g - cz) * t > ECRAN.haut) return false;
  }
  return true;
}
