// Décisions des promeneurs (shared/npc.ts) : mêmes gestes que le joueur, choisis puis exécutés avec les mêmes fonctions.
import { npcDuo } from './plaquage';
import { type PedGo } from '@shared/peds';
import { beginKick, beginPunch, beginTake, canKick, canPunch, canTake, free } from '@shared/actor';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE, mindFired, NPC_FIRE, NPC_GO, NPC_NOTHING, NPC_STAND, NPC_STEER, spontaneous, stepMind, type Mind } from '@shared/npc';
import { F_GO, F_STAND, FOLLOW, stepFriend } from '@shared/friend';
import { aloft, flying } from '@shared/balloon';
import { stepGoals } from '@shared/but';
import { stepCrepes } from '@shared/crepes';
import { ACT_TAKE } from '../people';
import { shielded } from '@shared/takedown';
import { ding, whoosh } from '../audio';
import { net, sendGuard, sendState } from '../net';
import { ai, cands, cars, crepes, DT, goals, meBody, minds, movers, PED_AMB, PED_N, pedGo, peds, pedSt, shown, spontRng, walker, crowdShown } from './monde';
import { mode, myState } from './voiture';
import { dropFriend, leadOf, onHug, ridOfKey } from './calins';
import { bodyOf, hitAct, hugLulled, hugOfKey, K_ME, kickBy, pickKick, pickPunch, remoteShielded, setAct, strike } from './coups';
import { remotes } from './reseau';
import { promoGo } from './foule';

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
