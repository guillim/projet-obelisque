// T120 : inflateRaw (blob.ts) s'arrête sur une entrée abîmée au lieu de lire sans fin après la fin, et décode toujours les
// vraies données octet pour octet (référence : zlib de Node).
// @ts-expect-error module Node, absent des types du client
import { readFileSync } from 'node:fs';
// @ts-expect-error module Node, absent des types du client
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { inflateRaw } from '../src/blob';

const V: string = /PROCHES_VERSION = '([^']+)'/.exec(readFileSync(new URL('../src/personnages/paquet.ts', import.meta.url), 'utf8') as string)![1];
const MAN = JSON.parse(readFileSync(new URL(`../public/tex/${V}-manifeste.txt`, import.meta.url), 'utf8')) as { modeles: { nom: string; fichiers: { geo: { taille: number } } }[] };
const geo = (nom: string): Uint8Array => Uint8Array.from(atob(readFileSync(new URL(`../public/tex/${V}-${nom}-geo.txt`, import.meta.url), 'latin1') as string), c => c.charCodeAt(0));
const egal = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((v, i) => v === b[i]);

describe('inflateRaw', () => {
  it('les cinq géométries du paquet : octet pour octet ce que rend zlib', () => {
    for (const m of MAN.modeles) { const d = geo(m.nom), r = inflateRaw(d, m.fichiers.geo.taille);
      expect(egal(r, new Uint8Array(inflateRawSync(d) as Uint8Array))).toBe(true); }
  });
  it('entrée tout à zéro, moitié à zéro, coupée en deux, vide : une erreur, jamais une lecture sans fin', () => {
    const m = MAN.modeles[0], d = geo(m.nom), t = m.fichiers.geo.taille, moitie = d.slice(); moitie.fill(0, d.length >> 1);
    for (const [nom, e] of [['zéros', new Uint8Array(d.length)], ['moitié à zéro', moitie], ['coupée', d.slice(0, d.length >> 1)], ['vide', new Uint8Array(0)]] as [string, Uint8Array][])
      expect(() => inflateRaw(e, t), nom).toThrow(/inflate/);
  });
  it('un octet changé au milieu : une erreur ou un résultat de la bonne taille, sans attente', () => {
    const m = MAN.modeles[0], d = geo(m.nom); d[d.length >> 1] ^= 0x55;
    const t0 = performance.now(); try { expect(inflateRaw(d, m.fichiers.geo.taille).length).toBe(m.fichiers.geo.taille); } catch (e) { expect(String(e)).toMatch(/inflate/); }
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});
