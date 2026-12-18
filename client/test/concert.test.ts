// Concert (T24) : scène, places de la foule, poussées (la foule s'ouvre puis se referme), sorties et retours de spectateurs.
import { describe, expect, it } from 'vitest';
import { loopPhase, makeCrowd, rejoin, SPEC_N, SPEC_R, specX, specY, STAGE, STAGE_BOXES, STAGE_FRONT, stepCrowd, type Crowd } from '@shared/concert';
import { TRUCK } from '@shared/crepes';
import { CAR_SPAWNS, COINS, spawnPoint } from '@shared/proto';
import { BALLOON_SPOTS, DUMMY_AT, LANES, laneDist, makeProps, START_LINE, STATICS, surfaceAt } from '@shared/world';
import { collideStatics, makeWalker } from '@shared/walker';

const DT = 1 / 60;
const solid = (x: number, y: number, m: number) => STATICS.some(b => b.kind === 'circle' ? Math.hypot(x - b.x, y - b.y) < b.r + m : Math.abs(x - b.x) < b.hw + m && Math.abs(y - b.y) < b.hh + m);
function minGap(c: Crowd) {
  let g = 1e9;
  for (let i = 0; i < c.n; i++) for (let j = i + 1; j < c.n; j++) if (!c.out[i] && !c.out[j]) g = Math.min(g, Math.hypot(specX(c, i) - specX(c, j), specY(c, i) - specY(c, j)));
  return g;
}
const coll = (p: { x: number; y: number }) => { const w = makeWalker(p.x, p.y, 0); collideStatics(w); p.x = w.x; p.y = w.y; };

describe('concert', () => {
  it('la scène est solide, hors chaussée et loin des pièces, apparitions, poteaux à ballons, voies, tour et camion à crêpes', () => {
    expect(STATICS.filter(s => s.tag === 'scene' || s.tag === 'enceinte').length).toBe(STAGE_BOXES.length);
    const x0 = STAGE.x - STAGE.hw - 1.2, x1 = STAGE.x + STAGE.hw + 1.2, y0 = STAGE.y - STAGE.hh, y1 = STAGE_FRONT + 9;
    for (let x = x0; x <= x1; x += 0.5) for (let y = y0; y <= y1; y += 0.5) expect(surfaceAt(x, y)).not.toBe('road');
    const d = (x: number, y: number) => Math.max(0, x0 - x, x - x1, y0 - y, y - y1);
    for (const [x, y] of COINS) expect(d(x, y)).toBeGreaterThan(4);
    for (const [x, y] of CAR_SPAWNS) expect(d(x, y)).toBeGreaterThan(8);
    for (const [x, y] of BALLOON_SPOTS) expect(d(x, y)).toBeGreaterThan(8);
    for (let id = 0; id < 18; id++) { const [x, y] = spawnPoint(id); expect(d(x, y)).toBeGreaterThan(8); }
    expect(d(DUMMY_AT[0], DUMMY_AT[1])).toBeGreaterThan(8);
    expect(d(TRUCK.x, TRUCK.y)).toBeGreaterThan(8);
    expect(y1).toBeLessThan(START_LINE.y - 20);
    for (const l of LANES) for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1], [STAGE.x, y1]]) expect(laneDist(l, x, y)).toBeGreaterThan(4);
    for (const p of makeProps()) expect(d(p.x, p.y)).toBeGreaterThan(0.5);
    // personne ne monte sur le plateau en marchant : poussé contre le bord avant, on reste devant
    const w = makeWalker(STAGE.x, STAGE_FRONT + 0.4, 0); for (let i = 0; i < 30; i++) { w.y -= 0.05; collideStatics(w); } expect(w.y).toBeGreaterThan(STAGE_FRONT);
  });

  it('150 places serrées sur le dallage, hors du mobilier, face à la scène ; la même foule sur chaque téléphone', () => {
    const c = makeCrowd(), c2 = makeCrowd();
    expect(c.n).toBe(SPEC_N);
    expect(Array.from(c.hx)).toEqual(Array.from(c2.hx)); expect(Array.from(c.ph)).toEqual(Array.from(c2.ph)); expect(Array.from(c.shirt)).toEqual(Array.from(c2.shirt));
    expect(minGap(c)).toBeGreaterThanOrEqual(2 * SPEC_R);
    let near = 0;
    for (let i = 0; i < c.n; i++) {
      expect(surfaceAt(c.hx[i], c.hy[i])).not.toBe('road');
      expect(solid(c.hx[i], c.hy[i], SPEC_R)).toBe(false);
      expect(c.hy[i]).toBeGreaterThan(STAGE_FRONT + 0.4);
      const toStage = Math.atan2(STAGE.y - c.hy[i], STAGE.x - c.hx[i]); expect(Math.abs(Math.atan2(Math.sin(c.h[i] - toStage), Math.cos(c.h[i] - toStage)))).toBeLessThan(0.7);
      if (Math.hypot(c.hx[i] - STAGE.x, c.hy[i] - STAGE_FRONT) < 6) near++;
    }
    expect(near).toBeGreaterThan(80);   // serrés devant la scène
    const loops = [0, 0, 0]; for (const l of c.loop) loops[l]++; for (const k of loops) expect(k).toBeGreaterThan(15);
    for (const t of [0, 1.3, 77.7]) for (let i = 0; i < c.n; i++) { const u = loopPhase(c, i, t); expect(u).toBeGreaterThanOrEqual(0); expect(u).toBeLessThan(1); }
  });

  it('quelqu\'un qui traverse la foule l\'écarte sans traverser personne, puis la foule se referme', () => {
    const c = makeCrowd(), me = { x: STAGE.x, y: STAGE_FRONT + 10, r: 0.3 };
    let worst = 1e9;
    // il entre jusqu'à 2,5 m de la scène, à la marche, puis ressort
    for (let n = 0; n < 60 * 12; n++) {
      me.y += n < 60 * 6 ? -1.2 * DT : 1.2 * DT;
      stepCrowd(c, [me], DT, coll);
      for (let i = 0; i < c.n; i++) worst = Math.min(worst, Math.hypot(specX(c, i) - me.x, specY(c, i) - me.y) - me.r - SPEC_R);
      if (n === 60 * 6) { expect(c.act.reduce((a, b) => a + b, 0)).toBeGreaterThan(5); expect(minGap(c)).toBeGreaterThan(2 * SPEC_R - 0.12); }
    }
    expect(worst).toBeGreaterThan(-0.06);
    for (let n = 0; n < 60 * 20; n++) stepCrowd(c, [], DT, coll);
    for (let i = 0; i < c.n; i++) expect(Math.hypot(c.ox[i], c.oy[i])).toBeLessThan(0.05);
  });

  it('une voiture (trois cercles) pousse aussi ; un spectateur sorti pour une action n\'est plus poussé et revient à sa place', () => {
    const c = makeCrowd(), i = 40;
    c.out[i] = 1; const ox = c.ox[i];
    const car = [0, 1, 2].map(k => ({ x: c.hx[i] - 1 + k, y: c.hy[i], r: 0.95 }));
    stepCrowd(c, car, DT, coll);
    expect(c.ox[i]).toBe(ox);
    for (const p of car) for (let j = 0; j < c.n; j++) if (!c.out[j]) expect(Math.hypot(specX(c, j) - p.x, specY(c, j) - p.y)).toBeGreaterThan(p.r + SPEC_R - 0.2);
    rejoin(c, i, c.hx[i] + 3, c.hy[i] + 2);
    for (let n = 0; n < 60 * 25; n++) stepCrowd(c, [], DT, coll);
    expect(Math.hypot(specX(c, i) - c.hx[i], specY(c, i) - c.hy[i])).toBeLessThan(0.05);
  });
});
