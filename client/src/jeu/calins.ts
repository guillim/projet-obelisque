// Autres joueurs, câlins face à face, amis (T22), ballons cœur (T25).
import { entreEux, type Heurts, BRANCHE } from '@shared/comportements/bousculade-pnj';
import { CYCLISTE } from '@shared/comportements/caracteres/postes';
import { SANS_VELO } from '@shared/comportements/caracteres/velo';
import { caracteres } from './caracteres';
import { enRixe } from './rixe';
import { pretes } from './police-chasse';
import { solDe } from './relief';
import { hypot } from '@shared/maths';
import type { Range } from './rang-joueurs';
import { driving, mode, myState } from './voiture';
import * as THREE from 'three';
import { HUG_MS } from '@shared/proto';
import { BODY_R } from '@shared/peds';
import { collideStatics } from '@shared/walker';
import { free, lunging } from '@shared/actor';
import type { VueChute } from '@shared/chute';
import { HUG_GESTURE_S, HUG_NEAR, HUG_PART, HUG_PART_S, HUG_SIDE, HUG_TURN_S, hugApart, hugGoal, hugGoalNet, hugPart, hugPlace, hugSkew, lullBody, hugStep, hugTurn, type HugGoal } from '@shared/hug';
import { A_HUG, coupRendu, onHugged } from '@shared/npc';
import { befriend, provokedBy, rescue, unfriend, type Lead } from '@shared/friend';
import { aloft, BAL_PED_CD, BAL_REACH_Z, endFlight, flying, holding, lowBody, lowCars, startFlight, takeBalloon, BALLOON_SPOTS } from '@shared/balloon';
import { EV_HUGGED } from '@shared/emote';
import { pushFromProps } from '@shared/world';
import { VENDOR } from '@shared/crepes';
import { epingle } from '@shared/comportements/caracteres/postes';
import { releaseAll } from '../input';
import { thud, whoosh } from '../audio';
import { net, sendBalloon, sendHug, sendNpc, sendState } from '../net';
import { allCarStates, avoid, balloons, cars, crepes, DT, meBody, minds, PED_AMB, PED_N, pedFlyIn, pedGo, peds, shown, SLOT_MAX, SLOT_ME, SLOT_PED, SLOT_REMOTE, walker, world } from './monde';
import { bodyOf, K_ME, keyOfHug, NOBODY } from './coups';
import type { LoinArc } from './arc-vue';
import { canAct, knockKey } from './plaquage';
import { NPC_BLEND } from './pnj';
import { abri, setShake, nowMs, lerpAngle, nearPlayer, nearSpec, setNearPlayer, nearBal, setNearBal } from './etat';
import { npcReact } from './emoticones';
import { marquer } from './emus';
import { remotes } from './reseau';
import { enChemin, garde, pasDe } from './escalade';
import { MEME_H, memeNiveau } from '@shared/punch';
import { placePossible, promote } from './foule';
import { DEVANT, jeBouscule, toucher } from './bousculade';
import { razBouscule } from '@shared/bousculade';

// --- Autres joueurs ---
export interface RemoteVisual extends Range { slot: number; label: THREE.Sprite | null; x: number; y: number; phase: number; name: string; color: number; chute: VueChute; arc: LoinArc }
export const freeSlots = Array.from({ length: SLOT_MAX - SLOT_REMOTE }, (_, i) => SLOT_MAX - 1 - i);   // les plus petits numéros d'abord
export const remoteVisuals = new Map<number, RemoteVisual>();


// --- Câlins : 5 s de léthargie pour la personne câlinée, avec des cœurs au-dessus de sa tête ---
export const hitAt = new Map<number, number>();
net.onHit = (vx, vy) => { if (!abri && mode === 'foot' && !aloft(meBody.fly)) { knockKey(K_ME, vx, vy); thud(1); setShake(1); } };
export const hugged = new Map<number, number>();            // identifiant → fin de la léthargie
export const posing = new Map<number, number>();            // identifiant → fin du geste de câlin
// Câlin face à face (T33b, shared/hug.ts) : partenaire du couple en cours (les deux sens), qui a pris l'initiative, but figé de chaque corps que ce
// téléphone déplace, et secondes de simulation écoulées (le rapprochement ne dépend pas de l'horloge)
export const hugPair = new Map<number, number>(), hugLead = new Set<number>(), hugGoals = new Map<number, HugGoal>(), hugT = new Map<number, number>(), hugDebut = new Map<number, number>(), hugRelay = new Set<number>();   // hugRelay : promeneurs d'un autre téléphone
export let hugCd = 0, lullFrom = '';
/** Qui m'a pris dans ses bras, quand ce n'est pas un nom (un pseudo ne peut pas contenir « # »). */
export const PASSANT = '#passant', JOUEUR = '#joueur';
export const SPEC_HUG = -7777;                              // nearPlayer : le plus proche est un spectateur du concert (nearSpec)
// Identifiants de câlin : joueurs (net.id), promeneur i (PEDK(i))
export const PEDK = (i: number) => -1000 - i, pedOfHug = (id: number) => id <= -1000 ? -1000 - id : -1;
export const lulled = () => (hugged.get(net.id) ?? 0) > nowMs;
export function onHug(from: number, to: number, m?: { x: number; y: number; x2: number; y2: number }): void {
  if (to === net.id && abri) return;
  { const k = keyOfHug(to); if (k !== NOBODY && aloft(bodyOf(k).fly) && bodyOf(k).sur <= 0) return; }           // en l'air au ballon : personne ne vous câline (T25)
  if (from === net.id) hugWith.set(to, nowMs); else if (to === net.id) hugWith.set(from, nowMs);
  // Câlin rendu pendant le geste (T5) : les deux s'étreignent déjà. Le geste dure plus longtemps, mais la place, l'axe et l'âge du rapprochement
  // restent ceux du premier câlin : repartir de zéro reprenait le pas de côté depuis la place déjà décalée et défaisait le cap de l'étreinte
  // (hugSkew), si bien que les deux corps pivotaient de 16° en deux images et qu'un poignet sautait de 0,117 m au plus (mesuré, t5).
  const rendu = hugPair.get(from) === to && hugPair.get(to) === from && (posing.get(from) ?? 0) > nowMs && (posing.get(to) ?? 0) > nowMs;
  hugged.set(to, nowMs + HUG_MS); posing.set(from, nowMs + HUG_GESTURE_S * 1000); posing.set(to, nowMs + HUG_GESTURE_S * 1000);
  hugPair.set(from, to); hugPair.set(to, from); hugLead.add(from); hugLead.delete(to);
  if (!rendu) {
    for (const id of [from, to]) { hugGoals.delete(id); hugT.set(id, 0); hugDebut.set(id, nowMs); }
    // entre joueurs : le but de mon joueur vient des positions jointes par le serveur, les mêmes pour l'autre téléphone (une place, un axe)
    if (m && m.x2 !== undefined && (from === net.id || to === net.id)) hugGoals.set(net.id, hugGoalNet(m, from === net.id));
  }
  const fk = keyOfHug(from), tk = keyOfHug(to);
  if (fk >= 0) marquer(fk); if (tk >= 0) marquer(tk);                           // T401 : pas de bagarre pour eux avant un moment
  if (to === net.id) {
    lullFrom = pedOfHug(from) >= 0 ? PASSANT : net.roster.get(from)?.name ?? JOUEUR; releaseAll();
    const pi = pedOfHug(from); if (pi >= 0 && pi < PED_AMB && net.online) { const q = peds[pi].st, g = hugPlace(hugGoal(q, walker.x, walker.y, true)); sendNpc(pi, A_HUG, 0, 0, g.x, g.y, Math.atan2(g.uy, g.ux)); }   // les autres voient le câlin du promeneur, là où il s'arrête (T33b)
  }
  if (tk >= 0) lullBody(peds[tk]);                                                 // shared/hug.ts
  if (tk >= 0 && fk !== NOBODY) npcReact(to, EV_HUGGED);   // émoji : seulement si celui qui câline a un corps ici (comme les coups)
  if (tk >= 0) onHugged(minds[tk], fk, minds);                                               // il rendra peut-être le câlin
  if (fk === K_ME && tk >= 0) makeFriend(tk, K_ME);                                          // T22 : il devient mon ami et me suit
}
// --- Amis (T22, shared/friend.ts) : qui est câliné par un joueur le suit 2 min, des cœurs au-dessus de la tête, et le défend ---
// Clé d'un autre joueur comme cible ou personne suivie (les promeneurs : rang ≥ 0, moi K_ME)
export const RK = (id: number) => -100 - id, ridOfKey = (k: number) => k <= -100 ? -100 - k : -1;
// Le vendeur du camion à crêpes (T26) reçoit le câlin comme tout le monde (cœurs, léthargie de 5 s sur place) mais ne devient
// l'ami de personne : il ne quitte pas son comptoir.
function makeFriend(k: number, lead: number): void {
  if (k === VENDOR || epingle(k)) return;
  const old = befriend(minds[k], minds, lead); if (!minds[k].fr) return;
  // là-haut, rien : le message ne dit pas la hauteur, les autres le poseraient au sol, dans la scène (B492)
  if (lead === K_ME && k >= 0 && k < PED_AMB && net.online && peds[k].sur <= 0) { const q = peds[k].st; sendNpc(k, 5, 0, 0, q.x, q.y, q.h); }    // les autres le voient me suivre, depuis sa pose
  if (old && lead === K_ME && net.online) { const j = minds.indexOf(old); if (j >= 0 && j < PED_AMB) sendNpc(j, 5, 1, 0, 0, 0, 0); }
}
export function dropFriend(k: number): void {
  const m = minds[k]; if (m.fr <= 0) return;
  if (m.fl === K_ME && k >= 0 && k < PED_AMB && net.online) sendNpc(k, 5, 1, 0, 0, 0, 0);
  unfriend(m);
}
// Mes coups qui ont porté (clé locale, ou RK(id) d'un autre joueur) → instant en s : qui j'ai frappé, mes amis ne le frappent pas (revue T22)
export const myHits = new Map<number, number>();
const hitByMe = (k: number) => myHits.get(k) ?? -1e9;
const groupOf: number[] = [];
// Je viens d'être frappé ou plaqué par `from` (clé locale, ou RK(id) d'un autre joueur) : mes amis proches viennent me défendre,
// seulement si je suis la victime (je n'ai frappé ni lui ni son groupe dans les FRIEND_PROVOKED s)
export function rescueMe(from: number): void {
  if (from === NOBODY) return;
  groupOf.length = 0;
  if (from >= 0 && peds[from].grp >= 0) for (let j = 0; j < PED_N; j++) if (peds[j].grp === peds[from].grp) groupOf.push(j);
  const provoked = provokedBy(hitByMe, from, groupOf, nowMs / 1000) || coupRendu(minds, from, K_ME);   // T314 : il me rend mon coup
  rescue(minds, K_ME, from, j => j !== from && shown(j) && hypot(peds[j].st.x - walker.x, peds[j].st.y - walker.y) < 14, provoked);
}
// Position de la personne suivie : moi (à pied ou en voiture), ou un autre joueur ; null si elle a disparu. En vol (ballon, T25), on
// suit sa position au sol : l'ami marche sous elle sans s'envoler (il ne prend jamais de ballon) et l'attend là où elle se pose.
const leadTmp: Lead = { x: 0, y: 0, h: 0, v: 0, car: false };
export function leadOf(k: number): Lead | null {
  if (k === K_ME) {
    if (mode === 'car') { const c = cars[driving].s; Object.assign(leadTmp, { x: c.x, y: c.y, h: c.h, v: 0, car: true, z: 0 }); }
    else Object.assign(leadTmp, { x: walker.x, y: walker.y, h: walker.h, v: hypot(walker.vx, walker.vy), car: false, z: meBody.fly.ph === 0 ? meBody.fly.alt : 0 });
    return leadTmp;
  }
  const id = ridOfKey(k); if (id < 0 || !net.online) return null;
  const r = remotes.find(q => q.id === id); if (!r) return null;
  Object.assign(leadTmp, { x: r.x, y: r.y, h: r.h, v: 0.8, car: r.m === 1, z: r.bh ? 0 : r.fy }); return leadTmp;             // vitesse inconnue : il garde un pas de marche
}
net.onHug = onHug;
// --- Câlin face à face (T33b) : rapprochement, cap et fin du geste, pour tout corps que ce téléphone déplace (moi, promeneur, ami) ---
const hugWith = new Map<number, number>();           // partenaire de mon dernier câlin → début du geste (ms) : la séparation reste douce un moment
export function endHug(id: number): void { for (const i of [id, hugPair.get(id) ?? id]) { posing.delete(i); hugPair.delete(i); hugLead.delete(i); hugGoals.delete(i); hugT.delete(i); hugDebut.delete(i); } }
// Deux promeneurs relâchés (T76) : serrés à moins que ce qu'ils tolèrent entre eux, ils s'écartent en douceur avant de repartir (avec moi, c'est hugPush)
const hugOut = new Map<number, { q: number; t: number }>();
function sweepHugs(): void { for (const [id, until] of posing) if (until <= nowMs) { const q = hugPair.get(id); if (q !== undefined && q !== net.id && keyOfHug(id) >= 0 && !hugRelay.has(id)) hugOut.set(id, { q, t: 0 }); posing.delete(id); hugPair.delete(id); hugLead.delete(id); hugGoals.delete(id); hugT.delete(id); hugDebut.delete(id); hugRelay.delete(id); } for (const [id, t0] of hugWith) if (nowMs - t0 > 6000) hugWith.delete(id); }
// Séparation joueur / partenaire de câlin (T33b). Pendant le geste : plancher HUG_FLOOR (on peut être serrés, T76, pas dedans). Ensuite et pendant 6 s : l'écart
// ne diminue jamais et ne grandit qu'à la vitesse de hugApart, qui part de zéro à la fin du geste (sinon le couple « saute » à 0,8 m, ou l'on traverse
// l'autre en marchant sur lui). `d` : écart actuel (m) ; `r` : pas écoulés depuis la fin du geste. Frappé ou renversé en pleine étreinte (HUG_HIT_V) :
// les deux sont serrés, je repousse l'autre aussi vite que le coup me projette, sinon je glisserais le long de lui, épaule dans l'épaule.
const HUG_FLOOR = hypot(HUG_NEAR, HUG_SIDE) - 0.05, HUG_HIT_V = 5, hugGap = new Map<number, { g: number; n: number; r: number }>();
let hugN = 0;
function hugPush(id: number, push: number, d: number): number {
  if (hugWith.get(id) === undefined) return push;
  const gesture = (posing.get(net.id) ?? 0) > nowMs && hugPair.get(net.id) === id, last = hugGap.get(id);
  // écart du pas précédent (sinon : pas de mémoire, séparation normale)
  const suite = last !== undefined && last.n === hugN - 1, prev = suite ? last.g : 0.8, r = gesture ? 0 : suite ? last.r + 1 : 1e3;
  const p = Math.max(0, Math.min(push, (gesture ? HUG_FLOOR : prev + (meBody.stag > 0 || meBody.down > 0 ? HUG_HIT_V : hugApart(r * DT)) * DT) - d));
  hugGap.set(id, { g: d + p, n: hugN, r }); return p;
}
function hugPartnerPos(id: number): { x: number; y: number } | null {
  const q = hugPair.get(id); if (q === undefined) return null;
  const pk = keyOfHug(q); if (pk !== NOBODY) { if (pk >= 0 && !shown(pk)) return null; return bodyOf(pk).st; }
  const r = remotes.find(o => o.id === q); if (!(r && r.m === 0 && r.tilt <= 0.3 && r.fy <= BAL_REACH_Z)) return null;
  return r;
}
// Rang, dans le rendu, de la personne que `id` câline (−1 : personne, ou pas affichée) : l'étreinte se pose sur son dos (T76)
export function hugSlot(id: number): number {
  const q = hugPair.get(id); if (q === undefined) return -1;
  const pi = pedOfHug(q); return q === net.id ? SLOT_ME : pi >= 0 ? SLOT_PED + pi : remoteVisuals.get(q)?.slot ?? -1;
}
// Cap de rendu d'un joueur distant pendant le câlin : il se tourne vers son partenaire en HUG_TURN_S (son propre téléphone le fait aussi, mais 130 ms plus tard)
export function faceHug(id: number, h: number, x: number, y: number): number {
  const until = posing.get(id) ?? 0; if (until <= nowMs) return h;
  const p = hugPartnerPos(id); if (!p) return h;
  const age = (nowMs - (hugDebut.get(id) ?? nowMs)) / 1000, k = Math.min(1, age / HUG_TURN_S);
  return lerpAngle(h, Math.atan2(p.y - y, p.x - x) + hugSkew(hypot(p.x - x, p.y - y), age), k * k * (3 - 2 * k));
}
// Rien ne se traverse : promeneurs (ils cèdent) et autres joueurs (c'est moi qui suis repoussé), aussi quand je titube ou que je suis projeté (T33b : un coup en plein câlin ne fait plus traverser le partenaire)
/** m par pas, en plus de l'allure de chacun : deux corps trop proches (après un geste, une chute, une descente) s'écartent sans bond (T221, T240). */
export const DOUX = 0.05;
// m : plus serrés que cela, je recule aussi de toute la correction ; acculé, il ne peut pas céder sa part, et en courant sur lui je le traversais
const SERRE = 0.5;
/** T1316 : on se touche sans se bousculer : mon ami à mes côtés, mon partenaire de câlin, la file où j'attends aussi ; et qui se bat contre
 *  moi : en courant je leur échappe (T400), les heurter en partant ne me retient pas. */
const entreNous = (i: number): boolean => (minds[i].fr > 0 && minds[i].fl === K_ME) || minds[i].bg?.cible === K_ME || hugWith.has(PEDK(i)) || (crepes.line.includes(crepes.n) && crepes.line.includes(i));
export function sepFromPeople(): void {
  const mx = walker.x, my = walker.y;
  // T1222 : pendant l'étreinte je tiens ma place (stepHugs). Un tiers trop proche me repoussait, l'étreinte me ramenait, à chaque pas :
  // le couple tremblait. C'est au tiers de céder tout l'écart, un autre joueur le fait sur son téléphone.
  const tenu = (posing.get(net.id) ?? 0) > nowMs ? hugPair.get(net.id) : undefined, heurte = jeBouscule();
  for (let i = 0; i < PED_N; i++) { const pd = peds[i]; if (!shown(i)) continue; const tiers = tenu !== undefined && tenu !== PEDK(i); const dx = pd.st.x - walker.x, dy = pd.st.y - walker.y, d = hypot(dx, dy); if (pd.down === 0 && Math.abs(pd.fly.alt - meBody.fly.alt) < 1 && memeNiveau(meBody, pd) && d < 0.8 + DEVANT && d > 0.01) { if (heurte && !entreNous(i)) toucher(dx, dy, pd.st.vx, pd.st.vy, d < 0.8); if (d >= 0.8) continue; const px = pd.st.x, py = pd.st.y, o = Math.min(hugPush(PEDK(i), 0.8 - d, d), DOUX + (hypot(walker.vx, walker.vy) + hypot(pd.st.vx, pd.st.vy)) * DT) / d, c = crepes.passe >= 0 && (i === crepes.passe || i === VENDOR) && d > SERRE ? 0 : tiers ? 1 : 0.7, e = tiers ? 0 : d > SERRE ? 1 - c : 1; pd.st.x += dx * o * c; pd.st.y += dy * o * c; garde(pd, px, py); walker.x -= dx * o * e; walker.y -= dy * o * e; } }
  for (const r of remotes) { const ry = r.fy + solDe(r); if (r.m !== 0 || (tenu !== undefined && tenu !== r.id) || Math.abs(ry - meBody.fly.alt) >= (walker.z ? 1.5 : 1) || (!walker.z && meBody.sur > 0 && Math.abs(ry - meBody.sur) > MEME_H)) continue; const dx = walker.x - r.x, dy = walker.y - r.y, d = hypot(dx, dy); if (d < 0.8 + DEVANT && d > 0.01) { if (heurte && r.tilt <= 0.3 && !hugWith.has(r.id)) toucher(-dx, -dy, r.vx ?? 0, r.vy ?? 0, d < 0.8); if (d >= 0.8) continue; const o = Math.min(hugPush(r.id, 0.8 - d, d), DOUX + (hypot(walker.vx, walker.vy) + hypot(r.vx ?? 0, r.vy ?? 0)) * DT) / d; walker.x += dx * o; walker.y += dy * o; } }
  if (crepes.passe >= 0) collideStatics(walker);                                  // écarté par qui sort du camion : jusqu'à la paroi, pas dedans
  garde(meBody, mx, my);
}
// Au ballon à moins de BAL_REACH_Z : ni voiture ni personne ne se traverse (on glisse à côté, voir shared/balloon.ts)
export function sepVolBas(): void {
  lowCars(walker, allCarStates, DT);
  for (let i = 0; i < PED_N; i++) { const p = peds[i]; if (shown(i) && p.down === 0 && !aloft(p.fly)) lowBody(walker, p.st.x, p.st.y, DT); }
  for (const r of remotes) if (r.m === 0 && r.tilt <= 0.3 && r.fy <= BAL_REACH_Z) lowBody(walker, r.x, r.y, DT);
}
const ETREINT = { dx: 0, dy: 0, speed: 0, attend: true };
/** T1222 : pendant l'étreinte, seule stepHugs déplace un promeneur. Il gardait sa consigne (s'écarter des corps, suivre son ami) et l'élan du
 *  dernier pas : les deux règles se le renvoyaient à chaque pas et le couple tremblait. À appeler juste avant stepPeds. */
export function tenirEtreintes(): void {
  for (const [id, until] of posing) { const k = until > nowMs && hugPair.has(id) && !hugRelay.has(id) ? pedOfHug(id) : -1; if (k < 0 || !free(peds[k])) continue; pedGo[k] = ETREINT; peds[k].st.vx = peds[k].st.vy = 0; }
}
export function stepHugs(): void {
  sweepHugs(); hugN++;
  for (const id of posing.keys()) {
    const k = keyOfHug(id), q = hugPair.get(id); if (k === NOBODY || q === undefined) continue;   // un autre joueur : son téléphone le déplace
    const b = bodyOf(k), st = b.st, p = hugPartnerPos(id), relayed = hugRelay.has(id);
    // Interrompu (coup, voiture, plaquage, ballon, voiture prise, dessus qui se dérobe, partenaire parti) : le geste s'arrête là, personne n'est tiré
    if (!p || (k === K_ME && mode !== 'foot') || b.duo !== 0 || b.down > 0 || b.stag > 0 || b.tilt > 0.3 || (aloft(b.fly) && b.sur <= 0) || enChemin(k) || (lunging(b) && !relayed)) { endHug(id); continue; }
    if (relayed) continue;                       // promeneur d'un autre téléphone : il glisse vers la pose annoncée (le but de là-bas), rien d'autre à faire ici
    const t = hugT.get(id) ?? 0; hugT.set(id, t + DT);
    let g = hugGoals.get(id); if (!g) { g = hugGoal(st, p.x, p.y, hugLead.has(id)); hugGoals.set(id, g); }
    const v = hugStep(st, g, t, DT, allCarStates, pasDe(b)); if (b.sur <= 0) pushFromProps(world.props, st, k === K_ME ? 0.42 : BODY_R); hugTurn(st, p.x, p.y, DT, t);
    if (k !== K_ME) { b.amp = v; b.phase += v * DT * 4.4; }
  }
  for (const [id, o] of hugOut) {
    const k = keyOfHug(id), pk = keyOfHug(o.q), b = k >= 0 ? bodyOf(k) : null, p = pk >= 0 ? bodyOf(pk).st : null;
    if (!b || !p || o.t > HUG_PART_S || b.down > 0 || b.stag > 0 || b.duo !== 0 || hypot(b.st.x - p.x, b.st.y - p.y) >= HUG_PART) { hugOut.delete(id); continue; }
    hugPart(b.st, p.x, p.y, o.t, DT, allCarStates, pasDe(b)); o.t += DT;
  }
}
export function hug(): void {
  if (mode !== 'foot' || nearPlayer === -1 || lulled() || nowMs < hugCd || !free(meBody)) return;   // debout et libre, comme un promeneur (B220)
  if (nearPlayer === SPEC_HUG && !placePossible(2)) return;
  hugCd = nowMs + 8000;
  if (nearPlayer === SPEC_HUG) { const p = promote(nearSpec); if (p < 0) return; setNearPlayer(PEDK(p)); }   // spectateur du concert : il sort de la foule
  if (pedOfHug(nearPlayer) >= 0) onHug(net.id, nearPlayer); else { sendState(myState()); sendHug(nearPlayer); }   // les promeneurs le rendent eux-mêmes (npc.ts)
}
// Ballon cœur (T25) : je l'attrape au poteau ; il me soulève (shared/balloon.ts). Les autres joueurs voient sa disparition.
export function grabBalloon(): void {
  if (mode !== 'foot' || nearBal < 0 || !canAct() || flying(meBody.fly)) return;
  const i = nearBal; setNearBal(-1);
  takeBalloon(balloons, i); startFlight(meBody.fly); walker.vx = walker.vy = 0; releaseAll(); whoosh(0.4);
  walker.h = Math.atan2(BALLOON_SPOTS[i][1] - walker.y, BALLOON_SPOTS[i][0] - walker.x);
  if (net.online) { sendState(myState()); sendBalloon(i); }                       // le serveur tient les poteaux : il confirme ou refuse
}
// Un promeneur prend un ballon (par jeu, rarement) : hors ligne tout de suite ; en ligne, sur l'accord du serveur, pour tous en même temps
export function pedTakeBalloon(i: number, b: number): void {
  const q = peds[i].st;
  if (net.online) { sendBalloon(b, i, q.x, q.y); return; }
  takeBalloon(balloons, b); startFlight(peds[i].fly); q.vx = q.vy = 0;
}
net.onBalloon = (i, w, x, y) => {
  takeBalloon(balloons, i);
  const pi = pedOfHug(w); if (pi < 0 || pi >= PED_AMB) return;                   // un joueur : sa hauteur arrive avec ses états
  balloons.pedCd = BAL_PED_CD;
  // Le promeneur rejoint en 0,3 s l'endroit où il a pris le ballon (glissé ; placé s'il en est loin, simulations divergentes), puis s'envole
  const q = peds[pi], d = hypot(x - q.st.x, y - q.st.y); q.st.vx = q.st.vy = 0; q.wait = Math.max(q.wait, 1);
  if (d < 6 && q.down <= 0) Object.assign(q.lg, { x0: q.st.x, y0: q.st.y, x1: x, y1: y, t: 0, dur: NPC_BLEND, v: d / NPC_BLEND }); else { q.st.x = x; q.st.y = y; }
  pedFlyIn.set(pi, d < 6 && q.down <= 0 ? NPC_BLEND : 0);
};
// Prise refusée (quelqu'un d'autre l'a eue d'abord) : je lâche aussitôt, à peine décollé, et retombe sur mes pieds
net.onBalloonNo = (_i, pi) => { if (pi < 0 && holding(meBody.fly)) meBody.z = Math.max(meBody.z, endFlight(meBody.fly)); };
net.onBalloons = l => l.forEach((v, i) => { if (i < balloons.left.length) balloons.left[i] = v; });

/** T1318 : ce que le jeu sait des gens qui courent (shared/comportements/bousculade-pnj.ts) : qui a ses jambes, qui se touche sans se bousculer. */
const assisPnj = (i: number) => { for (const c of caracteres.c) if (c.rang === i) return c.assis > 0; return false; };
const enFile = (i: number) => crepes.line.includes(i);
export const HEURTS: Heurts = {
  coureur(i) {
    // le corps prêté à la police : son élan et son geste sont à elle (police-chasse.ts)
    if (pretes[i]) return false;
    const c = caracteres.c[CYCLISTE]; if (shown(i) && !(c.rang === i && c.velo !== SANS_VELO)) return true;
    // T1332 : le pas ne l'avancera plus, le dessin le lit encore : oublié, avec l'élan que la foule lirait
    const p = peds[i]; razBouscule(p.bo, DT); p.cvx = p.cvy = 0; return false;
  },
  entre(i, k) {
    if (k >= 0) return !shown(k) || entreEux(i, k, minds, peds) || hugPair.get(PEDK(i)) === PEDK(k) || (enRixe(i) && enRixe(k)) || (enFile(i) && enFile(k)) || assisPnj(k);
    // les personnes à éviter : moi d'abord, puis les autres joueurs dans l'ordre de `remotes` (pas.ts)
    const r = k === -1 ? null : remotes[-2 - k];
    if (!r) return meBody.z >= 1 || meBody.sur > 0 || Math.abs(peds[i].fly.alt - meBody.fly.alt) >= 1 || entreNous(i) || entreEux(i, K_ME, minds, peds);
    return r.tilt > 0.3 || r.fy + r.z >= 1 || hugPair.get(PEDK(i)) === r.id || entreEux(i, RK(r.id), minds, peds);
  },
};
/** Les policiers : ni moi, qu'ils poursuivent, ni leurs collègues. */
export const HEURTS_POLICE: Heurts = { coureur: HEURTS.coureur, entre: (i, k) => k === -1 || (k >= 0 && pretes[k] === 1) || HEURTS.entre(i, k) };
// donnés aux promeneurs et à la police sans que le pas ni la police n'aient à lire ce module
BRANCHE.heurts = HEURTS; BRANCHE.police = HEURTS_POLICE; BRANCHE.eviter = avoid;
