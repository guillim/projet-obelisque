// Gens assis d'une zone (T280, B577) : quelques sièges du paquet (chaises et bancs des copies d'un jardin, bancs d'une rue) reçoivent
// quelqu'un. Ce sont des places de réserve de la foule, à l'état « assis » : visés comme les autres, et dès qu'un geste les vise ou
// qu'on les touche ils se lèvent (`lever`) et sont des passants ordinaires. Déterministe, sans rendu : mêmes places sur tous les téléphones.
import * as det from '../maths';
import { BANC, POSTES } from './caracteres/postes';
import { A_IDLE, type AmbCrowd, type Grille } from '../ambiance';
import type { Pusher } from '../concert';
import type { SolidShape } from '../world';
import type { ZoneSim } from '../zones';

/** Personnes assises au plus : au jardin, et sur les bancs d'une rue. */
export const ASSIS_JARDIN = 28, ASSIS_RUE = 8;
/** (x, y) : sous le bassin ; h : où la personne regarde ; (sx, sy) : où elle se tient une fois debout ; rond : le solide de ses jambes. */
export interface Assis { x: number; y: number; h: number; sx: number; sy: number; /** où elle s'écarte ensuite, au pas */ lx: number; ly: number; rond: { r: number }; /** hauteur de l'assise quand ce n'est pas celle d'une chaise (margelle, T312) */ levee?: number }
/** Copies du paquet (zones/paquet.ts) : cinq nombres par copie (x, hauteur, z, rotation, échelle), repère du rendu. */
export interface Copies { modele: string; poses: ArrayLike<number> }

const SIEGES = new Set(['chaise', 'banc', 'banc-pierre']);
/** Jambes d'une personne assise : rond solide de rayon JAMBE_R à JAMBE_D m devant son bassin. */
const JAMBE_D = 0.3, JAMBE_R = 0.2;
/** Levé : on se tient à l'une de ces distances devant le bassin (la première libre). */
const DEBOUT_D = [0.75, 0.9, 1.05];
/** Jeu (m) autour de cette place : de quoi y être mis au sol (un corps couché est plus large que debout). */
const DEBOUT_J = 0.52;
/** Debout, on s'écarte ensuite au pas jusque-là (la première distance libre) : à la place de qui se lève, personne ne pourrait le plaquer. */
const LARGE_D = [1.5, 1.3, 1.1];
/** On lève quelqu'un en touchant ses jambes (à TOUCHE_J m près) ou son bassin (à TOUCHE_B m près). */
const TOUCHE_J = 0.08, TOUCHE_B = 0.3;

/** Jeu (m) entre un point et un solide (négatif : dedans). */
function jeu(s: SolidShape, x: number, y: number): number {
  if (s.kind === 'circle') return det.hypot(x - s.x, y - s.y) - s.r;
  const dx = x - s.x, dy = y - s.y, du = Math.abs(dx * (s.ca ?? 1) + dy * (s.sa ?? 0)) - s.hw, dv = Math.abs(dy * (s.ca ?? 1) - dx * (s.sa ?? 0)) - s.hh;
  return du > 0 && dv > 0 ? det.hypot(du, dv) : Math.max(du, dv);
}
function dedans(s: SolidShape, x: number, y: number): boolean {
  if (s.kind === 'circle') return det.hypot(x - s.x, y - s.y) < s.r;
  const dx = x - s.x, dy = y - s.y;
  return Math.abs(dx * (s.ca ?? 1) + dy * (s.sa ?? 0)) < s.hw && Math.abs(dy * (s.ca ?? 1) - dx * (s.sa ?? 0)) < s.hh;
}

/** Aucune place de la foule à moins de RESERVE m du poste d'un personnage assis : ses deux bouts de banc et la place du joueur. */
const RESERVE = 1.2;

/** Choisit les places et AJOUTE leurs ronds de jambes à `sim.solides`, avant `garer`, `peupler` et `ouvrirZone`. Au jardin, les
 *  sièges à moins de 45 m de l'axe (grand bassin, Grande Allée) d'abord. */
export function asseoir(sim: ZoneSim, vie: { mobilier: (string | number)[][] }, copies: readonly Copies[], seed = 577): Assis[] {
  let s = seed >>> 0;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const sieges: { x: number; y: number; h: number; rang: number }[] = [];
  const siege = (x: number, y: number, h: number, pref: number) => sieges.push({ x, y, h, rang: r() + pref });
  for (const c of copies) if (SIEGES.has(c.modele)) for (let i = 0; i < c.poses.length; i += 5) {
    const x = c.poses[i], y = -c.poses[i + 2], h = c.poses[i + 3], cos = det.cos(h), sin = det.sin(h);
    // sur un banc (1,8 m), d'un côté ou de l'autre ; le bassin un peu en arrière du milieu de l'assise
    const cote = c.modele === 'chaise' ? 0 : r() < 0.5 ? -0.45 : 0.45;
    siege(x - cos * 0.05 - sin * cote, y - sin * 0.05 + cos * cote, h, Math.abs(y) < 45 ? 0 : 1);
  }
  const jardin = sieges.length > 0;
  // rue : bancs simples ; longs bancs doubles, dos à dos, le long de y (leur boîte solide donne la longueur)
  if (!jardin) for (const m of vie.mobilier) {
    if (m[0] !== 'banc') continue;
    const x = +m[1], y = +m[2], b = sim.solides.find(o => o.tag === 'zone-banc' && o.x === x && o.y === y);
    if (!b || b.kind !== 'box') continue;
    // T455 : banc simple à dossier (1,8 m), tourné comme son paquet le dit ; deux places, le bassin un peu en arrière comme sur ceux du jardin
    if (Math.min(b.hw, b.hh) < 0.5) {
      const h = +m[3], cos = det.cos(h), sin = det.sin(h);
      for (const cote of [-0.45, 0.45]) siege(x - cos * 0.05 - sin * cote, y - sin * 0.05 + cos * cote, h, 0);
      continue;
    }
    for (let d = -b.hh + 0.8; d <= b.hh - 0.8; d += 1.6) for (const cote of [-1, 1]) siege(x + cote * 0.36, y + d, cote > 0 ? 0 : det.atan2(0, -1), 0);
  }
  const max = jardin ? ASSIS_JARDIN : ASSIS_RUE, out: Assis[] = [], fixes = sim.solides.slice();
  for (const v of sieges.sort((a, b) => a.rang - b.rang)) {
    if (out.length >= max) break;
    // le banc de la dame (T867) : la foule ne s'assied pas sur elle
    if (det.hypot(v.x - POSTES[BANC].x, v.y - POSTES[BANC].y) < RESERVE) continue;
    const cos = det.cos(v.h), sin = det.sin(v.h), px = v.x + cos * 0.45, py = v.y + sin * 0.45;
    // personne à moins de 1,2 m, et rien là où vont les pieds (son propre banc excepté : il s'arrête au bord de l'assise)
    if (out.some(o => det.hypot(o.x - v.x, o.y - v.y) < 1.2) || fixes.some(o => !dedans(o, v.x, v.y) && dedans(o, px, py))) continue;
    // debout devant son siège, à DEBOUT_J de tout le reste : sans place pour se lever, personne ne s'assied là
    const D = DEBOUT_D.find(d => fixes.every(o => jeu(o, v.x + cos * d, v.y + sin * d) >= DEBOUT_J));
    if (D === undefined) continue;
    const libre = (d: number) => fixes.every(o => jeu(o, v.x + cos * d, v.y + sin * d) >= DEBOUT_J), L = LARGE_D.find(d => libre(d) && libre((d + D) / 2)) ?? D;
    const rond = { kind: 'circle' as const, x: v.x + cos * JAMBE_D, y: v.y + sin * JAMBE_D, r: JAMBE_R, tag: 'zone-assis', z: 1.2 };
    out.push({ x: v.x, y: v.y, h: v.h, sx: v.x + cos * D, sy: v.y + sin * D, lx: v.x + cos * L, ly: v.y + sin * L, rond });
    sim.solides.push(rond);
  }
  return out;
}

/** Assied les gens sur les places de la foule à partir du rang `base`. */
export function installerAssis(c: AmbCrowd, base: number, l: readonly Assis[]): void {
  c.sieges = c.sieges ? [...c.sieges, ...l] : l; c.assis ??= [];
  l.forEach((s, k) => {
    const i = base + k; if (i >= c.n) return;
    const g = c.amb.grilles?.[i]; if (g) grilleDu.set(s, g);
    c.assis![i] = s; c.amb.kind[i] = 0; c.hx[i] = s.x; c.hy[i] = s.y; c.h[i] = s.h; c.loop[i] = A_IDLE; c.ox[i] = c.oy[i] = 0; c.act[i] = 0; c.out[i] = 0; s.rond.r = JAMBE_R;
  });
}
/** Qui a quitté son siège (T352, rasseoir.ts). `propre` : le sien ; `siege` : celui où il retourne ; etat : 0 il attend d'être au
 *  calme, 1 il y marche, 2 il s'assied (u, 0 debout à 1 assis) ; t : temps passé dans cet état (s). */
export interface Retour { propre: Assis; siege: Assis; debout: boolean; etat: 0 | 1 | 2; t: number; u: number; /** T412 : un passant qui vient s'asseoir, à oublier s'il y renonce */ flaneur?: boolean; /** son allée (x, y à la suite), et le point visé */ chemin?: number[]; etape?: number; attente?: number }
const partis = new WeakMap<AmbCrowd, Map<number, Retour>>();
export function retours(c: AmbCrowd): Map<number, Retour> {
  let m = partis.get(c);
  if (!m) partis.set(c, m = new Map());
  return m;
}
/** Une venue en préparation (flaner.ts), sur plusieurs pas : le champ des distances depuis le siège, le choix du passant (i), son chemin. */
export interface Recherche { g: Grille; siege: Assis; phase: 'champ' | 'choix' | 'chemin'; i: number; /** quand elle a commencé : le rythme ne dépend pas de sa durée */ t: number }
/** Qui flâne dans la foule `c` (T412, flaner.ts). */
export interface Flane {
  sieges: readonly Assis[]; t: number; scan: number; depart: number; arrivee: number; graine: number;
  /** fin du séjour de qui est assis */ fin: Map<Assis, number>; /** pas encore repartis à pied */ partants: Set<number>; /** pas avant : qui s'est levé ou a renoncé */ repos: Map<number, number>; /** ont déjà été assis */ anciens: Set<number>; rech: Recherche | null; /** travail de la recherche au dernier pas (allee.ts) */ lu: number; /** sièges sans personne à portée : pas avant */ vides: Map<Assis, number>;
}
export const flanes = new WeakMap<AmbCrowd, Flane>();
/** T441 : la grille des marcheurs de la rue de chaque siège (deux rues peuvent être ouvertes à la fois). */
export const grilleDu = new WeakMap<Assis, Grille>();
/** T441 : le rang i est donné à quelqu'un d'autre. */
export function oublierFlane(c: AmbCrowd, i: number): void {
  const f = flanes.get(c); if (!f) return;
  f.partants.delete(i); f.repos.delete(i); f.anciens.delete(i); if (f.rech?.i === i) f.rech = null;
}
/** La personne i est de nouveau assise, en s : un corps de foule ordinaire, qu'on lève en le touchant. */
export function reasseoir(c: AmbCrowd, i: number, s: Assis): void {
  (c.assis ??= [])[i] = s; c.hx[i] = s.x; c.hy[i] = s.y; c.h[i] = s.h; c.loop[i] = A_IDLE; c.ox[i] = c.oy[i] = 0; c.act[i] = 0; c.out[i] = 0; s.rond.r = JAMBE_R;
  const r = retours(c).get(i);
  if (r) { r.debout = false; r.etat = 0; r.t = 0; r.u = 0; r.siege = s; r.flaneur = false; r.chemin = undefined; }
  // T412 : un promeneur assis ne marche plus sur son segment
  c.amb.kind[i] = 0;
}
/** La personne i se lève : ses jambes ne sont plus devant le siège, et sa place est un peu plus loin, où elle va au pas. Sans effet sur qui est déjà debout. */
export function lever(c: AmbCrowd, i: number): void {
  const s = c.assis?.[i]; if (!s) return;
  c.assis![i] = undefined; c.hx[i] = s.lx; c.hy[i] = s.ly; c.ox[i] = c.oy[i] = 0;
  const m = retours(c), r = m.get(i);
  m.set(i, { propre: r?.propre ?? s, siege: s, debout: true, etat: 0, t: 0, u: 0 });
  // rayon négatif : plus aucun contact ; le rond reste dans les listes et les grilles, à sa place
  s.rond.r = -1;
}
/** Zone fermée : les ronds de jambes reprennent leur taille, plus personne n'est assis. */
export function retirerAssis(c: AmbCrowd, l: readonly Assis[] = c.sieges ?? []): void {
  for (const s of l) s.rond.r = JAMBE_R;
  // T352 : leurs places iront à d'autres gens, personne ne revient s'asseoir
  for (const [i, r] of retours(c)) if (l.includes(r.propre) || l.includes(r.siege)) retours(c).delete(i);
  // les gens assis hors de la zone (margelles des fontaines, T312) le restent
  c.assis?.forEach((s, i) => { if (s && l.includes(s)) c.assis![i] = undefined; });
  if (!c.assis?.some(Boolean)) c.assis = undefined;
  const reste = c.sieges?.filter(s => !l.includes(s)); c.sieges = reste?.length ? reste : undefined;
}
/** Rangs des gens assis qu'un corps de `corps` (joueur, promeneur, voiture) touche. */
export function touches(c: AmbCrowd, corps: readonly Pusher[], out: number[] = []): number[] {
  out.length = 0;
  c.assis?.forEach((s, i) => {
    // écarté de ce monde (`out`, T312) : personne à toucher
    if (!s || c.out[i]) return;
    const jx = s.x + det.cos(s.h) * JAMBE_D, jy = s.y + det.sin(s.h) * JAMBE_D;
    for (const p of corps) if (det.hypot(p.x - jx, p.y - jy) < p.r + JAMBE_R + TOUCHE_J || det.hypot(p.x - s.x, p.y - s.y) < p.r + TOUCHE_B) { out.push(i); return; }
  });
  return out;
}
