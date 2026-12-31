// Décisions des promeneurs (shared/npc.ts) : mêmes gestes que le joueur, choisis puis exécutés avec les mêmes fonctions.
import { exclue } from '@shared/ambiance';
import { hypot } from '@shared/maths';
import { npcDuo } from './plaquage';
import { type Ped, type PedGo } from '@shared/peds';
import { beginKick, beginPunch, beginTake, canKick, canPunch, canTake, free } from '@shared/actor';
import { A_KICK, A_PUNCH, A_TAKE, grimpant, mindFired, spontanePublic, NPC_FIRE, NPC_GO, NPC_NOTHING, NPC_STAND, NPC_STEER, spontaneous, stepCaractere, stepEsprit, pasBagarres, membreFrappe, C_GARDE, M_FLEE, type CibleVue, type Mind, type Vu , M_IDLE } from '@shared/npc';
import { F_GO, F_STAND, FOLLOW, ordreLaHaut, stepFriend } from '@shared/friend';
import { BAL_REACH_Z, flying } from '@shared/balloon';
import { stepGoals, versLeConcert } from '@shared/but';
import { seFraie, stepCrepes } from '@shared/crepes';
import { VENDOR, COUNTER } from '@shared/camion';
import { epingle } from '@shared/comportements/caracteres/postes';
import { sosieGroupe } from '../personnages/sosies';
import { ACT_TAKE } from '../people';
import { npcAim, reachable } from '@shared/cibles';
import { memeNiveau } from '@shared/punch';
import { niveauDistant } from './escalade';
import { ding, whoosh } from '../audio';
import { net, sendGuard, sendState } from '../net';
import { pretes } from './police-chasse';
import { ai, cands, cars, crepes, crowd, crowdShown, DT, goals, meBody, minds, movers, PED_AMB, PED_N, pedGo, peds, pedSt, people, promo, shown, SLOT_ME, SLOT_PED, spontRng, walker, world, pedVus } from './monde';
import { mode, myState } from './voiture';
import { dropFriend, leadOf, onHug, ridOfKey } from './calins';
import { bodyOf, bouscule, hitAct, hugLulled, hugOfKey, K_ME, kickBy, pickKick, pickPunch, remoteShielded, setAct, strike, enLAir, deLoin, sonDe } from './coups';
import { remotes } from './reseau';
import { promoGo, promote } from './foule';
import { INVITE, veutBien, vivreFoule } from './foule-memoire';
import { degage, marcheLibre } from '@shared/comportements/voie';
import { npcDit } from './emoticones';
import { temoinsPas } from './temoins';
import { noterGrief, noterRevu, pasReactions, type Outils } from './reactions';
import { pasReactionsEntre } from './reactions-entre';
import { E_ANGRY } from '@shared/emote';
import { enRixe, stepBagarre } from './rixe';
import { enNoel } from '../decor/noel';

// --- Personnages non joueurs : mêmes gestes que le joueur, décidés dans shared/npc.ts, exécutés avec les mêmes fonctions ---
export const npcReady = (k: number) => free(bodyOf(k)) && !hugLulled(k);
// Peut recevoir un geste, câlin compris : debout, pas déjà engourdi, et pas en l'air au ballon (au-dessus de BAL_REACH_Z).
// Même règle pour moi et un promeneur ; un autre joueur : d'après sa hauteur relayée (et le serveur, low()).
// Pour agir, la règle est free() pour tous (personne n'agit en tenant un ballon, voir hug() et npcReady).
export function huggable(k: number): boolean {
  return reachable(bodyOf(k), hugLulled(k));                                    // shared/cibles.ts
}
// La cible d'un personnage : son corps local si elle est là (moi seulement à pied ; un promeneur affiché)
function npcTarget(m: Mind, self: Ped): { x: number; y: number; ok: boolean } | null {
  const k = m.to;
  if (k <= -100) {                                                                // un autre joueur (un ami me défend contre lui, T22)
    const r = net.online ? remotes.find(q => q.id === ridOfKey(k)) : undefined; if (!r || r.m !== 0) return null;
    return { x: r.x, y: r.y, ok: r.tilt <= 0.3 && self.sur <= 0 && niveauDistant(self, r) && !remoteShielded(r.id) };
  }
  if ((k === K_ME && mode !== 'foot') || (k >= 0 && !shown(k)) || k < K_ME) return null;
  // en ligne, un promeneur ne fait rien au joueur debout là-haut : les autres téléphones le montreraient au sol, dans l'obstacle (B492)
  const b = bodyOf(k), aim = npcAim(b, m.act, hugLulled(k)); aim.ok &&= memeNiveau(self, b) && !(k === K_ME && net.online && b.sur > 0); return aim;   // shared/cibles.ts
}
// T314 : où est une clé, pour la mémoire et la poursuite ; parti : en voiture ou au ballon
const vuTmp: Vu = { x: 0, y: 0, v: 0, parti: false };
export function ouEst(k: number): Vu | null {
  if (k <= -100) {
    const r = net.online ? remotes.find(q => q.id === ridOfKey(k)) : undefined; if (!r) return null;
    vuTmp.x = r.x; vuTmp.y = r.y; vuTmp.v = hypot(r.vx ?? 0, r.vy ?? 0); vuTmp.parti = r.m !== 0 || r.fy > BAL_REACH_Z; return vuTmp;
  }
  if (k < K_ME || (k >= 0 && !shown(k))) return null;
  const b = bodyOf(k); vuTmp.x = b.st.x; vuTmp.y = b.st.y; vuTmp.v = hypot(b.st.vx, b.st.vy);
  vuTmp.parti = (k === K_ME && mode !== 'foot') || flying(b.fly); return vuTmp;
}
// T345 : dans une zone ouverte, sa grille d'exclusion compte aussi (bassins, pelouses, bâtiments) ; qui part d'une case exclue (la
// chaussée, le pied d'un mur) n'y est pas tenu, il n'en sortirait plus
function grilleLibre(x: number, y: number, tx: number, ty: number): boolean {
  const a = crowd.amb, z = a.zone; if (!z) return true;
  if (exclue(a, x, y)) return true;
  const n = Math.ceil(hypot(tx - x, ty - y) / (z.cell / 2));
  for (let k = 1; k <= n; k++) if (exclue(a, x + (tx - x) * k / n, y + (ty - y) * k / n)) return false;
  return true;
}
const libre = (x: number, y: number, tx: number, ty: number) => grilleLibre(x, y, tx, ty) && marcheLibre(x, y, tx, ty, world.props, null);
const auSec = (x: number, y: number) => degage(x, y, world.props);
// T1227 : qui peut marcher pour une réaction (ni vendeur, ni file, ni rixe, ni debout sur un obstacle), et la bourrade sur moi
const reactions: Outils = {
  peutMarcher: i => !pretes[i] && i !== VENDOR && !epingle(i) && peds[i].sur <= 0 && !enRixe(i) && crepes.line.indexOf(i) < 0,
  libre, pousser: (dx, dy) => { if (mode === 'foot' && npcReady(K_ME)) bouscule(dx, dy); },
};
// T400 : la cible d'une bagarre, un corps d'ici ou un autre joueur
const vueTmp: CibleVue = { x: 0, y: 0, v: 0, parti: false, bas: false, sonne: false, serie: 0 };
function cibleVue(k: number): CibleVue | null {
  const q = ouEst(k); if (!q) return null;
  const b = k <= -100 ? null : bodyOf(k), r = b ? undefined : remotes.find(o => o.id === ridOfKey(k));
  vueTmp.x = q.x; vueTmp.y = q.y; vueTmp.v = q.v; vueTmp.parti = q.parti;
  vueTmp.bas = b ? b.down > 0 || b.tilt > 0.3 : !!r && r.tilt > 0.3; vueTmp.sonne = !!b && b.stag > 0; vueTmp.serie = b ? b.pc.n : 0; return vueTmp;
}
// attend : debout sur un dessus, il y reste le temps de l'ordre au lieu de marcher vers le bord (grimpe.ts)
export const NPC_STILL: PedGo = { dx: 0, dy: 0, speed: 0, attend: true }, NPC_BLEND = 0.3;   // s pour rejoindre la pose relayée d'un promeneur (multijoueur)
function thinkNpc(k: number, m: Mind): PedGo | null {
  const self = bodyOf(k);
  const grief = m.dit === E_ANGRY;
  stepCaractere(m, minds, self.st.x, self.st.y, ouEst, libre, npcReady(k), DT);
  // T1227 : la réaction visible de ce que l'esprit vient de dire (protestation, reconnaissance)
  if (grief) noterGrief(k, m.vers); else if (m.dit >= 0 && m.regard > 0 && m.mode === M_IDLE) noterRevu(k, m.vers);
  if (m.dit >= 0) { npcDit(hugOfKey(k), m.dit); m.dit = -1; }
  const tgt = npcTarget(m, self), r = stepEsprit(m, minds, self, npcReady(k), tgt, libre, auSec, DT);
  // Ami (T22) : il suit quand il n'a pas d'autre geste en cours (son amitié s'écoule dans tous les cas)
  const lead = m.fr > 0 ? leadOf(m.fl) : null, laHaut = self.fly.ph === 0 && self.fly.alt > 0;   // T56b : debout sur un obstacle
  const f = m.fr > 0 ? stepFriend(m, self.st, lead, r === NPC_NOTHING && m.mode === 0 && (npcReady(k) || laHaut), DT) : 0;
  if (r === NPC_NOTHING) {
    const vu = m.regard > 0 && m.fr <= 0 && npcReady(k) && crepes.line.indexOf(k) < 0 ? ouEst(m.vers) : null;                    // T314 : il regarde qui il reconnaît
    if (vu) return { dx: 0, dy: 0, speed: 0, fh: Math.atan2(vu.y - self.st.y, vu.x - self.st.x) };
    if (f && laHaut && lead) return ordreLaHaut(self.st, self.fly.alt, lead);
    if (f === F_GO) return { dx: FOLLOW.dx, dy: FOLLOW.dy, speed: FOLLOW.speed, sep: true, keep: FOLLOW.keep, grimpe: k < PED_AMB };
    if (f === F_STAND) return { dx: 0, dy: 0, speed: 0, fh: FOLLOW.fh };
  }
  if (r === NPC_STEER) return { dx: NPC_GO.dx, dy: NPC_GO.dy, speed: NPC_GO.speed, sep: m.fr > 0 || !!m.bg, keep: m.pers.caractere !== C_GARDE && m.mode === M_FLEE, grimpe: k < PED_AMB && (laHaut || grimpant(m)) };   // un ami qui court défendre ne traverse personne
  // T400 : qui attend son tour reste tourné vers la cible
  if (r === NPC_STAND) return m.bg && tgt ? { dx: 0, dy: 0, speed: 0, fh: Math.atan2(tgt.y - self.st.y, tgt.x - self.st.x) } : NPC_STILL;
  if (r !== NPC_FIRE) return null;
  const to = m.to, act = to <= -100 && m.act === A_TAKE ? A_KICK : m.act;        // T28 : un ami ne met pas un autre joueur au sol (prise non relayée), il donne un coup de pied
  if ((act === A_PUNCH && !canPunch(self)) || (act === A_KICK && !canKick(self)) || (act === A_TAKE && !canTake(self))) return NPC_STILL;   // mêmes délais que le joueur
  if (m.bg) membreFrappe(m); else mindFired(m);
  if (to <= -100) { guardRemote(k, to, act); return NPC_STILL; }                                      // T22 : contre un autre joueur
  if (act === A_PUNCH) strike(k, to);
  else if (act === A_KICK) kickBy(k, to);
  else if (act === A_TAKE) { if (!npcDuo(k, to)) whoosh(0.3 * sonDe(k, to)); }               // prise au sol (T28) ; pas la place : geste annulé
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
  enLAir(r.id); sendState(myState()); sendGuard(k, r.id, act, c, x, y, a.st.h); whoosh(0.6 * deLoin(k));   // position de mes amis à jour d'abord : le serveur vérifie d'après elle
}

// corps qui restent au camion : le vendeur, et le mien si je suis près (réutilisé à chaque pas) ; FILE_MOI : à cette distance du comptoir (m), je compte comme dans la file ;
// plus loin, un promeneur qui a mon corps vient (ni ma coiffure, ni mon haut, ni mon bas : sosies.ts) : à 12 m, regarder le camion le vidait (T242)
const tiragePublic = { r: 5011 }, joueurs: { x: number; y: number }[] = [];
const estMoi = (k: number) => k === K_ME, corpsFile: number[] = [], FILE_MOI = 5, corpsDe = (k: number) => people.silhouette(k === PED_AMB ? SLOT_ME : SLOT_PED + k);
export function stepNpcs(): void {
  for (let i = 0; i < PED_N; i++) if (!shown(i) && minds[i].fr > 0) dropFriend(i);   // foule réduite (garde-fou de fluidité) : les amis cachés s'en vont
  pasBagarres(minds, cibleVue, DT);
  for (let i = 0; i < PED_N; i++) pedGo[i] = pretes[i] ? NPC_STILL : shown(i) ? thinkNpc(i, minds[i]) : i >= PED_AMB ? NPC_STILL : null;
  promoGo(ouEst);                                                                 // spectateurs sortis de la foule : sans autre consigne, ils rejoignent leur place
  temoinsPas();                                                                   // T316 : les témoins d'un coup s'écartent de son auteur
  vivreFoule(ouEst);                                                              // T315 : qui se souvient sort de la foule
  // Rares initiatives spontanées, toujours amicales : un promeneur câline un voisin, ou moi (au plus une fois toutes les 3 min environ)
  cands.length = 0;
  for (let i = 0; i < pedVus; i++) cands.push({ key: i, x: pedSt[i].x, y: pedSt[i].y, ok: !pretes[i] && npcReady(i) && !epingle(i) && peds[i].sur <= 0 && !enRixe(i) && !minds[i].bg });
  if (mode === 'foot') cands.push({ key: K_ME, x: walker.x, y: walker.y, ok: npcReady(K_ME) && meBody.sur <= 0 });
  spontaneous(spontRng, minds, cands, pedVus, estMoi, DT);
  // T311 : les mêmes avec le public du concert (jamais à Noël ni quand la fluidité baisse ; en ligne, pas sur moi : les autres ne le verraient pas)
  if (!enNoel() && crowdShown === PED_AMB) {
    if (net.online && mode === 'foot') cands[cands.length - 1].ok = false;
    let libres = 0; for (let k = 0; k < promo.length; k++) if (promo[k] < 0) libres++;
    spontanePublic(tiragePublic, spontRng, minds, cands, crowd, estMoi, libres, i => promote(i, INVITE), DT, veutBien);
  }
  // File du camion à crêpes : prend les promeneurs sans consigne ; moi aussi, à pied et debout
  // Pas de sosie dans la file (T171, B181) : n'est pas attiré celui dont le corps y est déjà (sauf s'il sera servi avant, sosieGroupe), ni celui qui
  // porte le mien quand j'y suis ou m'en approche à pied, ni celui qui a le corps du vendeur ; ceux qui y sont déjà restent. Un ami (T22) suit, il ne fait pas la queue.
  corpsFile.length = 0; corpsFile.push(people.silhouette(SLOT_PED + VENDOR));
  if (mode === 'foot' && crepes.line.indexOf(PED_AMB) < 0 && hypot(walker.x - COUNTER.x, walker.y - COUNTER.y) < FILE_MOI) corpsFile.push(people.silhouette(SLOT_ME));
  if (stepCrepes(crepes, peds, pedVus, pedGo, mode === 'foot' && meBody.down <= 0 && !flying(meBody.fly) ? walker : null, DT, i => minds[i].fr > 0 || (crepes.line.indexOf(i) < 0 && (sosieGroupe(peds, crepes, i, corpsDe, corpsFile) || versLeConcert(goals, peds, i))), world.props)) ding();
  if (crepes.pousse >= 0 && npcReady(K_ME)) { seFraie(crepes); bouscule(crepes.px, crepes.py); }   // dans le passage de qui sort du camion (B493)
  // Buts des promeneurs seuls (T51, après la file du camion : elle a la priorité et les prend avant) : traversée au passage quand aucune voiture n'approche, regard sur un monument ou le concert
  let nm = 0;
  const addMover = (x: number, y: number, vx: number, vy: number) => { const m = movers[nm] ?? (movers[nm] = { x: 0, y: 0, v: 0 }); m.x = x; m.y = y; m.v = hypot(vx, vy); nm++; };
  for (const c of cars) addMover(c.s.x, c.s.y, c.s.vx, c.s.vy);
  for (const a of ai) addMover(a.st.x, a.st.y, a.st.vx, a.st.vy);
  movers.length = nm;
  // T341 : qui rejoint le public ne prend pas la place où se tient un joueur
  joueurs.length = 0; if (mode === 'foot') joueurs.push(walker); for (const r of remotes) if (r.m === 0) joueurs.push(r);
  goals.autres = joueurs; goals.calme = minds[minds.length - 1]?.calm;
  if (!enNoel()) stepGoals(goals, peds, pedVus, pedGo, movers, DT, i => minds[i].fr > 0 || crepes.arr[i] >= 0, world.props);
  stepBagarre();                                                                  // T401 : rares bagarres entre passants (jeu/rixe.ts)
  pasReactions(reactions);                                                        // T1227 : après toutes les consignes de marche
  pasReactionsEntre();                                                            // T1229 : ce qu'ils se font entre eux
}
