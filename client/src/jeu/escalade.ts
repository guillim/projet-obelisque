// T56a : mon personnage et les obstacles (règle dans shared/escalade.ts, commune à tous les corps).
import { ageGrimpe, AUCUN, lireGrimpe, makeGrimpe, msgGrimpe, PUSH_S, stepEscalade, tole, vueGrimpe, type Entour, type Grimpe, type VoitureHaute, type VueGrimpe } from '@shared/escalade';
import { makeGrimpeurs } from '@shared/comportements/grimpe';
import { AI_N, ai, allCarStates, cars, DT, fleetModels, meBody, PED_N, pedSt, shown, walker, world } from './monde';
import { horsService } from './explosions';
import { enLAir } from './looping';
import { remotes } from './reseau';
import { foot } from '../tuning';
import { INTERP_MS } from '@shared/proto';
import { net, sendGrimpe } from '../net';
import { nowMs } from './etat';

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
// T56c : ce que la pose d'un corps lit de son geste (le mien, grimpeurs.g[i], grimpeDistante(id)) ; recul : temps (s) entre l'image
// dessinée et le dernier pas simulé. Un seul objet, lu aussitôt par people.pose.
const vue: VueGrimpe = makeGrimpe();
export const vueDe = (g: Grimpe | undefined, recul = 0): VueGrimpe | undefined => g && g.mv !== AUCUN ? vueGrimpe(vue, g, recul) : undefined;
/** alpha : part du pas simulé déjà écoulée à l'image dessinée. */
export const maVue = (alpha: number): VueGrimpe | undefined => vueDe(maGrimpe, (1 - alpha) * DT);
/** Debout sur un obstacle, hors geste : sa hauteur est un sol (les pieds s'y posent comme par terre), 0 sinon. */
const tolePt = { dz: 0, gx: 0, gy: 0 };
/** T147 : le dessus en pente (capot) sous un corps debout là-haut, pour la pose (`Pose.pente`) ; l'objet rendu est réutilisé. */
export const penteDe = (g: Grimpe, fly: { ph: number; alt: number }, x: number, y: number): typeof tolePt | undefined =>
  g.mv === AUCUN && fly.ph === 0 && fly.alt > 0 && tole(x, y, fly.alt, entour, tolePt) ? tolePt : undefined;
/** T147 : l'élan avant le geste (`Pose.elan`) : la part du compte de la poussée, bornée à 1 dès PUSH_S. */
export const elanDe = (g: Grimpe): number => g.mv === AUCUN ? Math.min(1, g.pousse / PUSH_S) : 0;
export const perche = (g: Grimpe, fly: { ph: number; alt: number }): number => g.mv === AUCUN && fly.ph === 0 ? fly.alt : 0;

// --- Autres joueurs (T56b) : j'annonce le début et la fin de mes gestes, je rejoue les leurs avec le même retard que leur position ---
let annonce = AUCUN;
export function annoncerGrimpe(): void {
  if (maGrimpe.mv === annonce) return;
  annonce = maGrimpe.mv;
  if (net.online) sendGrimpe(msgGrimpe(maGrimpe));
}
const distants = new Map<number, { g: Grimpe; at: number }>();
net.onGrimpe = (id, m) => {
  const d = distants.get(id) ?? { g: makeGrimpe(), at: 0 };
  // la fin ordinaire arrive après la durée du geste : il se termine de lui-même ; plus tôt, c'est une interruption
  if (m.mv === AUCUN) { d.g.mv = AUCUN; return; }
  if (lireGrimpe(d.g, m)) { d.at = nowMs + INTERP_MS; distants.set(id, d); }
};
/** Le geste en cours d'un autre joueur, pour la couche de pose (T56c) ; undefined : aucun. */
export function grimpeDistante(id: number): Grimpe | undefined {
  const d = distants.get(id); if (!d) return undefined;
  if (d.g.mv !== AUCUN) ageGrimpe(d.g, (nowMs - d.at) / 1000);
  return d.g.mv !== AUCUN && nowMs >= d.at ? d.g : undefined;
}
