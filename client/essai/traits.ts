/* Page d'essai (T1464) : compte les traits donnés au match et ce qu'il en a compris. La construction de la page met ce module à la
   place de `jouerTrait` pour le seul fichier jeu/match-traits.ts (essai/vite.config.ts) : le jeu publié n'en sait rien. */
import { jouerTrait as vrai } from '../../shared/match';
import { ORDRE, type Match, type Trait } from '../../shared/match-types';

// le reste de ce que match-traits.ts demande à shared/match, tel quel (l'aide à la visée, T1490)
export { viserTrait } from '../../shared/match';
export const SORTES = ['rien', 'passe', 'tir', 'tacle', 'dégagement', 'remise'] as const;
export const traits = new Array<number>(Object.keys(ORDRE).length).fill(0);
export function jouerTrait(m: Match, trait: Trait): ReturnType<typeof vrai> {
  const ordre = vrai(m, trait);
  traits[ordre]++;
  return ordre;
}
