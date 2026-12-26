// Côté attaquant, commun à tous les corps (joueur, promeneur) : délais du coup de poing, du coup de pied et du plaquage, blocage après un plaquage ou un coup de pied,
// pas vers la cible. Le joueur et les promeneurs passent par ces mêmes fonctions (règle « mêmes règles pour tous »).
import * as det from './maths';
import { auSol, memeNiveau, pointAuSol, SOL_HOLD, SOL_HOLD_POING, SOL_LOCK, PUNCH_CD, PUNCH_IMPACT, PUNCH_REACH, punchable, punchStep } from './punch';
import { KICK_CD, KICK_IMPACT, KICK_LOCK, KICK_REACH, kickStep } from './kick';
import { grabPoint, TAKE_CD, TAKE_GRAB, TAKE_LOCK } from './takedown';
import type { Ped } from './peds';

// Le pas vers la cible se termine un peu avant le contact, pour que les mains touchent quand la cible part (poing ou saisie)
export const LUNGE_LEAD = 0.8;

// Délais et blocage qui s'écoulent (à chaque pas de simulation, pour tout corps)
export function tickActor(a: Ped, dt: number): void {
  if (a.pcd > 0) a.pcd = Math.max(0, a.pcd - dt);
  if (a.tcd > 0) a.tcd = Math.max(0, a.tcd - dt);
  if (a.kcd > 0) a.kcd = Math.max(0, a.kcd - dt);
  if (a.lock > 0) a.lock = Math.max(0, a.lock - dt);
}
export const lunging = (a: Ped) => a.lg.t < a.lg.dur;
// Occupé par son propre geste : en train de s'avancer, ou bloqué après un plaquage
export const acting = (a: Ped) => a.lock > 0 || lunging(a);
// Debout et libre d'agir (sans compter les délais)
// (au ballon, T25 : personne n'agit, il tient la ficelle)
export const free = (a: Ped) => a.duo === 0 && a.down <= 0 && a.stag <= 0 && a.tk === 0 && a.tilt <= 0.3 && !acting(a) && a.fly.ph === 0;
// T482 : un enfant ne frappe ni ne saisit personne
export const canPunch = (a: Ped) => !a.enf && free(a) && a.pcd <= 0;
export const canTake = (a: Ped) => !a.enf && free(a) && a.tcd <= 0;
export const canKick = (a: Ped) => !a.enf && free(a) && a.kcd <= 0;

function lungeTo(a: Ped, x: number, y: number, s: number): void {
  const L = a.lg, d = det.hypot(x - a.st.x, y - a.st.y);
  L.x0 = a.st.x; L.y0 = a.st.y; L.x1 = x; L.y1 = y; L.t = 0; L.dur = d > 0.02 ? s : 0; L.v = d / s;
}
// Arrête net le geste en cours (renversé, frappé, plaqué)
export function stopActing(a: Ped): void { a.lock = 0; a.lg.dur = 0; a.lg.t = 0; }

// Coup de poing vers (tx, ty) : délai, se tourne vers la cible et s'avance jusqu'à PUNCH_HOLD si elle est plus loin. Coup dans le vide : délai seul.
export function beginPunch(a: Ped, tx?: number, ty?: number): void {
  a.pcd = PUNCH_CD;
  if (tx === undefined || ty === undefined) return;
  a.st.h = det.atan2(ty - a.st.y, tx - a.st.x); a.st.vx = a.st.vy = 0;
  const g = punchStep(a.st.x, a.st.y, tx, ty); lungeTo(a, g.x, g.y, PUNCH_IMPACT * LUNGE_LEAD);
}
// Coup de pied vers (tx, ty) : délai, appui sur une jambe KICK_LOCK s (ni pas ni autre geste), se tourne et s'avance jusqu'à KICK_HOLD
// si la cible est plus loin. Coup dans le vide : délai et appui seuls.
export function beginKick(a: Ped, tx?: number, ty?: number): void {
  a.kcd = KICK_CD; a.lock = KICK_LOCK; a.st.vx = a.st.vy = 0;
  if (tx === undefined || ty === undefined) return;
  a.st.h = det.atan2(ty - a.st.y, tx - a.st.x);
  const g = kickStep(a.st.x, a.st.y, tx, ty); lungeTo(a, g.x, g.y, KICK_IMPACT * LUNGE_LEAD);
}
// Coup vers le bas sur une personne au sol (pied, ou poing un genou à terre) : même délai que le coup debout, penché SOL_LOCK s ;
// s'avance jusqu'à SOL_HOLD du point visé. Le contact vient KICK_IMPACT s après le geste, pour les deux.
export function beginSol(a: Ped, b: { x: number; y: number; h: number; av?: number }, kick: boolean): void {
  if (kick) a.kcd = KICK_CD; else a.pcd = PUNCH_CD;
  const p = pointAuSol(b, a.st.x, a.st.y); a.lock = SOL_LOCK; a.st.vx = a.st.vy = 0; a.st.h = det.atan2(p.y - a.st.y, p.x - a.st.x);
  const g = punchStep(a.st.x, a.st.y, p.x, p.y, kick ? SOL_HOLD : SOL_HOLD_POING); lungeTo(a, g.x, g.y, KICK_IMPACT * LUNGE_LEAD);
}
// Le coup vers le bas porte-t-il ? La cible doit être encore au sol, et à portée.
export const solLands = (a: Ped, b: Ped) => auSol(b) && memeNiveau(a, b) && det.hypot(b.st.x - a.st.x, b.st.y - a.st.y) <= KICK_REACH + IMPACT_SLACK;
// Plaquage vers (tx, ty) : délai, blocage TAKE_LOCK, se tourne et se fend jusqu'au point de saisie ; renvoie ce point.
export function beginTake(a: Ped, tx: number, ty: number): { x: number; y: number } {
  a.tcd = TAKE_CD; a.lock = TAKE_LOCK;
  a.st.h = det.atan2(ty - a.st.y, tx - a.st.x); a.st.vx = a.st.vy = 0;
  const g = grabPoint(a.st.x, a.st.y, tx, ty); lungeTo(a, g.x, g.y, TAKE_GRAB * LUNGE_LEAD); return g;
}
// Un pas du geste : s'avance (lissé) vers le point visé ; renvoie true tant que le corps est conduit par son geste (pas ou blocage).
// amp reçoit la vitesse du pas (les jambes marchent). Le décor est géré par l'appelant.
export function stepLunge(a: Ped, dt: number): boolean {
  const L = a.lg;
  if (L.t < L.dur) {
    L.t = Math.min(L.dur, L.t + dt); const k = L.t / L.dur, e = k * k * (3 - 2 * k), h = a.st.h;
    a.st.x = L.x0 + (L.x1 - L.x0) * e; a.st.y = L.y0 + (L.y1 - L.y0) * e; a.st.vx = a.st.vy = 0; a.st.h = h; a.amp = L.v;
    if (L.t >= L.dur) { L.t = 0; L.dur = 0; }                                     // pas fini : plus de geste en cours (B40 : sinon ballon, file à crêpes… restaient bloqués)
    return true;
  }
  if (a.lock > 0) { a.st.vx = a.st.vy = 0; a.amp = 0; return true; }
  return false;
}
// Le coup parti porte-t-il à l'arrivée du poing (ou du pied), PUNCH_IMPACT (KICK_IMPACT) s après le geste ? La cible doit être encore debout,
// non protégée et restée à portée, avec IMPACT_SLACK m de marge (elle a pu bouger pendant le geste). Sinon : coup dans le vide.
export const IMPACT_SLACK = 0.6;
export const impactLands = (a: Ped, b: Ped, kick: boolean) => punchable(b) && memeNiveau(a, b) && det.hypot(b.st.x - a.st.x, b.st.y - a.st.y) <= (kick ? KICK_REACH : PUNCH_REACH) + IMPACT_SLACK;
