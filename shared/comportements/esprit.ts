// Décisions des personnages non joueurs (promeneurs) : mêmes gestes que le joueur (câlin, coup de poing, coup de pied, plaquage),
// mêmes règles et mêmes effets (voir punch.ts, kick.ts, takedown.ts). Ici seulement : qui fait quoi, à qui et quand. Déterministe (tirages
// pseudo-aléatoires propres à chaque esprit), sans rendu ; le jeu exécute les gestes avec les fonctions communes.
//
// Comportement : surtout en réaction.
//  - frappé (poing ou pied) : rend parfois le coup (1 ou 2 coups de poing, ou un coup de pied), sinon s'enfuit, ou ne fait rien ;
//  - plaqué ou mis au sol : une fois relevé, se venge parfois (coup de poing, coup de pied ou plaquage), sinon s'éloigne en marchant ;
//  - câliné : rend souvent le câlin quand sa léthargie se termine ;
//  - en groupe (2 ou 3 qui marchent ensemble) : si l'un est frappé ou plaqué, les autres peuvent riposter avec lui (3 au plus) ;
//  - rarement, de lui-même : câline un voisin (ou le joueur). Jamais d'attaque d'un joueur sans provocation (propriétaire, 17 déc.) ;
//    entre deux passants, de rares bagarres sans provocation (propriétaire, 25 déc., rixe.ts).
// Limites pour que le jeu reste agréable : au moins NPC_CD s entre deux initiatives d'un même personnage ; jamais deux inconnus à la fois
// sur la même cible (un groupe provoqué : trois au plus) ; il s'approche à portée avant d'agir et abandonne si la cible s'éloigne ou tarde.
// T59c : l'esprit (modes, poursuite, pas de décision) ; les réactions à un geste sont dans riposte.ts, la riposte du groupe
// dans riposte-groupe.ts, les initiatives spontanées dans spontane.ts, l'ami dans ami.ts ; npc.ts réunit le tout sous ses noms d'avant.
import * as det from '../maths';
import { HUG_GESTURE_S, HUG_PART_S } from '../hug';
import { PUNCH_CD, PUNCH_REACH, PUNCH_STEP } from '../punch';
import { TAKE_REACH } from '../takedown';
import { KICK_REACH, KICK_STEP } from '../kick';
import type { Ped } from '../peds';
import { makePersonne, oublier, type Personne } from './memoire';
import type { Bagarre } from './bagarre';

export const A_NONE = 0, A_PUNCH = 1, A_TAKE = 2, A_HUG = 3, A_KICK = 4;
export const M_IDLE = 0, M_CHASE = 1, M_FLEE = 2, M_LATER = 3, M_HOLD = 4;
export const RATE_CD = 1.5;              // s : après un coup dans le vide, un bagarreur en poursuite réessaie
export const NPC_CD = 10;                // s : délai minimal entre deux initiatives d'un même personnage
export const NPC_CD_RND = 6;             // s : plus un tirage entre 0 et cette valeur
export const NPC_CHASE_T = 5;            // s pour rejoindre la cible, après quoi il abandonne
export const NPC_GIVEUP = 9;             // m : la cible est trop loin, il abandonne
export const NPC_RUN = 2.6;              // m/s pour rejoindre une cible (petit trot)
export const NPC_WALK = 1.4;             // m/s pour rejoindre quelqu'un à câliner, ou s'éloigner calmement
export const NPC_FLEE = 3.6;             // m/s en fuite
export const NPC_FLEE_T = 2.6;           // s de fuite
export const NPC_LATER_T = 12;           // s au plus d'attente d'une action différée (relevé, fin de léthargie)
export const HUG_REACH = 1.2;            // m : distance du câlin (le joueur câline jusqu'à 2,3 m, le personnage s'approche davantage)


// mode : M_IDLE, M_CHASE (va vers la cible puis agit), M_FLEE (s'éloigne de (fx, fy) direction), M_LATER (agira une fois debout et libre),
// M_HOLD (reste sur place le temps du geste) ; act : A_* ; to : clé de la cible (choisie par le jeu) ; t : minuteur du mode (s) ;
// n : coups restants à rendre ; cd : s avant la prochaine initiative ; speed : allure du mode ; r : état du tirage pseudo-aléatoire.
// g : groupe (le même pour qui marche ensemble, -1 seul).
// Ami (T22, voir friend.ts) : fr s d'amitié restantes (0 : pas ami), fl clé de celui qu'il suit, fw s passées à l'attendre (en voiture),
// fs place autour de lui (0, 1, 2), dcd s avant de pouvoir de nouveau le défendre.
// T314 (caractere.ts) : pers la fiche de la personne (caractère, souvenirs) ; pours s de poursuite restantes d'un bagarreur ; rend clé de
// celui à qui il rend un coup (ce n'est pas une agression) ; tir s depuis son geste pendant lesquelles ses alliés attendent ; dit émoji à
// montrer (-1 aucun) ; regard s à regarder `vers` ; evite s avant de rechoisir son cap de fuite ; bx, by, bt : poursuite bloquée.
// Bagarre à plusieurs (T400, bagarre.ts) : bg celle où il est, coups qui lui restent, place son angle sur le cercle, attend s depuis son
// dernier coup, pret en position de frapper ; bx0, by0 sa position au dernier pas.
export interface Mind { bg: Bagarre | null; coups: number; place: number; sx: number; sy: number; cx: number; cy: number; coince: number; attend: number; pret: boolean; vu: boolean; bx0: number; by0: number; pers: Personne; pours: number; rend: number; tir: number; dit: number; regard: number; vers: number; evite: number; bx: number; by: number; bt: number; mode: number; act: number; to: number; t: number; n: number; cd: number; fx: number; fy: number; speed: number; r: number; calm: boolean; g: number; fr: number; fl: number; fw: number; fs: number; dcd: number }
export const PERSONNE_RIEN = -9;         // aucune clé (celle d'un corps sans identité ici, jeu/coups.ts NOBODY)
export const ECART_COUPS = 1.2;          // s : deux alliés ne frappent pas la même cible plus rapprochés que cela
export function makeMind(seed: number, calm = false, g = -1): Mind { return { bg: null, coups: 0, place: NaN, sx: NaN, sy: NaN, cx: NaN, cy: NaN, coince: 0, attend: 0, pret: false, vu: false, bx0: NaN, by0: NaN, mode: M_IDLE, act: A_NONE, to: 0, t: 0, n: 0, cd: 0, fx: 0, fy: 0, speed: 0, r: (seed * 2654435761) >>> 0 || 1, calm, g, fr: 0, fl: 0, fw: 0, fs: 0, dcd: 0, pers: makePersonne(), pours: 0, rend: PERSONNE_RIEN, tir: 0, dit: -1, regard: 0, vers: PERSONNE_RIEN, evite: 0, bx: 0, by: 0, bt: 0 }; }
export function makeMinds(n: number, seed = 31): Mind[] { return Array.from({ length: n }, (_, i) => makeMind(seed * 977 + i * 7919 + 1)); }
export function rand(m: { r: number }): number { m.r = (m.r * 1664525 + 1013904223) >>> 0; return m.r / 4294967296; }

export const GROUP_MAX = 3;              // au plus trois d'un même groupe sur une même cible
export const FRIEND_GANG = 1;            // au plus un ami d'une même personne sur un même agresseur : avec la personne défendue, jamais plus de deux contre un (revue T22)
const hostile = (act: number) => act === A_PUNCH || act === A_TAKE || act === A_KICK;
const attacking = (m: Mind, to: number) => m.to === to && hostile(m.act) && (m.mode === M_CHASE || m.mode === M_LATER || m.mode === M_HOLD);
// Alliés : même groupe, ou amis de la même personne (T22)
const allies = (a: Mind, b: Mind) => (a.g >= 0 && a.g === b.g) || (a.fr > 0 && b.fr > 0 && a.fl === b.fl);
// La cible `to` est-elle déjà prise ? Un inconnu (ni du groupe de `self`, ni ami de la même personne) l'attaque déjà, ou GROUP_MAX membres
// du groupe (FRIEND_GANG amis) le font. Une personne seule n'est donc jamais attaquée par deux inconnus à la fois ; un groupe provoqué peut
// riposter ensemble, à trois au plus ; un seul ami d'une personne la défend contre un même agresseur (elle compte pour le second).
export function attacked(minds: readonly Mind[], to: number, self: Mind | null): boolean {
  let n = 0;
  for (const m of minds) {
    if (m === self || !attacking(m, to)) continue;
    if (!self || !allies(m, self)) return true;
    n++;
  }
  return n >= (self && self.fr > 0 ? FRIEND_GANG : GROUP_MAX);                   // self serait le quatrième du groupe (le deuxième ami)
}
export function chase(m: Mind, act: number, to: number, n = 1): void { if (hostile(act)) m.rend = to; m.mode = M_CHASE; m.act = act; m.to = to; m.t = NPC_CHASE_T; m.n = n; m.speed = act === A_HUG ? NPC_WALK : NPC_RUN; }
export function later(m: Mind, act: number, to: number): void { if (hostile(act)) m.rend = to; m.mode = M_LATER; m.act = act; m.to = to; m.t = NPC_LATER_T; m.n = 1; }
export function flee(m: Mind, dx: number, dy: number, speed = NPC_FLEE, t = NPC_FLEE_T): void { const d = det.hypot(dx, dy) || 1; m.mode = M_FLEE; m.act = A_NONE; m.fx = dx / d; m.fy = dy / d; m.t = t; m.speed = speed; }
export function rest(m: Mind): void { m.mode = M_IDLE; m.act = A_NONE; m.t = 0; m.n = 0; }

// T56b : qui fuit en courant ou poursuit pour frapper franchit ce qui l'arrête ; qui s'éloigne calmement ou va câliner, non
export const grimpant = (m: Mind) => (m.mode === M_FLEE && m.speed >= NPC_FLEE) || (m.mode === M_CHASE && hostile(m.act));

// --- Pas de décision ---
export const NPC_GO = { dx: 0, dy: 0, speed: 0 };
export const NPC_NOTHING = 0, NPC_STEER = 1, NPC_FIRE = 2, NPC_STAND = 3;
// self : son corps ; ready : debout et libre (ni au sol, ni titubant, ni engourdi) ; tgt : position de la cible, ok : la cible peut recevoir le geste
// (null si elle a disparu). Renvoie NPC_STEER (aller selon NPC_GO), NPC_FIRE (lancer le geste m.act sur m.to maintenant), NPC_STAND (rester sur place)
// ou NPC_NOTHING (promenade normale).
export function stepMind(m: Mind, minds: readonly Mind[], self: Ped, ready: boolean, tgt: { x: number; y: number; ok: boolean } | null, dt: number): number {
  if (m.cd > 0) m.cd = Math.max(0, m.cd - dt);
  if (m.tir > 0) m.tir = Math.max(0, m.tir - dt);
  if (m.mode === M_IDLE) return NPC_NOTHING;
  m.t -= dt;
  if (m.mode === M_HOLD) {
    if (m.t > 0) return NPC_STAND;
    if (m.n < 0) { m.n = -m.n; m.mode = M_CHASE; m.t = NPC_CHASE_T; } else { rest(m); return NPC_NOTHING; }
  }
  if (m.mode === M_LATER) {
    if (!ready) { if (m.t <= 0) rest(m); return NPC_NOTHING; }
    if (m.act === A_NONE) { flee(m, m.fx, m.fy, NPC_WALK, 3.5); return NPC_NOTHING; }   // s'éloigne calmement
    if (m.act !== A_HUG && attacked(minds, m.to, m)) { rest(m); return NPC_NOTHING; }
    m.mode = M_CHASE; m.t = NPC_CHASE_T; m.speed = m.act === A_HUG ? NPC_WALK : NPC_RUN;
  }
  if (m.mode === M_FLEE) {
    if (!ready) { m.t += dt; return NPC_NOTHING; }                                // titube encore : il fuira ensuite
    if (m.t <= 0) { rest(m); return NPC_NOTHING; }
    NPC_GO.dx = m.fx; NPC_GO.dy = m.fy; NPC_GO.speed = m.speed; return NPC_STEER;
  }
  // M_CHASE
  if (!ready) return NPC_NOTHING;                                                  // titube ou au sol : il reprendra après
  const dx = tgt ? tgt.x - self.st.x : 0, dy = tgt ? tgt.y - self.st.y : 0, d = det.hypot(dx, dy);
  if (m.pours > 0) m.t = m.pours;                                                  // bagarreur : sa poursuite a son propre temps (caractere.ts)
  if (!tgt || m.t <= 0 || d > (m.pours > 0 ? Infinity : NPC_GIVEUP)) { rest(m); m.cd = Math.max(m.cd, NPC_CD * 0.5); return NPC_NOTHING; }
  // Un ami qui défend (T22) frappe dès la portée du joueur, pas vers la cible compris (actor.ts), et ne ralentit pas à l'approche :
  // il se met en mouvement 0,25 s après le coup, comme quelqu’un qui accourt, au lieu de marcher le dernier mètre
  const guard = (m.fr > 0 || m.pours > 0) && hostile(m.act);
  const reach = m.act === A_PUNCH ? (guard ? PUNCH_REACH + PUNCH_STEP * 0.9 : PUNCH_REACH * 0.85) : m.act === A_KICK ? (guard ? KICK_REACH + KICK_STEP * 0.9 : KICK_REACH * 0.85) : m.act === A_TAKE ? (guard ? TAKE_REACH : TAKE_REACH * 0.8) : HUG_REACH;
  if (d <= reach) {
    if (!tgt.ok) return NPC_STAND;                                                 // la cible est protégée ou au sol : il attend à côté
    if (m.pours > 0 && (m.cd > 0 || minds.some(o => o !== m && o.tir > 0 && o.to === m.to))) return NPC_STAND;   // coups espacés
    return NPC_FIRE;
  }
  NPC_GO.dx = dx / d; NPC_GO.dy = dy / d; NPC_GO.speed = d < 2.5 && !guard ? Math.min(m.speed, NPC_WALK) : m.speed; return NPC_STEER;
}
// Le geste vient d'être lancé : délai avant la prochaine initiative, puis un second coup éventuel ou une courte pause sur place.
export function mindFired(m: Mind): void {
  m.tir = ECART_COUPS;
  // bagarreur : tant que le coup n'a pas porté (caractere.ts coupPorte), il reprend la poursuite ; contre un autre joueur, le geste règle tout
  if (m.pours > 0) {
    if (m.to <= -100) { oublier(m.pers, m.to); m.pours = 0; }
    else { m.cd = RATE_CD; m.mode = M_HOLD; m.t = 0.9; m.n = -1; return; }
  }
  m.cd = NPC_CD + rand(m) * NPC_CD_RND;
  if (m.act === A_PUNCH && m.n > 1) { m.n--; m.mode = M_HOLD; m.t = PUNCH_CD + 0.1; m.n = -m.n; return; }   // second coup après le délai
  const hold = m.act === A_TAKE ? 1.9 : m.act === A_HUG ? HUG_GESTURE_S + HUG_PART_S : m.act === A_KICK ? 0.9 : 0.6;
  rest(m); m.mode = M_HOLD; m.t = hold;
}
