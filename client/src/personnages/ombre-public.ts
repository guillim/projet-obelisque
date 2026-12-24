// T245 : qui, dans le public du concert, pose son ombre au sol. Serrés à 0,6 m, les 150 spectateurs ont des ombres de 2,9 m qui se
// recouvrent jusqu'à huit fois : du noir, et 8 % d'image repeints pour rien. Celui dont l'ombre tombe déjà presque toute dans celle de ses
// voisins n'en pose pas : il est debout dans la leur. Choisi une fois au chargement, sur les places ; aucun rendu.
import { SH } from '../soleil';

const LONG = 1.7 * SH.k, DEMI = 0.28, POINTS = 8;
/** Part de l'ombre déjà couverte à partir de laquelle on s'en passe. */
const COUVERT = 0.45;
/** 1 : la personne pose son ombre. n places (x, y), sol de la simulation ; du côté du soleil vers le bord où les ombres sortent du public. */
export function posentOmbre(x: ArrayLike<number>, y: ArrayLike<number>, n: number): Uint8Array {
  const o = new Uint8Array(n), le = (i: number) => x[i] * SH.dx + y[i] * SH.dy, de = (i: number) => y[i] * SH.dx - x[i] * SH.dy, gardes: number[] = [];
  for (const i of Array.from({ length: n }, (_, k) => k).sort((a, b) => le(a) - le(b))) {
    let couverts = 0;
    for (let p = 0; p < POINTS; p++) { const a = le(i) + LONG * (p + 0.5) / POINTS; if (gardes.some(j => a >= le(j) && a <= le(j) + LONG && Math.abs(de(i) - de(j)) < DEMI)) couverts++; }
    if (couverts < COUVERT * POINTS) { o[i] = 1; gardes.push(i); }
  }
  return o;
}
