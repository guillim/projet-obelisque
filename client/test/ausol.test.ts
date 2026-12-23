// Coups vers le bas sur une personne au sol (shared/punch.ts, actor.ts, coups.ts) : règles, sans rendu.
import { describe, expect, it } from 'vitest';
import { makeBody, type Ped } from '@shared/peds';
import { auSol, floorPed, pointAuSol, SOL_HOLD } from '@shared/punch';
import { beginSol, canKick, canPunch, solLands, stepLunge, tickActor } from '@shared/actor';
import { K_SOL, makeMoves, nextKick, nextPunch, P_SOL, variant, versSol } from '@shared/coups';
import { pousseAuSol } from '@shared/punch';
import { stepKnocked } from '@shared/peds';

const corps = (x: number, y: number, h = 0) => makeBody({ x, y, h, vx: 0, vy: 0 } as Ped['st']);
const DT = 1 / 60;
const tombe = () => { const b = corps(-70, 40, Math.PI); floorPed(b, 1, 0); for (let i = 0; i < 60; i++) stepKnocked(b, DT); return b; };

describe('coups sur une personne au sol', () => {
  it('au sol : seulement allongé, hors prise et hors immunité', () => {
    const b = corps(0, 0); expect(auSol(b)).toBe(false); const c = tombe(); expect(auSol(c)).toBe(true); c.safe = 1; expect(auSol(c)).toBe(false); c.safe = 0; c.tk = 1; expect(auSol(c)).toBe(false);
  });
  it('vise le buste ou les jambes, jamais la tête, au plus près de l\'attaquant', () => {
    const b = { x: 0, y: 0, h: 0 }; expect(pointAuSol(b, 3, 0).x).toBeCloseTo(0.55); expect(pointAuSol(b, -3, 0).x).toBeCloseTo(-0.35); expect(pointAuSol(b, 0.1, 2)).toEqual({ x: 0.1, y: 0 });
  });
  it('l\'attaquant s\'approche, se tourne, reste penché, puis repart ; le coup porte', () => {
    for (const kick of [true, false]) { const b = tombe(), a = corps(b.st.x, b.st.y - 1.5); beginSol(a, b.st, kick); expect(canKick(a) || canPunch(a)).toBe(false);
      for (let i = 0; i < 18; i++) { stepLunge(a, DT); tickActor(a, DT); } expect(Math.abs(b.st.y - a.st.y)).toBeLessThanOrEqual(SOL_HOLD + 0.01); expect(a.st.h).toBeCloseTo(Math.PI / 2, 0); expect(solLands(a, b)).toBe(true);
      for (let i = 0; i < 90; i++) { stepLunge(a, DT); tickActor(a, DT); } expect(canKick(a) && canPunch(a)).toBe(true); }
  });
  it('frappée autant qu\'on veut, la personne glisse un peu et se relève exactement au même moment', () => {
    const duree = (coups: number) => { const b = tombe(), x = b.st.x; let n = 0; while (b.down > 0 && n < 2000) { if (coups && n % 70 === 0) pousseAuSol(b, 1, 0); stepKnocked(b, DT); n++; } return { n, d: b.st.x - x, c: b.pc.n }; };
    const s = duree(0), f = duree(1); expect(f.n).toBe(s.n); expect(f.c).toBe(0); expect(f.d - s.d).toBeGreaterThan(0.02); expect(f.d - s.d).toBeLessThan(0.5);
  });
  it('jamais tiré au sort, mais accepté dans un message', () => {
    const m = makeMoves(7); for (let i = 0; i < 300; i++) { expect(versSol(false, nextPunch(m, i * 0.4))).toBe(false); expect(versSol(true, nextKick(m, i * 0.4 + 0.2))).toBe(false); }
    expect(variant(K_SOL, true)).toBe(K_SOL); expect(variant(P_SOL, false)).toBe(P_SOL); expect(variant(K_SOL + 1, true)).toBe(0); expect(variant(P_SOL + 1, false)).toBe(0);
  });
});
