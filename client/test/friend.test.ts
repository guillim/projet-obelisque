// Un câlin fait un ami (T22) : suivre, défendre, fin au bout de 2 min, 3 amis au plus, attente de 20 s pendant la voiture.
import { describe, expect, it } from 'vitest';
import { A_KICK, A_PUNCH, A_TAKE, makeMind, makeMinds, mindFired, M_CHASE, M_HOLD, NPC_FIRE, NPC_GO, NPC_STEER, onPunched, stepMind, type Mind } from '@shared/npc';
import { befriend, defend, FOLLOW, F_GO, F_NONE, F_STAND, FRIEND_DIST, FRIEND_MAX, FRIEND_PROVOKED, FRIEND_T, FRIEND_WAIT, friendsOf, provokedBy, rescue, stepFriend, type Lead } from '@shared/friend';
import { makeBody, makePeds, stepPeds, zoneAt, type PedGo } from '@shared/peds';
import { PED_ZONES } from '@shared/world';
import { makeWalker } from '@shared/walker';
import { PUNCH_REACH, PUNCH_STEP } from '@shared/punch';
import { KICK_REACH, KICK_STEP } from '@shared/kick';

const DT = 1 / 60, ME = -2, BOB = -107;
const body = (x: number, y: number) => makeBody(makeWalker(x, y, 0));

describe('un câlin fait un ami', () => {
  it('il suit à bonne distance une personne qui marche, sans la bousculer, et la rattrape quand elle court', () => {
    const m = makeMind(5), minds = [m], self = { x: -6, y: 3 };
    befriend(m, minds, ME); expect(m.fr).toBe(FRIEND_T);
    const lead: Lead = { x: 0, y: 0, h: 0, v: 1.4, car: false };
    let vx = 0, vy = 0, minD = 1e9;
    const run = (secs: number, v: number) => {
      lead.v = v;
      for (let s = 0; s < secs * 60; s++) {
        lead.x += v * DT;
        const f = stepFriend(m, self, lead, true, DT);
        const tx = f === F_GO ? FOLLOW.dx * FOLLOW.speed : 0, ty = f === F_GO ? FOLLOW.dy * FOLLOW.speed : 0;
        vx += Math.max(-7 * DT, Math.min(7 * DT, tx - vx)); vy += Math.max(-7 * DT, Math.min(7 * DT, ty - vy));   // même accélération qu'un promeneur
        self.x += vx * DT; self.y += vy * DT;
        if (s > 120) minD = Math.min(minD, Math.hypot(self.x - lead.x, self.y - lead.y));
      }
    };
    run(12, 1.4);
    const d = Math.hypot(self.x - lead.x, self.y - lead.y);
    expect(d).toBeGreaterThan(1.1); expect(d).toBeLessThan(3.2);                 // derrière, à environ FRIEND_DIST
    expect(self.x).toBeLessThan(lead.x);
    expect(minD).toBeGreaterThan(1.0);                                          // jamais collé à la personne suivie
    run(10, 6.2);                                                                // elle court : il suit (course)
    expect(Math.hypot(self.x - lead.x, self.y - lead.y)).toBeLessThan(5);
    run(3, 0);                                                                   // elle s'arrête : il s'arrête près d'elle, tourné vers elle
    const f = stepFriend(m, self, lead, true, DT);
    expect(f).toBe(F_STAND);
    expect(Math.hypot(self.x - lead.x, self.y - lead.y)).toBeLessThan(FRIEND_DIST + 1.2);
    expect(Math.cos(FOLLOW.fh - Math.atan2(lead.y - self.y, lead.x - self.x))).toBeGreaterThan(0.99);
  });

  it('il défend la personne suivie : fonce sur l\'agresseur et frappe, avec les mêmes délais que tout le monde', () => {
    let m = makeMind(1);
    const minds = [m], friend = body(-1.5, -0.8), bully = body(1.2, 0);
    befriend(m, minds, ME);
    expect(defend(m, minds, ME)).toBe(false);                                   // jamais contre celui qu'il suit
    expect(rescue(minds, ME, 7, () => true)).toBe(1);
    expect(m.mode).toBe(M_HOLD); expect([A_PUNCH, A_KICK, A_TAKE]).toContain(m.act); expect(m.to).toBe(7);
    let fired = -1;
    for (let s = 0; s < 300 && fired < 0; s++) {
      const r = stepMind(m, minds, friend, true, { x: bully.st.x, y: bully.st.y, ok: true }, DT);
      if (r === NPC_FIRE) fired = s;
      if (r === NPC_STEER) { friend.st.x += NPC_GO.dx * NPC_GO.speed * DT; friend.st.y += NPC_GO.dy * NPC_GO.speed * DT; }
    }
    expect(fired).toBeGreaterThan(13);                                          // un temps de réaction (0,25 s), puis il accourt
    expect(fired).toBeLessThan(33);                                             // geste lancé en moins de 0,55 s depuis 2,8 m (revue T22 : pas 1 s)
    expect(Math.hypot(friend.st.x - bully.st.x, friend.st.y - bully.st.y)).toBeLessThanOrEqual(Math.max(PUNCH_REACH + PUNCH_STEP, KICK_REACH + KICK_STEP));   // portée du joueur, pas compris
    mindFired(m);
    expect(rescue(minds, ME, 7, () => true)).toBe(0);                           // délai de défense : pas d'enchaînement
    // Jamais avec un inconnu : si quelqu'un d'autre s'en prend déjà à l'agresseur, il reste à sa place
    m = makeMind(9); const stranger = makeMind(10); stranger.mode = M_CHASE; stranger.act = A_PUNCH; stranger.to = 7;
    befriend(m, [m, stranger], ME); expect(defend(m, [m, stranger], 7)).toBe(false);
    // Un seul ami sur un même agresseur : avec la personne défendue, jamais plus de deux contre un
    const ms = makeMinds(3, 5); for (const q of ms) befriend(q, ms, ME);
    expect(rescue(ms, ME, 7, () => true)).toBe(1);
    // Trop loin (near faux) : il ne vient pas
    const far = makeMind(12); befriend(far, [far], ME); expect(rescue([far], ME, 7, () => false)).toBe(0);
  });

  it('ils ne défendent qu\'une victime : pas si la personne suivie a frappé l\'agresseur ou son groupe dans les 8 s', () => {
    const ms = makeMinds(2, 6); for (const q of ms) befriend(q, ms, ME);
    const hits = new Map<number, number>([[7, 100]]), at = (k: number) => hits.get(k) ?? -1e9;
    expect(provokedBy(at, 7, [], 100 + FRIEND_PROVOKED - 0.5)).toBe(true);
    expect(rescue(ms, ME, 7, () => true, provokedBy(at, 7, [], 105))).toBe(0);
    expect(provokedBy(at, 9, [9, 7, 8], 105)).toBe(true);                        // j'ai frappé 7, son compagnon 9 me frappe : pas de défense
    expect(provokedBy(at, 9, [9, 8], 105)).toBe(false);
    expect(provokedBy(at, 7, [], 100 + FRIEND_PROVOKED + 0.1)).toBe(false);
    expect(rescue(ms, ME, 7, () => true, provokedBy(at, 7, [], 109))).toBe(1);
  });

  it('un ami qui suit en courant ne traverse personne et ne descend pas du trottoir', () => {
    const peds = makePeds(3, 9), z = PED_ZONES[0];
    for (const p of peds) { p.lead = -1; p.grp = -1; p.zone = 0; p.wait = 99; p.st.vx = p.st.vy = 0; }
    const f = peds[0], o = peds[1]; o.st.x = 0; o.st.y = 2; f.st.x = 0; f.st.y = -1; peds[2].st.x = 5; peds[2].st.y = 40;
    const go: (PedGo | null)[] = [{ dx: 0, dy: 1, speed: 6.4, sep: true, keep: true }, null, null];
    let minD = 1e9;
    for (let s = 0; s < 120; s++) { o.wait = 99; stepPeds(peds, [], DT, go); minD = Math.min(minD, Math.hypot(f.st.x - o.st.x, f.st.y - o.st.y)); }
    expect(minD).toBeGreaterThanOrEqual(0.49);                                   // jamais à travers le promeneur arrêté sur son chemin
    // Vers la chaussée, la personne suivie sur le même trottoir : il s'arrête au bord de sa zone
    f.st.x = z[1] - 0.5; f.st.y = 0; go[0] = { dx: 1, dy: 0, speed: 3, sep: true, keep: true };
    for (let s = 0; s < 120; s++) stepPeds(peds, [], DT, go);
    expect(zoneAt(f.st.x, f.st.y)).toBe(0); expect(f.st.x).toBeLessThanOrEqual(z[1] + 1e-6);
    go[0] = { dx: 1, dy: 0, speed: 3, sep: true, keep: false };                  // elle traverse : il la suit sur la chaussée
    for (let s = 0; s < 60; s++) stepPeds(peds, [], DT, go);
    expect(f.st.x).toBeGreaterThan(z[1] + 0.5);
  });

  it('l\'amitié dure 2 minutes, puis il retourne à sa vie ; un nouveau câlin la relance', () => {
    const m = makeMind(2), self = { x: -2, y: 0 }, lead: Lead = { x: 0, y: 0, h: 0, v: 0, car: false };
    befriend(m, [m], ME);
    for (let s = 0; s < 100 * 60; s++) stepFriend(m, self, lead, true, DT);
    befriend(m, [m], ME); expect(m.fr).toBe(FRIEND_T);                          // relancée
    let t = 0; while (m.fr > 0 && t < 200) { stepFriend(m, self, lead, true, DT); t += DT; }
    expect(t).toBeGreaterThan(FRIEND_T - 0.1); expect(t).toBeLessThan(FRIEND_T + 0.1);
    expect(stepFriend(m, self, lead, true, DT)).toBe(F_NONE);
    expect(defend(m, [m], 7)).toBe(false);
  });

  it('trois amis au plus : un quatrième câlin remplace celui à qui il reste le moins de temps', () => {
    const ms: Mind[] = makeMinds(5, 3), self = { x: -2, y: 0 }, lead: Lead = { x: 0, y: 0, h: 0, v: 0, car: false };
    for (let i = 0; i < 3; i++) { befriend(ms[i], ms, ME); for (let s = 0; s < 60; s++) stepFriend(ms[i], self, lead, true, DT); }
    expect(friendsOf(ms, ME)).toBe(FRIEND_MAX);
    expect(new Set(ms.slice(0, 3).map(m => m.fs)).size).toBe(3);               // trois places différentes autour de moi
    const old = befriend(ms[3], ms, ME);
    expect(old).toBe(ms[0]); expect(ms[0].fr).toBe(0);
    expect(friendsOf(ms, ME)).toBe(FRIEND_MAX);
    expect(ms[3].fs).toBe(ms[0].fs);                                           // il prend la place libérée
    befriend(ms[4], ms, BOB); expect(friendsOf(ms, BOB)).toBe(1);              // chacun ses amis
    const calm = makeMind(8, true); expect(befriend(calm, [calm], ME)).toBeNull(); expect(calm.fr).toBe(0);
  });

  it('pas en voiture : il attend sur place, reprend s\'il revient à pied, abandonne au bout de 20 s', () => {
    const m = makeMind(4), self = { x: -2, y: 0 }, lead: Lead = { x: 0, y: 0, h: 0, v: 0, car: true };
    befriend(m, [m], ME);
    for (let s = 0; s < 15 * 60; s++) expect(stepFriend(m, self, lead, true, DT)).toBe(F_STAND);
    lead.car = false; lead.x = 8; stepFriend(m, self, lead, true, DT); expect(m.fw).toBe(0);   // revenu à pied : il repart
    lead.car = true;
    let t = 0; while (m.fr > 0 && t < 60) { stepFriend(m, self, lead, true, DT); t += DT; }
    expect(t).toBeGreaterThan(FRIEND_WAIT - 0.1); expect(t).toBeLessThan(FRIEND_WAIT + 0.1);
  });

  it('frappé par celui qu\'il suit, il réagit comme tout le monde ; la personne suivie disparue ou très loin : il abandonne', () => {
    const m = makeMind(6); befriend(m, [m], ME);
    onPunched(m, [m], ME, 1, 0, false); expect(m.fr).toBe(FRIEND_T);         // la rupture est décidée par le jeu (dropFriend), pas ici
    expect(stepFriend(m, { x: 0, y: 0 }, null, true, DT)).toBe(F_NONE); expect(m.fr).toBe(0);
    befriend(m, [m], ME); expect(stepFriend(m, { x: 0, y: 0 }, { x: 80, y: 0, h: 0, v: 0, car: false }, true, DT)).toBe(F_NONE); expect(m.fr).toBe(0);
  });
});
