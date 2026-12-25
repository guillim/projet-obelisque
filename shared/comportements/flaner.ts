// Flâner et s'asseoir (T412, B633) : dans une zone, des gens assis se lèvent d'eux-mêmes après un séjour et reprennent leur promenade,
// et un promeneur vient prendre une place libre. Les places sont celles des gens assis du paquet (assis.ts) : jamais plus d'assis qu'au
// chargement. Seul ce qui est près du spectateur bouge. Déterministe, sans rendu ; le jeu (jeu/flaner.ts) fait marcher et s'asseoir.
import * as det from '../maths';
import { A_WALK, type AmbCrowd, type Grille } from '../ambiance';
import { specX, specY } from '../concert';
import { noterRepos } from '../foule-humeur';
import { voieLibre, type Siege } from '../siege';
import { staticGap, STATICS } from '../world';
import { flanes, retours, type Assis, type Flane } from './assis';
import type { Corps } from './lever';
import { siegeLibre } from './rasseoir';

/** Séjour sur un siège (s), et au moins tant entre deux départs, entre deux arrivées. */
const SEJOUR_MIN = 90, SEJOUR_MAX = 330, PART_ECART = 15, ARRIVE_ECART = 12;
/** Plus de tant de places vides : plus personne ne part de lui-même. */
const VIDES_MAX = 4;
/** Seuls les sièges à moins de PORTEE_VIE m du spectateur changent d'occupant ; on vient s'asseoir d'ALLEE_MAX m au plus. */
const PORTEE_VIE = 80, ALLEE_MAX = 22;
/** Le segment repris en partant (m) : jusqu'à LONG, au moins COURT ; les premiers PRES m frôlent encore le siège. */
const LONG = 18, COURT = 3, PRES = 1.5;

/** L'état de la zone posée sur la foule `c`, neuf à chaque installation ; null : aucune zone. */
export function flane(c: AmbCrowd): Flane | null {
  if (!c.sieges?.length) { flanes.delete(c); return null; }
  let f = flanes.get(c);
  // T441 : une rue voisine s'est ajoutée ou retirée : les séjours des sièges qui restent continuent
  if (f && f.sieges !== c.sieges && f.sieges.some(s => c.sieges!.includes(s))) { f.sieges = c.sieges; for (const s of f.fin.keys()) if (!c.sieges.includes(s)) f.fin.delete(s); }
  if (f?.sieges !== c.sieges) flanes.set(c, f = { sieges: c.sieges, t: 0, scan: 0, depart: 5, arrivee: 8, graine: 412, fin: new Map(), partants: new Set(), leves: new Map() });
  return f;
}
const hasard = (f: Flane): number => (f.graine = (f.graine * 1664525 + 1013904223) >>> 0) / 4294967296;
const pres = (s: Assis, ox: number, oy: number): boolean => det.hypot(s.x - ox, s.y - oy) < PORTEE_VIE;

/** Une fois par seconde : un séjour pour qui vient de s'asseoir (le premier, au chargement, est déjà entamé), oublié pour un siège vide. */
function compter(c: AmbCrowd, f: Flane): void {
  const premier = f.scan === 0;
  for (const s of f.sieges) {
    if (!c.assis?.includes(s)) f.fin.delete(s);
    else if (!f.fin.has(s)) f.fin.set(s, f.t + (premier ? 5 + hasard(f) * SEJOUR_MAX : SEJOUR_MIN + hasard(f) * (SEJOUR_MAX - SEJOUR_MIN)));
  }
}
/** Avance l'horloge ; true quand les séjours viennent d'être relevés (le moment de décider). */
export function pasFlane(c: AmbCrowd, f: Flane, dt: number): boolean {
  f.t += dt;
  if (f.t < f.scan) return false;
  compter(c, f); f.scan = f.t + 1;
  return true;
}
/** Le rang de qui, assis près de (ox, oy), a fini son séjour ; -1 : personne. */
export function choisirDepart(c: AmbCrowd, f: Flane, ox: number, oy: number): number {
  if (f.t < f.depart || tenues(c, f) <= f.sieges.length - VIDES_MAX) return -1;
  for (const s of f.sieges) {
    if (!pres(s, ox, oy) || !((f.fin.get(s) ?? Infinity) < f.t)) continue;
    const i = c.assis?.indexOf(s) ?? -1;
    if (i >= 0 && !c.out[i]) return i;
  }
  return -1;
}
/** Il se lève : son départ compte, il ne reviendra pas à ce siège. */
export function partie(c: AmbCrowd, f: Flane, i: number): void { retours(c).delete(i); f.partants.add(i); f.leves.set(i, f.t); f.depart = f.t + PART_ECART; }

/** Combien de places sont tenues : assis, en route, ou levés de force qui reviendront. */
function tenues(c: AmbCrowd, f: Flane): number {
  let n = 0;
  for (const s of f.sieges) if (c.assis?.includes(s)) n++;
  for (const r of retours(c).values()) if (r.debout && f.sieges.includes(r.propre)) n++;
  return n;
}
const sol: Siege = { x: 0, y: 0, h: 0, z: 0, dx: 0, dy: 0 };
interface Venue { i: number; siege: Assis }
/** Une place libre près de (ox, oy) et le marcheur de la zone le plus proche, s'il peut y aller tout droit. Un seul trajet est essayé
 *  par appel (il lit tout le décor) : sinon, un autre siège à la seconde suivante. */
export function choisirArrivee(c: AmbCrowd, f: Flane, ox: number, oy: number, gens: (s: Assis) => readonly Corps[], enRoute: (i: number) => boolean): Venue | null {
  if (f.t < f.arrivee || tenues(c, f) >= f.sieges.length) return null;
  const n = f.sieges.length, k0 = Math.floor(hasard(f) * n);
  for (let k = 0; k < n; k++) {
    const s = f.sieges[(k0 + k) % n];
    if (!pres(s, ox, oy) || c.assis?.includes(s)) continue;
    let best = -1, bd = ALLEE_MAX;
    for (let i = c.amb.fin; i < c.n; i++) {
      if (!c.amb.kind[i] || c.out[i]) continue;
      const d = det.hypot(specX(c, i) - s.sx, specY(c, i) - s.sy);
      if (d < bd && !f.partants.has(i) && f.t - (f.leves.get(i) ?? -SEJOUR_MIN) >= SEJOUR_MIN && !retours(c).has(i) && !enRoute(i)) { best = i; bd = d; }
    }
    if (best < 0 || !siegeLibre(c, -1, s, gens(s))) continue;
    sol.dx = s.sx; sol.dy = s.sy;
    if (!voieLibre(sol, specX(c, best), specY(c, best))) return null;
    f.arrivee = f.t + ARRIVE_ECART;
    return { i: best, siege: s };
  }
  return null;
}

/** Longueur libre depuis (x, y) au cap h : le décor tout près du départ, puis la grille des marcheurs. */
function libre(g: Grille, x: number, y: number, h: number): number {
  const ux = det.cos(h), uy = det.sin(h);
  let d = 0;
  for (let u = 0.25; u <= LONG; u += 0.25) {
    const px = x + ux * u, py = y + uy * u;
    if (u <= PRES) { if (STATICS.some(q => q.tag !== 'zone-assis' && staticGap(q, px, py) < 0.3)) break; }
    else {
      const i = Math.floor((px - g.x0) / g.cell), j = Math.floor((py - g.y0) / g.cell);
      if (i < 0 || j < 0 || i >= g.kw || j >= g.kh || g.ko[j * g.kw + i]) break;
    }
    d = u;
  }
  return d;
}
/** La personne i, debout dans la foule, reprend une promenade : un segment libre qui part d'elle, au plus près de là où elle regarde.
 *  false : enfermée, on réessaiera. */
export function repartir(c: AmbCrowd, i: number): boolean {
  const x = specX(c, i), y = specY(c, i), a = c.amb, sienne = a.grilles?.[i] ?? a.zone;
  let cap = 0, long = 0, sur: Grille | undefined;
  // T441 : à deux rues, il a pu s'asseoir dans l'autre : sa grille d'abord, puis celle de la voisine
  for (const g of [sienne, a.zone, a.zone2]) {
    if (!g || g === sur || long >= COURT) continue;
    sur = g; cap = long = 0;
    for (let k = 0; k < 13 && long < LONG / 2; k++) {
      const h = c.h[i] + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.5, d = libre(g, x, y, h);
      if (d > long) { cap = h; long = d; }
    }
  }
  if (long < COURT) return false;
  if (a.grilles) a.grilles[i] = sur;
  a.kind[i] = 1; a.ax[i] = x; a.ay[i] = y; a.ux[i] = det.cos(cap); a.uy[i] = det.sin(cap); a.len[i] = long;
  a.lat[i] = a.s[i] = a.dv[i] = a.tm[i] = a.stall[i] = a.st[i] = 0; a.dir[i] = 1; a.grp[i] = -1;
  c.hx[i] = x; c.hy[i] = y; c.ox[i] = c.oy[i] = 0; c.act[i] = 0; c.loop[i] = A_WALK; noterRepos(c, i);
  return true;
}
