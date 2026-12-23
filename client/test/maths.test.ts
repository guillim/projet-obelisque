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
      bad.push(...pasDeterministe(src).map(m => `${f}: ${m}`));
    }
    expect(bad).toEqual([]);
  });
  it('le détecteur voit les cas dangereux et laisse passer les sûrs (échantillons rouges)', () => {
    const rouges = ['x ** 3', 'x **= 2', 'x ** 0.5', 'x ** 2.5', 'x ** y', 'x**3', 'const { sin } = Math;', 'const { sin: s } = Math;',
      'Math["sin"](x)', "Math['cos'](x)", 'Math[k](x)', 'const M = Math;', 'Math.sin(x)', 'Math . atan2(y, x)', 'f(Math)'];
    for (const s of rouges) expect(pasDeterministe(s), s).not.toEqual([]);
    const verts = ['x ** 2', 'x**2', 'Math.min(a, b)', 'Math.sqrt(x) + Math.floor(y)', 'const a = 2 * 3;'];
    for (const s of verts) expect(pasDeterministe(s), s).toEqual([]);
  });
});

// Détecteur : une fonction de Math qui dépend du moteur, un exposant autre que 2 (y compris **=, fractionnaire ou variable),
// une déstructuration ou un alias de Math, une écriture Math[...]. Math.min, max, sqrt, floor… sont exacts partout.
function pasDeterministe(brut: string): string[] {
  // les commentaires ne s’exécutent pas : on les retire (« ** » en gras dans un commentaire)
  const src = brut.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, m => ' '.repeat(m.length));
  const out: string[] = [];
  const SURS = 'min|max|floor|ceil|abs|sqrt|round|trunc|sign|fround|imul|clz32|PI|E|LN2|LN10|LOG2E|LOG10E|SQRT2|SQRT1_2';
  for (const m of src.matchAll(/\bMath\s*\.\s*(\w+)/g)) {
    if (!new RegExp(`^(${SURS})$`).test(m[1])) out.push(m[0]);
  }
  for (const m of src.matchAll(/\bMath\s*\[[^\]]*\]/g)) out.push(m[0]);
  for (const m of src.matchAll(/\{[^{}]*\}\s*=\s*Math\b/g)) out.push(m[0]);
  for (const m of src.matchAll(/\bMath\b(?!\s*\.)/g)) out.push(`Math (alias) à ${m.index}`);
  for (const m of src.matchAll(/\*\*=/g)) out.push(m[0]);
  // « ** » suivi d’autre chose que l’entier 2 (2.5, 0.5, 3, y, (2)…) : refusé
  for (const m of src.matchAll(/\*\*(?!\s*2(?![\w.]))/g)) out.push(`** ${src.slice(m.index! + 2, m.index! + 12).split('\n')[0]}`);
  return out;
}
