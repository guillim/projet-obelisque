// Flâner et s'asseoir (T412, B633) : dans une zone, des gens assis se lèvent d'eux-mêmes après un séjour et reprennent leur promenade,
// et un passant vient à pied (allee.ts) prendre une place libre. Les places sont celles des gens assis du paquet (assis.ts) : jamais plus d'assis qu'au
// chargement. Seul ce qui est près du spectateur bouge. Déterministe, sans rendu ; le jeu (jeu/flaner.ts) fait marcher et s'asseoir.
import * as det from '../maths';
import { A_WALK, type AmbCrowd, type Grille } from '../ambiance';
import { specX, specY } from '../concert';
import { noterRepos } from '../foule-humeur';
import { staticGap, STATICS } from '../world';
import { ALLEE_MAX, BUDGET, lireAllees, longueur, ouvrirAllees, ouvrirChemin, tracerChemin } from './allee';
import { retours, type Assis } from './assis';
import type { Corps } from './lever';
import { siegeLibre } from './rasseoir';

/** Séjour sur un siège (s). */
const SEJOUR_MIN = 90, SEJOUR_MAX = 330;
/** Au moins tant entre deux départs, entre deux arrivées (s) : plus au large quand la zone a peu de sièges. */
const partEcart = (n: number) => n >= 16 ? 15 : 90, arriveEcart = (n: number) => n >= 16 ? 12 : 60;
/** Plus de tant de places vides : plus personne ne part de lui-même. */
const videsMax = (n: number) => n >= 16 ? 4 : 2;
/** Seuls les sièges à moins de PORTEE_VIE m du spectateur changent d'occupant. */
const PORTEE_VIE = 80;
/** Qui s'est levé flâne au moins tant (s) avant de pouvoir se rasseoir ; renoncé en route, on réessaie après ESSAI_APRES. */
const REPOS = 1200, ESSAI_APRES = 90;
/** Entre deux recherches, au moins tant (s) ; un siège où personne ne peut venir attend SIEGE_VIDE avant d'être relu. */
const ESSAI_ECART = 3, SIEGE_VIDE = 60;
/** En mètres d'allée : on préfère un marcheur à qui est debout, et qui n'a jamais été assis. */
const MALUS_DEBOUT = 30, MALUS_ASSIS = 100;
/** Le segment repris en partant (m) : jusqu'à LONG, au moins COURT ; les premiers PRES m frôlent encore le siège. */
const LONG = 18, COURT = 3, PRES = 1.5;

/** Une venue en préparation, sur plusieurs pas : le champ des distances depuis le siège, le choix du passant (i), son chemin. */
interface Recherche { g: Grille; siege: Assis; phase: 'champ' | 'choix' | 'chemin'; i: number; /** quand elle a commencé : le rythme ne dépend pas de sa durée */ t: number }
interface Flane {
  sieges: readonly Assis[]; t: number; scan: number; depart: number; arrivee: number; graine: number;
  /** fin du séjour de qui est assis */ fin: Map<Assis, number>; /** pas encore repartis à pied */ partants: Set<number>; /** pas avant : qui s'est levé ou a renoncé */ repos: Map<number, number>; /** ont déjà été assis */ anciens: Set<number>; rech: Recherche | null; /** travail de la recherche au dernier pas (allee.ts) */ lu: number; /** sièges sans personne à portée : pas avant */ vides: Map<Assis, number>;
}
const etats = new WeakMap<AmbCrowd, Flane>();
/** L'état de la zone posée sur la foule `c`, neuf à chaque installation ; null : aucune zone. */
export function flane(c: AmbCrowd): Flane | null {
  if (!c.sieges?.length) { etats.delete(c); return null; }
  let f = etats.get(c);
  if (f?.sieges !== c.sieges) etats.set(c, f = { sieges: c.sieges, t: 0, scan: 0, depart: 5, arrivee: 8, graine: 412, fin: new Map(), partants: new Set(), repos: new Map(), anciens: new Set(), rech: null, lu: 0, vides: new Map() });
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
/** Le rang de qui, assis près de (ox, oy), a fini son séjour et peut se lever (`peut`) ; -1 : personne. */
export function choisirDepart(c: AmbCrowd, f: Flane, ox: number, oy: number, peut: (s: Assis) => boolean): number {
  if (f.t < f.depart || tenues(c, f) <= f.sieges.length - videsMax(f.sieges.length)) return -1;
  for (const s of f.sieges) {
    if (!pres(s, ox, oy) || !((f.fin.get(s) ?? Infinity) < f.t)) continue;
    const i = c.assis?.indexOf(s) ?? -1;
    if (i >= 0 && !c.out[i] && peut(s)) return i;
  }
  return -1;
}
/** Il se lève : son départ compte, et il flânera un bon moment. */
export function partie(c: AmbCrowd, f: Flane, i: number): void { retours(c).delete(i); f.partants.add(i); f.anciens.add(i); f.repos.set(i, f.t + REPOS); f.depart = f.t + partEcart(f.sieges.length); }
/** Parti s'asseoir, il y a renoncé en (x, y) : sa place dans la foule est là, d'où il repartira (pas de retour en ligne droite). */
export function renonce(c: AmbCrowd, f: Flane, i: number, x: number, y: number): void {
  retours(c).delete(i); c.hx[i] = x; c.hy[i] = y; c.ox[i] = c.oy[i] = 0; c.amb.kind[i] = 0;
  f.partants.add(i); f.repos.set(i, Math.max(f.repos.get(i) ?? 0, f.t + ESSAI_APRES));
}

/** Combien de places sont tenues : assis, en route, ou levés de force qui reviendront. */
function tenues(c: AmbCrowd, f: Flane): number {
  let n = 0;
  for (const s of f.sieges) if (c.assis?.includes(s)) n++;
  for (const r of retours(c).values()) if (r.debout && f.sieges.includes(r.propre)) n++;
  return n;
}
export interface Venue { i: number; siege: Assis; chemin: number[] }
/** Cherche qui viendrait à une place libre près de (ox, oy) : un seul siège par recherche, menée par `pasRecherche`. */
export function choisirArrivee(c: AmbCrowd, f: Flane, ox: number, oy: number, gens: (s: Assis) => readonly Corps[]): void {
  const g = c.amb.zone;
  if (!g || f.rech || f.t < f.arrivee || tenues(c, f) >= f.sieges.length) return;
  const n = f.sieges.length, k0 = Math.floor(hasard(f) * n);
  for (let k = 0; k < n; k++) {
    const s = f.sieges[(k0 + k) % n];
    if (!pres(s, ox, oy) || f.t < (f.vides.get(s) ?? 0) || c.assis?.includes(s) || !siegeLibre(c, -1, s, gens(s))) continue;
    f.arrivee = f.t + ESSAI_ECART;
    f.rech = { g, siege: s, phase: 'champ', i: -1, t: f.t };
    ouvrirAllees(g, s.sx, s.sy);
    return;
  }
}
/** Qui peut être appelé : ni absent, ni assis, ni parti, ni au repos, ni en route, ni déjà sorti de la foule. */
const appelable = (c: AmbCrowd, f: Flane, i: number, enRoute: (i: number) => boolean): boolean =>
  !c.out[i] && !c.assis?.[i] && !f.partants.has(i) && !(f.t < (f.repos.get(i) ?? 0)) && !retours(c).has(i) && !enRoute(i);
/** Le passant qui est le moins loin à pied du siège lu (on préfère un marcheur, et qui n'a jamais été assis) ; -1 : personne. */
function choisirPassant(c: AmbCrowd, f: Flane, enRoute: (i: number) => boolean): number {
  let best = -1, bd = Infinity;
  for (let i = c.amb.fin; i < c.n; i++) {
    if (!appelable(c, f, i, enRoute)) continue;
    const d = longueur(specX(c, i), specY(c, i)), cout = d + (c.amb.kind[i] ? 0 : MALUS_DEBOUT) + (f.anciens.has(i) ? MALUS_ASSIS : 0);
    if (d <= ALLEE_MAX && cout < bd) { best = i; bd = cout; }
  }
  return best;
}
/** Un pas de la recherche en cours, BUDGET au plus : la venue quand elle est prête. Abandonnée si la zone change, si le siège est
 *  pris, ou si le passant choisi est frappé ou emmené. */
export function pasRecherche(c: AmbCrowd, f: Flane, enRoute: (i: number) => boolean): Venue | null {
  const r = f.rech; f.lu = 0;
  if (!r) return null;
  if (r.g !== c.amb.zone || c.assis?.includes(r.siege) || (r.i >= 0 && !appelable(c, f, r.i, enRoute))) { f.rech = null; return null; }
  if (r.phase === 'champ') {
    f.lu = lireAllees(BUDGET);
    if (f.lu < BUDGET) r.phase = 'choix';
  } else if (r.phase === 'choix') {
    r.i = choisirPassant(c, f, enRoute);
    if (r.i < 0) { f.vides.set(r.siege, f.t + SIEGE_VIDE); f.rech = null; }
    else { ouvrirChemin(specX(c, r.i), specY(c, r.i)); r.phase = 'chemin'; }
  } else {
    const t = tracerChemin(BUDGET); f.lu = t.fait;
    if (!t.points) return null;
    f.rech = null;
    // quelqu'un devant le siège en ce moment ne compte pas : on verra en arrivant
    if (!siegeLibre(c, -1, r.siege, [])) return null;
    f.arrivee = r.t + arriveEcart(f.sieges.length);
    f.anciens.add(r.i); f.repos.set(r.i, f.t + ESSAI_APRES);
    return { i: r.i, siege: r.siege, chemin: t.points };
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
  const g = c.amb.zone; if (!g) return false;
  const x = specX(c, i), y = specY(c, i), a = c.amb;
  let cap = 0, long = 0;
  for (let k = 0; k < 13 && long < LONG / 2; k++) {
    const h = c.h[i] + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.5, d = libre(g, x, y, h);
    if (d > long) { cap = h; long = d; }
  }
  if (long < COURT) return false;
  a.kind[i] = 1; a.ax[i] = x; a.ay[i] = y; a.ux[i] = det.cos(cap); a.uy[i] = det.sin(cap); a.len[i] = long;
  a.lat[i] = a.s[i] = a.dv[i] = a.tm[i] = a.stall[i] = a.st[i] = 0; a.dir[i] = 1; a.grp[i] = -1;
  c.hx[i] = x; c.hy[i] = y; c.ox[i] = c.oy[i] = 0; c.act[i] = 0; c.loop[i] = A_WALK; noterRepos(c, i);
  return true;
}
