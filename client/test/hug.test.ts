// Câlin face à face (T33b) : distance finale, cap, obstacles, bords ; le même code pour tout corps (shared/hug.ts).
import { describe, expect, it } from 'vitest';
import { HUG_DIST, HUG_STEP_S, HUG_TURN_S, hugGoal, hugStep, hugTurn } from '@shared/hug';
import { makeCar } from '@shared/car';
import { makeWalker, WALKER_R, type WalkerState } from '@shared/walker';
import { STATICS, WORLD, type StaticShape } from '@shared/world';

const DT = 1 / 60, gap = (a: WalkerState, b: WalkerState) => Math.hypot(a.x - b.x, a.y - b.y);
// Deux corps : a câline (ou non), les deux se rejoignent pendant HUG_STEP_S comme dans main.ts (but figé au départ)
function hug(a: WalkerState, b: WalkerState, aLeads = true, cars: Parameters<typeof hugStep>[4] = [], steps = 60): { turnA: number; turnB: number } {
  const ga = hugGoal(a, b.x, b.y, aLeads), gb = hugGoal(b, a.x, a.y, !aLeads);
  let turnA = -1, turnB = -1;
  for (let i = 0; i < steps; i++) {
    const t = i * DT; hugStep(a, ga, t, DT, cars); hugStep(b, gb, t, DT, cars); hugTurn(a, b.x, b.y, DT); hugTurn(b, a.x, a.y, DT);
    const fa = Math.abs(Math.atan2(Math.sin(Math.atan2(b.y - a.y, b.x - a.x) - a.h), Math.cos(Math.atan2(b.y - a.y, b.x - a.x) - a.h)));
    const fb = Math.abs(Math.atan2(Math.sin(Math.atan2(a.y - b.y, a.x - b.x) - b.h), Math.cos(Math.atan2(a.y - b.y, a.x - b.x) - b.h)));
    if (turnA < 0 && fa < 0.05) turnA = (i + 1) * DT; if (turnB < 0 && fb < 0.05) turnB = (i + 1) * DT;
  }
  return { turnA, turnB };
}

describe('câlin face à face (T33b)', () => {
  it('finit à HUG_DIST pour chaque écart, dans les deux rôles', () => {
    for (const g of [0.6, 1, 1.6, 2.3]) for (const lead of [true, false]) {
      const a = makeWalker(-40, -50, 0), b = makeWalker(-40 + g, -50, Math.PI); hug(a, b, lead);
      expect(gap(a, b)).toBeCloseTo(HUG_DIST, 2);
      // celui qui câline a fait 70 % du chemin
      expect((-40 + g - b.x) / (g - HUG_DIST)).toBeCloseTo(lead ? 0.3 : 0.7, 2);
    }
  });
  it('trop près : personne ne recule', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-39.7, -50, 0); hug(a, b); expect(a.x).toBeCloseTo(-40, 5); expect(b.x).toBeCloseTo(-39.7, 5);
  });
  it('les deux se tournent l\'un vers l\'autre en HUG_TURN_S au plus, même dos à dos', () => {
    const a = makeWalker(-40, -50, Math.PI), b = makeWalker(-38.5, -50, 0), r = hug(a, b);
    expect(r.turnA).toBeGreaterThan(0.1); expect(r.turnA).toBeLessThanOrEqual(HUG_TURN_S + DT); expect(r.turnB).toBeLessThanOrEqual(HUG_TURN_S + DT);
  });
  it('le rapprochement dure HUG_STEP_S puis plus personne ne bouge', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-38, -50, 0); hug(a, b, true, [], Math.round(HUG_STEP_S / DT) + 2);
    const x = a.x; hug(a, b, true, [], 0); expect(a.x).toBe(x); expect(a.vx).toBe(0);
  });
  it('un obstacle fixe arrête le corps : il n\'y entre pas, le couple reste plus loin (contrôle : même écart en terrain libre, 0,45)', () => {
    const c = STATICS.find((s): s is Extract<StaticShape, { kind: 'circle' }> => s.kind === 'circle' && s.r > 0.5 && s.r < 1.5 && Math.abs(s.x) < 60 && Math.abs(s.y) < 100)!;
    const L = 2 * c.r + 0.8;                                         // les deux de part et d'autre du cercle, le but du câlineur est dans le cercle
    const a = makeWalker(c.x - L / 2, c.y, 0), b = makeWalker(c.x + L / 2, c.y, Math.PI); hug(a, b);
    expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThanOrEqual(c.r + WALKER_R - 0.02);
    expect(Math.hypot(b.x - c.x, b.y - c.y)).toBeGreaterThanOrEqual(c.r + WALKER_R - 0.02);
    expect(gap(a, b)).toBeGreaterThan(HUG_DIST + 0.3);
    const a2 = makeWalker(-40, -50, 0), b2 = makeWalker(-40 + L, -50, Math.PI); hug(a2, b2); expect(gap(a2, b2)).toBeCloseTo(HUG_DIST, 2);
  });
  it('une voiture arrête le corps (contrôle : sans voiture, 0,45)', () => {
    const car = makeCar(-40, -50, Math.PI / 2);   // en travers de l'axe des deux
    const a = makeWalker(-41.15, -50, 0), b = makeWalker(-38.85, -50, Math.PI);
    hug(a, b, true, [car]); const d1 = gap(a, b);
    const a2 = makeWalker(-41.15, -50, 0), b2 = makeWalker(-38.85, -50, Math.PI); hug(a2, b2); expect(gap(a2, b2)).toBeCloseTo(HUG_DIST, 2);
    expect(d1).toBeGreaterThan(HUG_DIST + 0.3);
  });
  it('le bord de la carte arrête le corps', () => {
    const a = makeWalker(WORLD.halfW - WALKER_R - 0.01, 0, 0), b = makeWalker(WORLD.halfW - WALKER_R - 1.2, 0, 0);
    hug(b, a, false);   // a (au bord) ne câline pas ; b câline : il vient à lui
    expect(a.x).toBeLessThanOrEqual(WORLD.halfW - WALKER_R + 1e-6); expect(gap(a, b)).toBeCloseTo(HUG_DIST, 2);
    // c'est le câliné au bord qui devrait avancer vers l'extérieur : il reste, l'autre n'a fait que 70 %
    const c = makeWalker(WORLD.halfW - WALKER_R - 0.01, 0, 0), d = makeWalker(WORLD.halfW - WALKER_R - 1.2, 0, 0);
    hug(d, c, true); expect(c.x).toBeLessThanOrEqual(WORLD.halfW - WALKER_R + 1e-6);
  });
  it('cible qui bouge : le but figé garde l\'écart borné, personne ne se croise', () => {
    const a = makeWalker(-40, -50, 0), b = makeWalker(-38.5, -50, Math.PI), ga = hugGoal(a, b.x, b.y, true), gb = hugGoal(b, a.x, a.y, false);
    for (let i = 0; i < 60; i++) { b.y += 2 * DT; hugStep(a, ga, i * DT, DT, []); hugStep(b, gb, i * DT, DT, []); }
    expect(gap(a, b)).toBeLessThan(1.5 + 0.2); expect(gap(a, b)).toBeGreaterThan(0.3);
  });
});
