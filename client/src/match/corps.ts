// T1400 : bouchon de la partie C (T1398), qui remplace ce fichier : personne n'est encore habillé ni posé. Contrat : types.ts.
import type { MonterCorps } from './types';

export const monterCorps: MonterCorps = () => ({ poser() {}, tete: () => false, rendre() {} });
