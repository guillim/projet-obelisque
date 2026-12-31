// T783, étape 3 : le portique de `bourbon`. Douze colonnes, chapiteaux évasés, perron, fronton, six statues à deux niveaux, quatre volumes simples.
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { charger } from './lieu/index.mjs';

let p, objets;
const STATUES = [['Thémis', -19.4, -390.7, 6.1, 3.1], ['Athéna', 20.85, -390.7, 6.1, 3.1], ['Colbert', -30, -380.5, 2.25, 2.7], ['d’Aguesseau', -20, -380.5, 2.25, 2.7], ['L’Hospital', 21, -380.5, 2.25, 2.7], ['Sully', 31, -380.5, 2.25, 2.7]];
const tirer = (de, vers, loin, noms) => {
  const r = new THREE.Raycaster(new THREE.Vector3(de[0], de[2], -de[1]), new THREE.Vector3(vers[0], vers[2], -vers[1]).normalize(), 0, loin);
  return objets.filter(o => !noms || noms.some(n => o.name.startsWith(n))).flatMap(o => r.intersectObject(o).map(h => [o.name, h.distance])).sort((a, b) => a[1] - b[1])[0] ?? null;
};
/** Les suites de points, tous les 5 cm d'ouest en est, où la première pierre est entre y0 et y1 : [centre, largeur]. */
const pleins = (z, y0, y1) => { const r = []; let d = null; for (let x = -24; x <= 26; x += 0.05) { const h = tirer([x, -398, z], [0, -1, 0], 20), y = h && -398 - h[1], v = y !== null && y >= y0 && y <= y1; if (v && d === null) d = x; if (!v && d !== null) { r.push([(d + x) / 2, x - d]); d = null; } } return r; };
/** Les sommets d'un niveau des statues, dans le repère du lieu, à moins de `r` m de (x, y). */
const sommets = (nom, x, y, r = 1.6) => { const [X, Y, Z, , e] = p.inst.find(i => i.nom === 'i-statues').poses, a = p.mailles.find(m => m.nom === nom).att.position.a, s = []; for (let i = 0; i < a.length; i += 3) { const q = [X + a[i] * e, -(Z + a[i + 2] * e), Y + a[i + 1] * e]; if (Math.hypot(q[0] - x, q[1] - y) < r) s.push(q); } return s; };
const bornes = s => [0, 1, 2].flatMap(k => [Math.min(...s.map(q => q[k])), Math.max(...s.map(q => q[k]))]);

beforeAll(async () => {
  p = (await charger('bourbon', true, process.env.T783_PAQUET && { fichier: process.env.T783_PAQUET, version: Number(process.env.T783_VERSION) })).paquet;
  objets = p.mailles.filter(m => !m.modele).map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.name = m.nom; return o; });
});

it('douze colonnes galbées de 1,2 à 1,5 m, à intervalle régulier ; chapiteaux plus larges que le fût', () => {
  const bas = pleins(7, -402.1, -401.2), haut = pleins(16, -402.1, -401.2), chap = pleins(17.8, -402.1, -400.8);
  expect(bas).toHaveLength(12); expect(haut).toHaveLength(12); expect(chap).toHaveLength(12);
  for (let i = 0; i < 12; i++) { expect(bas[i][1]).toBeGreaterThan(1.2); expect(bas[i][1]).toBeLessThan(1.55); expect(haut[i][1]).toBeLessThan(bas[i][1] - 0.05); expect(chap[i][1]).toBeGreaterThan(haut[i][1] + 0.35); }
  for (let i = 1; i < 12; i++) expect(Math.abs(bas[i][0] - bas[i - 1][0] - 3.56)).toBeLessThan(0.2);
});

it('mur du fond quatre mètres derrière les colonnes ; perron de trente marches jusqu’à 4,6 m', () => {
  for (const x of [-13.4, -2.7, 0.8, 15]) { const y = -398 - tirer([x, -398, 12], [0, -1, 0], 20)[1]; expect(y).toBeGreaterThan(-406.3); expect(y).toBeLessThan(-405.8); }
  const z = []; for (let y = -389.95; y > -401; y -= 0.1) z.push(Math.round((9 - tirer([0.8, y, 9], [0, 0, -1], 12)[1]) * 100)); const pas = [...new Set(z)];
  expect(pas.length).toBeGreaterThanOrEqual(29); expect(pas.at(-1)).toBe(460); for (let i = 1; i < pas.length; i++) { expect(pas[i] - pas[i - 1]).toBeGreaterThan(0); expect(pas[i] - pas[i - 1]).toBeLessThan(33); }
});

it('entablement sans trou, corniche en saillie ; fronton de 27,4 m au faîte, à deux pentes, en retrait sous ses rampants', () => {
  const nu = (x, z) => { const h = tirer([x, -396, z], [0, -1, 0], 20); return h ? h[1] - 5.4 : null; };
  for (let x = -19.5; x < 21.4; x += 0.2) { expect(Math.abs(nu(x, 18.5)), `architrave ${x}`).toBeLessThan(0.1); expect(Math.abs(nu(x, 19.5)), `frise ${x}`).toBeLessThan(0.1); expect(nu(x, 20.45), `corniche ${x}`).toBeLessThan(-0.6); }
  for (const x of [-9, -4, 0.8, 5, 11]) expect(Math.abs(nu(x, 21.8)), `tympan ${x}`).toBeLessThan(0.1);
  const cime = x => { let z = 20; while (nu(x, z) !== null && nu(x, z) < 1 && z < 30) z += 0.05; return z; }; expect(Math.abs(cime(0.95) - 27.4)).toBeLessThan(0.25);
  for (const d of [6, 12, 18]) { expect(Math.abs(cime(0.8 - d) - cime(0.8 + d))).toBeLessThan(0.11); expect(cime(0.8 + d)).toBeLessThan(cime(0.8 + d - 6) - 1.5); }
});

it('bas-reliefs : 7,4 m de large sur chaque mur plein', () => {
  for (const [a, b] of [[-36, -20.5], [22, 37.5]]) { let n = 0; for (let x = a; x < b; x += 0.1) if (tirer([x, -407, 9.3], [0, -1, 0], 12)?.[0] === 'bourbon-portique') n++; expect(Math.abs(n * 0.1 - 7.4), `${a}`).toBeLessThan(0.3); }
});

it('six statues à leur place, tournées vers le pont ; de loin, même silhouette pour cinq fois moins de triangles', () => {
  const i = p.inst.find(q => q.nom === 'i-statues'), tri = n => p.mailles.find(m => m.nom === n).idx.length / 3; expect(i.niveaux).toHaveLength(1); expect(tri(i.niveaux[0][0])).toBeLessThan(tri('statues') / 5);
  // les assises ont les pieds sur une plinthe de 13 cm, tirée avec leur trône
  for (const [nom, x, y, z, h] of STATUES) {
    const A = bornes(sommets('statues', x, y)), B = bornes(sommets('statues-loin', x, y)); expect(A[4] - z, nom).toBeGreaterThan(-0.05); expect(A[4] - z, nom).toBeLessThan(0.2); expect(Math.abs(A[5] - z - h), nom).toBeLessThan(0.25);
    // sauf le dos (y minimal), caché par le trône
    for (const k of [0, 1, 3, 4, 5]) expect(Math.abs(A[k] - B[k]), `${nom} ${k}`).toBeLessThan(0.3);
  }
  // assis face au pont : les genoux avancent plus devant la tête que le trône ne dépasse derrière
  for (const [nom, x, y, z, h] of STATUES.slice(2)) {
    const s = sommets('statues', x, y), t = s.filter(q => q[2] > z + h - 0.3).map(q => q[1]), tete = t.reduce((a, b) => a + b, 0) / t.length, g = s.filter(q => q[2] > z + 0.7 && q[2] < z + 1.2).map(q => q[1]);
    const devant = Math.max(...g) - tete, derriere = tete - Math.min(...g); expect(devant, nom).toBeGreaterThan(0.6); expect(devant - derriere, nom).toBeGreaterThan(0.2);
  }
  // le bois de la place plie ce qui dépasse 3 m dans le repère du modèle
  expect(Math.max(...p.mailles.find(m => m.nom === 'statues').att.position.a.filter((_, k) => k % 3 === 1))).toBeLessThan(3);
});

it('le modèle léger ne sert jamais à moins de 25 m d’une statue, marge de 2 m comprise', () => {
  const i = p.inst.find(q => q.nom === 'i-statues'); for (const [nom, x, y] of STATUES) expect(i.niveaux[0][1] - 2 - Math.hypot(x - i.poses[0], y + i.poses[2]), nom).toBeGreaterThan(25);
});

// les deux autres, dans les cours, sont retirées par `caches.py` : invisibles d'où l'on marche
it('œuvres protégées visibles : des volumes à faces planes, douze sommets de contour au plus, à leur place', () => {
  for (const [nom, x, y, r] of [['Albert Ier', -145, -179, 2.5], ['Briand', -155.2, -421.4, 3.4]]) {
    const m = p.mailles.find(q => q.nom === 'bourbon-palais'), a = m.att.position.a, coins = new Set(); let haut = 0;
    for (const k of m.idx) { const q = [a[3 * k], -a[3 * k + 2], a[3 * k + 1]]; if (Math.hypot(q[0] - x, q[1] - y) < r) { coins.add(q.slice(0, 2).map(v => v.toFixed(1)).join()); haut = Math.max(haut, q[2]); } }
    expect(coins.size, nom).toBeGreaterThanOrEqual(4); expect(coins.size, nom).toBeLessThanOrEqual(12); expect(haut, nom).toBeGreaterThan(1.5); expect(haut, nom).toBeLessThan(4.5);
  }
});
