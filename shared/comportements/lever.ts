// Se lever d'un siège sans passer à travers personne ni rester sous une voiture (T341) : où la personne assise se met debout, qui
// d'assis une voiture heurte, et comment le dessin quitte une assise haute. Déterministe, sans rendu.
import * as det from '../maths';
import { type CarState, type CarConfig, carVsCircle } from '../car';
import { staticGap, STATICS } from '../world';
import type { AmbCrowd } from '../ambiance';
import type { Assis } from './assis';

export interface Corps { x: number; y: number }
export interface Sortie { x: number; y: number; /** écart en travers du regard, vers la gauche (m) */ t: number }
// écarts essayés en travers, le plus petit d'abord
const LAT = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.75, -1.75, 2.1, -2.1, 2.45, -2.45, 2.8, -2.8];
/** Jeu (m) avec le décor, écart avec un autre corps, et le long du trajet dessiné. */
const DECOR = 0.4, ECART = 0.75, FRANC = 0.4;

/** Parts restantes de l'écart au siège, en travers (kt) et vers l'avant (kr), à la part u du lever : de travers, on glisse d'abord
 *  le long du siège et l'on n'avance qu'ensuite (on ne traverse pas qui est devant). */
export function chemin(u: number, travers: boolean): { kt: number; kr: number } {
  const k = 1 - u * u * (3 - 2 * u);
  return travers ? { kt: (1 - u) * (1 - u) * (1 - u), kr: 1 - u * u * u } : { kt: k, kr: k };
}
/** Debout devant ou à côté de son siège, là où il y a la place : ni décor, ni voiture, ni personne, sur place ou en chemin. `cote`
 *  (+1 ou −1) impose le côté. null : pas de place. */
export function placeLevee(s: Assis, gens: readonly Corps[], voitures: readonly CarState[], cfg: CarConfig, cote = 0): Sortie | null {
  const c = det.cos(s.h), n = det.sin(s.h), D = det.hypot(s.sx - s.x, s.sy - s.y);
  for (const t of LAT) {
    if (cote && t * cote <= 0) continue;
    const x = s.sx - n * t, y = s.sy + c * t;
    if (STATICS.some(q => q.tag !== 'zone-assis' && staticGap(q, x, y) < DECOR)) continue;
    if (voitures.some(v => carVsCircle(v, cfg, x, y, DECOR, false) >= 0)) continue;
    if (gens.some(g => det.hypot(g.x - x, g.y - y) < ECART)) continue;
    let libre = true;
    for (let u = 0.125; libre && u < 1; u += 0.125) {
      const k = chemin(u, t !== 0), av = D * (1 - k.kr), tr = t * (1 - k.kt), px = s.x + c * av - n * tr, py = s.y + n * av + c * tr;
      // qui est déjà tout contre le siège ne l'enferme pas : on ne s'en approche pas davantage
      for (const g of gens) if (det.hypot(g.x - px, g.y - py) < Math.min(FRANC, det.hypot(g.x - s.x, g.y - s.y) - 0.05)) { libre = false; break; }
    }
    if (libre) return { x, y, t };
  }
  return null;
}

/** Une voiture touche-t-elle la personne assise en s (jambes comprises, avant d'atteindre le bassin de la fontaine ou le banc) ? */
export const heurteAssis = (v: CarState, cfg: CarConfig, s: Assis): boolean => carVsCircle(v, cfg, s.x + det.cos(s.h) * 0.25, s.y + det.sin(s.h) * 0.25, 0.35, false) >= 0;
const touchesVoiture: number[] = [];
export function assisHeurtes(c: AmbCrowd, v: CarState, cfg: CarConfig): number[] {
  touchesVoiture.length = 0;
  c.assis?.forEach((s, i) => { if (s && !c.out[i] && heurteAssis(v, cfg, s)) touchesVoiture.push(i); });
  return touchesVoiture;
}
/** Renversé sur son siège : le côté où il part (celui où il est déjà par rapport à l'axe de la voiture) et la vitesse qu'il prend,
 *  celle de la voiture, le long du siège et un peu vers l'avant : jamais dans ce qui est derrière lui. */
export function coteHeurt(v: CarState, s: Assis): number {
  // écart de la personne à l'axe de la voiture, puis son signe le long du siège
  const ax = det.cos(v.h), ay = det.sin(v.h), rx = s.x - v.x, ry = s.y - v.y, av = rx * ax + ry * ay;
  return (rx - ax * av) * -det.sin(s.h) + (ry - ay * av) * det.cos(s.h) < 0 ? -1 : 1;
}
export function jetAssis(s: Assis, cote: number, vitesse: number): { vx: number; vy: number } {
  const c = det.cos(s.h), n = det.sin(s.h), dx = -n * cote + c * 0.25, dy = c * cote + n * 0.25, l = det.hypot(dx, dy);
  return { vx: dx / l * vitesse, vy: dy / l * vitesse };
}
