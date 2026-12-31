// T1249 : pourquoi la butte est dans `SANS` (t1111-mobilier-partout-banc.ts). Elle n'a aucune pièce que la bibliothèque commune redessine, et aucun arbre
// sur des dalles de trottoir : le jour où l'un arrive, cet essai tombe et le lieu est à brancher (sur son relief, ce que `dallage` ne sait pas lire).
import { expect, it } from 'vitest';
// @ts-expect-error : pas de types de Node dans ce projet
import fs from 'node:fs';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { SIMPLES } from '../src/zones/mobilier';

// La clé `relief` des autres fiches est le relief des façades. Tant que `RELIEFS` est vide, `solDevant`, `hautOmbre` et `solSousCamera` rendent la main aussitôt.
it('la butte est le seul lieu dont le paquet porte un relief : ailleurs, caméra, effacement et ombre du soleil ne changent pas', async () => {
  const avec: string[] = [];
  for (const cat of ZONES) {
    const f = new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url); expect(fs.existsSync(f), cat.nom).toBe(true);
    if (lirePaquet(await decompresser(deBase64(fs.readFileSync(f, 'utf8'))), cat).sim.relief) avec.push(cat.nom);
  }
  expect(avec).toEqual(['butte']);
}, 60_000);

it('la butte n’a ni pièce de la bibliothèque commune, ni arbre sur des dalles', async () => {
  const cat = ZONES.find(z => z.nom === 'butte')!, p = lirePaquet(await decompresser(deBase64(fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'))), cat);
  const genres = Object.keys(SIMPLES);
  expect((p.vie.mobilier as [string][]).map(m => m[0]).filter(g => g === 'reverbere' || genres.includes(g))).toEqual([]);
  expect(p.inst.map(d => d.modele).filter(m => m === 'reverbere' || genres.includes(m))).toEqual([]);
  expect(p.sim.solides.filter(s => s.tag === 'zone-feu')).toEqual([]);
  // part de dalles (second canal de `sol-m`) du sol vu d'en haut en (x, y)
  const t = p.tex.find(t => t.nom === 'sol-m')!, sols = p.mailles.filter(m => m.mat === 'z-sol'); expect(sols.length).toBe(2);
  const dalles = (x: number, y: number): number => {
    for (const { att, idx } of sols) {
      const P = att.position.a, U = att.uv.a;
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], X = (k: number) => P[k * 3], Y = (k: number) => -P[k * 3 + 2], D = (X(b) - X(a)) * (Y(c) - Y(a)) - (X(c) - X(a)) * (Y(b) - Y(a)); if (Math.abs(D) < 1e-9) continue;
        const v = ((x - X(a)) * (Y(c) - Y(a)) - (X(c) - X(a)) * (y - Y(a))) / D, w = ((X(b) - X(a)) * (y - Y(a)) - (x - X(a)) * (Y(b) - Y(a))) / D; if (v < 0 || w < 0 || v + w > 1) continue;
        const L = (k: number, n: number) => (((1 - v - w) * U[a * 2 + k] + v * U[b * 2 + k] + w * U[c * 2 + k]) % 1 + 1) % 1 * n | 0;
        return t.data![(L(1, t.h) * t.l + L(0, t.l)) * t.c + 1];
      }
    }
    return -1;
  };
  const arbres = p.sim.solides.filter(s => s.tag === 'zone-arbre'), lus = arbres.map(s => dalles(s.x, s.y));
  expect(arbres.length).toBe(38); expect(lus.filter(d => d < 0)).toEqual([]); expect(lus.filter(d => d > 190)).toEqual([]);
  // témoin : la lecture voit bien les dalles du parvis
  const A = 30.25 * Math.PI / 180, lieu = (u: number, v: number) => dalles(526 + u * Math.cos(A) - v * Math.sin(A), 2639 + u * Math.sin(A) + v * Math.cos(A));
  expect(lieu(0, 155)).toBeGreaterThan(190);
}, 30000);
