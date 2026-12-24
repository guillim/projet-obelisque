// Sosies (T171, B181) : quel promeneur prend quelle « place » de la garde-robe. Une place p donne tout, comme avant (T74) : modèle
// p mod 5, cheveux ⌊p / 5⌋, haut p mod 12, bas p mod 9 ; aucune des places ne partage modèle et haut avec une autre. Avant, le
// promeneur de rang i prenait la place i, sans regard pour ses voisins. Ici les 36 places sont réparties une fois pour toutes
// (PLACES, table écrite hors ligne d'après qui côtoie qui dans la simulation) : une permutation, donc les parts par modèle, les
// hauts vifs et l'unicité modèle + haut ne bougent pas. Rien ne change en jeu : ni en vue, ni d'un niveau de détail à l'autre (les
// trois niveaux lisent la même place).
import { BAS, HAUTS, NB_HAUTS, VIF } from './tenues';

/** Modèles du paquet des personnes proches, et promeneurs d'ambiance (les places au-delà sont celles des gens sortis d'une foule). */
export const MODELES = 5, AMBIANCE = 36;
// haut donné à la place d'un vêtement d'origine sur un modèle de joueur : aucune autre place de ces modèles ne le porte (45 mod 12)
const SANS_ORIGINE = 9;

/** Haut de la place p (rang × 3 dans HAUTS). joueur : le modèle est aussi celui d'un joueur ; il n'y garde pas son vêtement
 *  d'origine, sinon ce promeneur ne différerait du joueur de T74 que par les cheveux. */
export const hautPlace = (p: number, joueur = false): number => {
  const h = p % NB_HAUTS === VIF && p < AMBIANCE ? NB_HAUTS + Math.floor(p / NB_HAUTS) : p % NB_HAUTS;
  return (joueur && HAUTS[h * 3] < 0 ? SANS_ORIGINE : h) * 3;
};
/** Bas de la place p (rang × 3 dans BAS). */
export const basPlace = (p: number): number => p % (BAS.length / 3) * 3;
/** Coiffure de la place p parmi nv : la k-ième personne d'un modèle prend la k-ième ; origine : la première est celle du modèle,
 *  qu'un promeneur ne porte pas sur un modèle de joueur. */
export const coiffurePlace = (p: number, nv: number, joueur: boolean, origine: boolean): number => {
  const k = Math.floor(p / MODELES);
  return joueur && nv > 1 && origine ? 1 + k % (nv - 1) : k % nv;
};

/** Place de chacun des 36 promeneurs d'ambiance (rang → place) : une permutation, écrite par `SOSIES=1 npx vitest run
 *  test/sosies.test.ts`, qui simule les vrais promeneurs, mesure qui se tient près de qui et cherche la répartition où ceux qui se
 *  côtoient se ressemblent le moins, sans modèle de joueur pour le vendeur ni la file du départ. À refaire quand makePeds, les zones ou les buts changent (le test échoue alors). */
export const PLACES = Int16Array.of(10, 19, 11, 8, 4, 6, 29, 32, 27, 31, 34, 15, 12, 25, 7, 13, 2, 21, 23, 0, 17, 33, 16, 24, 28, 18, 22, 14, 30, 26, 5, 35, 1, 3, 20, 9);

/** Place du promeneur de rang i ; au-delà de la table (réserves du concert, ou plus de promeneurs qu'elle n'en compte) : son rang. */
export const placeDe = (i: number): number => i < PLACES.length ? PLACES[i] : i;

/** File du camion : faut-il laisser ce promeneur ailleurs ? Oui quand son corps est déjà dans la file (pris : les corps de ceux
 *  qui attendent ou arrivent, et le mien quand j'y suis ou m'en approche). La file ne compte donc jamais plus de personnes que de
 *  corps : cinq avec le paquet, moi compris. */
export function sosieFile(corps: number, pris: ArrayLike<number>): boolean {
  for (let k = 0; k < pris.length; k++) if (pris[k] === corps) return true;
  return false;
}
/** La même question pour qui est appelé avec les siens (T242) : i, puis les suiveurs dont il est le meneur (les deux rangs suivants au plus). */
export function sosieGroupe(peds: readonly { lead: number }[], i: number, corps: (i: number) => number, pris: ArrayLike<number>): boolean {
  for (let j = i; j <= i + 2 && j < AMBIANCE; j++) if ((j === i || peds[j].lead === i) && sosieFile(corps(j), pris)) return true;
  return false;
}
