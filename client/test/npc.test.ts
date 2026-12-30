// Personnages non joueurs (T19) : réactions et limites, sans rendu.
import { describe, expect, it } from 'vitest';
import { GROUP_MAX, rally, A_HUG, A_KICK, A_NONE, A_PUNCH, A_TAKE, attacked, makeMind, makeMinds, mindFired, M_CHASE, M_FLEE, M_HOLD, M_IDLE, M_LATER, NPC_CD, NPC_FIRE, NPC_STEER, NPC_GO, onHugged, onPunched, onTaken, spontaneous, stepMind, type Cand, type Mind } from '@shared/npc';
import { makeBody, makePeds, stepPeds, type Ped } from '@shared/peds';
import { makeWalker } from '@shared/walker';
import { PUNCH_CD, PUNCH_HOLD, PUNCH_REACH } from '@shared/punch';
import { TAKE_CD, TAKE_HOLD, TAKE_LOCK, takeDownPed } from '@shared/takedown';
import { beginPunch, beginTake, canPunch, canTake, stepLunge, tickActor } from '@shared/actor';

const DT = 1 / 60, ME = -2;
const body = (x: number, y: number) => makeBody(makeWalker(x, y, 0));
// Fait tourner un esprit jusqu'au geste (ou n pas) ; le corps avance selon la consigne
function run(m: Mind, minds: Mind[], self: Ped, tgt: Ped, n = 600): number {
  for (let s = 0; s < n; s++) {
    const r = stepMind(m, minds, self, true, { x: tgt.st.x, y: tgt.st.y, ok: true }, DT);
    if (r === NPC_FIRE) return s;
    if (r === NPC_STEER) { self.st.x += NPC_GO.dx * NPC_GO.speed * DT; self.st.y += NPC_GO.dy * NPC_GO.speed * DT; }
  }
  return -1;
}

describe('personnages non joueurs', () => {
  it('frappés, ils rendent parfois le coup, fuient parfois, et le tirage est reproductible', () => {
    const tally = (seed: number) => { const t = { hit: 0, flee: 0, none: 0 };
      for (let i = 0; i < 400; i++) { const m = makeMind(seed + i); onPunched(m, [m], ME, 1, 0, false);
        if (m.act === A_PUNCH || m.act === A_KICK) t.hit++; else   // rend le coup : poing, ou pied (T20)
        if (m.mode === M_FLEE) t.flee++; else t.none++; }
      return t; };
    const a = tally(1), b = tally(1);
    expect(a).toEqual(b);
    expect(a.hit / 400).toBeGreaterThan(0.25); expect(a.hit / 400).toBeLessThan(0.45);
    expect(a.flee / 400).toBeGreaterThan(0.3); expect(a.none).toBeGreaterThan(40);
  });
  it('celui qui rend le coup reprend ses esprits, s\'avance à portée puis frappe ; le second coup attend le délai', () => {
    const me = body(0, 0), p = body(2.6, 0); let m = makeMind(3);
    for (let s = 1; m.act !== A_PUNCH; s++) { m = makeMind(s); onPunched(m, [m], ME, 1, 0, false); }
    expect(m.mode).toBe(M_HOLD);
    const s = run(m, [m], p, me);
    expect(s).toBeGreaterThanOrEqual(29);                            // 0,5 s de pause avant de partir
    expect(Math.hypot(p.st.x - me.st.x, p.st.y - me.st.y)).toBeLessThanOrEqual(PUNCH_REACH);
    mindFired(m); expect(m.cd).toBeGreaterThanOrEqual(NPC_CD);
  });
  it('délai d\'au moins 10 s entre deux initiatives : frappé à nouveau, il ne rend plus le coup', () => {
    const m = makeMind(9); m.act = A_PUNCH; m.n = 1; mindFired(m);
    for (let s = 0; s < 60; s++) stepMind(m, [m], body(0, 0), true, null, DT);
    for (let i = 0; i < 30; i++) { onPunched(m, [m], ME, 1, 0, false); expect(m.act).not.toBe(A_PUNCH); if (m.mode === M_FLEE) m.mode = M_IDLE; }
    for (let s = 0; s < 60 * 17; s++) stepMind(m, [m], body(0, 0), true, null, DT);
    expect(m.cd).toBe(0);
  });
  it('jamais deux personnages à la fois sur la même cible', () => {
    const minds = makeMinds(40);
    for (const m of minds) onPunched(m, minds, ME, 1, 0, false);
    const on = minds.filter(m => m.to === ME && (m.act === A_PUNCH || m.act === A_TAKE));
    expect(on.length).toBe(1);
    expect(attacked(minds, ME, null)).toBe(true);
    expect(attacked(minds, ME, on[0])).toBe(false);
    // une action différée (après relevé) ne part pas si un autre attaque déjà
    const b = makeMind(5); b.mode = M_LATER; b.act = A_TAKE; b.to = ME; b.t = 5;
    const all = [on[0], b]; stepMind(b, all, body(0, 0), true, { x: 1, y: 0, ok: true }, DT);
    expect(b.mode).toBe(M_IDLE);
  });
  it('mis au sol ou plaqué : il attend d\'être relevé, puis se venge ou s\'éloigne', () => {
    let got = { take: 0, punch: 0, away: 0 };
    for (let i = 0; i < 300; i++) {
      const m = makeMind(100 + i); onTaken(m, [m], ME, 1, 0);
      expect(m.mode).toBe(M_LATER);
      expect(stepMind(m, [m], body(0, 0), false, { x: 3, y: 0, ok: true }, DT)).toBe(0);   // encore au sol
      stepMind(m, [m], body(0, 0), true, { x: 3, y: 0, ok: true }, DT);
      if (m.act === A_TAKE) got.take++; else if (m.act === A_PUNCH) got.punch++; else if (m.mode === M_FLEE) got.away++;
    }
    expect(got.take + got.punch).toBeGreaterThan(80); expect(got.away).toBeGreaterThan(130);
    got = { take: 0, punch: 0, away: 0 };
    const m = makeMind(7); let n = 0; while (m.mode !== M_LATER || m.act === A_NONE) { Object.assign(m, makeMind(7 + ++n)); onPunched(m, [m], ME, 1, 0, true); }
    expect([A_TAKE, A_PUNCH]).toContain(m.act);
  });
  it('câliné : rend souvent le câlin une fois la léthargie finie', () => {
    let back = 0; for (let i = 0; i < 300; i++) { const m = makeMind(i + 50); onHugged(m, ME); if (m.act === A_HUG) back++; }
    expect(back / 300).toBeGreaterThan(0.45); expect(back / 300).toBeLessThan(0.75);
    let d = makeMind(1); for (let n = 1; d.act !== A_HUG; n++) { d = makeMind(n); onHugged(d, ME); }
    const me = body(0, 0), p = body(1.8, 0); d.cd = 0;
    expect(stepMind(d, [d], p, false, { x: 0, y: 0, ok: true }, DT)).toBe(0);           // engourdi : attend
    expect(run(d, [d], p, me)).toBeGreaterThan(0);
  });
  it('abandonne une cible qui s\'éloigne ou qu\'il ne rejoint pas à temps', () => {
    const m = makeMind(2); m.mode = M_CHASE; m.act = A_PUNCH; m.to = ME; m.t = 5; m.speed = 2.6; m.n = 1;
    stepMind(m, [m], body(0, 0), true, { x: 20, y: 0, ok: true }, DT);
    expect(m.mode).toBe(M_IDLE); expect(m.cd).toBeGreaterThan(0);
    const k = makeMind(2); k.mode = M_CHASE; k.act = A_HUG; k.to = ME; k.t = 5; k.speed = 1.4;
    const fast = body(5, 0), self = body(0, 0); let s = 0;
    for (; s < 600 && k.mode === M_CHASE; s++) { stepMind(k, [k], self, true, { x: fast.st.x, y: 0, ok: true }, DT); self.st.x += NPC_GO.dx * NPC_GO.speed * DT; fast.st.x += 1.6 * DT; }
    expect(k.mode).toBe(M_IDLE); expect(s).toBeLessThanOrEqual(5 * 60 + 2);
  });
  it('initiatives spontanées rares : seulement des câlins (entre promeneurs, rarement le joueur), jamais d\'attaque', () => {
    const minds = makeMinds(36), g = { r: 5, me: 0 }, cands: Cand[] = [];
    for (let i = 0; i < 36; i++) cands.push({ key: i, x: (i % 6) * 3, y: Math.floor(i / 6) * 3, ok: true });
    cands.push({ key: ME, x: 1, y: 1, ok: true });
    let hug = 0, punch = 0, onMe = 0;
    for (let s = 0; s < 60 * 600; s++) {                                           // 10 minutes
      const i = spontaneous(g, minds, cands, 36, k => k === ME, DT);
      if (i >= 0) { const m = minds[i]; if (m.act === A_HUG) hug++; else punch++; if (m.to === ME) { onMe++; expect(m.act).toBe(A_HUG); } m.act = A_NONE; mindFired(m); }
      for (const m of minds) stepMind(m, minds, makeBody(makeWalker(0, 0, 0)), true, null, DT);
    }
    expect(hug + punch).toBeGreaterThan(12); expect(hug + punch).toBeLessThan(50);  // une toutes les 20 s environ
    expect(punch).toBe(0); expect(onMe).toBeGreaterThan(0); expect(onMe).toBeLessThanOrEqual(4);   // le joueur : au plus un câlin spontané par 3 min                          // jamais d'attaque sans provocation
  });
  it('un promeneur qui agit quitte sa promenade : il va vers sa cible et ne s\'écarte plus du joueur', () => {
    const p = body(0, 30); p.zone = 1; const peds = [p];
    stepPeds(peds, [{ x: 0, y: 29, fast: false }], DT, [{ dx: 0, dy: -1, speed: 2.6 }]);
    expect(p.st.vy).toBeLessThan(0);
    p.lull = 5; p.st.vx = p.st.vy = 0;
    for (let s = 0; s < 30; s++) stepPeds(peds, [], DT, [{ dx: 1, dy: 0, speed: 2.6 }]);
    expect(Math.hypot(p.st.vx, p.st.vy)).toBeLessThan(0.01);                      // engourdi par un câlin : il reste sur place
  });
  it('côté attaquant, mêmes règles pour tout corps : délais, blocage après un plaquage, pas vers la cible', () => {
    for (const a of [body(0, 0), makePedsLike()]) {
      const t = body(2.0, 0);
      expect(canPunch(a)).toBe(true);
      beginPunch(a, t.st.x, t.st.y); expect(canPunch(a)).toBe(false);
      let n = 0; while (stepLunge(a, DT)) { tickActor(a, DT); n++; }
      expect(Math.abs(Math.hypot(t.st.x - a.st.x, t.st.y - a.st.y) - PUNCH_HOLD)).toBeLessThan(0.01);   // s'est avancé jusqu'au contact
      expect(n).toBeLessThan(13);                                                    // avant que le poing n'arrive (0,2 s)
      for (let s = n; s < PUNCH_CD * 60 - 2; s++) tickActor(a, DT);
      expect(canPunch(a)).toBe(false); tickActor(a, 3 * DT); expect(canPunch(a)).toBe(true);
      const g = beginTake(a, t.st.x, t.st.y);
      expect(Math.hypot(t.st.x - g.x, t.st.y - g.y)).toBeCloseTo(TAKE_HOLD, 5);
      let locked = 0; while (stepLunge(a, DT)) { tickActor(a, DT); locked++; }
      expect(locked / 60).toBeCloseTo(TAKE_LOCK, 1);                                 // bloqué 1,9 s, quel que soit le corps
      expect(canTake(a)).toBe(false); for (let s = 0; s < (TAKE_CD - TAKE_LOCK) * 60 + 2; s++) tickActor(a, DT); expect(canTake(a)).toBe(true);
    }
  });
  it('plaqué : au sol 3 s comptées dès la chute, quel que soit le corps', () => {
    const p = body(0, 0); takeDownPed(p, 1, 0); let n = 0;
    while (p.down > 0 && n < 600) { stepPeds([p], [], DT); n++; }
    expect(n / 60).toBeGreaterThan(2.9); expect(n / 60).toBeLessThan(3.1);
  });
  it('petits groupes : les suiveurs marchent à côté du meneur', () => {
    const peds = makePeds(36), f = peds.filter(p => p.lead >= 0);
    expect(f.length).toBe(8); expect(new Set(peds.filter(p => p.grp >= 0).map(p => p.grp)).size).toBe(5);
    // 2 trios et 3 couples (T932 : un trio et deux couples entiers cèdent leurs rangs aux personnages à caractère, aucun suiveur sans meneur)
    for (let s = 0; s < 60 * 40; s++) stepPeds(peds, [], DT);
    for (const p of f) { const L = peds[p.lead]; expect(Math.hypot(p.st.x - L.st.x, p.st.y - L.st.y)).toBeLessThan(2.5); }
  });
  it('un groupe provoqué riposte ensemble, trois au plus ; un inconnu seul reste seul', () => {
    let most = 0, some = 0;
    for (let k = 0; k < 60; k++) {
      const minds = [makeMind(k * 3 + 1, false, 0), makeMind(k * 3 + 2, false, 0), makeMind(k * 3 + 3, false, 0), makeMind(k * 3 + 4, false, 0), makeMind(900 + k)];
      onPunched(minds[0], minds, ME, 1, 0, false); rally(minds, 0, ME, () => true);
      const n = minds.filter(m => m.to === ME && (m.act === A_PUNCH || m.act === A_TAKE)).length;
      most = Math.max(most, n); if (n >= 2) some++;
      expect(n).toBeLessThanOrEqual(GROUP_MAX);
      expect(minds[4].act).toBe(A_NONE);                                           // hors du groupe : ne s'en mêle pas
      onPunched(minds[4], minds, ME, 1, 0, false); if (n > 0) expect(minds[4].act).not.toBe(A_PUNCH);   // un inconnu ne s'ajoute pas
    }
    expect(most).toBe(GROUP_MAX); expect(some).toBeGreaterThan(20);
  });
});
function makePedsLike(): Ped { const p = body(5, 5); p.zone = 1; return p; }
describe('groupes (revue T19)', () => {
  it('un suiveur très loin de son meneur (après une poursuite) le rejoint au lieu de rester planté', () => {
    const peds = makePeds(9); const f = peds.find(p => p.lead >= 0)!, L = peds[f.lead];
    Object.assign(L.st, { vx: 0, vy: 0 }); f.st.x = L.st.x + 40; f.st.y = L.st.y; f.wait = 0;
    for (let s = 0; s < 60 * 30; s++) { L.wait = 1e9; stepPeds(peds, [], DT); }
    expect(Math.hypot(f.st.x - L.st.x, f.st.y - L.st.y)).toBeLessThan(3);
  });
});
