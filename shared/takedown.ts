// Plaquage (mise au sol) : à très courte portée, l'attaquant saisit la cible et l'accompagne au sol ; elle y reste 3 s puis se relève,
// et reste ensuite 6 s à l'abri des coups de poing et des plaquages. Règles partagées par le client (promeneurs) et le serveur (joueurs).
// Non violent : pas de coup, pas de blessure ; la cible se relève toujours (même relevé qu'après un choc de voiture).
import * as det from './maths';
import { pickPunchTarget, punchable, punchStep, type PunchTarget } from './punch';
export { shielded } from './punch';
import type { Ped } from './peds';
import { DUO_END_MS } from './duo';

export const TAKE_REACH = 1.3;           // m, d'un centre à l'autre, devant soi (même cône que le coup de poing)
export const TAKE_CD = 5;                // s entre deux plaquages du même joueur
export const TAKE_DOWN = 3;              // s au sol (le câlin, lui, engourdit 5 s debout)
export const TAKE_IMMUNE = 1;            // s d'immunité (coup de poing et plaquage) une fois relevé (choix du propriétaire, 17 déc. : 1 s)
export const TAKE_RISE = 1;              // s : durée du relevé, comptée avant l'immunité
// Redressement après toute chute (choc, coup, plaquage) : tilt de π/2 à 0 en TAKE_RISE, au rythme du clip de relevé du client (B15)
export const RISE_RATE = Math.PI / 2 / TAKE_RISE;
export const TAKE_GRAB = 0.35;           // s entre l'appui et la saisie (l'attaquant se fend vers la cible)
export const TAKE_HOLD = 0.72;           // m : distance de saisie (mains au contact), l'attaquant s'avance jusque-là s'il est plus loin
export const TAKE_LOCK = 1.9;            // s pendant lesquels l'attaquant ne contrôle plus son personnage (il se relève avant la cible)
// Côté serveur : marges pour le retard réseau ; immunité comptée dès le plaquage (chute + sol + relevé + immunité, un peu moins pour la gigue)
export const TAKE_REACH_NET = 2.2;
export const TAKE_CD_NET = 4.6;
export const TAKE_SAFE_NET = TAKE_DOWN + TAKE_RISE + TAKE_IMMUNE;

// Peut être plaqué : mêmes conditions qu'un coup de poing (debout, pas protégé), quel que soit le corps.
export const takeable = (b: Ped) => !b.enf && punchable(b);   // T482 : jamais un enfant

// Cible la plus proche devant soi à portée de plaquage ; -1 s'il n'y en a pas.
export const pickTakeTarget = (x: number, y: number, h: number, list: readonly PunchTarget[], skip?: (i: number) => boolean) => pickPunchTarget(x, y, h, list, skip, TAKE_REACH);

// Vérification côté serveur (et tests) : délai de l'attaquant, immunité et portée de la cible ; t en secondes.
export interface TakeActor { x: number; y: number; takeCd: number; safe: number }
export function takeAllowed(a: TakeActor, b: TakeActor, t: number, reach = TAKE_REACH_NET): boolean {
  return t >= a.takeCd && t >= b.safe && det.hypot(b.x - a.x, b.y - a.y) <= reach;
}
// Le serveur enregistre le plaquage : délai pour l'attaquant, immunité (comptée dès la saisie) pour la cible.
// Le délai de l'attaquant compte depuis la fin de la prise (B131) : le serveur ne voit que la saisie, il ajoute la prise la plus courte
// (sans étranglement, TAKE_HOLD_NET) ; avec étranglement la prise dure plus, le serveur reste alors plus large que le jeu.
export const TAKE_HOLD_NET = DUO_END_MS / 1000;
export function recordTake(a: TakeActor, b: TakeActor, t: number): void { a.takeCd = t + TAKE_HOLD_NET + TAKE_CD_NET; b.safe = t + TAKE_SAFE_NET; }
// Fin de la prise pour l'auteur, quel que soit le corps : il reprend la main, et TAKE_CD compte à partir de là (B131 : avant, le délai partait
// de la saisie et finissait avant la prise, 5,27 s sans étranglement ; il ne se sentait jamais).
// Une voiture a cassé la prise avant sa fin (le jeu le dit au serveur) : le délai de l'auteur compte depuis là, jamais plus tard qu'avant.
export function recordHoldEnd(a: TakeActor, t: number): void { a.takeCd = Math.min(a.takeCd, t + TAKE_CD_NET); }
export function endTake(a: Ped): void { a.duo = 0; a.lock = 0; a.tcd = TAKE_CD; }

// Position de l'attaquant au moment de la saisie : il s'avance jusqu'à TAKE_HOLD de la cible s'il en est plus loin.
export const grabPoint = (ax: number, ay: number, tx: number, ty: number) => punchStep(ax, ay, tx, ty, TAKE_HOLD);

// La cible se fige, tournée vers l'attaquant en (ax, ay), le temps de la saisie (titubement sans vitesse).
export function holdForGrab(b: Ped, ax: number, ay: number): void { b.st.vx = b.st.vy = 0; b.st.h = det.atan2(ay - b.st.y, ax - b.st.x); b.stag = TAKE_GRAB + 0.05; b.wait = Math.max(b.wait, 0.5); b.lock = 0; b.lg.dur = 0; }

// La cible (n'importe quel corps), tournée vers l'attaquant, part en arrière (direction (dx, dy), unitaire, de l'attaquant vers elle) et tombe sur le dos :
// petite glissade, puis TAKE_DOWN s au sol ; stepKnocked (peds.ts) déclenche l'immunité quand elle se relève.
export function takeDownPed(p: Ped, dx: number, dy: number): void {
  p.st.vx = dx * 0.9; p.st.vy = dy * 0.9; p.vz = 0; p.z = 0; p.down = TAKE_DOWN; p.spin = det.atan2(-dy, -dx); p.st.h = p.spin; p.av = 0;
  p.stag = 0; p.wait = 0; p.tk = 1; p.pc.n = 0; p.lock = 0; p.lg.dur = 0;
}
