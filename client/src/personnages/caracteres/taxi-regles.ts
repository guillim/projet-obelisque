// Ce que l'allure du taxi (T858b) calcule sans rendu : où sa main trouve la vitre, et quel bras y va.
import { PARKED } from '@shared/world';
import { POSTES, TAXI, TAXI_GAREE } from '@shared/comportements/caracteres/postes';
import { KLAXON_PAS } from '@shared/comportements/caracteres/taxi';

const AUTO = PARKED[TAXI_GAREE];
/** Lui a-t-on volé sa voiture ? */
export const volee = (): boolean => !!AUTO.vide;
/** Le creux de la vitre : juste derrière lui, un peu à l'intérieur (m). */
export const VITRE = { x: POSTES[TAXI].x - 0.12, y: AUTO.y + 0.7, z: 1.16 };
/** Le lumineux : au milieu du toit (m, hauteur au-dessus du sol). */
export const TOIT = { x: AUTO.x + 0.3, y: AUTO.y, z: 1.5 };
/** Bras qui y va (droit : vrai), sans hésiter quand la vitre est juste dans son dos. */
export const brasVitre = (cote: number, avant: boolean): boolean => cote > (avant ? -0.12 : 0.12);
/** Enfoncement de l'avertisseur, 0 à 1, une fois par coup (KLAXON_PAS). */
export const enfonce = (tg: number): number => Math.max(0, Math.sin((tg / KLAXON_PAS) * 2 * Math.PI));
