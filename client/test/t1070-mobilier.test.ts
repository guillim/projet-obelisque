// T1070 : mobilier commun des rues (src/zones/mobilier.ts), sur les vrais paquets de haussmann et garnier.
import { beforeAll, expect, test } from 'vitest';
// @ts-expect-error : pas de types de Node dans ce projet
import fs from 'node:fs';
import * as THREE from 'three';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet, type PaquetZone } from '../src/zones/paquet';
import { estPres, isoler, LOIN, MARGE, monterMobilier, PAS, percer, reserveNeuve, servir, SEUIL, SIMPLES, type Mobilier, type Piece } from '../src/zones/mobilier';
import { WebGLAttributes } from 'three/src/renderers/webgl/WebGLAttributes.js';
import { relever } from '../src/zones/travees';
import { MODELES, ouvertureRue, platanePres, SOMMETS_PLATANE } from '../src/zones/mobilier-modeles';

const fin = <T,>(g: Generator<void, T, void>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
interface Lieu { p: PaquetZone; geos: THREE.BufferGeometry[]; sol: THREE.BufferGeometry }
const L: Record<string, Lieu> = {}, LIEUX = ['haussmann', 'garnier'], M = new THREE.MeshBasicMaterial();
/** Un lieu servi seul par sa propre réserve ; aucune de ses pièces n'est posée en copie. */
const monter = (p: PaquetZone, geos: THREE.BufferGeometry[]) => {
  const mob = fin(monterMobilier(p, geos.map(g => ({ g, fixe: g.index!.count })), [], null)) as Mobilier, r = reserveNeuve(M, M);
  return { pieces: mob.pieces, refaire: mob.refaire, mailles: r.mailles, maj: (x: number, y: number) => servir(r, [mob], x, y) };
};
beforeAll(async () => {
  for (const nom of LIEUX) {
    const cat = ZONES.find(z => z.nom === nom)!, p = lirePaquet(await decompresser(deBase64(fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'))), cat); fin(relever(p));
    const geo = (m: PaquetZone['mailles'][number]) => { const g = new THREE.BufferGeometry(); for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return g; };
    L[nom] = { p, geos: p.mailles.filter(m => m.mat === 'vcFlat' && !m.modele).map(geo), sol: geo(p.mailles.find(m => m.nom === `${nom}-sol`)!) };
  }
});
const cuites = (l: Lieu) => l.geos.map(g => ({ g, fixe: g.index!.count }));
const compte = (l: Piece[]) => { const n: Record<string, number> = {}; for (const q of l) n[q.genre] = (n[q.genre] ?? 0) + 1; return n; };

test('chaque pièce des deux lieux est isolée, avec les triangles de son modèle et rien d’autre', () => {
  const h = fin(isoler(L.haussmann.p, cuites(L.haussmann))), g = fin(isoler(L.garnier.p, cuites(L.garnier)));
  expect(compte(h)).toEqual({ potelet: 31, feu: 9, mat: 22, kiosque: 1, borne: 19, metro: 7, grille: 48, corbeille: 9, travee: 92 });
  expect(compte(g)).toEqual({ potelet: 34, feu: 15, candelabre: 19, borne: 48, corbeille: 9, chaine: 131, lanterne: 134 });
  // le feu (nombre libre dans le code) : les 30 triangles de ces deux paquets ; son cap est celui d'une face droite de sa caisse
  for (const q of [...h, ...g]) if (q.genre === 'feu') expect(q.tris.length).toBe(30);
  // aucun triangle à deux pièces
  for (const l of [h, g]) { const vus = l.flatMap(q => q.tris.map(t => t.join())); expect(new Set(vus).size).toBe(vus.length); }
});
test('un rayon élargi prend des voisins : le compte n’y est plus, la pièce resterait simple', () => {
  const S = SIMPLES.mat[0], avant = S.map(p => [...p] as [number, number]); S.forEach(p => { p[1] = 2; });
  try { expect(compte(fin(isoler(L.haussmann.p, cuites(L.haussmann)))).mat).toBeLessThan(22); } finally { S.splice(0, S.length, ...avant); }
});
test('isoler rend la main : une étape lit peu de places de sommets, quel que soit le nombre de pièces', () => {
  // compté du dehors, sur les lectures du tampon des places ; au plus 9 par comparaison (trois sommets), autant pour l'aire de ceux qu'on garde, et 2 par triangle, plus la dernière case
  for (const nom of LIEUX) {
    let lues = 0, pire = 0, total = 0;
    const c = L[nom].geos.map(g => { const a = g.attributes.position.array, h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(g.index);
      h.setAttribute('position', Object.assign(new THREE.BufferAttribute(a, 3), { array: new Proxy(a, { get: (t, k) => { lues++; return t[k as unknown as number]; } }) })); return { g: h, fixe: g.index!.count }; });
    const it = isoler(L[nom].p, c); for (let r = it.next(); ; r = it.next()) { pire = Math.max(pire, lues); total += lues; lues = 0; if (r.done) break; }
    expect(total).toBeGreaterThan(20000); expect(pire).toBeLessThan(PAS * 10 + 500);
  }
  expect(PAS).toBeLessThanOrEqual(4000);
});
test('au seuil de chaque genre, un pas de 0,2 m de part et d’autre ne change rien une fois l’échange fait', () => {
  for (const g of Object.keys(MODELES) as (keyof typeof MODELES)[]) {
    const s = LOIN[g] ?? SEUIL; let pres = false, n = 0; const pas = (d: number) => { const v = estPres(d, pres, g); if (v !== pres) n++; pres = v; };
    for (const c of [s + MARGE, s, s - MARGE]) { n = 0; for (let k = 0; k < 40; k++) pas(c + (k % 2 ? 0.2 : -0.2)); expect(n).toBeLessThanOrEqual(1); }
    expect(estPres(s - 2, false, g)).toBe(true); expect(estPres(s + 2, true, g)).toBe(false);
  }
  expect(MARGE * 2).toBeGreaterThanOrEqual(2);
});
test('un échange entre la réécriture d’un index et le rendu suivant n’en perd rien sur la carte graphique', () => {
  // le vrai envoi de three, sur une fausse carte : un tampon par index
  type Tampon = { a: Uint16Array | Uint32Array }; let lie: Tampon;
  const gl = { createBuffer: () => ({}), bindBuffer: (_: number, b: Tampon) => { lie = b; }, bufferData: (_: number, a: Uint16Array) => { lie.a = a.slice(); },
    bufferSubData: (_: number, o: number, a: Uint16Array, d = 0, n = a.length) => { lie.a.set(a.subarray(d, d + n), o / a.BYTES_PER_ELEMENT); } };
  const carte = (WebGLAttributes as unknown as (gl: object) => { update: (a: THREE.BufferAttribute, type: number) => void; get: (a: THREE.BufferAttribute) => { buffer: Tampon } })(gl), l = L.haussmann, geos = l.geos.map(g => { const h = g.clone(); h.setIndex(new THREE.BufferAttribute(g.index!.array.slice(), 1)); return h; });
  const mob = monter(l.p, geos), rendre = () => geos.forEach(g => carte.update(g.index!, 34963));
  const pareil = () => geos.forEach(g => expect(carte.get(g.index!).buffer.a).toEqual(g.index!.array));
  mob.maj(46, 1043); rendre(); pareil();
  // comme `recouper` : un bout changé loin des pièces, plages vidées ; puis le joueur avance, sans rendu entre les deux
  for (const g of geos) { const i = g.index!; (i.array as Uint16Array).fill(0, i.count - 30); i.clearUpdateRanges(); i.needsUpdate = true; }
  mob.refaire(); mob.maj(150, 1070); rendre(); pareil();
  mob.maj(1e4, 1e4); rendre(); pareil();
});
test('de près la pièce cuite est dégénérée et le modèle dessiné, de loin l’inverse, index rendu à l’identique', () => {
  const l = L.haussmann, avant = l.geos.map(g => g.index!.array.slice());
  const mob = monter(l.p, l.geos), aire = (i: number) => { const a = l.geos.reduce((s, g) => { let n = 0; const x = g.index!.array; for (let k = 0; k < x.length; k += 3) if (x[k] === x[k + 1] && x[k] === x[k + 2]) n++; return s + n; }, 0); return a - i; };
  const b = mob.pieces.find(q => q.genre === 'kiosque')!, metal = mob.mailles[0], base = aire(0);
  expect(metal.geometry.drawRange.count).toBe(0); let pire = 0;
  for (const q of mob.pieces) { mob.maj(q.x, q.y); pire = Math.max(pire, mob.mailles.reduce((n, o) => n + o.geometry.drawRange.count / 3, 0)); }
  // partout dans la rue, pas seulement au pied d'une pièce : les modèles entrés moins les pièces cuites parties
  const N = Object.fromEntries(Object.entries(MODELES).map(([k, f]) => { const o = f(); return [k, (o[0].index!.count + (o[1]?.index!.count ?? 0)) / 3]; }));
  const X = mob.pieces.map(q => q.x), Y = mob.pieces.map(q => q.y); let rue = 0;
  for (let x = Math.min(...X); x < Math.max(...X); x += 1) for (let y = Math.min(...Y); y < Math.max(...Y); y += 1) { const n = mob.pieces.reduce((n, q) => n + (estPres(Math.hypot(q.x - x, q.y - y), true, q.genre) ? N[q.genre] - q.tris.length : 0), 0); rue = Math.max(rue, n); }
  expect(rue).toBeLessThan(9150);
  mob.maj(b.x, b.y); const pres = mob.pieces.filter(q => q.pres);
  expect(pres.length).toBeGreaterThan(3); expect(aire(base)).toBe(pres.reduce((n, q) => n + q.tris.length, 0)); expect(metal.visible).toBe(true);
  // une annexe réécrit l'index en entier : les pièces cuites restent parties
  l.geos.forEach((g, k) => (g.index!.array as Uint16Array).set(avant[k])); mob.refaire(); expect(aire(base)).toBe(pres.reduce((n, q) => n + q.tris.length, 0));
  mob.maj(1e4, 1e4); l.geos.forEach((g, k) => expect(g.index!.array).toEqual(avant[k])); expect(metal.visible).toBe(false);
  expect(pire).toBeLessThan(10000);
  // Garnier, ses candélabres et ses feux : le même budget
  const g = L.garnier, m2 = monter(g.p, g.geos); let pire2 = 0;
  for (const q of m2.pieces) { m2.maj(q.x, q.y); pire2 = Math.max(pire2, m2.mailles[0].geometry.drawRange.count / 3); }
  expect(pire2).toBeLessThan(10000); m2.maj(1e4, 1e4);
});
test('les modèles gardent la hauteur et le pied des pièces simples', () => {
  const H = { borne: 0.68, potelet: 1.06, feu: 3.4, mat: 7, candelabre: 5.46, kiosque: 4.3, metro: 3.38, grille: 0.13, corbeille: 1.05, travee: 1.05, chaine: 0.9, lanterne: 3.95 };
  for (const k in H) { const g = MODELES[k as keyof typeof H](); g[0].computeBoundingBox(); const b = g[0].boundingBox!; expect(Math.abs(b.max.y - H[k as keyof typeof H])).toBeLessThan(0.12); expect(b.min.y).toBeGreaterThan(-0.01); }
  const m = L.haussmann.p.mailles.find(m => m.nom === 'platane')!.att.position.a; expect(m.length).toBe(3 * SOMMETS_PLATANE);
  const p = platanePres(m); expect(p.index.length / 3).toBeLessThan(900); expect(p.color.every(v => v >= 0 && v < 1)).toBe(true);
  // la cime et l'aplomb du modèle du paquet
  const boite = (a: ArrayLike<number>) => [0, 1, 2].map(c => Math.max(...Array.from(a).filter((_, i) => i % 3 === c))); boite(m).forEach((v, c) => expect(Math.abs(v - boite(p.position)[c])).toBeLessThan(0.1));
});
test('chaque corbeille a son sac, son poteau du côté de la pièce cuite, et tient dans 400 triangles', () => {
  for (const nom of LIEUX) {
    const l = L[nom], c = fin(isoler(l.p, cuites(l))).filter(q => q.genre === 'corbeille');
    expect(c.length).toBe(l.p.sim.solides.filter(s => s.tag === 'zone-corbeille').length);
    for (const q of c) {
      expect(q.tris.length).toBe(41);
      // le poteau cuit : les seuls sommets au-dessus de 1 m
      let n = 0; for (const [m, i] of q.tris) for (let k = 0; k < 3; k++) {
        const g = l.geos[m], a = g.attributes.position.array, v = g.index!.array[i + k] * 3; if (a[v + 1] < 1) continue;
        n++; expect(Math.hypot(a[v] - q.x - 0.26 * Math.cos(q.cap), -a[v + 2] - q.y - 0.26 * Math.sin(q.cap))).toBeLessThan(0.05);
      }
      expect(n).toBeGreaterThan(0);
    }
  }
  const [a, b] = [0.1, 0.8].map(n => MODELES.corbeille(n)[0]); expect(a.attributes.position.array).not.toEqual(b.attributes.position.array);
  for (let n = 0; n < 1; n += 0.05) {
    const g = MODELES.corbeille(n)[0], p = g.attributes.position.array, k = g.attributes.color.array; expect(g.index!.count / 3).toBeLessThanOrEqual(400); expect(k.every(v => v >= 0)).toBe(true);
    // rien ne sort du solide ni de sa pièce de plus de 8 cm, et le sac ne touche pas le sol
    for (let i = 0; i < p.length; i += 3) { expect(Math.hypot(p[i], p[i + 2])).toBeLessThan(0.34); if (k[i / 3 * 4 + 3] > 1.5) expect(p[i + 1]).toBeGreaterThan(0.15); }
  }
});
test('la trémie est percée dans le trottoir, sous le rectangle noir de la pièce simple, et nulle part ailleurs', () => {
  const { sol, p } = L.haussmann, m = fin(isoler(p, cuites(L.haussmann))).find(q => q.genre === 'metro')!, o = ouvertureRue();
  const aire = (g: THREE.BufferGeometry) => { const a = g.attributes.position.array, i = g.index!.array; let s = 0; for (let k = 0; k < i.length; k += 3) { const [A, B, C] = [0, 1, 2].map(c => i[k + c] * 3); if (Math.abs(a[A + 1] - 0.1) < 0.01) s += Math.abs((a[B] - a[A]) * (a[C + 2] - a[A + 2]) - (a[C] - a[A]) * (a[B + 2] - a[A + 2])) / 2; } return s; };
  const avant = aire(sol); percer(sol, m.x, m.y, m.cap, o);
  expect(avant - aire(sol)).toBeCloseTo((o[1] - o[0]) * 2 * o[2], 1); expect(o[2]).toBeLessThan(0.8); expect(Math.max(-o[0], o[1])).toBeLessThan(1.9);
});
