// T59c : test « doré » des comportements des promeneurs. Toute la simulation des piétons (buts, promeneurs, esprits et ripostes,
// amis, file du camion à crêpes, foule d'ambiance et du concert, circulation) tourne plusieurs minutes pour plusieurs graines ; une
// empreinte de l'état est relevée à intervalles réguliers. Les empreintes ont été enregistrées sur la base, AVANT le déplacement du
// code dans shared/comportements/ : un déplacement pur les laisse identiques au bit près (mêmes tirages, dans le même ordre).
import { describe, expect, it } from 'vitest';
import { makeGoals, stepGoals, type Mover } from '@shared/but';
import { knockPed, makePeds, stepPeds, type PedGo } from '@shared/peds';
import { A_HUG, A_KICK, A_PUNCH, A_TAKE, makeMinds, mindFired, NPC_FIRE, NPC_GO, NPC_NOTHING, NPC_STAND, NPC_STEER, onHugged, onPunched, onTaken, rally, spontaneous, stepMind, type Cand } from '@shared/npc';
import { befriend, F_GO, F_STAND, FOLLOW, stepFriend, type Lead } from '@shared/friend';
import { makeCrepes, seedCrepes, stepCrepes } from '@shared/crepes';
import { makeCrowd, stepCrowd, type Pusher } from '@shared/concert';
import { addAmbient, stepAmbient } from '@shared/ambiance';
import { makeTraffic, stepTraffic } from '@shared/traffic';
import { makeProps } from '@shared/world';
import { BODY_R } from '@shared/peds';

const DT = 1 / 60, N = 42, AMB = 36, ME = -2;

/** Empreinte FNV-1a 32 bits des bits exacts des nombres. */
function hasher() {
  let h = 0x811c9dc5 >>> 0; const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  const word = (w: number) => { for (let k = 0; k < 4; k++) { h ^= (w >>> (k * 8)) & 255; h = Math.imul(h, 0x01000193) >>> 0; } };
  return { num(x: number) { f[0] = x; word(u[0]); word(u[1]); }, arr(a: ArrayLike<number>) { for (let k = 0; k < a.length; k++) { f[0] = a[k]; word(u[0]); word(u[1]); } }, get: () => h.toString(16).padStart(8, '0') };
}

export const ACT = { fire: 0, follow: 0, crossed: 0, looked: 0, selfies: 0, served: 0 };
function run(seed: number, minutes: number): string[] {
  const peds = makePeds(N, 77 + seed), minds = makeMinds(N, 31 + seed), goals = makeGoals(AMB, 5151 + seed), crepes = makeCrepes(AMB, 1337 + seed);
  const props = makeProps(), crowd = addAmbient(makeCrowd(2024 + seed), props, 200, 39 + seed), ai = makeTraffic(14);
  seedCrepes(crepes, peds, AMB);
  const go: (PedGo | null)[] = new Array(N).fill(null), spont = { r: 977 + seed, me: 0 }, cands: Cand[] = [], movers: Mover[] = [];
  // Le joueur : il marche en rond autour de l'obélisque ; il frappe, plaque et câline des promeneurs à heures fixes
  const me = { x: 0, y: 12, vx: 0, vy: 0 }, out: string[] = [];
  const body = (k: number) => (k === ME ? { x: me.x, y: me.y } : peds[k].st);
  let rs = (seed * 2654435761) >>> 0 || 1; const r = () => (rs = (rs * 1664525 + 1013904223) >>> 0) / 4294967296;
  const steps = Math.round(minutes * 60 / DT);
  for (let n = 0; n < steps; n++) {
    const t = n * DT, a = t * 0.05;
    me.x = 12 * Math.cos(a); me.y = 12 + 12 * Math.sin(a); me.vx = -0.6 * Math.sin(a); me.vy = 0.6 * Math.cos(a);
    // Circulation (les promeneurs freinent les voitures, comme dans le jeu hors ligne)
    const folk = [me, ...peds.slice(0, AMB).map(p => p.st)];
    stepTraffic(ai, [], DT, folk, true);
    const push: Pusher[] = [{ x: me.x, y: me.y, r: 0.42 }]; for (let i = 0; i < N; i++) push.push({ x: peds[i].st.x, y: peds[i].st.y, r: BODY_R });
    stepAmbient(crowd, DT, push); stepCrowd(crowd, push, DT);
    // Actes scriptés du joueur : toutes les 6 s un coup, toutes les 17 s un plaquage, toutes les 23 s un câlin (qui fait un ami)
    if (n % 360 === 180 || n % 1020 === 500 || n % 1380 === 700) {
      const k = Math.floor(r() * AMB), p = peds[k], dx = p.st.x - me.x, dy = p.st.y - me.y;
      if (n % 360 === 180) { onPunched(minds[k], minds, ME, dx, dy, r() < 0.3); p.stag = 0.6; rally(minds, k, ME, j => Math.hypot(peds[j].st.x - p.st.x, peds[j].st.y - p.st.y) < 10); }
      else if (n % 1020 === 500) { onTaken(minds[k], minds, ME, dx, dy); knockPed(p, dx * 0.5, dy * 0.5); }
      else { onHugged(minds[k], ME); befriend(minds[k], minds, ME); p.lull = 1.5; }
    }
    // Esprits : riposte, poursuite, ami qui suit (comme thinkNpc de main.ts)
    const lead: Lead = { x: me.x, y: me.y, h: Math.atan2(me.vy, me.vx), v: Math.hypot(me.vx, me.vy), car: false };
    for (let i = 0; i < N; i++) {
      const m = minds[i], self = peds[i], ready = self.down <= 0 && self.stag <= 0 && self.lull <= 0;
      const tgt = m.mode ? { ...body(m.to), ok: true } : null;
      const res = stepMind(m, minds, self, ready, tgt, DT);
      const f = m.fr > 0 ? stepFriend(m, self.st, m.fl === ME ? lead : null, res === NPC_NOTHING && m.mode === 0 && ready, DT) : 0;
      let g: PedGo | null = null;
      if (res === NPC_NOTHING) { if (f === F_GO) ACT.follow++, g = { dx: FOLLOW.dx, dy: FOLLOW.dy, speed: FOLLOW.speed, sep: true, keep: FOLLOW.keep }; else if (f === F_STAND) g = { dx: 0, dy: 0, speed: 0, fh: FOLLOW.fh }; }
      else if (res === NPC_STEER) g = { dx: NPC_GO.dx, dy: NPC_GO.dy, speed: NPC_GO.speed, sep: m.fr > 0 };
      else if (res === NPC_STAND) g = { dx: 0, dy: 0, speed: 0 };
      else if (res === NPC_FIRE) {
        ACT.fire++; mindFired(m); g = { dx: 0, dy: 0, speed: 0 };
        const to = m.to; if (to >= 0) {
          const q = peds[to], dx = q.st.x - self.st.x, dy = q.st.y - self.st.y;
          if (m.act === A_PUNCH || m.act === A_KICK) { onPunched(minds[to], minds, i, dx, dy, false); q.stag = 0.5; }
          else if (m.act === A_TAKE) { onTaken(minds[to], minds, i, dx, dy); knockPed(q, dx * 0.4, dy * 0.4); }
          else if (m.act === A_HUG) { onHugged(minds[to], i); q.lull = 1; }
        }
      }
      go[i] = g;
    }
    cands.length = 0;
    for (let i = 0; i < AMB; i++) cands.push({ key: i, x: peds[i].st.x, y: peds[i].st.y, ok: peds[i].down <= 0 && peds[i].stag <= 0 });
    cands.push({ key: ME, x: me.x, y: me.y, ok: true });
    spontaneous(spont, minds, cands, AMB, k => k === ME, DT);
    stepCrepes(crepes, peds, AMB, go, n % 7200 < 3600 ? me : null, DT, i => minds[i].fr > 0);
    movers.length = 0; for (const c of ai) movers.push({ x: c.st.x, y: c.st.y, v: Math.hypot(c.st.vx, c.st.vy) });
    stepGoals(goals, peds, AMB, go, movers, DT, i => minds[i].fr > 0 || crepes.arr[i] >= 0);
    stepPeds(peds, [{ x: me.x, y: me.y, fast: false }], DT, go, props, AMB, ai.map(c => c.st));
    // Effets qui s'écoulent (dans le jeu : actor.ts et main.ts)
    for (const p of peds) { if (p.stag > 0) p.stag = Math.max(0, p.stag - DT); if (p.lull > 0) p.lull = Math.max(0, p.lull - DT); }
    if ((n + 1) % 1800 === 0) {
      const h = hasher();
      for (const p of peds) { h.num(p.st.x); h.num(p.st.y); h.num(p.st.vx); h.num(p.st.vy); h.num(p.st.h); h.num(p.down); h.num(p.wait); h.num(p.zone); }
      for (const m of minds) { h.num(m.mode); h.num(m.act); h.num(m.to); h.num(m.t); h.num(m.cd); h.num(m.r); h.num(m.fr); h.num(m.fl); }
      h.arr(goals.kind); h.arr(goals.ph); h.arr(goals.cd); h.arr(goals.x); h.arr(goals.sf); h.num(goals.r); h.num(goals.crossed); h.num(goals.looked); h.num(goals.selfies);
      h.arr(crepes.line); h.arr(crepes.arr); h.num(crepes.r); h.num(crepes.served); h.num(crepes.quit); h.num(spont.r);
      h.arr(crowd.ox); h.arr(crowd.oy); h.arr(crowd.loop);
      for (const c of ai) { h.num(c.s); h.num(c.v); }
      out.push(h.get());
    }
  }
  ACT.crossed += goals.crossed; ACT.looked += goals.looked; ACT.selfies += goals.selfies; ACT.served += crepes.served;
  return out;
}

// Empreintes relevées sur la base f96703c (avant T59c), une toutes les 30 s de simulation
const GOLD: Record<number, string[]> = {
  0: ['e6043b50', '9f3f86af', '6cfae5b2', '60a39fc0', '88138fa6', 'e11abf08', '386e8001', '515286dc'],
  1: ['3ab4f696', '648c6e42', '14a2f063', '1a9b2426', '14dd5c1f', 'f954f620', '672bc9eb', 'f06a60e9'],
  2: ['b0715406', '2d861648', '4df162b2', '99a1024f', '15813541', 'f80a1c0f', '5b41fa76', '59ca8435'],
};

describe('comportements des promeneurs : simulation inchangée (T59c)', () => {
  for (const seed of [0, 1, 2]) it(`graine ${seed}, 4 minutes`, () => {
    const got = run(seed, 4);
    expect(got).toEqual(GOLD[seed]);
  }, 120_000);
  it('la simulation exerce chaque comportement', () => {
    for (const k of Object.keys(ACT) as (keyof typeof ACT)[]) expect(ACT[k], k).toBeGreaterThan(0);
  });
});
