// L'Assaut des Invalides (T1432) : ce que la partie, l'armement, les manches et les bots partagent.
import type { Alea } from './alea';
import type { Monde } from './collision';
import type { EtatPartie, Evenement, Soldat } from './types';

/** Mémoire d'un soldat hors de l'état lisible (détente, recul, chutes). Donnée simple : elle s'exporte telle quelle. */
interface Interne {
  /** Avant le prochain coup (s). */
  cadence: number;
  /** Avant que l'objet soit en main (s). */
  sortie: number;
  // Valeurs du pas précédent, pour les fronts montants.
  tir: boolean; recharger: boolean; utiliser: boolean; lacher: boolean; saut: boolean;
  /** Coups tirés de la rafale en cours (indice du recul). */
  coups: number;
  depuisTir: number;
  /** Distance courue depuis le dernier pas audible (m). */
  foulee: number;
  /** Position imposée de l'extérieur : le corps n'est pas simulé. */
  impose: boolean;
  /** Pas écoulés depuis la dernière position imposée. */
  age: number;
  /** Ne ramasse pas ce qu'il vient de lâcher (s). */
  sansRamasser: number;
}
export const creerInterne = (): Interne => ({ cadence: 0, sortie: 0, tir: false, recharger: false, utiliser: false, lacher: false, saut: false, coups: 0, depuisTir: 9, foulee: 0, impose: false, age: 0, sansRamasser: 0 });

/** Contexte de la simulation. */
export interface Jeu {
  monde: Monde;
  etat: EtatPartie;
  evenements: Evenement[];
  alea: Alea;
  internes: Interne[];
  /** Numéro suivant des grenades, fumées et armes au sol. */
  num: number;
  /** Défaites de suite, par équipe. */
  pertes: [number, number];
  /** En ligne : le soldat `cible` tel que `tireur` le voyait en tirant (compensation du retard) ; absent : tel qu'il est. */
  passe?: (tireur: Soldat, cible: Soldat) => Soldat;
}

export const DT = 1 / 60;
export const ennemis = (a: Soldat, b: Soldat) => a.equipe !== b.equipe;
export const dist2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
