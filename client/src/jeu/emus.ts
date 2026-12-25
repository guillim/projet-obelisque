// T401 : on ne se bagarre pas un cœur au-dessus de la tête. Qui a donné ou reçu un câlin, ou eu une bulle (affichée ou en attente), depuis
// moins de CALME_MS n'en commence pas (lu par jeu/rixe.ts). Noté par personne (sa fiche, qui la suit hors de la foule) ; une place de réserve
// garde en plus sa dernière bulle, visible un instant après le départ de son occupant.
// Module à part, sans rien lire au chargement : calins.ts et emoticones.ts l'importent sans tirer les bagarres ni les coups.
import { EMOTE_MS } from '@shared/emote';
import { minds } from './monde';
import { nowMs } from './etat';

export const CALME_MS = 20_000;
const BULLE_MS = EMOTE_MS + 700;                  // la bulle la plus tardive (câlin reçu) a alors disparu
const emus = new WeakMap<object, number>(), places = new Map<number, number>();
/** Câlin (calins.ts) ou bulle (emoticones.ts) du promeneur ou de la place de réserve i, maintenant. */
export function marquer(i: number): void { if (minds[i]) { emus.set(minds[i].pers, nowMs); places.set(i, nowMs); } }
const depuis = (t: number | undefined) => nowMs - (t ?? -1e12);
export const emu = (qui: object): boolean => depuis(emus.get(qui)) < CALME_MS;
export const bulleSurPlace = (i: number): boolean => depuis(places.get(i)) < BULLE_MS;
export const oublierPlaces = (): void => places.clear();
