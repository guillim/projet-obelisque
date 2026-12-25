// T62 (partie A) : les gestes entre personnes vérifiés sans navigateur, plus vite que le temps réel. Chaque bloc reprend les vérifications
// d'un script Playwright (punch.mjs, kick.mjs, takedown.mjs, npc.mjs, ami.mjs) sur l'arène de test/arene.ts, qui enchaîne les fonctions de
// shared/ dans l'ordre du jeu. Ce que seuls les scripts voient (boutons, caméra, poses et réactions dessinées, planches) y reste.
import { describe, expect, it } from 'vitest';
import { Arene, DT } from './arene';
import { canKick, canPunch, free } from '@shared/actor';
import { KICK_LOCK } from '@shared/kick';
import { takeable, TAKE_CD } from '@shared/takedown';
import { chokeOpen, DUO_SEQ, DUO_SOL, duoEndAt, duoFreeAt } from '@shared/duo';
import { K_LOW, K_ROUND, reactOf } from '@shared/coups';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE, chase, M_CHASE } from '@shared/npc';
import { FRIEND_MAX, FRIEND_T, friendsOf } from '@shared/friend';
import { TRUCK } from '@shared/camion';
import { HUG_MS } from '@shared/proto';

const X = -70, Y = 40;                                          // ancien fossé nord-ouest : dégagé, comme dans les scripts
const pair = (gap: number, aiTarget = false) => { const A = new Arene(), me = A.add(X, Y, 0, false), p = A.add(X + gap, Y, Math.PI, aiTarget); return { A, me, p }; };
/** Premier instant (s, depuis maintenant) où cond est vraie, au plus max s ; -1 sinon. */
function until(A: Arene, cond: () => boolean, max: number): number { const t0 = A.t; for (let n = Math.round(max / DT); n > 0; n--) { A.step(); if (cond()) return A.t - t0; } return -1; }

describe('coup de poing (punch.mjs)', () => {
  it('titube et recule aux deux premiers coups, tombe au troisième, le délai empêche un coup immédiat, puis se relève', () => {
    const { A, me, p } = pair(1.1);
    for (let k = 0; k < 3; k++) {
      const x0 = A.st(p).x;
      expect(A.punch(me)).toBe(true);
      A.run(k < 2 ? 1.1 + DT : 1.6);                                // contact à 0,2 s, puis 0,9 s de titubement
      const s = A.peds[p];
      if (k < 2) { expect(s.down).toBe(0); expect(s.stag).toBe(0); expect(Math.abs(s.st.x - x0 - 1.1)).toBeLessThan(0.03); }
      else { expect(s.down).toBeGreaterThan(0); expect(s.tilt).toBeGreaterThan(1.4); }
      Object.assign(A.st(me), { x: A.st(p).x - 1.1, y: A.st(p).y, h: 0 }); A.run(k < 2 ? 0.12 : 0);
    }
    expect(A.punch(me)).toBe(true); A.step(); expect(canPunch(A.peds[me])).toBe(false); expect(A.punch(me)).toBe(false);
    const up = until(A, () => A.peds[p].down === 0 && A.peds[p].tilt < 0.2, 8);
    expect(up).toBeGreaterThan(0); expect(up).toBeLessThan(3.8);
  });
  it('le coup porte à l\'arrivée du poing : cible partie hors de portée ou tombée entre-temps, coup dans le vide (contrôle : restée là, elle titube)', () => {
    for (const what of ['reste', 'part', 'tombe'] as const) {
      const { A, me, p } = pair(1.1); A.punch(me); A.run(0.1);
      if (what === 'part') A.st(p).x += 1.5;
      if (what === 'tombe') A.peds[p].down = 3;
      A.run(0.2);
      expect(A.hits.map(h => h.k)).toEqual([what === 'reste' ? 1 : 0]);
    }
  });
  it('coups variés : jamais deux fois le même de suite, au moins 4 gestes sur 8, réaction assortie, toujours « titube, debout » (joueur et promeneur)', () => {
    for (const who of ['joueur', 'promeneur'] as const) {
      const { A, me, p } = pair(1.1), from = who === 'joueur' ? me : p, to = from === me ? p : me;
      for (let k = 0; k < 8; k++) {
        Object.assign(A.st(from), { x: X, y: Y, h: 0 }); Object.assign(A.st(to), { x: X + 1.1, y: Y, h: Math.PI });
        expect(A.punch(from)).toBe(true); A.run(3.2);                 // au-delà de la série de 3 s : chaque coup fait tituber
      }
      const c = A.hits.map(h => h.c);
      expect(A.hits.every(h => h.k === 1 && h.r === reactOf(false, h.c))).toBe(true);
      expect(c.every((v, i) => i === 0 || v !== c[i - 1])).toBe(true);
      expect(new Set(c).size).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('coup de pied (kick.mjs)', () => {
  it('depuis 1,5 m : pas vers la cible, elle recule de 1,8 m sans tomber ; pas de second coup de pied immédiat', () => {
    const { A, me, p } = pair(1.5), x0 = A.st(p).x;
    expect(A.kick(me)).toBe(true); A.run(1.4);
    expect(A.peds[p].down).toBe(0);
    expect(A.st(p).x - x0).toBeGreaterThan(1.7); expect(A.st(p).x - x0).toBeLessThan(1.9);
    expect(A.kick(me)).toBe(true); A.run(KICK_LOCK + 0.1); expect(free(A.peds[me])).toBe(true); expect(canKick(A.peds[me])).toBe(false); expect(A.kick(me)).toBe(false);
  });
  it('coup de poing puis coup de pied pendant qu\'elle titube : elle tombe en moins de 0,9 s, puis se relève', () => {
    const { A, me, p } = pair(1.1);
    A.punch(me); A.run(0.45); expect(A.peds[p].stag).toBeGreaterThan(0);
    expect(A.kick(me)).toBe(true);
    const fell = until(A, () => A.peds[p].down > 0 || A.peds[p].tilt > 0.5, 0.9);
    expect(fell).toBeGreaterThan(0);
    const up = until(A, () => A.peds[p].down === 0 && A.peds[p].tilt < 0.2, 6.4);
    expect(up).toBeGreaterThan(0);
  });
  it('un promeneur donne un coup de pied au joueur : il recule de 1,8 m ; le promeneur ne reprend pas d\'initiative avant 10 s', () => {
    const gaps: number[] = [];
    for (let seed = 0; seed < 8; seed++) {
      const A = new Arene(), me = A.add(X, Y, 0, false), p = A.add(X + 2.2, Y, Math.PI, true, seed), m = A.minds[p], x0 = A.st(me).x;
      chase(m, A_KICK, me);
      let on = -1, off = -1;
      A.run(20, () => { if (on < 0 && m.cd > 0) on = A.t; else if (on >= 0 && off < 0 && m.cd <= 0) off = A.t; });
      expect(A.fired.map(f => f.act)).toEqual([A_KICK]);
      expect(x0 - A.st(me).x).toBeGreaterThan(1.7); expect(x0 - A.st(me).x).toBeLessThan(1.9);
      expect(A.peds[me].down).toBe(0);
      gaps.push(off - on);
    }
    // règle du propriétaire : 10 s au moins, plus un tirage de 0 à 6 s
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(10 - DT); expect(Math.max(...gaps)).toBeLessThanOrEqual(16 + DT);
  });
  it('un coup de pied juste après un coup de poing part bas ou circulaire', () => {
    const { A, me, p } = pair(1.1); const ck: number[] = [];
    for (let k = 0; k < 8; k++) {
      Object.assign(A.st(me), { x: X, y: Y, h: 0 }); Object.assign(A.st(p), { x: X + 1.1, y: Y, h: Math.PI });
      A.punch(me); A.run(0.85); Object.assign(A.st(me), { x: A.st(p).x - 1.3, y: A.st(p).y, h: 0 }); A.kick(me); A.run(5);
      const ks = A.hits.filter(h => h.kick); ck.push(ks[ks.length - 1].c);
    }
    expect(ck.every(c => c === K_ROUND || c === K_LOW)).toBe(true);
  });
});

describe('prise au sol à deux (takedown.mjs)', () => {
  it('sans étranglement : la cible glisse de 0,79 m, est lâchée, se relève, puis 1 s d\'immunité ; l\'auteur reprend la main ; délai de 5 s', () => {
    const { A, me, p } = pair(1.0), p0 = { ...A.st(p) };
    const d = A.take(me); expect(d).not.toBeNull();
    expect(A.peds[me].duo).toBe(1); expect(A.peds[p].duo).toBe(2); expect(free(A.peds[me])).toBe(false);
    let slid = 0; const freed = until(A, () => { if (A.peds[p].duo === 2) slid = Math.hypot(A.st(p).x - p0.x, A.st(p).y - p0.y); return A.peds[p].duo === 0; }, 12);
    expect(Math.abs(freed - duoFreeAt(-1))).toBeLessThanOrEqual(DT + 1e-9);
    expect(slid).toBeCloseTo(DUO_SEQ.b, 2);
    const rise = until(A, () => A.peds[p].down === 0, 6);
    expect(rise).toBeGreaterThan(0); expect(A.peds[p].safe).toBeGreaterThan(2 - 2 * DT);   // relevé 1 s puis 1 s d'immunité (propriétaire, 17 déc.)
    expect(takeable(A.peds[p])).toBe(false);
    const ok = until(A, () => takeable(A.peds[p]), 4);
    expect(Math.abs(ok - 2)).toBeLessThanOrEqual(2 * DT);
    const end = until(A, () => A.peds[me].duo === 0, 8);
    expect(end).toBeGreaterThanOrEqual(0);
    expect(A.t - d!.t0).toBeGreaterThanOrEqual(duoEndAt(-1) - DT);
    // B131 : délai de 5 s compté depuis la fin de la prise ; la cible est de nouveau prenable, l'auteur libre, mais refusé jusque-là
    A.run(1); Object.assign(A.st(me), { x: X, y: Y, h: 0 }); Object.assign(A.st(p), { x: X + 1, y: Y });
    expect(free(A.peds[me])).toBe(true); expect(takeable(A.peds[p])).toBe(true); expect(A.take(me)).toBeNull();
    const again = until(A, () => A.take(me) !== null, TAKE_CD);
    expect(again).toBeGreaterThan(0); expect(Math.abs(A.t - A.ended[0].t - TAKE_CD)).toBeLessThanOrEqual(DT + 1e-9);
  });
  it('étranglement : refusé avant d\'être au sol, accepté au sol ; trois tapes au sol, puis lâché', () => {
    const { A, me, p } = pair(1.0); const d = A.take(me)!;
    A.run(DUO_SOL - 0.2); expect(A.choke(me)).toBe(false);
    A.run(0.3); expect(chokeOpen(A.t - d.t0)).toBe(true); expect(A.choke(me)).toBe(true);
    const freed = until(A, () => A.peds[p].duo === 0, 12);
    expect(d.taps.length).toBe(3);
    expect(d.taps.every((t, i) => i === 0 || t > d.taps[i - 1])).toBe(true);
    const el = A.t - d.t0;
    expect(freed).toBeGreaterThan(0); expect(Math.abs(el - duoFreeAt(d.pe))).toBeLessThanOrEqual(DT + 1e-9);
    expect(el - d.pe).toBeGreaterThan(3);                         // tenue de 3 s au moins (CHOKE_S), tapes pendant la dernière seconde, avant le lâcher
    expect(d.taps[0] - d.pe).toBeGreaterThan(2); expect(d.taps[2]).toBeLessThanOrEqual(el);
    until(A, () => A.peds[me].duo === 0, 8); expect(A.peds[me].lock).toBe(0);
  });
  it('pas la place d\'aller au sol (dans le camion à crêpes) : refusé, personne n\'est pris ; même écart hors du camion : accepté', () => {
    for (const inTruck of [true, false]) {
      const A = new Arene(false), x = inTruck ? TRUCK.x : X, y = inTruck ? -38.4 : Y;   // le vendeur dans le camion, saisi depuis la porte arrière
      const me = A.add(x, y - 0.9, Math.PI / 2, false), p = A.add(x, y, -Math.PI / 2, false);
      const d = A.takeOn(me, p);
      expect(d === null).toBe(inTruck);
      expect(A.peds[p].duo).toBe(inTruck ? 0 : 2);
      if (inTruck) expect(A.peds[me].tcd).toBeCloseTo(0.4, 9);
    }
  });
  it('un promeneur frappe le joueur, puis le met au sol : le joueur se relève et est immunisé, comme un promeneur', () => {
    const { A, me, p } = pair(2.0, true), m = A.minds[p], x0 = A.st(me).x;
    chase(m, A_PUNCH, me); A.run(1.2);
    expect(A.peds[me].stag).toBeGreaterThan(0); expect(x0 - A.st(me).x).toBeGreaterThan(0.3);
    A.run(1); m.cd = 0; chase(m, A_TAKE, me);
    expect(until(A, () => A.peds[me].duo === 2, 3)).toBeGreaterThan(0);
    expect(until(A, () => A.peds[me].duo === 0, 12)).toBeGreaterThan(0);
    expect(until(A, () => A.peds[me].down === 0, 6)).toBeGreaterThan(0);
    expect(A.peds[me].safe).toBeGreaterThan(0); expect(takeable(A.peds[me])).toBe(false);
  });
});

describe('promeneurs (npc.mjs)', () => {
  it('un promeneur qui met quelqu\'un au sol étrangle environ une fois sur deux (contrôle : le joueur, seulement s\'il appuie)', () => {
    let chokes = 0, n = 0;
    for (let seed = 0; seed < 16; seed++) {
      const { A, me, p } = pair(2.0, true); A.chokeRng.r = 777 + 7919 * seed; chase(A.minds[p], A_TAKE, me);
      until(A, () => A.duos.length > 0, 4); const d = A.duos[0]; expect(d).toBeDefined(); n++;
      until(A, () => A.peds[me].duo === 0, 12); if (d.pe >= 0) { chokes++; expect(d.taps.length).toBe(3); }
    }
    expect(n).toBe(16); expect(chokes).toBeGreaterThanOrEqual(4); expect(chokes).toBeLessThanOrEqual(12);
    const { A, me } = pair(1.0); const d = A.take(me)!; until(A, () => A.peds[me].duo === 0, 12); expect(d.pe).toBe(-1);
  });
  it('pas de coup ni de prise sur une cible engourdie ou qui titube : il attend qu\'elle soit libre', () => {
    for (const state of ['engourdie', 'titube'] as const) {
      const { A, me, p } = pair(1.2, true);
      if (state === 'engourdie') A.peds[me].lull = 2; else { A.peds[me].stag = 1.5; A.peds[me].wait = 1; }
      chase(A.minds[p], A_PUNCH, me); A.run(state === 'engourdie' ? 1.8 : 1.3);
      expect(A.fired.length).toBe(0);
      A.run(1.5); expect(A.fired.length).toBe(1);
    }
  });
  it('frappé, un promeneur qui rend le coup s\'avance et frappe le joueur ; il ne recommence pas avant 10 s', () => {
    let seed = 0, A!: Arene, me = 0, p = 0;
    do { A = new Arene(); me = A.add(X, Y, 0, false); p = A.add(X + 1.1, Y, Math.PI, true, seed++); A.punch(me); A.run(0.25); } while (A.minds[p].act !== A_PUNCH && seed < 200);
    expect(A.minds[p].act).toBe(A_PUNCH);
    const hit = until(A, () => A.hits.some(h => h.from === p && h.k > 0), 6);
    expect(hit).toBeGreaterThan(0);
    expect(A.peds[me].stag).toBeGreaterThan(0);
    const m = A.minds[p]; expect(m.cd).toBeGreaterThan(8); expect(m.mode).not.toBe(M_CHASE);
  });
  it('câliné : 5 s de léthargie sur place, les deux se font face ; puis il rend souvent le câlin', () => {
    let back = 0;
    for (let seed = 0; seed < 20; seed++) {
      const A = new Arene(), me = A.add(X, Y, 0.4, false), p = A.add(X + 0.6, Y, 2.0, true, seed), p0 = { ...A.st(p) };
      A.hug(me, p); A.run(0.3);
      expect(Math.cos(A.st(me).h - A.st(p).h)).toBeLessThan(-0.9);
      const end = until(A, () => A.peds[p].lull === 0, 6);
      expect(Math.abs(end + 0.3 - HUG_MS / 1000)).toBeLessThanOrEqual(DT + 1e-9);
      expect(Math.hypot(A.st(p).x - p0.x, A.st(p).y - p0.y)).toBeLessThan(0.05);
      A.run(4);
      if (A.fired.some(f => f.k === p && f.act === A_HUG && f.to === me)) { back++; expect(A.peds[me].lull).toBeGreaterThan(0); }
    }
    expect(back).toBeGreaterThanOrEqual(8);                       // P_HUG_BACK = 0,6 sur 20 tirages
  });
  it('un promeneur vient câliner le joueur : le joueur est engourdi 5 s', () => {
    const { A, me, p } = pair(2.5, true); chase(A.minds[p], A_HUG, me);
    const t = until(A, () => A.peds[me].lull > 0, 6);
    expect(t).toBeGreaterThan(0); expect(A.dist(me, p)).toBeLessThan(1.3);
  });
});

describe('ami (ami.mjs)', () => {
  const setup = () => { const A = new Arene(), me = A.add(X, 25, Math.PI / 2, false), f = A.add(X + 0.8, 25, Math.PI, true); A.hug(me, f); return { A, me, f }; };
  it('le promeneur câliné devient l\'ami du joueur pour 2 min ; encore ami à 1 min 59, plus à 2 min', () => {
    const { A, me, f } = setup();
    expect(A.minds[f].fr).toBeGreaterThan(119); expect(A.minds[f].fl).toBe(me);
    A.run(FRIEND_T - 1); expect(friendsOf(A.minds, me)).toBe(1);
    A.run(1 + 2 * DT); expect(friendsOf(A.minds, me)).toBe(0);
  });
  it('il suit le joueur qui marche à 1 à 4 m derrière lui ; le joueur court 4 s : il le rattrape sans traverser personne', () => {
    const { A, me, f } = setup(); A.run(5.5);
    A.drive[me] = { dx: 0, dy: 1, speed: 1.4 }; A.run(6);
    const d = A.dist(me, f), behind = A.st(f).y < A.st(me).y;
    expect(d).toBeGreaterThan(1); expect(d).toBeLessThan(4); expect(behind).toBe(true);
    const fx = A.st(f).x, y0 = A.st(me).y, others = [3, 8, 13].map((dy, i) => A.add(fx + (i % 2 ? -0.25 : 0.25), y0 + dy, 0, false));   // presque sur sa ligne
    let near = 9; A.drive[me] = { dx: 0, dy: 1, speed: 6.2 };
    A.run(4, () => { for (const o of others) near = Math.min(near, A.dist(o, f)); });
    expect(A.dist(me, f)).toBeLessThan(4.5); expect(near).toBeGreaterThanOrEqual(0.45);
  });
  it('le joueur sprinte 6 s à 10 m/s : son ami n\'est pas semé', () => {
    const { A, me, f } = setup(); A.run(5.5);
    A.drive[me] = { dx: 0, dy: 1, speed: 10 }; A.run(6); expect(A.dist(me, f)).toBeLessThan(9);
    A.drive[me] = { dx: 0, dy: 0, speed: 0 }; A.run(3); expect(A.dist(me, f)).toBeLessThan(3);
  });
  it('le joueur frappé : son ami se met en mouvement en 0,25 à 0,45 s et frappe ou plaque l\'agresseur en moins de 1 s', () => {
    const { A, me, f } = setup(); A.run(5.5);
    Object.assign(A.st(f), { x: X, y: 22.5 });                    // derrière le joueur, comme après l'avoir suivi
    const a = A.add(A.st(me).x + 1.2, A.st(me).y + 1.8, -2.2, true); chase(A.minds[a], A_PUNCH, me);
    const hit = until(A, () => A.peds[me].stag > 0, 3); expect(hit).toBeGreaterThan(0);
    const t0 = A.t; let prev = { ...A.st(f) }, move = -1;
    const gest = until(A, () => { const s = A.st(f); if (move < 0 && Math.hypot(s.x - prev.x, s.y - prev.y) > 0.03 / 3) move = A.t - t0; prev = { ...s }; return A.fired.some(x => x.k === f && x.to === a); }, 3);
    expect(move).toBeGreaterThanOrEqual(0.25 - DT); expect(move).toBeLessThanOrEqual(0.45);
    expect(gest).toBeGreaterThan(0); expect(gest).toBeLessThanOrEqual(1);
  });
  it('le joueur a frappé le premier, l\'autre rend le coup : son ami ne s\'en mêle pas', () => {
    const { A, me, f } = setup(); A.run(5.5);
    Object.assign(A.st(f), { x: X, y: 22.5 });
    const b = A.add(A.st(me).x + 1.0, A.st(me).y, Math.PI, true); A.st(me).h = 0;
    A.punch(me); A.run(0.6); expect(A.hits.some(h => h.from === me && h.to === b && h.k > 0)).toBe(true);
    A.run(1.2); A.minds[b].cd = 0; chase(A.minds[b], A_PUNCH, me); A.run(4);                        // il a fui : il revient, puis frappe
    expect(A.hits.some(h => h.from === b && h.to === me && h.k > 0)).toBe(true);
    expect(A.fired.some(x => x.k === f)).toBe(false); expect(A.minds[f].fr).toBeGreaterThan(0);
  });
  it('trois amis au plus : un quatrième câlin remplace le plus ancien', () => {
    const A = new Arene(), me = A.add(X, 25, 0, false), fs = [0, 1, 2, 3].map(i => A.add(X + 1 + i, 27, 0, true));
    for (const k of fs) { A.hug(me, k); A.run(1); }
    expect(friendsOf(A.minds, me)).toBe(FRIEND_MAX);
    expect(A.minds[fs[0]].fr).toBe(0); expect(fs.slice(1).every(k => A.minds[k].fr > 0)).toBe(true);
  });
});
