// T315 : la fiche (caractère, souvenirs) de chaque place de la foule : spectateurs du concert, personnes d'ambiance, passants d'une zone.
// Un quart de peureux et un quart de bagarreurs au concert comme dans l'ambiance, comptés en personnes ; un groupe qui discute ou marche
// ensemble n'a qu'un caractère. Déterministe, sans rendu ; le placement de la foule n'en dépend pas.
import type { AmbCrowd } from '../ambiance';
import { donnerCaracteres, tirerCaractere } from './caractere';
import { makePersonne, type Personne } from './memoire';

/** Caractère d'une place de zone : celui de son groupe, sinon le sien. */
export const caractereZone = (c: AmbCrowd, i: number) => tirerCaractere(c.amb.grp[i] >= 0 ? c.amb.grp[i] : i);
export function fichesFoule(c: AmbCrowd): Personne[] {
  const fiches = Array.from({ length: c.n }, () => makePersonne());
  const repartir = (de: number, a: number, groupe: (i: number) => number, graine: number) =>
    donnerCaracteres(fiches.slice(de, a).map((pers, k) => ({ pers, g: groupe(de + k) })), a - de, undefined, graine);
  repartir(0, c.n0, () => -1, 315);
  repartir(c.n0, c.amb.fin, i => c.amb.grp[i], 316);
  for (let i = c.amb.fin; i < c.n; i++) fiches[i].caractere = caractereZone(c, i);
  return fiches;
}
