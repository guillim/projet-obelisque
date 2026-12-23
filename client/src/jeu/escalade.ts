// T56a : mon personnage et les obstacles (règle dans shared/escalade.ts, commune à tous les corps).
import { makeGrimpe, stepEscalade, type Entour, type VoitureHaute } from '@shared/escalade';
import { makeGrimpeurs } from '@shared/comportements/grimpe';
import { AI_N, ai, allCarStates, cars, DT, fleetModels, meBody, PED_N, pedSt, shown, walker, world } from './monde';
import { horsService } from './explosions';
import { enLAir } from './looping';
import { remotes } from './reseau';
import { foot } from '../tuning';

export const maGrimpe = makeGrimpe();
const voitures: (VoitureHaute | null)[] = [];
const cases: VoitureHaute[] = [];
const gens: { x: number; y: number }[] = [];
const entour: Entour = { voitures, cars: allCarStates, props: world.props, gens };
// Monoplace et moto (modèles 2 et 3), épaves, voitures parties ou dans le looping : elles ne se grimpent pas
function range(k: number, st: VoitureHaute['st'], hors: boolean): void {
  const model = fleetModels[k];
  if (hors || model > 1 || horsService(k)) { voitures[k] = null; return; }
  const v = cases[k] ??= { st, model }; v.st = st; v.model = model; voitures[k] = v;
}
// Piétons et amis (T56b) : un état par promeneur, avancé par stepPeds
export const grimpeurs = makeGrimpeurs(PED_N, entour);
/** Une fois par pas, avant les corps : ce qui peut se grimper et qui occupe la place. */
export function majEntour(aPied: boolean): void {
  for (let i = 0; i < cars.length; i++) range(i, cars[i].s, enLAir(i));
  for (let i = 0; i < AI_N; i++) range(cars.length + i, ai[i].st, ai[i].gone !== 0);
  gens.length = 0;
  if (aPied) gens.push(walker);
  for (let i = 0; i < pedSt.length; i++) if (shown(i)) gens.push(pedSt[i]);
  for (const r of remotes) if (r.m === 0) gens.push(r);
}
/** Un pas ; true : l'escalade conduit mon corps (geste en cours, ou debout sur un obstacle). */
export function escalader(mx: number, my: number, gene: boolean): boolean {
  entour.moi = walker;
  return stepEscalade(maGrimpe, meBody, mx, my, foot, entour, gene, DT);
}
