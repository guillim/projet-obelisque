// T1111 : mobilier commun (src/zones/mobilier.ts) sur les paquets de tous les lieux : ce qui est remplacé, ce qui reste simple, le plafond de triangles.
import { expect } from 'vitest';
// @ts-expect-error : pas de types de Node dans ce projet
import fs from 'node:fs';
import * as THREE from 'three';
import { nomPaquet, ZONES } from '@shared/zones';
import { deBase64, decompresser, lirePaquet, type PaquetZone } from '../src/zones/paquet';
import { decouper } from '../src/zones/annexes';
import { LOIN, monterMobilier, PLAFOND, REPOS, reserveNeuve, SEUIL, servir, surplus, type Lots, type Mobilier } from '../src/zones/mobilier';
import { couper, relever, repere } from '../src/zones/travees';
import { niveauModele } from '../src/zones/inst';
import { aire, platanePres, SOMMETS_PLATANE } from '../src/zones/mobilier-modeles';
import { tranches } from './tranches';

// T1203 : 2 fichiers (`t1111-mobilier-partout-1` à `t1111-mobilier-partout-2.test.ts`) se partagent ces essais dans l'ordre d'écriture, coupés avant les rangs
// de COUPES (durées mesurées) : aucun fichier ne retient à lui seul une machine de GitHub. Chaque morceau garde ses blocs et ses crochets.
const PARTS = 2, COUPES = [5];
const T = tranches(PARTS, COUPES), { beforeAll, test } = T;
/** Le morceau `part` : `essais(k)` pour chaque k de 0 à PARTS - 1, un par fichier. */
export const essais = (part: number) => T.jouer(part);

const fin = <T,>(g: Generator<void, T, void>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
/** Lieux sans pièce au dessin commun (docs/lieux/moteur.md, « Mobilier commun ») ; tout autre, présent ou futur, doit en remplacer. */
// `butte` (T1249) : lampes et bancs de jardin en copies, comme aux Tuileries, un autre dessin que celui de la bibliothèque ; ni potelet, ni corbeille, ni feu,
// ni kiosque, ni métro ; ses arbres sont dans l'herbe, le sable ou les pavés, donc sans grille (vérifié dans `t1249-mobilier.test.ts`)
const SANS = ['tuileries', 'carrousel', 'louvre', 'carree', 'rivoli', 'rohan', 'lazare', 'cardinet', 'butte'];
interface Lieu { /** aire, par matériau `vcFlat`, avant et après la coupe des lisses, et la plus longue étape (triangles neufs) */ coupe: [number, number]; /** triangles de sol en plus autour des bouches de métro */ tremies: number; p: PaquetZone; mob: Mobilier | null; cachees: Set<string>; index: THREE.BufferAttribute[]; avant: ArrayLike<number>[]; pos: ArrayLike<number>[] }
const L = new Map<string, Lieu>(), J = { x: 0, y: 0 };
beforeAll(async () => {
  for (const cat of ZONES) {
    const p = lirePaquet(await decompresser(deBase64(fs.readFileSync(new URL(`../public/zones/${nomPaquet(cat)}`, import.meta.url), 'utf8'))), cat), etendue = () => p.mailles.reduce((s, m) => { if (m.mat !== 'vcFlat') return s; const P = new THREE.BufferAttribute(m.att.position.a, 3); for (let i = 0; i < m.idx.length; i += 3) s += aire(P, m.idx, i); return s; }, 0), coupe = [etendue(), 0] as [number, number];
    fin(relever(p)); coupe[1] = etendue();
    const cuits = p.mailles.filter(m => m.mat === 'vcFlat' && !m.modele && !m.annexe).map(m => { const g = new THREE.BufferGeometry(); for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return { g, fixe: m.coupes ? decouper(m, i => i).tete.length : m.idx.length }; });
    const sols = p.mailles.filter(m => !m.modele && /^(.+-)?sol$/.test(m.nom)).map(m => { const g = new THREE.BufferGeometry(); for (const k in m.att) g.setAttribute(k, new THREE.BufferAttribute(m.att[k].a, m.att[k].t)); g.setIndex(new THREE.BufferAttribute(m.idx.slice(), 1)); return g; }), faces = () => sols.reduce((n, g) => n + g.index!.count / 3, 0), f0 = faces();
    const cachees = new Set<string>(), niv: Record<number, Uint8Array> = {}, pl = p.mailles.find(m => m.modele && m.nom === 'platane');
    // les platanes détaillés du jeu : jusqu'au premier niveau du lot (11 m, 32 m à `champs`), et 2 m de plus par la marge (inst.ts)
    const lots: Lots = { cacher: (l, i, oui) => { if (oui) cachees.add(`${l} ${i}`); else cachees.delete(`${l} ${i}`); }, ranger: () => {}, proches: l => { const a = p.inst[l].poses, v = niv[l] ??= new Uint8Array(a.length / 5).fill(1); let n = 0; for (let i = 0; i < v.length; i++) if (!(v[i] = niveauModele(Math.hypot(a[i * 5] - J.x, -a[i * 5 + 2] - J.y), v[i], [p.inst[l].niveaux[0]?.[1] ?? 1e9]))) n++; return n; } };
    const mob = fin(monterMobilier(p, cuits, sols, lots, pl ? platanePres(pl.att.position.a).index.length / 3 - pl.tri : 0));
    L.set(cat.nom, { coupe, tremies: faces() - f0, p, cachees, index: cuits.map(c => c.g.index!), avant: cuits.map(c => c.g.index!.array.slice()), pos: cuits.map(c => c.g.attributes.position.array), mob });
  }
}, 120000);

/** Ce qui peut être ouvert avec un lieu : lui, son parent, ses enfants. */
const famille = (z: (typeof ZONES)[number]) => ZONES.filter(o => o === z || o.nom === z.parent || o.parent === z.nom).map(o => L.get(o.nom)!);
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
  // (à `pontneuf`, deux copies ne se dessinent plus, dans la trémie du métro ; à `pepiniere`, `mathurins` et `vignon`, huit potelets sont dans un bout qu'une annexe retire)
  const simples = Object.fromEntries(Object.entries(table).flatMap(([nom, s]) => { const m = /(potelet|feu) \d+\/\d+/.exec(s); return m ? [[nom, m[0]]] : []; }));
  expect(simples).toEqual({ pontneuf: 'potelet 431/2', pepiniere: 'potelet 283/1', mathurins: 'potelet 94/3', vignon: 'potelet 50/4' });
  // une grille va sous les arbres de trottoir, pas dans les jardins ni sur l'enrobé des Boulevards, qui ont leur propre pied d'arbre
  for (const nom of ['tronchet', 'capucines', 'montmartre', 'colonnade']) expect(table[nom], nom).toMatch(/grille 0\//);
  expect(Number(/grille (\d+)/.exec(table.champs)![1])).toBeLessThan(40); expect(Number(/grille (\d+)/.exec(table.notredame)![1])).toBeLessThan(20);
});
test('les trémies tiennent dans les 1 000 triangles laissés sous les 10 000, et les copies échangées sont debout', () => {
  // le sol découpé est dessiné entier dès que le lieu est ouvert : un lieu, son parent et ses enfants
  const tot = ZONES.map(z => famille(z).reduce((n, v) => n + v.tremies, 0));
  expect(Math.max(...tot)).toBeGreaterThan(300); expect(PLAFOND + Math.max(...tot)).toBeLessThanOrEqual(10000);
  // le modèle détaillé n'a ni hauteur de pose ni échelle
  for (const [nom, { p, mob }] of L) for (const q of mob?.pieces ?? []) if (q.lot) { const a = p.inst[q.lot[0]].poses, k = q.lot[1] * 5; expect([a[k + 1], a[k + 4]], nom).toEqual([0, 1]); }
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
/** Marche le long de tous les trottoirs, chaque lieu ouvert avec sa famille : pièces sorties puis rentrées (ou l'inverse) en moins de 3 m de marche, et
 *  distance de la plus proche restée simple, par genre. Relecture du 30 déc. : 145 retours au pas de 0,31 m, une borne simple à 9,5 m, un kiosque à 11,2 m.
 *  Là où tout tient de loin sous le plafond, un point tous les 3 m suffit. */
const marcher = (pas: number) => {
  const M = new THREE.MeshBasicMaterial(), simple: Record<string, [number, string]> = {}; let retours = 0, eclairs = 0, metres = 0, points = 0, coupes = 0, deborde = 0, places = 0, sommets = 0;
  for (const z of ZONES) {
    const mobs = famille(z).flatMap(o => o.mob ?? []), r = reserveNeuve(M, M), dist = (q: { x: number; y: number }) => Math.hypot(q.x - J.x, q.y - J.y); if (!mobs.length) continue;
    const pieces = mobs.flatMap(m => m.pieces), arbres = () => mobs.reduce((n, m) => n + m.arbres(), 0);
    for (const t of L.get(z.nom)!.p.sim.trottoirs) {
      const bouge = new Map<object, number>(); let odo = 0, calme = 0; J.x = 1e6;
      for (let k = 1; k < t.length; k++) {
        const [a, b] = [t[k - 1], t[k]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), N = Math.max(1, Math.floor(d / pas));
        for (let i = 0; i < N; i++) {
          const x = a[0] + (b[0] - a[0]) * i / N, y = a[1] + (b[1] - a[1]) * i / N, saut = Math.hypot(x - J.x, y - J.y); if (saut < 1e5) { odo += saut; metres += saut; calme -= saut; }
          J.x = x; J.y = y; if (calme > 0) continue;
          // tout ce qui peut entrer d'ici à 3 m, et quatre platanes de plus : sous le plafond, rien ne sera coupé
          if (pieces.reduce((n, q) => n + (dist(q) < (LOIN[q.genre] ?? SEUIL) + 5 ? surplus(q) : 0), arbres() + 1500) < PLAFOND) calme = 3;
          const avant = r.dedans.map(e => e.q); servir(r, mobs, J.x, J.y); points++;
          const apres = r.dedans.map(e => e.q), change = (q: object, compte: () => void) => { if (odo - (bouge.get(q) ?? -9) < 3) compte(); bouge.set(q, odo); };
          for (const q of avant) if (!q.pres) change(q, () => eclairs++);
          for (const q of apres) if (!avant.includes(q)) change(q, () => retours++);
          const reste = PLAFOND - apres.reduce((n, q) => n + surplus(q), 0) - arbres(); if (reste < 0) deborde++;
          sommets = Math.max(sommets, r.dedans.reduce((n, e) => n + e.n[0], 0));
          for (const k of [0, 1]) { const l = r.dedans.filter(e => e.n[k]).sort((a, b) => a.o[k] - b.o[k]); if (l.some((e, i) => i && l[i - 1].o[k] + l[i - 1].n[k] > e.o[k])) throw new Error(`deux pièces au même endroit de la réserve, ${z.nom}`); }
          let coupe = false;
          for (const q of pieces) if (!q.pres && dist(q) < (LOIN[q.genre] ?? SEUIL) - 1.5) {
            coupe = true;
            // simple par le plafond ou son repos, jamais faute d'un trou dans la réserve
            if (q.bx !== q.bx && surplus(q) <= reste && Math.hypot(q.x - r.x, q.y - r.y) < (LOIN[q.genre] ?? SEUIL) - 1.5) places++;
            // les premiers mètres suivent un saut d'un trottoir à l'autre : tout y vient d'entrer et rien ne cède encore
            if (dist({ x: t[0][0], y: t[0][1] }) > REPOS && dist(q) < (simple[q.genre]?.[0] ?? 1e9)) simple[q.genre] = [dist(q), `${z.nom} (${q.x.toFixed(1)} ; ${q.y.toFixed(1)}), joueur (${J.x.toFixed(1)} ; ${J.y.toFixed(1)})`];
          }
          if (coupe) coupes++;
        }
      }
    }
    // loin de tout, chaque lieu est rendu tel qu'il était : index cuits et copies
    J.x = J.y = 1e5; servir(r, mobs, J.x, J.y); expect(r.dedans.length).toBe(0); expect(r.mailles.map(o => o.geometry.drawRange.count)).toEqual([0, 0]);
  }
  for (const [nom, l] of L) { expect(l.cachees.size, nom).toBe(nom === 'pontneuf' ? 2 : 0); l.index.forEach((a, k) => expect(a.array, nom).toEqual(l.avant[k])); }
  console.log('pas', pas, 'mètres', Math.round(metres), 'points', points, 'coupés', coupes, 'retours', retours, 'éclairs', eclairs, 'sommets', sommets, JSON.stringify(simple));
  return { retours, eclairs, metres, coupes, deborde, places, simple };
};
test.each([0.31, 0.56])('au pas de %s m sur tous les trottoirs, le plafond tient, rien ne clignote et rien de proche ne reste simple', pas => {
  const m = marcher(pas); expect(m.metres).toBeGreaterThan(100000); expect(m.coupes).toBeGreaterThan(500);
  expect([m.retours, m.eclairs, m.deborde, m.places]).toEqual([0, 0, 0, 0]);
  // une grosse pièce proche passe avant de petites lointaines : kiosques, bouches et grilles, vus de plus loin, cèdent plus tôt
  for (const g in m.simple) expect(m.simple[g][0], `${g} ${m.simple[g][1]}`).toBeGreaterThan(g in LOIN ? 18 : 13);
}, 200000);
/** T1170 : travées trouvées et remplacées, par lieu ; une travée d'un autre dessin, ou que le paquet a rognée contre un mur, reste simple. */
test('barrières de trottoir, bornes à lisse et lanternes : combien par lieu, et leurs lisses coupées ne perdent rien', () => {
  const T: Record<string, string> = {};
  for (const [nom, { p, mob, coupe }] of L) {
    expect(coupe[1] / coupe[0], nom).toBeCloseTo(1, 5);
    for (const g of ['travee', 'chaine']) { const n = p.rangs!.filter(r => r.genre === g).length, a = (mob?.pieces ?? []).filter(q => q.genre === g).length; if (a) T[`${nom} ${g}`] = `${a}/${n}`; }
    const l = (mob?.pieces ?? []).filter(q => q.genre === 'lanterne').length; if (l) T[`${nom} lanterne`] = `${l}`;
  }
  expect(T).toEqual({ 'haussmann travee': '92/92', 'augustin travee': '138/148', 'opera travee': '52/52', 'vendome travee': '33/33', 'mathurins travee': '25/75', 'maubeuge4 travee': '20/20', 'capucines travee': '68/68',
    'monceau travee': '80/86', 'courcelles travee': '44/46', 'ternes travee': '107/186', 'wagram travee': '75/85', 'villiers travee': '107/107', 'montmartre travee': '45/58', 'batignolles travee': '82/85', 'invalides travee': '87/101', 'garnier chaine': '131/142', 'garnier lanterne': '134' });
});
test('de près, chaque poteau d’une rangée est dessiné une fois, simple ou détaillé', () => {
  const M = new THREE.MeshBasicMaterial(); let vus = 0;
  for (const nom of ['haussmann', 'garnier']) {
    const l = L.get(nom)!, r = reserveNeuve(M, M), Q = l.mob!.pieces.filter(q => q.long);
    for (let n = 0; n < Q.length; n += 9) {
      // à cheval sur le seuil : le joueur est à 20 m d'une travée, le long d'elle
      const o = Q[n]; J.x = o.x + 20 * Math.cos(o.cap); J.y = o.y + 20 * Math.sin(o.cap); servir(r, [l.mob!], J.x, J.y);
      // un triangle encore dessiné, cuit ou de la réserve, dont les sommets sont tous à moins de 12 cm de (x, y), entre ces hauteurs
      const vu = (x: number, y: number, dessus: number) => { const f = (P: ArrayLike<number>, I: ArrayLike<number>, fin: number, bas: number, haut: number) => { let n = 0; for (let i = 0; i < fin; i += 3) { if (I[i] === I[i + 1]) continue; let ok = true; for (let c = 0; c < 3 && ok; c++) { const v = I[i + c] * 3; ok = Math.abs(P[v] - x) < 0.12 && Math.abs(-P[v + 2] - y) < 0.12 && P[v + 1] > bas && P[v + 1] < haut; } if (ok) n++; } return n; };
        const g = r.mailles[0].geometry; return [l.index.reduce((n, a, k) => n + f(l.pos[k], a.array, a.count, dessus - 0.004, dessus + 0.004), 0) > 0, f(g.attributes.position.array, g.index!.array, g.drawRange.count, -0.01, 1.2) > 0]; };
      for (const q of Q.filter(q => Math.hypot(q.x - o.x, q.y - o.y) < 12)) for (const s of q.fin ? [-1, 1] : [-1]) {
        // le dessus cuit du poteau ou le poteau détaillé, jamais les deux ni aucun
        const x = q.x + s * q.long! / 2 * Math.cos(q.cap), y = q.y + s * q.long! / 2 * Math.sin(q.cap);
        const [cuit, neuf] = vu(x, y, q.genre === 'travee' ? 1.05 : 0.9); expect([cuit, neuf], `${nom} ${q.genre} ${x.toFixed(1)} ${y.toFixed(1)}`).toEqual([!q.pres, q.pres]); vus++;
      }
    }
    J.x = J.y = 1e5; servir(r, [l.mob!], J.x, J.y);
  }
  expect(vus).toBeGreaterThan(100);
});
/** Ce qu'un triangle cuit (sommets [le long, en travers, haut] dans le repère d'une travée) couvre entre `u0` et `u1`, à hauteur de lisses : sa longueur. */
const couvre = (V: number[][], u0: number, u1: number) => { let r = V; for (const f of [(s: number[]) => s[0] - u0, (s: number[]) => u1 - s[0], (s: number[]) => 0.05 - s[1], (s: number[]) => s[1] + 0.05, (s: number[]) => s[2] - 0.2, (s: number[]) => 1.02 - s[2]]) if (r.length) r = couper([], r, f); const U = r.map(s => s[0]); return r.length > 2 ? Math.max(...U) - Math.min(...U) : 0; };
test('aucune barrière cuite ne reste dans une travée détaillée, et une rangée est entière, détaillée ou simple', () => {
  const restes: string[] = [], melees: string[] = [], doubles: string[] = []; let vues = 0;
  for (const [nom, l] of L) {
    const Q = (l.mob?.pieces ?? []).filter(q => q.long), pris = new Set(l.mob?.pieces.flatMap(q => q.tris.map(([m, i]) => `${m} ${i}`)));
    if (!Q.length) continue;
    // les triangles cuits que rien ne remplace, bouts d'annexe compris, à hauteur de barrière
    const T: { V: number[][]; x: number; y: number; r: number }[] = [];
    l.avant.forEach((I, m) => { const P = l.pos[m]; for (let i = 0; i < I.length; i += 3) { const V = [0, 1, 2].map(c => { const v = I[i + c] * 3; return [P[v], -P[v + 2], P[v + 1]]; }); if (I[i] === I[i + 1] || pris.has(`${m} ${i}`) || V.every(s => s[2] < 0.2) || V.every(s => s[2] > 1.02)) continue; const x = (V[0][0] + V[1][0] + V[2][0]) / 3, y = (V[0][1] + V[1][1] + V[2][1]) / 3; T.push({ V, x, y, r: Math.max(...V.map(s => Math.hypot(s[0] - x, s[1] - y))) }); } });
    for (const q of Q) {
      const h = q.long! / 2, ici = `${nom} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`; vues++;
      const pres = T.filter(t => Math.hypot(t.x - q.x, t.y - q.y) < h + 1 + t.r).map(t => t.V.map(([x, y, z]) => [...repere(q, { x, y }, q.cap), z])).filter(V => V.every(s => Math.abs(s[1]) < 0.06 && (q.genre === 'chaine' ? [0.675] : [0.255, 0.955]).some(h => Math.abs(s[2] - h) < 0.045)));
      if (pres.some(V => couvre(V, 0.07 - h, h - 0.07) > 0.25)) restes.push(ici);
      // ni une autre travée détaillée dessus, la même ligne à moins de 10 cm
      if (Q.some(o => { const [u, v] = repere(q, o, q.cap); return o !== q && Math.abs(v) < 0.1 && Math.abs(u) < (q.long! + o.long!) / 2 - 0.2; })) doubles.push(ici);
      // de part et d'autre, une lisse cuite qui continue la sienne
      if (pres.some(V => [[-h - 0.6, -h - 0.1], [h + 0.1, h + 0.6]].some(([a, b]) => couvre(V, a, b) > 0.4))) melees.push(ici);
    }
  }
  expect(vues).toBeGreaterThan(500); expect(restes).toEqual([]); expect(doubles).toEqual([]); expect(melees).toEqual([]);
});
test('un triangle cuit n’est qu’à une pièce', () => {
  for (const [nom, { mob }] of L) { const t = (mob?.pieces ?? []).flatMap(q => q.tris.map(([m, i]) => `${m} ${i}`)); expect(new Set(t).size, nom).toBe(t.length); }
});
test('aucun pied sur une grille d’arbre', () => {
  for (const [nom, { p, mob }] of L) for (const q of mob?.pieces ?? []) if (q.genre === 'grille') for (const o of mob!.pieces) if (o.long) { const [u, v] = repere(o, q, o.cap); expect(Math.max(Math.abs(u) - o.long / 2, Math.abs(v)), `${nom} ${o.genre} ${o.x} ${o.y}`).toBeGreaterThan(0.74); } else if (o !== q) { const dx = o.x - q.x, dy = o.y - q.y, c = Math.cos(q.cap), s = Math.sin(q.cap); expect(Math.max(Math.abs(dx * c + dy * s), Math.abs(dy * c - dx * s)), `${nom} ${p.nom} ${o.genre} ${o.x} ${o.y}`).toBeGreaterThan(0.74); }
});
test('un lieu qui en remplace un autre est servi sans que le joueur bouge', () => {
  const M = new THREE.MeshBasicMaterial(), r = reserveNeuve(M, M), a = L.get('madeleine')!.mob!, b = L.get('notredame')!.mob!, q = b.pieces[0];
  J.x = q.x; J.y = q.y; servir(r, [a], q.x, q.y); expect(r.dedans.length).toBe(0); servir(r, [b], q.x, q.y); expect(r.dedans.some(e => e.q === q)).toBe(true);
  J.x = J.y = 1e5; servir(r, [b], 1e5, 1e5); expect(REPOS).toBeGreaterThan(3);
});
