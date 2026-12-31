// T1250 : sol des trottoirs (src/zones/trottoirs.ts), peint dans les vraies feuilles de sol du paquet de haussmann.
import { beforeAll, expect, test } from 'vitest';
// @ts-expect-error : module d'essai sans types
import { charger } from './lieu/index.mjs';
import { paver, PAVEES } from '../src/zones/trottoirs';
import type { PaquetZone } from '../src/zones/paquet';

const tex = (p: PaquetZone, n: string) => p.tex.find(t => t.nom === n)!;
let p: PaquetZone, avant: Uint8Array[], gardees: Uint8Array[];
/** Le repère de la rue : `s` le long (vers l'est), `t` en travers (vers le sud) → [u, v] de la feuille, relevés à part sur la plus grande face du sol. */
const uv = (s: number, t: number): [number, number] => [0.2444793 + 0.00364911 * t, 0.1875687 + 0.00225988 * s];
/** Une feuille lue comme la carte graphique, entre quatre texels. */
const lire = (d: Uint8Array, n: string, s: number, t: number, c: number): number => {
  const { l, h, c: C } = tex(p, n), [u, v] = uv(s, t), x = u * l - 0.5, y = v * h - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (di: number, dj: number) => d[((j + dj) * l + i + di) * C + c];
  return (q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b;
};
/** Part de pavés en rangs droits du shader du sol (`ring` = alpha × part de dalles, élevée au cube). */
const rangs = (d: Uint8Array, s: number, t: number): number => { const [r, g, b, a] = [0, 1, 2, 3].map(c => lire(d, 'sol-m', s, t, c) / 255), x = Math.max(0, 1 - r - g - b); return a * g ** 3 / (r ** 3 + g ** 3 + b ** 3 + x ** 3); };
const long = (de: number, a: number) => Array.from({ length: (a - de) * 2 }, (_, i) => de + i / 2);
const NOMS = ['sol', 'sol-c', 'sol-m'], moyenne = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

beforeAll(async () => {
  ({ paquet: p } = await charger('haussmann')); gardees = NOMS.map(n => tex(p, n).data); avant = gardees.map(d => d.slice()); paver(p);
}, 60000);

test('le paquet garde ses octets, l’ombre cuite et les tailles : seules des copies sont peintes', () => {
  gardees.forEach((d, i) => { expect(d).toEqual(avant[i]); expect(tex(p, NOMS[i]).data).not.toBe(d); expect(tex(p, NOMS[i]).data.length).toBe(d.length); });
  const Y = tex(p, 'sol').data; let ombre = 0, clarte = 0;
  for (let k = 0; k < Y.length; k += 2) { clarte += +(Y[k] !== avant[0][k]); ombre += +(Y[k + 1] !== avant[0][k + 1]); }
  expect(ombre).toBe(0); expect(clarte).toBeGreaterThan(5000);
});
test('hors de la boîte, pas un texel ne change', () => {
  const d = tex(p, 'sol-m').data;
  for (const s of [...long(20, 62), ...long(203, 220)]) for (const t of [-14, -7, -5.5, 0, 6, 8, 14]) for (let c = 0; c < 4; c++) expect(lire(d, 'sol-m', s, t, c)).toBe(lire(avant[2], 'sol-m', s, t, c));
});
test('le cours de pavés longe les deux bordures sans déborder sur la chaussée ni sur le trottoir', () => {
  const d = tex(p, 'sol-m').data;
  // arêtes relevées dans les bordures du paquet : nord -6,87 à -7,21 (s 125 à 224), sud 6,74 à 6,59 (s 122 à 224)
  for (const s of long(128, 196)) for (const [arete, k] of [[-6.87 - 0.34 * (s - 125.3) / 98.6, -1], [6.74 - 0.15 * (s - 121.8) / 102.1, 1]]) {
    expect(rangs(d, s, arete + k * 0.7)).toBeGreaterThan(0.42);
    expect(rangs(d, s, arete - k * 0.5)).toBeLessThan(0.06);
    expect(rangs(d, s, arete + k * 2.9)).toBe(0);
    expect(rangs(avant[2], s, arete + k * 0.7)).toBe(0);
  }
});
test('là où la bordure tourne, des pavés en éventail et pas de rangs de travers', () => {
  const d = tex(p, 'sol-m').data;
  // l'angle sud, bordure en biais de (100,25 ; 10,5) à (98,25 ; 8) : 0,7 m derrière
  expect(lire(d, 'sol-m', 98.7, 9.7, 0)).toBeGreaterThan(90); expect(lire(d, 'sol-m', 98.7, 9.7, 3)).toBeLessThan(30);
});
test('le caniveau est sale au pied de la bordure ; le refuge du milieu n’a pas de pavés', () => {
  const Y = tex(p, 'sol').data, rapport = (t: number) => moyenne(long(135, 195).map(s => lire(Y, 'sol', s, t, 0) / lire(avant[0], 'sol', s, t, 0)));
  expect(rapport(-6.85)).toBeLessThan(0.85); expect(rapport(-6.3)).toBeGreaterThan(1.02); expect(rapport(-2.25)).toBeGreaterThan(0.9);
  // jusqu'aux bouts des refuges, dont la face courte, tournée le long de la rue, a bien « un trottoir » derrière elle
  const d = tex(p, 'sol-m').data;
  for (const s of long(66, 198)) for (const t of [-4, -3, -2.25, -1.5, -0.5]) { expect(rangs(d, s, t)).toBeLessThanOrEqual(rangs(avant[2], s, t) + 1e-9); expect(lire(d, 'sol-m', s, t, 0)).toBe(lire(avant[2], 'sol-m', s, t, 0)); }
});
test('un lieu sans ligne dans PAVEES garde ses feuilles telles quelles', async () => {
  const { paquet: q } = await charger('garnier'), d = NOMS.map(n => tex(q, n).data); paver(q);
  expect(PAVEES.garnier).toBeUndefined(); NOMS.forEach((n, i) => expect(tex(q, n).data).toBe(d[i]));
}, 60000);
