// T1111 : mobilier commun (src/zones/mobilier.ts) sur les paquets de tous les lieux : ce qui est remplacé, ce qui reste simple, le plafond de triangles.
import { beforeAll, expect, test } from 'vitest';
// @ts-expect-error : pas de types de Node dans ce projet
import fs from 'node:fs';
import * as THREE from 'three';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet, type PaquetZone } from '../src/zones/paquet';
import { estPres, monterMobilier, PLAFOND, reserveNeuve, servir, surplus, type Lots, type Mobilier } from '../src/zones/mobilier';
import { niveauModele } from '../src/zones/inst';
import { platanePres, SOMMETS_PLATANE } from '../src/zones/mobilier-modeles';

const fin = <T,>(g: Generator<void, T, void>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
/** Lieux sans pièce au dessin commun (docs/lieux/moteur.md, « Mobilier commun ») ; tout autre, présent ou futur, doit en remplacer. */
const SANS = ['tuileries', 'carrousel', 'louvre', 'carree', 'rivoli', 'rohan', 'lazare', 'invalides', 'cardinet'];
interface Lieu { /** triangles de sol en plus autour des bouches de métro */ tremies: number; p: PaquetZone; mob: Mobilier | null; cachees: Set<string>; index: THREE.BufferAttribute[]; avant: ArrayLike<number>[]; pos: ArrayLike<number>[] }
const L = new Map<string, Lieu>(), J = { x: 0, y: 0 };
beforeAll(async () => {
  for (const cat of ZONES) {
    const p = lirePaquet(await decompresser(deBase64(fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'))), cat);
    const cuits = p.mailles.filter(m => m.mat === 'vcFlat' && !m.modele && !m.annexe).map(m => { const g = new THREE.BufferGeometry(); for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return { g, fixe: m.idx.length }; });
    const sols = p.mailles.filter(m => !m.modele && /^(.+-)?sol$/.test(m.nom)).map(m => { const g = new THREE.BufferGeometry(); for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return g; }), faces = () => sols.reduce((n, g) => n + g.index!.count / 3, 0), f0 = faces();
    const cachees = new Set<string>(), niv: Record<number, Uint8Array> = {}, pl = p.mailles.find(m => m.modele && m.nom === 'platane');
    // les platanes détaillés du jeu : à moins de 11 m, et jusqu'à 13 m par la marge (inst.ts)
    const lots: Lots = { cacher: (l, i, oui) => { if (oui) cachees.add(`${l} ${i}`); else cachees.delete(`${l} ${i}`); }, ranger: () => {}, proches: l => { const a = p.inst[l].poses, v = niv[l] ??= new Uint8Array(a.length / 5).fill(1); let n = 0; for (let i = 0; i < v.length; i++) if (!(v[i] = niveauModele(Math.hypot(a[i * 5] - J.x, -a[i * 5 + 2] - J.y), v[i], [11]))) n++; return n; } };
    const mob = fin(monterMobilier(p, cuits, sols, lots, pl ? platanePres(pl.att.position.a).index.length / 3 - pl.tri : 0));
    L.set(cat.nom, { tremies: faces() - f0, p, cachees, index: cuits.map(c => c.g.index!), avant: cuits.map(c => c.g.index!.array.slice()), pos: cuits.map(c => c.g.attributes.position.array), mob });
  }
}, 120000);

test('chaque lieu de la bibliothèque remplace des pièces, tous ses potelets et tous ses feux, et aucune grille ne va dans un jardin', () => {
  const table: Record<string, string> = {};
  for (const [nom, { p, mob }] of L) {
    if (SANS.includes(nom)) { expect(mob, nom).toBeNull(); continue; }
    const n: Record<string, [number, number]> = {}, plus = (g: string, k: 0 | 1, v = 1) => { (n[g] ??= [0, 0])[k] += v; };
    for (const q of mob?.pieces ?? []) plus(q.genre, 0);
    // ce que le lieu déclare : lignes de vie, copies, feux et arbres (solides)
    const vues = new Set<string>(), S = p.sim.solides, decl = (g: string, x: number, y: number) => { const c = `${g} ${x.toFixed(1)} ${y.toFixed(1)}`; if (vues.has(c)) return; vues.add(c); if (!(mob?.pieces ?? []).some(q => (q.genre === g || (g === 'reverbere' && (q.genre === 'mat' || q.genre === 'candelabre'))) && Math.hypot(q.x - x, q.y - y) < 0.12)) plus(g, 1); };
    for (const [g, x, y] of p.vie.mobilier as [string, number, number][]) if (['borne', 'potelet', 'reverbere', 'kiosque', 'corbeille'].includes(g)) decl(g, x, y);
    for (const s of S) if (s.tag === 'zone-feu') decl('feu', s.x, s.y); else if (s.tag === 'zone-arbre') decl('grille', s.x, s.y); else if (s.tag === 'zone-borne' && s.z === 1.1 && S.some(q => q.z === 3 && Math.abs(Math.hypot(q.x - s.x, q.y - s.y) - 2.462) < 0.02)) decl('metro', s.x, s.y);
    p.inst.forEach(d => { if (['potelet', 'borne', 'corbeille', 'reverbere'].includes(d.modele)) for (let i = 0; i < d.poses.length; i += 5) decl(d.modele, d.poses[i], -d.poses[i + 2]); });
    table[nom] = Object.entries(n).sort().map(([g, [a, b]]) => `${g} ${a}${b ? '/' + b : ''}`).join(', ');
    expect(mob?.pieces.length ?? 0, nom).toBeGreaterThan(0);
  }
  // « genre remplacées/simples », lu avec `--silent=false`
  console.log(JSON.stringify(table, null, 1));
  // les potelets et les feux du jeu ont tous l'un des dessins communs : un paquet qui en change laisserait les siens simples
  for (const nom in table) expect(table[nom], nom).not.toMatch(/(potelet|feu) \d+\//);
  // une grille va sous les arbres de trottoir, pas dans les jardins ni sur l'enrobé des Boulevards, qui ont leur propre pied d'arbre
  for (const nom of ['tronchet', 'capucines', 'montmartre', 'colonnade']) expect(table[nom], nom).toMatch(/grille 0\//);
  expect(Number(/grille (\d+)/.exec(table.champs)![1])).toBeLessThan(40); expect(Number(/grille (\d+)/.exec(table.notredame)![1])).toBeLessThan(20);
});
test('sur tous les trottoirs du jeu, tous lieux ouverts, le plafond tient et aucune pièce ne se dessine deux fois', () => {
  const M = new THREE.MeshBasicMaterial(), r = reserveNeuve(M, M), mobs = [...L.values()].flatMap(l => (l.mob ? [l.mob] : [])), pire: Record<string, number> = {}; let bornees = 0, points = 0, som = 0, tri = 0, places = 0;
  for (const [nom, { p }] of L) for (const t of p.sim.trottoirs) for (let k = 1; k < t.length; k++) {
    const [a, b] = [t[k - 1], t[k]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), N = Math.max(1, Math.ceil(d / 3));
    for (let i = 0; i < N; i++) {
      J.x = a[0] + (b[0] - a[0]) * i / N; J.y = a[1] + (b[1] - a[1]) * i / N; servir(r, mobs, J.x, J.y); points++;
      const plus = r.dedans.reduce((n, e) => n + surplus(e.q), 0) + mobs.reduce((n, m) => n + m.arbres(), 0); pire[nom] = Math.max(pire[nom] ?? 0, plus);
      let dehors = false; for (const m of mobs) for (const q of m.pieces) if (!q.pres && estPres(Math.hypot(q.x - J.x, q.y - J.y), false, q.genre)) dehors = true; if (dehors) bornees++;
      // la première refusée l'est par le plafond, pas faute d'un trou dans la réserve (une pièce servie compte 3 m plus proche)
      if (dehors) {
        // une pièce chassée perd ses 3 m d'avance : le compte se pose en quelques passages
        for (let n = 0; n < 4; n++) { r.x = 1e9; servir(r, mobs, J.x, J.y); }
        const d = (q: { x: number; y: number }) => Math.hypot(q.x - J.x, q.y - J.y), [q = null] = mobs.flatMap(m => m.pieces.filter(q => !q.pres && estPres(d(q), false, q.genre))).sort((a, b) => d(a) - d(b));
        if (q && r.dedans.reduce((n, e) => n + (d(e.q) - 3 < d(q) + 1e-6 ? surplus(e.q) : 0), surplus(q)) + mobs.reduce((n, m) => n + m.arbres(), 0) <= PLAFOND) places++;
      }
      for (const k of [0, 1]) { const l = r.dedans.filter(e => e.n[k]).sort((a, b) => a.o[k] - b.o[k]); l.forEach((e, i) => { if (i && l[i - 1].o[k] + l[i - 1].n[k] > e.o[k]) throw new Error(`deux pièces au même endroit de la réserve, ${nom}`); }); }
      som = Math.max(som, r.dedans.reduce((n, e) => n + e.n[0], 0)); tri = Math.max(tri, r.mailles[0].geometry.drawRange.count / 3);
    }
  }
  console.log('points', points, 'bornés', bornees, 'sommets', som, 'triangles', tri, JSON.stringify(pire));
  // loin de tout, chaque lieu est rendu tel qu'il était : index cuits et copies
  J.x = J.y = 1e5; servir(r, mobs, J.x, J.y); expect(r.dedans.length).toBe(0); expect(r.mailles.some(o => o.visible)).toBe(false);
  for (const [nom, l] of L) { expect(l.cachees.size, nom).toBe(0); l.index.forEach((a, k) => expect(a.array, nom).toEqual(l.avant[k])); }
  expect(points).toBeGreaterThan(3000); expect(places).toBe(0);
  // toutes les copies échangées sont debout, à l'échelle 1 : le modèle détaillé n'a pas d'échelle
  for (const [nom, { p, mob }] of L) for (const q of mob?.pieces ?? []) if (q.lot) { const a = p.inst[q.lot[0]].poses, k = q.lot[1] * 5; expect([a[k + 1], a[k + 4]], nom).toEqual([0, 1]); }
  for (const nom in pire) expect(pire[nom], nom).toBeLessThanOrEqual(PLAFOND);
  // les trémies découpent le sol, dessiné entier dès que le lieu est ouvert : avec celles d'un lieu, de son parent et de ses enfants, 10 000 triangles au plus
  const tot = ZONES.map(z => ZONES.filter(v => v === z || v.nom === z.parent || v.parent === z.nom).reduce((n, v) => n + L.get(v.nom)!.tremies, 0));
  console.log('trémies au pire', Math.max(...tot)); expect(Math.max(...tot)).toBeGreaterThan(300); expect(PLAFOND + Math.max(...tot)).toBeLessThanOrEqual(10000);
});
test('les bras d’un candélabre et la crosse d’un mât détaillés suivent ceux de la pièce cuite', () => {
  let n = 0;
  for (const [nom, l] of L) for (const q of l.mob?.pieces ?? []) if (!q.lot && (q.genre === 'candelabre' || q.genre === 'mat')) {
    // le sommet cuit le plus loin du pied, au-dessus de 3,5 m
    let d = 0, dx = 0, dy = 0; q.tris.forEach(([m, i]) => { for (let c = 0; c < 3; c++) { const v = l.avant[m][i + c] * 3, P = l.pos[m], x = P[v] - q.x, y = -P[v + 2] - q.y; if (P[v + 1] > 3.5 && Math.hypot(x, y) > d) { d = Math.hypot(x, y); dx = x; dy = y; } } });
    const k = (dx * Math.cos(q.cap) + dy * Math.sin(q.cap)) / d; expect(q.genre === 'mat' ? k : Math.abs(k), `${nom} ${q.genre} ${q.x} ${q.y}`).toBeGreaterThan(0.95); n++;
  }
  expect(n).toBeGreaterThan(300);
});
test('le platane et l’atlas de feuilles échangés sont les mêmes partout où ils le sont', () => {
  const atlas = new Set<string>(), boite = (a: ArrayLike<number>) => [0, 1, 2].map(c => Math.max(...Array.from(a).filter((_, i) => i % 3 === c)));
  for (const [nom, { p }] of L) {
    const f = p.tex.find(t => t.nom === 'feuilles'), m = p.mailles.find(m => m.modele && m.nom === 'platane');
    if (f?.l === 512 && f.h === 256) atlas.add(Array.from(f.data.subarray(0, 4000)).join() + f.data.length);
    if (m && m.att.position.a.length === 3 * SOMMETS_PLATANE) { const q = platanePres(m.att.position.a); boite(m.att.position.a).forEach((v, c) => expect(Math.abs(v - boite(q.position)[c]), nom).toBeLessThan(0.15)); }
  }
  expect(atlas.size).toBe(1);
});
test('là où le plafond coupe, un joueur qui piétine de 0,4 m ne fait plus rien changer', () => {
  const M = new THREE.MeshBasicMaterial(), r = reserveNeuve(M, M), mobs = [...L.values()].flatMap(l => (l.mob ? [l.mob] : [])); let coupes = 0;
  const attend = (x: number, y: number) => mobs.flatMap(m => m.pieces.filter(q => !q.pres && estPres(Math.hypot(q.x - x, q.y - y), false, q.genre)));
  for (const nom of ['opera', 'amsterdam', 'fayette', 'notredame', 'maubeuge3', 'elysees']) for (const t of L.get(nom)!.p.sim.trottoirs) for (let k = 1; k < t.length; k++) for (let u = 0; u < 1; u += 0.05) {
    const x = J.x = t[k - 1][0] + (t[k][0] - t[k - 1][0]) * u, y = J.y = t[k - 1][1] + (t[k][1] - t[k - 1][1]) * u;
    servir(r, mobs, x, y); if (!attend(x, y).length) continue; coupes++;
    for (let n = 0; n < 4; n++) for (const d of [0.4, 0, -0.4, 0]) { J.x = x + d; servir(r, mobs, J.x, y); }
    // (un échange peut en entraîner un autre : quatre allers-retours pour se poser)
    const avant = new Set(r.dedans.map(e => e.q));
    for (const d of [0.4, 0, -0.4, 0, 0.4]) { J.x = x + d; servir(r, mobs, J.x, y); expect(new Set(r.dedans.map(e => e.q))).toEqual(avant); }
    // les servies sont les plus proches, à la marge près
    const loin = Math.max(...[...avant].map(q => Math.hypot(q.x - x, q.y - y))); for (const q of attend(x, y)) expect(Math.hypot(q.x - x, q.y - y)).toBeGreaterThan(loin - 4);
  }
  expect(coupes).toBeGreaterThan(5);
});
