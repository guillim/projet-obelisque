// Ce que l'agent a en main, geste par geste (T869b), à part pour les essais.
import { G } from '@shared/comportements/caracteres/textes';
import { sm } from './coutures';

/** Il écrit ou lit : le bâton passe sous le bras gauche. */
export const auBras = (g: number): boolean => g === G.PROCES || g === G.RELIT || g === G.POUR_MOI;
/** Le sifflet est aux lèvres. */
export const sifflet = (g: number, tg: number): boolean => (g === G.SIFFLE && tg > 0.2) || (g === G.POUR_MOI && tg > 0.2 && tg < 0.85);
/** Carnet en main gauche, stylo dans la droite, feuille détachée (0 à 1 : elle sort du carnet, puis entre dans la poche). */
export function contravention(g: number, tg: number): { carnet: boolean; stylo: boolean; feuille: number } {
  return { carnet: (g === G.PROCES && tg > 0.3) || g === G.RELIT || g === G.POUR_MOI && tg > 0.85, stylo: g === G.PROCES && tg > 0.35, feuille: g === G.POUR_MOI ? sm(2, 2.2, tg) * (1 - sm(3.45, 3.65, tg)) : 0 };
}
