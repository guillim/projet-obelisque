// T1228 : les réactions visibles dans les foules (ambiance, concert, assis, enfants des vitrines, passants des lieux). Même cerveau que les
// promeneurs (reactions.ts), sur les seuls gens proches qu'on lui désigne : ceux dessinés en personnages complets et ceux des vitrines.
// Les pieds : ceux qui sont debout et à l'arrêt se tournent (humeur) et font un pas (écart à leur place : stepCrowd les écarte des corps,
// du décor et les ramène). Déterministe, sans rendu, rien n'est alloué dans un pas. Local à chaque téléphone.
import * as det from '../maths';
import { specX, specY, type Crowd } from '../concert';
import { AMB_V, type AmbCrowd } from '../ambiance';
import { humeur } from '../foule-humeur';
import { FOULE } from './temoins';
import { GENS, estEnfant } from './enfants';
import { C_ORDINAIRE, C_PEUREUX } from './memoire';
import * as G from './reaction-genres';
import { bruit, makeReac, makeSujet, nuanceDe, pasReaction, raz, BRUIT_M, EPAULE_M, N_PRESSE, N_TIMIDE, OUBLI_M, O_FACE, O_PAS, O_RIEN,
  type Acteur, type Reac } from './reactions';

const masque = (...g: number[]) => g.reduce((m, x) => m | (1 << x), 0);
/** Genres permis : spectateurs pris par le concert, assis (tête et buste), vitrines (enfants et parents). Debout et passants : tous. */
export const M_SPECTACLE = masque(G.REAC_SURSAUT, G.REAC_RECUL, G.REAC_PROTEGE, G.REAC_COUP_OEIL, G.REAC_EPAULE);
export const M_ASSIS = masque(G.REAC_SURSAUT, G.REAC_RECUL, G.REAC_PAUMES, G.REAC_PROTEGE, G.REAC_PROTESTE, G.REAC_COUP_OEIL, G.REAC_SALUT_TETE);
export const M_VITRINE = masque(G.REAC_SURSAUT, G.REAC_RECUL, G.REAC_FIGE, G.REAC_PROTEGE, G.REAC_COUP_OEIL);
/** Un spectateur sur DISTRAIT regarde autour de lui ; les autres ne sentent qu'un contact. */
export const DISTRAIT = 5;
const PAS_ENFANT = 0.8, T_ENFANT = 0.6, PRES_ADULTE = 0.45;   // m/s, s, m : le pas de l'enfant vers son adulte
const TOURNE_T = 0.1;   // s : durée d'orientation redemandée à chaque pas (foule-humeur.ts)

export interface ReacsFoule {
  /** Une place par personnage complet de la foule, puis une par personne de vitrine. */
  reacs: Reac[];
  /** Qui occupe la place (rang dans la foule, −1 personne). */
  qui: Int32Array;
  nuances: Uint8Array; pas: Uint8Array;
  /** Enfant : s de pas restant vers son adulte, et sa direction. */
  te: Float32Array; ex: Float32Array; ey: Float32Array;
}
export function makeReacsFoule(places: number): ReacsFoule {
  const n = places + GENS.length;
  return { reacs: Array.from({ length: n }, (_, i) => makeReac(FOULE + i)), qui: new Int32Array(n).fill(-1), nuances: new Uint8Array(n), pas: new Uint8Array(n),
    te: new Float32Array(n), ex: new Float32Array(n), ey: new Float32Array(n) };
}
/** Un mètre devant (x, y), vers (ox, oy) : libre ? (ni mur, ni mobilier, ni chaussée) */
export type Libre = (x: number, y: number, ox: number, oy: number) => boolean;

const sujet = makeSujet();
let assis = false, marcheur = false, spectateur = false, vitrine = false;
const distrait = (i: number) => (Math.imul(i + 1, 0x9E3779B1) >>> 16) % DISTRAIT === 0;
function oublier(f: ReacsFoule, k: number): void { raz(f.reacs[k]); f.qui[k] = -1; f.pas[k] = 0; f.te[k] = 0; }

/** La personne de la place k, rang i (−1 : personne) : prépare le sujet du cerveau ; faux si la place est vide. */
function sujetDe(f: ReacsFoule, c: Crowd, k: number, i: number): boolean {
  if (i < 0 || i >= c.n || c.out[i]) { if (f.qui[k] >= 0) oublier(f, k); return false; }
  if (f.qui[k] !== i) { oublier(f, k); f.qui[k] = i; f.nuances[k] = nuanceDe(FOULE + i); }
  const amb = (c as AmbCrowd).amb, debut = c.n0 ?? c.n;
  vitrine = c.vitr !== undefined && i >= c.vitr; assis = c.assis?.[i] !== undefined;
  marcheur = !!amb && amb.kind[i] === 1; spectateur = i < debut;
  sujet.x = specX(c, i); sujet.y = specY(c, i); sujet.h = c.h[i];
  sujet.v = assis ? 0 : marcheur ? (amb!.st[i] === 0 ? amb!.v[i] || AMB_V : 0) : humeur(c).v[i];
  const p = vitrine ? GENS[i - c.vitr!] : undefined;
  sujet.enfant = !!p && estEnfant(p);
  let n = f.nuances[k]; if (spectateur && !distrait(i)) n = N_PRESSE;
  sujet.nuance = n; sujet.caractere = n === N_TIMIDE ? C_PEUREUX : C_ORDINAIRE; sujet.garde = false;
  sujet.masque = vitrine ? M_VITRINE : assis ? M_ASSIS : spectateur ? M_SPECTACLE : 0;
  return true;
}
const rang = (f: ReacsFoule, c: Crowd, pres: ArrayLike<number>, k: number): number => {
  if (k < pres.length) return pres[k];
  if (c.vitr === undefined) return -1;
  const i = c.vitr + k - pres.length;
  return i < c.n ? i : -1;
};

/** Un enfant s'écarte vers l'adulte le plus proche de sa vitrine ; contre lui, à l'opposé de la cause. */
function versAdulte(f: ReacsFoule, c: Crowd, k: number, i: number, vers: number): void {
  const p = GENS[i - c.vitr!]; let mieux = 1e9, x = 0, y = 0;
  for (let j = 0; j < GENS.length; j++) {
    const q = GENS[j]; if (q.v !== p.v || estEnfant(q) || c.out[c.vitr! + j]) continue;
    const dx = specX(c, c.vitr! + j) - sujet.x, dy = specY(c, c.vitr! + j) - sujet.y, d = dx * dx + dy * dy;
    if (d < mieux) { mieux = d; x = dx; y = dy; }
  }
  const d = Math.sqrt(mieux);
  if (mieux < 1e8 && d > PRES_ADULTE) { f.ex[k] = x / d; f.ey[k] = y / d; } else { f.ex[k] = -det.cos(vers); f.ey[k] = -det.sin(vers); }
  f.te[k] = T_ENFANT; f.pas[k] = 0;
}
function tourner(c: Crowd, i: number, cap: number): void { const e = humeur(c); e.hp[i] = cap; e.tp[i] = TOURNE_T; }
function glisser(c: Crowd, i: number, dx: number, dy: number): void { c.ox[i] += dx; c.oy[i] += dy; c.act[i] = 1; }

/** Les pieds et le corps entier : seulement qui est debout et à l'arrêt. */
function pieds(f: ReacsFoule, c: Crowd, k: number, i: number, libre: Libre, dt: number): void {
  if (assis || marcheur) return;
  const r = f.reacs[k];
  if (f.te[k] > 0) {
    if (!f.pas[k]) f.pas[k] = libre(sujet.x, sujet.y, f.ex[k], f.ey[k]) ? 1 : 2;
    if (f.pas[k] === 1) glisser(c, i, f.ex[k] * PAS_ENFANT * dt, f.ey[k] * PAS_ENFANT * dt);
    if ((f.te[k] -= dt) <= 0) f.pas[k] = 0;
    tourner(c, i, r.vers); return;
  }
  if (r.ordre !== O_PAS) f.pas[k] = 0;
  // à la vitrine, le corps n'a pas de pose de réaction : il se tourne tout entier vers la cause
  if (vitrine && r.genre !== G.REAC_RIEN) tourner(c, i, r.vers);
  if (spectateur || r.ordre === O_RIEN || (r.ordre !== O_FACE && r.ordre !== O_PAS)) return;
  tourner(c, i, r.ofh);
  if (r.ordre !== O_PAS) return;
  if (!f.pas[k]) f.pas[k] = libre(sujet.x, sujet.y, r.ox, r.oy) ? 1 : 2;
  if (f.pas[k] === 1) glisser(c, i, r.ox * r.ov * dt, r.oy * r.ov * dt);
}

/** Un pas. `pres` : rangs des gens dessinés en personnages complets (−1 : place vide) ; `tous` : tous les cerveaux, pour le plafond. */
export function pasReactionsFoule(f: ReacsFoule, c: Crowd, pres: ArrayLike<number>, causes: readonly Acteur[], nCauses: number, tous: readonly Reac[], libre: Libre, dt: number): void {
  for (let k = 0; k < f.reacs.length; k++) {
    const i = rang(f, c, pres, k), r = f.reacs[k];
    if (!sujetDe(f, c, k, i)) continue;
    // la cause la plus proche ; un spectateur pris par le concert ne sent que ce qui le touche presque
    let a: Acteur | null = null, mieux = spectateur && !distrait(i) ? EPAULE_M * EPAULE_M : OUBLI_M * OUBLI_M;
    for (let j = 0; j < nCauses; j++) { const q = causes[j], dx = q.x - sujet.x, dy = q.y - sujet.y, d = dx * dx + dy * dy; if (d < mieux) { mieux = d; a = q; } }
    if (!a && r.genre === 0 && r.ordre === O_RIEN && r.suivant === 0 && r.acteur === -99 && r.averti === 0 && f.te[k] <= 0) {
      if (r.reposS > 0) r.reposS -= dt; if (r.reposR > 0) r.reposR -= dt; continue;
    }
    if (a) a.rancune = false;
    const g0 = r.genre, o0 = r.ordre;
    pasReaction(r, tous, sujet, a, dt);
    // un enfant saisi (contact, coup, quelqu'un qui reste planté) va vers son adulte
    if (sujet.enfant && ((r.genre !== g0 && (r.genre === G.REAC_SURSAUT || r.genre === G.REAC_RECUL || r.genre === G.REAC_PROTEGE)) || (r.ordre === O_PAS && o0 !== O_PAS))) versAdulte(f, c, k, i, r.vers);
    pieds(f, c, k, i, libre, dt);
  }
}

/** Un coup vu ou un bruit fort en (x, y) : qui est à portée sursaute ; un spectateur pris par le concert, seulement tout près. */
export function bruitFoule(f: ReacsFoule, c: Crowd, pres: ArrayLike<number>, tous: readonly Reac[], x: number, y: number): void {
  for (let k = 0; k < f.reacs.length; k++) {
    const i = rang(f, c, pres, k); if (!sujetDe(f, c, k, i)) continue;
    const dx = x - sujet.x, dy = y - sujet.y, d2 = dx * dx + dy * dy;
    if (d2 > BRUIT_M * BRUIT_M || (spectateur && !distrait(i) && d2 > 9)) continue;
    const r = f.reacs[k], g0 = r.genre, vers = det.atan2(dy, dx);
    bruit(r, tous, sujet, vers, Math.sqrt(d2));
    if (sujet.enfant && r.genre !== g0) versAdulte(f, c, k, i, vers);
  }
}
/** Change de monde, Noël : tout le monde oublie. */
export function oublierFoule(f: ReacsFoule): void { for (let k = 0; k < f.reacs.length; k++) if (f.qui[k] >= 0) oublier(f, k); }
