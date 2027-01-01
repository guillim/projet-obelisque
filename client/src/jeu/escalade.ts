// T56a : mon personnage et les obstacles (règle dans shared/escalade.ts, commune à tous les corps).
import { maPente, solDe } from './relief';
import { ageGrimpe, AUCUN, elanGrimpe, lireGrimpe, makeGrimpe, marcherLaHaut, msgGrimpe, placeDuo, stepEscalade, tientLaHaut, tole, vueGrimpe, type Entour, type Grimpe, type Tole, type VoitureHaute, type VueGrimpe } from '@shared/escalade';
import { makeGrimpeurs } from '@shared/comportements/grimpe';
import { AI_N, ai, allCarStates, cars, DT, fleetModels, meBody, PED_N, pedSt, shown, walker, world } from './monde';
import { horsService } from './explosions';
import { enLAir } from './looping';
import { remotes } from './reseau';
import { foot } from '../tuning';
import { INTERP_MS } from '@shared/proto';
import { MEME_H } from '@shared/punch';
import { BAL_REACH_Z } from '@shared/balloon';
import { stepWalker } from '@shared/walker';
import type { Ped } from '@shared/peds';
import type { Seg } from '@shared/duo';
import { net, sendGrimpe } from '../net';
import { arcTient } from './arc';
import { nowMs } from './etat';

export const maGrimpe = makeGrimpe();
/** Écart de hauteur (m) admis pour un geste entre deux personnes sur une pente. */
const MEME_PENTE = 1.5;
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
/** Aucun geste, aucune poussée, aucune sortie en attente. */
function oublier(g: Grimpe): void { g.mv = AUCUN; g.pousse = g.t = g.seuil = g.faux = 0; g.voit = -1; g.sortie = false; }
/** Un pas ; true : l'escalade conduit mon corps (geste en cours, ou debout sur un obstacle). */
export function escalader(mx: number, my: number, gene: boolean, fige: boolean): boolean {
  // T1293 : tant que l'Arc me tient, le franchissement n'existe pas. La hauteur qu'il me donne n'est pas un toit d'ici : lue
  // comme tel, elle armait un retour au sol vers le départ de la montée, joué une fois libre.
  if (arcTient()) { oublier(maGrimpe); return false; }
  // T594 : sur une pente, ni geste ni dessus : on y marche
  if (maPente() > 0 && maGrimpe.mv === AUCUN) return false;
  entour.moi = walker;
  return stepEscalade(maGrimpe, meBody, mx, my, foot, entour, gene, DT, fige);
}
// --- B247 : gestes entre personnes debout sur un même dessus ---
let hautZ = 0;
const marcheHaut: typeof stepWalker = (s, mx, my, c, _cars, dt) => marcherLaHaut(s, hautZ, mx, my, c, entour, dt);
/** Ce qui déplace ce corps pendant un câlin : la marche au sol, ou celle du dessus où il est (à appeler juste avant le pas). */
export function pasDe(p: Ped): typeof stepWalker { if (p.sur <= 0 || p.st.z) return stepWalker; hautZ = p.sur; return marcheHaut; }
/** Poussé par quelqu'un, un corps debout là-haut ne sort pas de son dessus : il revient en (x, y). */
export function garde(p: Ped, x: number, y: number): void { if (p.sur > 0 && !p.st.z && !tientLaHaut(p, entour)) { p.st.x = x; p.st.y = y; } }
/** Le corps k (promeneur, ou moi : k < 0) quitte un dessus, ou est en plein geste d'escalade : c'est elle qui le déplace. */
export const enChemin = (k: number): boolean => { const g = k < 0 ? maGrimpe : grimpeurs.g[k]; return g.mv !== AUCUN || g.sortie; };
/** Place d'une prise au sol à la hauteur z d'un dessus (shared/duo.ts, takeAnchor). */
export const placeHaut = (z: number) => (segs: readonly Seg[]): boolean => placeDuo(segs, z, entour);
/** Un autre joueur et ce corps d'ici sont-ils au même niveau (memeNiveau) ? Le serveur refuse au-dessus de BAL_REACH_Z : là-haut, aucun
 *  geste entre joueurs, sinon il ne se verrait que sur un téléphone. */
export function niveauDistant(p: Ped, r: { id: number; fy: number; bh: number; m: number; x: number; y: number }): boolean {
  // T594 : sur une pente, deux corps à un pas l'un de l'autre n'ont pas la même hauteur
  const sol = solDe(r);
  if (sol > 0.6 || p.st.z) return Math.abs(sol + r.fy - p.fly.alt) <= MEME_PENTE;
  if (p.sur <= 0 && (r.bh || r.fy < 0.05 || grimpeDistante(r.id))) return true;
  return Math.abs(r.fy - p.fly.alt) <= MEME_H && p.fly.alt <= BAL_REACH_Z && r.fy <= BAL_REACH_Z;
}
// T56c : ce que la pose d'un corps lit de son geste (le mien, grimpeurs.g[i], grimpeDistante(id)) ; recul : temps (s) entre l'image
// dessinée et le dernier pas simulé. Un seul objet, lu aussitôt par people.pose.
const vue: VueGrimpe = makeGrimpe();
export const vueDe = (g: Grimpe | undefined, recul = 0): VueGrimpe | undefined => g && g.mv !== AUCUN ? vueGrimpe(vue, g, recul) : undefined;
/** alpha : part du pas simulé déjà écoulée à l'image dessinée. */
export const maVue = (alpha: number): VueGrimpe | undefined => vueDe(maGrimpe, (1 - alpha) * DT);
/** Debout sur un obstacle, hors geste : sa hauteur est un sol (les pieds s'y posent comme par terre), 0 sinon. */
const tolePt: Tole = { dz: 0, gx: 0, gy: 0 };
/** T147 : la tôle d'une voiture (capot, toit) sous un corps debout là-haut, pour la pose (`Pose.pente`) ; l'objet rendu est réutilisé. */
export const penteDe = (g: Grimpe, fly: { ph: number; alt: number }, x: number, y: number): Tole | undefined =>
  g.mv === AUCUN && fly.ph === 0 && fly.alt > 0 && tole(x, y, fly.alt, entour, tolePt) ? tolePt : undefined;
/** T147 : l'élan avant le geste (`Pose.elan`), le même pour tout corps : la fin du compte de la poussée, quand le geste partira. */
export const elanDe = elanGrimpe;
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
