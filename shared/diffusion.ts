// T180 : à quelle fréquence envoyer un joueur à un autre. Règle pure, sans état de jeu : le serveur décide, la page retarde
// d'autant son interpolation (RETARD). Périodes en instantanés : 1 = SEND_HZ fois par seconde, 5 = un sur cinq.
import { INTERP_MS, SEND_HZ } from './proto';

export const PERIODES = [1, 2, 3, 5];
// instantanés envoyés encore à plein rythme après l'annonce d'un rythme plus lent : la page a le temps d'allonger son retard
export const PREAVIS = 9;
// rangs (du plus proche) et distances (m) ; PRES : la portée de toutes les actions, avec de la marge
export const PLEINS = 6, MOYENS = 16, PRES = 5, DEMI = 30, LOIN = 70;
export const MARGE_M = 3, MARGE_RANG = 2;

function voulue(d: number, rang: number): number {
  if (rang < PLEINS || d < PRES) return 1;
  if (d < DEMI && rang < MOYENS) return 2;
  return d < LOIN ? 3 : 5;
}
/** Période d'un joueur à la distance `d`, `rang`-ième plus proche, qui avait `avant` : on accélère dès le seuil, on ne ralentit
 *  qu'une marge plus loin (pas de va-et-vient pour qui marche sur une limite). */
export function periode(d: number, rang: number, avant: number): number {
  const p = voulue(d, rang);
  if (p <= avant) return p;
  return Math.max(avant, voulue(d - MARGE_M, rang - MARGE_RANG));
}

/** Retard d'interpolation (ms) d'un joueur reçu à cette période : de quoi avoir toujours l'état suivant, gigue comprise. */
export const retard = (p: number) => (p <= 1 ? INTERP_MS : p * 1000 / SEND_HZ + 70);
// vitesses auxquelles le retard rejoint sa cible (ms par ms) : il s'allonge en ralentissant le rejeu, se raccourcit en l'accélérant
export const RETARD_MONTE = 0.5, RETARD_DESCEND = 0.25;
