// Piétons d'ambiance : promeneurs qui flânent sur le terre-plein et les trottoirs, et s'écartent des joueurs.
// Comportements (T21) : une partie marche en groupes de deux ou trois (rang de front, même allure, pauses pour discuter) ; quelques
// personnes seules vont s'asseoir sur les bancs puis repartent ; d'autres tiennent un téléphone quand elles s'arrêtent.
// Tout est déterministe : un tirage propre à chaque personne (rs), aucune horloge ni état extérieur.
import { clampWorld, collideStatics, makeWalker, stepWalker, type WalkerState } from './walker';
import { BENCHES, PED_ZONES } from './world';
import { GROUP_GAP, GROUP_TALK_S, HUG_DIST, HUG_LEAD_SHARE, HUG_STEP_S, HUG_STEP_V, PED_GROUPS, PHONE_SHARE, PUNCH_IMMUNE_S, PUNCH_RANGE, PUNCH_RUN_HOLD_MS, PUNCH_RUN_SPEED, SEATS_MAX, SEATS_MIN, SIT_CLEAR, SIT_GAP, SIT_IN_S, SIT_MAX_S, SIT_MIN_S, SIT_OUT_S, SIT_STEP, STAGGER_S, TAKEDOWN_DOWN_S, TAKEDOWN_IMMUNE_S, TAKEDOWN_SELF_S } from './proto';

// z : hauteur au-dessus du sol ; vz : vitesse verticale ; tilt : 0 debout → π/2 couché ; down : secondes restantes au sol ;
// stagger : secondes de recul restantes après un coup de poing (debout, sans contrôle, recule d'un pas) ;
// immune : secondes pendant lesquelles un nouveau coup de poing est ignoré (après un coup reçu ; après un renversement, décomptées une fois debout) ;
// lunge : secondes restantes du balayage de celui qui fait une prise (glisse au sol assis, sans contrôle, puis se relève ; jamais couché) ;
// grp : indice du meneur du groupe (lui-même pour le meneur), −1 si seul ; rank : place dans le rang (−1 à gauche du meneur, +1 à droite, 0 le meneur) ;
// seat : place assise visée ou occupée (−1 aucune) ; sit : 0 debout, 1 marche vers le banc, 2 s'assoit, 3 assis, 4 se relève, 5 s'éloigne du banc ;
// sitT : secondes dans l'état sit (assis : secondes restantes) ; phone : téléphone à l'oreille quand la personne s'arrête ;
// talk : 1 quand elle discute (groupe à l'arrêt, voisin de banc) ; rs : graine du tirage propre à la personne.
export interface Ped { st: WalkerState; tx: number; ty: number; zone: number; speed: number; wait: number; phase: number; amp: number; z: number; vz: number; tilt: number; down: number; spin: number; stagger: number; immune: number; lunge: number; grp: number; rank: number; seat: number; sit: number; sitT: number; phone: boolean; talk: number; rs: number }
// Places assises : deux par banc, à ±SIT_GAP le long de l'assise ; cap h = sens du regard (dos au dossier, vers le centre de la place).
export interface Seat { x: number; y: number; h: number }
export const SEATS: Seat[] = BENCHES.flatMap(([bx, by, bh]) => {
  let fx = Math.sin(bh), fy = -Math.cos(bh); if (fx * bx + fy * by > 0) { fx = -fx; fy = -fy; }
  const ax = Math.cos(bh), ay = Math.sin(bh), h = Math.atan2(fy, fx);
  return [-1, 1].map(k => ({ x: bx + ax * k * SIT_GAP, y: by + ay * k * SIT_GAP, h }));
});
// Quitte sa place (choc, coup, prise) : la réaction habituelle prend le relais.
function leaveSeat(p: Ped): void { p.sit = 0; p.seat = -1; p.sitT = 0; p.talk = 0; }

// Projette un promeneur : vitesse horizontale héritée du choc, petit saut, chute puis quelques secondes au sol.
export function knockPed(p: Ped, vx: number, vy: number): void {
  const sp = Math.hypot(vx, vy);
  p.st.vx = vx * 1.05; p.st.vy = vy * 1.05; p.vz = knockVz(sp); p.z = Math.max(p.z, 0.05); p.down = knockDownS(sp);
  p.spin = (sp > 0.1 ? Math.atan2(vy, vx) : p.st.h); p.wait = 0; p.stagger = 0; p.lunge = 0; p.immune = PUNCH_IMMUNE_S;   // l'immunité ne court qu'une fois debout
  leaveSeat(p);
}
// Coup de poing reçu depuis la direction (dx, dy) (vecteur unitaire du frappeur vers la cible). Coup normal : la personne encaisse,
// recule d'un pas et se reprend après STAGGER_S ; coup fort (frappeur en plein sprint) : renversée, comme par une voiture lente.
// Ignoré (false) si la personne est au sol, recule déjà ou vient d'encaisser (fenêtre d'immunité PUNCH_IMMUNE_S).
export function punchPed(p: Ped, dx: number, dy: number, strong: boolean): boolean {
  if (!canBePunched(p)) return false;
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  if (strong) { knockPed(p, dx * 5.5, dy * 5.5); return true; }
  p.stagger = STAGGER_S; p.immune = PUNCH_IMMUNE_S; p.st.vx = dx * 0.6; p.st.vy = dy * 0.6; p.st.h = Math.atan2(-dy, -dx); p.wait = 0; leaveSeat(p);
  return true;
}
export const canBePunched = (p: Ped): boolean => p.down === 0 && p.stagger === 0 && p.immune <= 0 && p.lunge === 0;
// Un frappeur qui encaisse peut rendre le coup après le premier tiers de son recul.
export const canPunch = (p: Ped): boolean => p.down === 0 && p.lunge === 0 && p.stagger < STAGGER_S - 0.3;
// Prise (T14) : balayage. La cible, debout (même en train de reculer d'un coup : enchaînement) et ni au sol ni immunisée, tombe sur le dos
// en s'éloignant de celui qui balaie (dx, dy : vecteur unitaire de lui vers elle), le regard tourné vers lui, et reste TAKEDOWN_DOWN_S au sol ;
// une fois debout, TAKEDOWN_IMMUNE_S d'immunité aux coups et aux prises. Rien de violent : une glissade au sol, puis elle se relève.
export const canBeTaken = (p: Ped): boolean => p.down === 0 && p.lunge === 0 && (p.stagger > 0 || p.immune <= 0);
export function takedownPed(p: Ped, dx: number, dy: number): boolean {
  if (!canBeTaken(p)) return false;
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  p.st.vx = dx * TAKE_PUSH; p.st.vy = dy * TAKE_PUSH; p.vz = TAKE_VZ; p.z = Math.max(p.z, 0.02); p.down = TAKEDOWN_DOWN_S;
  p.spin = Math.atan2(-dy, -dx); p.wait = 0; p.stagger = 0; p.immune = TAKEDOWN_IMMUNE_S; leaveSeat(p);
  return true;
}
// Celui qui balaie : il glisse d'une dizaine de centimètres vers la cible, assis au sol (clip), sans contrôle pendant TAKEDOWN_SELF_S, puis se relève
// (TAKEDOWN_UP_S, le clip de sortie de glissade). Il ne peut pas être frappé ni balayé pendant ce temps.
// Écarts au repos (revue T14) : lui glisse peu (≈ 0,1 m), elle glisse loin (≈ 0,9 m) : depuis 1,1 m, les deux corps finissent à ≈ 1,9 m
// de bassin à bassin, ses pieds à elle à une trentaine de centimètres de ses pieds à lui (jambe tendue), sans s'imbriquer.
export const TAKEDOWN_UP_S = 0.5;
const TAKE_PUSH = 2.8, TAKE_VZ = 1.2, SELF_PUSH = 0.5;
export const canTakedown = (p: Ped): boolean => p.down === 0 && p.lunge === 0 && p.stagger < STAGGER_S - 0.3;
export function takedownSelf(p: Ped, dx: number, dy: number): void {
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  p.lunge = TAKEDOWN_SELF_S + TAKEDOWN_UP_S; p.st.vx = dx * SELF_PUSH; p.st.vy = dy * SELF_PUSH; p.st.h = Math.atan2(dy, dx); p.stagger = 0; p.amp = 0;
}
// Fenêtres partagées avec le serveur (qui ne simule pas les corps) : durée entre le choc et le moment où la personne reprend la main.
// Renversement (voiture, coup en sprint) : vol balistique (un rebond si l'arrivée dépasse 3 m/s), glissade au sol jusqu'à 0,3 m/s, puis
// knockDownS au sol. Prise : même calcul avec la poussée de la prise. Le serveur ajoute une petite tolérance réseau (200 ms), rien de plus.
export const knockVz = (sp: number): number => Math.min(6.5, 1.5 + sp * 0.32);
export const knockDownS = (sp: number): number => 3.2 + Math.min(2, sp * 0.1);
const airS = (vz: number): number => vz / 8 * (vz > 3 ? 1.25 : 1);   // montée + descente (g = 16), rebond à 25 % si l'arrivée dépasse 3 m/s
export const knockUpS = (sp: number): number => knockDownS(sp) + airS(knockVz(sp)) + Math.log(Math.max(1, sp * 1.05 / 0.3)) / 6;
export const takedownUpS = (): number => TAKEDOWN_DOWN_S + airS(TAKE_VZ) + Math.log(TAKE_PUSH / 0.3) / 6;
// Glissade de celui qui balaie : vitesse qui s'éteint sur 0,5 s (≈ 0,1 m), sans traverser le décor. Renvoie false quand il reprend la main.
export function stepLunge(p: Ped, dt: number): boolean {
  const s = p.st, f = Math.max(0, 1 - 4.5 * dt); s.vx *= f; s.vy *= f;
  s.x += s.vx * dt; s.y += s.vy * dt; collideStatics(s); clampWorld(s);
  p.amp = 0; p.lunge -= dt;
  if (p.lunge <= 0) { p.lunge = 0; s.vx = s.vy = 0; return false; }
  return true;
}
// Fait reculer une personne qui encaisse : le buste encaisse d'abord (0,3 s presque sur place), puis un pas en arrière (vitesse ~1,8 m/s
// qui s'éteint), cap vers le frappeur, sans traverser le décor. Le cycle de pas recule avec la distance (l'animation pose les pieds).
// Renvoie false quand elle reprend la main.
export function stepStagger(p: Ped, dt: number): boolean {
  const s = p.st, t = STAGGER_S - p.stagger, v0 = Math.hypot(s.vx, s.vy) || 1;
  const want = t < 0.3 ? 0.6 : Math.max(0, 1.9 * (1 - (t - 0.3) / (STAGGER_S - 0.3)));
  const v = v0 + (want - v0) * Math.min(1, 14 * dt), ux = s.vx / v0, uy = s.vy / v0;
  s.vx = ux * v; s.vy = uy * v;
  s.x += s.vx * dt; s.y += s.vy * dt; collideStatics(s); clampWorld(s);
  p.amp = v; p.phase -= v * dt * 4.4; p.stagger -= dt;
  if (p.stagger <= 0) { p.stagger = 0; s.vx = s.vy = 0; p.amp = 0; return false; }
  return true;
}
// Suivi du sprint du frappeur : renvoie l'instant (ms) depuis lequel il sprinte sans interruption, 0 sinon.
export function trackSprint(fastSince: number, speed: number, nowMs: number): number { return speed >= PUNCH_RUN_SPEED ? (fastSince || nowMs) : 0; }
// Coup fort (qui renverse) seulement après PUNCH_RUN_HOLD_MS de sprint ininterrompu.
export const strongPunch = (fastSince: number, nowMs: number): boolean => fastSince > 0 && nowMs - fastSince >= PUNCH_RUN_HOLD_MS;
// Corps d'un joueur (moi, le mannequin) : chute, recul, relevé et fin d'immunité. Renvoie true tant que le corps n'a pas la main.
export function stepBody(p: Ped, dt: number): boolean {
  if (p.down > 0) { stepKnocked(p, dt); return true; }
  p.immune = Math.max(0, p.immune - dt);
  if (p.lunge > 0) { stepLunge(p, dt); return true; }
  if (p.stagger > 0) { stepStagger(p, dt); return true; }
  if (p.tilt > 0) p.tilt = Math.max(0, p.tilt - 2.6 * dt);
  return false;
}
// Cible d'un coup de poing donné depuis (x, y) face au cap h : la plus proche des cibles debout à portée, dans un cône de ±70° devant. -1 sinon.
// (portée et demi-angle du cône réglables : la prise vise plus court et plus étroit)
export function pickPunchTarget(x: number, y: number, h: number, targets: readonly { x: number; y: number; up: boolean }[], range = PUNCH_RANGE, coneDeg = 70): number {
  let best = -1, bd = range; const fx = Math.cos(h), fy = Math.sin(h);
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i]; if (!t.up) continue;      // up : debout, pas en train d'encaisser ni immunisée
    const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy);
    if (d < bd && (d < 0.3 || (dx * fx + dy * fy) / d > Math.cos(coneDeg * Math.PI / 180))) { bd = d; best = i; }
  }
  return best;
}
// Zones de promenade : voir PED_ZONES (terre-plein, anciens fossés, trottoirs nord et sud, esplanade est). Le terre-plein et
// l'esplanade piétonne de l'est (zones 13 à 16) sont les plus fréquentés.
const ZONES = PED_ZONES;
const WEIGHTS = [0, 13, 1, 13, 0, 14, 2, 9, 13, 3, 15, 0, 4, 13, 10, 5, 16, 6, 13, 11, 0, 14, 7, 13, 8, 12, 15, 13];
const CFG = { speed: 1, accel: 7 }, NO_CARS: never[] = [];
function rnd(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// Tirage propre à la personne (déterministe, indépendant des autres simulations et de l'ordre des pas)
function roll(p: Ped): number { p.rs = (p.rs * 1664525 + 1013904223) >>> 0; return p.rs / 4294967296; }
// Zone de promenade la plus proche d'un point (pour une personne qui part d'un banc)
function zoneNear(x: number, y: number): number {
  let best = 0, bd = Infinity;
  for (let k = 0; k < ZONES.length; k++) { const z = ZONES[k], d = Math.hypot(Math.max(z[0] - x, 0, x - z[1]), Math.max(z[2] - y, 0, y - z[3])); if (d < bd) { bd = d; best = k; } }
  return best;
}
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
// Tourne le regard vers (x, y) à l'arrêt
function face(s: WalkerState, x: number, y: number, dt: number): void { s.h += wrap(Math.atan2(y - s.y, x - s.x) - s.h) * Math.min(1, 5 * dt); }
function newTarget(p: Ped, a: number, b: number): void { const z = ZONES[p.zone]; p.tx = z[0] + a * (z[1] - z[0]); p.ty = z[2] + b * (z[3] - z[2]); }

export function makePeds(n: number, seed = 77): Ped[] {
  const r = rnd(seed), out: Ped[] = [];
  // Groupes : les premières personnes, par tailles PED_GROUPS ; le premier de chaque groupe mène, les autres marchent à son côté
  const groupOf: number[] = [], rankOf: number[] = [];
  for (const size of PED_GROUPS) { const lead = groupOf.length; for (let k = 0; k < size; k++) { groupOf.push(lead); rankOf.push(k === 0 ? 0 : size === 2 ? 1 : k * 2 - 3); } }
  let toSeat = Math.min(SEATS_MIN + 1, SEATS.length);   // personnes déjà assises au départ, sur des bancs différents
  for (let i = 0; i < n; i++) {
    const grp = i < groupOf.length ? groupOf[i] : -1, lead = grp >= 0 && grp !== i ? out[grp] : null;
    const zone = lead ? lead.zone : WEIGHTS[i % WEIGHTS.length], z = ZONES[zone];
    const p: Ped = { st: makeWalker(z[0] + r() * (z[1] - z[0]), z[2] + r() * (z[3] - z[2]), r() * 6), tx: 0, ty: 0, zone, speed: 1.1 + r() * 0.6, wait: r() * 3, phase: r() * 6, amp: 0, z: 0, vz: 0, tilt: 0, down: 0, spin: 0, stagger: 0, immune: 0, lunge: 0,
      grp: grp >= 0 ? grp : -1, rank: grp >= 0 ? rankOf[i] : 0, seat: -1, sit: 0, sitT: 0, phone: grp < 0 && r() < PHONE_SHARE, talk: 0, rs: (seed * 7919 + i * 104729) >>> 0 };
    p.tx = z[0] + r() * (z[1] - z[0]); p.ty = z[2] + r() * (z[3] - z[2]);
    if (grp === i) p.speed = 1.0 + r() * 0.3;                                  // un groupe flâne
    if (lead) { p.st.x = Math.max(z[0], Math.min(z[1], lead.st.x + p.rank * GROUP_GAP)); p.st.y = lead.st.y; p.st.h = lead.st.h; p.speed = lead.speed; }
    else if (grp < 0 && toSeat > 0) { const k = ((n - 1 - i) * 5) % SEATS.length; toSeat--; sitAt(p, k); p.sit = 3; p.sitT = SIT_MIN_S + r() * (SIT_MAX_S - SIT_MIN_S); p.zone = zoneNear(p.st.x, p.st.y); }
    out.push(p);
  }
  return out;
}
function sitAt(p: Ped, k: number): void { const q = SEATS[k]; p.seat = k; p.st.x = q.x; p.st.y = q.y; p.st.h = q.h; p.st.vx = p.st.vy = 0; p.wait = 0; p.amp = 0; }
// Nombre de personnes assises ou en route vers un banc ; place libre la plus proche (−1 si aucune à moins de `reach` m) ;
// voisin de banc (l'autre place du même banc occupée par quelqu'un d'assis).
export const seatedCount = (peds: readonly Ped[]): number => peds.reduce((n, p) => n + (p.seat >= 0 && p.sit >= 1 && p.sit <= 4 ? 1 : 0), 0);
// Seules les places dont le point d'approche est dans la zone de promenade `zone` (à 1 m près) comptent : on ne traverse pas la chaussée pour s'asseoir.
export function freeSeatNear(peds: readonly Ped[], x: number, y: number, reach: number, zone: number): number {
  let best = -1, bd = reach; const z = ZONES[zone];
  for (let k = 0; k < SEATS.length; k++) {
    const q = SEATS[k], ax = q.x + Math.cos(q.h) * SIT_CLEAR, ay = q.y + Math.sin(q.h) * SIT_CLEAR;
    if (ax < z[0] - 1 || ax > z[1] + 1 || ay < z[2] - 1 || ay > z[3] + 1) continue;
    const d = Math.hypot(q.x - x, q.y - y); if (d >= bd) continue;
    let taken = false; for (const o of peds) if (o.seat === k) { taken = true; break; }
    if (!taken) { bd = d; best = k; }
  }
  return best;
}
const hasNeighbour = (peds: readonly Ped[], k: number): boolean => { const o = k ^ 1; for (const q of peds) if (q.seat === o && q.sit === 3) return true; return false; };
// Dernier mètre avant le banc : avance droit sur le point où commence le clip « s'asseoir » (le banc est dans le rayon de collision :
// pas de collision ici), se retourne dos au banc en arrivant, puis s'assoit. Renvoie false tant que la marche normale suffit.
function stepToSeat(p: Ped, dt: number): boolean {
  const q = SEATS[p.seat], s = p.st, fx = Math.cos(q.h), fy = Math.sin(q.h), gx = q.x + fx * SIT_STEP, gy = q.y + fy * SIT_STEP;
  const dx = gx - s.x, dy = gy - s.y, d = Math.hypot(dx, dy);
  p.sitT += dt; if (p.sitT > 45) { leaveSeat(p); newTarget(p, roll(p), roll(p)); return false; }   // bloqué en chemin : renonce
  if (d > SIT_CLEAR) return false;
  const v = d > 0.04 ? Math.max(0.3, Math.min(0.8, d * 2.5)) : 0;
  s.vx = v > 0 ? dx / d * v : 0; s.vy = v > 0 ? dy / d * v : 0; s.x += s.vx * dt; s.y += s.vy * dt; clampWorld(s);
  const turn = wrap(q.h - s.h); s.h += turn * Math.min(1, 4 * dt);
  p.amp = v; p.phase += v * dt * 4.4; p.wait = 0; p.talk = 0;
  if (v === 0 && Math.abs(turn) < 0.08) { sitAt(p, p.seat); p.sit = 2; p.sitT = 0; }
  return true;
}
// Assis : s'assoit (clip), reste SIT_MIN_S à SIT_MAX_S secondes, se relève (clip), puis s'éloigne droit devant jusqu'à SIT_CLEAR du banc
// avant de reprendre sa promenade (le banc est encore dans son rayon de collision). La position est réimposée tant qu'elle est sur le banc.
function stepSeated(p: Ped, peds: readonly Ped[], dt: number): void {
  const q = SEATS[p.seat], s = p.st, fx = Math.cos(q.h), fy = Math.sin(q.h);
  if (p.sit <= 4) { s.x = q.x; s.y = q.y; s.h = q.h; s.vx = s.vy = 0; p.amp = 0; }
  if (p.sit === 2) { p.sitT += dt; if (p.sitT >= SIT_IN_S) { p.sit = 3; p.sitT = SIT_MIN_S + roll(p) * (SIT_MAX_S - SIT_MIN_S); } }
  else if (p.sit === 3) { p.sitT -= dt; p.talk = hasNeighbour(peds, p.seat) ? 1 : 0; if (p.sitT <= 0) { p.sit = 4; p.sitT = 0; p.talk = 0; } }
  else if (p.sit === 4) { p.sitT += dt; if (p.sitT >= SIT_OUT_S) { p.sit = 5; p.sitT = 0; s.x = q.x + fx * SIT_STEP; s.y = q.y + fy * SIT_STEP; } }
  else {
    const v = 0.9; s.vx = fx * v; s.vy = fy * v; s.x += s.vx * dt; s.y += s.vy * dt; clampWorld(s); p.amp = v; p.phase += v * dt * 4.4;
    if ((s.x - q.x) * fx + (s.y - q.y) * fy >= SIT_CLEAR) { leaveSeat(p); p.zone = zoneNear(s.x, s.y); newTarget(p, roll(p), roll(p)); }
  }
}

// Fait avancer un corps renversé : vol balistique, glissade, temps au sol. Renvoie false quand il peut se relever.
export function stepKnocked(p: Ped, dt: number): boolean {
  const s = p.st;
  p.vz -= 16 * dt; p.z += p.vz * dt; s.x += s.vx * dt; s.y += s.vy * dt;
  if (p.z <= 0) { p.z = 0; if (p.vz < -3) p.vz = -p.vz * 0.25; else p.vz = 0; const f = Math.max(0, 1 - 6 * dt); s.vx *= f; s.vy *= f; }
  collideStatics(s); clampWorld(s);
  s.h = p.spin; p.tilt = Math.min(Math.PI / 2, p.tilt + 9 * dt); p.amp = 0;
  if (p.z === 0 && Math.hypot(s.vx, s.vy) < 0.3) p.down -= dt;
  if (p.down <= 0) { p.down = 0; s.vx = s.vy = 0; return false; }
  return true;
}
// Rapprochement du câlin (B20). `hugGoal` : point où ce corps doit se trouver à la fin du rapprochement, fixé une fois au début du geste
// d'après les deux positions : sa part du chemin (gap − HUG_DIST) est HUG_LEAD_SHARE s'il a pris l'initiative, le complément sinon.
// Le but est figé plutôt que recalculé à chaque pas : chaque téléphone voit l'autre avec ~130 ms de retard, et un partage recalculé sur
// une position périmée ferait avancer les deux de trop (ils finissaient l'un dans l'autre). `hugStep` : pendant les HUG_STEP_S premières
// secondes du geste (age : secondes écoulées), le corps marche vers son but par sa vitesse (vx, vy), ainsi le rendu fait avancer les pieds
// au lieu de glisser ; après, il est immobile. Chaque téléphone déplace son propre corps, l'autre arrive par les instantanés.
export function hugGoal(s: WalkerState, tx: number, ty: number, lead: boolean): { x: number; y: number } {
  const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy); if (d < 1e-3) return { x: s.x, y: s.y };
  const k = Math.max(0, d - HUG_DIST) * (lead ? HUG_LEAD_SHARE : 1 - HUG_LEAD_SHARE) / d;
  return { x: s.x + dx * k, y: s.y + dy * k };
}
export function hugStep(s: WalkerState, gx: number, gy: number, age: number, dt: number): void {
  const dx = gx - s.x, dy = gy - s.y, d = Math.hypot(dx, dy);
  let v = 0;
  if (age < HUG_STEP_S && d > 0.01) v = Math.min(HUG_STEP_V, d / Math.max(dt, HUG_STEP_S - age));
  s.vx = v > 0 ? dx / d * v : 0; s.vy = v > 0 ? dy / d * v : 0;
  s.x += s.vx * dt; s.y += s.vy * dt;
  collideStatics(s); clampWorld(s);
}
export function makeBody(st: WalkerState): Ped { return { st, tx: 0, ty: 0, zone: 0, speed: 0, wait: 0, phase: 0, amp: 0, z: 0, vz: 0, tilt: 0, down: 0, spin: 0, stagger: 0, immune: 0, lunge: 0, grp: -1, rank: 0, seat: -1, sit: 0, sitT: 0, phone: false, talk: 0, rs: 1 }; }

export function stepPeds(peds: Ped[], avoid: readonly { x: number; y: number; fast: boolean }[], dt: number): void {
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i], s = p.st, z = ZONES[p.zone];
    if (p.down > 0) {
      if (!stepKnocked(p, dt)) { p.tx = Math.max(z[0], Math.min(z[1], s.x)); p.ty = Math.max(z[2], Math.min(z[3], s.y)); p.wait = 0.6; }
      continue;
    }
    p.immune = Math.max(0, p.immune - dt);
    if (p.stagger > 0) { if (!stepStagger(p, dt)) { p.tx = Math.max(z[0], Math.min(z[1], s.x)); p.ty = Math.max(z[2], Math.min(z[3], s.y)); p.wait = 0.4; } continue; }
    if (p.tilt > 0) p.tilt = Math.max(0, p.tilt - 2.6 * dt);                       // se relève
    if (p.sit >= 2) { stepSeated(p, peds, dt); continue; }
    if (p.sit === 1 && stepToSeat(p, dt)) continue;
    const outside = s.x < z[0] - 0.5 || s.x > z[1] + 0.5 || s.y < z[2] - 0.5 || s.y > z[3] + 0.5;   // projeté sur la chaussée : il regagne sa zone
    let dx = p.tx - s.x, dy = p.ty - s.y, lookX = NaN, lookY = 0; const d = Math.hypot(dx, dy);
    let speed = p.speed; p.talk = 0;
    const lead = p.grp >= 0 && p.grp !== i ? peds[p.grp] : null;
    if (lead) {
      // Membre d'un groupe : sa place est à côté du meneur, perpendiculairement à sa marche ; il règle son allure sur l'écart.
      // Quand le meneur s'arrête (pause, choc), il s'arrête près de lui et se tourne vers lui : c'est la discussion.
      const ls = lead.st, lv = Math.hypot(ls.vx, ls.vy), ux = lv > 0.2 ? ls.vx / lv : Math.cos(ls.h), uy = lv > 0.2 ? ls.vy / lv : Math.sin(ls.h);
      dx = ls.x + uy * p.rank * GROUP_GAP - s.x; dy = ls.y - ux * p.rank * GROUP_GAP - s.y; const gd = Math.hypot(dx, dy);
      const stopped = lead.wait > 0 || lead.down > 0 || lead.stagger > 0 || lv < 0.1;
      if ((stopped && gd < 1.6) || gd < 0.12) { dx = dy = 0; p.talk = lead.talk; lookX = ls.x; lookY = ls.y; }
      else { dx /= gd; dy /= gd; speed = Math.min(1.9, (stopped ? 0.9 : lead.speed) + gd * 0.8); }
      p.wait = 0;
    } else if (p.wait > 0) {
      p.wait -= dt; dx = dy = 0;
      if (p.grp === i) {   // meneur en pause : le groupe discute, il se tourne vers les siens
        let cx = 0, cy = 0, nb = 0; for (const o of peds) if (o.grp === i && o !== p && o.down === 0) { cx += o.st.x; cy += o.st.y; nb++; }
        if (nb) { p.talk = 1; lookX = cx / nb; lookY = cy / nb; }
      }
    } else if (d < 0.8 && p.sit === 0) {
      // Arrivé : petite pause (un groupe s'arrête plus longtemps pour discuter), puis nouvelle destination dans la même zone ;
      // une personne seule peut plutôt aller s'asseoir sur un banc libre proche (toujours entre SEATS_MIN et SEATS_MAX assises).
      const a = roll(p), b = roll(p); newTarget(p, a, b); p.wait = p.grp === i ? GROUP_TALK_S[0] + b * (GROUP_TALK_S[1] - GROUP_TALK_S[0]) : a * 2.5; dx = dy = 0;
      if (p.grp < 0 && p.sit === 0) {
        const ns = seatedCount(peds);
        if (ns < SEATS_MAX && (ns < SEATS_MIN || b < 0.35)) { const k = freeSeatNear(peds, s.x, s.y, ns < SEATS_MIN ? 90 : 35, p.zone); if (k >= 0) { const q = SEATS[k]; p.seat = k; p.sit = 1; p.sitT = 0; p.tx = q.x + Math.cos(q.h) * SIT_CLEAR; p.ty = q.y + Math.sin(q.h) * SIT_CLEAR; p.wait = 0; } }
      }
    } else { dx /= d; dy /= d; }
    // S'écarte des joueurs ; presse le pas devant une voiture
    for (let k = 0; k < avoid.length; k++) {
      const ax = s.x - avoid[k].x, ay = s.y - avoid[k].y, ad = Math.hypot(ax, ay), reach = avoid[k].fast ? 9 : 2.2;
      if (ad < reach && ad > 0.01) { const w = (1 - ad / reach) * (avoid[k].fast ? 3 : 1.6); dx += ax / ad * w; dy += ay / ad * w; if (avoid[k].fast) speed = 3.6; p.wait = 0; p.talk = 0; lookX = NaN; }
    }
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    CFG.speed = speed;
    stepWalker(s, dx, dy, CFG, NO_CARS, dt);
    // Reste dans sa zone (ne descend pas sur la chaussée) ; en route vers un banc, le banc peut être hors zone
    if (!outside && p.sit === 0) { if (s.x < z[0]) s.x = z[0]; if (s.x > z[1]) s.x = z[1]; if (s.y < z[2]) s.y = z[2]; if (s.y > z[3]) s.y = z[3]; }
    const v = Math.hypot(s.vx, s.vy); p.phase += v * dt * 4.4 / (1 + 0.35 * Math.max(0, Math.min(1, (v - 2.2) / 3))); p.amp = v;   // amp = vitesse (m/s), lue par l'animation
    if (lookX === lookX && v < 0.3) face(s, lookX, lookY, dt);
  }
}
