// T245 (B511) : un ami, ou quelqu'un de la file des crêpes (consigne `sep`), qui se retrouve dans un passant en ressort au pas, sans bond.
import { describe, expect, it } from 'vitest';
import { hypot } from '@shared/maths';
import { makePeds, stepPeds, type PedGo } from '@shared/peds';
import pas from '../src/jeu/pas.ts?raw';

// @ts-expect-error process : module Node, absent des types du client
const MESURE = !!process.env.T245_MESURE;
const DT = 1 / 60, X = -30, Y = 60;   // dalles libres
function joue(ecart: number, go: PedGo, n: number, voisins = 1) {
  const peds = makePeds(1 + voisins), l: { pas: number; d: number }[] = [];
  peds.forEach((p, i) => { p.lead = p.grp = -1; p.st.x = p.tx = X + (i === 1 ? ecart : 0); p.st.y = p.ty = Y + (i === 2 ? ecart : 0); p.st.vx = p.st.vy = 0; p.wait = 1e9; });
  for (let k = 0; k < n; k++) { const s = peds[0].st, x = s.x, y = s.y; stepPeds(peds, [], DT, peds.map((_, i) => i ? { dx: 0, dy: 0, speed: 0 } : go)); l.push({ pas: hypot(s.x - x, s.y - y), d: Math.min(...peds.slice(1).map(q => hypot(q.st.x - s.x, q.st.y - s.y))) }); }
  return { l, x: peds[0].st.x };
}
describe('écart sans bond (B511)', () => {
  it.each([[0.05, 1], [0.3, 1], [0.1, 2]])('dans un corps à %f m (%i voisin) : 5 cm par pas au plus, dégagé en un quart de seconde', (d, v) => {
    const { l } = joue(d, { dx: 0, dy: 0, speed: 0, sep: true }, 60, v);
    expect(Math.max(...l.map(o => o.pas))).toBeLessThan(0.0501);
    expect(l[14].d).toBeGreaterThan(0.499); expect(l[59].d).toBeGreaterThan(0.499);
  });
  // Un coureur (promeneur, ou moi : `avoid`) et quelqu'un à l'arrêt, l'un des deux sous consigne `sep` ; ecart : décalage de la course (m).
  function course(v: number, ecart: number, qui: 'coureur sep' | 'arrêté sep' | 'moi'): { d: number; pas: number } {
    const peds = makePeds(2), [a, c] = peds; let d = 9, pas = 0;
    peds.forEach(p => { p.lead = p.grp = -1; p.st.vx = p.st.vy = 0; p.wait = 1e9; });
    a.st.x = a.tx = X; a.st.y = a.ty = Y; c.st.x = c.tx = X - 3; c.st.y = c.ty = Y + ecart;
    const moi = { x: X - 3, y: Y + ecart, fast: false, vx: v, vy: 0 }, moiSeul = qui === 'moi'; if (moiSeul) c.st.x = c.tx = X - 30;
    const reste: PedGo = { dx: 0, dy: 0, speed: 0, sep: qui !== 'coureur sep' }, court: PedGo = { dx: 1, dy: 0, speed: v, sep: qui === 'coureur sep' };
    for (let k = 0; k < 90; k++) {
      const x = a.st.x, y = a.st.y; if (moiSeul) moi.x += v * DT;
      stepPeds(peds, moiSeul ? [moi] : [], DT, [reste, moiSeul ? null : court]);
      const o = moiSeul ? moi : c.st; d = Math.min(d, hypot(o.x - a.st.x, o.y - a.st.y)); pas = Math.max(pas, hypot(a.st.x - x, a.st.y - y) - v * DT);
    }
    return { d, pas };
  }
  // Le promeneur qui court bouge après celui qu'il pousse : la distance lue garde son dernier pas, v / 60
  it.each((['coureur sep', 'arrêté sep', 'moi'] as const).flatMap(q => [3, 4.5, 6.2].flatMap(v => [0, 0.1, 0.25, 0.4].map(e => [q, v, e] as const))))('%s, à %f m/s, décalé de %f m : on ne traverse personne', (q, v, e) => {
    const r = course(v, e, q); if (MESURE) { console.log(`${q} ${v} ${e} : ${r.d.toFixed(3)} ${r.pas.toFixed(3)}`); return; }
    expect(r.d).toBeGreaterThan(0.499 - (q === 'arrêté sep' ? v * DT : 0)); expect(r.pas).toBeLessThan(0.0501);
  });
  it('un corps projeté très vite n\'emporte pas d\'un bond celui qu\'il frôle', () => {
    const peds = makePeds(2), [a, c] = peds; peds.forEach(p => { p.lead = p.grp = -1; p.wait = 1e9; p.st.vx = p.st.vy = 0; });
    a.st.x = a.tx = X; a.st.y = a.ty = Y; c.st.x = X - 0.3; c.st.y = Y; c.st.vx = 20; c.down = 3; c.tilt = 1;
    stepPeds(peds, [], DT, [{ dx: 0, dy: 0, speed: 0, sep: true }, null]); const d = hypot(a.st.x - X, a.st.y - Y);
    expect(d).toBeLessThan(0.0501); expect(d).toBeGreaterThan(0.02);
  });
  it('le jeu donne à stepPeds ma vitesse et celle des autres joueurs', () => {
    expect(pas).toMatch(/eviter\(meS\.x, meS\.y,.*, meS\.vx, meS\.vy\);/); expect(pas).toMatch(/eviter\(r\.x, r\.y,.*, r\.vx \?\? 0, r\.vy \?\? 0\);/);
  });
});
