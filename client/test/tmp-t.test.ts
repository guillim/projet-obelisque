import { it } from 'vitest';
import { monterTribune, gens } from '../src/decor/tribune';
it('monte', () => { (globalThis as any).document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => 0, set: () => true }) }) };
  const t0 = performance.now(); let n = 0, tri = 0, max = 0, l = t0; const g = monterTribune((o: any, nom: string) => { const c = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; console.log(nom, c / 3 * (o.count ?? 1)); tri += c / 3; return o; });
  for (;;) { const r = g.next(); const t = performance.now(); max = Math.max(max, t - l); l = t; n++; if (r.done) break; } console.log(gens().length, 'gens', n, 'tranches', performance.now() - t0, 'ms, max', max); });
