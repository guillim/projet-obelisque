// L'Assaut des Invalides (T1432) : hasard semé (mulberry32), son état voyage avec la partie.
export interface Alea { a: number }

export function tirer(r: Alea): number {
  r.a = (r.a + 0x6d2b79f5) | 0;
  let t = Math.imul(r.a ^ (r.a >>> 15), 1 | r.a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const entier = (r: Alea, n: number) => Math.min(n - 1, Math.floor(tirer(r) * n));
export const entre = (r: Alea, a: number, b: number) => a + (b - a) * tirer(r);
