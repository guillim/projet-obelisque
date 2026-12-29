// Sosies (T171, B181) : quel promeneur prend quelle « place » de la garde-robe. Une place p donne tout, comme avant (T74) : modèle
// p mod 5, cheveux ⌊p / 5⌋, haut p mod 12, bas p mod 9 ; aucune des places ne partage modèle et haut avec une autre. Avant, le
// promeneur de rang i prenait la place i, sans regard pour ses voisins. Ici les 36 places sont réparties une fois pour toutes
// (PLACES, table écrite hors ligne d'après qui côtoie qui dans la simulation) : une permutation, donc les parts par modèle, les
// hauts vifs et l'unicité modèle + haut ne bougent pas. Rien ne change en jeu : ni en vue, ni d'un niveau de détail à l'autre (les
// trois niveaux lisent la même place).
import { serviAvant, type Crepes } from '@shared/crepes';
import type { Ped } from '@shared/peds';
import { BAS, HAUTS, NB_HAUTS, VIF } from './tenues';

/** Modèles du paquet des personnes proches, et promeneurs d'ambiance (les places au-delà sont celles des gens sortis d'une foule). */
export const MODELES = 8, AMBIANCE = 36;
/** T303 : modèle (rang du manifeste) de la place p. Huit modèles : `p mod 8` rendrait le même modèle et le même haut toutes les 24
 *  places, et donnerait à l'homme corpulent ou au vieil homme la même part qu'aux autres. Un tour de onze places (premier avec
 *  les douze hauts) : f1, f3 (jupe) et h5 (short) y sont deux fois, à six places d'écart (12 et 24 ne valent pas 6 modulo 11 :
 *  modèle et haut restent uniques sur les 36 places). Parts sur 36 : h1 4, f1 7, h2 4, f3 6, h5 6, f2 3, h3 3, h4 3. Avec un autre
 *  nombre de modèles (paquet d'avant, essai) : p mod n. */
export const TOUR = [0, 1, 2, 7, 6, 4, 3, 1, 5, 7, 6];
export const modelePlace = (p: number, n = MODELES): number => n === MODELES ? TOUR[p % TOUR.length] : p % n;
/** La k-ième personne d'un modèle : un tour vaut un rang, et la seconde place d'un modèle dans le tour décale de deux. */
export const rangPlace = (p: number, n = MODELES): number => n === MODELES ? Math.floor(p / TOUR.length) + (TOUR.indexOf(TOUR[p % TOUR.length]) < p % TOUR.length ? 2 : 0) : Math.floor(p / n);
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
export const coiffurePlace = (p: number, nv: number, joueur: boolean, origine: boolean, n = MODELES): number => {
  const k = rangPlace(p, n);
  return joueur && nv > 1 && origine ? 1 + k % (nv - 1) : k % nv;
};

/** Place de chacun des 36 promeneurs d'ambiance (rang → place) : une permutation, écrite par `SOSIES=1 npx vitest run
 *  test/sosies.test.ts`, qui simule les vrais promeneurs, mesure qui se tient près de qui et cherche la répartition où ceux qui se
 *  côtoient se ressemblent le moins, sans modèle de joueur pour le vendeur ni la file du départ,
 *  ni deux qui marchent ensemble à la même longueur de pas (T304). À refaire quand makePeds, les zones ou les buts changent (le test échoue alors). */
export const PLACES = Int16Array.of(8, 5, 12, 3, 20, 28, 29, 32, 17, 10, 13, 25, 19, 6, 22, 31, 26, 15, 0, 2, 23, 21, 30, 33, 34, 14, 35, 24, 11, 27, 7, 4, 1, 9, 16, 18);

/** Place du promeneur de rang i ; au-delà de la table (réserves du concert, ou plus de promeneurs qu'elle n'en compte) : son rang. */
export const placeDe = (i: number): number => i < PLACES.length ? PLACES[i] : i;

/** File du camion : faut-il laisser ce promeneur ailleurs ? Oui quand son corps est l'un de ceux de pris. */
export function sosieFile(corps: number, pris: ArrayLike<number>): boolean {
  for (let k = 0; k < pris.length; k++) if (pris[k] === corps) return true;
  return false;
}
/** Coiffures distinctes par modèle du paquet chez un promeneur, et modèles que portent aussi les joueurs (sosies.test.ts les relit du manifeste). */
export const COIFFURES = [3, 3, 3, 1, 4, 4, 4, 4], JOUEUR = [true, true, false, false, false, false, false, false];
const aLEcran = (x: number): number => x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
/** Écart de couleur, à l'écran, entre les hauts de deux places ; un vêtement d'origine n'est proche que d'un autre vêtement d'origine. */
export function ecartHaut(a: number, b: number): number {
  const x = hautPlace(a, JOUEUR[modelePlace(a)]), y = hautPlace(b, JOUEUR[modelePlace(b)]), ox = HAUTS[x] < 0, oy = HAUTS[y] < 0;
  if (ox || oy) return ox && oy ? 0 : 1;
  return Math.hypot(aLEcran(HAUTS[x]) - aLEcran(HAUTS[y]), aLEcran(HAUTS[x + 1]) - aLEcran(HAUTS[y + 1]), aLEcran(HAUTS[x + 2]) - aLEcran(HAUTS[y + 2]));
}
/** Deux promeneurs de même corps qu'on ne prend pas l'un pour l'autre : ni la même coiffure, ni un haut proche. */
export function distincts(i: number, j: number): boolean {
  const a = PLACES[i], b = PLACES[j], m = modelePlace(a);
  return m !== modelePlace(b) || (rangPlace(a) % COIFFURES[m] !== rangPlace(b) % COIFFURES[m] && ecartHaut(a, b) >= 0.3);
}
/** La même question pour i, appelé avec les siens (T242 : les suiveurs dont il est le meneur, les deux rangs suivants au plus), devant la file q et
 *  les suiveurs qui y accompagnent leur meneur. pris : les corps qui restent là (le vendeur ; le mien si je suis près). Un même corps qui
 *  sera servi quand ils arrivent (serviAvant) ne les arrête pas s'il ne leur ressemble pas : ils ne font que se croiser, et la file ne se vide pas. */
export function sosieGroupe(peds: readonly Ped[], q: Crepes, i: number, corps: (i: number) => number, pris: ArrayLike<number>): boolean {
  for (let j = i; j <= i + 2 && j < AMBIANCE; j++) {
    if (j !== i && peds[j].lead !== i) continue;
    const c = corps(j); if (sosieFile(c, pris)) return true;
    for (let l = 0; l < q.line.length; l++) for (let k = q.line[l], n = k; k <= n + 2 && k <= q.n; k++) {
      if ((k === n || (n < q.n && k < q.n && peds[k].lead === n)) && corps(k) === c && !(k < q.n && distincts(j, k) && serviAvant(q, peds, n, i))) return true;
    }
  }
  return false;
}
