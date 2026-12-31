// T1228 : les réactions des foules dans le jeu : qui est examiné (les personnages complets de la foule et les gens des vitrines) et ce que
// le rendu écrit dans leur pose. La logique est dans shared/comportements/reactions-foule.ts.
import { bruitFoule, makeReacsFoule, oublierFoule, pasReactionsFoule, type Libre } from '@shared/comportements/reactions-foule';
import type { Acteur, Reac } from '@shared/comportements/reactions';
import type { Pose } from '../people';
import { concertView, crowd, DT, NEAR_SPEC } from './monde';

const PERSONNE = new Int16Array(0);
export const foule = makeReacsFoule(NEAR_SPEC);

export function pasFoule(causes: readonly Acteur[], nCauses: number, tous: readonly Reac[], libre: Libre): void {
  pasReactionsFoule(foule, crowd, concertView?.near ?? PERSONNE, causes, nCauses, tous, libre, DT);
}
export const bruitDansLaFoule = (tous: readonly Reac[], x: number, y: number): void => bruitFoule(foule, crowd, concertView?.near ?? PERSONNE, tous, x, y);
export const foulesOublient = (): void => oublierFoule(foule);

concertView?.reactions?.(poseFoule);
/** La pose de la place k de la foule, où est dessinée la personne i : sa réaction en cours, sinon rien (la pose est réemployée). */
export function poseFoule(k: number, i: number, q: Pose): void {
  const r = foule.reacs[k];
  if (foule.qui[k] !== i || r.genre === 0) { q.reac = 0; return; }
  q.reac = r.genre; q.reacT = r.t; q.reacD = r.d; q.reacVers = r.vers; q.reacW = 1;
}
