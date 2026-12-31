// T1253 : la descente à ski de la Butte, ses étapes (portillon, départ, course, ralenti, note), sans page ni rendu. La règle du ski est dans
// shared/bosses.ts ; l'image, les boutons et la caméra dans descente-vue.ts. Notice : docs/domaines/jeu/bosses.md.
import { altitudeNeige, EVT, noter, nouvelleDescente, PISTE, stepDescente, type Descente, type Entree, type Note } from '@shared/bosses';

export type Etape = 'non' | 'chausse' | 'pret' | 'depart' | 'course' | 'ralenti' | 'note';
/** Durées (s) : chausser ; départ (1,5 s de caméra basse, puis 0,6 s où elle repasse derrière) ; ralenti. */
export const DUREES = { chausse: 1.2, glisse: 0.9, bas: 1.5, depart: 2.1, ralenti: 5 } as const;
/** Le portillon : là où l'on attend debout, au-dessus du manteau (repère du lieu), et la portée du bouton. */
export const PORTILLON = { u: PISTE.milieu, v: 145.4, du: 6, dv: 2.2 } as const;
/** Là où QUITTER repose le joueur, sous le manteau. */
export const SORTIE = { u: PISTE.milieu, v: -24 } as const;

/** Pas de jeu d'une descente gardés pour le ralenti : 3 min à 60 pas par seconde. */
const N = 10_800;
const mx = new Float64Array(N), my = new Float64Array(N), ma = new Uint8Array(N);
const relu: Entree = { x: 0, y: 0, absorber: false };

/** Ce qu'on regarde : la descente en cours, ou celle que le ralenti rejoue. `avant` : u, v, z au pas précédent. */
export interface Ski {
  etape: Etape; t: number; d: Descente; au: number; av: number; az: number;
  /** pas joués de la course ; pas du dernier envol et de sa réception (-1 : aucun) ; au ralenti, le prochain pas à rejouer, le dernier, la
   *  vitesse (part du temps réel) et le temps pas encore joué (s) */
  n: number; envol: number; retombe: number; i: number; fin: number; lent: number; reste: number;
  /** évènements (EVT) du dernier pas, note de la descente finie, dernier pas où le bouton était tenu */
  evts: number; note: Note; finie: Descente;
}
export const ski: Ski = { etape: 'non', t: 0, d: nouvelleDescente(), au: 0, av: 0, az: 0, n: 0, envol: -1, retombe: -1, i: 0, fin: 0, lent: 1, reste: 0, evts: 0,
  note: { virages: 0, sauts: 0, vitesse: 0, total: 0, t: 0 }, finie: nouvelleDescente() };

/** Ce que le jeu branche sur les étapes : `depart` à S'ÉLANCER, `arrivee` à la ligne (note prête), `rejoue` à REJOUER, `sortie` dès qu'on n'est plus sur les skis, quelle que soit la raison. T1252 (police) se branche sur `depart` et `rejoue`. */
export interface BrancheSki { depart?: () => void; course?: () => void; pas?: () => void; arrivee?: () => void; rejoue?: () => void; sortie?: () => void }
const branches: BrancheSki[] = [];
export function brancherSki(b: BrancheSki): void { branches.push(b); }
const dire = (k: keyof BrancheSki): void => { for (const b of branches) b[k]?.(); };

/** Les skis sont-ils aux pieds (la marche attend) ? */
export const skiTient = (): boolean => ski.etape !== 'non';
/** Parti : de S'ÉLANCER à l'écran de note. */
export const skiLance = (): boolean => ski.etape !== 'non' && ski.etape !== 'chausse' && ski.etape !== 'pret';

function remettre(): void {
  ski.d = nouvelleDescente(); ski.au = ski.d.u; ski.av = ski.d.v; ski.az = ski.d.z;
  ski.t = ski.n = ski.i = ski.fin = ski.reste = ski.evts = 0; ski.envol = ski.retombe = -1;
}
function passerA(e: Etape): void { ski.etape = e; ski.t = 0; }

/** CHAUSSER, au portillon. */
export function chausser(): boolean { if (ski.etape !== 'non') return false; remettre(); passerA('chausse'); return true; }
/** S'ÉLANCER. */
export function elancer(): boolean { if (ski.etape !== 'pret') return false; passerA('depart'); dire('depart'); return true; }
/** REJOUER : de l'écran de note au portillon, skis aux pieds. */
export function rejouer(): boolean { if (ski.etape !== 'note') return false; remettre(); passerA('pret'); dire('rejoue'); return true; }
/** Plus de skis, quelle que soit l'étape. Sans effet si l'on n'en a pas. */
export function sortir(): boolean { if (ski.etape === 'non') return false; remettre(); passerA('non'); dire('sortie'); return true; }

function finir(): void {
  Object.assign(ski.finie, ski.d); noter(ski.finie, ski.note); dire('arrivee');
  // le ralenti : d'une seconde avant le dernier envol à trois quarts de seconde après sa réception ; sans saut, les 2,5 dernières secondes
  const a = Math.max(0, ski.envol >= 0 ? ski.envol - 60 : ski.n - 150), b = Math.min(ski.n, ski.envol >= 0 && ski.retombe > ski.envol ? ski.retombe + 45 : a + 150);
  ski.d = nouvelleDescente();
  for (let i = 0; i < a; i++) rejouerPas(i);
  ski.au = ski.d.u; ski.av = ski.d.v; ski.az = ski.d.z; ski.i = a; ski.fin = b; ski.lent = (b - a) / 60 / DUREES.ralenti; ski.reste = 0; passerA('ralenti');
}
function rejouerPas(i: number): void { relu.x = mx[i]; relu.y = my[i]; relu.absorber = ma[i] === 1; stepDescente(ski.d, relu, 1 / 60); }
/** Passe le ralenti (un appui), ou l'achève : l'écran de note, le skieur arrêté à l'arrivée. */
export function passer(): boolean {
  if (ski.etape !== 'ralenti') return false;
  Object.assign(ski.d, ski.finie); ski.au = ski.d.u; ski.av = ski.d.v; ski.az = ski.d.z; ski.evts = 0; passerA('note'); return true;
}

/** Un pas de jeu de `dt` s (1/60). `e` : le manche et le bouton ; `libre` : debout, ni plaqué ni bousculé (ne compte qu'avant le départ). */
export function pasSki(e: Entree, dt: number, libre: boolean): void {
  if (ski.etape === 'non') return;
  ski.t += dt; ski.evts = 0;
  if (ski.etape === 'chausse' || ski.etape === 'pret') {
    if (!libre) { sortir(); return; }
    if (ski.etape === 'chausse' && ski.t >= DUREES.chausse) passerA('pret');
    return;
  }
  if (ski.etape === 'depart') { if (ski.t >= DUREES.depart) { passerA('course'); dire('course'); } return; }
  const d = ski.d;
  if (ski.etape === 'course') {
    ski.au = d.u; ski.av = d.v; ski.az = d.z;
    if (ski.n < N) { mx[ski.n] = e.x; my[ski.n] = e.y; ma[ski.n] = e.absorber ? 1 : 0; }
    stepDescente(d, e, dt); ski.evts = d.evts;
    if (d.evts & EVT.saut) { ski.envol = ski.n; ski.retombe = -1; }
    if (d.evts & EVT.reception) ski.retombe = ski.n;
    ski.n = Math.min(N, ski.n + 1);
    dire('pas');
    if (d.phase === 'fini') finir();
    return;
  }
  if (ski.etape === 'ralenti') {
    ski.reste += dt * ski.lent;
    while (ski.reste >= 1 / 60 && ski.i < ski.fin) { ski.reste -= 1 / 60; ski.au = d.u; ski.av = d.v; ski.az = d.z; rejouerPas(ski.i++); ski.evts |= d.evts; }
    if (ski.t >= DUREES.ralenti) passer();
  }
}

/** Où dessiner le skieur à la part `k` (0 à 1) du dernier pas : u, v, hauteur de la neige et hauteur au-dessus d'elle. */
export function ou(k: number, out: { u: number; v: number; sol: number; air: number }): void {
  const d = ski.d; out.u = ski.au + (d.u - ski.au) * k; out.v = ski.av + (d.v - ski.av) * k;
  out.sol = altitudeNeige(out.u, out.v); out.air = d.phase === 'air' ? Math.max(0, ski.az + (d.z - ski.az) * k - out.sol) : 0;
}
