// Buts des promeneurs seuls (T51, T43) : état commun à tous les buts et forme d'un but (interface But). Chaque but vit dans son fichier
// (traverser.ts, regarder.ts, selfie.ts, trottoir.ts) et s'inscrit d'une ligne dans registre.ts, qui choisit et fait avancer les buts.
// Les décisions sont peu coûteuses et déterministes (graine, horloge de la simulation) ; elles passent par les consignes PedGo des
// promeneurs, comme la file du camion à crêpes : qui agit, tombe, titube, est câliné ou masqué abandonne son but sur-le-champ.
import { VENDOR } from '../camion';
import { epingle } from './caracteres/postes';
import type { Crowd } from '../concert';
import { type Prop, surfaceAt } from '../world';
import { FLY_NONE } from '../balloon';
import { type Ped, type PedGo, zoneAt } from '../peds';

export const V_STROLL = 1.15, V_HURRY = 1.9;      // m/s : en promenade vers son but ; en traversant la chaussée
export const GAP = 3.2;                           // m : en traversant, il s'arrête devant une voiture plus proche que cela
export const STUCK_T = 6;                         // s sans avancer : il abandonne
export const MEET = 0.7;                          // m : arrivé

export const K_NONE = 0;
/** Phases d'un but : marche vers le point (x, y), attente sur place, puis (traversée) second trajet pressé vers (ex, ey). */
export const P_WALK = 0, P_WAIT = 1, P_GO = 2;
/** État de tous les buts, un indice par promeneur. Champs communs : kind (but en cours, K_*), ph (phase), t (minuteur), cd (délai avant
 *  un nouveau but), stuck, x, y (point visé), fx, fy (ce qu'il regarde). Champs propres à un but : rt (trottoir.ts) ; hold, clear, cr, ex, ey,
 *  ez, crossed (traverser.ts) ; looked (regarder.ts) ; sf, hd, hs, sn, sa, selfies, selfie (selfie.ts). */
export interface Goals {
  n: number; rt: Uint8Array; hold: Float32Array; kind: Uint8Array; ph: Uint8Array; t: Float32Array; cd: Float32Array; stuck: Float32Array; clear: Float32Array;
  x: Float32Array; y: Float32Array; fx: Float32Array; fy: Float32Array; cr: Int16Array; ex: Float32Array; ey: Float32Array; ez: Int16Array;
  gos: PedGo[]; r: number; crossed: number; looked: number;
  /** Selfie (T43) : étape lue par le rendu (0 rien, 1 téléphone en main, 2 bras levé) ; hd : serré contre qui le tient (1 il est à sa droite, -1 à sa gauche) ; hs : côté choisi par un voisin (1 à gauche du meneur) ;
   *  sn : photos prévues (1 ou 2), sa : durée d'une pose (s) ; selfies : selfies menés jusqu'au bout. */
  sf: Uint8Array; hd: Int8Array; hs: Int8Array; sn: Uint8Array; sa: Float32Array; selfies: number;
  /** false : pas de selfie (tests qui isolent les autres buts). */
  selfie: boolean;
  /** Foule du concert (T311, concert-public.ts) : sans elle, personne ne va se joindre au public. */
  public?: Crowd;
  /** T351, concert : rc son tirage à part ; lim durée permise du trajet (s) ; loin venu de loin ; ret à ramener en contournant le public ;
   *  au suiveur arrivé dans le public (relu à chaque pas) ; calme : promeneurs calmés, personne n'y va ni n'y reste. */
  rc: number; lim: Float32Array; loin: Uint8Array; ret: Uint8Array; au: Uint8Array; calme?: boolean;
  /** T341 : le joueur à pied et les autres joueurs, dont personne ne prend la place dans le public. */
  autres?: readonly { x: number; y: number }[];
}
export function makeGoals(n: number, seed = 5151): Goals {
  const f = () => new Float32Array(n);
  return { n, rt: new Uint8Array(n), hold: f(), kind: new Uint8Array(n), ph: new Uint8Array(n), t: f(), cd: new Float32Array(n).map((_, i) => 4 + (i * 7 % 11)), stuck: f(), clear: f(), x: f(), y: f(), fx: f(), fy: f(), cr: new Int16Array(n), ex: f(), ey: f(), ez: new Int16Array(n),
    gos: Array.from({ length: n }, () => ({ dx: 0, dy: 0, speed: 0, sep: true, keep: true })), r: seed >>> 0 || 1, crossed: 0, looked: 0,
    sf: new Uint8Array(n), hd: new Int8Array(n), hs: new Int8Array(n), sn: new Uint8Array(n), sa: f(), selfies: 0, selfie: true,
    rc: (seed * 2654435761) >>> 0 || 7, lim: f(), loin: new Uint8Array(n), ret: new Uint8Array(n), au: new Uint8Array(n) };
}
export const rnd = (g: Goals) => (g.r = (g.r * 1664525 + 1013904223) >>> 0) / 4294967296;
/** Corps qui compte pour qui traverse : position et vitesse (m/s). */
export interface Mover { x: number; y: number; v: number; h?: number }

/** Un but peut commencer pour ce promeneur : debout et sans consigne (calm : et seul ; un meneur de groupe ne prend que les buts de groupe). */
export const leader = (p: Ped, i: number) => p.grp === i && p.lead < 0;
export const calm = (p: Ped, i: number) => p.grp < 0 && p.lead < 0 && steady(p, i);
export const steady = (p: Ped, i: number) => i !== VENDOR && !epingle(i) && p.down <= 0 && p.stag <= 0 && p.tk === 0 && p.lull <= 0 && p.tilt === 0 && p.lg.dur === 0 && p.lock <= 0 && !p.duo && p.fly.ph === FLY_NONE && p.z === 0 && p.sur === 0;

export const onRoad = (x: number, y: number) => zoneAt(x, y) < 0 && surfaceAt(x, y) === 'road';

/** Contexte d'un essai de but (début) : u est le tirage commun du moment, déjà fait. variante(kind) donne leur chance, dans l'ordre du
 *  registre, aux buts déclarés « à la place de » kind ; true si l'un a commencé. */
export interface Debut { g: Goals; peds: Ped[]; i: number; u: number; props?: Prop[]; shown: number; go: (PedGo | null)[]; busy?: (i: number) => boolean; variante: (kind: number) => boolean }
/** Contexte d'un pas d'attente ou de trajet (phases P_WAIT et P_GO). dx, dy, d : vers le point visé (calculés avant l'arrivée). */
export interface Pas { props?: Prop[]; g: Goals; peds: Ped[]; i: number; p: Ped; shown: number; go: (PedGo | null)[]; movers: Mover[]; dt: number; busy?: (i: number) => boolean; dx: number; dy: number; d: number; halte?: boolean }

/** Un but. Les champs absents prennent le comportement par défaut indiqué. */
export interface But {
  /** Identifiant (K_*), unique, rangé dans g.kind. */
  kind: number;
  /** Promeneur seul : le but est tenté si quand(u), u étant le tirage commun (0–1) ; les buts sont tentés dans l'ordre du registre.
   *  Avec aLaPlace : condition pour remplacer ce but-là. Absent : jamais tenté seul. */
  quand?: (u: number) => boolean;
  /** Le but ne se tente qu'à la place d'un autre (kind), quand celui-ci a trouvé où aller et va s'engager (voir Debut.variante). */
  aLaPlace?: number;
  /** Meneur d'un petit groupe : chance p de le tenter à chaque essai (p = 1 : sans tirage commun), tant que actif(g). Absent : jamais en groupe. */
  groupe?: { p: number; actif: (g: Goals) => boolean };
  /** Essai : true s'il a pris la main (but commencé, ou délai posé sans but : les suivants ne sont pas tentés). Peut tirer au sort. */
  debut?: (c: Debut) => boolean;
  /** Pas complet, à la place de la marche commune (la retraite vers le trottoir). */
  pas?: (g: Goals, i: number, p: Ped, go: (PedGo | null)[], movers: Mover[], dt: number) => void;
  /** Arrivé au point (x, y) : la phase P_WAIT commence. */
  arrive?: (g: Goals, i: number, s: { x: number; y: number }) => void;
  /** Un pas du premier trajet (P_WALK) ; false : but lâché (déjà fait) ; c.halte : il s'arrête ce pas-ci. */
  marche?: (c: Pas) => boolean;
  /** Un pas d'attente (P_WAIT) ; false : but fini ou lâché (déjà fait). */
  attente?: (c: Pas) => boolean;
  /** Un pas du second trajet (P_GO) : -1 fini ou lâché (déjà fait), 0 il avance, 1 il s'arrête (une voiture devant). */
  aller?: (c: Pas) => number;
  /** Cap tenu à l'arrêt. Défaut : face à (fx, fy). */
  cap?: (g: Goals, i: number, s: { x: number; y: number }) => number;
  /** Consigne keep (reste dans sa zone piétonne). Défaut : true. */
  garde?: (g: Goals, i: number) => boolean;
  /** Consigne sep (s'écarte des autres corps). Défaut : true. */
  ecarte?: (g: Goals, i: number) => boolean;
}
