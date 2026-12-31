// T300 : prendre une voiture garée (place de la Concorde et rues des zones). Sa voiture devient une voiture partagée sur une place de
// réserve (comme une voiture prise à la circulation) et sa place reste vide tant qu'elle est sortie. Ici l'état des places et ses
// règles, sans rendu ; le jeu les branche (client/src/jeu/garees.ts). Voir docs/domaines/voitures.md.
import * as det from './maths';
import { CAR_SPAWNS, pickSpare, spareHidden } from './proto';
import { staticGap, type StaticShape } from './world';
import { BODY_R } from './peds';
import { enVue } from './zones';

export interface Place { cle: string; x: number; y: number; h: number; model: number; color: number; /** ses ronds solides, ceux de STATICS */ ronds: StaticShape[] }
/** Une voiture sortie de sa place. j : la place de réserve qui la porte, -1 quand elle n'y est plus (la place attend d'être regarnie).
 *  src : teinte d'origine que portait la réserve à la prise ; (x, y) : dernière position vue ; repos : s passées abandonnée hors de vue. */
export interface Sortie { place: Place; j: number; src: number; x: number; y: number; repos: number }
export type Sorties = Map<string, Sortie>;
/** Une voiture partagée vue par ces règles. prise : quelqu'un la conduit ; bouge : elle roule ou vient d'être poussée. */
export interface Reserve { x: number; y: number; h: number; src: number; prise: boolean; bouge: boolean }
export interface Point { x: number; y: number }

/** Abandonnée hors de vue (la voiture et sa place) depuis RENTRE_S s, elle rentre (hors ligne ; le délai des zones du serveur). */
export const RENTRE_S = 60;
/** Un saut de plus de SAUT_M entre deux pas : la réserve a été reprise ailleurs par quelqu'un d'autre. */
export const SAUT_M = 15;
/** Une réserve à la pose exacte d'une voiture garée est cette voiture : rien d'autre ne peut tenir dans un solide à 6 cm près. */
export const PRES_M = 0.06, PRES_H = 0.05;
/** Place libre pour y regarnir sa voiture : aucune voiture à LIBRE_AUTO, personne à LIBRE_GENS. */
export const LIBRE_AUTO = 5, LIBRE_GENS = 3.5;

const loin = (a: Point, b: Point) => det.hypot(a.x - b.x, a.y - b.y);
export const memePose = (p: { x: number; y: number; h: number }, c: { x: number; y: number; h: number }): boolean =>
  loin(p, c) <= PRES_M && Math.abs(det.atan2(det.sin(c.h - p.h), det.cos(c.h - p.h))) <= PRES_H;

/** Place de réserve pour la voiture garée qu'on prend : la règle des voitures de la circulation, sans les réserves abîmées ; toutes
 *  occupées près de quelqu'un, la plus loin de tous (au moins 6 m) rentre chez elle. -1 : aucune. */
export function choisirReserve(cars: readonly { x: number; y: number; owner: number }[], gens: readonly Point[], abimee: (j: number) => boolean): number {
  const l = cars.map((c, j) => (abimee(j) ? { x: c.x, y: c.y, owner: 0 } : c));
  let best = pickSpare(l, gens);
  if (best >= 0) return best;
  let bd = 6;
  for (let j = CAR_SPAWNS.length; j < l.length; j++) {
    if (l[j].owner !== -1) continue;
    let d = 1e9; for (const p of gens) d = Math.min(d, loin(p, l[j]));
    if (d > bd) { bd = d; best = j; }
  }
  return best;
}

/** La voiture de `place` sort sur la réserve j ; ce que j portait n'y est plus. */
export function sortir(s: Sorties, place: Place, j: number, src: number): void {
  for (const o of s.values()) if (o.j === j) o.j = -1;
  s.set(place.cle, { place, j, src, x: place.x, y: place.y, repos: 0 });
}

export interface Vue {
  dt: number; reserves: readonly Reserve[]; moi: Point; /** la voiture que je conduis, -1 sinon */ conduite: number;
  /** les autres voitures (partagées posées, circulation) et les personnes debout */ voitures: readonly Point[]; gens: readonly Point[];
  /** quelqu'un qui vit à côté de la place `cle` (le taxi à sa portière, B1234) : debout et hors de la carrosserie, il ne la retient pas */
  riverain?: { cle: string; qui: Point } | null;
  enLigne: boolean; /** places connues : celles de la place de la Concorde et des zones ouvertes */ places: readonly Place[];
  /** hors ligne : renvoie la réserve j à sa cachette */ rentrer: (j: number) => void;
}
/** Le riverain de cette place, là où la voiture revenue ne le touche pas. */
const aCote = (v: Vue, p: Place, g: Point): boolean =>
  g === v.riverain?.qui && p.cle === v.riverain.cle && p.ronds.every(r => staticGap(r, g.x, g.y) > BODY_R);
/** Un pas : voitures sorties disparues ou abandonnées, places regarnies, et en ligne les voitures garées prises par d'autres. */
export function suivre(s: Sorties, v: Vue): void {
  for (const [cle, o] of s) {
    if (o.j >= 0) {
      const c = v.reserves[o.j];
      if (spareHidden(c.y) || c.src !== o.src || (o.j !== v.conduite && loin(c, o) > SAUT_M)) o.j = -1;
      else {
        o.x = c.x; o.y = c.y;
        const oubliee = !v.enLigne && o.j !== v.conduite && !c.prise && !c.bouge && !enVue(v.moi.x, v.moi.y, c.x, c.y) && !enVue(v.moi.x, v.moi.y, o.place.x, o.place.y);
        o.repos = oubliee ? o.repos + v.dt : 0;
        if (o.repos >= RENTRE_S) { v.rentrer(o.j); o.j = -1; }
      }
    }
    // regarnie hors de vue seulement, et jamais sur quelqu'un
    const p = o.place;
    if (o.j < 0 && !enVue(v.moi.x, v.moi.y, p.x, p.y) && !v.voitures.some(c => loin(c, p) < LIBRE_AUTO) && !v.gens.some(g => loin(g, p) < LIBRE_GENS && !aCote(v, p, g))) s.delete(cle);
  }
  // Le serveur ne sait rien des voitures garées : une réserve posée exactement sur l'une d'elles est celle qu'un autre vient de prendre.
  if (!v.enLigne) return;
  for (let j = CAR_SPAWNS.length; j < v.reserves.length; j++) {
    const c = v.reserves[j];
    if (j === v.conduite || spareHidden(c.y)) continue;
    let prise = false; for (const o of s.values()) if (o.j === j) prise = true;
    if (prise) continue;
    for (const p of v.places) if (memePose(p, c)) { sortir(s, p, j, c.src); s.get(p.cle)!.x = c.x; s.get(p.cle)!.y = c.y; break; }
  }
}
