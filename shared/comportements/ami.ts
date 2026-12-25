// Un câlin fait un ami (T22) : la personne câlinée (un promeneur) suit celui qui l'a câlinée pendant 2 minutes, des cœurs
// au-dessus de la tête, et le défend : si quelqu'un le frappe (poing, pied) ou le plaque, elle s'en prend à l'agresseur avec les mêmes
// gestes et les mêmes règles que tout le monde (délais, portée, pas vers la cible ; voir actor.ts, npc.ts). Puis elle retourne à sa vie.
// Limites : 3 amis au plus par personne (un quatrième câlin remplace celui à qui il reste le moins de temps) ; un seul ami sur un même
// agresseur (FRIEND_GANG, npc.ts : avec la personne défendue, jamais plus de deux contre un) ; une défense toutes les FRIEND_DCD s au plus par ami.
// Ils défendent seulement une victime : si la personne suivie a frappé l'agresseur (ou quelqu'un de son groupe) dans les FRIEND_PROVOKED s
// précédentes, ils ne s'en mêlent pas (pas d'amis pour brutaliser les autres). Les amis ne montent pas en voiture : ils attendent
// sur place et abandonnent au bout de FRIEND_WAIT s. Frappé ou plaqué par celui qu'il suit, l'ami le quitte.
// Déterministe, sans rendu : le jeu fournit la position de celui qui est suivi et exécute les gestes.
import { quitter } from './bagarre';
import * as det from '../maths';
import { A_KICK, A_PUNCH, A_TAKE, attacked, chase, M_CHASE, M_HOLD, M_LATER, rand, type Mind } from './esprit';
import { zoneAt } from '../peds';
import { CUBE, CUBE_DEMI, cubePose, ESC_DEMI, hauteurCube } from '../cube';

export const FRIEND_T = 120;             // s d'amitié (2 minutes) ; un nouveau câlin du même la relance
export const FRIEND_MAX = 3;             // amis au plus par personne
export const FRIEND_WAIT = 20;           // s d'attente pendant que la personne suivie est en voiture, puis il abandonne
export const FRIEND_FAR = 60;            // m : la personne suivie est trop loin (repartie en voiture, réapparue ailleurs), il abandonne
export const FRIEND_DCD = 3;             // s au moins entre deux défenses d'un même ami
export const FRIEND_REACT = 0.25;        // s de réaction avant de foncer sur l'agresseur (puis course, frappe dès la portée avec le pas : voir stepMind)
export const FRIEND_PROVOKED = 8;        // s : la personne suivie a frappé l'agresseur (ou son groupe) depuis moins longtemps : ses amis ne s'en mêlent pas
export const FRIEND_RUN = 4.6;           // m/s pour rejoindre l'agresseur (course)
export const FRIEND_DIST = 1.7;          // m : place derrière la personne suivie (espacement naturel)
export const FRIEND_NEAR = 1.15;         // m : plus près, il s'écarte (ne la pousse pas)
export const FRIEND_IDLE = 2.8;          // m : la personne suivie est arrêtée et lui à moins de cette distance : il reste sur place, tourné vers elle
export const FRIEND_COURSE = 6.4;        // m/s au plus tant que la personne suivie court (6,2 m/s) ou moins
export const FRIEND_TOP = 10.6;          // m/s au plus pour la rattraper quand elle sprinte (10 m/s, shared/sprint.ts) : sans cela il était semé, et ne la défendait plus
// Places autour de la personne suivie, par rapport à son cap : derrière à gauche, derrière à droite, derrière
const SLOT_A = [Math.PI - 0.75, Math.PI + 0.75, Math.PI];
const hostile = (a: number) => a === A_PUNCH || a === A_KICK || a === A_TAKE;

export const friendOf = (m: Mind, lead: number) => m.fr > 0 && m.fl === lead;
export function friendsOf(minds: readonly Mind[], lead: number): number { let n = 0; for (const m of minds) if (friendOf(m, lead)) n++; return n; }
export function unfriend(m: Mind): void { m.fr = 0; m.fw = 0; m.dcd = 0; }

// m vient d'être câliné par `lead` : il devient (ou reste) son ami pour FRIEND_T s. Renvoie l'esprit remplacé s'il y en avait déjà FRIEND_MAX, sinon null.
export function befriend(m: Mind, minds: readonly Mind[], lead: number): Mind | null {
  if (m.calm) return null;
  quitter(m); m.pours = 0;                                                       // devenu ami, il ne poursuit plus personne (T314, T413)
  if (friendOf(m, lead)) { m.fr = FRIEND_T; m.fw = 0; return null; }
  let old: Mind | null = null, n = 0, used = 0;
  for (const o of minds) if (o !== m && friendOf(o, lead)) { n++; used |= 1 << o.fs; if (!old || o.fr < old.fr) old = o; }
  if (n >= FRIEND_MAX && old) { used &= ~(1 << old.fs); unfriend(old); } else old = null;
  let fs = 0; while (used & (1 << fs)) fs++;
  m.fr = FRIEND_T; m.fl = lead; m.fw = 0; m.fs = Math.min(fs, SLOT_A.length - 1); m.dcd = 0;
  return old;
}

// La personne suivie par m vient d'être frappée ou plaquée par `from` : il fonce sur l'agresseur (poing, parfois deux ; pied ; ou plaquage)
// s'il est libre, hors délai de défense, et si l'agresseur n'est pas déjà pris (deux amis au plus, jamais avec un inconnu). Renvoie true s'il y va.
export function defend(m: Mind, minds: readonly Mind[], from: number): boolean {
  if (m.fr <= 0 || m.calm || m.dcd > 0 || from === m.fl) return false;
  if ((m.mode === M_CHASE || m.mode === M_HOLD || m.mode === M_LATER) && hostile(m.act)) return false;   // déjà en train de se battre
  if (attacked(minds, from, m)) return false;
  const r = rand(m), act = r < 0.55 ? A_PUNCH : r < 0.8 ? A_KICK : A_TAKE, n = act === A_PUNCH && rand(m) < 0.4 ? 2 : 1;
  chase(m, act, from, n); m.pours = 0; m.speed = FRIEND_RUN; m.mode = M_HOLD; m.t = FRIEND_REACT; m.n = -n; m.dcd = FRIEND_DCD;
  return true;
}
// Tous les amis de `lead` (près de lui : near(j)) réagissent à l'agression de `from` ; renvoie le nombre de défenseurs.
// provoked : `lead` a frappé `from` (ou son groupe) dans les FRIEND_PROVOKED s : ce n'est pas une victime, personne ne vient.
export function rescue(minds: readonly Mind[], lead: number, from: number, near: (j: number) => boolean, provoked = false): number {
  let k = 0;
  if (provoked) return 0;
  for (let j = 0; j < minds.length; j++) if (friendOf(minds[j], lead) && near(j) && defend(minds[j], minds, from)) k++;
  return k;
}

// La personne suivie a-t-elle provoqué `from` ? hitAt(k) : instant (s) de son dernier coup sur k ; group : membres du groupe de `from` (lui compris).
export function provokedBy(hitAt: (k: number) => number, from: number, group: readonly number[], now: number): boolean {
  if (now - hitAt(from) < FRIEND_PROVOKED) return true;
  for (const k of group) if (now - hitAt(k) < FRIEND_PROVOKED) return true;
  return false;
}
// Personne suivie : position, cap, vitesse (m/s), en voiture ou non ; null si elle a disparu.
export interface Lead { x: number; y: number; h: number; v: number; car: boolean; z?: number }   // z : debout sur un obstacle, à cette hauteur
export const F_NONE = 0, F_GO = 1, F_STAND = 2;
// Consigne de marche (F_GO) : direction, allure ; à l'arrêt (F_STAND) : cap vers la personne suivie (fh).
// keep : il reste dans sa zone piétonne (la personne suivie est sur le même trottoir) ; il ne descend sur la chaussée que pour la suivre
// quand elle y est ou sur un autre trottoir (traversée, conducteur qui vient de quitter sa voiture).
export const FOLLOW = { dx: 0, dy: 0, speed: 0, fh: 0, keep: false };
// T56b : consigne d'un ami lui-même debout sur un obstacle. La personne suivie est là-haut près de lui : il attend à côté d'elle ;
// sinon il va vers elle, et redescend au bord.
export const ATTENTE = 1.6;              // m
export function ordreLaHaut(self: { x: number; y: number }, z: number, lead: Lead): { dx: number; dy: number; speed: number; fh: number; grimpe: boolean; attend: boolean } {
  const dx = lead.x - self.x, dy = lead.y - self.y, d = det.hypot(dx, dy) || 1;
  const attend = !lead.car && Math.abs((lead.z ?? 0) - z) < 0.4 && d < ATTENTE;
  return { dx: attend ? 0 : dx / d, dy: attend ? 0 : dy / d, speed: attend ? 0 : Math.max(1.4, Math.min(FRIEND_COURSE, lead.v + 0.5)), fh: det.atan2(dy, dx), grimpe: true, attend };
}
// B340 : la personne suivie est sur le cube (huit mètres, gradins sur la seule face sud) : depuis le sol, il contourne le cube jusqu'au
// pied de l'escalier, en face d'elle, puis monte vers elle avec les gestes de l'escalade ; là-haut, `ordreLaHaut` prend la suite
function parLEscalier(self: { x: number; y: number }, lead: Lead): boolean {
  if (!cubePose() || hauteurCube(lead.x, lead.y) <= 0) return false;
  const pied = CUBE.y - CUBE_DEMI, bord = ESC_DEMI - 0.8, x = Math.max(CUBE.x - bord, Math.min(CUBE.x + bord, lead.x));
  let tx = x, ty = pied - 1.2;
  if (self.y > pied - 0.5) {                                                     // pas au sud : de côté d'abord, puis vers le sud
    const cote = self.x < CUBE.x ? -1 : 1;
    tx = CUBE.x + cote * (CUBE_DEMI + 1.2); if (Math.abs(self.x - CUBE.x) > CUBE_DEMI + 0.6) { tx = self.x; ty = pied - 1.2; } else ty = self.y;
  } else if (Math.abs(self.x - x) < 0.6) ty = pied + 6;                          // face aux marches : il monte
  const dx = tx - self.x, dy = ty - self.y, d = det.hypot(dx, dy) || 1;
  FOLLOW.dx = dx / d; FOLLOW.dy = dy / d; FOLLOW.speed = FRIEND_RUN; FOLLOW.fh = det.atan2(dy, dx); FOLLOW.keep = false;
  return true;
}
// Un pas d'amitié : le temps s'écoule ; si idle (pas d'autre geste en cours), il suit. Renvoie F_NONE (rien : promenade ou autre geste),
// F_GO (aller selon FOLLOW) ou F_STAND (rester sur place, tourné vers FOLLOW.fh).
export function stepFriend(m: Mind, self: { x: number; y: number }, lead: Lead | null, idle: boolean, dt: number): number {
  if (m.fr <= 0) return F_NONE;
  m.fr -= dt; if (m.dcd > 0) m.dcd = Math.max(0, m.dcd - dt);
  const dx = lead ? lead.x - self.x : 0, dy = lead ? lead.y - self.y : 0, D = det.hypot(dx, dy);
  if (m.fr <= 0 || !lead || D > FRIEND_FAR) { unfriend(m); return F_NONE; }
  if (lead.car) { m.fw += dt; if (m.fw >= FRIEND_WAIT) { unfriend(m); return F_NONE; } }
  else m.fw = 0;
  if (!idle) return F_NONE;
  FOLLOW.fh = det.atan2(dy, dx);
  if (lead.car) return F_STAND;                                                  // il attend là où il est
  if ((lead.z ?? 0) > 1 && parLEscalier(self, lead)) return F_GO;                // B340 : elle est sur le cube de la nuit, il monte par l'escalier
  // Place derrière la personne suivie ; elle est arrêtée et lui pas trop loin : il ne bouge pas (pas de piétinement quand elle tourne sur place)
  const a = lead.h + SLOT_A[m.fs % SLOT_A.length], px = lead.x + det.cos(a) * FRIEND_DIST, py = lead.y + det.sin(a) * FRIEND_DIST;
  let ex = px - self.x, ey = py - self.y; const e = det.hypot(ex, ey);
  if (lead.v < 0.3 && D < FRIEND_IDLE && D >= FRIEND_NEAR) return F_STAND;
  if (e < 0.35 && lead.v < 0.3) return F_STAND;
  let speed = e > 6 ? Math.max(FRIEND_COURSE, lead.v + 1) : e > 2.5 ? Math.max(3.2, lead.v + 1) : Math.max(1.1, lead.v + e * 0.9);
  speed = Math.min(FRIEND_TOP, speed);
  if (e > 0.01) { ex /= e; ey /= e; }
  if (D < FRIEND_NEAR + 0.3 && D > 0.01) {                                       // trop près : il s'écarte d'elle (ne la bouscule pas)
    const w = (FRIEND_NEAR + 0.3 - D) * 3; ex -= dx / D * w; ey -= dy / D * w;
    const l = det.hypot(ex, ey) || 1; ex /= l; ey /= l; speed = Math.max(speed, 1.4);
  }
  FOLLOW.dx = ex; FOLLOW.dy = ey; FOLLOW.speed = speed;
  const zs = zoneAt(self.x, self.y); FOLLOW.keep = zs >= 0 && zs === zoneAt(lead.x, lead.y);
  return F_GO;
}
