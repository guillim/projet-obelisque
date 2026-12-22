// T62b : selfies (T43) sans navigateur — remplace les contrôles de comportement de test/t43.mjs (liste dans PROGRESS.md, T62b) ;
// le bras levé (main à hauteur des yeux) et le penché des voisins se voient sur le squelette : ils restent au navigateur.
import { describe, expect, it } from 'vitest';
import { K_SELFIE, makeGoals, P_WAIT, stepGoals, type Goals } from '@shared/but';
import { makePeds, stepPeds, type Ped, type PedGo } from '@shared/peds';

const DT = 1 / 60, N = 36;
const ang = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
/** Simulation ordinaire jusqu'au premier selfie lancé par un promeneur seul (ou un meneur de deux voisins) ; deux : avec deux photos ou une. */
function lance(solo: boolean, deux?: boolean) {
  const peds = makePeds(N), g = makeGoals(N), go: (PedGo | null)[] = new Array(N).fill(null);
  const ok = (p: Ped, j: number) => p.lead < 0 && (solo ? p.grp < 0 : p.grp === j && peds.filter(q => q.lead === j).length === 2);
  for (let n = 0; n < 60 * 1200; n++) {
    pas(peds, g, go);
    const i = peds.findIndex((p, j) => g.kind[j] === K_SELFIE && ok(p, j) && (deux === undefined || (g.sn[j] > 1) === deux));
    if (i >= 0) return { peds, g, go, i };
  }
  throw new Error('aucun selfie');
}
function pas(peds: Ped[], g: Goals, go: (PedGo | null)[]): void { go.fill(null); stepGoals(g, peds, N, go, [], DT); stepPeds(peds, [], DT, go, undefined, N); }
/** Jusqu'à la pose (au plus 60 s). */
function arrive(peds: Ped[], g: Goals, go: (PedGo | null)[], i: number): void { for (let n = 0; n < 3600 && !(g.kind[i] === K_SELFIE && g.ph[i] === P_WAIT); n++) pas(peds, g, go); expect(g.ph[i]).toBe(P_WAIT); }

describe('selfies (T43), sans navigateur', () => {
  it('seul : arrivé, immobile, dos au lieu (tourné vers son cap de pose)', () => {
    const { peds, g, go, i } = lance(true); arrive(peds, g, go, i);
    for (let n = 0; n < 90; n++) pas(peds, g, go);
    const s = peds[i].st; expect(g.ph[i]).toBe(P_WAIT); expect(Math.hypot(s.vx, s.vy)).toBeLessThan(0.05); expect(ang(s.h - g.fx[i])).toBeLessThan(0.15);
  });
  it('deux photos : téléphone sorti, levé, baissé, relevé, regardé, puis il repart', () => {
    const { peds, g, go, i } = lance(true, true); arrive(peds, g, go, i);
    const etapes: number[] = []; const x0 = peds[i].st.x, y0 = peds[i].st.y;
    for (let n = 0; n < 60 * 20 && g.kind[i] === K_SELFIE; n++) { pas(peds, g, go); if (g.kind[i] === K_SELFIE && g.sf[i] !== etapes[etapes.length - 1]) etapes.push(g.sf[i]); }
    expect(etapes).toEqual([1, 2, 1, 2, 1]);
    for (let n = 0; n < 60 * 30; n++) pas(peds, g, go);
    expect(Math.hypot(peds[i].st.x - x0, peds[i].st.y - y0)).toBeGreaterThan(2);
  });
  it('groupe : les deux voisins serrés à leur place (0,62 m de côté, 0,08 m en retrait du point de pose, à 0,15 m près : il s’arrête à 0,12 m ; à moins de 0,8 m du meneur), tournés comme lui, penchés de son côté', () => {
    const { peds, g, go, i } = lance(false); arrive(peds, g, go, i);
    // au bras levé, plus une seconde (la pose dure au moins 2,6 s)
    for (let n = 0; n < 60 * 3 && g.sf[i] !== 2; n++) pas(peds, g, go);
    for (let n = 0; n < 60; n++) pas(peds, g, go);
    expect(g.kind[i]).toBe(K_SELFIE); expect(g.sf[i]).toBe(2);
    const L = peds[i].st, voisins = peds.map((q, j) => j).filter(j => peds[j].lead === i);
    for (const j of voisins) {
      const q = peds[j].st, lat = (q.y - L.y) * Math.cos(g.fx[i]) - (q.x - L.x) * Math.sin(g.fx[i]);
      const f = g.fx[i], sd = g.hd[j], hx = g.x[i] - Math.sin(f) * 0.62 * sd - Math.cos(f) * 0.08, hy = g.y[i] + Math.cos(f) * 0.62 * sd - Math.sin(f) * 0.08;
      expect(Math.hypot(q.x - hx, q.y - hy)).toBeLessThan(0.15); expect(Math.hypot(q.x - L.x, q.y - L.y)).toBeLessThan(0.8); expect(ang(q.h - g.fx[i])).toBeLessThan(0.3);
      expect(g.hd[j]).toBe(lat >= 0 ? 1 : -1);
    }
    expect(new Set(voisins.map(j => g.hd[j]))).toEqual(new Set([1, -1]));
  });
  it('bousculé (déplacé de 0,76 m) : la pose cesse', () => {
    const { peds, g, go, i } = lance(true); arrive(peds, g, go, i);
    for (let n = 0; n < 30; n++) pas(peds, g, go);
    expect(g.kind[i]).toBe(K_SELFIE); peds[i].st.x += 0.76; pas(peds, g, go);
    expect(g.kind[i]).not.toBe(K_SELFIE);
  });
});
