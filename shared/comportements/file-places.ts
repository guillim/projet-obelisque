// Où chacun se tient dans la file du camion à crêpes (T410) : on laisse de l'air entre deux corps, et personne n'est tout à fait aligné.
// L'écart, le déport et le regard sont propres à la personne, tirés de la graine de la file : les mêmes sur tous les téléphones,
// sans toucher au tirage de la file (q.r). Déterministe, sans rendu.
import { COUNTER } from '../camion';

export const Q_STEP = 1.35;                            // m en moyenne entre deux personnes de la file, centre à centre
export const Q_JEU = 0.15;                             // m de plus ou de moins, selon la personne
export const Q_COTE = 0.18;                            // m au plus de part et d'autre de la ligne
export const Q_REGARD = 0.3;                           // rad au plus à côté du camion
export const Q_RECUL = 2.5;                            // m au plus dont ceux de derrière reculent quand je me tiens en retrait de ma place
export const Q_GROUPE = 0.95;                          // m : ceux d'un petit groupe attendent de part et d'autre de leur meneur

/** Nombre de 0 à 1 propre à la personne k et au tirage t. */
export function trait(graine: number, k: number, t: number): number {
  let h = Math.imul(graine ^ Math.imul(k + 1, 0x9e3779b1) ^ Math.imul(t + 1, 0xc2b2ae35), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const signe = (graine: number, k: number, t: number) => 2 * trait(graine, k, t) - 1;
export const regard = (graine: number, k: number) => signe(graine, k, 2) * Q_REGARD;

/** Place de rang k d'une file idéale, du comptoir vers l'ouest, avec une légère courbe. */
export function slot(k: number, out: { x: number; y: number }): { x: number; y: number } {
  out.x = COUNTER.x - k * Q_STEP; out.y = COUNTER.y - 0.03 * k * k; return out;
}
/** Place de rang j de la file `line`, tenue par k (par défaut qui y est). Le premier est au comptoir, les autres chacun à son écart du précédent.
 *  n : ma clé ; recul : de combien je me tiens derrière ma place, ceux d'après reculent d'autant. */
export function place(q: { graine: number; line: number[]; n: number; recul: number }, j: number, out: { x: number; y: number }, k = q.line[j]): { x: number; y: number } {
  slot(j, out);
  if (j === 0) return out;
  for (let i = 1; i <= j; i++) { const o = i === j ? k : q.line[i]; if (o !== undefined) out.x -= signe(q.graine, o, 0) * Q_JEU; }
  const moi = q.line.indexOf(q.n);
  if (moi >= 0 && j > moi) out.x -= q.recul;
  if (k !== undefined) out.y += signe(q.graine, k, 1) * Q_COTE;
  return out;
}
/** Place d'un membre du groupe à côté de son meneur arrivé (m : sa place) ; cote : le sien (±). */
export function placeSuiveur(graine: number, i: number, cote: number, m: { x: number; y: number }, out: { x: number; y: number }): { x: number; y: number } {
  out.x = m.x - 0.15 - 0.2 * trait(graine, i, 3); out.y = m.y + (cote < 0 ? -1 : 1) * (Q_GROUPE + 0.1 * signe(graine, i, 4)); return out;
}
