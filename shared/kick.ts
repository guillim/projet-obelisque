// Coup de pied (T20) : coup de pied de face, un peu plus long que le coup de poing. Règles partagées par le client (joueur, promeneurs,
// mannequin) et le serveur (joueurs) ; comme le coup de poing, il vaut pour tous et sur tous (même cible, mêmes effets).
// Non violent : la cible recule en titubant, ou tombe assise sur le dos si elle titubait déjà, puis se relève toujours ; aucune blessure.
import { countPunch, floorPed, pickPunchTarget, punchStep, staggerPed, staggerTime, PUNCH_STAGGER, type PunchCount, type PunchTarget } from './punch';
import type { Ped } from './peds';

export const KICK_REACH = 1.6;           // m, d'un centre à l'autre, devant soi (même cône que le coup de poing)
export const KICK_CD = 1.2;              // s entre deux coups de pied du même corps
export const KICK_PUSH = 1.8;            // m de recul quand la cible titube
export const KICK_STEP = 0.5;            // m : l'attaquant fait un pas vers une cible un peu trop loin (jusqu'à KICK_REACH + KICK_STEP)
export const KICK_HOLD = 1.1;            // m : distance d'un centre à l'autre au moment du coup après ce pas (jambe tendue, pied à hauteur de ventre)
export const KICK_IMPACT = 0.3;          // s entre l'appui et le contact (genou levé, puis jambe qui se détend)
export const KICK_LOCK = 0.7;            // s sur une jambe : l'attaquant ne se déplace pas et ne lance pas d'autre geste
export const KICK_STAGGER = staggerTime(KICK_PUSH);   // s de titubement (≈ 1,15 s, même décélération que le coup de poing)
// Côté serveur : marges pour le retard réseau (comme le coup de poing)
export const KICK_REACH_NET = 3.0;
export const KICK_CD_NET = 1.1;
// Côté serveur : la cible est tenue pour « titubante » un peu plus longtemps que dans le jeu (retard des positions relayées)
export const STAG_NET = 0.25;

// Cible la plus proche devant soi, à portée de coup de pied (pas compris si step) ; -1 s'il n'y en a pas.
export const pickKickTarget = (x: number, y: number, h: number, list: readonly PunchTarget[], skip?: (i: number) => boolean, step = true) =>
  pickPunchTarget(x, y, h, list, skip, KICK_REACH + (step ? KICK_STEP : 0));

// Issue d'un coup de pied qui porte : 2 (tombe) si la cible titubait déjà (après un coup de poing ou un coup de pied), sinon il compte dans
// la même série que les coups de poing (le troisième coup en 3 s fait tomber), sinon 1 (titube). t en secondes.
export function countKick(c: PunchCount, staggering: boolean, t: number): 1 | 2 {
  if (staggering) { c.n = 0; return 2; }
  return countPunch(c, t);
}
// Effet d'un coup de pied reçu, quel que soit le corps : k 1 recule de KICK_PUSH en titubant, 2 tombe ; (dx, dy) unitaire, de l'attaquant vers la cible.
export function applyKick(b: Ped, k: 1 | 2, dx: number, dy: number): void { if (k === 2) floorPed(b, dx, dy); else staggerPed(b, dx, dy, KICK_PUSH); }
// Un coup de pied qui porte sur un corps local : compte, puis applique. Le serveur compte lui-même pour les joueurs et relaie k.
export function landKick(b: Ped, dx: number, dy: number, t: number): 1 | 2 { const k = countKick(b.pc, b.stag > 0, t); applyKick(b, k, dx, dy); return k; }

// Position de l'attaquant au moment du coup : il s'avance jusqu'à KICK_HOLD de la cible s'il en est plus loin.
export const kickStep = (ax: number, ay: number, tx: number, ty: number) => punchStep(ax, ay, tx, ty, KICK_HOLD);

// Côté serveur : durée pendant laquelle un joueur frappé est tenu pour titubant (k 1 seulement ; une chute remet à zéro).
export const stagNet = (kick: boolean) => (kick ? KICK_STAGGER : PUNCH_STAGGER) + STAG_NET;
