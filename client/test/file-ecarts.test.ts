// File du camion à crêpes (T410) : de l'air entre deux corps, personne tout à fait aligné, et on avance l'un après l'autre.
import { describe, expect, it } from 'vitest';
import { makeCrepes, place, Q_COTE, Q_JEU, Q_RECUL, Q_STEP, seedCrepes, slot, stepCrepes } from '@shared/crepes';
import { knockPed, makePeds, stepPeds, type Ped, type PedGo } from '@shared/peds';
import { makeProps, STATICS, staticGap, surfaceAt } from '@shared/world';

const DT = 1 / 60, N = 36;
type Moi = { x: number; y: number; vx: number; vy: number };
function monde(seed: number) {
  const peds = makePeds(N), q = makeCrepes(N, seed), go: (PedGo | null)[] = new Array(N).fill(null);
  seedCrepes(q, peds);
  return { peds, q, pas(me: Moi | null = null) { go.fill(null); stepCrepes(q, peds, N, go, me, DT); stepPeds(peds, [], DT, go); } };
}
const ecart = (a: Ped, b: Ped) => Math.hypot(a.st.x - b.st.x, a.st.y - b.st.y);

describe('file des crêpes : des écarts de vraie file', () => {
  it('à l\'arrêt, un corps et demi entre deux personnes, inégal, ceux d\'un groupe compris', () => {
    const rangs: number[] = [], tous: number[] = [], caps: number[] = [], cotes: number[] = [];
    for (const seed of [1337, 1, 2]) {
      const { peds, q, pas } = monde(seed), calme = new Array<number>(N).fill(0);
      for (let n = 0; n < 600 * 60; n++) {
        pas();
        for (let i = 0; i < N; i++) calme[i] = Math.hypot(peds[i].st.vx, peds[i].st.vy) < 0.05 ? calme[i] + 1 : 0;
        if (n % 30) continue;
        const la = q.line.filter(k => q.arr[k] >= 0 && calme[k] >= 90);
        for (let j = 1; j < la.length; j++) rangs.push(ecart(peds[la[j]], peds[la[j - 1]]));
        for (const k of la.slice(1)) { caps.push(peds[k].st.h); cotes.push(peds[k].st.y - slot(q.line.indexOf(k), { x: 0, y: 0 }).y); }
        const groupe = [...la]; for (let i = 0; i < N; i++) if (la.includes(peds[i].lead) && calme[i] >= 90 && ecart(peds[i], peds[peds[i].lead]) < 2.5) groupe.push(i);
        for (let a = 0; a < groupe.length; a++) for (let b = a + 1; b < groupe.length; b++) tous.push(ecart(peds[groupe[a]], peds[groupe[b]]));
      }
    }
    const tri = (a: number[]) => a.sort((x, y) => x - y), q1 = (a: number[], f: number) => a[Math.floor((a.length - 1) * f)];
    tri(rangs); tri(tous); tri(caps); tri(cotes);
    expect(rangs.length).toBeGreaterThan(1000);
    // avant T410 : 0,70 au plus serré, 1,00 au milieu
    // T856a : d'autres promeneurs viennent (six sont à leur poste), la paire la plus serrée de la demi-heure est à 1,004 au lieu de 1,05
    expect(rangs[0]).toBeGreaterThan(1); expect(q1(rangs, 0.5)).toBeGreaterThan(1.25); expect(q1(rangs, 0.99)).toBeLessThan(1.9);
    // avant T410 : un centième des paires sous 0,72
    expect(q1(tous, 0.01)).toBeGreaterThan(0.8);
    expect(q1(rangs, 0.9) - q1(rangs, 0.1)).toBeGreaterThan(0.12);
    expect(q1(cotes, 0.9) - q1(cotes, 0.1)).toBeGreaterThan(0.12);
    expect(q1(caps, 0.9) - q1(caps, 0.1)).toBeGreaterThan(0.2);
  });

  it('les mêmes places sur tous les téléphones, d\'autres avec une autre graine, jamais dans un obstacle ni sur la chaussée', () => {
    const faire = (seed: number) => Array.from({ length: 8 }, (_, j) => place({ graine: seed, line: [3, 5, 9, 12, 20, 22, 27, 30], n: N, recul: 0 }, j, { x: 0, y: 0 }));
    expect(faire(1337)).toEqual(faire(1337)); expect(faire(1)).not.toEqual(faire(1337));
    // au plus loin (huit places, tous au plus grand écart, et moi en retrait), de part et d'autre : libre
    const props = makeProps();
    for (let k = 0; k < 8; k++) for (const x of [-k * Q_JEU, 0, k * Q_JEU + Q_RECUL]) for (const y of [-Q_COTE - 1.05, 0, Q_COTE + 1.05]) {
      const s = slot(k, { x: 0, y: 0 }); s.x -= x; s.y += y;
      expect(surfaceAt(s.x, s.y)).not.toBe('road');
      expect(Math.min(...STATICS.map(b => staticGap(b, s.x, s.y))), `${k} ${x} ${y}`).toBeGreaterThan(0.3);
      for (const p of props) expect(Math.hypot(p.x - s.x, p.y - s.y)).toBeGreaterThan(0.6);
    }
    expect(Q_STEP - Q_JEU).toBeGreaterThan(1.1);
  });

  it('quand la tête s\'en va, chacun avance à son tour, pas tous ensemble', () => {
    const { peds, q, pas } = monde(1337);
    for (let n = 0; n < 120; n++) pas();
    const [a, b, c] = q.line; expect(q.arr[c]).toBeGreaterThanOrEqual(0);
    knockPed(peds[a], 3, 0);
    const x0 = [peds[b].st.x, peds[c].st.x], parti = [-1, -1];
    for (let n = 0; n < 60 * 6; n++) { pas(); [b, c].forEach((k, i) => { if (parti[i] < 0 && peds[k].st.x - x0[i] > 0.1) parti[i] = n * DT; }); }
    expect(parti[0]).toBeGreaterThan(0.4); expect(parti[1] - parti[0]).toBeGreaterThan(0.2); expect(parti[1]).toBeLessThan(3);
    expect(Math.abs(peds[b].st.x - place(q, 0, { x: 0, y: 0 }).x)).toBeLessThan(0.3);
  });

  it('je me tiens en retrait de ma place : celui de derrière ne me colle pas', () => {
    const { peds, q, pas } = monde(1337), me = { x: 0, y: 0, vx: 0, vy: 0 };
    q.line.length = 1; pas();
    const s = place(q, 1, { x: 0, y: 0 }, N); me.x = s.x; me.y = s.y; pas(me);
    const rang = q.line.indexOf(N); expect(rang).toBeGreaterThan(0);
    me.x -= 0.8;
    let mini = 9, vus = 0;
    for (let n = 0; n < 60 * 60 && q.line.includes(N); n++) {
      pas(me);
      const j = q.line.indexOf(N), k = q.line[j + 1];
      if (k === undefined || q.arr[k] < 0 || Math.hypot(peds[k].st.vx, peds[k].st.vy) > 0.05 || q.react[k] > 0) continue;
      const D = Math.hypot(peds[k].st.x - me.x, peds[k].st.y - me.y);
      vus++; mini = Math.min(mini, D);
      me.x = place(q, j, s).x - 0.8; me.y = s.y;
    }
    expect(vus).toBeGreaterThan(120); expect(mini).toBeGreaterThan(0.95);
  });
});
