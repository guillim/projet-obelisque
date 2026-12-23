// Ballon cœur à l'hélium (T25) : montée, plafond, dérive, descente, lâcher sur un coup, réapparition ; sans rendu.
import { describe, expect, it } from 'vitest';
import { flightFloor } from '@shared/balloon';
import { TRENCH, TRENCH_J } from '@shared/world';
import { aloft, BAL_HOLD, BAL_REACH, BAL_TOP, BALLOON_SPOTS, driftFlight, FLY_DOWN, FLY_HOLD, FLY_NONE, FLY_RISE, holding, makeBalloons, makeFlight, nearBalloon, pedWantsBalloon, startFlight, stepAlt, stepBalloons, takeBalloon } from '@shared/balloon';
import { knockPed, makeBody, makePeds, stepFlightBody, stepPeds } from '@shared/peds';
import { free } from '@shared/actor';
import { punchable, staggerPed, stepStagger } from '@shared/punch';
import { makeWalker, stepWalker, WALKER_R, type WalkerState } from '@shared/walker';
import { makeProps, SOLIDS, STATICS, surfaceAt, WORLD, type SolidShape } from '@shared/world';
import type { Ped } from '@shared/peds';

const DT = 1 / 60;
const flyFor = (f: ReturnType<typeof makeFlight>, s: number) => { let landed = false; for (let k = 0; k < Math.round(s / DT); k++) landed = stepAlt(f, DT) || landed; return landed; };

describe('ballon cœur', () => {
  it('monte doucement jusqu\'à 10 m et pas plus haut', () => {
    const f = makeFlight(); startFlight(f);
    expect(f.ph).toBe(FLY_RISE);
    let prev = 0, maxV = 0;
    for (let k = 0; k < 60 * 12; k++) { stepAlt(f, DT); maxV = Math.max(maxV, (f.alt - prev) / DT); prev = f.alt; expect(f.alt).toBeLessThanOrEqual(10 + 1e-9); }
    expect(maxV).toBeLessThan(2);                     // montée douce
    expect(f.alt).toBe(10);                          // 10 m mesurés, pas la constante (T62b)
    expect([FLY_HOLD, FLY_DOWN]).toContain(f.ph);
    // la montée prend quelques secondes (ni un bond, ni une éternité)
    const g = makeFlight(); startFlight(g); let t = 0; while (g.ph === FLY_RISE && t < 30) { stepAlt(g, DT); t += DT; }
    expect(t).toBeGreaterThan(4); expect(t).toBeLessThan(10);
    // montée lisible : entre 1 et 8 m au bout de 3 s (ancien contrôle de ballon.mjs)
    const h = makeFlight(); startFlight(h); flyFor(h, 3); expect(h.alt).toBeGreaterThan(1); expect(h.alt).toBeLessThan(8);
  });
  it('reste en l\'air BAL_HOLD s, puis redescend à 1 m/s et se pose sur ses pieds', () => {
    const f = makeFlight(); startFlight(f);
    while (f.ph === FLY_RISE) stepAlt(f, DT);
    flyFor(f, BAL_HOLD - 0.1); expect(f.ph).toBe(FLY_HOLD); expect(f.alt).toBe(10);
    flyFor(f, 0.2); expect(f.ph).toBe(FLY_DOWN);
    const a0 = f.alt; flyFor(f, 2); expect((a0 - f.alt) / 2).toBeCloseTo(1.0, 2);   // 1 m/s mesuré
    const landed = flyFor(f, 20);
    expect(landed).toBe(true); expect(f.ph).toBe(FLY_NONE); expect(f.alt).toBe(0);
  });
  it('un coup fait lâcher le ballon près du sol : la hauteur devient une petite chute, personne ne titube en flottant', () => {
    const p = makeBody(makeWalker(0, 30, 0)); startFlight(p.fly);
    for (let k = 0; k < 20; k++) stepFlightBody(p, DT);                    // encore près du sol
    expect(aloft(p.fly)).toBe(false); expect(punchable(p)).toBe(true);
    const a0 = p.fly.alt; expect(a0).toBeGreaterThan(0.05);
    staggerPed(p, 1, 0); expect(stepFlightBody(p, DT)).toBe(false);
    expect(p.fly.ph).toBe(FLY_NONE); expect(p.fly.alt).toBe(0); expect(holding(p.fly)).toBe(false); expect(p.z).toBeCloseTo(a0, 6);
    let t = 0; while (p.z > 0 && t < 2) { stepStagger(p, [], DT); t += DT; }
    expect(p.z).toBe(0); expect(t).toBeLessThan(0.5);                       // retombe pendant qu'il titube (≤ 1,2 m : < 0,4 s)
    // haut dans le ciel : hors d'atteinte
    const q = makeBody(makeWalker(0, 30, 0)); startFlight(q.fly);
    for (let k = 0; k < 60 * 8; k++) stepFlightBody(q, DT);
    expect(aloft(q.fly)).toBe(true); expect(punchable(q)).toBe(false); expect(free(q)).toBe(false);
    // renversé par une voiture près du sol : lâche aussi, et la chute reprend sa hauteur
    const r = makeBody(makeWalker(0, 30, 0)); startFlight(r.fly); for (let k = 0; k < 20; k++) stepFlightBody(r, DT);
    const ra = r.fly.alt; knockPed(r, 8, 0); stepFlightBody(r, DT); expect(r.fly.ph).toBe(FLY_NONE); expect(r.z).toBeGreaterThanOrEqual(ra);
  });
  it('dérive au joystick à l\'allure de la marche, sans sortir de la carte ni passer dans l\'obélisque', () => {
    const p = makeBody(makeWalker(80, 0, 0)); startFlight(p.fly);
    while (p.fly.ph === FLY_RISE) stepFlightBody(p, DT);
    let vmax = 0;
    for (let k = 0; k < 60 * 60; k++) { p.fly.ph = FLY_HOLD; p.fly.t = 0; driftFlight(p.fly, p.st, 1, 0, DT); vmax = Math.max(vmax, Math.hypot(p.st.vx, p.st.vy)); }
    expect(vmax).toBeLessThanOrEqual(1.5 + 1e-6); expect(vmax).toBeGreaterThan(1.45);   // l'allure de la marche, atteinte
    expect(p.st.x).toBeLessThan(WORLD.halfW - 2);
    expect(p.st.x).toBeLessThan(WORLD.halfW - 4);                        // bord doux : freiné avant le bord
    const o = makeBody(makeWalker(-12, 0, 0)); o.fly.ph = FLY_HOLD; o.fly.alt = BAL_TOP;
    for (let k = 0; k < 60 * 20; k++) { driftFlight(o.fly, o.st, 1, 0, DT); expect(Math.hypot(o.st.x, o.st.y)).toBeGreaterThan(1.3 + WALKER_R - 0.03); }
  });
  it('les ballons reparaissent 60 s après avoir été pris ; poteaux dégagés, hors chaussée', () => {
    const b = makeBalloons(); const [x, y] = BALLOON_SPOTS[0];
    expect(nearBalloon(b, x + 1, y)).toBe(0); expect(nearBalloon(b, x + BAL_REACH + 0.1, y)).toBe(-1);
    takeBalloon(b, 0); expect(nearBalloon(b, x, y)).toBe(-1);
    for (let k = 0; k < Math.round(59 / DT); k++) stepBalloons(b, DT);
    expect(nearBalloon(b, x, y)).toBe(-1);
    for (let k = 0; k < Math.round(1.1 / DT); k++) stepBalloons(b, DT);
    expect(nearBalloon(b, x, y)).toBe(0);
    const props = makeProps();
    for (const [px, py] of BALLOON_SPOTS) {
      expect(['plaza', 'island']).toContain(surfaceAt(px, py));
      for (const s of STATICS) {
        if (s.tag === 'balpost' && s.x === px && s.y === py) continue;      // son propre poteau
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

// Empiètement (m) d'un corps sur un objet du décor (positif : il est dedans)
const inside = (sh: SolidShape, s: WalkerState) => sh.kind === 'circle'
  ? sh.r + WALKER_R - Math.hypot(s.x - sh.x, s.y - sh.y)
  : (() => { const cx = Math.max(sh.x - sh.hw, Math.min(s.x, sh.x + sh.hw)), cy = Math.max(sh.y - sh.hh, Math.min(s.y, sh.y + sh.hh)); const d = Math.hypot(s.x - cx, s.y - cy); return d > 0 ? WALKER_R - d : WALKER_R + Math.min(sh.hw - Math.abs(s.x - sh.x), sh.hh - Math.abs(s.y - sh.y)); })();
// Vol complet piloté comme en jeu (stepFlightBody puis driftFlight), le joystick poussé vers (tx, ty) : déplacement maximal par pas,
// pire empiètement sur un objet plus haut que soi, et vérification qu'on se pose
function flyInto(p: Ped, tx: number, ty: number, s = 60) {
  let step = 0, worst = 0, t = 0;
  while (t < s) {
    const x0 = p.st.x, y0 = p.st.y, a0 = p.fly.alt;
    if (!stepFlightBody(p, DT)) break;
    const dx = tx - p.st.x, dy = ty - p.st.y, d = Math.hypot(dx, dy) || 1;
    driftFlight(p.fly, p.st, dx / d, dy / d, DT);
    step = Math.max(step, Math.hypot(p.st.x - x0, p.st.y - y0, p.fly.alt - a0));
    for (const sh of SOLIDS) if (sh.z > p.fly.alt + 1e-6) worst = Math.max(worst, inside(sh, p.st));
    t += DT;
  }
  return { step, worst, landed: p.fly.ph === FLY_NONE && p.fly.alt === 0 };
}
describe('ballon cœur : rien ne se traverse en vol', () => {
  const pav = STATICS.find(s => s.tag === 'pavilion')!, fon = STATICS.find(s => s.tag === 'fountain')!;
  const cases: [string, number, number, number, number][] = [
    ['au ras de l\'obélisque, poussé contre lui', 3.2, 0.6, 0, 0],
    ['au-dessus du piédestal de l\'obélisque', 1.9, 1.9, 0, 0],
    ['au-dessus des marches de l\'obélisque', 4.2, -3.9, 0, 0],
    ['au-dessus du centre d\'un pavillon', pav.x, pav.y, pav.x, pav.y],
    ['à côté d\'un pavillon, poussé dedans', pav.x + 5, pav.y, pav.x, pav.y],
    ['au-dessus de la vasque d\'une fontaine', fon.x + 0.5, fon.y, fon.x, fon.y],
  ];
  for (const [label, x, y, tx, ty] of cases) it(`descente ${label} : glissade douce (< 0,2 m par pas), jamais dans un objet plus haut que soi, posé`, () => {
    const p = makeBody(makeWalker(x, y, 0)); p.fly.ph = FLY_DOWN; p.fly.alt = BAL_TOP; p.fly.t = 0;
    const r = flyInto(p, tx, ty);
    expect(r.step).toBeLessThan(0.2); expect(r.worst).toBeLessThan(0.05); expect(r.landed).toBe(true);
    // posé : hors du pied de tout objet (la marche ne le repousse pas d'un bond)
    for (const sh of STATICS) expect(inside({ ...sh, z: 0 }, p.st), sh.tag).toBeLessThan(0.05);
  });
  it('dérive à 7 m contre une colonne rostrale et la statue d\'un pavillon : arrêté, sans saut', () => {
    const lamp = STATICS.find(s => s.tag === 'lamp')!;
    for (const [x, y, tx, ty] of [[lamp.x + 4, lamp.y, lamp.x, lamp.y], [pav.x + 5, pav.y + 0.3, pav.x, pav.y]]) {
      const p = makeBody(makeWalker(x, y, 0)); p.fly.ph = FLY_HOLD; p.fly.alt = 7; p.fly.t = -60;
      let step = 0, worst = 0;
      for (let k = 0; k < 60 * 15; k++) { const x0 = p.st.x, y0 = p.st.y; stepFlightBody(p, DT); const dx = tx - p.st.x, dy = ty - p.st.y, d = Math.hypot(dx, dy) || 1; driftFlight(p.fly, p.st, dx / d, dy / d, DT); step = Math.max(step, Math.hypot(p.st.x - x0, p.st.y - y0)); for (const sh of SOLIDS) if (sh.z > p.fly.alt) worst = Math.max(worst, inside(sh, p.st)); }
      expect(step).toBeLessThan(0.2); expect(worst).toBeLessThan(0.05);
    }
  });
  it('les poteaux des ballons sont solides', () => {
    const [x, y] = BALLOON_SPOTS[0], w = makeWalker(x - 2, y, 0);
    for (let k = 0; k < 60 * 3; k++) stepWalker(w, 1, 0, { speed: 1.4, accel: 7 } as never, [], DT);
    expect(w.x).toBeLessThan(x); expect(Math.hypot(w.x - x, w.y - y)).toBeGreaterThan(WALKER_R + 0.1);
  });
  it('au-dessus de la tranchée du tunnel (T16 D-6), la glissade l\'emporte sur la dérive : on n\'y plane pas, on se pose à côté', () => {
    const t = TRENCH!, cy = (t.y0 + t.y1) / 2, cx = (t.x0 + t.x1) / 2;
    const inside = (x: number, y: number) => x > t.x0 - TRENCH_J && x < t.x1 + TRENCH_J && y > t.y0 - TRENCH_J && y < t.y1 + TRENCH_J;
    // départ à 1 m de l'axe, joystick à fond vers le milieu de la tranchée pendant toute la descente
    for (const [x, y] of [[-60, cy + 1], [-60, cy - 1], [t.x1 - 2, cy], [t.x0 + 2, cy]]) {
      const f = makeFlight(); f.ph = FLY_DOWN; f.alt = 3.9; const s = makeWalker(x, y, 0);
      let lowOver = 99;
      for (let k = 0; k < 60 * 15 && f.ph !== FLY_NONE; k++) {
        const dx = cx - s.x, dy = cy - s.y, d = Math.hypot(dx, dy) || 1;
        driftFlight(f, s, Math.abs(dx) > 3 ? dx / d : 0, dy / d, DT);
        stepAlt(f, DT, flightFloor(s.x, s.y, f.alt));
        if (inside(s.x, s.y)) lowOver = Math.min(lowOver, f.alt);
      }
      expect(f.ph).toBe(FLY_NONE);
      expect(inside(s.x, s.y)).toBe(false);        // posé hors des glissières
      expect(lowOver).toBeGreaterThan(1.5);         // sorti de l'aplomb bien avant d'atteindre le couvercle (0,85 m)
    }
  });
});
