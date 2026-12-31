// T823, étape 4 : arbres taillés, grille, bornes, bancs et autocars de la place du Louvre, sur le paquet livré, dans le repère du lieu (u à l'est, v au nord).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { nomPaquet } from '@shared/zones';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';
import { charger } from './lieu/index.mjs';

const { cat } = await charger('colonnade'), texte = fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8');
const paquet = lirePaquet(await decompresser(deBase64(texte)), cat, texte.length), A = 6.76 * Math.PI / 180, C = Math.cos(A), S = Math.sin(A);
const ici = (x, y) => [(x - 1541.5) * C + (y - 53) * S, (y - 53) * C - (x - 1541.5) * S];
const faces = nom => paquet.mailles.filter(m => m.nom === nom).flatMap(m => { const p = m.att.position.a, P = i => [...ici(p[i * 3], -p[i * 3 + 2]), p[i * 3 + 1]]; return Array.from({ length: m.idx.length / 3 }, (_, k) => [0, 1, 2].map(j => P(m.idx[k * 3 + j]))); });
/** Le segment pq coupe-t-il le triangle abc ? Les deux sens comptent. */
function coupe(p, q, [a, b, c]) {
  const sub = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]], cr = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const d = sub(q, p), e = sub(b, a), f = sub(c, a), h = cr(d, f), k = dot(e, h); if (Math.abs(k) < 1e-9) return false;
  const s = sub(p, a), u = dot(s, h) / k, w = cr(s, e), v = dot(d, w) / k, t = dot(f, w) / k; return u >= 0 && v >= 0 && u + v <= 1 && t > 0 && t < 1;
}
/** Les vingt et un marronniers du relevé de la Ville, au décimètre. */
const RELEVE = [...[-35.6, -28.9, -22.7, -16.1, -10.3].map(v => [22.3, v]), ...[-35.4, -28.9, -22.5, -16.3, -10.1].map(v => [29.4, v]), ...[21.3, 28.2, 34.5, 40.9, 47.2, 53.5].map(v => [29.2, v]), ...[28.3, 34.6, 40.7, 47.1, 53.3].map(v => [21.9, v])];
const dansPlace = ([u, v]) => u > 14 && u < 36 && v > -42 && v < 58, FEUILLES = faces('colonnade-platanes').filter(t => t.every(dansPlace));
const solides = tag => paquet.sim.solides.filter(s => s.tag === tag).map(s => [...ici(s.x, s.y), s]);

describe('T823 : la vie de la place du Louvre', () => {
  it('un tronc et un solide à chaque arbre du relevé, et rien d\'autre sur la place', () => {
    const lot = paquet.inst.find(c => c.modele === 'tronc'), t = Array.from({ length: lot.poses.length / 5 }, (_, i) => ici(lot.poses[i * 5], -lot.poses[i * 5 + 2])), s = solides('zone-arbre').filter(dansPlace);
    expect(t.length).toBe(21); expect(s.length).toBe(21);
    for (const [u, v] of RELEVE) for (const l of [t, s]) expect(Math.min(...l.map(q => Math.hypot(q[0] - u, q[1] - v))), `arbre ${u} ; ${v}`).toBeLessThan(0.5);
  });
  it('les blocs sont taillés : dessous à plus de 2,3 m, dessus droit à 8,6 m, et une peau au-dessus de chaque tronc', () => {
    const z = FEUILLES.flat().map(p => p[2]); expect(Math.min(...z)).toBeGreaterThan(2.3); expect(Math.max(...z)).toBeLessThan(9.3);
    for (const [u, v] of RELEVE) expect(FEUILLES.some(f => coupe([u + 0.31, v + 0.17, 2], [u + 0.31, v + 0.17, 12], f)), `rien au-dessus de ${u} ; ${v}`).toBe(true);
  });
  it('la rose de l\'église et celle de la mairie se voient depuis l\'esplanade par-dessus les arbres', () => {
    for (const v of [-20.6, 39.5]) for (const u of [-22, -14]) expect(FEUILLES.some(f => coupe([u, v, 2.2], [41, v, 16.3], f)), `rose ${v}, de u ${u}`).toBe(false);
    expect(FEUILLES.some(f => coupe([-14, 39.5, 1.7], [41, 39.5, 6], f)), 'témoin : le bas de la façade est derrière les feuilles').toBe(true);
  });
  it('une grille continue devant l\'église et la mairie, ouverte au pied du beffroi', () => {
    const G = faces('colonnade-grille'), barre = v => G.some(f => coupe([36, v, 1.5], [39, v, 1.5], f));
    for (let v = -37.7; v < 0.4; v += 0.9) expect(barre(v), `église, v ${v.toFixed(1)}`).toBe(true);
    for (let v = 21.5; v < 49.9; v += 0.9) expect(barre(v), `mairie, v ${v.toFixed(1)}`).toBe(true);
    for (const v of [2, 9.5, 17]) expect(barre(v), `beffroi, v ${v}`).toBe(false);
  });
  it('trois autocars en file, dont le premier a dix mètres de chaussée libre devant lui', () => {
    const cars = solides('zone-pavillon').filter(([u, v, s]) => Math.abs(Math.max(s.hw, s.hh) - 6.3) < 0.01 && u > -12 && u < -8).sort((a, b) => a[1] - b[1]); expect(cars.length).toBe(3);
    for (let i = 1; i < 3; i++) expect(cars[i][1] - cars[i - 1][1] - 12.6).toBeGreaterThan(2);
    const [u, v] = cars[0], nez = v - 6.3; expect(paquet.sim.solides.map(s => ici(s.x, s.y)).filter(([a, b]) => Math.abs(a - u) < 1.5 && b < nez && b > nez - 10)).toEqual([]);
  });
  it('rien à moins d\'un mètre devant les bancs', () => {
    const bancs = paquet.vie.mobilier.filter(m => m[0] === 'banc').map(m => [m[1], m[2], m[3]]).filter(([x, y]) => dansPlace(ici(x, y))); expect(bancs.length).toBe(5);
    for (const [x, y, h] of bancs) { const a = x + Math.cos(h), b = y + Math.sin(h); expect(paquet.sim.solides.filter(s => s.tag !== 'zone-banc' && Math.hypot(s.x - a, s.y - b) < 0.6 + Math.min(s.hw, s.hh)).length, `banc ${ici(x, y)}`).toBe(0); }
  });
});
