// T785, étape 1 : volumes et sol de `esplanade` (aérogare, pavillon du quai, descentes, bordures des pelouses), et l'axe libre de la porte du pont au dôme.
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { WALKER_R } from '@shared/walker';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

const CAP = -68.6 * Math.PI / 180, C = Math.cos(CAP), S = Math.sin(CAP);
/** Repère du relevé (x vers l'ouest, u vers le dôme) vers la simulation. */
const jeu = (x, u) => [-379 + u * C + x * S, -510 + u * S - x * C];
let p, objets;
/** Ce qu'un rayon tiré dans le repère du relevé rencontre : [nom, distance], du plus près au plus loin. */
const tirer = ([x, u, z], [dx, du, dz], loin) => {
  const [X, Y] = jeu(x, u), [X2, Y2] = jeu(x + dx, u + du);
  const r = new THREE.Raycaster(new THREE.Vector3(X, z, -Y), new THREE.Vector3(X2 - X, dz, -(Y2 - Y)).normalize(), 0, loin);
  return objets.flatMap(o => r.intersectObject(o).map(h => [o.name, h.distance])).sort((a, b) => a[1] - b[1]);
};
const dessus = (x, u) => { const h = tirer([x, u, 40], [0, 0, -1], 60)[0]; return h ? 40 - h[1] : null; };
const pris = (x, u) => { const [X, Y] = jeu(x, u); return p.sim.solides.some(s => staticGap(s, X, Y) < WALKER_R); };

beforeAll(async () => {
  p = (await charger('esplanade', true, process.env.T785_PAQUET && { fichier: process.env.T785_PAQUET, version: Number(process.env.T785_VERSION) })).paquet;
  objets = p.mailles.filter(m => !m.modele).map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.name = m.nom; return o; });
});

it('aérogare : corps bas entre deux pavillons plus hauts de 1,2 m, mesurés au garde-corps (`elaguer` retire les toits que personne ne voit)', () => {
  const mur = (u, z) => tirer([-50, u, z], [-1, 0, 0], 45).some(([n]) => n === 'esplanade-edifices');
  for (const [nom, haut, U] of [['corps', 10.8, [60.3, 80.3, 100.3]], ['pavillon', 12.0, [45.3, 115.3]]]) for (const u of U) expect([mur(u, haut - 0.1), mur(u, haut + 0.1)], `${nom} ${u}`).toEqual([true, false]);
});

it('pavillon du quai : remis, et recoupé, rien ne déborde sur le quai de `bourbon` (u < 2)', () => {
  const bati = (x, u) => tirer([x, u, 40], [0, 0, -1], 60).filter(([n]) => n === 'esplanade-edifices').length > 0;
  const X = Array.from({ length: 34 }, (_, i) => -166.13 + i);
  expect(X.filter(x => bati(x, 4.13)).length).toBeGreaterThan(15);
  for (const x of X) for (const u of [-3.1, -1.1, 0.1, 1.4]) expect(bati(x, u), `${x} ; ${u}`).toBe(false);
});

it('les deux descentes de la rue Fabert sont creusées sous le sol, et personne n\'y entre', () => {
  for (const u of [86, 117]) {
    expect(dessus(92.13, u + 0.11), `fond ${u}`).toBeLessThan(-3.5); expect(dessus(116.13, u + 0.11), `haut ${u}`).toBeGreaterThan(-0.4);
    for (let x = 92; x < 117; x += 1) expect(pris(x, u), `${x} ; ${u}`).toBe(true);
  }
});

it('les six parterres ont leur bordure de pierre : un rayon au ras du sol, tiré depuis l\'axe, bute dessus des deux côtés', () => {
  for (const u of [180.3, 260.3, 420.3]) for (const s of [-1, 1]) {
    const h = tirer([s * 6, u, 0.2], [s, 0, 0], 40); expect(h.length, `${s} ; ${u}`).toBeGreaterThan(0);
    expect(tirer([s * 6, u, 0.45], [s, 0, 0], h[0][1] + 1), `${s} ; ${u} : elle reste basse`).toEqual([]);
  }
});

it('l\'axe se lit : rien du paquet ne ferme la vue d\'un piéton au nord vers le pont, ni au sud vers le dôme', () => {
  // depuis T789 l'hôtel vu de loin (`loin-invalides-*`) est au bout de l'axe : lui seul a le droit d'y être
  for (const x of [-4, 0.3, 4]) { expect(tirer([x, 150.3, 3], [0, -1, 0], 400), `nord ${x}`).toEqual([]); expect(tirer([x, 150.3, 3], [0, 1, 0], 600).filter(([n]) => !n.startsWith('loin-invalides-')), `sud ${x}`).toEqual([]); }
});

it('la porte vers `bourbon` et celle d\'`invalides` (T786) restent dégagées sur 6 m, barrière du bout comprise', () => {
  for (const [X, Y] of [[-264.7, -451.3], [-196, -975.2]]) expect(p.sim.solides.filter(s => staticGap(s, X, Y) < 6).map(s => s.tag), `${X} ; ${Y}`).toEqual([]);
});
