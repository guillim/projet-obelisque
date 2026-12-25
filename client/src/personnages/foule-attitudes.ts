// Attitudes de la foule d'ambiance (T262) : qui en prend, laquelle et quand. Pur : la même personne fait la même chose au même instant
// sur ses deux corps (corps de foule : lignes cuites ; personnage complet : couche `attitude`). Poses, lignes et couche : attitudes.ts.
import { ATTITUDES, PASSAGE_ATT } from './attitudes';

/** Créneaux de CRENEAU[0] à CRENEAU[1] s par personne ; part des créneaux sans attitude. */
const CRENEAU = [16, 30], SANS = 0.12;
const sstep = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const tirage = (i: number, k: number) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export interface AttFoule {
  /** cette personne prend des attitudes ; son côté (0 : appui de la boucle 6, 1 : boucle 7) */
  qui: Uint8Array; cote: Uint8Array;
  /** attitude du créneau en cours à l'instant t (−1 : aucune) et son poids (0 à 1) */
  att(i: number, t: number): number; poids(i: number, t: number): number;
  /** elle la prend ou la quitte à l'instant t : on ne change pas de corps au milieu */
  passe(i: number, t: number): boolean;
}
/** n personnes ; appui(i) : 0 ou 1 pour quelqu'un debout en appui sur une jambe qui peut prendre des attitudes, −1 sinon. Pur : la même
 *  personne fait la même chose au même instant sur ses deux corps. */
export function attitudesFoule(n: number, appui: (i: number) => number): AttFoule {
  const qui = new Uint8Array(n), cote = new Uint8Array(n), LOT = ATTITUDES.flatMap((at, a) => Array<number>(at.part).fill(a));
  for (let i = 0; i < n; i++) { const c = appui(i); if (c >= 0) { qui[i] = 1; cote[i] = c; } }
  const duree = (i: number) => CRENEAU[0] + (CRENEAU[1] - CRENEAU[0]) * tirage(i, 21);
  const creneau = (i: number, t: number) => t / duree(i) + tirage(i, 22) + 8;
  const att = (i: number, t: number) => { if (!qui[i]) return -1; const s = Math.floor(creneau(i, t)); return tirage(i, 100 + s) < SANS ? -1 : LOT[Math.min(LOT.length - 1, Math.floor(tirage(i, 300 + s) * LOT.length))]; };
  const poids = (i: number, t: number) => { const a = att(i, t); if (a < 0) return 0; const u = creneau(i, t), L = duree(i), age = (u - Math.floor(u)) * L, fin = ATTITUDES[a].tenue || L;
    return sstep(0, PASSAGE_ATT, age) * (1 - sstep(fin - PASSAGE_ATT, fin, age)); };
  return { qui, cote, att, poids, passe: (i, t) => { const w = poids(i, t); return w > 0 && w < 1; } };
}
