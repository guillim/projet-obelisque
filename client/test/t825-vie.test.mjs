// T825, étape « arbres et vie » d'`orfevres` : les arbres du relevé à leur place et de plusieurs silhouettes, les trois terrasses où l'on s'assoit, les bancs, et du monde sur toute la profondeur.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { pencher } from '../src/zones/inst';
import { charger, preparer } from './lieu/index.mjs';

const { cat, paquet } = await charger('orfevres'), k = preparer(cat, paquet);
const libre = (x, y) => k.g[k.G.c(x, y)] === 2;
const lot = nom => { const p = paquet.inst.find(i => i.nom === nom)?.poses ?? [], P = p.a ?? p, L = []; for (let i = 0; i < P.length; i += 5) L.push({ x: P[i], z: P[i + 1], y: -P[i + 2], h: P[i + 3], e: P[i + 4] }); return L; };
const ARBRES = paquet.inst.filter(i => i.modele === 'arbre'), arbres = ARBRES.flatMap(i => lot(i.nom)), L = k.monde.peuple.liste, gens = paquet.vie.gens;
const chaises = paquet.sim.solides.filter(s => s.tag === 'zone-chaise');
/** Terrasses : le milieu, le nombre de chaises, et la direction de la rue vue du café. */
const TERRASSES = { 'Le Soleil d’or': [2133.6, -347.3, 10, -93], 'L’Annexe': [2137, -257.3, 12, 169], 'Les Deux Palais': [2137.9, -236.1, 8, 169] };
const autour = (x, y, r) => chaises.filter(c => Math.hypot(c.x - x, c.y - y) < r);

describe('orfevres, les arbres et la vie', () => {
  it('deux jeunes platanes du relevé devant L’Annexe, petits, et plus aucun platane de l’ancien modèle', () => {
    expect(paquet.inst.some(i => i.modele === 'platane')).toBe(false); expect(arbres.length).toBeGreaterThanOrEqual(90);
    // T826 : quatorze arbres du parvis, à l'est de la ligne commune, sont maintenant à `notredame` seul
    expect(arbres.filter(a => a.x > 2270)).toEqual([]);
    for (const [x, y] of [[2133, -256.5], [2131.9, -264.3]]) { const a = arbres.find(a => Math.hypot(a.x - x, a.y - y) < 0.1); expect(a, `${x} ${y}`).toBeDefined(); expect(a.e).toBeLessThan(0.8); expect(libre(a.x, a.y)).toBe(false); }
  });
  it('trois silhouettes et des tailles variées, tous inclinés, aucun houppier à hauteur de tête', () => {
    expect(new Set(ARBRES.map(i => i.large)).size).toBe(3); for (const i of ARBRES) { expect(i.penche, i.nom).toBeGreaterThan(0.03); expect(i.penche, i.nom).toBeLessThan(0.1); }
    const e = arbres.map(a => a.e); expect(Math.max(...e) / Math.min(...e)).toBeGreaterThan(2);
    // le bas du houppier est à 3,7 m à l'échelle 1 ; ceux de la berge, six mètres plus bas, sont derrière le parapet
    for (const a of arbres.filter(a => a.z === 0)) expect(a.e * 3.7, `${a.x} ${a.y}`).toBeGreaterThan(2.0);
  });
  it('un arbre penche autour de son pied : le pied ne bouge pas, la tête part de la pente fois la hauteur', () => {
    const m = pencher(new THREE.Matrix4().makeRotationY(1.1).setPosition(5, 2, -7), 2, 0.05, -0.02), v = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m);
    expect(v(0, 0, 0).distanceTo(new THREE.Vector3(5, 2, -7))).toBeLessThan(1e-6);
    expect(v(0, 10, 0).distanceTo(new THREE.Vector3(5.5, 12, -7.2))).toBeLessThan(1e-6);
  });
  for (const [nom, [x, y, n, cap]] of Object.entries(TERRASSES)) it(`terrasse ${nom} : ${n} chaises, on tient debout devant chacune, le trottoir passe`, () => {
    const C = autour(x, y, 6.5), c = Math.cos(cap * Math.PI / 180), s = Math.sin(cap * Math.PI / 180); expect(C.length).toBe(n);
    const P = lot(paquet.inst.find(i => i.modele === 'chaise').nom);
    for (const q of C) {
      expect(P.some(p => Math.hypot(p.x - q.x, p.y - q.y) < 0.05), `dessin ${q.x} ${q.y}`).toBe(true);
      // un siège que le jeu propose, et la place où l'on se lève s'atteint à pied depuis la porte du lieu
      expect(k.monde.sieges.some(v => Math.hypot(v.x - q.x, v.y - q.y) < 0.3), `siège ${q.x} ${q.y}`).toBe(true);
      expect([0.8, 0.9, 1.0, 1.1].some(d => libre(q.x + c * d, q.y + s * d)), `devant ${q.x} ${q.y}`).toBe(true);
    }
    // le long du dernier rang (passé les genoux des assis ou la barrière), 1,75 m de trottoir libre au moins : le milieu d'un corps de 0,35 m de rayon va de 0,4 à 1,4 m
    const R = C.map(q => [(q.x - x) * c + (q.y - y) * s, (q.y - y) * c - (q.x - x) * s]), fond = Math.max(...R.map(r => r[0])), U = R.filter(r => r[0] > fond - 0.6).map(r => r[1]), loin = fond + (nom === 'Le Soleil d’or' ? 2.05 : 0.7);
    for (let u = Math.min(...U); u <= Math.max(...U); u += 0.3) for (const d of [0.4, 0.9, 1.4]) { const a = x + c * (loin + d) - s * u, b = y + s * (loin + d) + c * u; expect(libre(a, b), `passage ${a.toFixed(1)} ${b.toFixed(1)}`).toBe(true); }
  });
  it('les deux bancs de bois du relevé, un corps tient devant', () => {
    const B = paquet.vie.mobilier.filter(m => m[0] === 'banc');
    for (const [x, y] of [[2111.8, -282.1], [2115.1, -262.5]]) { const b = B.find(b => Math.hypot(b[1] - x, b[2] - y) < 0.3); expect(b, `${x} ${y}`).toBeDefined(); expect(libre(b[1] + Math.cos(b[3]) * 0.85, b[2] + Math.sin(b[3]) * 0.85)).toBe(true); }
  });
  it('du monde sur toute la profondeur : la file du Palais, le quai, le pont, et personne d’absent', () => {
    for (const [x, y] of gens) expect(L.some(p => Math.hypot(p.x - x, p.y - y) < 0.05), `absent ${x} ${y}`).toBe(true);
    expect(gens.filter(([x, y]) => x > 2110 && x < 2114 && y > -255 && y < -238).length).toBeGreaterThanOrEqual(10);
    for (const [nom, x0, x1, y0, y1, n] of [['quai ouest', 1850, 1950, -340, -260, 15], ['quai est', 1950, 2085, -370, -300, 20], ['boulevard', 2095, 2145, -335, -195, 25], ['marché neuf', 2125, 2290, -375, -340, 15], ['pont', 2080, 2130, -440, -365, 10]])
      expect(L.filter(p => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1).length, nom).toBeGreaterThanOrEqual(n);
  });
});
