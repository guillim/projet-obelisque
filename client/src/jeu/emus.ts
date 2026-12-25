// T401 : on ne se bagarre pas un cœur au-dessus de la tête. Qui a donné ou reçu un câlin, ou eu une bulle (affichée ou en attente), depuis
// moins de CALME_MS n'en commence pas (lu par jeu/rixe.ts). Noté par personne (sa fiche, qui la suit hors de la foule).
// Module à part, sans rien lire au chargement : calins.ts et emoticones.ts l'importent sans tirer les bagarres ni les coups.
import { minds } from './monde';
import { nowMs } from './etat';

export const CALME_MS = 20_000;
const emus = new WeakMap<object, number>();
/** Câlin (calins.ts) ou bulle (emoticones.ts) du promeneur ou de la place de réserve i, maintenant. */
export function marquer(i: number): void { if (minds[i]) emus.set(minds[i].pers, nowMs); }
export const emu = (qui: object): boolean => nowMs - (emus.get(qui) ?? -1e12) < CALME_MS;
