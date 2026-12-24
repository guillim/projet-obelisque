// B313 : la main tendue vers la crêpe, les bouchées qui la diminuent, et la crêpe escamotée pendant un coup de poing, image par image.
import { beforeAll, describe, expect, it } from 'vitest';
import { banc, marcheur, type Banc } from './banc-pose';
import type { Pose } from '../src/people';
import { ACT_JAB } from '../src/personnages/gestes';
import { bouchee, makeMorsures, CROQUE, PERIODE, RESTE_MIN } from '../src/personnages/crepe';
import { COUNTER, makeCrepes, preneur, serviceTendu, VENDOR } from '@shared/crepes';
import { makePeds } from '@shared/peds';
import { PUNCH_IMPACT } from '@shared/punch';

let b: Banc;
beforeAll(async () => { b = await banc(8); }, 240_000);

const MD = 13;
/** Joue `sec` s ; rend par image la part escamotée de la crêpe et la main droite (repère du bassin). */
function joue(slot: number, hz: number, sec: number, o: (t: number) => Partial<Pose>) {
  const m = marcheur(b, slot, 0, hz), J = b.J, cache: number[] = [], main: number[][] = [];
  for (let k = 0; k < Math.round(sec * hz); k++) {
    m.pas('x', 1, 0, 4, { maintien: 10, ...o(k / hz) });
    cache.push(b.P.crepeCachee(slot)); main.push([J[MD * 3] - J[0], J[MD * 3 + 1] - J[1], J[MD * 3 + 2] - J[2]]);
  }
  return { cache, main };
}
const saut = (v: number[]) => Math.max(...v.slice(1).map((x, i) => Math.abs(x - v[i])));
const pas = (v: number[][]) => Math.max(...v.slice(1).map((x, i) => Math.hypot(x[0] - v[i][0], x[1] - v[i][1], x[2] - v[i][2])));

describe('B313 : la crêpe et le coup de poing', () => {
  for (const hz of [60, 120]) it(`escamotée avant le contact, revenue après, sans saut (${hz} Hz), aussi coupé`, () => {
    for (const [slot, fin] of [[1, 0.7], [2, 0.1]]) {
      const r = joue(slot, hz, 2.6, t => ({ hold: true, ...(t >= 1 && t < 1 + fin ? { act: ACT_JAB, actT: t - 1 } : {}) }));
      expect(Math.max(...r.cache.slice(0, hz))).toBe(0);
      const vu = r.cache[Math.floor((1 + Math.min(fin, PUNCH_IMPACT)) * hz) - 1];
      if (fin > PUNCH_IMPACT) expect(vu).toBeGreaterThan(0.95);
      expect(saut(r.cache)).toBeLessThan(9 / hz); expect(r.cache[r.cache.length - 1]).toBe(0);
    }
  });
});

describe('B313 : la main du client', () => {
  it('se tend, puis garde la crêpe, sans saut au moment de la prendre, aussi si l\'offre s\'arrête à mi-chemin', () => {
    const hz = 120, repos = joue(3, hz, 2, () => ({}));
    for (const [slot, prise] of [[4, 1.7], [5, 1.15]]) {
      const r = joue(slot, hz, 3, t => t >= 1 && t < prise ? { sert: true } : t >= prise ? { hold: true } : {});
      if (prise > 1.5) expect(r.main[Math.floor(prise * hz) - 1][0]).toBeGreaterThan(repos.main[repos.main.length - 1][0] + 0.2);
      // témoin : le seul geste de tendre, que le vendeur fait déjà (mesuré à 2,5 cm par image à 120 Hz)
      const temoin = pas(joue(6, hz, 3, t => t >= 1 ? { sert: true } : {}).main.slice(hz / 2));
      expect(pas(r.main.slice(hz / 2))).toBeLessThan(temoin * 1.15);
    }
  });
  it('seul le premier de la file, au comptoir et pendant l\'offre', () => {
    const peds = makePeds(36), q = makeCrepes(36), i = VENDOR - 1;
    Object.assign(peds[i].st, { x: COUNTER.x, y: COUNTER.y });
    q.line = [i]; q.arr[i] = q.clock - 30; q.leave[i] = q.clock + 0.3; q.lastLeave = -1e9;
    expect(serviceTendu(q)).toBe(1); expect(preneur(q, peds, null)).toBe(i);
    peds[i].st.x -= 3; expect(preneur(q, peds, null)).toBe(-1); peds[i].st.x += 3;
    q.leave[i] = q.clock + 5; expect(preneur(q, peds, null)).toBe(-1);
    q.line = [q.n]; q.arr[q.n] = q.clock - 30; q.leave[q.n] = q.clock;
    expect(preneur(q, peds, { x: COUNTER.x, y: COUNTER.y })).toBe(q.n); expect(preneur(q, peds, null)).toBe(-1);
  });
});

describe('B313 : les bouchées', () => {
  it('une de moins à chaque bouchée, jamais plus grosse ; une crêpe neuve est entière', () => {
    const m = makeMorsures(2), restes: number[] = [];
    for (let t = 10; t < 100; t += 1 / 60) restes.push(m(0, 3, t, true));
    const marches = restes.filter((v, i) => i > 0 && v !== restes[i - 1]);
    expect(restes[0]).toBe(1); expect(marches.length).toBeGreaterThanOrEqual(Math.floor(90 / PERIODE) - 1);
    for (let i = 1; i < restes.length; i++) expect(restes[i - 1] - restes[i]).toBeGreaterThanOrEqual(0);
    expect(marches[0]).toBeCloseTo(1 - CROQUE, 9); expect(restes[restes.length - 1]).toBeGreaterThanOrEqual(RESTE_MIN);
    expect(bouchee(3, 10 + PERIODE) - bouchee(3, 10)).toBe(1);
    expect(m(0, 3, 101, false)).toBe(1); expect(m(0, 3, 102, true)).toBe(1);
  });
});

describe('B313 : câblage', () => {
  it('le rendu tend la main du client, les crêpes sont mordues et escamotées', () => {
    const src = import.meta.glob(['../src/jeu/rendu.ts', '../src/crepes.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(src['../src/jeu/rendu.ts']).toContain('q.sert = i === pren || (i === VENDOR'); expect(src['../src/jeu/rendu.ts']).toContain('q.sert = pren === crepes.n');
    expect(src['../src/crepes.ts']).toContain('vis = 1 - people.crepeCachee(slot)'); expect(src['../src/crepes.ts']).toContain('reste = morsures(p, slot, t, q.hold[p] > 0)');
  });
});
