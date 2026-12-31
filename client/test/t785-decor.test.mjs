// T785, étape 4 : arbres et vie de `esplanade`. Chaque essai rougit sur le paquet v4 (T785_PAQUET=<fichier> T785_VERSION=4).
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { WALKER_R } from '@shared/walker';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

const CAP = -68.6 * Math.PI / 180, C = Math.cos(CAP), S = Math.sin(CAP);
/** Repère du jeu vers celui du relevé (x vers l'ouest, u vers le dôme), et retour. */
const lieu = (X, Y) => [(X + 379) * S - (Y + 510) * C, (X + 379) * C + (Y + 510) * S], jeu = (x, u) => [-379 + u * C + x * S, -510 + u * S - x * C];
let p, feuilles, troncs;
const libre = (X, Y) => p.sim.solides.every(s => staticGap(s, X, Y) >= WALKER_R);

beforeAll(async () => {
  p = (await charger('esplanade', true, process.env.T785_PAQUET && { fichier: process.env.T785_PAQUET, version: Number(process.env.T785_VERSION) })).paquet;
  const m = p.mailles.find(q => q.nom === 'esplanade-platanes'), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
  feuilles = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  troncs = p.inst.filter(i => ['platane', 'tilleul'].includes(i.modele)).flatMap(i => Array.from({ length: i.poses.length / 5 }, (_, k) => lieu(i.poses[k * 5], -i.poses[k * 5 + 2])));
});

it('mails : du côté Fabert, chaque rang est au pas du relevé, 5,3 m, sans arbre sur deux', () => {
  for (const x of [68.9, 74, 121]) {
    const u = troncs.filter(t => Math.abs(t[0] - x) < 1).map(t => t[1]).filter(v => v > 211 && v < 320).sort((a, b) => a - b), pas = u.slice(1).map((v, i) => v - u[i]);
    expect(u.length, `rang ${x}`).toBeGreaterThanOrEqual(20); expect(pas.filter(d => d < 5.7).length / pas.length, `rang ${x}`).toBeGreaterThan(0.85);
  }
});

it('mails : une voûte continue au-dessus des rangs, aucune feuille sous 4 m', () => {
  const q = new THREE.Raycaster(), haut = new THREE.Vector3(0, 1, 0); let vus = 0, n = 0;
  for (const x of [71.5, 113, 118]) for (let u = 226; u <= 304; u += 1.3) { const [X, Y] = jeu(x, u); q.set(new THREE.Vector3(X, 1.7, -Y), haut); n++; vus += q.intersectObject(feuilles).length > 0; }
  expect(vus / n).toBeGreaterThan(0.95);
  const a = feuilles.geometry.attributes.position; let bas = Infinity;
  for (let i = 0; i < a.count; i++) { const [x, u] = lieu(a.getX(i), -a.getZ(i)); if (Math.abs(x) > 60 && Math.abs(x) < 127 && u > 128) bas = Math.min(bas, a.getY(i)); }
  expect(bas).toBeGreaterThan(4);
});

it('bancs : de vrais sièges, leur devant libre sur deux pas', () => {
  const B = p.vie.mobilier.filter(m => m[0] === 'banc'); expect(B.length).toBeGreaterThanOrEqual(30);
  for (const [, x, y, h] of B) for (const d of [0.85, 1.5]) expect(libre(x + d * Math.cos(h), y + d * Math.sin(h)), `banc ${x} ; ${y} à ${d} m`).toBe(true);
});

it('candélabres : les deux files de l’avenue se répondent jusqu’au rond-point', () => {
  const L = p.vie.mobilier.filter(m => m[0] === 'reverbere').map(m => lieu(m[1], m[2])).filter(q => q[1] > 335 && q[1] < 445);
  for (const s of [1, -1]) expect(L.filter(q => q[0] * s > 9 && q[0] * s < 14).length, `côté ${s}`).toBeGreaterThanOrEqual(7);
});

it('pétanque : cinq joueurs par terrain, debout au large des solides, tournés vers le jeu', () => {
  const G = p.vie.gens; expect(G.length).toBe(15);
  for (let k = 0; k < 15; k += 5) { const g = G.slice(k, k + 5), m = [0, 1].map(i => g.reduce((n, q) => n + q[i], 0) / 5);
    for (const [x, y, h] of g) { expect(libre(x, y)).toBe(true); expect(Math.hypot(x - m[0], y - m[1])).toBeLessThan(8); expect(Math.cos(h) * (m[0] - x) + Math.sin(h) * (m[1] - y), `joueur ${k} ${x} ; ${y}`).toBeGreaterThan(0); } }
});
