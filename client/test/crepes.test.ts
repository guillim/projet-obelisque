// Camion à crêpes (T26) : emprise solide, vendeur au comptoir, file de 3 à 6 personnes, attente 20 à 60 s, départ avec la crêpe.
import { describe, expect, it } from 'vitest';
import { COUNTER, HOLD_T, makeCrepes, seedCrepes, Q_MAX, Q_MIN, Q_WALK, slot, stepCrepes, STAY_MAX, STAY_MIN, TRUCK, VENDOR, type Crepes } from '@shared/crepes';
import { knockPed, makePeds, stepPeds, type Ped, type PedGo } from '@shared/peds';
import { COINS, CAR_SPAWNS, spawnPoint } from '@shared/proto';
import { DUMMY_AT, makeProps, STATICS, START_LINE, surfaceAt } from '@shared/world';
import { collideStatics, makeWalker } from '@shared/walker';

const DT = 1 / 60, N = 36;
function sim(seconds: number, each?: (q: Crepes, peds: Ped[], t: number) => void, me?: () => { x: number; y: number; vx: number; vy: number } | null) {
  const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
  seedCrepes(q, peds); let mine = 0;
  for (let n = 0; n < seconds * 60; n++) {
    go.fill(null);
    if (stepCrepes(q, peds, N, go, me ? me() : null, DT)) mine++;
    stepPeds(peds, [], DT, go);
    each?.(q, peds, n * DT);
  }
  return { peds, q, mine };
}

describe('camion à crêpes', () => {
  it('est solide, hors chaussée, loin du tour, des pièces, des voitures garées, des apparitions et du mannequin', () => {
    const boxes = STATICS.filter(s => s.tag === 'truck'); expect(boxes.length).toBe(4);
    for (let x = TRUCK.x0; x <= TRUCK.x1; x += 0.25) for (let y = TRUCK.y0; y <= TRUCK.y1; y += 0.25) expect(surfaceAt(x, y)).not.toBe('road');
    const d = (x: number, y: number) => Math.max(0, Math.abs(x - TRUCK.x) - (TRUCK.x1 - TRUCK.x0) / 2, Math.abs(y - (TRUCK.y0 + TRUCK.y1) / 2) - (TRUCK.y1 - TRUCK.y0) / 2);
    for (const [x, y] of COINS) expect(d(x, y)).toBeGreaterThan(8);
    for (const [x, y] of CAR_SPAWNS) expect(d(x, y)).toBeGreaterThan(8);
    for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(d(x, y)).toBeGreaterThan(8); }
    expect(d(DUMMY_AT[0], DUMMY_AT[1])).toBeGreaterThan(8);
    expect(TRUCK.y1).toBeLessThan(START_LINE.y - 20);
    for (const p of makeProps()) expect(d(p.x, p.y)).toBeGreaterThan(0.5);
    // personne n'entre : un corps poussé contre le comptoir reste dehors
    const w = makeWalker(TRUCK.x0 - 0.3, -39, 0); for (let i = 0; i < 30; i++) { w.x += 0.05; collideStatics(w); } expect(w.x).toBeLessThan(TRUCK.x0);
    for (let k = 0; k < Q_MAX + 2; k++) { const s = slot(k, { x: 0, y: 0 }); expect(surfaceAt(s.x, s.y)).not.toBe('road'); expect(STATICS.every(b => b.kind === 'circle' ? Math.hypot(s.x - b.x, s.y - b.y) > b.r + 0.5 : Math.abs(s.x - b.x) > b.hw + 0.4 || Math.abs(s.y - b.y) > b.hh + 0.4)).toBe(true); }
  });

  it('au plus 6 qui attendent et 4 en chemin, au moins 3 dans la file 60 % du temps, attente de 20 à 60 s, départ avec la crêpe ; le vendeur reste derrière son comptoir', () => {
    let maxLen = 0, maxWalk = 0, filled = 0, samples = 0, gone = 0, checked = 0; const left: number[] = [];
    const seen = new Set<number>(), servedAt = new Map<number, number>();
    const { q, peds } = sim(600, (q, peds, t) => {
      const arrived = q.line.filter(k => q.arr[k] >= 0).length; maxLen = Math.max(maxLen, arrived); maxWalk = Math.max(maxWalk, q.line.length - arrived);
      if (t > 60) { samples++; if (q.line.length >= Q_MIN) filled++; }
      const v = peds[VENDOR].st; if (Math.round(t * 60) % 30 === 0) expect(v.x > TRUCK.x0 && v.x < TRUCK.x1 && v.y > TRUCK.y0 && v.y < TRUCK.y1).toBe(true);
      for (let i = 0; i < N; i++) if (q.hold[i] > HOLD_T - DT * 1.5 && !seen.has(i)) { seen.add(i); left.push(i); servedAt.set(i, t); }
      // dans les 20 s qui suivent sa crêpe, il est reparti (à plus de 4 m du comptoir)
      for (const [i, t0] of servedAt) { const d = Math.hypot(peds[i].st.x - COUNTER.x, peds[i].st.y - COUNTER.y);
        if (d > 4) { servedAt.delete(i); checked++; gone++; } else if (t - t0 >= 20) { servedAt.delete(i); checked++; } }
    });
    expect(maxLen).toBeLessThanOrEqual(Q_MAX); expect(maxWalk).toBeLessThanOrEqual(Q_WALK);
    expect(q.served).toBeGreaterThan(8);
    expect(filled / samples).toBeGreaterThan(0.6);
    for (let i = 0; i < N; i++) if (q.stay[i] >= 0) { expect(q.stay[i]).toBeGreaterThanOrEqual(STAY_MIN - 0.01); expect(q.stay[i]).toBeLessThanOrEqual(STAY_MAX + 1); }
    expect(left).not.toContain(VENDOR);
    expect(checked).toBeGreaterThan(5); expect(gone).toBe(checked);
    void peds;
  });

  it('un promeneur renversé ou qui agit quitte la file ; un servi repart avec sa crêpe à la main', () => {
    const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
    seedCrepes(q, peds); go.fill(null); stepCrepes(q, peds, N, go, null, DT);
    expect(q.line.length).toBe(Q_MIN);
    const a = q.line[1], b = q.line[2];
    knockPed(peds[a], 3, 0); go.fill(null); stepCrepes(q, peds, N, go, null, DT);
    expect(q.line).not.toContain(a);
    go.fill(null); go[b] = { dx: 1, dy: 0, speed: 2 }; stepCrepes(q, peds, N, go, null, DT);
    expect(q.line).not.toContain(b);
    const f = q.line[0]; let t = 0;
    while (q.line.includes(f) && t < 70) { go.fill(null); stepCrepes(q, peds, N, go, null, DT); stepPeds(peds, [], DT, go); t += DT; }
    expect(q.hold[f]).toBeGreaterThan(HOLD_T - 1);
    const d0 = Math.hypot(peds[f].st.x - COUNTER.x, peds[f].st.y - COUNTER.y);
    for (let n = 0; n < 60 * 15; n++) { go.fill(null); stepCrepes(q, peds, N, go, null, DT); stepPeds(peds, [], DT, go); }
    expect(Math.hypot(peds[f].st.x - COUNTER.x, peds[f].st.y - COUNTER.y)).toBeGreaterThan(d0 + 3);
  });

  it('le joueur fait la queue comme tout le monde, est servi, et quitte la file en s\'éloignant', () => {
    const me = { x: 30, y: -39, vx: 0, vy: 0 }; let joinedAt = -1, servedAt = -1;
    const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
    seedCrepes(q, peds);
    for (let n = 0; n < 60 * 120 && servedAt < 0; n++) {
      const t = n * DT;
      if (q.line.includes(N)) { const s = slot(q.line.indexOf(N), { x: 0, y: 0 }); me.x += (s.x - me.x) * 0.2; me.y += (s.y - me.y) * 0.2; }
      else if (t > 1) { let a = 0; while (a < q.line.length && q.arr[q.line[a]] >= 0) a++; const s = slot(a, { x: 0, y: 0 }); me.x = s.x; me.y = s.y; }
      go.fill(null);
      if (stepCrepes(q, peds, N, go, me, DT)) servedAt = t;
      stepPeds(peds, [], DT, go);
      if (joinedAt < 0 && q.line.includes(N)) joinedAt = t;
    }
    expect(joinedAt).toBeGreaterThan(0);
    expect(servedAt - joinedAt).toBeGreaterThanOrEqual(STAY_MIN - 0.1); expect(servedAt - joinedAt).toBeLessThanOrEqual(STAY_MAX + 1);
    expect(q.hold[N]).toBeGreaterThan(HOLD_T - 1);
    // une autre fois : je rejoins, puis je m'en vais
    const q2 = makeCrepes(N), p2 = makePeds(N); seedCrepes(q2, p2); go.fill(null); stepCrepes(q2, p2, N, go, null, DT);
    const s = slot(q2.line.length, { x: 0, y: 0 }), m2 = { x: s.x, y: s.y, vx: 0, vy: 0 };
    go.fill(null); stepCrepes(q2, p2, N, go, m2, DT); expect(q2.line).toContain(N);
    m2.x -= 6; for (let n = 0; n < 120; n++) { go.fill(null); stepCrepes(q2, p2, N, go, m2, DT); }
    expect(q2.line).not.toContain(N);
  });
});

describe('contournement du camion', () => {
  it('un promeneur qui doit passer de l\'autre côté du camion le contourne au lieu d\'y rester collé', () => {
    for (const [x0, y0, x1, y1] of [[49, -40, 58, -40], [58, -39, 47, -38], [52.5, -46, 52.5, -33], [50.5, -42.3, 72, -43.8], [52.5, -34, 52.5, -48]]) {
      const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
      q.attract = 1e9;                                                              // pas de file : seul le contournement joue
      const p = peds[0]; p.lead = -1; p.grp = -1; Object.assign(p.st, { x: x0, y: y0, vx: 0, vy: 0 }); p.tx = x1; p.ty = y1; p.wait = 0;
      for (let i = 1; i < N; i++) if (peds[i].lead === 0) peds[i].lead = -1;
      let n = 0; for (; n < 60 * 40 && Math.hypot(p.st.x - x1, p.st.y - y1) > 0.9; n++) { go.fill(null); stepCrepes(q, peds, N, go, null, DT); go.fill(null, 1); stepPeds(peds, [], DT, go); p.tx = x1; p.ty = y1; p.wait = 0; }
      expect(Math.hypot(p.st.x - x1, p.st.y - y1), `${x0},${y0} → ${x1},${y1}`).toBeLessThan(0.9);
    }
  });
});

describe('amis (T22) et file', () => {
  it('un promeneur pris ailleurs (ami qui suit quelqu\'un) n\'est ni attiré ni gardé dans la file', () => {
    const peds = makePeds(N), q = makeCrepes(N), go: (PedGo | null)[] = new Array(N).fill(null);
    seedCrepes(q, peds); const f = q.line[0], taken = (i: number) => i === f || i % 2 === 1;
    for (let n = 0; n < 60 * 120; n++) {
      go.fill(null); stepCrepes(q, peds, N, go, null, DT, taken); stepPeds(peds, [], DT, go);
      for (const k of q.line) expect(taken(k)).toBe(false);
    }
    expect(q.hold[f]).toBe(0);
  });
});
