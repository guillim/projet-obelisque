// Ballon cœur à l'hélium (T25) : montée, plafond, dérive, descente, lâcher sur un coup, réapparition ; sans rendu.
import { describe, expect, it } from 'vitest';
import { aloft, BAL_DESC, BAL_DROP, BAL_HOLD, BAL_REACH, BAL_RESPAWN, BAL_TOP, BALLOON_SPOTS, driftFlight, FLY_DOWN, FLY_DROP, FLY_HOLD, FLY_NONE, FLY_RISE, holding, letGo, makeBalloons, makeFlight, nearBalloon, pedWantsBalloon, startFlight, stepAlt, stepBalloons, takeBalloon } from '@shared/balloon';
import { knockPed, makeBody, makePeds, stepFlightBody, stepPeds } from '@shared/peds';
import { free } from '@shared/actor';
import { punchable, staggerPed } from '@shared/punch';
import { makeWalker } from '@shared/walker';
import { makeProps, STATICS, surfaceAt, WORLD } from '@shared/world';

const DT = 1 / 60;
const flyFor = (f: ReturnType<typeof makeFlight>, s: number) => { let landed = false; for (let k = 0; k < Math.round(s / DT); k++) landed = stepAlt(f, DT) || landed; return landed; };

describe('ballon cœur', () => {
  it('monte doucement jusqu\'à 10 m et pas plus haut', () => {
    const f = makeFlight(); startFlight(f);
    expect(f.ph).toBe(FLY_RISE);
    let prev = 0, maxV = 0;
    for (let k = 0; k < 60 * 12; k++) { stepAlt(f, DT); maxV = Math.max(maxV, (f.alt - prev) / DT); prev = f.alt; expect(f.alt).toBeLessThanOrEqual(BAL_TOP + 1e-9); }
    expect(maxV).toBeLessThan(2);                     // montée douce
    expect(f.alt).toBe(BAL_TOP);
    expect([FLY_HOLD, FLY_DOWN]).toContain(f.ph);
    // la montée prend quelques secondes (ni un bond, ni une éternité)
    const g = makeFlight(); startFlight(g); let t = 0; while (g.ph === FLY_RISE && t < 30) { stepAlt(g, DT); t += DT; }
    expect(t).toBeGreaterThan(4); expect(t).toBeLessThan(10);
  });
  it('reste en l\'air BAL_HOLD s, puis redescend à 1 m/s et se pose sur ses pieds', () => {
    const f = makeFlight(); startFlight(f);
    while (f.ph === FLY_RISE) stepAlt(f, DT);
    flyFor(f, BAL_HOLD - 0.1); expect(f.ph).toBe(FLY_HOLD); expect(f.alt).toBe(BAL_TOP);
    flyFor(f, 0.2); expect(f.ph).toBe(FLY_DOWN);
    const a0 = f.alt; flyFor(f, 2); expect((a0 - f.alt) / 2).toBeCloseTo(BAL_DESC, 2);
    const landed = flyFor(f, 20);
    expect(landed).toBe(true); expect(f.ph).toBe(FLY_NONE); expect(f.alt).toBe(0);
  });
  it('un coup fait lâcher le ballon : redescente lente, sans vol tenu', () => {
    const p = makeBody(makeWalker(0, 30, 0)); startFlight(p.fly);
    for (let k = 0; k < 20; k++) stepFlightBody(p, DT);                    // encore près du sol
    expect(aloft(p.fly)).toBe(false); expect(punchable(p)).toBe(true);
    staggerPed(p, 1, 0); stepFlightBody(p, DT);
    expect(p.fly.ph).toBe(FLY_DROP); expect(holding(p.fly)).toBe(false);
    // haut dans le ciel : hors d'atteinte ; un lâcher là-haut redescend à BAL_DROP m/s
    const q = makeBody(makeWalker(0, 30, 0)); startFlight(q.fly);
    for (let k = 0; k < 60 * 8; k++) stepFlightBody(q, DT);
    expect(aloft(q.fly)).toBe(true); expect(punchable(q)).toBe(false); expect(free(q)).toBe(false);
    letGo(q.fly); const a0 = q.fly.alt; stepFlightBody(q, 1); expect(a0 - q.fly.alt).toBeCloseTo(BAL_DROP, 5);
    // renversé par une voiture près du sol : lâche aussi
    const r = makeBody(makeWalker(0, 30, 0)); startFlight(r.fly); stepFlightBody(r, DT); knockPed(r, 8, 0); stepFlightBody(r, DT); expect(r.fly.ph).toBe(FLY_DROP);
  });
  it('dérive au joystick à l\'allure de la marche, sans sortir de la carte ni passer dans l\'obélisque', () => {
    const p = makeBody(makeWalker(80, 0, 0)); startFlight(p.fly);
    while (p.fly.ph === FLY_RISE) stepFlightBody(p, DT);
    let vmax = 0;
    for (let k = 0; k < 60 * 60; k++) { p.fly.ph = FLY_HOLD; p.fly.t = 0; driftFlight(p.fly, p.st, 1, 0, DT); vmax = Math.max(vmax, Math.hypot(p.st.vx, p.st.vy)); }
    expect(vmax).toBeLessThanOrEqual(1.5 + 1e-6);
    expect(p.st.x).toBeLessThan(WORLD.halfW - 2);
    expect(p.st.x).toBeLessThan(WORLD.halfW - 4);                        // bord doux : freiné avant le bord
    const o = makeBody(makeWalker(-12, 0, 0)); o.fly.ph = FLY_HOLD; o.fly.alt = BAL_TOP;
    for (let k = 0; k < 60 * 20; k++) { driftFlight(o.fly, o.st, 1, 0, DT); expect(Math.hypot(o.st.x, o.st.y)).toBeGreaterThan(1.8); }
  });
  it('les ballons reparaissent 60 s après avoir été pris ; poteaux dégagés, hors chaussée', () => {
    const b = makeBalloons(); const [x, y] = BALLOON_SPOTS[0];
    expect(nearBalloon(b, x + 1, y)).toBe(0); expect(nearBalloon(b, x + BAL_REACH + 0.1, y)).toBe(-1);
    takeBalloon(b, 0); expect(nearBalloon(b, x, y)).toBe(-1);
    for (let k = 0; k < Math.round((BAL_RESPAWN - 1) / DT); k++) stepBalloons(b, DT);
    expect(nearBalloon(b, x, y)).toBe(-1);
    for (let k = 0; k < Math.round(1.1 / DT); k++) stepBalloons(b, DT);
    expect(nearBalloon(b, x, y)).toBe(0);
    const props = makeProps();
    for (const [px, py] of BALLOON_SPOTS) {
      expect(['plaza', 'island']).toContain(surfaceAt(px, py));
      for (const s of STATICS) {
        const d = s.kind === 'circle' ? Math.hypot(px - s.x, py - s.y) - s.r : Math.max(Math.abs(px - s.x) - s.hw, Math.abs(py - s.y) - s.hh);
        expect(d, s.tag).toBeGreaterThan(1.5);
      }
      for (const q of props) expect(Math.hypot(px - q.x, py - q.y)).toBeGreaterThan(1.5);
    }
  });
  it('un promeneur en prend un, rarement, vole puis revient marcher (mêmes règles pour tous)', () => {
    const b = makeBalloons(); b.pedCd = 0; const [x, y] = BALLOON_SPOTS[1];
    let got = -1, t = 0; while (got < 0 && t < 120) { got = pedWantsBalloon(b, x + 0.5, y, DT); t += DT; }
    expect(got).toBe(1); expect(t).toBeGreaterThan(0.05);
    expect(pedWantsBalloon(b, x + 0.5, y, DT)).toBe(-1);                   // un seul à la fois, puis une longue pause
    const peds = makePeds(4); const p = peds[0]; p.st.x = x; p.st.y = y; startFlight(p.fly);
    let top = 0; for (let k = 0; k < 60 * 40; k++) { stepPeds(peds, [], DT); top = Math.max(top, p.fly.alt); }
    expect(top).toBe(BAL_TOP); expect(p.fly.ph).toBe(FLY_NONE); expect(free(p)).toBe(true);
  });
});
