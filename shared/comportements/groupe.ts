// Promenade et petits groupes (T51) : les promeneurs flânent dans leur zone piétonne, de destination en destination ; ceux qui marchent
// à deux ou trois suivent leur meneur, à sa place, et un groupe arrivé s'arrête bavarder (les autres se tournent vers le meneur).
// Appelé par stepPeds (peds.ts) quand le promeneur n'a aucune consigne. Déterministe (un compteur pseudo-aléatoire par simulation, B324).
import * as det from '../maths';
import { COUNTER } from '../camion';
import { type Ped, zoneAt } from '../peds';
import { TAKE_RISE } from '../takedown';
import { crosses, WALKER_R } from '../walker';
import { PED_ZONES, staticGap, STATICS, surfaceAt, type StaticShape } from '../world';

const surChaussee = (x: number, y: number) => zoneAt(x, y) < 0 && surfaceAt(x, y) === 'road';
/** Pas de causette sur la chaussée (B125) : un meneur de groupe qui s'y trouve (projeté, poussé, revenu d'une poursuite) n'y reste
 *  pas plus que le temps d'un relevé (TAKE_RISE), puis il repart vers sa destination, dans sa zone. */
export function quitteChaussee(p: Ped): void { if (p.grp >= 0 && p.lead < 0 && p.wait > TAKE_RISE && surChaussee(p.st.x, p.st.y)) p.wait = TAKE_RISE; }

/** Consigne d'un suiveur : direction (dx, dy), allure (m/s) ; fh : cap à prendre sur place (NaN : aucun). */
const SUIT = { dx: 0, dy: 0, speed: 0, fh: NaN };
/** En groupe : marche à sa place, à côté du meneur (speed : son allure ordinaire). */
export function suitMeneur(peds: Ped[], p: Ped, speed: number): typeof SUIT {
  const s = p.st, L = peds[p.lead];
  let lx = L.st.x - det.sin(L.st.h) * p.slot - det.cos(L.st.h) * 0.15, ly = L.st.y + det.cos(L.st.h) * p.slot - det.sin(L.st.h) * 0.15;
  // sa place à côté d'un meneur au bord du trottoir peut être sur la chaussée : de là, il vise le bord de la zone (B125)
  if (surChaussee(s.x, s.y) && !surChaussee(L.st.x, L.st.y)) { const z = PED_ZONES[L.zone]; lx = Math.max(z[0], Math.min(z[1], lx)); ly = Math.max(z[2], Math.min(z[3], ly)); }
  let dx = lx - s.x, dy = ly - s.y; const e = det.hypot(dx, dy);
  SUIT.fh = NaN;
  const vL = det.hypot(L.st.vx, L.st.vy);
  if (e >= 0.25) { dx /= e; dy /= e; speed = Math.min(2.6, Math.max(0.6, vL + e * 0.8)); }   // loin de lui (après une poursuite), à toute distance (aucun seuil) : il le rejoint, au petit trot s'il est loin
  else if (vL > 0.1) { dx = L.st.vx / vL; dy = L.st.vy / vL; speed = vL; }                     // à sa place : à l'allure du meneur, même lente (contre un obstacle) ; arrêté puis relancé, il piétinait trois fois par seconde (T202)
  else { dx = dy = 0; if (L.wait > 0) SUIT.fh = det.atan2(L.st.y - s.y, L.st.x - s.x); }
  SUIT.dx = dx; SUIT.dy = dy; SUIT.speed = speed; return SUIT;
}

// Un compteur par simulation (le tableau des promeneurs), pas par module : une simulation ne dépend pas de celles lancées avant elle (B324)
const compteurs = new WeakMap<readonly Ped[], number>();
// B340 : solides posés la nuit seulement (cube, pièces du festival) ; vide de jour. STATICS ne change que par le bout
// (on y pousse, on en retire) : longueur et dernier objet suffisent à voir un passage direct de la nuit à Noël, même à nombre égal
let nuit: StaticShape[] = [], nuitN = -1, nuitFin: StaticShape | undefined;
/** Depuis (x, y), la destination (tx, ty) mène-t-elle dans un solide de la nuit, ou droit à travers ? */
export function barreLaNuit(x: number, y: number, tx: number, ty: number): boolean {
  const fin = STATICS[STATICS.length - 1];
  if (nuitN !== STATICS.length || nuitFin !== fin) { nuitN = STATICS.length; nuitFin = fin; nuit = STATICS.filter(s => s.tag === 'cube' || s.tag === 'festival'); }
  for (let k = 0; k < nuit.length; k++) if (staticGap(nuit[k], tx, ty) < WALKER_R + 0.1 || crosses(nuit[k], x, y, tx, ty)) return true;
  return false;
}
/** Arrivé : petite pause, puis nouvelle destination dans la même zone z ; un groupe s'arrête bavarder (T51), loin du camion à crêpes. */
export function flane(peds: readonly Ped[], i: number, z: readonly number[]): void {
  const p = peds[i], s = p.st, c = ((compteurs.get(peds) ?? 1) * 1103515245 + 12345 + i) >>> 0; compteurs.set(peds, c);
  let a = (c & 0xffff) / 65536, b = ((c >>> 16) & 0xffff) / 65536, d = c;
  // la nuit, pas de destination dans le cube ni dans une pièce, ni derrière (B340) : on retire, huit fois au plus
  for (let n = 0; n < 8 && barreLaNuit(s.x, s.y, z[0] + a * (z[1] - z[0]), z[2] + b * (z[3] - z[2])); n++) {
    d = (d * 1664525 + 1013904223) >>> 0; a = (d >>> 16) / 65536; d = (d * 1664525 + 1013904223) >>> 0; b = (d >>> 16) / 65536;
  }
  p.tx = z[0] + a * (z[1] - z[0]); p.ty = z[2] + b * (z[3] - z[2]); p.wait = p.grp >= 0 && det.hypot(s.x - COUNTER.x, s.y - COUNTER.y) > 14 ? 5 + b * 14 : a * 2.5;
}
