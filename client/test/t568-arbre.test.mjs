// T568 : « L'Arbre des voyelles », le grand arbre de bronze couché des Tuileries (docs/lieux/tuileries.md). Le vrai paquet, lu sur le disque ;
// chaque arrêt a son témoin, le même jardin sans les solides de l'arbre. Tout échoue si `ARBRE_VOYELLES` vaut None à la construction.
import { afterEach, beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import { nomPaquet, ZONES } from '@shared/zones';
import { fermerZone, GRILLE, ouvrirZone, staticGap, stepClosures } from '@shared/world';
import { DEFAULT_WALKER, makeWalker, stepWalker, WALKER_R } from '@shared/walker';
import { AUCUN, GRIMPER, makeGrimpe, stepEscalade } from '@shared/escalade';
import { makeBody } from '@shared/peds';
import { deBase64, decompresser, lirePaquet } from '../src/zones/paquet';

const DT = 1 / 60, CAT = ZONES.find(z => z.nom === 'tuileries'), lire = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const deLArbre = s => s.tag === 'zone-bronze' || s.tag === 'bloc';
let paquet, lot, dur;
/** Points d'un niveau du modèle, dans le plan de la place : [x, y, hauteur]. */
const points = nom => { const a = paquet.mailles.find(m => m.nom === nom).att.position.a, [px, , pz, , e] = lot.poses, r = []; for (let i = 0; i < a.length; i += 3) r.push([px + a[i] * e, -pz - a[i + 2] * e, a[i + 1] * e]); return r; };
beforeAll(async () => { const t = lire(`../public/zones/${nomPaquet(CAT)}`); paquet = lirePaquet(await decompresser(deBase64(t)), CAT, t.length); lot = paquet.inst.find(i => i.modele === 'arbre-voyelles'); dur = paquet.sim.solides.filter(deLArbre); });
const pas = s => { for (let i = 0; i < s / DT; i++) stepClosures([], DT); };
const ouvrir = (sans = false) => { ouvrirZone(sans ? { ...paquet.sim, solides: paquet.sim.solides.filter(s => !deLArbre(s)) } : paquet.sim, -1); pas(1.5); };
const fermer = () => { fermerZone(CAT.nom, -1); GRILLE.min = 0; pas(2); };
afterEach(fermer);
function va(x, y, dx, dy, s) { const w = makeWalker(x, y, Math.atan2(dy, dx)); for (let i = 0; i < s * 60; i++) stepWalker(w, dx, dy, DEFAULT_WALKER, [], DT); return w; }

it('couché à sa place : souche de racines en l\'air à l\'ouest, tronc de niveau au-dessus de l\'herbe, branches qui retombent au sol', () => {
  expect(lot, 'l\'arbre est dans le paquet').toBeTruthy();
  const P = points('arbre-voyelles'), souche = P.filter(p => p[0] < 443.6);
  expect(Math.max(...souche.map(p => p[2]))).toBeGreaterThan(3.4); expect(Math.min(...souche.map(p => p[2]))).toBeLessThan(0.05);
  expect(Math.max(...souche.map(p => p[1])) - Math.min(...souche.map(p => p[1]))).toBeGreaterThan(3.8);
  const tronc = P.filter(p => p[0] > 444 && p[0] < 448.8 && Math.abs(p[1] + 93.9) < 0.7); expect(tronc.length).toBeGreaterThan(40);
  expect(Math.min(...tronc.map(p => p[2]))).toBeGreaterThan(0.9); expect(Math.max(...tronc.map(p => p[2]))).toBeLessThan(2.05);
  // les trois bouts relevés par OpenStreetMap touchent l'herbe
  for (const [x, y] of [[463.8, -92.8], [461, -97.7], [450.4, -98.7]]) expect(Math.min(...P.filter(p => Math.hypot(p[0] - x, p[1] - y) < 0.4).map(p => p[2])), `${x} ${y}`).toBeLessThan(0.1);
  expect(paquet.vie.mobilier.some(([g, x, y]) => g === 'statue' && Math.hypot(x - 453, y + 95) < 5), 'plus de figure sur socle à cette place').toBe(false);
});

it('le niveau lointain garde la silhouette : mêmes extrémités à 25 cm près, trois fois moins de triangles', () => {
  const A = points('arbre-voyelles'), B = points('arbre-voyelles-loin');
  for (const k of [0, 1, 2]) for (const f of [Math.min, Math.max]) expect(Math.abs(f(...A.map(p => p[k])) - f(...B.map(p => p[k])))).toBeLessThan(0.25);
  const tri = n => paquet.mailles.find(m => m.nom === n).tri; expect(tri('arbre-voyelles')).toBeLessThan(1800); expect(tri('arbre-voyelles-loin') * 2.5).toBeLessThan(tri('arbre-voyelles'));
  expect(lot.niveaux.map(v => v[0])).toEqual(['arbre-voyelles-loin', '']); expect(lot.poses.length).toBe(5);
  // sur le bois de la place (aucun programme de plus), avec son écorce couchée
  const m = paquet.mats.find(q => q.nom === 'z-bronze'); expect(m.base).toBe('bois-arbre'); expect(m.tex.uEcorce).toBe('ecorce-bronze');
});

it('solide : ni la souche, ni une branche ne se traversent, et on en fait le tour à pied', () => {
  expect(dur.length).toBeGreaterThan(20);
  const cas = [[438.6, -93.5, 1, 0], [457, -90, 0, -1], [448, -97.4, 1, 0]];
  const arrive = cas.map(([x, y, dx, dy]) => { ouvrir(); const a = va(x, y, dx, dy, 2.5); fermer(); ouvrir(true); const b = va(x, y, dx, dy, 2.5); fermer(); return [(a.x - x) * dx + (a.y - y) * dy, (b.x - x) * dx + (b.y - y) * dy]; });
  for (const [i, [avec, sans]] of arrive.entries()) { expect(avec, `cas ${i}`).toBeLessThan(4.2); expect(sans, `témoin ${i}`).toBeGreaterThan(5); }
  // le tour, sans sortir de la pelouse : à l'ouest, on passe entre les racines et les arceaux du bord
  ouvrir(); const tour = [[461, -101], [446, -100.3], [440.9, -97.5], [440.85, -90.5], [446, -89.5], [455, -89.5], [465, -90.5], [465.4, -95.5], [463, -98.9], [461, -101]];
  const w = makeWalker(...tour[0], 0);
  for (const [x, y] of tour.slice(1)) { for (let i = 0; i < 600 && Math.hypot(x - w.x, y - w.y) > 0.4; i++) { const d = Math.hypot(x - w.x, y - w.y); stepWalker(w, (x - w.x) / d, (y - w.y) / d, DEFAULT_WALKER, [], DT); } expect(Math.hypot(x - w.x, y - w.y), `${x} ${y}`).toBeLessThan(0.45); }
});

it('on grimpe sur le tronc, et l\'on s\'y tient sur l\'écorce dessinée', () => {
  ouvrir(); const p = makeBody(makeWalker(446, -96.2, Math.PI / 2)), g = makeGrimpe(), e = { voitures: [], cars: [], props: [], gens: [] }; let geste = 0, fini = false;
  for (let i = 0; i < 180; i++) { const avant = g.mv; if (p.lock > 0) p.lock = Math.max(0, p.lock - DT); const my = fini ? 0 : 1; if (!stepEscalade(g, p, 0, my, DEFAULT_WALKER, e, false, DT)) stepWalker(p.st, 0, my, DEFAULT_WALKER, [], DT); geste = Math.max(geste, g.mv); if (avant !== AUCUN && g.mv === AUCUN) fini = true; }
  expect(geste).toBe(GRIMPER); expect(p.fly.alt).toBeCloseTo(1.92, 2);
  const tronc = dur.find(s => s.tag === 'bloc'); expect(staticGap(tronc, p.st.x, p.st.y)).toBe(0); expect(WALKER_R).toBeGreaterThan(0);
  // l'écorce sous ses pieds, d'un bout à l'autre : le plus haut point de chaque mètre de tronc
  const P = points('arbre-voyelles').filter(q => Math.abs(q[1] + 93.9) < 0.6);
  for (let x = 444.6; x < 449; x += 1.4) expect(Math.abs(Math.max(...P.filter(q => Math.abs(q[0] - x) < 0.8).map(q => q[2])) - 1.92), `x ${x}`).toBeLessThan(0.08);
});

it('l\'artiste est crédité dans le README', () => {
  for (const f of ['../../README.md']) expect(lire(f), f).toMatch(/L['’]Arbre des voyelles.{0,40}Giuseppe Penone/);
});
