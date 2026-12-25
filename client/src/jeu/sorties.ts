// T300 : les voitures garées sorties (shared/garees.ts). À part, sans dépendance : les zones le lisent sans charger le reste du jeu.
import type { Sorties } from '@shared/garees';

export const sorties: Sorties = new Map();
/** Cette voiture garée (clé de sa place) est sortie. */
export const sortie = (cle: string): boolean => sorties.has(cle);
