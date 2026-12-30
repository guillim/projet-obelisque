// T1070 : mobilier commun des rues (src/zones/mobilier.ts), sur les vrais paquets de haussmann et garnier.
import { beforeAll, expect, test } from 'vitest';
// @ts-expect-error : pas de types de Node dans ce projet
import fs from 'node:fs';
import * as THREE from 'three';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet, type PaquetZone } from '../src/zones/paquet';
import { estPres, isoler, LIEUX_MOBILIER, MARGE, monterMobilier, percer, SEUIL, SIMPLES, type Mobilier, type Piece } from '../src/zones/mobilier';
import { MODELES, ouvertureRue, platanePres, SOMMETS_PLATANE } from '../src/zones/mobilier-modeles';

const fin = <T,>(g: Generator<void, T, void>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
interface Lieu { p: PaquetZone; geos: THREE.BufferGeometry[]; sol: THREE.BufferGeometry }
const L: Record<string, Lieu> = {};
beforeAll(async () => {
  for (const nom of LIEUX_MOBILIER) {
    const cat = ZONES.find(z => z.nom === nom)!, p = lirePaquet(await decompresser(deBase64(fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'))), cat);
    const geo = (m: PaquetZone['mailles'][number]) => { const g = new THREE.BufferGeometry(); for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return g; };
    L[nom] = { p, geos: p.mailles.filter(m => m.mat === 'vcFlat' && !m.modele).map(geo), sol: geo(p.mailles.find(m => m.nom === `${nom}-sol`)!) };
  }
});
const cuites = (l: Lieu) => l.geos.map(g => ({ g, fixe: g.index!.count }));
const compte = (l: Piece[]) => { const n: Record<string, number> = {}; for (const q of l) n[q.genre] = (n[q.genre] ?? 0) + 1; return n; };

test('chaque pièce des deux lieux est isolée, avec les triangles de son modèle et rien d’autre', () => {
  const h = fin(isoler(L.haussmann.p, cuites(L.haussmann))), g = fin(isoler(L.garnier.p, cuites(L.garnier)));
  expect(compte(h)).toEqual({ potelet: 31, feu: 9, mat: 22, kiosque: 1, borne: 19, metro: 7, grille: 48 });
  expect(compte(g)).toEqual({ potelet: 34, feu: 15, candelabre: 19, borne: 48 });
  // le feu (nombre libre dans le code) : les 30 triangles de ces deux paquets ; son cap est celui d'une face droite de sa caisse
  for (const q of [...h, ...g]) if (q.genre === 'feu') expect(q.tris.length).toBe(30);
  // aucun triangle à deux pièces
  for (const l of [h, g]) { const vus = l.flatMap(q => q.tris.map(t => t.join())); expect(new Set(vus).size).toBe(vus.length); }
});
test('un rayon élargi prend des voisins : le compte n’y est plus, la pièce resterait simple', () => {
  const S = SIMPLES.mat.profil, avant = S.map(p => [...p] as [number, number]); S.forEach(p => { p[1] = 2; });
  try { expect(compte(fin(isoler(L.haussmann.p, cuites(L.haussmann)))).mat).toBeLessThan(22); } finally { S.splice(0, S.length, ...avant); }
});
test('au seuil, un pas de 0,2 m de part et d’autre ne change rien une fois l’échange fait', () => {
  let pres = false, n = 0; const pas = (d: number) => { const v = estPres(d, pres); if (v !== pres) n++; pres = v; };
  for (const c of [SEUIL + MARGE, SEUIL, SEUIL - MARGE]) { n = 0; for (let k = 0; k < 40; k++) pas(c + (k % 2 ? 0.2 : -0.2)); expect(n).toBeLessThanOrEqual(1); }
  expect(estPres(18, false)).toBe(true); expect(estPres(22, true)).toBe(false); expect(MARGE * 2).toBeGreaterThanOrEqual(2);
});
test('de près la pièce cuite est dégénérée et le modèle dessiné, de loin l’inverse, index rendu à l’identique', () => {
  const l = L.haussmann, avant = l.geos.map(g => g.index!.array.slice()), M = new THREE.MeshBasicMaterial();
  const mob = fin(monterMobilier(l.p, l.geos.map(g => ({ g, fixe: g.index!.count })), [], M, M)) as Mobilier, aire = (i: number) => { const a = l.geos.reduce((s, g) => { let n = 0; const x = g.index!.array; for (let k = 0; k < x.length; k += 3) if (x[k] === x[k + 1] && x[k] === x[k + 2]) n++; return s + n; }, 0); return a - i; };
  const b = mob.pieces.find(q => q.genre === 'kiosque')!, metal = mob.mailles[0], base = aire(0);
  expect(metal.userData.loin).toBe(true); let pire = 0;
  for (const q of mob.pieces) { mob.maj(q.x, q.y); pire = Math.max(pire, mob.mailles.reduce((n, o) => n + (o.userData.loin ? 0 : o.geometry.drawRange.count / 3), 0)); }
  mob.maj(b.x, b.y); const pres = mob.pieces.filter(q => q.pres);
  expect(pres.length).toBeGreaterThan(3); expect(aire(base)).toBe(pres.reduce((n, q) => n + q.tris.length, 0)); expect(metal.userData.loin).toBe(false);
  // une annexe réécrit l'index en entier : les pièces cuites restent parties
  l.geos.forEach((g, k) => (g.index!.array as Uint16Array).set(avant[k])); mob.refaire(); expect(aire(base)).toBe(pres.reduce((n, q) => n + q.tris.length, 0));
  mob.maj(1e4, 1e4); l.geos.forEach((g, k) => expect(g.index!.array).toEqual(avant[k])); expect(metal.userData.loin).toBe(true);
expect(pire).toBeLessThan(10000);
  // Garnier, ses candélabres et ses feux : le même budget
  const g = L.garnier, m2 = fin(monterMobilier(g.p, cuites(g), [], M, M)) as Mobilier; let pire2 = 0;
  for (const q of m2.pieces) { m2.maj(q.x, q.y); pire2 = Math.max(pire2, m2.mailles[0].geometry.drawRange.count / 3); }
  expect(pire2).toBeLessThan(10000);
});
test('les modèles gardent la hauteur et le pied des pièces simples', () => {
  const H = { borne: 0.68, potelet: 1.06, feu: 3.4, mat: 7, candelabre: 5.46, kiosque: 4.3, metro: 3.38, grille: 0.13 };
  for (const k in H) { const g = MODELES[k as keyof typeof H](); g.metal.computeBoundingBox(); const b = g.metal.boundingBox!; expect(Math.abs(b.max.y - H[k as keyof typeof H])).toBeLessThan(0.12); expect(b.min.y).toBeGreaterThan(-0.01); }
  const m = L.haussmann.p.mailles.find(m => m.nom === 'platane')!.att.position.a; expect(m.length).toBe(3 * SOMMETS_PLATANE);
  const p = platanePres(m); expect(p.index.length / 3).toBeLessThan(900); expect(p.color.every(v => v >= 0 && v < 1)).toBe(true);
  // la cime et l'aplomb du modèle du paquet
  const boite = (a: ArrayLike<number>) => [0, 1, 2].map(c => Math.max(...Array.from(a).filter((_, i) => i % 3 === c))); boite(m).forEach((v, c) => expect(Math.abs(v - boite(p.position)[c])).toBeLessThan(0.1));
});
test('la trémie est percée dans le trottoir, sous le rectangle noir de la pièce simple, et nulle part ailleurs', () => {
  const { sol, p } = L.haussmann, m = fin(isoler(p, cuites(L.haussmann))).find(q => q.genre === 'metro')!, o = ouvertureRue();
  const aire = (g: THREE.BufferGeometry) => { const a = g.attributes.position.array, i = g.index!.array; let s = 0; for (let k = 0; k < i.length; k += 3) { const [A, B, C] = [0, 1, 2].map(c => i[k + c] * 3); if (Math.abs(a[A + 1] - 0.1) < 0.01) s += Math.abs((a[B] - a[A]) * (a[C + 2] - a[A + 2]) - (a[C] - a[A]) * (a[B + 2] - a[A + 2])) / 2; } return s; };
  const avant = aire(sol); percer(sol, m.x, m.y, m.cap, o);
  expect(avant - aire(sol)).toBeCloseTo((o[1] - o[0]) * 2 * o[2], 1); expect(o[2]).toBeLessThan(0.8); expect(Math.max(-o[0], o[1])).toBeLessThan(1.9);
});
