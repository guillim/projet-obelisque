// Coups de poing et de pied entre personnes, mêmes règles pour tous (T44 : coups variés).
import { hypot } from '@shared/maths';
import { dropFriend, hugged, lulled, myHits, PEDK, remoteVisuals, rescueMe, RK } from './calins';
import { type Ped } from '@shared/peds';
import { beginKick, beginPunch, beginSol, canKick, canPunch, impactLands, solLands } from '@shared/actor';
import { A_KICK, A_PUNCH, A_TAKE, coupPorte, M_CHASE, M_HOLD, M_LATER, onPunched, rally, RALLY_RANGE, type Mind } from '@shared/npc';
import { friendOf } from '@shared/friend';
import { aloft, BAL_REACH_Z } from '@shared/balloon';
import { dansLeDos } from '@shared/chute';
import { EV_PUNCHED } from '@shared/emote';
import { ACT_BODY, ACT_CROSS, ACT_FALL, ACT_HIT_BEND, ACT_HIT_CHEST, ACT_HIT_CHIN, ACT_HIT_HEAD, ACT_HIT_LEFT, ACT_HIT_LEG, ACT_HIT_RIGHT, ACT_HOOK, ACT_JAB, ACT_KICK, ACT_HIT_SOL, ACT_KICK_LOW, ACT_KICK_ROUND, ACT_KICK_SOL, ACT_PUNCH_SOL, ACT_UPPER, actDuration } from '../people';
import { K_LOW, K_SOL, makeMoves, nextKick, nextPunch, P_BODY, P_SOL, reactOf, variant, versSol, type Moves } from '@shared/coups';
import { applyPunch, auSol, countPunch, memeNiveau, pickPunchTarget, staggerPed, pousseAuSol, punchable, PUNCH_IMPACT, PUNCH_REACH, PUNCH_STEP } from '@shared/punch';
import { applyKick, countKick, KICK_IMPACT, pickKickTarget } from '@shared/kick';
import { type DuoAnchor } from '@shared/duo';
import { releaseAll } from '../input';
import { thud, smack, whoosh } from '../audio';
import { net, sendKick, sendNpc, sendPunch, sendState } from '../net';
import { el2, meBody, minds, npcTrace, PED_AMB, PED_N, peds, pedSt, shown, specPos, walker, cars } from './monde';
import { driving, mode, myState } from './voiture';
import { porteeCoup } from '../guet';
import { canAct, duoOf } from './plaquage';
import { npcReady, ouEst } from './pnj';
import { abri, nowMs, setShake, shake } from './etat';
import { npcReact } from './emoticones';
import { promoteFor, specSkip } from './foule';
import { reagirFoule } from './foule-memoire';
import { remotes } from './reseau';
import { niveauDistant } from './escalade';
import { coupVu } from './temoins';
import { abandonner, coupDeRixe, enRixe } from './rixe';

// --- Gestes entre personnes : coup de poing, coup de pied et plaquage ---
// Règle : tout le monde frappe et reçoit de la même façon (moi, les autres joueurs, les promeneurs). Les règles et les effets
// sont dans shared/punch.ts, shared/kick.ts et shared/takedown.ts et s'appliquent à un corps quelconque (Ped). Ici, un corps local est désigné par une clé :
// rang du promeneur (≥ 0), K_ME moi. Les autres joueurs se gèrent eux-mêmes : le serveur vérifie et relaie.
export const K_ME = -2;
export const bodyOf = (k: number): Ped => { if (k >= 0) return peds[k]; if (k === K_ME) return meBody; throw new Error('bodyOf : clé sans corps local ' + k); };
export const NOBODY = -9;                                   // attaquant distant ou inconnu (pas de corps local)
export const keyOfHug = (id: number) => id <= -1000 ? -1000 - id : id === net.id ? K_ME : NOBODY;
export const hugOfKey = (k: number) => k >= 0 ? PEDK(k) : net.id;
// Visage (T4) : un personnage qui va frapper, plaquer ou donner un coup de pied (riposte, vengeance) fronce les sourcils
export const angry = (m: Mind) => !!m.bg || (m.act === A_PUNCH || m.act === A_TAKE || m.act === A_KICK) && (m.mode === M_CHASE || m.mode === M_LATER || m.mode === M_HOLD);
// Gestes en cours (clip joué par-dessus l'allure) : moi et autres joueurs par identifiant, promeneurs par rang ; [geste, début en ms]
export const acts = new Map<number, [number, number]>(), pedAct = new Int8Array(PED_N).fill(-1), pedActT = new Float64Array(PED_N);
export function setAct(k: number, act: number, t0 = nowMs): void { if (k >= 0) { pedAct[k] = act; pedActT[k] = t0; } else acts.set(net.id, [act, t0]); }
export const actOf = (k: number, t0: number) => nowMs - t0 < actDuration(k) * 1000 ? { act: k, actT: (nowMs - t0) / 1000 } : null;
// Protégé : plaqué ou immunisé (shared), ou engourdi par un câlin ; pour les autres joueurs, d'après les relais du serveur
export const safeUntil = new Map<number, number>();         // autres joueurs : fin de leur immunité, d'après les plaquages relayés par le serveur
export const hugLulled = (k: number) => k >= 0 ? peds[k].lull > 0 : abri || (hugged.get(net.id) ?? 0) > nowMs;
export const remoteShielded = (id: number) => (hugged.get(id) ?? 0) > nowMs || (safeUntil.get(id) ?? 0) > nowMs || !!duoOf(RK(id));

export const hitFx = el2('hitfx'), punchBtn = el2('punch'), takeBtn = el2('take'), kickBtn = el2('kick');
export function flashHit(): void { hitFx.classList.add('on'); requestAnimationFrame(() => hitFx.classList.remove('on')); }

// Un promeneur en groupe est frappé ou plaqué par quelqu'un d'extérieur au groupe : ses compagnons proches peuvent venir riposter (3 au plus)
export function provoked(to: number, from: number): void {
  if (to >= PED_AMB) { reagirFoule(to, from, ouEst, npcReady); return; }                             // T315 : le groupe de la foule
  if (to < 0 || peds[to].grp < 0 || (from >= 0 && peds[from].grp === peds[to].grp)) return;
  const v = peds[to].st; const s = from === K_ME ? walker : from >= 0 ? peds[from].st : v;
  rally(minds, to, from, j => shown(j) && npcReady(j) && hypot(pedSt[j].x - v.x, pedSt[j].y - v.y) < RALLY_RANGE, v.x - s.x, v.y - s.y);
}
// Coup (de poing, ou de pied si kick) qui porte sur un corps local (venu d'un attaquant local ou relayé par le serveur) : mêmes effets pour tous.
// Le coup de pied pousse plus loin (shared/kick.ts) ; la cible réagit selon la variante du coup (shared/coups.ts), ou tombe.
export function receivePunch(from: number, to: number, k: 1 | 2, dx: number, dy: number, c: number, kick = false): void {
  if (to === K_ME && abri) return;
  const byMe = from === K_ME;
  if (byMe) myHits.set(to, nowMs / 1000);
  // T401 : un coup d'une bagarre spontanée n'appelle ni riposte, ni groupe, ni souvenir ; tout autre coup y met fin
  const rixe = coupDeRixe(from, to); if (!rixe && (enRixe(from) || enRixe(to))) abandonner();
  if (to >= 0 && from !== NOBODY && friendOf(minds[to], from)) dropFriend(to);               // frappé par celui qu'il suit : il le quitte
  if (from >= 0 && friendOf(minds[from], to)) dropFriend(from);                                                // il frappe celui qu'il suivait : plus ami
  if (to === K_ME) rescueMe(from);                                                                             // mes amis me défendent (T22)
  if (kick) applyKick(bodyOf(to), k, dx, dy); else applyPunch(bodyOf(to), k, dx, dy);
  if (to === K_ME && from >= 0) noteDos(from, -1, dx, dy);
  setAct(to, reactAct(kick, c, k));
  coupVu(from, to);   // T316 : qui voit le coup garde ses distances
  // il réagit (rend le coup, fuit…, émoji), son groupe aussi ; pas pour un attaquant sans corps ici (NOBODY : c'est le téléphone de l'attaquant qui décide)
  if (to >= 0 && from !== NOBODY) { if (!rixe) { onPunched(minds[to], minds, from, dx, dy, k === 2); provoked(to, from); } npcReact(hugOfKey(to), EV_PUNCHED); }
  if (from >= 0 && !rixe) coupPorte(minds, minds[from], to);                                  // T314 : le bagarreur a rendu le coup
  if (to === K_ME && from >= 0 && from < PED_AMB && net.online) { const q = peds[from].st; sendNpc(from, kick ? A_KICK : A_PUNCH, c, k, q.x, q.y, q.h); npcTrace.out = { i: from, x: q.x, y: q.y, t: nowMs }; }
  if (to === K_ME) { releaseAll(); smack(1); if (kick) thud(0.5); setShake(Math.max(shake, k === 2 || kick ? 1 : 0.6)); flashHit(); }
  else { smack(byMe ? (k === 2 || kick ? 1 : 0.8) : 0.5 * deLoin(to)); if (byMe) setShake(Math.max(shake, k === 2 || kick ? 0.5 : 0.3)); }
}
/** Poussé de l'épaule par quelqu'un que je gêne (B493) : je titube ; ce n'est pas un coup, il n'entre dans aucune série. */
export function bouscule(dx: number, dy: number): void { staggerPed(meBody, dx, dy, 0.9); releaseAll(); setAct(K_ME, ACT_HIT_CHEST); thud(0.35); setShake(Math.max(shake, 0.25)); }
// Coups lancés par un corps local sur un corps local : appliqués quand le poing (ou le pied) arrive, PUNCH_IMPACT (KICK_IMPACT) s après le geste
export const impacts: { at: number; from: number; to: number; c: number; kick: boolean; joue?: 1 | 2 }[] = [];   // joue : coup d'une bagarre (T401), effet écrit d'avance
// Coups variés (T44, shared/coups.ts) : chaque corps local (clé) garde la mémoire de ses derniers coups ; c = variante (0 direct, 1 bras arrière,
// 2 crochet, 3 uppercut, 4 au corps ; pied : 0 de face, 1 circulaire, 2 bas). Le geste et la réaction de la cible en découlent, rien d'autre.
const PUNCH_ACTS = [ACT_JAB, ACT_CROSS, ACT_HOOK, ACT_UPPER, ACT_BODY, ACT_PUNCH_SOL], KICK_ACTS = [ACT_KICK, ACT_KICK_ROUND, ACT_KICK_LOW, ACT_KICK_SOL];
const REACT_ACTS = [ACT_HIT_HEAD, ACT_HIT_LEFT, ACT_HIT_RIGHT, ACT_HIT_CHIN, ACT_HIT_BEND, ACT_HIT_LEG, ACT_HIT_CHEST];   // ordre de R_* (shared/coups.ts)
export const hitAct = (kick: boolean, c: number) => (kick ? KICK_ACTS : PUNCH_ACTS)[variant(c, kick)];
export const reactAct = (kick: boolean, c: number, k: number) => k === 2 ? ACT_FALL : REACT_ACTS[reactOf(kick, c)];
const moves = new Map<number, Moves>();
const movesOf = (key: number) => { let m = moves.get(key); if (!m) moves.set(key, m = makeMoves(key + 1000)); return m; };
export const pickPunch = (key: number) => nextPunch(movesOf(key), nowMs / 1000), pickKick = (key: number) => nextKick(movesOf(key), nowMs / 1000);
// Une attaque partie vise-t-elle ce corps ? Entre corps d'ici, elle est dans `impacts` jusqu'au contact. Contre un autre joueur, c'est le
// serveur qui porte le coup : on note jusqu'à quand le coup est en l'air.
const enVol = new Map<number, number>();
export const enLAir = (id: number): void => { enVol.set(RK(id), nowMs + KICK_IMPACT * 1000); };
export const vise = (k: number): boolean => impacts.some(m => m.to === k) || (enVol.get(k) ?? 0) > nowMs;
// Un corps local frappe un autre corps local : délai, il se tourne vers lui et s'avance si besoin (shared/actor.ts), puis lance le geste (c < 0 : variante tirée)
// T482 : à un enfant, les gestes les plus bas : le poing au buste, le pied aux jambes
export function strike(from: number, to: number, c = -1, joue?: 1 | 2): void {
  const a = bodyOf(from), b = bodyOf(to); if (auSol(b)) { frappeAuSol(from, to, false); return; } beginPunch(a, b.st.x, b.st.y); if (b.enf) c = P_BODY; else if (c < 0) c = pickPunch(from);
  setAct(from, hitAct(false, c)); impacts.push({ at: nowMs + PUNCH_IMPACT * 1000, from, to, c, kick: false, joue });
}
// Même chose avec un coup de pied : appui sur une jambe, pas vers la cible si elle est un peu loin (shared/actor.ts)
export function kickBy(from: number, to: number, c = -1, joue?: 1 | 2): void {
  const a = bodyOf(from), b = bodyOf(to); if (auSol(b)) { frappeAuSol(from, to, true); return; } beginKick(a, b.st.x, b.st.y); if (b.enf) c = K_LOW; else if (c < 0) c = pickKick(from);
  setAct(from, hitAct(true, c)); impacts.push({ at: nowMs + KICK_IMPACT * 1000, from, to, c, kick: true, joue });
}
// Sur une personne au sol, le coup part vers le bas (pied, ou poing un genou à terre) ; elle glisse un peu et se relève à son heure
function frappeAuSol(from: number, to: number, kick: boolean): void {
  const c = kick ? K_SOL : P_SOL; const b = bodyOf(to); beginSol(bodyOf(from), { x: b.st.x, y: b.st.y, h: b.st.h, av: b.av }, kick);
  setAct(from, hitAct(kick, c)); impacts.push({ at: nowMs + KICK_IMPACT * 1000, from, to, c, kick });
}
/** Coup vers le bas (ou voiture, jeu/contacts.ts) reçu par un corps local : petite poussée, sursaut ; la chute en cours se termine d'abord. */
export function recoitAuSol(to: number, dx: number, dy: number, byMe: boolean): void {
  pousseAuSol(bodyOf(to), dx, dy);
  const [act, t0] = to >= 0 ? [pedAct[to], pedActT[to]] : acts.get(net.id) ?? [-1, 0];
  if (act !== ACT_FALL || nowMs - t0 >= actDuration(ACT_FALL) * 1000) setAct(to, ACT_HIT_SOL);
  const moi = byMe || to === K_ME, v = moi ? 1 : deLoin(to); smack((moi ? 0.7 : 0.4) * v); thud(0.4 * v); if (byMe || to === K_ME) setShake(Math.max(shake, 0.35));
}
/** Autre joueur au sol, d'après ses instantanés. */
const remoteAuSol = (r: { m: number; x: number; y: number; tilt: number; z: number; fy: number; bh: number; id: number }) => r.m === 0 && r.tilt > 1 && r.z < 0.2 && niveauDistant(meBody, r) && !remoteShielded(r.id);
/** Part d'un son de corps qui me parvient (B292) : d'après la distance du corps k à moi, à pied ou au volant. */
export function deLoin(k: number): number { const s = bodyOf(k).st, f = mode === 'foot' ? walker : cars[driving].s; return porteeCoup(hypot(s.x - f.x, s.y - f.y)); }
// un geste dont je suis l'un des deux s'entend en entier
export const sonDe = (from: number, to: number): number => from === K_ME || to === K_ME ? 1 : deLoin(from);
export function stepImpacts(): void {
  for (let j = impacts.length - 1; j >= 0; j--) {
    const m = impacts[j]; if (nowMs < m.at) continue; impacts.splice(j, 1);
    if (m.joue && !coupDeRixe(m.from, m.to)) continue;                       // bagarre interrompue : le geste en l'air ne porte plus
    const a = bodyOf(m.from), b = bodyOf(m.to), d = hypot(b.st.x - a.st.x, b.st.y - a.st.y) || 1;
    if (versSol(m.kick, m.c)) {
      if (solLands(a, b) && !(m.to === K_ME && mode !== 'foot')) { recoitAuSol(m.to, (b.st.x - a.st.x) / d, (b.st.y - a.st.y) / d, m.from === K_ME); coupVu(m.from, m.to); } else whoosh(0.8 * sonDe(m.from, m.to));
      continue;
    }
    if (!impactLands(a, b, m.kick) || hugLulled(m.to) || (m.to === K_ME && mode !== 'foot')) { whoosh(0.8 * sonDe(m.from, m.to)); continue; }
    const dx = (b.st.x - a.st.x) / d, dy = (b.st.y - a.st.y) / d;
    receivePunch(m.from, m.to, m.joue ?? (m.kick ? countKick(b.pc, b.stag > 0, nowMs / 1000) : countPunch(b.pc, nowMs / 1000)), dx, dy, m.c, m.kick);
  }
}
function solDistant(ri: number, kick: boolean): void {
  const r = remotes[ri], c = kick ? K_SOL : P_SOL; beginSol(meBody, { x: r.x, y: r.y, h: r.h, av: remoteVisuals.get(r.id)?.chute.av }, kick); setAct(K_ME, hitAct(kick, c)); enLAir(r.id); sendState(myState()); (kick ? sendKick : sendPunch)(r.id, c);
}
/** k 3, décidé par le serveur : le coup a porté sur un joueur au sol. Vrai si c'en est un. */
function solRelaye(from: number, to: number, k: number, dx: number, dy: number): boolean {
  if (k !== 3) return false;
  if (to === net.id) { if (mode === 'foot' && auSol(meBody)) recoitAuSol(K_ME, dx, dy, false); }
  else { acts.set(to, [ACT_HIT_SOL, nowMs]); if (from === net.id) { smack(0.7); setShake(Math.max(shake, 0.35)); } }
  return true;
}
// Frappé dans le dos, je garde le dos tourné (B327) ; si je frappe peu après sans personne devant moi, je me retourne vers lui,
// comme un promeneur qui rend le coup. `ped` : son rang, ou -1 et `id` s'il s'agit d'un autre joueur.
const RIPOSTE_MS = 2000, RIPOSTE_R = 3.5;
let dos: { ped: number; id: number; at: number } | null = null;
// après le coup reçu : de face ou de côté, je me suis déjà tourné vers lui et rien n'est retenu
function noteDos(ped: number, id: number, dx: number, dy: number): void { if (dansLeDos(meBody.st.h, dx, dy)) dos = { ped, id, at: nowMs }; }
/** Ma cible parmi les promeneurs et les autres joueurs : devant moi d'abord ; sinon celui qui vient de me frapper dans le dos, s'il
 *  est tout près : je me tourne vers lui, et le coup porte s'il est à portée. */
function viser(pick: (h: number, l: readonly { x: number; y: number }[], skip: (i: number) => boolean) => number,
  hors: (i: number) => boolean, horsR: (i: number) => boolean): [number, number] {
  const pi = pick(walker.h, pedSt, hors), ri = pick(walker.h, remotes, horsR), d = dos;
  if (pi >= 0 || ri >= 0 || !d || nowMs - d.at > RIPOSTE_MS) return [pi, ri];
  const k = d.ped >= 0 ? d.ped : remotes.findIndex(r => r.id === d.id), a = d.ped >= 0 ? pedSt[k] : remotes[k];
  if (!a || (d.ped >= 0 ? hors(k) : horsR(k)) || hypot(a.x - walker.x, a.y - walker.y) > RIPOSTE_R) return [pi, ri];
  walker.h = Math.atan2(a.y - walker.y, a.x - walker.x);
  return d.ped >= 0 ? [pick(walker.h, pedSt, i => i !== k || hors(i)), -1] : [-1, pick(walker.h, remotes, i => i !== k || horsR(i))];
}
// Mon coup : cible = promeneur ou joueur à pied le plus proche devant moi, à portée en comptant le pas vers elle, non protégé
export function punch(force = -1): void {   // force : variante imposée (tests, test/t44.mjs)
  if (mode !== 'foot' || lulled() || !canPunch(meBody)) return;
  const c = force >= 0 ? force : pickPunch(K_ME), R = PUNCH_REACH + PUNCH_STEP;
  if (meBody.sur <= 0) promoteFor(pickPunchTarget(walker.x, walker.y, walker.h, specPos, specSkip, R));   // la foule est au sol
  const [pi, ri] = viser((h, l, skip) => pickPunchTarget(walker.x, walker.y, h, l, skip, R),
    i => !shown(i) || !(punchable(peds[i]) || auSol(peds[i])) || !memeNiveau(meBody, peds[i]) || peds[i].lull > 0,
    i => (remotes[i].m !== 0 || remotes[i].tilt > 0.3 || remotes[i].fy > BAL_REACH_Z || !niveauDistant(meBody, remotes[i]) || remoteShielded(remotes[i].id)) && !remoteAuSol(remotes[i]));
  const dp = pi >= 0 ? hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9, dr = ri >= 0 ? hypot(remotes[ri].x - walker.x, remotes[ri].y - walker.y) : 1e9;
  const tx = dp <= dr ? (pi >= 0 ? pedSt[pi] : null) : remotes[ri];
  if (!tx) { beginPunch(meBody); setAct(K_ME, hitAct(false, c)); whoosh(0.8); if (net.online) sendPunch(-1, c); return; }
  if (dp > dr && remoteAuSol(remotes[ri])) { solDistant(ri, false); return; }
  if (dp <= dr) strike(K_ME, pi, c);
  else { beginPunch(meBody, tx.x, tx.y); setAct(K_ME, hitAct(false, c)); enLAir(remotes[ri].id); sendState(myState()); sendPunch(remotes[ri].id, c); }   // cap à jour d'abord : le serveur vérifie le cône et relaie
}
net.onPunch = (from, to, k, dx, dy, c) => {
  if (from !== net.id) acts.set(from, [hitAct(false, c), nowMs]);
  if (to < 0 || k === 0 || solRelaye(from, to, k, dx, dy)) return;
  if (from !== net.id) coupVu(RK(from), to === net.id ? K_ME : RK(to)); else coupVu(K_ME, RK(to));
  if (from === net.id) myHits.set(RK(to), nowMs / 1000);
  if (to === net.id) { if (mode === 'foot' && meBody.down <= 0 && !aloft(meBody.fly)) { receivePunch(NOBODY, K_ME, k === 2 ? 2 : 1, dx, dy, c); noteDos(-1, from, dx, dy); rescueMe(RK(from)); } }
  else { acts.set(to, [reactAct(false, c, k), nowMs]); if (from === net.id) { smack(0.8); setShake(Math.max(shake, 0.3)); } }
};

// Coup de pied (T20) : même cible que le coup de poing (devant soi, debout, non protégée), portée 1,6 m (+ un pas de 0,5 m), délai 1,2 s ;
// la cible recule de 1,8 m, ou tombe si elle titubait déjà. Mêmes règles pour tous (shared/kick.ts) ; entre joueurs, le serveur vérifie et relaie.
export function kick(force = -1): void {
  if (!canAct() || !canKick(meBody)) return;
  if (meBody.sur <= 0) promoteFor(pickKickTarget(walker.x, walker.y, walker.h, specPos, specSkip));
  const [pi, ri] = viser((h, l, skip) => pickKickTarget(walker.x, walker.y, h, l, skip),
    i => !shown(i) || !(punchable(peds[i]) || auSol(peds[i])) || !memeNiveau(meBody, peds[i]) || peds[i].lull > 0,
    i => (remotes[i].m !== 0 || remotes[i].tilt > 0.3 || remotes[i].fy > BAL_REACH_Z || !niveauDistant(meBody, remotes[i]) || remoteShielded(remotes[i].id)) && !remoteAuSol(remotes[i]));
  const dp = pi >= 0 ? hypot(pedSt[pi].x - walker.x, pedSt[pi].y - walker.y) : 1e9, dr = ri >= 0 ? hypot(remotes[ri].x - walker.x, remotes[ri].y - walker.y) : 1e9;
  whoosh(0.9); const c = force >= 0 ? force : pickKick(K_ME);
  if (pi < 0 && ri < 0) { beginKick(meBody); setAct(K_ME, hitAct(true, c)); if (net.online) sendKick(-1, c); return; }
  if (dp > dr && remoteAuSol(remotes[ri])) { solDistant(ri, true); return; }
  if (dp <= dr) kickBy(K_ME, pi, c);
  else { beginKick(meBody, remotes[ri].x, remotes[ri].y); setAct(K_ME, hitAct(true, c)); enLAir(remotes[ri].id); sendState(myState()); sendKick(remotes[ri].id, c); }   // cap à jour d'abord : le serveur vérifie et relaie
}
net.onKick = (from, to, k, dx, dy, c) => {
  if (from !== net.id) acts.set(from, [hitAct(true, c), nowMs]);
  if (to < 0 || k === 0 || solRelaye(from, to, k, dx, dy)) return;
  if (from !== net.id) coupVu(RK(from), to === net.id ? K_ME : RK(to)); else coupVu(K_ME, RK(to));
  if (from === net.id) myHits.set(RK(to), nowMs / 1000);
  if (to === net.id) { if (mode === 'foot' && meBody.down <= 0 && !aloft(meBody.fly)) { receivePunch(NOBODY, K_ME, k === 2 ? 2 : 1, dx, dy, c, true); noteDos(-1, from, dx, dy); rescueMe(RK(from)); } }
  else { acts.set(to, [reactAct(true, c, k), nowMs]); if (from === net.id) { smack(1); setShake(Math.max(shake, 0.5)); } }
};

// --- Plaquage au sol à deux (T28, venu de main) : l'auteur saisit la cible, l'amène au sol et la contrôle (clips prise_a/prise_b,
// tools/anim/prise.py) ; pendant les 2 s au sol, une seconde pression (ÉTRANGLER) lance l'étranglement : la personne tenue tape trois fois au
// sol et elle est lâchée. Puis chacun se relève ; la cible est ensuite TAKE_IMMUNE s à l'abri. Non violent : personne n'est blessé.
// Mêmes règles pour tous : n'importe quel corps (moi, un promeneur, un autre joueur) peut la faire et la subir. La séquence
// est écrite dans shared/duo.ts (ancrage, place libre, temps, positions) ; ici, chaque téléphone conduit les corps qu'il simule et pose les autres.
// Clés des personnes : celles des gestes (K_ME, rang de promeneur), RK(id) pour un autre joueur.
export interface Duo extends DuoAnchor { from: number; to: number; t0: number; pe: number; npcPe: number; thud: boolean; taps: number; freed: boolean; camOff: boolean; haut: number }
