// T56a : mon personnage et les obstacles (règle dans shared/escalade.ts, commune à tous les corps).
import { AUCUN, makeGrimpe, stepEscalade, vueGrimpe, type Entour, type VoitureHaute, type VueGrimpe } from '@shared/escalade';
import { AI_N, ai, allCarStates, cars, DT, fleetModels, meBody, pedSt, shown, world } from './monde';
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
/** Un pas ; true : l'escalade conduit mon corps (geste en cours, ou debout sur un obstacle). */
export function escalader(mx: number, my: number, gene: boolean): boolean {
  for (let i = 0; i < cars.length; i++) range(i, cars[i].s, enLAir(i));
  for (let i = 0; i < AI_N; i++) range(cars.length + i, ai[i].st, ai[i].gone !== 0);
  gens.length = 0;
  for (let i = 0; i < pedSt.length; i++) if (shown(i)) gens.push(pedSt[i]);
  for (const r of remotes) if (r.m === 0) gens.push(r);
  return stepEscalade(maGrimpe, meBody, mx, my, foot, entour, gene, DT);
}
// T56c : ce que la pose de mon personnage lit. alpha : part du pas simulé déjà écoulée à l'image dessinée.
const vue: VueGrimpe = makeGrimpe();
export const maVue = (alpha: number): VueGrimpe | undefined => maGrimpe.mv === AUCUN ? undefined : vueGrimpe(vue, maGrimpe, (1 - alpha) * DT);
/** Debout sur un obstacle, hors geste : sa hauteur est un sol (les pieds s'y posent comme par terre), 0 sinon. */
export const perche = (): number => maGrimpe.mv === AUCUN && meBody.fly.ph === 0 ? meBody.fly.alt : 0;
