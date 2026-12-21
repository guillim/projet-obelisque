// Émoticônes, synchro réseau, décisions des promeneurs, promotion des spectateurs, foule du concert.
import { npcDuo } from './plaquage';
import { CAR_OFF, CAR_R, carVsCircle } from '@shared/car';
import { CAR_SPAWNS } from '@shared/proto';
import { makeWalker, WALKER_R } from '@shared/walker';
import { BODY_R, knockPed, makeBody, type PedGo } from '@shared/peds';
import { beginKick, beginPunch, beginTake, canKick, canPunch, canTake, free } from '@shared/actor';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE, M_IDLE, makeMind, mindFired, NPC_FIRE, NPC_GO, NPC_NOTHING, NPC_STAND, NPC_STEER, spontaneous, stepMind, type Mind } from '@shared/npc';
import { F_GO, F_STAND, FOLLOW, stepFriend } from '@shared/friend';
import { aloft, flying } from '@shared/balloon';
import { buildEmotes, initEmoteWheel } from '../emotes';
import { emoteAllowed, emoteId, npcEmote, EMOTE_NEAR, EV_HUGGED, EV_SAW } from '@shared/emote';
import { pushFromProps, STATICS } from '@shared/world';
import { stepGoals } from '@shared/but';
import { stepCrepes } from '@shared/crepes';
import { nearCrowd, rejoin, specX, specY, SPEC_N, SPEC_R, stepCrowd, type Pusher } from '@shared/concert';
import { CROWD_LOD } from '../crowd-data';
import { stepAmbient } from '@shared/ambiance';
import { fleeBonus } from '../densite';
import { ACT_TAKE } from '../people';
import { shielded } from '@shared/takedown';
import { car as carCfg } from '../tuning';
import { ding, thud, whoosh } from '../audio';
import { net, sampleRemotes, sendEmote, sendGuard, sendState, type Remote } from '../net';
import { ai, camera, cands, cars, carSrc, crepes, crowd, DT, goals, meBody, minds, movers, PARK, PED_AMB, PED_N, pedGo, peds, pedSt, people, promo, PROMO_N, promoCalm, refreshPedOn, scene, shown, SLOT_ME, SLOT_PED, specPos, spontRng, TEST, walker, world } from './monde';
import { driving, mode, myState } from './voiture';
import { dropFriend, leadOf, onHug, PEDK, pedOfHug, remoteVisuals, ridOfKey } from './calins';
import { bodyOf, hitAct, hugLulled, hugOfKey, K_ME, kickBy, pedAct, pickKick, pickPunch, remoteShielded, setAct, strike } from './coups';
import { setShake, shake } from './rendu';
import { ambShown, crowdShown, nowMs, specShown, started } from './boucle';

export let remotes: Remote[] = [];
// --- Émoticônes (T23) : un émoji au-dessus de la tête pendant 3 s, jamais de texte. Mêmes règles pour tous : joueurs et
// promeneurs les affichent pareil ; personnes désignées comme pour le câlin (joueur net.id, PEDK(i)). Le serveur vérifie et relaie.
export const emo = buildEmotes(scene), myEmo = { last: -1e9 }, npcEmo = new Map<number, number>(), emoRng = { r: 4242 };
const emoRnd = () => { emoRng.r = (emoRng.r * 1664525 + 1013904223) >>> 0; return emoRng.r / 4294967296; };
const emoLater: { at: number; key: number; e: number }[] = [];
// Pointe de la bulle : posée sur le haut de la tête de son propriétaire (taille de son profil), plus bas quand la personne est au sol
const headY = (slot: number, z: number, tilt: number) => { const H = people.height(slot); return H + z - Math.min(1, tilt / 1.5) * (H - 0.45); };
function emotePos(k: number): [number, number, number] | null {
  if (k === net.id) { if (mode === 'car') { const s = cars[driving].s; return [s.x, s.y, 1.9]; } return [walker.x, walker.y, headY(SLOT_ME, meBody.z + meBody.fly.alt, meBody.tilt)]; }
  const pi = pedOfHug(k); if (pi >= 0) return shown(pi) ? [peds[pi].st.x, peds[pi].st.y, headY(SLOT_PED + pi, peds[pi].z + peds[pi].fly.alt, peds[pi].tilt)] : null;
  const r = remotes.find(q => q.id === k); if (!r) return null;
  return [r.x, r.y, r.m === 1 ? 2.45 : r.fy + (r.tilt > 0.3 ? headY(remoteVisuals.get(k)?.slot ?? SLOT_ME, r.z, r.tilt) : r.z + 2.45)];   // debout : juste au-dessus de son nom
}
// Un personnage non joueur répond après un court délai : toujours à un geste reçu (câlin, coup, plaquage), au plus toutes les 4 s à un émoji vu de près
function npcSay(key: number, e: number, delay: number, seen = false): void {
  if (e < 0 || (seen && nowMs - (npcEmo.get(key) ?? -1e9) < 4000)) return;
  npcEmo.set(key, nowMs); emoLater.push({ at: nowMs + delay, key, e });
}
export function npcReact(key: number, ev: number): void { npcSay(key, npcEmote(ev, emoRnd), ev === EV_HUGGED ? 700 : 450); }
// Un joueur fait un émoji en (x, y) : un ou deux personnages proches répondent peut-être
function npcHear(x: number, y: number, e: number): void {
  let n = 0;
  const near = (px: number, py: number) => Math.hypot(px - x, py - y) < EMOTE_NEAR;
  for (let i = 0; i < PED_N && n < 2; i++) if (shown(i) && near(pedSt[i].x, pedSt[i].y) && free(peds[i])) { const a = npcEmote(EV_SAW, emoRnd, e); if (a >= 0) { npcSay(PEDK(i), a, 600 + emoRnd() * 800, true); n++; } }
}
// Mon émoji : limite d'un par seconde (comme le serveur), affiché tout de suite chez moi
export function emote(e: number): boolean {
  if (emoteId(e) < 0 || !started || !emoteAllowed(myEmo, nowMs)) return false;
  emo.show(net.id, e, nowMs); if (net.online) sendEmote(e);
  const p = mode === 'car' ? cars[driving].s : walker; npcHear(p.x, p.y, e);
  return true;
}
net.onEmote = (from, e) => {
  if (emoteId(e) < 0 || from === net.id) return;
  emo.show(from, e, nowMs);
  const r = remotes.find(q => q.id === from); if (r) npcHear(r.x, r.y, e);
};
export function renderEmotes(): void {
  for (let j = emoLater.length - 1; j >= 0; j--) if (nowMs >= emoLater[j].at) { emo.show(emoLater[j].key, emoLater[j].e, nowMs); emoLater.splice(j, 1); }
  emo.update(nowMs, emotePos, camera);
}
export const emoWheel = initEmoteWheel(emo.atlas, e => { emote(e); }, () => started);

export function syncNet(now: number): void {
  remotes = net.online ? sampleRemotes(now) : [];
  for (let i = 0; i < cars.length; i++) cars[i].remote = net.online && net.carOwner[i] !== -1 && net.carOwner[i] !== net.id && i !== driving;
  for (const r of remotes) {
    if (r.m === 1 && r.car >= 0 && r.car < cars.length && r.car !== driving) {
      const c = cars[r.car], s = c.s; c.remote = true;
      s.x = c.px = r.x; s.y = c.py = r.y; s.h = c.ph = r.h; s.steer = r.steer; s.vx = s.vy = s.vf = s.slip = 0;
    }
  }
  if (!net.online) return;
  for (let i = CAR_SPAWNS.length; i < cars.length; i++) carSrc[i] = net.carSrc[i];   // places de réserve : teinte d'origine (T21)
  // Voitures libres que je ne suis pas en train de pousser : elles suivent la position du serveur.
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i], p = net.carPos[i];
    if (!p || i === driving || c.remote || net.carOwner[i] !== -1 || c.touched > now) continue;
    const s = c.s, d = Math.hypot(p[0] - s.x, p[1] - s.y), k = d > 15 ? 1 : 0.25;
    s.x += (p[0] - s.x) * k; s.y += (p[1] - s.y) * k; s.h += Math.atan2(Math.sin(p[2] - s.h), Math.cos(p[2] - s.h)) * k;
    s.vx = s.vy = s.vf = s.slip = 0; c.px = s.x; c.py = s.y; c.ph = s.h;
  }
}

export const simulated = (i: number) => i === driving || !net.online || (!cars[i].remote && net.carOwner[i] === -1 && cars[i].touched > nowMs);

// --- Personnages non joueurs : mêmes gestes que le joueur, décidés dans shared/npc.ts, exécutés avec les mêmes fonctions ---
export const npcReady = (k: number) => free(bodyOf(k)) && !hugLulled(k);
// Peut recevoir un geste, câlin compris : debout, pas déjà engourdi, et pas en l'air au ballon (au-dessus de BAL_REACH_Z).
// Même règle pour moi et un promeneur ; un autre joueur : d'après sa hauteur relayée (et le serveur, low()).
// Pour agir, la règle est free() pour tous (personne n'agit en tenant un ballon, voir hug() et npcReady).
export function huggable(k: number): boolean {
  const b = bodyOf(k); return b.duo === 0 && b.down <= 0 && b.stag <= 0 && b.tilt <= 0.3 && b.lock <= 0 && !aloft(b.fly) && !hugLulled(k);
}
// La cible d'un personnage : son corps local si elle est là (moi seulement à pied ; un promeneur affiché)
function npcTarget(m: Mind): { x: number; y: number; ok: boolean } | null {
  const k = m.to;
  if (k <= -100) {                                                                // un autre joueur (un ami me défend contre lui, T22)
    const r = net.online ? remotes.find(q => q.id === ridOfKey(k)) : undefined; if (!r || r.m !== 0) return null;
    return { x: r.x, y: r.y, ok: r.tilt <= 0.3 && !remoteShielded(r.id) };
  }
  if ((k === K_ME && mode !== 'foot') || (k >= 0 && !shown(k)) || k < K_ME) return null;
  const b = bodyOf(k);
  return { x: b.st.x, y: b.st.y, ok: huggable(k) && (m.act === A_HUG || !shielded(b)) };
}
export const NPC_STILL: PedGo = { dx: 0, dy: 0, speed: 0 }, NPC_BLEND = 0.3;   // s pour rejoindre la pose relayée d'un promeneur (multijoueur)
function thinkNpc(k: number, m: Mind): PedGo | null {
  const self = bodyOf(k), r = stepMind(m, minds, self, npcReady(k), npcTarget(m), DT);
  // Ami (T22) : il suit quand il n'a pas d'autre geste en cours (son amitié s'écoule dans tous les cas)
  const f = m.fr > 0 ? stepFriend(m, self.st, leadOf(m.fl), r === NPC_NOTHING && m.mode === 0 && npcReady(k), DT) : 0;
  if (r === NPC_NOTHING) {
    if (f === F_GO) return { dx: FOLLOW.dx, dy: FOLLOW.dy, speed: FOLLOW.speed, sep: true, keep: FOLLOW.keep };
    if (f === F_STAND) return { dx: 0, dy: 0, speed: 0, fh: FOLLOW.fh };
  }
  if (r === NPC_STEER) return { dx: NPC_GO.dx, dy: NPC_GO.dy, speed: NPC_GO.speed, sep: m.fr > 0 };   // un ami qui court défendre ne traverse personne
  if (r === NPC_STAND) return NPC_STILL;
  if (r !== NPC_FIRE) return null;
  const to = m.to, act = to <= -100 && m.act === A_TAKE ? A_KICK : m.act;        // T28 : un ami ne met pas un autre joueur au sol (prise non relayée), il donne un coup de pied
  if ((act === A_PUNCH && !canPunch(self)) || (act === A_KICK && !canKick(self)) || (act === A_TAKE && !canTake(self))) return NPC_STILL;   // mêmes délais que le joueur
  mindFired(m);
  if (to <= -100) { guardRemote(k, to, act); return NPC_STILL; }                                      // T22 : contre un autre joueur
  if (act === A_PUNCH) strike(k, to);
  else if (act === A_KICK) kickBy(k, to);
  else if (act === A_TAKE) { if (!npcDuo(k, to)) whoosh(0.3); }               // prise au sol (T28) ; pas la place : geste annulé
  else onHug(hugOfKey(k), hugOfKey(to));
  return NPC_STILL;
}
// T22 : mon ami (promeneur k) frappe ou plaque un autre joueur : il fait le geste ici (pas vers la cible, mêmes délais), le serveur vérifie et
// transmet ; la cible s'applique l'effet chez elle (comme pour mes propres coups).
function guardRemote(k: number, to: number, act: number): void {
  const r = remotes.find(q => q.id === ridOfKey(to)); if (!r || k < 0 || k >= PED_AMB) return;   // spectateur du concert : pas relayé (T24)
  const a = bodyOf(k), c = act === A_PUNCH ? pickPunch(k) : act === A_KICK ? pickKick(k) : 0;
  if (act === A_PUNCH) { beginPunch(a, r.x, r.y); setAct(k, hitAct(false, c)); }
  else if (act === A_KICK) { beginKick(a, r.x, r.y); setAct(k, hitAct(true, c)); }
  else { beginTake(a, r.x, r.y); setAct(k, ACT_TAKE); }
  const L = a.lg, x = L.dur > 0 ? L.x1 : a.st.x, y = L.dur > 0 ? L.y1 : a.st.y;   // pose au contact (après le pas vers la cible)
  sendState(myState()); sendGuard(k, r.id, act, c, x, y, a.st.h); whoosh(0.6);   // position de mes amis à jour d'abord : le serveur vérifie d'après elle
}
// --- Concert (T24) : la foule est poussée par tous les corps ; un spectateur visé par un geste sort de la foule le temps d'agir ---
// Même règle pour tous : une fois sorti, c'est un promeneur comme les autres (coups, plaquage, câlin, ami, riposte, voiture).
export const specSkip = (i: number) => (i < SPEC_N ? i >= specShown : i - SPEC_N >= ambShown) || crowd.out[i] === 1;
export function promote(i: number): number {
  if (i < 0 || i >= crowd.n) return -1;
  let k = promo.indexOf(i); if (k >= 0) return PED_AMB + k;
  k = promo.indexOf(-1); if (k < 0) return -1;                                   // toutes les places prises : il reste dans la foule
  const p = PED_AMB + k, q = peds[p], st = q.st;
  Object.assign(q, makeBody(st), { zone: 3, speed: 1.1 });
  st.x = specX(crowd, i); st.y = specY(crowd, i); st.h = crowd.h[i]; st.vx = st.vy = 0;
  Object.assign(minds[p], makeMind(9001 + i * 31)); pedAct[p] = -1;
  promo[k] = i; promoCalm[k] = 0; crowd.out[i] = 1;
  people.look(SLOT_PED + p, CROWD_LOD.profiles[crowd.pf[i]], crowd.shirt[i]);
  refreshPedOn(); return p;
}
export function promoteFor(si: number): void { if (si >= 0) promote(si); }
// Rendu à la foule : à sa place, debout et calme depuis 1,5 s (ou bloqué en chemin depuis 8 s : il reprend sa place de là où il est)
function release(k: number): void {
  const i = promo[k], p = PED_AMB + k, s = peds[p].st;
  rejoin(crowd, i, s.x, s.y); promo[k] = -1; s.x = PARK[0]; s.y = PARK[1]; s.vx = s.vy = 0; pedAct[p] = -1; refreshPedOn();
}
const promoGos: PedGo[] = Array.from({ length: PROMO_N }, () => ({ dx: 0, dy: 0, speed: 0 }));
function promoGo(): void {
  for (let k = 0; k < PROMO_N; k++) {
    const i = promo[k], p = PED_AMB + k; if (i < 0) continue;
    const q = peds[p], m = minds[p], s = q.st, hx = crowd.hx[i], hy = crowd.hy[i], d = Math.hypot(hx - s.x, hy - s.y);
    const calm = pedGo[p] === null && q.down <= 0 && q.stag <= 0 && q.tk === 0 && q.lull <= 0 && q.tilt === 0 && q.lg.dur === 0 && q.lock <= 0 && m.fr <= 0 && m.mode === M_IDLE && !flying(q.fly);
    promoCalm[k] = calm ? promoCalm[k] + DT : 0;
    if (pedGo[p]) continue;
    const g = promoGos[k];
    if (d > 0.2) { g.dx = (hx - s.x) / d; g.dy = (hy - s.y) / d; g.speed = Math.min(1.1, 0.4 + d); g.fh = undefined; } else { g.dx = g.dy = g.speed = 0; g.fh = crowd.h[i]; }
    pedGo[p] = g;
    if ((promoCalm[k] > 1.5 && d < 0.3) || promoCalm[k] > 8) release(k);
  }
}
const pushPool: Pusher[] = Array.from({ length: 192 }, () => ({ x: 0, y: 0, r: 0 })), pushList: Pusher[] = [];
const pushAt = (x: number, y: number, r: number) => { if (pushList.length >= pushPool.length || !nearCrowd(crowd, x, y, r)) return; const q = pushPool[pushList.length]; q.x = x; q.y = y; q.r = r; pushList.push(q); };
const pushCar = (x: number, y: number, h: number) => { if (!nearCrowd(crowd, x, y, CAR_OFF + CAR_R)) return; for (const o of [-CAR_OFF, 0, CAR_OFF]) pushAt(x + Math.cos(h) * o, y + Math.sin(h) * o, CAR_R); };
// Décor fixe et mobilier autour de la foule (retenus une fois) : un spectateur poussé n'y entre pas
const CB = crowd.box, nearBox = (x: number, y: number, m: number) => x > CB[0] - m && x < CB[1] + m && y > CB[2] - m && y < CB[3] + m;
const specStatics = STATICS.filter(q => nearBox(q.x, q.y, 8)), specProps = world.props.filter(q => nearBox(q.x, q.y, 8)), specW = makeWalker(0, 0, 0);
function specCollide(pt: { x: number; y: number }): void {
  const conc = nearBox(pt.x, pt.y, 2);   // hors du concert (foule d'ambiance, T39) : tout le décor et tout le mobilier
  for (const q of conc ? specStatics : STATICS) {
    if (q.kind === 'circle') { const dx = pt.x - q.x, dy = pt.y - q.y, d = Math.hypot(dx, dy), r = q.r + SPEC_R; if (d < r && d > 1e-6) { pt.x = q.x + dx / d * r; pt.y = q.y + dy / d * r; } continue; }
    const ex = q.hw + SPEC_R - Math.abs(pt.x - q.x), ey = q.hh + SPEC_R - Math.abs(pt.y - q.y); if (ex <= 0 || ey <= 0) continue;
    if (ex < ey) pt.x += Math.sign(pt.x - q.x || 1) * ex; else pt.y += Math.sign(pt.y - q.y || 1) * ey;
  }
  specW.x = pt.x; specW.y = pt.y; pushFromProps(conc ? specProps : world.props, specW, SPEC_R); pt.x = specW.x; pt.y = specW.y;
}
// Pigeons (T39) : quelqu'un d'autre que moi se tient-il à moins de r m de (x, y) ? Promeneurs affichés, foule d'ambiance, autres joueurs
// (à pied ou au volant). Avec vite, le rayon de chacun grandit avec sa vitesse (fleeBonus : qui court fait fuir de plus loin) ; les
// marcheurs d'ambiance vont au pas, leur rayon ne change pas.
export function someoneNear(x: number, y: number, r: number, vite = false): boolean {
  const R = vite ? r + 6 : r;
  for (let i = 0; i < PED_N; i++) { const q = pedSt[i]; if (shown(i) && Math.abs(q.x - x) < R && Math.hypot(q.x - x, q.y - y) < (vite ? r + fleeBonus(Math.hypot(q.vx, q.vy)) : r)) return true; }
  for (const q of remotes) if ((vite || q.m !== 1) && Math.hypot(q.x - x, q.y - y) < (vite ? r + fleeBonus(Math.hypot(q.vx ?? 0, q.vy ?? 0)) : r)) return true;
  if (nearCrowd(crowd, x, y, r)) for (let i = SPEC_N; i < crowd.n; i++) if (!specSkip(i) && Math.abs(specPos[i].x - x) < r && Math.hypot(specPos[i].x - x, specPos[i].y - y) < r) return true;
  return false;
}
export function stepConcert(): void {
  pushList.length = 0;
  if (mode === 'foot' && meBody.z + meBody.fly.alt < 1) pushAt(walker.x, walker.y, WALKER_R);
  for (let i = 0; i < PED_N; i++) if (shown(i) && peds[i].z + peds[i].fly.alt < 1) pushAt(pedSt[i].x, pedSt[i].y, BODY_R);
  for (const r of remotes) { if (r.m === 1) pushCar(r.x, r.y, r.h); else if (r.fy + r.z < 1) pushAt(r.x, r.y, WALKER_R); }
  for (const c of cars) pushCar(c.s.x, c.s.y, c.s.h);
  for (const a of ai) pushCar(a.st.x, a.st.y, a.st.h);
  // Ma voiture lancée renverse qui elle touche (comme un promeneur : il sort de la foule et tombe), au plus autant que de places de réserve ;
  // les autres sont écartés. Chaque choc la freine un peu.
  if (mode === 'car') {
    const ps = cars[driving].s, sp = Math.hypot(ps.vx, ps.vy);
    if (sp > 1.6 && nearCrowd(crowd, ps.x, ps.y, CAR_OFF + CAR_R)) for (let i = 0; i < crowd.n; i++) {
      if (specSkip(i) || Math.abs(specPos[i].x - ps.x) > 4 || Math.abs(specPos[i].y - ps.y) > 4 || carVsCircle(ps, carCfg, specPos[i].x, specPos[i].y, SPEC_R, false) < 0) continue;
      const p = promote(i); if (p < 0) break;
      knockPed(peds[p], ps.vx, ps.vy); ps.vx *= 0.95; ps.vy *= 0.95; thud(Math.min(1, sp / 14)); setShake(Math.max(shake, Math.min(0.7, sp / 25)));
    }
  }
  stepAmbient(crowd, DT, pushList);   // les marcheurs voient les mêmes corps que ceux qui les poussent
  stepCrowd(crowd, pushList, DT, specCollide);
  for (let i = 0; i < crowd.n; i++) { specPos[i].x = specX(crowd, i); specPos[i].y = specY(crowd, i); }
}
// Horloge de la musique et des boucles de danse : l'heure du téléphone (les téléphones voient la même chose au même moment) ;
// en mode test, l'horloge du jeu
export const concertClock = () => (TEST ? nowMs : Date.now()) / 1000;

export function stepNpcs(): void {
  for (let i = 0; i < PED_N; i++) if (!shown(i) && minds[i].fr > 0) dropFriend(i);   // foule réduite (garde-fou de fluidité) : les amis cachés s'en vont
  for (let i = 0; i < PED_N; i++) pedGo[i] = shown(i) ? thinkNpc(i, minds[i]) : i >= PED_AMB ? NPC_STILL : null;
  promoGo();                                                                      // spectateurs sortis de la foule : sans autre consigne, ils rejoignent leur place
  // Rares initiatives spontanées, toujours amicales : un promeneur câline un voisin, ou moi (au plus une fois toutes les 3 min environ)
  cands.length = 0;
  for (let i = 0; i < crowdShown; i++) cands.push({ key: i, x: pedSt[i].x, y: pedSt[i].y, ok: npcReady(i) });
  if (mode === 'foot') cands.push({ key: K_ME, x: walker.x, y: walker.y, ok: npcReady(K_ME) });
  spontaneous(spontRng, minds, cands, crowdShown, k => k === K_ME, DT);
  // File du camion à crêpes : prend les promeneurs sans consigne ; moi aussi, à pied et debout
  if (stepCrepes(crepes, peds, crowdShown, pedGo, mode === 'foot' && meBody.down <= 0 && !flying(meBody.fly) ? walker : null, DT, i => minds[i].fr > 0)) ding();   // un ami (T22) suit, il ne fait pas la queue
  // Buts des promeneurs seuls (T51, après la file du camion : elle a la priorité et les prend avant) : traversée au passage quand aucune voiture n'approche, regard sur un monument ou le concert
  let nm = 0;
  const addMover = (x: number, y: number, vx: number, vy: number) => { const m = movers[nm] ?? (movers[nm] = { x: 0, y: 0, v: 0 }); m.x = x; m.y = y; m.v = Math.hypot(vx, vy); nm++; };
  for (const c of cars) addMover(c.s.x, c.s.y, c.s.vx, c.s.vy);
  for (const a of ai) addMover(a.st.x, a.st.y, a.st.vx, a.st.vy);
  movers.length = nm;
  stepGoals(goals, peds, crowdShown, pedGo, movers, DT, i => minds[i].fr > 0 || crepes.arr[i] >= 0);
}
