// Plaquage au sol à deux et prise (T28) : ancrage, caméra du duo, décisions.
import { solDe } from './relief';
import { hypot } from '@shared/maths';
import { acts, bodyOf, type Duo, flashHit, hitAct, hugLulled, hugOfKey, impacts, K_ME, kickBy, NOBODY, pedAct, provoked, reactAct, receivePunch, remoteShielded, safeUntil, setAct, strike, deLoin, sonDe } from './coups';
import { dansAire, margeAire } from '@shared/zones';
import * as THREE from 'three';
import { CAR_CIRCLE_OFF, CAR_CIRCLE_R, ecartV, enHauteur, rayonV } from '@shared/car';
import { sightBlocked } from '@shared/walker';
import { knockPed, type Ped } from '@shared/peds';
import { canKick, canPunch, canTake, stopActing } from '@shared/actor';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE, mindFired, onTaken } from '@shared/npc';
import { befriend, friendOf, unfriend } from '@shared/friend';
import { aloft, BAL_REACH_Z, flying } from '@shared/balloon';
import { EV_TAKEN } from '@shared/emote';
import { staticGap, STATICS, groundAt } from '@shared/world';
import { VENDOR } from '@shared/crepes';
import { epingle } from '@shared/comportements/caracteres/postes';
import { npcCanTake } from '@shared/cibles';
import { ACT_TAKE, ACT_TAKEN, ACT_DUO_A, ACT_DUO_B, type Pose } from '../people';
import { MEME_H, memeNiveau, punchable, PUNCH_IMPACT, PUNCH_REACH, PUNCH_STEP } from '@shared/punch';
import { KICK_IMPACT, KICK_REACH, KICK_STEP } from '@shared/kick';
import { endTake, pickTakeTarget, takeable, TAKE_CD, TAKE_GRAB, TAKE_IMMUNE, TAKE_RISE, TAKE_SAFE_NET } from '@shared/takedown';
import { chokeOpen, DUO_CTRL, DUO_FREE, DUO_MAX_MS, DUO_SEQ, DUO_SOL, DUO_TURN, takeAnchor, duoAtkPos, duoAtkRoot, duoEndAt, duoFreeAt, duoTapAt, duoTgtPos, duoTgtRoot, duoTime, npcChoke, PK, propDiscs, type Disc, type DuoAnchor } from '@shared/duo';
import { releaseAll } from '../input';
import { thud, slap, smack, tumble, whoosh } from '../audio';
import { net, sendNpc, sendTake, sendChoke, sendDuoEnd, sendState } from '../net';
import { DT, ai, allCarStates, fx, meBody, minds, npcTrace, PED_AMB, peds, pedSt, shown, specPos, walker, world, pedVus } from './monde';
import { deboutDe } from './foule';
import { mode, myState } from './voiture';
import { DOUX, dropFriend, hugRelay, lulled, myHits, onHug, PEDK, rescueMe, ridOfKey, RK } from './calins';
import { NPC_BLEND } from './pnj';
import { abri, nowMs, setShake, lerpAngle, shake, footYaw } from './etat';
import { npcReact } from './emoticones';
import { remotes } from './reseau';
import { garde, placeHaut } from './escalade';
import { specSkipEnf, promote } from './foule';
import { coupVu } from './temoins';

export const duos: Duo[] = [];
export const duoOf = (k: number): Duo | undefined => { for (const d of duos) if (d.from === k || d.to === k) return d; return undefined; };
export const duoEl = (d: Duo) => (nowMs - d.t0) / 1000;
export function duoArret(from: number, a: DuoAnchor): void { duoBegin(from, K_ME, a, nowMs, true); whoosh(1); }
/** Fin de l'arrestation : la prise qui durerait encore s'arrête, et me voici debout. */
export function duoRelache(): void {
  const d = duoOf(K_ME); if (d) duoStop(d);
  meBody.duo = 0; meBody.tk = 0; meBody.down = 0; meBody.tilt = 0;
}
const isLocalKey = (k: number) => k > -100;
export const keyOfRemote = (id: number) => id === net.id ? K_ME : RK(id);
export const busy = () => meBody.lock > 0 || meBody.duo > 0;   // bloqué pendant un geste ou une prise au sol (délais et blocage : shared/actor.ts, communs à tous)
const duoDiscs: Disc[] = [];
const duoRng = { r: 777 };
// Ancrage de la prise : dans l'axe de l'attaque s'il y a la place d'aller au sol (décor, mobilier debout, voitures, bord de carte), sinon en tournant autour de la cible
function duoAnchor(sx: number, sy: number, tx: number, ty: number, th: number, haut = 0): DuoAnchor | null {
  return takeAnchor(sx, sy, tx, ty, th, allCarStates, propDiscs(world.props, duoDiscs), haut > 0 ? placeHaut(haut) : undefined);   // camion à crêpes : refusé (shared/duo.ts)
}
// Départ, pour tous les corps : la cible et l'auteur cessent tout geste ; réactions (amis, riposte, groupe, émoji) comme pour un coup
// T1252 : `arret`, la prise d'un policier : ni étranglement, ni message, ni amis qui accourent, ni témoins, ni éclair
function duoBegin(from: number, to: number, a: DuoAnchor, t0 = nowMs, arret = false): Duo {
  const d: Duo = { ...a, from, to, t0, pe: -1, npcPe: -1, thud: false, taps: 0, freed: false, camOff: false, haut: isLocalKey(from) ? bodyOf(from).sur : 0 };
  duos.push(d);
  for (const k of [from, to]) {
    if (!isLocalKey(k)) continue;
    const b = bodyOf(k); b.duo = k === from ? 1 : 2; stopActing(b); b.stag = 0; b.st.vx = b.st.vy = 0; b.wait = Math.max(b.wait, 1);
    if (k >= 0) pedAct[k] = -1; else acts.delete(net.id);
    if (k === K_ME) releaseAll();
    for (let j = impacts.length - 1; j >= 0; j--) if (impacts[j].from === k || impacts[j].to === k) impacts.splice(j, 1);   // coups partis : annulés
  }
  if (isLocalKey(from)) bodyOf(from).tcd = TAKE_CD;
  if (from >= 0 && !arret) d.npcPe = npcChoke(duoRng);   // un personnage étrangle une fois sur deux
  if (from === K_ME) myHits.set(to, nowMs / 1000);
  if (!arret) coupVu(from, to);   // T316
  if (to >= 0 && isLocalKey(from) && friendOf(minds[to], from)) dropFriend(to);
  if (from >= 0 && friendOf(minds[from], to)) dropFriend(from);
  if (to === K_ME && !arret) { rescueMe(from); flashHit(); }
  if (to >= 0 && isLocalKey(from)) { onTaken(minds[to], minds, from, a.c, a.s); provoked(to, from); npcReact(hugOfKey(to), EV_TAKEN); }   // relevé, il se vengera peut-être
  if (to === K_ME && !arret && from >= 0 && from < PED_AMB && net.online) { const q = peds[from].st; sendNpc(from, A_TAKE, 0, 0, q.x, q.y, q.h); }
  return d;
}
// Fin de la prise pour un corps simulé ici : l'auteur reprend la main debout ; la cible, lâchée, est allongée et se relève (TAKE_RISE), puis immunisée (TAKE_IMMUNE)
function duoFreeTarget(d: Duo): void {
  d.freed = true; if (!isLocalKey(d.to)) return;
  const b = bodyOf(d.to); b.duo = 0; b.down = 0.001; b.tk = 1; b.tilt = Math.PI / 2; b.av = 0; b.spin = d.h + Math.PI; b.st.h = b.spin; b.z = 0; b.vz = 0; b.st.vx = b.st.vy = 0;
}
function duoStop(d: Duo): void {
  const k = duos.indexOf(d); if (k >= 0) duos.splice(k, 1);
  if (!d.freed) duoFreeTarget(d);
  if (isLocalKey(d.from)) endTake(bodyOf(d.from));   // délai compté depuis la fin de la prise (B131)
}
// Une voiture de la circulation lancée qui touche l'un des deux corps : la prise s'arrête, les corps simulés ici sont projetés (même code que tout choc).
// Positions tirées de l'ancrage (identiques sur tous les téléphones, la circulation suit le serveur) : chaque téléphone arrête la prise de son côté.
function duoBreak(d: Duo, vx: number, vy: number): void {
  d.freed = true; duoStop(d);
  if (net.online && (d.from === K_ME || d.to === K_ME)) sendDuoEnd();            // B131 : le serveur recompte le délai de l'auteur depuis la casse
  for (const k of [d.from, d.to]) if (isLocalKey(k)) { const b = bodyOf(k); b.tk = 0; b.down = 0; knockPed(b, vx, vy); if (k === K_ME) { thud(1); setShake(1); } else thud(0.6 * deLoin(k)); }
}
// Tout choc de voiture sur un corps : s'il est dans une prise, elle s'arrête et les deux sont projetés ; sinon le choc normal
export function knockKey(k: number, vx: number, vy: number): void { if (k === K_ME && abri) return; const d = duoOf(k); if (d) duoBreak(d, vx, vy); else if (isLocalKey(k)) knockPed(bodyOf(k), vx, vy); }
const duoPts: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
function duoCarHit(d: Duo, el: number): boolean {
  const [ax, ay] = duoAtkPos(d, el), [bx, by] = duoTgtPos(d, el);
  if (d.haut > 0) return false;                                                   // sur la scène ou le cube : aucune voiture n'y monte
  duoPts[0] = [ax, ay]; duoPts[1] = [bx, by]; duoPts[2] = [bx + d.c * 0.6, by + d.s * 0.6]; duoPts[3] = [bx - d.c * 0.6, by - d.s * 0.6];
  for (const a of ai) {
    if (a.v < 2.5 || Math.abs(a.st.x - bx) > 9 || Math.abs(a.st.y - by) > 9) continue;
    const ch = Math.cos(a.st.h), sh = Math.sin(a.st.h);
    for (const o of [CAR_CIRCLE_OFF, 0, -CAR_CIRCLE_OFF]) {
      const cx = a.st.x + ch * o, cy = a.st.y + sh * o;
      if (duoPts.some(([x, y]) => hypot(x - cx, y - cy) < CAR_CIRCLE_R + 0.3)) { duoBreak(d, a.st.vx, a.st.vy); return true; }
    }
  }
  return false;
}
// Personne ne traverse les corps au sol : les autres sont repoussés de l'auteur et du corps allongé
function shoveFrom(s: { x: number; y: number }, px: number, py: number, r: number): void {
  const dx = s.x - px, dy = s.y - py, d = hypot(dx, dy); if (d < r && d > 1e-3) { s.x = px + dx / d * r; s.y = py + dy / d * r; }
}
function duoShove(d: Duo, el: number): void {
  const [ax, ay] = duoAtkPos(d, el), [bx, by] = duoTgtPos(d, el), lying = el > DUO_SOL - 0.3, tenu = isLocalKey(d.to) ? bodyOf(d.to) : null, parti = d.freed && !!tenu && tenu.down <= 0 && tenu.tilt <= 0.3;
  const push = (b: Ped) => { const s = b.st, x0 = s.x, y0 = s.y; if (Math.abs(b.fly.alt - d.haut) > (d.haut > 0 || b.sur > 0 ? MEME_H : BAL_REACH_Z)) return; shoveFrom(s, ax, ay, 0.75); if (b === tenu || parti) { /* relâché, il se relève où il est, sans être poussé de sa propre place (T221 là-haut, B495 au sol) ; debout, elle n'est plus prise */ } else if (lying) for (const u of [-0.6, 0, 0.6]) shoveFrom(s, bx + d.c * u, by + d.s * u, 0.6); else shoveFrom(s, bx, by, 0.75);
    // la place prise au sol grandit d'un coup : qui s'y trouve en est écarté peu à peu
    const ex = s.x - x0, ey = s.y - y0, e = hypot(ex, ey), m = DOUX + hypot(s.vx, s.vy) * DT; if (e > m) { s.x = x0 + ex * m / e; s.y = y0 + ey * m / e; }
    garde(b, x0, y0); };
  for (let i = 0; i < pedVus; i++) { const p = peds[i]; if (p.duo || p.down > 0) continue; push(p); }
  if (mode === 'foot' && !meBody.duo && meBody.down <= 0) push(meBody);
}
export function stepDuos(): void {
  for (let j = duos.length - 1; j >= 0; j--) {
    const d = duos[j], el = duoEl(d);
    if (d.npcPe >= 0 && d.pe < 0 && el >= d.npcPe && chokeOpen(el)) d.pe = el;
    const ct = duoTime(el, d.pe);
    if (el > DUO_MAX_MS / 1000 + 1) { duoStop(d); continue; }
    if (duoCarHit(d, el)) continue;
    if (isLocalKey(d.from)) {
      const b = bodyOf(d.from), [x, y] = duoAtkPos(d, el); b.st.x = x; b.st.y = y; b.st.vx = b.st.vy = 0; b.amp = 0;
      b.st.h = ct < DUO_CTRL ? lerpAngle(b.st.h, d.h, 0.35) : lerpAngle(b.st.h, d.h + DUO_TURN, 0.04);   // au sol, son cap rejoint doucement celui du relevé
    }
    if (isLocalKey(d.to) && !d.freed) {
      const b = bodyOf(d.to), [x, y] = duoTgtPos(d, el); b.st.x = x; b.st.y = y; b.st.vx = b.st.vy = 0; b.amp = 0; b.tilt = 0; b.down = 0; b.z = 0;
      b.st.h = lerpAngle(b.st.h, d.h + Math.PI, 0.3);
    }
    const near = Math.max(0, 1 - hypot(d.ox - walker.x, d.oy - walker.y) / 25);
    if (!d.thud && el >= DUO_SOL - 0.1) { d.thud = true; thud(0.7 * near); tumble(0.6 * near, 0); if (d.to === K_ME || d.from === K_ME) setShake(Math.max(shake, 0.5)); }
    if (d.pe >= 0 && d.taps < DUO_SEQ.taps.length && ct >= DUO_SEQ.taps[d.taps] * PK && ct < DUO_SEQ.lache * PK) {   // abandon : la main libre frappe le sol (claque, petite bouffée)
      d.taps++; slap((0.75 + 0.12 * d.taps) * near); const [tx, ty] = duoTapAt(d); if (d.haut <= 0) fx.puff(tx, ty, nowMs);   // la poussière est au sol
    }
    duoShove(d, el);
    if (!d.freed && el >= duoFreeAt(d.pe)) duoFreeTarget(d);
    if (el >= duoEndAt(d.pe)) duoStop(d);
  }
}
// Pose d'une personne prise dans la séquence : geste, temps dans le clip et racine imposée (shared/duo.ts : la même sur tous les téléphones)
export function duoPose(k: number, p: Pose): Pose {
  const d = duoOf(k); if (!d) return p;
  const el = duoEl(d), ct = duoTime(el, d.pe);
  if (k === d.from) { const [x, y, h] = duoAtkRoot(d, ct, el); p.act = ACT_DUO_A; p.actT = ct; p.ax = x; p.ay = y; p.ah = h; p.tilt = 0; p.speed = 0; }
  else if (ct < DUO_FREE + 0.3) { const [x, y, h] = duoTgtRoot(d, el); p.act = ACT_DUO_B; p.actT = ct; p.ax = x; p.ay = y; p.ah = h; if (!d.freed || !isLocalKey(k)) p.tilt = ct < DUO_FREE ? 0 : p.tilt; p.speed = 0; }
  return p;
}
// --- Caméra de la prise au sol : dès que les deux corps sont à terre elle vient de côté et de haut (T82), de préférence du côté du bras libre de la
// personne tenue, puis revient au relâchement. Fondu en temps réel, sans rendu en plus ; point de vue choisi une fois, jamais dans l'axe des jambes,
// libre de tout décor, voiture et passant (sinon la caméra ne bouge pas) ; si une voiture vient s'y mettre, elle repart en fondu : jamais de saut. ---
// Angles (rad) depuis le travers de la prise : au plus 0,55 de part et d'autre, des deux côtés. Reculs essayés dans l'ordre : [hauteur d'angle (°), distance (m)].
const DUO_CAM_MS = 500, DUO_CAM_ANG = [0, 0.3, -0.3, 0.55, -0.55, Math.PI, Math.PI - 0.3, Math.PI + 0.3, Math.PI - 0.55, Math.PI + 0.55];
const DUO_CAM_VUES = [[45, 2.8], [52, 2.8], [39, 2.8], [52, 2.4], [43, 2.4]], DUO_CAM_Y = 0.35;
export const duoCam = { on: false, k0: 0, t: -1e9, x: 0, y: 0, mx: 0, my: 0, p: new THREE.Vector3(), look: new THREE.Vector3() };
const smo = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const duoCamK = (): number => duoCam.k0 + ((duoCam.on ? 1 : 0) - duoCam.k0) * smo((nowMs - duoCam.t) / DUO_CAM_MS);
function duoCamSet(on: boolean): void { if (on === duoCam.on) return; duoCam.k0 = duoCamK(); duoCam.on = on; duoCam.t = nowMs; }
function duoCamFree(x0: number, y0: number, x1: number, y1: number): boolean {
  if (!dansAire(x1, y1, 0.5) || sightBlocked(x0, y0, x1, y1)) return false;
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-9;
  for (const c of allCarStates) { if (Math.abs(c.x - x0) > 9 || Math.abs(c.y - y0) > 9 || enHauteur(c)) continue; const ch = Math.cos(c.h), sh = Math.sin(c.h);
    for (const o of [ecartV(c), 0, -ecartV(c)]) { const px = c.x + ch * o, py = c.y + sh * o, k = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)); if (hypot(x0 + dx * k - px, y0 + dy * k - py) < rayonV(c) + 0.3) return false; } }
  return true;
}
// Jeu (m) entre un point et le décor plein le plus proche : décor fixe, mobilier debout, voitures, bord de la carte
export function solidClear(x: number, y: number): number {
  let m = margeAire(x, y);
  for (const sh of STATICS) m = Math.min(m, staticGap(sh, x, y));
  for (const q of world.props) if (!q.down) m = Math.min(m, hypot(x - q.x, y - q.y) - q.r);
  for (const c of allCarStates) { if (enHauteur(c)) continue; const ch = Math.cos(c.h), sh = Math.sin(c.h); for (const o of [ecartV(c), 0, -ecartV(c)]) m = Math.min(m, hypot(x - c.x - ch * o, y - c.y - sh * o) - rayonV(c)); }
  return m;
}
function duoCamOk(ex: number, ey: number, targets: readonly (readonly [number, number])[], others: readonly (readonly [number, number])[]): boolean {
  if (solidClear(ex, ey) < 0.9) return false;
  for (const [px, py] of others) if (hypot(px - ex, py - ey) < 0.9) return false;
  for (const [tx, ty] of targets) {
    const dx = tx - ex, dy = ty - ey, L = hypot(dx, dy), n = Math.max(2, Math.ceil(L / 0.2)), use = L - 0.4;
    for (let k = 1; k <= n; k++) { const u = k / n * L; if (u > use) break; if (solidClear(ex + dx * u / L, ey + dy * u / L) < 0.3) return false; }
    for (const [px, py] of others) { const u = Math.max(0, Math.min(use, ((px - ex) * dx + (py - ey) * dy) / L)); if (hypot(ex + dx * u / L - px, ey + dy * u / L - py) < 0.5) return false; }
  }
  return true;
}
function duoCamPlace(d: Duo): boolean {
  const mx = d.ox + d.c * 1.2 + d.s * 0.1, my = d.oy + d.s * 1.2 - d.c * 0.1;   // milieu de la prise : la poitrine de la personne tenue
  const w = (X: number, Z: number): [number, number] => [d.ox + d.c * X + d.s * Z, d.oy + d.s * X - d.c * Z];
  const targets = [w(DUO_SEQ.b - 0.4, 0), w(DUO_SEQ.b + 0.4, 0), w(DUO_SEQ.tap[0], DUO_SEQ.tap[1]), w(0.1, 0.7), w(1.0, 0.7)];
  const others: [number, number][] = [];
  for (let i = 0; i < pedVus; i++) if (i !== d.to && i !== d.from) others.push([peds[i].st.x, peds[i].st.y]);
  for (const r of remotes) { const k = keyOfRemote(r.id); if (k !== d.from && k !== d.to) others.push([r.x, r.y]); }
  const view = footYaw + Math.PI;
  for (const [deg, loin] of DUO_CAM_VUES) {
    const e = deg * Math.PI / 180, dist = loin * Math.cos(e);
    let best = -1, bc = 1e9, bx = 0, by = 0, bwx = 0, bwy = 0;
    for (let i = 0; i < DUO_CAM_ANG.length; i++) {
      const a = DUO_CAM_ANG[i], X = Math.sin(a), Z = -Math.cos(a), wx = d.c * X + d.s * Z, wy = d.s * X - d.c * Z, x = mx + wx * dist, y = my + wy * dist;
      const sw = Math.abs(Math.atan2(Math.sin(Math.atan2(wy, wx) - view), Math.cos(Math.atan2(wy, wx) - view)));
      // le côté du bras libre d'abord, puis le plus de travers et le moins de tour depuis la vue en cours
      const cost = (Math.cos(a) > 0 ? 0 : 4) + Math.abs(X) * 2 + (sw > Math.PI / 2 ? 1.5 : 0) + sw * 0.5;
      if (cost >= bc || !duoCamOk(x, y, targets, others)) continue;
      best = i; bc = cost; bx = x; by = y; bwx = wx; bwy = wy;
    }
    if (best < 0) continue;
    // T1252 : au-dessus du sol de la prise (la Butte est en relief) ; sur une estrade, sa hauteur est déjà dans le dessin
    const sol = d.haut > 0 ? 0 : groundAt(mx, my);
    duoCam.x = bx + bwx * 0.5; duoCam.y = by + bwy * 0.5; duoCam.mx = mx; duoCam.my = my; duoCam.p.set(bx, sol + DUO_CAM_Y + loin * Math.sin(e), -by); duoCam.look.set(mx, sol + DUO_CAM_Y, -my); return true;
  }
  return false;
}
// Point de vue que prendrait la caméra pour une prise sur quelqu'un debout en (ox, oy), attaqué au cap h (tests) : null sans ancrage, p nul sans point de vue.
export function duoCamEssai(ox: number, oy: number, h: number) {
  const an = duoAnchor(ox - Math.cos(h) * 1.1, oy - Math.sin(h) * 1.1, ox, oy, h + Math.PI); if (!an) return null;
  const garde = { x: duoCam.x, y: duoCam.y, mx: duoCam.mx, my: duoCam.my }, p = duoCam.p.clone(), look = duoCam.look.clone();
  const ok = duoCamPlace({ ...an, from: K_ME, to: 0 } as Duo);
  const r = { c: an.c, s: an.s, p: ok ? duoCam.p.toArray() : null, look: duoCam.look.toArray() };
  Object.assign(duoCam, garde); duoCam.p.copy(p); duoCam.look.copy(look);
  return r;
}
export function duoCamStep(): void {
  const d = duoOf(K_ME); let want = false;
  if (d && !d.camOff) {
    const el = duoEl(d); want = el >= DUO_SOL - 0.25 && duoTime(el, d.pe) < DUO_SEQ.lache * PK;
    if (want && (duoCam.on ? !duoCamFree(duoCam.mx, duoCam.my, duoCam.x, duoCam.y) : !duoCamPlace(d))) { d.camOff = true; want = false; }
  }
  duoCamSet(want);
}
// La seconde pression (ÉTRANGLER) : seulement l'auteur, une fois au sol, pendant l'attente
export const chokeMine = () => { const d = duoOf(K_ME); return !!d && d.from === K_ME && d.pe < 0 && chokeOpen(duoEl(d)); };
// Un promeneur plaque au sol un corps local : mêmes conditions que pour moi ; false s'il n'y a pas la place (geste annulé)
export function npcDuo(k: number, to: number): boolean {
  const a = bodyOf(k), b = bodyOf(to);
  if (!npcCanTake(a, b, hugLulled(to)) || (to === K_ME && mode !== 'foot')) return false;   // shared/cibles.ts
  const an = duoAnchor(a.st.x, a.st.y, b.st.x, b.st.y, b.st.h, a.sur); if (!an) { a.tcd = 1; return false; }
  duoBegin(k, to, an); whoosh(0.5 * sonDe(k, to)); return true;
}
// Cible valable devant moi : promeneur ou joueur à pied debout, non protégé ; la plus proche
export function findTake(): { ped: number; rid: number; x: number; y: number } | null {
  // T594 : pas de plaquage sur une pente, on n'y a pas la place
  if (walker.z) return null;
  const si = meBody.sur > 0 ? -1 : pickTakeTarget(walker.x, walker.y, walker.h, specPos, specSkipEnf);   // la foule est au sol
  const pi = pickTakeTarget(walker.x, walker.y, walker.h, pedSt, i => !shown(i) || !takeable(peds[i]) || !memeNiveau(meBody, peds[i]) || peds[i].lull > 0 || flying(peds[i].fly));
  // un spectateur du concert plus proche que tout autre : il sortira de la foule au moment du geste (ped = -2 - rang du spectateur)
  if (si >= 0) { const ds = hypot(specPos[si].x - walker.x, specPos[si].y - walker.y);
    if (ds < (pi >= 0 ? hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9)) { const s = deboutDe(si); return { ped: -2 - si, rid: 0, x: s ? s.x : specPos[si].x, y: s ? s.y : specPos[si].y }; } }
  // entre joueurs, seulement au sol : le message ne dit pas la hauteur de la prise (B492)
  const ri = meBody.sur > 0 ? -1 : pickTakeTarget(walker.x, walker.y, walker.h, remotes, i => remotes[i].m !== 0 || remotes[i].tilt > 0.3 || remotes[i].fy > 0.05 || solDe(remotes[i]) > 0.6 || remoteShielded(remotes[i].id));
  const dp = pi >= 0 ? hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9, dr = ri >= 0 ? hypot(remotes[ri].x - walker.x, remotes[ri].y - walker.y) : 1e9;
  if (pi < 0 && ri < 0) return null;
  return dp <= dr ? { ped: pi, rid: 0, x: pedSt[pi].x, y: pedSt[pi].y } : { ped: -1, rid: remotes[ri].id, x: remotes[ri].x, y: remotes[ri].y };
}
/** Le bouton PLAQUER : quelqu'un à portée, et la place de l'allonger (la règle de duoAnchor, celle de npcDuo pour un promeneur). */
export function peutPlaquer(): boolean {
  if (!upright() || flying(meBody.fly)) return false;
  const t = findTake(); return t !== null && duoAnchor(walker.x, walker.y, t.x, t.y, 0, meBody.sur) !== null;
}
export const upright = () => mode === 'foot' && meBody.down <= 0 && meBody.stag <= 0 && meBody.tk === 0 && !busy(), canAct = () => upright() && !lulled();
export function takedown(): void {
  const md = duoOf(K_ME);
  if (md) { if (chokeMine()) { md.pe = duoEl(md); if (!isLocalKey(md.to)) sendChoke(); } return; }   // au sol : la seconde pression étrangle
  if (!canAct() || !canTake(meBody) || flying(meBody.fly)) return;
  const t = findTake(); if (!t) return;
  if (t.ped <= -2) { t.ped = promote(-2 - t.ped); if (t.ped < 0) return; }
  const to = t.ped >= 0 ? t.ped : RK(t.rid);
  const th = isLocalKey(to) ? bodyOf(to).st.h : remotes.find(r => r.id === t.rid)?.h ?? 0;
  const an = duoAnchor(walker.x, walker.y, t.x, t.y, th, meBody.sur);
  if (!an) { meBody.tcd = 0.4; whoosh(0.3); return; }                             // pas la place d'aller au sol : refus bref
  whoosh(0.5);
  duoBegin(K_ME, to, an);
  if (!isLocalKey(to)) { sendState(myState()); sendTake(t.rid, an); }             // le serveur vérifie et relaie : la cible et les autres jouent la même séquence
}
// Prise relayée par le serveur : la mienne (déjà commencée ici), une où je suis la cible, ou une entre deux autres joueurs
net.onTake = (from, to, a) => {
  const kf = keyOfRemote(from), kt = keyOfRemote(to);
  if (from === net.id) return;
  const an: DuoAnchor = { ...a, c: Math.cos(a.h), s: Math.sin(a.h) };
  safeUntil.set(to, nowMs + (duoFreeAt(-1) + TAKE_RISE + TAKE_IMMUNE) * 1000);
  if (duoOf(kf) || duoOf(kt)) return;
  if (to === net.id && (abri || mode !== 'foot' || meBody.down > 0 || aloft(meBody.fly) || meBody.duo)) return;   // à l'abri, déjà au sol ou en voiture ici : rien à jouer
  duoBegin(kf, kt, an);
};
net.onTakeNo = () => { const d = duoOf(K_ME); if (d && d.from === K_ME && !isLocalKey(d.to)) { d.freed = true; duoStop(d); meBody.tcd = 0.7; } };
net.onChoke = from => {
  const d = duoOf(keyOfRemote(from)); if (!d || d.pe >= 0 || from === net.id) return;
  d.pe = Math.max(DUO_SOL, duoEl(d)); safeUntil.set(ridOfKey(d.to), d.t0 + (duoFreeAt(d.pe) + TAKE_RISE + TAKE_IMMUNE) * 1000);
};
// Un promeneur a agi sur un autre joueur (sur son téléphone, qui fait autorité sur son propre corps) : mon promeneur i rejoint la pose
// annoncée et joue le même geste ; la réaction du joueur (recul, chute) arrive par ses instantanés.
net.onNpc = (from, i, k, c, r, x, y, h) => {
  if (i < 0 || i >= PED_AMB || from === net.id) return;                          // places de réserve du concert : locales à chaque téléphone
  if (k === A_PUNCH || k === A_KICK) npcTrace.in = { i, x, y, t: nowMs };
  if (k === 5) {                                                                  // T22 : il suit (ou quitte) ce joueur
    if (c) { if (friendOf(minds[i], RK(from))) unfriend(minds[i]); return; }
    if (i === VENDOR || epingle(i)) return;                                                     // le vendeur reste à son comptoir (T26)
    const q = peds[i]; if (hypot(x - q.st.x, y - q.st.y) > 1 && q.down <= 0) { q.st.x = x; q.st.y = y; q.st.h = h; q.st.vx = q.st.vy = 0; }   // là où il a été câliné
    befriend(minds[i], minds, RK(from)); return;
  }
  const q = peds[i], m = minds[i], d = hypot(x - q.st.x, y - q.st.y); q.st.h = h; q.st.vx = q.st.vy = 0; q.wait = Math.max(q.wait, 1);
  // Rejoint la pose annoncée en 0,3 s (glissé, pas de téléportation) ; s'il en est très loin (simulations divergentes), il y est placé
  if (d < 6 && q.down <= 0) Object.assign(q.lg, { x0: q.st.x, y0: q.st.y, x1: x, y1: y, t: 0, dur: NPC_BLEND, v: d / NPC_BLEND }); else { q.st.x = x; q.st.y = y; }
  m.act = k; m.n = 0; mindFired(m);                                               // il reste sur place le temps du geste
  if (k === A_PUNCH) { setAct(i, hitAct(false, c), nowMs - PUNCH_IMPACT * 1000); acts.set(from, [reactAct(false, c, r), nowMs]); }
  else if (k === A_KICK) { setAct(i, hitAct(true, c), nowMs - KICK_IMPACT * 1000); acts.set(from, [reactAct(true, c, r), nowMs]); }
  else if (k === A_TAKE) { setAct(i, ACT_TAKE, nowMs - TAKE_GRAB * 1000); acts.set(from, [ACT_TAKEN, nowMs]); safeUntil.set(from, nowMs + TAKE_SAFE_NET * 1000); }
  else if (k === A_HUG) { onHug(PEDK(i), from); hugRelay.add(PEDK(i)); }
};
// T22 : l'ami (promeneur i) du joueur `from` frappe ou plaque le joueur `to` ; validé par le serveur et envoyé à tous.
// La cible s'applique l'effet ; les autres voient le promeneur rejoindre la pose et faire le geste, et la cible réagir.
net.onGuard = (from, i, to, k, c, r, dx, dy, x, y, h) => {
  if (i < 0 || i >= PED_AMB) return;
  const fall = r === 2 ? 2 : 1;
  if (from !== net.id) {                                                          // chez moi, le geste de mon ami est déjà joué
    const q = peds[i], d = hypot(x - q.st.x, y - q.st.y); q.st.h = h; q.st.vx = q.st.vy = 0;
    if (d < 6 && q.down <= 0) Object.assign(q.lg, { x0: q.st.x, y0: q.st.y, x1: x, y1: y, t: 0, dur: NPC_BLEND, v: d / NPC_BLEND }); else { q.st.x = x; q.st.y = y; }
    const m = minds[i]; m.act = k; m.n = 0; mindFired(m);
    setAct(i, k === A_PUNCH ? hitAct(false, c) : k === A_KICK ? hitAct(true, c) : ACT_TAKE, nowMs - (k === A_PUNCH ? PUNCH_IMPACT : k === A_KICK ? KICK_IMPACT : TAKE_GRAB) * 1000);
  }
  if (to === net.id) {
    // Attaquant NOBODY : ce promeneur appartient au téléphone de `from`, qui a déjà tout annoncé. Chez moi, ni nouveau relais (sendNpc),
    // ni défense de mes amis contre une copie locale qu'ils ne pourraient pas frapper chez les autres (revue T22 : téléphones cohérents)
    if (mode !== 'foot' || meBody.down > 0 || aloft(meBody.fly)) return;
    receivePunch(NOBODY, K_ME, fall, dx, dy, c, k === A_KICK || k === A_TAKE);   // T28 : un ami ne plaque plus un autre joueur (il donne un coup de pied) ; ancien message traité pareil
    return;
  }
  if (k === A_TAKE) { acts.set(to, [ACT_TAKEN, nowMs]); safeUntil.set(to, nowMs + TAKE_SAFE_NET * 1000); }
  else acts.set(to, [reactAct(k === A_KICK, c, fall), nowMs]);
  if (from === net.id) smack(0.6);
};
// Tests : le promeneur i frappe (poing, pied) ou plaque le joueur, exactement comme le joueur le fait (mêmes fonctions, mêmes effets)
export function pedDo(i: number, kind: 'punch' | 'take' | 'kick', c = -1): boolean {
  const b = peds[i];
  if (net.online || !shown(i) || !punchable(b) || !memeNiveau(meBody, b) || hugLulled(i)) return false;
  const d = hypot(walker.x - b.st.x, walker.y - b.st.y);
  if (kind === 'punch') { if (d > PUNCH_REACH + PUNCH_STEP || !canPunch(b)) return false; strike(i, K_ME, c); return true; }
  if (kind === 'kick') { if (d > KICK_REACH + KICK_STEP || !canKick(b)) return false; kickBy(i, K_ME, c); return true; }
  if (lulled() || flying(meBody.fly)) return false;
  return npcDuo(i, K_ME);
}
// Tests : pose le promeneur i en (x, y), cap h, immobile (il repart de lui-même une fois relevé)
export function holdPed(i: number, x: number, y: number, h: number): void {
  Object.assign(peds[i].st, { x, y, h, vx: 0, vy: 0 });
  Object.assign(peds[i], { wait: 30, tx: x, ty: y, stag: 0, down: 0, tilt: 0, safe: 0, tk: 0, lull: 0, amp: 0 });
}
