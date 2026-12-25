// T62 : une petite arène sans rendu pour tester les gestes entre personnes plus vite que le temps réel. Elle enchaîne les fonctions de
// shared/ dans l'ordre du jeu (client/src/jeu/pnj.ts : esprit puis ami ; pas.ts : stepPeds ; coups.ts : coups qui portent au contact ;
// plaquage.ts : prise au sol à deux ; calins.ts : léthargie, ami). Tous les corps sont des Ped (clé = rang) : le « joueur » est un corps
// sans esprit, piloté par le test, comme le joueur l'est par le stick ; mêmes règles pour tous. Ce qui reste propre au client (boutons,
// sons, réseau, caméra, poses dessinées) n'est pas ici : ce sont les scripts Playwright qui le voient.
import { makeBody, stepPeds, zoneAt, type Ped, type PedGo } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { beginKick, beginPunch, canKick, canPunch, canTake, free, impactLands, stopActing } from '@shared/actor';
import { applyPunch, countPunch, pickPunchTarget, punchable, PUNCH_IMPACT, PUNCH_REACH, PUNCH_STEP } from '@shared/punch';
import { applyKick, countKick, KICK_IMPACT, pickKickTarget } from '@shared/kick';
import { endTake, pickTakeTarget, TAKE_CD, takeable } from '@shared/takedown';
import { makeMoves, nextKick, nextPunch, reactOf, type Moves } from '@shared/coups';
import { A_KICK, A_PUNCH, A_TAKE, coupPorte, C_GARDE, M_FLEE, rally, RALLY_RANGE, stepCaractere, type Vu, makeMind, mindFired, NPC_FIRE, NPC_GO, NPC_NOTHING, NPC_STAND, NPC_STEER, onHugged, onPunched, onTaken, stepEsprit, pasBagarres, membreFrappe, type Mind } from '@shared/npc';
import { befriend, F_GO, F_STAND, FOLLOW, friendOf, provokedBy, rescue, stepFriend, unfriend, type Lead } from '@shared/friend';
import { chokeOpen, DUO_MAX_MS, DUO_SEQ, duoAtkPos, duoEndAt, duoFreeAt, duoTgtPos, duoTime, npcChoke, PK, propDiscs, takeAnchor, type Disc, type DuoAnchor } from '@shared/duo';
import { HUG_GESTURE_S, hugTurn, lullBody } from '@shared/hug';
import { npcAim, npcCanTake } from '@shared/cibles';
import { makeProps, type Prop } from '@shared/world';
import { degage, marcheLibre } from '@shared/comportements/voie';

export const DT = 1 / 60;
const STILL: PedGo = { dx: 0, dy: 0, speed: 0 };
export interface ArDuo extends DuoAnchor { from: number; to: number; t0: number; pe: number; npcPe: number; taps: number[]; freed: boolean }
export interface Hit { t: number; from: number; to: number; k: 0 | 1 | 2; c: number; kick: boolean; r: number }

export class Arene {
  t = 100;
  peds: Ped[] = []; minds: Mind[] = []; ai: boolean[] = []; moves: Moves[] = [];
  /** Consigne de marche des corps pilotés par le test (le joueur) ; null : immobile. */
  drive: (PedGo | null)[] = [];
  impacts: { at: number; from: number; to: number; c: number; kick: boolean }[] = [];
  duos: ArDuo[] = []; hits: Hit[] = []; fired: { t: number; k: number; act: number; to: number }[] = [];
  hugs: { from: number; to: number; t: number }[] = [];
  /** Fins de prise : instant où l'auteur reprend la main. */
  ended: { from: number; t: number }[] = [];
  props: Prop[]; discs: Disc[] = [];
  private go: (PedGo | null)[] = [];
  /** Tirage de l'étranglement des promeneurs (jeu/plaquage.ts : un par téléphone, graine 777). */
  chokeRng = { r: 777 }; private hitAt = new Map<string, number>();
  constructor(withProps = true) { this.props = withProps ? makeProps() : []; }

  /** Un corps debout en (x, y), cap h ; ai : il a un esprit de promeneur (réactions, ripostes, ami). Renvoie sa clé. */
  add(x: number, y: number, h = 0, ai = true, seed = 0): number {
    const k = this.peds.length, p = makeBody(makeWalker(x, y, h));
    p.zone = Math.max(0, zoneAt(x, y)); p.tx = x; p.ty = y; p.wait = 1e9;
    this.peds.push(p); this.minds.push(makeMind(1000 + 37 * k + seed)); this.ai.push(ai); this.moves.push(makeMoves(k + 1000)); this.drive.push(null); this.go.push(null);
    return k;
  }
  st = (k: number) => this.peds[k].st;
  dist = (a: number, b: number) => Math.hypot(this.st(a).x - this.st(b).x, this.st(a).y - this.st(b).y);
  duoOf = (k: number) => this.duos.find(d => d.from === k || d.to === k);
  run(s: number, each?: () => void): void { for (let n = Math.round(s / DT); n > 0; n--) { this.step(); each?.(); } }

  // --- gestes (coups.ts : punch, kick, strike, kickBy ; plaquage.ts : takedown) ---
  private skip = (from: number) => (i: number) => i === from || !punchable(this.peds[i]) || this.peds[i].lull > 0;
  /** Coup de poing de `from` sur le plus proche devant lui, à portée avec le pas ; false si refusé (délai, occupé) ; dans le vide : délai seul. */
  punch(from: number, c = -1): boolean {
    const a = this.peds[from]; if (!canPunch(a) || a.lull > 0) return false;
    const to = pickPunchTarget(a.st.x, a.st.y, a.st.h, this.peds.map(p => p.st), this.skip(from), PUNCH_REACH + PUNCH_STEP);
    if (to < 0) { beginPunch(a); return true; }
    this.strike(from, to, c); return true;
  }
  kick(from: number, c = -1): boolean {
    const a = this.peds[from]; if (!canKick(a) || a.lull > 0) return false;
    const to = pickKickTarget(a.st.x, a.st.y, a.st.h, this.peds.map(p => p.st), this.skip(from));
    if (to < 0) { beginKick(a); return true; }
    this.kickBy(from, to, c); return true;
  }
  strike(from: number, to: number, c = -1): void {
    const a = this.peds[from], b = this.peds[to]; beginPunch(a, b.st.x, b.st.y); if (c < 0) c = nextPunch(this.moves[from], this.t);
    this.impacts.push({ at: this.t + PUNCH_IMPACT, from, to, c, kick: false });
  }
  kickBy(from: number, to: number, c = -1): void {
    const a = this.peds[from], b = this.peds[to]; beginKick(a, b.st.x, b.st.y); if (c < 0) c = nextKick(this.moves[from], this.t);
    this.impacts.push({ at: this.t + KICK_IMPACT, from, to, c, kick: true });
  }
  /** Prise au sol à deux : le plus proche devant, à portée de plaquage ; null si refusée (délai, personne, pas la place). choke : instant (s) où l'auteur étrangle. */
  take(from: number, choke = -1): ArDuo | null {
    const a = this.peds[from]; if (!free(a) || !canTake(a) || a.lull > 0) return null;
    const to = pickTakeTarget(a.st.x, a.st.y, a.st.h, this.peds.map(p => p.st), i => i === from || !takeable(this.peds[i]) || this.peds[i].lull > 0);
    return to < 0 ? null : this.takeOn(from, to, choke);
  }
  /** choke : instant d'étranglement imposé, -1 aucun, -2 tiré comme un promeneur (shared/duo.ts npcChoke) ; refuse : délai d'un refus faute de place. */
  takeOn(from: number, to: number, choke = -1, refuse = 0.4): ArDuo | null {
    const a = this.peds[from], b = this.peds[to];
    const an = takeAnchor(a.st.x, a.st.y, b.st.x, b.st.y, b.st.h, [], propDiscs(this.props, this.discs));
    if (!an) { a.tcd = refuse; return null; }
    const d: ArDuo = { ...an, from, to, t0: this.t, pe: -1, npcPe: choke === -2 ? npcChoke(this.chokeRng) : choke, taps: [], freed: false };
    this.duos.push(d);
    for (const k of [from, to]) {
      const p = this.peds[k]; p.duo = k === from ? 1 : 2; stopActing(p); p.stag = 0; p.st.vx = p.st.vy = 0; p.wait = Math.max(p.wait, 1);
      for (let j = this.impacts.length - 1; j >= 0; j--) if (this.impacts[j].from === k || this.impacts[j].to === k) this.impacts.splice(j, 1);
    }
    a.tcd = TAKE_CD;
    this.hitAt.set(from + '>' + to, this.t);
    if (this.ai[to] && friendOf(this.minds[to], from)) unfriend(this.minds[to]);
    if (this.ai[from] && friendOf(this.minds[from], to)) unfriend(this.minds[from]);
    this.rescue(to, from);
    if (this.ai[to]) onTaken(this.minds[to], this.minds, from, an.c, an.s);
    return d;
  }
  /** Seconde pression pendant la prise (ÉTRANGLER) : acceptée seulement dans la fenêtre au sol. */
  choke(from: number): boolean { const d = this.duoOf(from); if (!d || d.from !== from || d.pe >= 0 || !chokeOpen(this.t - d.t0)) return false; d.pe = this.t - d.t0; return true; }
  /** Câlin de `from` sur `to` (calins.ts onHug) : 5 s de léthargie, les deux se tournent l'un vers l'autre ; câliné par un corps sans esprit (le joueur) : il devient son ami. */
  hug(from: number, to: number): void {
    const b = this.peds[to]; lullBody(b); this.hugs.push({ from, to, t: this.t });
    if (this.ai[to]) onHugged(this.minds[to], from, this.minds);
    if (!this.ai[from] && this.ai[to]) befriend(this.minds[to], this.minds, from);
  }

  // --- un pas de simulation ---
  step(): void {
    this.t += DT;
    pasBagarres(this.minds, k => { const p = this.peds[k], q = this.ou(k); return p && q ? { x: q.x, y: q.y, v: q.v, parti: q.parti, bas: p.down > 0 || p.tilt > 0.3, sonne: p.stag > 0, serie: p.pc.n } : null; }, DT);
    for (let k = 0; k < this.peds.length; k++) this.go[k] = this.ai[k] ? this.think(k) ?? STILL : this.drive[k] ?? STILL;
    for (const h of this.hugs) if (this.t - h.t < HUG_GESTURE_S) { const a = this.st(h.from), b = this.st(h.to); hugTurn(a, b.x, b.y, DT); hugTurn(b, a.x, a.y, DT); }
    const avoid = this.peds.filter((_, k) => !this.ai[k]).map(p => ({ x: p.st.x, y: p.st.y, fast: false }));
    stepPeds(this.peds, avoid, DT, this.go, this.props, this.peds.length);
    this.stepImpacts(); this.stepDuos();
  }
  private target(m: Mind): { x: number; y: number; ok: boolean } | null {
    const b = this.peds[m.to]; return b ? npcAim(b, m.act, b.lull > 0) : null;     // jeu/pnj.ts npcTarget
  }
  /** Corps montés en voiture (le joueur). */
  enVoiture = new Set<number>();
  private ou = (k: number): Vu | null => { const p = this.peds[k]; return p ? { x: p.st.x, y: p.st.y, v: Math.hypot(p.st.vx, p.st.vy), parti: this.enVoiture.has(k) } : null; };
  private libre = (x: number, y: number, tx: number, ty: number) => marcheLibre(x, y, tx, ty, this.props, null);
  private net = (x: number, y: number) => degage(x, y, this.props);
  private lead(k: number): Lead { const p = this.peds[k]; return { x: p.st.x, y: p.st.y, h: p.st.h, v: Math.hypot(p.st.vx, p.st.vy), car: false }; }
  /** pnj.ts thinkNpc : esprit, puis ami ; un geste décidé part avec les mêmes délais que le joueur. */
  private think(k: number): PedGo | null {
    const m = this.minds[k], self = this.peds[k], ready = free(self) && self.lull <= 0;
    stepCaractere(m, this.minds, self.st.x, self.st.y, this.ou, this.libre, ready, DT);
    const r = stepEsprit(m, this.minds, self, ready, this.target(m), this.libre, this.net, DT);
    if (r === NPC_NOTHING && m.regard > 0 && m.fr <= 0 && ready) { const v = this.ou(m.vers); if (v) return { dx: 0, dy: 0, speed: 0, fh: Math.atan2(v.y - self.st.y, v.x - self.st.x) }; }
    const f = m.fr > 0 ? stepFriend(m, self.st, this.lead(m.fl), r === NPC_NOTHING && m.mode === 0 && ready, DT) : 0;
    if (r === NPC_NOTHING) {
      if (f === F_GO) return { dx: FOLLOW.dx, dy: FOLLOW.dy, speed: FOLLOW.speed, sep: true, keep: FOLLOW.keep };
      if (f === F_STAND) return { dx: 0, dy: 0, speed: 0, fh: FOLLOW.fh };
    }
    if (r === NPC_STEER) return { dx: NPC_GO.dx, dy: NPC_GO.dy, speed: NPC_GO.speed, sep: m.fr > 0, keep: m.pers.caractere !== C_GARDE && m.mode === M_FLEE };
    if (r === NPC_STAND) return STILL;
    if (r !== NPC_FIRE) return null;
    const to = m.to, act = m.act;
    if ((act === A_PUNCH && !canPunch(self)) || (act === A_KICK && !canKick(self)) || (act === A_TAKE && !canTake(self))) return STILL;
    if (m.bg) membreFrappe(m); else mindFired(m); this.fired.push({ t: this.t, k, act, to });
    if (act === A_PUNCH) this.strike(k, to);
    else if (act === A_KICK) this.kickBy(k, to);
    else if (act === A_TAKE) { const b = this.peds[to]; if (npcCanTake(self, b, b.lull > 0)) this.takeOn(k, to, -2, 1); }   // jeu/plaquage.ts npcDuo
    else this.hug(k, to);
    return STILL;
  }
  // Mes amis me défendent (calins.ts rescueMe) : seulement pour un corps sans esprit (le joueur), et s'il n'a pas provoqué l'agresseur
  private rescue(to: number, from: number): void {
    if (this.ai[to]) return;
    const provoked = provokedBy(k => this.hitAt.get(to + '>' + k) ?? -1e9, from, [from], this.t);
    rescue(this.minds, to, from, j => j !== from && this.dist(j, to) < 14, provoked);
  }
  /** coups.ts stepImpacts + receivePunch : le coup porte au contact, s'il touche encore (shared/actor.ts impactLands). */
  private stepImpacts(): void {
    for (let j = this.impacts.length - 1; j >= 0; j--) {
      const m = this.impacts[j]; if (this.t < m.at) continue; this.impacts.splice(j, 1);
      const a = this.peds[m.from], b = this.peds[m.to], d = Math.hypot(b.st.x - a.st.x, b.st.y - a.st.y) || 1;
      if (!impactLands(a, b, m.kick) || b.lull > 0) { this.hits.push({ t: this.t, from: m.from, to: m.to, k: 0, c: m.c, kick: m.kick, r: -1 }); continue; }
      const dx = (b.st.x - a.st.x) / d, dy = (b.st.y - a.st.y) / d;
      const k = m.kick ? countKick(b.pc, b.stag > 0, this.t) : countPunch(b.pc, this.t);
      this.hitAt.set(m.from + '>' + m.to, this.t);
      if (this.ai[m.to] && friendOf(this.minds[m.to], m.from)) unfriend(this.minds[m.to]);
      if (this.ai[m.from] && friendOf(this.minds[m.from], m.to)) unfriend(this.minds[m.from]);
      this.rescue(m.to, m.from);
      if (m.kick) applyKick(b, k, dx, dy); else applyPunch(b, k, dx, dy);
      this.hits.push({ t: this.t, from: m.from, to: m.to, k, c: m.c, kick: m.kick, r: reactOf(m.kick, m.c) });
      if (this.ai[m.to]) onPunched(this.minds[m.to], this.minds, m.from, dx, dy, k === 2);
      const g = this.minds[m.to].g;                                               // coups.ts provoked
      if (this.ai[m.to] && g >= 0 && this.minds[m.from]?.g !== g) rally(this.minds, m.to, m.from, j => free(this.peds[j]) && this.dist(j, m.to) < RALLY_RANGE, dx, dy);
      coupPorte(this.minds, this.minds[m.from], m.to);
    }
  }
  /** plaquage.ts stepDuos (sans voitures, sons ni caméra) : positions de la séquence, étranglement, tapes, lâcher, fin. */
  private stepDuos(): void {
    for (let j = this.duos.length - 1; j >= 0; j--) {
      const d = this.duos[j], el = this.t - d.t0;
      if (d.npcPe >= 0 && d.pe < 0 && el >= d.npcPe && chokeOpen(el)) d.pe = el;
      const ct = duoTime(el, d.pe);
      if (el > DUO_MAX_MS / 1000 + 1) { this.duoStop(d); continue; }
      const a = this.peds[d.from], [x, y] = duoAtkPos(d, el); a.st.x = x; a.st.y = y; a.st.vx = a.st.vy = 0;
      if (!d.freed) { const b = this.peds[d.to], [bx, by] = duoTgtPos(d, el); b.st.x = bx; b.st.y = by; b.st.vx = b.st.vy = 0; b.tilt = 0; b.down = 0; b.z = 0; }
      if (d.pe >= 0 && d.taps.length < DUO_SEQ.taps.length && ct >= DUO_SEQ.taps[d.taps.length] * PK && ct < DUO_SEQ.lache * PK) d.taps.push(el);
      if (!d.freed && el >= duoFreeAt(d.pe)) this.duoFree(d);
      if (el >= duoEndAt(d.pe)) this.duoStop(d);
    }
  }
  private duoFree(d: ArDuo): void {
    d.freed = true; const b = this.peds[d.to];
    b.duo = 0; b.down = 0.001; b.tk = 1; b.tilt = Math.PI / 2; b.spin = d.h + Math.PI; b.st.h = b.spin; b.z = 0; b.vz = 0; b.st.vx = b.st.vy = 0;
  }
  private duoStop(d: ArDuo): void {
    this.duos.splice(this.duos.indexOf(d), 1);
    if (!d.freed) this.duoFree(d);
    endTake(this.peds[d.from]); this.ended.push({ from: d.from, t: this.t });
  }
}
