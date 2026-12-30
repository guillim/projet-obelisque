// La dame aux pigeons (T872) n'effraie pas les siens : sa règle, à part de sa conduite, pour que le jeu la lise (jeu/foule.ts).
import type { Caracteres } from './etat';
import { PIGEONS } from './postes';

/** Le promeneur i fait-il fuir les pigeons ? Tous, sauf celui qui joue la dame. */
export const effraie = (s: Caracteres, i: number): boolean => i !== s.c[PIGEONS].rang;
