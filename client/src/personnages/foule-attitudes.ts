// Attitudes de la foule d'ambiance (T262) : qui en prend, laquelle et quand. Pur : la même personne fait la même chose au même instant
// sur ses deux corps (corps de foule : lignes cuites ; personnage complet : couche `attitude`). Poses, lignes et couche : attitudes.ts.
import { ATTITUDES, PASSAGE_ATT } from './attitudes';

/** Créneaux de CRENEAU[0] à CRENEAU[1] s par personne ; part des créneaux sans attitude. */
const CRENEAU = [16, 30], SANS = 0.12;
/** T310 : deux voisins à moins de RAYON m ne tiennent jamais la même attitude ; MEMO : créneaux gardés par personne. */
const RAYON = 1.7, MEMO = 4;
const sstep = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const tirage = (i: number, k: number) => { let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 1, 0x85ebca6b); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** T340 : rayon (m) de la règle des mains sur les hanches. Trois tirages sur vingt des maintiens fixes de la foule (personnages/foule.ts)
 *  sont une main ou deux sur les hanches, tenues toute la session : la règle des voisins de T310, qui ne voit que les attitudes, les
 *  laissait côte à côte, et laissait l'attitude « hanches » à côté d'eux. */
export const RAYON_H = 2.6;
const HANCHES = 1 << ATTITUDES.findIndex(a => a.nom === 'hanches');
/** De deux voisins à moins de RAYON_H m qui tiennent un maintien fixe « hanches » (fixe(i)), le second (rang supérieur) doit le quitter :
 *  rend la liste de ces seconds, à passer à l'appui AVANT de construire l'horaire. */
export function hanchesEnTrop(n: number, fixe: (i: number) => boolean, x: ArrayLike<number>, y: ArrayLike<number>): number[] {
  const garde: number[] = [], trop: number[] = [];
  for (let i = 0; i < n; i++) if (fixe(i)) { if (garde.some(j => Math.hypot(x[i] - x[j], y[i] - y[j]) < RAYON_H)) trop.push(i); else garde.push(i); }
  return trop;
}
/** Masque `interdit` de attitudesFoule : pas d'attitude « hanches » pour qui a un voisin au maintien fixe « hanches » à moins de RAYON_H m. */
export const sansHanches = (n: number, fixe: (i: number) => boolean, x: ArrayLike<number>, y: ArrayLike<number>) => (i: number): number => {
  for (let j = 0; j < n; j++) if (j !== i && fixe(j) && Math.hypot(x[i] - x[j], y[i] - y[j]) < RAYON_H) return HANCHES; return 0; };
export interface AttFoule {
  /** cette personne prend des attitudes ; son côté (0 : appui de la boucle 6, 1 : boucle 7) */
  qui: Uint8Array; cote: Uint8Array;
  /** attitude du créneau en cours à l'instant t (−1 : aucune) et son poids (0 à 1) */
  att(i: number, t: number): number; poids(i: number, t: number): number;
  /** elle la prend ou la quitte à l'instant t : on ne change pas de corps au milieu */
  passe(i: number, t: number): boolean;
}
/** n personnes ; appui(i) : 0 ou 1 pour quelqu'un debout en appui sur une jambe qui peut prendre des attitudes, −1 sinon ; sac(i) : elle
 *  porte un sac (T310 : les attitudes `sac` ne sont tirées que pour elle) ; x, y : places (m), pour la règle des voisins : chacun écarte
 *  de son créneau toute attitude qu'un voisin de rang inférieur tient pendant ce créneau (les suivantes de son lot, sinon aucune) : le
 *  choix vaut pour tout le créneau, donc rien ne change en cours de tenue. Pur : la même personne fait la même chose au même instant
 *  sur ses deux corps. interdit(i) (T340) : masque des attitudes que la personne ne prend jamais (bit a : ATTITUDES[a]), par exemple les
 *  mains sur les hanches à côté de quelqu'un dont c'est le maintien fixe. */
export function attitudesFoule(n: number, appui: (i: number) => number, sac?: (i: number) => boolean, x?: ArrayLike<number>, y?: ArrayLike<number>, interdit?: (i: number) => number): AttFoule {
  const qui = new Uint8Array(n), cote = new Uint8Array(n), porteur = new Uint8Array(n), LOTS = [false, true].map(s => ATTITUDES.flatMap((at, a) => at.sac && !s ? [] : Array<number>(at.part).fill(a)));
  const masque = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const c = appui(i); if (c >= 0) { qui[i] = 1; cote[i] = c; porteur[i] = sac?.(i) ? 1 : 0; masque[i] = interdit?.(i) ?? 0; } }
  const vois: number[][] = Array.from({ length: n }, (_, i) => { const v: number[] = []; if (x && y && qui[i]) for (let j = 0; j < i; j++) if (qui[j] && Math.hypot(x[i] - x[j], y[i] - y[j]) < RAYON) v.push(j); return v; });
  const duree = (i: number) => CRENEAU[0] + (CRENEAU[1] - CRENEAU[0]) * tirage(i, 21);
  const creneau = (i: number, t: number) => t / duree(i) + tirage(i, 22) + 8;
  const mS = new Int32Array(n * MEMO).fill(-1), mA = new Int8Array(n * MEMO);
  const pris = (i: number, a: number, t0: number, t1: number): boolean => { for (const j of vois[i]) { const s1 = Math.floor(creneau(j, t1)); for (let s = Math.floor(creneau(j, t0)); s <= s1; s++) if (choix(j, s) === a) return true; } return false; };
  /** attitude de la personne i pendant son créneau s */
  function choix(i: number, s: number): number {
    const k = i * MEMO + (s & (MEMO - 1)); if (mS[k] === s) return mA[k];
    const LOT = LOTS[porteur[i]], r = Math.min(LOT.length - 1, Math.floor(tirage(i, 300 + s) * LOT.length)); let a = tirage(i, 100 + s) < SANS ? -1 : LOT[r];
    if (a >= 0 && (vois[i].length || masque[i])) { const L = duree(i), t0 = (s - tirage(i, 22) - 8) * L + 1e-3, t1 = t0 + L - 2e-3; let e = 0; while (e < LOT.length && ((masque[i] >> LOT[(r + e) % LOT.length] & 1) === 1 || pris(i, LOT[(r + e) % LOT.length], t0, t1))) e++; a = e < LOT.length ? LOT[(r + e) % LOT.length] : -1; }
    mS[k] = s; mA[k] = a; return a;
  }
  const att = (i: number, t: number) => qui[i] ? choix(i, Math.floor(creneau(i, t))) : -1;
  const poids = (i: number, t: number) => { const a = att(i, t); if (a < 0) return 0; const u = creneau(i, t), L = duree(i), age = (u - Math.floor(u)) * L;
    return sstep(0, PASSAGE_ATT, age) * (1 - sstep(L - PASSAGE_ATT, L, age)); };
  return { qui, cote, att, poids, passe: (i, t) => { const w = poids(i, t); return w > 0 && w < 1; } };
}
