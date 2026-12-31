// T783, étape 1 : le pont de `bourbon` tient à la hauteur de la chaussée sur cinq arches ouvertes, l'eau est à découvert, les parapets arrêtent un marcheur.
import { beforeAll, expect, it } from 'vitest';
import * as THREE from 'three';
import { WALKER_R } from '@shared/walker';
import { staticGap } from '@shared/world';
import { charger } from './lieu/index.mjs';

/** Axes des parapets : le tablier, puis les deux murs de quai jusqu'au bord de l'aire. */
const PARAPETS = [[[-18.6, -174], [-18.6, -336]], [[18.6, -174], [18.6, -336]], [[-20, -338], [-91, -338], [-113.1, -353.6], [-151.4, -373.8], [-186.4, -392], [-270, -436]], [[20, -338], [74, -338]]];
let p, objets;
/** Ce qu'un rayon rencontre dans le paquet, repère de la simulation : [nom, distance]. */
const tirer = (de, vers, loin, noms) => {
  const r = new THREE.Raycaster(new THREE.Vector3(de[0], de[2], -de[1]), new THREE.Vector3(vers[0], vers[2], -vers[1]).normalize(), 0, loin);
  return objets.filter(o => !noms || noms.includes(o.name)).flatMap(o => r.intersectObject(o).map(h => [o.name, h.distance]));
};
/** Le plus haut point du paquet sous (x ; y). */
const dessus = (x, y) => { const h = tirer([x, y, 40], [0, 0, -1], 60).sort((a, b) => a[1] - b[1])[0]; return h ? [h[0], 40 - h[1]] : null; };
/** Points d'un parapet, tous les demi-mètres, où un marcheur posé dessus ne touche aucun solide. */
const trous = solides => PARAPETS.flatMap(P => P.slice(1).flatMap((b, k) => { const a = P[k], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); })).filter(([x, y]) => solides.every(s => staticGap(s, x, y) >= WALKER_R));

beforeAll(async () => {
  p = (await charger('bourbon', true, process.env.T783_PAQUET && { fichier: process.env.T783_PAQUET, version: Number(process.env.T783_VERSION) })).paquet;
  objets = p.mailles.filter(m => !m.modele).map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.att.position.a, 3)); g.setIndex([...m.idx]);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.name = m.nom; return o; });
});

it('le tablier est à la hauteur de la chaussée de la place, sous les files du trafic comme au milieu', () => {
  for (const x of [-5, 0, 5]) for (let y = -174; y >= -336; y -= 6) { const [, z] = dessus(x + 0.013, y + 0.017); expect(Math.abs(z), `${x} ; ${y}`).toBeLessThan(0.03); }
});

it('cinq arches ouvertes, quatre piles : un rayon au ras de l\'eau traverse le pont au milieu des travées et bute sur les piles', () => {
  const T = [25, 28, 31, 28, 25], libre = []; let y = -182.1;
  // `passe` : de part en part, un mètre au-dessus de l'eau
  const passe = v => !tirer([-30, v, -1.6], [1, 0, 0], 60).length;
  const pile = (155.8 - T.reduce((a, b) => a + b)) / 4;
  for (const [k, t] of T.entries()) { libre.push(passe(y - t / 2)); y -= t; if (k < 4) { expect(passe(y - pile / 2), `pile ${k + 1}`).toBe(false); y -= pile; } }
  expect(libre).toEqual([true, true, true, true, true]);
});

it('l\'eau est à découvert : rien du paquet sur le fleuve de la place, sa propre nappe à l\'ouest, le port entre elle et le mur', () => {
  for (const [x, y] of [[-60, -300], [60, -300], [-24, -200], [24, -330], [-150, -340]]) expect(dessus(x, y), `${x} ; ${y}`).toBeNull();
  const [nom, z] = dessus(-200, -375); expect(nom).toBe('bourbon-seine'); expect(z).toBeCloseTo(-2.6, 3);
  expect(dessus(-150, -367)[1]).toBeCloseTo(-1.9, 1);
});

it('les parapets sont continus : aucun trou où passer, et sans eux tout est ouvert (témoin)', () => {
  const sans = p.sim.solides.filter(s => s.tag !== 'zone-parapet' && s.tag !== 'zone-terrasse');
  expect(trous(p.sim.solides)).toEqual([]); expect(trous(sans).length).toBeGreaterThan(500);
});

it('la porte ouest prévue vers `esplanade` reste dégagée à 4 m autour de (-262 ; -450), hors les jardinières qui ferment l\'aire en attendant', () => {
  expect(p.sim.solides.filter(s => s.tag !== 'zone-jardiniere' && staticGap(s, -262, -450) < 4)).toEqual([]);
});
