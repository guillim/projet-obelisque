// T85 / B150 : `shared/maths.ts` donne les mêmes bits sur toute machine, et `shared/` ne passe que par lui.
import { describe, expect, it } from 'vitest';
import * as det from '@shared/maths';

const view = new DataView(new ArrayBuffer(8));
const bits = (x: number) => { view.setFloat64(0, x); return view.getBigUint64(0).toString(16).padStart(16, '0'); };
// Suite fixe d'arguments : quart de tour, réduction d'angle, grands angles, petits nombres
const ARGS = Array.from({ length: 4000 }, (_, i) => ((i * 2654435761) % 4294967296) / 4294967296 * 200 - 100);

describe('mathématiques déterministes de shared/ (B150)', () => {
  it('rend les bits de référence', () => {
    const h = (f: (a: number, b: number) => number) => {
      let v = 0xcbf29ce484222325n;
      ARGS.forEach((a, i) => { v = BigInt.asUintN(64, (v ^ BigInt('0x' + bits(f(a, ARGS[(i + 7) % ARGS.length])))) * 0x100000001b3n); });
      return v.toString(16);
    };
    // valeurs de fdlibm en IEEE strict : les mêmes sur toute machine
    expect({ sin: h(det.sin), cos: h(det.cos), atan2: h(det.atan2), exp: h(a => det.exp(a / 20)), hypot: h(det.hypot) })
      .toEqual({ sin: '85eb52bda5e1a26c', cos: 'bbaa229b2e461cfe', atan2: 'a90d26ba121db280', exp: 'd2732803778a68d1', hypot: '1379cbf5098095fa' });
  });
  it('reste à quelques derniers bits de Math, y compris les cas particuliers', () => {
    for (let i = 0; i < ARGS.length; i++) {
      const a = ARGS[i], b = ARGS[(i + 7) % ARGS.length];
      const pairs: [number, number][] = [[det.sin(a), Math.sin(a)], [det.cos(a), Math.cos(a)], [det.atan2(a, b), Math.atan2(a, b)],
        [det.exp(a / 20), Math.exp(a / 20)], [det.hypot(a, b), Math.hypot(a, b)], [det.tan(a / 100), Math.tan(a / 100)], [det.asin(a / 100), Math.asin(a / 100)]];
      for (const [got, ref] of pairs) expect(Math.abs(got - ref)).toBeLessThanOrEqual(Math.abs(ref) * 1e-15);
    }
    for (const [y, x] of [[0, 1], [0, -1], [-0, -1], [1, 0], [-1, 0], [0, 0], [1, 1], [-1, -1]]) expect(det.atan2(y, x)).toBe(Math.atan2(y, x));
    expect([det.sin(0), det.cos(0), det.exp(0), det.hypot(0, 0), det.hypot(3, 4)]).toEqual([0, 1, 1, 0, 5]);
  });
  it('shared/ n’appelle aucune fonction de Math dont le résultat dépend du moteur', () => {
    const files = import.meta.glob('../../shared/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(30);
    const bad: string[] = [];
    for (const [f, src] of Object.entries(files)) {
      if (f.endsWith('/maths.ts')) continue;
      for (const m of src.matchAll(/\bMath\.(sin|cos|tan|asin|acos|atan2?|sinh|cosh|tanh|exp|expm1|log\w*|pow|cbrt|hypot)\b/g)) bad.push(`${f}: ${m[0]}`);
      // « ** » : seul un carré (ou un cube) s’écrit pareil partout
      for (const m of src.matchAll(/[\w)\]] \*\* (?!2\b|3\b)\S+/g)) bad.push(`${f}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });
});
