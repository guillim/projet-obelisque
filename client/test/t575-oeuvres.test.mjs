// T575 : « Bouquet of Tulips » et « Salon », les deux œuvres des jardins des Champs-Élysées (docs/lieux/champs.md). Le vrai paquet ; chaque arrêt a
// son témoin, le même lieu sans les solides de l'œuvre. Tout échoue si les lignes `tulipes` et `salon` sortent de la fiche.
import { afterEach, expect, it } from 'vitest';
import fs from 'node:fs';
import { fermerZone, ouvrirZone, stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker } from '@shared/walker';
import { niveauModele } from '../src/zones/inst';
import { charger } from './lieu/index.mjs';

const { cat, paquet } = await charger('champs'), DT = 1 / 60, lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const T = [-326, -161], S = [-170, -83], lot = n => paquet.inst.find(i => i.modele === n), maille = n => paquet.mailles.find(m => m.nom === n);
// centres des onze fleurs, depuis le pied du bras
const FLEURS = [[3, -2.9, 10.9], [0.9, -2.5, 9.7], [-0.9, -1.5, 9.9], [-1.35, -0.1, 8.6], [0.9, 0.35, 11], [-0.2, 2.4, 9.3], [2.6, 2.5, 11], [2.8, -0.25, 11.6], [4.75, 1.3, 10.9], [5.9, -0.7, 10.1], [5.4, -2.5, 8.9]];
/** Sommets d'un modèle dans le plan du jeu : [x, y, hauteur, rouge, vert, bleu, matière]. */
const points = (n, l = n) => { const { position: { a }, color: { a: c } } = maille(n).att, [px, , pz, h] = lot(l).poses, r = []; for (let i = 0, k = 0; i < a.length; i += 3, k += 4) r.push([px + a[i] * Math.cos(h) + a[i + 2] * Math.sin(h), -pz + a[i] * Math.sin(h) - a[i + 2] * Math.cos(h), a[i + 1], c[k], c[k + 1], c[k + 2], c[k + 3]]); return r; };
const pres = ([x, y], r) => s => Math.hypot(s.x - x, s.y - y) < r;
function ouvrir(sans = null) { ouvrirZone({ nom: cat.nom, pietons: !!cat.pietons, ...paquet.sim, solides: sans ? paquet.sim.solides.filter(s => !sans(s)) : paquet.sim.solides }, cat.porte); for (let i = 0; i < 4 / DT; i++) stepClosures([], DT); }
afterEach(() => fermerZone(cat.nom, cat.porte));
/** Marche droit de (x, y) vers (a, b) pendant `s` secondes ; rend la distance qui reste. */
function vers(x, y, a, b, s) { const w = makeWalker(x, y, Math.atan2(b - y, a - x)); for (let i = 0; i < s * 60; i++) { const d = Math.hypot(a - w.x, b - w.y); if (d < 0.3) break; stepWalker(w, (a - w.x) / d, (b - w.y) / d, DEFAULT_WALKER, [], DT); } return Math.hypot(a - w.x, b - w.y); }

it('les tulipes : onze fleurs de huit couleurs, 12,6 m de haut, une main de peau mate', () => {
  const P = points('o-tulipes'), laque = P.filter(p => p[6] === 2 && p[2] > 7.5), teinte = p => [p[3], p[4], p[5]].map(v => Math.round(3 * v / Math.max(p[3], p[4], p[5]))).join('');
  // chaque fleur est un tonneau plein de sommets d'une seule teinte autour de son centre ; ailleurs il n'y a que des tiges
  let n = 0; const vues = new Set();
  for (const [x, y, z] of FLEURS) { const t = {}; for (const p of laque) { const d = Math.hypot(p[0] - T[0] - x, p[1] - T[1] - y, p[2] - z); if (d > 0.7 && d < 1.12) t[teinte(p)] = (t[teinte(p)] ?? 0) + 1; } const [[c, k]] = Object.entries(t).sort((a, b) => b[1] - a[1]); expect(k, `${x} ${y} ${z}`).toBeGreaterThan(70); vues.add(c); n += k; }
  expect(FLEURS.length).toBe(11); expect(vues.size).toBe(8);
  // posées sur le sol du jardin, à 10 cm : enfoncées, les sièges perdaient un quart de leurs pieds
  expect([lot('o-tulipes').poses[1], lot('o-salon').poses[1]].map(v => Math.round(v * 100))).toEqual([10, 10]);
  const H = Math.max(...P.map(p => p[2])); expect(H).toBeGreaterThan(12.3); expect(H).toBeLessThan(12.8);
  expect(maille('o-tulipes').tri).toBeLessThan(5000); expect(P.some(p => p[6] === 0 && p[2] > 6 && p[3] > p[5] * 1.5)).toBe(true);
});
it('Salon : une femme assise plus grande que nature, une flamme d\'or, six sièges de bronze autour du cercle', () => {
  const P = points('o-salon'), or = P.filter(p => p[6] === 1), H = Math.max(...P.map(p => p[2])); expect(H).toBeGreaterThan(1.75); expect(H).toBeLessThan(2);
  expect(or.length).toBeGreaterThan(20); expect(Math.min(...or.map(p => p[2]))).toBeGreaterThan(1.1);
  const s = paquet.sim.solides.filter(pres(S, 4)).filter(q => q.z === 0.5); expect(s.length).toBe(6);
  for (const q of s) expect(P.filter(p => p[6] > 0.3 && p[6] < 0.35 && Math.hypot(p[0] - q.x, p[1] - q.y) < 0.45 && p[2] > 0.25).length, `${q.x} ${q.y}`).toBeGreaterThan(8);
});
it('de loin, même silhouette, trois fois moins de triangles ; un pas de 20 cm loin d\'un seuil ne change rien', () => {
  for (const n of ['o-tulipes', 'o-salon']) {
    const A = points(n), B = points(n + '-loin', n); for (const k of [0, 1, 2]) for (const f of [Math.min, Math.max]) expect(Math.abs(f(...A.map(p => p[k])) - f(...B.map(p => p[k]))), n).toBeLessThan(0.3);
    expect(maille(n + '-loin').tri * 2.5).toBeLessThan(maille(n).tri); const [[, seuil]] = lot(n).niveaux; expect(niveauModele(seuil - 2.5, 1, [seuil])).toBe(0); expect(niveauModele(seuil + 2.5, 1, [seuil])).toBe(1);
  }
});
it('solides : on ne traverse ni le bouquet, ni la femme, ni un siège, et on fait le tour des deux', () => {
  const cas = [[T, [T[0] - 6, T[1]], [T[0] + 6, T[1]], 5], [S, [S[0] - 5, S[1] - 5], [S[0] + 4.4, S[1] + 4.4], 6]];
  for (const [c, a, b, r] of cas) { ouvrir(); const avec = vers(...a, ...b, 9); fermerZone(cat.nom, cat.porte); ouvrir(pres(c, r)); const sans = vers(...a, ...b, 9); fermerZone(cat.nom, cat.porte); expect(sans, 'témoin').toBeLessThan(0.4); expect(avec).toBeGreaterThan(4); }
  ouvrir();
  for (const [[x, y], r] of [[T, 4.4], [S, 4.9]]) for (let k = 0; k < 16; k++) { const p = i => [x + r * Math.cos(i * Math.PI / 8), y + r * Math.sin(i * Math.PI / 8)]; expect(vers(...p(k), ...p(k + 1), 4), `tour ${x} ${k}`).toBeLessThan(0.4); }
});
it('les deux artistes sont crédités dans le README', () => { const t = lire('../../README.md'); expect(t).toMatch(/Bouquet of Tulips.{0,20}Jeff Koons/); expect(t).toMatch(/Salon.{0,20}Alison Saar/); });
