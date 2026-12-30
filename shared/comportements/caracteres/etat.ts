// État et outils communs des personnages (T856a). Ce que le rendu lit : `geste` et son âge `tg`, `phrase` et son âge `tp`,
// `face` (cap voulu), `temps` (cran de mémoire, 0 à 3). Le reste sert aux conduites. Déterministe, sans rendu ni allocation par pas.
import * as det from '../../maths';
import type { Ped } from '../../peds';
import type { Flock } from '../../pigeons';
import type { Siege } from '../../siege';
import { auDepart, type Poste, POSTES, RANGS } from './postes';
import { G } from './textes';

export const CALME = 120;                // s : sans nouveau cran pendant ce temps, il a tout oublié
export const REPLIQUE = 8;               // s au moins entre deux phrases du même personnage (une réponse à un geste : repondre)
export const REDITE = 60;                // s avant qu'il puisse redire sa dernière phrase
export const PARLE = 3;                  // s : durée d'une bulle ; un seul d'entre eux parle à la fois
export const AUDIBLE = 12;               // m : il ne parle qu'à un joueur plus proche
export const LOIN = 30, LOIN_OUT = 32;   // m : au-delà, il tient son poste et rien d'autre n'est calculé ; marge pour ne pas osciller
export const PRES = 6, PRES_OUT = 10;    // m : le joueur arrive en deçà du premier, est reparti au-delà du second
export const TAIRE = 10;                 // m : autour de celui qui parle, les promeneurs gardent leurs émoticônes
export const PAS = 1.3;                  // m/s : son allure

/** Ce que le joueur conduit ou chevauche. */
export const V_PIED = 0, V_VOITURE = 1, V_COURSE = 2, V_MOTO = 3, V_TROTT = 4;
/** Ce que le joueur a sous les pieds ou les roues (sol.ts). */
export const SOL_AUTRE = 0, SOL_CHAUSSEE = 1, SOL_TROTTOIR = 2, SOL_BANDES = 3;
/** Tout ce qu'une conduite peut lire du jeu, rempli à un seul endroit (client/src/jeu/caracteres-pas.ts). */
export interface Entree {
  /** Le joueur, ou sa voiture : position, cap, vitesse (m/s). */ x: number; y: number; h: number; v: number;
  /** V_PIED… ; un cycle, une trottinette ou un scooter : V_TROTT. */ vehicule: number;
  /** Rang de sa voiture dans la flotte, -1 à pied. */ voiture: number;
  /** Chocs reçus par cette voiture (dommages.ts), 0 : intacte. */ chocs: number;
  /** Émoticône faite depuis le pas d'avant (E_HELLO…), sinon -1. */ emote: number;
  /** Coups de klaxon donnés depuis le pas d'avant. */ klaxon: number;
  /** Chocs reçus par la voiture garée du taxi (TAXI_GAREE), et si elle est à sa place. */ taxiChocs: number; taxiLa: boolean;
  /** La caméra : où elle est, et sa direction au sol (non normée ; courte quand elle plonge). */ cx: number; cy: number; cdx: number; cdy: number;
  /** L'image vient de sauter (téléportation, derrière un écran noir) : personne n'a vu ce qu'il y avait, les places se refont d'un coup. */ coupe: boolean;
  /** Le siège où le joueur est assis (siege.ts), null : debout. */ siege: Siege | null;
  /** La batte est dans sa main. */ batte: boolean;
  /** À pied, il court (plus de COURSE, caractere.ts). */ court: boolean;
  /** Sur un vélo (les autres deux-roues sont aussi V_TROTT). */ cycle: boolean;
  /** SOL_AUTRE, SOL_CHAUSSEE, SOL_TROTTOIR ou SOL_BANDES (un passage piéton peint). */ sol: number;
  /** Les volées de pigeons de ce téléphone (pigeons.ts) : envols, coupable ; `suivre` en fait venir une. */ vols: readonly Flock[];
}
export const entreeVide = (): Entree => ({ x: 1e6, y: 1e6, h: 0, v: 0, vehicule: V_PIED, voiture: -1, chocs: 0, emote: -1, klaxon: 0, taxiChocs: 0, taxiLa: true, cx: 1e6, cy: 1e6, cdx: 1, cdy: 0, coupe: false, siege: null, batte: false, court: false, cycle: false, sol: SOL_AUTRE, vols: [] });

export interface Caractere {
  /** SERVEUR… (postes.ts), et son poste. */ readonly qui: number; readonly poste: Poste;
  /** Le promeneur qui le joue, -1 : aucun (places.ts), il n'est nulle part mais garde sa mémoire. */ rang: number;
  /** Allure en chemin (m/s), à sa conduite de la changer. */ allure: number;
  /** Geste en cours (G) et son âge (s). */ geste: number; tg: number;
  /** Phrase affichée (P), -1 : il se tait ; son âge (s). */ phrase: number; tp: number;
  /** Cap voulu ; `pivot` : vitesse de rotation permise (rad/s). */ face: number; pivot: number;
  /** Cran de mémoire, 0 à 3, et l'heure (s, `Caracteres.t`) du dernier. */ temps: number; date: number;
  /** Où il se tient (son poste, sauf si sa conduite l'envoie ailleurs) ; en chemin. */ bx: number; by: number; marche: boolean;
  /** Le joueur est près (PRES, PRES_OUT), et vient d'arriver à ce pas. */ pres: boolean; arrive: boolean;
  /** Au-delà de LOIN : rien n'est calculé. */ loin: boolean;
  /** Quand il a perdu sa place (s). */ quitte: number;
  /** Il sort de terre : 0 dessous, 1 debout, lu par le rendu (places.ts : paru en vue, loin, dans une zone). */ paru: number;
  /** Son poste existe : sur la place toujours, dans une zone tant qu'elle est ouverte. */ ouvert: boolean;
  /** À la conduite : étape (0 : apaisé), temps passé dans l'étape (s), compteur ; remis à zéro par un câlin. */ e: number; te: number; n: number;
  /** Taxi et voiturier (leurs fichiers) : sous-compteur et cas ; taxi : note (nombre de chocs, jamais oubliée), chocs déjà comptés, coups de
   *  klaxon sonnés depuis le début et restant à sonner, lumineux rouge (lire `feuRouge`, taxi.ts) ; voiturier : la voiture jugée. */
  k: number; cas: number; note: number; vu: number; klaxons: number; reste: number; rouge: boolean; ax: number; ay: number; ah: number;
  /** Sur son vélo (velo.ts) : SANS_VELO, EN_SELLE ou POUSSE. */ velo: number;
  /** S'asseoir (assis.ts) : le siège, s'il veut y être, et la part assise, 0 à 1, que lit le dessin. */ siege: Siege | null; veutAssis: boolean; assis: number;
  /** Interne : phrase d'avant et son heure ; ce qui l'a pris ; réaction en cours (s) ; bloqué depuis (s) ; détour en cours (s), son essai et sa direction ; hasard. */
  derniere: number; dite: number; pris: number; reac: number; bloque: number; secours: number; essais: number; dcx: number; dcy: number; r: number;
  /** Dans une zone : points à rejoindre (x, y, x, y…) avant (vx, vy), et le prochain (detour.ts). */ via: number[]; vi: number; vx: number; vy: number;
}
export interface Caracteres {
  /** Horloge (s). */ t: number; c: Caractere[];
  /** Qui parle (SERVEUR…), -1 : personne. */ parleur: number;
  /** Pas depuis le dernier examen des places (places.ts). */ examen: number;
  /** Les places peuvent changer de main : plus de six personnages, ou l'un d'eux dans une zone. */ readonly tourne: boolean;
}
/** Conduite d'un personnage : appelée à chaque pas où il est debout, libre, à sa place et à moins de 30 m du joueur. */
export type Conduite = (s: Caracteres, c: Caractere, p: Ped, e: Entree, dt: number, /** Tous les promeneurs : qui est sur son chemin (cycliste). */ tous: readonly Ped[]) => void;

export const makeCaracteres = (postes: readonly Poste[] = POSTES): Caracteres => { const depart = auDepart(postes); return { t: 0, parleur: -1, examen: 0, tourne: postes.length > RANGS.length || postes.some(q => q.lieu !== undefined), c: postes.map((q, qui) => ({
  qui, poste: q, rang: RANGS[depart.indexOf(qui)] ?? -1, allure: PAS, quitte: 0, geste: G.REPOS, tg: 0, phrase: -1, tp: 0, face: q.h, pivot: 5, temps: 0, date: -1e9, bx: q.x, by: q.y, marche: false,
  pres: false, arrive: false, loin: true, e: 0, te: 1e3, n: 0, derniere: -1, dite: -1e9, pris: 0, reac: 0, bloque: 0, secours: 0, essais: 0, dcx: 0, dcy: 0, r: 8560 + qui,
  paru: 1, ouvert: q.lieu === undefined, velo: 0, siege: null, veutAssis: false, assis: 0, via: [], vi: 0, vx: 0, vy: 0,
  k: 0, cas: 0, note: 0, vu: 0, klaxons: 0, reste: 0, rouge: false, ax: q.x, ay: q.y, ah: 0 })) }; };

export const alea = (c: Caractere): number => { c.r = (Math.imul(c.r, 1664525) + 1013904223) >>> 0; return c.r / 4294967296; };
/** Fait ce geste ; déjà en cours, il continue. */
export function geste(c: Caractere, g: number): void { if (c.geste !== g) { c.geste = g; c.tg = 0; } }
/** Passe à l'étape `e` de sa conduite. */
export function etape(c: Caractere, e: number): void { c.e = e; c.te = 0; }
/** Dit la phrase `id` si les règles le permettent (8 s, la dernière pas redite avant 60 s, un seul parleur, joueur à portée). */
export function dire(s: Caracteres, c: Caractere, id: number, p: Ped, e: Entree, attente = REPLIQUE): boolean {
  if (!peutDire(s, c, p, e, attente) || (c.derniere === id && s.t - c.dite < REDITE)) return false;
  c.phrase = c.derniere = id; c.tp = 0; c.dite = s.t; s.parleur = c.qui; return true;
}
/** Réponse à un geste du joueur (👋, klaxon, coup sur la voiture) : elle n'attend que la fin de la bulle en cours. */
export const repondre = (s: Caracteres, c: Caractere, id: number, p: Ped, e: Entree): boolean => dire(s, c, id, p, e, 0);
/** A-t-il parlé depuis `age` secondes (ce pas compris) ? */
export const aParle = (s: Caracteres, c: Caractere, age: number): boolean => c.dite > s.t - age - 0.001;
/** Une phrase, n'importe laquelle, passerait-elle maintenant ? Une conduite attend ce moment pour monter d'un cran. */
export const peutDire = (s: Caracteres, c: Caractere, p: Ped, e: Entree, attente = REPLIQUE): boolean =>
  s.parleur < 0 && s.t - c.dite >= attente && det.hypot(e.x - p.st.x, e.y - p.st.y) <= AUDIBLE;
/** Monte d'un cran (3 au plus) et date la mémoire. */
export function cran(s: Caracteres, c: Caractere): void { c.temps = Math.min(3, c.temps + 1); c.date = s.t; }
export function oublier(c: Caractere): void { c.temps = 0; c.date = -1e9; }
/** Cap vers un point ; `dos` : lui tourne le dos. */
export const cap = (p: Ped, x: number, y: number): number => det.atan2(y - p.st.y, x - p.st.x);
export const dos = (p: Ped, x: number, y: number): number => det.atan2(p.st.y - y, p.st.x - x);
export const ecart = (a: number, b: number): number => { const d = a - b; return Math.abs(det.atan2(det.sin(d), det.cos(d))); };
/** Est-il tourné comme il le veut ? Il s'arrête et se tourne avant d'agir. */
export const tourne = (c: Caractere, p: Ped): boolean => ecart(p.st.h, c.face) < 0.2;
/** Va se tenir là (en ligne droite) ; `chezLui` : retourne à son poste. */
export function va(c: Caractere, x: number, y: number): void { c.bx = x; c.by = y; }
export function chezLui(c: Caractere): void { c.bx = c.poste.x; c.by = c.poste.y; }
/** Promeneurs près de celui qui parle : ils gardent leurs émoticônes. */
export function faitTaire(s: Caracteres, peds: readonly Ped[], x: number, y: number): boolean {
  if (s.parleur < 0) return false;
  const q = peds[s.c[s.parleur].rang].st; return det.hypot(q.x - x, q.y - y) < TAIRE;
}
