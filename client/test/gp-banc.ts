// Le banc du Grand Prix, commun à gp.test.ts et gp-tours.test.ts.
import { collideCars, F1_CAR, makeCar, stepCar, type CarInput, type CarState } from '@shared/car';
import { COULOIR, demi, grille, LARGE, LONGUEUR, nouvelleCourse, PILOTES, projeter, stepCourse } from '@shared/gp';
import { piloter } from '@shared/gp-pilote';
import { nouveauDrs, ouvrirDrs, reglageDrs, stepDrs } from '@shared/drs';
import { desinscrire, inscrire } from '@shared/zones';

export const DT = 1 / 60;

export function courir(secondes: number, suivi?: (s: number, ecart: number, v: number, a: CarState) => void) {
  const c = nouvelleCourse(), autos: CarState[] = c.grille.map(r => { const g = grille(r); return makeCar(g.x, g.y, g.h); });
  const inp: CarInput[] = autos.map(() => ({ steer: 0, throttle: 0, brake: 0, handbrake: false }));
  let horsPiste = -Infinity;
  // T759 : tous avec le DRS, moi compris
  const drs = nouveauDrs(), gaz = new Float32Array(PILOTES), frein = new Float32Array(PILOTES);
  // l'aire de course : sans elle, stepCar ramène les voitures sur la place
  inscrire(COULOIR);
  for (let i = 0; i < secondes / DT; i++) {
    autos.forEach((a, k) => { const f1 = reglageDrs(drs, k); stepCar(a, piloter(c, autos, k, f1, DT, inp[k]), f1, DT); gaz[k] = inp[k].throttle; frein[k] = inp[k].brake; });
    for (let a = 0; a < autos.length; a++) for (let b = a + 1; b < autos.length; b++) collideCars(autos[a], autos[b], F1_CAR);
    stepCourse(c, autos, DT); stepDrs(drs, c, autos, gaz, frein, DT); ouvrirDrs(drs, 0, gaz[0], frein[0]);
    for (const a of autos) { const q = projeter(a.x, a.y, c.pilotes[autos.indexOf(a)].s); horsPiste = Math.max(horsPiste, Math.abs(q.ecart) - demi(q.s)); suivi?.(q.s, q.ecart, Math.hypot(a.vx, a.vy), a); }
  }
  desinscrire(COULOIR.nom);
  return { c, autos, horsPiste };
}

/** T762 : les endroits larges de bout en bout, [début, fin] en mètres du tour : 95 % au moins de la plus grande largeur. */
export const largesT762 = (): [number, number][] => { const l: [number, number][] = []; for (let s = 0; s < LONGUEUR; s++) if (demi(s) >= LARGE * 0.95) { const d = l[l.length - 1]; if (d && d[1] === s - 1) d[1] = s; else l.push([s, s]); } return l; };
