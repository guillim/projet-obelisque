// Courir droit sur un réverbère ou un tronc : on passe à côté (shared/contourne.ts). Témoin : sans la règle, on y reste collé.
import { expect, it } from 'vitest';
import { contourner } from '@shared/contourne';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { deplacerRond, STATICS } from '@shared/world';

const LIEU = { x: 30, y: -30 }, DT = 1 / 60, o = { x: 0, y: 0 };
const pose = (b: object) => { const s = { x: LIEU.x, y: LIEU.y, tag: 'essai', ...b } as unknown as (typeof STATICS)[number]; deplacerRond(s, LIEU.x, LIEU.y); return () => STATICS.splice(STATICS.indexOf(s), 1); };
const court = (dy: number, v: number, regle: boolean, cap = 0) => {
  const s = makeWalker(LIEU.x - 5 * Math.cos(cap) - dy * Math.sin(cap), LIEU.y - 5 * Math.sin(cap) + dy * Math.cos(cap), cap), c = { ...DEFAULT_WALKER, speed: v }; let min = 9;
  for (let i = 0; i < 60 * 12 / v; i++) { const mx = Math.cos(cap), my = Math.sin(cap); if (regle) contourner(s.x, s.y, mx, my, Math.hypot(s.vx, s.vy), o); else { o.x = mx; o.y = my; } stepWalker(s, o.x, o.y, c, [], DT); if (i > 30) min = Math.min(min, Math.hypot(s.vx, s.vy)); }
  return { avance: (s.x - LIEU.x) * Math.cos(cap) + (s.y - LIEU.y) * Math.sin(cap), min };
};
const LAMPE = { kind: 'box', hw: 0.08, hh: 0.08, z: 4.4 }, TRONC = { kind: 'circle', r: 0.3, z: 9 };
it.each([['réverbère', LAMPE], ['tronc', TRONC]])('%s : passé dans tous les sens, au trot et en sprint, sans s’arrêter', (_n, b) => {
  const ote = pose(b);
  try { for (const v of [6.2, 10]) for (const dy of [-0.3, -0.05, 0, 0.02, 0.3]) for (const cap of [0, 0.4, 1.57, 3.14, -2.2]) { const r = court(dy, v, true, cap); expect(r.avance, `${v} ${dy} ${cap}`).toBeGreaterThan(4); expect(r.min).toBeGreaterThan(0.5 * v); } } finally { ote(); }
});
it('témoins : sans la règle on reste collé ; un muret, un mur large et ce qui est à côté ne dévient pas', () => {
  let ote = pose(LAMPE); try { expect(court(0, 6.2, false).avance).toBeLessThan(0); expect(contourner(LIEU.x - 1, LIEU.y + 0.6, 1, 0, 6, o)).toBe(false); expect(contourner(LIEU.x + 0.4, LIEU.y, 1, 0, 6, o)).toBe(false); } finally { ote(); }
  for (const b of [{ kind: 'box', hw: 0.08, hh: 0.08, z: 0.9 }, { kind: 'box', hw: 0.2, hh: 3, z: 4 }]) { ote = pose(b); try { expect(contourner(LIEU.x - 1, LIEU.y, 1, 0, 6, o)).toBe(false); } finally { ote(); } }
});
