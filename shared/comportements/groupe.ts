// Promenade et petits groupes (T51) : les promeneurs flânent dans leur zone piétonne, de destination en destination ; ceux qui marchent
// à deux ou trois suivent leur meneur, à sa place, et un groupe arrivé s'arrête bavarder (les autres se tournent vers le meneur).
// Appelé par stepPeds (peds.ts) quand le promeneur n'a aucune consigne. Déterministe (un compteur pseudo-aléatoire par simulation, B324).
import * as det from '../maths';
import { COUNTER } from '../camion';
import { type Ped, zoneAt } from '../peds';
import { TAKE_RISE } from '../takedown';
import { crosses, WALKER_R, type WalkerState } from '../walker';
import { PED_ZONES, staticGap, STATICS, surfaceAt, type Prop, type StaticShape } from '../world';
import { marcheLibre } from './voie';

const surChaussee = (x: number, y: number) => zoneAt(x, y) < 0 && surfaceAt(x, y) === 'road';
/** Pas de causette sur la chaussée (B125) : un meneur de groupe qui s'y trouve (projeté, poussé, revenu d'une poursuite) n'y reste
 *  pas plus que le temps d'un relevé (TAKE_RISE), puis il repart vers sa destination, dans sa zone. */
export function quitteChaussee(p: Ped): void { if (p.grp >= 0 && p.lead < 0 && p.wait > TAKE_RISE && surChaussee(p.st.x, p.st.y)) p.wait = TAKE_RISE; }

/** Consigne d'un suiveur : direction (dx, dy), allure (m/s) ; fh : cap à prendre sur place (NaN : aucun). */
const SUIT = { dx: 0, dy: 0, speed: 0, fh: NaN };
const COTE = 0.3;                        // m au-delà desquels on est « de l'autre côté » (marge : on ne change pas d'avis à chaque pas)
/** Le meneur a fait demi-tour : sa gauche est passée à droite. Le suiveur prend la place du côté où il est déjà, au lieu de passer à travers lui (T242) ;
 *  à trois, les deux suiveurs échangent les leurs. */
function duBonCote(peds: Ped[], p: Ped, L: WalkerState, sin: number, cos: number): void {
  const a = peds[p.lead + 1], b = peds[p.lead + 2], trio = a?.lead === p.lead && b?.lead === p.lead, c = (p.st.y - L.y) * cos - (p.st.x - L.x) * sin;
  if (!trio) { if (Math.abs(c) > COTE && c * p.slot < 0) p.slot = -p.slot; return; }
  const m = a === p ? b : a, e = c - (m.st.y - L.y) * cos + (m.st.x - L.x) * sin;
  if (Math.abs(e) > COTE && e * (p.slot - m.slot) < 0) { const k = p.slot; p.slot = m.slot; m.slot = k; }
}
const pris = (x: number, y: number) => STATICS.some(o => Math.abs(o.x - x) < 8 && Math.abs(o.y - y) < 8 && staticGap(o, x, y) < WALKER_R);
const dansBande = (x: number, y: number, z: readonly number[], m: number) => x >= z[0] - m && x <= z[1] + m && y >= z[2] - m && y <= z[3] + m;
/** En groupe : marche à sa place, à côté du meneur (speed : son allure ordinaire). */
export function suitMeneur(peds: Ped[], p: Ped, speed: number): typeof SUIT {
  const s = p.st, L = peds[p.lead];
  const sin = det.sin(L.st.h), cos = det.cos(L.st.h);
  duBonCote(peds, p, L.st, sin, cos);
  let lx = L.st.x - sin * p.slot - cos * 0.15, ly = L.st.y + cos * p.slot - sin * 0.15;
  // B697 : un meneur arrêté contre le décor (grille de l'obélisque) a sa place d'un côté dans ce décor : le suiveur prend l'autre
  if (det.hypot(L.st.vx, L.st.vy) <= 0.1 && pris(lx, ly)) {
    const ox = L.st.x + sin * p.slot - cos * 0.15, oy = L.st.y - cos * p.slot - sin * 0.15;
    if (!pris(ox, oy) && dansBande(ox, oy, PED_ZONES[L.zone], 0.35)) { p.slot = -p.slot; lx = ox; ly = oy; }
  }
  // sa place à côté d'un meneur au bord du trottoir peut être sur la chaussée : de là, il vise le bord de la zone (B125)
  if (surChaussee(s.x, s.y) && !surChaussee(L.st.x, L.st.y)) { const z = PED_ZONES[L.zone]; lx = Math.max(z[0], Math.min(z[1], lx)); ly = Math.max(z[2], Math.min(z[3], ly)); }
  // B697 : la place à côté d'un meneur qui longe le bord de sa zone tombe dehors, et le bord ramenait le suiveur dans ses pas : il se met
  // alors derrière lui (le second d'un trio un rang plus loin)
  const Z = PED_ZONES[L.zone];
  if (dansBande(L.st.x, L.st.y, Z, 0) && !dansBande(lx, ly, Z, 0.35)) {
    const d = Math.abs(p.slot) * (p.slot < 0 ? 2 : 1.2);
    lx = L.st.x - cos * d; ly = L.st.y - sin * d;
  }
  let dx = lx - s.x, dy = ly - s.y; const e = det.hypot(dx, dy);
  SUIT.fh = NaN;
  const vL = det.hypot(L.st.vx, L.st.vy);
  if (vL > 0.1) {
    // il marche : son allure à lui, plus de quoi regagner sa place, d'un seul tenant (T202, T242 : passer d'une règle à l'autre à 25 cm de sa place
    // le faisait s'arrêter et repartir à chaque virage) ; loin de lui (après une poursuite), au petit trot
    const k = Math.min(0.8, 2.6 / Math.max(e, 0.01)); dx = L.st.vx + dx * k; dy = L.st.vy + dy * k;
    speed = det.hypot(dx, dy); if (speed > 0.05) { dx /= speed; dy /= speed; speed = Math.min(2.6, speed); } else dx = dy = speed = 0;
  } else if (e >= (p.amp > 0.3 ? 0.12 : 0.35)) { dx /= e; dy /= e; speed = Math.min(2.6, Math.max(0.5, e * 0.8)); }   // arrêté : il finit de le rejoindre, et ne repart pas pour un frôlement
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
export function flane(peds: readonly Ped[], i: number, z: readonly number[], props?: Prop[]): void {
  const p = peds[i], s = p.st, c = ((compteurs.get(peds) ?? 1) * 1103515245 + 12345 + i) >>> 0; compteurs.set(peds, c);
  let a = (c & 0xffff) / 65536, b = ((c >>> 16) & 0xffff) / 65536, d = c;
  // la nuit, pas de destination dans le cube ni dans une pièce, ni derrière (B340) ; dans sa zone, aucune qu'une barrière ou deux bornes
  // l'empêcheraient d'atteindre (T242) : on retire, huit fois au plus
  const dedans = s.x >= z[0] && s.x <= z[1] && s.y >= z[2] && s.y <= z[3];
  const pris = (x: number, y: number) => barreLaNuit(s.x, s.y, x, y) || (dedans && !marcheLibre(s.x, s.y, x, y, props, z));
  for (let n = 0; n < 8 && pris(z[0] + a * (z[1] - z[0]), z[2] + b * (z[3] - z[2])); n++) {
    d = (d * 1664525 + 1013904223) >>> 0; a = (d >>> 16) / 65536; d = (d * 1664525 + 1013904223) >>> 0; b = (d >>> 16) / 65536;
  }
  p.tx = z[0] + a * (z[1] - z[0]); p.ty = z[2] + b * (z[3] - z[2]); p.wait = p.grp >= 0 && det.hypot(s.x - COUNTER.x, s.y - COUNTER.y) > 14 ? 5 + b * 14 : a * 2.5;
}
